// Roles and permissions (data/permissions.js).
//   cd app && node --test tests/permissions.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { db } from '../data/index.js';
import { myTasks } from '../data/views.js';
import * as N from '../src/routes.js';
import * as P from '../data/permissions.js';

const navIds = N.GROUPS.flatMap((g) => g.items.map((i) => i.id));

test('the matrix covers 6 roles × every module × view/create/edit/approve', () => {
  assert.deepEqual(P.ROLES.map((r) => r.label), ['Owner', 'Sales manager', 'Sales rep', 'Operations', 'Finance', 'Factory']);
  assert.deepEqual(P.MODULES.map((m) => m.id), [...navIds, ...N.SETTINGS.items.map((i) => i.id)]);
  for (const role of P.ROLE_IDS) for (const m of P.MODULES) {
    const c = P.MATRIX[role][m.id];
    assert.deepEqual(Object.keys(c), ['view', 'create', 'edit', 'approve']);
    // Doing anything to a module needs seeing it.
    if (c.create || c.edit || c.approve) assert.ok(c.view, `${role} ${m.id}: acts without view`);
  }
  for (const m of P.MODULES) for (const a of P.ACTIONS) assert.ok(P.can('owner', m.id, a), `owner ${m.id} ${a}`);
});

test('every role sees only its permitted modules in the sidebar and settings menu', () => {
  for (const role of P.ROLE_IDS) {
    const shown = P.sidebarFor(role).flatMap((g) => g.items.map((i) => i.id));
    assert.deepEqual(shown, navIds.filter((id) => P.can(role, id, 'view')), role);
    assert.ok(P.sidebarFor(role).every((g) => g.items.length), `${role}: empty group`);
    assert.deepEqual(P.settingsFor(role).map((i) => i.id), N.SETTINGS.items.map((i) => i.id).filter((id) => P.can(role, id, 'view')), role);
  }
  // The agreed shape of each role's sidebar.
  const sidebar = (role) => P.sidebarFor(role).map((g) => `${g.label}: ${g.items.map((i) => i.label).join(', ')}`);
  assert.deepEqual(sidebar('sales-rep'), ['Home: Dashboard, My tasks', 'Sell: Enquiries, Quotes, Customers', 'Deliver: Site jobs, Schedule, Inspections', 'Stock: Products', 'Insights: Reports, Targets']);
  assert.deepEqual(sidebar('finance'), ['Home: Dashboard, My tasks', 'Sell: Enquiries, Quotes, Customers', 'Deliver: Site jobs, Factory builds', 'Stock: Products, Inventory', 'Money: Invoices, Debtors', 'Insights: Reports, Targets']);
  assert.deepEqual(sidebar('factory'), ['Home: Dashboard, My tasks', 'Deliver: Site jobs, Factory builds, Schedule', 'Stock: Products, Inventory', 'Insights: Reports']);
  assert.deepEqual(sidebar('operations'), ['Home: Dashboard, My tasks', 'Sell: Enquiries, Customers', 'Deliver: Site jobs, Factory builds, Schedule, Inspections', 'Stock: Products, Inventory', 'Insights: Reports']);
  // Users & roles (and the matrix) is the Owner's.
  for (const role of P.ROLE_IDS) assert.equal(P.can(role, 'settings/users'), role === 'owner', role);
});

test('pages a role cannot view cannot be opened, nor forms it cannot use', () => {
  for (const role of P.ROLE_IDS) {
    for (const [route, meta] of Object.entries(N.ROUTES)) {
      if (route === 'login') continue;
      const ok = P.canRoute(role, route);
      if (!P.can(role, meta.nav, 'view')) assert.equal(ok, false, `${role} opens ${route}`);
      if (role === 'owner') assert.equal(ok, true, `owner blocked from ${route}`);
    }
    assert.equal(P.canRoute(role, P.homeFor(role)), true, `${role} home`);
  }
  assert.equal(P.routeAction('new-enquiry'), 'create');
  assert.equal(P.routeAction('product-edit'), 'edit');
  assert.equal(P.routeAction('master-data-edit-eti'), 'edit');
  assert.equal(P.routeAction('inventory/movements'), 'view');
  assert.equal(P.canRoute('sales-rep', 'invoices'), false);
  assert.equal(P.canRoute('sales-rep', 'new-enquiry'), true);
  assert.equal(P.canRoute('sales-rep', 'product-edit'), false, 'sales reps view products but cannot edit them');
  assert.equal(P.canRoute('operations', 'site-jobs/pending'), true);
  assert.equal(P.canRoute('factory', 'factory-builds/product-builds'), true);
  assert.equal(P.canRoute('factory', 'enquiries'), false);
});

