import { Injectable } from '@nestjs/common';
import type { SoftConstraint, SchedulingContext, ScheduleSlot } from '@bytebros/common';

// ──────────────────────────────────────────────
// Soft Constraint Implementations
//
// Each soft constraint returns a normalised score between 0.0 (worst)
// and 1.0 (best). The constraint engine multiplies by the weight and
// sums across all constraints to produce a total optimality score:
//
//   Score = Σ( w_i × score_i ) / Σ( w_i )
//
// Weights are tuned per the project spec:
//   Wait Time Minimisation  → 5
//   OR Utilisation           → 3
//   Surgeon Preference       → 2
//   Complex AM Scheduling    → 2
//   Specialty Clustering     → 1
// ──────────────────────────────────────────────

// ────────────── Helpers ──────────────

/**
 * Returns the total booked minutes for a given room on the same day
 * as the proposed slot.
 */
function getRoomBookedMinutes(
  roomId: string,
  schedule: ScheduleSlot[],
  dayStart: Date,
  dayEnd: Date,
): number {
  let total = 0;
  for (const slot of schedule) {
    if (slot.operatingRoomId !== roomId) continue;
    const slotStart = Math.max(slot.startTime.getTime(), dayStart.getTime());
    const slotEnd = Math.min(slot.endTime.getTime(), dayEnd.getTime());
    if (slotEnd > slotStart) {
      total += (slotEnd - slotStart) / 60_000;
    }
  }
  return total;
}

/**
 * Returns the gap (in minutes) between the proposed slot start and the
 * nearest preceding slot end in the same room. Larger gaps = more idle time.
 */
function getIdleGapBefore(
  roomId: string,
  proposedStart: Date,
  schedule: ScheduleSlot[],
): number {
  let latestEnd = 0;
  for (const slot of schedule) {
    if (slot.operatingRoomId !== roomId) continue;
    if (slot.endTime.getTime() <= proposedStart.getTime()) {
      latestEnd = Math.max(latestEnd, slot.endTime.getTime());
    }
  }
  if (latestEnd === 0) return 0; // No preceding slot
  return (proposedStart.getTime() - latestEnd) / 60_000;
}

// ──────────────────────────────────────────────
// 1. MINIMISE PATIENT WAIT TIME (weight: 5)
// ──────────────────────────────────────────────

/**
 * Earlier available slots score higher to reduce patient wait time.
 * Uses the number of hours from the start of operating hours.
 * A slot at 07:00 scores 1.0; a slot at 19:00 scores 0.0.
 *
 * For URGENT cases, the score is boosted to further prioritize quick placement.
 */
const minimiseWaitTime: SoftConstraint = {
  id: 'soft-minimise-wait-time',
  name: 'Minimise Wait Time',
  description: 'Prefer earlier available slots to reduce patient wait time',
  weight: 5,

  score(context: SchedulingContext): number {
    const { proposedSlot, tenantSettings, surgery } = context;
    const opStartHour = parseInt(tenantSettings.operatingHoursStart.split(':')[0], 10);
    const opEndHour = parseInt(tenantSettings.operatingHoursEnd.split(':')[0], 10);
    const totalOpHours = opEndHour - opStartHour;

    const hourOfDay = proposedSlot.start.getHours() + proposedSlot.start.getMinutes() / 60;
    const hoursFromStart = hourOfDay - opStartHour;

    // Linear decay: 1.0 at start of day → 0.0 at end of day
    let score = Math.max(0, Math.min(1, 1 - hoursFromStart / totalOpHours));

    // Boost for URGENT surgeries — heavily prefer earliest slots
    if (surgery.priority === 'URGENT') {
      score = Math.min(1.0, score * 1.3);
    }

    return score;
  },
};

// ──────────────────────────────────────────────
// 2. MAXIMISE OR UTILISATION (weight: 3)
// ──────────────────────────────────────────────

/**
 * Packing efficiency: prefer slots that minimise idle gaps.
 *
 * Strategy: Score inversely proportional to the idle gap before
 * this surgery. A slot placed right after the previous surgery scores 1.0;
 * a slot with hours of idle time scores low.
 *
 * Also considers overall room utilisation for the day.
 */
