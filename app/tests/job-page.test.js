// The job page (Phase 3, Step 1): tracker, actions, figures and the changes it can make.
//
//   cd app && node --test tests/job-page.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as V from '../data/views.js';
import * as dataset from '../data/dataset.js';
import { db, TODAY, STAGES, EXITS, jobRef, jobStage, stageDates, awaitingSignOff, makeDb } from '../data/index.js';
import { jobPage, jobTracker, jobActions } from '../data/job-page.js';
import { applyChange, checkChange, applyChanges } from '../data/changes.js';
import { ACTION_RULES, canRoute, ROLE_IDS, can } from '../data/permissions.js';
import { recordRoute, listForRecord, recordCrumbs } from '../src/routes.js';
import { searchAll } from '../data/search.js';

const JSX = readFileSync(new URL('../src/job-page.jsx', import.meta.url), 'utf8');
const live = db.jobs.filter((j) => db.enquiryBySeq.get(j.seq).receivedAt.slice(0, 10) <= TODAY);
const fresh = () => makeDb(structuredClone(Object.fromEntries(Object.entries(dataset))));

test('flags are sentence case, and a delay says how late against the planned end', () => {
  for (const j of db.jobs) for (const f of jobTracker(db, j, TODAY).flags) {
    const words = f.label.replace(/[A-Z]+-[\d-]+/g, '');   // document numbers aside
    assert.ok(/^[A-Z0-9]/.test(f.label) && !/[A-Z]{2,}/.test(words) && !/ [A-Z]/.test(words.replace(/\d{1,2} [A-Z][a-z]{2}/g, '')), f.label);
    if (f.id === 'delayed') assert.match(f.label, /^(\d+ days? late|On hold) \(planned end \d{1,2} [A-Z][a-z]{2}( \d{4})?\)$/);
  }
  assert.ok(db.jobs.some((j) => jobTracker(db, j, TODAY).flags.some((f) => f.id === 'delayed')));
});

test('one date format: 23 Mar this year, 23 Mar 2025 otherwise', () => {
  assert.equal(V.fmtDate('2026-03-23'), '23 Mar'); assert.equal(V.fmtDate('2025-03-23'), '23 Mar 2025');
  assert.equal(V.fmtDate('2026-05-01'), '1 May'); assert.equal(V.fmtDate(null), '—');
  assert.equal(V.fmtDay('2025-12-09'), '9 Dec 2025'); assert.equal(V.fmtDayShort('2026-12-09'), '9 Dec');
  assert.equal(V.fmtDateTime('2026-04-29T10:05'), '29 Apr, 10:05');
  // the screens use only these helpers (no hand-built dates)
  for (const f of ['job-page', 'record-pages']) {
    let src = ''; try { src = readFileSync(new URL(`../src/${f}.jsx`, import.meta.url), 'utf8'); } catch (e) { continue; }
    assert.ok(!/toLocaleDateString|\.slice\(2, 4\)/.test(src), f);
  }
});

test('overview: scope from the quote, key dates not on the tracker, outcome for lost jobs', () => {
  const p = jobPage(95);
  assert.ok(p.overview.scope.work.some((w) => w.unit === 'm²' && w.qty === 620));
  assert.ok(p.overview.scope.system.length > 0);
  assert.equal(p.overview.scope.from.no, 'Q-0095 v2');
  assert.deepEqual(p.overview.dates.map(([k]) => k), ['Planned start', 'Planned end']);
  const lost = jobPage(83);
  assert.equal(lost.overview.outcome.reason, 'Project shelved by the club committee');
  assert.equal(lost.overview.outcome.by, 'Johan Venter');
  for (const j of db.jobs) for (const [k] of jobPage(j.seq).overview.dates) assert.ok(['Planned start', 'Planned end', 'Quote expires', 'Warranty ends'].includes(k));
});

test('customer types: no organisation is a homeowner', () => {
  const ORG = /\b(\(Pty\)|Ltd|CC|Trust|Holdings|Group|Properties|Estates?|Yachts|Lodge|School|Club|Trading|Co|Body Corporate)\b/i;
  for (const c of db.customers) if (c.kind === 'homeowner') assert.ok(!ORG.test(c.name) && !ORG.test(c.legalName), c.legalName);
  assert.equal(db.customers.find((c) => c.id === 'C-1033').kind, 'business');
});

