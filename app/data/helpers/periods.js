// The prototype's calendar. Every period is worked out from TODAY (config.js) and the
// company's financial-year start month (company.fyStartMonth, 1 = January).
import { TODAY } from '../config.js';
import { addDays, addMonths } from './dates.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const firstOfMonth = (iso) => iso.slice(0, 8) + '01';
const lastOfMonth = (iso) => addDays(addMonths(firstOfMonth(iso), 1), -1);
const dow = (iso) => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7; // Monday = 0

/** Start of the financial year containing `iso`. */
export const fyStart = (iso, fyStartMonth = 1) => {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7));
  return `${m >= fyStartMonth ? y : y - 1}-${pad(fyStartMonth)}-01`;
};
/** Start of the financial quarter containing `iso`. */
export const quarterStart = (iso, fyStartMonth = 1) => {
  const start = fyStart(iso, fyStartMonth);
  const months = (Number(iso.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(iso.slice(5, 7)) - Number(start.slice(5, 7));
  return addMonths(start, Math.floor(months / 3) * 3);
};

/**
 * { from, to, label } for a named period, inclusive, as at `today`.
 * today | yesterday | week (Mon–Sun) | month | quarter | year (financial) | 7d | 30d | last12m
 */
export const period = (name, { today = TODAY, fyStartMonth = 1 } = {}) => {
  switch (name) {
    case 'today': return { from: today, to: today, label: 'Today' };
    case 'yesterday': { const d = addDays(today, -1); return { from: d, to: d, label: 'Yesterday' }; }
    case 'week': { const from = addDays(today, -dow(today)); return { from, to: addDays(from, 6), label: 'This week' }; }
    case 'month': return { from: firstOfMonth(today), to: lastOfMonth(today), label: 'This month' };
    case 'quarter': { const from = quarterStart(today, fyStartMonth); return { from, to: addDays(addMonths(from, 3), -1), label: 'This quarter' }; }
    case 'year': { const from = fyStart(today, fyStartMonth); return { from, to: addDays(addMonths(from, 12), -1), label: 'This year' }; }
    case '7d': return { from: addDays(today, -6), to: today, label: 'Last 7 days' };
    case '30d': return { from: addDays(today, -29), to: today, label: 'Last 30 days' };
    case 'last12m': return { from: firstOfMonth(addMonths(today, -11)), to: lastOfMonth(today), label: 'Last 12 months' };
    default: throw new Error('unknown period ' + name);
  }
};
/** The same-length period immediately before `p` (for "vs prior" deltas). */
export const priorPeriod = (p) => {
  const len = Math.round((new Date(p.to) - new Date(p.from)) / 86400000) + 1;
  return { from: addDays(p.from, -len), to: addDays(p.from, -1), label: 'Prior' };
};
export const inPeriod = (iso, p) => !!iso && iso.slice(0, 10) >= p.from && iso.slice(0, 10) <= p.to;
/** The 12 calendar months ending with today's month: [{ from, to, label: 'May' }]. */
export const last12Months = (today = TODAY) => Array.from({ length: 12 }, (_, i) => {
  const from = firstOfMonth(addMonths(today, i - 11));
  return { from, to: lastOfMonth(from), label: MONTHS[Number(from.slice(5, 7)) - 1] };
});
/** A target's period { type, year, month?, quarter? } as a date range (quarters follow the financial year). */
export const targetRange = ({ type, year, month, quarter }, fyStartMonth = 1) => {
  if (type === 'Monthly') { const from = `${year}-${pad(month)}-01`; return { from, to: lastOfMonth(from) }; }
  const fy = `${fyStartMonth === 1 ? year : year - 1}-${pad(fyStartMonth)}-01`;
  if (type === 'Quarterly') { const from = addMonths(fy, (quarter - 1) * 3); return { from, to: addDays(addMonths(from, 3), -1) }; }
  return { from: fy, to: addDays(addMonths(fy, 12), -1) };
};
