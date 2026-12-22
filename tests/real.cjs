const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox'],
  });
  const p = await b.newPage({ locale: 'da-DK', viewport: { width: 390, height: 844 } });
  await p.route('https://fonts.*/**', (r) => r.abort());
  p.on('pageerror', console.error);
  p.on('response', (r) => {
    if (r.url().includes('/api/')) console.log(r.status(), r.url());
  });
  await p.goto('http://127.0.0.1:5173/#stock/NVDA', { waitUntil: 'domcontentloaded' });
  await p.locator('svg[aria-label*="Seneste kurs"]').waitFor({ timeout: 26000 });
  await p.waitForTimeout(1400);
  console.log((await p.locator('main').innerText()).slice(0, 800));
  console.log('width', await p.evaluate(() => document.documentElement.scrollWidth));
  await p.setViewportSize({ width: 1150, height: 950 });
  await p
    .locator('section')
    .filter({ has: p.locator('svg[aria-label*="Seneste kurs"]') })
    .screenshot({ path: process.env.CHART_PATH || 'klarsyn-chart.png' });
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
