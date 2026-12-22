const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox']});
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.route('https://fonts.*/**', r => r.abort());
    await p.route('**/api/**', r => r.fulfill({status:503,body:'{}'}));
    await p.addInitScript(() => {
      localStorage.setItem('iw-private-alerts-v2', JSON.stringify([{
        id:'a',ticker:'NVDA',direction:'up',threshold_pct:5,created_at:new Date().toISOString()
      }]));
      localStorage.setItem('klarsyn-portfolios-v1-guest','{');
      localStorage.setItem('iw-private-watchlist-v2','[null]');
    });
    const base = 'http://127.0.0.1:5173/#';
    const request = p.waitForRequest(r => r.url().includes('market-quotes?'));
    await p.goto(base+'stock/NOTREAL999');
    assert.equal(new URL((await request).url()).searchParams.get('tickers'),'NVDA');
    await p.getByRole('alert').first().waitFor();
    await p.goto(base+'portfolio');
    await p.getByRole('alert').nth(1).waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('klarsyn-portfolios-v1-guest')),'{');
    assert.equal(await p.locator('main [role=combobox]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Invalid symbol isolated, unreadable guest data preserved');
  } finally { await b.close(); }
})().catch(e=>{ console.error(e);process.exit(1); });
