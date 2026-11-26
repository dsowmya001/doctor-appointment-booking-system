import { Lock } from 'lucide-react';
import type { PageView } from '../types.ts';
import BrandLogo from './BrandLogo.tsx';

interface FooterProps {
  onNavigate: (page: PageView) => void;
}

export default function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white no-print">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <BrandLogo size="md" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
              100 Feet Road, Indiranagar, Bengaluru 560038. Specialist outpatient consultations scheduled in Asia/Kolkata (IST).
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">Patient Services</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('doctors')}
                  className="cursor-pointer hover:text-teal-800 hover:underline"
                >
                  Browse Specialists & Fees
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="cursor-pointer hover:text-teal-800 hover:underline"
                >
                  Book an Appointment
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('lookup')}
                  className="cursor-pointer hover:text-teal-800 hover:underline"
                >
                  Look Up or Cancel Visit
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">Hospital Hours & Privacy</p>
            <p className="mt-3 text-sm text-slate-600">
              Outpatient: Mon–Sun · 08:30 AM – 07:00 PM IST
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Emergency Triage Desk: Open 24/7
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Patient records are protected behind PIN-verified lookup and encrypted administrative sessions.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Ayussh Hospitals. All appointment times displayed in Asia/Kolkata (IST).</p>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            title="Restricted to authorized hospital administrator"
            className="inline-flex cursor-pointer items-center gap-1.5 self-start text-slate-400 transition-colors hover:text-slate-700 sm:self-auto"
          >
            <Lock className="h-3 w-3" />
            Staff Portal
          </button>
        </div>
      </div>
    </footer>
  );
}
