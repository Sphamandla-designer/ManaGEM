# Step 5 report — every screen reads one dataset

All of the app's figures now come from `app/data/dataset.js` as at **6 May 2026**, through
one view layer (`app/data/views.js`). The screens keep their layout, styling, copy and
navigation. Each one only swaps a hard-coded array for a call into the view layer.

## How to check it

```
cd app
node --test tests/*.test.js          # 19 helper tests + 10 reconcile checks
python3 -m http.server 8080 &        # then, with the app served:
node tests/dom-reconcile.mjs http://127.0.0.1:8080/index.html
```

## Reconcile results (`tests/reconcile.test.js`)

| # | Check | Result |
|---|---|---|
| 1 | Open enquiry count identical on the dashboard (sidebar badge), the badge and the list | pass: 19 everywhere |
| 2 | Debtors balance = invoice total − allocated receipts; paid invoices not in Debtors | pass: 9 open invoices |
| 3 | Outstanding and overdue match on Invoices and Debtors | pass: R 629 269 / R 462 035 |
| 4 | Aging buckets correct against TODAY | pass |
| 5 | Same job ID, progress, dates and location on every screen | pass |
| 6 | Project and job counts match across Dashboard, Projects and Factory | pass |
| 7 | Stock on hand matches in Products, Stock Control and Low Stock | pass |
| 8 | No invoice on a lost or cancelled job | pass |
| 9 | Every Sage row links to an existing invoice | pass: 56 of 56 |
| 10 | No timeline event before the enquiry was created | pass |

`tests/dom-reconcile.mjs` reads the same numbers from the rendered pages: the badge, the Open
tab and the pager all show 19; Debtors and Invoices show the same outstanding and overdue
figures; all 6 dashboard project cards appear under Projects › Current Jobs.

## What changed

- **`data/views.js`** (new): one function per screen or section. Each returns rows in the
  shape the screen already used. It also holds the single job-status vocabulary
  (stage → the existing badge labels), paging (`pageOf`), date-picker ranges
  (`pickerRange`) and the "selected job" hand-off between a list and the enquiry detail.
- **Screens wired:**
  - Dashboard: KPIs per period, both charts, project cards, recent sales, bookings this week.
  - Sidebar badges.
  - Customers, Customer Contacts and Warranties.
  - Open Enquiries (tabs, pipeline, list) and enquiry detail (including its breadcrumb).
  - Closed Enquiries, Invoices and Accounting Sync.
  - Inspection Reports, Sales Targets, all eight Reports, and Debtors (all three tabs).
  - Products: list, variations, kits, price grid and Sage sync.
  - Projects: jobs, bookings and calendar.
  - Factory: all tabs and the dashboard.
  - Stock Control: every tab.
  - Staff (members, inactive, files, rates) and Users.
  - The "New Enquiry" and "Reports" pickers' Sales Rep lists.
- **Labels with numbers** use the real figures, e.g. "13 customers total", "56 invoices · …",
  tab counts and "Completed (Apr)".
- **Pagination:** Open Enquiries, Customers, Inspection Reports and Sales Targets show 10 rows
  a page, and the pager text and links come from the result set.
  - The shared `Pager` had a bug: with 5 pages it showed 1 2 3 5 and skipped 4. It now lists
    every page up to 5, then 1 2 3 … last.
  - It also reported "1–0" for an empty set; that is fixed.
  - The prev/next arrows now work.
- **One money format:** every amount goes through `formatMoney`. It uses non-breaking spaces,
  so amounts no longer wrap inside narrow cells.
- **"Today"** is the dataset's TODAY. Before, the dashboard date picker and the warranty
  expiry colouring used the computer clock.
- **Removed fakes:**
  - The dashboard's synthetic figures for a picked date are now real figures for that date.
  - The "+41 / +178 …" padding on the enquiry tab counts is gone.
- **Users:** a "Finance" option was added to the role picker, so the bookkeeper's existing
  access level can be selected. It uses the existing neutral badge.
- **`ASSUMPTIONS.md` items 24–33** are new and record the rules decided while wiring.

## TODOs: shown but not supplied by the data model (left as designed, marked in code)

1. **Dashboard "You have 4 new messages":** there is no messages or inbox model.
2. **Stock dashboard "12 this month"** under Total SKUs: products have no "added on" date.
3. **Debtors › Statements, "Last sent" and "Method":** sending statements isn't recorded, so
   these show "—". The "Statements Sent" KPI counts the statements due for the period.
4. **Enquiry detail › Documents:** there is no document store. The file names are built from
   the job's quote versions and inspection reports, and the sizes show "—".
5. **Reports › Opportunities, "Probability" and "Weighted":** there is no win-probability or
   negotiation stage, so these show "—" and every open quote is at "Quoted".
