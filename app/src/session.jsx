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

// ===== NAVIGATION =====
// The groups, settings menu, breadcrumbs and redirects live in src/routes.js (window.MGNAV),
// so the sidebar, the header and the tests read one table.
const NAV_BADGES = () => ({ ...MG.navBadges(), tasks: MG.taskCount() });

// Closes a popover when the user clicks outside it or presses Escape.
const usePopover = () => {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef();
  React.useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return [open, setOpen, ref];
};

const SettingsMenu = ({ activeNav, onNavigate, collapsed, onPicked }) => {
  const [open, setOpen, ref] = usePopover();
  const inSettings = MGNAV.SETTINGS.items.some(i => i.id === activeNav);
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button className={`icon-btn${inSettings ? ' on' : ''}`} title="Settings" aria-label="Settings" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="settings" size={14}/>
      </button>
      {open && (
        <div className="menu-pop settings-pop" style={collapsed ? { left: 'calc(100% + 10px)', bottom: -6 } : { right: -36, bottom: 'calc(100% + 10px)' }}>
          <div className="menu-hd">Settings</div>
          {MGNAV.SETTINGS.items.map(it => (
            <button key={it.id} className={`menu-item${activeNav === it.id ? ' on' : ''}`} onClick={() => { setOpen(false); onPicked && onPicked(); onNavigate(it.id); }}>
              <Icon name={it.icon} size={14}/> {it.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
};

const Sidebar = ({ activeNav, onNavigate, collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const badges = NAV_BADGES();
  return (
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
      {MGNAV.GROUPS.map(section => (
        <div className="nav-section" key={section.id}>
          <div className="nav-section-label">{section.label}</div>
          {section.items.map(item => (
            <div
              key={item.id}
              className={`nav-item${activeNav === item.id ? ' active' : ''}`}
              onClick={() => { onNavigate(item.id); setMobileOpen(false); }}
              title={collapsed ? item.label : undefined}
            >
              <Icon name={item.icon} size={16} className="nav-icon"/>
              <span className="nav-label">{item.label}</span>
              {item.badge && badges[item.badge] > 0 && <span className={`nav-badge${item.alert ? ' alert' : ''}`}>{badges[item.badge]}</span>}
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
      <SettingsMenu activeNav={activeNav} onNavigate={onNavigate} collapsed={collapsed} onPicked={() => setMobileOpen(false)}/>
      <button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={mgSignOut}><Icon name="log-out" size={14}/></button>
    </div>
    <button className="collapse-btn" onClick={() => setCollapsed(!collapsed)}>
      <Icon name={collapsed ? "chevrons-right" : "chevrons-left"} size={14}/>
      {!collapsed && <span>Collapse</span>}
    </button>
  </aside>
  );
};

// "+ New": only records that already have a create form (missing ones are in the report).
const NEW_ITEMS = [
  { label: 'Enquiry', icon: 'folder-open', route: 'new-enquiry' },
  { label: 'Job', icon: 'briefcase', route: 'job-new' },
];
const NewMenu = ({ onNavigate }) => {
  const [open, setOpen, ref] = usePopover();
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button className="btn btn-primary btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="plus" size={13}/> New</button>
      {open && (
        <div className="menu-pop" style={{ right: 0, top: 'calc(100% + 6px)' }}>
          {NEW_ITEMS.map(it => (
            <button key={it.route} className="menu-item" onClick={() => { setOpen(false); onNavigate(it.route); }}><Icon name={it.icon} size={14}/> {it.label}</button>
          ))}
        </div>
      )}
    </span>
  );
};

// Opens a task row's record.
const openTask = (row, onNavigate) => { if (row.select) MG.select(row.select.kind, row.select.id); onNavigate(row.route); };

const TaskBell = ({ onNavigate }) => {
  const [open, setOpen, ref] = usePopover();
  const groups = MG.myTasks();
  const total = groups.reduce((s, g) => s + g.rows.length, 0);
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button className="bell" aria-label={`${total} tasks`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="bell" size={16}/>{total > 0 && <span className="count">{total}</span>}
      </button>
      {open && (
        <div className="menu-pop bell-pop" style={{ right: 0, top: 'calc(100% + 6px)' }}>
          <div className="menu-hd">My tasks · {total}</div>
          {groups.filter(g => g.rows.length).map(g => (
            <div key={g.key} className="bell-group">
              <div className="bell-group-hd"><Icon name={g.icon} size={12}/> {g.label} <span className="ct">{g.rows.length}</span></div>
              {g.rows.slice(0, 2).map(r => (
                <button key={r.id} className="menu-item" onClick={() => { setOpen(false); openTask(r, onNavigate); }}>
                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--sky)', minWidth: 84 }}>{r.ref}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.sub}</span>
                </button>
              ))}
            </div>
          ))}
          <div className="menu-divider"/>
          <button className="menu-item" style={{ justifyContent: 'center', color: 'var(--sky)', fontWeight: 600 }} onClick={() => { setOpen(false); onNavigate('tasks'); }}>View all tasks</button>
        </div>
      )}
    </span>
  );
};

const Topbar = ({ crumbs = [], onMenu, onNavigate }) => (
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
    {/* Opens the one search palette (src/search-palette.jsx), same as ⌘K / Ctrl+K. */}
    <button type="button" className="search search-btn" onClick={openSearch} aria-label="Search (⌘K)">
      <Icon name="search" size={14}/>
      <span className="search-ph">Search anything…</span>
      <span className="kbd">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</span>
    </button>
    <div className="topbar-right">
      <NewMenu onNavigate={onNavigate}/>
      <TaskBell onNavigate={onNavigate}/>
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
  const meta = MGNAV.routeMeta(active) || {};
  const record = meta.record === 'job' ? MG.enquiryDetail(MG.selected('job', MG.defaultDetailSeq())).ref : null;
  return (
    <div className="app">
      <div className={`sidebar-overlay${mobileOpen ? ' open' : ''}`} onClick={() => setMobileOpen(false)}/>
      <Sidebar activeNav={meta.nav} onNavigate={onNavigate}
        collapsed={collapsed} setCollapsed={setCollapsed}
        mobileOpen={mobileOpen} setMobileOpen={setMobileOpen}/>
      <div className="main">
        <Topbar crumbs={MGNAV.crumbsFor(active, record)} onMenu={() => setMobileOpen(true)} onNavigate={onNavigate}/>
        <main className="page"><TrialBanner/>{children}</main>
      </div>
      <SearchPalette onNavigate={onNavigate}/>
    </div>
  );
};

window.Shell = Shell;
Object.assign(window, { openTask });
