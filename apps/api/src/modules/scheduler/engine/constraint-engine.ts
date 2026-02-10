import { Injectable, Logger } from '@nestjs/common';
import type {
  SchedulingContext,
  ConstraintResult,
  HardConstraint,
  SoftConstraint,
  ConstraintRegistry,
  Surgery,
  ScheduleSlot,
  OperatingRoom,
  Staff,
  Equipment,
} from '@bytebros/common';
import { Priority } from '@bytebros/common';
import { HardConstraintsProvider } from './hard-constraints';
import { SoftConstraintsProvider } from './soft-constraints';

// ──────────────────────────────────────────────
// Public Result Types
// ──────────────────────────────────────────────

/** Severity level for validation violations. */
export type ViolationSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

/** A single violation reported by validate(). */
export interface Violation {
  /** Constraint ID that was violated. */
  constraintId: string;
  /** Type: 'hard' or 'soft'. */
  type: 'hard' | 'soft';
  /** Severity: CRITICAL for hard violations, WARNING/INFO for poor soft scores. */
  severity: ViolationSeverity;
  /** Human-readable message. */
  message: string;
  /** Machine-readable code for UI/API consumers. */
  code?: string;
}

/** The result returned by the engine after evaluating a candidate. */
export interface OptimalityResult {
  /** Whether all hard constraints are satisfied. */
  feasible: boolean;
  /** Weighted soft score between 0.0 and 1.0 (only meaningful when feasible). */
  score: number;
  /** List of all violations (hard + soft). */
  violations: Violation[];
  /** Per-constraint breakdown for debugging / UI display. */
  breakdown: {
    hardResults: { constraintId: string; name: string; satisfied: boolean; reason?: string }[];
    softResults: { constraintId: string; name: string; weight: number; score: number }[];
  };
}

/** Result of an emergency bump operation. */
export interface BumpResult {
  /** Whether the emergency could be inserted without creating new hard violations. */
  success: boolean;
  /** The slot assigned to the emergency surgery. */
  emergencySlot?: { roomId: string; start: Date; end: Date };
  /** Surgeries that were displaced, with new proposed slots and explanations. */
  bumpedSurgeries: BumpedSurgery[];
  /** Updated schedule after the bump chain. */
  updatedSchedule: ScheduleSlot[];
}

export interface BumpedSurgery {
  surgeryId: string;
  originalStart: Date;
  originalEnd: Date;
  newStart: Date;
  newEnd: Date;
  roomId: string;
  /** Human-readable explanation of why this surgery was delayed. */
  explanation: string;
}

/** Full state passed into the engine (pure data, no DB calls). */
export interface ScheduleState {
  surgeries: Surgery[];
  staff: Staff[];
  rooms: OperatingRoom[];
  equipment: Equipment[];
  existingSchedule: ScheduleSlot[];
  tenantSettings: {
    operatingHoursStart: string;
    operatingHoursEnd: string;
    cleaningBufferMinutes: number;
    maxDailyEmergencySlots: number;
    timezone: string;
  };
}

// ──────────────────────────────────────────────
// SOFT SCORE THRESHOLD for violation reporting
// ──────────────────────────────────────────────
const SOFT_SCORE_WARNING_THRESHOLD = 0.4;
const SOFT_SCORE_INFO_THRESHOLD = 0.6;

// ──────────────────────────────────────────────
// Constraint Satisfaction Engine
// ──────────────────────────────────────────────

/**
 * Central Constraint Satisfaction Problem (CSP) Engine.
 *
 * **Pure function architecture**: The engine receives all data as input
 * and returns results without calling the database. This makes it
 * testable, deterministic, and reusable.
 *
 * Logical Flow:
 *   1. **Hard Filter (Gatekeeper)** — validateHard() rejects invalid candidates.
 *   2. **Soft Scorer (Refiner)** — computeSoftScore() ranks valid candidates.
 *   3. **Emergency Override (Disrupter)** — handleEmergency() performs
 *      bump-and-reschedule when a Priority.EMERGENCY arrives.
 */
