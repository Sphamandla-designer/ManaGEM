// The Customer, Invoice and Product pages (Phase 3, Step 2): figures, actions, changes, links.
//
//   cd app && node --test tests/record-pages.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as V from '../data/views.js';
import * as dataset from '../data/dataset.js';
import { db, TODAY, makeDb } from '../data/index.js';
import { customerPage, invoicePage, productPage, invoiceActions, customerActions, productActions, priceChangeDay } from '../data/record-pages.js';
import { applyChange, checkChange } from '../data/changes.js';
import { openQuotes } from '../data/helpers/sales.js';
import { priceOn } from '../data/helpers/catalogue.js';
import { ACTION_RULES, canRoute, canAct, ROLE_IDS, can, seesCost } from '../data/permissions.js';
import { recordRoute, listForRecord, recordCrumbs, resolveRoute } from '../src/routes.js';
import { searchAll, exactMatch } from '../data/search.js';

const fresh = () => makeDb(structuredClone(Object.fromEntries(Object.entries(dataset))));
const issued = db.invoices.filter((i) => i.issuedOn <= TODAY);
const sumOf = (xs, f) => xs.reduce((s, x) => s + f(x), 0);

test('customer figures match Customers, Invoices, Debtors, statements and the dashboard', () => {
  const pages = db.customers.map((c) => customerPage(c.id));
  const listed = new Map(V.customerRows().map((r) => [r.code, r]));
  const invoices = new Map(V.invoiceRows().map((r) => [r.ref, r]));
  const statements = new Map(V.statementRows({ from: '2020-01-01', to: TODAY }).map((s) => [s.customerId, s]));
  for (const c of pages) {
    const r = listed.get(c.id);
    assert.deepEqual([c.account, c.status, c.sage || '—', c.primaryContact ? c.primaryContact.name : '—'], [r.type, r.status, r.sage, r.contact], c.id);
    for (const i of c.invoices) {
      const x = invoices.get(i.no);
      assert.deepEqual([i.total, i.paid, i.balance, i.status], [x.total, x.paid, x.balance, x.status], i.no);
    }
    assert.equal(c.figures.outstanding, sumOf(V.debtorRows().filter((d) => d.customer === c.name), (d) => d.balance), `${c.id} outstanding vs Debtors`);
    assert.equal(c.balance, c.figures.outstanding);
    // the running statement ends on the statement list's closing balance
    const s = statements.get(c.id);
    assert.equal(c.statement.length ? c.statement[c.statement.length - 1].balance : 0, s ? s.balance : 0, `${c.id} statement`);
    assert.equal(sumOf(Object.values(c.aging), (v) => v), c.balance, `${c.id} aging adds up`);
    assert.ok(c.figures.avgDaysToPay === null || c.figures.avgDaysToPay >= 0);
  }
  // across all customers: the Invoices and Debtors KPIs, and the open quotes the dashboard counts
  const it = V.invoiceTotals(), dt = V.debtorTotals();
  assert.equal(sumOf(pages, (c) => c.figures.lifetimeValue), it.billed);
  assert.equal(sumOf(pages, (c) => c.figures.outstanding), dt.outstanding);
  assert.equal(sumOf(pages, (c) => c.overdue), dt.overdue);
  assert.equal(sumOf(pages, (c) => c.figures.openQuotes), openQuotes(db, TODAY).length);
  assert.equal(sumOf(pages, (c) => c.jobs.length), V.enquiryRows().length);
});

test('customer type is right for every customer (businesses are not homeowners)', () => {
  for (const c of db.customers) {
    const p = customerPage(c.id);
    assert.ok(['Homeowner', 'Business', 'Body corporate', 'School'].includes(p.kindLabel), c.id);
    if (/\b(Pty|Ltd|Holdings|Group|Trading|Co|Club|Lodge|Properties|Property|Estates|Build|Craft|School|Corporate)\b/.test(c.name)) assert.notEqual(c.kind, 'homeowner', c.name);
  }
});

test('invoice figures match the Invoices, Debtors and accounting-sync lists', () => {
  const invoices = new Map(V.invoiceRows().map((r) => [r.ref, r]));
  const debtors = new Map(V.debtorRows().map((r) => [r.invoice, r]));
  const sync = new Map(V.sageRows().map((r) => [r.linked, r]));
  for (const inv of issued) {
    const p = invoicePage(inv.no), r = invoices.get(inv.no);
    assert.deepEqual([p.total, p.paid, p.balance, p.status], [r.total, r.paid, r.balance, r.status], inv.no);
    assert.equal(p.net + p.vat, p.total);
    assert.equal(sumOf(p.lines, (l) => l.amount), p.net);
    assert.equal(sumOf(p.receipts, (x) => x.amount), p.paid, `${inv.no} receipts allocated`);
    const d = debtors.get(inv.no);
    if (p.balance > 0) assert.deepEqual([p.balance, p.aging], [d.balance, d.aging], inv.no); else assert.equal(d, undefined);
    const s = sync.get(inv.no);
    if (s) assert.deepEqual([p.sync.status, p.sync.error], [s.status, s.error], inv.no);
    assert.equal(p.overdue, p.status === 'Overdue');
    if (p.overdue) assert.ok(p.daysLate > 0);
  }
  assert.equal(invoicePage('INV-9999-01'), null);
});

