// ===== STOCK CONTROL =====

// Suppliers, from the dataset (data/views.js).
const SUPPLIERS = MG.supplierRows();

// Purchase orders to date, newest first. Totals in rands at cost.
const PURCHASE_ORDERS = MG.purchaseOrderRows();

// Stores, from the dataset.
const WAREHOUSES = MG.warehouseRows();

// Store bays; items = products of the bay's category in stock at that store.
const STORE_BAYS = MG.bayRows();

// Every stock movement to date, newest first. Stock on hand is the sum of these (ASSUMPTIONS.md 20).
const STOCK_MOVEMENTS = MG.movementRows();

// Goods received, one row per receiving document.
const RECEIVES = MG.receiveRows();

// Transfers between stores, one row per transfer document.
const TRANSFERS = MG.transferRows();

// Dispatches to jobs, one row per dispatch document.
const STOCK_DISPATCHES = MG.dispatchRows();

// Counter sales, at the catalogue price on the day (rands, ex VAT).
const SELLS = MG.sellRows();

// Returns from jobs.
const RETURNS = MG.returnRows();

// Stock counts (opening counts and adjustments), one row per count document.
const STOCK_TAKES = MG.stockTakeRows();

const tickC = (v) => v ? <Icon name="check" size={14} style={{color:'var(--emerald)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>;

const StockControl = ({ tab = 'dashboard', onNavigate }) => {
  const SD = MG.stockDashboard();
  const [search, setSearch] = useSticky('search', '');
  const [period, setPeriod] = React.useState({ kind:'preset', preset:'month' });

  // Tabs are views only. Recording stock (receive, transfer, dispatch, sell, returns, stock
  // take) is in the "Adjust stock" menu; each opens the log for that action.
  const subTabs = [
    { id:'dashboard',   label:'Overview',          route:'inventory',                  ct: null },
    { id:'movements',   label:'Movements',         route:'inventory/movements',        ct: STOCK_MOVEMENTS.length },
    { id:'pos',         label:'Purchase Orders',   route:'inventory/purchase-orders',  ct: PURCHASE_ORDERS.length },
    { id:'suppliers',   label:'Suppliers',         route:'inventory/suppliers',        ct: SUPPLIERS.length },
    { id:'stores',      label:'Stores',            route:'inventory/stores',           ct: WAREHOUSES.length }
  ];
  const ADJUST = [
    { id:'receive',   label:'Receive',    icon:'download',     route:'inventory/receive' },
    { id:'transfer',  label:'Transfer',   icon:'refresh',      route:'inventory/transfer' },
    { id:'dispatch',  label:'Dispatch',   icon:'truck',        route:'inventory/dispatch' },
    { id:'sell',      label:'Sell',       icon:'receipt',      route:'inventory/sell' },
    { id:'returns',   label:'Returns',    icon:'arrow-left',   route:'inventory/returns' },
    { id:'stocktake', label:'Stock take', icon:'check-circle', route:'inventory/stock-take' }
  ];
  const isAction = ADJUST.some(x => x.id === tab);
  const adjustMenu = (
    (mgCanAct('stock.adjust') && <AdjustStockMenu items={ADJUST} onNavigate={onNavigate}/>)
  );

  const titles = {
    dashboard:'Inventory',
    suppliers:'Suppliers', pos:'Purchase Orders', stores:'Stores & Warehouses', warehouses:'Stores & Warehouses',
    bays:'Store Bays', movements:'Stock Movements', receive:'Stock Receive',
    transfer:'Stock Transfer', dispatch:'Stock Dispatch', sell:'Counter Sales',
    returns:'Stock Returns', stocktake:'Stock Take'
  };
  const subs = {
    dashboard:'Overview of stock activity, low stock alerts and recent movement',
    suppliers:'Vendor accounts and supplier balances',
    pos:'Outstanding and completed purchase orders',
    warehouses:'Physical and rolling stock locations',
    stores:'Physical and rolling stock locations, and the bays in each',
    bays:'Bay-level layout within each store',
    movements:'Every stock change across the business',
    receive:'Goods receiving against purchase orders',
    transfer:'Inter-store stock transfers',
    dispatch:'Material dispatched to projects',
    sell:'Direct counter / walk-in sales',
    returns:'Returns from customers, projects and to suppliers',
    stocktake:'Periodic stock counts and variances'
  };

  const primary = {
    dashboard:  adjustMenu,
    stores:     <>{mgCanRoute('bay-new') && <button className="btn btn-secondary" onClick={()=>onNavigate&&onNavigate('bay-new')}><Icon name="plus" size={14}/> New Bay</button>}{mgCanRoute('warehouse-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('warehouse-new')}><Icon name="plus" size={14}/> New Store</button>}</>,
    suppliers:  (mgCanRoute('supplier-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('supplier-new')}><Icon name="plus" size={14}/> New Supplier</button>),
    pos:        (mgCanRoute('po-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('po-new')}><Icon name="plus" size={14}/> New PO</button>),
    warehouses: (mgCanRoute('warehouse-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('warehouse-new')}><Icon name="plus" size={14}/> New Store</button>),
    bays:       (mgCanRoute('bay-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('bay-new')}><Icon name="plus" size={14}/> New Bay</button>),
    movements:  adjustMenu,
    receive:    <button className="btn btn-primary"><Icon name="download" size={14}/> Receive Goods</button>,
    transfer:   <button className="btn btn-primary"><Icon name="truck" size={14}/> New Transfer</button>,
    dispatch:   <button className="btn btn-primary"><Icon name="truck" size={14}/> Dispatch Stock</button>,
    sell:       <button className="btn btn-primary"><Icon name="plus" size={14}/> New Sale</button>,
    returns:    <button className="btn btn-primary"><Icon name="refresh" size={14}/> New Return</button>,
    stocktake:  <button className="btn btn-primary"><Icon name="check-circle" size={14}/> Start Stock Take</button>
  };

  // Paging (25 a page) over the list the current tab shows.
  const PAGED_LISTS = {
    'suppliers': () => SUPPLIERS,
    'pos': () => PURCHASE_ORDERS,
    'movements': () => STOCK_MOVEMENTS,
    'receive': () => RECEIVES,
    'transfer': () => TRANSFERS,
    'dispatch': () => STOCK_DISPATCHES,
    'sell': () => SELLS,
    'returns': () => RETURNS,
    'stocktake': () => STOCK_TAKES,
    'stores': () => STORE_BAYS,
  };
  const [pageRows, pager] = usePaged(PAGED_LISTS[tab] ? PAGED_LISTS[tab]() : [], tab + '|' + (typeof search === 'string' ? search : ''));
  const [storeRows, storePager] = usePaged(WAREHOUSES, tab, 'stores-pager');

  return (
    <>
      <PageHeader title={titles[tab]} sub={subs[tab]} actions={primary[tab]}/>

      {isAction ? (
        <div style={{display:'flex', alignItems:'center', gap:14, marginBottom:16}}>
          <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate&&onNavigate('inventory/movements')}><Icon name="arrow-left" size={14}/> Back to Inventory</button>
        </div>
      ) : <ModuleTabs tabs={subTabs} active={tab} onNavigate={onNavigate}/>}

      {/* DASHBOARD */}
      {tab === 'dashboard' && (
        <>
          <div className="kpi-grid" style={{gridTemplateColumns:'repeat(4,1fr)', marginBottom:16}}>
            <div className="kpi"><div className="kpi-icon" style={{background:'var(--sky-light)',color:'var(--sky)'}}><Icon name="package" size={16}/></div><div className="kpi-label">Total SKUs</div><div className="kpi-value">{SD.skus}</div>{/* TODO(data): products have no "added on" date, so "this month" can't be counted. Left as designed. */}<div className="kpi-delta up"><Icon name="arrow-up" size={12}/> 12 this month</div></div>
            <div className="kpi"><div className="kpi-icon" style={{background:'var(--emerald-light)',color:'var(--emerald)'}}><Icon name="boxes" size={16}/></div><div className="kpi-label">Stock Value</div><div className="kpi-value">{SD.value}</div><div className={'kpi-delta ' + (SD.valueDelta.startsWith('-') ? 'down' : 'up')}><Icon name={SD.valueDelta.startsWith('-') ? 'arrow-down' : 'arrow-up'} size={12}/> {SD.valueDelta} MTD</div></div>
            <div className="kpi"><div className="kpi-icon" style={{background:'var(--amber-light)',color:'var(--amber)'}}><Icon name="alert-triangle" size={16}/></div><div className="kpi-label">Low Stock Items</div><div className="kpi-value">{SD.low.length}</div><div className="kpi-delta" style={{color:'var(--amber)'}}>Requires reorder</div></div>
            <div className="kpi"><div className="kpi-icon" style={{background:'var(--purple-light)',color:'var(--purple)'}}><Icon name="receipt" size={16}/></div><div className="kpi-label">Open POs</div><div className="kpi-value">{PURCHASE_ORDERS.filter(p=>p.status==='Open' || p.status==='Partial').length}</div><div className="kpi-delta muted">{fmtR(PURCHASE_ORDERS.filter(p=>p.status==='Open'||p.status==='Partial').reduce((s,p)=>s+p.total,0))}</div></div>
          </div>

          <div style={{display:'grid', gridTemplateColumns:'minmax(0,1.5fr) minmax(0,1fr)', gap:16, marginBottom:16}} className="stock-row">
            <div className="card">
              <div className="card-hd"><h3>Recent Stock Movements</h3><a href="#" onClick={(e)=>{e.preventDefault();onNavigate&&onNavigate('inventory/movements');}}>View all →</a></div>
              <div>
                {STOCK_MOVEMENTS.slice(0,6).map((m,i)=>(
                  <div key={i} style={{display:'flex',alignItems:'center',gap:12,padding:'10px 18px',borderBottom: i<Math.min(6, STOCK_MOVEMENTS.length)-1?'1px solid var(--border)':'none', fontSize:12.5}}>
                    <span className="mono" style={{color:'var(--sky)', minWidth:80, fontSize:11.5}}>{m.ref}</span>
                    <Badge variant={m.type==='Receive'?'emerald':m.type==='Dispatch'?'sky':m.type==='Transfer'?'purple':m.type==='Return'?'amber':m.type==='Sell'?'sky':'slate'}>{m.type}</Badge>
                    <span style={{flex:1, fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{m.item}</span>
                    <span className="mono" style={{minWidth:50, textAlign:'right', fontWeight:600, color: m.qty.startsWith('+')?'var(--emerald)':'var(--red)'}}>{m.qty}</span>
                    <span style={{color:'var(--slate-500)', fontSize:11.5, minWidth:80, textAlign:'right'}}>{m.date}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-hd"><h3>Warehouse Capacity</h3><a href="#" onClick={(e)=>{e.preventDefault();onNavigate&&onNavigate('inventory/stores');}}>View all →</a></div>
              <div style={{padding:'14px 18px'}}>
                {WAREHOUSES.map((w,i)=>{
                  const pct = parseInt(w.capacity);
                  return (
                    <div key={i} style={{marginBottom: i<WAREHOUSES.length-1 ? 14 : 0}}>
                      <div style={{display:'flex', justifyContent:'space-between', marginBottom:4, fontSize:12.5}}>
                        <span style={{fontWeight:500}}>{w.name}</span>
                        <span className="mono" style={{fontWeight:600, color: pct>80?'var(--amber)':'var(--slate-700)'}}>{w.capacity}</span>
                      </div>
                      <div style={{height:6, background:'var(--slate-100)', borderRadius:999, overflow:'hidden'}}>
                        <div style={{width:w.capacity, height:'100%', background: pct>80?'var(--amber)':'var(--sky)', borderRadius:999}}/>
                      </div>
                      <div style={{fontSize:11, color:'var(--slate-500)', marginTop:2}}>{w.bays} bays · {w.type}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16}} className="stock-row">
            <div className="card">
              <div className="card-hd"><h3>Open Purchase Orders</h3><a href="#" onClick={(e)=>{e.preventDefault();onNavigate&&onNavigate('inventory/purchase-orders');}}>View all →</a></div>
              <div>
                {PURCHASE_ORDERS.filter(p=>p.status==='Open'||p.status==='Partial').map((p,i,arr)=>(
                  <div key={i} style={{display:'flex',alignItems:'center',gap:12,padding:'10px 18px',borderBottom: i<arr.length-1?'1px solid var(--border)':'none', fontSize:12.5}}>
                    <span className="mono" style={{color:'var(--sky)', minWidth:110, fontSize:11.5, fontWeight:600}}>{p.po}</span>
                    <span style={{flex:1, fontWeight:500}}>{p.supplier}</span>
                    <Badge variant={p.status==='Open'?'sky':'amber'}>{p.status}</Badge>
                    <span className="mono" style={{minWidth:90, textAlign:'right', fontWeight:600}}>{fmtR(p.total)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-hd"><h3>Low Stock Alerts</h3><a href="#" onClick={(e)=>{e.preventDefault();onNavigate&&onNavigate('inventory/purchase-orders');}}>Reorder →</a></div>
              <div>
                {SD.low.map((s,i,arr)=>(
                  <div key={i} style={{display:'flex',alignItems:'center',gap:12,padding:'10px 18px',borderBottom: i<arr.length-1?'1px solid var(--border)':'none', fontSize:12.5}}>
                    <span className="mono" style={{minWidth:70}}>{s.code}</span>
                    <span style={{flex:1, fontWeight:500}}>{s.desc}</span>
                    <span style={{fontSize:11, color:'var(--slate-500)'}}>min {s.min}</span>
                    <span style={{minWidth:36, textAlign:'right', fontWeight:700, color:'var(--amber)'}}>{s.current}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="qa-grid">
            {[
              { i:'download', t:'Receive Goods',  s:'Log new stock arrivals',     go:'inventory/receive' },
              { i:'truck',    t:'Dispatch Stock', s:'Send material to job',       go:'inventory/dispatch' },
              { i:'refresh',  t:'Transfer Stock', s:'Move between stores',        go:'inventory/transfer' },
              { i:'check-circle', t:'Stock Take', s:'Run a stock count',          go:'inventory/stock-take' }
            ].map((q,i)=>(
              <div className="qa-card" key={i} onClick={()=>onNavigate&&onNavigate(q.go)}>
                <div className="qa-icon"><Icon name={q.i} size={18}/></div>
                <div><div className="ttl">{q.t}</div><div className="sub">{q.s}</div></div>
              </div>
            ))}
          </div>

          <style>{`@media (max-width:900px){ .stock-row{ grid-template-columns: 1fr !important; } }`}</style>
        </>
      )}

      {tab !== 'dashboard' && (
        <FilterToolbar search={search} setSearch={setSearch}
          chips={[{label:'Store',value:'All'},{label:'Status',value:'All'}]}
          onChipRemove={()=>{}} extra={<DateRangePicker value={period} onChange={setPeriod}/>}/>
      )}

      {/* SUPPLIERS */}
      {tab === 'suppliers' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Code</th><th>Name</th><th>Contact</th><th>Email</th><th>Phone</th><th>Terms</th>
            <th style={{textAlign:'right'}}>Balance</th><th>Status</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(s=>(
            <tr key={s.code}>
              <td data-label="Code" className="cell-mono link" style={{fontWeight:600}}>{s.code}</td>
              <td data-label="Name" className="cell-bold full">{s.name}</td>
              <td data-label="Contact" style={{fontSize:12.5}}><div className="av-row"><Avatar name={s.contact}/><span>{s.contact}</span></div></td>
              <td data-label="Email" className="cell-mono" style={{fontSize:11.5}}>{s.email}</td>
              <td data-label="Phone" className="cell-mono" style={{fontSize:12}}>{s.phone}</td>
              <td data-label="Terms" style={{color:'var(--slate-600)', fontSize:12}}>{s.terms}</td>
              <td data-label="Balance" className="cell-num" style={{fontWeight:600, color: s.balance>0?'var(--text)':'var(--slate-400)'}}>{s.balance>0?fmtR(s.balance):'—'}</td>
              <td data-label="Status"><Badge variant={s.status==='Active'?'emerald':'slate'}>{s.status}</Badge></td>
              <td className="actions"><RowMenu items={[
                {icon:'eye', label:'View'},
                {hidden: !mgCanRoute('supplier-edit'), icon:'pencil', label:'Edit', onClick:()=>onNavigate&&onNavigate('supplier-edit')},
                {divider:true},{icon:'trash', label:'Delete', danger:true}
              ]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* PURCHASE ORDERS */}
      {tab === 'pos' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>PO No</th><th>Date</th><th>Supplier</th><th>Store</th>
            <th style={{textAlign:'right'}}>Items</th><th style={{textAlign:'right'}}>Total</th>
            <th>Status</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(p=>(
            <tr key={p.po}>
              <td data-label="PO" className="cell-mono link" style={{fontWeight:600}}>{p.po}</td>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12}}>{p.date}</td>
              <td data-label="Supplier" className="cell-bold full">{p.supplier}</td>
              <td data-label="Store" style={{color:'var(--slate-700)'}}>{p.store}</td>
              <td data-label="Items" className="cell-num">{p.items}</td>
              <td data-label="Total" className="cell-num" style={{fontWeight:600}}>{fmtR(p.total)}</td>
              <td data-label="Status"><Badge variant={p.status==='Received'?'emerald':p.status==='Open'?'sky':p.status==='Partial'?'amber':'red'}>{p.status}</Badge></td>
              <td className="actions"><RowMenu items={[
                {icon:'eye', label:'View'},
                {hidden: !mgCanRoute('po-edit'), icon:'pencil', label:'Edit', onClick:()=>onNavigate&&onNavigate('po-edit')},
                {icon:'download', label:'Download PDF'},
                {divider:true},{hidden: !mgCanAct('stock.approve'), icon:'trash', label:'Cancel', danger:true}
              ]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* WAREHOUSES */}
      {tab === 'stores' && (
        <div className="table-wrap" style={{marginBottom:16}}><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Code</th><th>Name</th><th>Type</th><th>Address</th><th>Manager</th>
            <th style={{textAlign:'right'}}>Bays</th><th>Capacity</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{storeRows.map(w=>(
            <tr key={w.code}>
              <td data-label="Code" className="cell-mono link" style={{fontWeight:600}}>{w.code}</td>
              <td data-label="Name" className="cell-bold full">{w.name}</td>
              <td data-label="Type"><Badge variant={w.type==='Vehicle'?'purple':w.type==='Site Container'?'amber':'sky'}>{w.type}</Badge></td>
              <td data-label="Address" style={{color:'var(--slate-700)'}}>{w.address}</td>
              <td data-label="Manager"><div className="av-row"><Avatar name={w.manager}/><span style={{fontSize:12.5}}>{w.manager}</span></div></td>
              <td data-label="Bays" className="cell-num">{w.bays}</td>
              <td data-label="Capacity">
                <div style={{display:'flex',alignItems:'center',gap:8,fontSize:12}}>
                  <div style={{flex:1, height:6, background:'var(--slate-100)', borderRadius:999, overflow:'hidden', minWidth:60}}>
                    <div style={{width:w.capacity, height:'100%', background:'var(--sky)', borderRadius:999}}/>
                  </div>
                  <span className="mono" style={{color:'var(--slate-700)', fontWeight:600}}>{w.capacity}</span>
                </div>
              </td>
              <td className="actions"><RowMenu items={[
                {icon:'eye', label:'View'},
                {hidden: !mgCanRoute('warehouse-edit'), icon:'pencil', label:'Edit', onClick:()=>onNavigate&&onNavigate('warehouse-edit')},
                {divider:true},{icon:'trash', label:'Delete', danger:true}
              ]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{storePager}</div>
      )}

      {/* STORE BAYS */}
      {tab === 'stores' && (
        <>
        <h3 style={{margin:'4px 0 10px', fontSize:14, color:'var(--slate-700)'}}>Store Bays <span style={{fontSize:11, padding:'1px 7px', marginLeft:4, background:'var(--slate-100)', borderRadius:999, color:'var(--slate-600)', fontWeight:500}}>{STORE_BAYS.length}</span></h3>
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Bay</th><th>Store</th><th>Category</th>
            <th style={{textAlign:'right'}}>Items</th><th>Capacity</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map((b,i)=>(
            <tr key={i}>
              <td data-label="Bay" className="cell-mono" style={{fontWeight:600}}>{b.bay}</td>
              <td data-label="Store" className="cell-bold full">{b.store}</td>
              <td data-label="Category" style={{color:'var(--slate-700)'}}>{b.category}</td>
              <td data-label="Items" className="cell-num">{b.items}</td>
              <td data-label="Capacity">
                <div style={{display:'flex',alignItems:'center',gap:8,fontSize:12}}>
                  <div style={{flex:1, height:6, background:'var(--slate-100)', borderRadius:999, overflow:'hidden', minWidth:60}}>
                    <div style={{width:b.cap, height:'100%', background: parseInt(b.cap)>80?'var(--amber)':'var(--sky)', borderRadius:999}}/>
                  </div>
                  <span className="mono" style={{color:'var(--slate-700)', fontWeight:600}}>{b.cap}</span>
                </div>
              </td>
              <td className="actions"><RowMenu items={[
                {hidden: !mgCanRoute('bay-edit'), icon:'pencil', label:'Edit', onClick:()=>onNavigate&&onNavigate('bay-edit')},
                {divider:true},{icon:'trash', label:'Delete', danger:true}
              ]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
        </>
      )}

      {/* MOVEMENTS */}
      {tab === 'movements' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>Type</th><th>Item</th>
            <th style={{textAlign:'right'}}>Qty</th><th>Store</th><th>Staff</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map((m,i)=>(
            <tr key={i} onClick={() => onNavigate && onNavigate(MG.productRoute(m.code))} style={{cursor:'pointer'}} data-record={m.code}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{m.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{m.ref}</td>
              <td data-label="Type"><Badge variant={
                m.type==='Receive'?'emerald':m.type==='Dispatch'?'sky':m.type==='Transfer'?'purple':
                m.type==='Return'?'amber':m.type==='Sell'?'sky':'slate'}>{m.type}</Badge></td>
              <td data-label="Item" className="cell-bold full">{m.item}</td>
              <td data-label="Qty" className="cell-num" style={{fontWeight:600, color: m.qty.startsWith('+')?'var(--emerald)':'var(--red)'}}>{m.qty}</td>
              <td data-label="Store" style={{color:'var(--slate-700)'}}>{m.store}</td>
              <td data-label="Staff" style={{fontSize:12.5}}><div className="av-row"><Avatar name={m.staff} size={22}/><span>{m.staff}</span></div></td>
              <td className="actions"><RowMenu items={[{icon:'eye', label:'View'},{icon:'download', label:'Download'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* RECEIVE */}
      {tab === 'receive' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>PO No</th><th>Supplier</th>
            <th style={{textAlign:'right'}}>Items</th><th>Store</th><th>Status</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(r=>(
            <tr key={r.ref}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{r.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{r.ref}</td>
              <td data-label="PO" className="cell-mono link">{r.po}</td>
              <td data-label="Supplier" className="cell-bold full">{r.supplier}</td>
              <td data-label="Items" className="cell-num">{r.items}</td>
              <td data-label="Store" style={{color:'var(--slate-700)'}}>{r.store}</td>
              <td data-label="Status"><Badge variant={r.status==='Received'?'emerald':'amber'}>{r.status}</Badge></td>
              <td className="actions"><RowMenu items={[{icon:'eye',label:'View'},{icon:'download',label:'GRN PDF'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* TRANSFER */}
      {tab === 'transfer' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>From</th><th>To</th>
            <th style={{textAlign:'right'}}>Items</th><th>Staff</th><th>Status</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(t=>(
            <tr key={t.ref}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{t.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{t.ref}</td>
              <td data-label="From" style={{fontWeight:500}}>{t.from}</td>
              <td data-label="To" className="full" style={{fontWeight:500}}><Icon name="arrow-up" size={11} style={{transform:'rotate(90deg)', color:'var(--slate-400)', marginRight:4}}/>{t.to}</td>
              <td data-label="Items" className="cell-num">{t.items}</td>
              <td data-label="Staff" style={{fontSize:12.5}}><div className="av-row"><Avatar name={t.staff} size={22}/><span>{t.staff}</span></div></td>
              <td data-label="Status"><Badge variant={t.status==='Completed'?'emerald':'amber'}>{t.status}</Badge></td>
              <td className="actions"><RowMenu items={[{icon:'eye',label:'View'},{hidden: !mgCanAct('stock.approve'), icon:'check',label:'Mark Complete'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* DISPATCH */}
      {tab === 'dispatch' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>Description</th><th>Store</th><th>Project</th><th>Staff</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(d=>(
            <tr key={d.ref}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{d.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{d.ref}</td>
              <td data-label="Description" className="cell-bold full">{d.desc}</td>
              <td data-label="Store"><Badge variant="slate">{d.store}</Badge></td>
              <td data-label="Project" className="cell-mono link" style={{fontSize:12}}>{d.project}</td>
              <td data-label="Staff" style={{fontSize:12.5}}><div className="av-row"><Avatar name={d.staff} size={22}/><span>{d.staff}</span></div></td>
              <td className="actions"><RowMenu items={[{icon:'eye',label:'PDF receipt'},{icon:'download',label:'Download'},{hidden: !mgCanAct('stock.adjust'), icon:'refresh',label:'Return Stock'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* SELL */}
      {tab === 'sell' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>Customer</th>
            <th style={{textAlign:'right'}}>Items</th><th style={{textAlign:'right'}}>Total</th>
            <th>Store</th><th>Staff</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(s=>(
            <tr key={s.ref}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{s.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{s.ref}</td>
              <td data-label="Customer" className="cell-bold full">{s.customer}</td>
              <td data-label="Items" className="cell-num">{s.items}</td>
              <td data-label="Total" className="cell-num" style={{fontWeight:600}}>{fmtR(s.total)}</td>
              <td data-label="Store" style={{color:'var(--slate-700)'}}>{s.store}</td>
              <td data-label="Staff" style={{fontSize:12.5}}><div className="av-row"><Avatar name={s.staff} size={22}/><span>{s.staff}</span></div></td>
              <td className="actions"><RowMenu items={[{icon:'eye',label:'View'},{icon:'download',label:'Receipt PDF'},{hidden: !mgCanAct('stock.approve'), icon:'refresh',label:'Refund'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* RETURNS */}
      {tab === 'returns' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>Source</th><th>Item</th><th>Reason</th><th>Store</th><th>Staff</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(r=>(
            <tr key={r.ref}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{r.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{r.ref}</td>
              <td data-label="Source" style={{fontWeight:500}}>{r.source}</td>
              <td data-label="Item" className="full">{r.item}</td>
              <td data-label="Reason" style={{color:'var(--slate-600)', fontSize:12}}>{r.reason}</td>
              <td data-label="Store"><Badge variant="slate">{r.store}</Badge></td>
              <td data-label="Staff" style={{fontSize:12.5}}><div className="av-row"><Avatar name={r.staff} size={22}/><span>{r.staff}</span></div></td>
              <td className="actions"><RowMenu items={[{icon:'eye',label:'View'},{icon:'pencil',label:'Edit'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}

      {/* STOCK TAKE */}
      {tab === 'stocktake' && (
        <div className="table-wrap"><div className="table-scroll"><table className="data responsive-table">
          <thead><tr>
            <th>Date</th><th>Ref</th><th>Store</th>
            <th style={{textAlign:'right'}}>Items</th><th style={{textAlign:'right'}}>Variance</th>
            <th>Status</th><th>Staff</th><th style={{width:40}}></th>
          </tr></thead>
          <tbody>{pageRows.map(st=>(
            <tr key={st.ref}>
              <td data-label="Date" style={{color:'var(--slate-600)', fontSize:12, whiteSpace:'nowrap'}}>{st.date}</td>
              <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{st.ref}</td>
              <td data-label="Store" className="cell-bold full">{st.store}</td>
              <td data-label="Items" className="cell-num">{st.items}</td>
              <td data-label="Variance" className="cell-num" style={{fontWeight:600, color: st.variance===0?'var(--slate-500)':st.variance<0?'var(--red)':'var(--emerald)'}}>
                {st.variance > 0 ? '+' : ''}{st.variance}
              </td>
              <td data-label="Status"><Badge variant={st.status==='Completed'?'emerald':'amber'}>{st.status}</Badge></td>
              <td data-label="Staff" style={{fontSize:12.5}}><div className="av-row"><Avatar name={st.staff} size={22}/><span>{st.staff}</span></div></td>
              <td className="actions"><RowMenu items={[{icon:'eye',label:'View'},{icon:'pencil',label:'Edit'},{icon:'download',label:'PDF'}]}/></td>
            </tr>
          ))}</tbody>
        </table></div>{pager}</div>
      )}
    </>
  );
};

// ===== FORMS =====
// "Adjust stock": the actions that change stock, in one button menu.
const AdjustStockMenu = ({ items, onNavigate }) => {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef();
  React.useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <span ref={ref} style={{ position:'relative', display:'inline-flex' }}>
      <button className="btn btn-primary" aria-expanded={open} onClick={()=>setOpen(!open)}><Icon name="boxes" size={14}/> Adjust stock <Icon name="chevron-down" size={12}/></button>
      {open && (
        <div className="menu-pop" style={{ right:0, top:'calc(100% + 6px)' }}>
          {items.map(it => <button key={it.id} className="menu-item" onClick={()=>{ setOpen(false); onNavigate && onNavigate(it.route); }}><Icon name={it.icon} size={14}/> {it.label}</button>)}
        </div>
      )}
    </span>
  );
};

const SupplierForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode==='edit';
  return (
    <>
      <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:16,flexWrap:'wrap'}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate&&onNavigate('inventory/suppliers')}><Icon name="arrow-left" size={14}/> Back to Suppliers</button>
        {isEdit && <span className="mono" style={{fontSize:14,fontWeight:600}}>SUP-001</span>}
      </div>
      <PageHeader title={isEdit?'Edit Supplier':'New Supplier'} sub={isEdit?'Update supplier details.':'Add a new supplier vendor.'}/>
      <div className="card" style={{padding:24}}>
        <div className="field-row">
          <div className="field"><label>Code *</label><input defaultValue={isEdit?'SUP-001':''} placeholder="e.g. SUP-001"/></div>
          <div className="field"><label>Name *</label><input defaultValue={isEdit?'Duraseal Supplies':''}/></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Contact Person</label><input defaultValue={isEdit?'Grant Meyer':''}/></div>
          <div className="field"><label>Payment Terms</label><select><option>COD</option><option>7 days</option><option>30 days</option><option>60 days</option></select></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Email</label><input type="email" defaultValue={isEdit?'sales@duraseal.co.za':''}/></div>
          <div className="field"><label>Phone</label><input defaultValue={isEdit?'+27 11 555 0004':''}/></div>
        </div>
        <div className="field"><label>Address</label><textarea rows={2}/></div>
        <div className="field" style={{display:'flex',alignItems:'center',justifyContent:'space-between',margin:0,padding:'12px 14px',background:'var(--slate-50)',border:'1px solid var(--border)',borderRadius:8}}>
          <label style={{margin:0,fontWeight:500}}>Active</label><Toggle on={true}/>
        </div>
        <div style={{display:'flex',justifyContent:'space-between',gap:8,marginTop:24,paddingTop:18,borderTop:'1px solid var(--border)'}}>
          <button className="btn btn-ghost" onClick={()=>onNavigate&&onNavigate('inventory/suppliers')}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('inventory/suppliers')}><Icon name="check" size={14}/> {isEdit?'Save Changes':'Save Supplier'}</button>
        </div>
      </div>
    </>
  );
};

const POForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode==='edit';
  return (
    <>
      <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:16,flexWrap:'wrap'}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate&&onNavigate('inventory/purchase-orders')}><Icon name="arrow-left" size={14}/> Back to Purchase Orders</button>
        {isEdit && <span className="mono" style={{fontSize:14,fontWeight:600}}>PO-2026-184</span>}
      </div>
      <PageHeader title={isEdit?'Edit Purchase Order':'New Purchase Order'} sub={isEdit?'Update items and quantities.':'Place a new order with a supplier.'}/>
      <div className="card" style={{padding:24}}>
        <div className="field-row">
          <div className="field"><label>Supplier *</label><select><option value="">— Select —</option>{SUPPLIERS.map(s=><option key={s.code}>{s.name}</option>)}</select></div>
          <div className="field"><label>Store *</label><select>{WAREHOUSES.map(w=><option key={w.code}>{w.name}</option>)}</select></div>
        </div>
        <div className="field-row">
          <div className="field"><label>PO Date *</label><input type="date" defaultValue="2026-05-27"/></div>
          <div className="field"><label>Expected Delivery</label><input type="date"/></div>
        </div>
        <div className="field"><label>Notes</label><textarea rows={3}/></div>
        <div style={{display:'flex',justifyContent:'space-between',gap:8,marginTop:24,paddingTop:18,borderTop:'1px solid var(--border)'}}>
          <button className="btn btn-ghost" onClick={()=>onNavigate&&onNavigate('inventory/purchase-orders')}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('inventory/purchase-orders')}><Icon name="check" size={14}/> {isEdit?'Save Changes':'Save PO'}</button>
        </div>
      </div>
    </>
  );
};

const WarehouseForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode==='edit';
  return (
    <>
      <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:16,flexWrap:'wrap'}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate&&onNavigate('inventory/stores')}><Icon name="arrow-left" size={14}/> Back to Warehouses</button>
      </div>
      <PageHeader title={isEdit?'Edit Store / Warehouse':'New Store / Warehouse'} sub="Physical or rolling stock location."/>
      <div className="card" style={{padding:24}}>
        <div className="field-row">
          <div className="field"><label>Code *</label><input defaultValue={isEdit?'WH-001':''}/></div>
          <div className="field"><label>Type *</label><select><option>Hardware</option><option>Site Container</option><option>Vehicle</option></select></div>
        </div>
        <div className="field"><label>Name *</label><input defaultValue={isEdit?'Main Hardware Store':''}/></div>
        <div className="field"><label>Address</label><textarea rows={2}/></div>
        <div className="field"><label>Manager</label><select>{['Sizwe Mthembu','Bongani Zulu','Johan Venter'].map(s=><option key={s}>{s}</option>)}</select></div>
        <div style={{display:'flex',justifyContent:'space-between',gap:8,marginTop:24,paddingTop:18,borderTop:'1px solid var(--border)'}}>
          <button className="btn btn-ghost" onClick={()=>onNavigate&&onNavigate('inventory/stores')}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('inventory/stores')}><Icon name="check" size={14}/> {isEdit?'Save Changes':'Save Store'}</button>
        </div>
      </div>
    </>
  );
};

const BayForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode==='edit';
  return (
    <>
      <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:16,flexWrap:'wrap'}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate&&onNavigate('inventory/stores')}><Icon name="arrow-left" size={14}/> Back to Bays</button>
      </div>
      <PageHeader title={isEdit?'Edit Bay':'New Bay'} sub="Assign a bay within a store."/>
      <div className="card" style={{padding:24}}>
        <div className="field-row">
          <div className="field"><label>Bay Code *</label><input defaultValue={isEdit?'A-01':''} placeholder="e.g. A-01"/></div>
          <div className="field"><label>Store *</label><select>{WAREHOUSES.map(w=><option key={w.code}>{w.name}</option>)}</select></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Category</label><select><option>Membranes</option><option>Primers</option><option>Sealants</option><option>Tools</option><option>Flashings</option></select></div>
          <div className="field"><label>Capacity (units)</label><input type="number" defaultValue={isEdit?20:10}/></div>
        </div>
        <div style={{display:'flex',justifyContent:'space-between',gap:8,marginTop:24,paddingTop:18,borderTop:'1px solid var(--border)'}}>
          <button className="btn btn-ghost" onClick={()=>onNavigate&&onNavigate('inventory/stores')}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('inventory/stores')}><Icon name="check" size={14}/> {isEdit?'Save Changes':'Save Bay'}</button>
        </div>
      </div>
    </>
  );
};

Object.assign(window, { StockControl, SupplierForm, POForm, WarehouseForm, BayForm });
