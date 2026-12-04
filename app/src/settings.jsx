// ===== SETTINGS: Company, Master data (merged), Integrations =====

// ---------- Company (list-page pattern) ----------
const CompanySettings = () => {
  const rows = MG.companyRows();
  return (
    <>
      <PageHeader title="Company" sub={`${rows.length} ${rows.length === 1 ? 'company' : 'companies'} · settings every figure in the app is worked out with`}/>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead><tr>
              <th>Code</th><th>Name</th><th>Job Prefix</th><th>Accounting</th><th>VAT Rate</th><th>Deposit</th><th>Financial Year Starts</th>
              <th style={{ textAlign: 'right' }}>Customers</th><th style={{ textAlign: 'right' }}>Jobs</th><th style={{ width: 40 }}></th>
            </tr></thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id}>
                  <td data-label="Code" className="cell-mono">{c.id}</td>
                  <td data-label="Name" className="cell-bold full">{c.name}</td>
                  <td data-label="Prefix" className="cell-mono">{c.prefix}</td>
                  <td data-label="Accounting"><Badge variant="sky">{c.accounting}</Badge></td>
                  <td data-label="VAT">{c.vat}</td>
                  <td data-label="Deposit">{c.deposit}</td>
                  <td data-label="FY start">{c.fyStart}</td>
                  <td data-label="Customers" className="cell-num">{c.customers}</td>
                  <td data-label="Jobs" className="cell-num">{c.jobs}</td>
                  <td className="actions"><RowMenu items={[{ icon: 'pencil', label: 'Edit' }]}/></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager total={rows.length} page={1} perPage={MG.PER_PAGE}/>
      </div>
    </>
  );
};

// ---------- Master data: the one lookup-values page ----------
// Merges the old Admin › Master Data, Sales › Master Data and Staff Records › Master Data.
// Sales ids are kept (old sales-master-* links redirect here); the others are prefixed so
// no two lists share an id. "Sales Target Types" (Monthly / Quarterly / Annual) was dropped:
// targets are monthly only now. Quote logos and Suppliers were removed too (see NOT_LOOKUPS).
const toItems = (arr) => arr.map(x => (typeof x === 'string' ? { d: x } : x));
const ALL_MASTER = (() => {
  const out = {};
  const add = (group, cats, prefix) => { out[group] = (out[group] || []).concat(cats.map(c => ({ ...c, id: prefix + c.id, items: toItems(c.items) }))); };
  // Quote logos and Suppliers are real records, edited only in Quote templates and
  // Inventory › Suppliers, so they are not lookup lists here.
  const NOT_LOOKUPS = ['tgt', 'logo', 'sup'];
  for (const [g, cats] of Object.entries(MASTER_CATEGORIES)) add(g, cats.filter(c => !NOT_LOOKUPS.includes(c.id)), 'sys-');
  for (const [g, cats] of Object.entries(SALES_MASTER)) add(g === 'Targets' ? 'Sales' : g, cats, '');
  add('Team', Object.values(STAFF_MASTER).flat(), 'team-');
  const order = ['Customers', 'Enquiries', 'Interactions', 'Sales', 'Projects', 'Factory', 'Stock', 'Team'];
  return Object.fromEntries(order.filter(g => out[g]).map(g => [g, out[g]]));
})();
const masterCategory = (id) => Object.values(ALL_MASTER).flat().find(c => c.id === id) || null;

