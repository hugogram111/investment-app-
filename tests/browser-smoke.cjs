const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox'],
  });
  const ctx = await browser.newContext({ locale: 'da-DK', viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errors = [];
  const overflow = [];
  await p.route('https://fonts.*/**', (r) => r.abort());
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/api/**', (route) => route.fulfill({ status: 503, body: '{}' }));
  await p.goto('http://127.0.0.1:5173/');
  await p.locator('h1').waitFor();
  assert.equal(await p.locator('html').getAttribute('lang'), 'da');
  assert.match(await p.locator('h1').innerText(), /aktiemarkedet/i);

  await p.goto('http://127.0.0.1:5173/#stocks');
  await p.getByRole('searchbox').fill('NVIDIA');
  await p.getByRole('button', { name: /Tilføj.*NVIDIA/ }).click();
  await p.goto('http://127.0.0.1:5173/#watchlist');
  await p.getByRole('button', { name: /^NVIDIA Corporation/ }).waitFor();
  await p.reload();
  await p.getByRole('button', { name: /^NVIDIA Corporation/ }).waitFor();
  await p.goto('http://127.0.0.1:5173/#alerts');
  await p.locator('#alert-stock').selectOption('NVDA');
  await p.locator('#alert-up').fill('4,5');
  await p.locator('#alert-down').fill('');
  await p.getByRole('button', { name: /Opret.*alarm/i }).click();
  await p.getByText('NVIDIA Corporation', { exact: false }).last().waitFor();
  const rows = await p.evaluate(() => JSON.parse(localStorage.getItem('iw-private-alerts-v2')));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].threshold_pct, 4.5);
  assert.equal(rows[0].triggered_at, null);
  await p.reload();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('iw-private-alerts-v2')).length), 1);
  await p.locator('header select').selectOption('de');
  await p.reload();
  assert.equal(await p.locator('html').getAttribute('lang'), 'de');
  for (const width of [390, 1280]) {
    await p.setViewportSize({ width, height: 844 });
    for (const lang of ['en', 'da', 'de', 'fr', 'es', 'pl', 'ru', 'zh', 'pt']) {
      await p.locator('header select').selectOption(lang);
      for (const path of [
        'home',
        'stocks',
        'crypto',
        'portfolio',
        'stock/NVDA',
        'news',
        'watchlist',
        'alerts',
        'glossary',
        'profile',
      ]) {
        await p.evaluate((path) => (location.hash = '#' + path), path);
        await p.waitForTimeout(20);
        const report = await p.evaluate(() => ({
          w: document.documentElement.scrollWidth,
          inner: innerWidth,
          heading: document.querySelector('h1')?.textContent,
        }));
        if (report.w > width + 2) overflow.push({ width, lang, path, ...report });
        assert(report.heading);
      }
      assert.equal(await p.locator('html').getAttribute('lang'), lang);
    }
  }
  await p.locator('header select').selectOption('en');
  await p.goto('http://127.0.0.1:5173/#home');
  await p.goto('http://127.0.0.1:5173/#stock/NVDA');
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.route('**/api/**', (route) => route.abort());
  await guestPage.goto('http://127.0.0.1:5173/#watchlist');
  assert.equal(await guestPage.evaluate(() => localStorage.getItem('iw-private-watchlist-v2')), null);
  console.log(
    JSON.stringify({
      errors,
      overflow,
      checkedViews: 180,
      guestIsolation: true,
      watchlistPersistence: true,
      alertValidationAndPersistence: true,
      languagePersistence: true,
    }),
  );
  await browser.close();
  assert.equal(errors.length, 0);
  assert.equal(overflow.length, 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
