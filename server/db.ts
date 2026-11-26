import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SEED_DOCTORS } from './doctorsData.ts';
import {
  generateAccessPin,
  generateBookingRef,
  hashSecret,
  maskEmail,
  maskPhone,
  verifySecret,
} from './security.ts';
import {
  getISTNow,
  minutesToTimeStr,
  parseTimeToMinutes,
} from './timezone.ts';

export interface DoctorRecord {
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

export interface AppointmentRecord {
  id: number;
  bookingRef: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  roomNumber: string;
  appointmentDate: string;
  timeSlot: string;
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

export interface PatientProfile {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  createdAtIst: string;
}

export interface AuditLogRecord {
  id: number;
  actor: string;
  action: string;
  targetRef: string;
  details: string;
  createdAtIst: string;
}

function resolveDatabasePath(): string {
  const customPath = process.env.SQLITE_DB_PATH?.trim();
  if (customPath) {
    fs.mkdirSync(path.dirname(customPath), { recursive: true });
    return customPath;
  }

  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) {
    const tmpPath = path.join('/tmp', 'ayussh-hospitals', 'clinic.db');
    fs.mkdirSync(path.dirname(tmpPath), { recursive: true });
    return tmpPath;
  }

  const localPath = path.resolve(process.cwd(), 'data', 'clinic.db');
  try {
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    fs.accessSync(path.dirname(localPath), fs.constants.W_OK);
    return localPath;
  } catch {
    const tmpPath = path.join('/tmp', 'ayussh-hospitals', 'clinic.db');
    fs.mkdirSync(path.dirname(tmpPath), { recursive: true });
    return tmpPath;
  }
}

const DB_PATH = resolveDatabasePath();

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    specialty TEXT NOT NULL,
    qualification TEXT NOT NULL,
    experience_years INTEGER NOT NULL,
    fee_inr INTEGER NOT NULL,
    slot_duration_min INTEGER NOT NULL,
    working_days_json TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    break_start TEXT NOT NULL,
    break_end TEXT NOT NULL,
    languages_json TEXT NOT NULL,
    room_number TEXT NOT NULL,
    bio TEXT NOT NULL,
    image_url TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_ref TEXT NOT NULL UNIQUE,
    access_pin_hash TEXT NOT NULL,
    doctor_id TEXT NOT NULL REFERENCES doctors(id),
    appointment_date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    patient_name TEXT NOT NULL,
    patient_phone TEXT NOT NULL,
    patient_email TEXT NOT NULL,
    patient_age INTEGER NOT NULL,
    patient_gender TEXT NOT NULL,
    reason TEXT NOT NULL,
    fee_inr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('booked', 'completed', 'cancelled')),
    cancellation_reason TEXT,
    created_at_ist TEXT NOT NULL,
    updated_at_ist TEXT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_slot
  ON appointments(doctor_id, appointment_date, time_slot)
  WHERE status IN ('booked', 'completed');

  CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date
  ON appointments(doctor_id, appointment_date);

  CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at_ist TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target_ref TEXT NOT NULL,
    details TEXT NOT NULL,
    created_at_ist TEXT NOT NULL
  );
`);

const apptColumns = db.prepare('PRAGMA table_info(appointments)').all() as Array<{ name: string }>;
if (!apptColumns.some((col) => col.name === 'patient_id')) {
  db.exec('ALTER TABLE appointments ADD COLUMN patient_id INTEGER REFERENCES patients(id);');
}
db.exec('CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id);');

const seedStmt = db.prepare(`
  INSERT OR IGNORE INTO doctors (
    id, name, specialty, qualification, experience_years, fee_inr,
    slot_duration_min, working_days_json, start_time, end_time,
    break_start, break_end, languages_json, room_number, bio,
    image_url, is_active, updated_at
  ) VALUES (
    ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?, ?, ?,
    ?, 1, ?
  )