@Injectable()
export class ConstraintEngine implements ConstraintRegistry {
  private readonly logger = new Logger(ConstraintEngine.name);

  hardConstraints: HardConstraint[];
  softConstraints: SoftConstraint[];

  constructor(
    private readonly hardProvider: HardConstraintsProvider,
    private readonly softProvider: SoftConstraintsProvider,
  ) {
    this.hardConstraints = this.hardProvider.getAll();
    this.softConstraints = this.softProvider.getAll();
    this.logger.log(
      `Engine loaded: ${this.hardConstraints.length} hard + ${this.softConstraints.length} soft constraints`,
    );
  }

  // ────────────── Registry Methods ──────────────

  addHardConstraint(constraint: HardConstraint): void {
    this.hardConstraints.push(constraint);
  }

  addSoftConstraint(constraint: SoftConstraint): void {
    this.softConstraints.push(constraint);
  }

  // ──────────────────────────────────────────────
  // 1. HARD FILTER — The Gatekeeper
  // ──────────────────────────────────────────────

  /**
   * Validate a proposed scheduling assignment against ALL hard constraints.
   * @returns Array of failing constraint results. Empty array = valid.
   */
  validateHard(context: SchedulingContext): ConstraintResult[] {
    const failures: ConstraintResult[] = [];

    for (const constraint of this.hardConstraints) {
      const result = constraint.evaluate(context);
      if (!result.satisfied) {
        this.logger.warn(`Hard constraint FAILED: [${constraint.id}] ${constraint.name} — ${result.reason}`);
        failures.push({
          ...result,
          code: result.code ?? constraint.id,
        });
      }
    }

    return failures;
  }

  // ──────────────────────────────────────────────
  // 2. SOFT SCORER — The Refiner
  // ──────────────────────────────────────────────

  /**
   * Compute total weighted soft score (higher = better).
   * Only call after hard constraints are satisfied.
   *
   * Formula: Score = Σ( w_i × score_i ) / Σ( w_i )
   *
   * @returns Normalised score between 0.0 and 1.0.
   */
  computeSoftScore(context: SchedulingContext): number {
    let totalScore = 0;
    let totalWeight = 0;

    for (const constraint of this.softConstraints) {
      const rawScore = constraint.score(context);
      // Clamp to [0, 1]
      const score = Math.max(0, Math.min(1, rawScore));
      totalScore += score * constraint.weight;
      totalWeight += constraint.weight;
    }

    return totalWeight > 0 ? totalScore / totalWeight : 0;
  }

  // ──────────────────────────────────────────────
  // FULL VALIDATION — Hard + Soft combined
  // ──────────────────────────────────────────────

  /**
   * Comprehensive validation returning a list of violations with
   * type, severity, and message.
   *
   * - Hard constraint failures → CRITICAL violations.
   * - Soft constraint scores below thresholds → WARNING / INFO violations.
   *
   * @returns Array of Violation objects (empty = perfect candidate).
   */
  validate(context: SchedulingContext): Violation[] {
    const violations: Violation[] = [];

    // Hard constraint violations
    for (const constraint of this.hardConstraints) {
      const result = constraint.evaluate(context);
      if (!result.satisfied) {
        violations.push({
          constraintId: constraint.id,
          type: 'hard',
          severity: 'CRITICAL',
          message: result.reason ?? `Hard constraint "${constraint.name}" violated`,
          code: result.code,
        });
      }
    }

    // Soft constraint violations (low scores)
    for (const constraint of this.softConstraints) {
      const score = Math.max(0, Math.min(1, constraint.score(context)));
      if (score < SOFT_SCORE_WARNING_THRESHOLD) {
        violations.push({
          constraintId: constraint.id,
          type: 'soft',
          severity: 'WARNING',
          message: `Poor score (${score.toFixed(2)}) for "${constraint.name}" — consider a better slot`,
          code: `LOW_SCORE_${constraint.id.toUpperCase().replace(/-/g, '_')}`,
        });
      } else if (score < SOFT_SCORE_INFO_THRESHOLD) {
        violations.push({
          constraintId: constraint.id,
          type: 'soft',
          severity: 'INFO',
          message: `Suboptimal score (${score.toFixed(2)}) for "${constraint.name}"`,
          code: `SUBOPTIMAL_${constraint.id.toUpperCase().replace(/-/g, '_')}`,
        });
      }
    }

    return violations;
  }

