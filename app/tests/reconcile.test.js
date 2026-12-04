// Reconciliation: the same figure must be the same on every screen. Each check reads the
// view functions the screens themselves render (data/views.js), not the raw dataset.
//
//   cd app && node --test tests/reconcile.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../data/views.js';
import {
  db, TODAY, jobRef, jobStage, openEnquiryCount, invoiceTotal, invoiceAllocated, invoiceBalance,
  invoiceStatus, stockOnHand, isLowStock, daysBetween, formatMoney,
} from '../data/index.js';

const byRef = (rows, key = 'ref') => new Map(rows.map((r) => [r[key], r]));
const refOf = (seq) => jobRef(db, db.jobBySeq.get(seq));

test('1. open enquiry count is the same on the dashboard sidebar badge and the Open Enquiries list', () => {
  const badge = V.navBadges().enquiries;               // shown in the sidebar on every screen, the dashboard included
  const rows = V.enquiryRows();
  const openTab = rows.filter((r) => r.isOpen).length; // the Open tab's count and list
  assert.equal(badge, openTab);
  assert.equal(badge, openEnquiryCount(db, TODAY));
  // Every open row really is in enquiry, inspection or quote.
  for (const r of rows.filter((x) => x.isOpen)) assert.ok(['enquiry', 'inspection', 'quote'].includes(jobStage(db, db.jobBySeq.get(r.seq), TODAY)), r.ref);
});

test('2. debtors balance = invoice total − allocated receipts, and paid invoices are not in Debtors', () => {
  const debtors = V.debtorRows();
  for (const d of debtors) {
    const inv = db.invoiceByNo.get(d.invoice);
    assert.equal(d.balance, invoiceTotal(db, inv) - invoiceAllocated(db, inv, TODAY), d.invoice);
    assert.ok(d.balance > 0, `${d.invoice} has no balance`);
    assert.notEqual(invoiceStatus(db, inv, TODAY), 'Paid', d.invoice);
  }
  // …and every invoice with a balance is listed.
  const listed = new Set(debtors.map((d) => d.invoice));
  for (const inv of db.invoices.filter((i) => i.issuedOn <= TODAY && invoiceBalance(db, i, TODAY) > 0)) assert.ok(listed.has(inv.no), inv.no);
  // The Invoices screen agrees on each row.
  const invRows = byRef(V.invoiceRows());
  for (const d of debtors) assert.equal(invRows.get(d.invoice).balance, d.balance, d.invoice);
});

test('3. outstanding and overdue totals match on Invoices and Debtors', () => {
  const inv = V.invoiceTotals(), deb = V.debtorTotals(), rows = V.debtorRows();
  assert.equal(inv.outstanding, deb.outstanding);
  assert.equal(inv.overdue, deb.overdue);
  assert.equal(deb.outstanding, rows.reduce((s, r) => s + r.balance, 0));
  assert.equal(deb.overdue, rows.filter((r) => r.aging !== 'Current').reduce((s, r) => s + r.balance, 0));
  assert.equal(inv.outstanding, V.invoiceRows().reduce((s, r) => s + Math.max(0, r.balance), 0));
  assert.equal(formatMoney(inv.outstanding), formatMoney(deb.outstanding));
});

test('4. aging buckets are correct against TODAY', () => {
  const expected = (dueOn) => {
    const late = daysBetween(dueOn, TODAY);
    return late <= 0 ? 'Current' : late <= 30 ? '1-30 days' : late <= 60 ? '31-60 days' : late <= 90 ? '61-90 days' : '90+ days';
  };
  const rows = V.debtorRows();
  assert.ok(rows.length > 0);
  for (const r of rows) assert.equal(r.aging, expected(db.invoiceByNo.get(r.invoice).dueOn), r.invoice);
});

