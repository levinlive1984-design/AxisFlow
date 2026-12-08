import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../cloudflare/worker.js',import.meta.url),'utf8');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
const ROOT='https://white-meadow-16bc.youjianchonglangshou.workers.dev';
const mockStore=new Map();const env={JSON_BUCKET:{get:async key=>mockStore.has(key)?{text:async()=>mockStore.get(key)}:null,put:async(key,v)=>mockStore.set(key,v)}};
const old=globalThis.fetch;let requests=[];
globalThis.fetch=async(raw,opts)=>{const u=new URL(raw);requests.push(u);if(u.hostname==='ws.pionex.com')return new Response(null,{status:403});assert.equal(u.hostname,'api.pionex.com');if(u.pathname.endsWith('/tickers'))return Response.json({data:{tickers:[{symbol:'BTC_USDT_PERP',close:'48000',time:Date.now()}]}});if(u.pathname.endsWith('/klines'))return Response.json({result:true,data:{klines:[{time:Date.now()-14400000,open:'48000',high:'49000',low:'47000',close:'48500',volume:'3'}]}});throw Error('unexpected '+u);};
try{
 const req=(path,options)=>worker.fetch(new Request(ROOT+path,options),env);
 const health=await req('/api/health');assert.equal(health.status,200);assert.equal((await health.json()).service,'AxisFlow');
 const ws=await req('/api/monitor/ws');assert.equal(ws.status,426);assert.match((await ws.json()).error,/upgrade required/);
 const badws=await req('/api/monitor/ws',{headers:{Upgrade:'websocket'}});assert.equal(badws.status,502);assert.match((await badws.json()).error,/upstream failed: 403/);
 const tick=await req('/api/monitor/tickers?type=PERP');assert.equal(tick.status,200);assert.equal((await tick.json()).tickers[0].price,48000);
 for(const interval of ['4H','1D']){const r=await req('/api/monitor/klines?symbol=BTC_USDT_PERP&interval='+interval+'&limit=130');assert.equal(r.status,200);let p=await r.json();assert.equal(p.source,'PIONEX_LIVE');assert.equal(p.interval,interval);assert.equal(p.klines[0].close,48500);}
 assert.equal((await req('/api/does-not-exist')).status,404);
 console.log('PASS: original shared Worker health, WS route 426 / upstream error 502, ticker, 4H, 1D and unknown route 404 (mock upstream)');
}finally{globalThis.fetch=old;}