test('invoice actions follow the status; credit notes and re-sync wait for Phase 4', () => {
  const ids = (no) => invoicePage(no).actions.map((a) => a.id);
  const by = (st) => issued.find((i) => invoicePage(i.no).status === st).no;
  assert.deepEqual(ids(by('Overdue')), ['send-reminder', 'record-receipt', 'send-invoice', 'credit-note']);
  assert.deepEqual(ids(by('Unpaid')).filter((x) => x !== 'retry-sync'), ['record-receipt', 'send-invoice', 'credit-note']);
  assert.deepEqual(ids(by('Paid')), ['credit-note']);
  const err = issued.find((i) => i.sage && i.sage.status === 'Error');
  assert.ok(ids(err.no).includes('retry-sync'));
  for (const inv of issued) for (const a of invoicePage(inv.no).actions) {
    assert.ok(ACTION_RULES[a.perm], a.perm);
    assert.ok(a.flow ? !a.disabled : a.disabled === 'Coming in Phase 4', `${inv.no} ${a.id}: an enabled action must do something`);
  }
  for (const a of [...customerActions(), ...productActions()]) { assert.ok(ACTION_RULES[a.perm], a.perm); assert.ok(a.flow ? !a.disabled : !!a.disabled, a.id); }
});

test('product figures match the Products, kits and stock lists', () => {
  const listed = new Map(V.productRows().map((r) => [r.code, r]));
  const moves = V.movementRows();
  for (const p0 of db.products) {
    const p = productPage(p0.code), r = listed.get(p0.code);
    assert.equal(p.price, priceOn(p0, TODAY).price);
    if (!p.scheduled) assert.deepEqual([p.price / 100, p.cost / 100], [r.price, r.cost], p0.code);
    assert.equal(p.physical ? p.onHand : 0, r.stock, p0.code);
    assert.equal(p.low, r.low);
    if (p.physical) assert.equal(sumOf(p.stores, (s) => s.onHand), p.onHand, `${p0.code} stores add up`);
    assert.equal(p.movements.length, moves.filter((m) => m.code === p0.code).length, `${p0.code} movements`);
    assert.equal(p.inKits.length, V.kitRows().filter((k) => k.product.startsWith(p0.code + ' ')).length);
    assert.equal(p.priceRows.filter((x) => x.current).length, 1, `${p0.code} one current price`);
    for (const q of p.quoteUses) assert.ok(q.qty > 0 && q.total > 0);
  }
  assert.equal(productPage('ZZ-999'), null);
});

