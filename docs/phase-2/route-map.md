# Phase 2 · Step 1 — old route → new route

Generated from `app/src/routes.js`. Opening an old address rewrites it to the new one (`resolveRoute`), so bookmarks keep working. `tests/navigation.test.js` checks every row.

| Old route | Old page | New route | Where it lives now | Notes |
|---|---|---|---|---|
| `#login` | Login | unchanged | — |  |
| `#dashboard` | Dashboard | unchanged | Home / Dashboard |  |
| `#customers` | Customers | unchanged | Sell / Customers |  |
| `#contacts` | Customer Contacts | `#customers/contacts` | Sell / Customers |  |
| `#warranties` | Warranties | `#customers/warranties` | Sell / Customers |  |
| `#new-enquiry` | New Enquiry | unchanged | Sell / Enquiries / New enquiry | + New menu in the header (no longer in the sidebar) |
| `#enquiries` | Open Enquiries | unchanged | Sell / Enquiries |  |
| `#closed` | Closed Enquiries | `#enquiries/won` | Sell / Enquiries | Won tab; Lost tab holds lost and cancelled |
| `#invoices` | Invoices | unchanged | Money / Invoices |  |
| `#sage` | Accounting Sync | `#invoices` | Money / Invoices | Sync column + banner; connection moved to Settings › Integrations |
| `#inspections` | Inspection Reports | unchanged | Deliver / Inspections |  |
| `#targets` | Sales Targets | unchanged | Insights / Targets |  |
| `#templates` | Quote Templates | `#settings/quote-templates` | Settings / Quote templates |  |
| `#template-items` | Quote Templates › Items | `#settings/quote-templates/items` | Settings / Quote templates |  |
| `#template-logos` | Quote Templates › Logos | `#settings/quote-templates/logos` | Settings / Quote templates |  |
| `#reports` | Reports | unchanged | Insights / Reports |  |
| `#sales-master-data` | Sales › Master Data | `#settings/master-data` | Settings / Master data | Merged into the one Master data page |
| `#debtors` | Debtors Management | unchanged | Money / Debtors |  |
| `#debtors-receipts` | Debtors › Customer Receipts | `#debtors/receipts` | Money / Debtors |  |
| `#debtors-statements` | Debtors › Customer Statements | `#debtors/statements` | Money / Debtors |  |
| `#products` | Products & Pricing | unchanged | Stock / Products |  |
| `#product-variations` | Products › Variations | `#products/variations` | Stock / Products |  |
| `#product-components` | Products › Components | `#products/components` | Stock / Products |  |
| `#product-kits` | Products › Kits | `#products/kits` | Stock / Products |  |
| `#product-price-changes` | Products › Price Changes | `#products/price-changes` | Stock / Products |  |
| `#product-sync` | Products › Sync with Sage | `#products/sync` | Stock / Products |  |
| `#projects` | Projects Module | `#site-jobs` | Deliver / Site jobs |  |
| `#projects-current` | Projects › Current Jobs | `#site-jobs` | Deliver / Site jobs |  |
| `#projects-pending` | Projects › Pending | `#site-jobs/pending` | Deliver / Site jobs |  |
| `#projects-closed` | Projects › Closed | `#site-jobs/closed` | Deliver / Site jobs |  |
| `#projects-deleted` | Projects › Deleted | `#site-jobs/deleted` | Deliver / Site jobs |  |
| `#projects-reports` | Projects › Projects Reports | `#site-jobs/reports` | Deliver / Site jobs |  |
| `#bookings` | Projects › Bookings | `#schedule` | Deliver / Schedule |  |
| `#bookings-reports` | Projects › Booking Reports | `#schedule/reports` | Deliver / Schedule |  |
| `#bookings-calendar` | Projects › Calendar | `#schedule/calendar` | Deliver / Schedule |  |
| `#bookings-sage` | Projects › Sage Imports | `#schedule/sage-imports` | Deliver / Schedule |  |
| `#bookings-settings` | Projects › Sage Settings | `#settings/integrations` | Settings / Integrations | Sage booking settings card |
| `#factory` | Factory | `#factory-builds` | Deliver / Factory builds |  |
| `#stock` | Stock Control | `#inventory` | Stock / Inventory |  |
| `#stock-suppliers` | Stock › Suppliers | `#inventory/suppliers` | Stock / Inventory |  |
| `#stock-pos` | Stock › Purchase Orders | `#inventory/purchase-orders` | Stock / Inventory |  |
| `#stock-warehouses` | Stock › Stores / Warehouses | `#inventory/stores` | Stock / Inventory | Stores tab: stores table |
| `#stock-bays` | Stock › Store Bays | `#inventory/stores` | Stock / Inventory | Stores tab: bays table under the stores |
| `#stock-movements` | Stock › Stock Movements | `#inventory/movements` | Stock / Inventory |  |
| `#stock-receive` | Stock › Receive | `#inventory/receive` | Stock / Inventory / Receive | Adjust stock menu → Receive |
| `#stock-transfer` | Stock › Transfer | `#inventory/transfer` | Stock / Inventory / Transfer | Adjust stock menu → Transfer |
| `#stock-dispatch` | Stock › Dispatch | `#inventory/dispatch` | Stock / Inventory / Dispatch | Adjust stock menu → Dispatch |
| `#stock-sell` | Stock › Sell | `#inventory/sell` | Stock / Inventory / Sell | Adjust stock menu → Sell |
| `#stock-returns` | Stock › Returns | `#inventory/returns` | Stock / Inventory / Returns | Adjust stock menu → Returns |
| `#stock-take` | Stock › Stock Take | `#inventory/stock-take` | Stock / Inventory / Stock take | Adjust stock menu → Stock take |
| `#staff` | Staff Records | `#settings/team` | Settings / Team |  |
| `#staff-files` | Staff › Staff Files | `#settings/team/files` | Settings / Team |  |
| `#staff-rates` | Staff › Project Rates | `#settings/team/rates` | Settings / Team |  |
| `#staff-inactive` | Staff › Inactive / Deleted | `#settings/team/inactive` | Settings / Team |  |
| `#staff-master` | Staff › Master Data | `#settings/master-data` | Settings / Master data | Merged into the one Master data page |
| `#companies` | My Companies | `#settings/company` | Settings / Company | Gear menu → Company |
| `#users` | Manage Users | `#settings/users` | Settings / Users & roles |  |
| `#master-data` | Admin › Master Data | `#settings/master-data` | Settings / Master data | Merged into the one Master data page |
| `#settings` | Settings | `#settings/company` | Settings / Company | Gear in the sidebar footer |
| `#customer-detail` | Customer Detail | unchanged | Sell / Customers / Customer |  |
| `#enquiry-detail` | Enquiry detail | unchanged | Sell / Enquiries / MG-0122 |  |