const maximiseUtilisation: SoftConstraint = {
  id: 'soft-maximise-utilisation',
  name: 'Maximise OR Utilisation',
  description: 'Fill gaps in schedule to maximise room utilisation (packing efficiency)',
  weight: 3,

  score(context: SchedulingContext): number {
    const { proposedSlot, room, existingSchedule, tenantSettings } = context;

    // Calculate idle gap before this slot
    const idleGap = getIdleGapBefore(room.id, proposedSlot.start, existingSchedule);

    // Ideal: 0-15min gap (cleaning buffer). Penalise larger gaps.
    const cleaningBuffer = tenantSettings.cleaningBufferMinutes ?? 15;
    let gapScore: number;
    if (idleGap <= cleaningBuffer) {
      gapScore = 1.0; // Perfectly packed
    } else if (idleGap <= 60) {
      gapScore = 0.7; // Small gap — acceptable
    } else if (idleGap <= 120) {
      gapScore = 0.4; // Moderate gap
    } else {
      gapScore = 0.1; // Large gap — wasteful
    }

    // Also factor in overall daily utilisation
    const opStartHour = parseInt(tenantSettings.operatingHoursStart.split(':')[0], 10);
    const opEndHour = parseInt(tenantSettings.operatingHoursEnd.split(':')[0], 10);
    const totalAvailableMinutes = (opEndHour - opStartHour) * 60;

    const dayStart = new Date(proposedSlot.start);
    dayStart.setHours(opStartHour, 0, 0, 0);
    const dayEnd = new Date(proposedSlot.start);
    dayEnd.setHours(opEndHour, 0, 0, 0);

    const bookedMinutes = getRoomBookedMinutes(room.id, existingSchedule, dayStart, dayEnd);
    const surgeryMinutes =
      (proposedSlot.end.getTime() - proposedSlot.start.getTime()) / 60_000;
    const projectedUtilisation =
      totalAvailableMinutes > 0
        ? (bookedMinutes + surgeryMinutes) / totalAvailableMinutes
        : 0;

    // Utilisation score: higher is better, but cap at 95% to avoid over-packing
    const utilScore = projectedUtilisation <= 0.95
      ? projectedUtilisation
      : 0.95 - (projectedUtilisation - 0.95) * 2; // Penalise over-packing

    // Combine: 60% gap efficiency + 40% overall utilisation
    return gapScore * 0.6 + Math.max(0, utilScore) * 0.4;
  },
};

// ──────────────────────────────────────────────
// 3. SURGEON PREFERRED START TIMES (weight: 2)
// ──────────────────────────────────────────────

/**
 * Adherence to surgeon's preferred availability windows.
 * Matches the proposed slot against the surgeon's shift blocks
 * (availabilitySchedule). Perfect overlap = 1.0; no overlap = 0.0.
 */
const surgeonPreferredTimes: SoftConstraint = {
  id: 'soft-surgeon-preferred-times',
  name: 'Surgeon Preferred Start Times',
  description: "Score higher when surgery aligns with the surgeon's preferred working hours",
  weight: 2,

  score(context: SchedulingContext): number {
    const { proposedSlot, assignedStaff, surgery } = context;

    const surgeon = assignedStaff.find((s) => s.id === surgery.surgeonId);
    if (!surgeon || !surgeon.availabilitySchedule?.length) {
      return 0.5; // No preference data — neutral
    }

    const dayOfWeek = proposedSlot.start.getDay();
    const slotStartMinutes =
      proposedSlot.start.getHours() * 60 + proposedSlot.start.getMinutes();
    const slotEndMinutes =
      proposedSlot.end.getHours() * 60 + proposedSlot.end.getMinutes();

    // Find matching shift blocks for this day of week
    const matchingShifts = surgeon.availabilitySchedule.filter(
      (block) => block.dayOfWeek === dayOfWeek,
    );

    if (matchingShifts.length === 0) {
      return 0.1; // Surgeon has no shifts this day — strongly discourage
    }

    // Check how well the proposed slot fits within preferred shifts
    let bestOverlap = 0;
    for (const shift of matchingShifts) {
      const shiftStart = parseInt(shift.startTime.split(':')[0], 10) * 60 +
        parseInt(shift.startTime.split(':')[1] || '0', 10);
      const shiftEnd = parseInt(shift.endTime.split(':')[0], 10) * 60 +
        parseInt(shift.endTime.split(':')[1] || '0', 10);

      const overlapStart = Math.max(slotStartMinutes, shiftStart);
      const overlapEnd = Math.min(slotEndMinutes, shiftEnd);
      const slotDuration = slotEndMinutes - slotStartMinutes;

      if (overlapEnd > overlapStart && slotDuration > 0) {
        const overlapRatio = (overlapEnd - overlapStart) / slotDuration;
        bestOverlap = Math.max(bestOverlap, overlapRatio);
      }
    }

    return bestOverlap;
  },
};

