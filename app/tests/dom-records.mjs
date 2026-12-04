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
  const prim = await p.$('[data-actions] > button[data-action], [data-actions] > span > button');
  if (prim) {
    const dis = await prim.evaluate((e) => e.disabled);
    if (dis) { disabled++; check(!!(await prim.evaluate((e) => e.parentElement.getAttribute('title'))), `${r}: disabled primary has no reason`); }
    else { await prim.click(); await p.waitForTimeout(120); check(!!(await p.$('.drawer.open')), `${r}: primary does nothing`); opened++; await closeDrawer(); }
  }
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
