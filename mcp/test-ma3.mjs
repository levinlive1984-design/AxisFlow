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
 const list=(await request('tools/list')).tools;assert.equal(list.length,9);assert.ok(list.find(t=>t.name==='scan_market_states').inputSchema.properties.ma3_pattern,'MA3 filter missing');
 for(const width of [5,20]){const data=await ok('get_market_states',{symbols,ma3_friction_pct:width});assert.equal(data.success,symbols.length);for(const r of data.results){const expected=Matrix.classify(Matrix.points(daysBySymbol.get(r.symbol),Engine,today),width);assert.equal(r.ma3_state,expected.kind);assert.equal(r.ma3_pattern,expected.pattern);assert.equal(r.ma3_direction,expected.direction);assert.equal(r.ma3_color,expected.color);assert.deepEqual(r.ma3_details,expected);assert.equal(r.ma3_long_candidate,expected.candidate);assert.equal(r.ma3_signal_usable,true);}}
 const data=await ok('get_market_states',{symbols});assert.equal(data.ma3_friction_pct,5);const expect=data.results.filter(x=>x.ma3_long_candidate).map(x=>x.symbol).sort();assert(expect.length>0);
 const scan=await ok('scan_market_states',{symbols,ma3_long_candidate:true});assert.deepEqual(scan.matched.map(x=>x.symbol).sort(),expect);
 const neg=await ok('scan_market_states',{symbols,ma3_long_candidate:false});assert.equal(neg.filtered_count,symbols.length-expect.length);
 for(const [field,value] of [['ma3_state','cross-up'],['ma3_pattern','floor-rebound'],['ma3_direction','down']]){const r=await ok('scan_market_states',{symbols,[field]:value});assert.deepEqual(r.matched.map(x=>x.symbol).sort(),data.results.filter(x=>x[field]===value).map(x=>x.symbol).sort());}
 const d=await ok('get_symbol_detail',{symbol:symbols[0],ma3_friction_pct:12});assert.equal(d.results[0].ma3_details.width,12);assert.equal(d.results[0].chart_30d.length,Math.min(30,daysBySymbol.get(symbols[0]).length-19));
 const missing=await ok('get_market_states',{symbols:['GAP','OLD']});assert(missing.results.every(r=>r.ma3_signal_usable===false&&r.ma3_state==='missing'&&!r.ma3_long_candidate));
 const no=await ok('scan_market_states',{symbols:['GAP','OLD'],ma3_long_candidate:false});assert.equal(no.filtered_count,0);
 for(const args of [{ma3_friction_pct:4},{ma3_friction_pct:21},{ma3_friction_pct:5.5},{ma3_friction_pct:'5'},{ma3_state:'bad'},{ma3_pattern:'bad'},{ma3_direction:'bad'},{ma3_long_candidate:'false'}])assert.equal((await call('scan_market_states',{symbols,...args})).isError,true,JSON.stringify(args));
 const a=await ok('get_market_states',{symbols,ma3_friction_pct:20});const b=await ok('get_market_states',{symbols});assert.equal(a.ma3_friction_pct,20);assert.equal(b.ma3_friction_pct,5);
 console.log('PASS MCP MA3: 14 actual OHLC patterns, exact shared-engine parity at 5/20%, default and per-call isolation, four filters, detail, gaps/stale, 8 invalid inputs');
}finally{globalThis.fetch=oldFetch;}
