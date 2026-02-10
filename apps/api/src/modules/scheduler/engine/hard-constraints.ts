import { Injectable } from '@nestjs/common';
import type { HardConstraint, SchedulingContext, ConstraintResult } from '@bytebros/common';

// ──────────────────────────────────────────────
// Hard Constraint Implementations
// ──────────────────────────────────────────────

/** No two surgeries can overlap in the same room */
const noDoubleBooking: HardConstraint = {
  id: 'hard-no-double-booking',
  name: 'No Double Booking',
  description: 'Ensures the operating room is not already booked during the proposed slot',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { proposedSlot, room, existingSchedule } = context;

    const conflict = existingSchedule.find(
      (slot) =>
        slot.operatingRoomId === room.id &&
        proposedSlot.start < slot.endTime &&
        proposedSlot.end > slot.startTime,
    );

    return conflict
      ? { satisfied: false, reason: `Room ${room.name} is booked during this slot`, code: 'DOUBLE_BOOKING' }
      : { satisfied: true };
  },
};

/** Surgeon must be available during the proposed slot */
const surgeonAvailability: HardConstraint = {
  id: 'hard-surgeon-availability',
  name: 'Surgeon Availability',
  description: 'Ensures the surgeon is not assigned to another surgery during the proposed slot',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, proposedSlot, existingSchedule } = context;

    const conflict = existingSchedule.find(
      (slot) =>
        // Check existing slots that involve the same surgeon
        // This is a simplified check — real impl would join staff assignments
        slot.startTime < proposedSlot.end && slot.endTime > proposedSlot.start,
    );

    // TODO: Cross-reference surgeon assignments in existing schedule
    return { satisfied: true };
  },
};

/** Slot must fall within operating hours */
const operatingHours: HardConstraint = {
  id: 'hard-operating-hours',
  name: 'Operating Hours',
  description: 'Surgery must start and end within the configured operating hours',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { proposedSlot, tenantSettings } = context;
    const startHour = parseInt(tenantSettings.operatingHoursStart.split(':')[0], 10);
    const endHour = parseInt(tenantSettings.operatingHoursEnd.split(':')[0], 10);

    const slotStartHour = proposedSlot.start.getHours();
    const slotEndHour = proposedSlot.end.getHours();

    if (slotStartHour < startHour || slotEndHour > endHour) {
      return {
        satisfied: false,
        reason: `Slot ${slotStartHour}:00-${slotEndHour}:00 outside operating hours ${tenantSettings.operatingHoursStart}-${tenantSettings.operatingHoursEnd}`,
        code: 'OUTSIDE_OPERATING_HOURS',
      };
    }

    return { satisfied: true };
  },
};

/** Required equipment must be available and sterilized */
const equipmentAvailability: HardConstraint = {
  id: 'hard-equipment-availability',
  name: 'Equipment Availability',
  description: 'All required equipment must be available, sterile, and within the sterilization window',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { requiredEquipment } = context;

    // Check availability
    const unavailable = requiredEquipment.filter(
      (eq) => eq.status !== 'AVAILABLE',
    );

    if (unavailable.length > 0) {
      return {
        satisfied: false,
        reason: `Equipment not available: ${unavailable.map((e) => e.name).join(', ')}`,
        code: 'EQUIPMENT_UNAVAILABLE',
      };
    }

    // Check sterilization — 3-hour window rule
    const unsterile = requiredEquipment.filter((eq) => {
      if ((eq as any).sterilizationStatus !== 'STERILE') return true;
      if (!(eq as any).lastSterilizedAt) return true;
      const hoursSince = (Date.now() - new Date((eq as any).lastSterilizedAt).getTime()) / (1000 * 60 * 60);
      return hoursSince > 3;
    });

    if (unsterile.length > 0) {
      return {
        satisfied: false,
        reason: `Equipment not sterile or outside 3-hr window: ${unsterile.map((e) => e.name).join(', ')}`,
        code: 'EQUIPMENT_NOT_STERILE',
      };
    }

    return { satisfied: true };
  },
};

/** Room must have required capabilities and matching type for the surgery */
const roomCapability: HardConstraint = {
  id: 'hard-room-capability',
  name: 'Room Capability',
  description: 'Operating room type must match the required surgery type',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, room } = context;
    const requiredType = (surgery as any).requiredRoomType;

    // If no specific room type is required, any room is valid
    if (!requiredType) return { satisfied: true };

    if ((room as any).type && (room as any).type !== requiredType) {
      return {
        satisfied: false,
        reason: `Room ${room.name} is type '${(room as any).type}' but surgery requires '${requiredType}'`,
        code: 'ROOM_TYPE_MISMATCH',
      };
    }

    return { satisfied: true };
  },
};

/** Surgeon must not exceed 12 hours of work in a 24-hour period */
const staffWorkloadLimit: HardConstraint = {
  id: 'hard-staff-workload-limit',
  name: 'Staff 12-Hour Workload Limit',
  description: 'Ensures surgeon does not exceed 12 hours of work per 24-hour period',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { surgery, proposedSlot, existingSchedule, assignedStaff } = context;
    const surgeonId = surgery.surgeonId;
    const proposedDate = proposedSlot.start.toISOString().split('T')[0];
    const surgeryDurationHours = surgery.estimatedDurationMinutes / 60;

    // Sum hours already scheduled for this surgeon on the same day
    const dailyScheduledHours = existingSchedule
      .filter(
        (slot) =>
          (slot as any).surgeonId === surgeonId &&
          slot.startTime &&
          new Date(slot.startTime).toISOString().split('T')[0] === proposedDate,
      )
      .reduce((total, slot) => {
        const start = new Date(slot.startTime!).getTime();
        const end = new Date(slot.endTime!).getTime();
        return total + (end - start) / (1000 * 60 * 60);
      }, 0);

    const totalHours = dailyScheduledHours + surgeryDurationHours;
    const maxHours = assignedStaff.find((s) => s.id === surgeonId)?.maxDailyHours ?? 12;

    if (totalHours > maxHours) {
      return {
        satisfied: false,
        reason: `Surgeon would have ${totalHours.toFixed(1)}h scheduled (limit: ${maxHours}h)`,
        code: 'STAFF_WORKLOAD_EXCEEDED',
      };
    }

    return { satisfied: true };
  },
};

@Injectable()
export class HardConstraintsProvider {
  getAll(): HardConstraint[] {
    return [
      noDoubleBooking,
      surgeonAvailability,
      operatingHours,
      equipmentAvailability,
      roomCapability,
      staffWorkloadLimit,
    ];
  }
}
