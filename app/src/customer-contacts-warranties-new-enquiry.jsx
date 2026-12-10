// ===== CUSTOMER CONTACTS, WARRANTIES, NEW ENQUIRY, CLOSED ENQUIRIES, INVOICES, SAGE =====

// From the dataset (data/views.js), most recently contacted first.
const CONTACTS = MG.contactRows();

const CustomerContacts = ({ q, onNavigate }) => {
  const [search, setSearch] = useSticky('search', '');  // ?q= (from a link) wins below
  React.useEffect(() => { if (q) setSearch(q); }, [q]);
  const filtered = CONTACTS.filter(c => !search || (c.name+c.co+c.email).toLowerCase().includes(search.toLowerCase()));
  const [pageRows, pager] = usePaged(filtered);
  return (
    <>
      <PageHeader title="Customer Contacts" sub={`${CONTACTS.length} contacts across ${new Set(CONTACTS.map(c=>c.co)).size} customers`}
        actions={<button className="btn btn-primary"><Icon name="plus" size={14}/> Add Contact</button>}/>
      <CustomerTabs active="contacts" onNavigate={onNavigate}/>
      <FilterToolbar search={search} setSearch={setSearch}
        chips={[{label:'Customer',value:'All'},{label:'Role',value:'All'}]} onChipRemove={()=>{}}/>
      <div className="table-wrap">
        <table className="data responsive-table">
          <thead><tr><th>Contact</th><th>Customer</th><th>Role</th><th>Email</th><th>Phone</th><th>Last Contact</th><th style={{width:40}}></th></tr></thead>
          <tbody>
            {pageRows.map((c,i)=>(
              <tr key={i} onClick={() => onNavigate && onNavigate(MG.customerRoute(c.customerId, 'contacts'))} style={{cursor:'pointer'}} data-record={c.customerId}>
                <td data-label="Contact" className="full">
                  <div className="av-row">
                    <Avatar name={c.name} size={28}/>
                    <div>
                      <div style={{fontWeight:600, display:'flex', alignItems:'center', gap:6}}>
                        {c.name} {c.primary && <span style={{fontSize:10, padding:'1px 6px', background:'var(--sky-light)', color:'#0369A1', borderRadius:999, fontWeight:500}}>Primary</span>}
                      </div>
                    </div>
                  </div>
                </td>
                <td data-label="Customer" style={{fontWeight:500}}>{c.co}</td>
                <td data-label="Role" style={{color:'var(--slate-600)'}}>{c.role}</td>
                <td data-label="Email" className="cell-mono" style={{fontSize:12}}><a href={`mailto:${c.email}`}>{c.email}</a></td>
                <td data-label="Phone" className="cell-mono" style={{fontSize:12, color:'var(--slate-700)'}}>{c.phone}</td>
                <td data-label="Last" style={{color:'var(--slate-500)', fontSize:12}}>{c.last}</td>
                <td className="actions"><RowMenu items={[
                  {hidden: !mgCanAct('customer.contact'), icon:'mail', label:'Send Email'}, {hidden: !mgCanAct('customer.contact'), icon:'phone', label:'Log Call'},
                  {icon:'pencil', label:'Edit'}, {divider:true}, {icon:'trash', label:'Delete', danger:true}
                ]}/></td>
              </tr>
            ))}
          </tbody>
        </table>
        {pager}
      </div>
    </>
  );
};

// ===== WARRANTIES =====
// From the dataset; maintenance status as at today (ASSUMPTIONS.md 19).
const WARRANTIES = MG.warrantyRows();

