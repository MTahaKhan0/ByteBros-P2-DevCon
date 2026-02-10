/* ─── Shared Frontend Types ──────────────────────────────────────────────── */

export type UserRole = 'HOSPITAL_ADMIN' | 'OR_MANAGER' | 'SURGEON' | 'NURSE';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  hospitalId: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  hospitalId: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

/* ─── Domain Models ──────────────────────────────────────────────────────── */

export type Priority = 'EMERGENCY' | 'URGENT' | 'ELECTIVE';
export type SurgeryStatus =
  | 'REQUESTED'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type SterilizationStatus =
  | 'STERILE'
  | 'CONTAMINATED'
  | 'STERILIZING'
  | 'UNKNOWN';

export type RoomStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' | 'CLEANING';

export interface Hospital {
  id: string;
  name: string;
  address: string;
}

export interface OperatingRoom {
  id: string;
  hospitalId: string;
  name: string;
  roomNumber: string;
  type: string;
  status: RoomStatus;
  isAvailable: boolean;
  location: string;
  capabilities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Equipment {
  id: string;
  hospitalId: string;
  name: string;
  type: string;
  serialNumber: string;
  status: string;
  sterilizationStatus: SterilizationStatus;
  lastSterilizedAt: string | null;
  nextSterilizationDue: string | null;
  location: string;
  notes: string;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Patient {
  id: string;
  hospitalId: string;
  mrn: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  bloodType: string | null;
  allergies: string[];
}

export interface Staff {
  id: string;
  hospitalId: string;
  userId: string;
  specialization: string;
  licenseNumber: string;
  user?: { name: string; email: string };
}

export interface SurgeryRequest {
  id: string;
  hospitalId: string;
  patientId: string;
  surgeonId: string;
  operatingRoomId: string | null;
  title: string;
  description: string;
  priority: Priority;
  status: SurgeryStatus;
  estimatedDuration: number;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  patient?: Patient;
  surgeon?: Staff;
  operatingRoom?: OperatingRoom;
}

export interface ScheduleEntry {
  id: string;
  title: string;
  priority: Priority;
  status: SurgeryStatus;
  scheduledStart: string;
  scheduledEnd: string;
  estimatedDuration: number;
  operatingRoom?: OperatingRoom;
  patient?: Patient;
  surgeon?: Staff;
}

export interface WebAuthnDevice {
  id: string;
  userId: string;
  credentialId: string;
  deviceName: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'EMERGENCY' | 'SUCCESS';
  isRead: boolean;
  createdAt: string;
}
