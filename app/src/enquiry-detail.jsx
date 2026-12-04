// ===== ENQUIRY DETAIL =====
const EnquiryDetail = ({ onNavigate }) => {
  const [editing, setEditing] = React.useState(false);
  // The job picked on a list screen (or a default), from the dataset (data/views.js).
  const job = MG.enquiryDetail(MG.selected('job', MG.defaultDetailSeq()));
  const lineItems = job.lines;
  const subtotal = job.subtotal;
  const vat = job.vat;
  const total = job.total;
  const fmt = (n) => "R " + n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('enquiries')}>
          <Icon name="arrow-left" size={14}/> Back to Enquiries
        </button>
        <span className="mono" style={{ fontSize: 14, fontWeight: 600 }}>{job.ref}</span>
        <StatusBadge status={job.status}/>
        <TypeBadge type={job.type}/>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {mgCan('quotes') && <button className="btn btn-secondary"><Icon name="file-text" size={14}/> Generate Quote PDF</button>}
          {mgCan('enquiries', 'edit') && <button className="btn btn-primary" onClick={() => setEditing(!editing)}>
            <Icon name="pencil" size={14}/> {editing ? 'Done editing' : 'Edit Enquiry'}
          </button>}
        </span>
      </div>

      <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--slate-500)', fontWeight: 600 }}>Enquiry</div>
                <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 2 }}>{job.ref}</div>
                <div className="mono" style={{ fontSize: 12, color: 'var(--slate-500)', marginTop: 2 }}>Quote: {job.quote}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: '4px 18px', fontSize: 12 }}>
                <span style={{ color: 'var(--slate-500)' }}>Created</span><span>{job.created}</span>
                <span style={{ color: 'var(--slate-500)' }}>Last update</span><span>{job.lastUpdate}</span>
                <span style={{ color: 'var(--slate-500)' }}>Subject</span><span>{job.subject}</span>
                <span style={{ color: 'var(--slate-500)' }}>Area</span><span>{job.area}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-hd"><h3>Customer Information</h3><a href="#" onClick={(e)=>e.preventDefault()}>View record →</a></div>
            <div className="card-pad" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 24px', fontSize: 13 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--slate-500)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Customer</div>
                <a href="#" onClick={(e)=>e.preventDefault()} style={{ fontSize: 14, fontWeight: 600 }}>{job.customer.name}</a>
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--slate-500)', marginTop: 2 }}>{job.customer.id} · Sage: {job.customer.sage}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--slate-500)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Primary contact</div>
                <div style={{ fontWeight: 500, marginTop: 2 }}>{job.contact ? job.contact.name : '—'}</div>
                <div style={{ color: 'var(--slate-600)', fontSize: 12 }}>{job.contact ? job.contact.line : ''}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-hd">
              <h3>Quote Line Items</h3>
              {mgCan('quotes', 'edit') && <button className="btn btn-secondary btn-sm"><Icon name="plus" size={12}/> Add Line Item</button>}
            </div>
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th style={{ width: 30 }}>#</th>
                    <th>Description</th>
                    <th style={{ width: 60, textAlign: 'right' }}>Qty</th>
                    <th style={{ width: 50 }}>Unit</th>
                    <th style={{ width: 110, textAlign: 'right' }}>Unit Price</th>
                    <th style={{ width: 130, textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((l,i) => (
                    <tr key={i}>
                      <td style={{ color: 'var(--slate-500)' }}>{i+1}</td>
                      <td>{l.d}</td>
                      <td className="cell-num">{l.q}</td>
                      <td style={{ color: 'var(--slate-500)' }}>{l.u}</td>
                      <td className="cell-num">{fmt(l.p)}</td>
                      <td className="cell-num" style={{ fontWeight: 600 }}>{fmt(l.t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '14px 18px', display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ minWidth: 240, display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 24px', fontSize: 13 }}>
                <span style={{ color: 'var(--slate-500)' }}>Subtotal</span><span className="mono">{fmt(subtotal)}</span>
                <span style={{ color: 'var(--slate-500)' }}>VAT ({job.vatPct}%)</span><span className="mono">{fmt(vat)}</span>
                <span style={{ fontWeight: 600, fontSize: 14, paddingTop: 6, borderTop: '1px solid var(--border)' }}>Grand Total</span>
                <span className="mono" style={{ fontWeight: 700, fontSize: 14, paddingTop: 6, borderTop: '1px solid var(--border)' }}>{fmt(total)}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-hd"><h3>Inspection Notes</h3></div>
            <div className="card-pad">
              <div className="field-row">
                <div className="field"><label>Inspection date</label><input key={job.seq} defaultValue={job.inspection ? job.inspection.date : ''} type="date" disabled={!editing}/></div>
                <div className="field"><label>Assigned inspector</label><select key={job.seq} disabled={!editing} defaultValue={job.inspection ? job.inspection.inspector : undefined}>{job.inspectors.map(n => <option key={n}>{n}</option>)}</select></div>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label>Notes</label>
                <textarea key={job.seq} rows={4} disabled={!editing} defaultValue={job.inspection ? job.inspection.notes : ''}/>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Each action shows only to a role that may take it (data/permissions.js). */}
          {(mgCan('quotes', 'edit') || mgCan('invoices', 'create') || mgCan('enquiries', 'approve')) && (
          <div className="card">
            <div className="card-hd"><h3>Quick Actions</h3></div>
            <div className="card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {mgCan('quotes', 'edit') && <button className="btn btn-primary" style={{ justifyContent: 'center' }}><Icon name="send" size={14}/> Send to Customer</button>}
              {mgCan('invoices', 'create') && <button className="btn btn-secondary" style={{ justifyContent: 'center' }}><Icon name="file-text" size={14}/> Create Invoice</button>}
              {mgCan('enquiries', 'approve') && <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-emerald" style={{ flex: 1, justifyContent: 'center' }}><Icon name="check" size={14}/> Mark Won</button>
                <button className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center', color: 'var(--red)', borderColor: '#FECACA' }}><Icon name="x" size={14}/> Mark Lost</button>
              </div>}
            </div>
          </div>
          )}

          <div className="card">
            <div className="card-hd"><h3>Timeline</h3></div>
            <div className="card-pad">
              <div className="timeline">
                {job.timeline.map((t, i) => (
                  <div className="tl-event" key={i}>
                    <div className="tl-meta">{t.meta}</div>
                    <div className="tl-text">{t.text}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 12 }}>
                <input placeholder="Add a note…" style={{ width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 7 }}/>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-hd"><h3>Documents</h3><button className="row-actions-btn"><Icon name="upload" size={14}/></button></div>
            <div style={{ padding: '6px 0' }}>
              {job.documents.map((d,i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', fontSize: 12.5 }}>
                  <Icon name="file-text" size={14} style={{ color: 'var(--slate-500)' }}/>
                  <span style={{ flex: 1 }}>{d.n}</span>
                  <span style={{ color: 'var(--slate-500)' }}>{d.s}</span>
                  <button className="row-actions-btn"><Icon name="download" size={12}/></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @media (max-width: 900px) {
          .detail-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </>
  );
};

window.EnquiryDetail = EnquiryDetail;
