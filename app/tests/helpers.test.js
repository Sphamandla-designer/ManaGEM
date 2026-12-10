// Unit tests for every derived value. Run: cd app && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, inv, job, enq } from './fixture.js';
import * as M from '../data/index.js';

const T = '2026-05-06';

// ---------------------------------------------------------------- money
test('VAT is rounded to the cent, half away from zero, once per invoice', () => {
  assert.equal(M.vatOn(1, 15), 0);        // 0.15c
  assert.equal(M.vatOn(3, 15), 0);        // 0.45c
  assert.equal(M.vatOn(4, 15), 1);        // 0.60c
  assert.equal(M.vatOn(10, 15), 2);       // 1.50c rounds up
  assert.equal(M.vatOn(12345, 15), 1852); // 1851.75c
  assert.equal(M.vatOn(99999, 15), 15000); // 14999.85c
  assert.equal(M.vatOn(-10, 15), -2);
  assert.throws(() => M.vatOn(10.5, 15));
  // Three lines of 3c: per-line VAT would be 0+0+0, per-invoice VAT on 9c is 1.35c -> 1c.
  const db = fixture();
  const i = { ...inv('INV-1', 1, T, T, 0), lines: [{ amount: 3 }, { amount: 3 }, { amount: 3 }] };
  assert.equal(M.invoiceNet(i), 9);
  assert.equal(M.invoiceVat(db, i), 1);
  assert.equal(M.invoiceTotal(db, i), 10);
});

test('formatMoney is the one currency format', () => {
  const sp = (x) => x.replace(/\u00A0/g, ' '); // amounts use non-breaking spaces
  assert.equal(sp(M.formatMoney(4250000)), 'R 42 500');
  assert.equal(sp(M.formatMoney(4250050, { cents: true })), 'R 42 500.50');
  assert.equal(sp(M.formatMoney(5, { cents: true })), 'R 0.05');
  assert.equal(sp(M.formatMoney(-123456)), '-R 1 235');
  assert.equal(sp(M.formatMoney(152300000, { compact: true })), 'R 1.5M');
  assert.equal(sp(M.formatMoney(53500000, { compact: true })), 'R 535K');
  assert.equal(sp(M.formatMoney(0)), 'R 0');
});

// ---------------------------------------------------------------- invoices, aging
test('aging buckets are counted from the due date, at each boundary', () => {
  const due = (late) => ({ dueOn: M.addDays(T, -late) });
  assert.equal(M.agingBucket(due(-5), T), 'Current');
  assert.equal(M.agingBucket(due(0), T), 'Current');   // due today
  assert.equal(M.agingBucket(due(1), T), '1-30 days');
  assert.equal(M.agingBucket(due(30), T), '1-30 days');
  assert.equal(M.agingBucket(due(31), T), '31-60 days');
  assert.equal(M.agingBucket(due(60), T), '31-60 days');
  assert.equal(M.agingBucket(due(61), T), '61-90 days');
  assert.equal(M.agingBucket(due(90), T), '61-90 days');
  assert.equal(M.agingBucket(due(91), T), '90+ days');
});

test('a receipt split across two invoices pays each by its allocation', () => {
  const db = fixture({
    jobs: [job(1), job(2)],
    invoices: [inv('INV-0001-01', 1, '2026-04-01', '2026-05-01', 10000), inv('INV-0002-01', 2, '2026-04-01', '2026-05-01', 20000)],
    receipts: [{ id: 'R1', customerId: 'C-1', receivedOn: '2026-04-20', amount: 20000, allocations: [{ invoice: 'INV-0001-01', amount: 11500 }, { invoice: 'INV-0002-01', amount: 8500 }] }],
  });
  const [a, b] = db.invoices;
  assert.equal(M.invoiceTotal(db, a), 11500);
  assert.equal(M.invoiceBalance(db, a, T), 0);
  assert.equal(M.invoiceStatus(db, a, T), 'Paid');
  assert.equal(M.invoiceBalance(db, b, T), 23000 - 8500);
  assert.equal(M.invoiceStatus(db, b, T), 'Overdue');
  assert.equal(M.receiptUnallocated(db.receipts[0]), 0);
  assert.equal(M.outstanding(db, T), 14500);
  assert.equal(M.overdue(db, T), 14500);
  // Before the receipt both were unpaid.
  assert.equal(M.invoiceBalance(db, a, '2026-04-19'), 11500);
});

