/* AxisFlow scanner: MA3 breakout/continuation memory for the active weekly or
   daily chart. Both periods use the same 13-candle observation window and the
   same Pionex 1D OHLC / TradingView live quote; no additional network calls. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 root.AxisFlowWeeklyBreakout=api;
})(globalThis,function(){'use strict';
 const DAY=86400000,WEEK=7*DAY,LOOKBACK=13,LEGACY_MINI=8;
 const sign=(a,b)=>Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:a>b?1:-1;
 const slopeLabel=d=>d==='up'?'上斜':d==='down'?'下斜':'持平';
 function validateQuote(quote,period){
  if(!quote||![quote.open,quote.high,quote.low,quote.close].every(x=>Number.isFinite(x)&&x>0)||quote.high<Math.max(quote.close,quote.open)||quote.low>Math.min(quote.close,quote.open))throw Error(`${period}盤中價無效`);
 }
 function normalizedDaily(raw,quote,stamp,Engine){
  if(typeof Engine?.normalizeKlines!=='function')throw Error('日線計算引擎未載入');
  const day=Math.floor(stamp/DAY)*DAY;
  const daily=[...new Map(Engine.normalizeKlines(raw)
   .filter(b=>b.time%DAY===0&&b.time<=day&&[b.open,b.high,b.low,b.close].every(x=>Number.isFinite(x)&&x>0)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close))
   .map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);
  if(!daily.length||daily.at(-1).time<day-DAY)throw Error('日K歷史過期或缺口');
  const prev=daily.at(-1),live={time:day,...quote,volume:prev.time===day?prev.volume:0};
  if(prev.time===day)daily[daily.length-1]=live;else daily.push(live);
  return daily;
 }
 function applyMa3(bars){
  for(let i=2;i<bars.length;i++){
   bars[i].ma3=(bars[i].close+bars[i-1].close+bars[i-2].close)/3;
   if(i>2){bars[i].prevMa3=bars[i-1].ma3;const s=sign(bars[i].ma3,bars[i-1].ma3);bars[i].direction=s>0?'up':s<0?'down':'flat';}
  }
 }
 // Shared crossing, pullback and second-cross logic. A 'memory' is an actual
 // crossing inside the LAST 13 candles, not a marker inferred from SVG size.
 function analyze(bars,period){
  const weekly=period==='週',last=bars.at(-1),start=bars.length-LOOKBACK;
  const breakouts=[];
  for(let i=start;i<bars.length;i++){
   const now=bars[i],previous=bars[i-1];
   if(now.close>now.open&&now.close>now.ma3&&previous.close<=previous.ma3)
    breakouts.push({i,time:now.time,direction:now.direction,provisional:i===bars.length-1});
  }
  const lastEvent=breakouts.at(-1)||null;
  let pair=null;
  for(let k=breakouts.length-1;k>=1;k--){
   const first=breakouts[k-1],second=breakouts[k];
   const pullback=bars.find((b,i)=>i>first.i&&i<second.i&&b.close<b.ma3);
   if(pullback){pair={first,second,pullback};break;}
  }
  const howOld=idx=>idx===bars.length-1?weekly?'本週·預':'今日·預':`${bars.length-1-idx}${weekly?'週':'根日K'}前`;
  const timeAge=time=>{const i=bars.findIndex(b=>b.time===time);return i<0?'未知':howOld(i);};
  let stage='none',label='無突破記憶',timeline=`近13${weekly?'週':'根日K'}無綠${period}K由下往上突破${period}MA3`;
  if(pair){
   timeline=`首破(${timeAge(pair.first.time)}) → 回落(${timeAge(pair.pullback.time)}) → 二突(${timeAge(pair.second.time)})`;
   if(pair.second.i===bars.length-1){stage='second-'+last.direction;label='二突·'+slopeLabel(last.direction);}
   else if(last.close>last.ma3){stage='second-extended';label='二突後延續';}
   else{stage='second-lost';label='二突後失守';}
  }else if(lastEvent){
   const retest=bars.find((b,i)=>i>lastEvent.i&&b.close<b.ma3);
   timeline=`首破(${timeAge(lastEvent.time)})`+(retest?` → 回落(${timeAge(retest.time)})`:'');
   if(retest){stage='first-failed';label='首破失敗·待二突';}
   else if(lastEvent.i===bars.length-1){stage='first-test';label='首破觀察';}
   else{stage='first-held';label='首破後守住';}
  }
  const breakoutTimes=new Set(breakouts.map(b=>b.time));
  const pullback=pair?.pullback??(lastEvent?bars.find((b,i)=>i>lastEvent.i&&b.close<b.ma3):null);
  const slope=last.direction,gapPct=(last.close/last.ma3-1)*100;
  const tooltip=[`${period}上穿：${breakouts.length}次 / 13${weekly?'週':'根日K'}（含${weekly?'本週':'今日'}盤中）`,timeline,
   `${period}MA3：${slopeLabel(slope)}；現價差 ${gapPct>0?'+':''}${gapPct.toFixed(2)}%`,
   `上穿＝綠${period}K由MA3下方／接觸區收至上方；兩次之間需回落到MA3下方。`,
   `${weekly?'本週週K':'今日日K'}盤中，結果未確認；已收${period}K沿用歷史收盤。`].join('\n');
  const chart=bars.slice(-LOOKBACK).map((b,i)=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,ma3:b.ma3,
   breakout:breakoutTimes.has(b.time),pullback:!!pullback&&b.time===pullback.time,provisional:i===LOOKBACK-1}));
  return {stage,label,timeline,tooltip,breakoutCount:breakouts.length,breakoutLabel:`${breakouts.length}次 / 13${weekly?'週':'根日K'}`,
   breakouts:breakouts.map(b=>({...b,ageBars:bars.length-1-b.i,ageWeeks:weekly?bars.length-1-b.i:undefined})),
   chart,maDirection:slope,gapPct};
 }
 function calculate(raw,quote,stamp,Engine,Weekly){
  if(typeof Weekly?.monday!=='function'||typeof Engine?.normalizeKlines!=='function')throw Error('週線聚合引擎未載入');
  const day=Math.floor(stamp/DAY)*DAY,week=Weekly.monday(day);
  validateQuote(quote,'週線');
  const daily=normalizedDaily(raw,quote,stamp,Engine),weeks=[];
  for(const b of daily){
   const t=Weekly.monday(b.time),w=weeks.at(-1);
   if(!w||w.time!==t)weeks.push({time:t,firstDay:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume||0,days:1});
   else{w.high=Math.max(w.high,b.high);w.low=Math.min(w.low,b.low);w.close=b.close;w.volume+=(b.volume||0);w.days++;}
  }
  if(weeks[0]?.firstDay!==weeks[0]?.time)weeks.shift();
  if(weeks.length<LOOKBACK+4)throw Error(`週 K 歷史不足 ${LOOKBACK+4} 週`);
  if(weeks.at(-1).time!==week)throw Error('本週週 K 缺口');
  const recent=weeks.slice(-(LOOKBACK+4));
  if(recent.some((w,i)=>i>0&&w.time!==recent[i-1].time+WEEK))throw Error('近期週 K 缺口');
  applyMa3(weeks);
  const result=analyze(weeks,'週'),last=weeks.at(-1);
  // Keep the old 8-candle export for older consumers. The actual evaluation,
  // tooltip and the visible 13-candle chart all use the 13-week window above.
  const legacy=weeks.slice(-LEGACY_MINI).map((w,i)=>({...w,
   breakout:result.breakouts.some(b=>b.time===w.time),pullback:result.chart.some(b=>b.time===w.time&&b.pullback),provisional:i===LEGACY_MINI-1}));
  const missingDays=weeks.slice(-LOOKBACK).some(w=>w.days<(w.time===week?Math.floor((day-week)/DAY)+1:7));
  const tooltip=result.tooltip+(missingDays?'\n注意：部分週K缺少日資料（可能休市），請到主頁核對。':'');
  return {lookbackWeeks:LOOKBACK,breakoutCount:result.breakoutCount,breakoutLabel:result.breakoutLabel,stage:result.stage,label:result.label,
   timeline:result.timeline,tooltip,weekMA3:last.ma3,weekPrevMA3:last.prevMa3,weekGapPct:result.gapPct,
   maDirection:result.maDirection,weekTime:week,weekOpen:last.open,weekClose:last.close,provisional:true,missingDays,
   miniWeeks:legacy,chartWeeks:result.chart,bars:weeks,breakouts:result.breakouts};
 }
 function calculateDaily(raw,quote,stamp,Engine){
  validateQuote(quote,'日線');
  const days=normalizedDaily(raw,quote,stamp,Engine);
  if(days.length<LOOKBACK+4)throw Error(`日 K 歷史不足 ${LOOKBACK+4} 根`);
  applyMa3(days);
  const result=analyze(days,'日'),last=days.at(-1);
  return {lookbackDays:LOOKBACK,breakoutCount:result.breakoutCount,breakoutLabel:result.breakoutLabel,
   stage:result.stage,label:result.label,timeline:result.timeline,tooltip:result.tooltip,
   dayMA3:last.ma3,dayPrevMA3:last.prevMa3,dayGapPct:result.gapPct,maDirection:result.maDirection,
   dayTime:last.time,dayOpen:last.open,dayClose:last.close,provisional:true,
   chartDays:result.chart,bars:days,breakouts:result.breakouts};
 }
 return {calculate,calculateDaily,LOOKBACK};
});
