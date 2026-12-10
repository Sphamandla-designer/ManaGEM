// The job page (Phase 3): everything one job's record page shows, worked out from the
// dataset as at TODAY. Money is in cents; the screen formats it. The screen decides what a
// role may see (prices, cost, invoices); this file returns it all.
import { TODAY, STAGES, EXITS } from './config.js';
import { db as DB } from './index.js';
import { sum, vatOn } from './money.js';
import { quoteNo, quoteVersionNo, inspectionNo, buildNo, warrantyNo } from './ids.js';
import {
  jobRef, jobStage, stageDates, deliveryStatus, currentProgress, latestProgress, scheduledEnd, awaitingSignOff,
  customerTypeLabel, siteAddress, isWarrantyClaim,
} from './helpers/jobs.js';
import { countingVersion, versionValue, versionStatus, lineUnitPrice, lineTotal, acceptedVersion } from './helpers/quotes.js';
import { invoiceNet, invoiceVat, invoiceTotal, invoiceBalance, invoiceStatus, agingBucket, isOverdue } from './helpers/invoices.js';
import { warrantyEnd, nextMaintenance, warrantyStatus } from './helpers/warranties.js';
import { priceOn } from './helpers/catalogue.js';
import { fmtDate, jobTimeline, jobStatus, jobRoute } from './views.js';
import { daysBetween } from './helpers/dates.js';
const fmtDay = fmtDate;

const STAGE_LABEL = { enquiry: 'Enquiry', inspection: 'Inspection', quote: 'Quote', accepted: 'Accepted', scheduled: 'Scheduled', completed: 'Completed', invoiced: 'Invoiced', paid: 'Paid', lost: 'Lost', cancelled: 'Cancelled' };
export const stageLabel = (s) => STAGE_LABEL[s] || s;
const staff = (db, id) => (id ? db.staffById.get(id).name : '—');
const has = (iso, today) => !!iso && iso.slice(0, 10) <= today;

// ---------- stage tracker ----------
/**
 * The eight stages with the date each was reached (stageDates), the current one, stages
 * passed over without a record (skipped), the exit if the job was lost or cancelled, and flags.
 */
export const jobTracker = (db, job, today = TODAY) => {
  const stage = jobStage(db, job, today), dates = stageDates(db, job, today);
  const exited = EXITS.includes(stage);
  const lastReached = STAGES.filter((s) => dates[s]).slice(-1)[0];
  // A lost or cancelled job shows the stages up to the last one it reached, then the exit.
  const shown = exited ? STAGES.slice(0, STAGES.indexOf(lastReached) + 1) : STAGES;
  const steps = shown.map((s) => ({
    id: s, label: STAGE_LABEL[s], on: dates[s], reached: !!dates[s], current: s === stage,
    skipped: !dates[s] && STAGES.indexOf(s) < STAGES.indexOf(lastReached),
  }));
  const invs = (db.invoicesBySeq.get(job.seq) || []).filter((i) => has(i.issuedOn, today));
  const overdueInvs = invs.filter((i) => isOverdue(db, i, today));
  const flags = [];
  // Flags are sentence case: "5 days late (planned end 1 May)".
  if (!exited && deliveryStatus(db, job, today) === 'Delayed') {
    const end = scheduledEnd(job), late = daysBetween(end, today);
    flags.push({ id: 'delayed', label: late > 0 ? `${late} day${late === 1 ? '' : 's'} late (planned end ${fmtDay(end)})` : `On hold (planned end ${fmtDay(end)})`, variant: 'amber' });
  }
  if (!exited && awaitingSignOff(job, today)) flags.push({ id: 'sign-off', label: 'Awaiting customer sign-off', variant: 'amber' });
  for (const i of overdueInvs) { const d = daysBetween(i.dueOn, today); flags.push({ id: 'overdue', label: `${i.no} overdue by ${d} day${d === 1 ? '' : 's'}`, variant: 'red', money: true }); }
  return {
    stage, steps, flags,
    exit: exited ? { kind: stage, label: STAGE_LABEL[stage], on: dates.exit, reason: job.exit.reason || '', after: lastReached } : null,
  };
};

// ---------- actions ----------
const P4 = 'Coming in Phase 4';
/**
 * The actions valid at the job's current stage, in order; the first one the role may take is
 * the primary button. perm names a rule in data/permissions.js ACTION_RULES. flow is the form
 * that does the work today; an action without one is disabled with the reason.
 */