test('invoice status: partial, unpaid, overdue, paid', () => {
  const db = fixture({
    jobs: [job(1)],
    invoices: [inv('A', 1, '2026-05-01', '2026-05-31', 10000), inv('B', 1, '2026-05-01', '2026-05-31', 10000), inv('C', 1, '2026-03-01', '2026-03-31', 10000)],
    receipts: [{ id: 'R', customerId: 'C-1', receivedOn: '2026-05-02', amount: 5000, allocations: [{ invoice: 'A', amount: 5000 }] }],
  });
  assert.equal(M.invoiceStatus(db, db.invoices[0], T), 'Partial');
  assert.equal(M.invoiceStatus(db, db.invoices[1], T), 'Unpaid');
  assert.equal(M.invoiceStatus(db, db.invoices[2], T), 'Overdue');
  assert.deepEqual(M.agingTotals(db, T), { Current: 6500 + 11500, '1-30 days': 0, '31-60 days': 11500, '61-90 days': 0, '90+ days': 0 });
});

// ---------------------------------------------------------------- periods
test('periods: week runs Monday to Sunday', () => {
  assert.deepEqual(M.period('week', { today: '2026-05-06' }), { from: '2026-05-04', to: '2026-05-10', label: 'This week' });
  assert.equal(M.period('week', { today: '2026-05-10' }).from, '2026-05-04'); // Sunday
  assert.equal(M.period('week', { today: '2026-05-11' }).from, '2026-05-11'); // Monday
  assert.equal(M.period('week', { today: '2026-01-01' }).from, '2025-12-29'); // across a year
});

test('periods: month and quarter boundaries', () => {
  assert.deepEqual(M.period('month', { today: '2026-01-31' }), { from: '2026-01-01', to: '2026-01-31', label: 'This month' });
  assert.equal(M.period('month', { today: '2026-02-01' }).to, '2026-02-28');
  assert.equal(M.period('month', { today: '2028-02-10' }).to, '2028-02-29'); // leap year
  assert.deepEqual([M.period('quarter', { today: '2026-03-31' }).from, M.period('quarter', { today: '2026-03-31' }).to], ['2026-01-01', '2026-03-31']);
  assert.deepEqual([M.period('quarter', { today: '2026-04-01' }).from, M.period('quarter', { today: '2026-04-01' }).to], ['2026-04-01', '2026-06-30']);
  assert.equal(M.period('quarter', { today: '2026-12-31' }).from, '2026-10-01');
  assert.deepEqual(M.period('year', { today: T }), { from: '2026-01-01', to: '2026-12-31', label: 'This year' });
  assert.ok(M.inPeriod('2026-03-31', M.period('quarter', { today: '2026-03-01' })));
  assert.ok(!M.inPeriod('2026-04-01', M.period('quarter', { today: '2026-03-01' })));
});

test('periods follow the financial year start', () => {
  const o = { today: '2026-02-15', fyStartMonth: 3 };
  assert.deepEqual([M.period('year', o).from, M.period('year', o).to], ['2025-03-01', '2026-02-28']);
  assert.deepEqual([M.period('quarter', o).from, M.period('quarter', o).to], ['2025-12-01', '2026-02-28']);
  assert.equal(M.period('year', { today: '2026-03-01', fyStartMonth: 3 }).from, '2026-03-01');
  assert.deepEqual(M.targetRange({ type: 'Quarterly', year: 2026, quarter: 1 }, 3), { from: '2025-03-01', to: '2025-05-31' });
  assert.deepEqual(M.targetRange({ type: 'Monthly', year: 2026, month: 2 }), { from: '2026-02-01', to: '2026-02-28' });
});

test('last 12 months ends with the current month', () => {
  const m = M.last12Months(T);
  assert.equal(m.length, 12);
  assert.deepEqual([m[0].from, m[11].to, m[11].label], ['2025-06-01', '2026-05-31', 'May']);
});

