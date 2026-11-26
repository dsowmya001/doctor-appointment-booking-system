import { Printer, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { MaskedAppointmentDetail, PatientAccount } from '../types.ts';
import { readJsonResponse } from '../utils/api.ts';
import { formatINR } from '../utils/ist.ts';

interface PatientLookupPageProps {
  prefillBookingRef: string;
  patientUser: PatientAccount | null;
  onGoToAccount: () => void;
}

export default function PatientLookupPage({
  prefillBookingRef,
  patientUser,
  onGoToAccount,
}: PatientLookupPageProps) {
  const [bookingRef, setBookingRef] = useState(prefillBookingRef);
  const [accessPin, setAccessPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appointment, setAppointment] = useState<MaskedAppointmentDetail | null>(null);

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelMessage, setCancelMessage] = useState<string | null>(null);

  useEffect(() => {
    if (prefillBookingRef) {
      setBookingRef(prefillBookingRef);
    }
  }, [prefillBookingRef]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCancelMessage(null);
    setShowCancelConfirm(false);
    setLoading(true);

    try {
      const res = await fetch('/api/appointments/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingRef: bookingRef.trim().toUpperCase(),
          accessPin: accessPin.trim(),
        }),
      });
      const data = await readJsonResponse<{ appointment?: MaskedAppointmentDetail; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Unable to verify appointment.');
      }
      setAppointment(data.appointment as MaskedAppointmentDetail);
    } catch (err) {
      setAppointment(null);
      setError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!appointment) return;
    setCancelling(true);
    setError(null);

    try {
      const res = await fetch('/api/appointments/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingRef: appointment.bookingRef,
          accessPin: accessPin.trim(),
          reason: cancelReason.trim(),
        }),
      });
      const data = await readJsonResponse<{
        appointment?: MaskedAppointmentDetail;
        message?: string;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not cancel appointment.');
      }
      setAppointment(data.appointment as MaskedAppointmentDetail);
      setShowCancelConfirm(false);
      setCancelMessage(data.message || 'Appointment cancelled and slot released.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  const statusText =
    appointment?.status === 'booked'
      ? 'Confirmed · Upcoming'
      : appointment?.status === 'completed'
      ? 'Completed'
      : 'Cancelled';

  const statusClasses =
    appointment?.status === 'booked'
      ? 'text-teal-800'
      : appointment?.status === 'completed'
      ? 'text-slate-700'
      : 'text-red-700';

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-teal-800">Ayussh Hospitals · Patient Portal</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
          Secure Appointment Lookup
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter both your Booking Reference and 6-digit Access PIN to view your visit details or cancel an upcoming slot.
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-600">
          {patientUser
            ? `Signed in as ${patientUser.fullName}. View all your saved bookings directly without entering a PIN.`
            : 'Have a patient account? Sign in to see all your booked appointments anytime without memorizing your PIN.'}
        </p>
        <button
          type="button"
          onClick={onGoToAccount}
          className="cursor-pointer self-start rounded-lg border border-teal-700 bg-teal-50/50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap sm:self-auto"
        >
          {patientUser ? 'Open My Account' : 'Patient Login / Sign Up'}
        </button>
      </div>

      <form
        onSubmit={handleLookup}
        className="mt-8 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lookup-ref" className="block text-xs font-medium text-slate-700">
              Booking Reference
            </label>
            <input
              id="lookup-ref"
              type="text"
              required
              value={bookingRef}
              onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
              placeholder="APT-2026-AB12C"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div>
            <label htmlFor="lookup-pin" className="block text-xs font-medium text-slate-700">
              6-Digit Access PIN
            </label>
            <input
              id="lookup-pin"
              type="password"
              inputMode="numeric"
              required
              pattern="\d{6}"
              maxLength={6}
              value={accessPin}
              onChange={(e) => setAccessPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            PIN-verified & rate-limited to protect patient privacy.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? 'Verifying...' : 'Look Up Appointment'}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}
      </form>

      {cancelMessage && (
        <div
          role="status"
          className="mt-6 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
        >
          {cancelMessage}
        </div>
      )}

      {appointment && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="font-mono text-xs text-slate-500">{appointment.bookingRef}</p>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                {appointment.doctorName}
              </h2>
              <p className="text-xs text-slate-600">
                {appointment.doctorSpecialty} · {appointment.roomNumber}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className={`text-sm font-semibold ${statusClasses}`}>{statusText}</p>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Slip
              </button>
            </div>
          </div>

          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Scheduled Date & Time</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {appointment.displayDate} · {appointment.displayTime} IST
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Consultation Fee</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {formatINR(appointment.feeInr)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Patient</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {appointment.patientName} ({appointment.patientAge} yrs · {appointment.patientGender})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Verified Contact (Masked)</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-700">
                {appointment.maskedPhone} · {appointment.maskedEmail}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Reason for Visit</dt>
              <dd className="mt-0.5 text-slate-800">{appointment.reason}</dd>
            </div>
            {appointment.cancellationReason && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Cancellation Note</dt>
                <dd className="mt-0.5 text-red-700">{appointment.cancellationReason}</dd>
              </div>
            )}
          </dl>

          {appointment.canCancel && (
            <div className="mt-6 border-t border-slate-200 pt-5">
              {!showCancelConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm(true)}
                  className="cursor-pointer rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Cancel This Appointment
                </button>
              ) : (
                <form
                  onSubmit={handleConfirmCancel}
                  className="rounded-lg border border-red-200 bg-red-50/50 p-4"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    Confirm appointment cancellation
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Cancelling immediately releases {appointment.displayTime} IST on {appointment.displayDate} for other patients.
                  </p>
                  <input
                    type="text"
                    maxLength={200}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Optional reason for cancellation"
                    className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:outline-none"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={cancelling}
                      className="cursor-pointer rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelConfirm(false)}
                      className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Keep Appointment
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
