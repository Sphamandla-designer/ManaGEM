// Changes made in the app (Phase 3). The dataset is fixed; what a user does on a record page
// is kept as a list of changes and applied on top of it. In the browser the list lives in
// sessionStorage, so a change survives reloads and leaving the page, and is gone when the
// browser tab is closed or the user signs out (data/browser.js replays it on load).
//
// Changes edit existing records in place, so the lookup maps in makeDb stay valid.
//
//   { op: 'note',     seq, at, byId, text }            a note on the job's activity
//   { op: 'lost',     seq, on, byId, reason, detail }  mark the enquiry lost (reason required)
//   { op: 'progress', seq, on, byId, pct, note }       a progress update on site
//   { op: 'complete', seq, on, byId }                  work finished; QC by the person
//   { op: 'signOff',  seq, on, byId, signedBy }        the customer signed the job off
//   { op: 'receipt',  invoice, on, byId, amount, reference }   a payment against one invoice
//   { op: 'invoiceSend', invoice, at, byId, to }       the invoice (re)sent to the customer
//   { op: 'reminder', invoice, at, byId, note }        a payment reminder on an overdue invoice
//   { op: 'customerNote', customerId, at, byId, method, text }  a call, email, visit or note
//   { op: 'price',    code, on, byId, price }          a new selling price from `on`
//
// A receipt is the one change that adds a record (to db.receipts, which no lookup map indexes).
import { STAGES } from './config.js';
import { jobStage, awaitingSignOff, currentProgress } from './helpers/jobs.js';
import { invoiceBalance, isOverdue } from './helpers/invoices.js';

export const INTERACTION_METHODS = ['Call', 'Email', 'Visit', 'Note'];
const nextReceiptId = (db) => `RCT-${String(Math.max(0, ...db.receipts.map((r) => Number(r.id.slice(4)) || 0)) + 1).padStart(4, '0')}`;

export const LOST_REASONS = ['Price too high', 'Went with a competitor', 'Project cancelled or shelved', 'No response from customer', 'Outside our scope', 'Other'];

/** Why a change can't be made now, or null if it can. */
export const checkChange = (db, c, today) => {
  if (['receipt', 'invoiceSend', 'reminder'].includes(c.op)) {
    const inv = db.invoiceByNo.get(c.invoice);
    if (!inv || inv.issuedOn > today) return 'No such invoice';
    const bal = invoiceBalance(db, inv, today);
    if (c.op === 'receipt') {
      if (bal <= 0) return 'This invoice is paid';
      if (!(Number.isInteger(c.amount) && c.amount > 0)) return 'Enter the amount received';
      if (c.amount > bal) return 'The amount is more than the balance';
      return c.reference && c.reference.trim() ? null : 'Add the payment reference';
    }
    if (c.op === 'invoiceSend') return bal > 0 ? (c.to && c.to.trim() ? null : 'Who is it going to?') : 'This invoice is paid';
    return isOverdue(db, inv, today) ? null : 'Reminders are for overdue invoices';
  }
  if (c.op === 'customerNote') {
    if (!db.customerById.get(c.customerId)) return 'No such customer';
    if (!INTERACTION_METHODS.includes(c.method)) return 'Choose how you were in touch';
    return c.text && c.text.trim() ? null : 'Write what was said';
  }
  if (c.op === 'price') {
    const p = db.productByCode.get(c.code);
    if (!p) return 'No such product';
    if (!(Number.isInteger(c.price) && c.price > 0)) return 'Enter the new price';
    return c.price === p.price ? 'That is the current price' : null;
  }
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
  const inv = c.invoice ? db.invoiceByNo.get(c.invoice) : null;
  switch (c.op) {
    case 'receipt': db.receipts.push({ id: nextReceiptId(db), customerId: db.jobBySeq.get(inv.seq).customerId, receivedOn: c.on, bank: 'Recorded in ManaGEM', reference: c.reference.trim(), amount: c.amount, allocations: [{ invoice: inv.no, amount: c.amount }], byId: c.byId }); break;
    case 'invoiceSend': inv.sends = [...(inv.sends || []), { at: c.at, byId: c.byId, to: c.to.trim() }]; break;
    case 'reminder': db.debtorNotes.push({ invoice: inv.no, at: c.at, byId: c.byId, method: 'Email', note: c.note && c.note.trim() ? c.note.trim() : 'Payment reminder sent' }); break;
    case 'customerNote': { const cu = db.customerById.get(c.customerId); cu.notes = [...(cu.notes || []), { at: c.at, byId: c.byId, method: c.method, text: c.text.trim() }]; break; }
    case 'price': {
      const p = db.productByCode.get(c.code);
      // The old price applies up to (not including) `on`, from where it started. Dates the
      // history doesn't cover (before its first row) were at the current price too, so they
      // keep it: nothing already quoted or invoiced moves.
      const hist = p.priceHistory || [], add = [];
      const first = hist.reduce((m, h) => (h.from < m ? h.from : m), c.on);
      if (hist.length && '2000-01-01' < first) add.push({ from: '2000-01-01', until: first, price: p.price, cost: p.cost });
      const from = hist.reduce((m, h) => (h.until > m ? h.until : m), '2000-01-01');
      if (from < c.on) add.push({ from, until: c.on, price: p.price, cost: p.cost });
      p.priceHistory = [...hist, ...add];
      p.price = c.price;
      break;
    }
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
