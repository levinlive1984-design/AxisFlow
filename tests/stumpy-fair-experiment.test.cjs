'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {findAnalog}=require('../stumpy-analog.js');
const TF={"4H":14400,"1D":86400,"1W":604800};
function candles(tf,n=220){const start=Date.UTC(2023,0,2)/1000;return Array.from({length:n},(_,i)=>{const p=40000*Math.exp(.0007*i+.048*Math.sin(.25*i)+.03*Math.cos(.71*i));return {time:start+i*TF[tf],open:p*.997,high:p*1.007,low:p*.991,close:p};});}
for(const tf of Object.keys(TF)){
 test(`walk-forward replay, MA3 and full ranked candidate pool ${tf}`,()=>{
  const r=findAnalog(candles(tf),tf);
  assert.equal(r.method,'z-normalized-log-close-nearest-historical-segment');
  assert.equal(r.candidates,220-(tf==='1W'?12:24)*2-8+1);
  assert.ok(r.experiment&&r.experiment.walkForward,'walkForward result absent');
  const e=r.experiment;
  assert.equal(e.ma3State.slope==='up'||e.ma3State.slope==='down'||e.ma3State.slope==='flat',true);
  assert.ok(['above','below'].includes(e.ma3State.position));
  assert.ok(e.walkForward.base.count>0);
  assert.deepEqual(e.walkForward.pairedBase.cutoffs,e.walkForward.ma3.cutoffs);
  assert.equal(e.walkForward.base.cutoffs.length,e.walkForward.base.count);
  assert.ok(e.walkForward.base.cutoffs.every(c=>c+8<220));
  assert.ok(e.walkForward.base.cutoffs.every((c,i,a)=>!i||c-a[i-1]>=8));
  for(const k of ['base','ma3']){
   const v=e.walkForward[k];
   assert.ok(v.count<=18);
   assert.ok(v.hits<=v.count);
   assert.equal(v.hitRatePct,v.count?Number((100*v.hits/v.count).toFixed(1)):null);
   assert.ok(v.mapePct===null||Number.isFinite(v.mapePct));
  }
  assert.ok(e.currentMA3.matches.every(m=>m.endIndex+8<r.queryStartIndex));
 });
}
test('backtest outcome cannot change when candles newer than the cutoff are rewritten',()=>{
 const x=candles('1D',230),a=findAnalog(x,'1D');
 const cutoff=a.experiment.walkForward.base.cutoffs[0];
 const before=findAnalog(x.slice(0,cutoff+9),'1D');
 const changed=x.map((r,i)=>i>cutoff+8?{...r,open:r.open*1.5,high:r.high*1.5,low:r.low*1.5,close:r.close*1.5}:r);
 const after=findAnalog(changed.slice(0,cutoff+9),'1D');
 assert.deepEqual(before.bars,after.bars);
});
