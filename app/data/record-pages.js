// Record pages, Phase 3 Step 2: Customer, Invoice and Product. Everything is worked out from
// the dataset as at TODAY with the same helpers the lists use, so a figure on a record page is
// the figure on its list. Money in cents. The screens decide what a role may see.
import { TODAY } from './config.js';
import { db as DB } from './index.js';
import { sum } from './money.js';
import { quoteNo, quoteVersionNo, warrantyNo } from './ids.js';
import { daysBetween, addDays } from './helpers/dates.js';
import { jobRef, jobStage, siteAddress, jobValue } from './helpers/jobs.js';
import { countingVersion, versionStatus, lineUnitPrice, lineTotal, versionValue, latestIssued } from './helpers/quotes.js';
import {
  invoiceNet, invoiceVat, invoiceTotal, invoiceBalance, invoiceStatus, agingBucket, allocationsTo, isOverdue, AGING_BUCKETS,
} from './helpers/invoices.js';
import { openQuotes } from './helpers/sales.js';
import { warrantyEnd, nextMaintenance, warrantyStatus } from './helpers/warranties.js';
import { stockOnHand, isLowStock } from './helpers/stock.js';
import { priceOn } from './helpers/catalogue.js';
import { fmtDate, jobTimeline, jobStatus, jobRoute, quoteRows } from './views.js';
import { stageLabel } from './job-page.js';

const has = (iso, today) => !!iso && iso.slice(0, 10) <= today;
const staff = (db, id) => (id && db.staffById.get(id) ? db.staffById.get(id).name : '—');
const P4 = 'Coming in Phase 4';
const act = (id, label, icon, perm, flow, reason, danger) => ({ id, label, icon, perm, flow: flow || null, disabled: flow ? null : reason || P4, danger: !!danger });

export const customerRoute = (id, tab) => `customers/${id}${tab ? '/' + tab : ''}`;
export const invoiceRoute = (no) => `invoices/${no}`;
export const productRoute = (code, tab) => `products/${code}${tab ? '/' + tab : ''}`;
export const KIND_LABEL = { homeowner: 'Homeowner', business: 'Business', 'body-corporate': 'Body corporate', school: 'School' };

// ---------- invoice ----------
/** The actions an invoice offers in its status, in order (the first working one is primary). */
export const invoiceActions = (db, inv, today = TODAY) => {
  const status = invoiceStatus(db, inv, today);
  const out = [];
  if (status === 'Overdue') out.push(act('send-reminder', 'Send reminder', 'mail', 'debt.remind', 'reminder'));
  if (status !== 'Paid') out.push(act('record-receipt', 'Record receipt', 'credit-card', 'receipt.record', 'receipt'), act('send-invoice', 'Send invoice', 'send', 'invoice.send', 'invoiceSend'));
  if (inv.sage && inv.sage.status === 'Error') out.push(act('retry-sync', 'Retry accounting sync', 'refresh', 'sync.accounting'));
  out.push(act('credit-note', 'Raise credit note', 'file-text', 'invoice.void'));
  return out;
};