const Warranties = ({ onNavigate }) => {
  const [pageRows, pager] = usePaged(WARRANTIES);
  const [period, setPeriod] = React.useState({ kind: 'preset', preset: 'year' });
  const stats = {
    active: WARRANTIES.filter(w => !w.expired).length,
    soon:   WARRANTIES.filter(w => w.maintStatus === 'soon').length,
    overdue:WARRANTIES.filter(w => w.maintStatus === 'overdue').length,
    expired:WARRANTIES.filter(w => w.maintStatus === 'expired').length
  };
  const maintColor = { ok:'emerald', soon:'amber', overdue:'red', expired:'slate' };
  return (
    <>
      <PageHeader title="Warranties" sub="Track product warranties and maintenance schedule"
        actions={<button className="btn btn-primary"><Icon name="plus" size={14}/> Issue Warranty</button>}/>
      <CustomerTabs active="warranties" onNavigate={onNavigate}/>
      <div className="kpi-grid" style={{gridTemplateColumns:'repeat(4,1fr)', marginBottom:16}}>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--emerald-light)',color:'var(--emerald)'}}><Icon name="shield" size={16}/></div><div className="kpi-label">Active Warranties</div><div className="kpi-value">{stats.active}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--amber-light)',color:'var(--amber)'}}><Icon name="clock" size={16}/></div><div className="kpi-label">Maintenance Due Soon</div><div className="kpi-value">{stats.soon}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--red-light)',color:'var(--red)'}}><Icon name="alert-triangle" size={16}/></div><div className="kpi-label">Maintenance Overdue</div><div className="kpi-value">{stats.overdue}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--slate-100)',color:'var(--slate-500)'}}><Icon name="receipt" size={16}/></div><div className="kpi-label">Expired</div><div className="kpi-value">{stats.expired}</div></div>
      </div>
      <FilterToolbar
        chips={[{label:'Customer',value:'All'},{label:'Warranty Type',value:'All'},{label:'Maintenance',value:'All'}]}
        onChipRemove={()=>{}}
        extra={<DateRangePicker value={period} onChange={setPeriod}/>}/>
      <div className="table-wrap">
        <table className="data responsive-table">
          <thead><tr><th>Ref No</th><th>Customer</th><th>Warranty</th><th>Job</th><th>Start</th><th>End</th><th>Maintenance</th><th style={{width:40}}></th></tr></thead>
          <tbody>
            {pageRows.map(w=>{
              const expired = w.expired;
              return (
                <tr key={w.ref} onClick={() => openJobPage(onNavigate, w.seq, 'warranty')} style={{ cursor: 'pointer' }}>
                  <td data-label="Ref No"><span className="mono cell-mono link">{w.ref}</span></td>
                  <td data-label="Customer" className="full" style={{fontWeight:600}}>{w.cust}</td>
                  <td data-label="Warranty"><Badge variant="sky">{w.warranty}</Badge></td>
                  <td data-label="Job" style={{color:'var(--slate-700)'}}>{w.job}</td>
                  <td data-label="Start" style={{color:'var(--slate-600)', fontSize:12}}>{w.start}</td>
                  <td data-label="End" style={{color: expired ? 'var(--red)' : 'var(--slate-600)', fontSize:12, fontWeight: expired ? 600 : 400}}>{w.end}</td>
                  <td data-label="Maintenance"><Badge variant={maintColor[w.maintStatus]}>{w.maint}</Badge></td>
                  <td className="actions"><RowMenu items={[
                    {icon:'eye',label:'View Certificate'},{icon:'download',label:'Download PDF'},
                    {hidden: !mgCanAct('warranty.maintenance'), icon:'calendar',label:'Schedule Maintenance'},{hidden: !mgCanAct('warranty.claim'), icon:'alert-triangle',label:'Log Claim'},
                    {divider:true},{icon:'pencil',label:'Edit'},{icon:'trash',label:'Delete',danger:true}
                  ]}/></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {pager}
      </div>
    </>
  );
};

// ===== NEW ENQUIRY (FORM) =====
const NewEnquiry = ({ onNavigate }) => {
  const [step, setStep] = React.useState(1);
  const Step = ({ n, label }) => (
    <div style={{display:'flex',alignItems:'center',gap:10,flex:1}}>
      <div style={{width:28,height:28,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',
        background: step>=n?'var(--sky)':'var(--slate-100)',
        color: step>=n?'white':'var(--slate-500)', fontWeight:600, fontSize:12}}>{step>n?<Icon name="check" size={14}/>:n}</div>
      <div>
        <div style={{fontSize:11, color:'var(--slate-500)', fontWeight:500}}>STEP {n}</div>
        <div style={{fontSize:13, fontWeight: step===n?600:400}}>{label}</div>
      </div>
      {n<4 && <div style={{flex:1, height:2, background:step>n?'var(--sky)':'var(--border)'}}/>}
    </div>
  );
  return (
    <>
      <PageHeader title="New Enquiry" sub="Capture a new sales lead"
        actions={<button className="btn btn-ghost" onClick={()=>onNavigate&&onNavigate('enquiries')}>Cancel</button>}/>
      <div className="card" style={{padding:24, marginBottom:16}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <Step n={1} label="Customer"/><Step n={2} label="Site & Scope"/><Step n={3} label="Schedule"/><Step n={4} label="Review"/>
        </div>
      </div>
      <div className="card" style={{padding:24}}>
        {step===1 && (
          <>
            <h3 style={{margin:'0 0 18px'}}>Customer Information</h3>
            <div className="field-row">
              <div className="field"><label>Customer Type *</label>
                <select><option>Repeat Customer</option><option>Home Owner</option><option>Warranty Claim</option><option>New Customer</option></select>
              </div>
              <div className="field"><label>Source</label>
                <select><option>Website</option><option>Referral</option><option>Walk-in</option><option>Repeat</option></select>
              </div>
            </div>
            <div className="field"><label>Customer / Company Name *</label><input placeholder="Search or create new..."/></div>
            <div className="field-row">
              <div className="field"><label>Contact Person *</label><input placeholder="Full name"/></div>
              <div className="field"><label>Role</label><input placeholder="e.g. Project Manager"/></div>
            </div>
            <div className="field-row">
              <div className="field"><label>Email *</label><input type="email" placeholder="email@example.com"/></div>
              <div className="field"><label>Phone *</label><input placeholder="+27 ..."/></div>
            </div>
          </>
        )}
        {step===2 && (
          <>
            <h3 style={{margin:'0 0 18px'}}>Site & Scope</h3>
            <div className="field"><label>Site Address *</label><input placeholder="Street, suburb, city"/></div>
            <div className="field-row">
              <div className="field"><label>Area</label><select><option>Sandton</option><option>Cape Town</option><option>Johannesburg</option><option>Pretoria</option></select></div>
              <div className="field"><label>Department</label><select><option>Waterproofing</option><option>Pool</option><option>Roofing</option></select></div>
            </div>
            <div className="field"><label>Description of Work *</label><textarea rows={5} placeholder="Describe the scope of work, surface area, materials..."></textarea></div>
            <div className="field-row">
              <div className="field"><label>Estimated Value (R)</label><input placeholder="0.00"/></div>
              <div className="field"><label>Surface Area (m²)</label><input placeholder="0"/></div>
            </div>
          </>
        )}
        {step===3 && (
          <>
            <h3 style={{margin:'0 0 18px'}}>Schedule</h3>
            <div className="field-row">
              <div className="field"><label>Preferred Site Visit Date</label><input type="date"/></div>
              <div className="field"><label>Sales Rep *</label><select>{MG.salesReps().map(n => <option key={n}>{n}</option>)}</select></div>
            </div>
            <div className="field"><label>Priority</label>
              <div style={{display:'flex',gap:8}}>
                {['Low','Normal','High','Urgent'].map(p=>(
                  <label key={p} style={{flex:1, padding:'10px 14px', border:'1px solid var(--border)', borderRadius:8, cursor:'pointer', fontSize:13, textAlign:'center'}}>{p}</label>
                ))}
              </div>
            </div>
            <div className="field"><label>Internal Notes</label><textarea rows={4} placeholder="Any notes for the team..."></textarea></div>
          </>
        )}
        {step===4 && (
          <>
            <h3 style={{margin:'0 0 18px'}}>Review & Submit</h3>
            <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:18}}>
              <div className="card" style={{padding:14}}><div style={{fontSize:11,color:'var(--slate-500)',textTransform:'uppercase',marginBottom:6}}>Customer</div><div style={{fontWeight:600}}>Ridgeline Group</div><div style={{fontSize:12,color:'var(--slate-600)'}}>Sofia Ferreira · Procurement</div></div>
              <div className="card" style={{padding:14}}><div style={{fontSize:11,color:'var(--slate-500)',textTransform:'uppercase',marginBottom:6}}>Site</div><div style={{fontWeight:600}}>28 Wildfig Rd, Sandton</div><div style={{fontSize:12,color:'var(--slate-600)'}}>Waterproofing · 240m²</div></div>
              <div className="card" style={{padding:14}}><div style={{fontSize:11,color:'var(--slate-500)',textTransform:'uppercase',marginBottom:6}}>Schedule</div><div style={{fontWeight:600}}>15 May 2026 · Site visit</div><div style={{fontSize:12,color:'var(--slate-600)'}}>Liam Botha · Normal</div></div>
              <div className="card" style={{padding:14}}><div style={{fontSize:11,color:'var(--slate-500)',textTransform:'uppercase',marginBottom:6}}>Estimated Value</div><div style={{fontWeight:700, fontSize:18, fontFamily:'var(--mono)'}}>R 184,500</div></div>
            </div>
            <div className="field" style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <label style={{margin:0}}>Send confirmation email to customer</label><Toggle on={true}/>
            </div>
          </>
        )}
        <div style={{display:'flex',justifyContent:'space-between', marginTop:24, paddingTop:18, borderTop:'1px solid var(--border)'}}>
          <button className="btn btn-secondary" disabled={step===1} onClick={()=>setStep(s=>Math.max(1,s-1))}>← Back</button>
          {step<4
            ? <button className="btn btn-primary" onClick={()=>setStep(s=>s+1)}>Continue →</button>
            : <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('enquiries')}><Icon name="check" size={14}/> Create Enquiry</button>}
        </div>
      </div>
    </>
  );
};

