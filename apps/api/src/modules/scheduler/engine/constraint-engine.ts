import { Injectable, Logger } from '@nestjs/common';
import type {
  SchedulingContext,
  ConstraintResult,
  HardConstraint,
  SoftConstraint,
  ConstraintRegistry,
} from '@bytebros/common';
import { HardConstraintsProvider } from './hard-constraints';
import { SoftConstraintsProvider } from './soft-constraints';

/**
 * Constraint Satisfaction Engine
 *
 * Central evaluator that checks all hard constraints and computes
 * weighted soft constraint scores for candidate scheduling assignments.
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
      `Loaded ${this.hardConstraints.length} hard + ${this.softConstraints.length} soft constraints`,
    );
  }

  addHardConstraint(constraint: HardConstraint): void {
    this.hardConstraints.push(constraint);
  }

  addSoftConstraint(constraint: SoftConstraint): void {
    this.softConstraints.push(constraint);
  }

  /**
   * Validate against all hard constraints.
   * @returns Array of failing constraint results. Empty = valid.
   */
  validateHard(context: SchedulingContext): ConstraintResult[] {
    const failures: ConstraintResult[] = [];

    for (const constraint of this.hardConstraints) {
      const result = constraint.evaluate(context);
      if (!result.satisfied) {
        this.logger.warn(`Hard constraint failed: ${constraint.name} — ${result.reason}`);
        failures.push(result);
      }
    }

    return failures;
  }

  /**
   * Compute total weighted soft score (higher = better).
   */
  computeSoftScore(context: SchedulingContext): number {
    let totalScore = 0;
    let totalWeight = 0;

    for (const constraint of this.softConstraints) {
      const score = constraint.score(context);
      totalScore += score * constraint.weight;
      totalWeight += constraint.weight;
    }

    return totalWeight > 0 ? totalScore / totalWeight : 0;
  }

  /**
   * Find the best slot from a list of candidates.
   */
  findBestSlot(
    candidates: SchedulingContext[],
  ): { context: SchedulingContext; score: number } | null {
    let bestCandidate: { context: SchedulingContext; score: number } | null = null;

    for (const candidate of candidates) {
      // Step 1: Check hard constraints
      const failures = this.validateHard(candidate);
      if (failures.length > 0) continue;

      // Step 2: Score soft constraints
      const score = this.computeSoftScore(candidate);

      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = { context: candidate, score };
      }
    }

    return bestCandidate;
  }
}
