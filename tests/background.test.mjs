import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

// Run the real handler with in-memory adapters. This does not emulate SQL or RLS.
test('scheduler reads multiple pages, skips failed subscription lookup and keeps processing', async () => {
  const code = readFileSync('supabase/functions/check-alerts/index.ts','utf8');
  const js = ts.transpileModule(code, {
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
  }).outputText;
  const rows = Array.from({length:105},(_,i)=>({id:String(i+1).padStart(3,'0'),ticker:'NVDA',user_id:'u'+i}));
  const fired = new Set();
  const db = {rpc:async()=>({data:[]}),from(table){
    let limit=2, cursor='', id, user, updating=false;
    const q={
      select(){return q},is(){return q},not(){return q},order(){return q},lte(){return q},or(){return q},
      limit(n){limit=Math.min(n,61);return q},
      gt(_,value){cursor=value;return q},
      eq(k,v){if(k==='id')id=v;if(k==='user_id')user=v;return q},
      update(){updating=true;return q},
      then(done){
        if(table==='push_subscriptions')return done({data:[],error:user==='u1'?new Error('read failed'):null});
        if(updating){assert(!fired.has(id));fired.add(id);return done({data:[{id}]})}
        return done({data:rows.filter(r=>r.id>cursor).slice(0,limit)});
      }
    };
    return q;
  }};
  let handler;
  runInNewContext(js,{
    exports:{},require(name){
      if(name.includes('supabase-js'))return {createClient:()=>db};
      if(name.includes('web-push'))return {setVapidDetails(){}};
      return name.includes('listings')?{NVDA:['NVIDIA','NASDAQ','USD']}:{};
    },
    Deno:{serve(fn){handler=fn},env:{get:()=> 'true'}},
    TextEncoder,URL,URLSearchParams,Response,AbortSignal,
    fetch:async()=>Response.json({quotes:[{ticker:'NVDA',currency:'USD',price:10,changePct:1,quoteAt:new Date().toISOString()}]})
  });
  const result=await handler(new Request('https://example.test',{method:'POST',headers:{'x-alert-secret':'true'}}));
  assert.deepEqual(await result.json(),{processed:105,fired:104,failures:1,delivered:0});
  assert(!fired.has('002'));assert(fired.has('105'));
});
test('a temporary push error queues a device and the next run removes the delivered job',async()=>{
 const code=readFileSync('supabase/functions/check-alerts/index.ts','utf8');
 const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 let handler,job,triggered=false,attempts=0;
 const sub={endpoint:'https://fcm.googleapis.com/test',auth:'sample',p256dh:'sample'};
 const db={rpc:async()=>({data:job?[job]:[]}),from(table){
 let after=false,writing=false,deleting=false;
 const q={select(){return q},is(){return q},not(){return q},order(){return q},lte(){return q},or(){return q},eq(){return q},limit(){return q},gt(){after=true;return q},update(){writing=true;return q},delete(){deleting=true;return q},maybeSingle:async()=>({data:sub}),upsert:async value=>{job=value;return{}},then(done){
 if(table==='push_subscriptions')return done({data:[sub]});
 if(deleting){job=null;return done({})}
 if(writing){triggered=true;return done({data:[{id:'one'}]})}
 return done({data:triggered||after?[]:[{ticker:'NVDA',id:'one',direction:'up',threshold_pct:2,user_id:'owner'}]});
 }};return q;
 }};
 runInNewContext(js,{exports:{},require(name){
 if(name.includes('supabase-js'))return {createClient:()=>db};
 if(name.includes('web-push'))return {setVapidDetails(){},sendNotification:async()=>{if(++attempts===1)throw Error('offline')}};
 return name.includes('listings')?{NVDA:['NVIDIA','NASDAQ','USD']}:{};
 },Deno:{serve(fn){handler=fn},env:{get:()=> 'true'}},TextEncoder,URL,URLSearchParams,Response,AbortSignal,
 fetch:async()=>Response.json({quotes:[{ticker:'NVDA',currency:'USD',price:100,changePct:3,quoteAt:new Date().toISOString()}]})});
 const run=async()=> (await handler(new Request('https://example.test',{method:'POST',headers:{'x-alert-secret':'true'}}))).json();
 assert.equal((await run()).failures,1);assert.equal(job.alert_id,'one');
 assert.equal((await run()).delivered,1);assert.equal(job,null);assert.equal(attempts,2);
});
