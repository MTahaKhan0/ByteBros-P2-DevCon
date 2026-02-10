import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SurgeryManagementService {
  constructor(private readonly prisma: PrismaService) {}

  async create(hospitalId: string, data: {
    patientId: string;
    surgeonId: string;
    anesthesiologistId?: string;
    procedureType: string;
    requiredRoomType?: string;
    complexity?: number;
    priority?: string;
    estimatedDurationMinutes: number;
    notes?: string;
  }) {
    return this.prisma.surgeryRequest.create({
      data: {
        hospitalId,
        patientId: data.patientId,
        surgeonId: data.surgeonId,
        anesthesiologistId: data.anesthesiologistId,
        procedureType: data.procedureType,
        requiredRoomType: (data.requiredRoomType as any) || undefined,
        complexity: data.complexity || 1,
        priority: (data.priority as any) || 'ELECTIVE',
        estimatedDurationMinutes: data.estimatedDurationMinutes,
        notes: data.notes || '',
      },
      include: { patient: true, surgeon: true, operatingRoom: true },
    });
  }

  async findAll(hospitalId: string, filters?: {
    status?: string;
    priority?: string;
    surgeonId?: string;
    date?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 20;

    const where: any = { hospitalId };
    if (filters?.status) where.status = filters.status;
    if (filters?.priority) where.priority = filters.priority;
    if (filters?.surgeonId) where.surgeonId = filters.surgeonId;

    const [items, total] = await Promise.all([
      this.prisma.surgeryRequest.findMany({
        where,
        include: { patient: true, surgeon: true, operatingRoom: true },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.surgeryRequest.count({ where }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findById(hospitalId: string, id: string) {
    const surgery = await this.prisma.surgeryRequest.findFirst({
      where: { id, hospitalId },
      include: { patient: true, surgeon: true, anesthesiologist: true, operatingRoom: true, equipmentRequirements: { include: { equipment: true } } },
    });
    if (!surgery) throw new NotFoundException('Surgery request not found');
    return surgery;
  }

  async updateStatus(hospitalId: string, id: string, status: string) {
    await this.findById(hospitalId, id);
    return this.prisma.surgeryRequest.update({
      where: { id },
      data: { status: status as any },
    });
  }

  async cancel(hospitalId: string, id: string, reason: string) {
    await this.findById(hospitalId, id);
    return this.prisma.surgeryRequest.update({
      where: { id },
      data: { status: 'CANCELLED', cancellationReason: reason },
    });
  }
}
