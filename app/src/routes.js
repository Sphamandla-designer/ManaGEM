// The app's navigation in one place: sidebar groups, the settings menu, every route's
// breadcrumb, and the redirects from the old routes. Plain data so the browser (via
// data/browser.js → window.MGNAV) and the node tests read the same table.

/** Sidebar groups. `id` is the route the item opens and the module key used for permissions. */
export const GROUPS = [
  { id: 'home', label: 'Home', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
    { id: 'tasks', label: 'My tasks', icon: 'list-checks', badge: 'tasks' },
  ] },
  { id: 'sell', label: 'Sell', items: [
    { id: 'enquiries', label: 'Enquiries', icon: 'folder-open', badge: 'enquiries' },
    { id: 'quotes', label: 'Quotes', icon: 'file-pen' },
    { id: 'customers', label: 'Customers', icon: 'users' },
  ] },
  { id: 'deliver', label: 'Deliver', items: [
    { id: 'site-jobs', label: 'Site jobs', icon: 'briefcase' },
    { id: 'factory-builds', label: 'Factory builds', icon: 'factory', badge: 'factory', alert: true },
    { id: 'schedule', label: 'Schedule', icon: 'calendar' },
    { id: 'inspections', label: 'Inspections', icon: 'clipboard-list' },
  ] },
  { id: 'stock', label: 'Stock', items: [
    { id: 'products', label: 'Products', icon: 'package' },
    { id: 'inventory', label: 'Inventory', icon: 'boxes' },
  ] },
  { id: 'money', label: 'Money', items: [
    { id: 'invoices', label: 'Invoices', icon: 'file-text' },
    { id: 'debtors', label: 'Debtors', icon: 'credit-card' },
  ] },
  { id: 'insights', label: 'Insights', items: [
    { id: 'reports', label: 'Reports', icon: 'bar-chart-2' },
    { id: 'targets', label: 'Targets', icon: 'target' },
  ] },
];

/** Settings: opened from the gear in the sidebar footer, not listed in the sidebar. */
export const SETTINGS = { id: 'settings', label: 'Settings', items: [
  { id: 'settings/company', label: 'Company', icon: 'building2' },
  { id: 'settings/users', label: 'Users & roles', icon: 'user-cog' },
  { id: 'settings/team', label: 'Team', icon: 'users2' },
  { id: 'settings/master-data', label: 'Master data', icon: 'database' },
  { id: 'settings/quote-templates', label: 'Quote templates', icon: 'file-code' },
  { id: 'settings/integrations', label: 'Integrations', icon: 'plug' },
] };

const NAV_ITEMS = [...GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))), ...SETTINGS.items.map((i) => ({ ...i, group: 'Settings' }))];
export const navItem = (id) => NAV_ITEMS.find((i) => i.id === id) || null;