6. **Products › Components** (bill of materials): not in the model. These rows are still the
   original sample.
7. **Products › Price Changes and Sync, "Labour":** there is no labour cost per product
   (labour is sold as SV- service lines), so it shows "—".
8. **Projects › Sage Imports:** there is no booking-import record. The status shows "—" and
   "Last import: Today 09:14" is left as designed.
9. **Stock › Suppliers, "Balance":** supplier payments aren't modelled, so it shows "—".
10. **Factory recent activity:** builds don't record who moved them, so the activity is
    attributed to the factory lead (ASSUMPTIONS 24).

## Design issues found (listed, not fixed)

1. **Date pickers that don't filter.** Customers, Open/Closed Enquiries, Warranties, Invoices,
   Inspections and Sales Targets show a period picker (e.g. "This month") but list
   everything, as before. Only the Dashboard, Reports, Accounting Sync's "VAT (Period)" and
   Debtors › Statements use it.
2. **The dashboard defaults to "This month",** which on 6 May is only 6 days, so the KPIs and
   their "vs prior" deltas are small and jumpy (e.g. Quotes −83%). You said the default
   period is a later design change.
3. **Pipeline strip on Open Enquiries.** It lists Deposit Paid, In Progress and Invoiced,
   which are outside the "open enquiry" definition. It now counts every live job by column,
   and clicking a column lists those jobs.
4. **Filter chips do nothing:** e.g. "Type: Credit · Status: Active" on Customers.
5. **No pagination** on Invoices (56 rows), Accounting Sync (56), Closed Enquiries (39), Stock
   movements (94) and Customer Receipts (48). With real data those pages get very long.
6. **Dashboard project cards.**
   - A long site note ("Waiting for dry weather to finish the top coat") runs into the
     percentage, with no gap.
   - The grid shows 6 of the 7 current projects, and the cards say "On Track" where the
     Projects screen says "In Progress".
7. **Labels.**
   - The breadcrumb for Debtors reads only "Home".
   - The Stock dashboard breadcrumb reads "Stock Dispatch".
   - Reports › Sales and Repairs both have two charts with the same title ("… by Month").
8. **Sales Targets "overall progress"** adds monthly, quarterly and annual targets together,
   so it double-counts. Progress bars cap at 100%, so 127% shows as 100%.
9. **Unrouted screens.** `projects-bookings.jsx` (Project Bookings) and `stock-dispatch.jsx`
   aren't reachable from any route. Project Bookings' list was wired; its calendar and
   Stock Dispatch were not.
10. **Stale website bundle.** `reference/product/managem-app.html`, the bundled product the
    website uses, is now stale against `app/`. It needs a pack step, or a decision on which
    copy is the product.

## Target consistency (reported, not changed)

| Target | Rep | Problem |
|---|---|---|
| ST-2026-014 Q2 | Liam Botha | only 2 of 3 monthly targets: R 410 000 of R 700 000 sales, R 1 950 000 of R 2 100 000 quotes |
| ST-2026-013 Q2 | Zanele Ndlovu | only 1 of 3: R 300 000 of R 1 400 000 sales, R 900 000 of R 4 200 000 quotes |
| ST-2026-012 2026 | Liam Botha | only 2 of 12: R 410 000 of R 2 400 000 sales, R 1 950 000 of R 7 200 000 quotes |

## Layout check: before vs after

I took screenshots of all 61 routes at 1440×900, from the original bundle
(`reference/product/managem-app.html`) and from `app/`. A script then compared every
heading, table header and tab: its tag, class, text (with digits masked), x position and width.

- **15 routes are identical:** login, dashboard, customer detail, new enquiry, enquiry detail,
  templates (3), sales master data, staff, inactive staff, staff master data, companies,
  master data and settings.
- **46 routes have the same elements in the same order, and only widths moved:**
  - Table columns are auto-sized, so they widen or narrow with the real cell contents.
    For example, the Customers "Name" column is 242 → 263 px. No column was added, removed or
    reordered.
  - Tab and sub-tab widths change when a count changes length. For example, "Closed 3"
    becomes "Closed 12" on Projects, and the tabs after it shift by up to 9 px.
- **One visible difference: Projects › Bookings, the "Sage Imports" tab has no count.** The
  tab shows the number of bookings pending import. The dataset has no import record (TODO 8),
  so that number is 0. The tab's existing rule hides a zero count, so the badge disappears and
  the next tab moves 19 px left. I left it as it is rather than invent a figure.

No styling, copy or navigation was changed to get this result.

## Still open from earlier

- The client-data file (`ManaGEM (5).html`, commit 2b78a8a) and the ERP build (a63cd4c) are
  still in git history. A history rewrite is needed to remove them for good.
