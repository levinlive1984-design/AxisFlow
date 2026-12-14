const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
// Loads the engine exactly as shipped inside PIONEX_SweepTurnBack_Scanner.html (first inline <script>).
const html=fs.readFileSync(path.join(__dirname,'..','PIONEX_SweepTurnBack_Scanner.html'),'utf8');
const engineSrc=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(x=>x.includes('root.SweepTurnBack='));
if(!engineSrc)throw Error('engine script not found in page');
const mod={exports:{}};new Function('module',engineSrc)(mod);const E=mod.exports;
const H4=4*3600e3;
// ---------- synthetic series builder ----------
function filler(n,start=100){const rows=[];let p=start,t=0;for(let i=0;i<n;i++){const gap=i%2?1.004:0.996;const o=p*gap;const c=i%2?o*0.999:o*1.001;rows.push({time:t+=H4,open:o,high:Math.max(o,c)*1.0005,low:Math.min(o,c)*0.9995,close:c});p=c;}return {rows,t};}
function bar(rows,o,h,l,c){rows.push({time:rows[rows.length-1].time+H4,open:o,high:h,low:l,close:c});}
function longScenario(upTo){const {rows}=filler(32,100);
 const S=[[100,100.2,97.8,98],[98,99.3,97.9,99],[99,101.2,98.9,101],[101,103.3,100.9,103],[103,103.1,101.3,101.5],[101.5,101.6,99.9,100], // 底齊98 + 頂齊103 (idx0..5)
  [100,100.5,96,98.5],  // idx6 掃 (low 96 < 98)
  [98.5,104.5,98.3,104], // idx7 轉 (close 104 > 103)
  [104,104.2,100.5,101], // idx8 回 (into 0.5..0.786)
  [101,106,100.8,106],   // idx9 leaves the zone upward
  [106,109,105.5,108.5]];// idx10 reaches 1.618 -> done
 for(const s of S.slice(0,upTo))bar(rows,...s);return rows;}
const mirror=rows=>rows.map(r=>({time:r.time,open:200-r.open,high:200-r.low,low:200-r.high,close:200-r.close}));
const stageOf=(rows,d)=>{const r=E.detect(rows,{dirs:[d],tol:0.001});return r.active.map(a=>a.stage);};
test('long: 掃 → 轉 → 回 → 離 → done follows the drawn logic',()=>{
 assert.deepEqual(stageOf(longScenario(6),1),[],'before the sweep: nothing');
 assert.deepEqual(stageOf(longScenario(7),1),['掃']);
 assert.deepEqual(stageOf(longScenario(8),1),['轉']);
 assert.deepEqual(stageOf(longScenario(9),1),['回']);
 assert.deepEqual(stageOf(longScenario(10),1),['離']);
 assert.deepEqual(stageOf(longScenario(11),1),[],'reached 1.618 = structure completed');});
test('short is the exact mirror of long',()=>{
 const want=[[6,[]],[7,['掃']],[8,['轉']],[9,['回']],[10,['離']],[11,[]]];
 for(const [n,st] of want)assert.deepEqual(stageOf(mirror(longScenario(n)),-1),st,'n='+n);});
test('Fib anchors: 0 = sweep low, 1 = high of broken 頂齊 source candle, log scale',()=>{
 const r=E.detect(longScenario(9),{dirs:[1]}),s=r.active[0];
 assert.equal(s.P0,96);assert.equal(s.P1,103.3);
 assert.ok(Math.abs(s.fib[0.5]-Math.sqrt(96*103.3))<1e-9,'0.5 is the geometric mean (log fib)');
 assert.ok(s.rNow>=0.5&&s.rNow<=0.786);assert.equal(s.bottomPrice,98);assert.equal(s.topPrice,103);});
test('invalidation: touching Fib 0 after the turn ends the structure',()=>{
 const rows=longScenario(9);bar(rows,101,101.2,95.9,96.5);assert.deepEqual(stageOf(rows,1),[]);
 const r=E.detect(rows,{dirs:[1]});assert.equal(r.dirs[1].structures[0].status,'invalid');});
test('failed reversal (price keeps falling by one zone height) drops the pending sweep',()=>{
 const rows=longScenario(7);bar(rows,98.5,98.6,90,91);assert.deepEqual(stageOf(rows,1),[]);});
