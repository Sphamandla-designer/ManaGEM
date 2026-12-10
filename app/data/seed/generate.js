// Builds app/data/dataset.js: the prototype's one dataset.
//   node app/data/seed/generate.js
// Deterministic: no randomness, no clock. Jobs are written as compact specs below; the
// documents that hang off each job (quote lines, deposit and final invoices, receipts, Sage
// sync, dispatches) are worked out from them so they can't disagree. The script validates the
// seeding rules from the brief and refuses to write the file if any fails.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TODAY, SELLING_ROLES } from '../config.js';
import { makeDb } from '../helpers/db.js';
import { addDays, addMonths, workdayEnd, isWeekend } from '../helpers/dates.js';
import { invoiceNo, warrantyNo } from '../ids.js';
import { pctOf } from '../money.js';
import { versionValue, acceptedVersion } from '../helpers/quotes.js';
import { invoiceTotal, invoiceBalance } from '../helpers/invoices.js';
import { jobStage } from '../helpers/jobs.js';
import { stockOnHand } from '../helpers/stock.js';
import { priceOn } from '../helpers/catalogue.js';

const R = (rands) => Math.round(rands * 100); // rands → cents
const CO = 'CO-01';

// ---------------------------------------------------------------- company
const companies = [{ id: CO, name: 'ManaGEM', jobPrefix: 'MG-', accounting: 'Sage', vatRatePct: 15, depositPct: 50, fyStartMonth: 1 }];

// ---------------------------------------------------------------- staff
const staff = [
  ['EMP-001', 'Liam Botha', 'director', 'Managing Director', 'Admin', 'Permanent', '2020-01-12', '+27 82 555 0017', 'liam@managem.co.za'],
  ['EMP-002', 'Kagiso Dube', 'sales-manager', 'Sales Manager', 'Sales', 'Permanent', '2021-04-04', '+27 83 555 0023', 'kagiso@managem.co.za'],
  ['EMP-003', 'Zanele Ndlovu', 'sales-rep', 'Sales Rep', 'Sales', 'Permanent', '2022-09-18', '+27 71 555 0015', 'zanele@managem.co.za'],
  ['EMP-004', 'Johan Venter', 'sales-rep', 'Sales Rep', 'Sales', 'Fixed-term', '2023-02-02', '+27 84 555 0025', 'johan@managem.co.za'],
  ['EMP-005', 'Sizwe Mthembu', 'foreman', 'Foreman', 'Operations', 'Permanent', '2019-03-15', '+27 82 555 0020', 'sizwe@managem.co.za'],
  ['EMP-006', 'Bongani Zulu', 'foreman', 'Foreman', 'Operations', 'Permanent', '2021-08-08', '+27 83 555 0024', 'bongani@managem.co.za'],
  ['EMP-007', 'Ruan Coetzee', 'foreman', 'Foreman', 'Operations', 'Contractor', '2020-10-22', '+27 82 555 0018', 'ruanc@managem.co.za'],
  ['EMP-008', 'Priya Govender', 'bookkeeper', 'Bookkeeper', 'Admin', 'Permanent', '2018-06-10', '+27 71 555 0016', 'priya@managem.co.za'],
  ['EMP-009', 'Gareth Fourie', 'factory-lead', 'Factory Lead', 'Factory', 'Permanent', '2017-02-01', '+27 83 555 0021', 'gareth@managem.co.za'],
  ['EMP-010', 'Farai Chikore', 'sales-rep', 'Sales Rep', 'Sales', 'Permanent', '2019-05-12', '+27 72 555 0026', 'farai@managem.co.za', '2024-09-30', 'Resigned'],
  ['EMP-011', 'Kevin Reddy', 'foreman', 'Foreman', 'Operations', 'Permanent', '2020-03-04', '+27 73 555 0027', 'kevin@managem.co.za', '2025-01-15', 'Retrenched'],
  ['EMP-012', 'Carla Viljoen', 'sales-rep', 'Sales Rep', 'Sales', 'Permanent', '2021-11-18', '+27 74 555 0028', 'carla@managem.co.za', '2026-03-02', 'Resigned'],
].map(([id, name, role, jobTitle, dept, employment, joinedOn, phone, email, leftOn, exitReason]) =>
  ({ id, companyId: CO, name, role, jobTitle, dept, employment, joinedOn, leftOn: leftOn || null, exitReason: exitReason || null, phone, email }));

const staffFiles = [
  ['F-2026-042', 'EMP-005', 'Contract', 'Employment Contract 2024.pdf', 420, '2024-01-12'],
  ['F-2026-041', 'EMP-006', 'ID Document', 'ID copy.pdf', 180, '2021-08-08'],
  ['F-2026-040', 'EMP-007', 'Certificate', 'Working at Heights 2026.pdf', 260, '2026-02-03'],
  ['F-2026-039', 'EMP-001', 'Contract', 'Employment Contract.pdf', 410, '2020-01-12'],
  ['F-2026-038', 'EMP-008', 'Tax', 'IRP5 2025.pdf', 95, '2025-03-14'],
  ['F-2026-037', 'EMP-009', 'Certificate', 'First Aid Level 2.pdf', 310, '2025-11-20'],
  ['F-2026-036', 'EMP-003', 'Performance', 'Q1 2026 review.pdf', 140, '2026-04-08'],
].map(([id, staffId, kind, name, sizeKb, uploadedOn]) => ({ id, staffId, kind, name, sizeKb, uploadedOn }));

const projectRates = [
  ['PR-001', 'Foreman', 'Hourly', 320, 480, 280, 4.5],
  ['PR-002', 'Applicator', 'Hourly', 180, 270, 220, 4.5],
  ['PR-003', 'General Worker', 'Daily', 450, 0, 180, 0],
  ['PR-004', 'Sales Rep', 'Monthly', 0, 0, 350, 4.5],
  ['PR-005', 'Factory Hand', 'Hourly', 165, 248, 0, 0],
  ['PR-006', 'Contract Foreman', 'Daily', 2800, 0, 350, 4.5],
].map(([id, role, basis, base, ot, perDiem, mileage]) =>
  ({ id, role, basis, baseRate: R(base), otRate: R(ot), perDiem: R(perDiem), mileage: R(mileage), effectiveOn: '2026-01-01' }));

// Users. Their app role comes from the staff job title (data/permissions.js); foremen,
// sales managers and the director may submit inspections.
const users = [
  ['U-01', 'EMP-001', 'lbotha', '2026-05-06T09:14', true],
  ['U-02', 'EMP-002', 'kdube', '2026-05-06T08:45', true],
  ['U-03', 'EMP-003', 'zndlovu', '2026-05-06T07:12', true],
  ['U-04', 'EMP-004', 'jventer', '2026-05-05T16:22', true],
  ['U-05', 'EMP-005', 'smthembu', '2026-05-03T06:50', true],
  ['U-06', 'EMP-006', 'bzulu', '2026-05-06T07:30', true],
  ['U-07', 'EMP-007', 'rcoetzee', '2026-05-05T17:05', true],
  ['U-08', 'EMP-008', 'pgovender', '2026-05-06T08:02', true],
  ['U-09', 'EMP-009', 'gfourie', '2026-04-15T10:40', true],
  ['U-10', 'EMP-012', 'cviljoen', '2026-02-27T15:31', false],
].map(([id, staffId, username, lastLoginAt, active]) => {
  const role = staff.find((s) => s.id === staffId).role;
  return { id, staffId, username, permissions: { inspect: ['foreman', 'sales-manager', 'director'].includes(role) }, lastLoginAt, active };
});

