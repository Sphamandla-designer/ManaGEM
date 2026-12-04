import { acceptedVersion, issuedVersions, countingVersion, versionValue } from './quotes.js';
import { invoiceBalance, isFinalInvoice } from './invoices.js';
import { workdayEnd } from './dates.js';
import { OPEN_ENQUIRY, STAGES, EXITS } from '../config.js';
import { jobNo } from '../ids.js';

const has = (iso, today) => !!iso && iso.slice(0, 10) <= today;
export const jobRef = (db, job) => jobNo(db.company, job.seq);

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
  if ((db.inspectionsBySeq.get(job.seq) || []).length) return 'inspection';
  return 'enquiry';
};
export const isOpenEnquiry = (db, job, today) => OPEN_ENQUIRY.includes(jobStage(db, job, today));
export const isWarrantyClaim = (job) => job.parentSeq != null;
/** { stage: [jobs] } with every stage and exit present. */
export const jobsByStage = (db, today) => {
  const out = Object.fromEntries([...STAGES, ...EXITS].map((s) => [s, []]));
  for (const j of db.jobs) out[jobStage(db, j, today)].push(j);
  return out;
};

/** Dates each stage was reached, from the records (null if not reached). */
export const stageDates = (db, job, today) => {
  const q = db.quoteBySeq.get(job.seq), acc = acceptedVersion(q);
  const insp = (db.inspectionsBySeq.get(job.seq) || [])[0];
  const invs = (db.invoicesBySeq.get(job.seq) || []).filter((i) => has(i.issuedOn, today));
  const fin = invs.find(isFinalInvoice);
  const stage = jobStage(db, job, today);
  const lastPaid = stage === 'paid' ? db.receipts.filter((r) => r.allocations.some((a) => invs.some((i) => i.no === a.invoice))).map((r) => r.receivedOn).sort().slice(-1)[0] || (fin && fin.issuedOn) : null;
  return {
    enquiry: db.enquiryBySeq.get(job.seq).receivedAt.slice(0, 10),
    inspection: insp ? insp.scheduledOn : null,
    quote: q && q.versions[0] && has(q.versions[0].issuedOn, today) ? q.versions[0].issuedOn : null,
    accepted: acc && has(acc.acceptedOn, today) ? acc.acceptedOn : null,
    scheduled: job.schedule ? job.schedule.start : null,
    completed: job.completion && has(job.completion.on, today) ? job.completion.on : null,
    invoiced: fin ? fin.issuedOn : null,
    paid: lastPaid,
    exit: job.exit && has(job.exit.on, today) ? job.exit.on : null,
  };
};

/** Latest progress update on or before today: { pct, on, byId, note } or null. */
export const latestProgress = (job, today) => (job.progress || []).filter((p) => p.on <= today).slice(-1)[0] || null;
export const currentProgress = (job, today) => {
  if (job.completion && job.completion.on <= today) return 100;
  const p = latestProgress(job, today); return p ? p.pct : 0;
};
export const startedOn = (job, today) => { const p = (job.progress || []).find((x) => x.on <= today); return p ? p.on : null; };
export const scheduledEnd = (job) => (job.schedule ? workdayEnd(job.schedule.start, job.schedule.days) : null);
/** Completed, but the customer hasn't signed off. The stage stays "completed". */
export const awaitingSignOff = (job, today) => !!(job.completion && job.completion.on <= today && !job.completion.customerSignOff);

/** Scheduled | In Progress | Final QC | Delayed | Completed | null (not in delivery). See ASSUMPTIONS.md 22. */
export const deliveryStatus = (db, job, today) => {
  if (job.completion && job.completion.on <= today) return 'Completed';
  if (!job.schedule || (job.exit && job.exit.on <= today)) return null;
  const started = startedOn(job, today), end = scheduledEnd(job);
  if (end < today || job.onHold) return 'Delayed';
  if (!started) return 'Scheduled';
  if (currentProgress(job, today) >= 90) return 'Final QC';
  return 'In Progress';
};

/** Warranty Claim | Home Owner | Repeat Customer | New Customer */
export const customerTypeLabel = (db, job) => {
  if (isWarrantyClaim(job)) return 'Warranty Claim';
  if (db.customerById.get(job.customerId).kind === 'homeowner') return 'Home Owner';
  const earlier = (db.jobsByCustomer.get(job.customerId) || []).some((j) => db.enquiryBySeq.get(j.seq).receivedAt < db.enquiryBySeq.get(job.seq).receivedAt);
  return earlier ? 'Repeat Customer' : 'New Customer';
};
/** Short location: suburb, else city. Full: "street, suburb". */
export const siteArea = (job) => job.site.suburb || job.site.city;
export const siteAddress = (job) => [job.site.street, job.site.suburb].filter(Boolean).join(', ');
/** The job's value: the quote version that counts (ex VAT, cents). */
export const jobValue = (db, job, today) => { const v = countingVersion(db.quoteBySeq.get(job.seq), today); return v ? versionValue(db, v) : 0; };
