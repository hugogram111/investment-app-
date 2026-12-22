const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox']});
 try{
 const p=await b.newPage({locale:'da-DK',viewport:{width:390,height:844}});
 p.setDefaultTimeout(12000);
 await p.route('**/api/**',r=>r.fulfill({json:{quotes:['NVDA','USDDKK=X'].map((ticker,i)=>({ticker,price:i?7:100,previousClose:99,changePct:1,currency:i?'DKK':'USD',source:'Fixture',quoteAt:new Date().toISOString()}))}}));
 await p.goto('http://127.0.0.1:5173/#portfolio');
 const s=p.locator('main [role=combobox]');
 await s.fill('NVDA');await s.press('Enter');
 await p.getByLabel('Beregn ud fra antal').check();
 await p.getByLabel('Antal',{exact:true}).fill('2,5');
 await p.getByLabel(/Købspris/).fill('80');
 await p.getByText(/Seneste værdi.*1.750.*25/).waitFor();
 await p.reload();await p.getByText(/Seneste værdi.*1.750.*25/).waitFor();
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('Value, return, reload and mobile layout passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