test('the changes the record pages make, on a fresh copy of the data', () => {
  const d = fresh();
  const by = 'EMP-001';
  // a receipt pays an overdue invoice off and it leaves Debtors
  const od = d.invoices.find((i) => i.issuedOn <= TODAY && invoicePage(i.no, d).status === 'Overdue');
  const bal = invoicePage(od.no, d).balance;
  assert.match(checkChange(d, { op: 'receipt', invoice: od.no, on: TODAY, byId: by, amount: bal + 1, reference: 'X' }, TODAY), /more than the balance/);
  assert.match(checkChange(d, { op: 'receipt', invoice: od.no, on: TODAY, byId: by, amount: 100, reference: ' ' }, TODAY), /reference/);
  applyChange(d, { op: 'receipt', invoice: od.no, on: TODAY, byId: by, amount: 1000, reference: 'EFT 1' }, TODAY);
  assert.equal(invoicePage(od.no, d).balance, bal - 1000);
  applyChange(d, { op: 'reminder', invoice: od.no, at: TODAY + 'T09:00', byId: by, note: '' }, TODAY);
  assert.equal(V.debtorRows(d).find((x) => x.invoice === od.no).interactions, d.debtorNotes.filter((n) => n.invoice === od.no).length);
  applyChange(d, { op: 'receipt', invoice: od.no, on: TODAY, byId: by, amount: bal - 1000, reference: 'EFT 2' }, TODAY);
  const paid = invoicePage(od.no, d);
  assert.deepEqual([paid.status, paid.balance, paid.actions.map((a) => a.id)], ['Paid', 0, ['credit-note']]);
  assert.ok(!V.debtorRows(d).some((x) => x.invoice === od.no));
  assert.match(checkChange(d, { op: 'reminder', invoice: od.no, at: TODAY, byId: by }, TODAY), /overdue/);
  // sending an unpaid invoice is logged on it
  const up = d.invoices.find((i) => i.issuedOn <= TODAY && invoicePage(i.no, d).status === 'Unpaid');
  assert.match(checkChange(d, { op: 'invoiceSend', invoice: up.no, at: TODAY, byId: by, to: '' }, TODAY), /Who/);
  applyChange(d, { op: 'invoiceSend', invoice: up.no, at: TODAY + 'T10:00', byId: by, to: 'accounts@example.com' }, TODAY);
  assert.ok(invoicePage(up.no, d).activity.some((e) => /Sent to accounts@example.com/.test(e.text)));
  // a customer interaction shows on the customer's activity
  const c = d.customers[0];
  assert.match(checkChange(d, { op: 'customerNote', customerId: c.id, at: TODAY, byId: by, method: 'Fax', text: 'x' }, TODAY), /how/i);
  applyChange(d, { op: 'customerNote', customerId: c.id, at: TODAY + 'T11:00', byId: by, method: 'Call', text: 'Asked for a site visit' }, TODAY);
  assert.equal(customerPage(c.id, d).activity[0].text, 'Call: Asked for a site visit');
  // a price change takes effect tomorrow: today's figures don't move, tomorrow's do
  const p = d.products.find((x) => x.type === 'Physical'), before = productPage(p.code, d), quotesBefore = V.quoteRows(d).map((q) => q.value);
  assert.match(checkChange(d, { op: 'price', code: p.code, on: priceChangeDay(), byId: by, price: p.price }, TODAY), /current price/);
  applyChange(d, { op: 'price', code: p.code, on: priceChangeDay(), byId: by, price: p.price + 1000 }, TODAY);
  const after = productPage(p.code, d);
  assert.equal(after.price, before.price);
  assert.deepEqual(after.scheduled && [after.scheduled.from, after.scheduled.price], [priceChangeDay(), before.price + 1000]);
  assert.deepEqual(V.quoteRows(d).map((q) => q.value), quotesBefore);
  assert.equal(productPage(p.code, d, priceChangeDay()).price, before.price + 1000);
});

test('record addresses, who may open them, and the breadcrumb', () => {
  assert.deepEqual(recordRoute('customers/C-1036'), { kind: 'customer', id: 'C-1036', tab: null, navs: ['customers'] });
  assert.equal(recordRoute('customers/C-1036/invoices').tab, 'invoices');
  assert.equal(recordRoute('customers/contacts'), null);           // the contacts list, not a record
  assert.equal(recordRoute('customers/C-1036/nope'), null);
  assert.deepEqual(recordRoute('invoices/INV-0085-02'), { kind: 'invoice', id: 'INV-0085-02', tab: null, navs: ['invoices', 'debtors'] });
  assert.equal(recordRoute('invoices/sync-issues'), null);
  assert.deepEqual(recordRoute('products/MB-101/pricing'), { kind: 'product', id: 'MB-101', tab: 'pricing', navs: ['products'] });
  assert.equal(recordRoute('products/kits'), null);
  assert.equal(resolveRoute('customer-detail'), 'customers');
  for (const role of ROLE_IDS) {
    assert.equal(canRoute(role, 'customers/C-1036'), can(role, 'customers'), role);
    assert.equal(canRoute(role, 'invoices/INV-0085-02'), can(role, 'invoices') || can(role, 'debtors'), role);
    assert.equal(canRoute(role, 'products/MB-101'), can(role, 'products'), role);
  }
  // back to the list the user came from, filters and all; else the record's own list
  assert.deepEqual(recordCrumbs(listForRecord('debtors?q=Baobab', 'invoice'), 'INV-0085-02').map((c) => [c.label, c.hash]), [['Money', undefined], ['Debtors', 'debtors?q=Baobab'], ['INV-0085-02', undefined]]);
  assert.equal(listForRecord(null, 'invoice').nav, 'invoices');
  assert.equal(listForRecord(null, 'invoice', (n) => n !== 'invoices').nav, 'debtors');
  assert.equal(listForRecord('site-jobs', 'customer').nav, 'customers');
  assert.equal(listForRecord('inventory/movements', 'product').hash, 'inventory/movements');
  assert.equal(listForRecord(null, 'product').nav, 'products');
});

