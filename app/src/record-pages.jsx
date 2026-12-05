// ===== RECORD PAGES (Phase 3 Step 2): Customer, Invoice, Product =====
// Same layout and rules as the job page (src/job-page.jsx, loaded before this file, whose
// Card, KV, Table, ActionButton, MoreMenu, jm, jd, nowAt and meId are reused here):
// the primary button is always a working action, unbuilt actions sit in More with their
// reason, every tab has an empty state, and what a role sees comes from the permissions
// matrix. Data: MG.customerPage, MG.invoicePage, MG.productPage (data/record-pages.js).

const INV_VARIANT = { Paid: 'emerald', Overdue: 'red', Partial: 'amber', Unpaid: 'sky' };
const InvBadge = ({ status }) => <Badge variant={INV_VARIANT[status] || 'slate'}>{status}</Badge>;
const SYNC_VAR = { Synced: 'emerald', Pending: 'amber', Error: 'red' };
const SyncBadge = ({ s }) => s ? <Badge variant={SYNC_VAR[s.status] || 'slate'}>{s.status}</Badge> : <span style={{ color: 'var(--slate-500)' }}>—</span>;
const Flag = ({ variant, children, id }) => <span className={`badge badge-${variant} badge-dot`} style={{ textTransform: 'none', letterSpacing: 0, fontSize: 12 }} data-flag={id}>{children}</span>;
const pctTxt = (n) => `${n.toFixed(1).replace(/\.0$/, '')}%`;
/** A link inside the app: a real href (so it can open in a new tab) that navigates in place. */
const RecLink = ({ to, onNavigate, children, kind, mono }) => (
  <a href={'#' + to} className={mono ? 'mono' : undefined} data-link={kind} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onNavigate(to); }}>{children}</a>
);
/** A clickable table row (rows open records, like the lists). */
const RowLink = ({ to, onNavigate, children, k }) => <tr key={k} style={{ cursor: to ? 'pointer' : undefined }} data-row-link={to || undefined} onClick={to ? () => onNavigate(to) : undefined}>{children}</tr>;

// Figures row: the dashboard's KPI cards.
const Figures = ({ items }) => items.length ? (
  <div className="kpi-grid" style={{ marginBottom: 16, gridTemplateColumns: `repeat(${Math.min(4, items.length)}, minmax(0,1fr))` }} data-figures="true">
    {items.map((f) => (
      <div className="kpi" key={f.id} data-figure={f.id} data-value={f.raw != null ? f.raw : undefined}>
        <div className="kpi-icon" style={{ background: `var(--${f.tone || 'slate'}-light, var(--slate-100))`, color: `var(--${f.tone || 'slate-500'})` }}><Icon name={f.icon} size={16}/></div>
        <div className="kpi-label">{f.label.toUpperCase()}</div>
        <div className="kpi-value" style={f.warn ? { color: 'var(--red)' } : undefined}>{f.value}</div>
        {f.sub && <div className="kpi-delta" style={{ color: 'var(--slate-500)' }}>{f.sub}</div>}
      </div>
    ))}
  </div>
) : null;

/** Header actions: the first working action the role may take is primary; the rest go in More. */
const RecActions = ({ actions, onRun }) => {
  const allowed = actions.filter((a) => mgCanAct(a.perm));
  const primary = allowed.find((a) => !a.disabled && !a.danger) || null, more = allowed.filter((a) => a !== primary);
  return (
    <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }} data-actions="true">
      {primary && <ActionButton a={primary} primary onRun={onRun}/>}
      <MoreMenu items={more} onRun={onRun}/>
    </span>
  );
};
const useDataRev = () => {
  const [, setRev] = React.useState(0);
  React.useEffect(() => {
    const on = () => setRev((r) => r + 1);
    window.addEventListener('mg:data', on);
    return () => window.removeEventListener('mg:data', on);
  }, []);
};
const NotFound = ({ what, id, list, onNavigate, icon }) => (
  <div className="card"><EmptyState icon={icon} title={`There is no ${what} ${id}`} sub="Check the number, or find it with search (⌘K)." action={<button className="btn btn-secondary" onClick={() => onNavigate(list)}>Go to the list</button>}/></div>
);
const TabEmpty = ({ icon, title, sub }) => <div className="card"><EmptyState icon={icon} title={title} sub={sub}/></div>;
const Timeline = ({ events, onNavigate }) => (
  <div className="timeline">
    {events.map((t, i) => (
      <div className="tl-event" key={i}>
        <div className="tl-meta">{t.dateOnly ? jd(t.at.slice(0, 10)) : `${jd(t.at.slice(0, 10))} · ${t.at.slice(11, 16)}`} · {t.who}{t.job && <> · <RecLink to={t.route} onNavigate={onNavigate} kind="job" mono>{t.job}</RecLink></>}</div>
        <div className="tl-text">{t.text}</div>
      </div>
    ))}
  </div>
);
const ErrLine = ({ err }) => err ? <div role="alert" style={{ marginTop: 12, color: 'var(--red)', fontSize: 13 }}><Icon name="alert-triangle" size={13}/> {err}</div> : null;
const randsToCents = (s) => { const n = Number(String(s).replace(/[^\d.]/g, '')); return Number.isFinite(n) && String(s).trim() ? Math.round(n * 100) : NaN; };