  // ──────────────────────────────────────────────
  // OPTIMALITY RESULT — Complete evaluation
  // ──────────────────────────────────────────────

  /**
   * Full evaluation: hard validation + soft scoring + detailed breakdown.
   * Returns an OptimalityResult with feasibility, score, violations, and breakdown.
   */
  evaluate(context: SchedulingContext): OptimalityResult {
    const hardResults = this.hardConstraints.map((c) => {
      const result = c.evaluate(context);
      return {
        constraintId: c.id,
        name: c.name,
        satisfied: result.satisfied,
        reason: result.reason,
      };
    });

    const softResults = this.softConstraints.map((c) => ({
      constraintId: c.id,
      name: c.name,
      weight: c.weight,
      score: Math.max(0, Math.min(1, c.score(context))),
    }));

    const feasible = hardResults.every((r) => r.satisfied);
    const score = feasible ? this.computeSoftScore(context) : 0;
    const violations = this.validate(context);

    return { feasible, score, violations, breakdown: { hardResults, softResults } };
  }

  // ──────────────────────────────────────────────
  // BEST SLOT FINDER
  // ──────────────────────────────────────────────

  /**
   * Find the best slot from a list of candidates.
   *
   * Algorithm:
   *   1. Reject candidates that violate any hard constraint.
   *   2. Score remaining candidates by weighted soft constraints.
   *   3. Return the highest-scoring candidate.
   *
   * @returns The best candidate with its score, or null if none are feasible.
   */
  findBestSlot(
    candidates: SchedulingContext[],
  ): { context: SchedulingContext; score: number; violations: Violation[] } | null {
    let best: { context: SchedulingContext; score: number; violations: Violation[] } | null = null;

    for (const candidate of candidates) {
      // Step 1: Hard filter
      const hardFailures = this.validateHard(candidate);
      if (hardFailures.length > 0) {
        this.logger.debug(
          `Candidate rejected: room=${candidate.room.id} start=${candidate.proposedSlot.start.toISOString()} — ${hardFailures.length} hard violations`,
        );
        continue;
      }

      // Step 2: Soft scoring
      const score = this.computeSoftScore(candidate);
      const violations = this.validate(candidate);

      if (!best || score > best.score) {
        best = { context: candidate, score, violations };
      }
    }

    if (best) {
      this.logger.log(
        `Best slot found: room=${best.context.room.id} start=${best.context.proposedSlot.start.toISOString()} score=${best.score.toFixed(3)}`,
      );
    } else {
      this.logger.warn('No feasible slot found among candidates');
    }

    return best;
  }

  // ──────────────────────────────────────────────
  // 3. EMERGENCY OVERRIDE — The Disrupter
  //
  // "Bump & Reschedule" Algorithm
  // ──────────────────────────────────────────────

