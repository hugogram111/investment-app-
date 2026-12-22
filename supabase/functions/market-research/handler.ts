import assets from '../_shared/assets.json' with { type: 'json' };
import listings from '../_shared/listings.json' with { type: 'json' };
// Optional licensed research feed. No provider key is sent to the browser.
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const allowed = new Set(['NVDA', 'MSFT', 'AAPL', 'AMZN', 'TSLA', 'ASML', 'NVO', 'XOM']);
Object.keys(assets).forEach((t) => allowed.add(t));
Object.keys(listings).forEach((t) => allowed.add(t));
const cache = new Map<string, { expires: number; data: unknown }>();
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers });
}

async function provider(path: string, params: Record<string, string>, token: string) {
  const url = new URL('https://finnhub.io/api/v1/' + path);
  url.search = new URLSearchParams(params).toString();
  const res = await fetch(url, {
    headers: { 'X-Finnhub-Token': token, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('Research source unavailable');
  return res.json();
}
function safeUrl(value: unknown): string | null {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}
function topic(title: string) {
  const groups: [RegExp, string][] = [
    [/\b(bitcoin|crypto|ethereum|solana|blockchain)\b/i, 'Cryptocurrency'],
    [/\b(earnings|quarterly results|profit|revenue)\b/i, 'Company Earnings'],
    [/\b(ai|artificial intelligence|openai|chatgpt)\b/i, 'AI'],
    [/\b(oil|gas|crude|energy|opec)\b/i, 'Energy'],
    [/\b(tech|chips?|software|semiconductor|cloud|apple|microsoft|nvidia)\b/i, 'Technology'],
    [/\b(fed|inflation|economy|interest rates?|gdp|jobs|tariffs?)\b/i, 'Economy'],
  ];
  return groups.find(([pattern]) => pattern.test(title))?.[1] ?? 'General';
}

function normalizeNews(raw: unknown, ticker: string | null, days = 7) {
  if (!Array.isArray(raw)) throw new Error('Invalid news response');
  return raw
    .flatMap((n) => {
      const url = safeUrl(n?.url);
      if (!url || typeof n.headline !== 'string' || typeof n.source !== 'string' || !finite(n.datetime))
        return [];
      if (n.datetime * 1000 < Date.now() - days * 86400000 || n.datetime * 1000 > Date.now() + 60000)
        return [];
      return [
        {
          id: String(n.id ?? url),
          title: n.headline,
          summary: typeof n.summary === 'string' ? n.summary.slice(0, 500) : '',
          aiSummary: '',
          category: topic(n.headline),
          source: n.source,
          url,
          publishedAt: new Date(n.datetime * 1000).toISOString(),
          tickers: ticker ? [ticker] : [],
          dataSource: 'market',
        },
      ];
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 30);
}
async function load(ticker: string | null, token: string) {
  if (!ticker)
    return {
      news: normalizeNews(await provider('news', { category: 'general' }, token), null),
      analyst: null,
    };
  const symbol = ticker;
  const to = new Date(),
    from = new Date(Date.now() - 7 * 86400_000);
  const [newsResponse, ratingsResponse, targetResponse] = await Promise.allSettled([
    provider(
      'company-news',
      { symbol, from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
      token,
    ),
    provider('stock/recommendation', { symbol }, token),
    provider('stock/price-target', { symbol }, token),
  ]);
  const news = newsResponse.status === 'fulfilled' ? normalizeNews(newsResponse.value, ticker) : null;
  const ratings =
    ratingsResponse.status === 'fulfilled' && Array.isArray(ratingsResponse.value)
      ? ratingsResponse.value.sort((a, b) => String(b.period).localeCompare(String(a.period)))[0]
      : null;
  const target = targetResponse.status === 'fulfilled' ? targetResponse.value : null;
  const counts =
    ratings && [ratings.buy, ratings.strongBuy, ratings.hold, ratings.sell, ratings.strongSell].every(finite)
      ? {
          buy: ratings.buy + ratings.strongBuy,
          hold: ratings.hold,
          sell: ratings.sell + ratings.strongSell,
          period: String(ratings.period),
        }
      : null;
  // Do not infer price-target currency for non-US listings from the quote.
  const targets =
    /^[A-Z]{1,5}$/.test(ticker) &&
    target &&
    target.symbol === ticker &&
    target.targetLow <= target.targetMean &&
    target.targetMean <= target.targetHigh &&
    [target.targetMean, target.targetHigh, target.targetLow].every((v) => finite(v) && v > 0)
      ? {
          averageTarget: target.targetMean,
          highTarget: target.targetHigh,
          lowTarget: target.targetLow,
          currency: 'USD',
          updated: String(target.lastUpdated ?? ''),
        }
      : null;
  return { news, analyst: counts || targets ? { counts, targets, source: 'Finnhub' } : null };
}
async function consensus(ticker: string) {
  if (!/^[A-Z]{1,5}$/.test(ticker)) return null;
  try {
    const response = await fetch('https://api.nasdaq.com/api/analyst/' + ticker + '/targetprice', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8500),
    });
    if (!response.ok) return null;
    const { data } = await response.json();
    if (data?.symbol?.toUpperCase() !== ticker) return null;
    const row = data.consensusOverview;
    if (!row) return null;
    const {
      lowPriceTarget: lowTarget,
      priceTarget: averageTarget,
      highPriceTarget: highTarget,
      buy,
      hold,
      sell,
    } = row;
    const targets =
      [lowTarget, averageTarget, highTarget].every((v) => finite(v) && v > 0) &&
      lowTarget <= averageTarget &&
      averageTarget <= highTarget
        ? { lowTarget, averageTarget, highTarget, currency: 'USD', updated: '' }
        : null;
    const counts =
      [buy, hold, sell].every((v) => Number.isInteger(v) && v >= 0) && buy + hold + sell > 0
        ? { buy, hold, sell, period: '' }
        : null;
    // The historical buckets have month labels, not publication dates.
    return targets || counts
      ? { source: 'Nasdaq', targets, counts, checkedAt: new Date().toISOString() }
      : null;
  } catch {
    return null;
  }
}

function plain(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(
      /&(amp|quot|apos|lt|gt|nbsp|#39|#x27);/gi,
      (_, k) =>
        (({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }) as Record<string, string>)[
          k.toLowerCase()
        ] ?? "'",
    )
    .replace(/\s+/g, ' ')
    .trim();
}

async function rss(ticker: string | null) {
  const days = ticker && (assets as Record<string, string[]>)[ticker]?.[1] === 'fund' ? 180 : 7;
  let received = false;
  const sources = ticker
    ? [
        [
          'Yahoo Finance',
          'https://feeds.finance.yahoo.com/rss/2.0/headline?s=' +
            encodeURIComponent(ticker) +
            '&region=US&lang=en-US',
        ],
        ...(/^[A-Z]{1,5}$/.test(ticker)
          ? [['Nasdaq', 'https://www.nasdaq.com/feed/rssoutbound?symbol=' + ticker]]
          : []),
      ]
    : [
        ['CNBC', 'https://www.cnbc.com/id/100003114/device/rss/rss.html'],
        [
          'Google News',
          'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en',
        ],
      ];
  if (ticker && Object.hasOwn(assets, ticker)) {
    const [name, kind] = (assets as Record<string, string[]>)[ticker];
    const query =
      kind === 'crypto'
        ? name + ' cryptocurrency'
        : '"' +
          ticker.split('.')[0] +
          '" ' +
          (kind === 'ETF' ? 'ETF' : name.split(' ').slice(0, 3).join(' '));
    sources.push([
      'Google News',
      'https://news.google.com/rss/search?q=' +
        encodeURIComponent(kind === 'fund' ? ticker : query + ' when:7d') +
        '&hl=en-US&gl=US&ceid=US:en',
    ]);
  }
  const feeds = await Promise.all(
    sources.map(async ([source, path]) => {
      try {
        const response = await fetch(path, { signal: AbortSignal.timeout(5500) });
        if (!response.ok) return [];
        const xml = await response.text();
        if (/<rss\b/i.test(xml)) received = true;
        return Array.from(xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)).flatMap(([, item]) => {
          const get = (tag: string) =>
            plain(
              item.match(new RegExp('<' + tag + '(?: [^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1] ?? '',
            );
          const datetime = Date.parse(get('pubDate'));
          const headline = get('title'),
            url = safeUrl(get('link'));
          if (
            !headline ||
            !url ||
            !(datetime >= Date.now() - days * 86400000 && datetime <= Date.now() + 60000)
          )
            return [];
          return [
            {
              headline,
              url,
              source: get('source') || source,
              datetime: datetime / 1000,
              summary: source === 'Google News' ? '' : get('description').slice(0, 240),
            },
          ];
        });
      } catch {
        return [];
      }
    }),
  );
  const seen = new Set<string>();
  const extra = ticker && Object.hasOwn(assets, ticker) ? (assets as Record<string, string[]>)[ticker] : null;
  const candidates = feeds.flat().filter((n) => {
    if (!extra || !ticker) return true;
    const words = (' ' + n.headline + ' ' + n.summary + ' ').toUpperCase().replace(/[^A-Z0-9ÆØÅ]+/g, ' ');
    const symbol = ticker.split(/[.-]/)[0];
    const label = extra[0]
      .toUpperCase()
      .replace(/[^A-Z0-9ÆØÅ]+/g, ' ')
      .trim();
    return (
      words.includes(' ' + symbol + ' ') ||
      words.includes(' ' + label + ' ') ||
      (extra[1] !== 'crypto' &&
        label.split(' ').length >= 3 &&
        words.includes(' ' + label.split(' ').slice(0, 4).join(' ') + ' '))
    );
  });
  const articles = normalizeNews(candidates, ticker, days).filter((n) => {
    const key = n.title.toLowerCase();
    if (seen.has(key) || seen.has(n.url)) return false;
    seen.add(key);
    seen.add(n.url);
    return true;
  });
  return received || articles.length ? articles : null;
}

const sectorKeys = [
  'technology',
  'healthcare',
  'financial_services',
  'industrials',
  'consumer_cyclical',
  'consumer_defensive',
  'energy',
  'utilities',
  'realestate',
  'basic_materials',
  'communication_services',
];
const mixes = new Map<string, { time: number; data: unknown }>();
export function parseMix(html: string, symbol: string) {
  const text = html.replaceAll('\\"', '"');
  const raw = text.match(/"topHoldings":(\{.*?"sectorWeightings":\[.*?\]\})/s)?.[1];
  if (!raw) return null;
  const h = JSON.parse(raw);
  const share = h.stockPosition?.raw;
  const allocation = Object.assign({}, ...h.sectorWeightings);
  const weights = sectorKeys.map((k) => allocation[k]?.raw ?? 0);
  const sum = weights.reduce((a, b) => a + b, 0);
  if (
    !finite(share) ||
    share <= 0 ||
    share > 1.001 ||
    weights.some((v) => !finite(v) || v < 0) ||
    sum < 0.98 ||
    sum > 1.02
  )
    return null;
  const holdings: Record<string, number> = {};
  for (const item of h.holdings ?? []) {
    const pct = item.holdingPercent?.raw;
    if (/^[A-Z0-9.-]{1,15}$/.test(item.symbol) && finite(pct) && pct > 0 && pct <= 1)
      holdings[item.symbol] = pct;
  }
  return {
    symbol,
    weights: weights.map((v) => (v / sum) * Math.min(share, 1)),
    holdings,
    checked: new Date().toISOString(),
  };
}
async function fundData(symbol: string) {
  const row = (assets as Record<string, string[]>)[symbol];
  if (!row || !['ETF', 'fund'].includes(row[1])) return json({ error: 'Unsupported fund' }, 400);
  const saved = mixes.get(symbol);
  if (saved && saved.time > Date.now()) return json(saved.data);
  let data = null;
  try {
    const res = await fetch('https://finance.yahoo.com/quote/' + encodeURIComponent(symbol) + '/holdings/', {
      signal: AbortSignal.timeout(8500),
    });
    if (res.ok && new URL(res.url).pathname.toUpperCase().includes('/' + symbol + '/'))
      data = parseMix(await res.text(), symbol);
  } catch {
    /* Unavailable breakdown stays unclassified */
  }
  if (mixes.size >= 300) mixes.delete(mixes.keys().next().value!);
  mixes.set(symbol, { time: Date.now() + (data ? 21600000 : 60000), data });
  return json(data);
}

export async function research(req: Request, token?: string) {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);

  const mix = new URL(req.url).searchParams.get('mix');
  if (mix) return fundData(mix);
  const ticker = new URL(req.url).searchParams.get('ticker');

  if (ticker && !allowed.has(ticker)) return json({ error: 'Unsupported ticker' }, 400);
  const us = ticker && !Object.hasOwn(assets, ticker) && /^[A-Z]{1,5}$/.test(ticker) ? ticker : null;
  const key = ticker ?? 'general';
  const saved = cache.get(key);
  if (saved && saved.expires > Date.now()) return json(saved.data);
  try {
    const optional = token && (!ticker || us) ? await load(ticker, token).catch(() => null) : null;
    const [fallback, news] = await Promise.all([
      us && !optional?.analyst?.targets ? consensus(us) : null,
      optional?.news?.length ? optional.news : rss(ticker),
    ]);
    const data = {
      news,
      analyst: fallback?.targets ? fallback : (optional?.analyst ?? fallback),
    };
    if (cache.size >= 500) cache.delete(cache.keys().next().value!);
    cache.set(key, { data, expires: Date.now() + 55000 });
    return json(data);
  } catch {
    return json({ error: 'Research feed unavailable' }, 502);
  }
}
