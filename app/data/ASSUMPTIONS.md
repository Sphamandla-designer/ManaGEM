# Assumptions to confirm with the client

These shape the prototype's data. Each one is in a single place in the code, so changing it
later is a small edit.

## Given in the brief

1. **Deposit on acceptance — NEEDS CLIENT CONFIRMATION.** Accepting a quote raises a
   deposit invoice (`INV-…-01`) for the company's `depositPct` of the accepted quote value.
   The prototype uses **50%**. Both the rule and the percentage need the client's confirmation.
2. **Inspection is optional.** A job can go from enquiry straight to quote.
3. **Warranty claims are child jobs.** A claim is its own job with `parentSeq` (the job that
   was warranted) and `warrantyId`. Its only invoice, if any, is a R0 Warranty invoice.
   Claims are left out of the win rate.
4. **Partial payment.** One invoice can be paid by several receipts, and one receipt can
   pay several invoices of the same customer.

## Decided on review

5. **Job prefix** is a company setting, default `MG-`.
6. **Open enquiry** = a job in enquiry, inspection or quote that hasn't been lost or cancelled.
7. **Sales** (dashboard and targets) = value of quotes accepted in the period, ex VAT.
   Screen labels stay as they are.
8. **Finance** is a user access level for the bookkeeper, shown with the existing neutral badge.
9. **Inspecting is a permission** on the user. By default foremen and sales managers have it.

10a. **Financial year — NEEDS CLIENT CONFIRMATION.** "This year" and quarters follow the
    company's financial year (`fyStartMonth`). The prototype assumes it starts in **January**.
10b. **Weeks run Monday to Sunday.**
10c. **Completed without the customer's sign-off** stays in the completed stage and is flagged
    "awaiting sign-off".

## Made while building the data

10. **Today is fixed at 6 May 2026** for every relative date, period and aging figure.
11. **Money is integer cents, ex VAT when stored.** VAT (15%, a company setting) is worked
    out once per invoice on its net total and rounded to the cent. Invoice totals,
    balances, receipts and debtors are VAT-inclusive, as the Sage screen shows today.
12. **Due date = issue date + customer terms.** Credit customers 30 days, cash customers 7 days.
13. **Aging is counted from the due date**, in days after it: current (not yet due),
    1–30, 31–60, 61–90, 90+.
14. **A job is "invoiced" when its final invoice is issued**, and "paid" when every invoice
    on it has a zero balance. A deposit invoice alone does not move the job past "accepted".
15. **"Completed" comes from the completion record** (date, QC by, customer sign-off).
    A job can be completed without the customer's sign-off; the record shows which.
16. **Progress is the latest dated update from site.** A job counts as started from its
    first progress update.
17. **Quote value** is the accepted version, or the latest issued version if none is accepted.
    Superseded versions don't count twice. A quote is "expired" when its latest version's
    `validUntil` has passed without acceptance; expired quotes leave Opportunities but the
    job stays in the quote stage until it is marked lost.
18. **Quote line prices** come from the catalogue price on the day the version was issued.
    A line may carry a discount. A net price below cost needs a written reason.
19. **Warranty starts on the job's completion date.** "Due soon" means the next maintenance
    visit, or the warranty's end date, falls within 60 days of today (60 days counts).
    Expired warranties have no maintenance status.
20. **Stock on hand is the sum of movements**, starting from an opening stock take.
    Low stock = physical, current product with on hand at or below its reorder level.
    Every dispatch and return names a job; receipts, transfers, counter sales and
    stock-take adjustments don't.
21. **Customer type label** (Warranty Claim, Home Owner, Repeat Customer, New Customer) is
    worked out from the job and the customer's history rather than stored.
22. **Delivery status** on project cards: Scheduled (not started), On Track (started, end date
    not passed), Delayed (end date passed, or on hold, and not completed), Final QC (progress
    90% or more, not completed), Completed.
23. **No customer contact may share a name or phone number with a staff member**, past or
    present. Contacts that did (Gareth Fourie, Farai Chikore, Kevin Reddy and several phone
    numbers) were renamed or renumbered. Supplier contacts that shared staff names were renamed too.
