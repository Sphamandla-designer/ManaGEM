// ISO date maths on 'YYYY-MM-DD' strings (UTC, no clocks). Times 'YYYY-MM-DDTHH:MM' compare as strings.
const toDate = (iso) => new Date(iso.slice(0, 10) + 'T00:00:00Z');
const toIso = (d) => d.toISOString().slice(0, 10);

export const dateOf = (isoOrTime) => isoOrTime.slice(0, 10);
export const addDays = (iso, n) => { const d = toDate(iso); d.setUTCDate(d.getUTCDate() + n); return toIso(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
export const addMonths = (iso, n) => {
  const d = toDate(iso); const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last)); return toIso(d);
};
export const addYears = (iso, n) => addMonths(iso, 12 * n);
export const isWeekend = (iso) => [0, 6].includes(toDate(iso).getUTCDay());
/** The date `days` working days after `start`, counting `start` as day 1 (Mon–Fri). */
export const workdayEnd = (start, days) => {
  let d = start; while (isWeekend(d)) d = addDays(d, 1);
  let left = days - 1;
  while (left > 0) { d = addDays(d, 1); if (!isWeekend(d)) left--; }
  return d;
};
export const minDate = (...ds) => ds.filter(Boolean).sort()[0];
export const maxDate = (...ds) => ds.filter(Boolean).sort().slice(-1)[0];

/** Calendar periods around a reference day: 'today' | 'yesterday' | '7d' | '30d' | 'week' | 'month' | 'quarter' | 'year'. */
export const periodRange = (period, today) => {
  const d = toDate(today), y = d.getUTCFullYear(), m = d.getUTCMonth();
  const iso = (yy, mm, dd) => toIso(new Date(Date.UTC(yy, mm, dd)));
  switch (period) {
    case 'today': return { from: today, to: today };
    case 'yesterday': { const p = addDays(today, -1); return { from: p, to: p }; }
    case '7d': return { from: addDays(today, -6), to: today };
    case '30d': return { from: addDays(today, -29), to: today };
    case 'week': { const dow = (d.getUTCDay() + 6) % 7; const from = addDays(today, -dow); return { from, to: addDays(from, 6) }; }
    case 'month': return { from: iso(y, m, 1), to: iso(y, m + 1, 0) };
    case 'quarter': { const q = Math.floor(m / 3) * 3; return { from: iso(y, q, 1), to: iso(y, q + 3, 0) }; }
    case 'year': return { from: iso(y, 0, 1), to: iso(y, 11, 31) };
    default: if (period && period.from) return period; throw new Error('unknown period ' + period);
  }
};
export const inRange = (iso, r) => !!iso && dateOf(iso) >= r.from && dateOf(iso) <= r.to;
