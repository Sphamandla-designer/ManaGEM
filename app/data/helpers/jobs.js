import { acceptedVersion, issuedVersions } from './quotes.js';
import { invoiceBalance, isFinalInvoice } from './invoices.js';
import { OPEN_ENQUIRY } from '../config.js';

const has = (iso, today) => !!iso && iso.slice(0, 10) <= today;

/** The job's stage, from its own records only (see SCHEMA.md). */
export const jobStage = (db, job, today) => {
  if (job.exit && has(job.exit.on, today)) return job.exit.kind;
  const invoices = (db.invoicesBySeq.get(job.seq) || []).filter((i) => has(i.issuedOn, today));
  const finals = invoices.filter(isFinalInvoice);
  if (finals.length && invoices.every((i) => invoiceBalance(db, i, today) <= 0)) return 'paid';
  if (finals.length) return 'invoiced';
  if (job.completion && has(job.completion.on, today)) return 'completed';
  if (job.schedule && job.schedule.start) return 'scheduled';
  const quote = db.quoteBySeq.get(job.seq);
  const acc = acceptedVersion(quote);
  if (acc && has(acc.acceptedOn, today)) return 'accepted';
  if (issuedVersions(quote, today).length) return 'quote';
  if ((db.inspectionsBySeq.get(job.seq) || []).some((i) => has(i.scheduledOn, today) || has(i.createdOn, today))) return 'inspection';
  return 'enquiry';
};
export const isOpenEnquiry = (db, job, today) => OPEN_ENQUIRY.includes(jobStage(db, job, today));
export const isWarrantyClaim = (job) => job.parentSeq != null;

/** Latest progress update on or before today: { pct, on, byId, note } or null. */
export const latestProgress = (job, today) => (job.progress || []).filter((p) => p.on <= today).slice(-1)[0] || null;
export const currentProgress = (job, today) => {
  if (job.completion && job.completion.on <= today) return 100;
  const p = latestProgress(job, today); return p ? p.pct : 0;
};
export const startedOn = (job, today) => { const p = (job.progress || []).find((x) => x.on <= today); return p ? p.on : null; };