// ---------------------------------------------------------------- customers & contacts
const addr = (street, suburb, city, region) => ({ street, suburb, city, region });
const customers = [
  ['C-1033', 'Bluewater Craft', 'Bluewater Craft Yachts', 'business', 'Cash', 'BWC001', addr('3 Thesen Quay', 'Thesen Islands', 'Knysna', 'Western Cape'), true],
  ['C-1034', 'Silverleaf Property', 'Silverleaf Property Trust', 'business', 'Credit', 'SPT008', addr('210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), true],
  ['C-1035', 'Ukhozi Build', 'Ukhozi Build CC', 'business', 'Cash', 'UKB007', addr('15 Old Pretoria Rd', 'Midrand', 'Johannesburg', 'Gauteng'), true],
  ['C-1036', 'Stonebridge Body Corporate', 'Stonebridge Body Corporate', 'body-corporate', 'Credit', 'SBC011', addr('9 Tyrwhitt Ave', 'Rosebank', 'Johannesburg', 'Gauteng'), true],
  ['C-1037', 'Horizon Crest Holdings', 'Horizon Crest Holdings (Pty) Ltd', 'business', 'Credit', 'HZC004', addr('1 Burnett St', 'Hatfield', 'Pretoria', 'Gauteng'), true],
  ['C-1038', 'Marula Creek Lodge', 'Marula Creek Lodge', 'business', 'Cash', 'MCL003', addr('Plot 14, R40', 'White River', 'Mbombela', 'Mpumalanga'), true],
  ['C-1039', 'Harbourview Primary School', 'Harbourview Primary School', 'school', 'Cash', 'HVS001', addr('9 Harbour Rd', 'Hout Bay', 'Cape Town', 'Western Cape'), true],
  ['C-1040', 'Riverbend Sports Club', 'Riverbend Sports Club', 'business', 'Credit', 'RVB002', addr('12 Riverbend Dr', 'Fourways', 'Johannesburg', 'Gauteng'), true],
  ['C-1041', 'Kloofview Estates', 'Kloofview Estates', 'body-corporate', 'Credit', 'KLV001', addr('3 Kloof Rd', 'Bantry Bay', 'Cape Town', 'Western Cape'), true],
  ['C-1042', 'Ridgeline Group', 'Ridgeline Group (Pty) Ltd', 'business', 'Credit', 'RDG001', addr('28 Wildfig Rd', 'Sandton', 'Johannesburg', 'Gauteng'), true],
  ['C-1043', 'Baobab Properties', 'Baobab Properties (Pty) Ltd', 'business', 'Credit', 'BAO002', addr('5 Rivonia Rd', 'Sandton', 'Johannesburg', 'Gauteng'), true],
  ['C-1044', 'Kestrel Point Holdings', 'Kestrel Point Holdings (Pty) Ltd', 'business', 'Credit', 'KPH005', addr('Waterfall Dr', 'Waterfall', 'Midrand', 'Gauteng'), true],
  ['C-1045', 'Northgate Trading Co', 'Northgate Trading Co', 'business', 'Cash', 'NTC009', addr('44 Republic Rd', 'Randburg', 'Johannesburg', 'Gauteng'), true],
].map(([id, name, legalName, kind, account, sageAccount, billing, active]) =>
  ({ id, companyId: CO, name, legalName, kind, account, termsDays: account === 'Credit' ? 30 : 7, active, sageAccount, billing }));

const contacts = [
  ['CT-001', 'C-1042', 'Sofia Ferreira', 'Procurement Manager', 'sofia@ridgelinegroup.co.za', '+27 82 555 0119', '2026-05-04', true],
  ['CT-002', 'C-1042', 'Ilse Hattingh', 'Accounts Payable', 'ilse@ridgelinegroup.co.za', '+27 82 555 0118', '2026-05-05', false],
  ['CT-003', 'C-1042', 'Nandi Cele', 'Facilities Manager', 'nandi@ridgelinegroup.co.za', '+27 11 555 0102', '2026-04-24', false],
  ['CT-004', 'C-1041', 'Werner Nel', 'Operations Director', 'werner.n@kloofview.co.za', '+27 83 555 0122', '2026-05-02', true],
  ['CT-005', 'C-1041', 'Deon Kruger', 'Trustee', 'deon@kloofview.co.za', '+27 21 555 0113', '2026-03-20', false],
  ['CT-006', 'C-1040', 'Rajen Moodley', 'Club Manager', 'rajen@riverbendsc.co.za', '+27 11 555 0114', '2026-04-30', true],
  ['CT-007', 'C-1040', 'Graham Fortuin', 'Treasurer', 'g.fortuin@riverbendsc.co.za', '+27 83 555 0124', '2026-05-01', false],
  ['CT-008', 'C-1039', 'Palesa Molefe', 'Facilities Lead', 'palesa@harbourviewschool.org.za', '+27 71 555 0115', '2026-04-29', true],
  ['CT-009', 'C-1039', 'Fatima Hendricks', 'Principal', 'principal@harbourviewschool.org.za', '+27 21 555 0111', '2026-03-27', false],
  ['CT-010', 'C-1038', 'Lindiwe Khoza', 'Owner', 'lindiwe@marulacreek.co.za', '+27 82 555 0120', '2026-05-03', true],
  ['CT-011', 'C-1038', 'Mandla Shabalala', 'Lodge Manager', 'mandla@marulacreek.co.za', '+27 13 555 0108', '2026-04-24', false],
  ['CT-012', 'C-1037', 'Marius Steenkamp', 'Project Manager', 'marius@horizoncrest.co.za', '+27 84 555 0125', '2026-05-06', true],
  ['CT-013', 'C-1037', 'Elna Swart', 'Accounts', 'accounts@horizoncrest.co.za', '+27 12 555 0101', '2026-04-28', false],
  ['CT-014', 'C-1036', 'Precious Mahlangu', 'Trustee Chair', 'chair@stonebridgebc.co.za', '+27 72 555 0131', '2026-04-29', true],
  ['CT-015', 'C-1035', 'Themba Sibiya', 'Owner', 'themba@ukhozibuild.co.za', '+27 11 555 0105', '2026-05-05', true],
  ['CT-016', 'C-1034', 'Ruth Abrahams', 'Portfolio Manager', 'ruth@silverleaftrust.co.za', '+27 12 555 0107', '2026-05-05', true],
  ['CT-017', 'C-1033', 'Pieter Rossouw', 'Owner', 'pieter@bluewatercraft.co.za', '+27 44 555 0132', '2026-05-05', true],
  ['CT-018', 'C-1043', 'Tumelo Masilo', 'Director', 'tumelo@baobabprop.co.za', '+27 71 555 0116', '2026-05-01', true],
  ['CT-019', 'C-1044', 'Sipho Ngcobo', 'Development Manager', 'sipho@kestrelpoint.co.za', '+27 83 555 0133', '2026-05-05', true],
  ['CT-020', 'C-1045', 'Anika Pillay', 'Owner', 'anika@northgatetrading.co.za', '+27 11 555 0134', '2026-04-30', true],
].map(([id, customerId, name, role, email, phone, lastContactedOn, primary]) => ({ id, customerId, name, role, email, phone, lastContactedOn, primary }));
const primaryContact = (cid) => contacts.find((c) => c.customerId === cid && c.primary).id;

// ---------------------------------------------------------------- suppliers, stores, products
const suppliers = [
  ['SUP-001', 'Duraseal Supplies', 'Grant Meyer', 'sales@duraseal.co.za', '+27 11 555 0004', 30, true],
  ['SUP-002', 'Bondex Adhesives', 'Chantel Jacobs', 'orders@bondex.co.za', '+27 11 555 0003', 30, true],
  ['SUP-003', 'Hydroguard', 'Ashwin Chetty', 'sales@hydroguard.co.za', '+27 21 555 0012', 0, true],
  ['SUP-004', 'Buildline Depot', 'Wayne Botes', 'jhb@buildlinedepot.co.za', '+27 11 555 0006', 7, true],
  ['SUP-005', 'Formsteel', 'Neil Pretorius', 'orders@formsteel.co.za', '+27 16 555 0009', 30, true],
  ['SUP-006', 'Coastline Chemicals', 'Lauren Adams', 'sales@coastlinechem.co.za', '+27 21 555 0010', 30, false],
].map(([id, name, contactName, email, phone, termsDays, active]) => ({ id, name, contactName, email, phone, termsDays, active }));

const stores = [
  ['WH-001', 'Main Hardware Store', 'Hardware', '41 Kraal Rd', 'Johannesburg', 'EMP-005', [['A-01', 'Membranes', 80], ['A-02', 'Membranes', 45], ['A-03', 'Primers', 90], ['B-01', 'Sealants', 72], ['B-02', 'Tools', 60], ['C-01', 'Flashings', 85]]],
  ['WH-002', 'Cape Town Store', 'Hardware', 'Epping Industrial', 'Cape Town', 'EMP-007', [['CT-01', 'Membranes', 55], ['CT-02', 'Sealants', 40]]],
  ['WH-003', 'Mpumalanga Store', 'Site Container', 'Riverside Industrial', 'Mbombela', 'EMP-006', [['MP-01', 'Mixed', 34]]],
  ['WH-004', 'Vehicle — Bakkie 1', 'Vehicle', 'Rolling', 'Johannesburg', 'EMP-005', []],
  ['WH-005', 'Vehicle — Bakkie 2', 'Vehicle', 'Rolling', 'Johannesburg', 'EMP-006', []],
].map(([id, name, kind, street, city, managerId, bays]) =>
  ({ id, name, kind, street, city, managerId, bays: bays.map(([code, category, capacityPct]) => ({ code, category, capacityPct })) }));

// code, category, type, description, unit, price, cost, supplier, sageItem, current, public, deposit, minQty, reorderLevel, extra
const P = (code, category, type, description, unit, price, cost, supplierId, sageItem, o = {}) => ({
  code, companyId: CO, category, type, description, unit, price: R(price), cost: R(cost), supplierId,
  sage: { item: sageItem, salesAccount: { Membranes: '3010-Membranes', Primers: '3020-Primers', Sealants: '3030-Sealants', Flashings: '3040-Flashings', 'Tools & Sundries': '3050-Sundries', Pool: '3060-Pool', Labour: '4000-Labour' }[category], status: o.sync || 'Synced', syncedAt: '2026-05-06T09:14' },
  current: o.current !== false, public: o.public !== false && type === 'Physical', depositRequired: !!o.deposit, minQty: o.minQty || 1,
  reorderLevel: type === 'Physical' ? (o.reorder ?? 10) : 0, priceHistory: o.history || [], belowCost: o.belowCost || null,
  kit: o.kit || null, variants: o.variants || null, component: !!o.component,
});
const products = [
  P('MB-101', 'Membranes', 'Physical', 'Acrylic waterproofing — 5L white', 'ea', 425, 285, 'SUP-001', 'STK-30101', { reorder: 30, history: [{ from: '2025-01-01', until: '2026-03-12', price: R(395), cost: R(265) }], variants: [{ id: 'V-101', label: 'Colour — Terracotta' }, { id: 'V-102', label: 'Colour — Grey' }] }),
  P('MB-102', 'Membranes', 'Physical', 'Acrylic waterproofing — 20L white', 'ea', 1450, 980, 'SUP-001', 'STK-30102', { deposit: true, reorder: 15, history: [{ from: '2025-01-01', until: '2026-03-12', price: R(1360), cost: R(920) }] }),
  P('MB-103', 'Membranes', 'Physical', 'Bitumen torch-on roll 4mm', 'm²', 410, 320, 'SUP-001', 'STK-30103', { minQty: 5, reorder: 200 }),
  P('MB-104', 'Membranes', 'Physical', 'Liquid PU membrane — clear 5L', 'ea', 510, 540, 'SUP-003', 'STK-30104', { current: false, public: false, reorder: 20, belowCost: { reason: 'Discontinued line — clearing remaining stock below cost' } }),
  P('MB-105', 'Membranes', 'Physical', 'Self-adhesive flashing tape 100mm', 'roll', 195, 145, 'SUP-003', 'STK-30105', { component: true, reorder: 20 }),
  P('PR-201', 'Primers', 'Physical', 'Bonding primer — 5L', 'ea', 340, 240, 'SUP-001', 'STK-30201', { component: true, reorder: 25 }),
  P('PR-202', 'Primers', 'Physical', 'Damp-tolerant epoxy primer 4kg', 'kit', 520, 420, 'SUP-001', 'STK-30202', { reorder: 10, kit: [{ productCode: 'PR-201', qty: 1 }, { productCode: 'TS-401', qty: 1 }] }),
  P('SL-301', 'Sealants', 'Physical', 'Polyurethane sealant 600ml', 'ea', 118, 78, 'SUP-002', 'STK-30301', { minQty: 6, component: true, reorder: 60 }),
  P('SL-302', 'Sealants', 'Physical', 'Hybrid MS sealant — grey 290ml', 'ea', 95, 65, 'SUP-002', 'STK-30302', { minQty: 6, reorder: 40 }),
  P('TS-401', 'Tools & Sundries', 'Physical', 'Roller frame 230mm + 2 sleeves', 'set', 165, 95, 'SUP-004', 'STK-30401', { reorder: 12, kit: [{ productCode: 'SL-302', qty: 1 }] }),
  P('FL-501', 'Flashings', 'Physical', 'Galvanised flashing 0.6mm × 1.2m', 'm', 220, 145, 'SUP-005', 'STK-30501', { minQty: 2, component: true, reorder: 40 }),
  P('FL-502', 'Flashings', 'Physical', 'Aluminium parapet capping 200mm', 'm', 330, 220, 'SUP-005', 'STK-30502', { minQty: 2, reorder: 30, sync: 'Pending' }),
  P('PD-310', 'Pool', 'Physical', 'Chlorinated rubber pool deck coating 5L', 'ea', 690, 470, 'SUP-006', 'STK-30310', { reorder: 12, sync: 'Error' }),
  P('TS-410', 'Labour', 'Service', 'Site labour — inspection (per hour)', 'hr', 485, 260, null, 'SRV-410'),
  P('SV-601', 'Labour', 'Labour', 'Acrylic membrane application — primer + 2 coats', 'm²', 285, 150, null, 'SRV-601', { history: [{ from: '2025-01-01', until: '2026-03-12', price: R(265), cost: R(140) }] }),
  P('SV-602', 'Labour', 'Labour', 'Torch-on membrane installation', 'm²', 320, 190, null, 'SRV-602'),
  P('SV-603', 'Labour', 'Labour', 'Flashing installation to parapets', 'm', 120, 70, null, 'SRV-603'),
  P('SV-604', 'Labour', 'Service', 'Site cleaning & removal', 'ea', 4500, 2600, null, 'SRV-604'),
  P('SV-605', 'Labour', 'Labour', 'Pool deck coating application', 'm²', 240, 130, null, 'SRV-605'),
  P('SV-606', 'Labour', 'Labour', 'External wall re-coat application', 'm²', 165, 90, null, 'SRV-606'),
  P('SV-607', 'Labour', 'Labour', 'Sealant joint repair', 'm', 85, 45, null, 'SRV-607'),
];

// ---------------------------------------------------------------- quote line recipes
const up = (x) => Math.max(1, Math.ceil(x));
const RECIPES = {
  roof: (a) => [['SV-601', a], ['MB-102', up(a / 40)], ['PR-201', up(a / 60)], ['FL-501', up(a / 8)], ['SV-603', up(a / 8)], ['SV-604', 1]],
  torch: (a) => [['SV-602', a], ['MB-103', up(a * 1.1)], ['PR-201', up(a / 60)], ['FL-502', up(a / 10)], ['SV-604', 1]],
  balcony: (a) => [['SV-601', a], ['MB-101', up(a / 8)], ['MB-105', up(a / 10)], ['SL-301', up(a / 5)]],
  pool: (a) => [['SV-605', a], ['PD-310', up(a / 10)], ['PR-202', up(a / 25)], ['SL-302', 12]],
  wall: (a) => [['SV-606', a], ['MB-102', up(a / 50)], ['SL-302', up(a / 20)], ['TS-401', 2]],
  deck: (a) => [['SV-602', a], ['MB-103', up(a * 1.05)], ['FL-501', up(a / 10)], ['SV-603', up(a / 10)], ['SV-604', 1]],
  damp: (a) => [['TS-410', 6], ['PR-202', up(a / 15)], ['SV-607', a]],
};
const TEMPLATE = { roof: 'QT-004', torch: 'QT-001', balcony: 'QT-005', pool: 'QT-002', wall: 'QT-001', deck: 'QT-006', damp: 'QT-001' };

// ---------------------------------------------------------------- jobs
// Each spec: key, at (received), c (customer), rep, title, kind/size (quote recipe), site (defaults to billing),
// src, insp [on, by, status, findings, files], q [{ on, size?, disc?, acc?, dec? }], sched [start, days, foremanId],
// prog [[on, pct, note]], done [on, qcBy, signOff], fin (final invoice date), exit [kind, on, reason],
// parent (key of warranted job), warranty [product, years, intervalMonths, lastMaintenance], pay (overrides).
const S = (street, suburb, city, region) => addr(street, suburb, city, region);
const J = [];
const job = (spec) => J.push(spec);

// Historic jobs (paid), the ones today's warranties cover. Fixed sequence numbers.
job({ key: 'h12', seq: 12, at: '2019-12-02T10:05', c: 'C-1042', rep: 'EMP-010', title: 'Warehouse roof waterproofing', kind: 'roof', size: 600, site: S('Unit 4, 18 Electron Ave', 'Isando', 'Johannesburg', 'Gauteng'), q: [{ on: '2019-12-10', acc: '2019-12-20' }], sched: ['2020-01-27', 14, 'EMP-011'], done: ['2020-02-14', 'EMP-002', true], fin: '2020-02-17', warranty: ['5-Year Membrane', 5, 12, '2024-02-20'] });
job({ key: 'h14', seq: 14, at: '2020-02-10T11:30', c: 'C-1043', rep: 'EMP-010', title: 'Office Block C waterproofing', kind: 'roof', size: 380, site: S('5 Rivonia Rd', 'Sandton', 'Johannesburg', 'Gauteng'), q: [{ on: '2020-02-17', acc: '2020-02-28' }], sched: ['2020-03-23', 12, 'EMP-007'], done: ['2020-04-08', 'EMP-002', true], fin: '2020-04-09', warranty: ['5-Year Membrane', 5, 12, '2024-04-15'] });
job({ key: 'h31', seq: 31, at: '2022-05-20T09:00', c: 'C-1038', rep: 'EMP-003', title: 'Pool deck resurface', kind: 'pool', size: 140, q: [{ on: '2022-05-30', acc: '2022-06-08' }], sched: ['2022-06-27', 10, 'EMP-006'], done: ['2022-07-11', 'EMP-002', true], fin: '2022-07-12', warranty: ['5-Year Pool Deck', 5, 12, '2025-07-01'] });
job({ key: 'h36', seq: 36, at: '2023-07-10T14:20', c: 'C-1037', rep: 'EMP-001', title: 'Bryanston residence roof', kind: 'roof', size: 320, site: S('14 Fynbos Close', 'Bryanston', 'Johannesburg', 'Gauteng'), q: [{ on: '2023-07-18', acc: '2023-07-31' }], sched: ['2023-08-21', 12, 'EMP-006'], done: ['2023-09-05', 'EMP-001', true], fin: '2023-09-06', warranty: ['10-Year Roofing', 10, 12, '2025-09-10'] });
job({ key: 'h41', seq: 41, at: '2023-11-20T08:45', c: 'C-1040', rep: 'EMP-002', title: 'Hockey pavilion roof', kind: 'roof', size: 540, q: [{ on: '2023-11-28', acc: '2023-12-08' }], sched: ['2024-01-08', 11, 'EMP-005'], done: ['2024-01-22', 'EMP-002', true], fin: '2024-01-23', warranty: ['10-Year Roofing', 10, 12, '2026-01-25'] });
job({ key: 'h42', seq: 42, at: '2023-12-05T13:10', c: 'C-1041', rep: 'EMP-003', title: 'Block A waterproofing', kind: 'balcony', size: 220, q: [{ on: '2023-12-12', acc: '2023-12-20' }], sched: ['2024-01-22', 10, 'EMP-007'], done: ['2024-02-04', 'EMP-002', true], fin: '2024-02-05', warranty: ['5-Year Membrane', 5, 12, '2025-02-10'] });
job({ key: 'h44', seq: 44, at: '2024-01-15T09:30', c: 'C-1042', rep: 'EMP-001', title: 'HQ roof refurbishment', kind: 'roof', size: 700, q: [{ on: '2024-01-23', acc: '2024-02-02' }], sched: ['2024-02-26', 12, 'EMP-006'], done: ['2024-03-12', 'EMP-001', true], fin: '2024-03-13', warranty: ['10-Year Roofing', 10, 12, '2026-03-20'] });
job({ key: 'h47', seq: 47, at: '2024-03-18T10:00', c: 'C-1034', rep: 'EMP-012', title: 'Block 4 waterproofing', kind: 'roof', size: 260, site: S('Block 4, 210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), q: [{ on: '2024-03-26', acc: '2024-04-10' }], sched: ['2024-05-06', 11, 'EMP-005'], done: ['2024-05-20', 'EMP-002', true], fin: '2024-05-21', warranty: ['5-Year Membrane', 5, 12, '2025-05-25'] });
job({ key: 'h52', seq: 52, at: '2024-09-02T11:15', c: 'C-1039', rep: 'EMP-003', title: 'Primary school roof', kind: 'roof', size: 300, q: [{ on: '2024-09-10', acc: '2024-09-24' }], sched: ['2024-11-04', 11, 'EMP-007'], done: ['2024-11-18', 'EMP-001', true], fin: '2024-11-19', warranty: ['2-Year Standard', 2, 6, '2025-11-20'] });

// The last twelve months. Sequence numbers are given in date order from 80.
// paid
job({ key: 'silverleaf-b2', at: '2025-05-06T09:20', c: 'C-1034', rep: 'EMP-012', title: 'Block 2 roof waterproofing', kind: 'roof', size: 380, site: S('Block 2, 210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), q: [{ on: '2025-05-14', acc: '2025-05-22' }], sched: ['2025-06-09', 10, 'EMP-005'], prog: [['2025-06-09', 10], ['2025-06-13', 55], ['2025-06-18', 90]], done: ['2025-06-20', 'EMP-002', true], fin: '2025-06-23' });
job({ key: 'horizon-park', at: '2025-06-10T11:40', c: 'C-1037', rep: 'EMP-001', title: 'Office park parking deck', kind: 'deck', size: 600, site: S('Lynnwood Bridge Office Park', 'Lynnwood', 'Pretoria', 'Gauteng'), insp: ['2025-06-13', 'EMP-006', 'Approved', 'Expansion joints failed on levels 2 and 3. Ponding at ramp.', 9], q: [{ on: '2025-06-20', acc: '2025-06-30' }], sched: ['2025-07-21', 12, 'EMP-006'], prog: [['2025-07-21', 8], ['2025-07-28', 50], ['2025-08-04', 95]], done: ['2025-08-06', 'EMP-001', true], fin: '2025-08-08' });
job({ key: 'riverbend-seating', at: '2025-08-18T15:05', c: 'C-1040', rep: 'EMP-004', title: 'Tennis court seating waterproofing', kind: 'wall', size: 240, q: [{ on: '2025-08-25' }], exit: ['lost', '2025-09-20', 'Project shelved by the club committee'] });
job({ key: 'ukhozi-clubhouse', at: '2025-07-28T10:10', c: 'C-1035', rep: 'EMP-004', title: 'Clubhouse new build waterproofing', kind: 'torch', size: 320, site: S('Erf 1207, Carlswald', 'Midrand', 'Johannesburg', 'Gauteng'), q: [{ on: '2025-08-04', acc: '2025-08-12' }], sched: ['2025-09-01', 8, 'EMP-005'], prog: [['2025-09-01', 15], ['2025-09-05', 70]], done: ['2025-09-11', 'EMP-002', true], fin: '2025-09-12' });
job({ key: 'kloofview-b', at: '2025-09-01T09:00', c: 'C-1041', rep: 'EMP-003', title: 'Block B balconies (8 units)', kind: 'balcony', size: 140, q: [{ on: '2025-09-09', acc: '2025-09-19' }], sched: ['2025-10-06', 7, 'EMP-007'], prog: [['2025-10-06', 20], ['2025-10-10', 75]], done: ['2025-10-15', 'EMP-001', true], fin: '2025-10-16' });
job({ key: 'baobab-parking', at: '2025-09-15T13:30', c: 'C-1043', rep: 'EMP-004', title: 'Parking level waterproofing', kind: 'deck', size: 300, q: [{ on: '2025-09-23', acc: '2025-10-03' }], sched: ['2025-11-03', 8, 'EMP-006'], prog: [['2025-11-03', 10], ['2025-11-07', 60]], done: ['2025-11-13', 'EMP-002', true], fin: '2025-11-17', pay: { fin: [] } });
job({ key: 'ridgeline-warranty', at: '2025-10-06T08:15', c: 'C-1042', rep: 'EMP-001', title: 'HQ roof — parapet crack (warranty claim)', parent: 'h44', site: S('28 Wildfig Rd', 'Sandton', 'Johannesburg', 'Gauteng'), insp: ['2025-10-08', 'EMP-006', 'Approved', 'Hairline crack at north parapet flashing. Covered by warranty.', 4], sched: ['2025-10-20', 2, 'EMP-006'], prog: [['2025-10-20', 50]], done: ['2025-10-22', 'EMP-001', true], fin: '2025-10-23' });
job({ key: 'riverbend-walls', at: '2025-10-20T10:25', c: 'C-1040', rep: 'EMP-002', title: 'Clubhouse wall re-coat', kind: 'wall', size: 520, q: [{ on: '2025-10-28', acc: '2025-11-07' }], sched: ['2025-11-24', 9, 'EMP-005'], prog: [['2025-11-24', 10], ['2025-11-28', 55]], done: ['2025-12-05', 'EMP-002', true], fin: '2025-12-08' });
job({ key: 'silverleaf-b3', at: '2025-11-10T09:45', c: 'C-1034', rep: 'EMP-012', title: 'Block 3 parapet waterproofing', kind: 'roof', size: 200, site: S('Block 3, 210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), q: [{ on: '2025-11-18', acc: '2025-12-01' }], sched: ['2026-01-19', 6, 'EMP-005'], prog: [['2026-01-19', 20], ['2026-01-22', 70]], done: ['2026-01-27', 'EMP-002', true], fin: '2026-01-28', pay: { fin: [] } });
job({ key: 'ridgeline-d', at: '2025-12-01T11:00', c: 'C-1042', rep: 'EMP-004', title: 'Block D roof waterproofing', kind: 'roof', size: 450, site: S('Block D, 28 Wildfig Rd', 'Sandton', 'Johannesburg', 'Gauteng'), q: [{ on: '2025-12-08', acc: '2025-12-15' }], sched: ['2026-01-12', 10, 'EMP-006'], prog: [['2026-01-12', 10], ['2026-01-16', 50], ['2026-01-21', 90]], done: ['2026-01-23', 'EMP-001', true], fin: '2026-01-26' });
job({ key: 'baobab-c-redo', at: '2026-01-05T14:00', c: 'C-1043', rep: 'EMP-004', title: 'Office Block C re-do', kind: 'roof', size: 380, site: S('5 Rivonia Rd', 'Sandton', 'Johannesburg', 'Gauteng'), insp: ['2026-01-09', 'EMP-002', 'Approved', 'Membrane past its life on the east wing. Full strip recommended.', 6], exit: ['cancelled', '2026-01-30', 'Customer postponed — no budget this financial year'] });
job({ key: 'horizon-hatfield', at: '2026-01-12T09:15', c: 'C-1037', rep: 'EMP-001', title: 'Hatfield townhouse roofs', kind: 'roof', size: 520, site: S('22 Arcadia St', 'Hatfield', 'Pretoria', 'Gauteng'), q: [{ on: '2026-01-20', acc: '2026-01-30' }], sched: ['2026-02-16', 10, 'EMP-006'], prog: [['2026-02-16', 10], ['2026-02-20', 45], ['2026-02-25', 90]], done: ['2026-02-27', 'EMP-001', true], fin: '2026-03-02', pay: { fin: [['2026-04-10', 0.40], ['2026-04-28', 0.25]] } });
job({ key: 'kestrel-p1', at: '2026-01-19T10:30', c: 'C-1044', rep: 'EMP-003', title: 'Phase 1 site waterproofing', kind: 'roof', size: 900, site: S('Kestrel Point Phase 1', 'Waterfall', 'Midrand', 'Gauteng'), q: [{ on: '2026-02-02' }], exit: ['lost', '2026-02-22', 'Went with a competitor on price'] });
job({ key: 'harbourview-admin', at: '2026-02-02T08:50', c: 'C-1039', rep: 'EMP-003', title: 'Admin block roof', kind: 'roof', size: 260, insp: ['2026-02-05', 'EMP-007', 'Approved', 'Blistering across 40% of the admin roof. Outlets blocked.', 7], q: [{ on: '2026-02-12', acc: '2026-02-20' }], sched: ['2026-03-30', 8, 'EMP-007'], prog: [['2026-03-30', 15], ['2026-04-02', 50], ['2026-04-08', 90]], done: ['2026-04-10', 'EMP-001', true], fin: '2026-04-14', pay: { fin: [] } });
job({ key: 'northgate-walls', at: '2026-02-09T12:40', c: 'C-1045', rep: 'EMP-004', title: 'External wall re-coat', kind: 'wall', size: 380, q: [{ on: '2026-02-17' }], exit: ['lost', '2026-03-14', 'Price — customer cut the budget'] });
job({ key: 'riverbend-pavilion', at: '2026-02-16T09:05', c: 'C-1040', rep: 'EMP-002', title: 'Hockey pavilion roof rebuild', kind: 'roof', size: 620, insp: ['2026-02-19', 'EMP-005', 'Approved', 'Roof sheets corroded at gutters. Rebuild with new flashings.', 12], q: [{ on: '2026-02-26' }, { on: '2026-03-03', disc: 5, acc: '2026-03-06' }], sched: ['2026-03-23', 15, 'EMP-005'], prog: [['2026-03-23', 5], ['2026-03-30', 35], ['2026-04-06', 70], ['2026-04-13', 95]], done: ['2026-04-14', 'EMP-002', true], fin: '2026-04-15', pay: { fin: [['2026-04-30', 0.5]] } });
job({ key: 'silverleaf-b5', at: '2026-02-23T10:20', c: 'C-1034', rep: 'EMP-001', title: 'Block 5 roof', kind: 'roof', size: 300, site: S('Block 5, 210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), q: [{ on: '2026-03-03' }] });
job({ key: 'kloofview-c', at: '2026-03-02T09:40', c: 'C-1041', rep: 'EMP-003', title: 'Block C balconies (12 units)', kind: 'balcony', size: 180, q: [{ on: '2026-03-10', acc: '2026-03-20' }], sched: ['2026-04-20', 8, 'EMP-007'], prog: [['2026-04-20', 10], ['2026-04-23', 45], ['2026-04-28', 90]], done: ['2026-04-30', 'EMP-001', true], fin: '2026-05-04', pay: { fin: [] } });
job({ key: 'marula-pool', at: '2026-03-05T11:30', c: 'C-1038', rep: 'EMP-003', title: 'Pool deck and surrounds', kind: 'pool', size: 160, q: [{ on: '2026-03-13', acc: '2026-03-24' }], sched: ['2026-04-13', 6, 'EMP-006'], prog: [['2026-04-13', 15], ['2026-04-16', 60], ['2026-04-21', 90]], done: ['2026-04-24', 'EMP-002', false] });
job({ key: 'ukhozi-workshop', at: '2026-03-10T08:30', c: 'C-1035', rep: 'EMP-004', title: 'Workshop roof', kind: 'torch', size: 240, site: S('15 Old Pretoria Rd', 'Midrand', 'Johannesburg', 'Gauteng'), q: [{ on: '2026-03-17', acc: '2026-03-27' }], sched: ['2026-04-20', 6, 'EMP-005'], prog: [['2026-04-20', 20], ['2026-04-24', 75]], done: ['2026-04-29', 'EMP-002', true] });
job({ key: 'marula-chalets', at: '2026-03-12T14:15', c: 'C-1038', rep: 'EMP-001', title: 'Lodge chalets roof (6 units)', kind: 'roof', size: 240, q: [{ on: '2026-03-20', acc: '2026-03-31' }], sched: ['2026-04-22', 12, 'EMP-006'], prog: [['2026-04-22', 10], ['2026-04-28', 55], ['2026-05-05', 92]] });
job({ key: 'horizon-deck', at: '2026-03-16T10:00', c: 'C-1037', rep: 'EMP-003', title: 'Parking deck membrane', kind: 'deck', size: 480, site: S('Menlyn Corner', 'Menlyn', 'Pretoria', 'Gauteng'), insp: ['2026-03-19', 'EMP-006', 'Approved', 'Membrane delaminating at bays 12–40. Drainage outlets need replacing.', 11], q: [{ on: '2026-03-25', acc: '2026-04-01' }], sched: ['2026-04-13', 12, 'EMP-006'], prog: [['2026-04-13', 5], ['2026-04-20', 40], ['2026-04-27', 80], ['2026-04-30', 95]], done: ['2026-05-04', 'EMP-002', true] });
job({ key: 'stonebridge-walls', at: '2026-03-18T15:20', c: 'C-1036', rep: 'EMP-002', title: 'Re-coat external walls', kind: 'wall', size: 450, q: [{ on: '2026-03-24' }], exit: ['cancelled', '2026-04-19', 'Body corporate postponed the work to the next financial year'] });
job({ key: 'bluewater-hull', at: '2026-03-23T09:10', c: 'C-1033', rep: 'EMP-003', title: 'Hull deck waterproofing', kind: 'balcony', size: 60, site: S('Boatyard 3, Thesen Quay', 'Thesen Islands', 'Knysna', 'Western Cape'), q: [{ on: '2026-03-30', acc: '2026-04-08' }], sched: ['2026-04-27', 5, 'EMP-007'], prog: [['2026-04-27', 20], ['2026-04-29', 45], ['2026-05-04', 60, 'Waiting for dry weather to finish the top coat']] });
job({ key: 'ridgeline-parapets', at: '2026-03-25T09:30', c: 'C-1042', rep: 'EMP-001', title: 'HQ roof parapet flashings', kind: 'roof', size: 180, q: [{ on: '2026-04-01', acc: '2026-04-10' }], sched: ['2026-04-29', 8, 'EMP-006'], prog: [['2026-04-29', 15], ['2026-05-01', 40], ['2026-05-05', 78]], pay: { dep: null } });
job({ key: 'horizon-bryanston', at: '2026-03-30T13:45', c: 'C-1037', rep: 'EMP-002', title: 'Bryanston residence — full waterproofing', kind: 'roof', size: 300, site: S('14 Fynbos Close', 'Bryanston', 'Johannesburg', 'Gauteng'), q: [{ on: '2026-04-06', acc: '2026-04-14' }], sched: ['2026-05-04', 10, 'EMP-005'], prog: [['2026-05-04', 10], ['2026-05-05', 22]] });
job({ key: 'silverleaf-b1', at: '2026-04-02T08:55', c: 'C-1034', rep: 'EMP-001', title: 'Block 1 roof re-coat', kind: 'roof', size: 340, site: S('Block 1, 210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), q: [{ on: '2026-04-10', acc: '2026-04-20' }], sched: ['2026-05-11', 8, 'EMP-007'] });
job({ key: 'kestrel-p2', at: '2026-04-06T10:15', c: 'C-1044', rep: 'EMP-003', title: 'Phase 2 basement waterproofing', kind: 'deck', size: 700, site: S('Kestrel Point Phase 2', 'Waterfall', 'Midrand', 'Gauteng'), insp: ['2026-04-09', 'EMP-005', 'Approved', 'Basement slab dry. Membrane and drainage outlets to spec.', 8], q: [{ on: '2026-04-16', acc: '2026-04-24' }] });
job({ key: 'ukhozi-warehouse', at: '2026-04-08T09:25', c: 'C-1035', rep: 'EMP-004', title: 'Warehouse extension roof', kind: 'torch', size: 400, site: S('Erf 88, Commercia', 'Midrand', 'Johannesburg', 'Gauteng'), q: [{ on: '2026-04-15', acc: '2026-04-27' }], pay: { dep: null } });
job({ key: 'ukhozi-newbuild', at: '2026-04-09T11:45', c: 'C-1035', rep: 'EMP-004', title: 'New build — full waterproofing package', kind: 'torch', size: 650, site: S('Erf 412, Kyalami Business Park', 'Kyalami', 'Midrand', 'Gauteng'), q: [{ on: '2026-04-16' }, { on: '2026-04-27', disc: 5 }] });
job({ key: 'horizon-centurion', at: '2026-04-10T10:05', c: 'C-1037', rep: 'EMP-001', title: 'Centurion office roof', kind: 'roof', size: 410, site: S('Lenchen Office Park', 'Centurion', 'Pretoria', 'Gauteng'), insp: ['2026-04-14', 'EMP-006', 'Approved', 'Ponding at the north valley. Old torch-on lifting at laps.', 10], q: [{ on: '2026-04-20' }] });
job({ key: 'kloofview-clubhouse', at: '2026-04-13T14:30', c: 'C-1041', rep: 'EMP-003', title: 'Clubhouse roof', kind: 'roof', size: 220, q: [{ on: '2026-04-21', acc: '2026-05-04' }], pay: { dep: null } });
job({ key: 'harbourview-claim', at: '2026-04-14T08:20', c: 'C-1039', rep: 'EMP-003', title: 'Hall ceiling leak — warranty claim', parent: 'h52', src: 'Phone', insp: ['2026-04-17', 'EMP-007', 'Approved', 'Leak traced to a failed lap on the hall roof. Covered by warranty.', 5], sched: ['2026-05-07', 2, 'EMP-007'] });
job({ key: 'baobab-a', at: '2026-04-15T09:50', c: 'C-1043', rep: 'EMP-004', title: 'Office Block A balconies', kind: 'balcony', size: 90, site: S('5 Rivonia Rd', 'Sandton', 'Johannesburg', 'Gauteng'), q: [{ on: '2026-04-22', acc: '2026-04-30' }], pay: { dep: null } });
job({ key: 'riverbend-changerooms', at: '2026-04-16T13:10', c: 'C-1040', rep: 'EMP-002', title: 'Change room balconies', kind: 'balcony', size: 70, q: [{ on: '2026-04-22' }] });
job({ key: 'kestrel-showunit', at: '2026-04-20T10:40', c: 'C-1044', rep: 'EMP-003', title: 'Show unit balconies', kind: 'balcony', size: 110, site: S('Kestrel Point Show Unit', 'Waterfall', 'Midrand', 'Gauteng'), q: [{ on: '2026-04-28' }, { on: '2026-05-05', size: 96 }] });
job({ key: 'marula-spa', at: '2026-04-21T15:00', c: 'C-1038', rep: 'EMP-001', title: 'Spa deck', kind: 'pool', size: 90, insp: ['2026-04-24', 'EMP-006', 'Submitted', 'Coating worn through at the steps. Tiles sound.', 6], q: [{ on: '2026-04-30' }] });
job({ key: 'harbourview-classroom', at: '2026-04-22T09:35', c: 'C-1039', rep: 'EMP-003', title: 'Classroom block C roof', kind: 'roof', size: 280, insp: ['2026-04-27', 'EMP-007', 'Submitted', 'Three active leaks over classrooms 4–6.', 8], q: [{ on: '2026-05-01' }] });
job({ key: 'northgate-warehouse', at: '2026-04-23T11:25', c: 'C-1045', rep: 'EMP-004', title: 'Warehouse wall re-coat', kind: 'wall', size: 600, q: [{ on: '2026-04-30' }] });
job({ key: 'ridgeline-e', at: '2026-04-24T08:40', c: 'C-1042', rep: 'EMP-001', title: 'Block E roof assessment', site: S('Block E, 28 Wildfig Rd', 'Sandton', 'Johannesburg', 'Gauteng'), insp: ['2026-04-28', 'EMP-002', 'Submitted', 'Original membrane 14 years old. Recommend full replacement next year.', 6] });
job({ key: 'kloofview-pool', at: '2026-04-27T16:05', c: 'C-1041', rep: 'EMP-003', title: 'Pool area leak', insp: ['2026-05-04', 'EMP-007', 'Draft', 'Moisture readings taken; report in progress.', 3] });
job({ key: 'silverleaf-claim', at: '2026-04-28T10:30', c: 'C-1034', rep: 'EMP-001', title: 'Damp inspection — block 4 (warranty claim)', parent: 'h47', site: S('Block 4, 210 Justice Mahomed St', 'Menlo Park', 'Pretoria', 'Gauteng'), insp: ['2026-05-05', 'EMP-005', 'Draft', 'Damp patches in two units below the roof.', 4] });
job({ key: 'ridgeline-ab', at: '2026-04-29T09:12', c: 'C-1042', rep: 'EMP-002', title: 'Roof waterproofing — blocks A & B', kind: 'roof', size: 420, site: S('Blocks A & B, 28 Wildfig Rd', 'Sandton', 'Johannesburg', 'Gauteng'), q: [{ on: '2026-04-30', acc: '2026-05-04' }], sched: ['2026-05-18', 12, 'EMP-006'], pay: { dep: null } });
job({ key: 'stonebridge-leak', at: '2026-04-29T14:50', c: 'C-1036', rep: 'EMP-002', title: 'Block 2 roof leak', insp: ['2026-05-06', 'EMP-005', 'Draft', '', 0] });
job({ key: 'ukhozi-basement', at: '2026-04-30T08:05', c: 'C-1035', rep: 'EMP-004', title: 'Basement damp', kind: 'damp', size: 40, insp: ['2026-05-05', 'EMP-006', 'Rejected', 'Photos unclear and moisture readings missing. Redo the visit.', 2] });
job({ key: 'riverbend-grandstand', at: '2026-04-30T15:30', c: 'C-1040', rep: 'EMP-002', title: 'Grandstand roof', src: 'Email' });
job({ key: 'baobab-d', at: '2026-05-01T10:10', c: 'C-1043', rep: 'EMP-004', title: 'Office Block D waterproofing', src: 'Referral', site: S('7 Rivonia Rd', 'Sandton', 'Johannesburg', 'Gauteng') });
job({ key: 'kestrel-p3', at: '2026-05-02T09:00', c: 'C-1044', rep: 'EMP-003', title: 'Phase 3 podium deck', src: 'Email', site: S('Kestrel Point Phase 3', 'Waterfall', 'Midrand', 'Gauteng') });
job({ key: 'marula-housing', at: '2026-05-04T11:20', c: 'C-1038', rep: 'EMP-001', title: 'Staff housing roofs', src: 'Phone' });
job({ key: 'bluewater-boathouse', at: '2026-05-05T13:35', c: 'C-1033', rep: 'EMP-003', title: 'Boathouse roof', src: 'Website' });
job({ key: 'horizon-rooftop', at: '2026-05-06T08:40', c: 'C-1037', rep: 'EMP-002', title: 'Rooftop garden membrane', src: 'Phone', site: S('1 Burnett St', 'Hatfield', 'Pretoria', 'Gauteng') });

// ---------------------------------------------------------------- build records from specs
const recent = J.filter((s) => s.seq == null).sort((a, b) => (a.at < b.at ? -1 : 1));
recent.forEach((s, i) => { s.seq = 80 + i; });
const seqOf = Object.fromEntries(J.map((s) => [s.key, s.seq]));
const company = companies[0];
const custOf = (id) => customers.find((c) => c.id === id);
const SOURCES = ['Phone', 'Email', 'Website', 'Referral', 'Walk-in'];
const NOTES = {
  call: ['Called to confirm the site address and access.', 'Discussed timing; customer prefers a start before month-end.', 'Followed up on the quote by phone.'],
  email: ['Sent site photos and the moisture report.', 'Customer emailed drawings for the roof area.', 'Emailed the quote with the payment terms.'],
  visit: ['Met the customer on site to walk the area.'],
};

const jobs = [], enquiries = [], inspections = [], quotes = [], warranties = [], builds = [], invoices = [];
const N = (key) => J.find((s) => s.key === key);

for (const s of J.sort((a, b) => a.seq - b.seq)) {
  const cust = custOf(s.c);
  const site = s.site || { ...cust.billing };
  const parent = s.parent ? N(s.parent) : null;
  const j = {
    seq: s.seq, companyId: CO, customerId: s.c, contactId: primaryContact(s.c), repId: s.rep, title: s.title, site,
    parentSeq: parent ? parent.seq : null, warrantyId: parent ? warrantyNo(parent.seq) : null,
    exit: s.exit ? { kind: s.exit[0], on: s.exit[1], reason: s.exit[2], byId: s.exit[3] || s.rep } : null,
    schedule: s.sched ? { start: s.sched[0], days: s.sched[1], foremanId: s.sched[2] } : null,
    progress: (s.prog || []).map(([on, pct, note]) => ({ on, byId: s.sched[2], pct, note: note || (pct >= 90 ? 'Snagging and final coat' : pct >= 50 ? 'Main coat applied' : 'Site set up, surface prep') })),
    completion: s.done ? { on: s.done[0], qcById: s.done[1], customerSignOff: s.done[2] } : null,
  };
  if (j.completion && !j.progress.length) j.progress = [{ on: j.schedule.start, byId: j.schedule.foremanId, pct: 50, note: 'Main coat applied' }];
  jobs.push(j);

  // Enquiry with a short, dated contact history (never before it was received).
  const src = s.src || SOURCES[s.seq % SOURCES.length];
  const events = [];
  const kinds = ['call', 'email', 'visit'];
  const n = s.seq % 3 + 1;
  for (let k = 0; k < n; k++) {
    const at = addDays(s.at.slice(0, 10), k * 2 + 1) + 'T' + ['10:15', '14:40', '09:05'][k];
    if (at.slice(0, 10) > TODAY) break;
    const kind = kinds[(s.seq + k) % 3];
    events.push({ at, kind, byId: s.rep, note: NOTES[kind][(s.seq + k) % NOTES[kind].length] });
  }
  enquiries.push({ seq: s.seq, receivedAt: s.at, source: src, description: s.title + (parent ? ` — claim under ${warrantyNo(parent.seq)}` : ''), warrantyRequested: !!s.warranty || s.seq % 2 === 0, events });

  if (s.insp) {
    const [on, by, status, findings, files] = s.insp;
    inspections.push({ seq: s.seq, n: 1, inspectorId: by, scheduledOn: on, completedOn: ['Submitted', 'Approved', 'Rejected'].includes(status) ? on : null, status, findings, files });
  }
  if (s.q) {
    quotes.push({
      seq: s.seq, templateId: TEMPLATE[s.kind],
      versions: s.q.map((q, i) => ({
        v: i + 1, issuedOn: q.on, validUntil: addDays(q.on, 30), preparedById: s.rep,
        acceptedOn: q.acc || null, declinedOn: q.dec || (s.exit && i === s.q.length - 1 ? s.exit[1] : null),
        lines: RECIPES[s.kind](q.size || s.size).map(([productCode, qty]) => ({ productCode, qty, discountPct: q.disc || 0 })),
      })),
    });
  }
  if (s.warranty) {
    const [product, years, maintenanceMonths, lastMaintenanceOn] = s.warranty;
    warranties.push({ id: warrantyNo(s.seq), seq: s.seq, product, years, startOn: s.done[0], maintenanceMonths, lastMaintenanceOn });
  }
}

// Builds (factory), on accepted jobs only.
const B = (key, n, productCode, description, dept, stage, dueOn, materialsReceived, completedOn) =>
  builds.push({ seq: seqOf[key], n, productCode, description, dept, stage, dueOn, materialsReceived, completedOn: completedOn || null });
B('riverbend-pavilion', 1, 'FL-502', 'Aluminium capping — pavilion gutters', 'Waterproofing', 'Dispatched', '2026-03-20', true, '2026-03-19');
B('horizon-deck', 1, 'FL-501', 'Parking deck flashing kit', 'Waterproofing', 'Ready', '2026-04-29', true, '2026-04-28');
B('marula-pool', 1, 'FL-502', 'Pool coping capping — custom', 'Pool', 'Ready', '2026-04-16', true, '2026-04-15');
B('ridgeline-parapets', 1, 'FL-501', 'Custom flashing set — parapets', 'Waterproofing', 'Dispatched', '2026-04-28', true, '2026-04-27');
B('marula-chalets', 1, 'FL-502', 'Ridge capping — chalets', 'Waterproofing', 'QC', '2026-05-07', true);
B('ridgeline-ab', 1, 'FL-501', 'Custom flashing set — block A', 'Waterproofing', 'In Build', '2026-05-14', true);
B('ridgeline-ab', 2, 'FL-501', 'Custom flashing set — block B', 'Waterproofing', 'Pending', '2026-05-15', false);
B('kestrel-p2', 1, 'FL-502', 'Drainage outlets × 24', 'Waterproofing', 'Pending', '2026-05-20', false);
B('ukhozi-warehouse', 1, 'FL-501', 'Upstand flashings — extension', 'Waterproofing', 'Pending', '2026-05-22', false);

// ---------------------------------------------------------------- invoices, receipts
const receipts = [];
const db0 = () => makeDb({ companies, customers, contacts, staff, users, jobs, enquiries, inspections, quotes, products, warranties, builds, invoices, receipts, stockMovements: [], stores, suppliers });
const sage = { n: 9700 };
const sageFor = (issuedOn) => {
  if (issuedOn >= '2026-05-04') return { ref: null, status: 'Pending', syncedAt: null, error: null };
  sage.n += 1;
  return { ref: `SAGE-${sage.n}`, status: 'Synced', syncedAt: addDays(issuedOn, issuedOn >= '2026-05-01' ? 0 : 1) + 'T18:00', error: null };
};
for (const s of J) {
  const q = quotes.find((x) => x.seq === s.seq);
  const acc = acceptedVersion(q);
  const terms = custOf(s.c).termsDays;
  if (acc) {
    const value = versionValue(db0(), acc);
    const dep = pctOf(value, company.depositPct);
    invoices.push({ no: invoiceNo(s.seq, 1), seq: s.seq, n: 1, kind: 'Deposit', issuedOn: acc.acceptedOn, dueOn: addDays(acc.acceptedOn, terms),
      lines: [{ description: `Deposit ${company.depositPct}% on quote Q-${String(s.seq).padStart(4, '0')} v${acc.v}`, amount: dep }], sage: sageFor(acc.acceptedOn) });
    if (s.fin) {
      invoices.push({ no: invoiceNo(s.seq, 2), seq: s.seq, n: 2, kind: 'Final', issuedOn: s.fin, dueOn: addDays(s.fin, terms),
        lines: [{ description: `${s.title} — as quoted`, amount: value }, { description: 'Less deposit invoiced', amount: -dep }], sage: sageFor(s.fin) });
    }
  } else if (s.parent && s.fin) {
    invoices.push({ no: invoiceNo(s.seq, 1), seq: s.seq, n: 1, kind: 'Warranty', issuedOn: s.fin, dueOn: s.fin,
      lines: [{ description: `Warranty repair under ${warrantyNo(N(s.parent).seq)} — no charge`, amount: 0 }], sage: sageFor(s.fin) });
  }
}
// Sage: one error with a reason (the Baobab deposit), the rest as above.
const baobabDep = invoices.find((i) => i.no === invoiceNo(seqOf['baobab-a'], 1));
baobabDep.sage = { ref: null, status: 'Error', syncedAt: '2026-04-30T18:00', error: "VAT code 'Standard 15%' is not mapped to a Sage tax type" };

// Receipts. Default: deposits paid 3 days after acceptance, finals paid near the due date.
const BANK = 'FNB Business — 6230xxxx';
const pending = []; // [date, customerId, [invoiceNo, amount][], reference]
const totalOf = (inv) => invoiceTotal(db0(), inv);
for (const s of J) {
  const invs = invoices.filter((i) => i.seq === s.seq);
  const dep = invs.find((i) => i.kind === 'Deposit');
  const fin = invs.find((i) => i.kind === 'Final');
  const pay = s.pay || {};
  if (dep && pay.dep !== null) {
    const on = addDays(dep.issuedOn, 3);
    if (on <= TODAY) pending.push([on, s.c, [[dep.no, totalOf(dep)]], `EFT ${on.slice(8)}/${on.slice(5, 7)}`]);
  }
  if (fin) {
    if (pay.fin) for (const [on, frac] of pay.fin) pending.push([on, s.c, [[fin.no, Math.round(totalOf(fin) * frac)]], `EFT ${on.slice(8)}/${on.slice(5, 7)}`]);
    else { const on = addDays(fin.dueOn, -4); if (on <= TODAY) pending.push([on, s.c, [[fin.no, totalOf(fin)]], `EFT ${on.slice(8)}/${on.slice(5, 7)}`]); }
  }
}
// One receipt paying two invoices: Ridgeline's deposits on the parapets and blocks A & B.
const rp = invoices.find((i) => i.no === invoiceNo(seqOf['ridgeline-parapets'], 1));
const rab = invoices.find((i) => i.no === invoiceNo(seqOf['ridgeline-ab'], 1));
pending.push(['2026-05-05', 'C-1042', [[rp.no, totalOf(rp)], [rab.no, totalOf(rab)]], 'EFT 05/05 deposits']);
// One receipt with money left unallocated: Horizon Crest pays the Bryanston deposit plus R 1 000 extra.
const hb = invoices.find((i) => i.no === invoiceNo(seqOf['horizon-bryanston'], 1));
const hbEntry = pending.find((p) => p[2][0][0] === hb.no); hbEntry[4] = R(1000);
pending.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
pending.forEach(([on, customerId, allocs, reference, extra], i) => {
  const amount = allocs.reduce((t, [, a]) => t + a, 0) + (extra || 0);
  receipts.push({ id: `RCT-${String(101 + i).padStart(4, '0')}`, customerId, receivedOn: on, bank: BANK, reference, amount, allocations: allocs.map(([invoice, a]) => ({ invoice, amount: a })) });
});

const debtorNotes = [
  [invoiceNo(seqOf['baobab-parking'], 2), '2026-01-20T10:30', 'EMP-008', 'Phone', 'Tumelo says payment is waiting on their board approval.'],
  [invoiceNo(seqOf['baobab-parking'], 2), '2026-03-02T09:10', 'EMP-008', 'Email', 'Sent statement and final reminder.'],
  [invoiceNo(seqOf['baobab-parking'], 2), '2026-04-21T11:45', 'EMP-002', 'Phone', 'Escalated to Kagiso. Customer promised payment by end of May.'],
  [invoiceNo(seqOf['silverleaf-b3'], 2), '2026-03-05T14:00', 'EMP-008', 'Email', 'Reminder sent with invoice copy.'],
  [invoiceNo(seqOf['silverleaf-b3'], 2), '2026-04-08T10:20', 'EMP-008', 'Phone', 'Ruth confirmed it is in the next payment run.'],
  [invoiceNo(seqOf['horizon-hatfield'], 2), '2026-04-06T09:00', 'EMP-008', 'Email', 'Statement sent. Customer to pay in instalments.'],
  [invoiceNo(seqOf['harbourview-admin'], 2), '2026-04-28T13:15', 'EMP-008', 'Phone', 'School bursar asked for an updated invoice copy.'],
  [invoiceNo(seqOf['ukhozi-warehouse'], 1), '2026-05-05T15:30', 'EMP-008', 'WhatsApp', 'Deposit overdue — reminded Themba.'],
].map(([invoice, at, byId, method, note]) => ({ invoice, at, byId, method, note }));

// ---------------------------------------------------------------- purchase orders and stock movements
const purchaseOrders = [
  ['PO-2026-179', 'SUP-003', 'WH-003', '2026-04-18', [['MB-105', 20, 145]], 'Cancelled'],
  ['PO-2026-180', 'SUP-004', 'WH-001', '2026-04-20', [['TS-401', 40, 95]], 'Received'],
  ['PO-2026-181', 'SUP-005', 'WH-001', '2026-04-25', [['FL-501', 160, 145], ['FL-502', 120, 220]], 'Partial'],
  ['PO-2026-182', 'SUP-002', 'WH-002', '2026-04-28', [['SL-301', 120, 78], ['SL-302', 96, 65]], 'Open'],
  ['PO-2026-183', 'SUP-001', 'WH-001', '2026-05-01', [['MB-102', 40, 980], ['PR-201', 30, 240]], 'Received'],
  ['PO-2026-184', 'SUP-001', 'WH-001', '2026-05-02', [['MB-103', 800, 32], ['MB-101', 60, 285], ['PR-202', 12, 420]], 'Open'],
].map(([id, supplierId, storeId, orderedOn, lines, status]) =>
  ({ id, supplierId, storeId, orderedOn, lines: lines.map(([productCode, qty, cost]) => ({ productCode, qty, unitCost: R(cost) })), status }));

const isPhys = (code) => products.find((p) => p.code === code).type === 'Physical';
const regionStore = (region) => (region === 'Western Cape' ? 'WH-002' : region === 'Mpumalanga' ? 'WH-003' : 'WH-001');
const raw = []; // { at, kind, productCode, qty, storeId, seq?, poId?, staffId, docRef, reason? }
const push = (m) => raw.push(m);
// Receipts of stock against purchase orders.
let rcv = 40;
for (const po of purchaseOrders) {
  if (po.status !== 'Received' && po.status !== 'Partial') continue;
  rcv += 1;
  const at = addDays(po.orderedOn, 1) + 'T10:30';
  for (const l of po.lines) push({ at, kind: 'Receive', productCode: l.productCode, qty: po.status === 'Partial' ? Math.round(l.qty / 2) : l.qty, storeId: po.storeId, poId: po.id, staffId: stores.find((x) => x.id === po.storeId).managerId, docRef: `RCV-${String(rcv).padStart(4, '0')}` });
}
// Dispatches to jobs (materials on the accepted quote) for jobs started since the January stock take.
let tfr = 20;
for (const j of jobs) {
  if (!j.schedule || j.schedule.start < '2026-01-12' || j.schedule.start > TODAY) continue;
  const q = quotes.find((x) => x.seq === j.seq); const acc = acceptedVersion(q); if (!acc) continue;
  const store = regionStore(j.site.region);
  const on = addDays(j.schedule.start, -1) + 'T07:30';
  const mats = acc.lines.filter((l) => isPhys(l.productCode));
  if (store !== 'WH-001') { // stock travels from the main store first
    tfr += 1; const tat = addDays(j.schedule.start, -3) + 'T08:00';
    for (const l of mats) {
      push({ at: tat, kind: 'Transfer', productCode: l.productCode, qty: -l.qty, storeId: 'WH-001', staffId: 'EMP-005', docRef: `TFR-${String(tfr).padStart(4, '0')}` });
      push({ at: tat, kind: 'Transfer', productCode: l.productCode, qty: l.qty, storeId: store, staffId: 'EMP-005', docRef: `TFR-${String(tfr).padStart(4, '0')}` });
    }
  }
  for (const l of mats) push({ at: on, kind: 'Dispatch', productCode: l.productCode, qty: -l.qty, storeId: store, seq: j.seq, staffId: stores.find((x) => x.id === store).managerId, docRef: `DSP-${String(j.seq).padStart(4, '0')}-1` });
}
// Returns from site, counter sales, April stock-take adjustment.
const ret = (key, code, qty, on, reason, n) => push({ at: on + 'T15:00', kind: 'Return', productCode: code, qty, storeId: regionStore(jobs.find((j) => j.seq === seqOf[key]).site.region), seq: seqOf[key], staffId: 'EMP-005', docRef: `RTN-${String(n).padStart(4, '0')}`, reason });
ret('riverbend-pavilion', 'PR-201', 2, '2026-04-15', 'Site overrun — unopened', 17);
ret('harbourview-admin', 'MB-102', 1, '2026-04-11', 'Over-ordered', 18);
const sell = (on, code, qty, n, customerId) => push({ at: on + 'T11:00', kind: 'Sell', productCode: code, qty: -qty, storeId: 'WH-001', customerId: customerId || null, staffId: 'EMP-005', docRef: `SEL-${String(n).padStart(4, '0')}` });
sell('2026-04-08', 'SL-301', 12, 81, 'C-1035'); sell('2026-04-22', 'MB-101', 4, 82); sell('2026-04-29', 'TS-401', 3, 83, 'C-1035'); sell('2026-05-02', 'SL-302', 8, 84);
push({ at: '2026-04-30T16:00', kind: 'Adjust', productCode: 'SL-301', qty: -8, storeId: 'WH-001', staffId: 'EMP-005', docRef: 'ST-2026-04', reason: 'Stock take variance' });
push({ at: '2026-04-30T16:00', kind: 'Adjust', productCode: 'FL-501', qty: 3, storeId: 'WH-001', staffId: 'EMP-005', docRef: 'ST-2026-04', reason: 'Stock take variance' });

// Opening balances (January stock take) sized so today's on-hand lands on the figures below,
// and no store goes negative on any day. PR-202 and PD-310 end low; MB-104 is discontinued.
const TARGET = { 'MB-101': 84, 'MB-102': 42, 'MB-103': 240, 'MB-104': 18, 'MB-105': 62, 'PR-201': 118, 'PR-202': 6, 'SL-301': 340, 'SL-302': 182, 'TS-401': 54, 'FL-501': 128, 'FL-502': 86, 'PD-310': 9 };
const opening = [];
for (const p of products.filter((x) => x.type === 'Physical')) {
  const mine = raw.filter((m) => m.productCode === p.code).sort((a, b) => (a.at < b.at ? -1 : 1));
  const net = mine.reduce((t, m) => t + m.qty, 0);
  let open = Math.max(0, TARGET[p.code] - net);
  // keep every store at or above zero
  for (const st of stores) {
    let bal = st.id === 'WH-001' ? open : 0, low = bal;
    for (const m of mine.filter((x) => x.storeId === st.id)) { bal += m.qty; low = Math.min(low, bal); }
    if (low < 0) { if (st.id === 'WH-001') open += -low; else throw new Error(`${p.code} negative in ${st.id}`); }
  }
  opening.push({ at: '2026-01-05T08:00', kind: 'Opening', productCode: p.code, qty: open, storeId: 'WH-001', staffId: 'EMP-005', docRef: 'ST-2026-01', reason: 'Opening balance from stock take' });
}
const stockMovements = [...opening, ...raw].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  .map((m, i) => ({ id: `MV-${String(i + 1).padStart(4, '0')}`, at: m.at, kind: m.kind, productCode: m.productCode, qty: m.qty, storeId: m.storeId,
    seq: m.seq ?? null, poId: m.poId ?? null, customerId: m.customerId ?? null, staffId: m.staffId, docRef: m.docRef, reason: m.reason ?? null }));

// ---------------------------------------------------------------- sales targets
// Actual sales = accepted quote value ex VAT. Targets are set around the actuals so the
// statuses come out as intended: one missed, one achieved, several active, one draft.
const db1 = db0();
const accBy = (repId, from, to) => quotes.reduce((t, q) => {
  const a = acceptedVersion(q); const j = jobs.find((x) => x.seq === q.seq);
  return a && a.acceptedOn >= from && a.acceptedOn <= to && (!repId || j.repId === repId) ? t + versionValue(db1, a) : t;
}, 0);
const roundTo = (c, step) => Math.round(c / step) * step;
const STEP = R(10000);
// Targets are stored per rep per month only. Quarterly and annual targets are the sum of
// the months (helpers/targets.js targetRollups), so they can't disagree with them.
const T = (id, repId, year, month, salesTarget, quoteTarget, draft = false) =>
  ({ id, repId, period: { year, month }, salesTarget, quoteTarget, draft });
const decJohan = accBy('EMP-004', '2025-12-01', '2025-12-31');
const aprLiam = accBy('EMP-001', '2026-04-01', '2026-04-30');
const salesTargets = [
  T('ST-2025-088', 'EMP-004', 2025, 12, roundTo(Math.max(decJohan * 1.4, R(500000)), STEP), R(1500000)),
  T('ST-2026-015', 'EMP-001', 2026, 4, roundTo(aprLiam * 0.8, STEP), R(1200000)),
  T('ST-2026-016', 'EMP-004', 2026, 5, R(200000), R(600000)),
  T('ST-2026-017', 'EMP-003', 2026, 5, R(300000), R(900000)),
  T('ST-2026-018', 'EMP-001', 2026, 5, R(250000), R(750000)),
  T('ST-2026-019', 'EMP-002', 2026, 6, R(350000), R(1050000), true),
];

// ---------------------------------------------------------------- reference lists the screens show
const quoteTemplates = [
  ['QT-001', 'Standard Waterproofing Quote', 'Standard 12-month', 'Classic A4', 'LG-01', 'Waterproofing Services Quote'],
  ['QT-002', 'Pool & Deck Restoration', 'Standard 12-month', 'Modern A4', 'LG-02', 'Pool Deck Restoration Quote'],
  ['QT-003', 'Warranty Claim Inspection', 'Warranty-only', 'Classic A4', 'LG-01', 'Warranty Inspection Report'],
  ['QT-004', 'Commercial Roof Refurbishment', 'Commercial 24-month', 'Modern A4', 'LG-02', 'Commercial Roofing Proposal'],
  ['QT-005', 'Residential Single Storey', 'Standard 12-month', 'Compact A4', 'LG-03', 'Residential Waterproofing Quote'],
  ['QT-006', 'Industrial — Factory Floors', 'Industrial', 'Landscape', 'LG-02', 'Industrial Coatings Proposal'],
].map(([id, description, tcs, layout, logoId, heading]) => ({ id, description, tcs, layout, logoId, heading }));
const quoteLogos = [
  ['LG-01', 'ManaGEM Default', 'Standard wordmark on white', 'Landscape', true, '#0F172A'],
  ['LG-02', 'ManaGEM Premier', 'Wordmark with teal underline', 'Landscape', false, '#00BFA6'],
  ['LG-03', 'ManaGEM Light', 'Wordmark on light grey', 'Portrait', false, '#E2E8F0'],
  ['LG-04', 'ManaGEM Mono', 'Single-colour for faxed copies', 'Landscape', false, '#334155'],
].map(([id, name, desc, orientation, primary, swatch]) => ({ id, name, desc, orientation, primary, swatch }));

// ---------------------------------------------------------------- validate and write
const data = { companies, customers, contacts, staff, staffFiles, projectRates, users, jobs, enquiries, inspections, quotes, builds, invoices, receipts, debtorNotes, products, stores, suppliers, purchaseOrders, stockMovements, warranties, salesTargets, quoteTemplates, quoteLogos };
const errors = validate(makeDb(data));
if (errors.length) { console.error('Seed rules failed:\n  ' + errors.join('\n  ')); process.exit(1); }

const out = fileURLToPath(new URL('../dataset.js', import.meta.url));
const lines = ['// GENERATED by app/data/seed/generate.js — do not edit by hand; edit the specs and re-run.',
  '// The prototype\'s one dataset. Money is integer cents ex VAT unless noted. See SCHEMA.md.', ''];
for (const [k, v] of Object.entries(data)) lines.push(`export const ${k} = [\n${v.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n];\n`);
writeFileSync(out, lines.join('\n'));
console.log(`wrote ${out}`);

// ---------------------------------------------------------------- the seeding rules
function validate(db) {
  const e = [];
  const staffNames = new Set(db.staff.map((s) => s.name.toLowerCase()));
  const staffPhones = new Set(db.staff.map((s) => s.phone));
  for (const c of db.customers) {
    const prim = db.contacts.filter((x) => x.customerId === c.id && x.primary);
    if (prim.length !== 1) e.push(`${c.id} has ${prim.length} primary contacts`);
  }
  for (const c of db.contacts) {
    if (staffNames.has(c.name.toLowerCase())) e.push(`contact ${c.id} shares a name with staff`);
    if (staffPhones.has(c.phone)) e.push(`contact ${c.id} shares a phone with staff`);
  }
  const phones = db.contacts.map((c) => c.phone); if (new Set(phones).size !== phones.length) e.push('contact phones not unique');
  for (const p of db.products) if (p.price < p.cost && !p.belowCost) e.push(`${p.code} below cost without a reason`);
  for (const q of db.quotes) for (const v of q.versions) for (const l of v.lines) {
    const p = db.productByCode.get(l.productCode); if (!p) { e.push(`quote ${q.seq} unknown product ${l.productCode}`); continue; }
    const net = Math.round(priceOn(p, v.issuedOn).price * (100 - l.discountPct) / 100);
    if (net < priceOn(p, v.issuedOn).cost && !p.belowCost && !l.belowCost) e.push(`quote ${q.seq} v${v.v} ${l.productCode} below cost`);
  }
  for (const inv of db.invoices) {
    const j = db.jobBySeq.get(inv.seq); const stage = jobStage(db, j, TODAY);
    if (stage === 'lost' || stage === 'cancelled') e.push(`${inv.no} on a ${stage} job`);
    const acc = acceptedVersion(db.quoteBySeq.get(inv.seq));
    if (!acc && !(j.parentSeq != null && inv.kind === 'Warranty')) e.push(`${inv.no} without an accepted quote`);
    if (inv.kind === 'Warranty' && invoiceTotal(db, inv) !== 0) e.push(`${inv.no} warranty invoice not R0`);
    if (inv.issuedOn > TODAY) e.push(`${inv.no} issued in the future`);
  }
  for (const r of db.receipts) {
    const alloc = r.allocations.reduce((t, a) => t + a.amount, 0);
    if (alloc > r.amount) e.push(`${r.id} over-allocated`);
    for (const a of r.allocations) { const inv = db.invoiceByNo.get(a.invoice); if (!inv) e.push(`${r.id} → missing ${a.invoice}`); else if (db.jobBySeq.get(inv.seq).customerId !== r.customerId) e.push(`${r.id} pays another customer's invoice`); }
  }
  for (const inv of db.invoices) if (invoiceBalance(db, inv, TODAY) < 0) e.push(`${inv.no} overpaid`);
  for (const i of db.inspections) { const u = db.userByStaff.get(i.inspectorId); if (!u || !u.permissions.inspect) e.push(`IR ${i.seq} inspector without permission`); }
  for (const j of db.jobs) {
    if (j.schedule && !['foreman'].includes(db.staffById.get(j.schedule.foremanId).role)) e.push(`job ${j.seq} foreman is not a foreman`);
    if (!SELLING_ROLES.includes(db.staffById.get(j.repId).role)) e.push(`job ${j.seq} rep is not in sales`);
    if (j.exit && !j.exit.reason) e.push(`job ${j.seq} exit without reason`);
    if (j.exit && !db.staffById.get(j.exit.byId)) e.push(`job ${j.seq} exit without who marked it`);
    if (db.contactById.get(j.contactId).customerId !== j.customerId) e.push(`job ${j.seq} contact of another customer`);
    const enq = db.enquiryBySeq.get(j.seq);
    for (const ev of enq.events) if (ev.at < enq.receivedAt) e.push(`job ${j.seq} event before the enquiry`);
    for (const p of j.progress) if (p.on < j.schedule.start) e.push(`job ${j.seq} progress before start`);
    if (j.schedule && j.schedule.start < enq.receivedAt.slice(0, 10)) e.push(`job ${j.seq} scheduled before received`);
  }
  // Customer type: a homeowner is a private person; a company, trust, CC, estate, school or
  // club is not (it would show as "Home Owner" on enquiries).
  const KINDS = ['homeowner', 'business', 'body-corporate', 'school'];
  const ORG = /\b(\(Pty\)|Ltd|CC|Trust|Inc|Holdings|Group|Properties|Estates?|Yachts|Lodge|School|Club|Trading|Co|Body Corporate)\b/i;
  for (const c of db.customers) {
    if (!KINDS.includes(c.kind)) e.push(`${c.id} unknown customer kind ${c.kind}`);
    if (c.kind === 'homeowner' && (ORG.test(c.name) || ORG.test(c.legalName || ''))) e.push(`${c.id} ${c.legalName} is an organisation, not a homeowner`);
    if (c.kind !== 'homeowner' && c.kind !== 'school' && /School/.test(c.name)) e.push(`${c.id} a school should be kind school`);
  }
  for (const m of db.stockMovements) {
    if ((m.kind === 'Dispatch' || m.kind === 'Return') && !db.jobBySeq.get(m.seq)) e.push(`${m.id} ${m.kind} without a job`);
    if (!['Dispatch', 'Return'].includes(m.kind) && m.seq) e.push(`${m.id} ${m.kind} should not name a job`);
  }
  for (const p of db.products.filter((x) => x.type === 'Physical')) if (stockOnHand(db, p.code, TODAY) < 0) e.push(`${p.code} negative stock`);
  for (const b of db.builds) { const acc = acceptedVersion(db.quoteBySeq.get(b.seq)); if (!acc) e.push(`build on job ${b.seq} without accepted quote`); }
  return e;
}