export const jobActions = (db, job, today = TODAY) => {
  const st = jobStage(db, job, today);
  const a = (id, label, icon, perm, flow, reason, danger) => ({ id, label, icon, perm, flow: flow || null, disabled: flow ? null : reason || P4, danger: !!danger });
  const lost = a('mark-lost', 'Mark lost', 'x', 'enquiry.markLost', 'lost', null, true);
  switch (st) {
    case 'enquiry': return [a('schedule-inspection', 'Schedule inspection', 'calendar', 'enquiry.inspection'), a('create-quote', 'Create quote', 'file-pen', 'quote.create'), lost];
    case 'inspection': return [a('submit-report', 'Submit report', 'clipboard-list', 'inspection.submit'), a('create-quote', 'Create quote', 'file-pen', 'quote.create')];
    case 'quote': return [a('send-quote', 'Send quote', 'send', 'quote.send'), a('new-version', 'New version', 'file-pen', 'quote.newVersion'), a('mark-accepted', 'Mark accepted', 'check', 'quote.markAccepted'), lost];
    case 'accepted': return [a('deposit-invoice', 'Raise deposit invoice', 'file-text', 'invoice.create'), a('book-job', 'Book job', 'calendar', 'job.book')];
    case 'scheduled': return [a('log-progress', 'Log progress', 'bar-chart-2', 'job.progress', 'progress'), a('dispatch-stock', 'Dispatch stock', 'truck', 'job.dispatch'), a('mark-complete', 'Mark complete', 'check-circle', 'job.complete', 'complete')];
    case 'completed': return awaitingSignOff(job, today)
      ? [a('record-sign-off', 'Record sign-off', 'check-circle', 'job.signOff', 'signOff'), a('final-invoice', 'Raise final invoice', 'file-text', 'invoice.create', null, 'Record the customer’s sign-off first')]
      : [a('final-invoice', 'Raise final invoice', 'file-text', 'invoice.create')];
    case 'invoiced': return [a('record-receipt', 'Record receipt', 'credit-card', 'receipt.record'), a('send-reminder', 'Send reminder', 'mail', 'debt.remind')];
    case 'paid': return warrantyFor(db, job) || isWarrantyClaim(job) ? [] : [a('issue-warranty', 'Issue warranty', 'shield', 'warranty.issue')];
    default: return [];
  }
};

// ---------- quote ----------
const versionModel = (db, q, v, today) => {
  const lines = v.lines.map((l) => {
    const p = db.productByCode.get(l.productCode), at = priceOn(p, v.issuedOn);
    const total = lineTotal(db, l, v), cost = Math.round(at.cost * l.qty);
    return { code: p.code, d: p.description, category: p.category, labour: p.category === 'Labour', qty: l.qty, unit: p.unit, list: at.price, discountPct: l.discountPct || 0, price: lineUnitPrice(db, l, v), total, unitCost: at.cost, cost };
  });
  const net = versionValue(db, v), vat = vatOn(net, db.company.vatRatePct), cost = sum(lines, (l) => l.cost);
  return {
    v: v.v, no: quoteVersionNo(q.seq, v.v), status: versionStatus(q, v, today), counts: countingVersion(q, today) === v,
    issuedOn: v.issuedOn, validUntil: v.validUntil, acceptedOn: v.acceptedOn, declinedOn: v.declinedOn, preparedBy: staff(db, v.preparedById),
    lines, net, vat, total: net + vat, cost, margin: net - cost, marginPct: net ? Math.round((net - cost) / net * 1000) / 10 : 0,
  };
};
/** Line-by-line differences between two versions (by product), and the change in value. */
export const compareVersions = (a, b) => {
  const codes = [...new Set([...a.lines.map((l) => l.code), ...b.lines.map((l) => l.code)])];
  const rows = codes.map((code) => {
    const x = a.lines.find((l) => l.code === code), y = b.lines.find((l) => l.code === code);
    const change = !x ? 'Added' : !y ? 'Removed' : x.qty !== y.qty || x.price !== y.price ? 'Changed' : 'Same';
    return { code, d: (x || y).d, unit: (x || y).unit, a: x || null, b: y || null, change, delta: (y ? y.total : 0) - (x ? x.total : 0) };
  });
  return { rows, delta: b.net - a.net, deltaMargin: b.margin - a.margin };
};

