import { addYears, addMonths, daysBetween } from './dates.js';
import { WARRANTY_DUE_SOON_DAYS } from '../config.js';

export const warrantyEnd = (w) => addYears(w.startOn, w.years);
export const nextMaintenance = (w) => addMonths(w.lastMaintenanceOn || w.startOn, w.maintenanceMonths);
export const isWarrantyActive = (w, today) => warrantyEnd(w) >= today;
/**
 * 'expired' — past its end date (drops out of maintenance) ·
 * 'overdue' — next maintenance before today ·
 * 'soon' — next maintenance, or the warranty's end, within 60 days (inclusive) · 'ok'.
 */
export const warrantyStatus = (w, today) => {
  if (warrantyEnd(w) < today) return 'expired';
  const next = nextMaintenance(w);
  if (next < today) return 'overdue';
  if (daysBetween(today, next) <= WARRANTY_DUE_SOON_DAYS) return 'soon';
  if (daysBetween(today, warrantyEnd(w)) <= WARRANTY_DUE_SOON_DAYS) return 'soon';
  return 'ok';
};
