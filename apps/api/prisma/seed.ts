// ──────────────────────────────────────────────
// Prisma Seed Script
// ──────────────────────────────────────────────

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create default tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'general-hospital' },
    update: {},
    create: {
      name: 'General Hospital',
      slug: 'general-hospital',
      tier: 'STANDARD',
      settings: {
        timezone: 'America/New_York',
        operatingHoursStart: '07:00',
        operatingHoursEnd: '19:00',
        cleaningBufferMinutes: 30,
        maxDailyEmergencySlots: 3,
        enableMLPrediction: true,
      },
    },
  });

  console.log(`✅ Tenant created: ${tenant.name}`);

  // Create operating rooms
  const rooms = await Promise.all(
    ['OR-1', 'OR-2', 'OR-3', 'OR-4'].map((roomNumber, i) =>
      prisma.operatingRoom.upsert({
        where: {
          tenantId_roomNumber: { tenantId: tenant.id, roomNumber },
        },
        update: {},
        create: {
          tenantId: tenant.id,
          name: `Operating Room ${i + 1}`,
          roomNumber,
          status: 'AVAILABLE',
          capabilities:
            i === 0
              ? ['cardiac', 'vascular']
              : i === 1
                ? ['orthopedic', 'trauma']
                : i === 2
                  ? ['neuro', 'spine']
                  : ['general', 'laparoscopic'],
        },
      }),
    ),
  );

  console.log(`✅ ${rooms.length} operating rooms created`);

  // Create staff
  const surgeon = await prisma.staff.create({
    data: {
      tenantId: tenant.id,
      name: 'Dr. Sarah Chen',
      role: 'SURGEON',
      specializations: ['cardiac', 'vascular'],
      maxDailyHours: 10,
      availabilitySchedule: [
        { dayOfWeek: 1, startTime: '07:00', endTime: '17:00' },
        { dayOfWeek: 2, startTime: '07:00', endTime: '17:00' },
        { dayOfWeek: 3, startTime: '07:00', endTime: '17:00' },
        { dayOfWeek: 4, startTime: '07:00', endTime: '17:00' },
        { dayOfWeek: 5, startTime: '07:00', endTime: '13:00' },
      ],
    },
  });

  console.log(`✅ Staff created: ${surgeon.name}`);

  console.log('🎉 Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