// Every route: the sidebar item it belongs to (nav) and, for detail and form pages, the
// record shown as the last breadcrumb. `record: 'job'` means the selected job's number.
const r = (nav, record) => ({ nav, record: record || null });
export const ROUTES = {
  login: { nav: null, record: null, bare: true },

  // Home
  dashboard: r('dashboard'),
  tasks: r('tasks'),

  // Sell
  enquiries: r('enquiries'), 'enquiries/won': r('enquiries'), 'enquiries/lost': r('enquiries'), 'enquiries/all': r('enquiries'),
  'enquiry-detail': r('enquiries', 'job'),
  'new-enquiry': r('enquiries', 'New enquiry'),
  quotes: r('quotes'), 'quotes/accepted': r('quotes'), 'quotes/declined': r('quotes'), 'quotes/expired': r('quotes'), 'quotes/all': r('quotes'),
  customers: r('customers'), 'customers/contacts': r('customers'), 'customers/warranties': r('customers'),

  // Deliver
  'site-jobs': r('site-jobs'), 'site-jobs/pending': r('site-jobs'), 'site-jobs/closed': r('site-jobs'), 'site-jobs/deleted': r('site-jobs'), 'site-jobs/reports': r('site-jobs'),
  'job-new': r('site-jobs', 'New job'), 'job-edit': r('site-jobs', 'Edit job'),
  'factory-builds': r('factory-builds'), 'factory-builds/pending': r('factory-builds'), 'factory-builds/product-builds': r('factory-builds'),
  'factory-builds/current': r('factory-builds'), 'factory-builds/not-invoiced': r('factory-builds'), 'factory-builds/completed': r('factory-builds'),
  schedule: r('schedule'), 'schedule/calendar': r('schedule'), 'schedule/reports': r('schedule'), 'schedule/sage-imports': r('schedule'),
  'booking-new': r('schedule', 'New booking'), 'booking-edit': r('schedule', 'Edit booking'),
  inspections: r('inspections'),
  'inspection-new': r('inspections', 'New report'), 'inspection-edit': r('inspections', 'Edit report'), 'inspection-view': r('inspections', 'Inspection report'),

  // Stock
  products: r('products'), 'products/variations': r('products'), 'products/components': r('products'), 'products/kits': r('products'),
  'products/price-changes': r('products'), 'products/sync': r('products'),
  'product-new': r('products', 'New product'), 'product-edit': r('products', 'Edit product'),
  'variation-new': r('products', 'New variation'), 'variation-edit': r('products', 'Edit variation'),
  'component-new': r('products', 'New component'), 'component-edit': r('products', 'Edit component'),
  'kit-new': r('products', 'New kit'), 'kit-edit': r('products', 'Edit kit'),
  'price-change-new': r('products', 'Adjust prices'), 'sync-edit': r('products', 'Edit mapping'),
  inventory: r('inventory'), 'inventory/movements': r('inventory'), 'inventory/purchase-orders': r('inventory'),
  'inventory/suppliers': r('inventory'), 'inventory/stores': r('inventory'),
  'inventory/receive': r('inventory', 'Receive'), 'inventory/transfer': r('inventory', 'Transfer'), 'inventory/dispatch': r('inventory', 'Dispatch'),
  'inventory/sell': r('inventory', 'Sell'), 'inventory/returns': r('inventory', 'Returns'), 'inventory/stock-take': r('inventory', 'Stock take'),
  'supplier-new': r('inventory', 'New supplier'), 'supplier-edit': r('inventory', 'Edit supplier'),
  'po-new': r('inventory', 'New purchase order'), 'po-edit': r('inventory', 'Edit purchase order'),
  'warehouse-new': r('inventory', 'New store'), 'warehouse-edit': r('inventory', 'Edit store'),
  'bay-new': r('inventory', 'New bay'), 'bay-edit': r('inventory', 'Edit bay'),

  // Money
  invoices: r('invoices'), 'invoices/sync-issues': r('invoices'),
  debtors: r('debtors'), 'debtors/receipts': r('debtors'), 'debtors/statements': r('debtors'),
  'debtor-new': r('debtors', 'Log interaction'), 'receipt-new': r('debtors', 'Record receipt'), 'receipt-edit': r('debtors', 'Edit receipt'),
  'statement-new': r('debtors', 'Generate statements'), 'statement-edit': r('debtors', 'Statement settings'),

  // Insights
  reports: r('reports'),
  targets: r('targets'), 'target-new': r('targets', 'New target'), 'target-edit': r('targets', 'Edit target'),

  // Settings
  'settings/company': r('settings/company'),
  'settings/users': r('settings/users'), 'settings/users/roles': r('settings/users'),
  'settings/team': r('settings/team'), 'settings/team/files': r('settings/team'), 'settings/team/rates': r('settings/team'), 'settings/team/inactive': r('settings/team'),
  'staff-new': r('settings/team', 'New team member'), 'staff-edit': r('settings/team', 'Edit team member'),
  'staff-file-new': r('settings/team', 'Upload file'), 'staff-rate-new': r('settings/team', 'New rate'), 'staff-rate-edit': r('settings/team', 'Edit rate'),
  'settings/master-data': r('settings/master-data'),
  'settings/quote-templates': r('settings/quote-templates'), 'settings/quote-templates/items': r('settings/quote-templates'), 'settings/quote-templates/logos': r('settings/quote-templates'),
  'template-new': r('settings/quote-templates', 'New template'), 'template-edit': r('settings/quote-templates', 'Edit template'),
  'item-new': r('settings/quote-templates', 'New item'), 'item-edit': r('settings/quote-templates', 'Edit item'),
  'logo-new': r('settings/quote-templates', 'Upload logo'), 'logo-edit': r('settings/quote-templates', 'Edit logo'),
  'settings/integrations': r('settings/integrations'),
};
// Routes with a variable part: prefix → { nav, record }.
export const DYNAMIC = [
  { prefix: 'report-create-', nav: 'reports', record: 'Create report' },
  { prefix: 'master-data-new-', nav: 'settings/master-data', record: 'Add value' },
  { prefix: 'master-data-edit-', nav: 'settings/master-data', record: 'Edit value' },
];

