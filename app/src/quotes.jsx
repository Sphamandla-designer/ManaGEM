// ===== QUOTES (Sell › Quotes) =====
// One row per quote, from the dataset (data/views.js quoteRows). Each row shows the version
// that counts; clicking it opens the job's enquiry detail, where the quote lives.
let ALL_QUOTE_ROWS = MG.quoteRows();

const Quotes = ({ tab = 'open', onNavigate }) => {
  const [search, setSearch] = useSticky('search', '');
  // Sales reps start on their own quotes ("Mine"); they can switch to All.
  const [mine, setMine] = useMine();
  const MINE = mine && mgSells() ? mgMineSeqs() : null;
  const QUOTE_ROWS = MINE ? ALL_QUOTE_ROWS.filter(r => MINE.has(r.seq)) : ALL_QUOTE_ROWS;
  const tabs = [
    { id: 'open', label: 'Open', route: 'quotes' },
    { id: 'accepted', label: 'Accepted', route: 'quotes/accepted' },
    { id: 'declined', label: 'Declined', route: 'quotes/declined' },
    { id: 'expired', label: 'Expired', route: 'quotes/expired' },
    { id: 'all', label: 'All', route: 'quotes/all' }
  ].map(t => ({ ...t, ct: QUOTE_ROWS.filter(MG.QUOTE_TABS[t.id]).length }));

  const q = search.toLowerCase();
  const rows = QUOTE_ROWS.filter(MG.QUOTE_TABS[tab])
    .filter(r => !search || (r.ref + r.job + r.customer + r.title).toLowerCase().includes(q));
  const [pageRows, pager] = usePaged(rows, tab);

  const open = QUOTE_ROWS.filter(MG.QUOTE_TABS.open);
  const openValue = open.reduce((s, r) => s + r.value, 0);
  const soon = open.filter(r => r.daysLeft !== null && r.daysLeft <= MG.TASK_DAYS).length;
  const openJob = (seq) => { MG.select('job', seq); onNavigate('enquiry-detail'); };

  return (
    <>
      <PageHeader title="Quotes" sub={`${open.length} open · ${MG.formatMoney(openValue)} awaiting the customer`}
        actions={<button className="btn btn-secondary"><Icon name="download" size={14}/> Export</button>}/>
      <ModuleTabs tabs={tabs} active={tab} onNavigate={onNavigate}/>
      {tab === 'open' && (
        <div className="summary-strip">
          <span><span className="lbl">Open</span> <strong>{open.length}</strong></span>
          <span><span className="lbl">Value</span> <strong>{MG.formatMoney(openValue)}</strong></span>
          <span><span className="lbl">Expiring within {MG.TASK_DAYS} days</span> <strong style={{ color: soon ? 'var(--amber)' : undefined }}>{soon}</strong></span>
        </div>
      )}
      <FilterToolbar search={search} setSearch={setSearch}
        chips={[{ label: 'Sales Rep', value: MINE ? `${mgMe().name} (mine)` : 'All' }, { label: 'Customer', value: 'All' }]}
        onChipRemove={(i) => { if (i === 0) setMine(false); }} extra={<MineToggle mine={!!MINE} setMine={setMine}/>}/>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead><tr>
              <th>Quote</th><th>Version</th><th>Job</th><th>Customer</th>
              <th style={{ textAlign: 'right' }}>Value</th><th>Issued</th><th>Expires</th><th>Status</th><th>Sales Rep</th>
              <th style={{ width: 40 }}></th>
            </tr></thead>
            <tbody>
              {pageRows.map(r => (
                <tr key={r.ref} onClick={() => openJob(r.seq)} style={{ cursor: 'pointer' }}>
                  <td data-label="Quote" className="cell-mono link" style={{ fontWeight: 600 }}>{r.ref}</td>
                  <td data-label="Version" className="cell-mono" style={{ color: 'var(--slate-600)' }}>{r.version}{r.versions > 1 && <span style={{ color: 'var(--slate-400)' }}> of {r.versions}</span>}</td>
                  <td data-label="Job" className="full">
                    <div className="mono" style={{ fontSize: 12, color: 'var(--sky)' }}>{r.job}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--slate-500)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.title}>{r.title}</div>
                  </td>
                  <td data-label="Customer" className="cell-bold">{r.customer}</td>
                  <td data-label="Value" className="cell-num" style={{ fontWeight: 600 }}>{MG.formatMoney(r.value)}</td>
                  <td data-label="Issued" style={{ color: 'var(--slate-600)', fontSize: 12 }}>{r.issued}</td>
                  <td data-label="Expires" style={{ fontSize: 12, color: r.daysLeft !== null && r.daysLeft <= MG.TASK_DAYS ? 'var(--amber)' : 'var(--slate-600)', fontWeight: r.daysLeft !== null && r.daysLeft <= MG.TASK_DAYS ? 600 : 400 }}>{r.expires}</td>
                  <td data-label="Status"><StatusBadge status={r.status}/></td>
                  <td data-label="Rep"><div className="av-row"><Avatar name={r.rep}/><span style={{ fontSize: 12.5 }}>{r.rep}</span></div></td>
                  <td className="actions" onClick={(ev) => ev.stopPropagation()}>
                    <RowMenu items={[
                      { icon: 'eye', label: 'Open Job', onClick: () => openJob(r.seq) },
                      { icon: 'file-text', label: 'Generate Quote PDF' },
                      { hidden: !mgCanAct('quote.send'), icon: 'send', label: 'Send to Customer' }
                    ]}/>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0
          ? <EmptyState icon="file-text" title="No quotes here" sub="Nothing matches this tab and search."/>
          : null}
        {pager}
      </div>
    </>
  );
};

