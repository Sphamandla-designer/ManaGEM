# Phase 3 · Step 2 report: Customer, Invoice and Product pages

Status: done, waiting for approval. Branch `claude/gallant-franklin-tmz2so`.

## What was built

| Page | Address | Tabs |
|---|---|---|
| Customer | `#customers/C-1043`, `#customers/C-1043/<tab>` | Overview · Jobs · Quotes · Invoices & statement · Contacts · Warranties · Activity |
| Invoice | `#invoices/INV-0085-02` | one page, no tabs |
| Product | `#products/MB-101`, `#products/MB-101/<tab>` | Overview · Pricing · Stock · Quotes & jobs |

- **Customer:**
  - Header: name, Cash/Credit with terms, Active/Dormant, customer type, account code, Sage account (and the number of invoices that failed to sync), primary contact, balance, and an overdue flag.
  - Figures: lifetime value, open quotes, outstanding, average days to pay.
  - Invoices & statement: the invoices, plus a running statement (invoices and receipts, with the balance after each line).
- **Invoice:**
  - Header: number, status, type, customer link, job link, issue and due dates.
  - Flags: overdue ("Overdue by 140 days (due 17 Dec 2025)") and a sync error, which gives the reason.
  - Figures: total, paid, balance, aging.
  - Body: line items with subtotal / VAT / total / paid / balance, receipts allocated, activity, bill-to, the accounting sync card, and the job's other invoices.
- **Product:**
  - Header: code, category, type, supplier, Sage item and status.
  - Flags: low stock, below cost, scheduled price, sync error.
  - Figures: price, cost and margin (only for roles that see cost), on hand.
  - Tabs:
    - Overview: components, kits it belongs to, variants, details, accounting.
    - Pricing: current, scheduled and past prices, with cost and margin by role.
    - Stock: stock per store and movements.
    - Quotes & jobs: quotes that used it, and jobs it was dispatched to.
- **Breadcrumbs:**
  - Every page shows Group / List / Record. The list is the one you came from, with its filters and search kept (for example `Money / Debtors?q=Baobab / INV-0085-02`). Otherwise it is the record's own list: Invoices, falling back to Debtors for roles that can't see Invoices.
  - On the customer page the breadcrumb shows the customer's name rather than the code.
- **The job page rules apply on all three pages:**
  - The primary button is always a working action.
  - Unbuilt actions sit in More, disabled, with "Coming in Phase 4".
  - Every tab has an empty state.
  - Dates use `MG.fmtDate`.
  - Flags are in sentence case.

### Actions

| Page | Working now | Coming in Phase 4 (in More) |
|---|---|---|
| Invoice — Overdue | Send reminder (primary), Record receipt, Send invoice | Raise credit note |
| Invoice — Unpaid / Partial | Record receipt (primary), Send invoice | Raise credit note |
| Invoice — Paid | — | Raise credit note |
| Invoice — sync error | as above | + Retry accounting sync |
| Customer | Log call or note | New enquiry, Add contact, Send statement, Edit details |
| Product | Change price | Edit details, Adjust stock, Re-sync with accounting |

Each action is gated by `ACTION_RULES`. For example, a sales manager sees the invoice read-only, and Operations can't log customer calls.

The working actions are new change types in `data/changes.js`. Like Step 1's, they are kept for the browser session:
- `receipt`
- `invoiceSend`
- `reminder` (shows on Debtors as an interaction)
- `customerNote`
- `price`

Each one is checked first, and a refused change says why. For example, a receipt with no reference, or one larger than the balance, is refused.

### Links now pointing at the record pages

**List rows:**
- Customers → the customer.
- Contacts → the customer's Contacts tab.
- Invoices and Invoices › Sync issues → the invoice.
- Debtors → the invoice.
- Receipts → the invoice it was allocated to.
- Statements → the customer's Invoices & statement tab.
- Products, Variations, Kits and Accounting sync → the product.
- Components → the parent product.
- Inventory › Movements → the product.
- Price changes: the product code is a link, because that grid's rows are for editing prices.
- **Inspections → the job page's Inspections tab.**

**Elsewhere:**
- My tasks invoice rows → the invoice.
- Search results for customers, contacts, invoices and products → their pages.
- On the job page:
  - the customer name → the customer;
  - invoice rows → the invoice;
  - product codes on quote and dispatch lines → the product (for roles that can open Products).
- `#customer-detail` now redirects to Customers.

## Tests

`npm test`: **69 pass, 0 fail.** New file `tests/record-pages.test.js` (9 tests).

**Figures on each record page match the lists and the dashboard:**
- Customer — the Customers list, each invoice against the Invoices list, outstanding against Debtors, the running statement against the Statements list, and aging adding up to the balance.
- Totals across all customers — Invoices "billed", the Debtors outstanding and overdue figures, the dashboard's open quotes, and the job count.
- Invoice — the Invoices list, Debtors (balance and aging) and the sync list (status and error). Net + VAT = total; receipts = paid.
- Product — the Products list (price, cost, stock, low stock), the movements list, and kits. Stores add up to on-hand.

