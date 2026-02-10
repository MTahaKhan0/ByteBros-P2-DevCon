// ──────────────────────────────────────────────
// @bytebros/common — Shared TypeScript Types
// ──────────────────────────────────────────────

import {
  Priority,
  SurgeryStatus,
  RoomStatus,
  StaffRole,
  EquipmentStatus,
  TenantTier,
} from './enums';

// ── Tenant (Hospital) ──

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  tier: TenantTier;
  settings: TenantSettings;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantSettings {
  timezone: string;
  operatingHoursStart: string; // HH:mm
  operatingHoursEnd: string;
  cleaningBufferMinutes: number;
  maxDailyEmergencySlots: number;
  enableMLPrediction: boolean;
}

// ── Resources (Operating Rooms) ──

export interface OperatingRoom {
  id: string;
  tenantId: string;
  name: string;
  roomNumber: string;
  status: RoomStatus;
  capabilities: string[]; // e.g., ['cardiac', 'neuro', 'orthopedic']
  equipment: string[];
}

// ── Staff ──

export interface Staff {
  id: string;
  tenantId: string;
  name: string;
  role: StaffRole;
  specializations: string[];
  availabilitySchedule: ShiftBlock[];
  maxDailyHours: number;
}

export interface ShiftBlock {
  dayOfWeek: number; // 0=Sunday, 6=Saturday
  startTime: string; // HH:mm
  endTime: string;
}

// ── Surgery ──

export interface Surgery {
  id: string;
  tenantId: string;
  patientId: string;
  surgeonId: string;
  anesthesiologistId?: string;
  operatingRoomId?: string;
  surgeryType: string;
  priority: Priority;
  status: SurgeryStatus;
  estimatedDurationMinutes: number;
  mlPredictedDurationMinutes?: number;
  mlConfidenceInterval?: [number, number];
  scheduledStart?: Date;
  scheduledEnd?: Date;
  actualStart?: Date;
  actualEnd?: Date;
  requiredEquipment: string[];
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

// ── Patient ──

export interface Patient {
  id: string;
  tenantId: string;
  mrn: string; // Medical Record Number
  name: string;
  dateOfBirth: Date;
  age: number;
  bmi: number;
  riskFactors: string[];
}

// ── Equipment ──

export interface Equipment {
  id: string;
  tenantId: string;
  name: string;
  type: string;
  status: EquipmentStatus;
  sterilizationTimeMinutes: number;
  lastMaintenanceDate: Date;
}

// ── Schedule ──

export interface ScheduleSlot {
  id: string;
  surgeryId: string;
  operatingRoomId: string;
  startTime: Date;
  endTime: Date;
  cleaningEndTime: Date;
  staffAssignments: StaffAssignment[];
}

export interface StaffAssignment {
  staffId: string;
  role: StaffRole;
}

export interface DailySchedule {
  date: string; // YYYY-MM-DD
  tenantId: string;
  slots: ScheduleSlot[];
  utilizationPercent: number;
}

// ── ML Prediction ──

export interface PredictionRequest {
  surgeryType: string;
  surgeonId: string;
  patientAge: number;
  patientBmi: number;
  riskFactors: string[];
  equipmentIds: string[];
}

export interface PredictionResponse {
  predictedDurationMinutes: number;
  confidenceIntervalLow: number;
  confidenceIntervalHigh: number;
  confidence: number; // 0-1
  modelVersion: string;
}

// ── Notification ──

export interface ScheduleNotification {
  id: string;
  tenantId: string;
  recipientId: string;
  type: 'SCHEDULE_CHANGE' | 'CONFLICT' | 'EMERGENCY' | 'REMINDER' | 'EQUIPMENT_ALERT';
  title: string;
  body: string;
  data: Record<string, unknown>;
  read: boolean;
  createdAt: Date;
}

// ── API Response Wrappers ──

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface ApiError {
  success: false;
  error: string;
  statusCode: number;
  details?: Record<string, unknown>;
  timestamp: string;
}
