import assert from 'node:assert/strict';
import Matrix from '../ma3-matrix.js';
import Engine from '../monitor-engine.js';
const worker=(await import(process.env.TEST_DASHBOARD==='1'?'./worker-dashboard.mjs':'./worker.mjs')).default;
const D=86400000, now=Date.now(), today=Math.floor(now/D)*D;
const wanted=new Set(['cross-up','cross-down','above-up','above-down','below-up','below-down','floor-test','floor-rebound','ceiling-test','ceiling-reject','floor-up','ceiling-down','flat','contact']);
let seed=7;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const make=closes=>closes.map((c,i)=>({t:today-(closes.length-1-i)*D,o:c,h:c,l:c,c,v:1}));
const samples=new Map();
function add(days){let s=Matrix.classify(Matrix.points(days,Engine,today),5);if(wanted.has(s.pattern)&&!samples.has(s.pattern))samples.set(s.pattern,days);}
for(let j=0;j<20000&&samples.size<12;j++){let x=100;add(make(Array.from({length:45},()=>x+=rand()*8-4)));}
add(make(Array.from({length:45},()=>100))); // exact contact
add(make([...Array.from({length:42},(_,i)=>80+i),121,121,121]));
for(const p of ['cross-up','cross-down','above-up','above-down','below-up','below-down','floor-test','floor-rebound','ceiling-test','ceiling-reject','floor-up','ceiling-down','contact','flat']) assert(samples.has(p),'fixture missing '+p);
const daysBySymbol=new Map([...samples].map(([pattern,d],i)=>['T'+i+'_USDT_PERP',d]));
const symbols=[...daysBySymbol.keys()];
const gap=make(Array.from({length:45},(_,i)=>100+i)).filter((_,i)=>i!==35);daysBySymbol.set('GAP_USDT_PERP',gap);
const old=make(Array.from({length:45},(_,i)=>100+i)).slice(0,-1);daysBySymbol.set('OLD_USDT_PERP',old);
const universe={fetched_at:new Date(now).toISOString(),symbols:[...daysBySymbol.keys()].map(symbol=>({symbol,base:symbol.split('_')[0],type:'PERP'}))};
const env={JSON_BUCKET:{get:async key=>{if(key==='pionex/cache/monitor_universe.json')return {text:async()=>JSON.stringify(universe)};const symbol=key.split('/').at(-1).replace('.json','');const d=daysBySymbol.get(symbol);if(!key.includes('/1D/')||!d)return null;return {text:async()=>JSON.stringify({fetched_at:new Date(now).toISOString(),klines:d})};}}};
const oldFetch=globalThis.fetch;globalThis.fetch=async()=>new Response('{}',{status:429});
const request=async(method,params={})=>(await (await worker.fetch(new Request('https://test.invalid/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),env)).json()).result;
const call=async(name,args)=>request('tools/call',{name,arguments:{use_live:false,...args}});
const ok=async(name,args)=>{let r=await call(name,args);assert.equal(r.isError,false,JSON.stringify(r));return r.structuredContent;};
try{
 const legacy=['ma3_state','ma3_pattern','ma3_direction','ma3_color','ma3_details','ma3_signal_usable','ma3_long_candidate','ma3_friction_pct','ma3_status','ma3_price_rule_version'];
 const list=(await request('tools/list')).tools;assert.equal(list.length,10);
 for(const tool of list){for(const key of legacy)assert.ok(!(key in tool.inputSchema.properties),'old public filter: '+key);assert.doesNotMatch(tool.description,/web rc\.10|legacy MA3|cross-up|floor-rebound/);}
 const init=await request('initialize',{protocolVersion:'2025-03-26'});assert.doesNotMatch(init.instructions,/rc\.10|cross-up|friction|legacy MA3/i);assert.match(init.instructions,/#ffe448/i);assert.match(init.instructions,/#dcb9ff/i);
 const health=await (await worker.fetch(new Request('https://test.invalid/health'),env)).json();assert.equal(health.ma3_rule_version,'web-rc.21');for(const k of [...legacy,'ma3_friction_default'])assert.ok(!(k in health),k);
 const data=await ok('get_market_states',{symbols:[...symbols,'GAP','OLD']});assert.equal(data.ma3_rule_version,'web-rc.21');
 for(const k of legacy)assert.ok(!(k in data),k);
 for(const r of data.results){for(const k of legacy)assert.ok(!(k in r),k);const d=daysBySymbol.get(r.symbol),want=Matrix.classifyPrice(Matrix.priceBasis(d,today),d.at(-1).c);assert.deepEqual(r.ma3_price_details,want);assert.equal(r.ma3,want.ma??null);assert.equal(r.ma3_price_dot_color,({up:'#ffe448',down:'#dcb9ff',flat:'#e1eaf2',none:null})[want.direction]);assert.equal(r.ma3_price_dot_position,({up:'left-bottom',down:'left-top',flat:'left-middle',none:null})[want.direction]);assert.equal(r.ma3_price_band_position,want.side>0?'bottom':want.side<0?'top':null);}
 for(const [field,value] of [['ma3_price_state','above-up'],['ma3_price_direction','down'],['ma3_price_position','below']]){const v=await ok('scan_market_states',{symbols,[field]:value});assert.deepEqual(v.matched.map(x=>x.symbol).sort(),data.results.filter(x=>symbols.includes(x.symbol)&&x.ma3_price_signal_usable&&x[field]===value).map(x=>x.symbol).sort());}
 const d=await ok('get_symbol_detail',{symbol:symbols[0]});assert.equal(d.results[0].chart_30d.length,Math.min(30,daysBySymbol.get(symbols[0]).length-19));
 for(const args of [{ma3_friction_pct:5},{ma3_state:'cross-up'},{ma3_pattern:'floor-rebound'},{ma3_direction:'up'},{ma3_long_candidate:true}])assert.equal((await call('scan_market_states',{symbols,...args})).isError,true,JSON.stringify(args));
 console.log('PASS single public MA3 contract, no retired fields/filters/instructions, 16 historical fixtures, direction colors/positions and detail/scan parity');
}finally{globalThis.fetch=oldFetch;}
