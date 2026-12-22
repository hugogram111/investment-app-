const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let feed = true,
    news = true,
    price = 200,
    target = 220;
  await page.clock.install();
  page.setDefaultTimeout(7500);
  await page.route('https://fonts.*/**', (route) => route.abort());
  await page.route('**/api/**', async (route) => {
    const u = new URL(route.request().url()),
      h = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Content-Type': 'application/json',
      };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: h, body: '' });
    if (u.pathname.endsWith('/market-quotes')) {
      if (!feed) return route.fulfill({ status: 502, headers: h, body: '{}' });
      const tickers = u.searchParams.get('tickers').split(',');
      const quoteAt = await page.evaluate(() => new Date().toISOString());
      const quotes = tickers.map((t) => ({
        ticker: t,
        source: 'Finnhub',
        price,
        previousClose: 190,
        changePct: 5.2631,
        currency: t === 'ASML.AS' ? 'EUR' : 'USD',
        name: t,
        quoteAt,
      }));
      return route.fulfill({
        status: 200,
        headers: h,
        body: JSON.stringify({
          quotes,
          series: Object.fromEntries(
            tickers.map((t) => [
              t,
              {
                t: ['2026-09-20T00:00:00Z', '2026-12-19T00:00:00Z', '2026-12-21T00:00:00Z'],
                c: [190, 197, 200],
              },
            ]),
          ),
        }),
      });
    }
    if (u.pathname.endsWith('/market-research')) {
      if (!news) return route.fulfill({ status: 503, headers: h, body: '{}' });
      return route.fulfill({
        status: 200,
        headers: h,
        body: JSON.stringify({
          news: [
            {
              id: 'fixture',
              title: 'Test source headline',
              summary: 'Test summary',
              source: 'Fixture source',
              category: 'General',
              url: 'https://example.org/article',
              publishedAt: new Date().toISOString(),
              tickers: ['NVDA'],
              dataSource: 'market',
            },
          ],
          analyst: {
            source: 'Fixture provider',
            counts: { buy: 4, hold: 3, sell: 2, period: '2026-12-01' },
            targets: {
              averageTarget: target,
              highTarget: 230,
              lowTarget: 180,
              currency: 'USD',
              updated: '2026-12-01',
            },
          },
        }),
      });
    }
    return route.fulfill({ status: 200, headers: h, body: '{}' });
  });
  await page.goto('http://127.0.0.1:5173/#stock/NVDA');
  await page.getByText('Fixture provider', { exact: false }).first().waitFor();
  await page.locator('svg[aria-label*="Latest price"]').waitFor();
  const graph = page.locator('svg[aria-label*="Latest price"]');
  assert.match(await graph.getAttribute('aria-label'), /220/);
  price = 204;
  target = 225;
  await page.clock.fastForward(61000);
  await page.locator('svg[aria-label*="204"][aria-label*="225"]').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.clock.resume().catch(() => {});

  await page.getByRole('link', { name: 'Read original source' }).waitFor();
  assert.equal(
    await page.getByRole('link', { name: 'Read original source' }).getAttribute('href'),
    'https://example.org/article',
  );
  assert.match(await page.locator('h1').innerText(), /NVIDIA/);
  await page.goto('http://127.0.0.1:5173/#alerts');
  await page.locator('#alert-stock').selectOption('NVDA');
  await page.locator('#alert-up').fill('4');
  await page.locator('#alert-down').fill('');
  await page.getByRole('button', { name: 'Create alert' }).click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('iw-private-alerts-v2') || '[]').length === 1,
  );
  await page.reload();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('iw-private-alerts-v2') || '[]')[0]?.triggered_at,
  );
  feed = false;
  news = false;
  await page.goto('http://127.0.0.1:5173/#stock/NVDA');
  await page.reload();
  await page.getByText('Verified analyst data is unavailable for this stock.', { exact: true }).waitFor();
  await page.getByText('Quote unavailable', { exact: true }).first().waitFor();
  assert.equal(await graph.count(), 0);
  assert.equal(errors.length, 0);
  console.log(
    JSON.stringify({
      mockQuotes: true,
      mockHistory: true,
      mockResearch: true,
      newsLink: true,
      alertTriggered: true,
      fallback: true,
      errors,
    }),
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
