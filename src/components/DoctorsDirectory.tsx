import { Calendar, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Doctor, SlotInfo } from '../types.ts';
import { readJsonResponse } from '../utils/api.ts';
import { formatINR, formatTime12h, formatWorkingDays, getNextDaysIST } from '../utils/ist.ts';

interface DoctorsDirectoryProps {
  doctors: Doctor[];
  loading: boolean;
  initialSpecialty: string;
  onBookDoctor: (doctorId: string, date?: string, slot?: string) => void;
}

type SortMode = 'recommended' | 'fee-asc' | 'fee-desc' | 'exp-desc';

export default function DoctorsDirectory({
  doctors,
  loading,
  initialSpecialty,
  onBookDoctor,
}: DoctorsDirectoryProps) {
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>(initialSpecialty || 'All');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailableToday, setOnlyAvailableToday] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('recommended');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [previewDate, setPreviewDate] = useState<string>('');
  const [previewDisplayDate, setPreviewDisplayDate] = useState<string>('');
  const [previewSlots, setPreviewSlots] = useState<SlotInfo[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const upcomingIstDays = useMemo(() => getNextDaysIST(7), []);
  const todayWeekday = upcomingIstDays[0]?.weekday ?? 0;

  useEffect(() => {
    if (initialSpecialty) {
      setSelectedSpecialty(initialSpecialty);
    }
  }, [initialSpecialty]);

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialty))).sort();
    return ['All', ...unique];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = doctors.filter((doc) => {
      const matchesSpecialty =
        selectedSpecialty === 'All' || doc.specialty === selectedSpecialty;
      const matchesToday =
        !onlyAvailableToday || doc.workingDays.includes(todayWeekday);
      const matchesSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.qualification.toLowerCase().includes(q) ||
        doc.bio.toLowerCase().includes(q);
      return matchesSpecialty && matchesToday && matchesSearch;
    });

    if (sortMode === 'fee-asc') {
      return [...list].sort((a, b) => a.feeInr - b.feeInr);
    }
    if (sortMode === 'fee-desc') {
      return [...list].sort((a, b) => b.feeInr - a.feeInr);
    }
    if (sortMode === 'exp-desc') {
      return [...list].sort((a, b) => b.experienceYears - a.experienceYears);
    }
    return list;
  }, [doctors, selectedSpecialty, onlyAvailableToday, todayWeekday, searchQuery, sortMode]);

  const handleToggleSlotPreview = async (doc: Doctor) => {
    if (previewDocId === doc.id) {
      setPreviewDocId(null);
      return;
    }

    const nextOpenDay =
      upcomingIstDays.find((day) => doc.workingDays.includes(day.weekday)) ?? upcomingIstDays[0];
    if (!nextOpenDay) return;

    setPreviewDocId(doc.id);
    setPreviewDate(nextOpenDay.date);
    setPreviewDisplayDate(`${nextOpenDay.dayShort}, ${nextOpenDay.dayNum} ${nextOpenDay.monthShort}`);
    setPreviewSlots([]);
    setPreviewError(null);
    setPreviewLoading(true);

    try {
      const res = await fetch(
        `/api/slots?doctorId=${encodeURIComponent(doc.id)}&date=${encodeURIComponent(nextOpenDay.date)}`
      );
      const data = await readJsonResponse<{
        slots?: SlotInfo[];
        displayDate?: string;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not load slots.');
      }
      const openSlots = Array.isArray(data.slots)
        ? data.slots.filter((s) => s.available)
        : [];
      setPreviewSlots(openSlots);
      if (data.displayDate) {
        setPreviewDisplayDate(String(data.displayDate));
      }
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Unable to load preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-teal-800">Ayussh Hospitals · Medical Faculty</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
          Specialist Doctors & Schedules
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          All consultation timings operate in Asia/Kolkata (IST). Filter by department, preview live open slots, or book directly.
        </p>

        {/* Filter, Availability & Search Controls */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Filter doctors by specialty"
          >
            {specialties.map((spec) => {
              const active = selectedSpecialty === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedSpecialty(spec)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {spec}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={onlyAvailableToday}
              onClick={() => setOnlyAvailableToday((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                onlyAvailableToday
                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Practicing Today
            </button>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort doctors"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="fee-asc">Fee: Low to High</option>
              <option value="fee-desc">Fee: High to Low</option>
              <option value="exp-desc">Most Experienced</option>
            </select>

            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doctor or symptom..."
                aria-label="Search doctors"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className="mt-10 rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No specialists match your filter
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Clear your search term, turn off the Today filter, or select All specialties.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSpecialty('All');
              setOnlyAvailableToday(false);
              setSearchQuery('');
            }}
            className="mt-4 cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredDoctors.map((doc) => {
            const worksToday = doc.workingDays.includes(todayWeekday);
            const isPreviewOpen = previewDocId === doc.id;
            return (
              <article
                key={doc.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start gap-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                      {!failedImages[doc.id] ? (
                        <img
                          src={doc.imageUrl}
                          alt={doc.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [doc.id]: true }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-teal-50 font-display text-lg font-bold text-teal-800">
                          {doc.name.split(' ').slice(1).map((n) => n[0]).join('')}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-teal-800">
                        {doc.specialty} · {worksToday ? 'In today' : 'Next open day'}
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                        {doc.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {doc.experienceYears} yrs experience · {doc.roomNumber}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-xs font-medium text-slate-700">
                    {doc.qualification}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {doc.bio}
                  </p>

                  <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Schedule (IST)</dt>
                      <dd className="text-right font-medium text-slate-800 tabular-nums">
                        {formatWorkingDays(doc.workingDays)} · {formatTime12h(doc.startTime)}–{formatTime12h(doc.endTime)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Break Window</dt>
                      <dd className="text-right text-slate-700 tabular-nums">
                        {formatTime12h(doc.breakStart)}–{formatTime12h(doc.breakEnd)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Languages</dt>
                      <dd className="text-right text-slate-700">
                        {doc.languages.join(', ')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 pt-1">
                      <dt className="font-medium text-slate-700">Consultation Fee</dt>
                      <dd className="font-mono text-sm font-bold text-teal-800 tabular-nums">
                        {formatINR(doc.feeInr)}
                      </dd>
                    </div>
                  </dl>

                  {isPreviewOpen && (
                    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold text-slate-700">
                        Next open slots · {previewDisplayDate} (IST)
                      </p>
                      {previewLoading ? (
                        <p className="mt-2 text-xs text-slate-500">Checking live availability...</p>
                      ) : previewError ? (
                        <p className="mt-2 text-xs text-red-700">{previewError}</p>
                      ) : previewSlots.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-600">
                          No open slots left on {previewDisplayDate}. Open booking to check other dates.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {previewSlots.slice(0, 6).map((slot) => (
                            <button
                              key={slot.time}
                              type="button"
                              onClick={() => onBookDoctor(doc.id, previewDate, slot.time)}
                              className="cursor-pointer rounded border border-teal-700 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-teal-800 transition-colors hover:bg-teal-700 hover:text-white tabular-nums"
                            >
                              {slot.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleSlotPreview(doc)}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    {isPreviewOpen ? 'Hide Slots' : 'Live Slots'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBookDoctor(doc.id)}
                    className="flex-1 cursor-pointer rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    Book Appointment
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