// ---------- warranty ----------
const warrantyFor = (db, job) => (job.warrantyId ? null : db.warrantyBySeq.get(job.seq)) || null;
const warrantyModel = (db, w, today) => w && ({
  id: w.id, no: w.id || warrantyNo(w.seq), product: w.product, years: w.years, startOn: w.startOn, endOn: warrantyEnd(w),
  lastMaintenanceOn: w.lastMaintenanceOn, nextMaintenanceOn: nextMaintenance(w), maintenanceMonths: w.maintenanceMonths,
  status: warrantyStatus(w, today), seq: w.seq, jobRef: jobRef(db, db.jobBySeq.get(w.seq)),
});

// ---------- scope ----------
const MATERIAL = ['Membranes', 'Primers', 'Sealants', 'Flashings', 'Pool'];
/**
 * What the work is, from the accepted quote (else the latest version): the areas and lengths
 * worked (labour lines in m² or m), the system (membranes, primers, sealants, flashings), and the
 * customer's own words when they say more than the job title.
 */
const scopeOf = (db, job, e, versions) => {
  const v = versions.find((x) => x.acceptedOn) || [...versions].reverse().find((x) => x.issuedOn) || versions[versions.length - 1] || null;
  const request = e.description && e.description.trim() !== job.title.trim() ? e.description : null;
  if (!v) return { from: null, work: [], system: [], other: [], request };
  const work = v.lines.filter((l) => l.labour && ['m²', 'm'].includes(l.unit)).map((l) => ({ qty: l.qty, unit: l.unit, d: l.d }));
  const system = v.lines.filter((l) => MATERIAL.includes(l.category)).map((l) => ({ qty: l.qty, unit: l.unit, d: l.d }));
  const other = v.lines.filter((l) => !work.some((w) => w.d === l.d) && !system.some((x) => x.d === l.d)).map((l) => ({ qty: l.qty, unit: l.unit, d: l.d }));
  return { from: { no: v.no, status: v.status }, work, system, other, request };
};

