// Money owed: outstanding, overdue and aging, all from invoices and receipt allocations.
import { invoiceBalance, invoiceTotal, isOverdue, agingBucket, AGING_BUCKETS, invoiceAllocated } from './invoices.js';
import { sum } from '../money.js';

export const openInvoices = (db, today) => db.invoices.filter((i) => i.issuedOn <= today && invoiceBalance(db, i, today) > 0);
export const outstanding = (db, today) => sum(openInvoices(db, today), (i) => invoiceBalance(db, i, today));
export const overdueInvoices = (db, today) => openInvoices(db, today).filter((i) => isOverdue(db, i, today));
export const overdue = (db, today) => sum(overdueInvoices(db, today), (i) => invoiceBalance(db, i, today));
export const totalBilled = (db, invoices) => sum(invoices, (i) => invoiceTotal(db, i));
export const totalPaid = (db, invoices, today) => sum(invoices, (i) => invoiceAllocated(db, i, today));
/** { bucket: cents } across open invoices. */
export const agingTotals = (db, today) => {
  const out = Object.fromEntries(AGING_BUCKETS.map((b) => [b, 0]));
  for (const i of openInvoices(db, today)) out[agingBucket(i, today)] += invoiceBalance(db, i, today);
  return out;
};