test('5. every job shows the same ID, progress, dates and location on every screen', () => {
  const projects = byRef(V.projectRows(), 'seq');
  const bookings = byRef(V.bookingRows(), 'seq');
  const enquiries = byRef(V.enquiryRows(), 'seq');
  const seen = [];
  const check = (seq, ref, where) => { assert.equal(ref, refOf(seq), `${where} ${seq}`); seen.push(where); };
  for (const c of V.projectCards()) {
    check(c.seq, c.ref, 'dashboard card');
    const p = projects.get(c.seq), b = bookings.get(c.seq);
    assert.equal(c.progress, p.progress, `progress ${c.ref}`);
    assert.equal(c.progress, b.complete, `booking progress ${c.ref}`);
    assert.equal(c.due, p.end.slice(0, 6), `due ${c.ref}`);
    assert.equal(c.addr, b.address, `address ${c.ref}`);
  }
  for (const b of V.bookingsThisWeek()) { check(b.seq, projects.get(b.seq).id, 'bookings this week'); assert.equal(b.addr, bookings.get(b.seq).address); }
  for (const r of V.recentSales()) { check(r.seq, r.ref, 'recent sales'); assert.equal(r.status, enquiries.get(r.seq).status, r.ref); }
  for (const p of projects.values()) {
    check(p.seq, p.id, 'projects');
    assert.equal(p.area, enquiries.get(p.seq).area, `area ${p.id}`);
    const b = bookings.get(p.seq);
    if (b) { check(b.seq, b.id, 'bookings'); assert.equal(b.start, p.start, `start ${p.id}`); assert.equal(b.complete, p.progress, `progress ${p.id}`); }
  }
  for (const r of enquiries.values()) check(r.seq, r.ref, 'enquiries');
  for (const r of [...V.factoryPendingRows(), ...V.factoryBuildRows()]) check(r.seq, r.ref, 'factory');
  for (const r of V.debtorRows()) check(r.seq, r.enquiry, 'debtors');
  for (const r of V.closedRows()) check(r.seq, r.ref, 'closed');
  for (const r of V.dispatchRows()) assert.ok(r.project.startsWith(refOf(r.seq)), r.ref);
  const d = V.enquiryDetail(V.defaultDetailSeq());
  check(d.seq, d.ref, 'enquiry detail');
  assert.equal(d.status, enquiries.get(d.seq).status);
  assert.ok(seen.length > 60);
});

test('6. project and job counts match across Dashboard, Projects and Factory', () => {
  const projects = V.projectRows();
  const current = projects.filter((p) => p.status === 'Current');
  const cards = V.projectCards();
  assert.equal(cards.length, Math.min(6, current.length), 'dashboard shows the first six current projects');
  assert.equal(V.deliveryJobs().length, current.length, 'dashboard and Projects agree on current jobs');
  const currentSeqs = new Set(current.map((p) => p.seq));
  for (const c of cards) assert.ok(currentSeqs.has(c.seq), c.ref);
  for (const b of V.bookingsThisWeek()) assert.ok(currentSeqs.has(b.seq));
  // Factory: every job it lists is a live project (Current or Pending), and its counts agree.
  const live = new Set(projects.filter((p) => p.status === 'Current' || p.status === 'Pending').map((p) => p.seq));
  for (const r of V.factoryPendingRows()) assert.ok(live.has(r.seq), r.ref);
  for (const r of V.factoryCurrentRows()) assert.ok(live.has(r.seq), r.ref);
  const fd = V.factoryDashboard();
  assert.equal(fd.pending, V.factoryPendingRows().length);
  assert.equal(fd.pipeline[0].ct, V.factoryPendingRows().length);
  assert.equal(V.navBadges().factory, V.factoryNotInvoicedRows().length);
  assert.equal(V.factoryBuildRows().filter((b) => !b.complete).length, V.factoryCurrentRows().length);
});

test('7. stock on hand matches in Products, Stock Control and Low Stock', () => {
  const products = byRef(V.productRows(), 'code');
  for (const p of db.products.filter((x) => x.type === 'Physical')) assert.equal(products.get(p.code).stock, stockOnHand(db, p.code, TODAY), p.code);
  // Stock Control movements add up to the same figure.
  const moves = V.movementRows();
  for (const p of products.values()) {
    if (p.type !== 'Physical') continue;
    const total = moves.filter((m) => m.item.startsWith(p.code + ' ')).reduce((s, m) => s + Number(m.qty), 0);
    assert.equal(total, p.stock, p.code);
  }
  const sd = V.stockDashboard();
  const lowInProducts = [...products.values()].filter((p) => p.low).map((p) => p.code).sort();
  assert.deepEqual(sd.low.map((l) => l.code).sort(), lowInProducts);
  for (const l of sd.low) {
    assert.equal(l.current, products.get(l.code).stock, l.code);
    assert.ok(isLowStock(db, db.productByCode.get(l.code), TODAY));
  }
});

test('8. no invoice belongs to a lost or cancelled job', () => {
  for (const inv of db.invoices) assert.ok(!['lost', 'cancelled'].includes(jobStage(db, db.jobBySeq.get(inv.seq), TODAY)), inv.no);
  for (const r of V.invoiceRows()) assert.ok(!['lost', 'cancelled'].includes(jobStage(db, db.jobBySeq.get(r.seq), TODAY)), r.ref);
});