// Record pages (Phase 3): an address per record, e.g. '#jobs/MG-0124', with an optional tab
// ('#jobs/MG-0124/quote'). A role may open a job if it may view any of `navs`.
export const RECORDS = [
  { kind: 'job', re: /^jobs\/([A-Z]+-\d{4})(?:\/([a-z-]+))?$/, navs: ['enquiries', 'site-jobs'] },
  { kind: 'customer', re: /^customers\/(C-\d+)(?:\/([a-z-]+))?$/, navs: ['customers'] },
  { kind: 'invoice', re: /^invoices\/(INV-\d{4}-\d{2})$/, navs: ['invoices', 'debtors'] },
  { kind: 'product', re: /^products\/([A-Z]{2}-\d{3})(?:\/([a-z-]+))?$/, navs: ['products'] },
];
export const JOB_TABS = ['overview', 'quote', 'inspections', 'schedule', 'costs', 'invoices', 'warranty', 'documents', 'activity'];
export const CUSTOMER_TABS = ['overview', 'jobs', 'quotes', 'invoices', 'contacts', 'warranties', 'activity'];
export const PRODUCT_TABS = ['overview', 'pricing', 'stock', 'usage'];
const TABS = { job: JOB_TABS, customer: CUSTOMER_TABS, invoice: [], product: PRODUCT_TABS };
/** { kind, id, tab, navs } for a record address, else null. */
export const recordRoute = (route) => {
  for (const r of RECORDS) { const m = r.re.exec(route || ''); if (m && (!m[2] || TABS[r.kind].includes(m[2]))) return { kind: r.kind, id: m[1], tab: m[2] || null, navs: r.navs }; }
  return null;
};
// The lists a record can be opened from. The breadcrumb's middle part is the list the user came
// from (if it is one of these), else the record's own list (for a job, chosen by its stage).
export const JOB_LIST_NAVS = ['dashboard', 'tasks', 'enquiries', 'quotes', 'customers', 'site-jobs', 'factory-builds', 'schedule', 'inspections', 'invoices', 'debtors'];
export const RECORD_LIST_NAVS = {
  job: JOB_LIST_NAVS,
  customer: ['dashboard', 'tasks', 'customers', 'debtors', 'invoices', 'enquiries', 'quotes'],
  invoice: ['dashboard', 'tasks', 'invoices', 'debtors', 'customers'],
  product: ['products', 'inventory', 'quotes'],
};
const DELIVERY_STAGES = ['accepted', 'scheduled', 'completed', 'invoiced', 'paid'];
/** The list a record's breadcrumb points back to: { nav, hash } (hash without '#').
 *  For a job, `stage` is its stage; for other kinds, pass the kind ('customer', 'invoice', 'product'). */
export const listForRecord = (lastList, stage, canView = () => true) => {
  const kind = RECORD_LIST_NAVS[stage] ? stage : 'job';
  if (lastList) {
    const { route } = parseHash(lastList);
    const m = routeMeta(resolveRoute(route));
    if (m && m.nav && !m.record && RECORD_LIST_NAVS[kind].includes(m.nav) && canView(m.nav)) return { nav: m.nav, hash: lastList };
  }
  if (kind !== 'job') {
    const order = { customer: ['customers'], invoice: ['invoices', 'debtors'], product: ['products', 'inventory'] }[kind];
    const nav = order.find(canView) || order[0];
    return { nav, hash: nav };
  }
  const order = DELIVERY_STAGES.includes(stage) ? ['site-jobs', 'enquiries'] : ['enquiries', 'site-jobs'];
  const nav = order.find(canView) || order[0];
  return { nav, hash: nav === 'enquiries' && ['lost', 'cancelled'].includes(stage) ? 'enquiries/lost' : nav === 'enquiries' && stage === 'paid' ? 'enquiries/won' : nav };
};
/** Group / List / Record for a record page: [{ label }, { label, hash }, { label }]. */
export const recordCrumbs = (list, label) => {
  const item = navItem(list.nav);
  return [{ label: item.group }, { label: item.label, hash: list.hash }, { label }];
};

