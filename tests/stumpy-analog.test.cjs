'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const analog=require('../stumpy-analog.js');
const TF={"4H":4*3600,"1D":86400,"1W":7*86400};
function candles(tf,n=125){const dt=TF[tf],base=Date.UTC(2023,0,2)/1000;return Array.from({length:n},(_,i)=>{const t=base+i*dt; const level=40000*Math.exp(i*0.0008 + Math.sin(i*.35)*.035 + Math.sin(i*.09)*.07);const o=level*(1-.006*Math.sin(i*.72));const c=level*(1+.004*Math.sin(i*.82));return {time:t,open:o,high:Math.max(o,c)*1.008,low:Math.min(o,c)*.992,close:c};});}
test('returns eight native future candles for all 4H/1D/1W periods with distinct timestamps',()=>{for(const tf of Object.keys(TF)){const bars=candles(tf);const r=analog.findAnalog(bars,tf);assert.equal(r.bars.length,8);assert.equal(r.timeframe,tf);assert.ok(r.matchFrom < bars.at(-1).time);assert.equal(r.bars[0].time,bars.at(-1).time+TF[tf]);for(let i=1;i<8;i++) assert.equal(r.bars[i].time-r.bars[i-1].time,TF[tf]);}});
test('never uses overlapping or future data from reference candidate',()=>{const r=analog.findAnalog(candles('1D',150),'1D');assert.ok(r.matchEndIndex+r.horizon<r.queryStartIndex);assert.ok(r.matchStartIndex>=0);assert.ok(Number.isFinite(r.distance)&&r.distance>=0);});
test('forecast future OHLC coherent and scaled to current price',()=>{const r=analog.findAnalog(candles('4H',160),'4H');for(const b of r.bars){assert.ok(b.open>0&&b.close>0&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close));}});
test('fails clearly when history is insufficient; no invented candles',()=>{assert.throws(()=>analog.findAnalog(candles('1W',18),'1W'),/資料不足|歷史不足/);});
test('flat series / invalid candles cannot create fake forecasts',()=>{const rows=candles('1D',150).map(b=>({...b,open:100,high:100,low:100,close:100}));assert.throws(()=>analog.findAnalog(rows,'1D'),/平坦|相似|波動|有效/);assert.throws(()=>analog.findAnalog(rows.map(b=>({...b,close:-1})),'1D'),/資料|有效/);});
test('match outcome is deterministic and differs for different series',()=>{let a=candles('4H',150),b=candles('4H',150).map((r,i)=>{const p=r.close*(1+.15*Math.sin(i*.13));return {...r,open:p*.995,high:p*1.01,low:p*.99,close:p};});const x=analog.findAnalog(a,'4H'),y=analog.findAnalog(b,'4H');assert.deepEqual(x,analog.findAnalog(a,'4H'));assert.notDeepEqual(x.bars.map(v=>v.close),y.bars.map(v=>v.close));});
test('historical 8-bar rise frequency has numerator and denominator, not faux confidence',()=>{
 const r=analog.findAnalog(candles('1D',180),'1D');
 assert.equal(r.historicalRatePct,Number((100*r.riseCount/r.samples).toFixed(1)));
 assert.ok(r.samples>=1&&r.samples<=20);
 assert.ok(r.riseCount>=0&&r.riseCount<=r.samples);
 assert.equal(r.metric,'8-bar-close-above-match-close');
});
test('independent historical episodes and never use current query as future evidence',()=>{
 const r=analog.findAnalog(candles('4H',220),'4H');
 assert.ok(r.matches.every(x=>x.endIndex+8<r.queryStartIndex));
 assert.ok(r.matches.every((x,i)=>r.matches.slice(i+1).every(y=>Math.abs(y.startIndex-x.startIndex)>=r.pattern+r.horizon)));
});
