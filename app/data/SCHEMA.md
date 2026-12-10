# ManaGEM prototype data schema

Approved with changes on review: Company entity, progress events, completion record,
money in integer cents, dispatches tied to a job, app roles from job titles, inspection permission.

One dataset (`app/data/dataset.js`) holds every record. Screens never store numbers of
their own: counts, totals, balances, statuses, stages and aging are worked out by plain
helper functions in `app/data/helpers/` from the records below.

## Conventions

| Topic | Rule |
| --- | --- |
| Today | `TODAY = '2026-05-06'` in `config.js`. No code reads the real clock. |
| Dates | ISO strings: `'2026-05-02'` for dates, `'2026-05-02T09:14'` for times (SAST, no zone suffix). |
| Money | **Integer cents**, excluding VAT, on every stored amount (`42500` = R 425.00). VAT is worked out once per invoice on its net total, at the company's VAT rate, rounded to the cent. One helper, `formatMoney`, turns cents into text everywhere. |
| Links | By ID only (`customerId`, `jobId`, `staffId`…). No record repeats another record's name, address, amount or status. |
| Job number | `MG-0124`. Stored as `seq: 124`; the prefix is the company's `jobPrefix` setting (default `MG-`). |
| Company | Jobs, customers, staff and products carry `companyId`. The seed has one company; every rate the maths needs (VAT, deposit) comes from it. |
| Derived | Fields marked *(derived)* are functions, never stored. |

### Document numbers hang off the job

| Document | Format | Example |
| --- | --- | --- |
| Job (and its enquiry) | `{prefix}{seq}` | `MG-0124` |
| Quote, version | `Q-{seq} v{n}` | `Q-0124 v2` |
| Inspection report | `IR-{seq}-{n}` | `IR-0124-1` |
| Invoice | `INV-{seq}-{nn}` | `INV-0124-01` (deposit), `INV-0124-02` (final) |
| Factory build | `PB-{seq}-{n}` | `PB-0124-1` |
| Warranty | `W-{seq}` | `W-0124` (issued on the job it covers) |
| Warranty claim | a child job with its own number | `MG-0151`, parent `MG-0098` |

All of these are formatted from `job.seq` by `ids.js`, so they cannot drift.
Sage references are not IDs: they are a field on the invoice (`invoice.sage.ref`).

## Job stages

```
enquiry → inspection → quote → accepted → scheduled → completed → invoiced → paid
└──────── sales pipeline (1–4) ────────┘ └─ delivery (5–6) ─┘ └── money (7–8) ──┘
exits: lost, cancelled (reason required)
```

`jobStage(job)` *(derived)* reads the job's own facts, latest first. The first rule that
matches wins:

| Stage | When |
| --- | --- |
| `cancelled` / `lost` | `job.exit` is set (`{ kind, on, reason }`, reason required) |
| `paid` | it has a final invoice and every invoice on the job has a zero balance |
| `invoiced` | it has a final invoice |
| `completed` | the job has a completion record |
| `scheduled` | `job.schedule.start` is set |
| `accepted` | a quote version has `acceptedOn` |
| `quote` | a quote version has been issued |
| `inspection` | an inspection exists |
| `enquiry` | otherwise |

Stage is never stored, so it can't disagree with the documents. Each stage's date
(`stageDates(job)`) comes from the same facts, and the enquiry timeline is built from
them plus `enquiry.events`.

## Entities

### Company
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'CO-01'` | |
| `name` | string | Shown in the company switcher |
| `jobPrefix` | string | Default `'MG-'` |
| `accounting` | `'Sage' \| 'Xero'` | The provider invoices sync to |
| `vatRatePct` | number | 15 |
| `depositPct` | number | 50, needs client confirmation |


### Customer
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'C-1042'` | |
| `companyId` | → Company | |
| `name` | string | Trading name used everywhere, for example "Harbourview Primary School" |
| `legalName` | string | "Ridgeline Group (Pty) Ltd" |
| `kind` | `'business' \| 'homeowner' \| 'school' \| 'body-corporate'` | |
| `account` | `'Credit' \| 'Cash'` | |
| `termsDays` | number | Invoice due date = issue date + terms (30 for credit, 0 for cash) |
| `active` | boolean | |
| `sageAccount` | `'RDG001'` | |
| `billing` | `{ street, suburb, city, region }` | |
| primary contact *(derived)* | | The one contact with `primary: true` |
| type label *(derived)* | | Warranty Claim / Home Owner / Repeat Customer / New Customer, worked out per job (see Job) |