  /**
   * Handle an emergency surgery insertion by bumping the least-disruptive
   * elective surgery from the required OR.
   *
   * Recursive approach:
   *   1. Find the first room that matches the emergency's surgery type.
   *   2. Identify the ELECTIVE surgery in the conflict zone.
   *   3. Remove the elective from the schedule and insert the emergency.
   *   4. Find a new valid slot for the bumped elective.
   *   5. Re-validate the entire chain to ensure no cascading hard violations.
   *
   * @param emergency - The emergency surgery to insert.
   * @param state     - The current schedule state (pure data).
   * @returns BumpResult with success flag, bumped surgeries, and updated schedule.
   */
  handleEmergency(emergency: Surgery, state: ScheduleState): BumpResult {
    this.logger.warn(`EMERGENCY: Inserting surgery ${emergency.id} (${emergency.surgeryType})`);

    if (emergency.priority !== Priority.EMERGENCY) {
      return {
        success: false,
        bumpedSurgeries: [],
        updatedSchedule: state.existingSchedule,
      };
    }

    const emergencyDurationMs = emergency.estimatedDurationMinutes * 60_000;
    const now = new Date();
    const schedule = [...state.existingSchedule]; // Mutable copy

    // Step 1: Find capable rooms sorted by best fit
    const capableRooms = state.rooms.filter((r) =>
      r.capabilities.some(
        (cap) => cap.toLowerCase() === emergency.surgeryType.toLowerCase(),
      ),
    );

    if (capableRooms.length === 0) {
      this.logger.error(`No room capable of "${emergency.surgeryType}" found`);
      return { success: false, bumpedSurgeries: [], updatedSchedule: schedule };
    }

    const bumpedSurgeries: BumpedSurgery[] = [];

    // Try each capable room
    for (const room of capableRooms) {
      // Step 2: Build the emergency context and check if it fits without bumping
      const emergencyStart = now;
      const emergencyEnd = new Date(now.getTime() + emergencyDurationMs);

      const emergencyContext = this.buildContext(
        emergency,
        room,
        { start: emergencyStart, end: emergencyEnd },
        state,
        schedule,
      );

      const hardFailures = this.validateHard(emergencyContext);

      if (hardFailures.length === 0) {
        // Fits without bumping — best case!
        const newSlot = this.createSlot(emergency, room.id, emergencyStart, emergencyEnd);
        schedule.push(newSlot);

        return {
          success: true,
          emergencySlot: { roomId: room.id, start: emergencyStart, end: emergencyEnd },
          bumpedSurgeries: [],
          updatedSchedule: schedule,
        };
      }

      // Step 3: Find elective surgeries in this room that can be bumped
      const conflictingSlots = schedule
        .filter(
          (slot) =>
            slot.operatingRoomId === room.id &&
            slot.startTime < emergencyEnd &&
            slot.endTime > emergencyStart,
        )
        .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

      // Only bump ELECTIVE surgeries
      const bumpable = conflictingSlots.filter((slot) => {
        const surgery = state.surgeries.find((s) => s.id === slot.surgeryId);
        return surgery?.priority === Priority.ELECTIVE;
      });

      if (bumpable.length === 0) continue; // Can't bump non-elective — try next room

      // Step 4: Pick the least-disruptive surgery to bump
      // Heuristic: bump the shortest elective (least schedule disruption)
      const toBump = bumpable.sort(
        (a, b) =>
          (a.endTime.getTime() - a.startTime.getTime()) -
          (b.endTime.getTime() - b.startTime.getTime()),
      )[0];

      const bumpedSurgery = state.surgeries.find((s) => s.id === toBump.surgeryId);
      if (!bumpedSurgery) continue;

      // Remove the bumped slot from schedule
      const bumpedIndex = schedule.findIndex((s) => s.id === toBump.id);
      if (bumpedIndex !== -1) schedule.splice(bumpedIndex, 1);

      // Insert the emergency slot
      const emergencySlot = this.createSlot(emergency, room.id, emergencyStart, emergencyEnd);
      schedule.push(emergencySlot);

      // Step 5: Re-validate emergency insertion
      const revalidateCtx = this.buildContext(
        emergency,
        room,
        { start: emergencyStart, end: emergencyEnd },
        state,
        schedule.filter((s) => s.id !== emergencySlot.id), // Exclude self
      );
      const revalidation = this.validateHard(revalidateCtx);

      if (revalidation.length > 0) {
        // Undo and try next room
        schedule.splice(schedule.indexOf(emergencySlot), 1);
        schedule.push(toBump); // Restore
        continue;
      }

      // Step 6: Find a new slot for the bumped elective using recursive search
      const newSlot = this.findRescheduleSlot(bumpedSurgery, state, schedule);
      if (newSlot) {
        schedule.push(newSlot);
        bumpedSurgeries.push({
          surgeryId: bumpedSurgery.id,
          originalStart: toBump.startTime,
          originalEnd: toBump.endTime,
          newStart: newSlot.startTime,
          newEnd: newSlot.endTime,
          roomId: newSlot.operatingRoomId,
          explanation: `Surgery "${bumpedSurgery.surgeryType}" for patient ${bumpedSurgery.patientId} was rescheduled from ${toBump.startTime.toISOString()} to ${newSlot.startTime.toISOString()} to accommodate EMERGENCY surgery ${emergency.id}. Original room: ${room.name}. New time selected as the earliest valid slot that satisfies all hard constraints.`,
        });
      } else {
        bumpedSurgeries.push({
          surgeryId: bumpedSurgery.id,
          originalStart: toBump.startTime,
          originalEnd: toBump.endTime,
          newStart: toBump.startTime, // Placeholder — needs manual reschedule
          newEnd: toBump.endTime,
          roomId: toBump.operatingRoomId,
          explanation: `Surgery "${bumpedSurgery.surgeryType}" for patient ${bumpedSurgery.patientId} was displaced by EMERGENCY surgery ${emergency.id} but no automatic reschedule slot was found. Manual rescheduling required.`,
        });
      }

      // Step 7: Final full-chain re-validation
      const chainValid = this.revalidateChain(schedule, state);
      if (!chainValid) {
        this.logger.warn('Bump chain created new violations — reverting');
        // Revert: remove emergency + reschedule, restore original
        schedule.length = 0;
        schedule.push(...state.existingSchedule);
        bumpedSurgeries.length = 0;
        continue;
      }

      return {
        success: true,
        emergencySlot: { roomId: room.id, start: emergencyStart, end: emergencyEnd },
        bumpedSurgeries,
        updatedSchedule: schedule,
      };
    }

    // Exhausted all rooms
    this.logger.error(`Could not insert emergency surgery ${emergency.id} in any room`);
    return { success: false, bumpedSurgeries, updatedSchedule: state.existingSchedule };
  }

