import catalog from '../../supabase/functions/_shared/catalog.json';
import extras from '../../supabase/functions/_shared/assets.json';
import sectors from '../../supabase/functions/_shared/sectors.json';
import { STOCKS } from './marketData';
export type Kind = 'stock' | 'ETF' | 'fund' | 'crypto';
export type Asset = {
  ticker: string;
  name: string;
  kind: Kind;
  sector?: number;
  isin?: string;
  currency?: string;
  coinId?: string;
  symbol?: string;
  is_manual?: boolean;
};
const assets = new Map<string, Asset>();
const metadata: Record<string, Partial<Asset>> = catalog;
for (const { ticker, name, currency } of STOCKS)
  assets.set(ticker, {
    ticker,
    name,
    currency,
    kind: 'stock',
    sector: (sectors as Record<string, number>)[ticker],
  });
for (const [ticker, [name, kind]] of Object.entries(extras))
  if (!assets.has(ticker))
    assets.set(ticker, { ticker, name, kind: kind as Kind, currency: 'USD', ...metadata[ticker] });
export function getAsset(symbol: string) {
  return assets.get(symbol);
}
const clean = (s: string) => s.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
const priority = (a: Asset) => (a.isin || a.is_manual || a.coinId ? 0 : 1);
const index = Array.from(assets.values())
  .filter((a) => a.kind !== 'crypto' || a.coinId)
  .sort((a, b) => priority(a) - priority(b))
  .map((a) => ({ a, name: clean(a.name), ticker: clean(a.ticker) }));
export function findAssets(query: string, kind?: Kind) {
  const q = clean(query).replace(/^NOVOB$/, 'NOVOBCO');
  if (!q) return [];
  const groups: Asset[][] = [[], [], [], []];
  for (const { a, name, ticker } of index) {
    if (kind && kind !== a.kind) continue;
    const rank =
      a.isin === q ||
      ticker === q ||
      (a.kind === 'crypto' && clean(a.symbol || '') === q) ||
      a.ticker.split('.')[0] === q ||
      name === q
        ? 0
        : ticker.startsWith(q) || (a.symbol && clean(a.symbol).startsWith(q))
          ? 1
          : name.startsWith(q)
            ? 2
            : name.includes(q) || a.isin?.startsWith(q)
              ? 3
              : -1;
    if (rank >= 0 && groups[rank].length < 40) {
      if (a.kind === 'crypto' && rank === 0 && !groups[0][0]?.coinId) groups[rank].unshift(a);
      else groups[rank].push(a);
    }
  }
  return groups.flat().slice(0, 40);
}
export type Position = { ticker: string; amount: string; quantity?:string; basis?:string; manual?: Asset };
export function positionAsset(r: Position) {
  if (
    typeof r.ticker === 'string' &&
    r.ticker.startsWith('USER-') &&
    r.manual?.is_manual &&
    r.manual.ticker === r.ticker &&
    typeof r.manual.name === 'string' &&
    ['stock', 'ETF', 'fund', 'crypto'].includes(r.manual.kind)
  )
    return r.manual;
  return getAsset(r.ticker);
}
export function displayTicker(a: Asset) {
  return a.is_manual ? a.name : a.symbol || a.ticker;
}

export type Mix = { symbol: string; weights: number[]; holdings: Record<string, number>; checked: string };
export function amount(raw: string) {
  return /^(?:\d{1,12}([.,]\d{0,2})?|[.,]\d{1,2})$/.test(raw) ? Number(raw.replace(',', '.')) : 0;
}
export function analyse(rows: Position[], mixes: Record<string, Mix | null>) {
  const total = rows.reduce((s, r) => s + amount(r.amount), 0);
  const positions = rows
    .map((r) => ({ ...r, weight: total ? amount(r.amount) / total : 0 }))
    .filter((r) => r.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  const sectors = Array<number>(13).fill(0);
  const types: Record<Kind, number> = { stock: 0, ETF: 0, fund: 0, crypto: 0 };
  const exposure = new Map<string, { sum: number; via: string[] }>();
  function add(key: string, pct: number, source: string) {
    const entry = exposure.get(key) ?? { sum: 0, via: [] };
    entry.sum += pct;
    entry.via.push(source);
    exposure.set(key, entry);
  }
  let squares = 0;
  for (const row of positions) {
    const { ticker, weight } = row;
    const asset = positionAsset(row)!;
    types[asset.kind] += weight;
    squares += weight * weight;
    if (asset.kind === 'stock') {
      sectors[asset.sector ?? 12] += weight;
      add(ticker, weight, ticker);
    } else if (asset.kind === 'crypto') sectors[11] += weight;
    else {
      const mix = mixes[ticker];
      let used = 0;
      if (mix) {
        mix.weights.forEach((v, i) => {
          sectors[i] += v * weight;
          used += v;
        });
        for (const [k, v] of Object.entries(mix.holdings)) add(k, v * weight, ticker);
      }
      sectors[12] += Math.max(0, 1 - used) * weight;
    }
  }
  const overlaps = [...exposure.entries()]
    .filter(([, v]) => v.via.length > 1)
    .sort((a, b) => b[1].sum - a[1].sum);
  return {
    total,
    positions,
    types,
    sectors,
    overlaps,
    effective: squares ? 1 / squares : 0,
    top3: positions.slice(0, 3).reduce((s, r) => s + r.weight, 0),
  };
}