const MasterData = ({ onNavigate }) => {
  const [active, setActive] = React.useState('sys-cust');
  const activeCat = masterCategory(active);
  const [pageRows, pager] = usePaged(activeCat ? activeCat.items : [], active);
  return (
    <>
      <PageHeader title="Master Data" sub="System reference tables and lookup values"/>
      <div className="md-grid" style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16, alignItems: 'flex-start' }}>
        <div className="card" style={{ padding: '8px 0' }}>
          {Object.entries(ALL_MASTER).map(([group, cats]) => (
            <div key={group} style={{ marginBottom: 6 }}>
              <div style={{ padding: '8px 14px 4px', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--slate-500)' }}>{group}</div>
              {cats.map(c => (
                <button key={c.id}
                  onClick={() => setActive(c.id)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', textAlign: 'left',
                    padding: '8px 14px',
                    borderLeft: active === c.id ? '3px solid var(--sky)' : '3px solid transparent',
                    background: active === c.id ? 'var(--sky-50)' : 'transparent',
                    fontSize: 13, fontWeight: active === c.id ? 600 : 400,
                    color: active === c.id ? 'var(--text)' : 'var(--slate-700)'
                  }}>
                  <span>{c.label}</span>
                  <span style={{ fontSize: 11, padding: '0 6px', background: 'var(--slate-100)', borderRadius: 999, color: 'var(--slate-600)' }}>{c.items.length}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-hd">
            <h3>{activeCat?.label}</h3>
            <button className="btn btn-primary btn-sm" onClick={() => onNavigate && onNavigate('master-data-new-' + active)}><Icon name="plus" size={12}/> Add New</button>
          </div>
          <table className="data">
            <thead><tr><th style={{ width: 48 }}>#</th><th>Description</th><th style={{ width: 120, textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {pageRows.map((it, i) => (
                <tr key={i}>
                  <td style={{ color: 'var(--slate-500)', fontFamily: 'var(--mono)', fontSize: 12 }}>{String(activeCat.items.indexOf(it) + 1).padStart(2, '0')}</td>
                  <td>{it.d}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="row-actions-btn" style={{ opacity: 1 }} onClick={() => onNavigate && onNavigate('master-data-edit-' + active)}><Icon name="pencil" size={13}/></button>
                    <button className="row-actions-btn" style={{ opacity: 1, color: 'var(--red)' }}><Icon name="trash" size={13}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pager}
        </div>
      </div>
      <style>{`@media(max-width:900px){ .md-grid{ grid-template-columns:1fr !important; } }`}</style>
    </>
  );
};

// ---------- Integrations ----------
// The accounting connection (was the header of Accounting Sync) and the Sage booking
// settings (was Projects › Sage Settings). Sync results per invoice are on Money › Invoices.
const Integrations = ({ onNavigate }) => {
  const [platform, setPlatform] = React.useState('sage');
  const P = platform === 'sage' ? { name: 'Sage Accounting', short: 'Sage' } : { name: 'Xero', short: 'Xero' };
  const S = MG.syncIssueCounts();
  return (
    <>
      <PageHeader title="Integrations" sub="Connections to your accounting system"
        actions={<>
          <span className="seg" role="group" aria-label="Accounting platform">
            <button className={platform === 'sage' ? 'active' : ''} onClick={() => setPlatform('sage')}>Sage Accounting</button>
            <button className={platform === 'xero' ? 'active' : ''} onClick={() => setPlatform('xero')}>Xero</button>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--slate-600)', padding: '6px 12px', background: 'var(--emerald-light)', borderRadius: 8 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--emerald)' }}/>{P.short} connected
          </span>
          {mgCanAct('sync.accounting') && <button className="btn btn-secondary"><Icon name="refresh" size={14}/> Sync now</button>}
        </>}/>
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 16 }}>
        <div className="kpi"><div className="kpi-icon" style={{ background: 'var(--emerald-light)', color: 'var(--emerald)' }}><Icon name="check" size={16}/></div><div className="kpi-label">Invoices Synced</div><div className="kpi-value">{S.synced} / {S.total}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{ background: 'var(--amber-light)', color: 'var(--amber)' }}><Icon name="clock" size={16}/></div><div className="kpi-label">Pending</div><div className="kpi-value">{S.pending}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{ background: 'var(--red-light)', color: 'var(--red)' }}><Icon name="alert-triangle" size={16}/></div><div className="kpi-label">Errors</div><div className="kpi-value">{S.errors}</div>
          {(S.errors + S.pending) > 0 && <div className="kpi-delta"><a href="#invoices/sync-issues" onClick={(e) => { e.preventDefault(); onNavigate('invoices/sync-issues'); }}>View in Invoices →</a></div>}</div>
      </div>
      <SageSettingsCard/>
    </>
  );
};