test('the stage tracker matches the stage helper for every job', () => {
  assert.equal(db.jobs.length, 60);
  for (const j of db.jobs) {
    const t = jobTracker(db, j, TODAY), st = jobStage(db, j, TODAY), d = stageDates(db, j, TODAY);
    assert.equal(t.stage, st, jobRef(db, j));
    for (const s of t.steps) assert.equal(s.on, d[s.id], `${jobRef(db, j)} ${s.id}`);
    if (EXITS.includes(st)) {
      // stages up to the last one reached, then the exit; nothing unreached after it
      const last = STAGES.filter((s) => d[s]).slice(-1)[0];
      assert.deepEqual(t.steps.map((s) => s.id), STAGES.slice(0, STAGES.indexOf(last) + 1), jobRef(db, j));
      assert.ok(t.steps.every((s) => s.reached || s.skipped), jobRef(db, j));
      assert.equal(t.steps.filter((s) => s.current).length, 0, jobRef(db, j));
      assert.equal(t.exit.kind, st); assert.equal(t.exit.on, d.exit); assert.ok(t.exit.reason, `${jobRef(db, j)} exit reason`);
    } else {
      assert.deepEqual(t.steps.map((s) => s.id), STAGES);
      assert.equal(t.exit, null);
      assert.deepEqual(t.steps.filter((s) => s.current).map((s) => s.id), [st], jobRef(db, j));
      // the current stage has been reached, and no stage after it has
      const i = STAGES.indexOf(st);
      assert.ok(t.steps[i].on, `${jobRef(db, j)} current stage has a date`);
      assert.ok(t.steps.slice(i + 1).every((s) => !s.on || s.id === 'scheduled' || s.id === 'inspection'), jobRef(db, j));
    }
    assert.equal(t.flags.some((f) => f.id === 'sign-off'), !EXITS.includes(st) && awaitingSignOff(j, TODAY));
  }
});

const TABLE = {
  enquiry: ['schedule-inspection', 'create-quote', 'mark-lost'],
  inspection: ['submit-report', 'create-quote'],
  quote: ['send-quote', 'new-version', 'mark-accepted', 'mark-lost'],
  accepted: ['deposit-invoice', 'book-job'],
  scheduled: ['log-progress', 'dispatch-stock', 'mark-complete'],
  invoiced: ['record-receipt', 'send-reminder'],
  lost: [], cancelled: [],
};
test('each stage offers exactly its actions, and no enabled action is a no-op', () => {
  const flows = new Set();
  for (const j of db.jobs) {
    const st = jobStage(db, j, TODAY), acts = jobActions(db, j, TODAY), ids = acts.map((a) => a.id);
    if (TABLE[st]) assert.deepEqual(ids, TABLE[st], jobRef(db, j));
    if (st === 'completed') assert.deepEqual(ids, awaitingSignOff(j, TODAY) ? ['record-sign-off', 'final-invoice'] : ['final-invoice']);
    if (st === 'paid') assert.ok(ids.length <= 1 && ids.every((x) => x === 'issue-warranty'));
    for (const a of acts) {
      assert.ok(ACTION_RULES[a.perm], `${a.id}: unknown permission ${a.perm}`);
      // Either it has a working flow, or it is disabled with a reason. Never both, never neither.
      assert.ok(!!a.flow !== !!a.disabled, `${jobRef(db, j)} ${a.id}`);
      if (a.flow) flows.add(a.flow);
    }
    // the final invoice is never offered before sign-off
    const fin = acts.find((a) => a.id === 'final-invoice');
    if (fin && awaitingSignOff(j, TODAY)) assert.match(fin.disabled, /sign-off/);
  }
  // every working flow has a form on the page, and that form makes a real change
  for (const f of flows) assert.ok(JSX.includes(`${f}: { ...base, op: '${f}'`), `no form for ${f}`);
  assert.deepEqual([...flows].sort(), ['complete', 'lost', 'progress', 'signOff']);
  // the page's other buttons: Add note makes a change; upload/download are disabled with a reason
  assert.ok(JSX.includes("MG.change({ op: 'note'"));
  assert.equal((JSX.match(/<button className="row-actions-btn" disabled/g) || []).length, 2);
});

