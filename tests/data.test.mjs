import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const { STOCKS, matchStocks, applyLive } = await vite.ssrLoadModule('/src/lib/marketData.ts');
const { quotes } = await vite.ssrLoadModule('/supabase/functions/market-quotes/handler.ts');
const { research } = await vite.ssrLoadModule('/supabase/functions/market-research/handler.ts');
const { glossaryTranslation } = await vite.ssrLoadModule('/src/lib/glossaryTranslations.ts');
const { alertReached } = await vite.ssrLoadModule('/src/lib/alertRules.ts');
const { analyse, findAssets } = await vite.ssrLoadModule('/src/lib/portfolio.ts');
const { valuation } = await vite.ssrLoadModule("/src/lib/valuation.ts");
await vite.close();
const stock = STOCKS[0];
const q = {
  ticker: 'NVDA',
  price: 200,
  previousClose: 190,
  changePct: 5.263,
  currency: 'USD',
  quoteAt: new Date().toISOString(),
};
test('no simulated quotes or targets', () =>
  assert(STOCKS.every((s) => Number.isNaN(s.price) && !s.analyst)));
test('symbol, name, multiple tickers and Danish listings', () => {
  assert(STOCKS.length > 5000);
  assert.equal(matchStocks('meta')[0].ticker, 'META');
  assert(matchStocks('apple').some((s) => s.ticker === 'AAPL'));
  assert(
    matchStocks('NOVO-B.CO, AMD')
      .slice(0, 2)
      .some((s) => s.ticker === 'NOVO-B.CO'),
  );
  assert.equal(matchStocks('ASML.AS')[0].currency, 'EUR');
  assert.equal(matchStocks('ASML')[0].currency, 'USD');
});
test('quote validation and currency separation', () => {
  assert.equal(applyLive(stock, q).price, 200);
  for (const diff of [
    { price: NaN },
    { currency: 'EUR' },
    { ticker: 'MSFT' },
    { quoteAt: 'bad' },
    { previousClose: 0 },
  ])
    assert.equal(applyLive(stock, { ...q, ...diff }).dataSource, 'unavailable');
});
test('Portuguese glossary', () => {
  for (let i = 0; i < 20; i++) assert(glossaryTranslation('pt', i));
});
test('unsupported symbols fail closed', async () => {
  assert.equal((await research(new Request('https://localhost/?ticker=invalid'))).status, 400);
  assert.equal((await quotes(new Request('https://localhost/?tickers=invalid'))).status, 400);
});
test('server normalizes quote and analyst data independently', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      const path = new URL(url).pathname;
      if (path.endsWith('/quote')) return Response.json({ c: 201, pc: 200, t: Date.now() / 1000 });
      if (path.endsWith('/price-target'))
        return Response.json({ symbol: 'NVDA', targetHigh: 230, targetMean: 220, targetLow: 190 });
      if (path.endsWith('/recommendation'))
        return Response.json([
          { buy: 3, strongBuy: 1, hold: 3, sell: 0, strongSell: 0, period: '2026-01-01' },
        ]);
      return Response.json([]);
    };
    const r = await (await research(new Request('https://localhost/?ticker=NVDA'), 'fixture')).json();
    assert.equal(r.analyst.targets.averageTarget, 220);
    assert.equal(r.analyst.counts.buy, 4);
    const market = await (await quotes(new Request('https://localhost/?tickers=NVDA'), 'fixture')).json();
    assert.equal(market.quotes[0].changePct, 0.5);
    assert.equal(
      (await (await research(new Request('https://localhost/?ticker=NOVO-B.CO'), 'fixture')).json()).analyst,
      null,
    );
  } finally {
    globalThis.fetch = original;
  }
});
test('aliases work independently in multi-symbol searches', () => {
  const result = matchStocks('aapl, brk.b, novo b')
    .slice(0, 3)
    .map((s) => s.ticker);
  assert.deepEqual(result.sort(), ['AAPL', 'BRK-B', 'NOVO-B.CO']);
});
test('alert requires a matching, fresh quote after creation and fires at the boundary', () => {
  const now = Date.now();
  const iso = (delta) => new Date(now + delta).toISOString();
  const row = { ticker: 'NVDA', created_at: iso(-3000), threshold_pct: 5, direction: 'up' };
  const market = { ...applyLive(stock, q), quoteAt: iso(-1000), dayChangePct: 5 };
  assert(alertReached(row, market, now));
  assert(alertReached({ ...row, direction: 'down' }, { ...market, dayChangePct: -5 }, now));
  for (const diff of [
    { quoteAt: iso(-4000) },
    { quoteAt: iso(61000) },
    { dayChangePct: 4.99 },
    { ticker: 'AAPL' },
    { dataSource: 'unavailable' },
  ])
    assert(!alertReached(row, { ...market, ...diff }, now));
  assert(!alertReached({ ...row, created_at: iso(-4000000) }, { ...market, quoteAt: iso(-2000000) }, now));
  assert(!alertReached({ ...row, triggered_at: iso(0) }, market, now));
});
test('RSS fallback keeps real source links and drops broken or outdated items', async () => {
  const original = globalThis.fetch;
  try {
    const item = (url, date) =>
      '<item><title><![CDATA[Markets &amp; rates]]></title><link>' +
      url +
      '</link><pubDate>' +
      date.toUTCString() +
      '</pubDate></item>';
    globalThis.fetch = async () =>
      new Response(
        '<rss>' +
          item('https://example.org/news', new Date()) +
          item('javascript:void(0)', new Date()) +
          item('https://example.org/old', new Date(0)) +
          '</rss>',
      );
    const data = await (await research(new Request('https://localhost/'))).json();
    assert.equal(data.news.length, 1);
    assert.equal(data.news[0].title, 'Markets & rates');
    assert.equal(data.news[0].url, 'https://example.org/news');
    assert.equal(data.news[0].dataSource, 'market');
    globalThis.fetch = async () => new Response('unavailable', { status: 503 });
    const outage = await (await research(new Request('https://localhost/?ticker=MSFT'))).json();
    assert.equal(outage.news, null);
  } finally {
    globalThis.fetch = original;
  }
});
test('mixed portfolio weights, overlap and unknown exposure', () => {
  const rows = [
    { ticker: 'NVDA', amount: '2500' },
    { ticker: 'NOVO-B.CO', amount: '2500,00' },
    { ticker: 'VOO', amount: '5000' },
  ];
  const r = analyse(rows, { VOO: { weights: [0.4, 0.2], holdings: { NVDA: 0.08 } } });
  assert.equal(r.total, 10000);
  assert.equal(r.sectors[0], 0.45);
  assert.equal(r.sectors[1], 0.35);
  assert(Math.abs(r.sectors[12] - 0.2) < 1e-8);
  assert(Math.abs(r.overlaps[0][1].sum - 0.29) < 1e-8);
  assert.equal(r.effective, 1 / 0.375);
  assert.equal(analyse(rows, {}).sectors[12], 0.5);
  assert.equal(analyse([], {}).effective, 0);
});
test('asset lookup separates crypto, ETFs, funds and stocks', () => {
  for (const [q, kind, symbol] of [
    ['BTC', '', 'BTC-DKK'],
    ['BTC', 'ETF', 'BTC'],
    ['SOL', '', 'SOL-DKK'],
    ['novo b', '', 'NOVO-B.CO'],
    ['VFIAX', '', 'VFIAX'],
    ['EUNL', '', 'EUNL.DE'],
  ])
    assert.equal(findAssets(q, kind)[0].ticker, symbol);
});
test('fixed targets are inclusive, currency-specific, fresh and one-shot', () => {
  const now = Date.now();
  for (const direction of ['up', 'down']) {
    const row = {
      direction,
      ticker: 'BTC-DKK',
      target_currency: 'DKK',
      target_price: 100,
      threshold_pct: null,
      created_at: new Date(now - 3000).toISOString(),
    };
    const market = {
      ticker: row.ticker,
      price: 100,
      currency: 'DKK',
      dataSource: 'market',
      quoteAt: new Date(now).toISOString(),
    };
    assert(alertReached(row, market, now));
    assert(!alertReached({ ...row, triggered_at: market.quoteAt }, market, now));
    for (const update of [
      { price: direction === 'up' ? 99 : 101 },
      { currency: 'USD' },
      { price: 0 },
      { price: Infinity },
      { quoteAt: row.created_at.replace(/^\d{4}/, '2000') },
      { dataSource: 'unavailable' },
    ])
      assert(!alertReached(row, { ...market, ...update }, now));
  }
});
test('ISIN, Nordnet and symbol collisions', () => {
  assert.equal(findAssets('dk0060747822')[0].ticker, 'SPVIGAKL.CO');
  assert.equal(findAssets('IE00B4L5Y983').filter((a) => a.isin === 'IE00B4L5Y983').length, 2);
  assert.equal(findAssets('Nordnet', 'fund').filter((a) => a.is_manual).length, 6);
  for (const provider of ['Vanguard', 'iShares', 'Xtrackers', 'Danske Invest', 'Sparindex'])
    assert(findAssets(provider).some((a) => a.isin));
  assert.equal(findAssets('BTC')[0].coinId, 'bitcoin');
  assert.equal(findAssets('BTC', 'ETF')[0].kind, 'ETF');
});
test('CoinGecko matches by id, with no fabricated prices on missing data', async () => {
  const saved = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      assert.equal(new URL(url).searchParams.get('vs_currency'), 'dkk');
      return Response.json([
        {
          id: 'bitcoin',
          current_price: 101,
          price_change_percentage_24h: 1,
          last_updated: new Date().toISOString(),
        },
      ]);
    };
    const result = await (await quotes(new Request('https://localhost/?tickers=BTC-DKK,ETH-DKK'))).json();
    assert.equal(result.quotes.length, 1);
    assert.equal(result.quotes[0].currency, 'DKK');
    assert.equal(result.quotes[0].ticker, 'BTC-DKK');
  } finally {
    globalThis.fetch = saved;
  }
});
test('fractional units, native return and missing FX',()=>{
 assert.deepEqual(valuation('2,5','80',100,7),{amount:'1750.00',performance:0.25});
 assert.equal(valuation('2','50',100,NaN),null);
 assert.equal(valuation('1','',100,1).performance,null);
});
