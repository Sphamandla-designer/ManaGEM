// Money is integer cents everywhere. These are the only places cents are combined or shown.

/** VAT on a net amount, rounded to the cent (half away from zero). */
export const vatOn = (netCents, ratePct) => {
  if (!Number.isInteger(netCents)) throw new TypeError('netCents must be an integer');
  return Math.sign(netCents) * Math.round(Math.abs(netCents) * ratePct / 100);
};

/** Percentage of an amount, rounded to the cent. */
export const pctOf = (cents, pct) => Math.sign(cents) * Math.round(Math.abs(cents) * pct / 100);

export const sum = (list, f = (x) => x) => list.reduce((s, x) => s + f(x), 0);

/**
 * The one currency formatter. 4250000 -> 'R 42 500'; with { cents: true } 'R 42 500.00';
 * with { compact: true } 'R 42.5K' / 'R 1.2M'.
 */
// Non-breaking spaces, so an amount never wraps inside a table cell (as toLocaleString('en-ZA') did).
const NBSP = '\u00A0';
export const formatMoney = (cents, opts = {}) => {
  const neg = cents < 0;
  const rands = Math.abs(cents) / 100;
  let body;
  if (opts.compact) {
    if (rands >= 1e6) body = trim(rands / 1e6) + 'M';
    else if (rands >= 1e3) body = trim(rands / 1e3) + 'K';
    else body = String(Math.round(rands));
  } else {
    const whole = Math.floor(rands + 1e-9);
    const groups = String(opts.cents ? whole : Math.round(rands)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
    body = opts.cents ? `${groups}.${String(Math.abs(cents) % 100).padStart(2, '0')}` : groups;
  }
  return `${neg ? '-' : ''}R${NBSP}${body}`;
};
const trim = (x) => (Math.round(x * 10) / 10).toString();