test('every enabled flow changes the job (on a copy of the data)', () => {
  const d = fresh();
  const by = (st, extra = () => true) => d.jobs.find((j) => jobStage(d, j, TODAY) === st && extra(j));
  const q = by('quote'); applyChange(d, { op: 'lost', seq: q.seq, on: TODAY, byId: 'EMP-003', reason: 'Price too high' }, TODAY);
  assert.equal(jobStage(d, q, TODAY), 'lost');
  const s = by('scheduled', (j) => !j.onHold);
  applyChange(d, { op: 'progress', seq: s.seq, on: TODAY, byId: 'EMP-005', pct: 99, note: 'Nearly there' }, TODAY);
  assert.equal(jobPage(s.seq, d, TODAY).overview.delivery.pct, 99);
  applyChange(d, { op: 'complete', seq: s.seq, on: TODAY, byId: 'EMP-005' }, TODAY);
  assert.equal(jobStage(d, s, TODAY), 'completed'); assert.ok(awaitingSignOff(s, TODAY));
  assert.deepEqual(jobActions(d, s, TODAY).map((a) => a.id), ['record-sign-off', 'final-invoice']);
  applyChange(d, { op: 'signOff', seq: s.seq, on: TODAY, byId: 'EMP-005', signedBy: 'Jo Smith' }, TODAY);
  assert.deepEqual(jobActions(d, s, TODAY).map((a) => a.id), ['final-invoice']);
  // it leaves "awaiting sign-off" and joins "to invoice" in My tasks
  const tasks = Object.fromEntries(V.myTasks(d, TODAY).map((g) => [g.key, g.rows.map((r) => r.ref)]));
  assert.ok(tasks['to-invoice'].includes(jobRef(d, s)) && !tasks['sign-off'].includes(jobRef(d, s)));
  applyChange(d, { op: 'note', seq: s.seq, at: `${TODAY}T10:00`, byId: 'EMP-005', text: 'Hello' }, TODAY);
  assert.equal(jobPage(s.seq, d, TODAY).activity[0].text, 'Note: Hello');
  // the real dataset is untouched
  assert.equal(jobStage(db, db.jobBySeq.get(s.seq), TODAY), 'scheduled');
});

