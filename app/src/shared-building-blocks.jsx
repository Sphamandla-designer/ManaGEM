// ===== Shared building blocks =====

const Badge = ({ variant = "slate", children, dot = false }) => (
  <span className={`badge badge-${variant}${dot ? ' badge-dot' : ''}`}>{children}</span>
);

const Avatar = ({ name = "", size = 22, color }) => {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase();
  const colors = ["#0EA5E9","#10B981","#8B5CF6","#F59E0B","#EF4444","#6366F1","#EC4899","#14B8A6"];
  const seed = name.split('').reduce((a,c)=>a + c.charCodeAt(0), 0);
  const bg = color || colors[seed % colors.length];
  return (
    <span className="av-sm" style={{ width: size, height: size, fontSize: size * 0.42, background: bg }}>
      {initials}
    </span>
  );
};

const StatusBadge = ({ status }) => {
  const map = {
    "Active": "emerald", "Dormant": "slate", "Scheduled": "sky",
    "Paid": "emerald", "Deposit Paid": "emerald", "Overdue": "red", "Pending": "amber",
    "Invoiced": "slate", "Not Quoted": "amber", "Cancelled": "red",
    "In Progress": "sky", "Completed": "emerald", "Delayed": "amber",
    "In Build": "sky", "QC": "purple", "Ready": "emerald",
    "Inactive": "slate", "Won": "emerald", "Lost": "red", "Open": "sky",
    "Quoted": "sky", "New Lead": "purple",
    "Sent": "sky", "Accepted": "emerald", "Declined": "red", "Expired": "amber", "Superseded": "slate", "Draft": "slate"
  };
  return <Badge variant={map[status] || "slate"}>{status}</Badge>;
};

const TypeBadge = ({ type }) => {
  const map = {
    "Repeat Customer": "purple", "Home Owner": "sky",
    "Warranty Claim": "amber", "New Customer": "emerald"
  };
  return <Badge variant={map[type] || "slate"}>{type}</Badge>;
};

const Checkbox = ({ checked, onChange }) => (
  <span className={`checkbox${checked ? ' checked' : ''}`} onClick={(e)=>{e.stopPropagation(); onChange && onChange(!checked);}}>
    <Icon name="check" size={10}/>
  </span>
);

