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
          <button className="btn btn-secondary"><Icon name="refresh" size={14}/> Sync now</button>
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

Object.assign(window, { CompanySettings, MasterData, Integrations, masterCategory });
