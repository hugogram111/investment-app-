const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, args: ['--no-sandbox'] });
  try {
    const p = await b.newPage({
      locale: 'da-DK',
      viewport: { width: 1360, height: 1000 },
      deviceScaleFactor: 0.65,
    });
    p.setDefaultTimeout(18000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('https://fonts.*/**', (r) => r.abort());
    await p.goto('http://127.0.0.1:5173/#portfolio');
    async function pick(q) {
      const box = p.locator('main [role=combobox]');
      await box.fill(q);
      await box.press('Enter');
    }
    async function shot(key) {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + key + '.png' });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    for (const [ticker, n] of [
      ['NVDA', '2500'],
      ['NOVO-B.CO', '1250,50'],
      ['VOO', '3000'],
      ['QQQ', '1200'],
    ]) {
      await pick(ticker);
      await p.getByLabel(ticker + ' DKK', { exact: true }).fill(n);
    }
    await p.getByText('VOO + NVDA + QQQ', { exact: true }).waitFor();
    await shot('portfolio');
    await p.setViewportSize({ width: 390, height: 844 });
    await shot('mobilep');
    await p.getByText('Planlagt', { exact: true }).click();
    await p.getByText('Kopiér fra den anden liste').click();
    await p.getByLabel('Fjern VOO').click();
    await p.reload();
    assert.equal(await p.getByLabel('NVDA DKK').inputValue(), '2500');
    assert.equal(await p.getByLabel('VOO DKK').count(), 0);
    await p.getByText('Nuværende', { exact: true }).click();
    assert.equal(await p.getByLabel('VOO DKK').inputValue(), '3000');
    await p.getByLabel('Nyheder VOO').click();
    for (const ticker of ['VOO', 'VFIAX', 'BTC', 'SOL', 'NVDA']) {
      if (ticker !== 'VOO') await pick(ticker);
      await p.waitForURL('**#news/' + (['BTC', 'SOL'].includes(ticker) ? ticker + '-DKK' : ticker));
      await p.locator('article a').first().waitFor();
      console.log(ticker, await p.locator('article').count());
      await shot('feed' + ticker);
    }
    await p.getByText('Hele markedet').click();
    await p.waitForURL('**#news');
    await p.locator('article a').first().waitFor();
    assert.deepEqual(errors, []);
    console.log('passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
