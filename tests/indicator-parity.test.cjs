const assert=require('node:assert/strict');const E=require('../monitor-engine.js');
for(const n of [40,60,90,180])for(let mode=0;mode<4;mode++){
 const rows=Array.from({length:n},(_,i)=>{const c=100+(mode===0?i:mode===1?-i*.2:mode===2?0:Math.sin(i/5)*5-i*.1);return {time:1700000000000+i*86400000,open:c-.01,high:c+1,low:c-1,close:c,volume:1}});
 const orig=E.analyze(rows),newMid=E.midlineRegime(E.rollingBollinger(rows).slice(-30).filter(b=>Number.isFinite(b.mid)).map(b=>({mid:b.mid})));assert.deepEqual(newMid,orig.midline);
 const oldChart=E.buildChart30d(rows).map(({cci,cci_smoothing_ma,cci_smoothing_color,...x})=>x);assert.deepEqual(E.buildChart30d(rows,false),oldChart);
}
console.log('PASS 16 OHLC cases: original midline exact parity, 30-day HA/BB chart without CCI exact parity');
