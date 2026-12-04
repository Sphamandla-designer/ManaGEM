// Browser check: the numbers the reconcile test proves in data are the numbers the
// rendered screens actually show. Needs the app served over http and Playwright.
//
//   python3 -m http.server 8080 --directory app &
//   node app/tests/dom-reconcile.mjs http://127.0.0.1:8080/index.html
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import * as V from '../data/views.js';
import { formatMoney } from '../data/index.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:8080/index.html';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const open = async (route) => {
  await page.goto(`${base}#${route}`);
  await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0);
  await page.waitForTimeout(800);
};
const text = (sel) => page.$eval(sel, (el) => el.textContent.trim());
const navBadge = (label) => page.$$eval('.nav-badge', (els, l) => {
  const el = els.find((b) => b.parentElement.textContent.includes(l)); return el ? el.textContent.trim() : null;
}, label);
const results = [];

await open('dashboard');
const dashBadge = await navBadge('Open Enquiries');
const cardRefs = await page.$$eval('.proj-grid .mono', (els) => els.map((e) => e.textContent.trim()));
await open('enquiries');
const openTabCt = await page.$eval('.tabs .tab.active .ct', (el) => el.textContent.trim());
const pagerText = await text('.pager span');
await open('invoices');
const invKpis = await page.$$eval('.kpi .kpi-value', (els) => els.map((e) => e.textContent.trim()));
await open('debtors');
const debKpis = await page.$$eval('.kpi .kpi-value', (els) => els.map((e) => e.textContent.trim()));
await open('projects');
const projectRefs = await page.$$eval('table.data tbody tr td:first-child', (els) => els.map((e) => e.textContent.trim()));

const open1 = String(V.navBadges().enquiries);
results.push(Promise.resolve().then(() => {
  assert.equal(dashBadge, open1, 'sidebar badge on the dashboard');
  assert.equal(openTabCt, open1, 'Open tab count');
  assert.match(pagerText, new RegExp(`of ${open1} results`), 'pager');
  return 'ok    1. open enquiries: badge, Open tab and pager all show ' + open1;
}).catch((e) => 'FAIL  1. ' + e.message));
results.push(Promise.resolve().then(() => {
  const T = V.invoiceTotals();
  assert.equal(invKpis[2], formatMoney(T.outstanding, { compact: true }), 'Invoices outstanding');
  assert.equal(invKpis[3], formatMoney(T.overdue, { compact: true }), 'Invoices overdue');
  assert.equal(debKpis[0], formatMoney(T.outstanding), 'Debtors outstanding');
  assert.equal(debKpis[1], formatMoney(T.overdue), 'Debtors overdue');
  return `ok    3. outstanding ${debKpis[0]} and overdue ${debKpis[1]} on Debtors match Invoices (${invKpis[2]} / ${invKpis[3]})`;
}).catch((e) => 'FAIL  3. ' + e.message));
results.push(Promise.resolve().then(() => {
  for (const r of cardRefs) assert.ok(projectRefs.includes(r), `${r} on the dashboard but not in Projects`);
  return `ok    6. all ${cardRefs.length} dashboard project cards are in Projects › Current Jobs`;
}).catch((e) => 'FAIL  6. ' + e.message));

for (const r of await Promise.all(results)) console.log(r);
if (errors.length) console.log('page errors:', errors);
await browser.close();
if ((await Promise.all(results)).some((r) => r.startsWith('FAIL')) || errors.length) process.exit(1);
