import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(hospitalId: string) {
    return this.prisma.equipment.findMany({ where: { hospitalId } });
  }

  async findAvailable(hospitalId: string) {
    return this.prisma.equipment.findMany({
      where: { hospitalId, isAvailable: true, sterilizationStatus: 'STERILE' },
    });
  }

  async updateSterilizationStatus(hospitalId: string, id: string, status: string) {
    return this.prisma.equipment.update({
      where: { id },
      data: {
        sterilizationStatus: status as any,
        ...(status === 'STERILE' ? { lastSterilizedAt: new Date() } : {}),
      },
    });
  }

  /**
   * Check if the 3-hour sterilization window has passed since last use.
   */
  async isSterilizationValid(equipmentId: string): Promise<boolean> {
    const equipment = await this.prisma.equipment.findUniqueOrThrow({
      where: { id: equipmentId },
    });

    if (equipment.sterilizationStatus !== 'STERILE' || !equipment.lastSterilizedAt) {
      return false;
    }

    const hoursSinceSterilization =
      (Date.now() - equipment.lastSterilizedAt.getTime()) / (1000 * 60 * 60);

    return hoursSinceSterilization <= 3;
  }

  async create(hospitalId: string, data: {
    name: string;
    type: string;
    sterilizationTimeMinutes?: number;
    serialNumber?: string;
  }) {
    return this.prisma.equipment.create({
      data: {
        hospitalId,
        name: data.name,
        type: data.type as any,
        sterilizationTimeMinutes: data.sterilizationTimeMinutes || 30,
        serialNumber: data.serialNumber,
        sterilizationStatus: 'STERILE',
        lastSterilizedAt: new Date(),
      },
    });
  }
}
