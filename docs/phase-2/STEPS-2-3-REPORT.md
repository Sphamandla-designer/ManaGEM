# Phase 2 · Step 1 fixes, Step 2 (search) and Step 3 (roles) report

The visual style is unchanged. New UI (the search palette, the account menu, the View as banner and the permissions matrix) reuses the existing menu, badge, table, tab and banner styles.

## Where things are

| What | Where |
|---|---|
| Every screen as Owner | `steps-2-3/owner/` (one image per route, 1440×900) |
| Sidebar for each role | `steps-2-3/roles/sidebar-<role>.png`, all six side by side in `steps-2-3/roles/sidebars-all.png` |
| Search, View as, matrix, cost hidden, no-access, fixes | `steps-2-3/features/` (01–23) |
| Route map (new routes added) | `route-map.md` |

## Tests

`npm test` gives **48 tests, all passing** (29 at the start of Phase 2). New since Step 1:

- **Navigation:**
  - every old route redirects;
  - every route has a screen and breadcrumb;
  - the Factory builds tabs have their own addresses.
- **My tasks:**
  - the counts match the records;
  - a job awaiting sign-off is never also in "To invoice".
- **Search** (`tests/search.test.js`):
  - every job is found by its number (MG-0124, mg124, MG 124), by its customer, and by its site (street, suburb and city);
  - customers, contacts, quotes, invoices and products are found;
  - results are grouped in a fixed order;
  - a full job, quote or invoice number jumps straight to it, while partial and unknown numbers don't.
- **Permissions** (`tests/permissions.test.js`):
  - the matrix shape (6 roles × 21 modules × 4 actions);
  - no role can act on a module without view;
  - every role's sidebar and settings menu show exactly the modules it can view;
  - every page a role can't view is blocked;
  - sales reps don't see cost or margin;
  - users get their role from their job title;
  - each role's My tasks shows only work it can do.

Browser sweeps:
- **Owner:** all 112 routes, with no console errors.
- **Each other role:** a third of the routes, checking that permitted pages open and blocked pages show the no-access card. No errors and no wrong results.

## Step 1 fixes

| Fix | Done |
|---|---|
| "Ready to invoice" only after customer sign-off | MG-0098 is now in **Awaiting sign-off** only. "To invoice" has 2 jobs (it had 3) and the total is 16 (it was 17). There's a test. |
| My tasks tab row | Short labels: No follow-up · Expiring · Draft inspections · Awaiting sign-off · To invoice · Overdue · Sync errors. All fit at 1280px. On narrower screens the row scrolls sideways, with a fade on whichever edge has more tabs (`features/20`). The fade is part of the shared tabs, so every module gets it. |
| Hide "New Invoice" | Removed until an invoice create form exists. |
| Master data | Quote logos and Suppliers removed. They're edited only in Quote templates and Inventory › Suppliers. |
| Factory builds tabs | Each tab has its own address: `#factory-builds/pending`, `/product-builds`, `/current`, `/not-invoiced`, `/completed`. |

## Step 2: search

- **Opening it:** ⌘K / Ctrl+K and the header search box open the same palette. The header box is now a button showing ⌘K or Ctrl K, depending on the computer.
- **What it searches:**
  - jobs by MG- number, customer, title or site address;
  - quotes by Q- number, job or customer;
  - invoices by INV- number, job or customer;
  - customers by name, legal name, code, Sage account or town;
  - contacts by name, email, phone, role or customer;
  - products by code, description or category.

  Every word typed has to match, in any order: "harbour roof" finds Harbourview's roof jobs.
- **Results:**
  - grouped as Jobs · Quotes · Invoices · Customers · Contacts · Products;
  - the top 5 per group, with "top 5 of N" when there are more;
  - an exact number or a name that starts with what was typed ranks first.
- **Keyboard:** ↑/↓ move through all the groups, Enter opens the result, and Esc closes the palette.
- **Empty box:** shows the last 6 records opened from search, kept in this browser.
- **Full number:** a full job, quote or invoice number (MG-0122, mg122, Q-0115, INV-0113-01) shows a **Go to** row, and Enter opens that record.
- **Where results open:**
  - jobs and quotes open the job page;
  - invoices open Invoices filtered to that number;
  - customers, contacts and products open their list filtered to that record, because there are no detail pages yet.

## Step 3: roles and permissions

**Users and roles.** Users are mapped by job title:

| Job title | Role |
|---|---|
| Sales Manager | Sales manager |
| Sales Rep | Sales rep |
| Foreman | Operations |
| Bookkeeper | Finance |
| Factory Lead | Factory |

The account holder (the user with Admin access, Liam Botha) is the **Owner**. That gives 1 Owner, 1 Sales manager, 2 Sales reps, 3 Operations, 1 Finance and 1 Factory among the active users.

**Matrix.** Role × module × view/create/edit/approve, shown read-only in Settings › Users & roles › Roles & permissions (`features/09`). In short:

