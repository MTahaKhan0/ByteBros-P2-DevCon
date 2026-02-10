import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    return this.prisma.hospital.findUniqueOrThrow({ where: { id } });
  }

  async findBySlug(slug: string) {
    return this.prisma.hospital.findUniqueOrThrow({ where: { slug } });
  }

  async create(data: { name: string; slug: string; tier?: string }) {
    return this.prisma.hospital.create({
      data: {
        name: data.name,
        slug: data.slug,
        tier: (data.tier as any) || 'FREE',
        settings: {
          operatingHoursStart: '07:00',
          operatingHoursEnd: '19:00',
          cleaningBufferMinutes: 30,
          maxDailyEmergencySlots: 2,
          enableMLPrediction: false,
        },
      },
    });
  }

  async updateSettings(hospitalId: string, settings: Record<string, unknown>) {
    return this.prisma.hospital.update({
      where: { id: hospitalId },
      data: { settings: settings as any },
    });
  }
}
