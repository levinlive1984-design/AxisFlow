const assert=require('node:assert/strict');
const Engine=require('../monitor-engine.js');
const W=require('../weekly-ma3-engine.js');
const Memory=require('../weekly-breakout-memory.js');
const DAY=86400000,WEEK=DAY*7,START=Date.UTC(2026,0,5);
function weekly(){
 const out=[];
 for(let w=0;w<25;w++){
  let open=101,close=100;
  if(w===12){open=99;close=120;} // exactly 13th-most-recent weekly candle
  for(let d=0;d<(w===24?3:7);d++){
   const o=d===0?open:close;
   out.push({time:START+w*WEEK+d*DAY,open:o,high:Math.max(o,close)+1,low:Math.min(o,close)-1,close,volume:10});
  }
 }
 const bar=out.at(-1);return {bars:out,quote:{open:bar.open,high:bar.high,low:bar.low,close:bar.close},stamp:bar.time+3600000};
}
function daily(){
 const bars=[];
 for(let d=0;d<35;d++){
  let open=101,close=100;
  if(d===22){open=99;close=120;} // exactly 13th-most-recent daily candle
  bars.push({time:START+d*DAY,open,high:Math.max(open,close)+1,low:Math.min(open,close)-1,close,volume:10});
 }
 const bar=bars.at(-1);return {bars,quote:{open:bar.open,high:bar.high,low:bar.low,close:bar.close},stamp:bar.time+3600000};
}
{
 const s=weekly(),r=Memory.calculate(s.bars,s.quote,s.stamp,Engine,W);
 assert.equal(Memory.LOOKBACK,13,'real breakout detection must include 13 weeks');
 assert.equal(r.lookbackWeeks,13);
 assert.equal(r.breakoutCount,1,'must detect event in the oldest displayed weekly candle');
 assert.match(r.breakoutLabel,/13週/);
 assert.match(r.tooltip,/13週/);
 assert.equal(r.chartWeeks.length,13);
 assert.equal(r.stage,'first-failed');
}
{
 const s=daily(),r=Memory.calculateDaily(s.bars,s.quote,s.stamp,Engine);
 assert.equal(r.lookbackDays,13);
 assert.equal(r.breakoutCount,1,'must detect event in oldest displayed daily candle');
 assert.match(r.breakoutLabel,/13根日K/);
 assert.match(r.tooltip,/日上穿：1次 \/ 13根日K/);
 assert.match(r.timeline,/首破.*回落/);
 assert.equal(r.stage,'first-failed');
 assert.equal(r.chartDays.length,13);
 assert.equal(r.chartDays.at(-1).provisional,true);
 assert.equal(r.chartDays[0].breakout,true);
}
console.log('PASS 13-unit weekly/daily independent memory and period-specific comments');
