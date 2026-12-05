// ===== PRODUCTS & PRICING (host with sub-tabs) =====

// From the dataset (data/views.js). Stock = on hand across all stores as at today.
const PRODUCTS = MG.productRows();

// Product variants, from the dataset.
const PRODUCT_VARIATIONS = MG.variationRows();

// TODO(data): the data model has no bill of materials (raw materials, packaging, dimensions);
// these component rows are still the original sample and don't come from the dataset.
const PRODUCT_COMPONENTS = [
  { code:'CMP-001', parent:'MB-101 Acrylic 5L white',   compName:'Pail — 5L plastic',          components:'PKG-501', qty:1,   dimQty:1, d1:'180mm', d2:'180mm', d3:'250mm' },
  { code:'CMP-002', parent:'MB-101 Acrylic 5L white',   compName:'Acrylic resin base',         components:'RAW-101', qty:4.2, dimQty:1, d1:'—',     d2:'—',     d3:'—' },
  { code:'CMP-003', parent:'MB-101 Acrylic 5L white',   compName:'White pigment dispersion',   components:'RAW-110', qty:0.4, dimQty:1, d1:'—',     d2:'—',     d3:'—' },
  { code:'CMP-004', parent:'FL-501 Galv flashing 1.2m', compName:'Galvanised steel sheet',     components:'RAW-301', qty:1,   dimQty:1, d1:'1200mm',d2:'150mm', d3:'0.6mm' },
  { code:'CMP-005', parent:'SL-301 PU sealant 600ml',   compName:'PU base compound',           components:'RAW-201', qty:0.55,dimQty:1, d1:'—',     d2:'—',     d3:'—' },
  { code:'CMP-006', parent:'SL-301 PU sealant 600ml',   compName:'Sausage pack — 600ml',       components:'PKG-510', qty:1,   dimQty:1, d1:'60mm',  d2:'60mm',  d3:'310mm' }
];

// Kit contents, from the dataset.
const PRODUCT_KITS = MG.kitRows();

// Pricing grid, from the dataset. Labour has no field in the data model (shown as —).
const PRICE_UPDATE = MG.priceUpdateRows();

// Sage item sync status, from the dataset.
const SAGE_SYNC = MG.productSyncRows();

const fmtZ = (n) => (n == null ? '—' : MG.formatMoney(Math.round(n * 100), { cents: true })); // the app's one money format