test('changes are checked: a reason for lost, progress only forward, nothing out of stage', () => {
  const d = fresh();
  const q = d.jobs.find((j) => jobStage(d, j, TODAY) === 'quote');
  const paid = d.jobs.find((j) => jobStage(d, j, TODAY) === 'paid');
  const s = d.jobs.find((j) => jobStage(d, j, TODAY) === 'scheduled' && (j.progress || []).length);
  assert.match(checkChange(d, { op: 'lost', seq: q.seq, on: TODAY, byId: 'EMP-003' }, TODAY), /reason/);
  assert.match(checkChange(d, { op: 'lost', seq: q.seq, on: TODAY, byId: 'EMP-003', reason: 'Other', detail: ' ' }, TODAY), /why/);
  assert.match(checkChange(d, { op: 'lost', seq: paid.seq, on: TODAY, byId: 'EMP-003', reason: 'Price too high' }, TODAY), /can't be marked lost/);
  assert.match(checkChange(d, { op: 'progress', seq: s.seq, on: TODAY, byId: 'EMP-005', pct: 1, note: 'x' }, TODAY), /below/);
  assert.match(checkChange(d, { op: 'complete', seq: q.seq, on: TODAY, byId: 'EMP-005' }, TODAY), /booked/);
  assert.match(checkChange(d, { op: 'note', seq: q.seq, at: TODAY, byId: 'EMP-005', text: '  ' }, TODAY), /note/);
  // replaying a list skips changes that no longer apply
  const skipped = applyChanges(d, [{ op: 'complete', seq: s.seq, on: TODAY, byId: 'EMP-005' }, { op: 'complete', seq: s.seq, on: TODAY, byId: 'EMP-005' }], TODAY);
  assert.equal(skipped.length, 1);
});

test('figures on the job page match the lists and the dashboard', () => {
  const quotes = new Map(V.quoteRows().map((r) => [r.seq, r]));
  const invoices = new Map(V.invoiceRows().map((r) => [r.ref, r]));
  const debtors = V.debtorRows();
  const enquiries = new Map(V.enquiryRows().map((r) => [r.seq, r]));
  for (const j of live) {
    const p = jobPage(j.seq);
    const e = enquiries.get(j.seq);
    assert.equal(p.ref, e.ref); assert.equal(p.status, e.status); assert.equal(p.rep, e.rep); assert.equal(p.type, e.type);
    const q = quotes.get(j.seq);
    if (q) {
      const counted = p.quote.versions.find((v) => v.counts) || p.quote.versions[p.quote.versions.length - 1];
      assert.equal(counted.net, q.value, `${p.ref} quote value`); assert.equal(counted.status, q.status, `${p.ref} quote status`);
      assert.equal(`v${counted.v}`, q.version);
    }
    for (const i of p.invoices) {
      const r = invoices.get(i.no);
      assert.deepEqual([i.total, i.paid, i.balance, i.status], [r.total, r.paid, r.balance, r.status], i.no);
    }
    const owed = debtors.filter((d) => d.seq === j.seq).reduce((s, d) => s + d.balance, 0);
    assert.equal(p.money.balance, owed, `${p.ref} balance vs Debtors`);
  }
  // the dashboard's project cards show the same progress
  for (const c of V.projectCards()) assert.equal(jobPage(c.seq).overview.delivery.pct, c.progress, `card ${c.seq}`);
});

test('every job row, task and search result opens that job’s page', () => {
  for (const g of V.myTasks()) for (const r of g.rows) {
    if (r.route.startsWith('jobs/')) assert.equal(recordRoute(r.route).id, r.ref.startsWith('Q-') ? jobRef(db, db.jobBySeq.get(Number(r.ref.slice(2)))) : r.ref, r.ref);
  }
  for (const j of live.slice(0, 20)) {
    const ref = jobRef(db, j), hit = searchAll(ref)[0].items.find((x) => x.ref === ref);
    assert.equal(hit.route, `jobs/${ref}`);
  }
  // list screens open the record with openJobPage(onNavigate, <row>.seq …)
  const SCREENS = { 'sales-enquiries': 1, quotes: 1, 'projects-module': 3, factory: 4, dashboard: 3, 'customer-contacts-warranties-new-enquiry': 1 };
  for (const [f, n] of Object.entries(SCREENS)) {
    const src = readFileSync(new URL(`../src/${f}.jsx`, import.meta.url), 'utf8');
    assert.ok((src.match(/openJobPage\(onNavigate, /g) || []).length >= n, `${f}: job rows open the job page`);
    assert.ok(!src.includes("onNavigate('enquiry-detail')"), `${f} still opens the old detail screen`);
  }
});

test('job addresses, who may open them, and the breadcrumb', () => {
  assert.deepEqual(recordRoute('jobs/MG-0124'), { kind: 'job', id: 'MG-0124', tab: null, navs: ['enquiries', 'site-jobs'] });
  assert.equal(recordRoute('jobs/MG-0124/quote').tab, 'quote');
  assert.equal(recordRoute('jobs/MG-0124/nope'), null);
  assert.equal(V.jobSeqOf('MG-0124'), 124); assert.equal(V.jobSeqOf('MG-9999'), null);
  for (const role of ROLE_IDS) assert.equal(canRoute(role, 'jobs/MG-0124'), can(role, 'enquiries') || can(role, 'site-jobs'), role);
  // Breadcrumb: Group / the list the user came from (filters kept in its address) / record
  assert.deepEqual(recordCrumbs(listForRecord('quotes/all', 'quote'), 'MG-0115').map((c) => c.label), ['Sell', 'Quotes', 'MG-0115']);
  assert.equal(recordCrumbs(listForRecord('quotes/all', 'quote'), 'MG-0115')[1].hash, 'quotes/all');
  // no list yet, or a list jobs don't open from: chosen by stage, and only a list the role may view
  assert.equal(listForRecord(null, 'scheduled').nav, 'site-jobs');
  assert.equal(listForRecord('products', 'quote').nav, 'enquiries');
  assert.equal(listForRecord(null, 'lost').hash, 'enquiries/lost');
  assert.equal(listForRecord(null, 'quote', (n) => n !== 'enquiries').nav, 'site-jobs');
});
