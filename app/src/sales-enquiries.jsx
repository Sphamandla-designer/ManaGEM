// ===== SALES ENQUIRIES =====
// Every job, newest enquiry first, from the dataset (data/views.js).
const ENQUIRIES = MG.enquiryRows();

// Tab membership comes from the job's derived stage (ASSUMPTIONS.md 6):
// open = enquiry, inspection or quote; not quoted = no quote issued yet;
// opportunities = quotes out and still valid; closed = invoiced, paid, lost or cancelled.
const TAB_FILTERS = {
  open:   (e) => e.isOpen,
  notq:   (e) => e.isNotQuoted,
  opp:    (e) => e.isOpportunity,
  all:    () => true,
  closed: (e) => e.isClosed
};

const TAB_META = {
  open:   { title: 'Open Enquiries',          sub: 'Active leads in your pipeline' },
  notq:   { title: 'Not Quoted',              sub: 'Enquiries awaiting a quote' },
  opp:    { title: 'Opportunities',           sub: 'Quoted and scheduled — ready to close' },
  all:    { title: 'All Sales',               sub: 'Every enquiry across all stages' },
  closed: { title: 'Closed (Won / Cancelled)',sub: 'Invoiced or cancelled enquiries' }
};

const Enquiries = ({ onNavigate }) => {
  const [tab, setTab] = React.useState('open');
  const [stage, setStage] = React.useState(null);
  const [search, setSearch] = React.useState('');
  const [period, setPeriod] = React.useState({ kind: 'preset', preset: 'month' });

  const [page, setPage] = React.useState(1);
  // The pipeline strip counts every live job by its pipeline column.
  const stages = MG.PIPELINE_STAGES.map(id => ({ id, label: id, ct: ENQUIRIES.filter(e => e.stage === id).length }));

  const tabCounts = {
    open: ENQUIRIES.filter(TAB_FILTERS.open).length,
    notq: ENQUIRIES.filter(TAB_FILTERS.notq).length,
    opp:  ENQUIRIES.filter(TAB_FILTERS.opp).length,
    all:  ENQUIRIES.length,
    closed: ENQUIRIES.filter(TAB_FILTERS.closed).length
  };

  // A pipeline column shows every job in that column (the strip spans the whole pipeline).
  let filtered = stage && tab === 'open' ? ENQUIRIES.filter(e => e.stage === stage) : ENQUIRIES.filter(TAB_FILTERS[tab]);
  if (search) filtered = filtered.filter(e => (e.ref + e.customer + e.subject).toLowerCase().includes(search.toLowerCase()));

  const pageRows = MG.pageOf(filtered, page);

  const showPipeline = tab === 'open';
  const meta = TAB_META[tab];

  return (
    <>
      <PageHeader
        title={meta.title}
        sub={meta.sub}
        actions={<button className="btn btn-primary" onClick={() => onNavigate && onNavigate('new-enquiry')}><Icon name="plus" size={14}/> New Enquiry</button>}
      />
      <div className="tabs">
        {[
          { id: 'open', l: 'Open' },
          { id: 'notq', l: 'Not Quoted' },
          { id: 'opp', l: 'Opportunities' },
          { id: 'all', l: 'All Sales' },
          { id: 'closed', l: 'Closed' }
        ].map(t => (
          <button key={t.id} className={`tab${tab===t.id?' active':''}`} onClick={() => { setTab(t.id); setStage(null); setPage(1); }}>
            {t.l}<span className="ct">{tabCounts[t.id]}</span>
          </button>
        ))}
      </div>

      {showPipeline && (
        <div className="pipeline">
          {stages.map((s, i) => (
            <div key={s.id} className={`pipeline-cell${stage===s.id?' active':''}`} onClick={() => { setStage(stage===s.id?null:s.id); setPage(1); }}>
              <div className="lbl">{s.label}</div>
              <div className="ct">{s.ct}</div>
              {i < stages.length-1 && <span className="arrow"/>}
            </div>
          ))}
        </div>
      )}

      <FilterToolbar
        search={search} setSearch={(v) => { setSearch(v); setPage(1); }}
        chips={[
          { label: 'Sales Rep', value: 'All' },
          { label: 'Area', value: 'All' },
          { label: 'Type', value: 'All' }
        ]}
        onChipRemove={() => {}}
        extra={<DateRangePicker value={period} onChange={setPeriod}/>}
      />

      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead>
              <tr>
                <th style={{ width: 36 }}><Checkbox/></th>
                <th>Ref No</th>
                <th>Quote No</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Subject</th>
                <th>Area</th>
                <th>Type</th>
                <th>Warr.</th>
                <th>Status</th>
                <th>Sales Rep</th>
                <th style={{ width: 40 }}></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map(e => (
                <tr key={e.ref} onClick={() => { MG.select('job', e.seq); onNavigate('enquiry-detail'); }} style={{ cursor: 'pointer' }}>
                  <td onClick={(ev)=>ev.stopPropagation()}><Checkbox/></td>
                  <td data-label="Ref" className="cell-mono link" style={{ fontWeight: 600 }}>{e.ref}</td>
                  <td data-label="Quote" className="cell-mono">{e.quote}</td>
                  <td data-label="Date" style={{ color: 'var(--slate-600)' }}>{e.date}</td>
                  <td data-label="Customer" className="cell-bold full">{e.customer}</td>
                  <td data-label="Subject" title={e.subject} style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--slate-700)' }}>{e.subject}</td>
                  <td data-label="Area" style={{ color: 'var(--slate-600)' }}>{e.area}</td>
                  <td data-label="Type"><TypeBadge type={e.type}/></td>
                  <td data-label="Warr.">{e.warranty ? <Icon name="shield-check" size={14} style={{ color: 'var(--emerald)' }}/> : <span style={{color:'var(--slate-300)'}}>—</span>}</td>
                  <td data-label="Status"><StatusBadge status={e.status}/></td>
                  <td data-label="Rep"><div className="av-row"><Avatar name={e.rep}/><span style={{fontSize:12.5}}>{e.rep}</span></div></td>
                  <td className="actions">
                    <RowMenu items={[
                      { icon: 'pencil', label: 'Edit Enquiry' },
                      { icon: 'eye', label: 'View Quote' },
                      { icon: 'file-text', label: 'Create Invoice' },
                      { divider: true },
                      { icon: 'trash', label: 'Delete', danger: true }
                    ]}/>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager total={filtered.length} page={page} onPage={setPage}/>
      </div>
    </>
  );
};

window.Enquiries = Enquiries;