// ---------- forms for the actions that work today (data/changes.js) ----------
const RecDrawer = ({ flow, ctx, onClose }) => {
  const [f, setF] = React.useState(() => ({
    amount: ctx.balance != null ? (ctx.balance / 100).toFixed(2) : '', reference: '', to: ctx.email || '', note: '',
    method: 'Call', text: '', price: ctx.price != null ? (ctx.price / 100).toFixed(2) : '',
  }));
  const [err, setErr] = React.useState(null);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr(null); };
  const by = meId();
  const change = {
    receipt: () => ({ op: 'receipt', invoice: ctx.no, on: MG.today, byId: by, amount: randsToCents(f.amount), reference: f.reference }),
    invoiceSend: () => ({ op: 'invoiceSend', invoice: ctx.no, at: nowAt(), byId: by, to: f.to }),
    reminder: () => ({ op: 'reminder', invoice: ctx.no, at: nowAt(), byId: by, note: f.note }),
    customerNote: () => ({ op: 'customerNote', customerId: ctx.id, at: nowAt(), byId: by, method: f.method, text: f.text }),
    price: () => ({ op: 'price', code: ctx.code, on: MG.priceChangeDay(), byId: by, price: randsToCents(f.price) }),
  }[flow];
  const save = () => { const e = MG.change(change()); if (e) setErr(e); else onClose(true); };
  const T = { receipt: 'Record receipt', invoiceSend: 'Send invoice', reminder: 'Send payment reminder', customerNote: 'Log call or note', price: 'Change price' }[flow];
  const btn = { receipt: 'Record receipt', invoiceSend: 'Send', reminder: 'Send reminder', customerNote: 'Save', price: 'Save new price' }[flow];
  const newPrice = randsToCents(f.price);
  return (
    <Drawer open={true} onClose={() => onClose(false)} title={`${T} · ${ctx.label}`}
      footer={<><button className="btn btn-ghost" onClick={() => onClose(false)}>Cancel</button><button className="btn btn-primary" onClick={save} data-save="true">{btn}</button></>}>
      {flow === 'receipt' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>A payment received today, allocated to this invoice. Balance due: <strong>{jm(ctx.balance)}</strong>.</p>
        <div className="field"><label>Amount received (R) *</label><input inputMode="decimal" value={f.amount} onChange={set('amount')} data-field="amount"/></div>
        <div className="field"><label>Payment reference *</label><input value={f.reference} onChange={set('reference')} placeholder="e.g. EFT from the customer's bank statement" data-field="reference"/></div>
        <KV rows={[['Received on', jd(MG.today)], ['Recorded by', mgMe().name]]}/>
      </>}
      {flow === 'invoiceSend' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>Emails the invoice as a PDF. It is logged on the invoice's activity.</p>
        <div className="field"><label>Send to *</label><input type="email" value={f.to} onChange={set('to')} data-field="to"/></div>
        <KV rows={[['Invoice', ctx.no], ['Balance', jm(ctx.balance)], ['Sent before', ctx.sends ? `${ctx.sends} time${ctx.sends === 1 ? '' : 's'}` : 'Never']]}/>
      </>}
      {flow === 'reminder' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>Emails a payment reminder to {ctx.email || 'the customer'}. It shows on Debtors as an interaction.</p>
        <KV rows={[['Overdue by', `${ctx.daysLate} days`], ['Balance', jm(ctx.balance)]]}/>
        <div className="field" style={{ marginTop: 12 }}><label>Note (optional)</label><textarea rows={3} value={f.note} onChange={set('note')} placeholder="Payment reminder sent" data-field="note"/></div>
      </>}
      {flow === 'customerNote' && <>
        <div className="field"><label>How *</label><select value={f.method} onChange={set('method')} data-field="method">{MG.INTERACTION_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="field"><label>What was said *</label><textarea rows={4} value={f.text} onChange={set('text')} placeholder="e.g. Asked for a site visit next week" data-field="text"/></div>
      </>}
      {flow === 'price' && <>
        <p style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 0 }}>The new price applies from <strong>{jd(MG.priceChangeDay())}</strong>. Quotes already issued keep the price they were issued at.</p>
        <KV rows={[['Current price', `${jm(ctx.price)} / ${ctx.unit}`], ctx.cost != null && ['Cost', jm(ctx.cost)]]}/>
        <div className="field" style={{ marginTop: 12 }}><label>New price, ex VAT (R) *</label><input inputMode="decimal" value={f.price} onChange={set('price')} data-field="price"/></div>
        {ctx.cost != null && Number.isFinite(newPrice) && newPrice > 0 && <div style={{ fontSize: 13, color: newPrice < ctx.cost ? 'var(--red)' : 'var(--slate-600)' }}>Margin at the new price: {jm(newPrice - ctx.cost)} ({pctTxt((newPrice - ctx.cost) / newPrice * 100)}){newPrice < ctx.cost ? ' — below cost' : ''}</div>}
      </>}
      <ErrLine err={err}/>
    </Drawer>
  );
};

