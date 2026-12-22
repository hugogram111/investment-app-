import extras from '../_shared/assets.json' with { type: 'json' };
import catalog from '../_shared/catalog.json' with { type: 'json' };
const meta: Record<string, { coinId?: string; is_manual?: boolean }> = catalog;
import listings from '../_shared/listings.json' with { type: 'json' };
// Public market-information proxy. Enable only after reviewing upstream data
// rights and deployment rate limits; quotes may be delayed or unavailable.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const symbols = new Set(['USDDKK=X','EURDKK=X',
  'NVDA',
  'MSFT',
  'AAPL',
  'AMZN',
  'TSLA',
  'ASML.AS',
  'NVO',
  'XOM',
  '^GSPC',
  '^NDX',
  '^DJI',
  '^STOXX50E',
  '^OMX',
  'BTC-USD',
  'ETH-USD',
  'SOL-USD',
  'XRP-USD',
  'DOGE-USD',
  'ADA-USD',
]);
Object.keys(listings).forEach((t) => symbols.add(t));
for (const t of Object.keys(extras)) if (!meta[t]?.is_manual) symbols.add(t);
const ranges = new Set(['1d', '5d', '1mo', '3mo', '6mo', '1y']);
const intervals = new Set(['1m', '5m', '15m', '1h', '1d']);
type Chart = {
  meta?: {
    regularMarketPrice?: number;
    regularMarketTime?: number;
    chartPreviousClose?: number;
    previousClose?: number;
    regularMarketPreviousClose?: number;
    currency?: string;
    shortName?: string;
  };
  timestamp?: number[];
  indicators?: { quote?: { close?: (number | null)[] }[] };
};
const cache = new Map<string, { expires: number; quote: unknown; series: { t: string[]; c: number[] } }>();
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

