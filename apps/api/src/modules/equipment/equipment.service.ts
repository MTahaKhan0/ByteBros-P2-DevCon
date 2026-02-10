import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string) {
    return this.prisma.equipment.findMany({ where: { tenantId } });
  }

  async findAvailable(tenantId: string) {
    return this.prisma.equipment.findMany({
      where: { tenantId, status: 'AVAILABLE' },
    });
  }

  async updateStatus(tenantId: string, id: string, status: string) {
    return this.prisma.equipment.update({
      where: { id },
      data: { status: status as any },
    });
  }

  async create(tenantId: string, data: {
    name: string;
    type: string;
    sterilizationTimeMinutes?: number;
  }) {
    return this.prisma.equipment.create({
      data: {
        tenantId,
        name: data.name,
        type: data.type,
        sterilizationTimeMinutes: data.sterilizationTimeMinutes || 30,
      },
    });
  }
}
