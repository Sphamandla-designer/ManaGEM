// Fixed settings for the prototype. Company-level settings (job prefix, VAT, deposit)
// live on the company record in dataset.js.

/** The prototype's "today". Every relative date, period and aging figure uses it. */
export const TODAY = '2026-05-06';

/** Job stages in order. 1–4 sales pipeline, 5–6 delivery, 7–8 money. */
export const STAGES = ['enquiry', 'inspection', 'quote', 'accepted', 'scheduled', 'completed', 'invoiced', 'paid'];
export const EXITS = ['lost', 'cancelled'];
export const PIPELINE = STAGES.slice(0, 4);
export const DELIVERY = STAGES.slice(4, 6);
export const MONEY = STAGES.slice(6, 8);
/** Stages that count as an open enquiry. */
export const OPEN_ENQUIRY = ['enquiry', 'inspection', 'quote'];

/** Days of warning before a warranty maintenance visit is "due soon". */
export const WARRANTY_DUE_SOON_DAYS = 60;
// Staff roles that sell (may be the sales rep on a job). The director sells too.
export const SELLING_ROLES = ['director', 'sales-manager', 'sales-rep'];