### Contact
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'CT-001'` | |
| `customerId` | → Customer | |
| `name`, `role`, `email`, `phone` | string | Name and phone must not match any staff member |
| `primary` | boolean | Exactly one per customer |
| `lastContactedOn` | date | |

### Staff
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'EMP-001'` | |
| `companyId` | → Company | |
| `name` | string | Short form "Bongani Z." is derived, never stored |
| `role` | `'director' \| 'sales-manager' \| 'sales-rep' \| 'foreman' \| 'bookkeeper' \| 'factory-lead'` | Drives what they may do (see capabilities) |
| `jobTitle` | string | Display title, for example "Sales Manager". It also sets the user's app role (data/permissions.js): Managing Director → Owner, Sales Manager → Sales manager, Sales Rep → Sales rep, Foreman → Operations, Bookkeeper → Finance, Factory Lead → Factory |
| `dept` | `'Sales' \| 'Operations' \| 'Admin' \| 'Factory'` | |
| `employment` | `'Permanent' \| 'Fixed-term' \| 'Contractor'` | |
| `joinedOn`, `leftOn` | date | `leftOn` set = inactive (the Deleted tab) |
| `exitReason` | string | Required when `leftOn` is set |
| `phone`, `email` | string | |
| capabilities *(derived)* | | `isFinance`: bookkeeper. `canSell`: sales roles. `canBuild`: factory lead. Inspecting is a user permission (below). |

Supporting staff records the Staff screen already shows: `StaffFile { id, staffId, kind, name, sizeKb, uploadedOn }` and `ProjectRate { id, role, basis, baseRate, otRate, perDiem, mileage, effectiveOn }`.

