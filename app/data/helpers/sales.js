// Sales numbers. Sales = value of quotes accepted in the period, ex VAT (ASSUMPTIONS.md 7).
import { jobStage, isOpenEnquiry, isWarrantyClaim } from './jobs.js';
import { acceptedVersion, versionValue, versionStatus } from './quotes.js';
import { inPeriod } from './periods.js';
import { sum } from '../money.js';

export const openEnquiries = (db, today) => db.jobs.filter((j) => isOpenEnquiry(db, j, today));
export const openEnquiryCount = (db, today) => openEnquiries(db, today).length;
/** Enquiries received in a period (warranty claims included). */
export const enquiriesReceived = (db, p) => db.jobs.filter((j) => inPeriod(db.enquiryBySeq.get(j.seq).receivedAt, p));

/** Value of quote versions issued in the period, latest version per quote only (ex VAT). */
export const quoteValue = (db, p, { repId } = {}) => sum(db.quotes, (q) => {
  const j = db.jobBySeq.get(q.seq); if (repId && j.repId !== repId) return 0;
  const inP = q.versions.filter((v) => inPeriod(v.issuedOn, p) && v.issuedOn <= p.to);
  return inP.length ? versionValue(db, inP[inP.length - 1]) : 0;
});
/** Value of quotes accepted in the period (ex VAT). */
export const salesValue = (db, p, { repId } = {}) => sum(db.quotes, (q) => {
  const a = acceptedVersion(q); const j = db.jobBySeq.get(q.seq);
  return a && inPeriod(a.acceptedOn, p) && (!repId || j.repId === repId) ? versionValue(db, a) : 0;
});
/** Value of quotes still open: issued, not accepted, declined, expired or exited (ex VAT). */
export const openQuotes = (db, today) => db.quotes.filter((q) => {
  const j = db.jobBySeq.get(q.seq); if (jobStage(db, j, today) !== 'quote') return false;
  const v = q.versions.filter((x) => x.issuedOn <= today).slice(-1)[0];
  return v && versionStatus(q, v, today) === 'Sent';
});
export const opportunitiesValue = (db, today) => sum(openQuotes(db, today), (q) => versionValue(db, q.versions.filter((x) => x.issuedOn <= today).slice(-1)[0]));

/** Won ÷ (won + lost) for jobs decided in the period; warranty claims excluded. Cancelled doesn't count either way. */
export const winRate = (db, p) => {
  let won = 0, lost = 0;
  for (const j of db.jobs) {
    if (isWarrantyClaim(j)) continue;
    const a = acceptedVersion(db.quoteBySeq.get(j.seq));
    if (a && inPeriod(a.acceptedOn, p)) won++;
    else if (j.exit && j.exit.kind === 'lost' && inPeriod(j.exit.on, p)) lost++;
  }
  return { won, lost, rate: won + lost ? won / (won + lost) : null };
};
