# Ayussh Hospitals — Doctor Appointment Booking System

A full-stack healthcare appointment scheduling application for **Ayussh Hospitals**, built with React, TypeScript, Tailwind CSS, Node.js/Express, and persistent SQLite (`node:sqlite`) storage operating in the `Asia/Kolkata` (IST) timezone.

## Core Capabilities

- **Doctors & Schedules (`/api/doctors`)**: 6 specialist consultants with verified qualifications, practicing days, IST hours, break windows, suite numbers, and transparent INR (`₹`) fees.
- **IST Slot Engine (`/api/slots`)**: Server-enforced `Asia/Kolkata` availability that prevents past dates, expired same-day windows (15-minute buffer), and non-practicing days without exposing any patient PII.
- **Concurrency-Safe Booking (`/api/appointments`)**: Server-side input validation combined with SQLite `BEGIN IMMEDIATE` transactions and a partial unique index (`idx_unique_active_slot`) to prevent double bookings under concurrent traffic.
- **PIN-Protected Patient Lookup & Cancellation (`/api/appointments/lookup`, `/api/appointments/cancel`)**: Each booking issues a unique Booking Reference (`APT-YYYY-XXXXX`) and a one-time 6-digit Access PIN stored as a salted `scrypt` hash. Rate-limited lookup and inline cancellation immediately release slots.
- **Protected Admin Dashboard (`/api/admin/*`)**: Secured via HMAC-SHA256 Bearer tokens held in memory. Supports `ADMIN_PASSCODE` environment secret or an initial first-run passcode claim flow. Includes appointment management, doctor fee/availability updates, CSV export (formula-injection sanitized), and an IST audit trail.

## Environment Configuration

Copy `.env.example` to `.env` for local development, or configure secrets in **Google AI Studio → Settings → Secrets** before deploying:

- `ADMIN_PASSCODE`: Passcode for the Admin Dashboard. If left unset on first run, the `/admin` view prompts you to claim an initial passcode (stored as a salted `scrypt` hash in SQLite).
- `APP_URL`: Public application URL (automatically provided by AI Studio / Cloud Run).

## Local & AI Studio Deployment Commands

```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm run build    # Compiles frontend assets to dist/
npm run start    # Runs production Node.js server (NODE_ENV=production node server.ts)
npm run lint     # Type-checks TypeScript across frontend and backend
```

## GitHub Readiness

- `.gitignore` excludes `node_modules/`, `dist/`, `.env*` (preserving `.env.example`), and `data/` (`*.db` SQLite files containing patient records).
- Never commit `.env` files, `data/clinic.db`, or admin passcodes to GitHub.
