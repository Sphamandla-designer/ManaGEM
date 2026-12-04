// Global search (data/search.js): what the ⌘K palette finds.
//   cd app && node --test tests/search.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, TODAY, jobRef } from '../data/index.js';
import { quoteRows } from '../data/views.js';
import { searchAll, exactMatch, SEARCH_TYPES } from '../data/search.js';

const live = db.jobs.filter((j) => db.enquiryBySeq.get(j.seq).receivedAt.slice(0, 10) <= TODAY);
const jobsFound = (q) => (searchAll(q, { perType: 1000 }).find((g) => g.type === 'job') || { items: [] }).items.map((i) => i.ref);

test('finds every job by its number, typed in full or loosely', () => {
  for (const j of live) {
    const ref = jobRef(db, j);
    assert.equal(jobsFound(ref)[0], ref, ref);
    assert.equal(jobsFound(`mg${j.seq}`)[0], ref, `mg${j.seq}`);
    assert.equal(jobsFound(`MG ${j.seq}`)[0], ref, `MG ${j.seq}`);
  }
});

test('finds every job by its customer', () => {
  for (const c of db.customers) {
    const want = live.filter((j) => j.customerId === c.id).map((j) => jobRef(db, j)).sort();
    const got = jobsFound(c.name);
    for (const ref of want) assert.ok(got.includes(ref), `${c.name}: ${ref} missing`);
  }
});

test('finds every job by its site (street, suburb or city)', () => {
  for (const j of live) {
    const ref = jobRef(db, j);
    for (const part of [j.site.street, j.site.suburb, j.site.city].filter(Boolean)) {
      assert.ok(jobsFound(part).includes(ref), `${ref} not found by site "${part}"`);
    }
  }
});

test('searches customers, contacts, quotes, invoices and products too, grouped by type', () => {
  const c = db.customers[0], ct = db.contacts[0], p = db.products[0];
  const inv = db.invoices.find((i) => i.issuedOn <= TODAY), q = quoteRows()[0];
  const has = (query, type, ref) => (searchAll(query, { perType: 1000 }).find((g) => g.type === type) || { items: [] }).items.some((i) => i.ref === ref);
  assert.ok(has(c.name, 'customer', c.id));
  assert.ok(has(ct.name, 'contact', ct.id));
  assert.ok(has(ct.email, 'contact', ct.id));
  assert.ok(has(p.code, 'product', p.code));
  assert.ok(has(p.description, 'product', p.code));
  assert.ok(has(inv.no, 'invoice', inv.no));
  assert.ok(has(q.ref, 'quote', q.ref));
  // Groups come back in a fixed order, at most perType items each.
  const groups = searchAll(c.name);
  const order = SEARCH_TYPES.map((t) => t.type);
  assert.deepEqual(groups.map((g) => g.type), order.filter((t) => groups.some((g) => g.type === t)));
  for (const g of groups) assert.ok(g.items.length <= 5 && g.total >= g.items.length);
  // Every result knows where it opens.
  for (const g of groups) for (const i of g.items) assert.ok(i.route, `${i.type} ${i.ref}`);
  assert.deepEqual(searchAll(''), []);
  assert.deepEqual(searchAll('zzzz-no-such-thing'), []);
});

test('a full job, quote or invoice number jumps straight to it', () => {
  const j = live[live.length - 1], ref = jobRef(db, j);
  assert.deepEqual([exactMatch(ref).type, exactMatch(ref).ref, exactMatch(ref).route, exactMatch(ref).select], ['job', ref, 'enquiry-detail', { kind: 'job', id: j.seq }]);
  assert.equal(exactMatch(ref.toLowerCase().replace('-', '')).ref, ref);
  const q = quoteRows()[0];
  assert.equal(exactMatch(q.ref).ref, q.ref);
  assert.equal(exactMatch(q.ref).select.id, q.seq);
  const inv = db.invoices.find((i) => i.issuedOn <= TODAY);
  assert.equal(exactMatch(inv.no).ref, inv.no);
  assert.equal(exactMatch(inv.no).route, `invoices?q=${inv.no}`);
  // Partial or unknown numbers don't jump.
  assert.equal(exactMatch('INV-0122'), null);
  assert.equal(exactMatch('MG-9999'), null);
  assert.equal(exactMatch(db.customers[0].name), null);
});