### User (app login)
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'U-01'` | |
| `staffId` | → Staff | Name and email come from the staff record |
| `username` | string | |
| `permissions` | `{ inspect: boolean }` | Defaults from the staff role: foremen and sales managers may submit inspections |
| `lastLoginAt` | datetime | |
| `active` | boolean | |

### Job (the spine)
| Field | Type | Notes |
| --- | --- | --- |
| `seq` | number | `124` → `MG-0124`. The job's only identifier |
| `companyId` | → Company | |
| `customerId` | → Customer | |
| `contactId` | → Contact | Of the same customer |
| `repId` | → Staff | A sales role |
| `title` | string | "Roof waterproofing — blocks A & B" |
| `site` | `{ street, suburb, city, region }` | The one place a job's location lives. Short "area" = suburb, else city |
| `parentSeq` | number? | Set on a warranty claim: the job it is claiming against |
| `warrantyId` | → Warranty? | Set on a warranty claim: the warranty it claims under |
| `exit` | `{ kind: 'lost' \| 'cancelled', on, reason }?` | |
| `schedule` | `{ start, days, foremanId }?` | Booking. `end` *(derived)* = start + days in working days |
| `progress` | `[{ on, byId, pct, note }]` | Dated progress updates from site. Current progress = the latest one (0 if none). Started on = the first one |
| `completion` | `{ on, qcById, customerSignOff: boolean }?` | The completion record. The `completed` stage comes from it |
| `onHold` | `{ reason }?` | Feeds the "Delayed" project status together with the dates |
| stage, stage dates, type label, value, delivery status *(derived)* | | See helpers |

Type label rule *(derived)*: warranty claim (has `parentSeq`) → "Warranty Claim"; customer
`kind` homeowner → "Home Owner"; customer has an earlier job → "Repeat Customer"; else "New Customer".

### Enquiry (one per job)
| Field | Type | Notes |
| --- | --- | --- |
| `seq` | → Job | Same number as the job: the enquiry is the job's first stage |
| `receivedAt` | datetime | The job's creation time. No event may be earlier |
| `source` | `'Phone' \| 'Email' \| 'Website' \| 'Referral' \| 'Walk-in'` | |
| `description` | string | |
| `warrantyRequested` | boolean | Customer asked for a warranty on this work |
| `events` | `[{ at, kind, byId, note }]` | Calls, emails, notes, site visits. Stage changes are added to the timeline from the documents, not stored twice |

### Inspection
| Field | Type | Notes |
| --- | --- | --- |
| `seq`, `n` | → Job, 1… | `IR-0124-1` |
| `inspectorId` | → Staff | Their user must have the `inspect` permission |
| `scheduledOn`, `completedOn` | date | |
| `status` | `'Draft' \| 'Submitted' \| 'Approved' \| 'Rejected'` | |
| `findings` | string | |
| `files` | number | Attached photos and documents |

Inspection is optional: a job may go straight from enquiry to quote.

### Quote (with versions and line items)
| Field | Type | Notes |
| --- | --- | --- |
| `seq` | → Job | One quote per job: `Q-0124` |
| `templateId` | → QuoteTemplate | |
| `versions` | `[QuoteVersion]` | Ordered v1, v2… |

`QuoteVersion`
| Field | Type | Notes |
| --- | --- | --- |
| `v` | number | |
| `issuedOn`, `validUntil` | date | |
| `preparedById` | → Staff | |
| `acceptedOn`, `declinedOn` | date? | At most one version per quote is accepted; issuing a new version supersedes the earlier ones *(derived status: Draft / Sent / Superseded / Accepted / Declined / Expired)* |
| `lines` | `[QuoteLine]` | |

`QuoteLine`
| Field | Type | Notes |
| --- | --- | --- |
| `productCode` | → Product | |
| `qty` | number | |
| `discountPct` | number | Default 0 |
| `description` | string? | Defaults to the product's description |
| unit price *(derived)* | | Catalogue price on the version's issue date, less the discount |
| `belowCost` | `{ reason }?` | Required if the net price is below the product's cost |

Quote value *(derived)* = sum of lines on the version that counts: the accepted version
if there is one, otherwise the latest one issued.

### Product
| Field | Type | Notes |
| --- | --- | --- |
| `code` | `'MB-101'` | |
| `companyId` | → Company | |
| `category` | string | Membranes, Primers, Flashings… |
| `type` | `'Physical' \| 'Service' \| 'Labour'` | Only physical products carry stock |
| `description`, `unit` | string | |
| `price`, `cost` | cents | Ex VAT. A price below cost needs `belowCost: { reason }` on the product |
| `priceHistory` | `[{ from, until, price, cost }]` | Earlier prices, so older quote versions keep the price of their day. `price`/`cost` are the current ones |
| `supplierId` | → Supplier? | |
| `sage` | `{ item, salesAccount, status: 'Synced' \| 'Pending' \| 'Error', syncedAt }` | |
| `current`, `public`, `depositRequired` | boolean | |
| `minQty`, `reorderLevel` | number | `reorderLevel` drives Low Stock |
| `kit` | `[{ productCode, qty }]?` | Kits and components (the Products sub-tabs) |
| `variants` | `[{ id, label }]?` | |
| stock on hand *(derived)* | | Sum of its stock movements, per store and in total |

### StockMovement
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'MV-0184'` | |
| `at` | datetime | |
| `kind` | `'Opening' \| 'Receive' \| 'Transfer' \| 'Dispatch' \| 'Return' \| 'Sell' \| 'Adjust'` | |
| `productCode` | → Product | Physical only |
| `qty` | number | Signed, from the store's point of view. A transfer is two movements (out of one store, into another) with the same `docRef` |
| `storeId` | → Store | |
| `seq` | → Job | **Required** for dispatches and returns; empty for receipts, transfers, sales, opening balances and adjustments |
| `poId` | → PurchaseOrder? | Receipts of stock |
| `staffId` | → Staff | |
| `docRef` | string | `RCV-0042`, `TFR-0028`, `DSP-0124-1`, `SEL-0084`, `RTN-0018`, `ST-2026-04` |
| `reason` | string? | Required for returns and adjustments |

Supporting stock records the Stock Control screen already shows: `Supplier { id, name, contactName, email, phone, termsDays, active }`,
`Store { id, name, kind, street, city, managerId, bays: [{ code, category, capacityPct }] }`,
`PurchaseOrder { id, supplierId, storeId, orderedOn, lines: [{ productCode, qty, unitCost }], status }`.
Supplier balances are derived from purchase orders.

### Build (factory)
| Field | Type | Notes |
| --- | --- | --- |
| `seq`, `n` | → Job, 1… | `PB-0124-1` |
| `productCode` | → Product | What is built |
| `description` | string | |
| `dept` | string | |
| `stage` | `'Pending' \| 'In Build' \| 'QC' \| 'Ready' \| 'Dispatched'` | |
| `dueOn` | date | |
| `materialsReceived` | boolean | |
| `completedOn` | date? | |

Builds exist only on accepted jobs. Factory tabs are filters: Pending = accepted jobs whose
builds haven't started; Current = builds not yet Ready; Not Invoiced = Ready or Dispatched
builds whose job has no final invoice.

