// Wraps the plain dataset with lookup maps. Every helper takes this `db` first.
export const makeDb = (data) => {
  const by = (list, key) => new Map((list || []).map((x) => [x[key], x]));
  const group = (list, key) => {
    const m = new Map();
    for (const x of list || []) { const k = x[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    return m;
  };
  return {
    ...data,
    company: data.companies[0],
    customerById: by(data.customers, 'id'),
    contactById: by(data.contacts, 'id'),
    staffById: by(data.staff, 'id'),
    userByStaff: by(data.users, 'staffId'),
    jobBySeq: by(data.jobs, 'seq'),
    enquiryBySeq: by(data.enquiries, 'seq'),
    quoteBySeq: by(data.quotes, 'seq'),
    productByCode: by(data.products, 'code'),
    warrantyById: by(data.warranties, 'id'),
    warrantyBySeq: by(data.warranties, 'seq'),
    storeById: by(data.stores, 'id'),
    supplierById: by(data.suppliers, 'id'),
    inspectionsBySeq: group(data.inspections, 'seq'),
    invoicesBySeq: group(data.invoices, 'seq'),
    buildsBySeq: group(data.builds, 'seq'),
    movementsByProduct: group(data.stockMovements, 'productCode'),
    jobsByCustomer: group(data.jobs, 'customerId'),
    invoiceByNo: new Map((data.invoices || []).map((i) => [i.no, i])),
  };
};
