/* AxisFlow: 8 weekly OHLC candles + actual weekly SMA3 inline SVG.
   Uses OHLC/SMA from weekly-breakout-memory.js; NO network or chart engine mutation. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 root.AxisFlowWeeklyMiniChart=api;
})(globalThis,function(){'use strict';
 const NS='http://www.w3.org/2000/svg';
 const WIDTH=232,HEIGHT=72,TOP=5,BOTTOM=58,MARKER_Y=67;
 function buildGeometry(weeks){
  if(!Array.isArray(weeks)||weeks.length!==8)throw Error('迷你週K需要完整8週資料');
  for(const w of weeks){
   if(![w.time,w.open,w.high,w.low,w.close,w.ma3].every(Number.isFinite)||w.open<=0||w.close<=0||w.low<=0||w.ma3<=0||w.high<Math.max(w.open,w.close)||w.low>Math.min(w.open,w.close))throw Error('迷你週K或MA3數值無效');
  }
  const low=Math.min(...weeks.map(w=>Math.min(w.low,w.ma3))),high=Math.max(...weeks.map(w=>Math.max(w.high,w.ma3)));
  const pad=Math.max((high-low)*.09,high*.000001);
  const min=low-pad,max=high+pad;
  const y=n=>Math.max(TOP,Math.min(BOTTOM,TOP+(max-n)/(max-min)*(BOTTOM-TOP)));
  const candles=weeks.map((w,i)=>{
   const x=14+i*(204/7),openY=y(w.open),closeY=y(w.close),top=Math.min(openY,closeY);
   return {x,wickTop:y(w.high),wickBottom:y(w.low),bodyY:top,bodyHeight:Math.max(1,Math.abs(closeY-openY)),
    rising:w.close>w.open,falling:w.close<w.open,breakout:!!w.breakout,pullback:!!w.pullback,provisional:!!w.provisional,time:w.time};
  });
  return {width:WIDTH,height:HEIGHT,markerY:MARKER_Y,candles,maPoints:weeks.map((w,i)=>({x:candles[i].x,y:y(w.ma3)}))};
 }
 function draw(svg,tag,attrs){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));svg.appendChild(el);return el;}
 function render(weeks,{label='近8週週K與週MA3'}={}){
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
   draw(svg,'rect',{x:b.x-6,y:b.bodyY,width:12,height:b.bodyHeight,rx:.45,fill:b.rising?'#126c59':b.falling?'#823149':'#66788b',stroke:color,'stroke-width':1.3,'stroke-opacity':b.provisional?.8:1});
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
 return {buildGeometry,render,moveGuide,hideGuide};
});
