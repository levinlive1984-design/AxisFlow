/* AxisFlow: 8 historical weekly snapshots (compat) or 13 display candles with MA3 inline SVG.
   Uses OHLC/SMA from weekly-breakout-memory.js; NO network or chart engine mutation. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 root.AxisFlowWeeklyMiniChart=api;
})(globalThis,function(){'use strict';
 const NS='http://www.w3.org/2000/svg';
 const WIDTH=232,HEIGHT=72,TOP=5,BOTTOM=58,MARKER_Y=67;
 function buildGeometry(weeks){
  // 大結構比 13 根長時，會多放前面的 K 線；資料最前面兩根還沒有 MA3，只在加長時允許。
  if(!Array.isArray(weeks)||!([8,13].includes(weeks.length)||weeks.length>13&&weeks.length<=80))throw Error('迷你週K需要完整8週或13根以上資料');
  for(const [i,w] of weeks.entries()){
   const noMa=weeks.length>13&&i<2&&w.ma3===undefined;
   if(![w.time,w.open,w.high,w.low,w.close].every(Number.isFinite)||!noMa&&!(Number.isFinite(w.ma3)&&w.ma3>0)||w.open<=0||w.close<=0||w.low<=0||w.high<Math.max(w.open,w.close)||w.low>Math.min(w.open,w.close))throw Error('迷你週K或MA3數值無效');
  }
  const low=Math.min(...weeks.map(w=>Math.min(w.low,w.ma3??w.low))),high=Math.max(...weeks.map(w=>Math.max(w.high,w.ma3??w.high)));
  const pad=Math.max((high-low)*.09,high*.000001);
  const min=low-pad,max=high+pad;
  const y=n=>Math.max(TOP,Math.min(BOTTOM,TOP+(max-n)/(max-min)*(BOTTOM-TOP)));
  const candles=weeks.map((w,i)=>{
   const x=14+i*(204/(weeks.length-1)),openY=y(w.open),closeY=y(w.close),top=Math.min(openY,closeY);
   return {x,wickTop:y(w.high),wickBottom:y(w.low),bodyY:top,bodyHeight:Math.max(1,Math.abs(closeY-openY)),
    rising:w.close>w.open,falling:w.close<w.open,breakout:!!w.breakout,pullback:!!w.pullback,provisional:!!w.provisional,time:w.time};
  });
  return {width:WIDTH,height:HEIGHT,markerY:MARKER_Y,candles,priceY:n=>n<min||n>max?null:y(n),maPoints:weeks.map((w,i)=>({i,x:candles[i].x,y:w.ma3===undefined?null:y(w.ma3)})).filter(p=>p.y!==null)};
 }
 function draw(svg,tag,attrs){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.appendChild(el);return el;}
 // Chart-only daily data: the active day's Scanner OHLC is provisional, the
 // preceding days and SMA3 inputs are the existing verified Pionex daily bars.
 function daily13(raw,quote,stamp,Engine){
  const DAY=86400000,day=Math.floor(stamp/DAY)*DAY;
  if(!quote||![quote.open,quote.high,quote.low,quote.close].every(v=>Number.isFinite(v)&&v>0)||quote.high<Math.max(quote.open,quote.close)||quote.low>Math.min(quote.open,quote.close))throw Error('盤中日K無效');
  const days=[...new Map(Engine.normalizeKlines(raw).filter(b=>b.time%DAY===0&&b.time<=day&&[b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close)).map(b=>[b.time,b])).values()].sort((a,b)=>a.time-b.time);
  if(!days.length||days.at(-1).time<day-DAY)throw Error('日K歷史過期');
  const live={time:day,...quote,volume:days.at(-1).time===day?days.at(-1).volume:0};
  if(days.at(-1).time===day)days[days.length-1]=live;else days.push(live);
  if(days.length<15)throw Error('日K不足15根（含MA3暖機）');
  const recent=days.slice(-15),ma=i=>(recent[i].close+recent[i-1].close+recent[i-2].close)/3;
  return recent.slice(2).map((b,j)=>{
   const i=j+2,prev=recent[i-1],prevMa=i>2?ma(i-1):NaN;
   return {time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,ma3:ma(i),
    breakout:i>2&&b.close>b.open&&prev.close<=prevMa&&b.close>ma(i),
    pullback:i>2&&prev.close>=prevMa&&b.close<ma(i),provisional:j===12};
  });
 }
 function render(weeks,{label='近13根K與MA3'}={}){
  const model=buildGeometry(weeks),box=document.createElement('span');
  box.className='weekly-mini';box.tabIndex=0;box.setAttribute('role','img');box.setAttribute('aria-label',label);
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox',`0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute('width',WIDTH);svg.setAttribute('height',HEIGHT);svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const latest=model.candles.at(-1);
  // Dashed final-week lane explicitly distinguishes live (unfinished) weekly OHLC.
  if(latest.provisional)draw(svg,'rect',{x:latest.x-12,y:2,width:24,height:68,rx:3,fill:'#276778','fill-opacity':'.13',stroke:'#6293a6','stroke-opacity':'.75','stroke-width':'.8','stroke-dasharray':'3 3'});
  for(const b of model.candles){
   const color=b.rising?'#4be0b5':b.falling?'#f07890':'#bbc8d5';
   draw(svg,'line',{x1:b.x,y1:b.wickTop,x2:b.x,y2:b.wickBottom,stroke:color,'stroke-width':1.45,'stroke-opacity':b.provisional?.78:1});
   const cw=Math.min(12,204/(weeks.length-1)*.72);
   draw(svg,'rect',{x:b.x-cw/2,y:b.bodyY,width:cw,height:b.bodyHeight,rx:.45,fill:b.rising?'#126c59':b.falling?'#823149':'#66788b',stroke:color,'stroke-width':1.3,'stroke-opacity':b.provisional?.8:1});
   if(b.breakout)draw(svg,'circle',{cx:b.x,cy:MARKER_Y,r:2.5,fill:'#ffe05a',stroke:'#18303e','stroke-width':.6});
   else if(b.pullback)draw(svg,'circle',{cx:b.x,cy:MARKER_Y,r:2.3,fill:'none',stroke:'#c9a7f0','stroke-width':1.2});
  }
  draw(svg,'polyline',{points:model.maPoints.map(p=>`${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '),fill:'none',stroke:'#f238a8','stroke-width':1.9,'stroke-linecap':'round','stroke-linejoin':'round'});
  draw(svg,'line',{class:'weekly-hover-guide',x1:2,x2:WIDTH-2,y1:TOP,y2:TOP,stroke:'#d3effa','stroke-width':.9,'stroke-dasharray':'4 3',opacity:0});
  box.append(svg);return box;
 }
 function moveGuide(box,clientY){
  const svg=box?.querySelector('svg'),line=svg?.querySelector('.weekly-hover-guide');
  if(!line)return;
  const r=svg.getBoundingClientRect();if(!r.height)return;
  const y=Math.max(TOP,Math.min(BOTTOM,(clientY-r.top)*HEIGHT/r.height));
  line.setAttribute('y1',y.toFixed(2));line.setAttribute('y2',y.toFixed(2));line.setAttribute('opacity','1');
 }
 function hideGuide(box){box?.querySelector('.weekly-hover-guide')?.setAttribute('opacity','0');}
 return {buildGeometry,daily13,render,moveGuide,hideGuide};
});
