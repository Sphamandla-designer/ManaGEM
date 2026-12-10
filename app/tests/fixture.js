// Tiny hand-built datasets for edge-case tests.
import { makeDb } from '../data/helpers/db.js';
export const company = { id: 'CO-01', name: 'Test Co', jobPrefix: 'MG-', accounting: 'Sage', vatRatePct: 15, depositPct: 50, fyStartMonth: 1 };
export const fixture = (over = {}) => makeDb({
  companies: [company], customers: [{ id: 'C-1', kind: 'business', termsDays: 30 }, { id: 'C-2', kind: 'homeowner', termsDays: 7 }],
  contacts: [], staff: [], users: [], jobs: [], enquiries: [], inspections: [], quotes: [], builds: [], invoices: [], receipts: [],
  products: [], stores: [], suppliers: [], stockMovements: [], warranties: [], salesTargets: [], ...over,
});
export const inv = (no, seq, issuedOn, dueOn, amount, kind = 'Final') => ({ no, seq, n: 1, kind, issuedOn, dueOn, lines: [{ description: 'x', amount }], sage: null });
export const job = (seq, o = {}) => ({ seq, companyId: 'CO-01', customerId: 'C-1', contactId: null, repId: 'EMP-1', title: 'Job ' + seq, site: { street: '1 St', suburb: 'Sub', city: 'City', region: 'R' }, parentSeq: null, warrantyId: null, exit: null, schedule: null, progress: [], completion: null, ...o });
export const enq = (seq, receivedAt) => ({ seq, receivedAt, source: 'Phone', description: '', warrantyRequested: false, events: [] });
