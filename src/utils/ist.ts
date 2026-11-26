export const IST_TIMEZONE = 'Asia/Kolkata';

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getTodayDateIST(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getCurrentTimeStringIST(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date());
}

export function getNextDaysIST(count: number = 14): Array<{
  date: string;
  weekday: number;
  dayShort: string;
  dayNum: string;
  monthShort: string;
}> {
  const start = getTodayDateIST();
  const [y, m, d] = start.split('-').map(Number);
  const items = [];

  for (let i = 0; i < count; i += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + i, 12, 0, 0));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    const weekday = dt.getUTCDay();
    const monthShort = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      month: 'short',
    }).format(dt);

    items.push({
      date: `${yy}-${mm}-${dd}`,
      weekday,
      dayShort: SHORT_DAYS[weekday] ?? '',
      dayNum: dd,
      monthShort,
    });
  }
  return items;
}

export function formatWorkingDays(days: number[]): string {
  if (days.length === 7) return 'Daily (Mon–Sun)';
  if (
    days.length === 6 &&
    [1, 2, 3, 4, 5, 6].every((d) => days.includes(d))
  ) {
    return 'Mon–Sat';
  }
  if (
    days.length === 5 &&
    [1, 2, 3, 4, 5].every((d) => days.includes(d))
  ) {
    return 'Mon–Fri';
  }
  return days.map((d) => SHORT_DAYS[d]).join(', ');
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${mStr} ${period}`;
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
