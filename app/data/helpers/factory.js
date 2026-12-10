import { jobStage } from './jobs.js';
import { isFinalInvoice } from './invoices.js';

const DONE = ['Ready', 'Dispatched'];
/** Accepted jobs whose builds haven't started (or have none yet). */
export const factoryPendingJobs = (db, today) => db.jobs.filter((j) => {
  if (!['accepted', 'scheduled'].includes(jobStage(db, j, today))) return false;
  const b = db.buildsBySeq.get(j.seq) || [];
  return b.length > 0 && b.every((x) => x.stage === 'Pending');
});
export const currentBuilds = (db) => db.builds.filter((b) => !DONE.includes(b.stage));
export const builtNotInvoiced = (db, today) => db.builds.filter((b) => DONE.includes(b.stage) && !(db.invoicesBySeq.get(b.seq) || []).some((i) => isFinalInvoice(i) && i.issuedOn <= today));
export const factoryCounts = (db, today) => ({
  pending: factoryPendingJobs(db, today).length,
  builds: db.builds.length,
  current: currentBuilds(db).length,
  notInvoiced: builtNotInvoiced(db, today).length,
  byStage: db.builds.reduce((m, b) => ({ ...m, [b.stage]: (m[b.stage] || 0) + 1 }), {}),
});
