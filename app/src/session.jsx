// ===== SESSION =====
// Set by the site's log-in and sign-up pages (assets/js/prototype-api.js). Without a
// session the prototype shows its default demo user, as before.
const MG_DEFAULT_USER = { name: 'Liam Botha', role: 'Sales Manager', company: 'ManaGEM' };
const mgSession = () => { try { return JSON.parse(localStorage.getItem('managem.session') || 'null'); } catch (e) { return null; } };
const mgUser = () => Object.assign({}, MG_DEFAULT_USER, mgSession() || {});
const mgInitials = (n) => String(n || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'MG';
const mgGreeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
// Inside the website, signing out returns to the site's log-in page; opened on its own, to the product's.
const mgSignOut = () => {
  try { localStorage.removeItem('managem.session'); } catch (e) {}
  if (/\/reference\/product\/[^/]+$/.test(window.location.pathname)) window.location.href = '../../login.html';
  else { window.location.hash = 'login'; }
};
const mgTrialDays = (s) => s && s.trialStart ? Math.max(0, 14 - Math.floor((Date.now() - s.trialStart) / 86400000)) : null;
Object.assign(window, { mgSession, mgUser, mgInitials, mgGreeting, mgSignOut });

// Sidebar nav structure
const NAV = [
  { group: "Core", items: [
    { id: "dashboard", label: "Dashboard", icon: "layout-dashboard" }
  ]},
  { group: "Customers", items: [
    { id: "customers", label: "Customers", icon: "users" },
    { id: "contacts", label: "Customer Contacts", icon: "contact" },
    { id: "warranties", label: "Warranties", icon: "shield" }
  ]},
  { group: "Sales", items: [
    { id: "new-enquiry", label: "New Enquiry", icon: "plus-circle" },
    { id: "enquiries", label: "Open Enquiries", icon: "folder-open", badge: MG.navBadges().enquiries },
    { id: "closed", label: "Closed Enquiries", icon: "folder-check" },
    { id: "invoices", label: "Invoices", icon: "file-text" },
    { id: "sage", label: "Accounting Sync", icon: "receipt" },
    { id: "inspections", label: "Inspection Reports", icon: "clipboard-list" },
    { id: "targets", label: "Sales Targets", icon: "target" },
    { id: "templates", label: "Quote Templates", icon: "file-code" },
    { id: "reports", label: "Reports", icon: "bar-chart-2" },
    { id: "sales-master-data", label: "Master Data", icon: "database" }
  ]},
  { group: "Operations", items: [
    { id: "debtors", label: "Debtors Management", icon: "credit-card" },
    { id: "products", label: "Products & Pricing", icon: "package" },
    { id: "projects", label: "Projects Module", icon: "briefcase" },
    { id: "factory", label: "Factory", icon: "factory", badge: MG.navBadges().factory, alert: true },
    { id: "stock", label: "Stock Control", icon: "boxes" }
  ]},
  { group: "Admin", items: [
    { id: "staff", label: "Staff Records", icon: "users2" },
    { id: "companies", label: "My Companies", icon: "building2" },
    { id: "users", label: "Manage Users", icon: "user-cog" },
    { id: "master-data", label: "Master Data", icon: "database" },
    { id: "settings", label: "Settings", icon: "settings" }
  ]}
];

const PAGE_META = {
  "dashboard": { crumb: ["Home", "Dashboard"] },
  "customers": { crumb: ["Home", "Customers", "Customer List"] },
  "enquiries": { crumb: ["Home", "Sales", "Open Enquiries"] },
  "enquiry-detail": { get crumb() { return ["Home", "Sales", "Enquiries", MG.enquiryDetail(MG.selected('job', MG.defaultDetailSeq())).ref]; } },
  "products": { crumb: ["Home", "Operations", "Products & Pricing"] },
  "stock": { crumb: ["Home", "Operations", "Stock Dispatch"] },
  "projects": { crumb: ["Home", "Operations", "Project Bookings"] },
  "factory": { crumb: ["Home", "Operations", "Factory"] },
  "reports": { crumb: ["Home", "Sales", "Reports"] },
  "sales-master-data": { crumb: ["Home", "Sales", "Master Data"] },
  "master-data": { crumb: ["Home", "Admin", "Master Data"] },
  "users": { crumb: ["Home", "Admin", "Manage Users"] }
};

const Sidebar = ({ active, onNavigate, collapsed, setCollapsed, mobileOpen, setMobileOpen }) => (
  <aside className={`sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}>
    <div className="brand">
      <img className="brand-logo" src="assets/managem-logo-reversed.png" alt="ManaGEM"/>
      <img className="brand-mark-img" src="assets/managem-mark.png" alt="ManaGEM"/>
    </div>
    <div className="company-switcher">
      <Icon name="building2" size={14} className="building-icon"/>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mgUser().company}</span>
      <Icon name="chevron-down" size={12} className="switch-arrow"/>
    </div>
    <nav className="nav">
      {NAV.map(section => (
        <div className="nav-section" key={section.group}>
          <div className="nav-section-label">{section.group}</div>
          {section.items.map(item => (
            <div
              key={item.id}
              className={`nav-item${active === item.id ? ' active' : ''}`}
              onClick={() => { onNavigate(item.id); setMobileOpen(false); }}
              title={collapsed ? item.label : undefined}
            >
              <Icon name={item.icon} size={16} className="nav-icon"/>
              <span className="nav-label">{item.label}</span>
              {item.badge && <span className={`nav-badge${item.alert ? ' alert' : ''}`}>{item.badge}</span>}
            </div>
          ))}
        </div>
      ))}
    </nav>
    <div className="sidebar-user">
      <div className="avatar">{mgInitials(mgUser().name)}</div>
      <div className="user-meta">
        <div className="nm">{mgUser().name}</div>
        <div className="rl">{mgUser().role}</div>
      </div>
      <button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={mgSignOut}><Icon name="log-out" size={14}/></button>
    </div>
    <button className="collapse-btn" onClick={() => setCollapsed(!collapsed)}>
      <Icon name={collapsed ? "chevrons-right" : "chevrons-left"} size={14}/>
      {!collapsed && <span>Collapse</span>}
    </button>
  </aside>
);

const Topbar = ({ crumbs = [], onMenu }) => (
  <header className="topbar">
    <button className="menu-toggle" onClick={onMenu}><Icon name="menu" size={18}/></button>
    <div className="crumb">
      {crumbs.map((c, i) => (
        <span key={i}>
          {i > 0 && <span className={`sep${i===1?' first':''}`}>/</span>}
          <span className={`${i===crumbs.length-1 ? 'current' : ''} ${i===0 ? 'home' : ''}`}>{c}</span>
        </span>
      ))}
    </div>
    <div className="search">
      <Icon name="search" size={14}/>
      <input placeholder="Search anything…"/>
      <span className="kbd">⌘K</span>
    </div>
    <div className="topbar-right">
      <button className="bell"><Icon name="bell" size={16}/><span className="dot"/></button>
      <span className="avatar" title={mgUser().name} style={{ background: 'linear-gradient(135deg,#0EA5E9,#6366F1)' }}>{mgInitials(mgUser().name)}</span>
    </div>
  </header>
);

// Shown only to someone who signed up on the site: trial days left and what happens next.
const TrialBanner = () => {
  const s = mgSession();
  const [hidden, setHidden] = React.useState(() => { try { return sessionStorage.getItem('managem.trialBannerHidden') === '1'; } catch (e) { return false; } });
  const days = mgTrialDays(s);
  if (!s || days === null || hidden) return null;
  const hide = () => { setHidden(true); try { sessionStorage.setItem('managem.trialBannerHidden', '1'); } catch (e) {} };
  return (
    <div role="status" style={{ display:'flex', alignItems:'center', gap:10, margin:'0 0 18px', padding:'10px 12px 10px 14px', background:'#ECFEFF', border:'1px solid #A5F3FC', borderRadius:10, color:'#155E75', fontSize:13 }}>
      <Icon name="info" size={15}/>
      <span style={{ flex:1, minWidth:0, lineHeight:1.45 }}>
        <b>{days} {days === 1 ? 'day' : 'days'} left in your trial.</b> {s.company} is set up with sample data so you can explore every module. Our take-on team swaps it for your own customers, products and stock.
      </span>
      <a href="../../contact.html" style={{ fontWeight:600, color:'#0E7490', whiteSpace:'nowrap' }}>Book your take-on</a>
      <button onClick={hide} aria-label="Hide this message" style={{ color:'#0E7490', padding:4, display:'flex' }}><Icon name="x" size={14}/></button>
    </div>
  );
};

const Shell = ({ active, onNavigate, children }) => {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const meta = PAGE_META[active] || { crumb: ["Home"] };
  return (
    <div className="app">
      <div className={`sidebar-overlay${mobileOpen ? ' open' : ''}`} onClick={() => setMobileOpen(false)}/>
      <Sidebar active={active} onNavigate={onNavigate}
        collapsed={collapsed} setCollapsed={setCollapsed}
        mobileOpen={mobileOpen} setMobileOpen={setMobileOpen}/>
      <div className="main">
        <Topbar crumbs={meta.crumb} onMenu={() => setMobileOpen(true)}/>
        <main className="page"><TrialBanner/>{children}</main>
      </div>
    </div>
  );
};

window.Shell = Shell;
window.NAV = NAV;
