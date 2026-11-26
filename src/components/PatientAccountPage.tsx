import {
  CalendarPlus,
  LogOut,
  Printer,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { PatientAccount, PatientSavedAppointment } from '../types.ts';
import { readJsonResponse } from '../utils/api.ts';
import { formatINR } from '../utils/ist.ts';

interface PatientAccountPageProps {
  patientToken: string | null;
  patientUser: PatientAccount | null;
  onAuthSuccess: (token: string, patient: PatientAccount) => void;
  onSignOut: () => void;
  onBookNew: () => void;
}

export default function PatientAccountPage({
  patientToken,
  patientUser,
  onAuthSuccess,
  onSignOut,
  onBookNew,
}: PatientAccountPageProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Authenticated appointments state
  const [appointments, setAppointments] = useState<PatientSavedAppointment[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Inline cancel state
  const [cancellingRef, setCancellingRef] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  // Claim earlier guest booking state
  const [claimRef, setClaimRef] = useState('');
  const [claimPin, setClaimPin] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const [claimErr, setClaimErr] = useState<string | null>(null);

  const loadSavedAppointments = useCallback(async () => {
    if (!patientToken) return;
    setLoadingList(true);
    setListError(null);
    try {
      const res = await fetch('/api/patient/appointments', {
        headers: { Authorization: `Bearer ${patientToken}` },
      });
      const data = await readJsonResponse<{ appointments?: PatientSavedAppointment[]; error?: string }>(res);
      if (res.status === 401) {
        onSignOut();
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Could not load your saved appointments.');
      }
      setAppointments(data.appointments ?? []);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Unable to load appointments.');
    } finally {
      setLoadingList(false);
    }
  }, [patientToken, onSignOut]);

  useEffect(() => {
    if (patientToken) {
      loadSavedAppointments();
    } else {
      setAppointments([]);
    }
  }, [patientToken, loadSavedAppointments]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/patient/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: loginPassword,
        }),
      });
      const data = await readJsonResponse<{ token?: string; patient?: PatientAccount; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials.');
      }
      setLoginPassword('');
      onAuthSuccess(String(data.token), data.patient as PatientAccount);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const cleanPhone = phone.replace(/\s+/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setAuthError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (regPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/patient/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: cleanPhone,
          email: email.trim(),
          password: regPassword,
        }),
      });
      const data = await readJsonResponse<{ token?: string; patient?: PatientAccount; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not create account.');
      }
      setRegPassword('');
      setRegConfirm('');
      onAuthSuccess(String(data.token), data.patient as PatientAccount);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleCancelOwned = async (bookingRef: string) => {
    if (!patientToken) return;
    setCancelBusy(true);
    setListError(null);
    setStatusNote(null);
    try {
      const res = await fetch(
        `/api/patient/appointments/${encodeURIComponent(bookingRef)}/cancel`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${patientToken}`,
          },
          body: JSON.stringify({ reason: cancelReason.trim() }),
        }
      );
      const data = await readJsonResponse<{ message?: string; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not cancel appointment.');
      }
      setCancellingRef(null);
      setCancelReason('');
      setStatusNote(data.message || 'Appointment cancelled and slot released.');
      await loadSavedAppointments();
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCancelBusy(false);
    }
  };

  const handleClaimGuestBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientToken) return;
    setClaimErr(null);
    setClaimMsg(null);
    setClaimBusy(true);
    try {
      const res = await fetch('/api/patient/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${patientToken}`,
        },
        body: JSON.stringify({
          bookingRef: claimRef.trim().toUpperCase(),
          accessPin: claimPin.trim(),
        }),
      });
      const data = await readJsonResponse<{ message?: string; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not link booking.');
      }
      setClaimRef('');
      setClaimPin('');
      setClaimMsg(data.message || 'Appointment saved to your account.');
      await loadSavedAppointments();
    } catch (err) {
      setClaimErr(err instanceof Error ? err.message : 'Unable to link appointment.');
    } finally {
      setClaimBusy(false);
    }
  };

  if (!patientToken || !patientUser) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-teal-800">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-semibold">Ayussh Hospitals · Patient Account</span>
          </div>

          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900">
            {authMode === 'login' ? 'Sign in to your account' : 'Create a patient account'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Keep every consultation booking, IST schedule, and printable pass saved securely in one place.
          </p>

          <div
            className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Patient authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`cursor-pointer rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                authMode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`cursor-pointer rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                authMode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="patient-login-id" className="block text-xs font-medium text-slate-700">
                  Email Address or 10-Digit Mobile
                </label>
                <input
                  id="patient-login-id"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="patient@example.com or 9876543210"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="patient-login-pw" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="patient-login-pw"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              {authError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
              >
                {authSubmitting ? 'Signing In...' : 'Sign In & View Appointments'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Reddy"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700">
                    10-Digit Mobile (India)
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    pattern="[6-9][0-9]{9}"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="patient@example.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-pw" className="block text-xs font-medium text-slate-700">
                    Password (min 6 chars)
                  </label>
                  <input
                    id="reg-pw"
                    type="password"
                    required
                    minLength={6}
                    maxLength={72}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create password"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label htmlFor="reg-pw-confirm" className="block text-xs font-medium text-slate-700">
                    Confirm Password
                  </label>
                  <input
                    id="reg-pw-confirm"
                    type="password"
                    required
                    minLength={6}
                    maxLength={72}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
              </div>

              {authError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
              >
                {authSubmitting ? 'Creating Account...' : 'Create Account & Continue'}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
            <UserCheck className="h-4 w-4" />
            Ayussh Hospitals · Patient Account
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            {patientUser.fullName}
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-600">
            +91 {patientUser.phone} · {patientUser.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={loadSavedAppointments}
            disabled={loadingList}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onBookNew}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Book New Consultation
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {statusNote && (
        <div
          role="status"
          className="mt-6 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
        >
          {statusNote}
        </div>
      )}
      {listError && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {listError}
        </div>
      )}

      {/* Saved Appointments List */}
      <section className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Your Saved Appointments
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {appointments.length} total
          </span>
        </div>

        {loadingList ? (
          <div className="mt-4 space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              No appointments linked to this account yet
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Book a new consultation while signed in, or link an earlier guest booking below using its Booking Reference and 6-digit PIN.
            </p>
            <button
              type="button"
              onClick={onBookNew}
              className="mt-4 cursor-pointer rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Book Consultation
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {appointments.map((apt) => {
              const statusLabel =
                apt.status === 'booked'
                  ? 'Confirmed · Upcoming'
                  : apt.status === 'completed'
                  ? 'Completed'
                  : 'Cancelled';
              const statusColor =
                apt.status === 'booked'
                  ? 'text-teal-800'
                  : apt.status === 'completed'
                  ? 'text-slate-700'
                  : 'text-red-700';

              return (
                <article
                  key={apt.bookingRef}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <p className="font-mono text-xs font-semibold text-slate-500">
                        {apt.bookingRef}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                        {apt.doctorName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {apt.doctorSpecialty} · {apt.roomNumber}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`text-xs font-semibold ${statusColor}`}>
                        {statusLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="no-print inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print
                      </button>
                    </div>
                  </div>

                  <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-4">
                    <div>
                      <dt className="text-slate-500">Schedule (IST)</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                        {apt.displayDate} · {apt.displayTime}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Consultation Fee</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                        {formatINR(apt.feeInr)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500">Visit Reason</dt>
                      <dd className="mt-0.5 text-slate-800">{apt.reason}</dd>
                    </div>
                  </dl>

                  {apt.cancellationReason && (
                    <p className="mt-3 text-xs text-red-700">
                      Cancellation Note: {apt.cancellationReason}
                    </p>
                  )}

                  {apt.canCancel && (
                    <div className="mt-4 border-t border-slate-100 pt-3 no-print">
                      {cancellingRef !== apt.bookingRef ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCancellingRef(apt.bookingRef);
                            setCancelReason('');
                          }}
                          className="cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Cancel Appointment
                        </button>
                      ) : (
                        <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
                          <p className="text-xs font-semibold text-slate-900">
                            Cancel {apt.bookingRef} ({apt.displayTime} IST)?
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <input
                              type="text"
                              maxLength={200}
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Optional reason..."
                              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                            />
                            <button
                              type="button"
                              disabled={cancelBusy}
                              onClick={() => handleCancelOwned(apt.bookingRef)}
                              className="cursor-pointer rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              {cancelBusy ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancellingRef(null)}
                              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Keep
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Link Guest Booking by Ref + PIN */}
      <section className="mt-10 rounded-xl border border-slate-200 bg-white p-6 no-print">
        <h2 className="font-display text-base font-bold text-slate-900">
          Booked earlier without signing in?
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Enter your Booking Reference and 6-digit Access PIN once to save that appointment into your account permanently.
        </p>

        <form onSubmit={handleClaimGuestBooking} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            value={claimRef}
            onChange={(e) => setClaimRef(e.target.value.toUpperCase())}
            placeholder="APT-2026-AB12C"
            aria-label="Booking Reference"
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs uppercase text-slate-900 focus:border-teal-700 focus:outline-none"
          />
          <input
            type="password"
            inputMode="numeric"
            required
            maxLength={6}
            value={claimPin}
            onChange={(e) => setClaimPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit PIN"
            aria-label="6-digit Access PIN"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none sm:w-40"
          />
          <button
            type="submit"
            disabled={claimBusy}
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            {claimBusy ? 'Linking...' : 'Save to Account'}
          </button>
        </form>

        {claimErr && <p className="mt-2 text-xs text-red-700">{claimErr}</p>}
        {claimMsg && <p className="mt-2 text-xs font-medium text-teal-800">{claimMsg}</p>}
      </section>
    </main>
  );
}