### Invoice
| Field | Type | Notes |
| --- | --- | --- |
| `seq`, `n` | → Job, 1… | `INV-0124-01` |
| `kind` | `'Deposit' \| 'Progress' \| 'Final' \| 'Warranty'` | |
| `issuedOn` | date | |
| `dueOn` | date | Issue date + the customer's terms |
| `lines` | `[{ description, amount }]` | Cents, ex VAT. A deposit line is the company's `depositPct` of the accepted quote value |
| `sage` | `{ ref, status: 'Synced' \| 'Pending' \| 'Error', syncedAt, error }?` | The Sage Invoices screen lists invoices that have this |
| net, VAT, total *(derived)* | | Net = sum of lines. VAT = round(net × rate), once per invoice. Total = net + VAT |
| allocated *(derived)* | | Sum of receipt allocations to this invoice |
| balance *(derived)* | | Total − allocated |
| status *(derived)* | | Paid (balance 0) · Partial (0 < allocated < total) · Overdue (balance > 0 and due before TODAY) · Unpaid |
| aging bucket *(derived)* | | From the due date: current, 1–30, 31–60, 61–90, 90+ |

Rules: no invoice on a lost or cancelled job, or on a job without an accepted quote, except
`kind: 'Warranty'` on a warranty claim job, which must be R0.

### Receipt
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'RCT-0184'` | |
| `customerId` | → Customer | |
| `receivedOn` | date | |
| `bank` | string | "FNB Business — 6230xxxx" |
| `reference` | string | "EFT 02/05" |
| `amount` | cents | VAT inclusive (money received) |
| `allocations` | `[{ invoice: 'INV-0124-01', amount }]` | Sum ≤ amount; only to this customer's invoices |
| unallocated *(derived)* | | amount − allocations |

Debtor follow-ups stay a small record: `DebtorNote { invoice, at, byId, method, note }`.
The interaction count is derived from it. Statements are derived per customer per month.

### Warranty
| Field | Type | Notes |
| --- | --- | --- |
| `seq` | → Job | The completed job it covers: `W-0124` |
| `product` | string | "10-Year Roofing" |
| `years` | number | |
| `startOn` | date | The job's completion date |
| `maintenanceMonths` | number | Interval between required maintenance visits |
| `lastMaintenanceOn` | date? | |
| end date, next maintenance, status *(derived)* | | Expired (end < TODAY, drops out of maintenance) · Overdue (next maintenance before TODAY) · Due soon (within 60 days) · Up to date |

### SalesTarget
| Field | Type | Notes |
| --- | --- | --- |
| `id` | `'ST-2026-018'` | |
| `repId` | → Staff? | Empty = company target |
| `period` | `{ year, month }` | Monthly only. Quarterly and annual targets are never stored: they are the sum of the rep's monthly targets in the financial quarter or year (`targetRollups`) |
| `salesTarget`, `quoteTarget` | cents | Ex VAT. Sales = value of quotes accepted in the period, ex VAT |
| `draft` | boolean | |
| actuals, progress, status *(derived)* | | Draft · Active (period includes TODAY) · Achieved / Missed (period ended) |

### Reference data the screens already have
Quote templates, template items and logos, master-data lists (sources, regions, categories),
report definitions and the Products price-update / Sage-sync tabs stay as small lists. Where
they repeat a product or job they link by ID.

## How the pieces link

```
Company ─< Customer, Staff, Product, Job
Customer ─┬─< Contact (one primary)
          ├─< Receipt ─< allocation >─ Invoice
          └─< Job (MG-0124) ─┬─ Enquiry (1:1, events)
                              ├─< Inspection (IR-0124-n)
                              ├─  Quote (Q-0124) ─< Version ─< Line >─ Product
                              ├─< Build (PB-0124-n) >─ Product
                              ├─< Invoice (INV-0124-nn) ── sage ref
                              ├─< StockMovement (dispatch/return) >─ Product, Store
                              ├─  Warranty (W-0124)
                              └─< Job (warranty claim, parentSeq) ──> Warranty
Staff ─┬─ User
       └─ rep / foreman / inspector / preparer / mover on the records above
SalesTarget >─ Staff (optional)
```

## Files

```
app/data/
  config.js          TODAY, STAGES and stage groups
  ids.js             document number formatting from job.seq and the company prefix
  money.js           cents maths, per-invoice VAT, formatMoney
  dataset.js         the one dataset, written by seed/generate.js
  seed/generate.js   builds dataset.js from compact job specs and checks the seeding rules (npm run seed)
  seed/summary.js    prints counts per entity and stage; output kept in seed/SUMMARY.txt
  helpers/           derived values, one file per area (step 4)
  index.js           exports everything; the page loads it as a module and puts it on window.MG
  SCHEMA.md, ASSUMPTIONS.md
app/tests/           node --test: unit tests per helper, and reconcile.test.js
```

The data and helpers are plain ES modules with no browser or React code, so the screens
(via `window.MG`) and the Node tests read exactly the same thing.
