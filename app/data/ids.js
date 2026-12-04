// Document numbers, all formatted from the job's sequence number and the company prefix.
const pad = (n, w = 4) => String(n).padStart(w, '0');

export const jobNo = (company, seq) => `${company.jobPrefix}${pad(seq)}`;
export const quoteNo = (seq) => `Q-${pad(seq)}`;
export const quoteVersionNo = (seq, v) => `Q-${pad(seq)} v${v}`;
export const inspectionNo = (seq, n) => `IR-${pad(seq)}-${n}`;
export const invoiceNo = (seq, n) => `INV-${pad(seq)}-${pad(n, 2)}`;
export const buildNo = (seq, n) => `PB-${pad(seq)}-${n}`;
export const warrantyNo = (seq) => `W-${pad(seq)}`;
export const dispatchNo = (seq, n) => `DSP-${pad(seq)}-${n}`;

/** 'INV-0124-01' -> { seq: 124, n: 1 } */
export const parseInvoiceNo = (no) => {
  const m = /^INV-(\d+)-(\d+)$/.exec(no);
  return m ? { seq: Number(m[1]), n: Number(m[2]) } : null;
};
