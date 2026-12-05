// View models: one function per screen (or screen section). Each returns rows in the
// exact field shape the screen's JSX already reads, so the screens keep their layout and
// only swap a hard-coded array for a call here. Everything is worked out from the one
// dataset (db) as at TODAY, so the same figure is the same everywhere.
//
// Money: the screens format rands, so views hand them whole rands (cents / 100, rounded)
// unless a field says otherwise.
import { TODAY, OPEN_ENQUIRY, SELLING_ROLES } from './config.js';
import { db as DB } from './index.js';
import { formatMoney, sum, vatOn } from './money.js';
import { quoteNo, jobNo } from './ids.js';
import { addDays, daysBetween, workdayEnd } from './helpers/dates.js';
import { period as namedPeriod, priorPeriod, inPeriod, last12Months } from './helpers/periods.js';
import {
  jobRef, jobStage, isOpenEnquiry, isWarrantyClaim, currentProgress, latestProgress, startedOn,
  scheduledEnd, deliveryStatus, customerTypeLabel, siteArea, siteAddress, jobValue, awaitingSignOff,
} from './helpers/jobs.js';
import { latestIssued, acceptedVersion, countingVersion, versionValue, quoteStatus, versionStatus, lineUnitPrice as lineUnitPriceOf, lineTotal as lineTotalOf } from './helpers/quotes.js';
import { enquiriesReceived, quoteValue, salesValue, openQuotes, opportunitiesValue, openEnquiryCount } from './helpers/sales.js';
import {
  invoiceNet, invoiceVat, invoiceTotal, invoiceAllocated, invoiceBalance, invoiceStatus, agingBucket,
  AGING_BUCKETS, isOverdue, receiptUnallocated,
} from './helpers/invoices.js';
import { openInvoices, outstanding, overdue, overdueInvoices, agingTotals } from './helpers/debtors.js';
import { factoryPendingJobs, currentBuilds, builtNotInvoiced, factoryCounts } from './helpers/factory.js';
import { stockOnHand, isLowStock, lowStock, stockValue } from './helpers/stock.js';
import { warrantyEnd, nextMaintenance, warrantyStatus } from './helpers/warranties.js';
import { targetDates, targetActuals, targetProgress, targetStatus, targetRollups } from './helpers/targets.js';
import { priceOn } from './helpers/catalogue.js';
import { roleOfUser } from './permissions.js';

// ---------- formatting shared by the views ----------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const two = (n) => String(n).padStart(2, '0');
/**
 * The one date format: '23 Mar' in the current year, '23 Mar 2025' otherwise ("current" is the
 * year of TODAY). Every screen, table, tracker and card uses it.
 */
export const fmtDate = (iso, today = TODAY) => {
  if (!iso) return '—';
  const d = `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]}`;
  return iso.slice(0, 4) === today.slice(0, 4) ? d : `${d} ${iso.slice(0, 4)}`;
};
// The older names, kept so every screen goes through the one helper.
export const fmtDay = (iso) => fmtDate(iso);
export const fmtDayShort = (iso) => fmtDate(iso);
export const fmtDayLoose = (iso) => fmtDate(iso);
/** '2026-04-29T10:05' → '29 Apr, 10:05' */
export const fmtDateTime = (at) => (at ? `${fmtDay(at.slice(0, 10))}, ${at.slice(11, 16)}` : '—');
const rands = (cents) => Math.round(cents / 100);
const R = (cents) => formatMoney(cents);
const shortName = (name) => { const [f, ...rest] = name.split(' '); return rest.length ? `${f} ${rest[rest.length - 1][0]}.` : f; };
const staffName = (db, id) => (id ? db.staffById.get(id).name : '—');
const customerName = (db, job) => db.customerById.get(job.customerId).name;
const enquiryOf = (db, job) => db.enquiryBySeq.get(job.seq);
const byReceivedDesc = (db) => (a, b) => (enquiryOf(db, b).receivedAt < enquiryOf(db, a).receivedAt ? -1 : 1);
const vatOnNet = (db, net) => vatOn(net, db.company.vatRatePct);
const clampToToday = (p, today) => ({ ...p, to: p.to > today ? today : p.to });

// ---------- record addresses ----------
/** '#jobs/MG-0124' (and a tab: 'jobs/MG-0124/quote'). */
export const jobRoute = (seq, tab, db = DB) => `jobs/${jobNo(db.company, seq)}${tab ? '/' + tab : ''}`;
/** 'MG-0124' → 124 if that job exists, else null. */
export const jobSeqOf = (ref, db = DB) => {
  const m = /^([A-Z]+-)(\d+)$/.exec(ref || '');
  if (!m || m[1] !== db.company.jobPrefix) return null;
  return db.jobBySeq.has(Number(m[2])) ? Number(m[2]) : null;
};

// ---------- selection: which record a detail screen shows ----------
// List screens call select('job', seq) before navigating; detail screens read it back.
// Navigation itself is unchanged.
const selection = {};
export const select = (kind, id) => { selection[kind] = id; };
export const selected = (kind, fallback) => (selection[kind] != null ? selection[kind] : fallback);

// ---------- the one status vocabulary for a job (existing StatusBadge labels) ----------
const depositPaid = (db, job, today) => (db.invoicesBySeq.get(job.seq) || []).some((i) => i.kind === 'Deposit' && i.issuedOn <= today && invoiceBalance(db, i, today) <= 0);
/** Job stage → the badge label the screens already use. */
export const jobStatus = (db, job, today = TODAY) => {
  const st = jobStage(db, job, today);
  switch (st) {
    case 'enquiry': return 'New Lead';
    case 'inspection': return 'Not Quoted';
    case 'quote': return 'Quoted';
    case 'accepted': return depositPaid(db, job, today) ? 'Deposit Paid' : 'Pending';
    case 'scheduled': { const d = deliveryStatus(db, job, today); return d === 'Delayed' ? 'Delayed' : d === 'Scheduled' ? 'Scheduled' : 'In Progress'; }
    case 'completed': return 'Completed';
    case 'invoiced': return 'Invoiced';
    case 'paid': return 'Paid';
    case 'lost': return 'Lost';
    case 'cancelled': return 'Cancelled';
    default: return st;
  }
};
/** The pipeline strip's column for a job (Open Enquiries screen); null = not in the pipeline. */
export const pipelineStage = (db, job, today = TODAY) => {
  const st = jobStage(db, job, today);
  if (st === 'enquiry' || st === 'inspection') return 'New Lead';
  if (st === 'quote') return 'Quoted';
  if (st === 'accepted') return depositPaid(db, job, today) ? 'Deposit Paid' : 'Quoted';
  if (st === 'scheduled' || st === 'completed') return 'In Progress';
  if (st === 'invoiced') return 'Invoiced';
  return null;
};

// ---------- sidebar ----------
export const navBadges = (db = DB, today = TODAY) => ({
  enquiries: openEnquiryCount(db, today),
  // The Factory badge counts builds finished but not yet invoiced (the Factory screen's
  // "Built, Not Invoiced" tab), the one factory list that needs someone to act.
  factory: builtNotInvoiced(db, today).length,
});

// ---------- dashboard ----------
const pctDelta = (cur, prev) => {
  if (!prev) return cur ? '—' : '0%';            // no prior figure to compare with
  const d = Math.round((cur - prev) / prev * 100);
  return (d > 0 ? '+' : '') + d + '%';
};
const countDelta = (cur, prev) => { const d = cur - prev; return (d > 0 ? '+' : '') + d; };

/** KPI cards for a period { from, to, label }. Periods are clamped to today. */
export const dashboardKpis = (p, db = DB, today = TODAY) => {
  const cur = clampToToday(p, today), prev = priorPeriod(cur);
  const enq = enquiriesReceived(db, cur).length, enqP = enquiriesReceived(db, prev).length;
  const q = quoteValue(db, cur), qP = quoteValue(db, prev);
  const s = salesValue(db, cur), sP = salesValue(db, prev);
  return {
    label: p.label,
    enquiries: enq,
    quotes: rands(q),
    sales: rands(s),
    opps: rands(opportunitiesValue(db, today)),
    deltaE: countDelta(enq, enqP),
    deltaQ: pctDelta(q, qP),
    deltaS: pctDelta(s, sP),
  };
};
export const DASHBOARD_PRESETS = ['today', 'yesterday', '7d', '30d', 'month', 'quarter', 'year'];
export const dashboardPeriods = (db = DB, today = TODAY) => Object.fromEntries(DASHBOARD_PRESETS.map((k) =>
  [k, dashboardKpis(namedPeriod(k, { today, fyStartMonth: db.company.fyStartMonth }), db, today)]));

const wonIn = (db, p) => db.quotes.filter((q) => { const v = acceptedVersion(q); return v && inPeriod(v.acceptedOn, p); }).length;
/** Sales Summary chart: enquiries received ("Open") and quotes accepted ("Closed/Won") per bucket. */
export const salesSummary = (db = DB, today = TODAY) => {
  const series = (buckets) => ({
    labels: buckets.map((b) => b.label),
    open: buckets.map((b) => enquiriesReceived(db, b).length),
    won: buckets.map((b) => wonIn(db, b)),
  });
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { from: d, to: d, label: WD[(new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7] }; });
  const y = +today.slice(0, 4);
  const years = Array.from({ length: 7 }, (_, i) => ({ from: `${y - 6 + i}-01-01`, to: `${y - 6 + i}-12-31`, label: String(y - 6 + i) }));
  return {
    daily: { ...series(days), title: 'Daily Sales Summary', sub: 'Last 7 days' },
    monthly: { ...series(last12Months(today)), title: 'Monthly Sales Summary', sub: 'Last 12 months' },
    annual: { ...series(years), title: 'Annual Sales Summary', sub: 'Last 7 years' },
  };
};

