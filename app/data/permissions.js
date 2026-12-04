// Roles and permissions (Phase 2, Step 3).
//
// A permission is role × module × action. Modules are the sidebar pages and the Settings pages
// (src/routes.js nav ids). Actions:
//   view     open the page and see its records
//   create   add a record (New … buttons, create forms, the "+ New" menu)
//   edit     change a record (edit forms, row actions that change data)
//   approve  the sign-off step of that module: win/lose an enquiry, send a quote at a price,
//            sign a job off, approve an inspection report, approve a build, issue/credit an
//            invoice, write off or settle a debt, approve a target, change a role
// One field-level rule sits beside the matrix: `seeCost` (unit cost, labour cost, GP% and margin).
// Sales reps don't see cost or margin.
//
// This is the demo's model of what each role may do: the screens hide what a role can't view,
// but there is no server enforcing it.
import { GROUPS, SETTINGS, ROUTES, navItem } from '../src/routes.js';

export const ACTIONS = ['view', 'create', 'edit', 'approve'];

export const ROLES = [
  { id: 'owner', label: 'Owner', blurb: 'Runs the business. Everything, including settings and users.' },
  { id: 'sales-manager', label: 'Sales manager', blurb: 'Leads sales: enquiries, quotes, customers, targets. Sees delivery and money read-only.' },
  { id: 'sales-rep', label: 'Sales rep', blurb: 'Works enquiries, quotes and customers. No cost or margin, no invoices or debtors.' },
  { id: 'operations', label: 'Operations', blurb: 'Foremen: site jobs, the schedule, inspections and stock on site.' },
  { id: 'finance', label: 'Finance', blurb: 'Bookkeeper: invoices, debtors, the accounting sync, and prices.' },
  { id: 'factory', label: 'Factory', blurb: 'Factory lead: builds, inventory and the products they make.' },
];
export const ROLE_IDS = ROLES.map((r) => r.id);

// The modules, in sidebar order, then Settings.
export const MODULES = [
  ...GROUPS.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, group: g.label }))),
  ...SETTINGS.items.map((i) => ({ id: i.id, label: i.label, group: 'Settings' })),
];

// Letters: v view · c create · e edit · a approve. A module a role can't view is ''.
const ALL = 'vcea';
const M = {
  //                      owner sales-mgr sales-rep operations finance factory
  dashboard:             [ALL,  'v',      'v',      'v',       'v',    'v'],
  tasks:                 [ALL,  'v',      'v',      'v',       'v',    'v'],
  enquiries:             [ALL,  'vcea',   'vce',    'v',       'v',    ''],
  quotes:                [ALL,  'vcea',   'vce',    '',        'v',    ''],
  customers:             [ALL,  'vce',    'vce',    'v',       've',   ''],
  'site-jobs':           [ALL,  'vc',     'v',      'vcea',    'v',    'v'],
  'factory-builds':      [ALL,  'v',      '',       'v',       'v',    'vcea'],
  schedule:              [ALL,  'v',      'v',      'vcea',    '',     'v'],
  inspections:           [ALL,  'v',      'v',      'vcea',    '',     ''],
  products:              [ALL,  'v',      'v',      'v',       've',   'vce'],
  inventory:             [ALL,  '',       '',       'vce',     'v',    'vcea'],
  invoices:              [ALL,  'v',      '',       '',        'vcea', ''],
  debtors:               [ALL,  'v',      '',       '',        'vcea', ''],
  reports:               [ALL,  'v',      'v',      'v',       'v',    'v'],
  targets:               [ALL,  'vcea',   'v',      '',        'v',    ''],
  'settings/company':    [ALL,  '',       '',       '',        'v',    ''],
  'settings/users':      [ALL,  '',       '',       '',        '',     ''],
  'settings/team':       [ALL,  'v',      '',       'v',       'v',    ''],
  'settings/master-data':[ALL,  'vce',    '',       '',        've',   ''],
  'settings/quote-templates': [ALL, 'vce',  'v',      '',        '',     ''],
  'settings/integrations':    [ALL, '',     '',       '',        've',   ''],
};
const LETTER = { view: 'v', create: 'c', edit: 'e', approve: 'a' };

