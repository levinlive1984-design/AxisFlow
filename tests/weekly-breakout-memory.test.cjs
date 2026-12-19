const assert = require('node:assert/strict');
const Engine = require('../monitor-engine.js');
const WeekEngine = require('../weekly-ma3-engine.js');
const Memory = require('../weekly-breakout-memory.js');
const DAY=86400000, WEEK=7*DAY, start=Date.UTC(2026,0,5);
function series({second=97, breakout=true, currentDays=3, opening=null, last=25}={}){
 const weeks=Array.from({length:last},(_,i)=>({close:100,open:101}));
 if(breakout){weeks[last-4]={open:99,close:120};weeks[last-3]={open:119,close:94};weeks[last-2]={open:93,close:91};weeks[last-1]={open:opening??90,close:second};}
 const days=[];
 for(const [i,w] of weeks.entries())for(let d=0;d<(i===weeks.length-1?currentDays:7);d++){
  const close=w.close, open=d===0?w.open:close;
  days.push({time:start+i*WEEK+d*DAY,open,high:Math.max(open,close)+1,low:Math.min(open,close)-1,close,volume:15});
 }
 const lastbar=days.at(-1),stamp=lastbar.time+12*3600000;
 return {days,stamp,quote:{open:lastbar.open,high:lastbar.high,low:lastbar.low,close:lastbar.close}};
}
{
 const s=series();const m=Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine);
 assert.equal(m.lookbackWeeks,13);assert.equal(m.breakoutCount,2);assert.equal(m.breakoutLabel,'2次 / 13週');
 assert.equal(m.stage,'second-down');assert.equal(m.maDirection,'down');
 assert(m.weekGapPct>0);assert.equal(m.provisional,true);
 assert.match(m.timeline,/首破\(3週前\).*回落.*二突\(本週·預\)/);
 assert.match(m.tooltip,/首破/);assert.match(m.tooltip,/回落/);assert.match(m.tooltip,/二突/);
}
{
 const s=series({second:127});const m=Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine);
 assert.equal(m.stage,'second-up');assert.equal(m.breakoutCount,2);
}
{
 const s=series({second:90});const m=Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine);
 assert.equal(m.breakoutCount,1);assert.equal(m.stage,'first-failed');
}
{
 const s=series({breakout:false});const m=Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine);
 assert.equal(m.breakoutCount,0);assert.equal(m.stage,'none');
}
{
 const s=series({second:97,currentDays:3});
 // Appending an additional green daily candle in the same current week must not count twice.
 const nextTime=s.days.at(-1).time+DAY;s.days.push({time:nextTime,open:96,high:101,low:95,close:100,volume:10});
 s.quote={open:96,high:101,low:95,close:100};s.stamp=nextTime+5*3600000;
 const m=Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine);
 assert.equal(m.breakoutCount,2);
}
{
 const s=series({second:97});s.days=s.days.slice(0,-7); // Missing recent days must be rejected.
 assert.throws(()=>Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine),/過期|缺口/);
}
{
 const s=series();
 const prior=WeekEngine.calculate(s.days,s.quote,s.stamp,Engine);
 const now=Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine);
 assert(Math.abs(prior.ma3-now.weekMA3)<1e-10,'weekly MA3 must match original weekly scanner');
 assert.equal(Math.sign(prior.maSlope),now.maDirection==='up'?1:now.maDirection==='down'?-1:0);
}
{
 // A later green weekly candle that stays above MA3 is not a fresh breakout.
 const s=series({second:97,currentDays:7});
 const next=Date.UTC(2026,0,5)+25*WEEK;
 for(let i=0;i<3;i++)s.days.push({time:next+i*DAY,open:i===0?96:105,high:111,low:95,close:105,volume:1});
 s.quote={open:105,high:111,low:95,close:105};s.stamp=next+2*DAY+7*3600000;
 assert.equal(Memory.calculate(s.days,s.quote,s.stamp,Engine,WeekEngine).breakoutCount,2);
}
console.log('PASS: 13-week first/retrace/second down/up, no duplicate, empty, stale, provisional timelines');
