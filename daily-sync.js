/* AxisFlow shared daily projection and list indicator formulas (browser + MCP). */
(function(root){'use strict';
 const DAY=86400000,valid=n=>Number.isFinite(n)&&n>0,dayOf=t=>Math.floor(t/DAY)*DAY;
 const normalized=rows=>[...new Map((Array.isArray(rows)?rows:[]).filter(b=>Number.isFinite(b?.t)&&[b.o,b.h,b.l,b.c].every(valid)&&b.h>=Math.max(b.o,b.c)&&b.l<=Math.min(b.o,b.c)).map(b=>[b.t,{...b}])).values()].sort((a,b)=>a.t-b.t);
 function projectDaily(daily,bars4h,livePrice,nowTime=Date.now(),scannerDay=null){
   const days=normalized(daily),day=dayOf(nowTime);
   const four=normalized(bars4h).filter(b=>dayOf(b.t)===day&&b.t<=nowTime);
   const d=days.at(-1),existing=d&&dayOf(d.t)===day?d:null;
   const feed=scannerDay&&dayOf(scannerDay.day)===day&&
     [scannerDay.o,scannerDay.h,scannerDay.l,scannerDay.c].every(valid)&&
     scannerDay.h>=Math.max(scannerDay.o,scannerDay.c)&&scannerDay.l<=Math.min(scannerDay.o,scannerDay.c)?scannerDay:null;
   // Do not invent a daily OHLC candle from a close alone when no current-day
   // 1D, 4H or scanner OHLC exists; do not use yesterday as today's open.
   if(!existing&&!feed&&four[0]?.t!==day)return days;
   const first=four[0],last4=four.at(-1);
   const open=existing?.o??feed?.o??first?.o;
   const close=valid(livePrice)?livePrice:(last4?.c??feed?.c??existing?.c);
   if(!valid(open)||!valid(close))return days;
   const highs=[open,close,existing?.h,feed?.h,...four.map(b=>b.h)].filter(valid);
   const lows=[open,close,existing?.l,feed?.l,...four.map(b=>b.l)].filter(valid);
   const row={t:day,o:open,h:Math.max(...highs),l:Math.min(...lows),c:close,
     v:existing?.v??four.reduce((sum,b)=>sum+(Number(b.v)||0),0)};
   if(existing)days[days.length-1]=row;
   else if(!d||dayOf(d.t)<day)days.push(row);
   return days;
 }
 function dailyHA(days){
   if(days.length<26)return null;
   let po=null,pc=null,before=null,cur=null;
   const history=[];
   for(const b of days){const ho=po===null?(b.o+b.c)/2:(po+pc)/2,hc=(b.o+b.h+b.l+b.c)/4;before=cur;cur={color:hc>=ho?'黃':'紫',ho,hc,t:b.t};history.push(cur);po=ho;pc=hc;}
   // Keep the same complete, formed HA history as the list
   // and chart, including today's evolving candle. No independent API fetch.
   return cur?{...cur,priorColor:before?.color||'--',priorHc:before?.hc??null,priorT:before?.t??null,history}:null;
 }
 function dailyMidline(days){
   if(days.length<40)return null;
   const engine=root.SStateMonitorEngine;
   const rows=engine.normalizeKlines(days.map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c,volume:x.v||0})));
   const points=engine.rollingBollinger(rows).slice(-30).filter(b=>Number.isFinite(b.mid)).map(b=>({mid:b.mid}));
   return points.length>=6?engine.midlineRegime(points):null;
 }
 function fromExchange(rows){
   return normalized((Array.isArray(rows)?rows:[]).map(x=>{const r=Array.isArray(x)?{time:x[0],open:x[1],high:x[2],low:x[3],close:x[4],volume:x[5]}:x||{};let t=Number(r.time??r.t??r.ts);if(t>0&&t<1e12)t*=1000;return {t,o:Number(r.open??r.o),h:Number(r.high??r.h),l:Number(r.low??r.l),c:Number(r.close??r.c),v:Number(r.volume??r.v)||0};})).filter(x=>x.t>0&&x.t<=Date.now());
 }
 function todayRows(rows,now=Date.now()){return normalized(rows).filter(b=>dayOf(b.t)===dayOf(now)&&b.t<=now);}
 function hasToday(rows,now=Date.now()){return rows?.some(b=>b.t===dayOf(now))===true;}
 function indicators(days){
   const ha=dailyHA(days),midline=dailyMidline(days),rows=days.map(b=>({time:b.t,open:b.o,high:b.h,low:b.l,close:b.c,volume:b.v}));
   const bb=root.SStateMonitorEngine.rollingBollinger(rows).at(-1)||null;
   return {ha,midline,bb,ma3:days.length>=3?days.slice(-3).reduce((sum,b)=>sum+b.c,0)/3:null};
 }
 root.AxisFlowDaily=Object.freeze({projectDaily,dailyHA,dailyMidline,fromExchange,todayRows,hasToday,indicators,dayOf});
})(typeof window!=='undefined'?window:globalThis);