// ===== MY TASKS (Home › My tasks) =====
// Built from the data (data/views.js myTasks): each group is a rule, each row links to its record.
const MyTasks = ({ onNavigate }) => {
  const groups = mgTasks();  // only the groups this role acts on
  const total = groups.reduce((s, g) => s + g.rows.length, 0);
  const [only, setOnly] = React.useState(null);
  const tabs = [{ id: null, label: 'All', ct: total }, ...groups.map(g => ({ id: g.key, label: g.short, ct: g.rows.length }))];
  const shown = groups.filter(g => !only || g.key === only);
  // One paged list across the groups: rows keep their group heading.
  const flat = shown.flatMap(g => g.rows.map(r => ({ ...r, group: g })));
  const [pageRows, pager] = usePaged(flat, String(only));
  return (
    <>
      <PageHeader title="My tasks" sub={`${total} things need someone to act · as at ${MG.fmtDay(MG.today)}`}/>
      <ModuleTabs tabs={tabs.map(t => ({ ...t, id: String(t.id) }))} active={String(only)} onSelect={(id) => setOnly(id === 'null' ? null : id)}/>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead><tr><th>Record</th><th>Customer / job</th><th>Why</th><th>When</th><th style={{ width: 40 }}></th></tr></thead>
            <tbody>
              {pageRows.map((r, i) => {
                const head = i === 0 || pageRows[i - 1].group.key !== r.group.key;
                return (
                  <React.Fragment key={r.group.key + r.id}>
                    {head && (
                      <tr className="group-row">
                        <td colSpan={5} style={{ background: 'var(--slate-50)', fontSize: 11.5, fontWeight: 600, color: 'var(--slate-600)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name={r.group.icon} size={12}/> {r.group.label} · {r.group.rows.length}</span>
                        </td>
                      </tr>
                    )}
                    <tr onClick={() => openTask(r, onNavigate)} style={{ cursor: 'pointer' }}>
                      <td data-label="Record" className="cell-mono link" style={{ fontWeight: 600 }}>{r.ref}</td>
                      <td data-label="Customer" className="full" style={{ fontWeight: 500 }}>{r.title}</td>
                      <td data-label="Why" style={{ color: 'var(--slate-700)' }}>{r.sub}</td>
                      <td data-label="When" style={{ color: 'var(--slate-600)', fontSize: 12 }}>{r.when}</td>
                      <td className="actions"><Icon name="chevron-right" size={14} style={{ color: 'var(--slate-400)' }}/></td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {flat.length === 0 && <EmptyState icon="check-circle" title="Nothing to do" sub="No records match this rule today."/>}
        {pager}
      </div>
      {!only && groups.some(g => !g.rows.length) && (
        <div style={{ marginTop: 12, fontSize: 12, color: 'var(--slate-500)' }}>
          Nothing today for: {groups.filter(g => !g.rows.length).map(g => g.label).join(' · ')}
        </div>
      )}
    </>
  );
};

Object.assign(window, { Quotes, MyTasks });
