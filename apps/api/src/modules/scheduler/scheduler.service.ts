import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConstraintEngine } from './engine/constraint-engine';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly constraintEngine: ConstraintEngine,
  ) {}

  /**
   * Schedule a surgery into the best available slot.
   *
   * Algorithm:
   *   1. Fetch surgery details + required resources.
   *   2. Generate candidate time slots across available rooms.
   *   3. Filter candidates through hard constraints (reject invalid).
   *   4. Score remaining candidates by soft constraints.
   *   5. Assign the highest-scoring slot.
   */
  async scheduleSurgery(hospitalId: string, surgeryId: string) {
    this.logger.log(`Scheduling surgery ${surgeryId} for hospital ${hospitalId}`);

    const surgery = await this.prisma.surgeryRequest.findFirstOrThrow({
      where: { id: surgeryId, hospitalId },
      include: { patient: true, surgeon: true, equipmentRequirements: { include: { equipment: true } } },
    });

    // Fetch rooms matching required type (if specified)
    const roomWhere: any = { hospitalId, isAvailable: true, status: 'AVAILABLE' };
    if (surgery.requiredRoomType) {
      roomWhere.type = surgery.requiredRoomType;
    }
    const rooms = await this.prisma.operatingRoom.findMany({ where: roomWhere });

    const existingSchedule = await this.prisma.surgeryRequest.findMany({
      where: {
        hospitalId,
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        startTime: { not: null },
      },
    });

    // TODO: Implement full candidate generation + CSP evaluation
    // using this.constraintEngine.findBestSlot(...)
    this.logger.log(`Found ${rooms.length} rooms, ${existingSchedule.length} existing surgeries`);

    return {
      surgeryId,
      status: 'PENDING_IMPLEMENTATION',
      message: 'CSP engine scaffold ready — implement candidate generation',
      availableRooms: rooms.length,
    };
  }

  /**
   * Generate the daily schedule for a given date.
   */
  async getDailySchedule(hospitalId: string, date: string) {
    const startOfDay = new Date(`${date}T00:00:00Z`);
    const endOfDay = new Date(`${date}T23:59:59Z`);

    const surgeries = await this.prisma.surgeryRequest.findMany({
      where: {
        hospitalId,
        startTime: { gte: startOfDay, lte: endOfDay },
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      },
      include: { patient: true, surgeon: true, operatingRoom: true },
      orderBy: { startTime: 'asc' },
    });

    return {
      date,
      hospitalId,
      totalSurgeries: surgeries.length,
      surgeries,
    };
  }

  /**
   * Auto-schedule all PENDING surgery requests for a hospital.
   */
  async autoSchedule(hospitalId: string) {
    const unscheduled = await this.prisma.surgeryRequest.findMany({
      where: { hospitalId, status: 'PENDING' },
      orderBy: [
        { priority: 'asc' }, // EMERGENCY first
        { createdAt: 'asc' },
      ],
    });

    this.logger.log(`Auto-scheduling ${unscheduled.length} surgeries`);

    const results = [];
    for (const surgery of unscheduled) {
      const result = await this.scheduleSurgery(hospitalId, surgery.id);
      results.push(result);
    }

    return { scheduled: results.length, results };
  }
}