export const invoicePage = (no, db = DB, today = TODAY) => {
  const inv = db.invoiceByNo.get(no);
  if (!inv || inv.issuedOn > today) return null;
  const job = db.jobBySeq.get(inv.seq), c = db.customerById.get(job.customerId);
  const contact = db.contactById.get(job.contactId) || db.contacts.find((x) => x.customerId === c.id && x.primary) || null;
  const total = invoiceTotal(db, inv), balance = invoiceBalance(db, inv, today), status = invoiceStatus(db, inv, today);
  const receipts = allocationsTo(db, inv, today).map((a) => ({ id: a.receipt.id, on: a.receipt.receivedOn, reference: a.receipt.reference, bank: a.receipt.bank, amount: a.amount, receiptTotal: a.receipt.amount }))
    .sort((a, b) => (a.on < b.on ? 1 : -1));
  const late = balance > 0 ? daysBetween(inv.dueOn, today) : 0;
  const notes = db.debtorNotes.filter((n) => n.invoice === no && has(n.at, today));
  const activity = [
    { at: inv.issuedOn + 'T00:00', dateOnly: true, who: 'System', text: `${inv.kind} invoice issued — ${fmtMoneyLocal(total)}` },
    ...(inv.sends || []).map((s) => ({ at: s.at, who: staff(db, s.byId), text: `Sent to ${s.to}` })),
    ...receipts.map((r) => ({ at: r.on + 'T00:00', dateOnly: true, who: 'System', text: `Payment ${r.id} received — ${fmtMoneyLocal(r.amount)} (${r.reference})`, money: true })),
    ...notes.map((n) => ({ at: n.at, who: staff(db, n.byId), text: `${n.method}: ${n.note}` })),
    ...(inv.sage && inv.sage.syncedAt ? [{ at: inv.sage.syncedAt, who: 'Accounting', text: inv.sage.status === 'Error' ? `Sync failed — ${inv.sage.error}` : `Synced to Sage as ${inv.sage.ref}` }] : []),
  ].filter((e) => has(e.at, today)).sort((a, b) => (a.at < b.at ? 1 : -1));
  return {
    no, kind: inv.kind, status, issuedOn: inv.issuedOn, dueOn: inv.dueOn,
    customer: { id: c.id, name: c.name, legalName: c.legalName, account: c.account, termsDays: c.termsDays, sage: c.sageAccount, billing: c.billing },
    contact: contact ? { name: contact.name, email: contact.email, phone: contact.phone } : null,
    job: { seq: job.seq, ref: jobRef(db, job), title: job.title, site: siteAddress(job), route: jobRoute(job.seq, 'invoices', db), stage: jobStage(db, job, today) },
    lines: inv.lines.map((l) => ({ d: l.description, amount: l.amount })),
    net: invoiceNet(inv), vat: invoiceVat(db, inv), vatPct: db.company.vatRatePct, total,
    paid: total - balance, balance, receipts,
    aging: balance > 0 ? agingBucket(inv, today) : null, daysLate: late > 0 ? late : 0, overdue: isOverdue(db, inv, today),
    sync: inv.sage ? { status: inv.sage.status, ref: inv.sage.ref, syncedAt: inv.sage.syncedAt, error: inv.sage.error || null } : null,
    sends: (inv.sends || []).length,
    siblings: (db.invoicesBySeq.get(inv.seq) || []).filter((x) => x.no !== no && has(x.issuedOn, today)).map((x) => ({ no: x.no, kind: x.kind, total: invoiceTotal(db, x), status: invoiceStatus(db, x, today) })),
    actions: invoiceActions(db, inv, today), activity,
  };
};
// money for activity text (the page formats its own figures)
const fmtMoneyLocal = (cents) => 'R ' + Math.round(cents / 100).toLocaleString('en-ZA').replace(/,/g, ' ');

// ---------- customer ----------
export const customerActions = () => [
  act('log-interaction', 'Log call or note', 'phone', 'customer.contact', 'customerNote'),
  act('new-enquiry', 'New enquiry', 'plus', 'warranty.claim'),
  act('add-contact', 'Add contact', 'user', 'customer.contact'),
  act('send-statement', 'Send statement', 'send', 'debt.remind'),
  act('edit-customer', 'Edit details', 'pencil', 'customer.contact'),
];