test('every list row, task, search result and link opens the right record', () => {
  // search
  const hit = (q, type, ref) => { const g = searchAll(q).find((x) => x.type === type); return g && g.items.find((x) => x.ref === ref); };
  for (const c of db.customers) assert.equal(hit(c.name, 'customer', c.id).route, `customers/${c.id}`);
  for (const i of issued) assert.equal(exactMatch(i.no).route, `invoices/${i.no}`);
  for (const p of db.products) assert.equal(hit(p.code, 'product', p.code).route, `products/${p.code}`);
  const ct = searchAll(db.contacts[0].name).find((g) => g.type === 'contact').items[0];
  assert.equal(ct.route, `customers/${db.contacts[0].customerId}/contacts`);
  // My tasks: invoice rows open the invoice
  for (const g of V.myTasks()) for (const r of g.rows) if (r.route.startsWith('invoices')) assert.equal(r.route, `invoices/${r.ref}`);
  // every route the record pages link to is a record that exists
  const routes = [];
  for (const c of db.customers) { const p = customerPage(c.id); routes.push(...p.jobs.map((x) => x.route), ...p.invoices.map((x) => x.route), ...p.quotes.map((x) => x.route), ...p.statement.map((x) => x.route).filter(Boolean)); }
  for (const i of issued) { const p = invoicePage(i.no); routes.push(p.job.route); }
  for (const p0 of db.products) { const p = productPage(p0.code); routes.push(...p.inKits.map((x) => x.route), ...p.components.map((x) => x.route), ...p.quoteUses.map((x) => x.route), ...p.jobUses.map((x) => x.route)); }
  for (const r of routes) {
    const rec = recordRoute(r);
    assert.ok(rec, r);
    const ok = { job: () => V.jobSeqOf(rec.id) != null, customer: () => !!customerPage(rec.id), invoice: () => !!invoicePage(rec.id), product: () => !!productPage(rec.id) }[rec.kind]();
    assert.ok(ok, `${r} does not exist`);
  }
  // the list screens open the record pages (no row still goes to a filtered list or the old screens)
  const SRC = (f) => readFileSync(new URL(`../src/${f}.jsx`, import.meta.url), 'utf8');
  const WIRES = {
    'customers-list': ['MG.customerRoute(c.code)'],
    'customer-contacts-warranties-new-enquiry': ["MG.customerRoute(c.customerId, 'contacts')", 'MG.invoiceRoute(i.ref)'],
    'debtors-management': ['MG.invoiceRoute(d.invoice)', 'MG.invoiceRoute(r.invoice)', "MG.customerRoute(s.customerId, 'invoices')"],
    'products-pricing': ['MG.productRoute(p.code)', 'MG.productRoute(v.code)', 'MG.productRoute(k.code)', 'MG.productRoute(s.code)'],
    'stock-control': ['MG.productRoute(m.code)'],
    'inspection-reports': ["openJobPage(onNavigate, r.seq, 'inspections')"],
    'job-page': ['MG.customerRoute(p.customer.id)', 'MG.invoiceRoute(i.no)', 'MG.productRoute(l.code)'],
  };
  for (const [f, needles] of Object.entries(WIRES)) for (const n of needles) assert.ok(SRC(f).includes(n), `${f}: ${n}`);
  assert.ok(!SRC('customers-list').includes("'customer-detail'"));
  assert.ok(!SRC('inspection-reports').includes("onNavigate('inspection-view')"));
  // the rows carry the ids they link with
  for (const r of V.contactRows()) assert.ok(db.customerById.has(r.customerId));
  for (const r of V.receiptRows()) assert.ok(!r.invoice || db.invoiceByNo.has(r.invoice));
  for (const r of V.inspectionRows()) assert.ok(db.jobBySeq.has(r.seq));
  for (const r of V.movementRows()) assert.ok(db.productByCode.has(r.code));
});

test('what each role sees on the record pages', () => {
  const JSX = readFileSync(new URL('../src/record-pages.jsx', import.meta.url), 'utf8');
  // money (balances, invoices tab, lifetime value) needs Invoices or Debtors; cost and margin need seesCost
  assert.ok(JSX.includes("const money = mgCan('invoices') || mgCan('debtors')"));
  assert.ok(JSX.includes('cost: mgSeesCost()'));
  assert.ok(!can('sales-rep', 'invoices') && !can('sales-rep', 'debtors') && !seesCost('sales-rep'));
  // every action is filtered through the permissions matrix before it is shown
  assert.ok(JSX.includes('actions.filter((a) => mgCanAct(a.perm))'));
  assert.equal(canAct('sales-manager', 'receipt.record'), false);
  assert.equal(canAct('finance', 'receipt.record'), true);
  assert.equal(canAct('sales-rep', 'customer.contact'), true);
  assert.equal(canAct('operations', 'customer.contact'), false);
});
