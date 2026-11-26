import { ArrowLeft, Download, Lock, LogOut, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AdminOverviewResponse } from '../types.ts';
import { readJsonResponse } from '../utils/api.ts';
import { formatINR, formatTime12h, formatWorkingDays } from '../utils/ist.ts';

interface AdminDashboardProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onDoctorsUpdated: () => void;
  onBackToPublic?: () => void;
}

type AdminTab = 'appointments' | 'doctors' | 'audit';

export default function AdminDashboard({
  adminToken,
  onSetAdminToken,
  onDoctorsUpdated,
  onBackToPublic,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<{
    envConfigured: boolean;
    isClaimed: boolean;
    needsFirstRunSetup: boolean;
  } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('appointments');
  const [statusFilter, setStatusFilter] = useState<'all' | 'booked' | 'completed' | 'cancelled'>('all');
  const [doctorFilter, setDoctorFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [feeEdits, setFeeEdits] = useState<Record<string, string>>({});

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth-status');
      const data = await readJsonResponse<{
        envConfigured: boolean;
        isClaimed: boolean;
        needsFirstRunSetup: boolean;
      }>(res);
      setAuthStatus(data);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to check admin authentication status.'
      );
    }
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!adminToken) return;
    setLoadingOverview(true);
    setActionError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await readJsonResponse<AdminOverviewResponse & { error?: string }>(res);
      if (res.status === 401) {
        onSetAdminToken(null);
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Could not load dashboard.');
      }
      setOverview(data as AdminOverviewResponse);
      const initialFees: Record<string, string> = {};
      for (const d of (data as AdminOverviewResponse).doctors) {
        initialFees[d.id] = String(d.feeInr);
      }
      setFeeEdits(initialFees);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, [adminToken, onSetAdminToken]);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  useEffect(() => {
    if (adminToken) {
      fetchOverview();
    } else {
      setOverview(null);
    }
  }, [adminToken, fetchOverview]);

  const handleFirstRunSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcodeInput.trim().length < 8) {
      setAuthError('Choose a passcode of at least 8 characters.');
      return;
    }
    if (passcodeInput.trim() !== confirmPasscodeInput.trim()) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await readJsonResponse<{ token?: string; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Setup failed.');
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      onSetAdminToken(String(data.token));
      await checkAuthStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await readJsonResponse<{ token?: string; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Invalid passcode.');
      }
      setPasscodeInput('');
      onSetAdminToken(String(data.token));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleStatusChange = async (
    bookingRef: string,
    status: 'booked' | 'completed' | 'cancelled'
  ) => {
    if (!adminToken) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(
        `/api/admin/appointments/${encodeURIComponent(bookingRef)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status }),
        }
      );
      const data = await readJsonResponse<{ message?: string; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not update status.');
      }
      setActionSuccess(data.message ?? 'Status updated.');
      await fetchOverview();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDoctorUpdate = async (
    doctorId: string,
    updates: { feeInr?: number; isActive?: boolean }
  ) => {
    if (!adminToken) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`/api/admin/doctors/${encodeURIComponent(doctorId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(updates),
      });
      const data = await readJsonResponse<{ message?: string; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Doctor update failed.');
      }
      setActionSuccess(data.message ?? 'Doctor updated.');
      await fetchOverview();
      onDoctorsUpdated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Doctor update failed.');
    }
  };

  const handleDownloadCsv = async () => {
    if (!adminToken) return;
    setActionError(null);
    try {
      const res = await fetch('/api/admin/export-csv', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        throw new Error('Could not export CSV.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ayussh-hospitals-appointments-${overview?.ist.date ?? 'export'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  const filteredAppointments = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.appointments.filter((apt) => {
      const matchStatus = statusFilter === 'all' || apt.status === statusFilter;
      const matchDoctor = doctorFilter === 'all' || apt.doctorId === doctorFilter;
      const matchQuery =
        !q ||
        apt.bookingRef.toLowerCase().includes(q) ||
        apt.patientName.toLowerCase().includes(q) ||
        apt.patientPhone.includes(q) ||
        apt.patientEmail.toLowerCase().includes(q) ||
        apt.doctorName.toLowerCase().includes(q);
      return matchStatus && matchDoctor && matchQuery;
    });
  }, [overview, statusFilter, doctorFilter, searchQuery]);

  if (!adminToken) {
    const isSetup = authStatus?.needsFirstRunSetup === true;
    return (
      <main className="mx-auto max-w-md px-4 py-14 sm:px-6">
        {onBackToPublic && (
          <button
            type="button"
            onClick={onBackToPublic}
            className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Ayussh Hospitals
          </button>
        )}
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-teal-800">
            <Lock className="h-5 w-5" />
            <span className="text-xs font-semibold">Ayussh Hospitals · Owner & Admin Only</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold text-slate-900">
            {isSetup ? 'Claim Initial Admin Passcode' : 'Admin Dashboard Sign-In'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isSetup
              ? 'No ADMIN_PASSCODE environment secret is set yet. Create the initial administrator passcode below (stored as a salted scrypt hash in the database).'
              : 'Enter the hospital administrator passcode to manage appointments, doctor fees, and audit logs.'}
          </p>

          <form
            onSubmit={isSetup ? handleFirstRunSetup : handleLogin}
            className="mt-6 space-y-4"
          >
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-700">
                {isSetup ? 'New Admin Passcode (min 8 chars)' : 'Admin Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter passcode"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            {isSetup && (
              <div>
                <label htmlFor="admin-passcode-confirm" className="block text-xs font-medium text-slate-700">
                  Confirm Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {authSubmitting
                ? 'Verifying...'
                : isSetup
                ? 'Save Passcode & Open Dashboard'
                : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-teal-800">
            Ayussh Hospitals Administration · Asia/Kolkata ({overview?.ist.time ?? '--:--'} IST)
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            Appointments & Operations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onBackToPublic && (
            <button
              type="button"
              onClick={onBackToPublic}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Public Site
            </button>
          )}
          <button
            type="button"
            onClick={fetchOverview}
            disabled={loadingOverview}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onSetAdminToken(null)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Bookings</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {overview.metrics.totalAppointments}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Upcoming Active</p>
            <p className="mt-1 font-mono text-2xl font-bold text-teal-800 tabular-nums">
              {overview.metrics.bookedCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Today (IST)</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {overview.metrics.todayIstCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Cancelled</p>
            <p className="mt-1 font-mono text-2xl font-bold text-red-700 tabular-nums">
              {overview.metrics.cancelledCount}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 sm:col-span-1">
            <p className="text-xs text-slate-500">Confirmed Fees</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatINR(overview.metrics.confirmedRevenueInr)}
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div role="status" className="mt-4 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {actionSuccess}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(
          [
            { id: 'appointments', label: 'Appointments' },
            { id: 'doctors', label: 'Doctors & Fees' },
            { id: 'audit', label: 'Audit Log' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Appointments Tab */}
      {activeTab === 'appointments' && overview && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'booked', 'completed', 'cancelled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                aria-label="Filter by doctor"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="all">All Doctors</option>
                {overview.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, patient, phone..."
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              No appointments match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-3 font-semibold">Ref</th>
                    <th className="px-4 py-3 font-semibold">IST Schedule</th>
                    <th className="px-4 py-3 font-semibold">Doctor</th>
                    <th className="px-4 py-3 font-semibold">Patient</th>
                    <th className="px-4 py-3 font-semibold">Reason</th>
                    <th className="px-4 py-3 text-right font-semibold">Fee</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAppointments.map((apt) => (
                    <tr key={apt.bookingRef} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {apt.bookingRef}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-800 whitespace-nowrap tabular-nums">
                        <div>{apt.appointmentDate}</div>
                        <div className="text-[11px] text-slate-500">{apt.displayTime} IST</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{apt.doctorName}</div>
                        <div className="text-[11px] text-slate-500">{apt.doctorSpecialty}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {apt.patientName} ({apt.patientAge}y · {apt.patientGender})
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {apt.patientPhone} · {apt.patientEmail}
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3 text-slate-700">
                        <p className="line-clamp-2">{apt.reason}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(apt.feeInr)}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        <span
                          className={
                            apt.status === 'booked'
                              ? 'text-teal-800'
                              : apt.status === 'completed'
                              ? 'text-slate-700'
                              : 'text-red-700'
                          }
                        >
                          {apt.status === 'booked'
                            ? 'Booked'
                            : apt.status === 'completed'
                            ? 'Completed'
                            : 'Cancelled'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {apt.status === 'booked' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(apt.bookingRef, 'completed')}
                                className="cursor-pointer rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(apt.bookingRef, 'cancelled')}
                                className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {apt.status === 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(apt.bookingRef, 'booked')}
                              className="cursor-pointer rounded border border-teal-200 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Doctors & Fees Tab */}
      {activeTab === 'doctors' && overview && (
        <section className="mt-6 grid gap-4 md:grid-cols-2">
          {overview.doctors.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      {doc.name}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {doc.specialty} · {doc.roomNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDoctorUpdate(doc.id, { isActive: !doc.isActive })
                    }
                    className={`cursor-pointer rounded-md border px-3 py-1 text-xs font-semibold ${
                      doc.isActive
                        ? 'border-teal-200 bg-teal-50 text-teal-800'
                        : 'border-slate-300 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {doc.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {formatWorkingDays(doc.workingDays)} · {formatTime12h(doc.startTime)}–{formatTime12h(doc.endTime)} IST
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                <label
                  htmlFor={`fee-${doc.id}`}
                  className="text-xs font-medium text-slate-700 whitespace-nowrap"
                >
                  Fee (INR ₹):
                </label>
                <input
                  id={`fee-${doc.id}`}
                  type="number"
                  min={100}
                  max={10000}
                  value={feeEdits[doc.id] ?? String(doc.feeInr)}
                  onChange={(e) =>
                    setFeeEdits((prev) => ({ ...prev, [doc.id]: e.target.value }))
                  }
                  className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleDoctorUpdate(doc.id, {
                      feeInr: Number(feeEdits[doc.id] ?? doc.feeInr),
                    })
                  }
                  className="cursor-pointer rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Update Fee
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Audit Log Tab */}
      {activeTab === 'audit' && overview && (
        <section className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-semibold">Timestamp (IST)</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overview.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                    {log.createdAtIst}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">{log.actor}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 font-mono text-teal-800">{log.targetRef}</td>
                  <td className="px-4 py-3 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
