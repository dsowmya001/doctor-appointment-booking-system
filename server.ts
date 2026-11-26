import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  BookingConflictError,
  ValidationError,
  cancelAppointmentByPatient,
  claimInitialAdminPasscode,
  createAppointmentAtomic,
  generateDoctorScheduleTimes,
  getAdminPasscodeHash,
  getBookedTimesForDoctorDate,
  getDoctorById,
  listAllAppointmentsForAdmin,
  listAuditLogs,
  listDoctors,
  lookupAppointmentSecure,
  updateAppointmentStatusByAdmin,
  updateDoctorByAdmin,
} from './server/db.ts';
import {
  createAdminToken,
  createRateLimiter,
  escapeCsvCell,
  maskEmail,
  maskPhone,
  sanitizeText,
  timingSafeStringMatch,
  verifyAdminToken,
  verifySecret,
} from './server/security.ts';
import {
  CLINIC_TIMEZONE,
  addDaysToDateStr,
  formatDisplayDateIST,
  formatTime12h,
  getISTNow,
  getISTWeekday,
  isValidDateStr,
  parseTimeToMinutes,
} from './server/timezone.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Baseline security headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const patientLookupLimiter = createRateLimiter(5 * 60 * 1000, 15);
const adminAuthLimiter = createRateLimiter(5 * 60 * 1000, 12);

function getConfiguredEnvAdminPasscode(): string {
  const val = process.env.ADMIN_PASSCODE;
  return typeof val === 'string' ? val.trim() : '';
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifyAdminToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Admin session expired or invalid. Please sign in again.' });
    return;
  }
  next();
}

// 1. Health & live IST time
app.get('/api/health', (_req: Request, res: Response) => {
  const ist = getISTNow();
  res.json({
    ok: true,
    timezone: CLINIC_TIMEZONE,
    ist,
  });
});

// 2. Public Doctors Catalog (No patient PII)
app.get('/api/doctors', (_req: Request, res: Response) => {
  const doctors = listDoctors(false);
  res.json({
    timezone: CLINIC_TIMEZONE,
    ist: getISTNow(),
    doctors,
  });
});

// 3. Public IST Slot Availability (Zero patient PII exposed)
app.get('/api/slots', (req: Request, res: Response) => {
  const doctorId = sanitizeText(req.query.doctorId, 80);
  const dateStr = sanitizeText(req.query.date, 12);

  if (!doctorId || !isValidDateStr(dateStr)) {
    res.status(400).json({ error: 'Valid doctorId and YYYY-MM-DD date are required.' });
    return;
  }

  const doctor = getDoctorById(doctorId);
  if (!doctor || !doctor.isActive) {
    res.status(404).json({ error: 'Doctor not found or currently unavailable.' });
    return;
  }

  const ist = getISTNow();
  const maxDate = addDaysToDateStr(ist.date, 30);

  if (dateStr < ist.date) {
    res.status(400).json({ error: 'Cannot view or book slots for past dates in IST.' });
    return;
  }

  if (dateStr > maxDate) {
    res.status(400).json({ error: 'Bookings are open up to 30 days in advance.' });
    return;
  }

  const weekday = getISTWeekday(dateStr);
  const worksToday = doctor.workingDays.includes(weekday);
  if (!worksToday) {
    res.json({
      doctorId: doctor.id,
      date: dateStr,
      displayDate: formatDisplayDateIST(dateStr),
      timezone: CLINIC_TIMEZONE,
      worksOnDate: false,
      slots: [],
    });
    return;
  }

  const allTimes = generateDoctorScheduleTimes(doctor);
  const bookedSet = getBookedTimesForDoctorDate(doctor.id, dateStr);
  const isToday = dateStr === ist.date;
  const cutoffMinutes = ist.minutesSinceMidnight + 15; // 15-minute IST lead buffer

  const slots = allTimes.map((time24) => {
    const isBooked = bookedSet.has(time24);
    const isPast = isToday && parseTimeToMinutes(time24) <= cutoffMinutes;
    const status = isBooked ? 'booked' : isPast ? 'past' : 'available';
    return {
      time: time24,
      label: formatTime12h(time24),
      available: status === 'available',
      status,
    };
  });

  res.json({
    doctorId: doctor.id,
    date: dateStr,
    displayDate: formatDisplayDateIST(dateStr),
    timezone: CLINIC_TIMEZONE,
    worksOnDate: true,
    slots,
  });
});