**Prefix redirects:** `#sales-master-new-<list>` → `#master-data-new-<list>`, `#sales-master-edit-<list>` → `#master-data-edit-<list>`.

**Form routes** (`product-new`, `po-edit`, `staff-new`, `target-edit` …) keep their addresses; their breadcrumbs now read Group / Page / Record, e.g. Stock / Products / New product.

## New routes

| Route | Page |
|---|---|
| `#tasks` | Home / My tasks |
| `#quotes` | Sell / Quotes |
| `#quotes/accepted` | Sell / Quotes |
| `#quotes/declined` | Sell / Quotes |
| `#quotes/expired` | Sell / Quotes |
| `#quotes/all` | Sell / Quotes |
| `#enquiries/won` | Sell / Enquiries |
| `#enquiries/lost` | Sell / Enquiries |
| `#enquiries/all` | Sell / Enquiries |
| `#invoices/sync-issues` | Money / Invoices |
| `#inventory/stores` | Stock / Inventory |
| `#settings/company` | Settings / Company |
| `#settings/integrations` | Settings / Integrations |
| `#factory-builds/pending` · `/product-builds` · `/current` · `/not-invoiced` · `/completed` | Deliver / Factory builds (tabs now have addresses) |
| `#settings/users/roles` | Settings / Users & roles (Roles & permissions tab) |
