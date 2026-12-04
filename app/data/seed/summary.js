// Prints the seed summary: counts per entity, per job stage, and the states the brief asks to see.
//   node app/data/seed/summary.js
import * as data from '../dataset.js';
import { TODAY, STAGES, EXITS } from '../config.js';
import { makeDb } from '../helpers/db.js';
import { jobStage, currentProgress } from '../helpers/jobs.js';
import { invoiceStatus, agingBucket, invoiceBalance, invoiceTotal, AGING_BUCKETS, receiptUnallocated } from '../helpers/invoices.js';
import { stockOnHand, isLowStock } from '../helpers/stock.js';
import { quoteStatus } from '../helpers/quotes.js';
import { addMonths, addYears, daysBetween, workdayEnd } from '../helpers/dates.js';
import { formatMoney } from '../money.js';
import { jobNo } from '../ids.js';

const db = makeDb(data);
const out = (s = '') => console.log(s);
out(`Seed summary as at ${TODAY}\n\nEntities`);
for (const [k, v] of Object.entries(data)) out(`  ${k.padEnd(16)} ${String(v.length).padStart(4)}`);

const stages = {}; for (const j of db.jobs) { const st = jobStage(db, j, TODAY); (stages[st] ||= []).push(j); }
out('\nJobs per stage');
for (const st of [...STAGES, ...EXITS]) out(`  ${st.padEnd(11)} ${String((stages[st] || []).length).padStart(3)}   ${(stages[st] || []).map((j) => jobNo(db.company, j.seq)).join(' ')}`);

out('\nWarranty claims (child jobs)');
for (const j of db.jobs.filter((x) => x.parentSeq)) out(`  ${jobNo(db.company, j.seq)} → parent ${jobNo(db.company, j.parentSeq)}, ${j.warrantyId}, stage ${jobStage(db, j, TODAY)}`);

out('\nExits');
for (const j of db.jobs.filter((x) => x.exit)) out(`  ${jobNo(db.company, j.seq)} ${j.exit.kind.padEnd(9)} ${j.exit.on}  ${j.exit.reason}`);

out('\nUnpaid invoices by aging bucket (from due date)');
const open = db.invoices.filter((i) => invoiceBalance(db, i, TODAY) > 0);
for (const b of AGING_BUCKETS) { const l = open.filter((i) => agingBucket(i, TODAY) === b); out(`  ${b.padEnd(11)} ${l.map((i) => `${i.no} ${invoiceStatus(db, i, TODAY)} ${formatMoney(invoiceBalance(db, i, TODAY))}`).join(' | ') || '—'}`); }
out('\nInvoice statuses');
const st = {}; for (const i of db.invoices) st[invoiceStatus(db, i, TODAY)] = (st[invoiceStatus(db, i, TODAY)] || 0) + 1; out('  ' + JSON.stringify(st));
out('\nPartial payment across two receipts');
for (const i of db.invoices) { const r = db.receipts.filter((x) => x.allocations.some((a) => a.invoice === i.no)); if (r.length > 1) out(`  ${i.no}: total ${formatMoney(invoiceTotal(db, i))}, receipts ${r.map((x) => x.id).join(' + ')}, balance ${formatMoney(invoiceBalance(db, i, TODAY))}`); }
out('Receipts paying several invoices: ' + db.receipts.filter((r) => r.allocations.length > 1).map((r) => `${r.id} → ${r.allocations.map((a) => a.invoice).join(', ')}`).join('; '));
out('Receipts with money unallocated: ' + db.receipts.filter((r) => receiptUnallocated(r) > 0).map((r) => `${r.id} ${formatMoney(receiptUnallocated(r))}`).join('; '));

out('\nSage sync');
const sync = {}; for (const i of db.invoices) sync[i.sage.status] = (sync[i.sage.status] || 0) + 1; out('  ' + JSON.stringify(sync));
for (const i of db.invoices.filter((x) => x.sage.status === 'Error')) out(`  Error on ${i.no}: ${i.sage.error}`);

out('\nQuote statuses: ' + JSON.stringify(db.quotes.reduce((m, q) => { const s = quoteStatus(q, TODAY); m[s] = (m[s] || 0) + 1; return m; }, {})));

out('\nStock on hand (low stock marked *)');
for (const p of db.products.filter((x) => x.type === 'Physical')) out(`  ${isLowStock(db, p, TODAY) ? '*' : ' '} ${p.code} ${String(stockOnHand(db, p.code, TODAY)).padStart(5)}  reorder ${p.reorderLevel}${p.current ? '' : '  (discontinued)'}${p.belowCost ? '  below cost: ' + p.belowCost.reason : ''}`);

out('\nWarranties');
for (const w of db.warranties) {
  const end = addYears(w.startOn, w.years);
  const next = addMonths(w.lastMaintenanceOn || w.startOn, w.maintenanceMonths);
  const status = end < TODAY ? 'Expired' : next < TODAY ? 'Overdue' : daysBetween(TODAY, next) <= 60 ? 'Due soon' : 'Up to date';
  out(`  ${w.id} ${w.product.padEnd(17)} ends ${end}  next maintenance ${next}  ${status}`);
}

out('\nDelivery (scheduled jobs)');
for (const j of (stages.scheduled || [])) out(`  ${jobNo(db.company, j.seq)} start ${j.schedule.start} end ${workdayEnd(j.schedule.start, j.schedule.days)} progress ${currentProgress(j, TODAY)}%`);

out('\nSales targets (sales = accepted quote value ex VAT)');
const monthEnd = (y, m) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
for (const t of db.salesTargets) {
  const { type, year, month, quarter } = t.period;
  const from = type === 'Monthly' ? `${year}-${String(month).padStart(2, '0')}-01` : type === 'Quarterly' ? `${year}-${String(quarter * 3 - 2).padStart(2, '0')}-01` : `${year}-01-01`;
  const to = type === 'Monthly' ? monthEnd(year, month) : type === 'Quarterly' ? monthEnd(year, quarter * 3) : `${year}-12-31`;
  const actual = db.quotes.reduce((s, q) => { const a = q.versions.find((v) => v.acceptedOn); const j = db.jobBySeq.get(q.seq);
    if (!a || a.acceptedOn < from || a.acceptedOn > to || a.acceptedOn > TODAY || (t.repId && j.repId !== t.repId)) return s;
    return s + a.lines.reduce((x, l) => x + Math.round(Math.round(((db.productByCode.get(l.productCode).priceHistory || []).find((h) => a.issuedOn >= h.from && a.issuedOn < h.until)?.price ?? db.productByCode.get(l.productCode).price) * (100 - l.discountPct) / 100) * l.qty), 0); }, 0);
  const status = t.draft ? 'Draft' : to < TODAY ? (actual >= t.salesTarget ? 'Achieved' : 'Missed') : from > TODAY ? 'Upcoming' : 'Active';
  out(`  ${t.id} ${db.staffById.get(t.repId).name.padEnd(14)} ${type.padEnd(9)} ${from}..${to}  target ${formatMoney(t.salesTarget).padStart(12)}  actual ${formatMoney(actual).padStart(12)}  ${status}`);
}