// =====================================================================================
// CUSTOMER
// =====================================================================================
const CustOverview = ({ c, perms, onNavigate }) => (
  <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 16 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
      <Card title={`Recent jobs · ${c.jobs.length}`} right={c.jobs.length > 5 && <RecLink to={MG.customerRoute(c.id, 'jobs')} onNavigate={onNavigate} kind="tab">All jobs</RecLink>} pad={!c.jobs.length}>
        {c.jobs.length ? <Table head={['Job', 'Title', 'Stage', 'Received', perms.prices && ['Value', 1]]}>
          {c.jobs.slice(0, 5).map((j) => <RowLink key={j.seq} to={j.route} onNavigate={onNavigate}>
            <td className="cell-mono">{j.ref}</td><td>{j.title}</td><td><JobStageBadge stage={j.stage} label={MG.stageLabel(j.stage)}/></td><td>{jd(j.receivedOn)}</td>{perms.prices && <td className="cell-num">{j.value ? jm(j.value) : '—'}</td>}
          </RowLink>)}
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No jobs for this customer yet.</div>}
      </Card>
      {perms.money && <Card title="Aging">
        {c.balance > 0 ? <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Object.keys(c.aging).length}, 1fr)`, gap: 10 }} data-aging="true">
          {Object.entries(c.aging).map(([b, v]) => <div key={b}><Lbl>{b}</Lbl><div style={{ fontWeight: 600, marginTop: 4, color: v && b !== 'Current' ? 'var(--red)' : undefined }}>{jm(v)}</div></div>)}
        </div> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Nothing outstanding.</div>}
      </Card>}
      <Card title="Recent activity" right={c.activity.length > 5 && <RecLink to={MG.customerRoute(c.id, 'activity')} onNavigate={onNavigate} kind="tab">All activity</RecLink>}>
        {perms.activity.length ? <Timeline events={perms.activity.slice(0, 5)} onNavigate={onNavigate}/> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No activity yet.</div>}
      </Card>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card title="Details">
        <KV rows={[
          ['Legal name', c.legalName || c.name], ['Type', c.kindLabel], ['Account', c.account === 'Credit' ? `Credit · ${c.termsDays} days` : 'Cash'],
          ['Status', c.status], ['Billing', c.billingLine || '—'],
          ['Accounting', c.sage ? `${c.accounting} · ${c.sage}` : `Not linked to ${c.accounting}`],
        ]}/>
      </Card>
      <Card title="Primary contact">
        {c.primaryContact ? <KV rows={[['Name', c.primaryContact.name], ['Role', c.primaryContact.role || '—'], ['Phone', c.primaryContact.phone || '—'], ['Email', c.primaryContact.email || '—']]}/>
          : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No contacts recorded.</div>}
      </Card>
      <Card title={`Sites · ${c.sites.length}`}>
        {c.sites.length ? <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 4 }}>{c.sites.map((s) => <li key={s}>{s}</li>)}</ul>
          : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No sites yet.</div>}
      </Card>
    </div>
  </div>
);
const CustJobs = ({ c, perms, onNavigate }) => !c.jobs.length ? <TabEmpty icon="briefcase" title="No jobs yet" sub="Jobs start as enquiries; this customer has none."/> : (
  <Card title={`Jobs · ${c.jobs.length}`} pad={false}>
    <Table head={['Job', 'Title', 'Site', 'Stage', 'Status', 'Received', 'Sales rep', perms.prices && ['Value', 1]]}>
      {c.jobs.map((j) => <RowLink key={j.seq} to={j.route} onNavigate={onNavigate}>
        <td className="cell-mono">{j.ref}</td><td>{j.title}</td><td>{j.site}</td><td><JobStageBadge stage={j.stage} label={MG.stageLabel(j.stage)}/></td>
        <td>{j.status}</td><td>{jd(j.receivedOn)}</td><td>{j.rep}</td>{perms.prices && <td className="cell-num">{j.value ? jm(j.value) : '—'}</td>}
      </RowLink>)}
    </Table>
  </Card>
);
const CustQuotes = ({ c, onNavigate }) => !c.quotes.length ? <TabEmpty icon="receipt" title="No quotes yet" sub="Quotes appear here once one is issued for this customer's jobs."/> : (
  <Card title={`Quotes · ${c.quotes.length}`} pad={false}>
    <Table head={['Quote', 'Job', 'Title', 'Version', 'Status', 'Issued', ['Value', 1]]}>
      {c.quotes.map((q) => <RowLink key={q.ref} to={q.route} onNavigate={onNavigate}>
        <td className="cell-mono">{q.ref}</td><td className="cell-mono">{q.job}</td><td>{q.title}</td><td>{q.version}</td><td><StatusBadge status={q.status}/></td>
        <td>{q.issued || '—'}</td><td className="cell-num">{jm(q.value)}</td>
      </RowLink>)}
    </Table>
  </Card>
);
const CustInvoices = ({ c, onNavigate }) => !c.invoices.length ? <TabEmpty icon="file-text" title="No invoices yet" sub="Invoices are raised once a quote is accepted."/> : (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div className="summary-strip" data-money="true">
      <span><span className="lbl">Invoiced</span> <strong>{jm(c.figures.lifetimeValue)}</strong></span> · <span><span className="lbl">Received</span> <strong>{jm(c.figures.lifetimeValue - c.balance)}</strong></span> ·{' '}
      <span><span className="lbl">Balance</span> <strong style={{ color: c.balance > 0 ? 'var(--red)' : undefined }} data-balance={c.balance}>{jm(c.balance)}</strong></span>
      {c.overdue > 0 && <> · <span><span className="lbl">Overdue</span> <strong style={{ color: 'var(--red)' }}>{jm(c.overdue)}</strong></span></>}
    </div>
    <Card title={`Invoices · ${c.invoices.length}`} pad={false}>
      <Table head={['Invoice', 'Job', 'Type', 'Issued', 'Due', ['Total', 1], ['Paid', 1], ['Balance', 1], 'Status', 'Aging']}>
        {c.invoices.map((i) => <RowLink key={i.no} to={i.route} onNavigate={onNavigate}>
          <td className="cell-mono">{i.no}</td><td className="cell-mono">{i.job}</td><td>{i.kind}</td><td>{jd(i.issuedOn)}</td><td>{jd(i.dueOn)}</td>
          <td className="cell-num">{jm(i.total)}</td><td className="cell-num">{jm(i.paid)}</td><td className="cell-num" style={{ fontWeight: 600 }}>{jm(i.balance)}</td><td><InvBadge status={i.status}/></td><td>{i.aging}</td>
        </RowLink>)}
      </Table>
    </Card>
    <Card title="Statement" pad={false} right={<span title={P4}><button className="btn btn-secondary btn-sm" disabled>Send statement</button></span>}>
      <Table head={['Date', 'Document', 'Details', ['Debit', 1], ['Credit', 1], ['Balance', 1]]}>
        {c.statement.map((e, i) => <RowLink key={i} to={e.route} onNavigate={onNavigate}>
          <td>{jd(e.on)}</td><td className="cell-mono">{e.ref}</td><td>{e.text}</td><td className="cell-num">{e.debit ? jm(e.debit) : ''}</td><td className="cell-num">{e.credit ? jm(e.credit) : ''}</td><td className="cell-num" style={{ fontWeight: 600 }}>{jm(e.balance)}</td>
        </RowLink>)}
      </Table>
    </Card>
  </div>
);
const CustContacts = ({ c }) => !c.contacts.length ? <TabEmpty icon="contact" title="No contacts yet" sub="Add contacts from the actions above (coming in Phase 4)."/> : (
  <Card title={`Contacts · ${c.contacts.length}`} pad={false}>
    <Table head={['Name', 'Role', 'Phone', 'Email', 'Last contacted']}>
      {c.contacts.map((x) => <tr key={x.id} data-contact={x.id}>
        <td>{x.name}{x.primary && <> <Badge variant="sky">Primary</Badge></>}</td><td>{x.role || '—'}</td><td>{x.phone || '—'}</td><td>{x.email ? <a href={`mailto:${x.email}`}>{x.email}</a> : '—'}</td><td>{x.lastContactedOn ? jd(x.lastContactedOn) : '—'}</td>
      </tr>)}
    </Table>
  </Card>
);
const W_VARIANT = { ok: 'emerald', soon: 'amber', overdue: 'red', expired: 'slate' };
const W_LABEL = { ok: 'Up to date', soon: 'Maintenance due soon', overdue: 'Maintenance overdue', expired: 'Expired' };
const CustWarranties = ({ c, onNavigate }) => !c.warranties.length ? <TabEmpty icon="shield" title="No warranties" sub="Warranties are issued when a job is signed off."/> : (
  <Card title={`Warranties · ${c.warranties.length}`} pad={false}>
    <Table head={['Warranty', 'Job', 'Product', 'Started', 'Ends', 'Next maintenance', 'Status', 'Claims']}>
      {c.warranties.map((w) => <RowLink key={w.no} to={w.route} onNavigate={onNavigate}>
        <td className="cell-mono">{w.no}</td><td className="cell-mono">{w.jobRef}</td><td>{w.product} · {w.years} yrs</td><td>{jd(w.startOn)}</td><td>{jd(w.endOn)}</td>
        <td>{w.status === 'expired' ? '—' : jd(w.nextOn)}</td><td><Badge variant={W_VARIANT[w.status]}>{W_LABEL[w.status]}</Badge></td>
        <td>{w.claims.length ? w.claims.map((x, i) => <React.Fragment key={x.ref}>{i ? ', ' : ''}<RecLink to={x.route} onNavigate={onNavigate} kind="job" mono>{x.ref}</RecLink></React.Fragment>) : '—'}</td>
      </RowLink>)}
    </Table>
  </Card>
);
const CustActivity = ({ c, perms, onRun, onNavigate }) => (
  <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 16 }}>
    <Card title={`Activity · ${perms.activity.length}`}>
      {perms.activity.length ? <Timeline events={perms.activity} onNavigate={onNavigate}/> : <EmptyState icon="clock" title="No activity yet"/>}
    </Card>
    <div>{mgCanAct('customer.contact')
      ? <Card title="Log an interaction"><p style={{ fontSize: 13, color: 'var(--slate-600)', margin: '0 0 10px' }}>Record a call, email, visit or note with this customer.</p>
          <button className="btn btn-primary btn-sm" onClick={() => onRun({ flow: 'customerNote' })} data-action="log-interaction-side"><Icon name="phone" size={13}/> Log call or note</button></Card>
      : <div className="summary-strip">Your role can read this customer’s activity but not add to it.</div>}</div>
  </div>
);

const CustomerPage = ({ id, tab, onNavigate }) => {
  useDataRev();
  const [flow, setFlow] = React.useState(null);
  const c = MG.customerPage(id);
  if (!c) return <NotFound what="customer" id={id} list="customers" onNavigate={onNavigate} icon="users"/>;
  const money = mgCan('invoices') || mgCan('debtors');
  const perms = { money, prices: mgCan('quotes'), activity: c.activity.filter((e) => money || e.kind !== 'money') };
  const TABS = [
    { id: 'overview', label: 'Overview', show: true },
    { id: 'jobs', label: 'Jobs', show: true, ct: c.jobs.length },
    { id: 'quotes', label: 'Quotes', show: mgCan('quotes'), ct: c.quotes.length },
    { id: 'invoices', label: 'Invoices & statement', show: money, ct: c.invoices.length, warn: c.overdue > 0 },
    { id: 'contacts', label: 'Contacts', show: true, ct: c.contacts.length },
    { id: 'warranties', label: 'Warranties', show: true, ct: c.warranties.length },
    { id: 'activity', label: 'Activity', show: true, ct: perms.activity.length },
  ].filter((t) => t.show).map((t) => ({ ...t, route: MG.customerRoute(id, t.id === 'overview' ? null : t.id), ct: t.ct || null }));
  const active = TABS.some((t) => t.id === tab) ? tab : 'overview';
  const F = c.figures;
  const figures = [
    money && { id: 'lifetime', label: 'Lifetime value', value: jm(F.lifetimeValue), raw: F.lifetimeValue, icon: 'bar-chart-2', tone: 'sky', sub: 'Invoiced to date, incl VAT' },
    mgCan('quotes') && { id: 'open-quotes', label: 'Open quotes', value: String(F.openQuotes), raw: F.openQuotes, icon: 'receipt', tone: 'emerald', sub: F.openQuotes ? `${jm(F.openQuotesValue)} ex VAT` : 'None waiting on the customer' },
    money && { id: 'outstanding', label: 'Outstanding', value: jm(F.outstanding), raw: F.outstanding, icon: 'credit-card', tone: 'amber', warn: c.overdue > 0, sub: c.overdue > 0 ? `${jm(c.overdue)} overdue` : 'Nothing overdue' },
    money && { id: 'days-to-pay', label: 'Average days to pay', value: F.avgDaysToPay == null ? '—' : `${F.avgDaysToPay} days`, raw: F.avgDaysToPay, icon: 'clock', tone: 'slate', sub: F.paidCount ? `Over ${F.paidCount} paid invoice${F.paidCount === 1 ? '' : 's'}` : 'No paid invoices yet' },
    !money && { id: 'jobs', label: 'Jobs', value: String(c.jobs.length), raw: c.jobs.length, icon: 'briefcase', tone: 'sky', sub: `${c.jobs.filter((j) => !['paid', 'lost', 'cancelled'].includes(j.stage)).length} open` },
  ].filter(Boolean);
  const run = (a) => { if (!a.disabled && a.flow) setFlow(a.flow); };
  const primaryEmail = c.primaryContact && c.primaryContact.email;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14, flexWrap: 'wrap' }} data-customer={c.id}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 22, fontWeight: 600 }}>{c.name}</span>
            <Badge variant={c.account === 'Credit' ? 'sky' : 'slate'}>{c.account === 'Credit' ? `Credit · ${c.termsDays} days` : 'Cash'}</Badge>
            <Badge variant={c.status === 'Active' ? 'emerald' : 'slate'}>{c.status}</Badge>
            <Badge variant="purple">{c.kindLabel}</Badge>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--slate-600)', marginTop: 6 }}>
            <span className="mono" data-account-code="true">{c.id}</span>
            <span title={c.syncErrors.map((e) => `${e.no}: ${e.error}`).join('\n') || undefined}><Icon name="database" size={12}/> {c.sage ? `${c.accounting} ${c.sage}` : `Not linked to ${c.accounting}`}{money && c.syncErrors.length > 0 && <span style={{ color: 'var(--red)' }}> · {c.syncErrors.length} sync error{c.syncErrors.length === 1 ? '' : 's'}</span>}</span>
            {c.primaryContact && <span><Icon name="user" size={12}/> {c.primaryContact.name}{c.primaryContact.phone ? ` · ${c.primaryContact.phone}` : ''}</span>}
            {money && <span data-balance-header={c.balance}><Icon name="credit-card" size={12}/> Balance {jm(c.balance)}</span>}
          </div>
          {money && c.overdue > 0 && <div style={{ marginTop: 8 }}><Flag variant="red" id="overdue">{jm(c.overdue)} overdue on {c.overdueCount} invoice{c.overdueCount === 1 ? '' : 's'}</Flag></div>}
        </div>
        <RecActions actions={c.actions} onRun={run}/>
      </div>

      <Figures items={figures}/>
      <ModuleTabs tabs={TABS} active={active} onNavigate={onNavigate}/>

      {active === 'overview' && <CustOverview c={c} perms={perms} onNavigate={onNavigate}/>}
      {active === 'jobs' && <CustJobs c={c} perms={perms} onNavigate={onNavigate}/>}
      {active === 'quotes' && <CustQuotes c={c} onNavigate={onNavigate}/>}
      {active === 'invoices' && <CustInvoices c={c} onNavigate={onNavigate}/>}
      {active === 'contacts' && <CustContacts c={c}/>}
      {active === 'warranties' && <CustWarranties c={c} onNavigate={onNavigate}/>}
      {active === 'activity' && <CustActivity c={c} perms={perms} onRun={run} onNavigate={onNavigate}/>}

      {flow && <RecDrawer flow={flow} ctx={{ id: c.id, label: c.name, email: primaryEmail }} onClose={() => setFlow(null)}/>}
    </>
  );
};

// =====================================================================================
// INVOICE
// =====================================================================================
const InvoicePage = ({ id, onNavigate }) => {
  useDataRev();
  const [flow, setFlow] = React.useState(null);
  const i = MG.invoicePage(id);
  if (!i) return <NotFound what="invoice" id={id} list={mgCan('invoices') ? 'invoices' : 'debtors'} onNavigate={onNavigate} icon="file-text"/>;
  const run = (a) => { if (!a.disabled && a.flow) setFlow(a.flow); };
  const custLink = mgCan('customers') ? <RecLink to={MG.customerRoute(i.customer.id)} onNavigate={onNavigate} kind="customer">{i.customer.name}</RecLink> : i.customer.name;
  const figures = [
    { id: 'total', label: 'Total', value: jm(i.total), raw: i.total, icon: 'file-text', tone: 'sky', sub: `incl ${i.vatPct}% VAT` },
    { id: 'paid', label: 'Paid', value: jm(i.paid), raw: i.paid, icon: 'check-circle', tone: 'emerald', sub: i.receipts.length ? `${i.receipts.length} receipt${i.receipts.length === 1 ? '' : 's'}` : 'No payments yet' },
    { id: 'balance', label: 'Balance', value: jm(i.balance), raw: i.balance, icon: 'credit-card', tone: 'amber', warn: i.overdue, sub: i.balance > 0 ? `Due ${jd(i.dueOn)}` : 'Paid in full' },
    { id: 'aging', label: 'Aging', value: i.aging || '—', icon: 'clock', tone: 'slate', warn: i.overdue, sub: i.overdue ? `${i.daysLate} days overdue` : i.balance > 0 ? 'Not yet due' : '—' },
  ];
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14, flexWrap: 'wrap' }} data-invoice={i.no}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 22, fontWeight: 600 }}>{i.no}</span>
            <InvBadge status={i.status}/><Badge variant="slate">{i.kind} invoice</Badge>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--slate-600)', marginTop: 6 }}>
            <span><Icon name="users" size={12}/> {custLink}</span>
            <span><Icon name="briefcase" size={12}/> <RecLink to={i.job.route} onNavigate={onNavigate} kind="job" mono>{i.job.ref}</RecLink> {i.job.title}</span>
            <span><Icon name="calendar" size={12}/> Issued {jd(i.issuedOn)} · due {jd(i.dueOn)}</span>
          </div>
          {(i.overdue || (i.sync && i.sync.status === 'Error')) && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            {i.overdue && <Flag variant="red" id="overdue">Overdue by {i.daysLate} days (due {jd(i.dueOn)})</Flag>}
            {i.sync && i.sync.status === 'Error' && <Flag variant="red" id="sync">Accounting sync failed: {i.sync.error}</Flag>}
          </div>}
        </div>
        <RecActions actions={i.actions} onRun={run}/>
      </div>

      <Figures items={figures}/>

      <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <Card title="Line items" pad={false}>
            <Table head={['Description', ['Amount, ex VAT', 1]]}>
              {i.lines.map((l, k) => <tr key={k}><td>{l.d}</td><td className="cell-num">{jm(l.amount)}</td></tr>)}
            </Table>
            <div className="card-pad" style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ minWidth: 280 }} data-totals="true">
                <KV rows={[['Subtotal', jm(i.net)], [`VAT (${i.vatPct}%)`, jm(i.vat)], ['Total', <strong>{jm(i.total)}</strong>], ['Paid', jm(i.paid)], ['Balance', <strong style={{ color: i.balance > 0 ? 'var(--red)' : undefined }} data-balance={i.balance}>{jm(i.balance)}</strong>]]}/>
              </div>
            </div>
          </Card>
          <Card title={`Receipts allocated · ${i.receipts.length}`} pad={!i.receipts.length}>
            {i.receipts.length ? <Table head={['Receipt', 'Date', 'Reference', 'Bank', ['Allocated', 1]]}>
              {i.receipts.map((r) => <tr key={r.id + r.on}><td className="cell-mono">{r.id}</td><td>{jd(r.on)}</td><td>{r.reference}</td><td>{r.bank}</td><td className="cell-num">{jm(r.amount)}{r.receiptTotal !== r.amount && <div style={{ fontSize: 11.5, color: 'var(--slate-500)' }}>of {jm(r.receiptTotal)}</div>}</td></tr>)}
            </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No payments received against this invoice yet.</div>}
          </Card>
          <Card title={`Activity · ${i.activity.length}`}>
            {i.activity.length ? <Timeline events={i.activity} onNavigate={onNavigate}/> : <EmptyState icon="clock" title="No activity yet"/>}
          </Card>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title="Bill to">
            <KV rows={[['Customer', custLink], ['Account', i.customer.account === 'Credit' ? `Credit · ${i.customer.termsDays} days` : 'Cash'], ['Contact', i.contact ? i.contact.name : '—'], ['Email', i.contact && i.contact.email || '—'], ['Job', <RecLink to={i.job.route} onNavigate={onNavigate} kind="job" mono>{i.job.ref}</RecLink>], ['Site', i.job.site]]}/>
          </Card>
          <Card title="Accounting" right={<SyncBadge s={i.sync}/>}>
            {i.sync ? <KV rows={[['Status', i.sync.status], ['Reference', i.sync.ref || '—'], ['Last sync', i.sync.syncedAt ? MG.fmtDateTime(i.sync.syncedAt) : '—'], i.sync.error && ['Error', <span style={{ color: 'var(--red)' }} data-sync-error="true">{i.sync.error}</span>]]}/>
              : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Not sent to accounting yet.</div>}
          </Card>
          <Card title="Other invoices on this job" pad={!i.siblings.length}>
            {i.siblings.length ? <Table head={['Invoice', 'Type', ['Total', 1], 'Status']}>
              {i.siblings.map((s) => <RowLink key={s.no} to={MG.invoiceRoute(s.no)} onNavigate={onNavigate}><td className="cell-mono">{s.no}</td><td>{s.kind}</td><td className="cell-num">{jm(s.total)}</td><td><InvBadge status={s.status}/></td></RowLink>)}
            </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>This is the only invoice on the job.</div>}
          </Card>
        </div>
      </div>

      {flow && <RecDrawer flow={flow} ctx={{ no: i.no, label: i.no, balance: i.balance, email: i.contact && i.contact.email, sends: i.sends, daysLate: i.daysLate }} onClose={() => setFlow(null)}/>}
    </>
  );
};

// =====================================================================================
// PRODUCT
// =====================================================================================
const ProdOverview = ({ p, perms, onNavigate }) => (
  <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 16 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
      <Card title={`Components · ${p.components.length}`} pad={!p.components.length}>
        {p.components.length ? <Table head={['Code', 'Description', ['Qty', 1], 'Unit']}>
          {p.components.map((x) => <RowLink key={x.code} to={x.route} onNavigate={onNavigate}><td className="cell-mono">{x.code}</td><td>{x.d}</td><td className="cell-num">{x.qty}</td><td>{x.unit}</td></RowLink>)}
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>{p.code} is not a kit; it has no components.</div>}
      </Card>
      <Card title={`Part of kits · ${p.inKits.length}`} pad={!p.inKits.length}>
        {p.inKits.length ? <Table head={['Kit', 'Description', ['Qty in kit', 1]]}>
          {p.inKits.map((x) => <RowLink key={x.code} to={x.route} onNavigate={onNavigate}><td className="cell-mono">{x.code}</td><td>{x.d}</td><td className="cell-num">{x.qty}</td></RowLink>)}
        </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Not used in any kit.</div>}
      </Card>
      <Card title={`Variants · ${p.variants.length}`} pad={!p.variants.length}>
        {p.variants.length ? <Table head={['Variant', 'Label']}>{p.variants.map((v) => <tr key={v.id}><td className="cell-mono">{v.id}</td><td>{v.label}</td></tr>)}</Table>
          : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No variants.</div>}
      </Card>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card title="Details">
        <KV rows={[['Category', p.category], ['Type', p.type], ['Unit', p.unit], ['Supplier', p.supplier || 'Internal'], ['Minimum order', p.minQty || '—'],
          p.physical && ['Reorder level', p.reorderLevel != null ? `${p.reorderLevel} ${p.unit}` : '—'], ['On price list', p.current ? 'Yes' : 'No'], ['Shown to customers', p.public ? 'Yes' : 'No'], ['Deposit required', p.depositRequired ? 'Yes' : 'No']]}/>
      </Card>
      <Card title="Accounting" right={<SyncBadge s={p.sage}/>}>
        {p.sage ? <KV rows={[['Item', p.sage.item || '—'], ['Sales account', p.sage.account || '—'], ['Last sync', p.sage.syncedAt ? MG.fmtDateTime(p.sage.syncedAt) : '—'], p.sage.error && ['Error', <span style={{ color: 'var(--red)' }}>{p.sage.error}</span>]]}/>
          : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>Not mapped to an accounting item.</div>}
      </Card>
    </div>
  </div>
);
const ProdPricing = ({ p, perms }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    {p.scheduled && <div className="summary-strip" data-scheduled="true"><Icon name="calendar" size={13}/> New price {jm(p.scheduled.price)} from {jd(p.scheduled.from)}.</div>}
    <Card title={`Price history · ${p.priceRows.length}`} pad={false}>
      <Table head={['From', 'Until', ['Price, ex VAT', 1], perms.cost && ['Cost', 1], perms.cost && ['Margin', 1], perms.cost && ['Margin %', 1], '']}>
        {p.priceRows.map((r, k) => <tr key={k} data-price-row={r.current ? 'current' : r.upcoming ? 'upcoming' : 'past'}>
          <td>{r.from && r.from > '2000-01-01' ? jd(r.from) : 'First listed'}</td><td>{r.until ? jd(r.until) : '—'}</td><td className="cell-num" style={{ fontWeight: r.current ? 600 : undefined }}>{jm(r.price)}</td>
          {perms.cost && <><td className="cell-num">{jm(r.cost)}</td><td className="cell-num" style={{ color: r.margin < 0 ? 'var(--red)' : undefined }}>{jm(r.margin)}</td><td className="cell-num">{pctTxt(r.marginPct)}</td></>}
          <td>{r.current ? <Badge variant="emerald">Current</Badge> : r.upcoming ? <Badge variant="amber">Scheduled</Badge> : ''}</td>
        </tr>)}
      </Table>
    </Card>
    {!perms.cost && <div className="summary-strip">Cost and margin are not shown for your role.</div>}
  </div>
);
const ProdStock = ({ p, perms, onNavigate }) => !p.physical ? <TabEmpty icon="boxes" title="Not a stocked item" sub={`${p.code} is a ${p.type.toLowerCase()} line; it has no stock.`}/> : (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <Card title={`Stock per store · ${p.onHand} ${p.unit} on hand`} pad={!p.stores.length}>
      {p.stores.length ? <Table head={['Store', 'Kind', ['On hand', 1], perms.cost && ['Value at cost', 1]]}>
        {p.stores.map((s) => <tr key={s.id} data-store={s.id}><td>{s.name}</td><td>{s.kind}</td><td className="cell-num">{s.onHand}</td>{perms.cost && <td className="cell-num">{jm(s.value)}</td>}</tr>)}
      </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No stock held in any store.</div>}
    </Card>
    <Card title={`Movements · ${p.movements.length}`} pad={!p.movements.length}>
      {p.movements.length ? <Table head={['Date', 'Movement', 'Type', ['Qty', 1], 'Store', 'Document', 'Job', 'By']}>
        {p.movements.map((m) => <tr key={m.id}><td>{MG.fmtDateTime(m.at)}</td><td className="cell-mono">{m.id}</td><td>{m.kind}{m.reason ? ` · ${m.reason}` : ''}</td>
          <td className="cell-num" style={{ color: m.qty < 0 ? 'var(--red)' : 'var(--emerald)' }}>{m.qty > 0 ? '+' : ''}{m.qty}</td><td>{m.store}</td><td className="cell-mono">{m.doc}</td>
          <td>{m.job ? (perms.jobs ? <RecLink to={m.job.route} onNavigate={onNavigate} kind="job" mono>{m.job.ref}</RecLink> : m.job.ref) : '—'}</td><td>{m.by}</td></tr>)}
      </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No stock movements yet.</div>}
    </Card>
  </div>
);
const ProdUsage = ({ p, perms, onNavigate }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    {perms.quotes && <Card title={`Quotes that used it · ${p.quoteUses.length}`} pad={!p.quoteUses.length}>
      {p.quoteUses.length ? <Table head={['Quote', 'Customer', 'Status', 'Issued', ['Qty', 1], ['Unit price', 1], ['Line total', 1]]}>
        {p.quoteUses.map((q) => <RowLink key={q.no} to={q.route} onNavigate={onNavigate}><td className="cell-mono">{q.no}</td><td>{q.customer}</td><td><StatusBadge status={q.status}/></td><td>{q.issuedOn ? jd(q.issuedOn) : 'Draft'}</td><td className="cell-num">{q.qty}</td><td className="cell-num">{jm(q.price)}</td><td className="cell-num">{jm(q.total)}</td></RowLink>)}
      </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>No quote has used this product.</div>}
    </Card>}
    {perms.jobs && <Card title={`Jobs it was used on · ${p.jobUses.length}`} pad={!p.jobUses.length}>
      {p.jobUses.length ? <Table head={['Job', 'Title', 'Stage', ['Qty used', 1], 'Last dispatch']}>
        {p.jobUses.map((j) => <RowLink key={j.seq} to={j.route} onNavigate={onNavigate}><td className="cell-mono">{j.ref}</td><td>{j.title}</td><td><JobStageBadge stage={j.stage} label={MG.stageLabel(j.stage)}/></td><td className="cell-num">{j.qty} {p.unit}</td><td>{jd(j.last)}</td></RowLink>)}
      </Table> : <div style={{ fontSize: 13, color: 'var(--slate-500)' }}>{p.physical ? 'Not dispatched to any job yet.' : 'Services are not dispatched; see the quotes above.'}</div>}
    </Card>}
    {!perms.quotes && !perms.jobs && <TabEmpty icon="eye-off" title="Nothing to show for your role" sub="Usage lists quotes and jobs, which your role can't open."/>}
  </div>
);

const ProductPage = ({ id, tab, onNavigate }) => {
  useDataRev();
  const [flow, setFlow] = React.useState(null);
  const p = MG.productPage(id);
  if (!p) return <NotFound what="product" id={id} list="products" onNavigate={onNavigate} icon="package"/>;
  const perms = { cost: mgSeesCost(), quotes: mgCan('quotes'), jobs: mgCan('site-jobs') || mgCan('enquiries') };
  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'pricing', label: 'Pricing', ct: p.priceRows.length },
    { id: 'stock', label: 'Stock', ct: p.physical ? p.movements.length : null, warn: p.low },
    { id: 'usage', label: 'Quotes & jobs', ct: (perms.quotes ? p.quoteUses.length : 0) + (perms.jobs ? p.jobUses.length : 0) },
  ].map((t) => ({ ...t, route: MG.productRoute(id, t.id === 'overview' ? null : t.id), ct: t.ct || null }));
  const active = TABS.some((t) => t.id === tab) ? tab : 'overview';
  const run = (a) => { if (!a.disabled && a.flow) setFlow(a.flow); };
  const figures = [
    { id: 'price', label: 'Price', value: jm(p.price), raw: p.price, icon: 'receipt', tone: 'sky', sub: `ex VAT, per ${p.unit}` },
    perms.cost && { id: 'cost', label: 'Cost', value: jm(p.cost), raw: p.cost, icon: 'credit-card', tone: 'slate', sub: `per ${p.unit}` },
    perms.cost && { id: 'margin', label: 'Margin', value: pctTxt(p.marginPct), raw: p.margin, icon: 'bar-chart-2', tone: 'emerald', warn: p.belowCost, sub: p.belowCost ? 'Below cost' : `${jm(p.margin)} per ${p.unit}` },
    { id: 'on-hand', label: 'On hand', value: p.physical ? `${p.onHand}` : '—', raw: p.onHand, icon: 'boxes', tone: 'amber', warn: p.low, sub: p.physical ? (p.low ? `Low: reorder at ${p.reorderLevel}` : `${p.unit} across ${p.stores.length} store${p.stores.length === 1 ? '' : 's'}`) : 'Not stocked' },
  ].filter(Boolean);
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14, flexWrap: 'wrap' }} data-product={p.code}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 22, fontWeight: 600 }}>{p.code}</span>
            <Badge variant="slate">{p.category}</Badge><Badge variant={p.physical ? 'sky' : 'purple'}>{p.type}</Badge>
            {!p.current && <Badge variant="slate">Not on price list</Badge>}
          </div>
          <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4 }}>{p.description}</div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--slate-600)', marginTop: 4 }}>
            <span><Icon name="truck" size={12}/> {p.supplier || 'Internal'}</span>
            <span><Icon name="database" size={12}/> {p.sage ? `${p.sage.item || 'Item'} · ${p.sage.status}` : 'Not mapped'}</span>
          </div>
          {(p.low || p.belowCost && perms.cost || p.scheduled || (p.sage && p.sage.status === 'Error')) && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            {p.low && <Flag variant="amber" id="low">Low stock: {p.onHand} on hand, reorder at {p.reorderLevel}</Flag>}
            {p.belowCost && perms.cost && <Flag variant="red" id="below-cost">Priced below cost</Flag>}
            {p.scheduled && <Flag variant="sky" id="scheduled">New price {jm(p.scheduled.price)} from {jd(p.scheduled.from)}</Flag>}
            {p.sage && p.sage.status === 'Error' && <Flag variant="red" id="sync">Accounting sync failed: {p.sage.error}</Flag>}
          </div>}
        </div>
        <RecActions actions={p.actions} onRun={run}/>
      </div>

      <Figures items={figures}/>
      <ModuleTabs tabs={TABS} active={active} onNavigate={onNavigate}/>

      {active === 'overview' && <ProdOverview p={p} perms={perms} onNavigate={onNavigate}/>}
      {active === 'pricing' && <ProdPricing p={p} perms={perms}/>}
      {active === 'stock' && <ProdStock p={p} perms={perms} onNavigate={onNavigate}/>}
      {active === 'usage' && <ProdUsage p={p} perms={perms} onNavigate={onNavigate}/>}

      {flow && <RecDrawer flow={flow} ctx={{ code: p.code, label: p.code, price: p.scheduled ? p.scheduled.price : p.price, unit: p.unit, cost: perms.cost ? p.cost : null }} onClose={() => setFlow(null)}/>}
    </>
  );
};

window.CustomerPage = CustomerPage;
window.InvoicePage = InvoicePage;
window.ProductPage = ProductPage;
