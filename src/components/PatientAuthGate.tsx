import { CalendarCheck2, Lock, ShieldCheck, Stethoscope } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { PatientAccount } from '../types.ts';
import { readJsonResponse } from '../utils/api.ts';
import { getCurrentTimeStringIST } from '../utils/ist.ts';
import BrandLogo from './BrandLogo.tsx';

interface PatientAuthGateProps {
  onAuthSuccess: (token: string, patient: PatientAccount) => void;
  onOpenAdmin: () => void;
}

const HERO_IMAGE_URL = '/src/assets/images/hero_clinic_interior_1795682578806.jpg';

export default function PatientAuthGate({
  onAuthSuccess,
  onOpenAdmin,
}: PatientAuthGateProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const istTimeNow = getCurrentTimeStringIST();

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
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
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = phone.replace(/\s+/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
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
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
          <BrandLogo size="sm" />
          <p className="text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
            Indiranagar, Bengaluru · {istTimeNow} IST
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Hospital Welcome & Visual */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6"
          >
            <div>
              <p className="text-xs font-semibold tracking-wide text-teal-800">
                Ayussh Hospitals · Patient Care Portal
              </p>
              <h1
                className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Sign in to manage your consultations.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Create a free patient account or sign in to browse our six specialist departments, reserve real-time Asia/Kolkata (IST) slots, and keep every appointment saved permanently.
              </p>

              <div className="mt-6 h-52 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-60">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt="Ayussh Hospitals sunlit outpatient reception and consultation lounge"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-50 to-slate-100 p-6 text-center">
                    <Stethoscope className="h-10 w-10 text-teal-700" />
                    <p className="mt-2 font-display text-base font-semibold text-slate-900">
                      Ayussh Hospitals Outpatient Centre
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">Saved Bookings</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    All upcoming & past visits stay linked to your login.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">Private & Secure</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Salted password protection and atomic IST slot locking.
                  </p>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Right Column: Sign In / Create Account Card */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6"
          >
            <div
              className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
              role="tablist"
              aria-label="Patient authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setError(null);
                }}
                className={`cursor-pointer rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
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
                  setError(null);
                }}
                className={`cursor-pointer rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  authMode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <h2 className="mt-6 font-display text-2xl font-bold text-slate-900">
              {authMode === 'login' ? 'Patient Sign In' : 'Create Patient Account'}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {authMode === 'login'
                ? 'Enter your registered email or 10-digit mobile number and password.'
                : 'Register once so your profile and appointments remain saved.'}
            </p>

            {authMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="gate-login-id" className="block text-xs font-medium text-slate-700">
                    Email Address or 10-Digit Mobile
                  </label>
                  <input
                    id="gate-login-id"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="patient@example.com or 9876543210"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label htmlFor="gate-login-pw" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    id="gate-login-pw"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? 'Signing In...' : 'Sign In to Ayussh Hospitals'}
                </button>

                <p className="text-center text-xs text-slate-600">
                  New patient?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setError(null);
                    }}
                    className="cursor-pointer font-semibold text-teal-800 hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="gate-reg-name" className="block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="gate-reg-name"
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
                    <label htmlFor="gate-reg-phone" className="block text-xs font-medium text-slate-700">
                      10-Digit Mobile (India)
                    </label>
                    <input
                      id="gate-reg-phone"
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
                    <label htmlFor="gate-reg-email" className="block text-xs font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="gate-reg-email"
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
                    <label htmlFor="gate-reg-pw" className="block text-xs font-medium text-slate-700">
                      Password (min 6 chars)
                    </label>
                    <input
                      id="gate-reg-pw"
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
                    <label htmlFor="gate-reg-confirm" className="block text-xs font-medium text-slate-700">
                      Confirm Password
                    </label>
                    <input
                      id="gate-reg-confirm"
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

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? 'Creating Account...' : 'Create Account & Enter Hospital'}
                </button>

                <p className="text-center text-xs text-slate-600">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setError(null);
                    }}
                    className="cursor-pointer font-semibold text-teal-800 hover:underline"
                  >
                    Sign in
                  </button>
                </p>
              </form>
            )}
          </motion.section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© 2026 Ayussh Hospitals · Indiranagar, Bengaluru · Asia/Kolkata (IST)</p>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex cursor-pointer items-center gap-1.5 self-start text-slate-400 transition-colors hover:text-slate-700 sm:self-auto"
          >
            <Lock className="h-3 w-3" />
            Staff Portal
          </button>
        </div>
      </footer>
    </div>
  );
}