// One shared DKK request per minute, including simultaneous searches and alarms.
type Coin = { id: string; current_price: number; price_change_percentage_24h: number; last_updated: string };
let batch: Promise<Map<string, Coin>> | undefined;
let expires = 0;
function coinPrices(key?: string) {
  if (batch && Date.now() < expires) return batch;
  expires = Date.now() + 60000;
  batch = (async () => {
    const response = await fetch(
      'https://api.coingecko.com/api/v3/coins/markets?vs_currency=dkk&order=market_cap_desc&per_page=250&page=1&sparkline=false',
      {
        headers: key ? { 'x-cg-demo-api-key': key } : {},
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) throw Error('CoinGecko unavailable');
    const rows: Coin[] = await response.json();
    return new Map(rows.map((c) => [c.id, c]));
  })().catch(() => new Map<string, Coin>());
  return batch;
}
async function getChart(symbol: string, range: string, interval: string) {
  const cacheKey = [symbol, range, interval].join('|');
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached;
  for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
    try {
      const url = new URL('https://' + host + '/v8/finance/chart/' + encodeURIComponent(symbol));
      url.search = new URLSearchParams({ range, interval, includePrePost: 'false' }).toString();
      const response = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) continue;
      const body = await response.json();
      const chart: Chart | undefined = body?.chart?.result?.[0];
      if (!chart) continue;
      const meta = chart.meta ?? {};
      const closes = chart.indicators?.quote?.[0]?.close ?? [];
      const pairs = (chart.timestamp ?? []).flatMap((time, i) =>
        finite(time) && finite(closes[i]) && closes[i]! > 0 ? [{ time, close: closes[i]! }] : [],
      );
      const price = meta.regularMarketPrice;
      const previousClose = meta.regularMarketPreviousClose ?? meta.previousClose ?? meta.chartPreviousClose;
      const quoteAt = meta.regularMarketTime;
      const usable =
        finite(price) && price > 0 && finite(previousClose) && previousClose > 0 && finite(quoteAt);
      const quote = usable
        ? {
            source: 'Yahoo Finance',
            ticker: symbol,
            price,
            previousClose,
            changePct: (100 * (price - previousClose)) / previousClose,
            currency: meta.currency ?? null,
            name: meta.shortName ?? null,
            quoteAt: new Date(quoteAt * 1000).toISOString(),
          }
        : null;
      const entry = {
        expires: Date.now() + (range === '1d' ? 14_000 : range === '5d' ? 55000 : 300_000),
        quote,
        series: { t: pairs.map((p) => new Date(p.time * 1000).toISOString()), c: pairs.map((p) => p.close) },
      };
      if (cache.size >= 600) cache.delete(cache.keys().next().value!);
      cache.set(cacheKey, entry);
      return entry;
    } catch {
      /* try alternate host */
    }
  }
  return null;
}
function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { ...cors, 'Cache-Control': 'no-store' } });
}
export async function quotes(req: Request, token?: string, cgKey?: string) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);

  const params = new URL(req.url).searchParams;
  const tickers = [
    ...new Set(
      (params.get('tickers') ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  const range = params.get('range') ?? '1d',
    interval = params.get('interval') ?? '5m';
  const includeSeries = params.get('series') === '1';
  if (
    !tickers.length ||
    tickers.length > 20 ||
    tickers.some((t) => !symbols.has(t)) ||
    !ranges.has(range) ||
    !intervals.has(interval)
  )
    return json({ error: 'Invalid symbol or range' }, 400);
  const coins = tickers.filter((t) => meta[t]?.coinId);
  const prices = coins.length ? await coinPrices(cgKey) : new Map<string, Coin>();
  const missing = coins.map((t) => meta[t].coinId!).filter((id) => !prices.has(id));
  if (missing.length && prices.size) {
    try {
      const params = new URLSearchParams({ vs_currency: 'dkk', ids: missing.join(',') });
      const res = await fetch('https://api.coingecko.com/api/v3/coins/markets?' + params, {
        headers: cgKey ? { 'x-cg-demo-api-key': cgKey } : {},
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok)
        for (const coin of await res.json()) if (missing.includes(coin.id)) prices.set(coin.id, coin);
    } catch {
      /* Other quotes remain available */
    }
  }
  async function resolve(t: string) {
    const id = meta[t]?.coinId;
    if (id) {
      const c = prices.get(id);
      if (
        !c ||
        !finite(c.current_price) ||
        c.current_price <= 0 ||
        !Number.isFinite(Date.parse(c.last_updated))
      )
        return null;
      const pct = c.price_change_percentage_24h;
      const valid = finite(pct) && pct > -100;
      return {
        expires,
        quote: {
          ticker: t,
          source: 'CoinGecko',
          currency: 'DKK',
          price: c.current_price,
          quoteAt: c.last_updated,
          changePct: valid ? pct : null,
          previousClose: valid ? c.current_price / (1 + pct / 100) : null,
        },
        series: { t: [], c: [] },
      };
    }
    if (token && Object.hasOwn(listings, t) && !includeSeries && /^[A-Z]{1,5}$/.test(t)) {
      const cached = cache.get('us:' + t);
      if (cached && cached.expires > Date.now()) return cached;
      try {
        const r = await fetch('https://finnhub.io/api/v1/quote?symbol=' + t, {
          headers: { 'X-Finnhub-Token': token },
          signal: AbortSignal.timeout(5000),
        });
        if (r.ok) {
          const q = await r.json();
          if (finite(q.c) && q.c > 0 && finite(q.pc) && q.pc > 0 && finite(q.t) && q.t > 0) {
            const item = {
              expires: Date.now() + 14000,
              quote: {
                ticker: t,
                source: 'Finnhub',
                price: q.c,
                previousClose: q.pc,
                changePct: (100 * (q.c - q.pc)) / q.pc,
                quoteAt: new Date(q.t * 1000).toISOString(),
                currency: 'USD',
              },
              series: { t: [], c: [] },
            };
            cache.set('us:' + t, item);
            return item;
          }
        }
      } catch {
        /* independent chart provider below */
      }
    }
    return getChart(t, range, interval);
  }
  const results: Awaited<ReturnType<typeof getChart>>[] = [];
  for (let i = 0; i < tickers.length; i += 6)
    results.push(...(await Promise.all(tickers.slice(i, i + 6).map(resolve))));
  const quotes = results.flatMap((r) => (r?.quote ? [r.quote] : []));
  const series = Object.fromEntries(
    tickers.flatMap((t, i) => (results[i]?.series ? [[t, results[i]!.series]] : [])),
  );
  if (!quotes.length && (!includeSeries || !Object.keys(series).length))
    return json({ error: 'Upstream market data unavailable' }, 502);
  return json({ quotes, ...(includeSeries ? { series } : {}), asOf: new Date().toISOString() });
}
