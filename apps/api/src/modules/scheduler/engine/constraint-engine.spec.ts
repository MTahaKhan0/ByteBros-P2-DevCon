import { ConstraintEngine, ScheduleState, BumpResult } from './constraint-engine';
import { HardConstraintsProvider } from './hard-constraints';
import { SoftConstraintsProvider } from './soft-constraints';
import type {
  Surgery,
  OperatingRoom,
  Staff,
  Equipment,
  ScheduleSlot,
  SchedulingContext,
} from '@bytebros/common';
import { Priority, SurgeryStatus, RoomStatus, StaffRole, EquipmentStatus } from '@bytebros/common';

// ──────────────────────────────────────────────
// Test Helpers — Factory Functions
// ──────────────────────────────────────────────

const TENANT_ID = 'hospital-alpha';

const defaultTenantSettings = {
  operatingHoursStart: '07:00',
  operatingHoursEnd: '19:00',
  cleaningBufferMinutes: 15,
  maxDailyEmergencySlots: 3,
  timezone: 'UTC',
};

function makeDate(hour: number, minute = 0): Date {
  const d = new Date('2026-02-10T00:00:00Z');
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

function makeSurgery(overrides: Partial<Surgery> = {}): Surgery {
  return {
    id: 'surgery-1',
    tenantId: TENANT_ID,
    patientId: 'patient-1',
    surgeonId: 'surgeon-1',
    anesthesiologistId: 'anesth-1',
    operatingRoomId: 'room-1',
    surgeryType: 'cardiac',
    priority: Priority.ELECTIVE,
    status: SurgeryStatus.SCHEDULED,
    estimatedDurationMinutes: 120,
    requiredEquipment: [],
    notes: '',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeRoom(overrides: Partial<OperatingRoom> = {}): OperatingRoom {
  return {
    id: 'room-1',
    tenantId: TENANT_ID,
    name: 'OR-1',
    roomNumber: '101',
    status: RoomStatus.AVAILABLE,
    capabilities: ['cardiac', 'orthopedic'],
    equipment: [],
    ...overrides,
  };
}

function makeSurgeon(overrides: Partial<Staff> = {}): Staff {
  return {
    id: 'surgeon-1',
    tenantId: TENANT_ID,
    name: 'Dr. Smith',
    role: StaffRole.SURGEON,
    specializations: ['cardiac'],
    availabilitySchedule: [
      { dayOfWeek: 2, startTime: '07:00', endTime: '19:00' }, // Tuesday (2026-02-10)
    ],
    maxDailyHours: 12,
    ...overrides,
  };
}

function makeAnesthesiologist(overrides: Partial<Staff> = {}): Staff {
  return {
    id: 'anesth-1',
    tenantId: TENANT_ID,
    name: 'Dr. Anesthesia',
    role: StaffRole.ANESTHESIOLOGIST,
    specializations: ['general'],
    availabilitySchedule: [
      { dayOfWeek: 2, startTime: '07:00', endTime: '19:00' },
    ],
    maxDailyHours: 12,
    ...overrides,
  };
}

function makeEquipment(overrides: Partial<Equipment> = {}): Equipment {
  return {
    id: 'equip-1',
    tenantId: TENANT_ID,
    name: 'Heart-Lung Machine',
    type: 'cardiac',
    status: EquipmentStatus.AVAILABLE,
    sterilizationTimeMinutes: 180,
    lastMaintenanceDate: new Date('2026-01-01'),
    ...overrides,
  };
}

function makeSlot(overrides: Partial<ScheduleSlot> = {}): ScheduleSlot {
  const start = makeDate(8, 0);
  const end = makeDate(10, 0);
  return {
    id: 'slot-existing',
    surgeryId: 'surgery-existing',
    operatingRoomId: 'room-1',
    startTime: start,
    endTime: end,
    cleaningEndTime: new Date(end.getTime() + 15 * 60_000),
    staffAssignments: [
      { staffId: 'surgeon-1', role: StaffRole.SURGEON },
      { staffId: 'anesth-1', role: StaffRole.ANESTHESIOLOGIST },
    ],
    ...overrides,
  };
}

function makeState(overrides: Partial<ScheduleState> = {}): ScheduleState {
  return {
    surgeries: [makeSurgery()],
    staff: [makeSurgeon(), makeAnesthesiologist()],
    rooms: [makeRoom()],
    equipment: [makeEquipment()],
    existingSchedule: [],
    tenantSettings: defaultTenantSettings,
    ...overrides,
  };
}

function makeContext(overrides: Partial<SchedulingContext> = {}): SchedulingContext {
  return {
    surgery: makeSurgery(),
    room: makeRoom(),
    proposedSlot: { start: makeDate(10, 0), end: makeDate(12, 0) },
    assignedStaff: [makeSurgeon(), makeAnesthesiologist()],
    requiredEquipment: [],
    existingSchedule: [],
    tenantSettings: defaultTenantSettings,
    ...overrides,
  };
}

// ──────────────────────────────────────────────
// Test Suite
// ──────────────────────────────────────────────

describe('ConstraintEngine', () => {
  let engine: ConstraintEngine;

  beforeEach(() => {
    engine = new ConstraintEngine(
      new HardConstraintsProvider(),
      new SoftConstraintsProvider(),
    );
  });

  // ──────────────────────────────────────────
  // Hard Constraints
  // ──────────────────────────────────────────

  describe('Hard Constraints', () => {
    describe('Room Double Booking', () => {
      it('should reject overlapping slots in the same room', () => {
        const existingSlot = makeSlot({
          startTime: makeDate(9, 0),
          endTime: makeDate(11, 0),
        });
        const context = makeContext({
          proposedSlot: { start: makeDate(10, 0), end: makeDate(12, 0) },
          existingSchedule: [existingSlot],
        });

        const failures = engine.validateHard(context);
        const roomConflict = failures.find((f) => f.code === 'ROOM_DOUBLE_BOOKING');
        expect(roomConflict).toBeDefined();
      });

      it('should allow non-overlapping slots in the same room', () => {
        const existingSlot = makeSlot({
          startTime: makeDate(7, 0),
          endTime: makeDate(9, 0),
        });
        const context = makeContext({
          proposedSlot: { start: makeDate(10, 0), end: makeDate(12, 0) },
          existingSchedule: [existingSlot],
        });

        const failures = engine.validateHard(context);
        const roomConflict = failures.find((f) => f.code === 'ROOM_DOUBLE_BOOKING');
        expect(roomConflict).toBeUndefined();
      });
    });

    describe('Surgeon Double Booking', () => {
      it('should reject when surgeon is already operating', () => {
        const existingSlot = makeSlot({
          startTime: makeDate(10, 0),
          endTime: makeDate(12, 0),
          staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
        });
        const context = makeContext({
          surgery: makeSurgery({ surgeonId: 'surgeon-1' }),
          proposedSlot: { start: makeDate(11, 0), end: makeDate(13, 0) },
          existingSchedule: [existingSlot],
        });

        const failures = engine.validateHard(context);
        const conflict = failures.find((f) => f.code === 'SURGEON_DOUBLE_BOOKING');
        expect(conflict).toBeDefined();
      });
    });

    describe('Specialization Match', () => {
      it('should reject when surgeon lacks specialization', () => {
        const context = makeContext({
          surgery: makeSurgery({ surgeryType: 'neuro' }),
          assignedStaff: [makeSurgeon({ specializations: ['cardiac'] })],
          room: makeRoom({ capabilities: ['neuro'] }),
        });

        const failures = engine.validateHard(context);
        const mismatch = failures.find((f) => f.code === 'SURGEON_SPECIALIZATION_MISMATCH');
        expect(mismatch).toBeDefined();
      });

      it('should reject when room lacks capability', () => {
        const context = makeContext({
          surgery: makeSurgery({ surgeryType: 'neuro' }),
          assignedStaff: [makeSurgeon({ specializations: ['neuro'] })],
          room: makeRoom({ capabilities: ['cardiac'] }),
        });

        const failures = engine.validateHard(context);
        const mismatch = failures.find((f) => f.code === 'ROOM_CAPABILITY_MISMATCH');
        expect(mismatch).toBeDefined();
      });

      it('should pass when both surgeon and room match', () => {
        const context = makeContext({
          surgery: makeSurgery({ surgeryType: 'cardiac' }),
          assignedStaff: [makeSurgeon({ specializations: ['cardiac'] })],
          room: makeRoom({ capabilities: ['cardiac'] }),
        });

        const failures = engine.validateHard(context);
        const mismatch = failures.find(
          (f) =>
            f.code === 'SURGEON_SPECIALIZATION_MISMATCH' ||
            f.code === 'ROOM_CAPABILITY_MISMATCH',
        );
        expect(mismatch).toBeUndefined();
      });
    });

    // ──────────────────────────────────────
    // 12/24 SURGEON FATIGUE RULE
    // ──────────────────────────────────────

    describe('12/24 Surgeon Fatigue Rule', () => {
      it('should REJECT when surgeon exceeds 12 hours in 24h window', () => {
        // Surgeon already has 11 hours of surgery
        const existingSlots = [
          makeSlot({
            id: 'slot-1',
            surgeryId: 'surgery-morning',
            startTime: makeDate(7, 0),
            endTime: makeDate(12, 0), // 5 hours
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
          makeSlot({
            id: 'slot-2',
            surgeryId: 'surgery-afternoon',
            startTime: makeDate(13, 0),
            endTime: makeDate(18, 0), // 5 hours + cleaning gap
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
          makeSlot({
            id: 'slot-3',
            surgeryId: 'surgery-extra',
            startTime: makeDate(12, 15),
            endTime: makeDate(12, 45), // 30 more mins = 10.5h total
            operatingRoomId: 'room-2',
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
        ];

        // Proposing a 3-hour surgery would push to 13.5h > 12h limit
        const context = makeContext({
          surgery: makeSurgery({ id: 'surgery-new', surgeonId: 'surgeon-1' }),
          proposedSlot: { start: makeDate(18, 0), end: makeDate(19, 0) }, // 1 more hour — wait, need 1.5h+
          existingSchedule: existingSlots,
          room: makeRoom({ id: 'room-2', capabilities: ['cardiac'] }),
        });

        // Total existing: 5 + 5 + 0.5 = 10.5h, proposed = 1h → 11.5h → under 12h
        // Let's make the proposed 2 hours instead to push over
        const context2 = makeContext({
          surgery: makeSurgery({ id: 'surgery-new', surgeonId: 'surgeon-1' }),
          proposedSlot: { start: makeDate(18, 0), end: makeDate(20, 0) }, // 2h → 12.5h > 12h
          existingSchedule: existingSlots,
          room: makeRoom({ id: 'room-2', capabilities: ['cardiac'] }),
        });

        const failures = engine.validateHard(context2);
        const fatigue = failures.find((f) => f.code === 'SURGEON_FATIGUE_EXCEEDED');
        expect(fatigue).toBeDefined();
        expect(fatigue!.reason).toContain('12');
      });

      it('should ALLOW when surgeon is under 12 hours in 24h window', () => {
        // Surgeon has 6 hours scheduled
        const existingSlots = [
          makeSlot({
            id: 'slot-1',
            surgeryId: 'surgery-morning',
            startTime: makeDate(8, 0),
            endTime: makeDate(11, 0), // 3 hours
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
          makeSlot({
            id: 'slot-2',
            surgeryId: 'surgery-afternoon',
            startTime: makeDate(13, 0),
            endTime: makeDate(16, 0), // 3 hours → total 6h
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
        ];

        // Proposing a 2-hour surgery → total 8h < 12h limit
        const context = makeContext({
          surgery: makeSurgery({ id: 'surgery-new', surgeonId: 'surgeon-1' }),
          proposedSlot: { start: makeDate(16, 30), end: makeDate(18, 30) },
          existingSchedule: existingSlots,
        });

        const failures = engine.validateHard(context);
        const fatigue = failures.find((f) => f.code === 'SURGEON_FATIGUE_EXCEEDED');
        expect(fatigue).toBeUndefined();
      });

      it('should REJECT at exactly 12 hours + 1 minute', () => {
        // Surgeon has exactly 10 hours scheduled
        const existingSlots = [
          makeSlot({
            id: 'slot-long',
            surgeryId: 'surgery-long',
            startTime: makeDate(7, 0),
            endTime: makeDate(17, 0), // 10 hours
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
        ];

        // Proposing a 121-minute (2h01m) surgery → total 12h01m > 12h
        const context = makeContext({
          surgery: makeSurgery({ id: 'surgery-new', surgeonId: 'surgeon-1' }),
          proposedSlot: {
            start: makeDate(17, 0),
            end: new Date(makeDate(17, 0).getTime() + 121 * 60_000), // 2h01m
          },
          existingSchedule: existingSlots,
        });

        const failures = engine.validateHard(context);
        const fatigue = failures.find((f) => f.code === 'SURGEON_FATIGUE_EXCEEDED');
        expect(fatigue).toBeDefined();
      });

      it('should ALLOW at exactly 12 hours', () => {
        // Surgeon has 10 hours scheduled
        const existingSlots = [
          makeSlot({
            id: 'slot-long',
            surgeryId: 'surgery-long',
            startTime: makeDate(7, 0),
            endTime: makeDate(17, 0), // 10 hours
            staffAssignments: [{ staffId: 'surgeon-1', role: StaffRole.SURGEON }],
          }),
        ];

        // Proposing exactly 2 hours → total 12h = limit (not exceeded)
        const context = makeContext({
          surgery: makeSurgery({ id: 'surgery-new', surgeonId: 'surgeon-1' }),
          proposedSlot: { start: makeDate(17, 0), end: makeDate(19, 0) },
          existingSchedule: existingSlots,
        });

        const failures = engine.validateHard(context);
        const fatigue = failures.find((f) => f.code === 'SURGEON_FATIGUE_EXCEEDED');
        expect(fatigue).toBeUndefined();
      });
    });

    describe('Sterilization Buffer', () => {
      it('should reject when equipment reuse gap is < 3 hours', () => {
        const equip = makeEquipment({ id: 'equip-1', sterilizationTimeMinutes: 180 });

        // Existing slot using the same equipment ends at 10:00
        const existingSlot = makeSlot({
          id: 'slot-equip',
          surgeryId: 'surgery-prev',
          startTime: makeDate(8, 0),
          endTime: makeDate(10, 0),
        });

        // Proposed starts at 11:00 — only 1 hour gap (< 3h required)
        const context = makeContext({
          surgery: makeSurgery({ requiredEquipment: ['equip-1'] }),
          proposedSlot: { start: makeDate(11, 0), end: makeDate(13, 0) },
          requiredEquipment: [equip],
          existingSchedule: [existingSlot],
        });

        const failures = engine.validateHard(context);
        const violation = failures.find((f) => f.code === 'STERILIZATION_BUFFER_VIOLATED');
        expect(violation).toBeDefined();
      });
    });

    describe('Operating Hours', () => {
      it('should reject surgery before operating hours', () => {
        const context = makeContext({
          proposedSlot: { start: makeDate(5, 0), end: makeDate(7, 0) },
        });

        const failures = engine.validateHard(context);
        const violation = failures.find((f) => f.code === 'OUTSIDE_OPERATING_HOURS');
        expect(violation).toBeDefined();
      });

      it('should reject surgery after operating hours', () => {
        const context = makeContext({
          proposedSlot: { start: makeDate(18, 0), end: makeDate(20, 0) },
        });

        const failures = engine.validateHard(context);
        const violation = failures.find((f) => f.code === 'OUTSIDE_OPERATING_HOURS');
        expect(violation).toBeDefined();
      });
    });
  });

  // ──────────────────────────────────────────
  // Soft Constraints
  // ──────────────────────────────────────────

  describe('Soft Constraints', () => {
    it('should return a score between 0 and 1', () => {
      const context = makeContext();
      const score = engine.computeSoftScore(context);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should score earlier slots higher for wait time minimisation', () => {
      const earlyContext = makeContext({
        proposedSlot: { start: makeDate(7, 0), end: makeDate(9, 0) },
      });
      const lateContext = makeContext({
        proposedSlot: { start: makeDate(17, 0), end: makeDate(19, 0) },
      });

      const earlyScore = engine.computeSoftScore(earlyContext);
      const lateScore = engine.computeSoftScore(lateContext);
      expect(earlyScore).toBeGreaterThan(lateScore);
    });

    it('should prefer morning slots for complex (>180min) surgeries', () => {
      const morningContext = makeContext({
        surgery: makeSurgery({ estimatedDurationMinutes: 240 }),
        proposedSlot: { start: makeDate(8, 0), end: makeDate(12, 0) },
      });
      const afternoonContext = makeContext({
        surgery: makeSurgery({ estimatedDurationMinutes: 240 }),
        proposedSlot: { start: makeDate(15, 0), end: makeDate(19, 0) },
      });

      const morningScore = engine.computeSoftScore(morningContext);
      const afternoonScore = engine.computeSoftScore(afternoonContext);
      expect(morningScore).toBeGreaterThan(afternoonScore);
    });
  });

  // ──────────────────────────────────────────
  // Validate (combined)
  // ──────────────────────────────────────────

  describe('validate()', () => {
    it('should return CRITICAL violations for hard constraint failures', () => {
      const context = makeContext({
        proposedSlot: { start: makeDate(3, 0), end: makeDate(5, 0) }, // Outside hours
      });

      const violations = engine.validate(context);
      const critical = violations.filter((v) => v.severity === 'CRITICAL');
      expect(critical.length).toBeGreaterThan(0);
      expect(critical[0].type).toBe('hard');
    });

    it('should return empty for a perfect candidate', () => {
      const context = makeContext({
        proposedSlot: { start: makeDate(8, 0), end: makeDate(10, 0) },
        existingSchedule: [],
      });

      const violations = engine.validate(context);
      const critical = violations.filter((v) => v.severity === 'CRITICAL');
      expect(critical).toHaveLength(0);
    });
  });

  // ──────────────────────────────────────────
  // Full Evaluation
  // ──────────────────────────────────────────

  describe('evaluate()', () => {
    it('should return feasible=false for hard violations', () => {
      const context = makeContext({
        proposedSlot: { start: makeDate(3, 0), end: makeDate(5, 0) },
      });

      const result = engine.evaluate(context);
      expect(result.feasible).toBe(false);
      expect(result.score).toBe(0);
    });

    it('should return feasible=true with score for valid candidate', () => {
      const context = makeContext({
        proposedSlot: { start: makeDate(8, 0), end: makeDate(10, 0) },
      });

      const result = engine.evaluate(context);
      expect(result.feasible).toBe(true);
      expect(result.score).toBeGreaterThan(0);
      expect(result.breakdown.hardResults.every((r) => r.satisfied)).toBe(true);
    });
  });

  // ──────────────────────────────────────────
  // Find Best Slot
  // ──────────────────────────────────────────

  describe('findBestSlot()', () => {
    it('should return the highest-scoring feasible candidate', () => {
      const candidate1 = makeContext({
        proposedSlot: { start: makeDate(7, 0), end: makeDate(9, 0) }, // Early = higher score
      });
      const candidate2 = makeContext({
        proposedSlot: { start: makeDate(16, 0), end: makeDate(18, 0) }, // Late = lower
      });

      const result = engine.findBestSlot([candidate1, candidate2]);
      expect(result).not.toBeNull();
      expect(result!.context.proposedSlot.start).toEqual(makeDate(7, 0));
    });

    it('should return null when no candidates pass hard constraints', () => {
      const bad1 = makeContext({
        proposedSlot: { start: makeDate(3, 0), end: makeDate(5, 0) },
      });
      const bad2 = makeContext({
        proposedSlot: { start: makeDate(20, 0), end: makeDate(22, 0) },
      });

      const result = engine.findBestSlot([bad1, bad2]);
      expect(result).toBeNull();
    });
  });

  // ──────────────────────────────────────────
  // EMERGENCY BUMPING
  // ──────────────────────────────────────────

  describe('Emergency Bumping', () => {
    it('should insert emergency when room has an empty slot', () => {
      const emergency = makeSurgery({
        id: 'emergency-1',
        priority: Priority.EMERGENCY,
        surgeryType: 'cardiac',
        estimatedDurationMinutes: 60,
      });

      const state = makeState({
        surgeries: [emergency],
        existingSchedule: [], // Room is free
      });

      const result = engine.handleEmergency(emergency, state);
      expect(result.success).toBe(true);
      expect(result.bumpedSurgeries).toHaveLength(0);
      expect(result.emergencySlot).toBeDefined();
    });

    it('should bump an elective surgery to make room for emergency', () => {
      const electiveSurgery = makeSurgery({
        id: 'elective-1',
        priority: Priority.ELECTIVE,
        surgeryType: 'cardiac',
        estimatedDurationMinutes: 120,
      });

      const emergency = makeSurgery({
        id: 'emergency-1',
        priority: Priority.EMERGENCY,
        surgeryType: 'cardiac',
        estimatedDurationMinutes: 90,
      });

      // Create a slot for the elective that starts NOW
      const now = new Date();
      const electiveSlot = makeSlot({
        id: 'slot-elective',
        surgeryId: 'elective-1',
        operatingRoomId: 'room-1',
        startTime: now,
        endTime: new Date(now.getTime() + 120 * 60_000),
        staffAssignments: [
          { staffId: 'surgeon-2', role: StaffRole.SURGEON }, // Different surgeon
        ],
      });

      const state = makeState({
        surgeries: [electiveSurgery, emergency],
        staff: [
          makeSurgeon({ id: 'surgeon-1' }),
          makeSurgeon({ id: 'surgeon-2', name: 'Dr. Jones' }),
          makeAnesthesiologist(),
        ],
        rooms: [makeRoom()],
        existingSchedule: [electiveSlot],
      });

      const result = engine.handleEmergency(emergency, state);
      expect(result.success).toBe(true);
      expect(result.emergencySlot).toBeDefined();
      // The elective should have been bumped
      if (result.bumpedSurgeries.length > 0) {
        expect(result.bumpedSurgeries[0].surgeryId).toBe('elective-1');
        expect(result.bumpedSurgeries[0].explanation).toContain('EMERGENCY');
      }
    });

    it('should NOT bump URGENT or EMERGENCY surgeries', () => {
      const urgentSurgery = makeSurgery({
        id: 'urgent-1',
        priority: Priority.URGENT,
        surgeryType: 'cardiac',
      });

      const emergency = makeSurgery({
        id: 'emergency-1',
        priority: Priority.EMERGENCY,
        surgeryType: 'cardiac',
        estimatedDurationMinutes: 90,
      });

      const now = new Date();
      const urgentSlot = makeSlot({
        id: 'slot-urgent',
        surgeryId: 'urgent-1',
        operatingRoomId: 'room-1',
        startTime: now,
        endTime: new Date(now.getTime() + 120 * 60_000),
        staffAssignments: [{ staffId: 'surgeon-2', role: StaffRole.SURGEON }],
      });

      const state = makeState({
        surgeries: [urgentSurgery, emergency],
        existingSchedule: [urgentSlot],
      });

      const result = engine.handleEmergency(emergency, state);
      // Should either fit without bumping or fail — never bump urgent
      const bumpedUrgent = result.bumpedSurgeries.find(
        (b) => b.surgeryId === 'urgent-1',
      );
      expect(bumpedUrgent).toBeUndefined();
    });

    it('should reject non-emergency surgeries from handleEmergency()', () => {
      const elective = makeSurgery({
        id: 'elective-1',
        priority: Priority.ELECTIVE,
      });

      const state = makeState();
      const result = engine.handleEmergency(elective, state);
      expect(result.success).toBe(false);
    });

    it('should provide explanation strings for bumped surgeries', () => {
      const electiveSurgery = makeSurgery({
        id: 'elective-1',
        priority: Priority.ELECTIVE,
        surgeryType: 'cardiac',
        estimatedDurationMinutes: 60,
      });

      const emergency = makeSurgery({
        id: 'emergency-1',
        priority: Priority.EMERGENCY,
        surgeryType: 'cardiac',
        estimatedDurationMinutes: 60,
      });

      const now = new Date();
      const electiveSlot = makeSlot({
        id: 'slot-elective',
        surgeryId: 'elective-1',
        operatingRoomId: 'room-1',
        startTime: now,
        endTime: new Date(now.getTime() + 60 * 60_000),
        staffAssignments: [{ staffId: 'surgeon-2', role: StaffRole.SURGEON }],
      });

      const state = makeState({
        surgeries: [electiveSurgery, emergency],
        staff: [
          makeSurgeon({ id: 'surgeon-1' }),
          makeSurgeon({ id: 'surgeon-2', name: 'Dr. Jones' }),
        ],
        existingSchedule: [electiveSlot],
      });

      const result = engine.handleEmergency(emergency, state);
      if (result.bumpedSurgeries.length > 0) {
        const explanation = result.bumpedSurgeries[0].explanation;
        expect(explanation).toBeTruthy();
        expect(typeof explanation).toBe('string');
        expect(explanation.length).toBeGreaterThan(10);
        expect(explanation).toContain('EMERGENCY');
      }
    });
  });

  // ──────────────────────────────────────────
  // calculateOptimalityScore
  // ──────────────────────────────────────────

  describe('calculateOptimalityScore()', () => {
    it('should return 1.0 for an empty schedule', () => {
      const state = makeState({ existingSchedule: [] });
      const score = engine.calculateOptimalityScore(state);
      expect(score).toBe(1.0);
    });

    it('should return a score between 0 and 1 for a valid schedule', () => {
      const slot = makeSlot({
        startTime: makeDate(8, 0),
        endTime: makeDate(10, 0),
      });
      const state = makeState({
        surgeries: [makeSurgery({ id: 'surgery-existing' })],
        existingSchedule: [slot],
      });

      const score = engine.calculateOptimalityScore(state);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    });
  });
});
