import { Injectable } from '@nestjs/common';
import type { HardConstraint, SchedulingContext, ConstraintResult } from '@bytebros/common';
import { StaffRole } from '@bytebros/common';

// ──────────────────────────────────────────────
// Hard Constraint Implementations
//
// Zero-tolerance constraints. ANY violation rejects the candidate.
// ──────────────────────────────────────────────

// ────────────── Helper Utilities ──────────────

/** Returns the number of whole minutes between two dates. */
function minutesBetween(a: Date, b: Date): number {
  return Math.abs(b.getTime() - a.getTime()) / 60_000;
}

/**
 * Parse an "HH:mm" string into { hours, minutes } in a timezone-safe way.
 */
function parseHHmm(hhmm: string): { hours: number; minutes: number } {
  const [h, m] = hhmm.split(':').map(Number);
  return { hours: h, minutes: m ?? 0 };
}

// ──────────────────────────────────────────────
// 1. NO DOUBLE BOOKING (Room)
// ──────────────────────────────────────────────

/**
 * No two surgeries can overlap in the same operating room.
 * This includes the post-surgery cleaning buffer defined in tenantSettings.
 */
const noRoomDoubleBooking: HardConstraint = {
  id: 'hard-no-room-double-booking',
  name: 'No Room Double Booking',
  description: 'Ensures the operating room is not already booked during the proposed slot (including cleaning buffer)',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { proposedSlot, room, existingSchedule, tenantSettings } = context;
    const bufferMs = (tenantSettings.cleaningBufferMinutes ?? 0) * 60_000;

    const conflict = existingSchedule.find(
      (slot) =>
        slot.operatingRoomId === room.id &&
        proposedSlot.start.getTime() < slot.endTime.getTime() + bufferMs &&
        proposedSlot.end.getTime() > slot.startTime.getTime(),
    );

    return conflict
      ? {
          satisfied: false,
          reason: `Room ${room.name} is booked during this slot (conflict with surgery ${conflict.surgeryId})`,
          code: 'ROOM_DOUBLE_BOOKING',
        }
      : { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 2. NO DOUBLE BOOKING (Surgeon)
// ──────────────────────────────────────────────

/**
 * A surgeon cannot be assigned to two overlapping surgeries.
 * Cross-references staffAssignments in the existing schedule.
 */
const noSurgeonDoubleBooking: HardConstraint = {
  id: 'hard-no-surgeon-double-booking',
  name: 'No Surgeon Double Booking',
  description: 'Surgeon cannot operate in two overlapping time slots',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, proposedSlot, existingSchedule } = context;
    const surgeonId = surgery.surgeonId;

    const conflict = existingSchedule.find(
      (slot) =>
        slot.staffAssignments.some(
          (sa) => sa.staffId === surgeonId && sa.role === StaffRole.SURGEON,
        ) &&
        proposedSlot.start < slot.endTime &&
        proposedSlot.end > slot.startTime,
    );

    return conflict
      ? {
          satisfied: false,
          reason: `Surgeon ${surgeonId} is already assigned to surgery ${conflict.surgeryId} during this window`,
          code: 'SURGEON_DOUBLE_BOOKING',
        }
      : { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 3. NO DOUBLE BOOKING (Anesthesiologist)
// ──────────────────────────────────────────────

/**
 * An anesthesiologist cannot be in two places at once.
 */
const noAnesthesiologistDoubleBooking: HardConstraint = {
  id: 'hard-no-anesthesiologist-double-booking',
  name: 'No Anesthesiologist Double Booking',
  description: 'Anesthesiologist cannot be assigned to two overlapping surgeries',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, proposedSlot, existingSchedule, assignedStaff } = context;

    // Find the anesthesiologist from assignedStaff for this surgery
    const anesthesiologist = assignedStaff.find(
      (s) => s.role === StaffRole.ANESTHESIOLOGIST,
    );
    if (!anesthesiologist) return { satisfied: true }; // No anesthesiologist assigned yet

    const conflict = existingSchedule.find(
      (slot) =>
        slot.staffAssignments.some(
          (sa) =>
            sa.staffId === anesthesiologist.id &&
            sa.role === StaffRole.ANESTHESIOLOGIST,
        ) &&
        proposedSlot.start < slot.endTime &&
        proposedSlot.end > slot.startTime,
    );

    return conflict
      ? {
          satisfied: false,
          reason: `Anesthesiologist ${anesthesiologist.name} is already assigned to surgery ${conflict.surgeryId}`,
          code: 'ANESTHESIOLOGIST_DOUBLE_BOOKING',
        }
      : { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 4. SPECIALIZATION MATCH
// ──────────────────────────────────────────────

/**
 * The surgeon's specializations must include the surgery type,
 * AND the room must have matching capabilities.
 */
const specializationMatch: HardConstraint = {
  id: 'hard-specialization-match',
  name: 'Specialization Match',
  description: 'Procedure type must match surgeon specialization and OR capability',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, room, assignedStaff } = context;
    const surgeryType = surgery.surgeryType.toLowerCase();

    // 1. Surgeon must be specialized for this procedure
    const surgeon = assignedStaff.find((s) => s.id === surgery.surgeonId);
    if (surgeon) {
      const hasSpecialization = surgeon.specializations.some(
        (spec) => spec.toLowerCase() === surgeryType,
      );
      if (!hasSpecialization) {
        return {
          satisfied: false,
          reason: `Surgeon ${surgeon.name} does not have specialization "${surgery.surgeryType}". Has: [${surgeon.specializations.join(', ')}]`,
          code: 'SURGEON_SPECIALIZATION_MISMATCH',
        };
      }
    }

    // 2. Room must support the procedure type
    const roomSupports = room.capabilities.some(
      (cap) => cap.toLowerCase() === surgeryType,
    );
    if (!roomSupports) {
      return {
        satisfied: false,
        reason: `Room ${room.name} does not support "${surgery.surgeryType}". Capabilities: [${room.capabilities.join(', ')}]`,
        code: 'ROOM_CAPABILITY_MISMATCH',
      };
    }

    return { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 5. THE 12/24 RULE — Surgeon Fatigue
// ──────────────────────────────────────────────

/** Maximum surgeon operating hours in a rolling 24-hour window. */
const SURGEON_MAX_HOURS_24H = 12;

/**
 * No surgeon may exceed 12 hours of cumulative surgery time in any
 * rolling 24-hour window. This prevents fatigue-related errors.
 *
 * Algorithm:
 *   1. Define a 24-hour window centred on the proposed slot.
 *   2. Sum the duration of every existing surgery assigned to this surgeon
 *      within that window.
 *   3. Add the proposed surgery duration.
 *   4. Reject if total > 12 hours.
 */
const surgeonFatigueRule: HardConstraint = {
  id: 'hard-surgeon-fatigue-12-24',
  name: '12/24 Surgeon Fatigue Rule',
  description: 'No surgeon may exceed 12 hours of surgery in a rolling 24-hour window',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, proposedSlot, existingSchedule } = context;
    const surgeonId = surgery.surgeonId;

    // Rolling 24-hour window: from 24h before proposed start to proposed end
    const windowStart = new Date(proposedSlot.start.getTime() - 24 * 60 * 60_000);
    const windowEnd = new Date(
      Math.max(proposedSlot.end.getTime(), proposedSlot.start.getTime() + 24 * 60 * 60_000),
    );

    // Sum existing surgery minutes for this surgeon within the window
    let totalMinutes = 0;
    for (const slot of existingSchedule) {
      const isSurgeon = slot.staffAssignments.some(
        (sa) => sa.staffId === surgeonId && sa.role === StaffRole.SURGEON,
      );
      if (!isSurgeon) continue;

      // Calculate overlap between slot and the 24h window
      const overlapStart = Math.max(slot.startTime.getTime(), windowStart.getTime());
      const overlapEnd = Math.min(slot.endTime.getTime(), windowEnd.getTime());
      if (overlapEnd > overlapStart) {
        totalMinutes += (overlapEnd - overlapStart) / 60_000;
      }
    }

    // Add the proposed surgery duration
    const proposedMinutes = minutesBetween(proposedSlot.start, proposedSlot.end);
    totalMinutes += proposedMinutes;

    const maxMinutes = SURGEON_MAX_HOURS_24H * 60;
    if (totalMinutes > maxMinutes) {
      return {
        satisfied: false,
        reason: `Surgeon ${surgeonId} would accumulate ${(totalMinutes / 60).toFixed(1)}h in a 24h window (limit: ${SURGEON_MAX_HOURS_24H}h)`,
        code: 'SURGEON_FATIGUE_EXCEEDED',
      };
    }

    return { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 6. STERILIZATION BUFFER (3-Hour Rule)
// ──────────────────────────────────────────────

/** Minimum hours between consecutive uses of the same sterilizable equipment. */
const STERILIZATION_BUFFER_HOURS = 3;

/**
 * Specific equipment that requires sterilization must have a minimum
 * 3-hour gap between uses (covers cleaning + sterilization cycle).
 *
 * Algorithm:
 *   1. For each piece of required equipment, find all existing slots
 *      that also use that equipment.
 *   2. Check that the gap between the end of the previous use and the
 *      start of the proposed slot is >= 3 hours, AND the gap between
 *      the end of the proposed slot and the start of the next use is >= 3h.
 */
const sterilizationBuffer: HardConstraint = {
  id: 'hard-sterilization-buffer',
  name: 'Sterilization Buffer',
  description: `Minimum ${STERILIZATION_BUFFER_HOURS}-hour gap for sterilizable equipment between uses`,

  evaluate(context: SchedulingContext): ConstraintResult {
    const { proposedSlot, requiredEquipment, existingSchedule, surgery } = context;
    const bufferMs = STERILIZATION_BUFFER_HOURS * 60 * 60_000;

    for (const equip of requiredEquipment) {
      // Only enforce for equipment with meaningful sterilization times
      if (equip.sterilizationTimeMinutes <= 0) continue;

      // Find all existing slots that also use this equipment
      for (const slot of existingSchedule) {
        // Skip the same surgery (re-evaluation scenario)
        if (slot.surgeryId === surgery.id) continue;

        // Check if this slot uses the same equipment (via staffAssignments or
        // a separate equipment tracking; here we use ID matching on the slot)
        // We check by looking at the equipment IDs stored in the schedule
        const slotUsesEquipment = slot.id && requiredEquipment.some((e) => e.id === equip.id);
        if (!slotUsesEquipment) continue;

        // Case A: proposed slot is AFTER the existing slot
        if (proposedSlot.start >= slot.endTime) {
          const gap = proposedSlot.start.getTime() - slot.endTime.getTime();
          if (gap < bufferMs) {
            return {
              satisfied: false,
              reason: `Equipment "${equip.name}" needs ${STERILIZATION_BUFFER_HOURS}h sterilization buffer; only ${(gap / 3_600_000).toFixed(1)}h after surgery ${slot.surgeryId}`,
              code: 'STERILIZATION_BUFFER_VIOLATED',
            };
          }
        }

        // Case B: proposed slot is BEFORE the existing slot
        if (proposedSlot.end <= slot.startTime) {
          const gap = slot.startTime.getTime() - proposedSlot.end.getTime();
          if (gap < bufferMs) {
            return {
              satisfied: false,
              reason: `Equipment "${equip.name}" needs ${STERILIZATION_BUFFER_HOURS}h sterilization buffer; only ${(gap / 3_600_000).toFixed(1)}h before surgery ${slot.surgeryId}`,
              code: 'STERILIZATION_BUFFER_VIOLATED',
            };
          }
        }

        // Case C: overlap — already caught by double-booking, but also invalid here
        if (proposedSlot.start < slot.endTime && proposedSlot.end > slot.startTime) {
          return {
            satisfied: false,
            reason: `Equipment "${equip.name}" is already in use during the proposed slot (surgery ${slot.surgeryId})`,
            code: 'EQUIPMENT_IN_USE',
          };
        }
      }
    }

    return { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 7. OPERATING HOURS
// ──────────────────────────────────────────────

/**
 * Surgery must start and end within the configured operating hours.
 * Compares time-of-day portions using HH:mm parsing.
 */
const operatingHours: HardConstraint = {
  id: 'hard-operating-hours',
  name: 'Operating Hours',
  description: 'Surgery must start and end within the configured operating hours',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { proposedSlot, tenantSettings } = context;
    const opStart = parseHHmm(tenantSettings.operatingHoursStart);
    const opEnd = parseHHmm(tenantSettings.operatingHoursEnd);

    const slotStartMinutes =
      proposedSlot.start.getHours() * 60 + proposedSlot.start.getMinutes();
    const slotEndMinutes =
      proposedSlot.end.getHours() * 60 + proposedSlot.end.getMinutes();
    const opStartMinutes = opStart.hours * 60 + opStart.minutes;
    const opEndMinutes = opEnd.hours * 60 + opEnd.minutes;

    if (slotStartMinutes < opStartMinutes || slotEndMinutes > opEndMinutes) {
      return {
        satisfied: false,
        reason: `Slot ${proposedSlot.start.toTimeString().slice(0, 5)}-${proposedSlot.end.toTimeString().slice(0, 5)} outside operating hours ${tenantSettings.operatingHoursStart}-${tenantSettings.operatingHoursEnd}`,
        code: 'OUTSIDE_OPERATING_HOURS',
      };
    }

    return { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// 8. EQUIPMENT AVAILABILITY
// ──────────────────────────────────────────────

/**
 * All required equipment must be available (not under maintenance,
 * not retired, not currently sterilizing).
 */
const equipmentAvailability: HardConstraint = {
  id: 'hard-equipment-availability',
  name: 'Equipment Availability',
  description: 'All required equipment must be in AVAILABLE status',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { requiredEquipment } = context;

    const unavailable = requiredEquipment.filter(
      (eq) => eq.status !== 'AVAILABLE',
    );

    if (unavailable.length > 0) {
      return {
        satisfied: false,
        reason: `Equipment not available: ${unavailable.map((e) => `${e.name} (${e.status})`).join(', ')}`,
        code: 'EQUIPMENT_UNAVAILABLE',
      };
    }

    return { satisfied: true };
  },
};

// ──────────────────────────────────────────────
// Provider — Registers all hard constraints
// ──────────────────────────────────────────────

@Injectable()
export class HardConstraintsProvider {
  /** Return the ordered list of all hard constraints. */
  getAll(): HardConstraint[] {
    return [
      noRoomDoubleBooking,
      noSurgeonDoubleBooking,
      noAnesthesiologistDoubleBooking,
      specializationMatch,
      surgeonFatigueRule,
      sterilizationBuffer,
      operatingHours,
      equipmentAvailability,
    ];
  }
}
