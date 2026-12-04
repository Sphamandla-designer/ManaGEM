# Assumptions to confirm with the client

These shape the prototype's data. Each one is in a single place in the code, so changing it
later is a small edit.

## Given in the brief

1. **Deposit on acceptance.** Accepting a quote raises a deposit invoice (`INV-…-01`).
   The deposit is `DEPOSIT_RATE` of the accepted quote value. The prototype assumes 50%.
2. **Inspection is optional.** A job can go from enquiry straight to quote.
3. **Warranty claims are child jobs.** A claim is its own job with `parentSeq` (the job that
   was warranted) and `warrantyId`. If invoiced at all, it gets a single R0 Warranty invoice.
   Claims are left out of the win rate.
4. **Partial payment.** One invoice can be paid by several receipts, and one receipt can
   pay several invoices of the same customer.

## Added while designing the schema

5. **Today is fixed at 6 May 2026** for every relative date, period and aging figure.
6. **Amounts are stored ex VAT, VAT at 15%.** Invoice totals, balances, receipts and
   debtors are VAT-inclusive, as the Sage screen shows today.
7. **Due date = issue date + customer terms.** Credit customers 30 days, cash customers on issue.
8. **Aging is counted from the due date**, in days after it: current (not yet due),
   1–30, 31–60, 61–90, 90+.
9. **A job is "invoiced" when its final invoice is issued**, and "paid" when every invoice on
   it has a zero balance. A deposit invoice alone does not move the job past "accepted".
10. **Quote value** is the accepted version, or the latest issued version if none is accepted.
    Superseded versions don't count twice.
11. **Quote line prices** come from the catalogue price on the day the version was issued.
    A line may carry a discount. A net price below cost needs a written reason.
12. **Warranty starts on the job's completion date.** "Due soon" means the next maintenance
    visit falls within 60 days of today. Expired warranties have no maintenance status.
13. **Who may inspect:** foremen and sales managers. The bookkeeper is the finance user.
14. **Stock on hand is the sum of movements**, starting from an opening balance (stock take).
    Low stock = on hand at or below the product's reorder level.
15. **Customer type label** (Warranty Claim, Home Owner, Repeat Customer, New Customer) is
    worked out from the job and the customer's history rather than stored.

## Open definitions (need a decision; the defaults below are used until then)

- **Open enquiry**: a job in enquiry, inspection or quote that hasn't been lost or cancelled.
- **Sales (dashboard and targets)**: value of quotes accepted in the period, ex VAT.
- **Opportunities**: value of quotes issued and still open (not accepted, declined, expired or exited).