test('9. every Sage row links to an existing invoice', () => {
  const rows = V.sageRows();
  assert.ok(rows.length > 0);
  for (const s of rows) {
    const inv = db.invoiceByNo.get(s.linked);
    assert.ok(inv, s.linked);
    assert.equal(s.total, invoiceTotal(db, inv), s.linked);
  }
  assert.equal(rows.length, V.invoiceRows().length);
});

test('10. enquiry timelines never have events before the enquiry was created', () => {
  for (const j of db.jobs) {
    const created = db.enquiryBySeq.get(j.seq).receivedAt;
    for (const e of V.jobTimeline(db, j)) assert.ok(e.at >= created.slice(0, 10), `${refOf(j.seq)}: "${e.text}" on ${e.at} before ${created}`);
    for (const e of db.enquiryBySeq.get(j.seq).events) assert.ok(e.at >= created, `${refOf(j.seq)} event ${e.at}`);
  }
  // The detail screen's own timeline too.
  const d = V.enquiryDetail(V.defaultDetailSeq());
  assert.ok(d.timeline.length > 0);
});

test('11. quarterly and annual targets are exactly the sum of their stored monthly targets', () => {
  for (const t of db.salesTargets) assert.deepEqual(Object.keys(t.period).sort(), ['month', 'year'], `${t.id} is stored monthly`);
  const rows = V.targetRows();
  const monthly = new Map(rows.filter((r) => !r.derived).map((r) => [r.id, r]));
  const derived = rows.filter((r) => r.derived);
  assert.ok(derived.length > 0);
  for (const r of derived) {
    const months = r.monthIds.map((id) => monthly.get(id));
    for (const k of ['salesTarget', 'quoteTarget', 'actualSales', 'actualQuotes']) assert.equal(r[k], months.reduce((s, m) => s + m[k], 0), `${r.id} ${r.rep} ${k}`);
    assert.ok(months.every((m) => m.rep === r.rep && m.status !== 'Draft'), r.id);
  }
});

test('12. My tasks counts match the underlying records', () => {
  const T = Object.fromEntries(V.myTasks().map((g) => [g.key, g.rows]));
  const weekAgo = '2026-04-29', soon = '2026-05-13';
  const live = db.jobs.filter((j) => db.enquiryBySeq.get(j.seq).receivedAt.slice(0, 10) <= TODAY);
  // Enquiries: open, latest timeline event older than 7 days.
  const followUp = live.filter((j) => ['enquiry', 'inspection', 'quote'].includes(jobStage(db, j, TODAY)) && V.jobTimeline(db, j)[0].at.slice(0, 10) < weekAgo);
  assert.deepEqual(T['follow-up'].map((r) => r.ref).sort(), followUp.map((j) => jobRef(db, j)).sort());
  // Quotes: sent and valid until today … today + 7.
  const expiring = V.quoteRows().filter((q) => q.status === 'Sent' && q.expiresOn >= TODAY && q.expiresOn <= soon);
  assert.equal(T.expiring.length, expiring.length);
  // Inspections in draft.
  assert.equal(T.inspections.length, db.inspections.filter((i) => i.status === 'Draft' && i.scheduledOn <= TODAY).length);
  // Completed, not signed off.
  assert.deepEqual(T['sign-off'].map((r) => r.ref), live.filter((j) => j.completion && j.completion.on <= TODAY && !j.completion.customerSignOff).map((j) => jobRef(db, j)));
  // Ready to invoice = completed stage (no final invoice yet) AND signed off by the customer.
  assert.deepEqual(T['to-invoice'].map((r) => r.ref).sort(), live.filter((j) => jobStage(db, j, TODAY) === 'completed' && j.completion.customerSignOff).map((j) => jobRef(db, j)).sort());
  // Overdue invoices: the same set Debtors and Invoices count as overdue.
  const overdueNos = V.debtorRows().filter((d) => d.aging !== 'Current').map((d) => d.invoice).sort();
  assert.deepEqual(T.overdue.map((r) => r.ref).sort(), overdueNos);
  assert.equal(T.overdue.length, V.invoiceRows().filter((r) => r.status === 'Overdue').length);
  // Sync errors: the same count the Invoices banner shows.
  assert.equal(T['sync-errors'].length, V.syncIssueCounts().errors);
  // A job awaiting sign-off is never also "ready to invoice".
  const toInv = new Set(T['to-invoice'].map((r) => r.ref));
  for (const r of T['sign-off']) assert.ok(!toInv.has(r.ref), `${r.ref} is in both sign-off and to-invoice`);
  // The bell's total is the sum of the groups.
  assert.equal(V.taskCount(), Object.values(T).reduce((s, r) => s + r.length, 0));
  // Every row points at a route that exists.
  for (const rows of Object.values(T)) for (const r of rows) assert.ok(r.route, r.ref);
});
