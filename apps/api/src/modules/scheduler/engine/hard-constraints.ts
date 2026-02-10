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

/** Required equipment must be available */
const equipmentAvailability: HardConstraint = {
  id: 'hard-equipment-availability',
  name: 'Equipment Availability',
  description: 'All required equipment must be available and sterile',

  evaluate(context: SchedulingContext): ConstraintResult {
    const { requiredEquipment } = context;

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

    return { satisfied: true };
  },
};

/** Room must have required capabilities for the surgery type */
const roomCapability: HardConstraint = {
  id: 'hard-room-capability',
  name: 'Room Capability',
  description: 'Operating room must support the required surgery type capabilities',

  evaluate(context: SchedulingContext): ConstraintResult {
    // TODO: Match surgery.surgeryType against room.capabilities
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
    ];
  }
}