const activeMonthlyTargets = (db, today) => db.salesTargets.filter((t) => !t.draft && inPeriod(today, targetDates(db, t)));
/** Monthly Performance bars, in rands: [opportunities, quotes sent, quotes target, sales, sales target]. */
export const monthlyPerformance = (db = DB, today = TODAY) => {
  const m = clampToToday(namedPeriod('month', { today }), today);
  const t = activeMonthlyTargets(db, today);
  return [opportunitiesValue(db, today), quoteValue(db, m), sum(t, (x) => x.quoteTarget), salesValue(db, m), sum(t, (x) => x.salesTarget)].map(rands);
};

const ACCENT = { 'On Track': '#10B981', 'Final QC': '#8B5CF6', Delayed: '#F59E0B', Scheduled: '#94A3B8' };
/** Jobs on site or booked: in the scheduled stage (not completed), soonest due first. */
export const deliveryJobs = (db = DB, today = TODAY) => db.jobs
  .filter((j) => jobStage(db, j, today) === 'scheduled')
  .sort((a, b) => (scheduledEnd(a) < scheduledEnd(b) ? -1 : 1));
/** Current Projects cards (the card grid shows six). */
export const projectCards = (db = DB, today = TODAY, limit = 6) => deliveryJobs(db, today).slice(0, limit).map((j) => {
  const d = deliveryStatus(db, j, today);
  const status = d === 'In Progress' ? 'On Track' : d;   // the card's existing label (ASSUMPTIONS 22)
  const lp = latestProgress(j, today);
  return {
    seq: j.seq, ref: jobRef(db, j), name: j.title, addr: siteAddress(j),
    foreman: shortName(staffName(db, j.schedule.foremanId)), progress: currentProgress(j, today),
    due: fmtDayShort(scheduledEnd(j)), status,
    // The card's stage line is the latest note from site; before work starts, the start date.
    stage: lp ? lp.note : `Starts ${fmtDayShort(j.schedule.start)}`,
    accent: ACCENT[status],
  };
});
/** Recent Sales Activity: the latest enquiries received. */
export const recentSales = (db = DB, today = TODAY, limit = 5) => db.jobs
  .filter((j) => enquiryOf(db, j).receivedAt.slice(0, 10) <= today)
  .sort(byReceivedDesc(db)).slice(0, limit)
  .map((j) => ({ seq: j.seq, ref: jobRef(db, j), name: customerName(db, j), type: customerTypeLabel(db, j), status: jobStatus(db, j, today), date: fmtDayShort(enquiryOf(db, j).receivedAt.slice(0, 10)) }));
/** Open Bookings This Week: jobs not yet completed whose booking falls in this week (or has run over into it). */
export const bookingsThisWeek = (db = DB, today = TODAY) => {
  const w = namedPeriod('week', { today });
  return deliveryJobs(db, today)
    .filter((j) => j.schedule.start <= w.to && (scheduledEnd(j) >= w.from || deliveryStatus(db, j, today) === 'Delayed'))
    .map((j) => ({ j, on: j.schedule.start > w.from ? j.schedule.start : w.from }))
    .sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : a.j.seq - b.j.seq))
    .map(({ j, on }) => ({ seq: j.seq, d: on.slice(8, 10), m: MON[+on.slice(5, 7) - 1], addr: siteAddress(j), foreman: shortName(staffName(db, j.schedule.foremanId)), cust: customerName(db, j) }));
};

// ---------- open enquiries / sales list ----------
export const enquiryRow = (db, j, today = TODAY) => {
  const e = enquiryOf(db, j), q = db.quoteBySeq.get(j.seq), st = jobStage(db, j, today);
  const latest = latestIssued(q, today);
  return {
    seq: j.seq, ref: jobRef(db, j), quote: latest ? quoteNo(j.seq) : '—',
    date: fmtDay(e.receivedAt.slice(0, 10)), customer: customerName(db, j), subject: j.title,
    area: siteArea(j), type: customerTypeLabel(db, j), status: jobStatus(db, j, today),
    rep: staffName(db, j.repId), warranty: !!(e.warrantyRequested || j.warrantyId),
    stage: pipelineStage(db, j, today),
    // tab membership
    isOpen: OPEN_ENQUIRY.includes(st),
    isNotQuoted: st === 'enquiry' || st === 'inspection',
    isOpportunity: openQuotes(db, today).some((x) => x.seq === j.seq),
    isClosed: ['invoiced', 'paid', 'lost', 'cancelled'].includes(st),
  };
};
export const enquiryRows = (db = DB, today = TODAY) => db.jobs
  .filter((j) => enquiryOf(db, j).receivedAt.slice(0, 10) <= today)
  .sort(byReceivedDesc(db)).map((j) => enquiryRow(db, j, today));
export const PIPELINE_STAGES = ['New Lead', 'Quoted', 'Deposit Paid', 'In Progress', 'Invoiced'];

// ---------- paging ----------
export const PER_PAGE = 25;
/** The rows on page `page` (1-based) of a result set; the Pager shows the same range. */
export const pageOf = (rows, page = 1, perPage = PER_PAGE) => {
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const p = Math.min(Math.max(1, page), pages);
  return rows.slice((p - 1) * perPage, p * perPage);
};

// ---------- enquiry detail ----------
/** Every dated event on a job, newest first: { at: 'YYYY-MM-DDTHH:MM', who, text, kind }.
 *  kind: contact | note | inspection | quote | money | delivery | job — the job page hides
 *  money events from roles that can't view invoices. */
export const jobTimeline = (db, job, today = TODAY) => {
  const e = enquiryOf(db, job), out = [];
  const add = (at, who, text, kind = 'job') => { if (at && at.slice(0, 10) <= today) out.push({ at: at.length === 10 ? at + 'T00:00' : at, dateOnly: at.length === 10, who, text, kind }); };
  add(e.receivedAt, 'System', 'Enquiry created');
  const KIND = { call: 'Call', visit: 'Site visit', email: 'Email' };
  for (const ev of e.events) {
    if (ev.kind === 'note') add(ev.at, staffName(db, ev.byId), `Note: ${ev.note}`, 'note');
    else add(ev.at, staffName(db, ev.byId), `${KIND[ev.kind] || ev.kind}: ${ev.note}`, 'contact');
  }
  for (const i of db.inspectionsBySeq.get(job.seq) || []) {
    if (i.completedOn) add(i.completedOn, staffName(db, i.inspectorId), 'Site inspection completed', 'inspection');
    else add(i.scheduledOn, staffName(db, i.inspectorId), 'Site inspection booked', 'inspection');
  }
  const q = db.quoteBySeq.get(job.seq);
  for (const v of (q ? q.versions : [])) {
    add(v.issuedOn, staffName(db, v.preparedById), `Quote ${quoteNo(job.seq)}${q.versions.length > 1 ? ' v' + v.v : ''} sent to customer`, 'quote');
    add(v.acceptedOn, 'System', `Quote ${quoteNo(job.seq)} accepted`, 'quote');
    add(v.declinedOn, 'System', `Quote ${quoteNo(job.seq)} declined`, 'quote');
  }
  const invs = db.invoicesBySeq.get(job.seq) || [];
  for (const i of invs) add(i.issuedOn, 'System', `Invoice ${i.no} issued — ${R(invoiceTotal(db, i))}`, 'money');
  for (const r of db.receipts) for (const a of r.allocations) if (invs.some((i) => i.no === a.invoice)) {
    const inv = invs.find((i) => i.no === a.invoice);
    add(r.receivedOn, 'System', `${inv.kind === 'Deposit' ? 'Deposit' : 'Payment'} received — ${R(a.amount)}`, 'money');
  }
  if (job.schedule) add(job.schedule.start, staffName(db, job.schedule.foremanId), 'Work booked to start', 'delivery');
  for (const p of job.progress || []) add(p.on, staffName(db, p.byId), `Progress ${p.pct}% — ${p.note}`, 'delivery');
  if (job.completion) add(job.completion.on, staffName(db, job.completion.qcById), job.completion.customerSignOff && !job.completion.signedOffOn ? 'Job completed and signed off' : 'Job completed — awaiting customer sign-off', 'delivery');
  if (job.completion && job.completion.signedOffOn) add(job.completion.signedOffOn, staffName(db, job.completion.signOffById), `Customer sign-off recorded (signed by ${job.completion.signedBy})`, 'delivery');
  if (job.exit) add(job.exit.on, job.exit.byId ? staffName(db, job.exit.byId) : 'System', `Marked ${job.exit.kind || jobStage(db, job, today)}${job.exit.reason ? ' — ' + job.exit.reason : ''}`);
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
};

