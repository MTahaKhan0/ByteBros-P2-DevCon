// ──────────────────────────────────────────────
// @bytebros/common — Shared Enums
// ──────────────────────────────────────────────

/** Surgery priority levels — determines scheduling urgency */
export enum Priority {
  EMERGENCY = 'EMERGENCY', // Must be scheduled immediately
  URGENT = 'URGENT', // Within 24 hours
  ELECTIVE = 'ELECTIVE', // Scheduled in advance
}

/** Current status of a surgery in the scheduling pipeline */
export enum SurgeryStatus {
  REQUESTED = 'REQUESTED',
  SCHEDULED = 'SCHEDULED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  POSTPONED = 'POSTPONED',
}

/** Operating room status */
export enum RoomStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  CLEANING = 'CLEANING',
  MAINTENANCE = 'MAINTENANCE',
  OUT_OF_SERVICE = 'OUT_OF_SERVICE',
}

/** Staff roles in the OR */
export enum StaffRole {
  SURGEON = 'SURGEON',
  ANESTHESIOLOGIST = 'ANESTHESIOLOGIST',
  NURSE = 'NURSE',
  TECHNICIAN = 'TECHNICIAN',
  RESIDENT = 'RESIDENT',
}

/** Equipment status */
export enum EquipmentStatus {
  AVAILABLE = 'AVAILABLE',
  IN_USE = 'IN_USE',
  STERILIZING = 'STERILIZING',
  MAINTENANCE = 'MAINTENANCE',
  RETIRED = 'RETIRED',
}

/** Notification channels */
export enum NotificationChannel {
  IN_APP = 'IN_APP',
  PUSH = 'PUSH',
  SMS = 'SMS',
  EMAIL = 'EMAIL',
}

/** Notification priority */
export enum NotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

/** Tenant subscription tier */
export enum TenantTier {
  FREE = 'FREE',
  STANDARD = 'STANDARD',
  PREMIUM = 'PREMIUM',
  ENTERPRISE = 'ENTERPRISE',
}

/** System-level user role for RBAC (mirrors Prisma UserRole enum) */
export enum UserRole {
  HOSPITAL_ADMIN = 'HOSPITAL_ADMIN',
  OR_MANAGER = 'OR_MANAGER',
  SURGEON = 'SURGEON',
  NURSE = 'NURSE',
}