  // ──────────────────────────────────────────────
  // UTILITY: calculateOptimalityScore()
  // ──────────────────────────────────────────────

  /**
   * Calculate the overall optimality score for a complete schedule.
   * Evaluates every slot in the schedule against both hard and soft constraints,
   * then returns an aggregate score.
   *
   * @returns A value between 0.0 (terrible) and 1.0 (optimal).
   */
  calculateOptimalityScore(state: ScheduleState): number {
    if (state.existingSchedule.length === 0) return 1.0; // Empty schedule is trivially optimal

    let totalScore = 0;
    let feasibleCount = 0;
    let totalCount = 0;

    for (const slot of state.existingSchedule) {
      const surgery = state.surgeries.find((s) => s.id === slot.surgeryId);
      if (!surgery) continue;

      const room = state.rooms.find((r) => r.id === slot.operatingRoomId);
      if (!room) continue;

      totalCount++;

      const context = this.buildContext(
        surgery,
        room,
        { start: slot.startTime, end: slot.endTime },
        state,
        state.existingSchedule.filter((s) => s.id !== slot.id), // Exclude self
      );

      const hardFailures = this.validateHard(context);
      if (hardFailures.length === 0) {
        feasibleCount++;
        totalScore += this.computeSoftScore(context);
      }
      // Hard violations contribute 0 to score
    }

    if (totalCount === 0) return 1.0;

    // Combine feasibility ratio (50%) + average soft score of feasible slots (50%)
    const feasibilityRatio = feasibleCount / totalCount;
    const avgSoftScore = feasibleCount > 0 ? totalScore / feasibleCount : 0;

    return feasibilityRatio * 0.5 + avgSoftScore * 0.5;
  }

  // ──────────────────────────────────────────────
  // PRIVATE HELPERS
  // ──────────────────────────────────────────────

  /**
   * Build a SchedulingContext from components. Resolves staff and equipment
   * from the state for the given surgery.
   */
  private buildContext(
    surgery: Surgery,
    room: OperatingRoom,
    proposedSlot: { start: Date; end: Date },
    state: ScheduleState,
    existingSchedule: ScheduleSlot[],
  ): SchedulingContext {
    // Resolve assigned staff
    const assignedStaff = state.staff.filter(
      (s) =>
        s.id === surgery.surgeonId ||
        s.id === surgery.anesthesiologistId,
    );

    // Resolve required equipment
    const requiredEquipment = state.equipment.filter((e) =>
      surgery.requiredEquipment.includes(e.id),
    );

    return {
      surgery,
      room,
      proposedSlot,
      assignedStaff,
      requiredEquipment,
      existingSchedule,
      tenantSettings: state.tenantSettings,
    };
  }

