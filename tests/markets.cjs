const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
    args: ['--no-sandbox'],
  });
  try {
    const p = await browser.newPage({
      locale: 'da-DK',
      viewport: { width: 1360, height: 940 },
      deviceScaleFactor: 0.65,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('https://fonts.*/**', (r) => r.abort());
    await p.goto('http://127.0.0.1:5173/');
    await p.locator('.sweep').waitFor();
    await p.locator('article a').first().waitFor();
    async function shot(key) {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + key + '.png' });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await shot('home');
    for (const route of ['news', 'stock/NVDA', 'crypto']) {
      await p.evaluate((r) => (location.hash = r), route);
      if (route === 'news') {
        await p
          .getByRole('link', { name: /original/i })
          .first()
          .waitFor();
        console.log('market news', await p.locator('article').count());
      } else {
        const graph = p.getByRole('slider');
        await graph.waitFor();
        if (route === 'crypto') {
          await p.getByRole('button', { name: /Solana/ }).click();
          await p.locator('svg[aria-label^="SOL-USD"]').waitFor();
        } else {
          await p.locator('article a').first().waitFor();
          console.log('stock news', await p.locator('article').count());
          await graph.press('Home');
          assert.equal(await graph.getAttribute('aria-valuenow'), '0');
          await graph.press('End');
          await p.waitForFunction(() =>
            document.querySelector('main')?.innerText.includes('Yahoo Finance · Markedskurs'),
          );
          await graph.evaluate((e) => e.blur());
          await shot('day');
          for (const [label, key] of [
            ['5D', '5D'],
            ['1 md.', '1 md.'],
            ['3 md.', '3 md.'],
            ['6 md.', '6 md.'],
            ['1 år', '1 år'],
          ]) {
            await p.getByRole('button', { name: label, exact: true }).click();
            await p.locator('svg[role=slider][aria-label$="' + key + '"]').waitFor();
          }
        }
      }
      await shot(route.split('/')[0]);
      await p.setViewportSize({ width: 390, height: 844 });
      await shot('mobile' + route.split('/')[0]);
      await p.setViewportSize({ width: 1360, height: 940 });
    }
    assert.deepEqual(errors, []);
    console.log('passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
