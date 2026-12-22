export function decimal(s: string) {
  return /^\d{1,12}([.,]\d{0,12})?$/.test(s) ? Number(s.replace(',', '.')) : 0;
}
export function valuation(quantity: string, basis: string, price: number, fx: number) {
  const units = decimal(quantity),
    cost = decimal(basis);
  const value = units * price * fx;
  if (!(units > 0 && price > 0 && fx > 0 && Number.isFinite(value) && value < 1e12)) return null;
  return { amount: value.toFixed(2), performance: cost > 0 ? price / cost - 1 : null };
}