/** The job the enquiry detail shows when none was picked: the newest with a deposit paid. */
export const defaultDetailSeq = (db = DB, today = TODAY) => {
  const rows = enquiryRows(db, today);
  return (rows.find((r) => r.status === 'Deposit Paid') || rows[0]).seq;
};
export const enquiryDetail = (seq, db = DB, today = TODAY) => {
  const job = db.jobBySeq.get(seq), e = enquiryOf(db, job), c = db.customerById.get(job.customerId);
  const contact = db.contactById.get(job.contactId) || db.contacts.find((x) => x.customerId === c.id && x.primary);
  const q = db.quoteBySeq.get(job.seq), v = countingVersion(q, today) || (q && q.versions.slice(-1)[0]);
  const lines = v ? v.lines.map((l) => {
    const p = db.productByCode.get(l.productCode);
    const unit = lineUnitPriceOf(db, l, v);
    return { d: p.description, q: l.qty, u: p.unit, p: unit / 100, t: lineTotalOf(db, l, v) / 100 };
  }) : [];
  const net = v ? versionValue(db, v) : 0, vat = vatOnNet(db, net);
  const insp = (db.inspectionsBySeq.get(job.seq) || []).slice(-1)[0] || null;
  const timeline = jobTimeline(db, job, today);
  const at = (x, dateOnly) => (dateOnly ? fmtDay(x.slice(0, 10)) : `${fmtDay(x.slice(0, 10))} · ${x.slice(11, 16)}`);
  return {
    seq, ref: jobRef(db, job), status: jobStatus(db, job, today), type: customerTypeLabel(db, job),
    quote: latestIssued(q, today) ? quoteNo(job.seq) : '—',
    created: at(e.receivedAt), lastUpdate: timeline.length ? at(timeline[0].at, timeline[0].dateOnly) : at(e.receivedAt),
    subject: job.title, area: [siteArea(job), job.site.region].filter(Boolean).join(', '),
    customer: { name: c.legalName || c.name, id: c.id, sage: c.sageAccount },
    contact: contact ? { name: contact.name, line: [contact.phone, contact.email].filter(Boolean).join(' · ') } : null,
    lines, subtotal: net / 100, vat: vat / 100, total: (net + vat) / 100, vatPct: db.company.vatRatePct,
    inspection: insp ? { date: insp.completedOn || insp.scheduledOn, inspector: staffName(db, insp.inspectorId), notes: insp.findings || '' } : null,
    inspectors: db.users.filter((u) => u.active && u.permissions.inspect).map((u) => staffName(db, u.staffId)),
    timeline: timeline.slice(0, 4).map((x) => ({ meta: `${fmtDay(x.at.slice(0, 10))} · ${x.who}`, text: x.text })),
    // TODO(data): there is no document store; names come from the quote versions and
    // inspection reports on the job, and file sizes are unknown.
    documents: [
      ...(q ? q.versions.filter((x) => x.issuedOn && x.issuedOn <= today).map((x) => ({ n: `Quote-${quoteNo(job.seq).replace('-', '')}${q.versions.length > 1 ? '-v' + x.v : ''}.pdf`, s: '—' })) : []),
      ...(db.inspectionsBySeq.get(job.seq) || []).filter((i) => i.completedOn).map((i) => ({ n: `Inspection-report-${i.n}.pdf`, s: '—' })),
    ],
  };
};

// ---------- customers ----------
const primaryContact = (db, customerId) => db.contacts.find((x) => x.customerId === customerId && x.primary) || null;
/** Newest account first, as the list was. "Dormant" = account not active. */
export const customerRows = (db = DB) => [...db.customers].sort((a, b) => (a.id < b.id ? 1 : -1)).map((c) => {
  const pc = primaryContact(db, c.id);
  return { code: c.id, name: c.legalName || c.name, type: c.account, status: c.active ? 'Active' : 'Dormant', sage: c.sageAccount || '—', contact: pc ? pc.name : '—', phone: pc ? pc.phone : '—' };
});

// ---------- date-picker value → range (screens' DateRangePicker state) ----------
/** { kind: 'preset', preset } or { kind: 'date', date: Date } → { from, to, label }. */
export const pickerRange = (value, db = DB, today = TODAY) => {
  if (value && value.kind === 'date') {
    const d = value.date, iso = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    return { from: iso, to: iso, label: fmtDay(iso) };
  }
  return namedPeriod((value && value.preset) || 'month', { today, fyStartMonth: db.company.fyStartMonth });
};

// ---------- relative dates ----------
/** 'Today', 'Yesterday', '3 days ago', '1 week ago', '2 weeks ago', '3 months ago'… */
export const ago = (iso, today = TODAY) => {
  const n = daysBetween(iso.slice(0, 10), today);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n < 7) return `${n} days ago`;
  if (n < 30) { const w = Math.floor(n / 7); return w === 1 ? '1 week ago' : `${w} weeks ago`; }
  if (n < 365) { const m = Math.floor(n / 30); return m === 1 ? '1 month ago' : `${m} months ago`; }
  const y = Math.floor(n / 365); return y === 1 ? '1 year ago' : `${y} years ago`;
};
/** Sync time: 'Today 09:14', 'Yesterday 18:00', '2 days ago'. */
export const syncedLabel = (at, today = TODAY) => {
  if (!at) return '—';
  const n = daysBetween(at.slice(0, 10), today);
  return n <= 0 ? `Today ${at.slice(11, 16)}` : n === 1 ? `Yesterday ${at.slice(11, 16)}` : ago(at, today);
};

// ---------- customer contacts ----------
export const contactRows = (db = DB, today = TODAY) => [...db.contacts]
  .sort((a, b) => (b.lastContactedOn || '').localeCompare(a.lastContactedOn || ''))
  .map((c) => ({ customerId: c.customerId, name: c.name, co: db.customerById.get(c.customerId).name, role: c.role, email: c.email, phone: c.phone, last: c.lastContactedOn ? ago(c.lastContactedOn, today) : '—', primary: !!c.primary }));

// ---------- warranties ----------
const shortYear = (iso) => `${two(+iso.slice(8, 10))} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(2, 4)}`;
export const warrantyRows = (db = DB, today = TODAY) => [...db.warranties].sort((a, b) => b.seq - a.seq).map((w) => {
  const job = db.jobBySeq.get(w.seq), st = warrantyStatus(w, today), end = warrantyEnd(w), next = nextMaintenance(w);
  // "Due" shows whichever falls first within the window: the next visit or the warranty's end.
  const dueOn = next < end ? next : end;
  const maint = { ok: 'Up to date', soon: `Due ${shortYear(dueOn)}`, overdue: 'Overdue', expired: 'Expired' }[st];
  return { seq: w.seq, ref: w.id, cust: customerName(db, job), warranty: w.product, job: job.title, start: fmtDay(w.startOn), end: fmtDay(end), maint, maintStatus: st, expired: st === 'expired' };
});

// ---------- closed enquiries ----------
/** Won (quote accepted), lost and cancelled jobs, latest close first. */
export const closedRows = (db = DB, today = TODAY) => db.jobs.map((j) => {
  const q = db.quoteBySeq.get(j.seq), acc = acceptedVersion(q), st = jobStage(db, j, today);
  let outcome, closed, reason, value;
  if (st === 'lost' || st === 'cancelled') {
    outcome = st === 'lost' ? 'Lost' : 'Cancelled'; closed = j.exit.on; reason = j.exit.reason || '—';
    const v = latestIssued(q, today); value = v ? versionValue(db, v) : 0;
  } else if (acc && acc.acceptedOn <= today) {
    outcome = 'Won'; closed = acc.acceptedOn; value = versionValue(db, acc);
    reason = isWarrantyClaim(j) ? 'Warranty claim' : ['completed', 'invoiced', 'paid'].includes(st) ? 'Project complete' : 'Quote accepted';
  } else return null;
  const contact = db.contactById.get(j.contactId);
  return {
    seq: j.seq, ref: jobRef(db, j), cust: customerName(db, j), subject: j.title, area: siteArea(j),
    contact: contact ? contact.name : '—', type: customerTypeLabel(db, j), value: rands(value), closedOn: closed,
    closed: fmtDay(closed), outcome, rep: shortName(staffName(db, j.repId)), reason, warrantyClaim: isWarrantyClaim(j),
  };
}).filter(Boolean).sort((a, b) => (a.closedOn < b.closedOn ? 1 : -1));
/** Win rate on the closed list: won / (won + lost), warranty claims left out, cancelled ignored (ASSUMPTIONS 3). */
export const closedWinRate = (rows) => {
  const r = rows.filter((x) => !x.warrantyClaim), won = r.filter((x) => x.outcome === 'Won').length, lost = r.filter((x) => x.outcome === 'Lost').length;
  return won + lost ? Math.round(won / (won + lost) * 100) : 0;
};

// ---------- invoices ----------
/** Every invoice issued to date, newest first. Money fields in cents. */
export const invoiceRows = (db = DB, today = TODAY) => db.invoices.filter((i) => i.issuedOn <= today)
  .sort((a, b) => (a.issuedOn < b.issuedOn ? 1 : a.issuedOn > b.issuedOn ? -1 : (a.no < b.no ? 1 : -1)))
  .map((i) => {
    const j = db.jobBySeq.get(i.seq);
    return {
      ref: i.no, seq: i.seq, cust: customerName(db, j), proj: j.title, issued: fmtDay(i.issuedOn), due: fmtDay(i.dueOn),
      total: invoiceTotal(db, i), paid: invoiceAllocated(db, i, today), balance: invoiceBalance(db, i, today), status: invoiceStatus(db, i, today),
    };
  });
/** Invoices KPIs (cents). Outstanding and overdue are the same figures Debtors shows. */
export const invoiceTotals = (db = DB, today = TODAY) => {
  const rows = invoiceRows(db, today);
  return { count: rows.length, billed: sum(rows, (r) => r.total), paid: sum(rows, (r) => r.paid), outstanding: outstanding(db, today), overdue: overdue(db, today) };
};

// ---------- accounting sync ----------
export const sageRows = (db = DB, today = TODAY) => db.invoices.filter((i) => i.issuedOn <= today && i.sage)
  .sort((a, b) => (a.issuedOn < b.issuedOn ? 1 : a.issuedOn > b.issuedOn ? -1 : (a.no < b.no ? 1 : -1)))
  .map((i) => ({
    sageRef: i.sage.ref || '—', linked: i.no, cust: customerName(db, db.jobBySeq.get(i.seq)), date: fmtDay(i.issuedOn), issuedOn: i.issuedOn,
    net: invoiceNet(i), vat: invoiceVat(db, i), total: invoiceTotal(db, i),
    synced: i.sage.status === 'Synced' ? syncedLabel(i.sage.syncedAt, today) : '—', status: i.sage.status, error: i.sage.error || null,
  }));

