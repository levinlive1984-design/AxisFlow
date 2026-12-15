/* AxisFlow BTC experiment: STUMPY-inspired z-normalized historical analogue.
 * This is NOT the STUMPY Python package, a trained forecasting model, or a
 * statistically verified prediction. Only observed historical OHLC is reused.
 * Strictly exclude analogue continuations overlapping the current query.
 */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.AxisFlowStumpyAnalog=api;})(typeof window!=='undefined'?window:null,function(){'use strict';
 const PERIOD={"4H":4*3600,"1D":86400,"1W":7*86400};
 const POSITIVE=v=>Number.isFinite(v)&&v>0;
 function zNormalize(nums){const n=nums.length,mean=nums.reduce((a,b)=>a+b,0)/n;const sd=Math.sqrt(nums.reduce((s,x)=>s+(x-mean)**2,0)/n);if(sd<1e-9)return null;return nums.map(x=>(x-mean)/sd);}
 function clean(input){if(!Array.isArray(input))throw Error('K 線資料無效');const rows=input.map(r=>({time:Number(r.time??r.t),open:Number(r.open??r.o),high:Number(r.high??r.h),low:Number(r.low??r.l),close:Number(r.close??r.c)}));if(!rows.every(r=>Number.isFinite(r.time)&&['open','high','low','close'].every(k=>POSITIVE(r[k]))&&r.high>=Math.max(r.open,r.close)&&r.low<=Math.min(r.open,r.close)))throw Error('K 線資料無效：OHLC 缺值或異常');if(!rows.every((r,i)=>i===0||r.time>rows[i-1].time))throw Error('K 線資料無效：時間序列未排序');return rows;}
 function findAnalog(input,timeframe='1D',options={}){
  if(!(timeframe in PERIOD))throw Error('不支援的週期 '+timeframe);
  const rows=clean(input),pattern=options.pattern??(timeframe==='1W'?12:24),horizon=options.horizon??8;
  if(!Number.isInteger(pattern)||pattern<6||!Number.isInteger(horizon)||horizon<1||horizon>24)throw Error('比對範圍無效');
  const n=rows.length,queryStartIndex=n-pattern;
  if(n<2*pattern+horizon+1)throw Error(`歷史資料不足：${timeframe} 目前 ${n} 根，至少需要 ${2*pattern+horizon+1} 根以排除未來資料重疊`);
  const logs=rows.map(r=>Math.log(r.close)),query=zNormalize(logs.slice(queryStartIndex));
  if(!query)throw Error('價格序列過於平坦，無法尋找有效相似型態');
  let best=null,candidates=0;const scored=[];
  // A candidate's following `horizon` candles must end *before* the live query.
  for(let start=0;start+pattern+horizon<=queryStartIndex;start++){
   const candidate=zNormalize(logs.slice(start,start+pattern));if(!candidate)continue;
   const distance=Math.sqrt(candidate.reduce((s,x,j)=>s+(x-query[j])**2,0)/pattern);
   if(!Number.isFinite(distance))continue;
   candidates++;scored.push({start,endIndex:start+pattern-1,distance});
   if(!best||distance<best.distance)best={start,distance};
  }
  if(!best)throw Error('找不到有效歷史相似型態');
  // Select independent episodes from best-ranked historical analogs.
  scored.sort((a,b)=>a.distance-b.distance||a.start-b.start);
  const matches=[];
  for(const item of scored){
   if(matches.some(prev=>Math.abs(prev.startIndex-item.start)<pattern+horizon))continue;
   matches.push({startIndex:item.start,endIndex:item.endIndex,distance:item.distance});
   if(matches.length>=20)break;
  }
  const riseCount=matches.reduce((n,m)=>n+(rows[m.endIndex+horizon].close>rows[m.endIndex].close?1:0),0);
  const samples=matches.length;
  const {start,distance}=best,matchEndIndex=start+pattern-1;
  const ratio=rows[n-1].close/rows[matchEndIndex].close,step=PERIOD[timeframe];
  const bars=rows.slice(matchEndIndex+1,matchEndIndex+1+horizon).map((r,i)=>({time:rows[n-1].time+step*(i+1),open:r.open*ratio,high:r.high*ratio,low:r.low*ratio,close:r.close*ratio}));
  return {engine:'axisflow-js-analog',samples,riseCount,historicalRatePct:Number((100*riseCount/samples).toFixed(1)),metric:'8-bar-close-above-match-close',matches,timeframe,pattern,horizon,queryStartIndex,matchStartIndex:start,matchEndIndex,matchFrom:rows[start].time,matchTo:rows[matchEndIndex].time,distance,candidates,sourceCount:n,basePrice:rows[n-1].close,bars,method:'z-normalized-log-close-nearest-historical-segment'};
 }
 return Object.freeze({findAnalog,PERIOD});
});
