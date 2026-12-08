import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const data=JSON.parse(readFileSync(0,'utf8'));
const worker=(await import(process.env.TEST_DASHBOARD==='1'?'./worker-dashboard.mjs':'./worker.mjs')).default;
const symbols=data.map(x=>({symbol:x.symbol,type:'PERP',base:x.symbol.split('_')[0],quote:'USDT'}));
const now=Date.now();const bucket=new Map([['pionex/cache/monitor_universe.json',{symbols,fetched_at:new Date(now).toISOString()}]]);
for(const x of data){for(const [interval,rows] of [['1D',x.history],['4H',x.history4h]])bucket.set(`pionex/cache/monitor_klines/${interval}/${x.symbol}.json`,{klines:rows,fetched_at:new Date(now-7200000).toISOString()});}
class WS{h={};accept(){}close(){}addEventListener(k,f){(this.h[k]??=[]).push(f)}send(raw){const {symbol}=JSON.parse(raw);const x=data.find(x=>x.symbol===symbol);if(!x)return;const {price,high,low,t}=x.quote;queueMicrotask(()=>{for(const f of this.h.message??[])f({data:JSON.stringify({topic:'TRADE',data:[{symbol,price:high,timestamp:t-2},{symbol,price:low,timestamp:t-1},{symbol,price,timestamp:t}]})})})}}
globalThis.fetch=async(raw)=>{const u=new URL(raw);if(u.pathname==='/api/monitor/ws')return {status:101,webSocket:new WS()};throw Error('Unexpected upstream call '+u);};
const env={JSON_BUCKET:{get:async k=>bucket.has(k)?{text:async()=>JSON.stringify(bucket.get(k))}:null}};
const r=await worker.fetch(new Request('https://fixture.invalid/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'get_market_states',arguments:{symbols:data.map(x=>x.symbol)}}})}),env);
const v=(await r.json()).result;assert.equal(v.isError,false,JSON.stringify(v));console.log(JSON.stringify(v.structuredContent.results));
