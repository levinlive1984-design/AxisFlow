/* AxisFlow scanner: MA3 breakout/continuation memory for the active weekly or
   daily chart. Both periods use the same 13-candle observation window and the
   same Pionex 1D OHLC / TradingView live quote; no additional network calls. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 root.AxisFlowWeeklyBreakout=api;
})(globalThis,function(){'use strict';
 const DAY=86400000,WEEK=7*DAY,LOOKBACK=13,LEGACY_MINI=8,LEVEL_TOLERANCE=.25,ALIGN=.001,
  FLOOR_WINDOW=26,MIDLINE=20;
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
 const toleranceOf=bars=>bars.slice(-LOOKBACK).map(b=>b.high-b.low).sort((a,b)=>a-b)[(LOOKBACK-1)/2]*LEVEL_TOLERANCE;
 const isTop=(bars,i)=>bars[i].close>bars[i].open&&bars[i+1].close<bars[i+1].open&&Math.abs(bars[i+1].open-bars[i].close)<=bars[i].close*ALIGN;
 const isBottom=(bars,i)=>bars[i].close<bars[i].open&&bars[i+1].close>bars[i+1].open&&Math.abs(bars[i+1].open-bars[i].close)<=bars[i].close*ALIGN;
 // 同層級檢查：一突起漲處（帶出一突的那段綠K的起點）只用來判斷二突有沒有跌破層級，不畫線；
 // 畫在圖上的底齊由 floorCheck 決定。
 // 「站回」和「突破MA3」是兩件事，所以二突之後只要還守在MA3上，晚幾根站回也算。
 // 容許誤差跟著這13根K的平常高度走（中位數的四分之一），不綁百分比、不數根數。
 function levelCheck(bars,first,second){
  let j=first.i;
  while(j>0&&bars[j-1].close>=bars[j-1].open)j--;
  const price=j>0?Math.min(bars[j].open,bars[j-1].close):bars[j].open;
  const tolerance=toleranceOf(bars);
  let best=bars[second.i].close;
  for(let i=second.i+1;i<bars.length&&bars[i].close>=bars[i].ma3;i++)best=Math.max(best,bars[i].close);
  const lowOf=(a,b)=>Math.min(...bars.slice(a,b).map(x=>x.low));
  const kind=best<price-tolerance?'dropped':lowOf(first.i+1,second.i+1)<lowOf(Math.max(0,j-1),first.i+1)?'sweep':'retest';
  return {price,fromTime:bars[j].time,firstTime:first.time,secondTime:second.time,kind,tolerance};
 }
 // 底齊（只做多）＝前一個底齊被跌破，之後收盤又站回上面。
 // 1. 近13根的最低點是「掃」；往前最多26根找紅轉綠、實體底部對齊的一對K（誤差千分之一）。
 // 2. 掃之後要有收盤站回線上；以前就跌破又站回過的，算用過了，不重複使用。
 // 3. 站回的裡面取最高那條當主線。主線在中軌（20根均線，看「掃」當下）之上就整個不算，
 //    不往下找別條硬湊；中軌算不出來也不畫。
 // 4. 主線跌破之後，低處又做出一條底齊，也被掃過、站回，就是雙層：兩條都留，最多兩條。
 function floorCheck(bars){
  const start=bars.length-LOOKBACK,end=bars.length-1,tolerance=toleranceOf(bars);
  let sweep=start;for(let i=start+1;i<=end;i++)if(bars[i].low<bars[sweep].low)sweep=i;
  const back=[];let waiting=false;
  for(let i=Math.max(0,bars.length-FLOOR_WINDOW);i+2<=sweep;i++){
   if(!isBottom(bars,i)||bars[i].close<=bars[sweep].low)continue;
   const price=bars[i].close;let broken=-1,used=false;
   for(let j=i+2;j<sweep;j++){if(broken<0){if(bars[j].close<price)broken=j;}else if(bars[j].close>price)used=true;}
   if(used)continue;
   const reclaimed=bars.findIndex((b,j)=>j>=sweep&&b.close>price);
   if(reclaimed<0){waiting=true;continue;}
   back.push({i,price,fromTime:bars[i].time,ago:end-i,broken:broken<0?sweep:broken,reclaimTime:bars[reclaimed].time});
  }
  const none=reason=>({floors:[],reason,sweepIndex:sweep,sweepTime:bars[sweep].time});
  if(!back.length)return none(waiting?'waiting':'none');
  const midAt=Math.max(sweep,MIDLINE-1);
  if(midAt>end)return none('no-midline');
  const midline=bars.slice(midAt-MIDLINE+1,midAt+1).reduce((n,b)=>n+b.close,0)/MIDLINE;
  back.sort((a,b)=>b.price-a.price);
  const main=back[0];if(main.price>midline)return none('above');
  const inner=back.find(f=>f!==main&&f.i>=main.broken);
  const floors=[main,inner].filter(f=>f&&bars[end].close>=f.price-tolerance);
  if(!floors.length)return none('lost');
  return {floors,reason:null,midline,sweepIndex:sweep,sweepTime:bars[sweep].time};
 }
 const FLOOR_REASON={none:'掃之前找不到底齊',waiting:'前一個底齊跌破後還沒站回',above:'前一個底齊在{p}中軌之上，做多不算',lost:'站回後又跌到底齊下方','no-midline':'K線還不夠20根，{p}中軌算不出來'};
 // 「轉」有沒有站上頂齊：只加註記，不影響二突判定、篩選和排序。
 // 頂齊＝綠轉紅、實體頂部對齊的一對K（誤差千分之一，同掃轉回進篩選器）。取主底齊之後、「掃」之前、
 // 還沒被收盤突破的頂齊裡最低的一個；找不到就回傳 null，不猜。
 // days：週線時傳入同一批日K，用來分辨那一週的上影線，是日K實體推的還是幾小時的急拉。
 function turnCheck(bars,floor,days){
  if(!floor.floors.length)return null;
  const s=floor.sweepIndex,base=floor.floors[0];
  let top=-1;
  for(let i=base.i+1;i+1<=s;i++){
   if(!isTop(bars,i)||bars[i].close<=base.price||(top>=0&&bars[i].close>bars[top].close))continue;
   const price=bars[i].close,between=bars.slice(i+1,s+1);
   if(between.slice(0,-1).some(b=>b.close>price)||!between.some(b=>b.low<bars[i].low))continue;
   top=i;
  }
  if(top<0)return null;
  const price=bars[top].close,out={price,time:bars[top].time};
  if(bars.slice(s).some(b=>b.close>price))return {...out,state:'body',label:'實體收上'};
  if(!days)return bars.slice(s+1).some(b=>b.high>=price)?{...out,state:'wick',label:'只有上影線碰到'}:{...out,state:'none',label:'掃後還沒碰到'};
  const week=days.filter(d=>d.time>=bars[s].time);
  let low=0;for(let i=1;i<week.length&&week[i].time<bars[s].time+WEEK;i++)if(week[i].low<week[low].low)low=i;
  const touched=week.slice(low+1).filter(d=>d.high>=price);
  if(!touched.length)return {...out,state:'none',label:'掃後還沒碰到'};
  if(touched.some(d=>d.close>price))return {...out,state:'day-close',label:'日K收上過，週K還沒'};
  // 日K實體不短於上影線，才算是實體推上去的。
  if(touched.some(d=>d.close>d.open&&d.close-d.open>=d.high-d.close))return {...out,state:'day-body',label:'日K實體推近，沒收上'};
  return {...out,state:'wick',label:'日K也只有上影線'};
 }
 // Shared crossing, pullback and second-cross logic. A 'memory' is an actual
 // crossing inside the LAST 13 candles, not a marker inferred from SVG size.
 function analyze(bars,period,days=null){
  const weekly=period==='週',last=bars.at(-1),start=bars.length-LOOKBACK;
  const breakouts=[];
  for(let i=start;i<bars.length;i++){
   const now=bars[i],previous=bars[i-1];
   if(now.close>now.open&&now.close>now.ma3&&previous.close<=previous.ma3)
    breakouts.push({i,time:now.time,direction:now.direction,provisional:i===bars.length-1});
  }
  const lastEvent=breakouts.at(-1)||null;
  let pair=null,level=null,floor=null;
  for(let k=breakouts.length-1;k>=1;k--){
   const first=breakouts[k-1],second=breakouts[k];
   const pullback=bars.find((b,i)=>i>first.i&&i<second.i&&b.close<b.ma3);
   if(pullback){
    level=levelCheck(bars,first,second);if(level.kind!=='dropped')pair={first,second,pullback};
    floor=floorCheck(bars);
    level.floors=floor.floors.map(({price,fromTime,ago,reclaimTime})=>({price,fromTime,ago,reclaimTime}));
    level.floorReason=floor.reason;level.sweepTime=floor.floors.length?floor.sweepTime:null;
    break;
   }
  }
  const turn=pair?turnCheck(bars,floor,days):null;
  const howOld=idx=>idx===bars.length-1?weekly?'本週·預':'今日·預':`${bars.length-1-idx}${weekly?'週':'根日K'}前`;
  const timeAge=time=>{const i=bars.findIndex(b=>b.time===time);return i<0?'未知':howOld(i);};
  let stage='none',label='無突破記憶',timeline=`近13${weekly?'週':'根日K'}無綠${period}K由下往上突破${period}MA3`;
  if(pair){
   timeline=`首破(${timeAge(pair.first.time)}) → 回落(${timeAge(pair.pullback.time)}) → 二突(${timeAge(pair.second.time)})`;
   if(pair.second.i===bars.length-1){stage='second-'+last.direction;label='二突·'+slopeLabel(last.direction);}
   else if(last.close>last.ma3){stage='second-extended';label='二突後延續';}
   else{stage='second-lost';label='二突後失守';}
   if(!floor.floors.length&&stage!=='second-lost'){stage='second-nofloor';label='二突·無底齊';}
  }else if(lastEvent){
   const retest=bars.find((b,i)=>i>lastEvent.i&&b.close<b.ma3);
   timeline=`首破(${timeAge(lastEvent.time)})`+(retest?` → 回落(${timeAge(retest.time)})`:'');
   if(level)timeline='前次突破後層級已降，重新起算 → '+timeline;
   if(retest){stage='first-failed';label='首破失敗·待二突';}
   else if(lastEvent.i===bars.length-1){stage='first-test';label='首破觀察';}
   else{stage='first-held';label='首破後守住';}
  }
  const breakoutTimes=new Set(breakouts.map(b=>b.time));
  const pullback=pair?.pullback??(lastEvent?bars.find((b,i)=>i>lastEvent.i&&b.close<b.ma3):null);
  const slope=last.direction,gapPct=(last.close/last.ma3-1)*100;
  const tooltip=[`${period}上穿：${breakouts.length}次 / 13${weekly?'週':'根日K'}（含${weekly?'本週':'今日'}盤中）`,timeline,
   `${period}MA3：${slopeLabel(slope)}；現價差 ${gapPct>0?'+':''}${gapPct.toFixed(2)}%`,
   ...(level?.kind==='dropped'?['層級：這次突破收在一突起漲處下方，算跌破層級，改記為新的首破。']:[]),
   ...(floor?.floors.length?[`底齊：${floor.floors.map(f=>`${f.price}（${f.ago}${weekly?'週':'根日K'}前）`).join('、')}，跌破後已收盤站回，在${period}中軌（20${weekly?'週':'日'}均線）之下。`+(floor.floors.length>1?'雙層掃轉回進：先看上面那條，跌破再看下面那條。':'')]
    :floor?[`底齊：不畫，${FLOOR_REASON[floor.reason].replace('{p}',period)}。`]:[]),
   ...(turn?[`頂齊：${turn.label}（底齊之後、掃之前最低的頂齊；上影線碰到不算站上）。`]:[]),
   `上穿＝綠${period}K由MA3下方／接觸區收至上方；兩次之間需回落到MA3下方。`,
   `${weekly?'本週週K':'今日日K'}盤中，結果未確認；已收${period}K沿用歷史收盤。`].join('\n');
  const chart=bars.slice(-LOOKBACK).map((b,i)=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,ma3:b.ma3,
   breakout:breakoutTimes.has(b.time),pullback:!!pullback&&b.time===pullback.time,provisional:i===LOOKBACK-1}));
  return {stage,label,timeline,tooltip,breakoutCount:breakouts.length,breakoutLabel:`${breakouts.length}次 / 13${weekly?'週':'根日K'}`,
   breakouts:breakouts.map(b=>({...b,ageBars:bars.length-1-b.i,ageWeeks:weekly?bars.length-1-b.i:undefined})),
   chart,level,turn,maDirection:slope,gapPct};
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
  const result=analyze(weeks,'週',daily),last=weeks.at(-1);
  // Keep the old 8-candle export for older consumers. The actual evaluation,
  // tooltip and the visible 13-candle chart all use the 13-week window above.
  const legacy=weeks.slice(-LEGACY_MINI).map((w,i)=>({...w,
   breakout:result.breakouts.some(b=>b.time===w.time),pullback:result.chart.some(b=>b.time===w.time&&b.pullback),provisional:i===LEGACY_MINI-1}));
  const missingDays=weeks.slice(-LOOKBACK).some(w=>w.days<(w.time===week?Math.floor((day-week)/DAY)+1:7));
  const tooltip=result.tooltip+(missingDays?'\n注意：部分週K缺少日資料（可能休市），請到主頁核對。':'');
  return {lookbackWeeks:LOOKBACK,breakoutCount:result.breakoutCount,breakoutLabel:result.breakoutLabel,stage:result.stage,label:result.label,
   timeline:result.timeline,tooltip,weekMA3:last.ma3,weekPrevMA3:last.prevMa3,weekGapPct:result.gapPct,
   maDirection:result.maDirection,weekTime:week,weekOpen:last.open,weekClose:last.close,provisional:true,missingDays,
   miniWeeks:legacy,chartWeeks:result.chart,level:result.level,turn:result.turn,breakouts:result.breakouts};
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
   chartDays:result.chart,level:result.level,turn:result.turn,breakouts:result.breakouts};
 }
 return {calculate,calculateDaily,LOOKBACK};
});
