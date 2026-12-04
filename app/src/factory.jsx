// ===== FACTORY =====

// Pending — Unallocated Sales / Pending Jobs (from sales side)
// Accepted jobs whose builds haven't started, from the dataset (data/views.js).
const FACTORY_PENDING = MG.factoryPendingRows();

// Product Builds
// Every product build, newest first.
const FACTORY_BUILDS = MG.factoryBuildRows();

// Current Jobs
// Builds not yet Ready or Dispatched.
const FACTORY_CURRENT = MG.factoryCurrentRows();

// Not Invoiced — completed but waiting on invoicing
// Builds finished whose job has no final invoice yet (the sidebar Factory badge).
const FACTORY_NOT_INVOICED = MG.factoryNotInvoicedRows();

const tickCell = (v) => v ? <Icon name="check" size={14} style={{color:'var(--emerald)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>;

// Each tab has its own address, like every other module (FACTORY_TABS in routes order).
const FACTORY_TABS = [
  { id:'dashboard', label:'Dashboard',      route:'factory-builds' },
  { id:'pending',   label:'Pending',        route:'factory-builds/pending',      ct: FACTORY_PENDING.length },
  { id:'builds',    label:'Product Builds', route:'factory-builds/product-builds', ct: FACTORY_BUILDS.length },
  { id:'current',   label:'Current Jobs',   route:'factory-builds/current',      ct: FACTORY_CURRENT.length },
  { id:'notinv',    label:'Not Invoiced',   route:'factory-builds/not-invoiced', ct: FACTORY_NOT_INVOICED.length, warn:true },
  { id:'done',      label:'Completed',      route:'factory-builds/completed' }
];
const Factory = ({ tab = 'dashboard', onNavigate }) => {
  const tabs = FACTORY_TABS;
  const fmtZAR = (n) => MG.formatMoney(n * 100);
  const FD = MG.factoryDashboard();

  // Paging (25 a page) over the list the current tab shows.
  const PAGED_LISTS = {
    'pending': () => FACTORY_PENDING,
    'builds': () => FACTORY_BUILDS,
    'current': () => FACTORY_CURRENT,
    'notinv': () => FACTORY_NOT_INVOICED,
  };
  const [pageRows, pager] = usePaged(PAGED_LISTS[tab] ? PAGED_LISTS[tab]() : [], tab + '|' + (typeof search === 'string' ? search : ''));

  return (
    <>
      <PageHeader title="Factory" sub="Production & build management"
        actions={<button className="btn btn-primary"><Icon name="plus" size={14}/> New Job</button>}/>

      <ModuleTabs tabs={tabs} active={tab} onNavigate={onNavigate}/>

      {tab === 'dashboard' && (
        <>
          <div className="kpi-grid" style={{ marginBottom: 16 }}>
            {[
              { l: 'Pending Jobs', v: FACTORY_PENDING.length, i: 'inbox', c1: 'var(--amber-light)', c2: 'var(--amber)' },
              { l: 'Active Builds', v: FACTORY_BUILDS.filter(b=>!b.complete).length, i: 'factory', c1: 'var(--sky-light)', c2: 'var(--sky)' },
              { l: 'Ready to Invoice', v: FACTORY_NOT_INVOICED.length, i: 'check-circle', c1: 'var(--emerald-light)', c2: 'var(--emerald)' },
              { l: FD.completedLabel, v: FD.completedLastMonth, i: 'briefcase', c1: 'var(--slate-100)', c2: 'var(--slate-600)' }
            ].map((k,i)=>(
              <div className="kpi" key={i}>
                <div className="kpi-icon" style={{ background: k.c1, color: k.c2 }}><Icon name={k.i} size={16}/></div>
                <div className="kpi-label">{k.l}</div>
                <div className="kpi-value">{k.v}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-hd"><h3>Production Pipeline</h3><span style={{fontSize:12,color:'var(--slate-500)'}}>Live</span></div>
            <div style={{ padding: 18, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0 }} className="funnel">
              {FD.pipeline.map((s,i,arr) => (
                <div key={i} style={{ position: 'relative', paddingRight: i<arr.length-1 ? 16 : 0 }}>
                  <div style={{ background: 'var(--slate-50)', borderRadius: 8, padding: '12px 14px' }}>
                    <div style={{ fontSize: 11, color: 'var(--slate-500)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>{s.l}</div>
                    <div style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>{s.ct}</div>
                    <div style={{ marginTop: 8, height: 4, background: 'var(--slate-200)', borderRadius: 999, overflow: 'hidden' }}>
                      <div style={{ width: s.fill+'%', height: '100%', background: 'var(--sky)' }}/>
                    </div>
                  </div>
                  {i<arr.length-1 && <div style={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', color: 'var(--slate-300)' }}>→</div>}
                </div>
              ))}
            </div>
            <style>{`@media (max-width: 720px){ .funnel { grid-template-columns: repeat(2, 1fr) !important; gap: 8px !important; } }`}</style>
          </div>

          <div className="card">
            <div className="card-hd"><h3>Recent Activity</h3></div>
            <div>
              {FD.activity.map((a,i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 18px', borderBottom: i<FD.activity.length-1?'1px solid var(--border)':'none', fontSize: 13 }}>
                  <Avatar name={a.who}/>
                  <span style={{flex:1}}>{a.t} <span style={{color:'var(--slate-500)'}}>— {a.who}</span></span>
                  <span style={{ color:'var(--slate-500)', fontSize:11.5 }}>{a.when}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* PENDING — List of Unallocated Sales / Pending Jobs */}
      {tab === 'pending' && (
        <>
          <div className="card-hd" style={{padding:'10px 0 14px', border:'none'}}>
            <h3 style={{margin:0, fontSize:14, color:'var(--slate-700)'}}>List of Unallocated Sales / Pending Jobs</h3>
          </div>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data responsive-table">
                <thead><tr>
                  <th>Ref No</th><th>Enquiry Date</th><th>Status</th><th>Type</th>
                  <th>Name</th><th>Subject</th><th>Area</th><th>Sales Rep</th>
                  <th style={{textAlign:'right'}}>Value</th><th style={{width:40}}></th>
                </tr></thead>
                <tbody>
                  {pageRows.map(p => (
                    <tr key={p.ref} onClick={() => openJobPage(onNavigate, p.seq)} style={{ cursor: 'pointer' }}>
                      <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{p.ref}</td>
                      <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{p.date}</td>
                      <td data-label="Status"><StatusBadge status={p.status}/></td>
                      <td data-label="Type"><TypeBadge type={p.type}/></td>
                      <td data-label="Name" className="cell-bold full">{p.name}</td>
                      <td data-label="Subject" style={{color:'var(--slate-700)'}}>{p.subject}</td>
                      <td data-label="Area" style={{color:'var(--slate-600)', fontSize:12}}>{p.area}</td>
                      <td data-label="Rep"><div className="av-row"><Avatar name={p.rep}/><span style={{fontSize:12.5}}>{p.rep}</span></div></td>
                      <td data-label="Value" className="cell-num" style={{fontWeight:600}}>{p.value > 0 ? fmtZAR(p.value) : '—'}</td>
                      <td className="actions"><RowMenu items={[
                        { icon:'eye', label:'View Enquiry' },
                        { hidden: !mgCanAct('build.edit'), icon:'factory', label:'Allocate to Build' },
                        { icon:'pencil', label:'Edit' }
                      ]}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>{pager}
          </div>
        </>
      )}

      {/* PRODUCT BUILDS — List of Current Product Builds */}
      {tab === 'builds' && (
        <>
          <div className="card-hd" style={{padding:'10px 0 14px', border:'none'}}>
            <h3 style={{margin:0, fontSize:14, color:'var(--slate-700)'}}>List of Current Product Builds</h3>
          </div>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data responsive-table">
                <thead><tr>
                  <th>No</th><th>Ref No</th><th>Description</th><th>Product</th>
                  <th>Stage</th><th>Department</th><th>End Date</th>
                  <th style={{textAlign:'center'}}>Received</th>
                  <th style={{textAlign:'center'}}>Complete</th>
                  <th style={{width:40}}></th>
                </tr></thead>
                <tbody>
                  {pageRows.map(b => (
                    <tr key={b.no} className={b.complete?'muted':''} onClick={() => openJobPage(onNavigate, b.seq, 'schedule')} style={{ cursor: 'pointer' }}>
                      <td data-label="No" className="cell-mono">{b.no}</td>
                      <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{b.ref}</td>
                      <td data-label="Description" className="full" style={{fontWeight:500}}>{b.desc}</td>
                      <td data-label="Product" style={{color:'var(--slate-700)'}}>{b.product}</td>
                      <td data-label="Stage"><StatusBadge status={b.stage}/></td>
                      <td data-label="Department" style={{color:'var(--slate-600)', fontSize:12}}>{b.dept}</td>
                      <td data-label="End" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{b.end}</td>
                      <td data-label="Received" style={{textAlign:'center'}}>{tickCell(b.received)}</td>
                      <td data-label="Complete" style={{textAlign:'center'}}>{tickCell(b.complete)}</td>
                      <td className="actions"><RowMenu items={[
                        { icon:'eye', label:'Open' },
                        { hidden: !mgCanAct('build.approve'), icon:'pencil', label:'Edit Stage' }
                      ]}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>{pager}
          </div>
        </>
      )}

      {/* CURRENT JOBS — List of Current Job Cards */}
      {tab === 'current' && (
        <>
          <div className="card-hd" style={{padding:'10px 0 14px', border:'none'}}>
            <h3 style={{margin:0, fontSize:14, color:'var(--slate-700)'}}>List of Current Job Cards</h3>
          </div>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data responsive-table">
                <thead><tr>
                  <th>Customer</th><th>Contact</th><th>Ref No</th><th>Description</th>
                  <th>Stage</th><th>Department</th><th>End Date</th>
                  <th style={{textAlign:'center'}}>Invoiced</th>
                  <th style={{textAlign:'center'}}>Paid</th>
                  <th style={{textAlign:'center'}}>Complete</th>
                  <th style={{width:40}}></th>
                </tr></thead>
                <tbody>
                  {pageRows.map((j,i) => (
                    <tr key={i} onClick={() => openJobPage(onNavigate, j.seq, 'schedule')} style={{ cursor: 'pointer' }}>
                      <td data-label="Customer" className="cell-bold">{j.customer}</td>
                      <td data-label="Contact"><div className="av-row"><Avatar name={j.contact} size={22}/><span style={{fontSize:12.5}}>{j.contact}</span></div></td>
                      <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{j.ref}</td>
                      <td data-label="Description" className="full" style={{fontWeight:500}}>{j.desc}</td>
                      <td data-label="Stage"><StatusBadge status={j.stage}/></td>
                      <td data-label="Department" style={{color:'var(--slate-600)', fontSize:12}}>{j.dept}</td>
                      <td data-label="End" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{j.end}</td>
                      <td data-label="Invoiced" style={{textAlign:'center'}}>{tickCell(j.invoiced)}</td>
                      <td data-label="Paid" style={{textAlign:'center'}}>{tickCell(j.paid)}</td>
                      <td data-label="Complete" style={{textAlign:'center'}}>{tickCell(j.complete)}</td>
                      <td className="actions"><RowMenu items={[
                        { icon:'eye', label:'Open' },
                        { hidden: !mgCanAct('build.approve'), icon:'pencil', label:'Edit Stage' },
                        { hidden: !mgCanAct('invoice.create'), icon:'file-text', label:'Create Invoice' }
                      ]}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>{pager}
          </div>
        </>
      )}

      {/* NOT INVOICED — List of Completed Jobs not Invoiced */}
      {tab === 'notinv' && (
        <>
          <div className="card-hd" style={{padding:'10px 0 14px', border:'none'}}>
            <h3 style={{margin:0, fontSize:14, color:'var(--slate-700)'}}>List of Completed Jobs not Invoiced</h3>
          </div>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data responsive-table">
                <thead><tr>
                  <th style={{textAlign:'center'}}>Invoiced</th>
                  <th style={{textAlign:'center'}}>Paid</th>
                  <th style={{textAlign:'center'}}>Complete</th>
                  <th>Customer</th><th>Contact</th><th>Ref No</th><th>Description</th>
                  <th>Stage</th><th>Department</th><th>End Date</th>
                  <th style={{width:40}}></th>
                </tr></thead>
                <tbody>
                  {pageRows.map((j,i) => (
                    <tr key={i} onClick={() => openJobPage(onNavigate, j.seq)} style={{ cursor: 'pointer' }}>
                      <td data-label="Invoiced" style={{textAlign:'center'}}>{tickCell(j.invoiced)}</td>
                      <td data-label="Paid" style={{textAlign:'center'}}>{tickCell(j.paid)}</td>
                      <td data-label="Complete" style={{textAlign:'center'}}>{tickCell(j.complete)}</td>
                      <td data-label="Customer" className="cell-bold full">{j.customer}</td>
                      <td data-label="Contact"><div className="av-row"><Avatar name={j.contact} size={22}/><span style={{fontSize:12.5}}>{j.contact}</span></div></td>
                      <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{j.ref}</td>
                      <td data-label="Description" style={{fontWeight:500}}>{j.desc}</td>
                      <td data-label="Stage"><StatusBadge status={j.stage}/></td>
                      <td data-label="Department" style={{color:'var(--slate-600)', fontSize:12}}>{j.dept}</td>
                      <td data-label="End" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{j.end}</td>
                      <td className="actions"><RowMenu items={[
                        { hidden: !mgCanAct('invoice.create'), icon:'file-text', label:'Create Invoice' },
                        { icon:'eye', label:'Open' }
                      ]}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>{pager}
          </div>
        </>
      )}

      {/* COMPLETED — same shape as current but filtered to complete */}
      {tab === 'done' && (
        <EmptyState icon="check-circle" title="Completed jobs archive"
          sub="Filter and browse historical jobs that have been invoiced and paid."
          action={<button className="btn btn-secondary">Open archive</button>}/>
      )}
    </>
  );
};

window.Factory = Factory;
