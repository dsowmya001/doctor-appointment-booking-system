import { Check, Copy, Printer, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AppointmentReceipt, Doctor, PatientAccount, SlotsResponse } from '../types.ts';
import { readJsonResponse } from '../utils/api.ts';
import {
  formatINR,
  formatTime12h,
  formatWorkingDays,
  getNextDaysIST,
} from '../utils/ist.ts';

interface BookingPageProps {
  doctors: Doctor[];
  initialDoctorId: string | null;
  initialDate?: string | null;
  initialSlot?: string | null;
  patientToken: string | null;
  patientUser: PatientAccount | null;
  onGoToLookup: (bookingRef: string) => void;
  onGoToAccount: () => void;
}

export default function BookingPage({
  doctors,
  initialDoctorId,
  initialDate,
  initialSlot,
  patientToken,
  patientUser,
  onGoToLookup,
  onGoToAccount,
}: BookingPageProps) {
  const istDays = useMemo(() => getNextDaysIST(14), []);

  const [doctorId, setDoctorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(initialDate || (istDays[0]?.date ?? ''));
  const [selectedSlot, setSelectedSlot] = useState<string>(initialSlot || '');
  const [pendingSlotSelection, setPendingSlotSelection] = useState<string | null>(initialSlot ?? null);
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});

  const [slotsData, setSlotsData] = useState<SlotsResponse | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState('Female');
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [confirmed, setConfirmed] = useState<{
    appointment: AppointmentReceipt;
    accessPin: string;
  } | null>(null);
  const [copiedDetails, setCopiedDetails] = useState(false);

  useEffect(() => {
    if (doctors.length === 0) return;
    if (initialDoctorId && doctors.some((d) => d.id === initialDoctorId)) {
      setDoctorId(initialDoctorId);
    } else if (!doctorId || !doctors.some((d) => d.id === doctorId)) {
      setDoctorId(doctors[0].id);
    }
  }, [doctors, initialDoctorId, doctorId]);

  useEffect(() => {
    if (initialDate) {
      setSelectedDate(initialDate);
    }
    if (initialSlot) {
      setPendingSlotSelection(initialSlot);
    }
  }, [initialDate, initialSlot]);

  useEffect(() => {
    if (patientUser) {
      setPatientName((prev) => prev || patientUser.fullName);
      setPatientPhone((prev) => prev || patientUser.phone);
      setPatientEmail((prev) => prev || patientUser.email);
    }
  }, [patientUser]);

  const activeDoctor = useMemo(
    () => doctors.find((d) => d.id === doctorId) ?? null,
    [doctors, doctorId]
  );

  useEffect(() => {
    if (!activeDoctor) return;
    const currentDayObj = istDays.find((d) => d.date === selectedDate);
    if (!currentDayObj || !activeDoctor.workingDays.includes(currentDayObj.weekday)) {
      const firstWorking = istDays.find((d) =>
        activeDoctor.workingDays.includes(d.weekday)
      );
      if (firstWorking) {
        setSelectedDate(firstWorking.date);
      }
    }
  }, [activeDoctor, istDays, selectedDate]);

  const loadSlots = useCallback(async () => {
    if (!doctorId || !selectedDate) return;
    setSlotsLoading(true);
    setSlotsError(null);
    setSelectedSlot('');
    try {
      const res = await fetch(
        `/api/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(selectedDate)}`
      );
      const data = await readJsonResponse<SlotsResponse & { error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not load slot availability.');
      }
      const typed = data as SlotsResponse;
      setSlotsData(typed);
      if (pendingSlotSelection) {
        const matched = typed.slots.find(
          (s) => s.time === pendingSlotSelection && s.available
        );
        if (matched) {
          setSelectedSlot(matched.time);
        }
        setPendingSlotSelection(null);
      }
    } catch (err) {
      setSlotsError(err instanceof Error ? err.message : 'Unable to fetch slots.');
      setSlotsData(null);
    } finally {
      setSlotsLoading(false);
    }
  }, [doctorId, selectedDate, pendingSlotSelection]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const groupedSlots = useMemo(() => {
    const all = slotsData?.slots ?? [];
    const morning = all.filter((s) => Number(s.time.split(':')[0]) < 12);
    const afternoon = all.filter((s) => Number(s.time.split(':')[0]) >= 12);
    return {
      morning,
      afternoon,
      morningOpenCount: morning.filter((s) => s.available).length,
      afternoonOpenCount: afternoon.filter((s) => s.available).length,
    };
  }, [slotsData]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!doctorId || !selectedDate || !selectedSlot) {
      setSubmitError('Please select a specialist, date, and available IST time slot.');
      return;
    }

    const cleanPhone = patientPhone.replace(/\s+/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setSubmitError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }

    const ageNum = Number(patientAge);
    if (!Number.isInteger(ageNum) || ageNum < 0 || ageNum > 120) {
      setSubmitError('Enter a valid patient age between 0 and 120.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (patientToken) {
        headers.Authorization = `Bearer ${patientToken}`;
      }
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          doctorId,
          appointmentDate: selectedDate,
          timeSlot: selectedSlot,
          patientName: patientName.trim(),
          patientPhone: cleanPhone,
          patientEmail: patientEmail.trim(),
          patientAge: ageNum,
          patientGender,
          reason: reason.trim(),
        }),
      });
      const data = await readJsonResponse<{
        appointment?: AppointmentReceipt;
        accessPin?: string;
        error?: string;
      }>(res);
      if (!res.ok) {
        if (res.status === 409) {
          await loadSlots();
        }
        throw new Error(data.error || 'Booking could not be completed.');
      }

      setConfirmed({
        appointment: data.appointment as AppointmentReceipt,
        accessPin: String(data.accessPin),
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyDetails = async () => {
    if (!confirmed) return;
    const { appointment, accessPin } = confirmed;
    const text = `Ayussh Hospitals Appointment\nRef: ${appointment.bookingRef}\nPIN: ${accessPin}\nDoctor: ${appointment.doctorName} (${appointment.doctorSpecialty})\nSuite: ${appointment.roomNumber}\nWhen: ${appointment.displayDate} at ${appointment.displayTime} IST\nFee: ${formatINR(appointment.feeInr)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDetails(true);
      setTimeout(() => setCopiedDetails(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  if (confirmed) {
    const { appointment, accessPin } = confirmed;
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <p className="text-xs font-semibold text-teal-800">
                Ayussh Hospitals · Confirmed in Asia/Kolkata (IST)
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
                Appointment Confirmed
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Save your Booking Reference and one-time Access PIN to look up or cancel this visit.
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={handleCopyDetails}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedDetails ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedDetails ? 'Copied' : 'Copy Details'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Slip
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 rounded-lg border border-teal-200 bg-teal-50/60 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-600">Booking Reference</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {appointment.bookingRef}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600">
                Patient Access PIN (save now — shown once)
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-800 tabular-nums">
                {accessPin}
              </p>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Doctor & Specialty</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {appointment.doctorName} · {appointment.doctorSpecialty}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Consultation Suite</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{appointment.roomNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Date & Time (IST)</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {appointment.displayDate} · {appointment.displayTime} IST
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Consultation Fee</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {formatINR(appointment.feeInr)} (Pay at hospital desk)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Patient</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {appointment.patientName} ({appointment.patientAge} yrs · {appointment.patientGender})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Contact</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-800">
                +91 {appointment.patientPhone} · {appointment.patientEmail}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Reason for Visit</dt>
              <dd className="mt-0.5 text-slate-800">{appointment.reason}</dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-6 no-print">
            {patientUser ? (
              <button
                type="button"
                onClick={onGoToAccount}
                className="cursor-pointer rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
              >
                View in My Account
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onGoToLookup(appointment.bookingRef)}
                className="cursor-pointer rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
              >
                Manage / Cancel in My Booking
              </button>
            )}
            {!patientUser && (
              <button
                type="button"
                onClick={onGoToAccount}
                className="cursor-pointer rounded-lg border border-teal-700 bg-teal-50/40 px-5 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap"
              >
                Create Patient Login
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                setReason('');
                loadSlots();
              }}
              className="cursor-pointer rounded-lg border border-slate-300 px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              Book Another Appointment
            </button>
          </div>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-teal-800">Ayussh Hospitals · Outpatient Scheduling</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
          Book a Consultation
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          All slots operate in Asia/Kolkata (IST) with concurrency-safe duplicate booking protection.
        </p>

        {/* 3-Step Visual Progress Bar */}
        <div className="mt-5 grid grid-cols-3 gap-3 text-xs">
          <div className={`rounded-lg border px-3 py-2 ${doctorId ? 'border-teal-700 bg-teal-50/70 text-teal-900' : 'border-slate-200 bg-white text-slate-600'}`}>
            <span className="font-mono font-semibold">01</span> · Choose Specialist
          </div>
          <div className={`rounded-lg border px-3 py-2 ${selectedSlot ? 'border-teal-700 bg-teal-50/70 text-teal-900' : 'border-slate-200 bg-white text-slate-600'}`}>
            <span className="font-mono font-semibold">02</span> · Pick Date & IST Slot
          </div>
          <div className={`rounded-lg border px-3 py-2 ${patientName && patientPhone.length === 10 ? 'border-teal-700 bg-teal-50/70 text-teal-900' : 'border-slate-200 bg-white text-slate-600'}`}>
            <span className="font-mono font-semibold">03</span> · Patient Information
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-8 lg:col-span-8">
          {/* Step 1: Selectable Doctor Cards */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">
              1. Choose Specialist Doctor
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Select a consultant at Ayussh Hospitals to view their live schedule.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {doctors.map((doc) => {
                const selected = doc.id === doctorId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setDoctorId(doc.id)}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-lg border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-teal-700 bg-teal-50/60 ring-1 ring-teal-700'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                      {!failedPortraits[doc.id] ? (
                        <img
                          src={doc.imageUrl}
                          alt={doc.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedPortraits((prev) => ({ ...prev, [doc.id]: true }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-teal-50 font-display text-xs font-bold text-teal-800">
                          {doc.name.split(' ').slice(1).map((n) => n[0]).join('')}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-slate-900">
                        {doc.name}
                      </p>
                      <p className="truncate text-xs text-slate-600">
                        {doc.specialty} · {formatWorkingDays(doc.workingDays)}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-semibold text-teal-800 tabular-nums">
                        {formatINR(doc.feeInr)} · {doc.slotDurationMin}m slot
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Date & Time Slot */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                2. Select IST Date & Time Slot
              </h2>
              <button
                type="button"
                onClick={loadSlots}
                disabled={slotsLoading}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${slotsLoading ? 'animate-spin' : ''}`} />
                Refresh Slots
              </button>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
              {istDays.map((day) => {
                const works = activeDoctor ? activeDoctor.workingDays.includes(day.weekday) : true;
                const isSelected = selectedDate === day.date;
                return (
                  <button
                    key={day.date}
                    type="button"
                    disabled={!works}
                    onClick={() => setSelectedDate(day.date)}
                    className={`cursor-pointer rounded-lg border p-2.5 text-center transition-colors disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 ${
                      isSelected
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-teal-600'
                    }`}
                  >
                    <span className="block text-[11px] font-medium uppercase tracking-wide opacity-80">
                      {day.dayShort}
                    </span>
                    <span className="mt-0.5 block font-mono text-base font-bold tabular-nums">
                      {day.dayNum}
                    </span>
                    <span className="block text-[11px] opacity-80">
                      {works ? day.monthShort : 'Off'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-700">
                  Available slots for {slotsData?.displayDate ?? selectedDate} (IST)
                </p>
                <p className="text-xs text-slate-500">
                  Available · Booked · Past
                </p>
              </div>

              {slotsLoading ? (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <div key={n} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                  ))}
                </div>
              ) : slotsError ? (
                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {slotsError}
                </p>
              ) : !slotsData?.worksOnDate ? (
                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  The selected specialist is not scheduled on this day. Please pick another working date.
                </p>
              ) : slotsData.slots.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">No slots configured for this date.</p>
              ) : (
                <div className="mt-4 space-y-5">
                  {[
                    {
                      title: 'Morning Session (Before 12:00 PM)',
                      openCount: groupedSlots.morningOpenCount,
                      items: groupedSlots.morning,
                    },
                    {
                      title: 'Afternoon & Evening Session (12:00 PM onwards)',
                      openCount: groupedSlots.afternoonOpenCount,
                      items: groupedSlots.afternoon,
                    },
                  ]
                    .filter((group) => group.items.length > 0)
                    .map((group) => (
                      <div key={group.title}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">{group.title}</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {group.openCount} open
                          </span>
                        </div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {group.items.map((slot) => {
                            const isSelected = selectedSlot === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={!slot.available}
                                onClick={() => setSelectedSlot(slot.time)}
                                className={`cursor-pointer rounded-lg border px-3 py-2.5 text-center font-mono text-xs font-semibold transition-colors tabular-nums ${
                                  isSelected
                                    ? 'border-teal-700 bg-teal-700 text-white'
                                    : slot.available
                                    ? 'border-slate-300 bg-white text-slate-900 hover:border-teal-700 hover:bg-teal-50/50'
                                    : slot.status === 'booked'
                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                                    : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400'
                                }`}
                              >
                                {slot.label}
                                {slot.status === 'booked' && (
                                  <span className="ml-1 font-sans text-[10px] font-normal no-underline">
                                    (Booked)
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </section>

          {/* Step 3: Patient Details */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  3. Patient Information
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {patientUser
                    ? `Booking as signed-in patient (${patientUser.fullName}). Saved automatically to your account.`
                    : 'Your personal contact details are stored securely and never exposed on public endpoints.'}
                </p>
              </div>
              {!patientUser && (
                <button
                  type="button"
                  onClick={onGoToAccount}
                  className="cursor-pointer rounded-lg border border-teal-700 bg-teal-50/50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap"
                >
                  Sign In to Save Booking
                </button>
              )}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="patient-name" className="block text-xs font-medium text-slate-700">
                  Patient Full Name
                </label>
                <input
                  id="patient-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Aarav Reddy"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="patient-phone" className="block text-xs font-medium text-slate-700">
                  10-Digit Mobile Number (India)
                </label>
                <input
                  id="patient-phone"
                  type="tel"
                  required
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9876543210"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="patient-email" className="block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="patient-email"
                  type="email"
                  required
                  maxLength={120}
                  value={patientEmail}
                  onChange={(e) => setPatientEmail(e.target.value)}
                  placeholder="patient@example.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="patient-age" className="block text-xs font-medium text-slate-700">
                  Age (Years)
                </label>
                <input
                  id="patient-age"
                  type="number"
                  required
                  min={0}
                  max={120}
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="32"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="patient-gender" className="block text-xs font-medium text-slate-700">
                  Gender
                </label>
                <select
                  id="patient-gender"
                  value={patientGender}
                  onChange={(e) => setPatientGender(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="visit-reason" className="block text-xs font-medium text-slate-700">
                  Reason for Visit / Symptoms
                </label>
                <textarea
                  id="visit-reason"
                  required
                  rows={3}
                  minLength={4}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Briefly describe your symptoms or consultation purpose..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedSlot}
              className="mt-6 w-full cursor-pointer rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {submitting ? 'Confirming Slot...' : 'Confirm Appointment'}
            </button>
          </section>
        </form>

        {/* Right Column: Live Summary */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-semibold text-teal-800">Ayussh Hospitals</p>
            <h2 className="mt-1 font-display text-base font-bold text-slate-900">
              Booking Summary
            </h2>
            <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Consultant</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {activeDoctor ? activeDoctor.name : 'Select a doctor'}
                </dd>
                {activeDoctor && (
                  <dd className="text-xs text-slate-600">
                    {activeDoctor.specialty} · {activeDoctor.roomNumber}
                  </dd>
                )}
              </div>

              <div>
                <dt className="text-xs text-slate-500">Date (IST)</dt>
                <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {slotsData?.displayDate ?? selectedDate}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Selected Time</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-teal-800 tabular-nums">
                  {selectedSlot ? `${formatTime12h(selectedSlot)} IST` : 'Choose a slot'}
                </dd>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <dt className="text-xs font-medium text-slate-600">Consultation Fee</dt>
                <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {activeDoctor ? formatINR(activeDoctor.feeInr) : '—'}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              A unique Booking Reference and 6-digit Access PIN will be issued immediately upon confirmation.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