// ---------- pick lists ----------
/** Current sales staff (managers and reps who haven't left), for "Sales Rep" pickers. */
export const salesReps = (db = DB, today = TODAY) => db.staff
  .filter((s) => SELLING_ROLES.includes(s.role) && (!s.leftOn || s.leftOn > today)).map((s) => s.name);

// ---------- debtors ----------
const monthLabel = (iso) => `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
/** Open invoices (balance > 0) as at today, oldest due first. Paid invoices never appear. Money in cents. */
export const debtorRows = (db = DB, today = TODAY) => openInvoices(db, today)
  .sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : (a.no < b.no ? -1 : 1)))
  .map((i) => {
    const j = db.jobBySeq.get(i.seq);
    return {
      seq: i.seq, enquiry: jobRef(db, j), invoice: i.no, ref: (i.sage && i.sage.ref) || '—', customer: customerName(db, j),
      rep: staffName(db, j.repId), interactions: db.debtorNotes.filter((n) => n.invoice === i.no && n.at.slice(0, 10) <= today).length,
      // Every open invoice is carried on the current month's statement.
      statement: monthLabel(today), date: fmtDay(i.issuedOn), aging: agingBucket(i, today), balance: invoiceBalance(db, i, today),
    };
  });
export const debtorTotals = (db = DB, today = TODAY) => ({
  outstanding: outstanding(db, today), overdue: overdue(db, today),
  unallocated: sum(db.receipts.filter((r) => r.receivedOn <= today), receiptUnallocated),
});
export const receiptRows = (db = DB, today = TODAY) => db.receipts.filter((r) => r.receivedOn <= today)
  .sort((a, b) => (a.receivedOn < b.receivedOn ? 1 : a.receivedOn > b.receivedOn ? -1 : (a.id < b.id ? 1 : -1)))
  .map((r) => ({ customerId: r.customerId, invoice: r.allocations.length ? r.allocations[0].invoice : null, customer: db.customerById.get(r.customerId).name, bank: r.bank, doc: r.id, ref: r.reference, date: fmtDay(r.receivedOn), total: r.amount, unallocated: receiptUnallocated(r) }));
/** A customer's account balance as at a date: invoices issued less receipts received (cents). */
const accountBalance = (db, customerId, asOf) =>
  sum(db.invoices.filter((i) => i.issuedOn <= asOf && db.jobBySeq.get(i.seq).customerId === customerId), (i) => invoiceTotal(db, i))
  - sum(db.receipts.filter((r) => r.receivedOn <= asOf && r.customerId === customerId), (r) => r.amount);
/** One statement per customer with a balance or activity in the period. Money in cents. */
export const statementRows = (p, db = DB, today = TODAY) => {
  const r = clampToToday(p, today), before = addDays(r.from, -1);
  return db.customers.map((c) => {
    const opening = accountBalance(db, c.id, before), balance = accountBalance(db, c.id, r.to);
    const invoiced = sum(db.invoices.filter((i) => inPeriod(i.issuedOn, r) && db.jobBySeq.get(i.seq).customerId === c.id), (i) => invoiceTotal(db, i));
    const receipts = sum(db.receipts.filter((x) => inPeriod(x.receivedOn, r) && x.customerId === c.id), (x) => x.amount);
    // TODO(data): statements aren't recorded (no sent date or delivery method), so those columns show '—'.
    return { customerId: c.id, customer: c.name, period: monthLabel(r.to), opening, invoiced, receipts, balance, lastSent: '—', method: '—' };
  }).filter((s) => s.opening || s.invoiced || s.receipts || s.balance);
};

// ---------- factory ----------
const BUILD_DONE = ['Ready', 'Dispatched'];
const buildRef = (b) => `PB-${String(b.seq).padStart(4, '0')}-${b.n}`;
const finalInvoiced = (db, seq, today) => (db.invoicesBySeq.get(seq) || []).some((i) => (i.kind === 'Final' || i.kind === 'Warranty') && i.issuedOn <= today);
export const factoryPendingRows = (db = DB, today = TODAY) => factoryPendingJobs(db, today).map((j) => {
  const r = enquiryRow(db, j, today);
  return { seq: j.seq, ref: r.ref, date: r.date, status: r.status, type: r.type, name: r.customer, subject: r.subject, area: r.area, rep: r.rep, value: rands(jobValue(db, j, today)) };
});
const buildRow = (db, b, today) => {
  const j = db.jobBySeq.get(b.seq), p = db.productByCode.get(b.productCode), contact = db.contactById.get(j.contactId);
  return {
    seq: b.seq, no: buildRef(b), ref: jobRef(db, j), desc: b.description, product: `${p.code} ${p.description}`, stage: b.stage, dept: b.dept,
    end: fmtDay(b.dueOn), received: !!b.materialsReceived, complete: BUILD_DONE.includes(b.stage),
    customer: customerName(db, j), contact: contact ? contact.name : '—',
    invoiced: finalInvoiced(db, b.seq, today), paid: jobStage(db, j, today) === 'paid',
  };
};
const byBuildNoDesc = (a, b) => (a.seq !== b.seq ? b.seq - a.seq : b.n - a.n);
export const factoryBuildRows = (db = DB, today = TODAY) => [...db.builds].sort(byBuildNoDesc).map((b) => buildRow(db, b, today));
export const factoryCurrentRows = (db = DB, today = TODAY) => currentBuilds(db).sort(byBuildNoDesc).map((b) => buildRow(db, b, today));
export const factoryNotInvoicedRows = (db = DB, today = TODAY) => builtNotInvoiced(db, today).sort(byBuildNoDesc).map((b) => buildRow(db, b, today));
/** Factory dashboard: KPIs, the pipeline strip and recent activity. */
export const factoryDashboard = (db = DB, today = TODAY) => {
  const builds = db.builds, n = builds.length || 1;
  const pending = factoryPendingJobs(db, today).length;
  const lastMonth = namedPeriod('month', { today: addDays(today.slice(0, 8) + '01', -1) });
  const stage = (s) => builds.filter((b) => b.stage === s).length;
  const invoiced = builds.filter((b) => finalInvoiced(db, b.seq, today)).length;
  const lead = db.staff.find((s) => s.role === 'factory-lead' && (!s.leftOn || s.leftOn > today));
  return {
    completedLabel: `Completed (${MON[+lastMonth.from.slice(5, 7) - 1]})`,
    completedLastMonth: builds.filter((b) => inPeriod(b.completedOn, lastMonth)).length,
    pipeline: [
      { l: 'Pending', ct: pending }, { l: 'In Build', ct: stage('In Build') }, { l: 'QC Check', ct: stage('QC') },
      { l: 'Ready', ct: stage('Ready') + stage('Dispatched') }, { l: 'Invoiced', ct: invoiced },
    ].map((s) => ({ ...s, fill: Math.round(s.ct / n * 100) })),
    pending,
    // Builds record when they were finished, not who moved them between stages;
    // activity is attributed to the factory lead (ASSUMPTIONS.md 24).
    activity: builds.filter((b) => b.completedOn && b.completedOn <= today)
      .sort((a, b) => (a.completedOn < b.completedOn ? 1 : -1)).slice(0, 4)
      .map((b) => ({ t: `Build ${buildRef(b)} marked ${b.stage === 'Dispatched' ? 'Ready' : b.stage} — ${customerName(db, db.jobBySeq.get(b.seq))}`, who: lead ? lead.name : '—', when: ago(b.completedOn, today) })),
  };
};

// ---------- inspection reports ----------
export const inspectionRows = (db = DB, today = TODAY) => db.inspections.filter((i) => i.scheduledOn <= today)
  .sort((a, b) => (a.scheduledOn < b.scheduledOn ? 1 : a.scheduledOn > b.scheduledOn ? -1 : b.seq - a.seq))
  .map((i) => {
    const j = db.jobBySeq.get(i.seq);
    return {
      seq: i.seq, ref: `IR-${String(i.seq).padStart(4, '0')}-${i.n}`, desc: `${customerName(db, j)} — ${j.title}`, comments: i.findings || '—',
      inspector: staffName(db, i.inspectorId), start: fmtDay(i.scheduledOn), end: i.completedOn ? fmtDay(i.completedOn) : '—',
      status: i.status, files: i.files, customer: customerName(db, j), site: siteAddress(j),
    };
  });

// ---------- sales targets ----------
/** Targets with actuals to date (accepted-quote value and quotes issued, ex VAT, in rands). */
export const targetRows = (db = DB, today = TODAY) => {
  // Stored monthly targets…
  const months = [...db.salesTargets].sort((a, b) => (a.id < b.id ? 1 : -1)).map((t) => {
    const a = targetActuals(db, t, today), p = t.period;
    return {
      id: t.id, type: 'Monthly', derived: false, year: p.year, month: MON[p.month - 1],
      salesTarget: rands(t.salesTarget), quoteTarget: rands(t.quoteTarget), rep: staffName(db, t.repId),
      actualSales: rands(a.sales), actualQuotes: rands(a.quotes), status: targetStatus(db, t, today),
    };
  });
  // …then the quarters and years they add up to (never stored; see helpers/targets.js).
  const order = { Quarterly: 0, Annual: 1 };
  const rollups = targetRollups(db, today)
    .sort((a, b) => b.year - a.year || order[a.type] - order[b.type] || (b.quarter || 0) - (a.quarter || 0) || staffName(db, a.repId).localeCompare(staffName(db, b.repId)))
    .map((r) => ({
      id: r.type === 'Quarterly' ? `Q${r.quarter} ${r.year}` : `FY ${r.year}`, type: r.type, derived: true,
      year: r.year, month: r.type === 'Quarterly' ? `Q${r.quarter}` : '—', monthsSet: r.monthsSet, monthsNeeded: r.monthsNeeded, monthIds: r.monthIds,
      salesTarget: rands(r.salesTarget), quoteTarget: rands(r.quoteTarget), rep: staffName(db, r.repId),
      actualSales: rands(r.actualSales), actualQuotes: rands(r.actualQuotes), status: r.status,
    }));
  return [...months, ...rollups];
};

// ---------- reports ----------
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
const groupSum = (items, key, val) => { const m = new Map(); for (const x of items) m.set(key(x), (m.get(key(x)) || 0) + val(x)); return m; };
/** Months from the start of the financial year to today: [{ from, to, label }]. */
const fyMonths = (db, today) => {
  const y = namedPeriod('year', { today, fyStartMonth: db.company.fyStartMonth });
  return last12Months(today).filter((m) => m.from >= y.from);
};
const QUOTE_OUTCOME = { Accepted: 'Won', Declined: 'Lost' };
/** Quote versions that count in a period: the latest version issued in it, per quote. */
const quotesIssuedIn = (db, p, today) => db.quotes.map((q) => {
  const v = q.versions.filter((x) => x.issuedOn && x.issuedOn <= today && inPeriod(x.issuedOn, p)).slice(-1)[0];
  return v ? { q, v, j: db.jobBySeq.get(q.seq) } : null;
}).filter(Boolean);
/** Stock that left for jobs or counter sales in a period (dispatches and sales, less returns). */
const usageIn = (db, p) => db.stockMovements.filter((m) => ['Dispatch', 'Sell', 'Return'].includes(m.kind) && inPeriod(m.at, p));
const acceptedIn = (db, p) => db.quotes.map((q) => { const v = acceptedVersion(q); return v && inPeriod(v.acceptedOn, p) ? { q, v, j: db.jobBySeq.get(q.seq) } : null; }).filter(Boolean);

/**
 * One report for a picked period: { rows, summary, chart1: { labels, data }, chart2: { labels, data } }.
 * Rows are arrays of display strings in the report's column order.
 */
export const reportData = (cat, p0, db = DB, today = TODAY) => {
  const p = clampToToday(p0, today), months = fyMonths(db, today);
  const byMonth = (f) => ({ labels: months.map((m) => m.label), data: months.map(f) });
  const chart = (m) => ({ labels: [...m.keys()], data: [...m.values()] });
  switch (cat) {
    case 'enquiries': {
      const jobs = enquiriesReceived(db, p).sort(byReceivedDesc(db));
      const rows = jobs.map((j) => { const r = enquiryRow(db, j, today); return [r.ref, fmtDayShort(enquiryOf(db, j).receivedAt.slice(0, 10)), r.customer, r.subject, r.area, r.type, r.status, r.rep]; });
      // Response time: from the enquiry arriving to the first logged contact.
      const waits = jobs.map((j) => { const e = enquiryOf(db, j), f = e.events.find((x) => x.at.slice(0, 10) <= today); return f ? (new Date(f.at) - new Date(e.receivedAt)) / 3600000 : null; }).filter((x) => x != null);
      return {
        rows,
        summary: [
          { lbl: 'Enquiries', val: rows.length },
          { lbl: 'New leads', val: rows.filter((r) => r[6] === 'New Lead').length, color: 'var(--sky)' },
          { lbl: 'Quoted', val: rows.filter((r) => r[6] === 'Quoted').length, color: 'var(--emerald)' },
          { lbl: 'Avg. response time', val: waits.length ? `${(sum(waits) / waits.length).toFixed(1)} hrs` : '—' },
        ],
        chart1: chart(groupSum(jobs, (j) => customerTypeLabel(db, j), () => 1)),
        chart2: byMonth((m) => enquiriesReceived(db, m).length),
      };
    }
    case 'quotes': {
      const list = quotesIssuedIn(db, p, today).sort((a, b) => (a.v.issuedOn < b.v.issuedOn ? 1 : -1));
      const out = (x) => QUOTE_OUTCOME[versionStatus(x.q, x.v, today)] || (['lost', 'cancelled'].includes(jobStage(db, x.j, today)) ? 'Lost' : 'Open');
      const val = (x) => versionValue(db, x.v);
      const won = list.filter((x) => out(x) === 'Won'), lost = list.filter((x) => out(x) === 'Lost');
      return {
        rows: list.map((x) => [jobRef(db, x.j), quoteNo(x.q.seq), fmtDayShort(x.v.issuedOn), customerName(db, x.j), staffName(db, x.j.repId), siteArea(x.j), customerTypeLabel(db, x.j), out(x), R(val(x))]),
        summary: [
          { lbl: 'Total quotes', val: list.length },
          { lbl: 'Value', val: R(sum(list, val)), color: 'var(--text)' },
          { lbl: 'Won', val: `${won.length} (${R(sum(won, val))})`, color: 'var(--emerald)' },
          { lbl: 'Lost', val: `${lost.length} (${R(sum(lost, val))})`, color: 'var(--red)' },
        ],
        chart1: chart(groupSum(list, (x) => staffName(db, x.j.repId), (x) => rands(val(x)))),
        chart2: byMonth((m) => rands(quoteValue(db, m))),
      };
    }
    case 'opportunities': {
      const list = openQuotes(db, today).map((q) => { const v = latestIssued(q, today); return { q, v, j: db.jobBySeq.get(q.seq) }; })
        .sort((a, b) => (a.v.issuedOn < b.v.issuedOn ? 1 : -1));
      const age = (x) => daysBetween(x.v.issuedOn, today);
      return {
        // TODO(data): the model has no win probability or negotiation stage, so Probability shows '—'
        // and every open quote is at the "Quoted" stage; the Weighted figure can't be worked out.
        rows: list.map((x) => [quoteNo(x.q.seq), customerName(db, x.j), 'Quoted', '—', String(age(x)), staffName(db, x.j.repId), R(versionValue(db, x.v))]),
        summary: [
          { lbl: 'Open opps', val: list.length },
          { lbl: 'Pipeline value', val: R(opportunitiesValue(db, today)) },
          { lbl: 'Weighted', val: '—', color: 'var(--sky)' },
          { lbl: 'Avg. age', val: list.length ? `${Math.round(sum(list, age) / list.length)} days` : '—' },
        ],
        chart1: chart(groupSum(list, () => 'Quoted', (x) => rands(versionValue(db, x.v)))),
        chart2: byMonth((m) => rands(sum(list.filter((x) => inPeriod(x.v.issuedOn, m)), (x) => versionValue(db, x.v)))),
      };
    }
    case 'sales': {
      const invs = db.invoices.filter((i) => inPeriod(i.issuedOn, p)).sort((a, b) => (a.issuedOn < b.issuedOn ? 1 : -1));
      const job = (i) => db.jobBySeq.get(i.seq);
      return {
        rows: invs.map((i) => [i.no, fmtDayShort(i.issuedOn), customerName(db, job(i)), staffName(db, job(i).repId), R(invoiceNet(i)), R(invoiceVat(db, i)), R(invoiceTotal(db, i))]),
        summary: [
          { lbl: 'Invoices', val: invs.length },
          { lbl: 'Net', val: R(sum(invs, invoiceNet)) },
          { lbl: 'VAT', val: R(sum(invs, (i) => invoiceVat(db, i))) },
          { lbl: 'Total billed', val: R(sum(invs, (i) => invoiceTotal(db, i))), color: 'var(--emerald)' },
        ],
        // The first chart is titled "Sales by Month", the same as the second.
        chart1: byMonth((m) => rands(sum(db.invoices.filter((i) => inPeriod(i.issuedOn, m)), (i) => invoiceTotal(db, i)))),
        chart2: byMonth((m) => rands(sum(db.invoices.filter((i) => inPeriod(i.issuedOn, m)), (i) => invoiceTotal(db, i)))),
      };
    }
    case 'product-sales':
    case 'sales-by-product': {
      // product-sales: stock used on jobs and sold over the counter (net of returns), at the catalogue price on the day.
      // sales-by-product: lines on quotes accepted in the period.
      const lines = cat === 'product-sales'
        ? usageIn(db, p).map((m) => { const pr = db.productByCode.get(m.productCode), on = priceOn(pr, m.at.slice(0, 10)); return { code: pr.code, qty: -m.qty, price: on.price, cost: on.cost, rev: -m.qty * on.price }; })
        : acceptedIn(db, p).flatMap((x) => x.v.lines.map((l) => { const pr = db.productByCode.get(l.productCode); return { code: pr.code, qty: l.qty, price: lineUnitPriceOf(db, l, x.v), cost: pr.cost, rev: lineTotalOf(db, l, x.v) }; }));
      const codes = [...new Set(lines.map((l) => l.code))];
      const g = codes.map((code) => {
        const ls = lines.filter((l) => l.code === code), pr = db.productByCode.get(code);
        const qty = sum(ls, (l) => l.qty), rev = sum(ls, (l) => l.rev), cost = sum(ls, (l) => l.qty * l.cost);
        return { pr, qty, rev, cost, margin: pct(rev - cost, rev) };
      }).filter((x) => x.qty).sort((a, b) => b.rev - a.rev);
      const total = sum(g, (x) => x.rev), totalCost = sum(g, (x) => x.cost);
      const topCat = [...groupSum(g, (x) => x.pr.category, (x) => x.rev)].sort((a, b) => b[1] - a[1])[0];
      if (cat === 'product-sales') return {
        rows: g.map((x) => [x.pr.code, x.pr.description, x.pr.category, String(x.qty), x.pr.unit, R(Math.round(x.rev / x.qty)), R(x.rev)]),
        summary: [
          { lbl: 'Line items', val: g.length },
          { lbl: 'Total value', val: R(total), color: 'var(--emerald)' },
          { lbl: 'Top category', val: topCat ? topCat[0] : '—' },
          { lbl: 'Avg margin', val: total ? `${pct(total - totalCost, total)}%` : '—' },
        ],
        chart1: { labels: g.slice(0, 6).map((x) => x.pr.code), data: g.slice(0, 6).map((x) => rands(x.rev)) },
        chart2: byMonth((m) => rands(sum(usageIn(db, m), (x) => -x.qty * priceOn(db.productByCode.get(x.productCode), x.at.slice(0, 10)).price))),
      };
      return {
        rows: g.map((x) => [x.pr.code, x.pr.description, String(x.qty), R(x.rev), `${pct(x.rev, total)}%`, `${x.margin}%`]),
        summary: [
          { lbl: 'Products sold', val: g.length },
          { lbl: 'Revenue', val: R(total), color: 'var(--emerald)' },
          { lbl: 'Top product', val: g[0] ? g[0].pr.description : '—' },
          { lbl: 'Avg margin', val: total ? `${pct(total - totalCost, total)}%` : '—' },
        ],
        chart1: { labels: g.slice(0, 6).map((x) => x.pr.code), data: g.slice(0, 6).map((x) => rands(x.rev)) },
        chart2: byMonth((m) => rands(salesValue(db, m))),
      };
    }
    case 'repairs': {
      // Repairs are warranty-claim jobs (ASSUMPTIONS.md 3), logged in the period.
      const claims = db.jobs.filter((j) => isWarrantyClaim(j) && inPeriod(enquiryOf(db, j).receivedAt, p)).sort(byReceivedDesc(db));
      const closedOn = (j) => (j.completion && j.completion.on <= today ? j.completion.on : null);
      const days = (j) => daysBetween(enquiryOf(db, j).receivedAt.slice(0, 10), closedOn(j) || today);
      const cost = (j) => jobValue(db, j, today);
      return {
        rows: claims.map((j) => [jobRef(db, j), customerName(db, j), j.title, fmtDayShort(enquiryOf(db, j).receivedAt.slice(0, 10)), closedOn(j) ? fmtDayShort(closedOn(j)) : '—', String(days(j)), R(cost(j)), closedOn(j) ? 'Closed' : 'Open']),
        summary: [
          { lbl: 'Repairs (period)', val: claims.length },
          { lbl: 'Open', val: claims.filter((j) => !closedOn(j)).length, color: 'var(--amber)' },
          { lbl: 'Avg resolution', val: claims.some(closedOn) ? `${(sum(claims.filter(closedOn), days) / claims.filter(closedOn).length).toFixed(1)} days` : '—' },
          { lbl: 'Total cost', val: R(sum(claims, cost)) },
        ],
        // The first chart is titled "Repairs by Month", the same as the second.
        chart1: byMonth((m) => db.jobs.filter((j) => isWarrantyClaim(j) && inPeriod(enquiryOf(db, j).receivedAt, m)).length),
        chart2: byMonth((m) => db.jobs.filter((j) => isWarrantyClaim(j) && inPeriod(enquiryOf(db, j).receivedAt, m)).length),
      };
    }
    case 'sales-by-enquiries': {
      const list = acceptedIn(db, p).sort((a, b) => (a.v.acceptedOn < b.v.acceptedOn ? 1 : -1));
      const quoted = (x) => versionValue(db, x.v);
      const invoiced = (x) => sum((db.invoicesBySeq.get(x.q.seq) || []).filter((i) => i.issuedOn <= today), invoiceNet);
      const tq = sum(list, quoted), ti = sum(list, invoiced);
      return {
        rows: list.map((x) => [jobRef(db, x.j), customerName(db, x.j), x.j.title, customerTypeLabel(db, x.j), R(quoted(x)), R(invoiced(x)), `${pct(invoiced(x), quoted(x))}%`]),
        summary: [
          { lbl: 'Enquiries closed', val: list.length },
          { lbl: 'Quote → invoice', val: `${pct(ti, tq)}%` },
          { lbl: 'Total invoiced', val: R(ti), color: 'var(--emerald)' },
          { lbl: 'Avg deal size', val: list.length ? R(Math.round(tq / list.length)) : '—' },
        ],
        chart1: chart(groupSum(list, (x) => customerTypeLabel(db, x.j), (x) => pct(invoiced(x), quoted(x)))),
        chart2: byMonth((m) => rands(sum(acceptedIn(db, m), invoiced))),
      };
    }
    default: return null;
  }
};

// ---------- products ----------
/** Stock on hand per product (all stores) as at today; services have none. Money in rands. */
export const productRows = (db = DB, today = TODAY) => db.products.map((p) => {
  const physical = p.type === 'Physical';
  const changed = (p.priceHistory || []).map((h) => h.until).sort().slice(-1)[0];
  return {
    cat: p.category, type: p.type, code: p.code, desc: p.description, sageSales: p.sage ? p.sage.salesAccount : '—',
    price: p.price / 100, cost: p.cost / 100, unit: p.unit, tax: `${db.company.vatRatePct}%`,
    // Date the current price took effect (end of the last price in its history).
    date: changed ? fmtDay(changed) : '—',
    current: !!p.current, deposit: !!p.depositRequired,
    stock: physical ? stockOnHand(db, p.code, today) : 0, low: isLowStock(db, p, today),
    pub: !!p.public, minQty: p.minQty, kit: !!(p.kit && p.kit.length), component: !!p.component,
    supplier: p.supplierId ? db.supplierById.get(p.supplierId).name : 'Internal',
  };
});
const prodLabel = (db, code) => `${code} ${db.productByCode.get(code).description}`;
export const variationRows = (db = DB) => db.products.flatMap((p) => (p.variants || []).map((v) => ({ code: p.code, id: v.id, product: prodLabel(db, p.code), variant: v.label })));
export const kitRows = (db = DB) => db.products.filter((p) => p.kit && p.kit.length)
  .flatMap((p) => p.kit.map((k) => ({ code: p.code, kit: p.description, product: prodLabel(db, k.productCode) })))
  .map((r, i) => ({ id: `KIT-${String(i + 1).padStart(3, '0')}`, ...r }));
/** Pricing grid and Sage item sync. Labour cost isn't in the data model (labour is sold as SV- service lines). */
export const priceUpdateRows = (db = DB) => db.products.map((p) => ({
  type: p.type, supplier: p.supplierId ? db.supplierById.get(p.supplierId).name : 'Internal', code: p.code, desc: p.description,
  priceEx: p.price / 100, unit: p.unit, cost: p.cost / 100, labour: null, gp: pct(p.price - p.cost, p.price),
}));
export const productSyncRows = (db = DB) => db.products.map((p) => ({
  code: p.code, desc: p.description, sageLink: p.sage && p.sage.status === 'Synced' ? p.sage.item : '—', priceEx: p.price / 100, unitPer: p.unit,
  unitCost: p.cost / 100, labourCost: null, status: p.sage ? p.sage.status : 'Pending',
}));

// ---------- projects ----------
/**
 * Project tab for a job: Current = booked and in delivery (the dashboard's Current Projects);
 * Pending = won and awaiting a booking; Closed = work completed; Deleted = cancelled.
 * Jobs still in the sales pipeline, or lost, aren't projects.
 */
export const projectTab = (db, job, today = TODAY) => ({
  scheduled: 'Current', accepted: 'Pending', completed: 'Closed', invoiced: 'Closed', paid: 'Closed', cancelled: 'Deleted',
}[jobStage(db, job, today)] || null);
export const projectRows = (db = DB, today = TODAY) => db.jobs.filter((j) => projectTab(db, j, today))
  .sort((a, b) => b.seq - a.seq)
  .map((j) => ({
    seq: j.seq, id: jobRef(db, j), customer: customerName(db, j), desc: j.title,
    foreman: j.schedule ? shortName(staffName(db, j.schedule.foremanId)) : null,
    start: j.schedule ? fmtDay(j.schedule.start) : '—', end: j.schedule ? fmtDay(scheduledEnd(j)) : '—',
    progress: currentProgress(j, today), status: projectTab(db, j, today), area: siteArea(j),
  }));
const bookingStatus = (db, j, today) => { const d = deliveryStatus(db, j, today); return d === 'Final QC' ? 'In Progress' : d; };
/** Bookings: every job booked on site that isn't closed off yet (in delivery or completed, not invoiced). */
export const bookingRows = (db = DB, today = TODAY) => db.jobs
  .filter((j) => j.schedule && ['scheduled', 'completed'].includes(jobStage(db, j, today)))
  .sort((a, b) => (a.schedule.start < b.schedule.start ? 1 : a.schedule.start > b.schedule.start ? -1 : b.seq - a.seq))
  .map((j) => ({
    seq: j.seq, id: jobRef(db, j), no: jobRef(db, j), customer: customerName(db, j), start: fmtDay(j.schedule.start), days: j.schedule.days,
    foreman: shortName(staffName(db, j.schedule.foremanId)), foremanFull: staffName(db, j.schedule.foremanId),
    address: siteAddress(j), area: siteArea(j), desc: j.title, rep: staffName(db, j.repId),
    status: bookingStatus(db, j, today), complete: currentProgress(j, today),
    // TODO(data): bookings have no Sage import record, so the import status is unknown.
    sage: '—',
  }));
const CAL_COLOURS = ['#0EA5E9', '#10B981', '#8B5CF6', '#F59E0B', '#EF4444'];
/** Calendar for today's month: { title: 'May 2026', offset (Mon-based weekday of the 1st), days, events: { day: [{ c, color }] } }. */
export const bookingCalendar = (db = DB, today = TODAY) => {
  const m = namedPeriod('month', { today }), first = new Date(m.from + 'T00:00:00Z');
  const events = {};
  db.jobs.filter((j) => j.schedule && inPeriod(j.schedule.start, m) && !(j.exit && j.exit.on <= today))
    .sort((a, b) => (a.schedule.start < b.schedule.start ? -1 : 1))
    .forEach((j, i) => { const d = +j.schedule.start.slice(8, 10); (events[d] = events[d] || []).push({ c: `${customerName(db, j)} · ${siteArea(j)}`, color: CAL_COLOURS[i % CAL_COLOURS.length] }); });
  return { title: `${MON[+m.from.slice(5, 7) - 1]} ${m.from.slice(0, 4)}`, offset: (first.getUTCDay() + 6) % 7, days: +m.to.slice(8, 10), events };
};

// ---------- stock control ----------
const storeName = (db, id) => db.storeById.get(id).name;
const shortItem = (db, code) => `${code} ${db.productByCode.get(code).description}`;
const MOVE_LABEL = { Receive: 'Receive', Dispatch: 'Dispatch', Transfer: 'Transfer', Return: 'Return', Adjust: 'Stock Take', Opening: 'Stock Take', Sell: 'Sell' };
const movesToDate = (db, today) => db.stockMovements.filter((m) => m.at.slice(0, 10) <= today);
const byDoc = (moves) => { const m = new Map(); for (const x of moves) { if (!m.has(x.docRef)) m.set(x.docRef, []); m.get(x.docRef).push(x); } return [...m.values()]; };
const newestFirst = (a, b) => (a[0].at < b[0].at ? 1 : a[0].at > b[0].at ? -1 : (a[0].docRef < b[0].docRef ? 1 : -1));
const poTotal = (po) => sum(po.lines, (l) => l.qty * l.unitCost);

export const supplierRows = (db = DB) => db.suppliers.map((s) => ({
  code: s.id, name: s.name, contact: s.contactName, email: s.email, phone: s.phone, terms: s.termsDays ? `${s.termsDays} days` : 'COD',
  // TODO(data): supplier payments aren't modelled, so the amount owed to a supplier is unknown (shown as —).
  balance: 0, status: s.active ? 'Active' : 'Dormant',
}));
export const purchaseOrderRows = (db = DB, today = TODAY) => db.purchaseOrders.filter((p) => p.orderedOn <= today)
  .sort((a, b) => (a.id < b.id ? 1 : -1))
  .map((p) => ({ po: p.id, supplier: db.supplierById.get(p.supplierId).name, date: fmtDay(p.orderedOn), store: storeName(db, p.storeId), items: p.lines.length, total: rands(poTotal(p)), status: p.status }));
export const warehouseRows = (db = DB) => db.stores.map((s) => ({
  code: s.id, name: s.name, type: s.kind, address: `${s.street}, ${s.city}`, manager: staffName(db, s.managerId), bays: s.bays.length,
  // Store capacity: the average fill of its bays (a store with no bays shows 0%).
  capacity: `${s.bays.length ? Math.round(sum(s.bays, (b) => b.capacityPct) / s.bays.length) : 0}%`,
}));
export const bayRows = (db = DB, today = TODAY) => db.stores.flatMap((s) => s.bays.map((b) => ({
  bay: b.code, store: s.name, category: b.category,
  items: db.products.filter((p) => p.type === 'Physical' && (b.category === 'Mixed' || p.category === b.category) && stockOnHand(db, p.code, today, s.id) > 0).length,
  cap: `${b.capacityPct}%`,
})));
export const movementRows = (db = DB, today = TODAY) => movesToDate(db, today)
  .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : (a.id < b.id ? 1 : -1)))
  .map((m) => ({ code: m.productCode, seq: m.seq, date: fmtDay(m.at.slice(0, 10)), ref: m.id, doc: m.docRef, type: MOVE_LABEL[m.kind] || m.kind, item: shortItem(db, m.productCode), qty: (m.qty > 0 ? '+' : '') + m.qty, store: storeName(db, m.storeId), staff: shortName(staffName(db, m.staffId)) }));
export const receiveRows = (db = DB, today = TODAY) => byDoc(movesToDate(db, today).filter((m) => m.kind === 'Receive')).sort(newestFirst).map((g) => {
  const po = db.purchaseOrders.find((p) => p.id === g[0].poId);
  return { date: fmtDay(g[0].at.slice(0, 10)), ref: g[0].docRef, po: g[0].poId || '—', supplier: po ? db.supplierById.get(po.supplierId).name : '—', items: g.length, status: po ? po.status : 'Received', store: storeName(db, g[0].storeId) };
});
export const transferRows = (db = DB, today = TODAY) => byDoc(movesToDate(db, today).filter((m) => m.kind === 'Transfer')).sort(newestFirst).map((g) => {
  const out = g.filter((m) => m.qty < 0), inn = g.filter((m) => m.qty > 0);
  return { date: fmtDay(g[0].at.slice(0, 10)), ref: g[0].docRef, from: out[0] ? storeName(db, out[0].storeId) : '—', to: inn[0] ? storeName(db, inn[0].storeId) : '—', items: out.length, status: inn.length ? 'Completed' : 'In Transit', staff: shortName(staffName(db, g[0].staffId)) };
});
const jobLabel = (db, seq) => { const j = db.jobBySeq.get(seq); return `${jobRef(db, j)} ${customerName(db, j)}`; };
export const dispatchRows = (db = DB, today = TODAY) => byDoc(movesToDate(db, today).filter((m) => m.kind === 'Dispatch')).sort(newestFirst).map((g) => ({
  date: fmtDay(g[0].at.slice(0, 10)), ref: g[0].docRef, seq: g[0].seq,
  desc: g.map((m) => `${-m.qty} × ${m.productCode}`).join(', '), store: storeName(db, g[0].storeId), project: jobLabel(db, g[0].seq), staff: shortName(staffName(db, g[0].staffId)),
}));
export const sellRows = (db = DB, today = TODAY) => byDoc(movesToDate(db, today).filter((m) => m.kind === 'Sell')).sort(newestFirst).map((g) => ({
  date: fmtDay(g[0].at.slice(0, 10)), ref: g[0].docRef, customer: g[0].customerId ? db.customerById.get(g[0].customerId).name : 'Walk-in — Cash', items: g.length,
  total: rands(sum(g, (m) => -m.qty * priceOn(db.productByCode.get(m.productCode), m.at.slice(0, 10)).price)), store: storeName(db, g[0].storeId), staff: shortName(staffName(db, g[0].staffId)),
}));
export const returnRows = (db = DB, today = TODAY) => movesToDate(db, today).filter((m) => m.kind === 'Return')
  .sort((a, b) => (a.at < b.at ? 1 : -1))
  .map((m) => ({ date: fmtDay(m.at.slice(0, 10)), ref: m.docRef, source: m.seq ? jobLabel(db, m.seq) : '—', item: `${shortItem(db, m.productCode)} × ${m.qty}`, reason: m.reason || '—', store: storeName(db, m.storeId), staff: shortName(staffName(db, m.staffId)) }));
export const stockTakeRows = (db = DB, today = TODAY) => byDoc(movesToDate(db, today).filter((m) => m.kind === 'Opening' || m.kind === 'Adjust')).sort(newestFirst).map((g) => ({
  date: fmtDay(g[0].at.slice(0, 10)), ref: g[0].docRef, store: storeName(db, g[0].storeId), items: g.length,
  // Variance: the adjustments a count made. An opening count sets balances, so it has none.
  variance: sum(g.filter((m) => m.kind === 'Adjust'), (m) => m.qty), status: 'Completed', staff: shortName(staffName(db, g[0].staffId)),
}));
/** Stock dashboard figures. Stock value at cost. */
export const stockDashboard = (db = DB, today = TODAY) => {
  const monthStart = addDays(today.slice(0, 8) + '01', -1);
  const value = stockValue(db, today), was = stockValue(db, monthStart);
  const open = db.purchaseOrders.filter((p) => p.orderedOn <= today && (p.status === 'Open' || p.status === 'Partial'));
  return {
    skus: db.products.filter((p) => p.type === 'Physical' && p.current).length,
    value: formatMoney(value, { compact: true }), valueDelta: pctDelta(value, was),
    low: lowStock(db, today).map((p) => ({ code: p.code, desc: p.description, current: stockOnHand(db, p.code, today), min: p.reorderLevel })),
    openPOs: open.length, openPOValue: rands(sum(open, poTotal)),
  };
};

// ---------- staff and users ----------
const hasLeft = (s, today) => !!(s.leftOn && s.leftOn <= today);
export const staffRows = (db = DB, today = TODAY) => db.staff.filter((s) => !hasLeft(s, today)).map((s) => ({
  id: s.id, name: s.name, jobTitle: s.jobTitle, type: s.employment, dept: s.dept, joined: fmtDay(s.joinedOn), phone: s.phone, email: s.email, status: 'Active',
}));
/** Staff who have left. The model records that they left, not whether the record was deleted, so all show Inactive. */
export const staffLeftRows = (db = DB, today = TODAY) => db.staff.filter((s) => hasLeft(s, today)).map((s) => ({
  id: s.id, name: s.name, role: s.jobTitle, dept: s.dept, joined: fmtDay(s.joinedOn), exit: fmtDay(s.leftOn), reason: s.exitReason || '—', status: 'Inactive',
}));
const fileSize = (kb) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
export const staffFileRows = (db = DB, today = TODAY) => db.staffFiles.filter((f) => f.uploadedOn <= today)
  .sort((a, b) => (a.id < b.id ? 1 : -1))
  .map((f) => ({ id: f.id, employee: staffName(db, f.staffId), type: f.kind, name: f.name, size: fileSize(f.sizeKb), uploaded: fmtDay(f.uploadedOn) }));
export const projectRateRows = (db = DB) => db.projectRates.map((r) => ({
  id: r.id, role: r.role, type: r.basis, baseRate: r.baseRate / 100, otRate: r.otRate / 100, perDiem: r.perDiem / 100, mileage: r.mileage / 100, effective: fmtDay(r.effectiveOn),
}));
const loginLabel = (at, today) => {
  if (!at) return 'Last login: never';
  const n = daysBetween(at.slice(0, 10), today);
  return n <= 0 ? `Today at ${at.slice(11, 16)}` : n === 1 ? `Yesterday at ${at.slice(11, 16)}` : ago(at, today);
};
/** User accounts. Access "Finance" uses the existing neutral badge (ASSUMPTIONS.md 8). */
export const userRows = (db = DB, today = TODAY) => db.users.map((u) => {
  const s = db.staffById.get(u.staffId), [fn, ...ln] = s.name.split(' ');
  return { fn, ln: ln.join(' '), username: u.username, email: s.email, appRole: roleOfUser(db, u), jobTitle: s.jobTitle, login: loginLabel(u.lastLoginAt, today), active: !!u.active, inspect: !!(u.permissions && u.permissions.inspect) };
});

// ---------- quotes (Sell › Quotes) ----------
/**
 * One row per quote, newest first. The row shows the version that counts (the accepted one,
 * else the latest issued, else the draft). Status is that version's status; a quote on a
 * job that was lost or cancelled is Declined in the data. Value in cents, ex VAT.
 */
export const quoteRows = (db = DB, today = TODAY) => db.quotes
  .filter((q) => enquiryOf(db, db.jobBySeq.get(q.seq)).receivedAt.slice(0, 10) <= today)
  .map((q) => {
    const j = db.jobBySeq.get(q.seq);
    const v = countingVersion(q, today) || q.versions.slice(-1)[0];
    const status = versionStatus(q, v, today);
    const issued = q.versions.filter((x) => x.issuedOn && x.issuedOn <= today);
    return {
      seq: q.seq, ref: quoteNo(q.seq), version: `v${v.v}`, versions: Math.max(issued.length, 1),
      job: jobRef(db, j), title: j.title, customer: customerName(db, j), rep: staffName(db, j.repId),
      value: versionValue(db, v), status, issuedOn: v.issuedOn, issued: fmtDay(v.issuedOn),
      expiresOn: v.validUntil, expires: fmtDay(v.validUntil),
      daysLeft: status === 'Sent' ? daysBetween(today, v.validUntil) : null,
    };
  })
  .sort((a, b) => ((b.issuedOn || '9') < (a.issuedOn || '9') ? -1 : (b.issuedOn || '9') > (a.issuedOn || '9') ? 1 : b.seq - a.seq));
export const QUOTE_TABS = {
  open: (r) => r.status === 'Sent' || r.status === 'Draft',
  accepted: (r) => r.status === 'Accepted',
  declined: (r) => r.status === 'Declined',
  expired: (r) => r.status === 'Expired',
  all: () => true,
};

// ---------- my tasks (Home › My tasks, and the header bell) ----------
export const TASK_DAYS = 7;
/**
 * Everything that needs someone to act, grouped by type, each row pointing at its record.
 * { key, label, short (tab label), icon, rows: [{ id, ref, title, sub, when, route, select? }] }
 * route is where the row opens; select = { kind, id } for screens that show a picked record.
 */
export const myTasks = (db = DB, today = TODAY) => {
  const soon = addDays(today, TASK_DAYS), weekAgo = addDays(today, -TASK_DAYS);
  const jobRow = (j, sub, when) => ({ id: jobRef(db, j), ref: jobRef(db, j), title: `${customerName(db, j)} — ${j.title}`, sub, when, route: jobRoute(j.seq, null, db) });
  const live = db.jobs.filter((j) => enquiryOf(db, j).receivedAt.slice(0, 10) <= today);

  // Open enquiries whose latest activity (any timeline event) is more than 7 days old.
  const followUp = live.filter((j) => isOpenEnquiry(db, j, today)).map((j) => ({ j, last: jobTimeline(db, j, today)[0].at.slice(0, 10) }))
    .filter((x) => x.last < weekAgo).sort((a, b) => (a.last < b.last ? -1 : 1))
    .map(({ j, last }) => jobRow(j, `No activity for ${daysBetween(last, today)} days`, `Last activity ${fmtDay(last)}`));
  // Quotes out with the customer that expire in the next 7 days (today included).
  const expiring = quoteRows(db, today).filter((r) => r.status === 'Sent' && r.expiresOn >= today && r.expiresOn <= soon)
    .sort((a, b) => (a.expiresOn < b.expiresOn ? -1 : 1))
    .map((r) => ({ ...jobRow(db.jobBySeq.get(r.seq), `${r.ref} ${r.version} · ${formatMoney(r.value)}`, r.daysLeft === 0 ? 'Expires today' : `Expires ${fmtDay(r.expiresOn)}`), id: r.ref, ref: r.ref }));
  // Inspection reports still in draft.
  const drafts = db.inspections.filter((i) => i.status === 'Draft' && i.scheduledOn <= today).sort((a, b) => (a.scheduledOn < b.scheduledOn ? -1 : 1)).map((i) => {
    const j = db.jobBySeq.get(i.seq), ref = `IR-${String(i.seq).padStart(4, '0')}-${i.n}`;
    return { id: ref, ref, title: `${customerName(db, j)} — ${j.title}`, sub: `Inspector ${staffName(db, i.inspectorId)}`, when: `Inspection ${fmtDay(i.scheduledOn)}`, route: 'inspection-view', select: { kind: 'inspection', id: ref } };
  });
  // Completed without the customer's sign-off (ASSUMPTIONS 10c).
  const signOff = live.filter((j) => awaitingSignOff(j, today) && !['lost', 'cancelled'].includes(jobStage(db, j, today)))
    .map((j) => jobRow(j, `QC by ${staffName(db, j.completion.qcById)}`, `Completed ${fmtDay(j.completion.on)}`));
  // Completed work with no final invoice yet, and only once the customer has signed off:
  // a job awaiting sign-off is in the sign-off group only.
  const toInvoice = live.filter((j) => jobStage(db, j, today) === 'completed' && !awaitingSignOff(j, today))
    .map((j) => jobRow(j, `Quote value ${formatMoney(jobValue(db, j, today))}`, `Completed ${fmtDay(j.completion.on)}`));
  const invRow = (i, sub, when) => { const j = db.jobBySeq.get(i.seq); return { id: i.no, ref: i.no, title: `${customerName(db, j)} — ${j.title}`, sub, when, route: `invoices/${i.no}` }; };
  // Overdue invoices, most overdue first.
  const overdueRows = overdueInvoices(db, today).sort((a, b) => (a.dueOn < b.dueOn ? -1 : 1))
    .map((i) => invRow(i, `${formatMoney(invoiceBalance(db, i, today))} due`, `${daysBetween(i.dueOn, today)} days overdue`));
  // Invoices the accounting system rejected.
  const syncErrors = db.invoices.filter((i) => i.issuedOn <= today && i.sage && i.sage.status === 'Error')
    .map((i) => invRow(i, i.sage.error || 'Sync failed', `Issued ${fmtDay(i.issuedOn)}`));

  return [
    { key: 'follow-up', label: 'Enquiries with no follow-up in 7 days', short: 'No follow-up', icon: 'phone', rows: followUp },
    { key: 'expiring', label: 'Quotes expiring within 7 days', short: 'Expiring', icon: 'clock', rows: expiring },
    { key: 'inspections', label: 'Inspections in draft', short: 'Draft inspections', icon: 'clipboard-list', rows: drafts },
    { key: 'sign-off', label: 'Completed jobs awaiting sign-off', short: 'Awaiting sign-off', icon: 'check-circle', rows: signOff },
    { key: 'to-invoice', label: 'Jobs ready to invoice', short: 'To invoice', icon: 'file-text', rows: toInvoice },
    { key: 'overdue', label: 'Overdue invoices', short: 'Overdue', icon: 'alert-triangle', rows: overdueRows },
    { key: 'sync-errors', label: 'Accounting sync errors', short: 'Sync errors', icon: 'refresh', rows: syncErrors },
  ];
};
export const taskCount = (db = DB, today = TODAY) => myTasks(db, today).reduce((s, g) => s + g.rows.length, 0);

// ---------- invoices: accounting sync status ----------
/** Sync state per invoice number: Synced | Pending | Error | null (never sent). */
export const invoiceSync = (db = DB, today = TODAY) => new Map(db.invoices.filter((i) => i.issuedOn <= today)
  .map((i) => [i.no, i.sage ? { status: i.sage.status, ref: i.sage.ref || null, error: i.sage.error || null, synced: i.sage.status === 'Synced' ? syncedLabel(i.sage.syncedAt, today) : null } : null]));
export const syncIssueCounts = (db = DB, today = TODAY) => {
  const s = [...invoiceSync(db, today).values()].filter(Boolean);
  return { errors: s.filter((x) => x.status === 'Error').length, pending: s.filter((x) => x.status === 'Pending').length, synced: s.filter((x) => x.status === 'Synced').length, total: s.length };
};

// ---------- settings › company ----------
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const companyRows = (db = DB) => db.companies.map((c) => ({
  id: c.id, name: c.name, prefix: c.jobPrefix, accounting: c.accounting, vat: `${c.vatRatePct}%`, deposit: `${c.depositPct}%`, fyStart: MONTH_NAMES[c.fyStartMonth - 1],
  customers: db.customers.filter((x) => x.companyId === c.id).length, jobs: db.jobs.filter((x) => x.companyId === c.id).length,
}));
