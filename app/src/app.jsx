const { useState, useEffect } = React;

function App() {
  // Old routes redirect to their new home (src/routes.js REDIRECTS); the address bar is
  // rewritten so a bookmark of an old page lands on the new one.
  const read = () => {
    const { route, params } = MGNAV.parseHash(window.location.hash);
    let to = MGNAV.resolveRoute(route || (mgSession() ? 'dashboard' : 'login'));
    // The old enquiry detail address opens the job page of the job picked last.
    if (to === 'enquiry-detail') to = MG.jobRoute(MG.selected('job', MG.defaultDetailSeq()));
    if (route && to !== route) history.replaceState(null, '', '#' + to + (window.location.hash.includes('?') ? '?' + window.location.hash.split('?')[1] : ''));
    return { route: to, params };
  };
  const [{ route, params, visit = 0 }, setLoc] = useState(read);
  const navigate = (id) => {
    let to = MGNAV.resolveRoute(id.split('?')[0]);
    if (to === 'enquiry-detail') to = MG.jobRoute(MG.selected('job', MG.defaultDetailSeq()));
    const hash = '#' + to + (id.includes('?') ? '?' + id.split('?')[1] : '');
    // Opening the same address again (e.g. another job from search while a job is open)
    // fires no hashchange, so remount the page by hand.
    if (hash === window.location.hash) setLoc((l) => ({ ...read(), visit: (l.visit || 0) + 1 }));
    else window.location.hash = hash;
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  useEffect(() => {
    // After a change on a record page (data/changes.js) the list screens' figures are stale
    // (they work their rows out once, when the page loads), so leaving the record reloads.
    const onHash = () => {
      if (MG.changed && !MGNAV.recordRoute(MGNAV.parseHash(window.location.hash).route)) { window.location.reload(); return; }
      setLoc(read());
    };
    // "View as" changed: redraw everything; leave a page the new role can't open.
    const onRole = () => {
      const { route: r } = read();
      if (!MGPERM.canRoute(mgRole(), r)) window.location.hash = MGPERM.homeFor(mgRole());
      setLoc((l) => ({ ...read(), visit: (l.visit || 0) + 1 }));
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('mg:role', onRole);
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('mg:role', onRole); };
  }, []);

  if (route === 'login') return <Login onSignIn={() => navigate('dashboard')}/>;
  // Remember the last list shown, for the record pages' breadcrumb and back link.
  const meta = MGNAV.routeMeta(route);
  if (meta && meta.nav && !meta.record) { try { sessionStorage.setItem('mg.lastList', window.location.hash.replace(/^#/, '')); } catch (e) {} }
  const rec = MGNAV.recordRoute(route);

  let page;
  const nav = navigate;
  switch (route) {
    // Home
    case 'dashboard': page = <Dashboard onNavigate={nav}/>; break;
    case 'tasks': page = <MyTasks onNavigate={nav}/>; break;
    // Sell
    case 'enquiries': page = <Enquiries tab="open" onNavigate={nav}/>; break;
    case 'enquiries/won': page = <Enquiries tab="won" onNavigate={nav}/>; break;
    case 'enquiries/lost': page = <Enquiries tab="lost" onNavigate={nav}/>; break;
    case 'enquiries/all': page = <Enquiries tab="all" onNavigate={nav}/>; break;
    case 'new-enquiry': page = <NewEnquiry onNavigate={nav}/>; break;
    case 'quotes': page = <Quotes tab="open" onNavigate={nav}/>; break;
    case 'quotes/accepted': page = <Quotes tab="accepted" onNavigate={nav}/>; break;
    case 'quotes/declined': page = <Quotes tab="declined" onNavigate={nav}/>; break;
    case 'quotes/expired': page = <Quotes tab="expired" onNavigate={nav}/>; break;
    case 'quotes/all': page = <Quotes tab="all" onNavigate={nav}/>; break;
    case 'customers': page = <Customers q={params.q} onNavigate={nav}/>; break;
    case 'customers/contacts': page = <CustomerContacts q={params.q} onNavigate={nav}/>; break;
    case 'customers/warranties': page = <Warranties onNavigate={nav}/>; break;
    // Deliver
    case 'site-jobs': page = <ProjectsModule tab="current" onNavigate={nav}/>; break;
    case 'site-jobs/pending': page = <ProjectsModule tab="pending" onNavigate={nav}/>; break;
    case 'site-jobs/closed': page = <ProjectsModule tab="closed" onNavigate={nav}/>; break;
    case 'site-jobs/deleted': page = <ProjectsModule tab="deleted" onNavigate={nav}/>; break;
    case 'site-jobs/reports': page = <ProjectsModule tab="reports" onNavigate={nav}/>; break;
    case 'job-new': page = <JobForm mode="new" onNavigate={nav}/>; break;
    case 'job-edit': page = <JobForm mode="edit" onNavigate={nav}/>; break;
    case 'factory-builds': page = <Factory onNavigate={nav}/>; break;
    case 'factory-builds/pending': page = <Factory tab="pending" onNavigate={nav}/>; break;
    case 'factory-builds/product-builds': page = <Factory tab="builds" onNavigate={nav}/>; break;
    case 'factory-builds/current': page = <Factory tab="current" onNavigate={nav}/>; break;
    case 'factory-builds/not-invoiced': page = <Factory tab="notinv" onNavigate={nav}/>; break;
    case 'factory-builds/completed': page = <Factory tab="done" onNavigate={nav}/>; break;
    case 'schedule': page = <ProjectsModule tab="bookings" onNavigate={nav}/>; break;
    case 'schedule/calendar': page = <ProjectsModule tab="calendar" onNavigate={nav}/>; break;
    case 'schedule/reports': page = <ProjectsModule tab="booking-reports" onNavigate={nav}/>; break;
    case 'schedule/sage-imports': page = <ProjectsModule tab="sage-imports" onNavigate={nav}/>; break;
    case 'booking-new': page = <BookingForm mode="new" onNavigate={nav}/>; break;
    case 'booking-edit': page = <BookingForm mode="edit" onNavigate={nav}/>; break;
    case 'inspections': page = <InspectionReports onNavigate={nav}/>; break;
    case 'inspection-new': page = <InspectionReportForm mode="new" onNavigate={nav}/>; break;
    case 'inspection-edit': page = <InspectionReportForm mode="edit" onNavigate={nav}/>; break;
    case 'inspection-view': page = <InspectionReportForm mode="view" onNavigate={nav}/>; break;
    // Stock
    case 'products': page = <Products tab="list" q={params.q} onNavigate={nav}/>; break;
    case 'products/variations': page = <Products tab="variations" onNavigate={nav}/>; break;
    case 'products/components': page = <Products tab="components" onNavigate={nav}/>; break;
    case 'products/kits': page = <Products tab="kits" onNavigate={nav}/>; break;
    case 'products/price-changes': page = <Products tab="price-changes" onNavigate={nav}/>; break;
    case 'products/sync': page = <Products tab="sync" onNavigate={nav}/>; break;
    case 'product-new': page = <ProductForm mode="new" onNavigate={nav}/>; break;
    case 'product-edit': page = <ProductForm mode="edit" onNavigate={nav}/>; break;
    case 'variation-new': page = <VariationForm mode="new" onNavigate={nav}/>; break;
    case 'variation-edit': page = <VariationForm mode="edit" onNavigate={nav}/>; break;
    case 'component-new': page = <ComponentForm mode="new" onNavigate={nav}/>; break;
    case 'component-edit': page = <ComponentForm mode="edit" onNavigate={nav}/>; break;
    case 'kit-new': page = <KitForm mode="new" onNavigate={nav}/>; break;
    case 'kit-edit': page = <KitForm mode="edit" onNavigate={nav}/>; break;
    case 'price-change-new': page = <PriceChangeForm onNavigate={nav}/>; break;
    case 'sync-edit': page = <SyncEditForm onNavigate={nav}/>; break;
    case 'inventory': page = <StockControl tab="dashboard" onNavigate={nav}/>; break;
    case 'inventory/movements': page = <StockControl tab="movements" onNavigate={nav}/>; break;
    case 'inventory/purchase-orders': page = <StockControl tab="pos" onNavigate={nav}/>; break;
    case 'inventory/suppliers': page = <StockControl tab="suppliers" onNavigate={nav}/>; break;
    case 'inventory/stores': page = <StockControl tab="stores" onNavigate={nav}/>; break;
    case 'inventory/receive': page = <StockControl tab="receive" onNavigate={nav}/>; break;
    case 'inventory/transfer': page = <StockControl tab="transfer" onNavigate={nav}/>; break;
    case 'inventory/dispatch': page = <StockControl tab="dispatch" onNavigate={nav}/>; break;
    case 'inventory/sell': page = <StockControl tab="sell" onNavigate={nav}/>; break;
    case 'inventory/returns': page = <StockControl tab="returns" onNavigate={nav}/>; break;
    case 'inventory/stock-take': page = <StockControl tab="stocktake" onNavigate={nav}/>; break;
    case 'supplier-new': page = <SupplierForm mode="new" onNavigate={nav}/>; break;
    case 'supplier-edit': page = <SupplierForm mode="edit" onNavigate={nav}/>; break;
    case 'po-new': page = <POForm mode="new" onNavigate={nav}/>; break;
    case 'po-edit': page = <POForm mode="edit" onNavigate={nav}/>; break;
    case 'warehouse-new': page = <WarehouseForm mode="new" onNavigate={nav}/>; break;
    case 'warehouse-edit': page = <WarehouseForm mode="edit" onNavigate={nav}/>; break;
    case 'bay-new': page = <BayForm mode="new" onNavigate={nav}/>; break;
    case 'bay-edit': page = <BayForm mode="edit" onNavigate={nav}/>; break;
    // Money
    case 'invoices': page = <Invoices filter={null} q={params.q} onNavigate={nav}/>; break;
    case 'invoices/sync-issues': page = <Invoices filter="sync-issues" q={params.q} onNavigate={nav}/>; break;
    case 'debtors': page = <Debtors tab="debtors" onNavigate={nav}/>; break;
    case 'debtors/receipts': page = <Debtors tab="receipts" onNavigate={nav}/>; break;
    case 'debtors/statements': page = <Debtors tab="statements" onNavigate={nav}/>; break;
    case 'debtor-new': page = <DebtorInteractionForm onNavigate={nav}/>; break;
    case 'receipt-new': page = <ReceiptForm mode="new" onNavigate={nav}/>; break;
    case 'receipt-edit': page = <ReceiptForm mode="edit" onNavigate={nav}/>; break;
    case 'statement-new': page = <StatementForm mode="new" onNavigate={nav}/>; break;
    case 'statement-edit': page = <StatementForm mode="edit" onNavigate={nav}/>; break;
    // Insights
    case 'reports': page = <Reports onNavigate={nav}/>; break;
    case 'targets': page = <SalesTargets onNavigate={nav}/>; break;
    case 'target-new': page = <SalesTargetForm mode="new" onNavigate={nav}/>; break;
    case 'target-edit': page = <SalesTargetForm mode="edit" onNavigate={nav}/>; break;
    // Settings
    case 'settings/company': page = <CompanySettings onNavigate={nav}/>; break;
    case 'settings/users': page = <Users onNavigate={nav}/>; break;
    case 'settings/users/roles': page = <RolesMatrix onNavigate={nav}/>; break;
    case 'settings/team': page = <StaffRecords tab="members" onNavigate={nav}/>; break;
    case 'settings/team/files': page = <StaffRecords tab="files" onNavigate={nav}/>; break;
    case 'settings/team/rates': page = <StaffRecords tab="rates" onNavigate={nav}/>; break;
    case 'settings/team/inactive': page = <StaffRecords tab="inactive" onNavigate={nav}/>; break;
    case 'staff-new': page = <StaffMemberForm mode="new" onNavigate={nav}/>; break;
    case 'staff-edit': page = <StaffMemberForm mode="edit" onNavigate={nav}/>; break;
    case 'staff-file-new': page = <StaffFileForm onNavigate={nav}/>; break;
    case 'staff-rate-new': page = <StaffRateForm mode="new" onNavigate={nav}/>; break;
    case 'staff-rate-edit': page = <StaffRateForm mode="edit" onNavigate={nav}/>; break;
    case 'settings/master-data': page = <MasterData onNavigate={nav}/>; break;
    case 'settings/quote-templates': page = <QuoteTemplatesHost tab="templates" onNavigate={nav}/>; break;
    case 'settings/quote-templates/items': page = <QuoteTemplatesHost tab="items" onNavigate={nav}/>; break;
    case 'settings/quote-templates/logos': page = <QuoteTemplatesHost tab="logos" onNavigate={nav}/>; break;
    case 'template-new': page = <QuoteTemplateForm mode="new" onNavigate={nav}/>; break;
    case 'template-edit': page = <QuoteTemplateForm mode="edit" onNavigate={nav}/>; break;
    case 'item-new': page = <QuoteItemForm mode="new" onNavigate={nav}/>; break;
    case 'item-edit': page = <QuoteItemForm mode="edit" onNavigate={nav}/>; break;
    case 'logo-new': page = <QuoteLogoForm mode="new" onNavigate={nav}/>; break;
    case 'logo-edit': page = <QuoteLogoForm mode="edit" onNavigate={nav}/>; break;
    case 'settings/integrations': page = <Integrations onNavigate={nav}/>; break;
    default: {
      if (rec && rec.kind === 'job') { page = <JobPage id={rec.id} tab={rec.tab} onNavigate={nav}/>; break; }
      if (rec && rec.kind === 'customer') { page = <CustomerPage id={rec.id} tab={rec.tab} onNavigate={nav}/>; break; }
      if (rec && rec.kind === 'invoice') { page = <InvoicePage id={rec.id} onNavigate={nav}/>; break; }
      if (rec && rec.kind === 'product') { page = <ProductPage id={rec.id} tab={rec.tab} onNavigate={nav}/>; break; }
      // Dynamic routes — report category create, master data create/edit
      if (route.startsWith('report-create-')) {
        page = <ReportCreateForm catId={route.replace('report-create-', '')} onNavigate={nav}/>;
        break;
      }
      if (route.startsWith('master-data-new-')) {
        page = <MasterDataForm catId={route.replace('master-data-new-', '')} mode="new" onNavigate={nav}/>;
        break;
      }
      if (route.startsWith('master-data-edit-')) {
        page = <MasterDataForm catId={route.replace('master-data-edit-', '')} mode="edit" onNavigate={nav}/>;
        break;
      }
      page = <Placeholder title="Page not found" sub={`There is no page at "${route}".`}/>;
    }
  }
  // Keyed by the address, so a page opened with a new ?q= (from search) starts from it.
  return <Shell active={route} onNavigate={navigate}><React.Fragment key={window.location.hash + '|' + visit}>{page}</React.Fragment></Shell>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