`);

const nowIst = getISTNow().isoTimestamp;
for (const doc of SEED_DOCTORS) {
  seedStmt.run(
    doc.id,
    doc.name,
    doc.specialty,
    doc.qualification,
    doc.experienceYears,
    doc.feeInr,
    doc.slotDurationMin,
    JSON.stringify(doc.workingDays),
    doc.startTime,
    doc.endTime,
    doc.breakStart,
    doc.breakEnd,
    JSON.stringify(doc.languages),
    doc.roomNumber,
    doc.bio,
    doc.imageUrl,
    nowIst
  );
}

function mapDoctorRow(row: Record<string, unknown>): DoctorRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    specialty: String(row.specialty),
    qualification: String(row.qualification),
    experienceYears: Number(row.experience_years),
    feeInr: Number(row.fee_inr),
    slotDurationMin: Number(row.slot_duration_min),
    workingDays: JSON.parse(String(row.working_days_json)) as number[],
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    breakStart: String(row.break_start),
    breakEnd: String(row.break_end),
    languages: JSON.parse(String(row.languages_json)) as string[],
    roomNumber: String(row.room_number),
    bio: String(row.bio),
    imageUrl: String(row.image_url),
    isActive: Number(row.is_active) === 1,
  };
}

function mapAppointmentRow(row: Record<string, unknown>): AppointmentRecord {
  return {
    id: Number(row.id),
    bookingRef: String(row.booking_ref),
    doctorId: String(row.doctor_id),
    doctorName: String(row.doctor_name),
    doctorSpecialty: String(row.doctor_specialty),
    roomNumber: String(row.room_number),
    appointmentDate: String(row.appointment_date),
    timeSlot: String(row.time_slot),
    patientName: String(row.patient_name),
    patientPhone: String(row.patient_phone),
    patientEmail: String(row.patient_email),
    patientAge: Number(row.patient_age),
    patientGender: String(row.patient_gender),
    reason: String(row.reason),
    feeInr: Number(row.fee_inr),
    status: row.status as 'booked' | 'completed' | 'cancelled',
    cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : null,
    createdAtIst: String(row.created_at_ist),
    updatedAtIst: String(row.updated_at_ist),
  };
}

export function listDoctors(includeInactive: boolean = false): DoctorRecord[] {
  const sql = includeInactive
    ? 'SELECT * FROM doctors ORDER BY specialty ASC, name ASC'
    : 'SELECT * FROM doctors WHERE is_active = 1 ORDER BY specialty ASC, name ASC';
  const rows = db.prepare(sql).all() as Record<string, unknown>[];
  return rows.map(mapDoctorRow);
}

export function getDoctorById(doctorId: string): DoctorRecord | null {
  const row = db
    .prepare('SELECT * FROM doctors WHERE id = ?')
    .get(doctorId) as Record<string, unknown> | undefined;
  return row ? mapDoctorRow(row) : null;
}

export function generateDoctorScheduleTimes(doctor: DoctorRecord): string[] {
  const start = parseTimeToMinutes(doctor.startTime);
  const end = parseTimeToMinutes(doctor.endTime);
  const breakStart = parseTimeToMinutes(doctor.breakStart);
  const breakEnd = parseTimeToMinutes(doctor.breakEnd);
  const step = doctor.slotDurationMin;

  const times: string[] = [];
  for (let t = start; t + step <= end; t += step) {
    if (t >= breakStart && t < breakEnd) continue;
    times.push(minutesToTimeStr(t));
  }
  return times;
}

export function getBookedTimesForDoctorDate(doctorId: string, dateStr: string): Set<string> {
  const rows = db
    .prepare(
      `SELECT time_slot FROM appointments
       WHERE doctor_id = ? AND appointment_date = ? AND status IN ('booked', 'completed')`
    )
    .all(doctorId, dateStr) as Array<{ time_slot: string }>;
  return new Set(rows.map((r) => r.time_slot));
}

export interface CreateBookingInput {
  doctorId: string;
  appointmentDate: string;
  timeSlot: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  patientAge: number;
  patientGender: string;
  reason: string;
  patientId?: number | null;
}

export class BookingConflictError extends Error {}
export class ValidationError extends Error {}

export function createAppointmentAtomic(input: CreateBookingInput): {
  appointment: AppointmentRecord;
  accessPin: string;
} {
  const ist = getISTNow();
  const year = input.appointmentDate.slice(0, 4);
  const accessPin = generateAccessPin();
  const accessPinHash = hashSecret(accessPin);

  db.exec('BEGIN IMMEDIATE');
  try {
    const doctor = getDoctorById(input.doctorId);
    if (!doctor || !doctor.isActive) {
      throw new ValidationError('Selected doctor is currently unavailable for bookings.');
    }

    const existing = db
      .prepare(
        `SELECT id FROM appointments
         WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ?
         AND status IN ('booked', 'completed')`
      )
      .get(input.doctorId, input.appointmentDate, input.timeSlot) as
      | { id: number }
      | undefined;

    if (existing) {
      throw new BookingConflictError(
        'This time slot was just reserved by another patient. Please select another available slot.'
      );
    }

    let bookingRef = generateBookingRef(year);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const refTaken = db
        .prepare('SELECT id FROM appointments WHERE booking_ref = ?')
        .get(bookingRef);
      if (!refTaken) break;
      bookingRef = generateBookingRef(year);
    }

    const insertResult = db
      .prepare(
        `INSERT INTO appointments (
          booking_ref, access_pin_hash, patient_id, doctor_id, appointment_date, time_slot,
          patient_name, patient_phone, patient_email, patient_age, patient_gender,
          reason, fee_inr, status, cancellation_reason, created_at_ist, updated_at_ist
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'booked', NULL, ?, ?)`
      )
      .run(
        bookingRef,
        accessPinHash,
        input.patientId ?? null,
        doctor.id,
        input.appointmentDate,
        input.timeSlot,
        input.patientName,
        input.patientPhone,
        input.patientEmail,
        input.patientAge,
        input.patientGender,
        input.reason,
        doctor.feeInr,
        ist.isoTimestamp,
        ist.isoTimestamp
      );

    db.prepare(
      `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      'patient',
      'BOOKING_CREATED',
      bookingRef,
      `${doctor.name} · ${input.appointmentDate} ${input.timeSlot} IST · ${maskPhone(input.patientPhone)}`,
      ist.isoTimestamp
    );

    const inserted = db
      .prepare(
        `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = ?`
      )
      .get(Number(insertResult.lastInsertRowid)) as Record<string, unknown>;

    db.exec('COMMIT');

    return {
      appointment: mapAppointmentRow(inserted),
      accessPin,
    };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      throw new BookingConflictError(
        'This time slot was just reserved by another patient. Please select another available slot.'
      );
    }
    throw err;
  }
}