test('sales reps cannot see cost or margin; everyone else can', () => {
  assert.equal(P.seesCost('sales-rep'), false);
  for (const role of P.ROLE_IDS.filter((r) => r !== 'sales-rep')) assert.equal(P.seesCost(role), true, role);
  // The screens that show cost or margin check it.
  const products = readFileSync(new URL('../src/products-pricing.jsx', import.meta.url), 'utf8');
  assert.equal((products.match(/\{SC && /g) || []).length, 6, 'every cost cell and header on Products is behind SC');
  const reports = readFileSync(new URL('../src/reports.jsx', import.meta.url), 'utf8');
  assert.ok(reports.includes('shownCol') && /margin/i.test(reports.match(/const isCostCol = .*/)[0]));
});

test('users get their role from their job title', () => {
  const roles = Object.fromEntries(P.userRoles(db).map((u) => [u.name, u]));
  for (const u of Object.values(roles)) {
    assert.equal(u.role, { 'Managing Director': 'owner', 'Sales Manager': 'sales-manager', 'Sales Rep': 'sales-rep', Foreman: 'operations', Bookkeeper: 'finance', 'Factory Lead': 'factory' }[u.jobTitle], u.name);
  }
  assert.ok(P.userRoles(db).filter((u) => u.jobTitle === 'Foreman').every((u) => u.role === 'operations'));
  assert.ok(P.userRoles(db).filter((u) => u.jobTitle === 'Bookkeeper').every((u) => u.role === 'finance'));
  const owners = P.userRoles(db).filter((u) => u.role === 'owner');
  assert.deepEqual(owners.map((u) => [u.name, u.jobTitle]), [['Liam Botha', 'Managing Director']]);
  assert.ok(db.users.every((u) => !('access' in u)), 'the old access field is gone');
});

test('named actions: reps may mark an enquiry lost but not won; finance sees prices but cannot change them', () => {
  assert.equal(P.canAct('sales-rep', 'enquiry.markLost'), true);
  assert.equal(P.canAct('sales-rep', 'enquiry.markWon'), false);
  assert.equal(P.canAct('sales-manager', 'enquiry.markWon'), true);
  assert.equal(P.can('finance', 'products'), true);
  assert.equal(P.canAct('finance', 'price.change'), false);
  for (const name of Object.keys(P.ACTION_RULES)) assert.equal(P.canAct('owner', name), true, name);
  assert.throws(() => P.canAct('owner', 'nope'));
  assert.ok(P.userRoles(db).every((u) => P.ROLE_IDS.includes(u.role)));
});

test('My tasks shows each role only the work it can do, and the counts still add up', () => {
  const all = myTasks();
  for (const role of P.ROLE_IDS) {
    const mine = P.taskGroupsFor(role, all);
    for (const g of mine) assert.ok(P.can(role, ...P.TASK_PERMISSION[g.key]), `${role}: ${g.key}`);
    for (const g of mine) for (const r of g.rows) assert.ok(P.canRoute(role, r.route.split('?')[0]), `${role} can't open ${r.ref}`);
  }
  assert.equal(P.taskGroupsFor('owner', all).length, all.length);
  assert.deepEqual(P.taskGroupsFor('sales-rep', all).map((g) => g.key), ['follow-up', 'expiring']);
  assert.deepEqual(P.taskGroupsFor('finance', all).map((g) => g.key), ['to-invoice', 'overdue', 'sync-errors']);
  assert.deepEqual(P.taskGroupsFor('operations', all).map((g) => g.key), ['inspections', 'sign-off']);
});
