// Browser check for the record pages (Phase 3). Needs the app served over http:
//
//   python3 -m http.server 8765 --bind 127.0.0.1   (from the repository root)
//   node tests/dom-records.mjs http://127.0.0.1:8765/app/index.html
//
// 1. Every list that shows jobs: clicking a row opens #jobs/<that row's job>.
// 2. Every job (all 60), every tab, as Owner: no console errors; every enabled action button
//    opens its form (no enabled button does nothing); disabled ones say why.
// 3. As a sales rep and as Operations: the tabs and figures their role may not see are absent.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const U = process.argv[2] || 'http://127.0.0.1:8765/app/index.html';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } };
const closeDrawer = async () => { if (await p.$('.drawer-bg.open')) { await p.click('.drawer-bg.open', { position: { x: 5, y: 5 } }); await p.waitForTimeout(80); } };
const go = async (hash, wait = 250) => { await p.goto(U + '#' + hash); await p.waitForTimeout(wait); };
const asRole = async (role) => { await p.evaluate((r) => { sessionStorage.clear(); if (r === 'owner') localStorage.removeItem('mg.viewAs'); else localStorage.setItem('mg.viewAs', r); }, role); await p.reload(); await p.waitForTimeout(2500); };

await go('dashboard', 0); await asRole('owner');