/** MATRIX[role][module] = { view, create, edit, approve } */
export const MATRIX = Object.fromEntries(ROLE_IDS.map((role, ri) => [role, Object.fromEntries(MODULES.map((m) => {
  const s = (M[m.id] || [])[ri] || '';
  return [m.id, Object.fromEntries(ACTIONS.map((a) => [a, s.includes(LETTER[a])]))];
}))]));

/** Field-level: who sees unit cost, labour cost, GP% and margin. */
export const SEES_COST = { owner: true, 'sales-manager': true, 'sales-rep': false, operations: true, finance: true, factory: true };

export const can = (role, module, action = 'view') => !!(MATRIX[role] && MATRIX[role][module] && MATRIX[role][module][action]);
export const seesCost = (role) => !!SEES_COST[role];

/** The action a route needs: create/edit forms need create/edit, everything else view. */
export const routeAction = (route) => {
  if (/(^|-)new($|-)|^new-|-create-|^report-create-/.test(route)) return 'create';
  if (/(^|-)edit($|-)/.test(route)) return 'edit';
  return 'view';
};
/** May this role open this route? (Routes belong to the module of their nav entry.) */
export const canRoute = (role, route) => {
  if (route === 'login') return true;
  const meta = ROUTES[route] || (route.startsWith('master-data-') ? { nav: 'settings/master-data' } : route.startsWith('report-create-') ? { nav: 'reports' } : null);
  return !!meta && can(role, meta.nav, routeAction(route));
};

/** The sidebar a role sees: groups with the modules it may view; empty groups disappear. */
export const sidebarFor = (role) => GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can(role, i.id)) })).filter((g) => g.items.length);
export const settingsFor = (role) => SETTINGS.items.filter((i) => can(role, i.id));

/** Where a role lands: the first page it may view. */
export const homeFor = (role) => (can(role, 'dashboard') ? 'dashboard' : sidebarFor(role)[0].items[0].id);

// ---------- users → roles ----------
// By job title (Sales Manager, Sales Rep, Foreman, Bookkeeper, Factory Lead); the account
// holder (the user with Admin access) is the Owner.
const BY_TITLE = { 'Sales Manager': 'sales-manager', 'Sales Rep': 'sales-rep', Foreman: 'operations', Bookkeeper: 'finance', 'Factory Lead': 'factory' };
export const roleOfUser = (db, user) => {
  if (user.access === 'Admin') return 'owner';
  const staff = db.staffById.get(user.staffId);
  return BY_TITLE[staff && staff.jobTitle] || null;
};
export const userRoles = (db) => db.users.map((u) => {
  const s = db.staffById.get(u.staffId);
  return { id: u.id, name: s.name, jobTitle: s.jobTitle, active: u.active && !s.leftOn, role: roleOfUser(db, u) };
});
export const roleLabel = (id) => (ROLES.find((r) => r.id === id) || {}).label || id;

// Which module each search result type belongs to (results open in that module).
// A task group shows for a role that can do the work it asks for (module, action).
export const TASK_PERMISSION = {
  'follow-up': ['enquiries', 'edit'], expiring: ['quotes', 'edit'], inspections: ['inspections', 'edit'],
  'sign-off': ['site-jobs', 'approve'], 'to-invoice': ['invoices', 'create'], overdue: ['debtors', 'edit'], 'sync-errors': ['invoices', 'edit'],
};
export const taskGroupsFor = (role, groups) => groups.filter((g) => TASK_PERMISSION[g.key] && can(role, ...TASK_PERMISSION[g.key]));
export const SEARCH_MODULE = { job: 'enquiries', quote: 'quotes', invoice: 'invoices', customer: 'customers', contact: 'customers', product: 'products' };

export { navItem };