test('deeper than the zone (but Fib 0 untouched) is its own stage 深, not 回',()=>{
 const rows=longScenario(8);bar(rows,104,104.1,97.2,97.5);const a=E.detect(rows,{dirs:[1]}).active[0];assert.equal(a.stage,'深');assert.match(a.note,/更深/);
 const m=mirror(longScenario(8));bar(m,200-104,200-97.2,200-104.1,200-97.5);assert.equal(E.detect(m,{dirs:[-1]}).active[0].stage,'深');});
test('Fib 1 = extreme of BOTH candles of the broken level (pair mode) vs first candle only (source mode)',()=>{
 const build=()=>{const rows=longScenario(9);rows[32+4].high=104.0;return rows;}; // red 2nd candle of the 頂齊 pair makes a higher high than the 1st candle (103.3)
 const pair=E.detect(build(),{dirs:[1]}).active[0],src=E.detect(build(),{dirs:[1],p1Mode:'source'}).active[0];
 assert.equal(pair.P1,104.0);assert.equal(src.P1,103.3);
 const mp=E.detect(mirror(build()),{dirs:[-1]}).active[0],ms=E.detect(mirror(build()),{dirs:[-1],p1Mode:'source'}).active[0];
 assert.equal(mp.P1,96.0,'short: lowest low of the two candles');assert.equal(ms.P1,200-103.3);});
test('labels: long = 底齊 swept → 頂齊 broken; short = 頂齊 swept → 底齊 broken',()=>{
 const l=E.detect(longScenario(9),{dirs:[1]}).active[0];assert.equal(l.sweptLevel,98);assert.equal(l.brokenLevel,103);
 const s=E.detect(mirror(longScenario(9)),{dirs:[-1]}).active[0];assert.equal(s.sweptLevel,200-98);assert.equal(s.brokenLevel,200-103);assert.ok(s.sweptLevel>s.brokenLevel,'short: swept level is ABOVE the broken level');});
test('no time/bar-count window: the same structure stretched over 10x more bars is still found',()=>{
 const rows=longScenario(7);const stretch=[];for(let i=0;i<rows.length;i++){stretch.push(rows[i]);}
 // insert 150 quiet bars between sweep and turn (price stays inside the zone height, never fails)
 const base=longScenario(7);const t0=base[base.length-1].time;let t=t0;const q=[];for(let i=0;i<150;i++){const o=98.6+(i%2?0.2:-0.2);const c=o+(i%2?-0.1:0.1);q.push({time:t+=H4,open:o,high:Math.max(o,c)+0.15,low:Math.min(o,c)-0.15,close:c});}
 const all=[...base,...q,{time:t+H4,open:q.at(-1).close,high:104.6,low:q.at(-1).close-0.1,close:104}];
 const r=E.detect(all,{dirs:[1]});assert.equal(r.active[0].stage,'轉');assert.ok(r.active[0].breakIndex-r.active[0].sweepIndex>100);});

test('a 底齊 that was already violated before it got confirmed is NOT a valid level (COAI case)',()=>{
 // x red close 98 / y green open 98 (a 底齊), but y does not confirm; the next bar sweeps below 98 (violation); only later a bar closes above x.high (late confirmation)
 const mk=(delayed)=>{const {rows}=(function(){const r=filler(32,100);return {rows:r.rows};})();
  const S=delayed?[[100,100.2,97.8,98],[98,99.3,97.9,99],[99,99.6,97,99.4],[99.4,101.5,99.3,101]]  // delayed confirmation (idx3); the level was already swept at idx2 (low 97 < 98)
                 :[[100,100.2,97.8,98],[98,99.3,97.9,99],[99,101.2,98.9,101],[101,101.5,100.8,101.2]]; // immediate confirmation, never violated
  const T=[[101.2,103.3,101,103],[103,103.1,101.3,101.5],[101.5,101.6,99.9,100],[100,100.5,96,98.5]];   // 頂齊 103, then a sweep to 96
  for(const b of [...S,...T])bar(rows,...b);return rows;};
 const valid=E.detect(mk(false),{dirs:[1]}),stale=E.detect(mk(true),{dirs:[1]});
 assert.deepEqual(valid.active.map(a=>a.stage),['掃'],'control: a clean 底齊 allows the 掃');
 assert.deepEqual(stale.active.map(a=>a.stage),[],'a 底齊 swept before confirmation must not be used');assert.ok(stale.dirs[1].funnel.deadBeforeConfirm>=1);
 // same for shorts (mirror)
 assert.deepEqual(E.detect(mirror(mk(true)),{dirs:[-1]}).active.map(a=>a.stage),[]);assert.deepEqual(E.detect(mirror(mk(false)),{dirs:[-1]}).active.map(a=>a.stage),['掃']);});