| Role | Sidebar | Can change |
|---|---|---|
| Owner | everything, plus all Settings | everything |
| Sales manager | all modules except Inventory; Settings: Team, Master data, Quote templates | enquiries, quotes, customers, targets (approves enquiries, quotes, targets); can create jobs |
| Sales rep | Home, Sell, Site jobs, Schedule, Inspections, Products, Reports, Targets; Settings: Quote templates | creates and edits enquiries, quotes and customers; **no cost or margin**; no invoices or debtors |
| Operations | Home, Enquiries, Customers, all of Deliver, Products, Inventory, Reports; Settings: Team | site jobs, schedule, inspections (approves all three); creates and edits stock |
| Finance | Home, Sell, Site jobs, Factory builds, Products, Inventory, Money, Reports, Targets; Settings: Company, Team, Master data, Integrations | invoices and debtors (approves both); edits customers, prices, master data and integrations |
| Factory | Home, Site jobs, Factory builds, Schedule, Products, Inventory, Reports | factory builds and inventory (approves both); creates and edits products |

**What the role controls:**
- **Navigation:**
  - The sidebar hides modules the role can't view, and empty groups disappear.
  - The Settings gear lists only the allowed settings pages, and disappears when there are none.
  - "+ New" lists only what the role can create.
- **Access:** opening a page the role can't view, including by typing its address, shows a "can't open" card with a link to the role's home page (`features/13`).
- **Tasks:** My tasks and the bell show only the groups whose work the role does:

  | Role | Task groups |
  |---|---|
  | Sales rep | follow-up and expiring quotes |
  | Operations | draft inspections and sign-off |
  | Finance | to invoice, overdue and sync errors |
  | Owner | all of them |
  | Factory | none today |
- **Search:** only returns records in modules the role can open.
- **Buttons:**
  - "New …" buttons, edit actions in row menus and rows that open edit forms show only when the role may use that form.
  - On the job page, these show only for a role that may take the action:
    - Generate Quote PDF;
    - Edit Enquiry;
    - Add Line Item;
    - Send to Customer;
    - Create Invoice;
    - Mark Won/Lost.
- **Cost and margin:** hidden from sales reps:
  - Products: the Cost column on the list, Cost, Labour and GP% on Price Changes, Unit cost and Labour cost on Sync.
  - Reports: the Cost and Margin columns, with a note saying they are hidden (`features/12`, against `features/18` for the Owner).

**View as (demo only)** is in the account menu, on the avatar at the top right (`features/10`). Picking a role redraws the app as that role. A yellow banner on every page says so, with **Back to Owner** (`features/11`). The sidebar footer reads "Viewing as …". The choice is kept in this browser until you switch back.

## Not done, and limits

1. **Permissions are enforced only by the screens.** This is a front-end prototype with no server. The real product must enforce the same matrix on the server.
2. **"Approve" is only partly wired to buttons.** It is wired for Mark Won/Lost on the job page and for row menus and buttons that open forms. Approve-style buttons on other screens still show to anyone who can view the page. Those include approving a build, signing off a job, approving an inspection, writing off a debt and approving a target. None of them does anything yet.
3. **Some in-page actions aren't gated.** They don't open a form, so the route check can't catch them: Export, Sync now, the inline price inputs on Price Changes, and the Adjust stock menu (which opens log pages).
4. **Sales reps see all enquiries and quotes**, not only their own. Limiting records to their owner is a separate rule. Tell me if you want it.
5. **Search results for customers, contacts and products open a filtered list.** The customer detail page is still a placeholder, and there's no product or contact detail page.
6. **Job results open the job page, which sits under Sell › Enquiries.** Factory can't view Enquiries, so it gets no job results in search.

## Missing create forms (unchanged)

- **Customer:** no create form, so it's not in "+ New".
- **Invoice:** no create form, so it's not in "+ New", and the "New Invoice" button is hidden.
- **Adjust stock:** Receive, Transfer, Dispatch, Sell, Returns and Stock take open their log pages. None has an entry form.

## Decisions for you

1. **Who is Owner.** No job title says Owner, so I made the account holder (Admin access) the Owner. That's Liam Botha, whose job title is Sales Manager. Alternatives:
   - add an "Owner" or "Director" job title;
   - make Owner a separate flag on the user.
2. **The matrix values above are my proposal.** The ones to check:
   - Sales managers see delivery and money read-only, and can't see Inventory.
   - Operations see enquiries and customers read-only (for site details) but no quotes.
   - Finance can edit customers (billing) and product prices.
   - Users & roles is Owner-only.
3. **Sales reps can't mark an enquiry won or lost.** Only roles with Enquiries › approve can (Owner, Sales manager). Sales reps can send quotes.
4. **The old "access" field** (Admin / Manager / Sales Rep / Finance / Viewer) is replaced by role in the app. Users & roles now shows Job title and Role. The field is still in the dataset. Remove it from the schema?
5. **View as persists** in the browser until you switch back. Should it reset on sign-out or reload?

Nothing in git history was rewritten.
