// ──────────────────────────────────────────────
// Prisma Seed Script — Multi-Tenant Hospital OR Scheduler
// ──────────────────────────────────────────────

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // ── 1. Create Hospital (Tenant) ──
  const hospital = await prisma.hospital.upsert({
    where: { slug: 'general-hospital' },
    update: {},
    create: {
      name: 'General Hospital',
      slug: 'general-hospital',
      tier: 'STANDARD',
      timezone: 'America/New_York',
      address: '123 Medical Center Blvd, New York, NY 10001',
      phone: '+1-212-555-0100',
      settings: {
        operatingHoursStart: '07:00',
        operatingHoursEnd: '19:00',
        cleaningBufferMinutes: 30,
        maxDailyEmergencySlots: 3,
        enableMLPrediction: true,
      },
    },
  });
  console.log(`✅ Hospital created: ${hospital.name}`);

  // ── 2. Create Admin User ──
  const admin = await prisma.user.upsert({
    where: { email: 'admin@general-hospital.dev' },
    update: {},
    create: {
      hospitalId: hospital.id,
      email: 'admin@general-hospital.dev',
      name: 'Admin User',
      role: 'HOSPITAL_ADMIN',
    },
  });
  console.log(`✅ Admin user created: ${admin.email}`);

  // ── 3. Create Operating Rooms (typed) ──
  const roomDefs: { roomNumber: string; name: string; type: any; capabilities: string[]; location: string }[] = [
    { roomNumber: 'OR-1', name: 'Cardiac Suite',     type: 'CARDIAC',    capabilities: ['cardiac', 'vascular'],          location: 'Building A, Floor 3' },
    { roomNumber: 'OR-2', name: 'Orthopedic Suite',  type: 'ORTHOPEDIC', capabilities: ['orthopedic', 'trauma'],         location: 'Building A, Floor 3' },
    { roomNumber: 'OR-3', name: 'Neuro Suite',       type: 'NEURO',      capabilities: ['neuro', 'spine'],              location: 'Building B, Floor 2' },
    { roomNumber: 'OR-4', name: 'General OR',        type: 'GENERAL',    capabilities: ['general', 'laparoscopic'],     location: 'Building B, Floor 2' },
  ];

  const rooms = await Promise.all(
    roomDefs.map((r) =>
      prisma.operatingRoom.upsert({
        where: { hospitalId_roomNumber: { hospitalId: hospital.id, roomNumber: r.roomNumber } },
        update: {},
        create: {
          hospitalId: hospital.id,
          name: r.name,
          roomNumber: r.roomNumber,
          type: r.type,
          capabilities: r.capabilities,
          location: r.location,
        },
      }),
    ),
  );
  console.log(`✅ ${rooms.length} operating rooms created`);

  // ── 4. Create Staff ──
  const surgeon = await prisma.staff.create({
    data: {
      hospitalId: hospital.id,
      name: 'Dr. Sarah Chen',
      role: 'SURGEON',
      specialization: 'cardiac',
      specializations: ['cardiac', 'vascular'],
      maxDailyHours: 10,
    },
  });

  const anesthesiologist = await prisma.staff.create({
    data: {
      hospitalId: hospital.id,
      name: 'Dr. James Park',
      role: 'ANESTHESIOLOGIST',
      specialization: 'cardiac',
      specializations: ['cardiac', 'general'],
      maxDailyHours: 12,
    },
  });
  console.log(`✅ Staff created: ${surgeon.name}, ${anesthesiologist.name}`);

  // ── 5. Create Equipment (typed + sterilization) ──
  const heartLung = await prisma.equipment.create({
    data: {
      hospitalId: hospital.id,
      name: 'Heart-Lung Machine #1',
      type: 'HEART_LUNG_MACHINE',
      sterilizationStatus: 'STERILE',
      lastSterilizedAt: new Date(),
      sterilizationTimeMinutes: 60,
      serialNumber: 'HLM-2024-001',
    },
  });

  const cArm = await prisma.equipment.create({
    data: {
      hospitalId: hospital.id,
      name: 'C-Arm Fluoroscopy #1',
      type: 'C_ARM',
      sterilizationStatus: 'STERILE',
      lastSterilizedAt: new Date(),
      sterilizationTimeMinutes: 30,
      serialNumber: 'CA-2024-001',
    },
  });
  console.log(`✅ Equipment created: ${heartLung.name}, ${cArm.name}`);

  // ── 6. Create Patient ──
  const patient = await prisma.patient.create({
    data: {
      hospitalId: hospital.id,
      patientHash: 'sha256:a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
      mrn: 'MRN-000001',
      dateOfBirth: new Date('1965-03-15'),
      age: 60,
      bmi: 28.5,
      riskFactors: ['hypertension', 'diabetes_type2'],
    },
  });
  console.log(`✅ Patient created: ${patient.mrn}`);

  // ── 7. Create Surgery Request with Equipment Requirements ──
  const surgery = await prisma.surgeryRequest.create({
    data: {
      hospitalId: hospital.id,
      patientId: patient.id,
      surgeonId: surgeon.id,
      anesthesiologistId: anesthesiologist.id,
      operatingRoomId: rooms[0].id, // Cardiac Suite
      procedureType: 'CABG',
      requiredRoomType: 'CARDIAC',
      complexity: 4,
      priority: 'URGENT',
      status: 'SCHEDULED',
      estimatedDurationMinutes: 240,
      durationScheduled: 240,
      startTime: new Date(new Date().toISOString().split('T')[0] + 'T08:00:00Z'),
      endTime: new Date(new Date().toISOString().split('T')[0] + 'T12:00:00Z'),
      notes: 'Triple vessel CABG — patient prepped for morning slot',
      equipmentRequirements: {
        create: [
          { equipmentId: heartLung.id, isRequired: true, isAssigned: true },
          { equipmentId: cArm.id, isRequired: false, isAssigned: false, notes: 'Backup only' },
        ],
      },
    },
  });
  console.log(`✅ Surgery request created: ${surgery.procedureType} (${surgery.priority})`);

  // ── 8. Create Staff Shift (demonstrates 12-hr rule tracking) ──
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await prisma.staffShift.create({
    data: {
      hospitalId: hospital.id,
      staffId: surgeon.id,
      shiftDate: today,
      clockIn: new Date(today.toISOString().split('T')[0] + 'T07:00:00Z'),
      clockOut: new Date(today.toISOString().split('T')[0] + 'T17:00:00Z'),
      breakMinutes: 60,
      totalHoursWorked: 9.0,
      isMandatoryBreak: false,
    },
  });
  console.log(`✅ Staff shift recorded for ${surgeon.name}`);

  console.log('\n🎉 Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
