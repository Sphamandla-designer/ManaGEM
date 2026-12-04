// ===== SALES ENQUIRIES =====
// Every job, newest enquiry first, from the dataset (data/views.js).
let ALL_ENQUIRIES = MG.enquiryRows();

// Closed Enquiries is now the Won and Lost tabs: won = quote accepted; lost = lost or
// cancelled (data/views.js closedRows).
let ALL_CLOSED = MG.closedRows();

// Tab membership comes from the job's derived stage (ASSUMPTIONS.md 6): open = enquiry,
// inspection or quote.
const TAB_META = {
  open: { title: 'Enquiries', sub: 'Active leads in your pipeline' },
  won:  { title: 'Enquiries', sub: 'Quotes accepted, newest first' },
  lost: { title: 'Enquiries', sub: 'Lost and cancelled enquiries, newest first' },
  all:  { title: 'Enquiries', sub: 'Every enquiry across all stages' }
};

const Enquiries = ({ tab = 'open', onNavigate }) => {
  const [stage, setStage] = useSticky('stage', null);
  const [search, setSearch] = useSticky('search', '');
  const [period, setPeriod] = React.useState({ kind: 'preset', preset: 'month' });
  // Sales reps start on their own enquiries ("Mine"); they can switch to All.
  const [mine, setMine] = useMine();
  const MINE = mine && mgSells() ? mgMineSeqs() : null;
  const ENQUIRIES = MINE ? ALL_ENQUIRIES.filter(e => MINE.has(e.seq)) : ALL_ENQUIRIES;
  const CLOSED_ROWS = MINE ? ALL_CLOSED.filter(e => MINE.has(e.seq)) : ALL_CLOSED;

  // The pipeline strip counts every live job by its pipeline column.
  const stages = MG.PIPELINE_STAGES.map(id => ({ id, label: id, ct: ENQUIRIES.filter(e => e.stage === id).length }));
  const won = CLOSED_ROWS.filter(c => c.outcome === 'Won');
  const lost = CLOSED_ROWS.filter(c => c.outcome !== 'Won');
  const tabs = [
    { id: 'open', label: 'Open', route: 'enquiries', ct: ENQUIRIES.filter(e => e.isOpen).length },
    { id: 'won', label: 'Won', route: 'enquiries/won', ct: won.length },
    { id: 'lost', label: 'Lost', route: 'enquiries/lost', ct: lost.length },
    { id: 'all', label: 'All', route: 'enquiries/all', ct: ENQUIRIES.length }
  ];
  const closedTab = tab === 'won' || tab === 'lost';

  // A pipeline column shows every job in that column (the strip spans the whole pipeline).
  const q = search.toLowerCase();
  let filtered = tab === 'open' ? (stage ? ENQUIRIES.filter(e => e.stage === stage) : ENQUIRIES.filter(e => e.isOpen)) : ENQUIRIES;
  if (search) filtered = filtered.filter(e => (e.ref + e.customer + e.subject).toLowerCase().includes(q));
  let closed = tab === 'won' ? won : lost;
  if (search) closed = closed.filter(c => (c.ref + c.cust + c.subject).toLowerCase().includes(q));

  const [pageRows, pager] = usePaged(closedTab ? closed : filtered, tab + '|' + stage);
  const openJob = (seq) => { MG.select('job', seq); onNavigate('enquiry-detail'); };

  const showPipeline = tab === 'open';
  const meta = TAB_META[tab];
  const wonValue = won.reduce((s, c) => s + c.value, 0);

  return (
    <>
      <PageHeader
        title={meta.title}
        sub={meta.sub}
        actions={<button className="btn btn-primary" onClick={() => onNavigate && onNavigate('new-enquiry')}><Icon name="plus" size={14}/> New Enquiry</button>}
      />
      <ModuleTabs tabs={tabs} active={tab} onNavigate={(r) => { setStage(null); onNavigate(r); }}/>

      {showPipeline && (
        <div className="pipeline">
          {stages.map((s, i) => (
            <div key={s.id} className={`pipeline-cell${stage===s.id?' active':''}`} onClick={() => setStage(stage===s.id?null:s.id)}>
              <div className="lbl">{s.label}</div>
              <div className="ct">{s.ct}</div>
              {i < stages.length-1 && <span className="arrow"/>}
            </div>
          ))}
        </div>
      )}

      <FilterToolbar
        search={search} setSearch={setSearch}
        chips={[
          { label: 'Sales Rep', value: MINE ? `${mgMe().name} (mine)` : 'All' },
          { label: 'Area', value: 'All' },
          { label: 'Type', value: 'All' }
        ]}
        onChipRemove={(i) => { if (i === 0) setMine(false); }}
        extra={<><MineToggle mine={!!MINE} setMine={setMine}/><DateRangePicker value={period} onChange={setPeriod}/></>}
      />

      {closedTab && (
        <div className="summary-strip">
          <span><span className="lbl">Won</span> <strong>{won.length}</strong> · {MG.formatMoney(wonValue * 100)}</span>
          <span><span className="lbl">Lost</span> <strong>{lost.filter(c => c.outcome === 'Lost').length}</strong></span>
          <span><span className="lbl">Cancelled</span> <strong>{lost.filter(c => c.outcome === 'Cancelled').length}</strong></span>
          <span><span className="lbl">Win rate</span> <strong>{MG.closedWinRate(CLOSED_ROWS)}%</strong></span>
        </div>
      )}

      {closedTab ? (
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead><tr>
              <th>Ref</th><th>Customer</th><th>Subject</th><th>Area</th><th>Contact Person</th>
              <th>Type</th><th style={{textAlign:'right'}}>Value</th><th>Closed</th><th>Outcome</th><th>Reason</th><th>Rep</th>
              <th style={{width:40}}></th>
            </tr></thead>
            <tbody>
              {pageRows.map(c=>(
                <tr key={c.ref} onClick={() => openJob(c.seq)} style={{ cursor: 'pointer' }}>
                  <td data-label="Ref" className="cell-mono link">{c.ref}</td>
                  <td data-label="Customer" className="full" style={{fontWeight:600}}>{c.cust}</td>
                  <td data-label="Subject" style={{color:'var(--slate-700)', maxWidth:200, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}} title={c.subject}>{c.subject}</td>
                  <td data-label="Area" style={{color:'var(--slate-600)', fontSize:12}}>{c.area}</td>
                  <td data-label="Contact" style={{fontSize:12.5}}>
                    <div className="av-row"><Avatar name={c.contact} size={22}/><span>{c.contact}</span></div>
                  </td>
                  <td data-label="Type"><TypeBadge type={c.type}/></td>
                  <td data-label="Value" className="cell-num">{MG.formatMoney(c.value * 100)}</td>
                  <td data-label="Closed" style={{color:'var(--slate-600)', fontSize:12}}>{c.closed}</td>
                  <td data-label="Outcome">
                    <Badge variant={c.outcome==='Won'?'emerald':c.outcome==='Lost'?'red':'slate'}>{c.outcome}</Badge>
                  </td>
                  <td data-label="Reason" style={{color:'var(--slate-600)', fontSize:12}}>{c.reason}</td>
                  <td data-label="Rep" style={{fontSize:12, color:'var(--slate-700)'}}>{c.rep}</td>
                  <td className="actions" onClick={(ev)=>ev.stopPropagation()}><RowMenu items={[
                    {icon:'eye',label:'View Details', onClick: () => openJob(c.seq)},
                    {icon:'pencil',label:'Edit'},
                    {icon:'refresh',label:'Reopen Enquiry'},
                    {divider:true},
                    {icon:'trash',label:'Delete',danger:true}
                  ]}/></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pager}
      </div>
      ) : (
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
                <tr key={e.ref} onClick={() => openJob(e.seq)} style={{ cursor: 'pointer' }}>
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
        {pager}
      </div>
      )}
    </>
  );
};

window.Enquiries = Enquiries;