// Closed Enquiries is now the Won and Lost tabs of Enquiries (sales-enquiries.jsx).

// ===== INVOICES =====
// Every invoice issued to date, from the dataset. Money in cents.
const INVOICES = MG.invoiceRows();

const SYNC = MG.invoiceSync();
const SYNC_BADGE = { Synced: 'emerald', Pending: 'amber', Error: 'red' };

// filter 'sync-issues' = invoices whose accounting sync failed or is waiting; q = search text
// (My tasks links here with the invoice number).
const Invoices = ({ filter = null, q = '', onNavigate }) => {
  const [period, setPeriod] = React.useState({ kind: 'preset', preset: 'year' });
  const [search, setSearch] = useSticky('search', '');  // ?q= (from a link) wins below
  React.useEffect(() => { if (q) setSearch(q); }, [q]);
  React.useEffect(() => { setSearch(q || ''); }, [q]);
  const issues = MG.syncIssueCounts();
  const isIssue = (i) => SYNC.get(i.ref) && SYNC.get(i.ref).status !== 'Synced';
  const rows = INVOICES.filter(i => (filter !== 'sync-issues' || isIssue(i)) && (!search || (i.ref + i.cust + i.proj).toLowerCase().includes(search.toLowerCase())));
  const [pageRows, pager] = usePaged(rows, String(filter));
  const chips = [{label:'Status',value:'All'},{label:'Customer',value:'All'}].concat(filter === 'sync-issues' ? [{label:'Sync',value:'Errors and pending'}] : []);
  // Same figures as Debtors Management (data/views.js invoiceTotals).
  const T = MG.invoiceTotals();
  const total = T.billed, paid = T.paid, outstanding = T.outstanding, overdue = T.overdue;
  return (
    <>
      <PageHeader title="Invoices" sub={`${INVOICES.length} invoices · ${MG.formatMoney(outstanding)} outstanding`}
        actions={<><button className="btn btn-secondary"><Icon name="download" size={14}/> Export</button>{/* "New Invoice" returns when an invoice create form exists */}</>}/>
      <div className="kpi-grid" style={{gridTemplateColumns:'repeat(4,1fr)', marginBottom:16}}>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--sky-light)',color:'var(--sky)'}}><Icon name="receipt" size={16}/></div><div className="kpi-label">Total Billed</div><div className="kpi-value">{MG.formatMoney(total, { compact: true })}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--emerald-light)',color:'var(--emerald)'}}><Icon name="check" size={16}/></div><div className="kpi-label">Paid</div><div className="kpi-value">{MG.formatMoney(paid, { compact: true })}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--amber-light)',color:'var(--amber)'}}><Icon name="clock" size={16}/></div><div className="kpi-label">Outstanding</div><div className="kpi-value">{MG.formatMoney(outstanding, { compact: true })}</div></div>
        <div className="kpi"><div className="kpi-icon" style={{background:'var(--red-light)',color:'var(--red)'}}><Icon name="alert-triangle" size={16}/></div><div className="kpi-label">Overdue</div><div className="kpi-value">{MG.formatMoney(overdue, { compact: true })}</div></div>
      </div>
      {(issues.errors + issues.pending) > 0 && filter !== 'sync-issues' && (
        <div role="status" style={{ display:'flex', alignItems:'center', gap:10, margin:'0 0 16px', padding:'10px 14px', background: issues.errors ? 'var(--red-light)' : 'var(--amber-light)', border:'1px solid ' + (issues.errors ? '#FECACA' : '#FDE68A'), borderRadius:10, fontSize:13, color:'var(--slate-700)' }}>
          <Icon name="alert-triangle" size={15} style={{ color: issues.errors ? 'var(--red)' : 'var(--amber)' }}/>
          <span style={{ flex:1 }}>
            <b>{[issues.errors && `${issues.errors} ${issues.errors === 1 ? 'invoice' : 'invoices'} failed to sync`, issues.pending && `${issues.pending} waiting to sync`].filter(Boolean).join(' and ')}</b> with {MG.db.company.accounting}.
          </span>
          <a href="#invoices/sync-issues" onClick={(e)=>{ e.preventDefault(); onNavigate && onNavigate('invoices/sync-issues'); }} style={{ fontWeight:600, whiteSpace:'nowrap' }}>Show them</a>
        </div>
      )}
      <FilterToolbar search={search} setSearch={setSearch} chips={chips} onChipRemove={(i)=>{ if (chips[i].label === 'Sync') onNavigate && onNavigate('invoices'); }} extra={<DateRangePicker value={period} onChange={setPeriod}/>}/>
      <div className="table-wrap">
        <table className="data responsive-table">
          <thead><tr><th>Invoice #</th><th>Customer / Project</th><th>Issued</th><th>Due</th><th style={{textAlign:'right'}}>Total</th><th style={{textAlign:'right'}}>Paid</th><th>Status</th><th>Sync</th><th style={{width:40}}></th></tr></thead>
          <tbody>
            {pageRows.map(i=>(
              <tr key={i.ref} onClick={() => onNavigate && onNavigate(MG.invoiceRoute(i.ref))} style={{cursor:'pointer'}} data-record={i.ref}>
                <td data-label="Invoice" className="cell-mono link">{i.ref}</td>
                <td data-label="Customer" className="full">
                  <div style={{fontWeight:600}}>{i.cust}</div>
                  <div style={{fontSize:11.5, color:'var(--slate-500)'}}>{i.proj}</div>
                </td>
                <td data-label="Issued" style={{color:'var(--slate-600)', fontSize:12}}>{i.issued}</td>
                <td data-label="Due" style={{color: i.status==='Overdue' ? 'var(--red)' : 'var(--slate-600)', fontSize:12, fontWeight:i.status==='Overdue'?600:400}}>{i.due}</td>
                <td data-label="Total" className="cell-num" style={{fontWeight:600}}>{MG.formatMoney(i.total)}</td>
                <td data-label="Paid" className="cell-num" style={{color:'var(--slate-600)'}}>{MG.formatMoney(i.paid)}</td>
                <td data-label="Status">
                  <Badge variant={i.status==='Paid'?'emerald':i.status==='Partial'?'amber':i.status==='Overdue'?'red':'sky'}>{i.status}</Badge>
                </td>
                <td data-label="Sync" title={SYNC.get(i.ref) ? (SYNC.get(i.ref).error || (SYNC.get(i.ref).ref ? SYNC.get(i.ref).ref + ' · ' + (SYNC.get(i.ref).synced || '') : '')) : 'Not sent'}>
                  {SYNC.get(i.ref) ? <Badge variant={SYNC_BADGE[SYNC.get(i.ref).status]}>{SYNC.get(i.ref).status}</Badge> : <span style={{color:'var(--slate-300)'}}>—</span>}
                </td>
                <td className="actions"><RowMenu items={[
                  {icon:'eye',label:'View'},{icon:'download',label:'Download PDF'},{hidden: !mgCanAct('invoice.send'), icon:'send',label:'Send to Customer'},
                  {divider:true},{hidden: !mgCanAct('receipt.record'), icon:'check',label:'Record Payment'},{icon:'pencil',label:'Edit'},
                  {divider:true},{hidden: !mgCanAct('invoice.void'), icon:'trash',label:'Void',danger:true}
                ]}/></td>
              </tr>
            ))}
          </tbody>
        </table>
        {pager}
      </div>
    </>
  );
};

// Accounting Sync is now the Sync column and banner on Invoices; the connection is on
// Settings › Integrations (settings.jsx).

Object.assign(window, { CustomerContacts, Warranties, NewEnquiry, Invoices });
