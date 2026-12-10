import assert from 'node:assert/strict';
import Matrix from '../ma3-matrix.js';
const worker=(await import(process.env.TEST_DASHBOARD==='1'?'./worker-dashboard.mjs':'./worker.mjs')).default;
const oldFetch=globalThis.fetch;let calls=0;
globalThis.fetch=async()=>{calls++;return new Response('{}',{status:429});};
const rpc=async(method,params={})=>(await (await worker.fetch(new Request('https://fixture.invalid/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),{})).json()).result;
try{
 const list=(await rpc('tools/list')).tools;
 assert.ok(list.some(t=>t.name==='get_ma3_rules'),'missing independent MA3 rule tool');
 const r=await rpc('tools/call',{name:'get_ma3_rules',arguments:{}});assert.equal(r.isError,false);const rules=r.structuredContent;
 assert.equal(calls,0,'rules must not fetch any market data');assert.equal(rules.ma3_rule_version,'web-rc.21');assert.equal(rules.states.length,6);assert.equal(rules.mode,'current_price_vs_daily_ma3');
 const fixtures=[[110,120,115,130],[130,100,110,130],[150,100,110,130],[70,120,130,100],[100,120,130,100],[150,120,130,100]];
 for(const [a,b,c,p] of fixtures){const m=Matrix.classifyPrice({prev2:b,prev1:c,previousMA:(a+b+c)/3},p),s=rules.states.find(x=>x.state===m.kind);assert.ok(s);assert.equal(s.name,m.name);assert.equal(s.interpretation,m.interpretation);assert.equal(s.band_color,m.color);assert.equal(s.band_position,m.side>0?'bottom':'top');assert.equal(s.direction,m.direction);assert.equal(s.dot_color,({up:'#ffe448',flat:'#e1eaf2',down:'#dcb9ff'})[m.direction]);assert.equal(s.dot_position,({up:'left-bottom',flat:'left-middle',down:'left-top'})[m.direction]);}
 assert.equal(rules.special.contact.band_position,null);assert.equal(rules.special.missing.dot_position,null);assert.equal(rules.applies_to_market_data_unavailable,true);assert.equal(rules.minimum_actual_daily_bars,4);assert.equal(rules.friction_zone_used,false);
 const http=await worker.fetch(new Request('https://fixture.invalid/ma3-rules'),{});assert.equal(http.status,200);assert.deepEqual(await http.json(),rules);assert.equal(calls,0);
 const market=await rpc('tools/call',{name:'get_market_states',arguments:{symbols:['BTC'],use_live:false}});assert.equal(market.isError,false);assert.equal(market.structuredContent.results[0].ma3_price_state,'missing');assert.deepEqual(market.structuredContent.ma3_rules,rules);assert.ok(calls>0);
 const scan=await rpc('tools/call',{name:'scan_market_states',arguments:{symbols:['BTC'],use_live:false,ma3_price_direction:'up'}});assert.equal(scan.isError,false);assert.equal(scan.structuredContent.filtered_count,0);assert.deepEqual(scan.structuredContent.ma3_rules,rules);
 const detail=await rpc('tools/call',{name:'get_symbol_detail',arguments:{symbol:'BTC',use_live:false}});assert.equal(detail.isError,false);assert.deepEqual(detail.structuredContent.ma3_rules,rules);
 const bad=await rpc('tools/call',{name:'get_ma3_rules',arguments:{symbol:'BTC'}});assert.equal(bad.isError,true);
 console.log('PASS rules discoverable without data, six states match web classifier, HTTP endpoint, fallback in all 3 market responses during 429, invalid arguments rejected');
}finally{globalThis.fetch=oldFetch;}
