const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
  apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
  aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};

function today(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function diffDays(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function parseDate(s: string): Date | null {
  const t = s.trim().toLowerCase();
  if (t === 'today')     return today();
  if (t === 'tomorrow')  { const d = today(); d.setDate(d.getDate() + 1); return d; }
  if (t === 'yesterday') { const d = today(); d.setDate(d.getDate() - 1); return d; }

  const nextDay = t.match(/^next\s+(\w+)$/);
  if (nextDay && WEEKDAYS[nextDay[1]] !== undefined) {
    const d = today();
    const diff = (WEEKDAYS[nextDay[1]] - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
    return d;
  }

  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);

  const mdy = t.match(/^([a-z]+)\s+(\d{1,2})(?:\s+(\d{4}))?$/);
  if (mdy && MONTHS[mdy[1]] !== undefined)
    return new Date(mdy[3] ? +mdy[3] : new Date().getFullYear(), MONTHS[mdy[1]], +mdy[2]);

  const dmy = t.match(/^(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/);
  if (dmy && MONTHS[dmy[2]] !== undefined)
    return new Date(dmy[3] ? +dmy[3] : new Date().getFullYear(), MONTHS[dmy[2]], +dmy[1]);

  return null;
}

export type DateResult = { result: string; numeric?: number };

export function parseDateMath(line: string): DateResult | null {
  const s = line.trim().toLowerCase();

  const bare = parseDate(s);
  if (bare) return { result: fmtDate(bare) };

  let m = s.match(/^(today|tomorrow|yesterday)\s*([\+\-])\s*(\d+)\s*(day|days|week|weeks|month|months|year|years)$/);
  if (m) {
    const base = parseDate(m[1])!;
    const n = +m[3] * (m[2] === '+' ? 1 : -1);
    if (m[4].startsWith('day'))   base.setDate(base.getDate() + n);
    if (m[4].startsWith('week'))  base.setDate(base.getDate() + n * 7);
    if (m[4].startsWith('month')) base.setMonth(base.getMonth() + n);
    if (m[4].startsWith('year'))  base.setFullYear(base.getFullYear() + n);
    return { result: fmtDate(base) };
  }

  m = s.match(/^(days?|weeks?)\s+until\s+(.+)$/);
  if (m) {
    const target = parseDate(m[2]);
    if (target) {
      const diff = diffDays(today(), target);
      const isWeeks = m[1].startsWith('week');
      const val = isWeeks ? +(diff / 7).toFixed(1) : diff;
      const unit = isWeeks ? (Math.abs(val) === 1 ? 'week' : 'weeks') : (Math.abs(diff) === 1 ? 'day' : 'days');
      return { result: `${val} ${unit}`, numeric: val };
    }
  }

  m = s.match(/^days?\s+since\s+(.+)$/);
  if (m) {
    const past = parseDate(m[1]);
    if (past) {
      const diff = diffDays(past, today());
      return { result: `${diff} ${diff === 1 ? 'day' : 'days'}`, numeric: diff };
    }
  }

  m = s.match(/^days?\s+between\s+(.+?)\s+and\s+(.+)$/);
  if (m) {
    const a = parseDate(m[1]), b = parseDate(m[2]);
    if (a && b) {
      const diff = Math.abs(diffDays(a, b));
      return { result: `${diff} ${diff === 1 ? 'day' : 'days'}`, numeric: diff };
    }
  }

  m = s.match(/^age\s+of\s+(.+)$/);
  if (m) {
    const dob = parseDate(m[1]);
    if (dob) {
      const now = today();
      let age = now.getFullYear() - dob.getFullYear();
      if (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate())) age--;
      return { result: `${age} years`, numeric: age };
    }
  }

  return null;
}