/** Old route → new route. Everything the old sidebar and old screens linked to. */
export const REDIRECTS = {
  contacts: 'customers/contacts',
  'customer-detail': 'customers',
  warranties: 'customers/warranties',
  closed: 'enquiries/won',
  sage: 'invoices',
  templates: 'settings/quote-templates',
  'template-items': 'settings/quote-templates/items',
  'template-logos': 'settings/quote-templates/logos',
  'sales-master-data': 'settings/master-data',
  'debtors-receipts': 'debtors/receipts',
  'debtors-statements': 'debtors/statements',
  'product-variations': 'products/variations',
  'product-components': 'products/components',
  'product-kits': 'products/kits',
  'product-price-changes': 'products/price-changes',
  'product-sync': 'products/sync',
  projects: 'site-jobs',
  'projects-current': 'site-jobs',
  'projects-pending': 'site-jobs/pending',
  'projects-closed': 'site-jobs/closed',
  'projects-deleted': 'site-jobs/deleted',
  'projects-reports': 'site-jobs/reports',
  bookings: 'schedule',
  'bookings-reports': 'schedule/reports',
  'bookings-calendar': 'schedule/calendar',
  'bookings-sage': 'schedule/sage-imports',
  'bookings-settings': 'settings/integrations',
  factory: 'factory-builds',
  stock: 'inventory',
  'stock-suppliers': 'inventory/suppliers',
  'stock-pos': 'inventory/purchase-orders',
  'stock-warehouses': 'inventory/stores',
  'stock-bays': 'inventory/stores',
  'stock-movements': 'inventory/movements',
  'stock-receive': 'inventory/receive',
  'stock-transfer': 'inventory/transfer',
  'stock-dispatch': 'inventory/dispatch',
  'stock-sell': 'inventory/sell',
  'stock-returns': 'inventory/returns',
  'stock-take': 'inventory/stock-take',
  staff: 'settings/team',
  'staff-files': 'settings/team/files',
  'staff-rates': 'settings/team/rates',
  'staff-inactive': 'settings/team/inactive',
  'staff-master': 'settings/master-data',
  companies: 'settings/company',
  users: 'settings/users',
  'master-data': 'settings/master-data',
  settings: 'settings/company',
};
const PREFIX_REDIRECTS = [
  ['sales-master-new-', 'master-data-new-'],
  ['sales-master-edit-', 'master-data-edit-'],
];

/** Splits '#invoices?q=INV-1' into { route: 'invoices', params: { q: 'INV-1' } }. */
export const parseHash = (hash) => {
  const h = String(hash || '').replace(/^#/, '');
  const [route, query] = h.split('?');
  const params = {};
  for (const kv of (query || '').split('&').filter(Boolean)) { const [k, v = ''] = kv.split('='); params[decodeURIComponent(k)] = decodeURIComponent(v); }
  return { route, params };
};
/** The route to show for `route`: follows an old route's redirect. */
export const resolveRoute = (route) => {
  if (REDIRECTS[route]) return REDIRECTS[route];
  for (const [from, to] of PREFIX_REDIRECTS) if (route.startsWith(from)) return to + route.slice(from.length);
  return route;
};
/** { nav, record } for a (resolved) route, or null if the route is unknown. */
export const routeMeta = (route) => {
  if (ROUTES[route]) return ROUTES[route];
  const rec = recordRoute(route);
  if (rec) return { nav: rec.navs[0], record: rec.kind, ...rec };
  const d = DYNAMIC.find((x) => route.startsWith(x.prefix));
  return d ? { nav: d.nav, record: d.record } : null;
};
/** Breadcrumb parts: Group / Page / Record (record only on detail and form pages). */
export const crumbsFor = (route, recordLabel) => {
  const m = routeMeta(route);
  if (!m || !m.nav) return ['Home'];
  const item = navItem(m.nav);
  const out = [item.group, item.label];
  if (m.record) out.push(m.id || recordLabel || m.record);
  return out;
};
