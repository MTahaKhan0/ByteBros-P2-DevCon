import { Injectable } from '@nestjs/common';
import type { SoftConstraint, SchedulingContext } from '@bytebros/common';

// ──────────────────────────────────────────────
// Soft Constraint Implementations
// ──────────────────────────────────────────────

/** Prefer surgeon's preferred OR */
const surgeonRoomPreference: SoftConstraint = {
  id: 'soft-surgeon-room-preference',
  name: 'Surgeon Room Preference',
  description: 'Score higher when surgery is assigned to the surgeon\'s preferred room',
  weight: 2,

  score(_context: SchedulingContext): number {
    // TODO: Match surgeon preferences against proposed room
    return 0.5; // Neutral score
  },
};

/** Minimise patient wait time */
const minimiseWaitTime: SoftConstraint = {
  id: 'soft-minimise-wait-time',
  name: 'Minimise Wait Time',
  description: 'Prefer earlier available slots to reduce patient wait time',
  weight: 5,

  score(context: SchedulingContext): number {
    // Earlier slots score higher
    const hourOfDay = context.proposedSlot.start.getHours();
    return Math.max(0, 1 - (hourOfDay - 7) / 12); // 7am = 1.0, 7pm = 0.0
  },
};

/** Maximise OR utilisation */
const maximiseUtilisation: SoftConstraint = {
  id: 'soft-maximise-utilisation',
  name: 'Maximise OR Utilisation',
  description: 'Fill gaps in the schedule to maximise room utilisation',
  weight: 3,

  score(_context: SchedulingContext): number {
    // TODO: Calculate how well this fills gaps in the room's daily schedule
    return 0.5;
  },
};

/** Cluster same-specialty surgeries together */
const specialtyClustering: SoftConstraint = {
  id: 'soft-specialty-clustering',
  name: 'Specialty Clustering',
  description: 'Prefer scheduling same-specialty surgeries in the same room sequentially',
  weight: 1,

  score(_context: SchedulingContext): number {
    // TODO: Check adjacent slots for same surgery type
    return 0.5;
  },
};

/** Prefer morning slots for complex procedures */
const complexProcedureTiming: SoftConstraint = {
  id: 'soft-complex-procedure-timing',
  name: 'Complex Procedure Timing',
  description: 'Schedule complex/long surgeries earlier in the day when staff fatigue is lower',
  weight: 2,

  score(context: SchedulingContext): number {
    const durationMinutes = context.surgery.estimatedDurationMinutes;
    const hourOfDay = context.proposedSlot.start.getHours();

    if (durationMinutes > 180) {
      // Long surgery: prefer morning
      return hourOfDay <= 9 ? 1.0 : hourOfDay <= 12 ? 0.6 : 0.2;
    }

    return 0.7; // Short surgery: time doesn't matter much
  },
};

@Injectable()
export class SoftConstraintsProvider {
  getAll(): SoftConstraint[] {
    return [
      surgeonRoomPreference,
      minimiseWaitTime,
      maximiseUtilisation,
      specialtyClustering,
      complexProcedureTiming,
    ];
  }
}
