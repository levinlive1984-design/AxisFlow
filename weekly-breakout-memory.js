/* AxisFlow daily scanner: weekly SMA3 breakout memory from the SAME Pionex 1D bars.
   Pure calculation; weekly scanner and chart calculations are not changed.
   The eight-week lookback includes the current unfinished UTC-Monday week. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 root.AxisFlowWeeklyBreakout=api;
})(globalThis,function(){'use strict';
 const DAY=86400000,WEEK=7*DAY,LOOKBACK=8;
 const sign=(a,b)=>Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:a>b?1:-1;
 const age=(when,now)=>{const n=Math.round((now-when)/WEEK);return n===0?'本週·預':`${n}週前`;};
 function calculate(raw,quote,stamp,Engine,Weekly){
  if(typeof Weekly?.monday!=='function'||typeof Engine?.normalizeKlines!=='function')throw Error('週線聚合引擎未載入');
  const day=Math.floor(stamp/DAY)*DAY,week=Weekly.monday(day);
  if(!quote||![quote.open,quote.high,quote.low,quote.close].every(x=>Number.isFinite(x)&&x>0)||quote.high<Math.max(quote.close,quote.open)||quote.low>Math.min(quote.close,quote.open))throw Error('週線盤中價無效');
  const daily=[...new Map(Engine.normalizeKlines(raw)
   .filter(b=>b.time%DAY===0&&b.time<=day&&[b.open,b.high,b.low,b.close].every(x=>Number.isFinite(x)&&x>0)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close))
   .map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);
  if(!daily.length||daily.at(-1).time<day-DAY)throw Error('週線歷史日K過期或缺口');
  const prev=daily.at(-1);
  const live={time:day,...quote,volume:prev.time===day?prev.volume:0};
  if(prev.time===day)daily[daily.length-1]=live;else daily.push(live);
  const weeks=[];
  for(const b of daily){
   const t=Weekly.monday(b.time),w=weeks.at(-1);
   if(!w||w.time!==t)weeks.push({time:t,firstDay:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume||0,days:1});
   else{w.high=Math.max(w.high,b.high);w.low=Math.min(w.low,b.low);w.close=b.close;w.volume+=(b.volume||0);w.days++;}
  }
  if(weeks[0]?.firstDay!==weeks[0]?.time)weeks.shift();
  if(weeks.length<LOOKBACK+4)throw Error('週 K 歷史不足 12 週');
  if(weeks.at(-1).time!==week)throw Error('本週週 K 缺口');
  const recent=weeks.slice(-(LOOKBACK+4));
  if(recent.some((w,i)=>i>0&&w.time!==recent[i-1].time+WEEK))throw Error('近期週 K 缺口');
  // Exactly the existing weekly-ma3-engine SMA: (current close + previous two closes)/3.
  for(let i=2;i<weeks.length;i++){
   weeks[i].ma3=(weeks[i].close+weeks[i-1].close+weeks[i-2].close)/3;
   if(i>2){weeks[i].prevMa3=weeks[i-1].ma3;weeks[i].direction=sign(weeks[i].ma3,weeks[i-1].ma3)>0?'up':sign(weeks[i].ma3,weeks[i-1].ma3)<0?'down':'flat';}
  }
  const last=weeks.at(-1),start=weeks.length-LOOKBACK;
  const breakouts=[];
  for(let i=start;i<weeks.length;i++){
   const now=weeks[i],previous=weeks[i-1];
   // Count an EVENT, not every green candle remaining above the average.
   if(now.close>now.open&&now.close>now.ma3&&previous.close<=previous.ma3){
    breakouts.push({i,time:now.time,direction:now.direction,provisional:i===weeks.length-1});
   }
  }
  const crossCount=breakouts.length,lastEvent=breakouts.at(-1)||null;
  let pair=null;
  for(let k=breakouts.length-1;k>=1;k--){
   const first=breakouts[k-1],second=breakouts[k];
   const pullback=weeks.find((w,i)=>i>first.i&&i<second.i&&w.close<w.ma3);
   if(pullback){pair={first,second,pullback};break;}
  }
  const currentAbove=last.close>last.ma3;
  let stage='none',label='無突破記憶',timeline='近8週無綠週K由下往上突破週MA3';
  const slopeLabel=d=>d==='up'?'上斜':d==='down'?'下斜':'持平';
  if(pair){
   timeline=`首破(${age(pair.first.time,week)}) → 回落(${age(pair.pullback.time,week)}) → 二突(${age(pair.second.time,week)})`;
   if(pair.second.i===weeks.length-1){stage='second-'+last.direction;label='二突·'+slopeLabel(last.direction);}
   else if(currentAbove){stage='second-extended';label='二突後延續';}
   else{stage='second-lost';label='二突後失守';}
  }else if(lastEvent){
   const retest=weeks.find((w,i)=>i>lastEvent.i&&w.close<w.ma3);
   timeline=`首破(${age(lastEvent.time,week)})`+(retest?` → 回落(${age(retest.time,week)})`:'');
   if(retest){stage='first-failed';label='首破失敗·待二突';}
   else if(lastEvent.i===weeks.length-1){stage='first-test';label='首破觀察';}
   else{stage='first-held';label='首破後守住';}
  }
  // The mini chart uses the SAME aggregated weekly OHLC and SMA3 values as the
  // breakout-memory engine. No second kline fetch or recalculation in the UI.
  const breakoutTimes=new Set(breakouts.map(b=>b.time));
  const notablePullback=pair?.pullback??(lastEvent?weeks.find((w,i)=>i>lastEvent.i&&w.close<w.ma3):null);
  const miniWeeks=weeks.slice(-LOOKBACK).map((w,i)=>({
   time:w.time,open:w.open,high:w.high,low:w.low,close:w.close,ma3:w.ma3,
   breakout:breakoutTimes.has(w.time),pullback:!!notablePullback&&w.time===notablePullback.time,
   provisional:i===LOOKBACK-1
  }));
  // 13 bars for the card only: the original 8-week signals and ranking are untouched.
  const displayedWeeks=weeks.slice(-13);
  const chartWeeks=displayedWeeks.map((w,i)=>({
   time:w.time,open:w.open,high:w.high,low:w.low,close:w.close,ma3:w.ma3,
   breakout:breakoutTimes.has(w.time),pullback:!!notablePullback&&w.time===notablePullback.time,
   provisional:i===displayedWeeks.length-1
  }));
  const weekGapPct=(last.close/last.ma3-1)*100,maDirection=last.direction;
  const missingDays=weeks.slice(-LOOKBACK).some(w=>w.days<(w.time===week?Math.floor((day-week)/DAY)+1:7));
  const currentWeekTag='本週週K盤中，結果未確認；已收週K沿用歷史收盤。';
  const tooltip=[`週上穿：${crossCount}次 / 8週（固定觀察）`,timeline,
   `週MA3：${slopeLabel(maDirection)}；現價差 ${weekGapPct>0?'+':''}${weekGapPct.toFixed(2)}%`,
   '上穿＝綠週K由MA3下方／接觸區收至上方；兩次之間需回落到MA3下方。',currentWeekTag,
   missingDays?'注意：部分週K缺少日資料（可能休市），請到主頁核對。':''].filter(Boolean).join('\n');
  return {lookbackWeeks:LOOKBACK,breakoutCount:crossCount,breakoutLabel:`${crossCount}次 / 8週`,stage,label,timeline,tooltip,
   weekMA3:last.ma3,weekPrevMA3:last.prevMa3,weekGapPct,maDirection,weekTime:week,weekOpen:last.open,weekClose:last.close,
   provisional:true,missingDays,miniWeeks,chartWeeks,breakouts:breakouts.map(b=>({...b,ageWeeks:Math.round((week-b.time)/WEEK)}))};
 }
 return {calculate,LOOKBACK};
});