// Items with hidden: true (an action the current role may not take) are left out, and so
// is a divider left at either end; with nothing left the menu isn't drawn.
const RowMenu = ({ items }) => {
  const [open, setOpen] = React.useState(false);
  const shown = items.filter(it => !it.hidden).filter((it, i, a) => !(it.divider && (i === 0 || i === a.length - 1 || a[i - 1].divider)));
  const ref = React.useRef();
  React.useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!shown.length) return null;
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-block' }} className="row-actions">
      <button className="row-actions-btn" onClick={(e)=>{e.stopPropagation(); setOpen(!open);}}>
        <Icon name="more-horizontal" size={16}/>
      </button>
      {open && (
        <div className="menu-pop" style={{ right: 0, top: 32 }} onClick={(e)=>e.stopPropagation()}>
          {shown.map((it, i) => it.divider ? <div key={i} className="menu-divider"/> : (
            <button key={i} className={`menu-item${it.danger ? ' danger' : ''}`} onClick={()=>{setOpen(false); it.onClick && it.onClick();}}>
              <Icon name={it.icon} size={14}/> {it.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
};

const PageHeader = ({ title, sub, actions }) => (
  <div className="page-header">
    <div>
      <h1 className="page-title">{title}</h1>
      {sub && <div className="page-sub">{sub}</div>}
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </div>
);

const FilterToolbar = ({ search, setSearch, chips = [], onAddFilter, onChipRemove, exports = true, extra }) => (
  <div className="toolbar">
    <div className="input-search">
      <Icon name="search" size={14}/>
      <input value={search || ''} onChange={(e)=>setSearch && setSearch(e.target.value)} placeholder="Search…"/>
    </div>
    {chips.map((c, i) => (
      <span className="chip" key={i}>
        <span><span style={{color:'var(--slate-500)'}}>{c.label}:</span> {c.value}</span>
        <button className="x" onClick={() => onChipRemove && onChipRemove(i)}><Icon name="x" size={12}/></button>
      </span>
    ))}
    <button className="chip-add" onClick={onAddFilter}>
      <Icon name="plus" size={11}/> Add filter
    </button>
    <div className="toolbar-right">
      {extra}
      {exports && (
        <span className="export-group">
          <button className="btn btn-ghost btn-sm">CSV</button>
          <button className="btn btn-ghost btn-sm">Excel</button>
          <button className="btn btn-ghost btn-sm">PDF</button>
        </span>
      )}
    </div>
  </div>
);

const Pager = ({ total = 243, page = 1, perPage = 25, onPage, onPerPage }) => {
  const pages = Math.max(1, Math.ceil(total/perPage));
  const view = [];
  const cur = Math.min(page, pages);
  const start = total ? (cur-1)*perPage + 1 : 0;
  const end = Math.min(cur*perPage, total);
  // Page links come from the result set: every page when there are five or fewer,
  // otherwise 1 2 3 … last (or 1 … current … last once past page 3).
  if (pages <= 5) for (let p = 1; p <= pages; p++) view.push(p);
  else if (cur <= 3 || cur === pages) view.push(1, 2, 3, '…', pages);
  else view.push(1, '…', cur, '…', pages);
  return (
    <div className="pager">
      <span>Showing {start}–{end} of {total} results</span>
      <div className="pager-pages">
        <select value={perPage} onChange={(e)=>onPerPage&&onPerPage(Number(e.target.value))}><option>10</option><option>25</option><option>50</option></select>
        <button onClick={()=>onPage&&cur>1&&onPage(cur-1)}><Icon name="chevron-left" size={14}/></button>
        {view.map((p,i) => p === '…'
          ? <span key={i} style={{padding:'0 4px'}}>…</span>
          : <button key={i} className={p===cur?'active':''} onClick={()=>onPage&&onPage(p)}>{p}</button>)}
        <button onClick={()=>onPage&&cur<pages&&onPage(cur+1)}><Icon name="chevron-right" size={14}/></button>
      </div>
    </div>
  );
};

// Paging for a list: the rows on the current page and the shared Pager under the table.
// 25 rows a page by default; the page resets to 1 whenever the result set changes.
// List state that survives leaving the page: a list's search, filters and page are kept per
// address for the browser session, so going back from a record finds the list as it was.
const listKey = (name) => 'mg.list:' + String(window.location.hash).split('?')[0] + ':' + name;
const readSticky = (name, init) => {
  try { const v = sessionStorage.getItem(listKey(name)); if (v !== null) return JSON.parse(v); } catch (e) {}
  return typeof init === 'function' ? init() : init;
};
const useSticky = (name, init) => {
  const [v, setV] = React.useState(() => readSticky(name, init));
  const k = React.useRef(listKey(name));
  const set = React.useCallback((x) => setV(prev => {
    const nv = typeof x === 'function' ? x(prev) : x;
    try { sessionStorage.setItem(k.current, JSON.stringify(nv)); } catch (e) {}
    return nv;
  }), []);
  return [v, set];
};

const usePaged = (rows, resetKey = '', name = 'pager') => {
  const key = rows.length + '|' + resetKey;
  const [saved, setSaved] = useSticky(name, { key, page: 1, perPage: MG.PER_PAGE });
  const page = saved.key === key ? saved.page : 1, perPage = saved.perPage || MG.PER_PAGE;
  const setPage = (n) => setSaved(s => ({ ...s, key, page: typeof n === 'function' ? n(page) : n }));
  const setPerPage = (n) => setSaved(s => ({ ...s, key, perPage: n, page: 1 }));
  const shown = MG.pageOf(rows, page, perPage);
  const pager = <Pager total={rows.length} page={page} perPage={perPage} onPage={setPage} onPerPage={(n)=>{ setPerPage(n); setPage(1); }}/>;
  return [shown, pager, setPage];
};

// The one tab style (the underline tabs from Enquiries). Each tab is a route, so tabs can
// be linked to and the browser's back button works.
// The one tab style. If the row is wider than the page it scrolls sideways, and a fade
// shows on whichever edge has more tabs beyond it.
const ModuleTabs = ({ tabs, active, onNavigate, onSelect }) => {
  const ref = React.useRef(null);
  const [fade, setFade] = React.useState({ l: false, r: false });
  const measure = React.useCallback(() => {
    const el = ref.current; if (!el) return;
    const l = el.scrollLeft > 1, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setFade(f => (f.l === l && f.r === r ? f : { l, r }));
  }, []);
  React.useEffect(() => {
    measure();
    const el = ref.current;
    const act = el && el.querySelector('.tab.active');
    if (act && (act.offsetLeft + act.offsetWidth > el.clientWidth)) { el.scrollLeft = act.offsetLeft - 24; measure(); }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, tabs.length, active]);
  return (
    <div className={`tabs-wrap${fade.l ? ' fade-l' : ''}${fade.r ? ' fade-r' : ''}`}>
      <div className="tabs" ref={ref} onScroll={measure}>
        {tabs.map(t => (
          <button key={t.id} className={`tab${active===t.id?' active':''}`} onClick={() => onSelect ? onSelect(t.id) : onNavigate && onNavigate(t.route)}>
            {t.warn && <span className="warn"/>}{t.icon && <Icon name={t.icon} size={13}/>}{t.label}{t.ct !== null && t.ct !== undefined && <span className="ct">{t.ct}</span>}
          </button>
        ))}
      </div>
    </div>
  );
};

const EmptyState = ({ icon = "inbox", title, sub, action }) => (
  <div className="empty">
    <div className="empty-icon"><Icon name={icon} size={28}/></div>
    <h3>{title}</h3>
    {sub && <p>{sub}</p>}
    {action}
  </div>
);

const Drawer = ({ open, onClose, title, children, footer, width = 480 }) => (
  <>
    <div className={`drawer-bg${open ? ' open' : ''}`} onClick={onClose}/>
    <div className={`drawer${open ? ' open' : ''}`} style={{ width }}>
      <div className="drawer-hd">
        <h3>{title}</h3>
        <button className="row-actions-btn" onClick={onClose}><Icon name="x" size={16}/></button>
      </div>
      <div className="drawer-bd">{children}</div>
      {footer && <div className="drawer-ft">{footer}</div>}
    </div>
  </>
);

const Toggle = ({ on, onChange }) => (
  <span className={`toggle${on ? ' on' : ''}`} onClick={()=>onChange&&onChange(!on)}/>
);

Object.assign(window, { useSticky, Badge, Avatar, StatusBadge, TypeBadge, Checkbox, RowMenu, PageHeader, FilterToolbar, Pager, usePaged, ModuleTabs, EmptyState, Drawer, Toggle });
