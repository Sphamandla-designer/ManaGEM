// Global search (the ⌘K palette). Pure functions over the dataset, so tests can check them.
//
//   searchAll(query)  → [{ type, label, icon, items: [{ type, id, ref, title, sub, route, select? }] }]
//   exactMatch(query) → the one item a full job, quote or invoice number names, or null
//
// What each type matches on:
//   customers  name, legal name, code, Sage account, billing suburb/city
//   contacts   name, email, phone, role, customer
//   jobs       MG- number (with or without the dash and zeros), customer, title, site address
//   quotes     Q- number, MG- number, customer, title
//   invoices   INV- number, MG- number, customer, title
//   products   code, description, category
// Every word of the query has to appear (in any order); items whose number or name starts with
// the query rank first.
import { TODAY } from './config.js';
import { db as DB } from './index.js';
import { formatMoney } from './money.js';
import { jobRef, jobStage } from './helpers/jobs.js';
import { quoteRows, fmtDay } from './views.js';

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const place = (a) => (a ? [a.street, a.suburb, a.city, a.region].filter(Boolean).join(', ') : '');

export const SEARCH_TYPES = [
  { type: 'job', label: 'Jobs', icon: 'briefcase' },
  { type: 'quote', label: 'Quotes', icon: 'file-pen' },
  { type: 'invoice', label: 'Invoices', icon: 'file-text' },
  { type: 'customer', label: 'Customers', icon: 'users' },
  { type: 'contact', label: 'Contacts', icon: 'contact' },
  { type: 'product', label: 'Products', icon: 'package' },
];

const indexCache = new WeakMap();
/** Forget the index after the data changed (data/changes.js). */
export const clearSearchIndex = (db = DB) => indexCache.delete(db);
/** One flat list of searchable items, built once per dataset. */
export const searchIndex = (db = DB, today = TODAY) => {
  if (indexCache.has(db)) return indexCache.get(db);
  const live = db.jobs.filter((j) => db.enquiryBySeq.get(j.seq).receivedAt.slice(0, 10) <= today);
  const cust = (id) => db.customerById.get(id);
  const out = [];
  const add = (item, keys, hay) => out.push({ ...item, _keys: keys.map(norm), _hay: norm(hay.join(' ')) });

  for (const c of db.customers) {
    add({ type: 'customer', id: c.id, ref: c.id, title: c.name, sub: [c.legalName !== c.name ? c.legalName : null, c.billing && c.billing.city].filter(Boolean).join(' · '), route: `customers?q=${encodeURIComponent(c.name)}` },
      [c.name, c.id], [c.name, c.legalName, c.id, c.sageAccount, c.billing && c.billing.suburb, c.billing && c.billing.city]);
  }
  for (const ct of db.contacts) {
    const c = cust(ct.customerId);
    add({ type: 'contact', id: ct.id, ref: ct.id, title: ct.name, sub: [ct.role, c && c.name].filter(Boolean).join(' · '), route: `customers/contacts?q=${encodeURIComponent(ct.name)}` },
      [ct.name], [ct.name, ct.email, ct.phone, ct.role, c && c.name]);
  }
  for (const j of live) {
    const ref = jobRef(db, j), c = cust(j.customerId);
    add({ type: 'job', id: ref, ref, title: `${c.name} — ${j.title}`, sub: `${cap(jobStage(db, j, today))} · ${place(j.site)}`, route: `jobs/${ref}` },
      [ref, ref.replace('-', ''), String(j.seq), c.name], [ref, String(j.seq).padStart(4, '0'), c.name, j.title, place(j.site)]);
  }
  for (const q of quoteRows(db, today)) {
    add({ type: 'quote', id: q.ref, ref: q.ref, title: `${q.customer} — ${q.title}`, sub: `${q.version} · ${q.status} · ${formatMoney(q.value)}`, route: `jobs/${q.job}/quote` },
      [q.ref, q.job, q.customer], [q.ref, q.job, q.customer, q.title]);
  }
  for (const i of db.invoices.filter((x) => x.issuedOn <= today)) {
    const j = db.jobBySeq.get(i.seq), c = cust(j.customerId);
    add({ type: 'invoice', id: i.no, ref: i.no, title: `${c.name} — ${j.title}`, sub: `${jobRef(db, j)} · issued ${fmtDay(i.issuedOn)}`, route: `invoices?q=${encodeURIComponent(i.no)}` },
      [i.no, jobRef(db, j), c.name], [i.no, jobRef(db, j), c.name, j.title]);
  }
  for (const p of db.products) {
    add({ type: 'product', id: p.code, ref: p.code, title: p.description, sub: [p.category, formatMoney(p.price)].filter(Boolean).join(' · '), route: `products?q=${encodeURIComponent(p.code)}` },
      [p.code, p.description], [p.code, p.description, p.category]);
  }
  indexCache.set(db, out);
  return out;
};

// "mg124", "MG 124", "q115" → "mg-0124", "q-0115": numbers typed loosely still match.
const NUMBER_LOOSE = /^(mg|q|inv)[\s-]?(\d{1,4})((?:-\d{1,2})?)$/;
const canonical = (q) => { const m = q.match(NUMBER_LOOSE); return m ? `${m[1]}-${m[2].padStart(4, '0')}${m[3]}` : q; };

const strip = ({ _keys, _hay, ...item }) => item;

/** Results grouped by type, in SEARCH_TYPES order, at most `perType` in each group. */
export const searchAll = (query, { perType = 5, db = DB, today = TODAY } = {}) => {
  const q = canonical(norm(query).trim());
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored = [];
  for (const it of searchIndex(db, today)) {
    if (!words.every((w) => it._hay.includes(w))) continue;
    const score = it._keys.some((k) => k === q) ? 0 : it._keys.some((k) => k.startsWith(q)) ? 1 : it._keys.some((k) => k.includes(q)) ? 2 : 3;
    scored.push({ it, score });
  }
  return SEARCH_TYPES.map((t) => {
    const all = scored.filter((s) => s.it.type === t.type).sort((a, b) => a.score - b.score || (a.it.ref < b.it.ref ? 1 : -1));
    return { ...t, total: all.length, items: all.slice(0, perType).map((s) => strip(s.it)) };
  }).filter((g) => g.items.length);
};

// MG-0124 / MG0124 / mg-124, Q-0124, INV-0124-02: a full document number.
const NUMBER = /^(mg|q|inv)-?(\d{1,5})(?:-(\d{1,2}))?$/;
/** The record a full job, quote or invoice number names (Enter jumps straight to it), else null. */
export const exactMatch = (query, { db = DB, today = TODAY } = {}) => {
  const m = norm(query).trim().replace(/\s+/g, '').match(NUMBER);
  if (!m) return null;
  const [, kind, n, part] = m;
  const pad = String(Number(n)).padStart(4, '0');
  const want = kind === 'mg' ? { type: 'job', ref: `mg-${pad}` }
    : kind === 'q' ? { type: 'quote', ref: `q-${pad}` }
    : part ? { type: 'invoice', ref: `inv-${pad}-${part.padStart(2, '0')}` } : null;
  if (!want) return null;
  const hit = searchIndex(db, today).find((it) => it.type === want.type && norm(it.ref) === want.ref);
  return hit ? strip(hit) : null;
};
