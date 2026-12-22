import type { Stock } from './types';
import listings from '../../supabase/functions/_shared/listings.json';
const featured =
  'NVDA MSFT AAPL AMZN TSLA ASML.AS NVO XOM META GOOGL AVGO AMD NFLX TSM JPM V WMT COST ORCL PLTR NOVO-B.CO'.split(
    ' ',
  );
const list: Record<string, string[]> = listings;
export const STOCKS: Stock[] = [...new Set([...featured, ...Object.keys(list)])]
  .filter((t) => list[t])
  .map((ticker) => {
    const [name, exchange, currency] = list[ticker];
    return {
      ticker,
      name: ticker === 'NVDA' ? 'NVIDIA Corporation' : name,
      exchange,
      currency,
      sector: '',
      description: '',
      beginnerNote: '',
      price: NaN,
      previousClose: NaN,
      dayChangePct: NaN,
      marketCapB: NaN,
      history: [],
      dataSource: 'unavailable',
    };
  });
export function matchStocks(query: string, stocks = STOCKS) {
  const q = query.trim().toUpperCase();
  if (!q) return stocks;
  const terms = q
    .split(/[,;\n]+/)
    .map((x) =>
      x
        .trim()
        .replace(/^BRK[. ]/, 'BRK-')
        .replace(/^NOVO[. ]B(\.CO)?$/, 'NOVO-B.CO'),
    )
    .filter(Boolean)
    .slice(0, 40);
  function rank(s: Stock) {
    return Math.min(
      ...terms.map((term) =>
        s.ticker === term
          ? 0
          : s.ticker.startsWith(term)
            ? 1
            : s.name.toUpperCase().startsWith(term)
              ? 2
              : (s.name + ' ' + s.exchange).toUpperCase().includes(term)
                ? 3
                : 4,
      ),
    );
  }
  return stocks
    .map((s) => ({ s, r: rank(s) }))
    .filter((x) => x.r < 4)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.s);
}
export const NEWS_CATEGORIES = [
  'All',
  'US Markets',
  'European Markets',
  'Technology',
  'AI',
  'Energy',
  'Cryptocurrency',
  'Economy',
  'Company Earnings',
] as const;

export interface LiveQuote {
  ticker: string;
  price: number;
  previousClose: number | null;
  changePct: number | null;
  currency: string;
  quoteAt: string;
  source: string;
}
export type LiveMap = Record<string, LiveQuote>;
export function applyLive(stock: Stock, q?: LiveQuote): Stock {
  if (
    !q ||
    q.ticker !== stock.ticker ||
    q.currency !== stock.currency ||
    q.previousClose == null || q.changePct == null ||
    !(q.price > 0 && q.previousClose > 0) ||
    ![q.price, q.previousClose, q.changePct, Date.parse(q.quoteAt)].every(Number.isFinite) ||
    Date.parse(q.quoteAt) > Date.now() + 60000
  )
    return stock;
  return {
    ...stock,
    price: q.price,
    previousClose: q.previousClose,
    dayChangePct: q.changePct,
    quoteAt: q.quoteAt,
    source: q.source,
    dataSource: 'market',
  };
}