// ──────────────────────────────────────────────
// 4. COMPLEX AM SCHEDULING (weight: 2)
// ──────────────────────────────────────────────

/**
 * Complex/long surgeries (>180min) should be scheduled in the morning
 * to avoid late-day staff fatigue and to leave buffer for overruns.
 * Shorter surgeries are time-agnostic.
 */
const complexProcedureTiming: SoftConstraint = {
  id: 'soft-complex-procedure-timing',
  name: 'Complex Procedure AM Scheduling',
  description: 'Schedule complex/long surgeries earlier in the day to reduce fatigue risk',
  weight: 2,

  score(context: SchedulingContext): number {
    const { surgery, proposedSlot } = context;
    const duration = surgery.mlPredictedDurationMinutes ?? surgery.estimatedDurationMinutes;
    const hourOfDay = proposedSlot.start.getHours() + proposedSlot.start.getMinutes() / 60;

    if (duration > 180) {
      // Long/complex surgery — morning strongly preferred
      if (hourOfDay <= 9) return 1.0;
      if (hourOfDay <= 11) return 0.7;
      if (hourOfDay <= 13) return 0.4;
      return 0.1; // Afternoon — high fatigue risk
    }

    if (duration > 90) {
      // Medium surgery — slight morning preference
      if (hourOfDay <= 12) return 0.9;
      return 0.6;
    }

    // Short surgery — no strong time preference
    return 0.8;
  },
};

// ──────────────────────────────────────────────
// 5. SPECIALTY CLUSTERING (weight: 1)
// ──────────────────────────────────────────────

/**
 * Prefer scheduling same-specialty surgeries in the same room sequentially.
 * This reduces setup/cleanup time between different speciality configurations.
 */
const specialtyClustering: SoftConstraint = {
  id: 'soft-specialty-clustering',
  name: 'Specialty Clustering',
  description: 'Prefer same-specialty surgeries in the same room sequentially to minimise turnover',
  weight: 1,

  score(context: SchedulingContext): number {
    const { surgery, room, proposedSlot, existingSchedule } = context;
    const surgeryType = surgery.surgeryType.toLowerCase();

    // Find the closest preceding and following slots in this room
    let prevSlot: ScheduleSlot | null = null;
    let nextSlot: ScheduleSlot | null = null;

    for (const slot of existingSchedule) {
      if (slot.operatingRoomId !== room.id) continue;

      if (
        slot.endTime <= proposedSlot.start &&
        (!prevSlot || slot.endTime > prevSlot.endTime)
      ) {
        prevSlot = slot;
      }
      if (
        slot.startTime >= proposedSlot.end &&
        (!nextSlot || slot.startTime < nextSlot.startTime)
      ) {
        nextSlot = slot;
      }
    }

    // We can't check the surgery type of adjacent slots from ScheduleSlot alone,
    // so we give a bonus when the room's primary capability matches surgery type
    const roomMatchesSurgeryType = room.capabilities.some(
      (cap) => cap.toLowerCase() === surgeryType,
    );

    if (roomMatchesSurgeryType) {
      // Room is designated for this type — good clustering
      const adjacentCount = (prevSlot ? 1 : 0) + (nextSlot ? 1 : 0);
      if (adjacentCount === 2) return 1.0;
      if (adjacentCount === 1) return 0.8;
      return 0.6; // Room matches but no adjacents yet
    }

    return 0.3; // Room doesn't specialise in this type
  },
};

// ──────────────────────────────────────────────
// Provider — Registers all soft constraints
// ──────────────────────────────────────────────

@Injectable()
export class SoftConstraintsProvider {
  /** Return the ordered list of all soft constraints with assigned weights. */
  getAll(): SoftConstraint[] {
    return [
      minimiseWaitTime,       // w=5
      maximiseUtilisation,    // w=3
      surgeonPreferredTimes,  // w=2
      complexProcedureTiming, // w=2
      specialtyClustering,    // w=1
    ];
  }
}
