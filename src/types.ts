export type PageView = 'home' | 'doctors' | 'book' | 'lookup' | 'account' | 'admin';

export interface PatientAccount {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  createdAtIst: string;
}

export interface PatientSavedAppointment extends AppointmentReceipt {
  canCancel: boolean;
}

export interface ISTInfo {
  date: string;
  time: string;
  seconds: string;
  weekday: number;
  minutesSinceMidnight: number;
  isoTimestamp: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  qualification: string;
  experienceYears: number;
  feeInr: number;
  slotDurationMin: number;
  workingDays: number[];
  startTime: string;
  endTime: string;
  breakStart: string;
  breakEnd: string;
  languages: string[];
  roomNumber: string;
  bio: string;
  imageUrl: string;
  isActive: boolean;
}

export interface SlotInfo {
  time: string;
  label: string;
  available: boolean;
  status: 'available' | 'booked' | 'past';
}

export interface SlotsResponse {
  doctorId: string;
  date: string;
  displayDate: string;
  timezone: string;
  worksOnDate: boolean;
  slots: SlotInfo[];
}

export interface AppointmentReceipt {
  id: number;
  bookingRef: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  roomNumber: string;
  appointmentDate: string;
  displayDate: string;
  timeSlot: string;
  displayTime: string;
  timezone: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  patientAge: number;
  patientGender: string;
  reason: string;
  feeInr: number;
  status: 'booked' | 'completed' | 'cancelled';
  cancellationReason: string | null;
  createdAtIst: string;
}

export interface MaskedAppointmentDetail {
  bookingRef: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  roomNumber: string;
  appointmentDate: string;
  displayDate: string;
  timeSlot: string;
  displayTime: string;
  timezone: string;
  patientName: string;
  maskedPhone: string;
  maskedEmail: string;
  patientAge: number;
  patientGender: string;
  reason: string;
  feeInr: number;
  status: 'booked' | 'completed' | 'cancelled';
  cancellationReason: string | null;
  canCancel: boolean;
  createdAtIst: string;
}

export interface AdminAppointmentRow {
  id: number;
  bookingRef: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  roomNumber: string;
  appointmentDate: string;
  displayDate: string;
  timeSlot: string;
  displayTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  patientAge: number;
  patientGender: string;
  reason: string;
  feeInr: number;
  status: 'booked' | 'completed' | 'cancelled';
  cancellationReason: string | null;
  createdAtIst: string;
  updatedAtIst: string;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  targetRef: string;
  details: string;
  createdAtIst: string;
}

export interface AdminOverviewResponse {
  timezone: string;
  ist: ISTInfo;
  metrics: {
    totalAppointments: number;
    bookedCount: number;
    completedCount: number;
    cancelledCount: number;
    todayIstCount: number;
    confirmedRevenueInr: number;
    activeDoctorsCount: number;
  };
  appointments: AdminAppointmentRow[];
  doctors: Doctor[];
  auditLogs: AuditLogEntry[];
}