// ---------------------------------------------------------------- jobs and stages
const stageDb = () => {
  const P = { code: 'X', type: 'Labour', price: 10000, cost: 5000, priceHistory: [] };
  const q = (seq, o) => ({ seq, templateId: 'QT', versions: [{ v: 1, issuedOn: '2026-04-01', validUntil: '2026-05-01', lines: [{ productCode: 'X', qty: 10, discountPct: 0 }], ...o }] });
  const jobs = [
    job(1), job(2), job(3), job(4), job(5, { schedule: { start: '2026-05-04', days: 5, foremanId: 'F' } }),
    job(6, { schedule: { start: '2026-04-01', days: 5, foremanId: 'F' }, completion: { on: '2026-04-08', qcById: 'Q', customerSignOff: false } }),
    job(7, { schedule: { start: '2026-03-01', days: 5, foremanId: 'F' }, completion: { on: '2026-03-08', qcById: 'Q', customerSignOff: true } }),
    job(8, { schedule: { start: '2026-03-01', days: 5, foremanId: 'F' }, completion: { on: '2026-03-08', qcById: 'Q', customerSignOff: true } }),
    job(9, { exit: { kind: 'lost', on: '2026-04-20', reason: 'Price' } }), job(10, { exit: { kind: 'cancelled', on: '2026-04-21', reason: 'Budget' } }),
  ];
  return fixture({
    products: [P], jobs, enquiries: jobs.map((j) => enq(j.seq, '2026-03-01T09:00')),
    inspections: [{ seq: 2, n: 1, scheduledOn: '2026-04-01', status: 'Draft' }],
    quotes: [q(3), q(4, { acceptedOn: '2026-04-05' }), q(5, { acceptedOn: '2026-04-05' }), q(6, { acceptedOn: '2026-03-05' }), q(7, { acceptedOn: '2026-02-05' }), q(8, { acceptedOn: '2026-02-05' }), q(9)],
    invoices: [inv('F7', 7, '2026-03-09', '2026-04-08', 100000), inv('F8', 8, '2026-03-09', '2026-04-08', 100000)],
    receipts: [{ id: 'R', customerId: 'C-1', receivedOn: '2026-04-01', amount: 115000, allocations: [{ invoice: 'F8', amount: 115000 }] }],
  });
};
test('job stage comes from the records', () => {
  const db = stageDb();
  const got = db.jobs.map((j) => M.jobStage(db, j, T));
  assert.deepEqual(got, ['enquiry', 'inspection', 'quote', 'accepted', 'scheduled', 'completed', 'invoiced', 'paid', 'lost', 'cancelled']);
  assert.equal(M.openEnquiryCount(db, T), 3);
  const by = M.jobsByStage(db, T);
  assert.equal(Object.values(by).reduce((s, l) => s + l.length, 0), 10);
  // Before the exit date the lost job was still a quote.
  assert.equal(M.jobStage(db, db.jobs[8], '2026-04-19'), 'quote');
});
test('completed without sign-off stays completed and is flagged', () => {
  const db = stageDb();
  assert.equal(M.jobStage(db, db.jobs[5], T), 'completed');
  assert.equal(M.awaitingSignOff(db.jobs[5], T), true);
  assert.equal(M.awaitingSignOff(db.jobs[6], T), false);
  assert.equal(M.awaitingSignOff(db.jobs[4], T), false);
});
test('progress is the latest dated update; delivery status from dates', () => {
  const j = job(1, { schedule: { start: '2026-05-04', days: 5, foremanId: 'F' }, progress: [{ on: '2026-05-04', pct: 10 }, { on: '2026-05-05', pct: 40 }, { on: '2026-05-07', pct: 60 }] });
  assert.equal(M.currentProgress(j, T), 40);
  assert.equal(M.startedOn(j, T), '2026-05-04');
  assert.equal(M.scheduledEnd(j), '2026-05-08');
  assert.equal(M.deliveryStatus(null, j, T), 'In Progress');
  assert.equal(M.deliveryStatus(null, j, '2026-05-11'), 'Delayed');
  assert.equal(M.deliveryStatus(null, { ...j, progress: [{ on: '2026-05-05', pct: 92 }] }, T), 'Final QC');
  assert.equal(M.deliveryStatus(null, { ...j, progress: [] }, T), 'Scheduled');
  assert.equal(M.currentProgress({ ...j, completion: { on: '2026-05-05' } }, T), 100);
  assert.equal(M.workdayEnd('2026-05-08', 2), '2026-05-11'); // Friday + 1 working day = Monday
});