**Other new unit tests:**
- Actions follow the invoice status, and every enabled action has a working form (no no-op buttons).
- Each change type works on a fresh copy of the data, including refusals. A full receipt takes the invoice off Debtors. A price change leaves today's figures and all quote values unchanged.
- Record addresses, who may open them (every role), breadcrumbs, and `#customer-detail` redirecting to Customers.
- Every search result, My tasks row and link opens a record that exists, and each list screen is wired to its record page.
- Customer types: businesses are never "Homeowner".

**Browser check: `tests/dom-records.mjs` — all pass.**
- 28 list rows (first and last of 14 lists) each opened the right record, and the breadcrumb went back to that list.
- 90 records, every tab: no console errors, and no blank tabs (15 empty states shown).
- 57 enabled actions each opened a form; 172 disabled ones each gave a reason; no disabled primary button.
- Every invoice's total and balance on the page equals the Invoices list; every customer's outstanding equals Debtors.
- Working forms:
  - a receipt lowers the balance on the page and on Debtors;
  - a receipt with no reference is refused with a reason;
  - a customer note appears on the activity;
  - a price change is scheduled for tomorrow and today's price stays the same.
- Restricted roles:
  - Sales rep: no balances or Invoices tab on customers, no cost or margin and no Change price on products, no access to invoices.
  - Sales manager: invoices are read-only.
  - Operations: no Quotes or Invoices tabs on customers, and no actions.

The Step 1 job checks (60 jobs) and `dom-reconcile.mjs` still pass.

## Screenshots (`docs/phase-3/step-2/`)

- **owner/**
  - Customer C-1043, all 7 tabs.
  - C-1036, which has no invoices, with its empty Invoices tab.
  - Invoices: overdue (INV-0085-02), partly paid (INV-0095-02), sync error (INV-0113-01), paid (INV-0012-01).
  - Product MB-101, all 4 tabs; a kit (PR-202); a labour line's empty Stock tab (SV-601).
  - Job pages MG-0085 and MG-0083 (lost) after the Step 1 fixes.
- **roles/** — one restricted role per page type, plus extras:
  - Sales rep: customer (no balances), product (no cost or margin), invoice (no access).
  - Sales manager: invoice, read-only.
  - Operations: customer, job, and product stock.
- **features/**
  - A Debtors row opening the invoice, and the breadcrumb going back to Debtors with its search kept.
  - An Inspections row opening the job's Inspections tab.
  - The invoice More menu.
  - Forms: send reminder, record receipt, receipt refused for a missing reference, log call, change price, and the scheduled price.
  - Search opening a customer.

## Design decisions

1. **Mark lost is never promoted to primary** (from Step 1). Destructive actions stay in More even when they are the only working action.
2. **Price changes take effect tomorrow.** Nothing already quoted or invoiced moves, and today's figures stay put.
   - The seed treats dates before a product's first price-history row as "current price". So a change also records the old price for that early period; otherwise a 2023 quote would have been repriced.
   - The Products list shows the product's stored price, so after a change in a session it shows the new price dated tomorrow, while the product page shows today's price with the new one marked "Scheduled".
3. **Receipts recorded in the app are allocated to that invoice in full**, with bank "Recorded in ManaGEM". Splitting a receipt across invoices and unallocated receipts are Phase 4.
4. **Money on the customer page needs Invoices or Debtors access.** Without it (sales rep, operations) the page shows no balance, no lifetime value, no days to pay and no Invoices tab, and a Jobs figure takes their place. Cost and margin on the product page need `seesCost`.
5. **Invoice pages open for Invoices or Debtors viewers**, because Debtors rows link to them. Actions still follow their own rules.
6. **Lifetime value** is everything invoiced to date, including VAT, matching the Invoices "billed" figure.
7. **Average days to pay** counts fully paid invoices, from issue to the receipt that cleared them.
8. **Open quotes** uses the same rule as the dashboard: sent and not yet expired.
9. **Statement rows link** invoices to the invoice and receipts to the first invoice they were allocated to. The "Send statement" button is disabled for Phase 4.
10. **Components link to the parent product.** The component codes (PKG-, RAW-) are not catalogue products and have no page.
11. **One date format everywhere:** "23 Mar" in the current year, "23 Mar 2025" otherwise; date and time as "29 Apr, 10:05".

## TODOs (not in this step)

- Phase 4 actions:
  - credit notes;
  - retry accounting sync;
  - new enquiry from a customer;
  - add or edit contacts and customer details;
  - send statement;
  - edit product, adjust stock, re-sync product.
- Statements are not recorded in the data (no sent date or method), so the statement is worked out live and the Statements list still shows "—" for those.
- Labour cost is not in the data model, so the product margin for labour lines is price minus the stored cost only.
- Changes made in the app last only for the browser session; this is the Step 1 design, pending a backend.
- The Components list is still hard-coded in `products-pricing.jsx`, not taken from the dataset.
- Product variants have no prices or stock of their own in the data, so the page lists them by label only.
