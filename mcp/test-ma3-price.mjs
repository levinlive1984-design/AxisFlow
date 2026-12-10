import assert from 'node:assert/strict';
import Matrix from '../ma3-matrix.js';
import '../daily-sync.js';
import '../monitor-engine.js';
const worker=(await import(process.env.TEST_DASHBOARD==='1'?'./worker-dashboard.mjs':'./worker.mjs')).default;
const D=86400000, now=Date.now(), today=Math.floor(now/D)*D;
const fixtures=[['above-up',110,120,115,130],['above-flat',130,100,110,130],['above-down',150,100,110,130],['below-up',70,120,130,100],['below-flat',100,120,130,100],['below-down',150,120,130,100],['contact',110,100,100,100]];
const make=(cs,ts)=>cs.map((c,i)=>({t:ts?.[i]??today-(cs.length-1-i)*D,o:c,h:c,l:c,c,v:1}));
const data=new Map(fixtures.map(([kind,...cs],i)=>['T'+i+'_USDT_PERP',make([...Array(41).fill(100),...cs])]));
const holiday=make([110,120,115,130],[today-6*D,today-5*D,today-3*D,today]);data.set('GAP_USDT_PERP',holiday);
data.set('OLD_USDT_PERP',make([110,120,115,130]).slice(0,-1));data.set('SHORT_USDT_PERP',make([110,120,130]));data.set('STALE_USDT_PERP',make([110,120,115,130]));
const syms=[...data.keys(),'MISS_USDT_PERP'];const universe={fetched_at:new Date(now).toISOString(),symbols:syms.map(symbol=>({symbol,base:symbol.split('_')[0],type:'PERP'}))};
const env={JSON_BUCKET:{get:async key=>{if(key==='pionex/cache/monitor_universe.json')return {text:async()=>JSON.stringify(universe)};const sym=key.split('/').at(-1).replace('.json','');const days=data.get(sym);if(!key.includes('/1D/')||!days)return null;return {text:async()=>JSON.stringify({fetched_at:new Date(sym.startsWith('STALE')?now-3600000:now).toISOString(),klines:days})};}}};
let live=false,price=90,quoteTime=now;
class WS{h={};accept(){}close(){}addEventListener(k,f){(this.h[k]??=[]).push(f)}send(raw){const {symbol}=JSON.parse(raw);queueMicrotask(()=>{for(const f of this.h.message??[])f({data:JSON.stringify({topic:'TRADE',data:[{symbol,price,timestamp:quoteTime}]})})})}}
const oldFetch=globalThis.fetch;globalThis.fetch=async raw=>{if(live&&new URL(raw).pathname==='/api/monitor/ws')return {status:101,webSocket:new WS()};return new Response('{}',{status:429});};
const request=async(method,params={})=>(await (await worker.fetch(new Request('https://test.invalid/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),env)).json()).result;
const call=async(name,args)=>request('tools/call',{name,arguments:{use_live:false,...args}});
const ok=async(name,args)=>{const r=await call(name,args);assert.equal(r.isError,false,JSON.stringify(r));return r.structuredContent;};
try{
 const list=(await request('tools/list')).tools;assert.equal(list.length,9);const props=list.find(t=>t.name==='scan_market_states').inputSchema.properties;assert.ok(props.ma3_price_state,'missing new MA3 price-state filter');
 const health=await (await worker.fetch(new Request('https://test.invalid/health'),env)).json();assert.equal(health.ma3_price_rule_version,'web-rc.19');
 const out=await ok('get_market_states',{symbols:syms});assert.equal(out.ma3_price_rule_version,'web-rc.19');assert.equal(out.ma3_rule_version,'web-rc.10');
 for(const [i,[kind]] of fixtures.entries()){const r=out.results.find(x=>x.symbol===syms[i]),d=data.get(r.symbol),want=Matrix.classifyPrice(Matrix.priceBasis(d,today),d.at(-1).c);assert.equal(r.ma3_price_state,kind);assert.deepEqual(r.ma3_price_details,want);assert.equal(r.ma3_price_signal_usable,true);assert.equal(r.ma3_price_position,want.side===1?'above':want.side===-1?'below':'equal');assert.equal(r.ma3_price_direction,want.direction);assert.equal(r.ma3_price_color,want.color);assert.equal(r.ma3_price_interpretation,want.interpretation);assert.equal(r.ma3_price_value,want.ma);}
 const gap=out.results.find(x=>x.symbol.startsWith('GAP'));assert.equal(gap.ma3_price_state,'above-up');assert.equal(gap.ma3_price_signal_usable,true);assert.equal(gap.ma3_signal_usable,false);
 for(const r of out.results.filter(x=>/^(OLD|SHORT|STALE|MISS)_/.test(x.symbol))){assert.equal(r.ma3_price_state,'missing',r.symbol);assert.equal(r.ma3_price_signal_usable,false,r.symbol);assert.equal(r.ma3_price_position,'unknown');}
 for(const [kind] of fixtures){const scan=await ok('scan_market_states',{symbols:syms,ma3_price_state:kind});assert.deepEqual(scan.matched.map(x=>x.symbol).sort(),out.results.filter(x=>x.ma3_price_signal_usable&&x.ma3_price_state===kind).map(x=>x.symbol).sort());}
 const scan=await ok('scan_market_states',{symbols:syms,ma3_price_position:'above',ma3_price_direction:'up'});assert.deepEqual(scan.matched.map(x=>x.symbol).sort(),['GAP_USDT_PERP','T0_USDT_PERP']);assert.ok(scan.skipped_ma3_price_unavailable.includes('STALE_USDT_PERP'));
 const both=await ok('scan_market_states',{symbols:syms,ma3_price_position:'above',ma3_price_direction:'up',ma3_direction:'up'});assert.deepEqual(both.matched.map(x=>x.symbol),['T0_USDT_PERP']);
 const detail=await ok('get_symbol_detail',{symbol:syms[0],ma3_friction_pct:20});assert.deepEqual(detail.results[0].ma3_price_details,out.results[0].ma3_price_details);
 for(const args of [{ma3_price_state:'cross-up'},{ma3_price_direction:'none'},{ma3_price_position:'bogus'},{ma3_price_state:1}])assert.equal((await call('scan_market_states',{symbols:syms,...args})).isError,true);
 live=true;const updated=(await ok('get_market_states',{symbols:[syms[0],'STALE','OLD'],use_live:true})).results;for(const r of updated.slice(0,2)){assert.equal(r.indicator_quote_applied,true);assert.deepEqual(r.ma3_price_details,Matrix.classifyPrice(Matrix.priceBasis(data.get(r.symbol),today),price));}assert.equal(updated[2].ma3_price_signal_usable,false);
 console.log('PASS new MA3 price six states, contact, holiday, missing/stale, live WS projection, filters, old/new AND, friction independence, health/schema');
}finally{globalThis.fetch=oldFetch;}