// ---------- Users & roles › Roles & permissions (read-only) ----------
// The matrix from data/permissions.js: role × module × (view, create, edit, approve).
const ACTION_SHORT = { view: 'V', create: 'C', edit: 'E', approve: 'A' };
const RolesMatrix = ({ onNavigate }) => {
  const P = MGPERM;
  const people = MG.userRows().filter(u => u.active);
  const [focus, setFocus] = React.useState(null);
  const groups = [...new Set(P.MODULES.map(m => m.group))];
  return (
    <>
      <PageHeader title="Users & roles" sub="What each role can see and do · read-only"/>
      <ModuleTabs tabs={USERS_TABS} active="roles" onNavigate={onNavigate}/>
      <div className="summary-strip" style={{ flexWrap: 'wrap' }}>
        {P.ROLES.map(r => (
          <span key={r.id} title={r.blurb}><Badge variant={ROLE_BADGE[r.id]}>{r.label}</Badge> <strong>{people.filter(u => u.appRole === r.id).length}</strong> <span className="lbl">{people.filter(u => u.appRole === r.id).length === 1 ? 'user' : 'users'}</span></span>
        ))}
        <span style={{ marginLeft: 'auto' }}><span className="lbl">V</span> view · <span className="lbl">C</span> create · <span className="lbl">E</span> edit · <span className="lbl">A</span> approve</span>
      </div>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data perm-matrix">
            <thead><tr>
              <th>Module</th>
              {P.ROLES.map(r => (
                <th key={r.id} className={focus === r.id ? 'focus' : ''} onMouseEnter={() => setFocus(r.id)} onMouseLeave={() => setFocus(null)} title={r.blurb}>{r.label}</th>
              ))}
            </tr></thead>
            <tbody>
              {groups.map(g => (
                <React.Fragment key={g}>
                  <tr className="group-row"><td colSpan={P.ROLES.length + 1} style={{ background: 'var(--slate-50)', fontSize: 11.5, fontWeight: 600, color: 'var(--slate-600)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{g}</td></tr>
                  {P.MODULES.filter(m => m.group === g).map(m => (
                    <tr key={m.id}>
                      <td style={{ fontWeight: 500 }}>{m.label}</td>
                      {P.ROLES.map(r => {
                        const c = P.MATRIX[r.id][m.id];
                        return (
                          <td key={r.id} className={focus === r.id ? 'focus' : ''}>
                            {c.view
                              ? <span className="perm-cell">{P.ACTIONS.map(a => <span key={a} className={`perm ${c[a] ? 'on' : 'off'}`} title={`${a}: ${c[a] ? 'yes' : 'no'}`}>{ACTION_SHORT[a]}</span>)}</span>
                              : <span style={{ color: 'var(--slate-300)' }}>No access</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
              <tr className="group-row"><td colSpan={P.ROLES.length + 1} style={{ background: 'var(--slate-50)', fontSize: 11.5, fontWeight: 600, color: 'var(--slate-600)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Fields</td></tr>
              <tr>
                <td style={{ fontWeight: 500 }}>Cost, labour cost, GP% and margin</td>
                {P.ROLES.map(r => <td key={r.id} className={focus === r.id ? 'focus' : ''}>{P.seesCost(r.id) ? <Badge variant="emerald">Visible</Badge> : <Badge variant="red">Hidden</Badge>}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div style={{ marginTop: 12, fontSize: 12, color: 'var(--slate-500)' }}>
        Users get their role from their job title: Sales Manager → Sales manager, Sales Rep → Sales rep, Foreman → Operations, Bookkeeper → Finance, Factory Lead → Factory. The account holder is the Owner. Use <b>View as</b> in the account menu (top right) to see the app as any role.
      </div>
    </>
  );
};

Object.assign(window, { CompanySettings, MasterData, Integrations, masterCategory, RolesMatrix });