// ---------- the page ----------
export const jobPage = (seq, db = DB, today = TODAY) => {
  const job = db.jobBySeq.get(seq);
  if (!job) return null;
  const e = db.enquiryBySeq.get(seq), c = db.customerById.get(job.customerId);
  const contact = db.contactById.get(job.contactId) || db.contacts.find((x) => x.customerId === c.id && x.primary) || null;
  const stage = jobStage(db, job, today);
  const q = db.quoteBySeq.get(seq);
  const versions = q ? q.versions.map((v) => versionModel(db, q, v, today)).filter((v) => !v.issuedOn || has(v.issuedOn, today) || v.status === 'Draft') : [];
  const counting = versions.find((v) => v.counts) || null;

  // inspections
  const inspections = (db.inspectionsBySeq.get(seq) || []).filter((i) => has(i.scheduledOn, today) || !i.completedOn).map((i) => ({
    no: inspectionNo(seq, i.n), inspector: staff(db, i.inspectorId), scheduledOn: i.scheduledOn, completedOn: i.completedOn, status: i.status, findings: i.findings || '', files: i.files || 0,
  }));

  // schedule & progress
  const sch = job.schedule;
  const booking = sch ? { start: sch.start, days: sch.days, end: scheduledEnd(job), foreman: staff(db, sch.foremanId) } : null;
  const progress = (job.progress || []).filter((p) => has(p.on, today)).map((p) => ({ on: p.on, pct: p.pct, by: staff(db, p.byId), note: p.note })).reverse();
  const comp = job.completion && has(job.completion.on, today) ? job.completion : null;
  const completion = comp ? { on: comp.on, qcBy: staff(db, comp.qcById), signedOff: !!comp.customerSignOff, signedOffOn: comp.signedOffOn || null, signedBy: comp.signedBy || null } : null;
  const builds = (db.buildsBySeq.get(seq) || []).map((b) => ({ no: buildNo(seq, b.n), d: b.description, code: b.productCode, stage: b.stage, dueOn: b.dueOn, completedOn: b.completedOn }));

  // stock & costs
  const moves = db.stockMovements.filter((m) => m.seq === seq && (m.kind === 'Dispatch' || m.kind === 'Return') && has(m.at, today));
  const docs = [...new Set(moves.map((m) => m.docRef || m.id))];
  const dispatches = docs.map((doc) => {
    const ms = moves.filter((m) => (m.docRef || m.id) === doc);
    const lines = ms.map((m) => {
      const p = db.productByCode.get(m.productCode), unitCost = priceOn(p, m.at.slice(0, 10)).cost, used = -m.qty;
      return { code: p.code, d: p.description, unit: p.unit, qty: used, unitCost, cost: Math.round(used * unitCost) };
    });
    return { doc, kind: ms[0].kind, on: ms[0].at.slice(0, 10), store: (db.storeById.get(ms[0].storeId) || {}).name || ms[0].storeId, by: staff(db, ms[0].staffId), lines, cost: sum(lines, (l) => l.cost) };
  });
  const materialsCost = sum(dispatches, (d) => d.cost);
  // TODO(data): no timesheets — labour is the quote's labour lines at their quoted cost.
  const labour = counting ? counting.lines.filter((l) => l.labour).map((l) => ({ d: l.d, qty: l.qty, unit: l.unit, unitCost: l.unitCost, cost: l.cost })) : [];
  const labourCost = sum(labour, (l) => l.cost);
  const actualCost = materialsCost + labourCost;
  const quotedMaterials = counting ? sum(counting.lines.filter((l) => !l.labour), (l) => l.cost) : 0;
  const costing = {
    quotedValue: counting ? counting.net : 0, quotedCost: counting ? counting.cost : 0, quotedMaterials, quotedLabour: counting ? counting.cost - quotedMaterials : 0,
    materialsCost, labourCost, actualCost,
    margin: (counting ? counting.net : 0) - actualCost,
    marginPct: counting && counting.net ? Math.round(((counting.net - actualCost) / counting.net) * 1000) / 10 : 0,
    quotedMargin: counting ? counting.margin : 0, quotedMarginPct: counting ? counting.marginPct : 0,
  };

  // invoices & payments
  const invs = (db.invoicesBySeq.get(seq) || []).filter((i) => has(i.issuedOn, today));
  const invoices = invs.map((i) => ({
    no: i.no, kind: i.kind, issuedOn: i.issuedOn, dueOn: i.dueOn, net: invoiceNet(i), vat: invoiceVat(db, i), total: invoiceTotal(db, i),
    balance: invoiceBalance(db, i, today), status: invoiceStatus(db, i, today), aging: invoiceBalance(db, i, today) > 0 ? agingBucket(i, today) : '—',
    paid: invoiceTotal(db, i) - invoiceBalance(db, i, today), sync: i.sage ? { status: i.sage.status, error: i.sage.error || null, ref: i.sage.ref } : null,
  }));
  const receipts = db.receipts.filter((r) => has(r.receivedOn, today)).flatMap((r) => r.allocations.filter((a) => invs.some((i) => i.no === a.invoice))
    .map((a) => ({ id: r.id, on: r.receivedOn, reference: r.reference, bank: r.bank, invoice: a.invoice, amount: a.amount })))
    .sort((a, b) => (a.on < b.on ? 1 : -1));
  const contractTotal = counting && acceptedVersion(q) ? counting.total : 0;
  const invoicedTotal = sum(invoices, (i) => i.total);
  const money = {
    contractTotal, depositPct: db.company.depositPct,
    depositDue: contractTotal ? Math.round(contractTotal * db.company.depositPct / 100) : 0,
    invoiced: invoicedTotal, received: sum(receipts, (r) => r.amount), balance: sum(invoices, (i) => i.balance),
    toInvoice: Math.max(0, contractTotal - invoicedTotal),
  };

  // warranty
  const own = warrantyFor(db, job);
  const parent = job.parentSeq != null ? db.jobBySeq.get(job.parentSeq) : null;
  const warranty = {
    own: warrantyModel(db, own, today),
    claimOf: parent ? { seq: parent.seq, ref: jobRef(db, parent), title: parent.title, route: jobRoute(parent.seq, 'warranty', db), warranty: warrantyModel(db, db.warrantyById.get(job.warrantyId), today) } : null,
    claims: db.jobs.filter((j) => j.parentSeq === seq && has(db.enquiryBySeq.get(j.seq).receivedAt, today))
      .map((j) => ({ seq: j.seq, ref: jobRef(db, j), title: j.title, receivedOn: db.enquiryBySeq.get(j.seq).receivedAt.slice(0, 10), stage: jobStage(db, j, today), route: jobRoute(j.seq, null, db) })),
  };

  // documents — TODO(data): no document store; one entry per record that would have a PDF.
  const documents = [
    ...versions.filter((v) => v.issuedOn).map((v) => ({ n: `${v.no.replace(' ', '-')}.pdf`, kind: 'Quote', on: v.issuedOn, module: 'quotes' })),
    ...inspections.filter((i) => i.completedOn).map((i) => ({ n: `${i.no}.pdf`, kind: `Inspection report · ${i.files} photo${i.files === 1 ? '' : 's'}`, on: i.completedOn, module: 'inspections' })),
    ...invoices.map((i) => ({ n: `${i.no}.pdf`, kind: `${i.kind} invoice`, on: i.issuedOn, module: 'invoices' })),
    ...(completion && completion.signedOff ? [{ n: `Completion-${jobRef(db, job)}.pdf`, kind: 'Completion certificate', on: completion.signedOffOn || completion.on, module: 'site-jobs' }] : []),
    ...(warranty.own ? [{ n: `${warranty.own.no}.pdf`, kind: 'Warranty certificate', on: warranty.own.startOn, module: 'site-jobs' }] : []),
  ].sort((a, b) => (a.on < b.on ? 1 : -1));

  const timeline = jobTimeline(db, job, today);
  const dates = stageDates(db, job, today);
  const lp = latestProgress(job, today);

  return {
    seq, ref: jobRef(db, job), title: job.title, stage, stageLabel: STAGE_LABEL[stage], status: jobStatus(db, job, today), type: customerTypeLabel(db, job),
    customer: { id: c.id, name: c.name, legalName: c.legalName, account: c.account, sage: c.sageAccount || '—' },
    rep: staff(db, job.repId), repId: job.repId,
    site: { ...job.site, line: siteAddress(job), full: [job.site.street, job.site.suburb, job.site.city, job.site.region].filter(Boolean).join(', ') },
    tracker: jobTracker(db, job, today), actions: jobActions(db, job, today),
    overview: {
      scope: scopeOf(db, job, e, versions),
      outcome: EXITS.includes(stage) ? { kind: stage, label: STAGE_LABEL[stage], on: job.exit.on, reason: job.exit.reason || '', by: job.exit.byId ? staff(db, job.exit.byId) : 'Not recorded' } : null,
      source: e.source, receivedAt: e.receivedAt, warrantyRequested: !!e.warrantyRequested,
      contact: contact ? { id: contact.id, name: contact.name, role: contact.role, phone: contact.phone, email: contact.email } : null,
      otherContacts: db.contacts.filter((x) => x.customerId === c.id && (!contact || x.id !== contact.id)).map((x) => ({ id: x.id, name: x.name, role: x.role, phone: x.phone, email: x.email })),
      // Only dates the tracker doesn't show.
      dates: [
        ['Planned start', booking && booking.start],
        ['Planned end', booking && booking.end],
        ['Quote expires', counting && ['Sent', 'Expired'].includes(counting.status) ? counting.validUntil : null],
        ['Warranty ends', warranty.own ? warranty.own.endOn : warranty.claimOf && warranty.claimOf.warranty ? warranty.claimOf.warranty.endOn : null],
      ].filter(([, d]) => d),
      value: counting ? { version: counting.no, status: counting.status, net: counting.net, vat: counting.vat, total: counting.total } : null,
      delivery: { status: deliveryStatus(db, job, today), pct: currentProgress(job, today), latest: lp ? { on: lp.on, note: lp.note, by: staff(db, lp.byId) } : null },
    },
    quote: q ? { no: quoteNo(seq), versions, countingV: counting ? counting.v : null } : null,
    inspections, booking, progress, completion, builds,
    dispatches, labour, costing,
    invoices, receipts, money,
    warranty, documents,
    activity: timeline.map((t) => ({ at: t.at, dateOnly: t.dateOnly, who: t.who, text: t.text, kind: t.kind })),
    lastUpdate: timeline.length ? timeline[0].at : e.receivedAt,
  };
};
