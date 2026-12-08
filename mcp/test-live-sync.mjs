import assert from 'node:assert/strict';
import Matrix from '../ma3-matrix.js';
import Engine from '../monitor-engine.js';
import {readFile} from 'node:fs/promises';
const worker=(await import(process.env.TEST_DASHBOARD==='1'?'./worker-dashboard.mjs':'./worker.mjs')).default;
const main=(await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../cloudflare/worker.js',import.meta.url))).toString('base64'))).default;
const D=86400000,now=Date.now(),today=Math.floor(now/D)*D;
const candles=Array.from({length:180},(_,i)=>{const c=100+i*.11+Math.sin(i/8);return {time:today-(179-i)*D,open:c,high:c+2,low:c-2,close:c+.3,volume:1}});
const bucket=new Map();const put=(symbol,bars,at=now-3*3600000,interval='1D')=>bucket.set(`pionex/cache/monitor_klines/${interval}/${symbol}.json`,JSON.stringify({symbol,interval,fetched_at:new Date(at).toISOString(),klines:bars}));
const btc='BTC_USDT_PERP',eth='ETH_USDT_PERP';const uni={symbols:[btc,eth].map(symbol=>({symbol,type:'PERP',base:symbol.split('_')[0],quote:'USDT'})),fetched_at:new Date(now).toISOString()};bucket.set('pionex/cache/monitor_universe.json',JSON.stringify(uni));put(btc,candles);put(eth,candles);
let calls=[],ws=true,tradeAt=Date.now(),price=150,mainHistory=0;
const env={JSON_BUCKET:{get:async k=>bucket.has(k)?{text:async()=>bucket.get(k)}:null,put:async(k,v)=>bucket.set(k,v)}};
class WS{h={};accept(){}close(){}addEventListener(k,f){(this.h[k]??=[]).push(f)}send(raw){const {symbol}=JSON.parse(raw);queueMicrotask(()=>{for(const f of this.h.message??[])f({data:JSON.stringify({topic:'TRADE',data:[{symbol,price:price+3,timestamp:tradeAt-1},{symbol,price,timestamp:tradeAt}]})})})}}
const fetch0=globalThis.fetch;globalThis.fetch=async(raw,options={})=>{const u=new URL(raw);calls.push(u.toString());if(u.pathname==='/api/monitor/ws')return ws?{status:101,webSocket:new WS()}:{status:502};if(u.pathname==='/api/monitor/tickers')return Response.json({tickers:[btc,eth].map(symbol=>({symbol,price,time:tradeAt})),fetched_at:new Date(now).toISOString()});if(u.pathname==='/api/monitor/klines'){mainHistory++;return new Response('{}',{status:429,headers:{'Retry-After':'65'}})}if(u.hostname==='api.pionex.com')return new Response('{}',{status:429});throw Error('unexpected '+u)};
const rpc=async(name,args)=>{const r=await worker.fetch(new Request('https://test.invalid/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})}),env);const v=(await r.json()).result;assert.equal(v.isError,false,JSON.stringify(v));return v.structuredContent};
try{
 const list=await rpc('get_pionex_contracts',{type:'PERP'});assert.equal(list.total,2);assert.equal(list.source,'SSTATE_R2_DIRECT');assert.equal(calls.length,0);console.log('PASS shared contract universe without official API');
 const p=(await rpc('get_market_states',{symbols:['BTC','ETH']})).results[0];
 assert.equal(mainHistory,0,'current UTC-day R2 bars must not trigger a REST refresh solely because cache is old');
 assert.equal(p.signal_usable,true);assert.equal(p.indicator_quote_applied,true);assert.equal(p.indicator_last_close,150);assert.equal(p.indicator_timeframe,'1D');assert.equal(p.intraday_ohlc_may_be_incomplete,true);assert.equal(p.day_high,153,'snapshot must preserve observed WS high');
 const projected=candles.map((b,i)=>({t:b.time,o:b.open,h:i===candles.length-1?153:b.high,l:b.low,c:i===candles.length-1?150:b.close,v:b.volume}));
 const expected=Matrix.classify(Matrix.points(projected,Engine,today),5);assert.deepEqual(p.ma3_details,expected);assert.equal(p.ma3_signal_usable,true);
 console.log('PASS same-day historical R2 + WS, zero history refresh');
 ws=false;const q=(await rpc('get_symbol_detail',{symbol:'BTC'})).results[0];assert.equal(q.indicator_quote_applied,true);assert.equal(q.indicator_last_close,150);assert.equal(q.is_live_quote,false);assert.equal(q.ma3,(candles.at(-3).close+candles.at(-2).close+150)/3);assert.deepEqual(q.ma3_details,expected);assert.equal(mainHistory,0);console.log('PASS same-exchange ticker fallback applied');
 const route=await main.fetch(new Request('https://test.invalid/api/monitor/klines?symbol='+btc+'&interval=1D&limit=200&cache_only=1'),env);const json=await route.json();assert.equal(route.status,200);assert.equal(json.source,'R2_SHARED_DAILY');assert.equal(json.klines.length,180);assert.equal(calls.filter(x=>x.includes('api.pionex.com')).length,0);console.log('PASS browser cache-only route uses same R2, zero official requests');
 put(btc,candles.slice(0,-1),today-1000);put(eth,candles.slice(0,-1),today-1000);calls=[];mainHistory=0;const stale=(await rpc('get_market_states',{symbols:['BTC','ETH']})).results;assert(stale.every(x=>!x.signal_usable&&!x.indicator_quote_applied&&x.ma3_state==='missing'&&!x.ma3_signal_usable));assert.equal(mainHistory,1,'stop further history refreshes after first 429');assert(!calls.some(x=>x.includes('api.pionex.com/api/v1/market/klines')));console.log('PASS rollover 429 no fabricated daily open or direct retries');
 put(btc,candles.slice(0,-1),today-1000);put(btc,[{time:today,open:123,high:128,low:121,close:125,volume:4}],today,'4H');mainHistory=0;const rolled=(await rpc('get_symbol_detail',{symbol:'BTC'})).results[0];assert.equal(rolled.day_open,123);assert.equal(rolled.indicator_last_close,150);assert.equal(rolled.signal_usable,true);assert.equal(mainHistory,0);console.log('PASS rollover real first 4H candle establishes day without REST');
 const cacheMiss=await main.fetch(new Request('https://test.invalid/api/monitor/klines?symbol=XYZ_USDT_PERP&interval=1D&cache_only=1'),env);assert.equal(cacheMiss.status,404);console.log('PASS cache miss does not trigger upstream');
}finally{globalThis.fetch=fetch0}
