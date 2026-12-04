// ===== CUSTOMERS LIST =====
// From the dataset (data/views.js).
const CUSTOMERS = MG.customerRows();

const Customers = ({ onNavigate }) => {
  const [search, setSearch] = React.useState('');
  const [chips, setChips] = React.useState([{ label: 'Type', value: 'Credit' }, { label: 'Status', value: 'Active' }]);
  const [selected, setSelected] = React.useState(new Set());
  const [page, setPage] = React.useState(1);
  const filtered = CUSTOMERS.filter(c =>
    !search || (c.name + c.code + c.contact).toLowerCase().includes(search.toLowerCase())
  );
  const pageRows = MG.pageOf(filtered, page);
  const toggle = (code) => {
    const n = new Set(selected); n.has(code) ? n.delete(code) : n.add(code); setSelected(n);
  };
  const allSel = filtered.length > 0 && filtered.every(c => selected.has(c.code));
  const toggleAll = () => {
    setSelected(allSel ? new Set() : new Set(filtered.map(c => c.code)));
  };

  return (
    <>
      <PageHeader
        title="Customers"
        sub={`${CUSTOMERS.length} customers total`}
        actions={<>
          <button className="btn btn-secondary"><Icon name="refresh" size={14}/> Import from SageOne</button>
          <button className="btn btn-primary"><Icon name="plus" size={14}/> New Customer</button>
        </>}
      />
      <FilterToolbar
        search={search} setSearch={(v) => { setSearch(v); setPage(1); }}
        chips={chips}
        onChipRemove={(i) => setChips(chips.filter((_,idx)=>idx!==i))}
        onAddFilter={() => setChips([...chips, { label: 'Area', value: 'Gauteng' }])}
      />
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="data responsive-table">
            <thead>
              <tr>
                <th style={{ width: 36 }}><Checkbox checked={allSel} onChange={toggleAll}/></th>
                <th className="sortable">Code</th>
                <th className="sortable">Name</th>
                <th>Account Type</th>
                <th>Status</th>
                <th>Sage Link</th>
                <th>Primary Contact</th>
                <th>Phone</th>
                <th style={{ width: 40 }}></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map(c => (
                <tr key={c.code} className={selected.has(c.code) ? 'selected' : ''} onClick={() => onNavigate('customer-detail')} style={{ cursor: 'pointer' }}>
                  <td onClick={(e)=>e.stopPropagation()}><Checkbox checked={selected.has(c.code)} onChange={() => toggle(c.code)}/></td>
                  <td data-label="Code" className="cell-mono">{c.code}</td>
                  <td data-label="Name" className="cell-bold full">{c.name}</td>
                  <td data-label="Type"><span className={`badge badge-${c.type==='Credit'?'sky':'slate'}`} style={{textTransform:'none', letterSpacing:0}}>{c.type}</span></td>
                  <td data-label="Status"><StatusBadge status={c.status}/></td>
                  <td data-label="Sage">{c.sage !== '—' ? <a href="#" onClick={(e)=>e.preventDefault()}>{c.sage}</a> : <span style={{color:'var(--slate-400)'}}>—</span>}</td>
                  <td data-label="Contact">{c.contact}</td>
                  <td data-label="Phone" className="cell-mono">{c.phone}</td>
                  <td className="actions">
                    <RowMenu items={[
                      { icon: 'pencil', label: 'Edit' },
                      { icon: 'eye', label: 'View Details' },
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
      {selected.size > 0 && (
        <div className={`bulk-bar open`}>
          <span className="ct">{selected.size} customer{selected.size>1?'s':''} selected</span>
          <button className="btn btn-sm danger">Delete Selected</button>
          <button className="btn btn-sm">Export Selected</button>
          <button className="btn btn-sm" onClick={() => setSelected(new Set())}>Cancel</button>
        </div>
      )}
    </>
  );
};

window.Customers = Customers;
