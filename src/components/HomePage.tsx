import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronDown,
  Copy,
  MapPin,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Doctor, PageView } from '../types.ts';
import { formatINR, formatTime12h, formatWorkingDays, getCurrentTimeStringIST } from '../utils/ist.ts';

interface HomePageProps {
  doctors: Doctor[];
  onNavigate: (page: PageView) => void;
  onSelectDoctorForBooking: (doctorId: string) => void;
  onSelectSpecialty: (specialty: string) => void;
}

const HERO_IMAGE_URL = '/src/assets/images/hero_clinic_interior_1795682578806.jpg';

const SYMPTOM_ROUTES: Array<{ concern: string; specialty: string }> = [
  { concern: 'Chest Pain & Blood Pressure', specialty: 'Cardiology' },
  { concern: 'Joint, Spine & Knee Pain', specialty: 'Orthopedics' },
  { concern: 'Child Fever & Vaccinations', specialty: 'Pediatrics' },
  { concern: 'Migraine & Nerve Care', specialty: 'Neurology' },
  { concern: 'Skin, Acne & Hair Concerns', specialty: 'Dermatology' },
  { concern: 'Fever, Thyroid & Diabetes', specialty: 'Internal Medicine' },
];

const VISIT_CHECKLIST = [
  {
    id: 'reports',
    label: 'Previous prescriptions, ECG or recent lab reports',
  },
  {
    id: 'photo-id',
    label: 'Valid government photo ID for outpatient registration',
  },
  {
    id: 'arrive-early',
    label: 'Arrive 10 minutes before your Asia/Kolkata slot window',
  },
  {
    id: 'meds-list',
    label: 'List of current daily medications and known allergies',
  },
];

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'How early should I reach Ayussh Hospitals before my consultation?',
    a: 'Please arrive at the outpatient reception desk 10 minutes prior to your scheduled IST slot so vitals and check-in finish smoothly before your consultation begins.',
  },
  {
    q: 'When do same-day IST time slots close for online booking?',
    a: 'For today’s date in Asia/Kolkata (IST), slots automatically close 15 minutes before the appointment window so patients never book an expired turn.',
  },
  {
    q: 'Can I cancel my appointment and release the slot?',
    a: 'Yes. Open My Booking in the navigation bar, enter your Booking Reference (for example APT-2026-AB12C) and 6-digit Access PIN, and cancel in one click. Your time slot reopens immediately.',
  },
  {
    q: 'How do consultation fees and payments work?',
    a: 'Every specialist’s outpatient fee (₹600 to ₹1,000) is shown upfront prior to booking and paid directly at the Ayussh Hospitals reception desk upon arrival.',
  },
  {
    q: 'Can two patients accidentally book the exact same slot?',
    a: 'No. Every reservation runs inside an immediate database lock with a unique active-slot constraint, guaranteeing single-patient slot ownership even under simultaneous requests.',
  },
];

const HOSPITAL_ADDRESS = 'Ayussh Hospitals, 100 Feet Road, Indiranagar, Bengaluru 560038';

