import type { PriceAlert, Stock } from './types';

export function alertReached(alert: PriceAlert, stock?: Stock, now = Date.now()) {
  if (alert.triggered_at || stock?.ticker !== alert.ticker || stock.dataSource !== 'market') return false;
  const time = Date.parse(stock.quoteAt ?? '');
  const created = Date.parse(alert.created_at);
  if (!(time >= created && time >= now - 30 * 60_000 && time <= now + 60_000)) return false;
  if (alert.target_price != null) {
    const target = alert.target_price;
    if (
      alert.threshold_pct != null ||
      !Number.isFinite(target) ||
      target <= 0 ||
      stock.currency !== alert.target_currency ||
      !Number.isFinite(stock.price) ||
      stock.price <= 0
    )
      return false;
    return alert.direction === 'up'
      ? stock.price >= target
      : alert.direction === 'down' && stock.price <= target;
  }
  if (!Number.isFinite(stock.dayChangePct) || alert.threshold_pct == null || !(alert.threshold_pct > 0))
    return false;
  return alert.direction === 'up'
    ? stock.dayChangePct >= alert.threshold_pct
    : alert.direction === 'down' && stock.dayChangePct <= -alert.threshold_pct;
}
