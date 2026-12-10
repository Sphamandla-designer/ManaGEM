# Phase 2 · Step 1 report: navigation

The visual style is unchanged: the same sidebar, header, tables, badges, pager and underline tabs. New screens (My tasks, Quotes, Company, Master data, Integrations) follow the existing list-page pattern.

- **Route map:** `route-map.md`, generated from `app/src/routes.js`.
- **Before/after screenshots:** `compare/` (14 images).

## Checks

- `npm test`: 36/36 pass. New `tests/navigation.test.js` checks that:
  - every old route redirects to a page that exists;
  - redirects point only at new routes;
  - every route has a screen and a Group / Page (/ Record) breadcrumb;
  - the sidebar has exactly the agreed shape;
  - Master data exists once.

  `reconcile.test.js` #12 checks that the My tasks counts match the records.
- `npm run test:dom`: checks 1, 3 and 6 pass.
- Browser sweep of all 157 routes, old addresses included: no console errors, and every breadcrumb is correct. Old hashes are rewritten in the address bar.

## What changed

- **Sidebar:** Home · Sell · Deliver · Stock · Money · Insights.
  - Settings sits behind a gear in the sidebar footer, next to the user, in both expanded and collapsed modes.
  - Badges: My tasks 17, Enquiries 19, Factory builds 3.
- **Header:**
  - Breadcrumbs: Group / Page / Record.
  - A **+ New** menu.
  - The bell shows the task count and opens a short task list with "View all tasks".
- **Enquiries:** Open · Won · Lost · All tabs. The Closed Enquiries page is gone; `#closed` now goes to Won.
- **Quotes (new):** one row per quote, showing version (e.g. "v2 of 3"), value, status, issued date, expiry and job.
  - Tabs: Open · Accepted · Declined · Expired · All.
  - Rows open the job's enquiry detail.
- **Customers:** Customers · Contacts · Warranties tabs.
- **Invoices:**
  - New Sync column.
  - A red banner ("1 invoice failed to sync and 3 waiting to sync") with a **Show them** filter link.
  - The Accounting Sync page is gone. Its connection settings are under Settings › Integrations.
- **Inventory:** the tabs are views only: Overview · Movements · Purchase orders · Suppliers · Stores. Receive, Transfer, Dispatch, Sell, Returns and Stock take are in the **Adjust stock** button menu.
- **My tasks (new):** seven rules, grouped, with each row linking to its record. Today's counts:

  | Rule | Count |
  |---|---|
  | Follow-up | 4 |
  | Quotes expiring | 0 |
  | Draft inspections | 3 |
  | Sign-off | 1 |
  | Ready to invoice | 3 |
  | Overdue invoices | 5 |
  | Sync errors | 1 |
  | **Total** | **17** |
- **One tab style:** the underline tabs from Open Enquiries are used everywhere. The Products, Debtors, Projects, Stock, Staff and Quote-template sub-tabs were changed to match, and the Reports category tiles became tabs.
- **Shared pager:** 25 rows by default on every list page. The page-size select now works.

## Missing create forms (not in "+ New")

| Item | Status |
|---|---|
| Enquiry | In the "+ New" menu (existing form) |
| Job | In the "+ New" menu (existing form) |
| **Customer** | No create form exists; left out of the menu |
| **Invoice** | No create form exists; left out of the menu (the "New Invoice" button on Invoices does nothing) |
| Adjust stock items | Receive, Transfer, Dispatch, Sell, Returns and Stock take open the existing log pages. None of them has an entry form. |

## Decisions for you

1. **Warranties** became a third tab under Customers. The brief didn't place it.
2. **Lost** includes Cancelled enquiries. The Won/Lost summary strip shows them separately.
3. **Sage Imports** stays as a tab under Schedule. **Projects reports** and **Booking reports** stay as tabs in their modules rather than moving to Insights › Reports.
4. **Store bays** were merged into the Stores tab: the stores table, then the bays table.
5. **Master data:** the three lists (Admin, Sales, Team) were merged into one page, grouped Customers · Enquiries · Interactions · Sales · Projects · Factory · Stock · Team.
   - "Sales Target Types" (Monthly/Quarterly/Annual) was dropped, because targets are monthly only now.
   - "Quote Logos" and "Suppliers" appear there as lookup lists and also as real pages. Should they be removed from master data?
6. **Task rules:**
   - "No follow-up in 7 days" means an open enquiry whose latest timeline event is more than 7 days old.
   - "Ready to invoice" means jobs at the Completed stage.

   The seed data has **no quote expiring within 7 days**, so that group shows as empty ("Nothing today for: …").
7. **No invoice detail page:** overdue-invoice and sync-error tasks open Invoices filtered to that invoice number.
8. **Factory builds** tabs are still internal state rather than addresses, so they can't be bookmarked.
9. `projects-bookings.jsx` and `stock-dispatch.jsx` are old screens no route uses. I left them in place and unrouted.

Nothing in git history was rewritten.
