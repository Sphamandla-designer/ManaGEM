import { targetRange } from './periods.js';
import { salesValue, quoteValue } from './sales.js';

// Targets are stored per rep per month: period { year, month }. Quarterly and annual targets
// are never stored; targetRollups adds up the months.
export const targetDates = (db, t) => targetRange({ type: 'Monthly', ...t.period }, db.company.fyStartMonth);
/** Actuals so far (to today) in the target's period. */
export const targetActuals = (db, t, today) => {
  const r = targetDates(db, t); const p = { from: r.from, to: r.to < today ? r.to : today };
  return { sales: salesValue(db, p, { repId: t.repId }), quotes: quoteValue(db, p, { repId: t.repId }) };
};
/** Sales progress as a whole percentage of the sales target. */
export const targetProgress = (db, t, today) => (t.salesTarget ? Math.round(targetActuals(db, t, today).sales / t.salesTarget * 100) : 0);
const statusFor = (range, actual, target, today) => {
  if (range.from > today) return 'Upcoming';
  if (range.to >= today) return 'Active';
  return actual >= target ? 'Achieved' : 'Missed';
};
/** Draft | Active | Achieved | Missed | Upcoming */
export const targetStatus = (db, t, today) => (t.draft ? 'Draft' : statusFor(targetDates(db, t), targetActuals(db, t, today).sales, t.salesTarget, today));

/** The financial quarter (1–4) and financial year (the calendar year it ends in) of a month. */
export const fiscalOf = ({ year, month }, fyStartMonth = 1) => ({
  quarter: Math.floor(((month - fyStartMonth + 12) % 12) / 3) + 1,
  fyYear: fyStartMonth === 1 || month < fyStartMonth ? year : year + 1,
});

/**
 * Quarterly and annual targets per rep, each the sum of that rep's monthly targets in the
 * period (drafts left out). Target and actuals both add up the same months, so the quarter's
 * progress is the months' progress. monthsSet < monthsNeeded means some months have no target.
 */
export const targetRollups = (db, today) => {
  const fy = db.company.fyStartMonth;
  const groups = new Map();
  for (const t of db.salesTargets.filter((x) => !x.draft)) {
    const { quarter, fyYear } = fiscalOf(t.period, fy);
    for (const [type, key, range] of [
      ['Quarterly', `${t.repId}|Q${quarter}|${fyYear}`, targetRange({ type: 'Quarterly', year: fyYear, quarter }, fy)],
      ['Annual', `${t.repId}|FY|${fyYear}`, targetRange({ type: 'Annual', year: fyYear }, fy)],
    ]) {
      if (!groups.has(key)) groups.set(key, { type, repId: t.repId, year: fyYear, quarter: type === 'Quarterly' ? quarter : null, ...range, months: [], monthsNeeded: type === 'Quarterly' ? 3 : 12 });
      groups.get(key).months.push(t);
    }
  }
  return [...groups.values()].map((g) => {
    const actuals = g.months.map((m) => targetActuals(db, m, today));
    const out = {
      type: g.type, repId: g.repId, year: g.year, quarter: g.quarter, from: g.from, to: g.to,
      monthIds: g.months.map((m) => m.id), monthsSet: g.months.length, monthsNeeded: g.monthsNeeded,
      salesTarget: g.months.reduce((s, m) => s + m.salesTarget, 0),
      quoteTarget: g.months.reduce((s, m) => s + m.quoteTarget, 0),
      actualSales: actuals.reduce((s, a) => s + a.sales, 0),
      actualQuotes: actuals.reduce((s, a) => s + a.quotes, 0),
    };
    out.status = statusFor(g, out.actualSales, out.salesTarget, today);
    return out;
  });
};
