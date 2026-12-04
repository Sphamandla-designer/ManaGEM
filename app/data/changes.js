// Changes made in the app (Phase 3). The dataset is fixed; what a user does on a record page
// is kept as a list of changes and applied on top of it. In the browser the list lives in
// sessionStorage, so a change survives reloads and leaving the page, and is gone when the
// browser tab is closed or the user signs out (data/browser.js replays it on load).
//
// Every change edits an existing record in place (no new records are added), so the lookup
// maps in makeDb stay valid.
//
//   { op: 'note',     seq, at, byId, text }            a note on the job's activity
//   { op: 'lost',     seq, on, byId, reason, detail }  mark the enquiry lost (reason required)
//   { op: 'progress', seq, on, byId, pct, note }       a progress update on site
//   { op: 'complete', seq, on, byId }                  work finished; QC by the person
//   { op: 'signOff',  seq, on, byId, signedBy }        the customer signed the job off
import { STAGES } from './config.js';
import { jobStage, awaitingSignOff, currentProgress } from './helpers/jobs.js';

export const LOST_REASONS = ['Price too high', 'Went with a competitor', 'Project cancelled or shelved', 'No response from customer', 'Outside our scope', 'Other'];

/** Why a change can't be made now, or null if it can. */
export const checkChange = (db, c, today) => {
  const job = db.jobBySeq.get(c.seq);
  if (!job) return 'No such job';
  const st = jobStage(db, job, today);
  switch (c.op) {
    case 'note': return c.text && c.text.trim() ? null : 'Write a note first';
    case 'lost':
      if (!['enquiry', 'quote'].includes(st)) return `A job at "${st}" can't be marked lost`;
      if (!c.reason) return 'Choose a reason';
      if (c.reason === 'Other' && !(c.detail && c.detail.trim())) return 'Say why it was lost';
      return null;
    case 'progress':
      if (st !== 'scheduled') return 'Progress is logged on booked jobs only';
      if (!(c.pct >= 1 && c.pct <= 99)) return 'Progress is between 1% and 99%; use Mark complete for 100%';
      if (c.pct < currentProgress(job, today)) return `Progress can't go below the last update (${currentProgress(job, today)}%)`;
      if (!(c.note && c.note.trim())) return 'Add a short note on what was done';
      return null;
    case 'complete': return st === 'scheduled' ? null : 'Only a booked job can be marked complete';
    case 'signOff':
      if (st !== 'completed' || !awaitingSignOff(job, today)) return 'Nothing is waiting for sign-off';
      return c.signedBy && c.signedBy.trim() ? null : 'Who signed it off?';
    default: return 'Unknown change';
  }
};

/** Applies one change to db (in place). Throws if checkChange refuses it. */
export const applyChange = (db, c, today) => {
  const err = checkChange(db, c, today);
  if (err) throw new Error(err);
  const job = db.jobBySeq.get(c.seq);
  switch (c.op) {
    case 'note': db.enquiryBySeq.get(c.seq).events.push({ at: c.at, kind: 'note', byId: c.byId, note: c.text.trim() }); break;
    case 'lost': job.exit = { kind: 'lost', on: c.on, reason: c.reason === 'Other' ? c.detail.trim() : c.reason + (c.detail && c.detail.trim() ? ` — ${c.detail.trim()}` : ''), byId: c.byId }; break;
    case 'progress': job.progress = [...(job.progress || []), { on: c.on, byId: c.byId, pct: c.pct, note: c.note.trim() }]; break;
    case 'complete': job.completion = { on: c.on, qcById: c.byId, customerSignOff: false }; break;
    case 'signOff': Object.assign(job.completion, { customerSignOff: true, signedOffOn: c.on, signedBy: c.signedBy.trim(), signOffById: c.byId }); break;
  }
  return db;
};

/** Applies a list of changes in order; ones that no longer apply are skipped and returned. */
export const applyChanges = (db, list, today) => {
  const skipped = [];
  for (const c of list || []) { try { applyChange(db, c, today); } catch (e) { skipped.push({ change: c, error: e.message }); } }
  return skipped;
};

export { STAGES };