  /**
   * Create a ScheduleSlot for a surgery at the given time.
   */
  private createSlot(
    surgery: Surgery,
    roomId: string,
    start: Date,
    end: Date,
  ): ScheduleSlot {
    return {
      id: `slot-${surgery.id}-${start.getTime()}`,
      surgeryId: surgery.id,
      operatingRoomId: roomId,
      startTime: start,
      endTime: end,
      cleaningEndTime: new Date(end.getTime() + 15 * 60_000), // Default 15min cleaning
      staffAssignments: [
        { staffId: surgery.surgeonId, role: 'SURGEON' as any },
        ...(surgery.anesthesiologistId
          ? [{ staffId: surgery.anesthesiologistId, role: 'ANESTHESIOLOGIST' as any }]
          : []),
      ],
    };
  }

  /**
   * Find the next valid slot for a displaced (bumped) elective surgery.
   * Searches across all capable rooms starting from the current time.
   */
  private findRescheduleSlot(
    surgery: Surgery,
    state: ScheduleState,
    currentSchedule: ScheduleSlot[],
  ): ScheduleSlot | null {
    const durationMs = surgery.estimatedDurationMinutes * 60_000;
    const opStart = parseInt(state.tenantSettings.operatingHoursStart.split(':')[0], 10);
    const opEnd = parseInt(state.tenantSettings.operatingHoursEnd.split(':')[0], 10);

    // Try capable rooms
    const capableRooms = state.rooms.filter((r) =>
      r.capabilities.some(
        (cap) => cap.toLowerCase() === surgery.surgeryType.toLowerCase(),
      ),
    );

    // Generate candidate start times: every 30 minutes within operating hours
    const today = new Date();
    const candidates: { room: OperatingRoom; start: Date; end: Date }[] = [];

    for (const room of capableRooms) {
      for (let hour = opStart; hour < opEnd; hour++) {
        for (const minute of [0, 30]) {
          const start = new Date(today);
          start.setHours(hour, minute, 0, 0);
          const end = new Date(start.getTime() + durationMs);

          // Ensure end is within operating hours
          if (end.getHours() > opEnd || (end.getHours() === opEnd && end.getMinutes() > 0)) {
            continue;
          }

          // Skip past times
          if (start <= today) continue;

          candidates.push({ room, start, end });
        }
      }
    }

    // Sort by start time (earliest first)
    candidates.sort((a, b) => a.start.getTime() - b.start.getTime());

    // Find first candidate that passes hard constraints
    for (const { room, start, end } of candidates) {
      const context = this.buildContext(
        surgery,
        room,
        { start, end },
        state,
        currentSchedule,
      );

      const failures = this.validateHard(context);
      if (failures.length === 0) {
        return this.createSlot(surgery, room.id, start, end);
      }
    }

    return null; // No valid slot found
  }

  /**
   * Re-validate the entire schedule to ensure no cascading hard violations.
   * Used after the bump chain to confirm schedule integrity.
   */
  private revalidateChain(schedule: ScheduleSlot[], state: ScheduleState): boolean {
    for (const slot of schedule) {
      const surgery = state.surgeries.find((s) => s.id === slot.surgeryId);
      if (!surgery) continue;

      const room = state.rooms.find((r) => r.id === slot.operatingRoomId);
      if (!room) continue;

      const context = this.buildContext(
        surgery,
        room,
        { start: slot.startTime, end: slot.endTime },
        state,
        schedule.filter((s) => s.id !== slot.id),
      );

      const failures = this.validateHard(context);
      if (failures.length > 0) {
        this.logger.warn(
          `Chain validation failed for surgery ${surgery.id}: ${failures.map((f) => f.reason).join('; ')}`,
        );
        return false;
      }
    }
    return true;
  }
}