// ---------------------------------------------------------------- sales
test('quote value, sales value and win rate (warranty claims excluded)', () => {
  const db = stageDb();
  const april = { from: '2026-04-01', to: '2026-04-30' };
  // quotes issued 1 April on jobs 3,4,5,9 (6,7,8 too) -> 7 quotes of R1 000
  assert.equal(M.quoteValue(db, april), 7 * 100000);
  assert.equal(M.salesValue(db, april), 2 * 100000);          // accepted 5 April: jobs 4, 5
  assert.equal(M.salesValue(db, { from: '2026-04-06', to: '2026-04-30' }), 0);
  assert.deepEqual(M.winRate(db, april), { won: 2, lost: 1, rate: 2 / 3 });
  db.jobs[3].parentSeq = 99; // a warranty claim no longer counts
  assert.deepEqual(M.winRate(db, april), { won: 1, lost: 1, rate: 0.5 });
  // Only the latest version in the period counts.
  const q = db.quoteBySeq.get(3); q.versions.push({ ...q.versions[0], v: 2, issuedOn: '2026-04-10', lines: [{ productCode: 'X', qty: 5, discountPct: 0 }] });
  assert.equal(M.quoteValue(db, april), 6 * 100000 + 50000);
});
test('quote line prices use the catalogue price on the issue day', () => {
  const p = { code: 'A', price: 1000, cost: 500, priceHistory: [{ from: '2025-01-01', until: '2026-03-12', price: 900, cost: 450 }] };
  assert.equal(M.priceOn(p, '2026-03-11').price, 900);
  assert.equal(M.priceOn(p, '2026-03-12').price, 1000);
  assert.equal(M.priceOn(p, '2024-12-31').price, 1000);
});

// ---------------------------------------------------------------- stock
test('stock on hand is the sum of movements, per store and as at a date', () => {
  const db = fixture({
    products: [{ code: 'A', type: 'Physical', current: true, reorderLevel: 10 }, { code: 'B', type: 'Physical', current: false, reorderLevel: 10 }],
    stockMovements: [
      { productCode: 'A', at: '2026-01-05T08:00', qty: 50, storeId: 'S1' }, { productCode: 'A', at: '2026-04-01T08:00', qty: -20, storeId: 'S1' },
      { productCode: 'A', at: '2026-04-01T08:00', qty: 20, storeId: 'S2' }, { productCode: 'A', at: '2026-05-07T08:00', qty: -5, storeId: 'S2' },
      { productCode: 'A', at: '2026-05-01T08:00', qty: -40, storeId: 'S2' }, { productCode: 'B', at: '2026-01-05T08:00', qty: 2, storeId: 'S1' },
    ],
  });
  assert.equal(M.stockOnHand(db, 'A', T), 10);
  assert.equal(M.stockOnHand(db, 'A', T, 'S1'), 30);
  assert.equal(M.stockOnHand(db, 'A', '2026-04-30'), 50);
  assert.deepEqual(M.lowStock(db, T).map((p) => p.code), ['A']); // at the reorder level; B is discontinued
});

// ---------------------------------------------------------------- warranties
test('warranty status, including exactly 60 days from today', () => {
  const w = (o) => ({ startOn: '2024-01-01', years: 5, maintenanceMonths: 12, lastMaintenanceOn: '2026-01-01', ...o });
  assert.equal(M.warrantyStatus(w(), T), 'ok');
  assert.equal(M.warrantyStatus(w({ lastMaintenanceOn: '2025-04-01' }), T), 'overdue');
  assert.equal(M.warrantyStatus(w({ lastMaintenanceOn: '2025-07-05' }), T), 'soon');           // next 2026-07-05: 60 days
  assert.equal(M.warrantyStatus(w({ lastMaintenanceOn: '2025-07-06' }), T), 'ok');             // next 2026-07-06: 61 days
  // Warranty ending exactly 60 days from today (5 July 2026): still active and due soon.
  const ending = w({ startOn: '2021-07-05', lastMaintenanceOn: '2026-02-01' });
  assert.equal(M.warrantyEnd(ending), '2026-07-05');
  assert.equal(M.warrantyStatus(ending, T), 'soon');
  assert.equal(M.warrantyStatus(w({ startOn: '2021-07-06', lastMaintenanceOn: '2026-02-01' }), T), 'ok'); // 61 days
  assert.equal(M.warrantyStatus(w({ startOn: '2021-05-06', lastMaintenanceOn: '2026-02-01' }), T), 'soon'); // ends today
  assert.equal(M.warrantyStatus(w({ startOn: '2021-05-05', lastMaintenanceOn: '2020-01-01' }), T), 'expired'); // ended yesterday; no maintenance status
});

