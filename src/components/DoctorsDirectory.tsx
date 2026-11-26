import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Doctor } from '../types.ts';
import { formatINR, formatTime12h, formatWorkingDays } from '../utils/ist.ts';

interface DoctorsDirectoryProps {
  doctors: Doctor[];
  loading: boolean;
  initialSpecialty: string;
  onBookDoctor: (doctorId: string) => void;
}

export default function DoctorsDirectory({
  doctors,
  loading,
  initialSpecialty,
  onBookDoctor,
}: DoctorsDirectoryProps) {
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>(initialSpecialty || 'All');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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
    return doctors.filter((doc) => {
      const matchesSpecialty =
        selectedSpecialty === 'All' || doc.specialty === selectedSpecialty;
      const matchesSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.qualification.toLowerCase().includes(q) ||
        doc.bio.toLowerCase().includes(q);
      return matchesSpecialty && matchesSearch;
    });
  }, [doctors, selectedSpecialty, searchQuery]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-teal-800">Ayussh Hospitals · Medical Faculty</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
          Specialist Doctors & Schedules
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          All consultation timings operate in Asia/Kolkata (IST). Select a specialist to view live slot availability and transparent fees.
        </p>

        {/* Filter & Search Bar */}
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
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

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor or condition..."
              aria-label="Search doctors"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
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
            Clear your search term or select All specialties to view all consultants.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSpecialty('All');
              setSearchQuery('');
            }}
            className="mt-4 cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredDoctors.map((doc) => (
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
                      {doc.specialty}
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
              </div>

              <button
                type="button"
                onClick={() => onBookDoctor(doc.id)}
                className="mt-5 w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Book Appointment
              </button>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