const Products = ({ tab = 'list', q, onNavigate }) => {
  const [search, setSearch] = useSticky('search', '');  // ?q= (from a link) wins below
  React.useEffect(() => { if (q) setSearch(q); }, [q]);
  const SC = mgSeesCost();  // sales reps don't see cost, labour cost or GP% (data/permissions.js)
  const [edits, setEdits] = React.useState({});

  const subTabs = [
    { id:'list',          label:'Product List',     route:'products',                ct: PRODUCTS.length },
    { id:'variations',    label:'Variations',       route:'products/variations',      ct: PRODUCT_VARIATIONS.length },
    { id:'components',    label:'Components',       route:'products/components',      ct: PRODUCT_COMPONENTS.length },
    { id:'kits',          label:'Kits',             route:'products/kits',            ct: PRODUCT_KITS.length },
    { id:'price-changes', label:'Price Changes',    route:'products/price-changes',   ct: PRICE_UPDATE.length },
    { id:'sync',          label:'Sync with Sage',   route:'products/sync',            ct: SAGE_SYNC.length }
  ];

  const titles = {
    list:'Products & Pricing',
    variations:'Product Variations',
    components:'Product Components',
    kits:'Product Kits',
    'price-changes':'Price Changes',
    sync:'Sync with Sage'
  };
  const subs = {
    list:'Full product catalogue',
    variations:'Colour, size and finish variants per product',
    components:'Bill-of-materials breakdown',
    kits:'Bundled product groupings',
    'price-changes':'Update pricing across the catalogue',
    sync:'Sage Accounting integration'
  };

  const primaryAction = tab === 'variations'
    ? (mgCanRoute('variation-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('variation-new')}><Icon name="plus" size={14}/> New Variation</button>)
    : tab === 'components'
    ? (mgCanRoute('component-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('component-new')}><Icon name="plus" size={14}/> New Component</button>)
    : tab === 'kits'
    ? (mgCanRoute('kit-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('kit-new')}><Icon name="plus" size={14}/> New Kit</button>)
    : tab === 'price-changes'
    ? <>
        <button className="btn btn-secondary"><Icon name="download" size={14}/> Download Price List</button>
        <button className="btn btn-secondary"><Icon name="upload" size={14}/> Upload New Pricing</button>
        {mgCanRoute('price-change-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('price-change-new')}><Icon name="plus" size={14}/> Adjust Prices</button>}
      </>
    : tab === 'sync'
    ? <>
        <span style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:12,color:'var(--slate-600)',padding:'6px 12px',background:'var(--emerald-light)',borderRadius:8}}>
          <span style={{width:7,height:7,borderRadius:'50%',background:'var(--emerald)'}}/>Sage connected
        </span>
        {mgCanAct('sync.products') && <button className="btn btn-primary"><Icon name="refresh" size={14}/> Sync Now</button>}
      </>
    : <>
        {mgCanAct('sync.products') && <button className="btn btn-secondary"><Icon name="refresh" size={14}/> Sync with Sage</button>}
        {mgCanRoute('product-new') && <button className="btn btn-primary" onClick={()=>onNavigate&&onNavigate('product-new')}><Icon name="plus" size={14}/> New Product</button>}
      </>;

  // Paging (25 a page) over the list the current tab shows.
  const PAGED_LISTS = {
    'price-changes': () => PRICE_UPDATE.filter(p => !search || (p.code+p.desc+p.supplier).toLowerCase().includes(search.toLowerCase())),
    'list': () => PRODUCTS.filter(p => !search || (p.code+p.desc+p.cat+p.supplier).toLowerCase().includes(search.toLowerCase())),
    'variations': () => PRODUCT_VARIATIONS.filter(v => !search || (v.product+v.variant).toLowerCase().includes(search.toLowerCase())),
    'components': () => PRODUCT_COMPONENTS.filter(c => !search || (c.code+c.parent+c.compName).toLowerCase().includes(search.toLowerCase())),
    'kits': () => PRODUCT_KITS.filter(k => !search || (k.kit+k.product).toLowerCase().includes(search.toLowerCase())),
    'sync': () => SAGE_SYNC.filter(s => !search || (s.code+s.desc+s.sageLink).toLowerCase().includes(search.toLowerCase())),
  };
  const [pageRows, pager] = usePaged(PAGED_LISTS[tab] ? PAGED_LISTS[tab]() : [], tab + '|' + (typeof search === 'string' ? search : ''));

  return (
    <>
      <PageHeader title={titles[tab]} sub={subs[tab]} actions={primaryAction}/>

      <ModuleTabs tabs={subTabs} active={tab} onNavigate={onNavigate}/>

      <FilterToolbar
        search={search} setSearch={setSearch}
        chips={tab === 'list' ? [{label:'Category',value:'All'},{label:'Supplier',value:'All'},{label:'Type',value:'All'}]
             : tab === 'price-changes' ? [{label:'Type',value:'All'},{label:'Supplier',value:'All'}]
             : tab === 'sync' ? [{label:'Status',value:'All'}]
             : [{label:'Search',value:'All'}]}
        onChipRemove={()=>{}}
        exports={tab !== 'sync'}/>

      {/* PRODUCT LIST */}
      {tab === 'list' && (
        <div className="table-wrap">
          <div className="table-scroll">
            <table className="data">
              <thead><tr>
                <th>Type</th><th>Code</th><th>Description</th><th>Sage Sales</th>
                <th style={{textAlign:'right'}}>Price</th>
                {SC && <th style={{textAlign:'right'}}>Cost</th>}
                <th>Unit</th><th>Tax</th><th>Date</th>
                <th style={{textAlign:'center'}}>Current</th>
                <th style={{textAlign:'center'}}>Deposit</th>
                <th style={{textAlign:'right'}}>Stock</th>
                <th style={{textAlign:'center'}}>Public</th>
                <th style={{textAlign:'right'}}>Min Qty</th>
                <th style={{textAlign:'center'}}>Kit</th>
                <th style={{textAlign:'center'}}>Component</th>
                <th style={{width:40}}></th>
              </tr></thead>
              <tbody>
                {pageRows.map(p => (
                  <tr key={p.code} onClick={() => onNavigate && onNavigate(MG.productRoute(p.code))} style={{cursor:'pointer'}} data-record={p.code}>
                    <td><Badge variant={p.type==='Service'?'purple':'slate'}>{p.type}</Badge></td>
                    <td className="cell-mono">{p.code}</td>
                    <td style={{minWidth:220, fontWeight:500}}>{p.desc}</td>
                    <td style={{fontSize:12, color:'var(--slate-600)'}}>{p.sageSales}</td>
                    <td className="cell-num" style={{fontWeight:600}}>{fmtZ(p.price)}</td>
                    {SC && <td className="cell-num" style={{color:'var(--slate-700)'}}>{fmtZ(p.cost)}</td>}
                    <td style={{color:'var(--slate-500)', fontSize:12}}>{p.unit}</td>
                    <td style={{fontSize:12}}>{p.tax}</td>
                    <td style={{fontSize:12, color:'var(--slate-600)', whiteSpace:'nowrap'}}>{p.date}</td>
                    <td style={{textAlign:'center'}}>{p.current ? <Icon name="check" size={14} style={{color:'var(--emerald)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>}</td>
                    <td style={{textAlign:'center'}}>{p.deposit ? <Icon name="check" size={14} style={{color:'var(--emerald)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>}</td>
                    <td className="cell-num" style={{color: p.low ? 'var(--amber)' : 'inherit', fontWeight: p.low ? 600 : 400}}>{p.stock}</td>
                    <td style={{textAlign:'center'}}>{p.pub ? <Icon name="check" size={14} style={{color:'var(--emerald)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>}</td>
                    <td className="cell-num">{p.minQty}</td>
                    <td style={{textAlign:'center'}}>{p.kit ? <Icon name="check" size={14} style={{color:'var(--sky)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>}</td>
                    <td style={{textAlign:'center'}}>{p.component ? <Icon name="check" size={14} style={{color:'var(--sky)'}}/> : <span style={{color:'var(--slate-300)'}}>—</span>}</td>
                    <td>
                      <RowMenu items={[
                        { hidden: !mgCanRoute('product-edit'), icon:'pencil', label:'Edit Product', onClick: () => onNavigate && onNavigate('product-edit') },
                        { icon:'eye', label:'Price History' },
                        { divider:true },
                        { icon:'trash', label:'Delete', danger:true }
                      ]}/>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>{pager}
        </div>
      )}

      {/* VARIATIONS */}
      {tab === 'variations' && (
        <div className="table-wrap">
          <table className="data responsive-table">
            <thead><tr>
              <th>Ref</th><th>Product</th><th>Variant</th><th style={{width:40}}></th>
            </tr></thead>
            <tbody>
              {pageRows.map(v=>(
                <tr key={v.id} onClick={() => onNavigate && onNavigate(MG.productRoute(v.code))} style={{cursor:'pointer'}} data-record={v.code}>
                  <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{v.id}</td>
                  <td data-label="Product" className="full" style={{fontWeight:500}}>{v.product}</td>
                  <td data-label="Variant" style={{color:'var(--slate-700)'}}>{v.variant}</td>
                  <td className="actions"><RowMenu items={[
                    { hidden: !mgCanRoute('variation-edit'), icon:'pencil', label:'Edit', onClick: () => onNavigate && onNavigate('variation-edit') },
                    { divider:true },
                    { icon:'trash', label:'Delete', danger:true }
                  ]}/></td>
                </tr>
              ))}
            </tbody>
          </table>{pager}
        </div>
      )}

      {/* COMPONENTS */}
      {tab === 'components' && (
        <div className="table-wrap">
          <div className="table-scroll">
            <table className="data">
              <thead><tr>
                <th>Code</th><th>Parent Product</th><th>Component Code</th><th>Component Name</th>
                <th style={{textAlign:'right'}}>Quantity</th>
                <th style={{textAlign:'right'}}>Dimension Qty</th>
                <th>Dimension 1</th><th>Dimension 2</th><th>Dimension 3</th>
                <th style={{width:40}}></th>
              </tr></thead>
              <tbody>
                {pageRows.map(c=>(
                  <tr key={c.code} onClick={() => MG.db.productByCode.has(c.parent.split(' ')[0]) && onNavigate && onNavigate(MG.productRoute(c.parent.split(' ')[0]))} style={{cursor: MG.db.productByCode.has(c.parent.split(' ')[0]) ? 'pointer' : undefined}} data-record={c.parent.split(' ')[0]}>
                    <td className="cell-mono link" style={{fontWeight:600}}>{c.code}</td>
                    <td style={{fontWeight:500, minWidth:200}}>{c.parent}</td>
                    <td className="cell-mono" style={{fontSize:12, color:'var(--slate-600)'}}>{c.components}</td>
                    <td>{c.compName}</td>
                    <td className="cell-num">{c.qty}</td>
                    <td className="cell-num">{c.dimQty}</td>
                    <td className="cell-mono" style={{fontSize:12}}>{c.d1}</td>
                    <td className="cell-mono" style={{fontSize:12}}>{c.d2}</td>
                    <td className="cell-mono" style={{fontSize:12}}>{c.d3}</td>
                    <td><RowMenu items={[
                      { hidden: !mgCanRoute('component-edit'), icon:'pencil', label:'Edit', onClick: () => onNavigate && onNavigate('component-edit') },
                      { divider:true },
                      { icon:'trash', label:'Delete', danger:true }
                    ]}/></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>{pager}
        </div>
      )}

      {/* KITS */}
      {tab === 'kits' && (
        <div className="table-wrap">
          <table className="data responsive-table">
            <thead><tr>
              <th>Ref</th><th>Kit</th><th>Product</th><th style={{width:40}}></th>
            </tr></thead>
            <tbody>
              {pageRows.map(k=>(
                <tr key={k.id} onClick={() => onNavigate && onNavigate(MG.productRoute(k.code))} style={{cursor:'pointer'}} data-record={k.code}>
                  <td data-label="Ref" className="cell-mono link" style={{fontWeight:600}}>{k.id}</td>
                  <td data-label="Kit" className="full" style={{fontWeight:600}}>{k.kit}</td>
                  <td data-label="Product" style={{color:'var(--slate-700)'}}>{k.product}</td>
                  <td className="actions"><RowMenu items={[
                    { hidden: !mgCanRoute('kit-edit'), icon:'pencil', label:'Edit', onClick: () => onNavigate && onNavigate('kit-edit') },
                    { divider:true },
                    { icon:'trash', label:'Delete', danger:true }
                  ]}/></td>
                </tr>
              ))}
            </tbody>
          </table>{pager}
        </div>
      )}

      {/* PRICE CHANGES grid */}
      {tab === 'price-changes' && (
        <>
          <div className="summary-strip">
            <span><strong>{PRICE_UPDATE.length}</strong> <span className="lbl">products in pricing grid</span></span>
            <span><span className="lbl">Last grid update:</span> <strong>29 Apr 2026 · Liam Botha</strong></span>
            <span style={{marginLeft:'auto'}}>{Object.keys(edits).length > 0 && <strong style={{color:'var(--sky)'}}>{Object.keys(edits).length} unsaved changes</strong>}</span>
          </div>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead><tr>
                  <th>Type</th><th>Supplier</th><th>Code</th><th>Description</th>
                  <th style={{textAlign:'right'}}>Price (ex)</th>
                  <th>Unit</th>
                  {SC && <><th style={{textAlign:'right'}}>Cost</th>
                  <th style={{textAlign:'right'}}>Labour</th>
                  <th style={{textAlign:'right'}}>GP%</th></>}
                </tr></thead>
                <tbody>
                  {pageRows.map(p=>{
                    const v = edits[p.code] !== undefined ? edits[p.code] : p.priceEx;
                    const isEdited = edits[p.code] !== undefined;
                    return (
                      <tr key={p.code}>
                        <td><Badge variant={p.type==='Service'?'purple':'slate'}>{p.type}</Badge></td>
                        <td style={{fontSize:12, color:'var(--slate-700)'}}>{p.supplier}</td>
                        <td className="cell-mono link"><a href={'#'+MG.productRoute(p.code)} onClick={(e)=>{e.preventDefault(); onNavigate && onNavigate(MG.productRoute(p.code));}} data-record={p.code}>{p.code}</a></td>
                        <td style={{minWidth:200, fontWeight:500}}>{p.desc}</td>
                        <td style={{textAlign:'right', padding:'4px 14px'}}>
                          {/* Price inputs only for roles that may change prices (price.change); others see the price. */}
                          {mgCanAct('price.change')
                            ? <input type="number" value={v} onChange={(e)=>setEdits(s=>({...s, [p.code]:e.target.value}))}
                                style={{width:110, padding:'4px 8px', border:'1px solid '+(isEdited?'var(--sky)':'var(--border)'), borderRadius:5, textAlign:'right', fontFamily:'var(--mono)', background: isEdited ? 'var(--sky-50)' : 'white'}}/>
                            : <span className="mono">{fmtZ(p.priceEx)}</span>}
                        </td>
                        <td style={{color:'var(--slate-500)', fontSize:12}}>{p.unit}</td>
                        {SC && <><td className="cell-num">{fmtZ(p.cost)}</td>
                        <td className="cell-num" style={{color:'var(--slate-600)'}}>{fmtZ(p.labour)}</td>
                        <td className="cell-num"><span style={{color:p.gp>=20?'var(--emerald)':p.gp>=10?'var(--amber)':'var(--red)', fontWeight:600}}>{p.gp}%</span></td></>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>{pager}
            </div>
          </div>
          {Object.keys(edits).length > 0 && (
            <div className="bulk-bar open">
              <span className="ct">{Object.keys(edits).length} price{Object.keys(edits).length>1?'s':''} modified</span>
              <button className="btn btn-sm" onClick={() => setEdits({})}>Discard</button>
              <button className="btn btn-sm" style={{background:'var(--sky)'}}><Icon name="save" size={12}/> Save All Changes</button>
            </div>
          )}
        </>
      )}

      {/* SYNC WITH SAGE */}
      {tab === 'sync' && (
        <>
          <div className="summary-strip">
            <span><strong>{SAGE_SYNC.filter(s=>s.status==='Synced').length}</strong> <span className="lbl">synced</span></span>
            <span><strong style={{color:'var(--amber)'}}>{SAGE_SYNC.filter(s=>s.status==='Pending').length}</strong> <span className="lbl">pending</span></span>
            <span><strong style={{color:'var(--red)'}}>{SAGE_SYNC.filter(s=>s.status==='Error').length}</strong> <span className="lbl">errors</span></span>
            <span style={{marginLeft:'auto', color:'var(--slate-600)'}}>Last sync: <strong>Today 09:14</strong></span>
          </div>
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead><tr>
                  <th>Code</th><th>Description</th><th>Sage Link</th>
                  <th style={{textAlign:'right'}}>Price (ex VAT)</th>
                  <th>Unit (per)</th>
                  {SC && <><th style={{textAlign:'right'}}>Unit Cost</th>
                  <th style={{textAlign:'right'}}>Labour Cost</th></>}
                  <th>Status</th>
                  <th style={{width:40}}></th>
                </tr></thead>
                <tbody>
                  {pageRows.map(s=>(
                    <tr key={s.code} onClick={() => onNavigate && onNavigate(MG.productRoute(s.code))} style={{cursor:'pointer'}} data-record={s.code}>
                      <td className="cell-mono">{s.code}</td>
                      <td style={{minWidth:200, fontWeight:500}}>{s.desc}</td>
                      <td className="cell-mono link" style={{color: s.sageLink==='—' ? 'var(--slate-400)' : 'var(--sky)'}}>{s.sageLink}</td>
                      <td className="cell-num" style={{fontWeight:600}}>{fmtZ(s.priceEx)}</td>
                      <td style={{color:'var(--slate-500)', fontSize:12}}>{s.unitPer}</td>
                      {SC && <><td className="cell-num">{fmtZ(s.unitCost)}</td>
                      <td className="cell-num" style={{color:'var(--slate-600)'}}>{fmtZ(s.labourCost)}</td></>}
                      <td><Badge variant={s.status==='Synced'?'emerald':s.status==='Pending'?'amber':'red'}>{s.status}</Badge></td>
                      <td><RowMenu items={[
                        { hidden: !mgCanRoute('sync-edit'), icon:'pencil', label:'Edit Mapping', onClick: () => onNavigate && onNavigate('sync-edit') },
                        { hidden: !mgCanAct('sync.products'), icon:'refresh', label:'Re-sync' },
                        { divider:true },
                        { icon:'eye', label:'View Sage Record' }
                      ]}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>{pager}
          </div>
        </>
      )}
    </>
  );
};

// ===== FORM SHELLS =====
const FormShell = ({ title, sub, back, backLabel, refTag, children, onSave, saveLabel='Save', extraFooter, onNavigate }) => (
  <>
    <div style={{display:'flex', alignItems:'center', gap:14, marginBottom:16, flexWrap:'wrap'}}>
      <button className="btn btn-ghost btn-sm" onClick={() => onNavigate && onNavigate(back)}>
        <Icon name="arrow-left" size={14}/> {backLabel}
      </button>
      {refTag && <span className="mono" style={{fontSize:14, fontWeight:600}}>{refTag}</span>}
    </div>
    <PageHeader title={title} sub={sub}/>
    <div className="card" style={{padding:24}}>
      {children}
      <div style={{display:'flex', justifyContent:'space-between', gap:8, marginTop:24, paddingTop:18, borderTop:'1px solid var(--border)'}}>
        <button className="btn btn-ghost" onClick={() => onNavigate && onNavigate(back)}>Cancel</button>
        <div style={{display:'flex', gap:8}}>{extraFooter}
          <button className="btn btn-primary" onClick={() => onNavigate && onNavigate(back)}>
            <Icon name="check" size={14}/> {saveLabel}
          </button>
        </div>
      </div>
    </div>
  </>
);

const ProductForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode === 'edit';
  return (
    <FormShell
      title={isEdit ? 'Edit Product' : 'New Product'}
      sub={isEdit ? 'Update product details, pricing and flags.' : 'Add a new product to the catalogue.'}
      back="products" backLabel="Back to Products" refTag={isEdit ? 'MB-101' : undefined}
      saveLabel={isEdit ? 'Save Changes' : 'Save Product'} onNavigate={onNavigate}>
      <h3 style={{margin:'0 0 16px', fontSize:14, color:'var(--slate-700)'}}>Product Details</h3>
      <div className="field-row">
        <div className="field"><label>Product Type *</label>
          <select defaultValue="Physical">
            <option>Physical</option><option>Service</option><option>Digital</option>
            <option>Subscription</option><option>Bundle / Kit</option>
          </select>
        </div>
        <div className="field"><label>Category *</label>
          <select><option>Membranes</option><option>Primers</option><option>Sealants</option><option>Flashings</option><option>Tools & Sundries</option></select>
        </div>
      </div>
      <div className="field"><label>Product Name / Description *</label>
        <input defaultValue={isEdit ? 'Acrylic waterproofing — 5L white' : ''} placeholder="e.g. Acrylic waterproofing — 5L white"/>
      </div>
      <div className="field-row">
        <div className="field"><label>Code *</label><input defaultValue={isEdit ? 'MB-101' : ''} placeholder="e.g. MB-101"/></div>
        <div className="field"><label>Supplier</label>
          <select><option>Duraseal Supplies</option><option>Bondex Adhesives</option><option>Hydroguard</option><option>Formsteel</option><option>Internal</option></select>
        </div>
      </div>
      <h3 style={{margin:'22px 0 12px', fontSize:14, color:'var(--slate-700)'}}>Pricing & Tax</h3>
      <div className="field-row">
        <div className="field"><label>Price (ex VAT) *</label><input type="number" defaultValue={isEdit ? 369.57 : ''} placeholder="0.00"/></div>
        <div className="field"><label>Cost *</label><input type="number" defaultValue={isEdit ? 285 : ''} placeholder="0.00"/></div>
      </div>
      <div className="field-row">
        <div className="field"><label>Unit</label>
          <select><option>ea</option><option>m²</option><option>m</option><option>kg</option><option>L</option><option>roll</option><option>hr</option></select>
        </div>
        <div className="field"><label>Tax Rate</label>
          <select><option>15%</option><option>0% (Zero-rated)</option><option>Exempt</option></select>
        </div>
      </div>
      <div className="field-row">
        <div className="field"><label>Sage Sales Account</label>
          <input defaultValue={isEdit ? '3010-Membranes' : ''} placeholder="e.g. 3010-Membranes"/>
        </div>
        <div className="field"><label>Effective Date</label>
          <input type="date" defaultValue="2026-05-26"/>
        </div>
      </div>
      <h3 style={{margin:'22px 0 12px', fontSize:14, color:'var(--slate-700)'}}>Inventory</h3>
      <div className="field-row">
        <div className="field"><label>Current Stock</label><input type="number" defaultValue={isEdit ? 84 : 0}/></div>
        <div className="field"><label>Min Qty (for reorder)</label><input type="number" defaultValue={isEdit ? 20 : 1}/></div>
      </div>
      <h3 style={{margin:'22px 0 12px', fontSize:14, color:'var(--slate-700)'}}>Flags</h3>
      <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:14}} className="flag-grid">
        {[
          ['Physical product','Tangible item shipped from stock', true],
          ['Digital product','Downloadable or licence-based', false],
          ['Service','Labour/inspection time-based', false],
          ['Current','Active on the catalogue', true],
          ['Requires deposit','Deposit needed before order', false],
          ['Public','Visible on customer portal/website', true],
          ['Kit / bundle','Includes multiple products', false],
          ['Component','Used as a sub-part of another product', false]
        ].map(([l,desc,on],i)=>(
          <label key={i} style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, padding:'10px 12px', border:'1px solid var(--border)', borderRadius:8, background:'var(--slate-50)'}}>
            <div>
              <div style={{fontWeight:500, fontSize:13}}>{l}</div>
              <div style={{fontSize:11, color:'var(--slate-500)', marginTop:1}}>{desc}</div>
            </div>
            <Toggle on={on}/>
          </label>
        ))}
      </div>
      <style>{`@media (max-width:720px){ .flag-grid{ grid-template-columns:1fr !important; } }`}</style>
    </FormShell>
  );
};

const VariationForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode === 'edit';
  return (
    <FormShell title={isEdit ? 'Edit Variation' : 'New Variation'}
      sub="Define a colour, size, finish or other variant of an existing product."
      back="product-variations" backLabel="Back to Variations"
      refTag={isEdit ? 'V-101' : undefined}
      saveLabel={isEdit ? 'Save Changes' : 'Save Variation'} onNavigate={onNavigate}>
      <h3 style={{margin:'0 0 16px', fontSize:14, color:'var(--slate-700)'}}>Variation Details</h3>
      <div className="field"><label>Product *</label>
        <select defaultValue={isEdit ? 'MB-101' : ''}>
          <option value="">— Select base product —</option>
          {PRODUCTS.map(p => <option key={p.code} value={p.code}>{p.code} — {p.desc}</option>)}
        </select>
      </div>
      <div className="field-row">
        <div className="field"><label>Variant Attribute *</label>
          <select><option>Colour</option><option>Size</option><option>Finish</option><option>Thickness</option><option>Pack Size</option></select>
        </div>
        <div className="field"><label>Variant Value *</label>
          <input defaultValue={isEdit ? 'Terracotta' : ''} placeholder="e.g. Terracotta, 5L, 3mm"/>
        </div>
      </div>
      <div className="field" style={{margin:0}}>
        <label>Notes</label>
        <textarea rows={3} placeholder="Optional context about this variant..."/>
      </div>
    </FormShell>
  );
};

const ComponentForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode === 'edit';
  return (
    <FormShell title={isEdit ? 'Edit Component' : 'New Component'}
      sub="Bill-of-materials entry — links a sub-part to a parent product."
      back="product-components" backLabel="Back to Components"
      refTag={isEdit ? 'CMP-001' : undefined}
      saveLabel={isEdit ? 'Save Changes' : 'Save Component'} onNavigate={onNavigate}>
      <h3 style={{margin:'0 0 16px', fontSize:14, color:'var(--slate-700)'}}>Component Details</h3>
      <div className="field-row">
        <div className="field"><label>Code *</label><input defaultValue={isEdit ? 'CMP-001' : ''} placeholder="e.g. CMP-001"/></div>
        <div className="field"><label>Parent Product *</label>
          <select>
            <option value="">— Select parent —</option>
            {PRODUCTS.map(p => <option key={p.code}>{p.code} — {p.desc}</option>)}
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field"><label>Component (sub-part) *</label>
          <select>
            <option value="">— Select component —</option>
            <option>PKG-501 Plastic pail 5L</option>
            <option>RAW-101 Acrylic resin base</option>
            <option>RAW-110 White pigment</option>
            <option>RAW-201 PU base compound</option>
            <option>RAW-301 Galvanised steel sheet</option>
          </select>
        </div>
        <div className="field"><label>Component Name *</label>
          <input defaultValue={isEdit ? 'Pail — 5L plastic' : ''} placeholder="Display name on BOM"/>
        </div>
      </div>
      <div className="field-row">
        <div className="field"><label>Quantity *</label><input type="number" step="0.01" defaultValue={isEdit ? 1 : ''} placeholder="0"/></div>
        <div className="field"><label>Dimension Quantity</label><input type="number" defaultValue={isEdit ? 1 : 1} placeholder="1"/></div>
      </div>
      <h3 style={{margin:'18px 0 12px', fontSize:14, color:'var(--slate-700)'}}>Dimensions</h3>
      <div className="field-row" style={{gridTemplateColumns:'1fr 1fr 1fr'}}>
        <div className="field"><label>Dimension 1</label><input defaultValue={isEdit ? '180mm' : ''} placeholder="e.g. 180mm"/></div>
        <div className="field"><label>Dimension 2</label><input defaultValue={isEdit ? '180mm' : ''} placeholder="e.g. 180mm"/></div>
        <div className="field"><label>Dimension 3</label><input defaultValue={isEdit ? '250mm' : ''} placeholder="e.g. 250mm"/></div>
      </div>
    </FormShell>
  );
};

const KitForm = ({ mode='new', onNavigate }) => {
  const isEdit = mode === 'edit';
  return (
    <FormShell title={isEdit ? 'Edit Kit Item' : 'New Kit Item'}
      sub="Add a product to a kit/bundle, or create a new kit."
      back="product-kits" backLabel="Back to Kits"
      refTag={isEdit ? 'KIT-001' : undefined}
      saveLabel={isEdit ? 'Save Changes' : 'Save Kit Item'} onNavigate={onNavigate}>
      <h3 style={{margin:'0 0 16px', fontSize:14, color:'var(--slate-700)'}}>Kit Details</h3>
      <div className="field"><label>Kit *</label>
        <select defaultValue={isEdit ? 'Pool Deck Starter Kit' : ''}>
          <option value="">— Select existing kit or create new —</option>
          <option>Pool Deck Starter Kit</option>
          <option>Residential Re-coat Kit</option>
          <option>Industrial Membrane Kit</option>
          <option>+ Create new kit...</option>
        </select>
      </div>
      <div className="field"><label>Product *</label>
        <select>
          <option value="">— Select product to add to kit —</option>
          {PRODUCTS.map(p => <option key={p.code}>{p.code} — {p.desc}</option>)}
        </select>
      </div>
      <div className="field-row">
        <div className="field"><label>Quantity in Kit</label><input type="number" defaultValue={1}/></div>
        <div className="field"><label>Display Order</label><input type="number" defaultValue={1}/></div>
      </div>
    </FormShell>
  );
};

const PriceChangeForm = ({ onNavigate }) => (
  <FormShell title="Adjust Prices" sub="Bulk price update by category, supplier or formula."
    back="product-price-changes" backLabel="Back to Price Changes"
    saveLabel="Apply Adjustment" onNavigate={onNavigate}>
    <h3 style={{margin:'0 0 16px', fontSize:14, color:'var(--slate-700)'}}>Adjustment Scope</h3>
    <div className="field-row">
      <div className="field"><label>Type</label>
        <select><option>All Products</option><option>Physical only</option><option>Service only</option></select>
      </div>
      <div className="field"><label>Supplier</label>
        <select><option>All Suppliers</option><option>Duraseal Supplies</option><option>Bondex Adhesives</option><option>Hydroguard</option><option>Formsteel</option></select>
      </div>
    </div>
    <div className="field-row">
      <div className="field"><label>Category</label>
        <select><option>All Categories</option><option>Membranes</option><option>Primers</option><option>Sealants</option><option>Flashings</option></select>
      </div>
      <div className="field"><label>Effective Date</label><input type="date" defaultValue="2026-06-01"/></div>
    </div>
    <h3 style={{margin:'22px 0 12px', fontSize:14, color:'var(--slate-700)'}}>Adjustment</h3>
    <div className="field-row">
      <div className="field"><label>Method *</label>
        <select><option>Increase by %</option><option>Decrease by %</option><option>Set to fixed amount</option><option>Round to nearest R5</option></select>
      </div>
      <div className="field"><label>Value</label><input type="number" placeholder="e.g. 5 for 5%"/></div>
    </div>
    <div className="field" style={{margin:0}}>
      <label>Notes</label>
      <textarea rows={3} placeholder="Reason for adjustment, batch reference, etc."/>
    </div>
  </FormShell>
);

const SyncEditForm = ({ onNavigate }) => (
  <FormShell title="Edit Sage Mapping" sub="Update how this product is linked to Sage."
    back="product-sync" backLabel="Back to Sync"
    refTag="MB-101" saveLabel="Save Mapping" onNavigate={onNavigate}>
    <h3 style={{margin:'0 0 16px', fontSize:14, color:'var(--slate-700)'}}>Sage Link</h3>
    <div className="field-row">
      <div className="field"><label>Code *</label><input defaultValue="MB-101" disabled/></div>
      <div className="field"><label>Sage Link *</label><input defaultValue="STK-30101" placeholder="e.g. STK-30101"/></div>
    </div>
    <div className="field"><label>Description</label>
      <input defaultValue="Acrylic waterproofing — 5L white"/>
    </div>
    <div className="field-row">
      <div className="field"><label>Price (ex VAT) *</label><input type="number" defaultValue={369.57}/></div>
      <div className="field"><label>Unit (per)</label>
        <select defaultValue="ea"><option>ea</option><option>m²</option><option>m</option><option>kg</option><option>hr</option></select>
      </div>
    </div>
    <div className="field-row">
      <div className="field"><label>Unit Cost</label><input type="number" defaultValue={285}/></div>
      <div className="field"><label>Labour Cost</label><input type="number" defaultValue={0}/></div>
    </div>
  </FormShell>
);

Object.assign(window, { Products, ProductForm, VariationForm, ComponentForm, KitForm, PriceChangeForm, SyncEditForm });