// ---------------------------------------------------------------- targets
test('target progress, status, and quarters and years as sums of the months', () => {
  const db = stageDb();
  db.salesTargets.push(
    { id: 'M4', repId: 'EMP-1', period: { year: 2026, month: 4 }, salesTarget: 150000, quoteTarget: 10, draft: false },
    { id: 'M5', repId: 'EMP-1', period: { year: 2026, month: 5 }, salesTarget: 100000, quoteTarget: 20, draft: false },
    { id: 'M6', repId: 'EMP-1', period: { year: 2026, month: 6 }, salesTarget: 100000, quoteTarget: 30, draft: false },
    { id: 'M3', repId: 'EMP-1', period: { year: 2026, month: 3 }, salesTarget: 900000, quoteTarget: 40, draft: false },
    { id: 'D', repId: 'EMP-1', period: { year: 2026, month: 7 }, salesTarget: 1, quoteTarget: 0, draft: true },
  );
  const t = (id) => db.salesTargets.find((x) => x.id === id);
  assert.equal(M.targetStatus(db, t('M4'), T), 'Achieved');  // R2 000 accepted in April vs R1 500
  assert.equal(M.targetProgress(db, t('M4'), T), 133);
  assert.equal(M.targetStatus(db, t('M3'), T), 'Missed');
  assert.equal(M.targetStatus(db, t('M5'), T), 'Active');
  assert.equal(M.targetStatus(db, t('D'), T), 'Draft');
  const roll = M.targetRollups(db, T);
  const q2 = roll.find((r) => r.type === 'Quarterly' && r.quarter === 2);
  assert.equal(q2.salesTarget, 350000);                       // 150k + 100k + 100k
  assert.equal(q2.quoteTarget, 60);
  assert.deepEqual([q2.monthsSet, q2.monthsNeeded, q2.status], [3, 3, 'Active']);
  const q1 = roll.find((r) => r.type === 'Quarterly' && r.quarter === 1);
  assert.deepEqual([q1.salesTarget, q1.monthsSet, q1.status], [900000, 1, 'Missed']);
  const fy = roll.find((r) => r.type === 'Annual');
  assert.equal(fy.salesTarget, 1250000);                      // the draft July target is left out
  assert.equal(fy.monthsSet, 4);
  assert.equal(roll.length, 3);
  // A change to a month changes its quarter and year: nothing to keep in step.
  t('M5').salesTarget = 200000;
  assert.equal(M.targetRollups(db, T).find((r) => r.quarter === 2).salesTarget, 450000);
  // March–February financial year: March is Q1 of the year ending Feb 2027.
  assert.deepEqual(M.fiscalOf({ year: 2026, month: 3 }, 3), { quarter: 1, fyYear: 2027 });
  assert.deepEqual(M.fiscalOf({ year: 2026, month: 2 }, 3), { quarter: 4, fyYear: 2026 });
});

// ---------------------------------------------------------------- factory, the seeded data
test('factory counts', () => {
  const { db } = M;
  const c = M.factoryCounts(db, T);
  assert.equal(c.builds, db.builds.length);
  assert.equal(c.current + Object.entries(c.byStage).filter(([s]) => ['Ready', 'Dispatched'].includes(s)).reduce((a, [, n]) => a + n, 0), c.builds);
  for (const b of M.builtNotInvoiced(db, T)) assert.ok(['Ready', 'Dispatched'].includes(b.stage));
});
test('seeded data: every stage present and the seeding rules hold', () => {
  const { db } = M;
  const by = M.jobsByStage(db, T);
  for (const [s, l] of Object.entries(by)) assert.ok(l.length > 0, `no job in ${s}`);
  for (const i of db.invoices) assert.ok(!['lost', 'cancelled'].includes(M.jobStage(db, db.jobBySeq.get(i.seq), T)));
  assert.ok(M.lowStock(db, T).length > 0);
  const st = db.warranties.map((w) => M.warrantyStatus(w, T));
  assert.ok(st.includes('expired') && st.includes('soon'));
});