export const customerPage = (id, db = DB, today = TODAY) => {
  const c = db.customerById.get(id);
  if (!c) return null;
  const jobsAll = (db.jobsByCustomer.get(id) || []).filter((j) => has(db.enquiryBySeq.get(j.seq).receivedAt, today));
  const seqs = new Set(jobsAll.map((j) => j.seq));
  const invs = db.invoices.filter((i) => seqs.has(i.seq) && has(i.issuedOn, today));
  const open = invs.filter((i) => invoiceBalance(db, i, today) > 0);
  const overdueInvs = open.filter((i) => isOverdue(db, i, today));
  const receipts = db.receipts.filter((r) => r.customerId === id && has(r.receivedOn, today));
  // Average days to pay: fully paid invoices, from issue to the payment that cleared them.
  const paidDays = invs.filter((i) => invoiceBalance(db, i, today) <= 0).map((i) => {
    const last = allocationsTo(db, i, today).map((a) => a.receipt.receivedOn).sort().slice(-1)[0];
    return last ? Math.max(0, daysBetween(i.issuedOn, last)) : null;
  }).filter((d) => d != null);
  const oq = openQuotes(db, today).filter((q) => seqs.has(q.seq));
  const quotes = quoteRows(db, today).filter((r) => seqs.has(r.seq)).map((r) => ({ ...r, route: jobRoute(r.seq, 'quote', db) }));
  const primary = db.contacts.find((x) => x.customerId === id && x.primary) || db.contacts.find((x) => x.customerId === id) || null;

  // statement: invoices (debits) and receipts (credits), oldest first, with a running balance
  const entries = [
    ...invs.map((i) => ({ on: i.issuedOn, ref: i.no, text: `${i.kind} invoice · ${jobRef(db, db.jobBySeq.get(i.seq))}`, debit: invoiceTotal(db, i), credit: 0, route: invoiceRoute(i.no) })),
    ...receipts.map((r) => ({ on: r.receivedOn, ref: r.id, text: `Payment · ${r.reference}`, debit: 0, credit: r.amount, route: r.allocations[0] ? invoiceRoute(r.allocations[0].invoice) : null })),
  ].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : b.debit - a.debit));
  let run = 0;
  const statement = entries.map((e) => ({ ...e, balance: (run += e.debit - e.credit) }));
  const aging = Object.fromEntries(AGING_BUCKETS.map((b) => [b, 0]));
  for (const i of open) aging[agingBucket(i, today)] += invoiceBalance(db, i, today);

  const warranties = db.warranties.filter((w) => seqs.has(w.seq)).map((w) => ({
    id: w.id, no: w.id || warrantyNo(w.seq), seq: w.seq, jobRef: jobRef(db, db.jobBySeq.get(w.seq)), product: w.product, years: w.years,
    startOn: w.startOn, endOn: warrantyEnd(w), nextOn: nextMaintenance(w), status: warrantyStatus(w, today), route: jobRoute(w.seq, 'warranty', db),
    claims: jobsAll.filter((j) => j.parentSeq === w.seq).map((j) => ({ ref: jobRef(db, j), route: jobRoute(j.seq, null, db), stage: jobStage(db, j, today) })),
  }));

  const activity = [
    ...jobsAll.flatMap((j) => jobTimeline(db, j, today).map((t) => ({ ...t, job: jobRef(db, j), route: jobRoute(j.seq, 'activity', db) }))),
    ...db.debtorNotes.filter((n) => has(n.at, today) && invs.some((i) => i.no === n.invoice)).map((n) => ({ at: n.at, who: staff(db, n.byId), text: `${n.method} about ${n.invoice}: ${n.note}`, kind: 'money', job: null })),
    ...(c.notes || []).map((n) => ({ at: n.at, who: staff(db, n.byId), text: `${n.method}: ${n.text}`, kind: 'customer', job: null })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  const sync = invs.filter((i) => i.sage && i.sage.status === 'Error');
  return {
    id, name: c.name, legalName: c.legalName, kind: c.kind, kindLabel: KIND_LABEL[c.kind] || c.kind, account: c.account, termsDays: c.termsDays,
    status: c.active ? 'Active' : 'Dormant', sage: c.sageAccount || null, accounting: db.company.accounting,
    syncErrors: sync.map((i) => ({ no: i.no, error: i.sage.error })),
    billing: c.billing, billingLine: [c.billing.street, c.billing.suburb, c.billing.city, c.billing.region].filter(Boolean).join(', '),
    primaryContact: primary ? { name: primary.name, role: primary.role, phone: primary.phone, email: primary.email } : null,
    balance: sum(open, (i) => invoiceBalance(db, i, today)),
    overdue: sum(overdueInvs, (i) => invoiceBalance(db, i, today)), overdueCount: overdueInvs.length,
    figures: {
      lifetimeValue: sum(invs, (i) => invoiceTotal(db, i)),
      openQuotes: oq.length, openQuotesValue: sum(oq, (q) => versionValue(db, latestIssued(q, today))),
      outstanding: sum(open, (i) => invoiceBalance(db, i, today)),
      avgDaysToPay: paidDays.length ? Math.round(sum(paidDays, (d) => d) / paidDays.length) : null, paidCount: paidDays.length,
    },
    jobs: [...jobsAll].sort((a, b) => b.seq - a.seq).map((j) => ({
      seq: j.seq, ref: jobRef(db, j), title: j.title, site: siteAddress(j), stage: jobStage(db, j, today), status: jobStatus(db, j, today),
      receivedOn: db.enquiryBySeq.get(j.seq).receivedAt.slice(0, 10), value: jobValue(db, j, today), rep: staff(db, j.repId), route: jobRoute(j.seq, null, db),
    })),
    sites: [...new Set(jobsAll.map((j) => siteAddress(j)))],
    quotes,
    invoices: invs.sort((a, b) => (a.issuedOn < b.issuedOn ? 1 : -1)).map((i) => ({
      no: i.no, job: jobRef(db, db.jobBySeq.get(i.seq)), kind: i.kind, issuedOn: i.issuedOn, dueOn: i.dueOn, total: invoiceTotal(db, i),
      paid: invoiceTotal(db, i) - invoiceBalance(db, i, today), balance: invoiceBalance(db, i, today), status: invoiceStatus(db, i, today),
      aging: invoiceBalance(db, i, today) > 0 ? agingBucket(i, today) : '—', route: invoiceRoute(i.no),
    })),
    statement, aging,
    contacts: db.contacts.filter((x) => x.customerId === id).map((x) => ({ id: x.id, name: x.name, role: x.role, email: x.email, phone: x.phone, primary: !!x.primary, lastContactedOn: x.lastContactedOn })),
    warranties, activity,
    actions: customerActions(),
  };
};

// ---------- product ----------
export const productActions = () => [
  act('change-price', 'Change price', 'pencil', 'price.change', 'price'),
  act('edit-product', 'Edit details', 'pencil', 'sync.products'),
  act('adjust-stock', 'Adjust stock', 'boxes', 'stock.adjust'),
  act('resync-product', 'Re-sync with accounting', 'refresh', 'sync.products'),
];

export const productPage = (code, db = DB, today = TODAY) => {
  const p = db.productByCode.get(code);
  if (!p) return null;
  const now = priceOn(p, today);
  // price history: the current price (from the end of the latest earlier one), then earlier ones
  const hist = [...(p.priceHistory || [])].sort((a, b) => (a.from < b.from ? 1 : -1));
  const scheduled = hist.length && hist[0].until > today ? { from: hist[0].until, price: p.price, cost: p.cost } : null;
  const priceRows = [
    ...(scheduled ? [{ from: scheduled.from, until: null, price: p.price, cost: p.cost, current: false, upcoming: true }] : []),
    ...(scheduled ? [] : [{ from: hist.length ? hist[0].until : null, until: null, price: p.price, cost: p.cost, current: true }]),
    ...hist.map((h) => ({ from: h.from, until: h.until, price: h.price, cost: h.cost, current: h.from <= today && today < h.until })),
  ].map((r) => ({ ...r, margin: r.price - r.cost, marginPct: r.price ? Math.round((r.price - r.cost) / r.price * 1000) / 10 : 0 }));

  const physical = p.type === 'Physical';
  const moves = (db.movementsByProduct.get(code) || []).filter((m) => has(m.at, today)).sort((a, b) => (a.at < b.at ? 1 : -1));
  const stores = physical ? db.stores.map((s) => ({ id: s.id, name: s.name, kind: s.kind, onHand: stockOnHand(db, code, today, s.id) }))
    .filter((s) => s.onHand !== 0 || moves.some((m) => m.storeId === s.id)).map((s) => ({ ...s, value: s.onHand * now.cost })) : [];
  const onHand = physical ? stockOnHand(db, code, today) : null;

  const inKits = db.products.filter((k) => (k.kit || []).some((x) => x.productCode === code)).map((k) => ({ code: k.code, d: k.description, qty: k.kit.find((x) => x.productCode === code).qty, route: productRoute(k.code) }));
  const components = (p.kit || []).map((x) => { const q = db.productByCode.get(x.productCode); return { code: q.code, d: q.description, qty: x.qty, unit: q.unit, route: productRoute(q.code) }; });

  // quotes that used it: the version that counts on each quote (else the latest), newest first
  const quoteUses = db.quotes.map((q) => {
    const v = countingVersion(q, today) || q.versions.filter((x) => !x.issuedOn || x.issuedOn <= today).slice(-1)[0];
    const l = v && v.lines.find((x) => x.productCode === code);
    if (!l || !has(db.enquiryBySeq.get(q.seq).receivedAt, today)) return null;
    const j = db.jobBySeq.get(q.seq);
    return { no: quoteVersionNo(q.seq, v.v), seq: q.seq, job: jobRef(db, j), customer: db.customerById.get(j.customerId).name, status: versionStatus(q, v, today), issuedOn: v.issuedOn, qty: l.qty, price: lineUnitPrice(db, l, v), total: lineTotal(db, l, v), route: jobRoute(q.seq, 'quote', db) };
  }).filter(Boolean).sort((a, b) => ((a.issuedOn || '9') < (b.issuedOn || '9') ? 1 : -1));
  const bySeq = new Map();
  for (const m of moves.filter((x) => x.seq != null && (x.kind === 'Dispatch' || x.kind === 'Return'))) {
    const r = bySeq.get(m.seq) || { seq: m.seq, qty: 0, last: m.at.slice(0, 10) };
    r.qty += -m.qty; if (m.at.slice(0, 10) > r.last) r.last = m.at.slice(0, 10); bySeq.set(m.seq, r);
  }
  const jobUses = [...bySeq.values()].sort((a, b) => (a.last < b.last ? 1 : -1)).map((r) => { const j = db.jobBySeq.get(r.seq); return { ...r, ref: jobRef(db, j), title: j.title, stage: jobStage(db, j, today), route: jobRoute(r.seq, 'costs', db) }; });

  const supplier = p.supplierId ? db.supplierById.get(p.supplierId) : null;
  return {
    code, description: p.description, category: p.category, type: p.type, unit: p.unit, physical,
    supplier: supplier ? supplier.name : null, current: p.current, public: p.public, depositRequired: p.depositRequired, minQty: p.minQty, reorderLevel: p.reorderLevel,
    component: !!p.component, variants: (p.variants || []).map((v) => ({ id: v.id, label: v.label })),
    sage: p.sage ? { item: p.sage.item, account: p.sage.salesAccount, status: p.sage.status, syncedAt: p.sage.syncedAt, error: p.sage.error || null } : null,
    price: now.price, cost: now.cost, margin: now.price - now.cost, marginPct: now.price ? Math.round((now.price - now.cost) / now.price * 1000) / 10 : 0,
    belowCost: now.price < now.cost, scheduled, priceRows,
    onHand, low: isLowStock(db, p, today), stockValue: physical ? onHand * now.cost : null, stores,
    movements: moves.map((m) => ({ id: m.id, at: m.at, kind: m.kind, qty: m.qty, store: (db.storeById.get(m.storeId) || {}).name || m.storeId, doc: m.docRef || '—', reason: m.reason || null, by: staff(db, m.staffId), job: m.seq != null ? { ref: jobRef(db, db.jobBySeq.get(m.seq)), route: jobRoute(m.seq, 'costs', db) } : null })),
    inKits, components, quoteUses, jobUses,
    actions: productActions(),
  };
};

/** The day a price change takes effect: tomorrow, so nothing already quoted or invoiced moves. */
export const priceChangeDay = (today = TODAY) => addDays(today, 1);
export { fmtDate, stageLabel, quoteNo };
