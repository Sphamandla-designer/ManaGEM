import { targetRange } from './periods.js';
import { salesValue, quoteValue } from './sales.js';

export const targetDates = (db, t) => targetRange(t.period, db.company.fyStartMonth);
/** Actuals so far (to today) in the target's period. */
export const targetActuals = (db, t, today) => {
  const r = targetDates(db, t); const p = { from: r.from, to: r.to < today ? r.to : today };
  return { sales: salesValue(db, p, { repId: t.repId }), quotes: quoteValue(db, p, { repId: t.repId }) };
};
/** Sales progress as a whole percentage of the sales target. */
export const targetProgress = (db, t, today) => (t.salesTarget ? Math.round(targetActuals(db, t, today).sales / t.salesTarget * 100) : 0);
/** Draft | Active | Achieved | Missed | Upcoming */
export const targetStatus = (db, t, today) => {
  if (t.draft) return 'Draft';
  const r = targetDates(db, t);
  if (r.from > today) return 'Upcoming';
  if (r.to >= today) return 'Active';
  return targetActuals(db, t, today).sales >= t.salesTarget ? 'Achieved' : 'Missed';
};
/**
 * Checks each rep's monthly targets add up to their quarterly and annual targets.
 * Returns problems found; changes nothing.
 */
export const targetConsistency = (db) => {
  const out = [];
  const live = db.salesTargets.filter((t) => !t.draft);
  const monthsIn = (rep, from, to) => live.filter((t) => t.repId === rep && t.period.type === 'Monthly' && targetDates(db, t).from >= from && targetDates(db, t).to <= to);
  for (const t of live.filter((x) => x.period.type !== 'Monthly')) {
    const r = targetDates(db, t); const months = monthsIn(t.repId, r.from, r.to);
    const expected = t.period.type === 'Quarterly' ? 3 : 12;
    for (const key of ['salesTarget', 'quoteTarget']) {
      const s = months.reduce((a, m) => a + m[key], 0);
      if (months.length !== expected || s !== t[key])
        out.push({ target: t.id, repId: t.repId, type: t.period.type, field: key, expected: t[key], monthlySum: s, monthsFound: months.length, monthsNeeded: expected });
    }
  }
  return out;
};