export default function HomePage({
  doctors,
  onNavigate,
  onSelectDoctorForBooking,
  onSelectSpecialty,
}: HomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    reports: true,
    'arrive-early': true,
  });
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [copiedAddress, setCopiedAddress] = useState(false);

  const istTimeNow = getCurrentTimeStringIST();

  const featuredDoctors = doctors.slice(0, 3);
  const specialties = useMemo(
    () => Array.from(new Set(doctors.map((d) => d.specialty))).sort(),
    [doctors]
  );

  const readyCount = VISIT_CHECKLIST.filter((item) => checkedItems[item.id]).length;

  const toggleChecklist = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(HOSPITAL_ADDRESS);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2500);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <main>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-center lg:col-span-6"
            >
              <p className="text-xs font-semibold tracking-wide text-teal-800">
                Ayussh Hospitals · Indiranagar, Bengaluru · {istTimeNow} IST
              </p>
              <h1
                className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                Trusted specialist care, scheduled in real time.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                Book outpatient consultations across six medical departments at Ayussh Hospitals. Every slot is locked atomically in Asia/Kolkata time with transparent fees and PIN-protected visit management.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  Book Appointment
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('doctors')}
                  className="inline-flex cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  Explore Doctors
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('lookup')}
                  className="cursor-pointer px-2 py-2 text-sm font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
                >
                  Manage My Booking
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-96 lg:h-full lg:min-h-[390px]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt="Ayussh Hospitals sunlit outpatient reception and consultation lounge"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-50 to-slate-100 p-8 text-center">
                    <Stethoscope className="h-12 w-12 text-teal-700" />
                    <p className="mt-3 font-display text-lg font-semibold text-slate-900">
                      Ayussh Hospitals Outpatient Centre
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Indiranagar, Bengaluru · Open 08:30 AM – 07:00 PM IST
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* 4-column Hospital KPI Strip */}
          <div className="mt-10 grid grid-cols-2 gap-6 border-t border-slate-200 pt-8 sm:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {doctors.length || 6}
              </p>
              <p className="mt-1 text-sm text-slate-600">Senior Specialists</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                20–30 min
              </p>
              <p className="mt-1 text-sm text-slate-600">Dedicated Slot Windows</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                ₹600–₹1,000
              </p>
              <p className="mt-1 text-sm text-slate-600">Transparent Consultation Fees</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Asia/Kolkata
              </p>
              <p className="mt-1 text-sm text-slate-600">Live IST Slot Calendar</p>
            </div>
          </div>
        </div>
      </section>

      {/* Department & Symptom Quick-Select Strip */}
      {specialties.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Browse by Department or Symptom
                </h2>
                <p className="text-xs text-slate-600">
                  Jump straight to the right specialist schedule and live IST slots.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {specialties.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => onSelectSpecialty(spec)}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-700 hover:bg-teal-50 hover:text-teal-900 whitespace-nowrap"
                  >
                    {spec}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
              {SYMPTOM_ROUTES.map((item) => (
                <button
                  key={item.concern}
                  type="button"
                  onClick={() => onSelectSpecialty(item.specialty)}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-teal-700 hover:bg-teal-50/40"
                >
                  <span className="text-xs font-medium text-slate-800">{item.concern}</span>
                  <span className="ml-3 text-xs font-semibold text-teal-800 whitespace-nowrap">
                    {item.specialty}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How Booking Works */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Three-step hospital booking
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Designed for clarity from specialist selection to atomic slot reservation and PIN-protected visit management.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold text-teal-800">01. Choose Specialist & Date</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
              Live IST schedules
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Review qualifications, practicing days, suites, and fees before picking an open Asia/Kolkata slot up to 30 days ahead.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold text-teal-800">02. Lock Slot Atomically</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
              Zero double-booking
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every confirmation executes inside an immediate database transaction with unique slot constraints to prevent overlapping visits.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold text-teal-800">03. PIN-Protected Receipt</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
              Private lookup & cancellation
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Receive a unique Booking Reference and one-time 6-digit PIN to review, print, or cancel an upcoming consultation anytime.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Doctors Preview */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Consultants at Ayussh Hospitals
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Direct outpatient consultations with upfront INR fees.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('doctors')}
            className="cursor-pointer text-sm font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0"
          >
            View all {doctors.length} doctors
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {featuredDoctors.map((doc) => (
            <article
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
            >
              <div>
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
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
                      <div className="flex h-full w-full items-center justify-center bg-teal-50 font-display text-base font-bold text-teal-800">
                        {doc.name.split(' ').slice(1).map((n) => n[0]).join('')}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-bold text-slate-900">
                      {doc.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {doc.specialty} · {doc.experienceYears} yrs exp
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-teal-800 tabular-nums">
                      {formatINR(doc.feeInr)} consultation
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  {doc.bio}
                </p>

                <p className="mt-3 text-xs text-slate-500">
                  {formatWorkingDays(doc.workingDays)} · {formatTime12h(doc.startTime)}–{formatTime12h(doc.endTime)} IST
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectDoctorForBooking(doc.id)}
                className="mt-5 w-full cursor-pointer rounded-lg border border-teal-700 bg-white px-4 py-2.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-50 whitespace-nowrap"
              >
                Book with {doc.name}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Outpatient Facilities & Interactive Pre-Visit Checklist */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
              On-campus outpatient facilities
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Integrated diagnostic and pharmacy support aligned with your consultation suite.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="font-mono text-xs font-semibold text-teal-800">01. Diagnostics & ECG</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">Same-day lab workup</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Blood panels, 12-lead ECG, echocardiography, and X-ray imaging on Floor 1.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="font-mono text-xs font-semibold text-teal-800">02. Queue Discipline</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">Verified slot arrival</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Present your Booking Reference at reception for priority check-in by suite.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="font-mono text-xs font-semibold text-teal-800">03. Outpatient Pharmacy</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">08:00 AM – 09:00 PM IST</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Full dispensing pharmacy adjacent to the ground-floor exit.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="font-mono text-xs font-semibold text-teal-800">04. Emergency Triage</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">24/7 stabilization bay</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Walk-in acute stabilization unit open continuously beside Gate 2.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
                  Pre-visit checklist
                </h2>
                <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums">
                  {readyCount}/{VISIT_CHECKLIST.length} ready
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Tick off items before heading to Indiranagar for a smooth check-in.
              </p>

              <ul className="mt-5 space-y-2.5">
                {VISIT_CHECKLIST.map((item) => {
                  const checked = Boolean(checkedItems[item.id]);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleChecklist(item.id)}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                          checked
                            ? 'border-teal-200 bg-teal-50/50 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="text-xs leading-relaxed font-medium">
                          {item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="mt-5 w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
            >
              Proceed to Book Slot
            </button>
          </div>
        </div>
      </section>

      {/* FAQ & Campus Location */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Patient guide & frequently asked questions
            </h2>
            <div className="mt-4 divide-y divide-slate-200">
              {FAQS.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <div key={faq.q} className="py-3.5 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-teal-800"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-teal-700' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 pr-6 text-xs leading-relaxed text-slate-600">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div>
              <div className="flex items-center gap-2 text-teal-800">
                <MapPin className="h-4 w-4" />
                <span className="text-xs font-semibold">Hospital Campus & Desk</span>
              </div>
              <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                Indiranagar Outpatient Centre
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru, Karnataka 560038
              </p>

              <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Outpatient Clinics</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    08:30 AM – 07:00 PM IST
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Diagnostics & Lab</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    07:00 AM – 08:00 PM IST
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Emergency Stabilization</dt>
                  <dd className="font-mono font-semibold text-teal-800">Open 24/7</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Front Desk Helpline</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    +91 80 4120 8800
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleCopyAddress}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedAddress ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-teal-700" />
                    Address Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Address
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('lookup')}
                className="inline-flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-teal-700 bg-teal-50/40 px-4 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap"
              >
                Check My Booking
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Clinical Trust Band */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2 sm:p-8">
          <div className="flex items-start gap-4">
            <CalendarCheck2 className="mt-0.5 h-6 w-6 shrink-0 text-teal-700" />
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Real-time IST accuracy
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Same-day slots automatically close 15 minutes before consultation time in Asia/Kolkata so patients never book expired windows.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-teal-700" />
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Protected patient privacy
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Public availability endpoints never expose patient details. Lookup requires both your Booking Reference and hashed Access PIN.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
