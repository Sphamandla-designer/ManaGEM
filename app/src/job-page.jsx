// ===== JOB PAGE (Phase 3) =====
// One job's record: header, stage tracker and tabs. Replaces the enquiry detail screen and
// reuses its layout: the header row, .detail-grid, cards, data tables, totals block,
// timeline and documents list. Data: MG.jobPage (data/job-page.js). What a role sees and may
// do comes from the permissions matrix (mgCan, mgCanAct, mgSeesCost).

const JOB_STAGE_VARIANT = { enquiry: 'purple', inspection: 'amber', quote: 'sky', accepted: 'emerald', scheduled: 'sky', completed: 'emerald', invoiced: 'slate', paid: 'emerald', lost: 'red', cancelled: 'red' };
const JobStageBadge = ({ stage, label }) => <Badge variant={JOB_STAGE_VARIANT[stage] || 'slate'}>{label}</Badge>;
const jm = (cents) => MG.formatMoney(cents);
const jd = (iso) => MG.fmtDate(iso);
const Lbl = ({ children }) => <div style={{ fontSize: 11, color: 'var(--slate-500)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>{children}</div>;
const KV = ({ rows }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 18px', fontSize: 13 }}>
    {rows.filter(Boolean).map(([k, v], i) => <React.Fragment key={i}><span style={{ color: 'var(--slate-500)' }}>{k}</span><span>{v}</span></React.Fragment>)}
  </div>
);
const Card = ({ title, right, children, pad = true }) => (
  <div className="card">
    {title && <div className="card-hd"><h3>{title}</h3>{right}</div>}
    {pad ? <div className="card-pad">{children}</div> : children}
  </div>
);
const Table = ({ head, children }) => (
  <div className="table-scroll"><table className="data"><thead><tr>{head.filter(Boolean).map((h, i) => {
    const [label, num, w] = Array.isArray(h) ? h : [h];
    return <th key={i} style={{ textAlign: num ? 'right' : undefined, width: w }}>{label}</th>;
  })}</tr></thead><tbody>{children}</tbody></table></div>
);
const P4 = 'Coming in Phase 4';
/** A button that may be disabled with a reason (shown as its tooltip). Never a no-op. */
const ActionButton = ({ a, primary, onRun }) => {
  const cls = `btn ${primary ? 'btn-primary' : 'btn-secondary'}`;
  const body = <><Icon name={a.icon} size={14}/> {a.label}</>;
  return a.disabled
    ? <span title={a.disabled} data-reason={a.disabled}><button className={cls} disabled aria-disabled="true">{body}</button></span>
    : <button className={cls} onClick={() => onRun(a)} data-action={a.id} style={a.danger && !primary ? { color: 'var(--red)', borderColor: '#FECACA' } : undefined}>{body}</button>;
};
const MoreMenu = ({ items, onRun }) => {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef();
  React.useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!items.length) return null;
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button className="btn btn-secondary" onClick={() => setOpen(!open)} aria-expanded={open} data-more="true">More <Icon name="chevron-down" size={14}/></button>
      {open && (
        <div className="menu-pop" style={{ right: 0, top: 40, minWidth: 240 }}>
          {items.map((a) => (
            <span key={a.id} title={a.disabled || undefined} style={{ display: 'block' }}>
              <button className={`menu-item${a.danger ? ' danger' : ''}`} disabled={!!a.disabled} data-action={a.disabled ? undefined : a.id} data-reason={a.disabled || undefined}
                onClick={() => { setOpen(false); onRun(a); }}>
                <Icon name={a.icon} size={14}/> {a.label}
                {a.disabled && <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--slate-500)' }}>{a.disabled === P4 ? 'Phase 4' : 'Not yet'}</span>}
              </button>
            </span>
          ))}
        </div>
      )}
    </span>
  );
};

