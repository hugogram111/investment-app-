import { createContext, useState, useMemo, useCallback, useEffect, useContext } from 'react';
import { applyLive, STOCKS, type LiveQuote, type LiveMap } from './marketData';
import { getAsset } from './portfolio';
import { feed } from './feed';
import type { Stock, PricePoint } from './types';
export const periods = { '1d': '1m', '5d': '5m', '1mo': '1h', '3mo': '1h', '6mo': '1d', '1y': '1d' } as const;
export type Period = keyof typeof periods;
export function requestQuotes(tickers: string[], series = false, period: Period = '6mo') {
  return feed<{ quotes: LiveQuote[]; series?: Record<string, { t: string[]; c: number[] }> }>(
    'market-quotes',
    new URLSearchParams({
      tickers: tickers.join(','),
      range: series ? period : '1d',
      interval: series ? periods[period] : '5m',
      series: series ? '1' : '0',
    }),
  );
}
type Context = {
  stocks: Stock[];
  getStock: (ticker: string) => Stock | undefined;
  state: 'loading' | 'connected' | 'unavailable';
  subscribe: (id: string, list: string[]) => void;
};
const MarketContext = createContext<Context | null>(null);
export function MarketProvider({ children }: { children: React.ReactNode }) {
  const [groups, setGroups] = useState<Record<string, string[]>>({});
  const [quotes, setQuotes] = useState<LiveMap>({});
  const [loading, setLoading] = useState(true);
  const subscribe = useCallback((id: string, list: string[]) => setGroups((g) => ({ ...g, [id]: list })), []);
  const symbols = [...new Set(Object.values(groups).flat())]
    .filter((ticker) => {
      const asset = getAsset(ticker);
      return ticker === 'USDDKK=X' || ticker === 'EURDKK=X' || (asset && !asset.is_manual);
    })
    .join(',');
  useEffect(() => {
    const wanted = new Set(symbols.split(','));
    setQuotes((old) => Object.fromEntries(Object.entries(old).filter(([ticker]) => wanted.has(ticker))));
    setLoading(Boolean(symbols));
    if (!symbols) return;
    let active = true,
      busy = false;
    async function load() {
      if (busy || document.hidden) return;
      busy = true;
      const list = symbols
        .split(',')
        .sort((a, b) => Number(!!getAsset(b)?.coinId) - Number(!!getAsset(a)?.coinId));
      for (let i = 0; i < list.length && active; i += 10) {
        const chunk = list.slice(i, i + 10);
        const result = await requestQuotes(chunk).catch(() => null);
        if (active)
          setQuotes((old) => {
            const next = { ...old };
            for (const ticker of chunk) delete next[ticker];
            for (const q of result?.quotes ?? []) if (chunk.includes(q.ticker)) next[q.ticker] = q;
            return next;
          });
      }
      if (active) setLoading(false);
      busy = false;
    }
    const timer = setTimeout(load, 180),
      poll = setInterval(load, 15000);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', load);
    };
  }, [symbols]);
  const stocks = useMemo(() => STOCKS.map((s) => applyLive(s, quotes[s.ticker])), [quotes]);
  const lookup = useMemo(() => {
    const all = new Map(stocks.map((s) => [s.ticker, s]));
    for (const [ticker, q] of Object.entries(quotes)) {
      const a =
        ticker === 'USDDKK=X' || ticker === 'EURDKK=X'
          ? { name: ticker, currency: 'DKK', coinId: '', is_manual: false }
          : getAsset(ticker);
      if (all.has(ticker) || !a || a.is_manual || !a.currency) continue;
      const blank: Stock = {
        ticker,
        name: a.name,
        currency: a.currency,
        exchange: '',
        sector: '',
        description: '',
        beginnerNote: '',
        history: [],
        price: NaN,
        previousClose: NaN,
        dayChangePct: NaN,
        marketCapB: NaN,
        dataSource: 'unavailable',
      };
      if (
        a.coinId &&
        q.source === 'CoinGecko' &&
        q.currency === 'DKK' &&
        Number.isFinite(q.price) &&
        q.price > 0 &&
        Date.parse(q.quoteAt) <= Date.now() + 60000
      ) {
        all.set(ticker, {
          ...blank,
          price: q.price,
          dayChangePct: q.changePct ?? NaN,
          previousClose: q.previousClose ?? NaN,
          source: q.source,
          quoteAt: q.quoteAt,
          dataSource: 'market',
        });
      } else if (!a.coinId) all.set(ticker, applyLive(blank, q));
    }
    return all;
  }, [stocks, quotes]);
  const getStock = useCallback((ticker: string) => lookup.get(ticker), [lookup]);
  return (
    <MarketContext.Provider
      value={{
        stocks,
        getStock,
        subscribe,
        state: Object.keys(quotes).some((k) => lookup.get(k)?.dataSource === 'market')
          ? 'connected'
          : loading
            ? 'loading'
            : 'unavailable',
      }}
    >
      {children}
    </MarketContext.Provider>
  );
}
export function useMarket() {
  const ctx = useContext(MarketContext);
  if (!ctx) throw Error('Missing market provider');
  return ctx;
}
export function useQuotes(id: string, tickers: string[]) {
  const { subscribe } = useMarket();
  const key = tickers.join(',');
  useEffect(() => {
    subscribe(id, key ? key.split(',') : []);
    return () => subscribe(id, []);
  }, [subscribe, id, key]);
}

export function useHistory(ticker: string, market: boolean, period: Period = '6mo') {
  const key = ticker + ':' + period;
  const [result, setResult] = useState<{
    ticker: string;
    points: PricePoint[];
    loading: boolean;
    previousClose?: number;
  }>({
    ticker: '',
    points: [],
    loading: false,
  });
  useEffect(() => {
    if (!market) return;
    let active = true;
    setResult({ ticker: key, points: [], loading: true });
    let busy = false;
    const load = async () => {
      if (busy) return;
      busy = true;
      await requestQuotes([ticker], true, period)
        .then((data) => {
          if (!active) return;
          const series = data.series?.[ticker];
          const points =
            series?.t
              .map((t, i) => ({ date: periods[period] === '1d' ? t.slice(0, 10) : t, price: series.c[i] }))
              .filter(
                (p) => Number.isFinite(p.price) && p.price > 0 && Number.isFinite(Date.parse(p.date)),
              ) ?? [];
          const previousClose =
            period === '1d'
              ? (data.quotes?.find((q) => q.ticker === ticker)?.previousClose ?? undefined)
              : undefined;
          setResult({ ticker: key, points, loading: false, previousClose });
        })
        .catch(() => {
          if (active) setResult({ ticker: key, points: [], loading: false });
        })
        .finally(() => {
          busy = false;
        });
    };
    void load();
    const timer = setInterval(
      () => {
        if (!document.hidden) void load();
      },
      period === '1d' ? 15000 : 60000,
    );
    const resume = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', resume);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', resume);
      clearInterval(timer);
    };
  }, [ticker, market, period, key]);
  return market && result.ticker === key ? result : { points: [], loading: market, previousClose: undefined };
}
