import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SurgeryManagementService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, data: {
    patientId: string;
    surgeonId: string;
    anesthesiologistId?: string;
    surgeryType: string;
    priority?: string;
    estimatedDurationMinutes: number;
    requiredEquipment?: string[];
    notes?: string;
  }) {
    return this.prisma.surgery.create({
      data: {
        tenantId,
        patientId: data.patientId,
        surgeonId: data.surgeonId,
        anesthesiologistId: data.anesthesiologistId,
        surgeryType: data.surgeryType,
        priority: (data.priority as any) || 'ELECTIVE',
        estimatedDurationMinutes: data.estimatedDurationMinutes,
        requiredEquipment: data.requiredEquipment || [],
        notes: data.notes || '',
      },
      include: { patient: true, surgeon: true, operatingRoom: true },
    });
  }

  async findAll(tenantId: string, filters?: {
    status?: string;
    priority?: string;
    surgeonId?: string;
    date?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 20;

    const where: any = { tenantId };
    if (filters?.status) where.status = filters.status;
    if (filters?.priority) where.priority = filters.priority;
    if (filters?.surgeonId) where.surgeonId = filters.surgeonId;

    const [items, total] = await Promise.all([
      this.prisma.surgery.findMany({
        where,
        include: { patient: true, surgeon: true, operatingRoom: true },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { scheduledStart: 'asc' },
      }),
      this.prisma.surgery.count({ where }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findById(tenantId: string, id: string) {
    const surgery = await this.prisma.surgery.findFirst({
      where: { id, tenantId },
      include: { patient: true, surgeon: true, anesthesiologist: true, operatingRoom: true },
    });
    if (!surgery) throw new NotFoundException('Surgery not found');
    return surgery;
  }

  async updateStatus(tenantId: string, id: string, status: string) {
    await this.findById(tenantId, id);
    return this.prisma.surgery.update({
      where: { id },
      data: { status: status as any },
    });
  }

  async cancel(tenantId: string, id: string, reason: string) {
    await this.findById(tenantId, id);
    return this.prisma.surgery.update({
      where: { id },
      data: { status: 'CANCELLED', notes: reason },
    });
  }
}