// 1. list rows
const LISTS = [
  ['enquiries/all', 'tbody tr', 'td:first-child'], ['enquiries/won', 'tbody tr', 'td:first-child'], ['quotes/all', 'tbody tr', null],
  ['site-jobs', 'tbody tr', 'td:first-child'], ['site-jobs/closed', 'tbody tr', 'td:first-child'], ['schedule', 'tbody tr', null],
  ['factory-builds/pending', 'tbody tr', 'td:first-child'], ['factory-builds/current', 'tbody tr', 'td:nth-child(3)'],
  ['customers/warranties', 'tbody tr', null],
];
for (const [list, rowSel] of LISTS) {
  await go(list, 400);
  const rows = await p.$$(rowSel);
  check(rows.length > 0, `${list}: no rows`);
  for (const i of [0, rows.length - 1]) {
    await go(list, 400);
    const text = await p.$$eval(rowSel, (rs, i) => rs[i].innerText, i);
    await (await p.$$(rowSel))[i].click(); await p.waitForTimeout(300);
    const hash = await p.evaluate(() => location.hash);
    const m = /^#jobs\/(MG-\d{4})/.exec(hash);
    check(!!m, `${list} row ${i}: opened ${hash}`);
    // the row names its job, or its quote / warranty with the same number
    if (m) check(text.includes(m[1]) || text.includes(m[1].replace('MG-', 'Q-')) || text.includes(m[1].replace('MG-', 'W-')) || list === 'schedule', `${list} row ${i}: ${m[1]} not in "${text.slice(0, 60)}"`);
    const crumb = await p.$eval('[data-crumb=list]', (e) => e.getAttribute('href'));
    check(crumb === '#' + list, `${list}: breadcrumb goes back to ${crumb}`);
  }
}
// tasks and dashboard
await go('tasks', 400);
{
  const t = await p.$eval('.page tbody tr:not(.group-row)', (e) => e.innerText);
  await p.click('.page tbody tr:not(.group-row)'); await p.waitForTimeout(300);
  const h = await p.evaluate(() => location.hash);
  check(/^#jobs\/MG-\d{4}/.test(h) && t.includes(h.slice(6, 13)), `My tasks row opened ${h}`);
}
await go('dashboard', 600);
await p.click('.proj-grid > div'); await p.waitForTimeout(300);
check(/^#jobs\/MG-\d{4}\/schedule$/.test(await p.evaluate(() => location.hash)), 'dashboard project card');

// 2. every job, every tab, as Owner
const refs = await p.evaluate(() => MG.db.jobs.map((j) => MG.jobRoute(j.seq)));
let opened = 0, disabled = 0;
for (const r of refs) {
  for (const t of ['', '/quote', '/inspections', '/schedule', '/costs', '/invoices', '/warranty', '/documents', '/activity']) await go(r + t, 60);
  await go(r, 150);
  // header actions: the primary button, then each item in More
  // The primary (btn-primary) is never disabled: unbuilt actions live in More.
  check(!(await p.$('[data-actions] .btn-primary:disabled')), `${r}: disabled primary button`);
  const prim = await p.$('[data-actions] .btn-primary');
  if (prim) { await prim.click(); await p.waitForTimeout(120); check(!!(await p.$('.drawer.open')), `${r}: primary does nothing`); opened++; await closeDrawer(); }
  if (await p.$('[data-more]')) {
    await p.click('[data-more]');
    const n = await p.$$eval('.menu-pop .menu-item', (es) => es.length);
    for (let i = 0; i < n; i++) {
      if (i) { await closeDrawer(); if (!(await p.$('.menu-pop'))) { await p.click('[data-more]'); await p.waitForTimeout(60); } }
      const it = (await p.$$('.menu-pop .menu-item'))[i];
      if (await it.evaluate((e) => e.disabled)) { disabled++; check(!!(await it.evaluate((e) => e.parentElement.getAttribute('title'))), `${r}: disabled menu item has no reason`); continue; }
      await it.click(); await p.waitForTimeout(120);
      check(!!(await p.$('.drawer.open')), `${r}: menu item ${i} does nothing`); opened++;
    }
  }
}
console.log(`jobs: ${refs.length}; enabled actions opened a form: ${opened}; disabled with a reason: ${disabled}`);

// 4. customer, invoice and product pages (Step 2)
const REC_LISTS = [
  ['customers', /^#customers\/(C-\d+)$/], ['customers/contacts', /^#customers\/(C-\d+)\/contacts$/],
  ['invoices', /^#invoices\/(INV-\d{4}-\d{2})$/], ['invoices/sync-issues', /^#invoices\/(INV-\d{4}-\d{2})$/],
  ['debtors', /^#invoices\/(INV-\d{4}-\d{2})$/], ['debtors/receipts', /^#invoices\/(INV-\d{4}-\d{2})$/], ['debtors/statements', /^#customers\/(C-\d+)\/invoices$/],
  ['products', /^#products\/([A-Z]{2}-\d{3})$/], ['products/variations', /^#products\/([A-Z]{2}-\d{3})$/], ['products/kits', /^#products\/([A-Z]{2}-\d{3})$/],
  ['products/components', /^#products\/([A-Z]{2}-\d{3})$/], ['products/sync', /^#products\/([A-Z]{2}-\d{3})$/], ['inventory/movements', /^#products\/([A-Z]{2}-\d{3})$/],
  ['inspections', /^#jobs\/(MG-\d{4})\/inspections$/],
];
let rowsOpened = 0;
const linked = '.page tbody tr[data-record]';
for (const [list, re] of REC_LISTS) {
  await go(list, 400);
  const n = (await p.$$(linked)).length;
  check(n > 0, `${list}: no linked rows`);
  for (const i of [0, n - 1]) {
    await go(list, 400);
    const row = (await p.$$(linked))[i];
    if (!row) continue;
    const want = await row.getAttribute('data-record');
    await row.click(); await p.waitForTimeout(300);
    const hash = await p.evaluate(() => location.hash), m = re.exec(hash);
    check(!!m, `${list} row ${i}: opened ${hash}`);
    // the row says which record it opens (for inspections, the job's number)
    if (m) check(list === 'inspections' ? Number(m[1].slice(3)) === Number(want) : m[1] === want, `${list} row ${i}: ${want} opened ${m[1]}`);
    const crumb = await p.$eval('[data-crumb=list]', (e) => e.getAttribute('href')).catch(() => null);
    check(crumb === '#' + list, `${list}: breadcrumb goes back to ${crumb}`);
    rowsOpened++;
  }
}
// the price-change grid is for editing prices, so its codes are the links
await go('products/price-changes', 400);
await p.click('.page tbody a[data-record]'); await p.waitForTimeout(300);
check(/^#products\/[A-Z]{2}-\d{3}$/.test(await p.evaluate(() => location.hash)), 'price-change code link');
console.log(`record list rows opened: ${rowsOpened}`);

const recs = await p.evaluate(() => [
  ...MG.db.customers.map((c) => ['customers/' + c.id, ['', '/jobs', '/quotes', '/invoices', '/contacts', '/warranties', '/activity']]),
  ...MG.db.invoices.filter((i) => i.issuedOn <= MG.today).map((i) => ['invoices/' + i.no, ['']]),
  ...MG.db.products.map((x) => ['products/' + x.code, ['', '/pricing', '/stock', '/usage']]),
]);
let rOpened = 0, rDisabled = 0, emptyTabs = 0;
for (const [r, tabs] of recs) {
  for (const t of tabs) {
    await go(r + t, 70);
    // a tab always shows something: its tables and cards, or its empty state
    check(await p.evaluate(() => !!document.querySelector('.page .card, .page .empty')), `${r + t}: blank tab`);
    if (await p.$('.page .empty')) emptyTabs++;
  }
  await go(r, 150);
  check(!(await p.$('[data-actions] .btn-primary:disabled')), `${r}: disabled primary button`);
  const prim = await p.$('[data-actions] .btn-primary');
  if (prim) { await prim.click(); await p.waitForTimeout(120); check(!!(await p.$('.drawer.open')), `${r}: primary does nothing`); rOpened++; await closeDrawer(); }
  if (await p.$('[data-more]')) {
    await p.click('[data-more]');
    const n = await p.$$eval('.menu-pop .menu-item', (es) => es.length);
    for (let i = 0; i < n; i++) {
      if (i) { await closeDrawer(); if (!(await p.$('.menu-pop'))) { await p.click('[data-more]'); await p.waitForTimeout(60); } }
      const it = (await p.$$('.menu-pop .menu-item'))[i];
      if (await it.evaluate((e) => e.disabled)) { rDisabled++; check(!!(await it.evaluate((e) => e.parentElement.getAttribute('title'))), `${r}: disabled menu item has no reason`); continue; }
      await it.click(); await p.waitForTimeout(120);
      check(!!(await p.$('.drawer.open')), `${r}: menu item ${i} does nothing`); rOpened++;
    }
    await closeDrawer();
  }
}
console.log(`records: ${recs.length}; enabled actions opened a form: ${rOpened}; disabled with a reason: ${rDisabled}; empty states shown: ${emptyTabs}`);

// the figures on the pages are the lists' figures
{
  const listed = await p.evaluate(() => MG.invoiceRows().map((r) => [r.ref, r.total, r.balance]));
  for (const [no, total, balance] of listed) {
    await go('invoices/' + no, 100);
    const fig = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-figure]')].map((e) => [e.dataset.figure, Number(e.dataset.value)])));
    check(fig.total === total && fig.balance === balance, `${no}: page ${fig.total}/${fig.balance} vs list ${total}/${balance}`);
  }
  const debt = await p.evaluate(() => { const t = {}; for (const d of MG.debtorRows()) t[d.customer] = (t[d.customer] || 0) + d.balance; return t; });
  for (const [id, name] of await p.evaluate(() => MG.db.customers.map((c) => [c.id, c.name]))) {
    await go('customers/' + id, 100);
    const v = await p.$eval('[data-figure=outstanding]', (e) => Number(e.dataset.value));
    check(v === (debt[name] || 0), `${id}: outstanding ${v} vs Debtors ${debt[name] || 0}`);
  }
}

// the forms that work: a receipt lowers the balance on the page and on Debtors
{
  const openAction = async (id) => { if (await p.$(`[data-actions] [data-action=${id}]`)) await p.click(`[data-actions] [data-action=${id}]`); else { await p.click('[data-more]'); await p.click(`.menu-pop [data-action=${id}]`); } await p.waitForTimeout(100); };
  const no = await p.evaluate(() => MG.debtorRows()[0].invoice);
  const bal = await p.evaluate((no) => MG.invoicePage(no).balance, no);
  await go('invoices/' + no, 300);
  await openAction('record-receipt');
  await p.fill('[data-field=amount]', '100.00'); await p.fill('[data-field=reference]', 'Test EFT');
  await p.click('[data-save]'); await p.waitForTimeout(200);
  check(await p.$eval('[data-figure=balance]', (e) => Number(e.dataset.value)) === bal - 10000, 'receipt: balance on the page');
  await go('debtors', 600);
  check(await p.evaluate((no) => MG.debtorRows().find((d) => d.invoice === no).balance, no) === bal - 10000, 'receipt: balance on Debtors');
  // a refused change says why and saves nothing
  await go('invoices/' + no, 300);
  await openAction('record-receipt');
  await p.fill('[data-field=amount]', '100.00'); await p.click('[data-save]'); await p.waitForTimeout(100);
  check(/reference/.test(await p.$eval('[role=alert]', (e) => e.textContent)), 'receipt without a reference is refused with a reason');
  await closeDrawer();
  // a customer interaction, and a price change for tomorrow
  await go('customers/C-1036/activity', 300);
  await openAction('log-interaction');
  await p.fill('[data-field=text]', 'Called about the roof'); await p.click('[data-save]'); await p.waitForTimeout(150);
  check(/Call: Called about the roof/.test(await p.$eval('.page .timeline', (e) => e.innerText)), 'customer note on the activity');
  await go('products/MB-101/pricing', 300);
  await openAction('change-price');
  await p.fill('[data-field=price]', '450'); await p.click('[data-save]'); await p.waitForTimeout(150);
  check(!!(await p.$('[data-price-row=upcoming]')) && (await p.$eval('[data-figure=price]', (e) => Number(e.dataset.value))) === 42500, 'price change: scheduled for tomorrow, today unchanged');
  await asRole('owner');
}

// restricted roles on the record pages
await asRole('sales-rep');
await go('customers/C-1043', 500);
let ctabs = await p.$$eval('.tabs .tab', (es) => es.map((e) => e.textContent));
check(!ctabs.some((t) => /Invoices/.test(t)) && ctabs.some((t) => /Quotes/.test(t)), `sales rep customer tabs ${ctabs}`);
check(!(await p.$('[data-figure=outstanding]')) && !(await p.$('[data-balance-header]')), 'sales rep sees customer balance');
await go('products/MB-101', 400);
check(!(await p.$('[data-figure=cost]')) && !(await p.$('[data-figure=margin]')), 'sales rep sees product cost');
check(!(await p.$('[data-action=change-price]')), 'sales rep can change prices');
await go('invoices/INV-0085-02', 400);
check(!(await p.$('[data-invoice]')), 'sales rep opens an invoice');
await asRole('sales-manager');
await go('invoices/INV-0085-02', 500);
check(!!(await p.$('[data-invoice]')) && !(await p.$('[data-actions] .btn-primary')), 'sales manager: invoice is read-only');
await asRole('operations');
await go('customers/C-1043', 500);
ctabs = await p.$$eval('.tabs .tab', (es) => es.map((e) => e.textContent));
check(!ctabs.some((t) => /Invoices|Quotes/.test(t)), `operations customer tabs ${ctabs}`);
check(!(await p.$('[data-actions] .btn-primary')), 'operations can log customer interactions');
await asRole('owner');

// 3. restricted roles
await asRole('sales-rep');
await go('jobs/MG-0095', 500);
let tabs = await p.$$eval('.tabs .tab', (es) => es.map((e) => e.textContent));
check(!tabs.some((t) => /Stock & costs|Invoices/.test(t)), `sales rep sees ${tabs}`);
await go('jobs/MG-0095/quote', 400);
check(!(await p.evaluate(() => /MARGIN|Margin/.test(document.querySelector('.page').innerText))), 'sales rep sees margin');
check(await p.evaluate(() => /UNIT PRICE|Unit price/i.test(document.querySelector('.page').innerText)), 'sales rep sees prices');
check(!(await p.$('[data-action="mark-accepted"]')), 'sales rep can mark accepted');
await asRole('operations');
await go('jobs/MG-0095', 500);
tabs = await p.$$eval('.tabs .tab', (es) => es.map((e) => e.textContent));
check(!tabs.some((t) => /Invoices/.test(t)) && tabs.some((t) => /Stock & costs/.test(t)), `operations tabs ${tabs}`);
await go('jobs/MG-0095/quote', 400);
check(!(await p.evaluate(() => /Unit price|Grand Total/i.test(document.querySelector('.page').innerText))), 'operations sees quote prices');
check(await p.evaluate(() => /Scope only/.test(document.querySelector('.page').innerText)), 'operations: no scope-only note');
await asRole('owner');

check(errors.length === 0, 'console errors: ' + errors.slice(0, 3).join(' | '));
console.log(fails ? `${fails} failed` : 'all record-page checks passed');
await b.close();
process.exit(fails ? 1 : 0);
