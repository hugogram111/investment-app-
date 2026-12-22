const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
    args: ['--no-sandbox'],
  });
  try {
    const p = await browser.newPage({ locale: 'da-DK', viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(7500);
    await p.route('https://fonts.*/**', (r) => r.abort());
    await p.route('**/api/**', (r) => {
      const u = new URL(r.request().url());
      if (u.pathname.endsWith('research'))
        return r.fulfill({
          json: {
            news: [
              {
                id: 'one',
                title: 'News today',
                summary: 'Summary',
                tickers: [],
                url: 'https://example.org/one?a=1&b=2',
                source: 'Example',
                category: 'General',
                dataSource: 'market',
                publishedAt: new Date().toISOString(),
              },
            ],
          },
        });
      return r.fulfill({
        json: {
          quotes: [
            {
              ticker: 'BTC-DKK',
              price: 123.5,
              currency: 'DKK',
              previousClose: 123,
              changePct: 0.4,
              source: 'CoinGecko',
              quoteAt: new Date(Date.now() + 3000).toISOString(),
            },
          ],
        },
      });
    });
    const base = 'http://127.0.0.1:5173/#';
    await p.goto(base + 'portfolio');
    const search = p.locator('main [role=combobox]');
    await search.fill('IE00BK5BQT80');
    await p.getByRole('option', { name: /VWCE.DE/ }).click();
    await p.getByLabel('VWCE.DE DKK').fill('1200');
    await search.fill('Nordnet Global');
    await search.press('Enter');
    await p.getByLabel('Nordnet Global Indeks DKK').fill('2750,50');
    await search.fill('Min specialfond');
    const manual = p.getByText('Fandt du ikke din investering? Tilføj manuelt');
    await manual.click();
    await p.getByLabel('Beløb i DKK').fill('111,25');
    await p.getByLabel('Kategori').selectOption('fund');
    await p.locator('form button:not([type=button])').click();
    await p.reload();
    assert.equal(await p.getByLabel('Min specialfond DKK').inputValue(), '111,25');
    assert.equal(await p.getByLabel('Nordnet Global Indeks DKK').inputValue(), '2750,50');
    await search.fill('BTC');
    await p
      .getByRole('option', { name: /Bitcoin .*DKK.*123,50/ })
      .first()
      .waitFor();
    await search.press('Enter');
    await p.getByRole('button', { name: /Prisalarmer BTC/i }).click();
    await p.getByText('Fast kurs', { exact: true }).click();
    await p.locator('#alert-up').fill('123,50');
    await p.getByRole('button', { name: /Opret.*alarm/i }).click();
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('iw-private-alerts-v2') || '[]')[0]?.triggered_at,
    );
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.goto(base + 'news');
    await p.locator('article summary').first().click();
    const url = new URL(await p.locator('article details a').first().getAttribute('href'));
    assert.equal(url.searchParams.get('tl'), 'da');
    assert.equal(url.searchParams.get('u'), 'https://example.org/one?a=1&b=2');
    await search.fill('Min nye ETF');
    await manual.click();
    assert.equal(await p.getByLabel('Navn', { exact: true }).inputValue(), 'Min nye ETF');
    assert.deepEqual(errors, []);
    console.log('Passed portfolio, reload, DKK search, target trigger, translations and fallback');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
