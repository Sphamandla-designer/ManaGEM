// Product prices on a given day (cents, ex VAT). priceHistory lists earlier prices, each valid
// from `from` up to (not including) `until`; outside those ranges the current price applies.
export const priceOn = (product, iso) => {
  const old = (product.priceHistory || []).find((h) => iso >= h.from && iso < h.until);
  return old ? { price: old.price, cost: old.cost } : { price: product.price, cost: product.cost };
};
export const isBelowCost = (product) => product.price < product.cost;
export const isPhysical = (product) => product.type === 'Physical';
