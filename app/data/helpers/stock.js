import { sum } from '../money.js';
/** Stock on hand for a product (optionally one store), as at `asOf`: the sum of its movements. */
export const stockOnHand = (db, code, asOf, storeId) =>
  sum((db.movementsByProduct.get(code) || []).filter((m) => m.at.slice(0, 10) <= asOf && (!storeId || m.storeId === storeId)), (m) => m.qty);
/** Physical, current product at or below its reorder level. */
export const isLowStock = (db, product, asOf) =>
  product.type === 'Physical' && product.current && stockOnHand(db, product.code, asOf) <= product.reorderLevel;
export const lowStock = (db, asOf) => db.products.filter((p) => isLowStock(db, p, asOf));
export const stockValue = (db, asOf) => sum(db.products.filter((p) => p.type === 'Physical'), (p) => stockOnHand(db, p.code, asOf) * p.cost);