export function lookupAppointmentSecure(
  bookingRef: string,
  accessPin: string
): AppointmentRecord | null {
  const row = db
    .prepare(
      `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE UPPER(a.booking_ref) = UPPER(?)`
    )
    .get(bookingRef.trim()) as (Record<string, unknown> & { access_pin_hash: string }) | undefined;

  if (!row) return null;
  if (!verifySecret(accessPin.trim(), String(row.access_pin_hash))) {
    return null;
  }

  return mapAppointmentRow(row);
}

export function cancelAppointmentByPatient(
  bookingRef: string,
  accessPin: string,
  reason: string
): AppointmentRecord {
  const ist = getISTNow();
  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db
      .prepare(
        `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE UPPER(a.booking_ref) = UPPER(?)`
      )
      .get(bookingRef.trim()) as (Record<string, unknown> & { access_pin_hash: string }) | undefined;

    if (!row || !verifySecret(accessPin.trim(), String(row.access_pin_hash))) {
      throw new ValidationError('Invalid booking reference or access PIN.');
    }

    const currentStatus = String(row.status);
    if (currentStatus === 'cancelled') {
      throw new ValidationError('This appointment has already been cancelled.');
    }
    if (currentStatus === 'completed') {
      throw new ValidationError('Completed appointments cannot be cancelled.');
    }

    const apptDate = String(row.appointment_date);
    const apptTime = String(row.time_slot);
    if (
      apptDate < ist.date ||
      (apptDate === ist.date && parseTimeToMinutes(apptTime) <= ist.minutesSinceMidnight)
    ) {
      throw new ValidationError('Past appointment slots cannot be cancelled online.');
    }

    const cleanReason = reason || 'Cancelled by patient';
    db.prepare(
      `UPDATE appointments
       SET status = 'cancelled', cancellation_reason = ?, updated_at_ist = ?
       WHERE id = ?`
    ).run(cleanReason, ist.isoTimestamp, Number(row.id));

    db.prepare(
      `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      'patient',
      'BOOKING_CANCELLED',
      String(row.booking_ref),
      `Slot reopened (${apptDate} ${apptTime} IST) · ${maskEmail(String(row.patient_email))}`,
      ist.isoTimestamp
    );

    const updated = db
      .prepare(
        `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = ?`
      )
      .get(Number(row.id)) as Record<string, unknown>;

    db.exec('COMMIT');
    return mapAppointmentRow(updated);
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

function mapPatientRow(row: Record<string, unknown>): PatientProfile {
  return {
    id: Number(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: String(row.email),
    createdAtIst: String(row.created_at_ist),
  };
}

export function registerPatientAccount(input: {
  fullName: string;
  phone: string;
  email: string;
  password: string;
}): PatientProfile {
  const ist = getISTNow();
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanPhone = input.phone.trim();

  const existing = db
    .prepare('SELECT id FROM patients WHERE LOWER(email) = ? OR phone = ?')
    .get(normalizedEmail, cleanPhone) as { id: number } | undefined;

  if (existing) {
    throw new ValidationError(
      'An account with this email or mobile number already exists. Please sign in.'
    );
  }

  const passwordHash = hashSecret(input.password);
  const res = db
    .prepare(
      `INSERT INTO patients (full_name, phone, email, password_hash, created_at_ist)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(input.fullName.trim(), cleanPhone, normalizedEmail, passwordHash, ist.isoTimestamp);

  const patientId = Number(res.lastInsertRowid);
  db.prepare(
    `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    'patient',
    'PATIENT_REGISTERED',
    `PAT-${patientId}`,
    `Registered patient account (${maskPhone(cleanPhone)} · ${maskEmail(normalizedEmail)})`,
    ist.isoTimestamp
  );

  const created = db
    .prepare('SELECT id, full_name, phone, email, created_at_ist FROM patients WHERE id = ?')
    .get(patientId) as Record<string, unknown>;
  return mapPatientRow(created);
}

export function authenticatePatientAccount(
  identifier: string,
  password: string
): PatientProfile | null {
  const clean = identifier.trim();
  const normalizedEmail = clean.toLowerCase();
  const row = db
    .prepare('SELECT * FROM patients WHERE LOWER(email) = ? OR phone = ?')
    .get(normalizedEmail, clean) as (Record<string, unknown> & { password_hash: string }) | undefined;

  if (!row) return null;
  if (!verifySecret(password, String(row.password_hash))) {
    return null;
  }
  return mapPatientRow(row);
}

export function getPatientById(patientId: number): PatientProfile | null {
  const row = db
    .prepare('SELECT id, full_name, phone, email, created_at_ist FROM patients WHERE id = ?')
    .get(patientId) as Record<string, unknown> | undefined;
  return row ? mapPatientRow(row) : null;
}

export function listPatientAppointments(patientId: number): AppointmentRecord[] {
  const rows = db
    .prepare(
      `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.patient_id = ?
       ORDER BY a.appointment_date DESC, a.time_slot DESC, a.id DESC`
    )
    .all(patientId) as Record<string, unknown>[];
  return rows.map(mapAppointmentRow);
}

export function claimAppointmentForPatient(
  patientId: number,
  bookingRef: string,
  accessPin: string
): AppointmentRecord {
  const ist = getISTNow();
  const row = db
    .prepare(
      `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE UPPER(a.booking_ref) = UPPER(?)`
    )
    .get(bookingRef.trim()) as
    | (Record<string, unknown> & { access_pin_hash: string; patient_id: number | null })
    | undefined;

  if (!row || !verifySecret(accessPin.trim(), String(row.access_pin_hash))) {
    throw new ValidationError('Invalid Booking Reference or 6-digit Access PIN.');
  }

  if (row.patient_id !== null && Number(row.patient_id) !== patientId) {
    throw new ValidationError('This booking is already linked to another patient account.');
  }

  if (row.patient_id === null) {
    db.prepare('UPDATE appointments SET patient_id = ?, updated_at_ist = ? WHERE id = ?').run(
      patientId,
      ist.isoTimestamp,
      Number(row.id)
    );
  }

  const updated = db
    .prepare(
      `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.id = ?`
    )
    .get(Number(row.id)) as Record<string, unknown>;
  return mapAppointmentRow(updated);
}

export function cancelAppointmentByAccountOwner(
  patientId: number,
  bookingRef: string,
  reason: string
): AppointmentRecord {
  const ist = getISTNow();
  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db
      .prepare(
        `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE UPPER(a.booking_ref) = UPPER(?) AND a.patient_id = ?`
      )
      .get(bookingRef.trim(), patientId) as Record<string, unknown> | undefined;

    if (!row) {
      throw new ValidationError('Appointment not found in your account.');
    }

    const currentStatus = String(row.status);
    if (currentStatus === 'cancelled') {
      throw new ValidationError('This appointment has already been cancelled.');
    }
    if (currentStatus === 'completed') {
      throw new ValidationError('Completed appointments cannot be cancelled.');
    }

    const apptDate = String(row.appointment_date);
    const apptTime = String(row.time_slot);
    if (
      apptDate < ist.date ||
      (apptDate === ist.date && parseTimeToMinutes(apptTime) <= ist.minutesSinceMidnight)
    ) {
      throw new ValidationError('Past appointment slots cannot be cancelled online.');
    }

    const cleanReason = reason || 'Cancelled by patient account';
    db.prepare(
      `UPDATE appointments
       SET status = 'cancelled', cancellation_reason = ?, updated_at_ist = ?
       WHERE id = ?`
    ).run(cleanReason, ist.isoTimestamp, Number(row.id));

    db.prepare(
      `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      'patient',
      'BOOKING_CANCELLED',
      String(row.booking_ref),
      `Slot reopened via patient account (${apptDate} ${apptTime} IST)`,
      ist.isoTimestamp
    );

    const updated = db
      .prepare(
        `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = ?`
      )
      .get(Number(row.id)) as Record<string, unknown>;

    db.exec('COMMIT');
    return mapAppointmentRow(updated);
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

export function getAdminPasscodeHash(): string | null {
  const row = db
    .prepare("SELECT value FROM admin_settings WHERE key = 'admin_passcode_hash'")
    .get() as { value: string } | undefined;
  return row ? row.value : null;
}

export function claimInitialAdminPasscode(passcode: string): boolean {
  const ist = getISTNow();
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare("SELECT value FROM admin_settings WHERE key = 'admin_passcode_hash'")
      .get() as { value: string } | undefined;
    if (existing) {
      db.exec('ROLLBACK');
      return false;
    }

    const hash = hashSecret(passcode);
    db.prepare(
      `INSERT INTO admin_settings (key, value, updated_at)
       VALUES ('admin_passcode_hash', ?, ?)`
    ).run(hash, ist.isoTimestamp);

    db.prepare(
      `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
       VALUES (?, ?, ?, ?, ?)`
    ).run('admin', 'ADMIN_CLAIMED', 'ADMIN_AUTH', 'Initial admin passcode claimed', ist.isoTimestamp);

    db.exec('COMMIT');
    return true;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

export function listAllAppointmentsForAdmin(): AppointmentRecord[] {
  const rows = db
    .prepare(
      `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       ORDER BY a.appointment_date DESC, a.time_slot DESC, a.id DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapAppointmentRow);
}

export function listAuditLogs(limit: number = 40): AuditLogRecord[] {
  const rows = db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    actor: String(r.actor),
    action: String(r.action),
    targetRef: String(r.target_ref),
    details: String(r.details),
    createdAtIst: String(r.created_at_ist),
  }));
}

export function updateAppointmentStatusByAdmin(
  bookingRef: string,
  nextStatus: 'booked' | 'completed' | 'cancelled',
  note: string
): AppointmentRecord {
  const ist = getISTNow();
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT * FROM appointments WHERE UPPER(booking_ref) = UPPER(?)')
      .get(bookingRef.trim()) as Record<string, unknown> | undefined;

    if (!existing) {
      throw new ValidationError('Appointment not found.');
    }

    if (nextStatus === 'booked' && String(existing.status) === 'cancelled') {
      const slotTaken = db
        .prepare(
          `SELECT id FROM appointments
           WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ?
           AND status IN ('booked', 'completed') AND id != ?`
        )
        .get(
          String(existing.doctor_id),
          String(existing.appointment_date),
          String(existing.time_slot),
          Number(existing.id)
        );
      if (slotTaken) {
        throw new BookingConflictError(
          'Cannot restore this booking because the time slot was already booked by another patient.'
        );
      }
    }

    const cancellationReason =
      nextStatus === 'cancelled'
        ? note || 'Cancelled by clinic administration'
        : null;

    db.prepare(
      `UPDATE appointments
       SET status = ?, cancellation_reason = ?, updated_at_ist = ?
       WHERE id = ?`
    ).run(nextStatus, cancellationReason, ist.isoTimestamp, Number(existing.id));

    db.prepare(
      `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      'admin',
      `STATUS_${nextStatus.toUpperCase()}`,
      String(existing.booking_ref),
      note || `Updated status to ${nextStatus}`,
      ist.isoTimestamp
    );

    const updated = db
      .prepare(
        `SELECT a.*, d.name AS doctor_name, d.specialty AS doctor_specialty, d.room_number AS room_number
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = ?`
      )
      .get(Number(existing.id)) as Record<string, unknown>;

    db.exec('COMMIT');
    return mapAppointmentRow(updated);
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

export function updateDoctorByAdmin(
  doctorId: string,
  updates: { feeInr?: number; isActive?: boolean }
): DoctorRecord {
  const ist = getISTNow();
  const doc = getDoctorById(doctorId);
  if (!doc) {
    throw new ValidationError('Doctor record not found.');
  }

  const nextFee = typeof updates.feeInr === 'number' ? updates.feeInr : doc.feeInr;
  const nextActive = typeof updates.isActive === 'boolean' ? updates.isActive : doc.isActive;

  db.prepare(
    `UPDATE doctors SET fee_inr = ?, is_active = ?, updated_at = ? WHERE id = ?`
  ).run(nextFee, nextActive ? 1 : 0, ist.isoTimestamp, doctorId);

  db.prepare(
    `INSERT INTO audit_logs (actor, action, target_ref, details, created_at_ist)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    'admin',
    'DOCTOR_UPDATED',
    doctorId,
    `${doc.name} · Fee ₹${nextFee} · Active: ${nextActive ? 'Yes' : 'No'}`,
    ist.isoTimestamp
  );

  return getDoctorById(doctorId)!;
}

export function clearTestAppointmentsByPrefix(prefix: string): number {
  const result = db
    .prepare('DELETE FROM appointments WHERE patient_email LIKE ?')
    .run(`${prefix}%`);
  return Number(result.changes ?? 0);
}