// 4. Create Appointment (Server-side validation + IST checks + Concurrency-safe SQLite lock)
app.post('/api/appointments', (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const doctorId = sanitizeText(body.doctorId, 80);
    const appointmentDate = sanitizeText(body.appointmentDate, 12);
    const timeSlot = sanitizeText(body.timeSlot, 8);
    const patientName = sanitizeText(body.patientName, 80);
    const patientPhone = sanitizeText(body.patientPhone, 20).replace(/\s+/g, '');
    const patientEmail = sanitizeText(body.patientEmail, 120).toLowerCase();
    const patientAgeRaw = Number(body.patientAge);
    const patientGender = sanitizeText(body.patientGender, 24);
    const reason = sanitizeText(body.reason, 300);

    if (!doctorId || !/^[a-z0-9-]+$/.test(doctorId)) {
      res.status(400).json({ error: 'Please select a valid specialist doctor.' });
      return;
    }

    if (!isValidDateStr(appointmentDate)) {
      res.status(400).json({ error: 'Appointment date must be in YYYY-MM-DD format.' });
      return;
    }

    if (!/^\d{2}:\d{2}$/.test(timeSlot)) {
      res.status(400).json({ error: 'Please select a valid time slot.' });
      return;
    }

    if (patientName.length < 2) {
      res.status(400).json({ error: 'Patient full name must be at least 2 characters.' });
      return;
    }

    if (!/^[6-9]\d{9}$/.test(patientPhone)) {
      res.status(400).json({
        error: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    if (!Number.isInteger(patientAgeRaw) || patientAgeRaw < 0 || patientAgeRaw > 120) {
      res.status(400).json({ error: 'Patient age must be a whole number between 0 and 120.' });
      return;
    }

    const allowedGenders = ['Female', 'Male', 'Other', 'Prefer not to say'];
    if (!allowedGenders.includes(patientGender)) {
      res.status(400).json({ error: 'Please select a valid gender option.' });
      return;
    }

    if (reason.length < 4) {
      res.status(400).json({ error: 'Please describe your visit reason (at least 4 characters).' });
      return;
    }

    const doctor = getDoctorById(doctorId);
    if (!doctor || !doctor.isActive) {
      res.status(404).json({ error: 'Selected doctor is not available.' });
      return;
    }

    const ist = getISTNow();
    const maxDate = addDaysToDateStr(ist.date, 30);

    if (appointmentDate < ist.date) {
      res.status(400).json({ error: 'Cannot book appointments in the past (IST).' });
      return;
    }

    if (appointmentDate > maxDate) {
      res.status(400).json({ error: 'Appointments can only be booked up to 30 days ahead.' });
      return;
    }

    const weekday = getISTWeekday(appointmentDate);
    if (!doctor.workingDays.includes(weekday)) {
      res.status(400).json({ error: `${doctor.name} does not practice on this day.` });
      return;
    }

    const validScheduleSlots = generateDoctorScheduleTimes(doctor);
    if (!validScheduleSlots.includes(timeSlot)) {
      res.status(400).json({ error: 'Requested time is outside the doctor schedule.' });
      return;
    }

    if (
      appointmentDate === ist.date &&
      parseTimeToMinutes(timeSlot) <= ist.minutesSinceMidnight + 15
    ) {
      res.status(400).json({
        error: 'Same-day appointments require at least 15 minutes advance notice (IST).',
      });
      return;
    }

    const { appointment, accessPin } = createAppointmentAtomic({
      doctorId: doctor.id,
      appointmentDate,
      timeSlot,
      patientName,
      patientPhone,
      patientEmail,
      patientAge: patientAgeRaw,
      patientGender,
      reason,
    });

    res.status(201).json({
      message: 'Appointment confirmed.',
      accessPin,
      appointment: {
        ...appointment,
        displayDate: formatDisplayDateIST(appointment.appointmentDate),
        displayTime: formatTime12h(appointment.timeSlot),
        timezone: CLINIC_TIMEZONE,
      },
    });
  } catch (err) {
    if (err instanceof BookingConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Create appointment error:', err);
    res.status(500).json({ error: 'Unable to process appointment booking.' });
  }
});

// 5. Secure Patient Lookup (Requires Booking Ref + 6-digit Access PIN)
app.post('/api/appointments/lookup', patientLookupLimiter, (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const bookingRef = sanitizeText(body.bookingRef, 30).toUpperCase();
  const accessPin = sanitizeText(body.accessPin, 12);

  if (!/^APT-\d{4}-[A-Z0-9]{5}$/.test(bookingRef) || !/^\d{6}$/.test(accessPin)) {
    res.status(400).json({
      error: 'Enter a valid Booking Reference (e.g. APT-2026-AB12C) and 6-digit Access PIN.',
    });
    return;
  }

  const record = lookupAppointmentSecure(bookingRef, accessPin);
  if (!record) {
    res.status(404).json({
      error: 'No appointment matched that Booking Reference and Access PIN.',
    });
    return;
  }

  const ist = getISTNow();
  const isFutureOrUpcoming =
    record.status === 'booked' &&
    (record.appointmentDate > ist.date ||
      (record.appointmentDate === ist.date &&
        parseTimeToMinutes(record.timeSlot) > ist.minutesSinceMidnight));

  res.json({
    appointment: {
      bookingRef: record.bookingRef,
      doctorId: record.doctorId,
      doctorName: record.doctorName,
      doctorSpecialty: record.doctorSpecialty,
      roomNumber: record.roomNumber,
      appointmentDate: record.appointmentDate,
      displayDate: formatDisplayDateIST(record.appointmentDate),
      timeSlot: record.timeSlot,
      displayTime: formatTime12h(record.timeSlot),
      timezone: CLINIC_TIMEZONE,
      patientName: record.patientName,
      maskedPhone: maskPhone(record.patientPhone),
      maskedEmail: maskEmail(record.patientEmail),
      patientAge: record.patientAge,
      patientGender: record.patientGender,
      reason: record.reason,
      feeInr: record.feeInr,
      status: record.status,
      cancellationReason: record.cancellationReason,
      canCancel: isFutureOrUpcoming,
      createdAtIst: record.createdAtIst,
    },
  });
});

// 6. Secure Patient Cancellation (Requires Booking Ref + 6-digit Access PIN)
app.post('/api/appointments/cancel', patientLookupLimiter, (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const bookingRef = sanitizeText(body.bookingRef, 30).toUpperCase();
    const accessPin = sanitizeText(body.accessPin, 12);
    const reason = sanitizeText(body.reason, 200);

    if (!/^APT-\d{4}-[A-Z0-9]{5}$/.test(bookingRef) || !/^\d{6}$/.test(accessPin)) {
      res.status(400).json({
        error: 'Valid Booking Reference and 6-digit Access PIN are required.',
      });
      return;
    }

    const updated = cancelAppointmentByPatient(bookingRef, accessPin, reason);

    res.json({
      message: 'Appointment cancelled and time slot released.',
      appointment: {
        bookingRef: updated.bookingRef,
        doctorId: updated.doctorId,
        doctorName: updated.doctorName,
        doctorSpecialty: updated.doctorSpecialty,
        roomNumber: updated.roomNumber,
        appointmentDate: updated.appointmentDate,
        displayDate: formatDisplayDateIST(updated.appointmentDate),
        timeSlot: updated.timeSlot,
        displayTime: formatTime12h(updated.timeSlot),
        timezone: CLINIC_TIMEZONE,
        patientName: updated.patientName,
        maskedPhone: maskPhone(updated.patientPhone),
        maskedEmail: maskEmail(updated.patientEmail),
        patientAge: updated.patientAge,
        patientGender: updated.patientGender,
        reason: updated.reason,
        feeInr: updated.feeInr,
        status: updated.status,
        cancellationReason: updated.cancellationReason,
        canCancel: false,
        createdAtIst: updated.createdAtIst,
      },
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Patient cancel error:', err);
    res.status(500).json({ error: 'Unable to cancel appointment.' });
  }
});

// 7. Admin Auth Status & First-Run Bootstrap
app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
  const envConfigured = getConfiguredEnvAdminPasscode().length > 0;
  const isClaimed = getAdminPasscodeHash() !== null;
  res.json({
    envConfigured,
    isClaimed,
    needsFirstRunSetup: !envConfigured && !isClaimed,
  });
});

app.post('/api/admin/setup', adminAuthLimiter, (req: Request, res: Response) => {
  const envConfigured = getConfiguredEnvAdminPasscode().length > 0;
  if (envConfigured) {
    res.status(403).json({
      error: 'Admin passcode is managed via server environment configuration.',
    });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
  if (passcode.length < 8 || passcode.length > 72) {
    res.status(400).json({
      error: 'Admin passcode must be between 8 and 72 characters.',
    });
    return;
  }

  const claimed = claimInitialAdminPasscode(passcode);
  if (!claimed) {
    res.status(409).json({
      error: 'Admin passcode has already been claimed. Please sign in.',
    });
    return;
  }

  const token = createAdminToken();
  res.status(201).json({
    message: 'Initial admin passcode saved.',
    token,
  });
});

app.post('/api/admin/login', adminAuthLimiter, (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';

  if (!passcode) {
    res.status(400).json({ error: 'Passcode is required.' });
    return;
  }

  const envPasscode = getConfiguredEnvAdminPasscode();
  if (envPasscode.length > 0) {
    if (!timingSafeStringMatch(passcode, envPasscode)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    res.json({ token: createAdminToken() });
    return;
  }

  const storedHash = getAdminPasscodeHash();
  if (!storedHash) {
    res.status(409).json({
      error: 'Admin passcode has not been set up yet. Complete first-run setup first.',
    });
    return;
  }

  if (!verifySecret(passcode, storedHash)) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  res.json({ token: createAdminToken() });
});

// 8. Protected Admin Dashboard Routes
app.get('/api/admin/overview', requireAdminAuth, (_req: Request, res: Response) => {
  const ist = getISTNow();
  const appointments = listAllAppointmentsForAdmin().map((apt) => ({
    ...apt,
    displayDate: formatDisplayDateIST(apt.appointmentDate),
    displayTime: formatTime12h(apt.timeSlot),
  }));
  const doctors = listDoctors(true);
  const auditLogs = listAuditLogs(40);

  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter((a) => a.status === 'cancelled').length;
  const todayIstCount = appointments.filter(
    (a) => a.appointmentDate === ist.date && a.status !== 'cancelled'
  ).length;
  const confirmedRevenueInr = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + a.feeInr, 0);

  res.json({
    timezone: CLINIC_TIMEZONE,
    ist,
    metrics: {
      totalAppointments: appointments.length,
      bookedCount,
      completedCount,
      cancelledCount,
      todayIstCount,
      confirmedRevenueInr,
      activeDoctorsCount: doctors.filter((d) => d.isActive).length,
    },
    appointments,
    doctors,
    auditLogs,
  });
});

app.patch(
  '/api/admin/appointments/:bookingRef/status',
  requireAdminAuth,
  (req: Request, res: Response) => {
    try {
      const bookingRef = sanitizeText(req.params.bookingRef, 30);
      const body = req.body as Record<string, unknown>;
      const status = sanitizeText(body.status, 20);
      const note = sanitizeText(body.note, 200);

      if (status !== 'booked' && status !== 'completed' && status !== 'cancelled') {
        res.status(400).json({ error: 'Status must be booked, completed, or cancelled.' });
        return;
      }

      const updated = updateAppointmentStatusByAdmin(bookingRef, status, note);
      res.json({
        message: `Appointment ${updated.bookingRef} marked as ${updated.status}.`,
        appointment: {
          ...updated,
          displayDate: formatDisplayDateIST(updated.appointmentDate),
          displayTime: formatTime12h(updated.timeSlot),
        },
      });
    } catch (err) {
      if (err instanceof BookingConflictError) {
        res.status(409).json({ error: err.message });
        return;
      }
      if (err instanceof ValidationError) {
        res.status(400).json({ error: err.message });
        return;
      }
      console.error('Admin update status error:', err);
      res.status(500).json({ error: 'Unable to update appointment status.' });
    }
  }
);

app.patch('/api/admin/doctors/:doctorId', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const doctorId = sanitizeText(req.params.doctorId, 80);
    const body = req.body as Record<string, unknown>;
    const updates: { feeInr?: number; isActive?: boolean } = {};

    if (body.feeInr !== undefined) {
      const fee = Number(body.feeInr);
      if (!Number.isInteger(fee) || fee < 100 || fee > 10000) {
        res.status(400).json({ error: 'Consultation fee must be between ₹100 and ₹10,000.' });
        return;
      }
      updates.feeInr = fee;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== 'boolean') {
        res.status(400).json({ error: 'isActive must be a boolean.' });
        return;
      }
      updates.isActive = body.isActive;
    }

    const doctor = updateDoctorByAdmin(doctorId, updates);
    res.json({ message: 'Doctor profile updated.', doctor });
  } catch (err) {
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Admin update doctor error:', err);
    res.status(500).json({ error: 'Unable to update doctor.' });
  }
});

app.get('/api/admin/export-csv', requireAdminAuth, (_req: Request, res: Response) => {
  const appointments = listAllAppointmentsForAdmin();
  const headers = [
    'Booking Ref',
    'Status',
    'Date (IST)',
    'Time (IST)',
    'Doctor',
    'Specialty',
    'Patient Name',
    'Phone',
    'Email',
    'Age',
    'Gender',
    'Fee (INR)',
    'Reason',
    'Created At (IST)',
  ];

  const rows = appointments.map((a) =>
    [
      a.bookingRef,
      a.status,
      a.appointmentDate,
      a.timeSlot,
      a.doctorName,
      a.doctorSpecialty,
      a.patientName,
      a.patientPhone,
      a.patientEmail,
      a.patientAge,
      a.patientGender,
      a.feeInr,
      a.reason,
      a.createdAtIst,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  const istDate = getISTNow().date;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ayussh-hospitals-appointments-${istDate}.csv"`
  );
  res.send(csvContent);
});

async function startServer() {
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ayussh Hospitals server running on http://0.0.0.0:${PORT} (${CLINIC_TIMEZONE})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
