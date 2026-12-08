import assert from 'node:assert/strict';
const worker=(await import(process.env.TEST_DASHBOARD==='1'?'./worker-dashboard.mjs':'./worker.mjs')).default;
const main='https://axisflow.example.com';
const now=Math.floor(Date.now()/86400000)*86400000+3600000;
const latest={value:37,update_time:new Date(now).toISOString()};
const history=[{value:15,timestamp:Math.floor((now-86400000)/1000)}];
const sameDay={value:65,timestamp:Math.floor((now-1800000)/1000)};
const newerDay={value:18,timestamp:Math.floor((now+1800000)/1000)};
const calls=[];let mode='ok';
const payload=(kind)=>({ok:true,source:'CMC_PUBLIC_KEYLESS',data:kind==='latest'?latest:mode==='same-day'?[...history,sameDay]:mode==='history-newer'?[...history,newerDay]:history});
const binding={fetch:async req=>{const u=new URL(req.url);calls.push('binding:'+u.pathname+u.search);assert.equal(u.origin,main);if(mode==='bad'||mode==='fallback'||mode==='history-only'&&u.pathname.endsWith('/latest'))return Response.json({error:'CMC public API HTTP 429'},{status:502});return Response.json(payload(u.pathname.split('/').at(-1)));}};
const old=globalThis.fetch;
globalThis.fetch=async url=>{const u=new URL(url);calls.push('fetch:'+u.hostname+u.pathname);if(u.origin===main&&mode==='public')return Response.json(payload(u.pathname.split('/').at(-1)));if(u.hostname==='pro-api.coinmarketcap.com'&&mode==='fallback')return Response.json({data: u.pathname.endsWith('/latest')?latest:history});return Response.json({}, {status:429});};
async function rpc(env={UPSTREAM_BASE_URL:main,SSTATE_MARKET:binding}){const r=await worker.fetch(new Request('https://mcp.test/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'get_fear_greed_today',arguments:{}}})}),env);return (await r.json()).result.structuredContent;}
try{
 let p=await rpc();assert.equal(p.value,37);assert.equal(p.semantic_color,'orange');assert.equal(p.source,'CMC_AXISFLOW_SHARED_WORKER');assert.deepEqual(calls.sort(),['binding:/api/monitor/cmc-fear-greed/historical?limit=370','binding:/api/monitor/cmc-fear-greed/latest']);console.log('PASS shared service binding only');
 calls.length=0;mode='same-day';p=await rpc();assert.equal(p.value,37);assert.equal(p.previous_value,15);assert.equal(p.change_from_previous,22);assert.equal(p.semantic_color,'orange');console.log('PASS same UTC-day historical point replaced as in web');
 calls.length=0;mode='history-newer';p=await rpc();assert.equal(p.value,18);assert.equal(p.previous_value,15);assert.equal(p.used_historical_fallback,true);console.log('PASS newest actual point selected as in web');
 calls.length=0;mode='public';p=await rpc({UPSTREAM_BASE_URL:main});assert.equal(p.value,37);assert.equal(p.source,'CMC_AXISFLOW_SHARED_WORKER');assert.equal(calls.length,2);assert(calls.every(x=>x.startsWith('fetch:axisflow.example.com/')));console.log('PASS same public route without binding');
 calls.length=0;mode='fallback';p=await rpc();assert.equal(p.value,37);assert.equal(p.source,'CMC_OFFICIAL_KEYLESS_API');assert.equal(p.warnings.length,2);assert.equal(calls.length,4);assert(!calls.some(x=>x.includes('cmc-fear-greed.levinlive1984')));console.log('PASS official fallback after shared route failure');
 calls.length=0;mode='history-only';p=await rpc();assert.equal(p.value,15);assert.equal(p.used_historical_fallback,true);assert.equal(p.source,'CMC_AXISFLOW_SHARED_WORKER');console.log('PASS historical fallback timestamp preserved');
 calls.length=0;mode='bad';p=await rpc();assert.equal(p.available,false);assert.equal(p.value,undefined);assert.equal(calls.length,4);console.log('PASS both routes fail without fabricated value');
}finally{globalThis.fetch=old;}
