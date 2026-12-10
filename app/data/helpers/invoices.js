import { vatOn, sum } from '../money.js';
import { daysBetween } from './dates.js';

export const invoiceNet = (inv) => sum(inv.lines, (l) => l.amount);
export const invoiceVat = (db, inv) => vatOn(invoiceNet(inv), db.company.vatRatePct);
export const invoiceTotal = (db, inv) => invoiceNet(inv) + invoiceVat(db, inv);

/** Receipt allocations to an invoice, on or before `asOf`. */
export const allocationsTo = (db, inv, asOf) =>
  db.receipts.filter((r) => r.receivedOn <= asOf).flatMap((r) => r.allocations.filter((a) => a.invoice === inv.no).map((a) => ({ ...a, receipt: r })));
export const invoiceAllocated = (db, inv, asOf) => sum(allocationsTo(db, inv, asOf), (a) => a.amount);
export const invoiceBalance = (db, inv, asOf) => invoiceTotal(db, inv) - invoiceAllocated(db, inv, asOf);
export const receiptUnallocated = (r) => r.amount - sum(r.allocations, (a) => a.amount);

export const isOverdue = (db, inv, today) => invoiceBalance(db, inv, today) > 0 && inv.dueOn < today;
/** Paid | Partial | Overdue | Unpaid */
export const invoiceStatus = (db, inv, today) => {
  const total = invoiceTotal(db, inv), bal = invoiceBalance(db, inv, today);
  if (bal <= 0) return 'Paid';
  if (isOverdue(db, inv, today)) return 'Overdue';
  if (bal < total) return 'Partial';
  return 'Unpaid';
};
export const AGING_BUCKETS = ['Current', '1-30 days', '31-60 days', '61-90 days', '90+ days'];
/** Days past the DUE date → bucket. Not yet due (or due today) is Current. */
export const agingBucket = (inv, today) => {
  const late = daysBetween(inv.dueOn, today);
  if (late <= 0) return 'Current';
  if (late <= 30) return '1-30 days';
  if (late <= 60) return '31-60 days';
  if (late <= 90) return '61-90 days';
  return '90+ days';
};
export const isFinalInvoice = (inv) => inv.kind === 'Final' || inv.kind === 'Warranty';
