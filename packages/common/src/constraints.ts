// ──────────────────────────────────────────────
// @bytebros/common — Constraint Satisfaction Engine Interfaces
// ──────────────────────────────────────────────
//
// The OR Scheduler uses a Constraint Satisfaction Problem (CSP) approach.
// Constraints are split into two categories:
//
//   HardConstraint  — MUST be satisfied. Violation = invalid schedule.
//   SoftConstraint  — SHOULD be optimised. Violation = lower score.
//
// The scheduler iterates over candidate slot assignments and:
//   1. Rejects any assignment that violates a HardConstraint.
//   2. Scores remaining candidates by the weighted sum of SoftConstraints.
//   3. Picks the candidate with the highest score.
// ──────────────────────────────────────────────

import type { Surgery, OperatingRoom, Staff, Equipment, ScheduleSlot } from './types';

/** Context passed into every constraint evaluation */
export interface SchedulingContext {
  /** The surgery being scheduled */
  surgery: Surgery;

  /** The candidate operating room */
  room: OperatingRoom;

  /** The candidate time slot (start & end) */
  proposedSlot: {
    start: Date;
    end: Date;
  };

  /** All staff assigned / proposed for this surgery */
  assignedStaff: Staff[];

  /** Equipment required and its current state */
  requiredEquipment: Equipment[];

  /** Already-committed schedule for the same day (to check overlaps) */
  existingSchedule: ScheduleSlot[];

  /** Tenant-level settings (operating hours, buffers, etc.) */
  tenantSettings: {
    operatingHoursStart: string;
    operatingHoursEnd: string;
    cleaningBufferMinutes: number;
    maxDailyEmergencySlots: number;
    timezone: string;
  };
}

/** Result of evaluating a single constraint */
export interface ConstraintResult {
  /** Whether the constraint is satisfied */
  satisfied: boolean;

  /** Human-readable reason on failure */
  reason?: string;

  /** Machine-readable code for UI mapping */
  code?: string;
}

// ──────────────────────────────────────────────
//  HARD CONSTRAINTS — Must be satisfied
// ──────────────────────────────────────────────

/**
 * A hard constraint that **must** be satisfied for a scheduling
 * assignment to be valid.
 *
 * Examples:
 *   - Room is not double-booked
 *   - Surgeon is available during the slot
 *   - Required equipment is sterile & available
 *   - Slot falls within OR operating hours
 *   - Emergency slots are not exceeded
 */
export interface HardConstraint {
  /** Unique identifier for this constraint */
  readonly id: string;

  /** Display name */
  readonly name: string;

  /** Description of what this constraint enforces */
  readonly description: string;

  /**
   * Evaluate whether the proposed scheduling context satisfies
   * this hard constraint.
   *
   * @returns `ConstraintResult` with `satisfied: true` if valid.
   */
  evaluate(context: SchedulingContext): ConstraintResult;
}

// ──────────────────────────────────────────────
//  SOFT CONSTRAINTS — Optimisation objectives
// ──────────────────────────────────────────────

/**
 * A soft constraint that contributes a **score** to the objective function.
 * Higher is better. The scheduler maximises the total weighted score
 * across all soft constraints.
 *
 * Examples:
 *   - Surgeon preference for specific rooms       (weight = 2)
 *   - Minimise patient wait time                  (weight = 5)
 *   - Maximise OR utilisation                     (weight = 3)
 *   - Cluster same-specialty surgeries together   (weight = 1)
 *   - Prefer morning slots for complex procedures (weight = 2)
 */
export interface SoftConstraint {
  /** Unique identifier */
  readonly id: string;

  /** Display name */
  readonly name: string;

  /** Description */
  readonly description: string;

  /**
   * Relative importance of this soft constraint.
   * Used as a multiplier on the returned score.
   */
  readonly weight: number;

  /**
   * Score the proposed assignment.
   *
   * @returns A normalised score between 0.0 (worst) and 1.0 (best).
   */
  score(context: SchedulingContext): number;
}

// ──────────────────────────────────────────────
//  CONSTRAINT REGISTRY — Collect all constraints
// ──────────────────────────────────────────────

export interface ConstraintRegistry {
  hardConstraints: HardConstraint[];
  softConstraints: SoftConstraint[];

  /** Register a new hard constraint */
  addHardConstraint(constraint: HardConstraint): void;

  /** Register a new soft constraint */
  addSoftConstraint(constraint: SoftConstraint): void;

  /**
   * Validate a proposed assignment against all hard constraints.
   * @returns Array of failed constraint results (empty = valid).
   */
  validateHard(context: SchedulingContext): ConstraintResult[];

  /**
   * Compute the total weighted soft score for a proposed assignment.
   * Only call after hard constraints are satisfied.
   */
  computeSoftScore(context: SchedulingContext): number;
}
