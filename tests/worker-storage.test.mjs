import assert from 'node:assert/strict';
// Import the actual ESM Worker, including its local STUMPY bridge.
// A data: URI cannot resolve relative imports and no longer represents deploy behavior.
const worker=(await import(new URL('../cloudflare/worker.js',import.meta.url))).default;
const store=new Map(),env={JSON_BUCKET:{get:async k=>store.has(k)?{text:async()=>store.get(k),httpEtag:'"v"'}:null,put:async(k,v)=>{store.set(k,v);return {etag:'v'}}}};
const req=async(path,method='GET',body,expected=200)=>{const r=await worker.fetch(new Request('https://fixture.invalid'+path,{method,...(body===undefined?{}:{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})}),env);const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data};
const p='/api/monitor/radar/';
let r=await req(p+'settings');assert.equal(r.revision,0);
await req(p+'settings','PUT',{expected_revision:0,section:'risk',values:{riskAmount1:49,riskAmount2:55}});
assert.equal((await req(p+'settings')).riskDefaults.riskAmount1,49);
await req(p+'settings','PUT',{expected_revision:0,section:'risk',values:{riskAmount1:1,riskAmount2:2}},409);
await req(p+'workspace','PUT',{expected_revision:0,workspace:{windows:[]},custom:['BTC','ETH']});
assert.deepEqual((await req(p+'workspace')).custom,['BTC','ETH']);
await req(p+'marks','POST',{symbol:'BTC',color:'purple'});assert.equal((await req(p+'marks')).marks.BTC,'purple');
await req(p+'drawings?symbol=BTC_USDT_PERP','PUT',{expected_revision:0,drawings:[],preferences:{showBollinger:true,showHaSteps:true}});assert.equal((await req(p+'drawings?symbol=BTC_USDT_PERP')).revision,1);
await req(p+'drawings?symbol=BTC_USDT_PERP','PUT',{expected_revision:0,drawings:[]},409);
// Anchored text retains the existing native Text format, including pane coordinates.
const anchored={id:'D-anchor-test',type:'text',modifiedAt:Date.now(),native:{toolType:'Text',points:[{timestamp:1790000000,price:50000}],options:{visible:false,radarTextAnchor:{mode:'anchored',x:320.5,y:85.25},text:{value:'交易計畫',font:{size:12,color:'#ffffff'}}}}};
await req(p+'drawings?symbol=BTC_USDT_PERP','PUT',{expected_revision:1,drawings:[anchored],preferences:{showBollinger:true,showHaSteps:true}});
assert.deepEqual((await req(p+'drawings?symbol=BTC_USDT_PERP')).drawings,[anchored]);
// A legacy R2 row may still carry the token name as `base`. The public
// symbol endpoint must expose symbol-derived ticker without requiring a resync.
store.set('pionex/cache/monitor_universe.json', JSON.stringify({fetched_at:new Date().toISOString(),symbols:[{symbol:'LIT_USDT_PERP',base:'LIGHTER',type:'PERP',quote:'USDT',status:'TRADING'}]}));
const catalog=await req('/api/monitor/symbols');
assert.equal(catalog.symbols[0].base,'LIT');
assert.equal(catalog.symbols[0].source_base,'LIGHTER');
console.log('PASS anchored text exact mock R2 round-trip');
assert.equal((await req('/api/monitor/alerts')).alerts.length,0);
const pending=[];await worker.scheduled({cron:'* * * * *'},env,{waitUntil:p=>pending.push(p)});await Promise.all(pending);assert.equal((await req('/api/monitor/alerts/status')).last_check.ok,true);
assert.equal((await req('/api/market/status?market=crypto')).market,'crypto');
for(const path of ['/api/snapshot','/api/training','/api/champion','/api/model'])await req(path,'GET',undefined,404);
console.log('PASS Worker mock R2: settings/read/conflict, workspace, marks, drawings/read/conflict, alerts list, minute cron, market, retired routes');
