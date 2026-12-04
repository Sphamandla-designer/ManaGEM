# Phase 2 close-out and Phase 3 · Step 1 (Job page) report

## Phase 2 close-out (commit c799671)

| Item | Done |
|---|---|
| Liam Botha | Job title **Managing Director**, which maps to the Owner role. Roles now come from job titles only. |
| Finance | Can view product prices but not change them. |
| Sales reps | Can mark an enquiry **lost** (reason required) but not won. |
| "Mine" filter | Enquiries and Quotes start on **Mine** for sales reps: 18 enquiries and 14 quotes for Zanele. A Mine/All switch and a removable "Sales Rep" chip clear it, and the choice is remembered. |
| Approve-style buttons | Gated by named actions in `data/permissions.js` (`ACTION_RULES`), each tied to one matrix cell. That covers write off, Sync now / re-sync / import, the Price Changes inputs (plain prices for roles that can't edit), build stages, stock adjust/complete/refund, invoice and receipt actions, and maintenance and claims. |
| Old Admin/Manager/Viewer access field | Removed from the dataset, the schema docs and the screens. |
| View as | Resets on sign-out. |
| Lists keep their state | Search, filters and page are kept per list for the browser session, so going back from a record finds the list as it was. |

## Step 1: the Job page

**Address:** `#jobs/MG-0124`, plus an optional tab: `#jobs/MG-0124/quote`, `/inspections`, `/schedule`, `/costs`, `/invoices`, `/warranty`, `/documents`, `/activity`.

It replaces the enquiry detail screen and reuses its header row, `.detail-grid`, cards, tables, totals block, timeline and documents list. The tracker reuses the pipeline strip from Enquiries, and the tabs are the shared tabs. The only CSS added is a dimmed style for disabled buttons and menu items.

**Header:**
- the job number, stage badge (plus "Warranty claim" when it is one), title, customer link, site, and sales rep;
- **one primary action** for the current stage (the first the role may take);
- the rest in **More**.

**Stage tracker:**
- The 8 stages, each with the date it was reached.
- A stage passed over without a record shows "Skipped" (e.g. a job quoted with no inspection).
- Lost and cancelled jobs show as a red exit cell with the date and reason.
- Flags under the tracker:
  - Delayed (with the planned end date);
  - Awaiting customer sign-off;
  - Overdue (with the invoice numbers; shown only to roles that see money).

**Tabs** (each has an empty state):

| Tab | Shows |
|---|---|
| Overview | Scope, site, contacts (the job contact first), key dates, value, current progress |
| Quote | Versions (status, issued, valid until, accepted, preparer, value, margin); line items for the selected version; **compare** any two versions line by line, with the value and margin change |
| Inspections | Reports, with inspector, dates, status, photos and findings |
| Schedule & progress | Booking, progress updates, completion record (QC, sign-off), factory builds for the job |
| Stock & costs | Quoted value, quoted cost, actual cost, margin; stock dispatched and returned at cost on the day; labour |
| Invoices & payments | Accepted value, invoiced, received, balance, still to invoice; invoices with paid, balance, status, aging and accounting sync (with the error); receipts allocated |
| Warranty | The job's warranty and its claim jobs; on a claim job, a link back to the parent and the parent's warranty |
| Documents | One entry per quote version, inspection report, invoice and certificate |
| Activity | Every event, newest first, and **Add a note** |

**Actions:**

| Stage | Actions (`*` = works now; others disabled, "Coming in Phase 4") |
|---|---|
| enquiry | Schedule inspection, Create quote, Mark lost* |
| inspection | Submit report, Create quote |
| quote | Send quote, New version, Mark accepted, Mark lost* |
| accepted | Raise deposit invoice, Book job |
| scheduled | Log progress*, Dispatch stock, Mark complete* |
| completed | Record sign-off* (only while awaiting it), Raise final invoice (disabled with "Record the customer's sign-off first" until signed off) |
| invoiced | Record receipt, Send reminder |
| paid | Issue warranty (only if the job has none and isn't a claim) |

- **Disabled buttons** show their reason as a tooltip, and More shows "Phase 4" beside each one.
- **Working flows** open a drawer form with checks:
  - lost needs a reason, and details when the reason is "Other";
  - progress can only go up and needs a note;
  - sign-off needs a name.
- **Document upload and download** are disabled ("Coming in Phase 4").

**Who sees what** (from the matrix):

| | Prices | Margin and cost | Inspections tab | Stock & costs | Invoices & payments | Add note |
|---|---|---|---|---|---|---|
| Owner, Sales manager | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ / ✓ |
| Sales rep | ✓ | – | ✓ | – | – | ✓ |
| Operations | scope only | – | ✓ | ✓ | – | ✓ |
| Finance | ✓ | ✓ | – | ✓ | ✓ | – |
| Factory | scope only | – | – | ✓ | – | – |

- Money events in Activity are hidden from roles without invoice access.
- Factory can open job pages through Site jobs, and now gets job results in search.

**Links:** every job link opens the job page. That covers:
- rows in Enquiries (all tabs), Quotes (on the Quote tab), Site jobs, Schedule, Factory builds (pending, current, not invoiced), Warranties (on the Warranty tab);
- My tasks job rows and the bell;
- search results for jobs and quotes;
- the dashboard's project cards, recent sales and this week's bookings.

The old `#enquiry-detail` address and old search recents still land on the right job.

**Breadcrumb:** Group / List / MG-0124.
- The List part is the list you came from, and it's a link back with its search, filters and page intact (`features/breadcrumb-*`).
- Opened directly, the List part is Enquiries for pipeline stages and Site jobs for delivery and money, limited to lists the role can see.

## Tests

- **`npm test`:** **56 passing** (49 before). New in `tests/job-page.test.js`:
  - the tracker matches `jobStage`/`stageDates` for **all 60 jobs**, including exits and the sign-off flag;
  - each stage offers exactly the actions in the table;
  - every action has either a working form or a disabled reason, never neither;
  - each form exists on the page and changes the job (tested on a copy of the data);
  - change checks (reason required, progress only forward, nothing out of stage);
  - **figures match the lists:**
    - value, status, version, rep and type match Enquiries and Quotes;
    - each invoice's total, paid, balance and status match Invoices;
    - the job balance matches Debtors;
    - progress matches the dashboard cards;
  - tasks and search open the right job;
  - addresses, who may open them, and the breadcrumb rules.
- **Browser check (new):** `node tests/dom-records.mjs http://127.0.0.1:8765/app/index.html`
  - clicking the first and last row of 9 job lists, My tasks and a dashboard card opens the right job, and the breadcrumb links back to that list;
  - all 60 jobs × 9 tabs load with no console errors;
  - all **29 enabled actions open a form**, and all **82 disabled ones carry a reason**;
  - sales rep and Operations restrictions hold.

  It passes. `tests/dom-reconcile.mjs` still passes.

## Screenshots (`docs/phase-3/step-1/`)

- **`owner/`:** one job per stage:
  - enquiry MG-0130, inspection MG-0124, quote MG-0115, accepted MG-0107;
  - scheduled and delayed MG-0103, completed and awaiting sign-off MG-0098;
  - invoiced and overdue MG-0085, paid with warranty MG-0044 (plus its Warranty tab with claim MG-0086);
  - lost MG-0083;
  - warranty claim child MG-0112 (plus its Warranty tab linking to MG-0052).
- **`roles/`:**
  - Sales rep on MG-0115: overview, quote with prices and no margin, the More menu with Mark lost, and the reason-required error.
  - Operations on MG-0115: overview and the scope-only quote. Also MG-0105 with Log progress.
- **`features/`:** every tab of MG-0095, empty states, the More menu, the three forms, and the breadcrumb back to a searched list.

## Design decisions

1. **Changes are kept in the browser session.** The dataset is fixed, so the working actions are recorded as a change list (`data/changes.js`), replayed on every load, and cleared when the tab closes. There is no server.
2. **Leaving a record after a change reloads the app,** because the list screens work their rows out once at load. It takes a second or two, and only after a change.
3. **The primary button is the first action the role may take, even when it's disabled.** It shows the next step in the process rather than jumping to a later one.
4. **"Mine" matches the job's sales rep.** The Owner sees the switch too, because the Owner sells.
5. **Notes:** anyone who may edit enquiries or log site progress can add one.

## TODOs

1. **Labour actuals:** there are no timesheets, so labour is costed at its quoted cost. Actual margin differs from quoted margin only by stock.
2. **Documents:** there is no document store. The list is built from the records, and download/upload are disabled.
3. **Sign-off date:** jobs signed off in the dataset carry no sign-off date, so the completion date is shown. New sign-offs record date and name.
4. **Customer link:** it opens Customers filtered to that customer until the customer page exists (Step 2). Invoice rows still open the filtered Invoices list until the invoice page exists (Step 2).
5. **Phase 4 actions:** schedule inspection, create/send/revise/accept quotes, submit report, deposit/final invoices, book job, dispatch stock, record receipt, send reminder, issue warranty.
6. **Inspections list rows** still open the inspection report form, not the job page.

Nothing in git history was rewritten. Stopping here for your approval before Step 2.
