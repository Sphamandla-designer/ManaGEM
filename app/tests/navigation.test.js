// Navigation: every old route lands on a real new page, every route has a breadcrumb and a
// screen, and the sidebar is the structure that was asked for.
//   cd app && node --test tests/navigation.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as N from '../src/routes.js';

const APP = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
// enquiry-detail (old job screen) is rewritten to the job page: '#jobs/MG-0124'.
const rendered = (route) => APP.includes(`case '${route}':`) || (route === 'enquiry-detail' && APP.includes("to === 'enquiry-detail'")) ||
  (N.recordRoute(route) && APP.includes(`rec.kind === '${N.recordRoute(route).kind}'`)) || N.DYNAMIC.some((d) => route.startsWith(d.prefix) && APP.includes(`'${d.prefix}'`));

// The routes the old sidebar and old screens used (Phase 1), every one of them.
const OLD_ROUTES = [
  'login', 'dashboard', 'customers', 'customer-detail', 'contacts', 'warranties', 'new-enquiry', 'enquiries', 'enquiry-detail',
  'closed', 'invoices', 'sage', 'inspections', 'targets', 'templates', 'template-items', 'template-logos', 'reports',
  'sales-master-data', 'debtors', 'debtors-receipts', 'debtors-statements', 'products', 'product-variations',
  'product-components', 'product-kits', 'product-price-changes', 'product-sync', 'projects', 'projects-current',
  'projects-pending', 'projects-closed', 'projects-deleted', 'projects-reports', 'bookings', 'bookings-reports',
  'bookings-calendar', 'bookings-sage', 'bookings-settings', 'factory', 'stock', 'stock-suppliers', 'stock-pos',
  'stock-warehouses', 'stock-bays', 'stock-movements', 'stock-receive', 'stock-transfer', 'stock-dispatch', 'stock-sell',
  'stock-returns', 'stock-take', 'staff', 'staff-files', 'staff-rates', 'staff-inactive', 'staff-master', 'companies',
  'users', 'master-data', 'settings',
  // forms and dynamic routes
  'product-new', 'product-edit', 'variation-new', 'variation-edit', 'component-new', 'component-edit', 'kit-new', 'kit-edit',
  'price-change-new', 'sync-edit', 'staff-new', 'staff-edit', 'staff-file-new', 'staff-rate-new', 'staff-rate-edit',
  'supplier-edit', 'po-new', 'po-edit', 'warehouse-new', 'warehouse-edit', 'bay-new', 'bay-edit', 'job-new', 'job-edit',
  'booking-new', 'booking-edit', 'debtor-new', 'receipt-new', 'receipt-edit', 'statement-new', 'statement-edit',
  'inspection-new', 'inspection-edit', 'inspection-view', 'target-new', 'target-edit', 'template-new', 'template-edit',
  'item-new', 'item-edit', 'logo-new', 'logo-edit', 'report-create-quotes', 'sales-master-new-eti', 'sales-master-edit-int',
];

test('every old route resolves to a page that exists', () => {
  for (const old of OLD_ROUTES) {
    const to = N.resolveRoute(old);
    assert.ok(N.routeMeta(to), `${old} → ${to} has no route entry`);
    assert.ok(old === 'login' || rendered(to), `${old} → ${to} is not rendered by app.jsx`);
    assert.equal(N.resolveRoute(to), to, `${to} redirects again`);
  }
});

test('every old route that changed has an explicit redirect, and redirects only point at new routes', () => {
  for (const [from, to] of Object.entries(N.REDIRECTS)) {
    assert.ok(OLD_ROUTES.includes(from), `${from} is not an old route`);
    assert.ok(N.ROUTES[to], `${from} → ${to} is not a route`);
    assert.ok(!N.ROUTES[from], `${from} is still a live route as well as a redirect`);
  }
  const moved = OLD_ROUTES.filter((r) => !N.ROUTES[r] && !N.DYNAMIC.some((d) => r.startsWith(d.prefix)));
  for (const r of moved) assert.notEqual(N.resolveRoute(r), r, `${r} was removed without a redirect`);
  assert.equal(N.resolveRoute('sales-master-new-eti'), 'master-data-new-eti');
});

test('every route has a screen and a Group / Page (/ Record) breadcrumb', () => {
  for (const [route, meta] of Object.entries(N.ROUTES)) {
    if (route === 'login') continue;
    assert.ok(rendered(route), `${route} is not rendered`);
    const c = N.crumbsFor(route, 'MG-0001');
    assert.ok(c.length === 2 || c.length === 3, `${route}: ${c}`);
    assert.equal(c.length === 3, !!meta.record, `${route}: record crumb only on detail/form pages`);
    assert.ok(N.navItem(meta.nav), `${route}: nav ${meta.nav}`);
  }
  assert.deepEqual(N.crumbsFor('enquiry-detail', 'MG-0122'), ['Sell', 'Enquiries', 'MG-0122']);
  assert.deepEqual(N.crumbsFor('inventory/movements'), ['Stock', 'Inventory']);
  assert.deepEqual(N.crumbsFor('settings/team/files'), ['Settings', 'Team']);
});

test('the sidebar is the agreed structure; settings are not in it', () => {
  const shape = N.GROUPS.map((g) => [g.label, g.items.map((i) => i.label)]);
  assert.deepEqual(shape, [
    ['Home', ['Dashboard', 'My tasks']],
    ['Sell', ['Enquiries', 'Quotes', 'Customers']],
    ['Deliver', ['Site jobs', 'Factory builds', 'Schedule', 'Inspections']],
    ['Stock', ['Products', 'Inventory']],
    ['Money', ['Invoices', 'Debtors']],
    ['Insights', ['Reports', 'Targets']],
  ]);
  assert.deepEqual(N.SETTINGS.items.map((i) => i.label), ['Company', 'Users & roles', 'Team', 'Master data', 'Quote templates', 'Integrations']);
  const sidebarIds = N.GROUPS.flatMap((g) => g.items.map((i) => i.id));
  for (const s of N.SETTINGS.items) assert.ok(!sidebarIds.includes(s.id));
  assert.ok(!sidebarIds.includes('new-enquiry'), 'New Enquiry is in the + New menu, not the sidebar');
  // Master data exists once.
  assert.equal(Object.values(N.ROUTES).filter((m) => m.nav === 'settings/master-data' && !m.record).length, 1);
});

test('Factory builds tabs have their own addresses, like every other module', () => {
  const FACTORY = readFileSync(new URL('../src/factory.jsx', import.meta.url), 'utf8');
  const routes = [...FACTORY.matchAll(/route:'(factory-builds[^']*)'/g)].map((m) => m[1]);
  assert.equal(routes.length, 6);
  for (const r of routes) { assert.ok(N.ROUTES[r], r); assert.ok(rendered(r), r); assert.deepEqual(N.crumbsFor(r), ['Deliver', 'Factory builds']); }
  assert.ok(!/useState\('dashboard'\)/.test(FACTORY), 'the tab is not internal state any more');
});

test('hash parsing keeps query parameters', () => {
  assert.deepEqual(N.parseHash('#invoices?q=INV-0124-02'), { route: 'invoices', params: { q: 'INV-0124-02' } });
  assert.deepEqual(N.parseHash('#dashboard'), { route: 'dashboard', params: {} });
});