// ---------- forms for the actions that work today (data/changes.js) ----------
const nowAt = () => { const d = new Date(); return `${MG.today}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const meId = () => { const id = mgMe().staffId; return id && MG.db.staffById.has(id) ? id : 'EMP-001'; };
const ActionDrawer = ({ flow, job, onClose }) => {
  const [f, setF] = React.useState(() => ({ reason: '', detail: '', pct: Math.min(99, (job.overview.delivery.pct || 0) + 10), note: '', signedBy: job.overview.contact ? job.overview.contact.name : '' }));
  const [err, setErr] = React.useState(null);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr(null); };
  const base = { seq: job.seq, on: MG.today, byId: meId() };
  const change = {
    lost: { ...base, op: 'lost', reason: f.reason, detail: f.detail },
    progress: { ...base, op: 'progress', pct: Number(f.pct), note: f.note },
    complete: { ...base, op: 'complete' },
    signOff: { ...base, op: 'signOff', signedBy: f.signedBy },
  }[flow];
  const save = () => { const e = MG.change(change); if (e) setErr(e); else onClose(true); };
  const T = { lost: 'Mark enquiry lost', progress: 'Log progress', complete: 'Mark job complete', signOff: 'Record customer sign-off' }[flow];
  const btn = { lost: 'Mark lost', progress: 'Save progress', complete: 'Mark complete', signOff: 'Record sign-off' }[flow];
  return (
    <Drawer open={true} onClose={() => onClose(false)} title={`${T} · ${job.ref}`}
      footer={<><button className="btn btn-ghost" onClick={() => onClose(false)}>Cancel</button><button className={`btn ${flow === 'lost' ? 'btn-secondary' : 'btn-primary'}`} style={flow === 'lost' ? { color: 'var(--red)', borderColor: '#FECACA' } : undefined} onClick={save} data-save="true">{btn}</button></>}>
      {flow === 'lost' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>The job leaves the pipeline and shows as Lost. A reason is required.</p>
        <div className="field"><label>Reason *</label>
          <select value={f.reason} onChange={set('reason')} data-field="reason"><option value="">Choose a reason…</option>{MG.LOST_REASONS.map(r => <option key={r}>{r}</option>)}</select></div>
        <div className="field"><label>Details{f.reason === 'Other' ? ' *' : ''}</label><textarea rows={3} value={f.detail} onChange={set('detail')} placeholder="What did the customer say?" data-field="detail"/></div>
      </>}
      {flow === 'progress' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>Last update: {job.overview.delivery.pct}%{job.overview.delivery.latest ? ` on ${jd(job.overview.delivery.latest.on)}` : ''}.</p>
        <div className="field"><label>Progress (%) *</label><input type="number" min={1} max={99} value={f.pct} onChange={set('pct')} data-field="pct"/></div>
        <div className="field"><label>What was done *</label><textarea rows={3} value={f.note} onChange={set('note')} placeholder="e.g. Primer coat finished on the east roof" data-field="note"/></div>
      </>}
      {flow === 'complete' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>Records the work as finished today, with you as the QC check. The job then waits for the customer's sign-off before the final invoice.</p>
        <KV rows={[['Completed on', jd(MG.today)], ['QC by', mgMe().name], ['Progress', `${job.overview.delivery.pct}% → 100%`]]}/>
      </>}
      {flow === 'signOff' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>The customer accepts the completed work. The final invoice can be raised after this.</p>
        <div className="field"><label>Signed by *</label><input value={f.signedBy} onChange={set('signedBy')} data-field="signedBy"/></div>
        <KV rows={[['Signed on', jd(MG.today)], ['Recorded by', mgMe().name]]}/>
      </>}
      {err && <div role="alert" style={{ marginTop: 12, color: 'var(--red)', fontSize: 13 }}><Icon name="alert-triangle" size={13}/> {err}</div>}
    </Drawer>
  );
};

// ---------- stage tracker ----------
const StageTracker = ({ t, money }) => {
  const cells = t.steps.length + (t.exit ? 1 : 0);
  const flags = t.flags.filter(f => money || !f.money);
  return (
    <>
      <div className="pipeline" style={{ gridTemplateColumns: `repeat(${cells}, 1fr)`, marginBottom: flags.length ? 10 : 16 }} data-tracker="true">
        {t.steps.map((s) => (
          <div key={s.id} className={`pipeline-cell${s.current ? ' active' : ''}`} style={{ cursor: 'default' }} data-stage={s.id} data-on={s.on || ''} data-current={s.current ? 'true' : undefined}>
            <div className="lbl" style={{ display: 'flex', alignItems: 'center', gap: 5, color: s.reached ? undefined : 'var(--slate-400)' }}>
              {s.reached && <Icon name="check-circle" size={12} style={{ color: 'var(--emerald)' }}/>}{s.label}
            </div>
            <div style={{ fontSize: 13, fontWeight: s.reached ? 600 : 400, marginTop: 4, color: s.reached ? 'var(--text)' : 'var(--slate-400)' }}>{s.on ? MG.fmtDate(s.on) : s.skipped ? 'Skipped' : '—'}</div>
            <span className="arrow"/>
          </div>
        ))}
        {t.exit && (
          <div className="pipeline-cell" style={{ cursor: 'default', background: '#FEF2F2' }} data-stage={t.exit.kind} data-on={t.exit.on} data-current="true">
            <div className="lbl" style={{ color: 'var(--red)', display: 'flex', alignItems: 'center', gap: 5 }}><Icon name="x" size={12}/>{t.exit.label}</div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{MG.fmtDate(t.exit.on)}</div>
            {t.exit.reason && <div style={{ fontSize: 11.5, color: 'var(--slate-600)', marginTop: 2 }} title={t.exit.reason}>{t.exit.reason}</div>}
          </div>
        )}
      </div>
      {flags.length > 0 && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }} data-flags="true">
        {flags.map((f, i) => <span key={i} className={`badge badge-${f.variant} badge-dot`} style={{ textTransform: 'none', letterSpacing: 0, fontSize: 12 }} data-flag={f.id}>{f.label}</span>)}
      </div>}
    </>
  );
};

// ---------- tabs ----------
const OverviewTab = ({ p, perms, onNavigate }) => {
  const o = p.overview, d = o.delivery;
  return (
    <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title="Scope" right={o.scope.from && <span style={{ fontSize: 12, color: 'var(--slate-500)' }}>From {o.scope.from.no} · {o.scope.from.status.toLowerCase()}</span>}>
          {o.scope.from ? <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 18px', fontSize: 13 }} data-scope="true">
            {o.scope.work.length > 0 && <><span style={{ color: 'var(--slate-500)' }}>Work</span>
              <span>{o.scope.work.map((w, i) => <div key={i}><span className="mono">{w.qty} {w.unit}</span> {w.d.charAt(0).toLowerCase() + w.d.slice(1)}</div>)}</span></>}
            {o.scope.system.length > 0 && <><span style={{ color: 'var(--slate-500)' }}>System</span>
              <span>{o.scope.system.map((w, i) => <div key={i}>{w.d} <span className="mono" style={{ color: 'var(--slate-500)' }}>× {w.qty} {w.unit}</span></div>)}</span></>}
            {o.scope.other.length > 0 && <><span style={{ color: 'var(--slate-500)' }}>Also</span><span>{o.scope.other.map(w => w.d).join(' · ')}</span></>}
          </div> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>The scope is set out once the quote is written.</div>}
          {o.scope.request && <div style={{ fontSize: 13, color: 'var(--slate-700)', marginTop: 12 }}><span style={{ color: 'var(--slate-500)' }}>Customer’s request:</span> {o.scope.request}</div>}
          <div style={{ fontSize: 12, color: 'var(--slate-500)', marginTop: 12 }}>{p.type} · enquiry by {o.source.toLowerCase()}{o.warrantyRequested ? ' · warranty requested' : ''}</div>
        </Card>
        <Card title="Site">
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{p.site.street}</div>
          <div style={{ fontSize: 13, color: 'var(--slate-600)' }}>{[p.site.suburb, p.site.city, p.site.region].filter(Boolean).join(', ')}</div>
        </Card>
        {o.outcome ? <Card title="Outcome">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}><JobStageBadge stage={o.outcome.kind} label={o.outcome.label}/></div>
          <KV rows={[['Reason', o.outcome.reason || '—'], ['Date', jd(o.outcome.on)], ['Marked by', o.outcome.by]]}/>
        </Card> : <Card title="Current progress">
          {d.status ? <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <StatusBadge status={d.status === 'Final QC' ? 'QC' : d.status}/>
              <span className="margin-bar"><span className="track" style={{ width: 200 }}><span className="fill" style={{ display: 'block', width: d.pct + '%', background: 'var(--emerald)' }}/></span>{d.pct}%</span>
            </div>
            {p.completion ? <div style={{ fontSize: 13, color: 'var(--slate-700)' }}>Completed {jd(p.completion.on)} · QC by {p.completion.qcBy} · {p.completion.signedOff ? 'signed off by the customer' : 'awaiting the customer\u2019s sign-off'}</div>
              : d.latest ? <div style={{ fontSize: 13, color: 'var(--slate-700)' }}>{jd(d.latest.on)} · {d.latest.by}: {d.latest.note}</div> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No progress logged yet.</div>}
          </> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Work hasn’t been booked yet. Progress shows here once the job is on the schedule.</div>}
        </Card>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title="Contacts" pad={false}>
          <div style={{ padding: '6px 0' }}>
            {[o.contact, ...o.otherContacts].filter(Boolean).map((c, i) => (
              <div key={c.id} style={{ padding: '8px 18px', fontSize: 12.5 }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{c.name} {i === 0 && <Badge variant="sky">Job contact</Badge>}</div>
                <div style={{ color: 'var(--slate-500)' }}>{c.role}</div>
                <div style={{ color: 'var(--slate-600)' }}>{[c.phone, c.email].filter(Boolean).join(' · ')}</div>
              </div>
            ))}
            {!o.contact && !o.otherContacts.length && <div style={{ padding: '8px 18px', fontSize: 13, color: 'var(--slate-500)' }}>No contacts on this customer.</div>}
          </div>
        </Card>
        <Card title="Key dates">{o.dates.length ? <KV rows={o.dates.map(([k, v]) => [k, jd(v)])}/> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No dates beyond those on the tracker.</div>}</Card>
        {perms.prices && <Card title="Value">
          {o.value ? <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 24px', fontSize: 13 }}>
              <span style={{ color: 'var(--slate-500)' }}>{o.value.version} · {o.value.status}</span><span/>
              <span style={{ color: 'var(--slate-500)' }}>Ex VAT</span><span className="mono">{jm(o.value.net)}</span>
              <span style={{ color: 'var(--slate-500)' }}>VAT</span><span className="mono">{jm(o.value.vat)}</span>
              <span style={{ fontWeight: 600, paddingTop: 6, borderTop: '1px solid var(--border)' }}>Total</span>
              <span className="mono" style={{ fontWeight: 700, paddingTop: 6, borderTop: '1px solid var(--border)' }} data-value={o.value.net}>{jm(o.value.total)}</span>
            </div>
          </> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No quote sent yet.</div>}
        </Card>}
      </div>
    </div>
  );
};

const QuoteLines = ({ v, perms, onNavigate }) => (
  <>
    <Table head={['#', 'Description', ['Qty', 1, 70], ['Unit', 0, 50], perms.prices && ['Unit price', 1, 110], perms.prices && ['Disc', 1, 60], perms.prices && ['Total', 1, 130], perms.margin && ['Cost', 1, 120]]}>
      {v.lines.map((l, i) => (
        <tr key={i}>
          <td style={{ color: 'var(--slate-500)' }}>{i + 1}</td>
          <td>{l.d} {mgCan('products') && onNavigate && MG.db.productByCode.has(l.code) ? <span style={{ fontSize: 11 }}><RecLink to={MG.productRoute(l.code)} onNavigate={onNavigate} kind="product" mono>{l.code}</RecLink></span> : <span className="mono" style={{ fontSize: 11, color: 'var(--slate-500)' }}>{l.code}</span>}</td>
          <td className="cell-num">{l.qty}</td>
          <td style={{ color: 'var(--slate-500)' }}>{l.unit}</td>
          {perms.prices && <td className="cell-num">{jm(l.price)}</td>}
          {perms.prices && <td className="cell-num">{l.discountPct ? l.discountPct + '%' : '—'}</td>}
          {perms.prices && <td className="cell-num" style={{ fontWeight: 600 }}>{jm(l.total)}</td>}
          {perms.margin && <td className="cell-num" style={{ color: 'var(--slate-600)' }}>{jm(l.cost)}</td>}
        </tr>
      ))}
    </Table>
    {perms.prices && <div style={{ padding: '14px 18px', display: 'flex', justifyContent: 'flex-end' }}>
      <div style={{ minWidth: 260, display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 24px', fontSize: 13 }}>
        <span style={{ color: 'var(--slate-500)' }}>Subtotal</span><span className="mono">{jm(v.net)}</span>
        <span style={{ color: 'var(--slate-500)' }}>VAT ({MG.db.company.vatRatePct}%)</span><span className="mono">{jm(v.vat)}</span>
        <span style={{ fontWeight: 600, fontSize: 14, paddingTop: 6, borderTop: '1px solid var(--border)' }}>Grand Total</span>
        <span className="mono" style={{ fontWeight: 700, fontSize: 14, paddingTop: 6, borderTop: '1px solid var(--border)' }}>{jm(v.total)}</span>
        {perms.margin && <><span style={{ color: 'var(--slate-500)' }}>Cost</span><span className="mono">{jm(v.cost)}</span>
          <span style={{ color: 'var(--slate-500)' }}>Margin</span><span className="mono" style={{ color: v.margin < 0 ? 'var(--red)' : 'var(--emerald)', fontWeight: 600 }}>{jm(v.margin)} · {v.marginPct}%</span></>}
      </div>
    </div>}
  </>
);

const QuoteTab = ({ p, perms, onNavigate }) => {
  const q = p.quote;
  const vs = q ? q.versions : [];
  const [sel, setSel] = React.useState(q && (q.countingV || (vs.length && vs[vs.length - 1].v)));
  const [cmp, setCmp] = React.useState(() => vs.length >= 2 ? [vs[vs.length - 2].v, vs[vs.length - 1].v] : null);
  if (!q || !vs.length) return <div className="card"><EmptyState icon="file-pen" title="No quote yet" sub={p.stage === 'enquiry' || p.stage === 'inspection' ? 'Create the quote from the job’s actions once the scope is known.' : 'This job closed without a quote.'}/></div>;
  const v = vs.find(x => x.v === sel) || vs[vs.length - 1];
  const A = cmp && vs.find(x => x.v === cmp[0]), B = cmp && vs.find(x => x.v === cmp[1]);
  const diff = A && B ? MG.compareVersions(A, B) : null;
  const CH = { Added: 'emerald', Removed: 'red', Changed: 'amber', Same: 'slate' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!perms.prices && <div className="summary-strip"><Icon name="info" size={13}/> Scope only: prices and totals are hidden for your role.</div>}
      <Card title={`Versions · ${q.no}`} pad={false}>
        <Table head={['Version', 'Status', 'Issued', 'Valid until', 'Accepted', 'Prepared by', perms.prices && ['Value (ex VAT)', 1], perms.margin && ['Margin', 1]]}>
          {vs.map(x => (
            <tr key={x.v} onClick={() => setSel(x.v)} style={{ cursor: 'pointer', background: x.v === v.v ? 'var(--sky-50)' : undefined }} data-version={x.v}>
              <td className="cell-mono">{x.no}{x.counts && <span style={{ marginLeft: 6 }}><Badge variant="emerald">Counts</Badge></span>}</td>
              <td><StatusBadge status={x.status}/></td>
              <td>{jd(x.issuedOn)}</td><td>{jd(x.validUntil)}</td><td>{jd(x.acceptedOn)}</td><td>{x.preparedBy}</td>
              {perms.prices && <td className="cell-num">{jm(x.net)}</td>}
              {perms.margin && <td className="cell-num">{x.marginPct}%</td>}
            </tr>
          ))}
        </Table>
      </Card>
      <Card title={`Line items · ${v.no}`} pad={false}><QuoteLines v={v} perms={perms} onNavigate={onNavigate}/></Card>
      {diff && <Card title="Compare versions" pad={false} right={
        <span style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5 }}>
          <select value={cmp[0]} onChange={e => setCmp([Number(e.target.value), cmp[1]])} data-compare="a">{vs.map(x => <option key={x.v} value={x.v}>{x.no}</option>)}</select>
          <span style={{ color: 'var(--slate-500)' }}>→</span>
          <select value={cmp[1]} onChange={e => setCmp([cmp[0], Number(e.target.value)])} data-compare="b">{vs.map(x => <option key={x.v} value={x.v}>{x.no}</option>)}</select>
        </span>}>
        <Table head={['Description', [`Qty ${A.no.split(' ')[1]}`, 1], perms.prices && [`Total ${A.no.split(' ')[1]}`, 1], [`Qty ${B.no.split(' ')[1]}`, 1], perms.prices && [`Total ${B.no.split(' ')[1]}`, 1], 'Change', perms.prices && ['Difference', 1]]}>
          {diff.rows.map(r => (
            <tr key={r.code}>
              <td>{r.d}</td>
              <td className="cell-num">{r.a ? r.a.qty : '—'}</td>{perms.prices && <td className="cell-num">{r.a ? jm(r.a.total) : '—'}</td>}
              <td className="cell-num">{r.b ? r.b.qty : '—'}</td>{perms.prices && <td className="cell-num">{r.b ? jm(r.b.total) : '—'}</td>}
              <td><Badge variant={CH[r.change]}>{r.change}</Badge></td>
              {perms.prices && <td className="cell-num" style={{ color: r.delta < 0 ? 'var(--red)' : r.delta > 0 ? 'var(--emerald)' : undefined }}>{r.delta ? (r.delta > 0 ? '+' : '') + jm(r.delta) : '—'}</td>}
            </tr>
          ))}
        </Table>
        {perms.prices && <div className="summary-strip" style={{ margin: 12 }}>
          <span><span className="lbl">Value change</span> <strong>{(diff.delta > 0 ? '+' : '') + jm(diff.delta)}</strong></span>
          {perms.margin && <span> · <span className="lbl">Margin change</span> <strong>{(diff.deltaMargin > 0 ? '+' : '') + jm(diff.deltaMargin)}</strong></span>}
        </div>}
      </Card>}
    </div>
  );
};

const InspectionsTab = ({ p }) => !p.inspections.length
  ? <div className="card"><EmptyState icon="clipboard-list" title="No inspections" sub={['enquiry'].includes(p.stage) ? 'Schedule a site inspection from the job’s actions.' : 'This job was quoted without a site inspection.'}/></div>
  : <Card title="Site inspections" pad={false}>
      <Table head={['Report', 'Inspector', 'Scheduled', 'Completed', 'Status', ['Photos', 1], 'Findings']}>
        {p.inspections.map(i => (
          <tr key={i.no}>
            <td className="cell-mono">{i.no}</td><td>{i.inspector}</td><td>{jd(i.scheduledOn)}</td><td>{jd(i.completedOn)}</td>
            <td><Badge variant={{ Approved: 'emerald', Submitted: 'sky', Draft: 'amber', Rejected: 'red' }[i.status] || 'slate'}>{i.status}</Badge></td>
            <td className="cell-num">{i.files}</td><td style={{ maxWidth: 360, whiteSpace: 'normal' }}>{i.findings || '—'}</td>
          </tr>
        ))}
      </Table>
    </Card>;

const ScheduleTab = ({ p }) => {
  if (!p.booking && !p.progress.length && !p.completion && !p.builds.length)
    return <div className="card"><EmptyState icon="calendar" title="Not booked yet" sub={p.stage === 'accepted' ? 'Book the job from its actions to put it on the schedule.' : ['lost', 'cancelled'].includes(p.stage) ? `This job was ${p.stage} before it was booked.` : 'The job is booked once the quote is accepted.'}/></div>;
  return (
    <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title="Progress updates" pad={!p.progress.length}>
          {p.progress.length ? <Table head={['Date', ['Progress', 1, 90], 'By', 'Note']}>
            {p.progress.map((x, i) => <tr key={i}><td>{jd(x.on)}</td><td className="cell-num">{x.pct}%</td><td>{x.by}</td><td>{x.note}</td></tr>)}
          </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No progress logged yet.</div>}
        </Card>
        {p.builds.length > 0 && <Card title="Factory builds" pad={false}>
          <Table head={['Build', 'Item', 'Stage', 'Due', 'Completed']}>
            {p.builds.map(b => <tr key={b.no}><td className="cell-mono">{b.no}</td><td>{b.d}</td><td><StatusBadge status={b.stage}/></td><td>{jd(b.dueOn)}</td><td>{jd(b.completedOn)}</td></tr>)}
          </Table>
        </Card>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title="Booking">{p.booking ? <KV rows={[['Starts', jd(p.booking.start)], ['Duration', `${p.booking.days} working days`], ['Planned end', jd(p.booking.end)], ['Foreman', p.booking.foreman], ['Status', p.overview.delivery.status || '—']]}/> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Not booked.</div>}</Card>
        <Card title="Completion">{p.completion ? <KV rows={[['Completed', jd(p.completion.on)], ['QC by', p.completion.qcBy], ['Customer sign-off', p.completion.signedOff ? (p.completion.signedBy ? `${p.completion.signedBy}, ${jd(p.completion.signedOffOn)}` : 'Signed off') : <Badge variant="amber">Awaiting</Badge>]]}/> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Not completed yet.</div>}</Card>
      </div>
    </div>
  );
};

const CostsTab = ({ p, onNavigate }) => {
  const c = p.costing;
  if (!c.quotedValue && !p.dispatches.length) return <div className="card"><EmptyState icon="boxes" title="No costs yet" sub="Costs show once a quote is sent and stock is dispatched to the job."/></div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="mini-stats" style={{ marginBottom: 0 }} data-costing="true">
        <div className="mini-stat"><div className="lbl">Quoted value</div><div className="v mono" style={{ fontSize: 18 }}>{jm(c.quotedValue)}</div><div style={{ fontSize: 12, color: 'var(--slate-500)' }}>ex VAT</div></div>
        <div className="mini-stat"><div className="lbl">Quoted cost</div><div className="v mono" style={{ fontSize: 18 }}>{jm(c.quotedCost)}</div><div style={{ fontSize: 12, color: 'var(--slate-500)' }}>margin {c.quotedMarginPct}%</div></div>
        <div className="mini-stat"><div className="lbl">Actual cost</div><div className="v mono" style={{ fontSize: 18 }}>{jm(c.actualCost)}</div><div style={{ fontSize: 12, color: 'var(--slate-500)' }}>materials {jm(c.materialsCost)} · labour {jm(c.labourCost)}</div></div>
        <div className="mini-stat" style={c.margin < 0 ? { borderColor: '#FECACA' } : undefined}><div className="lbl">Margin</div><div className="v mono" style={{ fontSize: 18, color: c.margin < 0 ? 'var(--red)' : 'var(--emerald)' }}>{jm(c.margin)}</div><div style={{ fontSize: 12, color: 'var(--slate-500)' }}>{c.marginPct}% of quoted value</div></div>
      </div>
      <Card title="Stock dispatched" pad={!p.dispatches.length}>
        {p.dispatches.length ? <Table head={['Document', 'Date', 'Store', 'Product', ['Qty', 1], ['Unit cost', 1], ['Cost', 1]]}>
          {p.dispatches.flatMap(d => d.lines.map((l, i) => (
            <tr key={d.doc + i}>
              <td className="cell-mono">{i === 0 ? d.doc : ''}{i === 0 && d.kind === 'Return' && <> <Badge variant="amber">Return</Badge></>}</td>
              <td>{i === 0 ? jd(d.on) : ''}</td><td>{i === 0 ? d.store : ''}</td>
              <td>{l.code && mgCan('products') ? <><RecLink to={MG.productRoute(l.code)} onNavigate={onNavigate} kind="product" mono>{l.code}</RecLink> </> : null}{l.d}</td><td className="cell-num">{l.qty} {l.unit}</td><td className="cell-num">{jm(l.unitCost)}</td><td className="cell-num">{jm(l.cost)}</td>
            </tr>
          )))}
          <tr><td colSpan={6} style={{ fontWeight: 600 }}>Materials total (quoted {jm(c.quotedMaterials)})</td><td className="cell-num" style={{ fontWeight: 700 }}>{jm(c.materialsCost)}</td></tr>
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No stock dispatched to this job yet.</div>}
      </Card>
      <Card title="Labour" pad={!p.labour.length} right={<span style={{ fontSize: 12, color: 'var(--slate-500)' }}>At quoted cost: there are no timesheets yet</span>}>
        {p.labour.length ? <Table head={['Item', ['Qty', 1], ['Unit cost', 1], ['Cost', 1]]}>
          {p.labour.map((l, i) => <tr key={i}><td>{l.d}</td><td className="cell-num">{l.qty} {l.unit}</td><td className="cell-num">{jm(l.unitCost)}</td><td className="cell-num">{jm(l.cost)}</td></tr>)}
          <tr><td colSpan={3} style={{ fontWeight: 600 }}>Labour total</td><td className="cell-num" style={{ fontWeight: 700 }}>{jm(c.labourCost)}</td></tr>
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No labour on the quote.</div>}
      </Card>
    </div>
  );
};

const SYNC_VARIANT = { Synced: 'emerald', Pending: 'amber', Error: 'red' };
const InvoicesTab = ({ p, onNavigate }) => {
  const m = p.money;
  if (!p.invoices.length) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {m.contractTotal > 0 && <div className="summary-strip"><span><span className="lbl">Accepted value</span> <strong>{jm(m.contractTotal)}</strong></span> · <span><span className="lbl">Deposit due ({m.depositPct}%)</span> <strong>{jm(m.depositDue)}</strong></span></div>}
      <div className="card"><EmptyState icon="file-text" title="No invoices yet" sub={m.contractTotal ? 'Raise the deposit invoice from the job’s actions.' : 'Invoices are raised once the quote is accepted.'}/></div>
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="summary-strip" data-money="true">
        {m.contractTotal > 0 && <><span><span className="lbl">Accepted value</span> <strong>{jm(m.contractTotal)}</strong></span> · </>}
        <span><span className="lbl">Invoiced</span> <strong>{jm(m.invoiced)}</strong></span> · <span><span className="lbl">Received</span> <strong>{jm(m.received)}</strong></span> ·{' '}
        <span><span className="lbl">Balance</span> <strong style={{ color: m.balance > 0 ? 'var(--red)' : undefined }} data-balance={m.balance}>{jm(m.balance)}</strong></span>
        {m.toInvoice > 0 && <> · <span><span className="lbl">Still to invoice</span> <strong>{jm(m.toInvoice)}</strong></span></>}
      </div>
      <Card title="Invoices" pad={false}>
        <Table head={['Invoice', 'Type', 'Issued', 'Due', ['Total', 1], ['Paid', 1], ['Balance', 1], 'Status', 'Aging', 'Accounting']}>
          {p.invoices.map(i => (
            <tr key={i.no} onClick={() => onNavigate(MG.invoiceRoute(i.no))} style={{ cursor: 'pointer' }} data-row-link={MG.invoiceRoute(i.no)}>
              <td className="cell-mono">{i.no}</td><td>{i.kind}</td><td>{jd(i.issuedOn)}</td><td>{jd(i.dueOn)}</td>
              <td className="cell-num">{jm(i.total)}</td><td className="cell-num">{jm(i.paid)}</td><td className="cell-num" style={{ fontWeight: 600 }}>{jm(i.balance)}</td>
              <td><StatusBadge status={i.status === 'Unpaid' ? 'Pending' : i.status === 'Partial' ? 'Pending' : i.status}/></td><td>{i.aging}</td>
              <td>{i.sync ? <span title={i.sync.error || undefined}><Badge variant={SYNC_VARIANT[i.sync.status] || 'slate'}>{i.sync.status}</Badge>{i.sync.error && <div style={{ fontSize: 11.5, color: 'var(--red)', marginTop: 2 }}>{i.sync.error}</div>}</span> : '—'}</td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card title="Receipts" pad={!p.receipts.length}>
        {p.receipts.length ? <Table head={['Receipt', 'Date', 'Reference', 'Allocated to', ['Amount', 1]]}>
          {p.receipts.map((r, i) => <tr key={i}><td className="cell-mono">{r.id}</td><td>{jd(r.on)}</td><td>{r.reference}</td><td className="cell-mono">{r.invoice}</td><td className="cell-num">{jm(r.amount)}</td></tr>)}
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No payments received yet.</div>}
      </Card>
    </div>
  );
};

const WarrantyCard = ({ w, title }) => (
  <Card title={title} right={<Badge variant={{ ok: 'emerald', soon: 'amber', overdue: 'red', expired: 'slate' }[w.status]}>{{ ok: 'Active', soon: 'Due soon', overdue: 'Maintenance overdue', expired: 'Expired' }[w.status]}</Badge>}>
    <KV rows={[['Warranty', <span className="mono">{w.no}</span>], ['Cover', `${w.product} · ${w.years} years`], ['Runs', `${jd(w.startOn)} – ${jd(w.endOn)}`], ['Maintenance', `Every ${w.maintenanceMonths} months`], ['Last visit', jd(w.lastMaintenanceOn)], ['Next visit', jd(w.nextMaintenanceOn)]]}/>
  </Card>
);
const WarrantyTab = ({ p, onNavigate }) => {
  const w = p.warranty;
  if (!w.own && !w.claimOf) return <div className="card"><EmptyState icon="shield" title="No warranty" sub={p.stage === 'paid' ? 'Issue the warranty from the job’s actions.' : 'A warranty is issued once the job is paid in full.'}/></div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {w.claimOf && <Card title="Warranty claim">
        <div style={{ fontSize: 13 }}>This job is a claim under the warranty on <a href={'#' + w.claimOf.route} onClick={(e) => { e.preventDefault(); onNavigate(w.claimOf.route); }} className="mono" data-link="parent">{w.claimOf.ref}</a> — {w.claimOf.title}.</div>
      </Card>}
      {w.claimOf && w.claimOf.warranty && <WarrantyCard w={w.claimOf.warranty} title={`Warranty from ${w.claimOf.ref}`}/>}
      {w.own && <WarrantyCard w={w.own} title="Warranty on this job"/>}
      {w.own && <Card title="Claims" pad={!w.claims.length}>
        {w.claims.length ? <Table head={['Claim job', 'Received', 'Title', 'Stage']}>
          {w.claims.map(c => <tr key={c.seq} onClick={() => onNavigate(c.route)} style={{ cursor: 'pointer' }} data-link="claim"><td className="cell-mono cell-link">{c.ref}</td><td>{jd(c.receivedOn)}</td><td>{c.title}</td><td><JobStageBadge stage={c.stage} label={MG.stageLabel(c.stage)}/></td></tr>)}
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No claims under this warranty.</div>}
      </Card>}
    </div>
  );
};

const DocumentsTab = ({ p }) => {
  const docs = p.documents.filter(d => mgCan(d.module));
  if (!docs.length) return <div className="card"><EmptyState icon="file-text" title="No documents" sub="Quotes, inspection reports, invoices and certificates appear here as they are produced."/></div>;
  return (
    <Card title="Documents" pad={false} right={<span title={P4}><button className="row-actions-btn" disabled aria-label="Upload (coming in Phase 4)"><Icon name="upload" size={14}/></button></span>}>
      <div style={{ padding: '6px 0' }}>
        {docs.map((d, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', fontSize: 12.5 }}>
            <Icon name="file-text" size={14} style={{ color: 'var(--slate-500)' }}/>
            <span style={{ flex: 1 }}>{d.n}</span>
            <span style={{ color: 'var(--slate-500)', minWidth: 180 }}>{d.kind}</span>
            <span style={{ color: 'var(--slate-500)', minWidth: 90 }}>{jd(d.on)}</span>
            <span title={P4}><button className="row-actions-btn" disabled aria-label="Download (coming in Phase 4)"><Icon name="download" size={12}/></button></span>
          </div>
        ))}
      </div>
    </Card>
  );
};

const ActivityTab = ({ p, perms }) => {
  const [text, setText] = React.useState('');
  const [err, setErr] = React.useState(null);
  const events = p.activity.filter(e => perms.money || e.kind !== 'money');
  const add = () => {
    const e = MG.change({ op: 'note', seq: p.seq, at: nowAt(), byId: meId(), text });
    if (e) setErr(e); else { setText(''); setErr(null); }
  };
  return (
    <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 16 }}>
      <Card title={`Activity · ${events.length}`}>
        {events.length ? <div className="timeline">
          {events.map((t, i) => (
            <div className="tl-event" key={i}>
              <div className="tl-meta">{t.dateOnly ? jd(t.at.slice(0, 10)) : `${jd(t.at.slice(0, 10))} · ${t.at.slice(11, 16)}`} · {t.who}</div>
              <div className="tl-text">{t.text}</div>
            </div>
          ))}
        </div> : <EmptyState icon="clock" title="No activity yet"/>}
      </Card>
      <div>
        {perms.note ? <Card title="Add a note">
          <textarea rows={4} value={text} onChange={e => { setText(e.target.value); setErr(null); }} placeholder="Add a note…" style={{ width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 7, fontFamily: 'inherit', fontSize: 13 }} data-field="note"/>
          {err && <div role="alert" style={{ color: 'var(--red)', fontSize: 12.5, marginTop: 6 }}>{err}</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}><button className="btn btn-primary btn-sm" onClick={add} disabled={!text.trim()} data-action="add-note">Add note</button></div>
        </Card> : <div className="summary-strip">Your role can read this job’s activity but not add notes.</div>}
      </div>
    </div>
  );
};

// ---------- the page ----------
const JobPage = ({ id, tab, onNavigate }) => {
  const [, setRev] = React.useState(0);
  const [flow, setFlow] = React.useState(null);
  React.useEffect(() => {
    const on = () => setRev(r => r + 1);
    window.addEventListener('mg:data', on);
    return () => window.removeEventListener('mg:data', on);
  }, []);
  const seq = MG.jobSeqOf(id);
  if (seq == null) return <div className="card"><EmptyState icon="briefcase" title={`There is no job ${id}`} sub="Check the number, or find the job with search (⌘K)." action={<button className="btn btn-secondary" onClick={() => onNavigate(mgCan('enquiries') ? 'enquiries/all' : 'site-jobs')}>Go to the job list</button>}/></div>;
  const p = MG.jobPage(seq);

  const perms = {
    prices: mgCan('quotes'),
    margin: mgCan('quotes') && mgSeesCost(),
    money: mgCan('invoices') || mgCan('debtors'),
    note: mgCanAct('enquiry.note') || mgCanAct('job.progress'),
  };
  const TABS = [
    { id: 'overview', label: 'Overview', show: true },
    { id: 'quote', label: 'Quote', show: true, ct: p.quote ? p.quote.versions.length : 0 },
    { id: 'inspections', label: 'Inspections', show: mgCan('inspections'), ct: p.inspections.length },
    { id: 'schedule', label: 'Schedule & progress', show: mgCan('schedule') || mgCan('site-jobs') },
    { id: 'costs', label: 'Stock & costs', show: mgSeesCost() && (mgCan('site-jobs') || mgCan('inventory')) },
    { id: 'invoices', label: 'Invoices & payments', show: perms.money, ct: p.invoices.length, warn: p.tracker.flags.some(f => f.id === 'overdue') },
    { id: 'warranty', label: 'Warranty', show: true, ct: p.warranty.own ? p.warranty.claims.length || null : null },
    { id: 'documents', label: 'Documents', show: true, ct: p.documents.filter(d => mgCan(d.module)).length },
    { id: 'activity', label: 'Activity', show: true, ct: p.activity.filter(e => perms.money || e.kind !== 'money').length },
  ].filter(t => t.show).map(t => ({ ...t, route: MG.jobRoute(seq, t.id === 'overview' ? null : t.id), ct: t.ct || null }));
  const active = TABS.some(t => t.id === tab) ? tab : 'overview';

  const allowed = p.actions.filter(a => mgCanAct(a.perm));
  // The primary button is always a working action: the first one the role may take (not a
  // destructive one like Mark lost). Unbuilt actions sit in More, disabled with their reason.
  const primary = allowed.find(a => !a.disabled && !a.danger) || null, more = allowed.filter(a => a !== primary);
  const run = (a) => { if (!a.disabled && a.flow) setFlow(a.flow); };
  const custHref = MG.customerRoute(p.customer.id);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14, flexWrap: 'wrap' }} data-job={p.ref}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 22, fontWeight: 600 }}>{p.ref}</span>
            <JobStageBadge stage={p.stage} label={p.stageLabel}/>
            {p.type === 'Warranty Claim' && <TypeBadge type={p.type}/>}
          </div>
          <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4 }}>{p.title}</div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--slate-600)', marginTop: 4 }}>
            <span><Icon name="users" size={12}/> {mgCan('customers')
              ? <a href={'#' + custHref} onClick={(e) => { e.preventDefault(); onNavigate(custHref); }} data-link="customer">{p.customer.name}</a>
              : p.customer.name}</span>
            <span title={p.site.full}><Icon name="briefcase" size={12}/> {p.site.line}</span>
            <span><Icon name="user" size={12}/> Sales rep: {p.rep}</span>
          </div>
        </div>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }} data-actions="true">
          {primary && <ActionButton a={primary} primary onRun={run}/>}
          <MoreMenu items={more} onRun={run}/>
        </span>
      </div>

      <StageTracker t={p.tracker} money={perms.money}/>

      <ModuleTabs tabs={TABS} active={active} onNavigate={onNavigate}/>

      {active === 'overview' && <OverviewTab p={p} perms={perms} onNavigate={onNavigate}/>}
      {active === 'quote' && <QuoteTab p={p} perms={perms} onNavigate={onNavigate}/>}
      {active === 'inspections' && <InspectionsTab p={p}/>}
      {active === 'schedule' && <ScheduleTab p={p}/>}
      {active === 'costs' && <CostsTab p={p} onNavigate={onNavigate}/>}
      {active === 'invoices' && <InvoicesTab p={p} onNavigate={onNavigate}/>}
      {active === 'warranty' && <WarrantyTab p={p} onNavigate={onNavigate}/>}
      {active === 'documents' && <DocumentsTab p={p}/>}
      {active === 'activity' && <ActivityTab p={p} perms={perms}/>}

      {flow && <ActionDrawer flow={flow} job={p} onClose={() => setFlow(null)}/>}
      <style>{`
        @media (max-width: 900px) {
          .detail-grid { grid-template-columns: 1fr !important; }
          [data-tracker] { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>
    </>
  );
};

window.JobPage = JobPage;