test('Fib 0 / Fib 1 come with the dates of the candles they were drawn from',()=>{
 const rows=longScenario(9);rows[32+4].high=104.0;const a=E.detect(rows,{dirs:[1]}).active[0];
 assert.equal(a.fib0Time,rows[32+6].time,'Fib 0 = the sweep bar (lowest low 96)');assert.equal(a.P0,96);
 assert.equal(a.fib1Time,rows[32+4].time,'Fib 1 = the 2nd candle of the 頂齊 pair (its high 104 is the pair extreme)');assert.equal(a.P1,104);
 const src=E.detect(rows,{dirs:[1],p1Mode:'source'}).active[0];assert.equal(src.fib1Time,rows[32+3].time,'source mode uses the first candle');
 const sh=E.detect(mirror(rows),{dirs:[-1]}).active[0];assert.equal(sh.fib0Time,rows[32+6].time);assert.equal(sh.fib1Time,rows[32+4].time);
 const pend=E.detect(longScenario(7),{dirs:[1]}).active[0];assert.equal(pend.stage,'掃');assert.equal(pend.fib0Time,longScenario(7)[32+6].time);});
test('live price (e.g. TradingView) overrides the last close for stage / invalidation / completion',()=>{
 const rows=longScenario(8); // 轉 at close 104
 assert.equal(E.detect(rows,{dirs:[1]}).active[0].stage,'轉');
 const inZone=E.detect(rows,{dirs:[1],livePrice:100.8}).active[0];assert.equal(inZone.stage,'回');assert.equal(inZone.price,100.8);assert.equal(inZone.priceIsLive,true);
 assert.deepEqual(E.detect(rows,{dirs:[1],livePrice:95.5}).active.map(a=>a.stage),[],'live price through Fib 0 invalidates');
 assert.deepEqual(E.detect(rows,{dirs:[1],livePrice:110}).active.map(a=>a.stage),[],'live price beyond 1.618 completes');
 const pend=E.detect(longScenario(7),{dirs:[1],livePrice:101}).active[0];assert.equal(pend.stage,'掃');assert.ok(Math.abs(pend.toTopPct-(103/101-1)*100)<1e-9);});
test('BTC 4H history regression counts (after the 「violated before confirmation」 fix: tol 0.1% → 143 long, 0.015% → 70)',()=>{
 const dir=process.env.MT_REPO||'';if(!dir)return; // optional: set MT_REPO to a MouseTraderAI checkout to run the BTC history regression check
 const f=path.join(dir,'data/BTCUSD_4H.json');if(!fs.existsSync(f))return;
 const M=require(path.join(dir,'js/market.js'));
 const raw=M.validate(JSON.parse(fs.readFileSync(f))).filter(b=>b.t<Date.UTC(2022,10,21)).map(b=>({time:b.t,open:b.o,high:b.h,low:b.l,close:b.c}));
 const a=E.detect(raw,{dirs:[1],tol:0.001}),b=E.detect(raw,{dirs:[1],tol:0.00015}),s=E.detect(raw,{dirs:[-1],tol:0.001});
 console.log('long 0.1% breaks',a.dirs[1].funnel.breaks,'structures',a.dirs[1].structures.length,'| long 0.015% breaks',b.dirs[1].funnel.breaks,'| short 0.1% breaks',s.dirs[-1].funnel.breaks);
 assert.equal(a.dirs[1].funnel.breaks,143);assert.equal(b.dirs[1].funnel.breaks,70);assert.ok(a.dirs[1].funnel.deadBeforeConfirm>0);});
