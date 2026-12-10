import { priceOn } from './catalogue.js';
import { sum } from '../money.js';
import { addDays } from './dates.js';

/** A line's unit price (cents ex VAT) on the version's issue date, after discount. */
export const lineUnitPrice = (db, line, version) => {
  const p = db.productByCode.get(line.productCode);
  const list = priceOn(p, version.issuedOn).price;
  return Math.round(list * (100 - (line.discountPct || 0)) / 100);
};
export const lineTotal = (db, line, version) => Math.round(lineUnitPrice(db, line, version) * line.qty);
export const versionValue = (db, version) => sum(version.lines, (l) => lineTotal(db, l, version));

export const acceptedVersion = (quote) => quote && quote.versions.find((v) => v.acceptedOn) || null;
export const issuedVersions = (quote, today) => (quote ? quote.versions.filter((v) => v.issuedOn && v.issuedOn <= today) : []);
export const latestIssued = (quote, today) => issuedVersions(quote, today).slice(-1)[0] || null;
/** The version whose value counts: the accepted one, else the latest issued one. */
export const countingVersion = (quote, today) => acceptedVersion(quote) || latestIssued(quote, today);
export const quoteAmount = (db, quote, today) => { const v = countingVersion(quote, today); return v ? versionValue(db, v) : 0; };

/** Draft | Sent | Superseded | Accepted | Declined | Expired */
export const versionStatus = (quote, version, today) => {
  if (version.acceptedOn) return 'Accepted';
  if (version.declinedOn) return 'Declined';
  if (!version.issuedOn || version.issuedOn > today) return 'Draft';
  const later = quote.versions.some((v) => v.v > version.v && v.issuedOn && v.issuedOn <= today);
  if (later || acceptedVersion(quote)) return 'Superseded';
  if (version.validUntil < today) return 'Expired';
  return 'Sent';
};
export const quoteStatus = (quote, today) => { const v = countingVersion(quote, today); return v ? versionStatus(quote, v, today) : 'Draft'; };
export const defaultValidUntil = (issuedOn) => addDays(issuedOn, 30);
