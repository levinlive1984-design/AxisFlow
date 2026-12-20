/* TradingChartKit v1.5.0-rc.1 radar adapter — compiled vendor engine unchanged. */
(()=>{'use strict';
const good=v=>Number.isFinite(v)&&v>0;
const rgba=(hex,alpha)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${alpha})`;};
const formatter=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const formatTime=t=>typeof t==='number'?formatter.format(new Date(t*1000)):typeof t==='string'?t:`${t.year}/${t.month}/${t.day}`;
function drawingOptions(type,cfg){const style={color:cfg.drawingColor,width:cfg.drawingWidth,style:cfg.drawingStyle};const opt={showPriceAxisLabels:cfg.axisLabels,priceAxisLabelAlwaysVisible:false,showTimeAxisLabels:cfg.axisLabels};if(['TrendLine','Ray','Arrow','ExtendedLine','HorizontalLine','HorizontalRay','VerticalLine','CrossLine','Callout','Brush','Path'].includes(type))opt.line=style;if(['Rectangle','Circle','Triangle'].includes(type))opt[type.toLowerCase()]={border:style};if(type==='ParallelChannel')opt.channelLine=style;if(type==='HorizontalLine'){opt.line.color=cfg.horizontalColor;opt.line.extend={left:false,right:true};}if(type==='Rectangle'){opt.rectangle.border.color=cfg.rectangleColor;opt.rectangle.background={color:'rgba(0,0,0,0)'};}if(type==='FibRetracement')Object.assign(opt,fibOptions());if(type==='LongShortPosition')Object.assign(opt,positionOptions());if(['Text','Callout'].includes(type))opt.text={value:cfg.drawingText};if(type==='Text')Object.assign(opt,{text:{...opt.text,alignment:'left',font:{color:'#ffffff'},box:{alignment:{horizontal:'left'}}},showPriceAxisLabels:false,priceAxisLabelAlwaysVisible:false,showTimeAxisLabels:false,timeAxisLabelAlwaysVisible:false});return opt;}
const FIB_LEVELS=[0,.5,.618,.786,1,1.236,1.5,1.572,1.618,2];
const fibOptions=()=>({line:{width:1,style:2},extend:{left:false,right:false},levels:FIB_LEVELS.map(coeff=>({coeff,color:[.618,.786,2].includes(coeff)?'#23cdeb':[1.236,1.5,1.572,1.618].includes(coeff)?'#f2d34f':'#b6bcca',opacity:0,distanceFromCoeffEnabled:false,distanceFromCoeff:0})),tradeStrategy:{enabled:false}});
const positionOptions=()=>({showAutoText:false,entryStopLossRectangle:{background:{color:'rgba(227,107,122,.08)'},border:{color:'#e36b7a'}},entryPtRectangle:{background:{color:'rgba(40,213,157,.08)'},border:{color:'#28d59d'}},radar:{limitEnabled:true,riskAmount1:1000,riskAmount2:100}});
function migrateDrawing(x){const y=structuredClone(x);y.options??={};y.options.priceAxisLabelAlwaysVisible=false;if(y.toolType==='HorizontalLine'){y.options.line??={};y.options.line.extend={left:false,right:true};}if(y.toolType==='Rectangle'){y.options.rectangle??={};y.options.rectangle.background={color:'rgba(0,0,0,0)'};}if(y.toolType==='Text')Object.assign(y.options,{showPriceAxisLabels:false,priceAxisLabelAlwaysVisible:false,showTimeAxisLabels:false,timeAxisLabelAlwaysVisible:false});if(y.toolType==='FibRetracement')Object.assign(y.options,fibOptions());if(y.toolType==='LongShortPosition'){const old=y.options.radar;Object.assign(y.options,positionOptions());y.options.radar=old??{limitEnabled:true,riskAmount1:1000,riskAmount2:100};}return y;}
function registerRadarTools(E,plugin){
 // Keep the original plugin renderer, culling and hit testing. Replace only arithmetic level prices.
 const reg=plugin.registerLineTool.bind(plugin);E.registerAllTools({registerLineTool(type,Class){if(type==='FibRetracement'){class RadarFib extends Class{priceAxisLabelColor(){return this.options().levels.find(l=>l.coeff===0)?.color??'#b6bcca';}getLineSegmentPoints(){const points=this.points(),levels=super.getLineSegmentPoints();if(points.length<2)return levels;const [p0,p1]=points.map(p=>p.price);return levels.map(s=>{const price=p1*Math.pow(p0/p1,s.coeff);return {...s,price,start:{...s.start,price},end:{...s.end,price,timestamp:s.end.timestamp+(this.options().radarFibExtension||0)}};});}}reg(type,RadarFib);}else if(type==='LongShortPosition'){
 class RadarPosition extends Class{
  constructor(...args){super(...args);for(const [i,v] of this._priceAxisLabelViews.entries()){const original=v._updateRendererData.bind(v);v._updateRendererData=(axis,pane,common)=>{original(axis,pane,common);if(axis.visible){const color=['#ffffff','#e36b7a','#28d59d'][i];if(color){common.background=color;common.color='#10151e';axis.borderColor=color;}}};}}
  targetPoints(entry,target){const step=this.getSeries().options().priceFormat.minMove||.01;const round=v=>Math.round(v/step)*step;const p0={...entry};const side=target.price>=entry.price?1:-1;const tp=Math.max(step,round(target.price));const diff=Math.max(step,Math.abs(tp-p0.price));const price=Math.max(step,round(p0.price+side*diff));const stop=Math.max(step,round(p0.price-side*Math.max(step,diff/1.3)));return [p0,{timestamp:target.timestamp,price:stop},{timestamp:target.timestamp,price}];}
  points(){if(this._points.length===1&&this._lastPoint&&this.isCreating())return this.targetPoints(this._points[0],this._lastPoint);return super.points();}
  isCurrentLong(){if(this._points.length===1&&this._lastPoint&&this.isCreating())return this._lastPoint.price>=this._points[0].price;return super.isCurrentLong();}
  addPoint(point){if(this._clickCount===0)return super.addPoint(point);if(this._clickCount!==1||this.isFinished())return;const p=this.targetPoints(this._points[0],point);this.setPoints(p);this._clickCount=2;this._isLong=p[2].price>=p[0].price;this.tryFinish();}
  setPoint(index,point){if(index===0&&this._points.length>=3){const p=this._points[0],q=this._points[1];if(p.timestamp<=q.timestamp){this._points[0]={...p,timestamp:Math.min(point.timestamp,q.timestamp-1)};}else if(this.options().radar?.limitEnabled!==false){const step=this.getSeries().options().priceFormat.minMove||.01;const lo=Math.min(q.price,this._points[2].price)+step,hi=Math.max(q.price,this._points[2].price)-step;if(lo<=hi)this._points[0]={...p,price:Math.max(lo,Math.min(hi,point.price))};}return;}if(index===1&&this._points.length>=3&&!this.isCreating()){
   // The vendor stop-anchor state machine flips direction and forces 3R when
   // a snapped stop crosses entry. Radar positions keep their chosen direction
   // and target price; only the stop price changes. Both time anchors stay fixed.
   const [entry,stop,target]=this._points,step=this.getSeries().options().priceFormat.minMove||.01;
   if(!good(point.price))return;
   const long=target.price>entry.price;
   const round=v=>Math.round(v/step)*step;
   const boundary=long?round(entry.price-step):round(entry.price+step);
   if(!good(boundary))return;
   this._points[1]={...stop,price:long?Math.max(step,Math.min(round(point.price),boundary)):Math.max(round(point.price),boundary)};
   this._isLong=long;this._flipModeActive=false;return;
  }return super.setPoint(index,point);}
 }
 reg(type,RadarPosition);
 }else if(['HorizontalLine','Rectangle','Brush'].includes(type)){
  class RadarColored extends Class{priceAxisLabelColor(){const o=this.options();return type==='Rectangle'?o.rectangle.border.color:o.line.color;}}
  reg(type,RadarColored);
 }else reg(type,Class);}});
}
function installRadarSelection(c){
 const im=c.plugin._interactionManager,plugin=c.plugin;
 const original=im.deselectAllTools.bind(im);
 im.deselectAllTools=()=>{
  original();
  // Imported or R2-remapped tools may have selected=true without the manager reference.
  for(const t of plugin._tools.values())if(t.isSelected())t.setSelected(false);
  c.selected=null;c.anchoredSelected=null;plugin.requestUpdate();c.selectionChanged();
 };
}
function installRadarSnap(c){const im=c.plugin._interactionManager;if(!im||typeof im._getSnappedY!=='function')throw Error('磁鐵介面不相容');const original=im._getSnappedY.bind(im);im._getSnappedY=(x,y)=>{if(!c.ctrlHeld)return original(x,y);if(!c.active&&!im._draggedTool&&!im._selectedTool)return {y};const ts=c.chart.timeScale(),idx=ts.coordinateToLogical(x);if(idx==null)return {y};const row=c.rows[Math.round(idx)];if(!row)return {y};const xx=ts.timeToCoordinate(row.time);if(xx==null||Math.abs(xx-x)>Math.max(10,ts.options().barSpacing*1.25))return {y};let chosen=null,dist=Infinity;for(const k of c.cfg.chartType==='Line'?['close']:['open','high','low','close']){const yy=c.series.priceToCoordinate(row[k]);if(yy!==null&&Math.abs(yy-y)<dist){dist=Math.abs(yy-y);chosen={y:yy,price:row[k]};}}return chosen??{y};};}
function radarObj(tool){const a=tool.points(),o=tool.options().radar??{limitEnabled:true,riskAmount1:1000,riskAmount2:100};return {...o,entry:a[0]?.price,stop:a[1]?.price,target:a[2]?.price,type:(o.side??(a[0]?.price>a[1]?.price?'long':'short'))+'-position'};}
function updateTool(tool,points,opts){tool.setPoints(points);tool.applyOptions(opts);tool.updateAllViews();}
function radarAfterEdit(c,e){const t=c.plugin?._tools.get(e.selectedLineTool?.id);if(!t||t.toolType!=='LongShortPosition'||t.points().length<3)return;const p=t.points().map(x=>({...x}));const old=t.options().radar??positionOptions().radar;const side=p[0].price>p[1].price?'long':'short';const first=e.stage==='lineToolFinished';const o={...old,side};if(first&&c.active===t.id())o.limitEnabled=c.getOrderMode();if(!o.limitEnabled){const live=c.live??c.rows.at(-1)?.close;if(good(live)){if(first){const delta=live-p[0].price;p[1].price=p[1].price+delta;p[2].price=p[2].price+delta;}p[0].price=live;}}updateTool(t,p,{radar:o,showAutoText:false});}
function syncMarketEntries(c){if(!c.plugin)return;for(const t of c.plugin._tools.values()){if(t.toolType!=='LongShortPosition'||t.id()===c.active||t.points().length<3||t.options().radar?.limitEnabled!==false)continue;const p=t.points().map(x=>({...x}));const live=c.live??c.rows.at(-1)?.close;if(good(live)&&p[0].price!==live){p[0].price=live;updateTool(t,p,{});}}}
const PALETTE=[['黃','#e6ba55'],['紅','#ea4b54'],['綠','#0db9af'],['藍','#3399ff'],['白','#ffffff'],['橙','#ff8030'],['紫','#a879eb'],['灰','#a3aab5']];
const TYPES={horizontal:'HorizontalLine',brush:'Brush',rectangle:'Rectangle',fib:'FibRetracement',position:'LongShortPosition',text:'Text'};
const OLD={fibonacci:'FibRetracement',rectangle:'Rectangle','long-position':'LongShortPosition','short-position':'LongShortPosition'};
const OLD_COLOR={green:'#27dc9c',red:'#ff6676',yellow:'#eace47'};
const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
function oldToNew(x){if(x.native)return migrateDrawing({...structuredClone(x.native),id:x.id});const type=OLD[x.type];if(!type)return null;const points=x.anchors.map(p=>({timestamp:p.time/1000,price:p.price}));const color=x.strokeColor||OLD_COLOR[x.color]||'#e6ba55';let options={};if(type==='FibRetracement'&&Number.isFinite(x.fibEndTime))options.radarFibExtension=Math.max(0,x.fibEndTime/1000-Math.max(...points.map(p=>p.timestamp)));if(type==='Rectangle')options={rectangle:{border:{color,width:1},background:{color:'rgba(0,0,0,0)'}}};if(type==='LongShortPosition'){points[0].price=x.entry;points[1].price=x.stop;points.push({timestamp:points[1].timestamp,price:x.target});options={...positionOptions(),radar:{limitEnabled:!!x.limitEnabled,riskAmount1:x.riskAmount1,riskAmount2:x.riskAmount2,side:x.type==='long-position'?'long':'short'}};}return migrateDrawing({id:x.id,toolType:type,points,options});}
function newToOld(x,prior){const p=x.points;const type=x.toolType==='FibRetracement'?'fibonacci':x.toolType==='Rectangle'?'rectangle':x.toolType==='LongShortPosition'?(p[2]?.price>p[0]?.price?'long-position':'short-position'):null;if(!type||p.length<2)return null;const out={...prior,type,anchors:p.slice(0,2).map(a=>({time:Math.round(a.timestamp*1000),price:a.price}))};if(type==='rectangle'){out.color=prior?.color||'yellow';out.strokeColor=x.options.rectangle.border.color;}if(type==='fibonacci'){out.color=prior?.color||'yellow';if(x.options.radarFibExtension>0)out.fibEndTime=Math.round((Math.max(...p.map(v=>v.timestamp))+x.options.radarFibExtension)*1000);}if(type.endsWith('-position'))Object.assign(out,{entry:p[0].price,stop:p[1].price,target:p[2].price,limitEnabled:x.options.radar?.limitEnabled!==false,riskAmount1:x.options.radar?.riskAmount1||1000,riskAmount2:x.options.radar?.riskAmount2||100});return out;}
function precision(p){return p>=100?2:p>=1?4:p>=.01?6:p>=.0001?8:Math.min(13,Math.ceil(-Math.log10(p))+4);}
// Keep one decimal formatter for native series/drawing axis labels and our OHLC/RR labels.
// The vendor price formatter multiplies the decimal tick by its base, then slices
// a string. A fractional carry (e.g. 0.9999999999999999) can turn 55.51 into
// 55.9999. An explicit decimal tick and Intl formatting avoid that path entirely.
function chartPriceFormatter(dp){const formats=new Map();return value=>{if(!Number.isFinite(value))return '—';const a=Math.abs(value),digits=a>0?Math.max(dp,precision(a)):dp,min=a>=100?2:0,key=digits+'|'+min;let f=formats.get(key);if(!f){f=new Intl.NumberFormat('en-US',{maximumFractionDigits:digits,minimumFractionDigits:min});formats.set(key,f);}return f.format(value);};}
// Anchored text uses chart-pane CSS pixels, not candle time or price. Keep it
// in the existing Text drawing options so local/R2 storage and undo stay unified.
const anchorOf=t=>{const a=t?.toolType==='Text'&&t.options().radarTextAnchor;return a?.mode==='anchored'&&Number.isFinite(a.x)&&Number.isFinite(a.y)?a:null;};
const clampPixel=(v,max)=>Math.max(0,Math.min(Math.max(0,max),v));
const stepMs=tf=>tf==='1W'?604800000:tf==='1D'?86400000:14400000;
const mk=(tag,cls,parent)=>{const n=document.createElement(tag);n.className=cls;parent?.append(n);return n;};
const place=(e,x,y,text,transform='')=>{e.style.left=x+'px';e.style.top=y+'px';e.style.transform=transform;if(text!==undefined&&e.textContent!==text)e.textContent=text;};
class Controller{
 constructor(w,cb){this.w=w;this.cb=cb;this.el=w.plot;this.E=window.ChartEngine;this.active=null;this.rows=[];this.ctrlHeld=false;this.cfg={chartType:'Candlestick',drawingColor:'#e6ba55',drawingWidth:1,drawingStyle:0,axisLabels:true,drawingText:'註解',...read('SStateLiquidityRadar.tck.colors',{horizontalColor:'#e6ba55',rectangleColor:'#e6ba55'})};this.rrNodes=new Map();this.rectNodes=new Map();this.anchorNodes=new Map();this.anchoredSelected=null;this.anchorDrag=null;this.selected=null;this.priceAlertPlus=null;this.priceAlertPrice=null;this.cursorAlertPoint=null;this.cursorAlertTime=null;this.abort=new AbortController();const on=(target,type,fn,capture=false)=>target.addEventListener(type,fn,{capture,signal:this.abort.signal});
  for(const name of ['pointerdown','mousedown','pointerup','mouseup','contextmenu','auxclick'])on(this.el,name,e=>{if(e.button===2||name==='contextmenu'){this.cancel();e.preventDefault();e.stopImmediatePropagation();}},true);
  const ctrl=v=>{this.ctrlHeld=v;this.cb.setMagnet(v);this.plugin?.setMagnetThreshold(v?10:0);};on(document,'keydown',e=>{if(e.key==='Control')ctrl(true);if(window.LIQ_WORKSPACE?.getActiveWindow?.()!==w||e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;if(e.key==='Escape'){this.cancel();this.closePopup();}if(e.key==='Delete'||e.key==='Backspace'){if(this.active){this.cancel();e.preventDefault();}else if(this.getSelectedNative()){this.deleteSelected();e.preventDefault();}}if(e.ctrlKey&&e.key.toLowerCase()==='z'){if(window.DrawingWorkspace.undo(w.symbol)){this.syncStore(true);e.preventDefault();}}},true);on(document,'keyup',e=>{if(e.key==='Control')ctrl(false);},true);on(window,'blur',()=>ctrl(false));for(const n of ['pointerdown','pointermove','mousemove','mousedown'])on(this.el,n,e=>{if(this.ctrlHeld!==e.ctrlKey)ctrl(e.ctrlKey);},true);this.refreshColors();
  // The toolbar is authoritative for a pending RR, even if changed after arming it. Never change completed positions here.
  on(this.w.el,'change',e=>{if(!e.target.matches?.('[data-order-default="position"]')||!this.active)return;const tool=this.plugin?._tools.get(this.active);if(tool?.toolType==='LongShortPosition')tool.applyOptions({radar:{limitEnabled:this.getOrderMode()}});});
  on(this.el,'pointerdown',e=>{if(e.button!==0||!this.chart||e.target.closest('.tck-rr-toggle,.tck-rr-handle,.tck-rr-width-label,.tck-anchored-text,.tck-price-alert-plus'))return;this.pointerHeld=true;const b=this.host.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;if(x<0||x>this.chart.timeScale().width()||y<0||y>this.chart.panes()[0].getHeight()||this.active)return;const im=this.plugin._interactionManager;if(this.anchoredSelected){this.anchoredSelected=null;this.selectionChanged();}const hit=im._hitTest(im._eventToPoint(e));if(hit)return;im.deselectAllTools();if(im._hoveredTool){im._hoveredTool.setHovered(false);im._hoveredTool=null;}this.panStart={x:e.clientX,y:e.clientY,range:this.series.priceScale().getVisibleRange(),height:this.layer.clientHeight-24};},true);
  on(document,'pointermove',e=>{if(this.rrDrag||!this.panStart||!this.chart||!this.pointerHeld||this.getSelectedNative()||this.active)return;const p=this.panStart,dy=e.clientY-p.y;if(Math.hypot(e.clientX-p.x,dy)<4||!p.range||!good(p.range.from)||!good(p.range.to))return;this.w.isPanning=true;this.el.classList.add('dw-is-panning');const factor=Math.exp(dy/p.height*Math.log(p.range.to/p.range.from));this.setRawRange(p.range.from*factor,p.range.to*factor);},true);
  const end=e=>{if(this.rrDrag){if(e.type==='blur'||e.pointerId===this.rrDrag.pointer)this.finishRRDrag(e);return;}if(!this.pointerHeld)return;this.pointerHeld=false;this.panStart=null;this.el.classList.remove('dw-is-panning');if(this.chart){const scale=this.series.priceScale();const range=scale.getVisibleRange();if(!scale.options().autoScale&&range&&good(range.from)&&good(range.to))this.w.priceView={lo:Math.log(range.from),hi:Math.log(range.to)};else this.w.priceView=null;}if(this.w.isPanning){this.w.isPanning=false;this.cb.onResume?.();}this.cb.onView();setTimeout(()=>{if(this.chart){this.syncStore();this.cb.onResume?.();}},0);};on(document,'pointerup',end,true);on(document,'pointercancel',end,true);on(window,'blur',end);
  // Native stop/target/body gestures can end over a DOM overlay. Do not leave a
  // native RR anchor armed when another control consumed its compatibility mouseup.
  on(document,'pointerup',e=>{const im=this.plugin?._interactionManager,tool=im?._draggedTool,start=im?._dragStartPoint;if(tool?.toolType!=='LongShortPosition')return;setTimeout(()=>{if(this.plugin?._interactionManager===im&&im._draggedTool===tool&&im._dragStartPoint===start)im._handleMouseUp(e);},0);},true);
  on(document,'pointermove',e=>{if(this.rrDrag&&e.pointerId===this.rrDrag.pointer&&e.pointerType==='mouse'&&(e.buttons&1)===0)this.finishRRDrag(e);},true);
  on(document,'pointercancel',e=>{const im=this.plugin?._interactionManager;if(im?._draggedTool?.toolType==='LongShortPosition')im._handleMouseUp(e);},true);
  on(window,'blur',()=>{const im=this.plugin?._interactionManager,t=im?._draggedTool;if(t?.toolType==='LongShortPosition'){if(im._isEditing)this.commit(t.id());im._resetEditingGestureStateOnly();}},true);
  // Follow the actual pointer on every movement, not a throttled/stale chart crosshair callback.
  on(this.el,'pointermove',e=>this.updatePriceAlertPointer(e),true);
  on(this.el,'mouseleave',()=>{this.cursorAlertPoint=null;if(this.priceAlertPlus?.dataset.mode==='cursor')this.hidePriceAlertPlus();});
 }
 render(o){if(this.pointerHeld&&this.chart)return;const w=this.w, complete=window.LiqRadar4H.prepare(o);this.opts=o;this.live=o.price;const identity=w.symbol+'|'+w.timeframe+'|'+w.displayMode;const same=this.identity===identity&&this.chart; if(!complete.length){if(!same){this.unmount();this.el.textContent='等待 '+w.timeframe+' K 線資料…';}return;}const rows=complete.map(r=>({time:r.t/1000,open:r.o,high:r.h,low:r.l,close:r.c,ha:r.ha,bb:r.bb,ma3:r.ma3}));if(!same){this.clearAnalog(false);this.cancel();this.unmount();this.identity=identity;this.rows=rows;this.mount();}else{const old=this.rows,oldRange=this.chart.timeScale().getVisibleLogicalRange();const oldFirst=old[0]?.time;this.rows=rows;if(this.analogActive&&(this.analogReferenceTime!==rows.at(-1)?.time||oldFirst!==rows[0]?.time))this.clearAnalog(false);this.setData();if(oldRange&&oldFirst!==rows[0]?.time){const delta=rows.findIndex(r=>r.time===oldFirst);if(delta>=0)this.chart.timeScale().setVisibleLogicalRange({from:oldRange.from+delta,to:oldRange.to+delta});}}
  this.syncMarket();this.syncStore();this.indicators();this.syncLivePrice(o.price,o.upper,o.lower);if(!same&&w.priceView){const v=w.priceView;requestAnimationFrame(()=>{if(this.identity===identity&&this.series)this.setRawRange(Math.exp(v.lo),Math.exp(v.hi));});}this.updateHA();this.paintLabels();this.paintMousePreview();this.el.__liqProjection={interval:w.timeframe,total:this.rows.length};this.refreshOHLC();}
 // Historical analog supports every chart symbol; official STUMPY remains BTC-only and optional.
 // JS=historical analog; official STUMPY=Python STUMPY.match via protected remote worker.
 toggleAnalog(){
   if(this.analogActive&&this.analogEngine==='js'){this.clearAnalog(true);return null;}
   if(this.analogActive)this.clearAnalog(true);
   if(!this.chart||this.rows.length<25)throw Error('K 線尚未載入');
   if(!window.AxisFlowStumpyAnalog)throw Error('歷史相似型態模組未載入');
   return this.showAnalogResult(window.AxisFlowStumpyAnalog.findAnalog(this.rows,this.w.timeframe),'js');
 }
 showAnalogResult(result,engine='js'){
   if(!this.chart)throw Error('圖表尚未就緒');
   if(!result?.bars||result.bars.length!==8||result.timeframe!==this.w.timeframe)throw Error('推演結果不符目前週期');
   if(engine==='stumpy'&&!String(result.engine).startsWith('official-stumpy-'))throw Error('不是官方 STUMPY 分析結果');
   if(this.analogActive)this.clearAnalog(true);
   const range=this.chart.timeScale().getVisibleLogicalRange();
   if(!range)throw Error('圖表視窗尚未就緒');
   this.analogOrigin={range:{from:range.from,to:range.to},viewCount:this.w.viewCount,viewOffset:this.w.viewOffset};
   try{
     const colors=engine==='stumpy'?{
       up:'rgba(183,137,250,.20)',dn:'rgba(247,151,119,.15)',bu:'rgba(201,158,255,.94)',bd:'rgba(255,173,130,.94)'
     }:{up:'rgba(25,206,217,.18)',dn:'rgba(233,113,159,.13)',bu:'rgba(68,231,238,.86)',bd:'rgba(255,142,182,.86)'};
     this.analogSeries=this.chart.addSeries(this.E.CandlestickSeries,{
       priceScaleId:'right',priceLineVisible:false,lastValueVisible:false,
       upColor:colors.up,downColor:colors.dn,
       borderUpColor:colors.bu,borderDownColor:colors.bd,
       wickUpColor:colors.bu,wickDownColor:colors.bd,
       priceFormat:{type:'custom',precision:this.dp,minMove:10**(-this.dp),formatter:this.formatPrice}
     });
     this.analogSeries.setData(result.bars);
     this.analogInfo=mk('div','tck-analog-info',this.el);
     if(engine==='stumpy')this.analogInfo.classList.add('tck-analog-official');
     const summary=mk('div','tck-analog-headline',this.analogInfo);
     summary.textContent=window.AxisFlowStumpyAnalog.formatSummary(result,window.AxisFlowSymbol?.display?.(this.w.symbol)||this.w.symbol,this.w.timeframe);
     this.analogInfo.title='根據過去相似行情推測未來漲跌。顯示的是歷史回測中方向猜對的比例，不代表這次預測成功的機率，也不是交易勝率。';
     this.analogInfo.setAttribute('role','status');
     this.analogZone=mk('div','tck-analog-zone',this.layer);this.analogZone.setAttribute('aria-hidden','true');
     this.analogActive=true;this.analogEngine=engine;this.analogResult=result;this.analogReferenceTime=this.rows.at(-1)?.time;
     this.el.classList.add('tck-analog-on');this.el.classList.toggle('tck-official-on',engine==='stumpy');
     this.chart.timeScale().setVisibleLogicalRange({from:range.from+result.horizon,to:range.to+result.horizon});
     this.w.forecastButton?.setAttribute('aria-pressed',String(engine==='js'));
     this.w.officialButton?.setAttribute('aria-pressed',String(engine==='stumpy'));
     this.w.forecastButton?.classList.toggle('active',engine==='js');
     this.w.officialButton?.classList.toggle('active',engine==='stumpy');
     return result;
   }catch(e){this.clearAnalog(true);throw e;}
 }
 clearAnalog(restore=true){
   if(!this.analogSeries&&!this.analogActive)return;
   const origin=this.analogOrigin;
   this.analogActive=false;this.analogEngine=null;this.analogResult=null;this.analogReferenceTime=null;
   if(this.analogSeries&&this.chart){try{this.chart.removeSeries(this.analogSeries);}catch(_){}}
   this.analogSeries=null;this.analogInfo?.remove();this.analogInfo=null;this.analogZone?.remove();this.analogZone=null;
   this.el.classList.remove('tck-analog-on','tck-official-on');this.w.forecastButton?.setAttribute('aria-pressed','false');this.w.officialButton?.setAttribute('aria-pressed','false');this.w.forecastButton?.classList.remove('active');this.w.officialButton?.classList.remove('active');
   if(restore&&origin&&this.chart){
     this.chart.timeScale().setVisibleLogicalRange(origin.range);
     this.w.viewCount=origin.viewCount;this.w.viewOffset=origin.viewOffset;
   }
   this.analogOrigin=null;
 }
 setRawRange(lo,hi){const scale=this.series.priceScale();const log=scale.Ki?.().ro?.();if(!log||!good(lo)||!good(hi)||lo>=hi)return;scale.setVisibleRange({from:Math.log10(lo+log.Ll)+log.Al,to:Math.log10(hi+log.Ll)+log.Al});}
 mount(){const E=this.E;if(!E?.createChart)throw Error('TradingChartKit engine missing');this.el.replaceChildren();this.host=mk('div','tck-canvas',this.el);this.layer=mk('div','tck-position-layer',this.el);this.anchorLayer=mk('div','tck-anchored-layer',this.el);this.cfg.chartType=this.w.displayMode==='line'?'Line':'Candlestick';const dp=precision(this.rows.at(-1).close);this.dp=dp;this.formatPrice=chartPriceFormatter(dp);this.chart=E.createChart(this.host,{autoSize:true,layout:{background:{type:'solid',color:'#101116'},textColor:'#a2a4b2',attributionLogo:true},grid:{vertLines:{visible:false},horzLines:{visible:false}},crosshair:{mode:0,vertLine:{color:'#718497',labelBackgroundColor:'#34566a'},horzLine:{color:'#718497',labelBackgroundColor:'#34566a'}},rightPriceScale:{mode:1,borderVisible:false,minimumWidth:96,scaleMargins:{top:.1,bottom:.1}},timeScale:{rightOffset:3,timeVisible:true,secondsVisible:false,borderVisible:false,tickMarkFormatter:(t,type)=>{const d=new Date((t+28800)*1000);return type===0?String(d.getUTCFullYear()):type===1?`${d.getUTCMonth()+1}月`:`${d.getUTCMonth()+1}/${d.getUTCDate()}`;}},localization:{locale:'zh-TW',timeFormatter:formatTime,priceFormatter:this.formatPrice}});
  const opt={priceFormat:{type:'custom',precision:dp,minMove:Number('1e-'+dp),base:10**dp,formatter:this.formatPrice},priceLineVisible:false,lastValueVisible:false};if(this.cfg.chartType==='Candlestick')Object.assign(opt,{upColor:'rgba(13,185,175,0.238)',downColor:'rgba(234,75,84,0)',borderUpColor:'rgba(13,185,175,.85)',borderDownColor:'rgba(234,75,84,.85)',wickUpColor:'rgba(9,174,170,.70)',wickDownColor:'rgba(228,72,81,.70)'});else Object.assign(opt,{color:'#36cde5',lineWidth:2,crosshairMarkerVisible:false});this.series=this.chart.addSeries(E[this.cfg.chartType+'Series'],{...opt,autoscaleInfoProvider:base=>{const info=base();if(!info?.priceRange)return info;const values=[this.live,this.opts?.upper,this.opts?.lower].filter(good);return {...info,priceRange:{minValue:Math.min(info.priceRange.minValue,...values),maxValue:Math.max(info.priceRange.maxValue,...values)}};}});
  this.bands={};for(const [key,color,style] of [['upper','rgba(145,149,165,.34)',0],['mid','rgba(134,139,155,.38)',2],['lower','rgba(145,149,165,.34)',0],['ma3','#ff36b5',0],['ha','#ffe448',0]])this.bands[key]=this.chart.addSeries(E.LineSeries,{...opt,color,lineWidth:key==='ha'?2:1,lineStyle:style,lineType:key==='ha'?1:0,crosshairMarkerVisible:false,autoscaleInfoProvider:base=>base()});
  this.setData();this.plugin=E.createLineToolsPlugin(this.chart,this.series);if(!(this.plugin instanceof E.LineToolsCorePlugin))throw Error('TradingChartKit Core 初始化失敗');registerRadarTools(E,this.plugin);this.plugin.setTimeFormatter(formatTime);installRadarSnap(this);installRadarSelection(this);this.plugin.subscribeLineToolsAfterEdit(e=>{radarAfterEdit(this,e);const id=e.selectedLineTool?.id,plugin=this.plugin;if(this.active===id&&['lineToolFinished','pathFinished'].includes(e.stage)){
   this.active=null;this.cb.setTool('select');
   // The upstream finalizer sets _selectedTool AFTER emitting AfterEdit. Remap R2 IDs only after it finishes.
   queueMicrotask(()=>{if(this.plugin!==plugin)return;this.commit(id);this.selectionChanged();});
  }else{this.commit(id);this.selectionChanged();}});this.plugin.subscribeLineToolsSingleClick(()=>this.selectionChanged());this.plugin.subscribeLineToolsDoubleClick(e=>{if(e.selectedLineTool?.toolType==='Text')this.editText();});
  const n=this.rows.length,offset=this.w.viewOffset||0;this.chart.timeScale().setVisibleLogicalRange({from:n-this.w.viewCount-offset,to:n-1-offset+3});this.chart.timeScale().subscribeVisibleLogicalRangeChange(range=>{if(!range||!this.chart||this.analogActive)return;this.w.viewCount=Math.max(1,Math.round(range.to-range.from-3));this.w.viewOffset=this.rows.length-1+3-range.to;clearTimeout(this.viewTimer);this.viewTimer=setTimeout(()=>this.cb.onView(),180);});
  this.chart.subscribeCrosshairMove(p=>{this.inspectionActive=!!p.point;this.inspectionTime=p.time??null;if(p.time!=null)this.cursorAlertTime=p.time;this.refreshOHLC();});this.chart.subscribeClick(p=>{if(this.active||this.getSelectedNative()||!this.opts.showHA||!p.point)return;const r=this.rowsByTime.get(p.time);if(!r?.ha||r.ha.color==='gray')return;const y=this.series.priceToCoordinate(r.ha.price);if(y!=null&&Math.abs(y-p.point.y)<=9){this.opts.onSelectionChange?.(r.ha.date);this.opts.selectedTimestamp=r.ha.date;this.updateHA();}});this.storeStamp=null;this.loop=()=>{if(!this.chart)return;this.paintLabels();this.paintAnchoredText();this.refreshOHLC();this.frame=requestAnimationFrame(this.loop);};this.frame=requestAnimationFrame(this.loop);}
 setData(){this.rowsByTime=new Map(this.rows.map(r=>[r.time,r]));this.series.setData(this.rows.map(r=>this.cfg.chartType==='Line'?{time:r.time,value:r.close}:{time:r.time,open:r.open,high:r.high,low:r.low,close:r.close}));}
 indicators(){const groups=[];for(const r of this.rows){const day=this.w.timeframe==='1W'?r.time:Math.floor(r.time/86400)*86400;let g=groups.at(-1);if(!g||g.day!==day){g={day,rows:[]};groups.push(g);}g.rows.push(r);}for(const key of ['upper','mid','lower','ma3']){const data=groups.map((g,i)=>{const r=g.rows[i===groups.length-1?g.rows.length-1:Math.floor((g.rows.length-1)/2)],v=key==='ma3'?r.ma3:r.bb?.[key];return good(v)?{time:r.time,value:v}:{time:r.time};});this.bands[key].setData(data);this.bands[key].applyOptions({visible:key==='ma3'?!!this.opts.showMA3:!!this.opts.showBB});}this.bands.ha.setData(this.rows.map(r=>r.ha&&r.ha.color!=='gray'?{time:r.time,value:r.ha.price,color:r.ha.color==='yellow'?'#ffe448':'#bda0e8'}:{time:r.time}));this.bands.ha.applyOptions({visible:!!this.opts.showHA});}
 // The bundled native engine also moves/clears the crosshair silently (e.g.
 // drawing/magnet setCrosshairPosition). The event payload alone can be stale.
 // Read the same native crosshair index that drives the rendered time label.
 refreshOHLC(){if(!this.chart||!this.rowsByTime)return;const model=this.chart.sv?.Qt?.(),crosshair=model?.Rd?.();if(typeof crosshair?.It==='function'&&typeof crosshair?.Bt==='function'&&typeof model.Et?.()?.en==='function'){this.inspectionActive=crosshair.It();this.inspectionTime=this.inspectionActive?model.Et().en(crosshair.Bt())?.originalTime:null;}this.ohlc(this.inspectionActive?this.rowsByTime.get(this.inspectionTime):this.rows.at(-1));}
 ohlc(r){if(this.ohlcReady&&this.ohlcRow===r)return;this.ohlcReady=true;this.ohlcRow=r;const el=this.w.tckOHLC;el.classList.toggle('is-falling',!!r&&r.close<r.open);el.classList.toggle('is-flat',!r||r.close===r.open);el.replaceChildren();for(const [k,label] of [['open','開'],['high','高'],['low','低'],['close','收']]){const f=mk('span','tck-ohlc-field',el);f.append(label+'=');mk('b','tck-ohlc-value',f).textContent=this.formatPrice(r?.[k]);}for(const [label,value,cls] of [['中軌',r?.bb?.mid,'mid'],['MA3',r?.ma3,'ma3']]){const f=mk('span','tck-ohlc-field tck-ohlc-indicator '+cls,el);f.append(label+'=');mk('b','tck-ohlc-value',f).textContent=good(value)?this.formatPrice(value):'—';}}
 priceLine(key,value,opts){if(!this.lines)this.lines={};let p=this.lines[key];if(!good(value)){if(p){this.series.removePriceLine(p);delete this.lines[key];}return;}const options={price:value,lineWidth:1,lineStyle:2,axisLabelVisible:true,title:'',...opts};if(p)p.applyOptions(options);else this.lines[key]=this.series.createPriceLine(options);}
 paintMousePreview(){if(!this.series)return;const s=this.w.mouseSignalPreview,active=window.LiqMouseSignal?.isFresh(s)&&s.direction!=='wait';const keys=[['mouse-entry','entry','#e6ba55','老鼠進場'],['mouse-stop','stop','#e36b7a','老鼠止損'],['mouse-target','target','#28d59d','老鼠止盈']];for(const [key,field,color,title] of keys)this.priceLine(key,active?s[field]:null,{color,title,axisLabelVisible:true,lineStyle:2});}
 syncLivePrice(price,upper,lower){if(!this.series)return false;if(this.w.isPanning||this.pointerHeld)return true;this.live=price;this.opts={...this.opts,upper,lower};const last=this.rows.at(-1);const c=price>last.open?'#0db9af':price<last.open?'#ea4b54':'#a3aab5';this.priceLine('now',price,{color:c,axisLabelColor:c,axisLabelTextColor:'#101116'});this.priceLine('upper',upper,{color:'#135c48',axisLabelColor:'#135c48',axisLabelTextColor:'#dcf8e8',lineVisible:false});this.priceLine('lower',lower,{color:'#652e44',axisLabelColor:'#652e44',axisLabelTextColor:'#ffe1e5',lineVisible:false});this.syncMarket();if(this.w.mouseSignalPreview||this.lines?.['mouse-entry'])this.paintMousePreview();this.cb.refreshHeader();return true;}
 updateHA(){const t=this.opts.selectedTimestamp;const r=this.rows.find(r=>r.ha?.date===t);this.priceLine('ha',this.opts.showHA&&r?.ha?.color!=='gray'?r?.ha?.price:null,{color:r?.ha?.color==='yellow'?'#ffe448':'#bda0e8',lineStyle:2,lineVisible:false});}
 syncMarket(){syncMarketEntries(this);}
 paintLiveBeacon(paneW){
  if(!this.beacon){const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('class','tck-live-beacon');svg.setAttribute('width','28');svg.setAttribute('height','28');svg.setAttribute('viewBox','0 0 28 28');svg.setAttribute('aria-hidden','true');for(const [cls,r] of [['halo',6],['core',3]]){const dot=document.createElementNS(ns,'circle');dot.setAttribute('class','rc-now-breathe rc-now-breathe-'+cls);dot.setAttribute('cx','14');dot.setAttribute('cy','14');dot.setAttribute('r',String(r));svg.append(dot);}this.layer.append(svg);this.beacon=svg;}
  const y=good(this.live)?this.series.priceToCoordinate(this.live):null;
  const visible=y!==null&&Number.isFinite(y)&&y>=0&&y<=this.chart.panes()[0].getHeight()&&paneW>17;
  this.beacon.style.display=visible?'':'none';if(visible)place(this.beacon,paneW-17,y,undefined,'translate(-50%,-50%)');
 }
 nativeList(){if(!this.plugin)return [];return [...this.plugin._tools.values()].filter(t=>t.id()!==this.active).map(t=>t.getExportData());}
 syncStore(force=false){if(!this.plugin||this.active||this.pointerHeld||this.rrDrag||this.anchorDrag||this.popup)return;const D=window.DrawingWorkspace,doc=D.snapshot(this.w.symbol);const stamp=JSON.stringify(doc.drawings);if(!force&&this.storeStamp===stamp)return;const incoming=doc.drawings.map(oldToNew).filter(Boolean);const ids=new Set(incoming.map(x=>x.id));for(const t of this.nativeList())if(!ids.has(t.id))this.plugin.removeLineToolsById([t.id]);for(const x of incoming){const existing=this.plugin._tools.get(x.id);if(existing&&this.pointerHeld&&!force){this.storeStamp=null;return;}this.plugin.importLineTools(JSON.stringify([migrateDrawing(x)]));}this.storeStamp=stamp;if(this.anchoredSelected&&!anchorOf(this.plugin._tools.get(this.anchoredSelected))){this.anchoredSelected=null;this.selectionChanged();}this.syncMarket();this.paintAnchoredText();}
 commit(id){if(!id||id===this.active)return;const x=this.plugin?._tools.get(id)?.getExportData();if(!x)return;const D=window.DrawingWorkspace,doc=D.snapshot(this.w.symbol),prior=doc.drawings.find(t=>t.id===id);if(!prior&&Object.hasOwn(doc.tombstones,id)){this.plugin.removeLineToolsById([id]);this.storeStamp=null;this.selectionChanged();this.cb.onResume?.();return;}const legacy=newToOld(x,prior)||D.nativeRecord(x);if(legacy){if(prior){const {id:_,modifiedAt:__,...old}=prior;const {id:___,modifiedAt:____,...newer}=legacy;if(JSON.stringify(old)!==JSON.stringify(newer))D.change(this.w.symbol,id,newer);}else{const added=D.add(this.w.symbol,legacy);this.plugin.removeLineToolsById([id]);this.plugin.importLineTools(JSON.stringify([{...x,id:added.id}]));const t=this.plugin._tools.get(added.id);if(t){const im=this.plugin._interactionManager;im.deselectAllTools();im._selectedTool=t;t.setSelected(true);this.selected=added.id;}}}this.storeStamp=null;this.cb.refreshHeader();}
 getSelectedNative(){if(!this.plugin)return null;const anchored=this.plugin._tools.get(this.anchoredSelected);return anchorOf(anchored)?anchored:[...this.plugin._tools.values()].find(t=>t.id()!==this.active&&t.isSelected());}
 getSelected(){const t=this.getSelectedNative();if(!t)return null;const x=t.getExportData(),old=newToOld(x,window.DrawingWorkspace.snapshot(this.w.symbol).drawings.find(d=>d.id===x.id));return old?{...old,id:x.id}:null;}
 // One shared chart entry point: the price-axis + uses either the crosshair
 // price or the exact selected horizontal drawing price. The existing Worker
 // and alert modal remain the only place where reminders are stored.
 alertSelectedLevel(){const t=this.getSelectedNative();if(!t||!['HorizontalLine','HorizontalRay'].includes(t.toolType))return null;const value=Number(t.points()?.[0]?.price);return Number.isFinite(value)&&value>0?value:null;}
 ensurePriceAlertPlus(){if(this.priceAlertPlus)return this.priceAlertPlus;const b=mk('button','tck-price-alert-plus',this.el);b.type='button';b.textContent='+';b.hidden=true;b.title='依此水平價位建立現價／日 MA3 提醒';b.setAttribute('aria-label','於此價位新增價格或日 MA3 提醒');
  for(const kind of ['pointerdown','mousedown','pointerup','mouseup','dblclick'])b.addEventListener(kind,e=>e.stopPropagation());
  // When moving from the native chart canvas onto the button, the native
  // crosshair receives mouseleave. Restore its last horizontal level while
  // hovering over the action, so the dashed guide and price label stay visible.
  const keepCrosshair=()=>{if(!b.matches(':hover')||b.dataset.mode!=='cursor'||!this.chart||!this.series)return;const price=this.priceAlertPrice,time=this.cursorAlertTime??this.rows.at(-1)?.time;if(good(price)&&time!=null)this.chart.setCrosshairPosition(price,time,this.series);};
  b.addEventListener('pointerenter',()=>requestAnimationFrame(keepCrosshair));
  b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const price=this.priceAlertPrice;if(!Number.isFinite(price)||price<=0)return;document.dispatchEvent(new CustomEvent('liq-radar-chart-alert-request',{detail:{symbol:this.w.symbol,price,origin:b.dataset.mode,windowId:this.w.id}}));});this.priceAlertPlus=b;return b;}
 showPriceAlertPlus(price,y,mode){if(!this.chart||!this.series||this.active||!Number.isFinite(price)||price<=0||!Number.isFinite(y)){this.hidePriceAlertPlus();return;}const height=this.chart.panes()[0].getHeight();if(y<10||y>height-10){this.hidePriceAlertPlus();return;}const b=this.ensurePriceAlertPlus(),paneWidth=this.chart.timeScale().width(),digits=Number.isInteger(this.dp)?Math.min(15,Math.max(0,this.dp)):2;this.priceAlertPrice=mode==='cursor'?Number(price.toFixed(digits)):price;b.dataset.mode=mode;b.dataset.price=String(Number(this.priceAlertPrice.toPrecision(12)));/* Place INSIDE the candle plot, not in the price-axis hover-loss zone. */place(b,Math.max(0,paneWidth-16),y,undefined,'translateY(-50%)');b.hidden=false;}
 hidePriceAlertPlus(){if(this.priceAlertPlus)this.priceAlertPlus.hidden=true;}
 updateSelectedPriceAlert(){const level=this.alertSelectedLevel();if(level!==null&&this.series){const y=this.series.priceToCoordinate(level);this.showPriceAlertPlus(level,y,'line');return true;}if(this.cursorAlertPoint){const {price,y}=this.cursorAlertPoint;this.showPriceAlertPlus(price,y,'cursor');}else this.hidePriceAlertPlus();return false;}
 // Native chart crosshair events can be delayed/empty near the price axis or overlays.
 // Track the mouse in plot CSS pixels directly so the + always shares its Y.
 updatePriceAlertPointer(e){
  if(!this.chart||!this.series||e.pointerType&&e.pointerType!=='mouse'&&e.pointerType!=='pen')return;
  const onPlus=!!e.target.closest?.('.tck-price-alert-plus');
  // Follow continuously even inside the invisible hit area. Only hold a button
  // still during a physical press, rather than freezing as the mouse approaches.
  if(onPlus&&(e.buttons&1))return;
  if(this.alertSelectedLevel()!==null){this.updateSelectedPriceAlert();return;}
  const r=this.host.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  const pane=this.chart.timeScale().width(),height=this.chart.panes()[0].getHeight();
  if(this.active||x<0||(x>pane&&!onPlus)||y<10||y>height-10){this.cursorAlertPoint=null;this.hidePriceAlertPlus();return;}
  const price=this.series.coordinateToPrice(y);
  if(!Number.isFinite(price)||price<=0){this.cursorAlertPoint=null;this.hidePriceAlertPlus();return;}
  this.cursorAlertPoint={price,y};
  this.showPriceAlertPlus(price,y,'cursor');
  // The native canvas stops receiving hover events under the action button.
  // Keep the native guide in sync with the same pointer-driven price.
  if(onPlus){const time=this.cursorAlertTime??this.rows.at(-1)?.time;if(time!=null)this.chart.setCrosshairPosition(price,time,this.series);}
 }

 selectionChanged(){this.w.tckTextEdit.hidden=this.getSelectedNative()?.toolType!=='Text';this.cb.refreshHeader();this.paintAnchoredText();this.updateSelectedPriceAlert();}
 getOrderMode(){const checkbox=this.w.el.querySelector('[data-order-default="position"]');return checkbox?checkbox.checked:this.cb.getDefaultLimit('long')!==false;}
 setTool(key){if(key==='select'){this.cancel(false);return;}if(!this.plugin||!TYPES[key])return;this.cancel(false);if(this.anchoredSelected){this.anchoredSelected=null;this.selectionChanged();}const type=TYPES[key],opts=drawingOptions(type,this.cfg);if(type==='LongShortPosition')opts.radar={...opts.radar,...this.cb.getDefaultRisk(),limitEnabled:this.getOrderMode()};const id=this.plugin.addLineTool(type,[],opts);if(id){this.active=id;this.paintLabels();}}
 cancel(notify=true){if(this.active){const id=this.active;this.active=null;this.plugin?.removeLineToolsById([id]);this.cb.onResume?.();}if(notify)this.cb.setTool('select');}
 reset(){this.cancel();this.unmount();}
 deleteSelected(){const t=this.getSelectedNative();if(!t)return;const id=t.id();window.DrawingWorkspace.remove(this.w.symbol,id);this.plugin.removeLineToolsById([id]);this.anchoredSelected=null;this.selectionChanged();}
 clear(){this.cancel();for(const x of [...window.DrawingWorkspace.snapshot(this.w.symbol).drawings])window.DrawingWorkspace.remove(this.w.symbol,x.id);this.plugin?.removeAllLineTools();this.anchoredSelected=null;this.selectionChanged();}
 updatePosition(id,o){const t=this.plugin?._tools.get(id);if(!t)return;const p=t.points().map(x=>({...x}));p[0].price=o.limitEnabled?o.entry:this.live;p[1].price=o.stop;p[2].price=o.target;updateTool(t,p,{radar:{limitEnabled:o.limitEnabled,riskAmount1:o.riskAmount1,riskAmount2:o.riskAmount2,side:o.type==='long-position'?'long':'short'}});this.commit(id);}
 refreshColors(){for(const b of this.w.el.querySelectorAll('[data-color-for]'))b.style.color=b.dataset.colorFor==='Rectangle'?this.cfg.rectangleColor:this.cfg.horizontalColor;}
 closePopup(){const had=!!this.popup;this.popup?.remove();this.popup=null;if(had&&this.chart)this.cb.onResume?.();}
 palette(anchor,type){this.closePopup();const pop=this.popup=mk('div','tck-palette',this.w.el);for(const [name,color] of PALETTE){const b=mk('button','tck-swatch',pop);b.title=name;b.style.background=color;b.onclick=()=>{const k=type==='Rectangle'?'rectangleColor':'horizontalColor';this.cfg[k]=color;write('SStateLiquidityRadar.tck.colors',{rectangleColor:this.cfg.rectangleColor,horizontalColor:this.cfg.horizontalColor});const t=this.getSelectedNative();if(t?.toolType===type){t.applyOptions(type==='Rectangle'?{rectangle:{border:{color}}}:{line:{color}});this.commit(t.id());}this.refreshColors();this.closePopup();};}const a=anchor.getBoundingClientRect(),w=this.w.el.getBoundingClientRect();pop.style.left=Math.max(0,Math.min(a.left-w.left,w.width-pop.offsetWidth-6))+'px';pop.style.top=Math.min(a.bottom-w.top+3,w.height-pop.offsetHeight-6)+'px';}
 editText(){const t=this.getSelectedNative();if(t?.toolType!=='Text')return;this.closePopup();const pop=this.popup=mk('div','tck-text-pop',this.w.el);const text=t.options().text;mk('strong','',pop).textContent='文字設定';const modeLabel=mk('label','tck-text-mode',pop);modeLabel.append('文字定位方式');const mode=mk('select','',modeLabel);mode.dataset.textPosition='';for(const [value,label] of [['normal','一般文字（跟隨圖表）'],['anchored','錨定文字（固定視窗座標）']]){const option=mk('option','',mode);option.value=value;option.textContent=label;}mode.value=anchorOf(t)?'anchored':'normal';const input=mk('textarea','',pop);input.value=text.value;const size=mk('input','',pop);size.type='number';size.min=8;size.max=72;size.value=text.font.size;let color=text.font.color;const align=mk('div','tck-text-align',pop);let alignment=['left','center','right'].includes(text.alignment)?text.alignment:'left';for(const [value,label] of [['left','靠左'],['center','置中'],['right','靠右']]){const b=mk('button','',align);b.type='button';b.textContent=label;b.dataset.align=value;b.classList.toggle('active',value===alignment);b.onclick=()=>{alignment=value;for(const item of align.children)item.classList.toggle('active',item===b);};}const colors=mk('div','tck-palette-inline',pop);for(const [name,c] of PALETTE){const b=mk('button','tck-swatch',colors);b.title=name;b.style.background=c;b.onclick=()=>{color=c;for(const v of colors.children)v.classList.toggle('active',v===b);};}const save=mk('button','',pop);save.textContent='儲存';save.onclick=()=>{const id=t.id(),prior=anchorOf(t),node=this.anchorNodes.get(id);let anchor={mode:'normal',x:0,y:0},point=null;
   if(mode.value==='anchored'){if(prior)anchor={...prior};else{const p=t.pointToScreenPoint(t.points()[0]);anchor={mode:'anchored',x:clampPixel(p?.x??16,this.chart.timeScale().width()-1),y:clampPixel(p?.y??16,this.chart.panes()[0].getHeight()-1)};}}
   else if(prior){const x=node?parseFloat(node.style.left):prior.x,y=node?parseFloat(node.style.top):prior.y;point=this.plugin.getLogicalPoint(x,y);if(!point||!good(point.price)||!Number.isFinite(point.timestamp)||point.timestamp<=0){mode.setCustomValidity('目前位置無法對應圖表，請移動文字後再切換。');mode.reportValidity();return;}}
   if(point)t.setPoints([point]);t.applyOptions({radarTextAnchor:anchor,visible:anchor.mode!=='anchored',text:{value:input.value,alignment,box:{alignment:{horizontal:alignment}},font:{size:Math.max(8,Math.min(72,Number(size.value)||12)),color}},showPriceAxisLabels:false,showTimeAxisLabels:false});
   if(anchor.mode==='anchored'){this.selectAnchored(id);}else{this.anchoredSelected=null;const im=this.plugin._interactionManager;im.deselectAllTools();im._selectedTool=t;t.setSelected(true);}this.commit(id);this.closePopup();this.selectionChanged();};const cancel=mk('button','',pop);cancel.textContent='取消';cancel.onclick=()=>this.closePopup();}
 selectAnchored(id){if(!anchorOf(this.plugin?._tools.get(id)))return;this.plugin._interactionManager.deselectAllTools();this.anchoredSelected=id;this.selectionChanged();}
 bindAnchoredText(node,id){
  const stop=e=>e.stopPropagation();for(const event of ['mousedown','click'])node.addEventListener(event,stop);
  node.addEventListener('dblclick',e=>{e.preventDefault();stop(e);this.selectAnchored(id);this.editText();});
  node.addEventListener('pointerdown',e=>{const t=this.plugin?._tools.get(id);if(e.button!==0||this.active||this.anchorDrag||!anchorOf(t)||t.options().editable===false)return;e.preventDefault();stop(e);this.selectAnchored(id);this.anchorDrag={id,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:parseFloat(node.style.left),y:parseFloat(node.style.top),moved:false};node.setPointerCapture(e.pointerId);});
  node.addEventListener('pointermove',e=>{const d=this.anchorDrag;if(!d||d.id!==id||d.pointer!==e.pointerId)return;stop(e);const dx=e.clientX-d.startX,dy=e.clientY-d.startY;if(!d.moved&&Math.hypot(dx,dy)<3)return;d.moved=true;d.nextX=clampPixel(d.x+dx,this.anchorLayer.clientWidth-node.offsetWidth);d.nextY=clampPixel(d.y+dy,this.anchorLayer.clientHeight-node.offsetHeight);this.paintAnchoredText();});
  const finish=e=>{const d=this.anchorDrag;if(!d||d.id!==id||d.pointer!==e.pointerId)return;stop(e);this.anchorDrag=null;const t=this.plugin?._tools.get(id);if(d.moved&&anchorOf(t)){t.applyOptions({radarTextAnchor:{mode:'anchored',x:d.nextX,y:d.nextY}});this.commit(id);}this.paintAnchoredText();this.cb.onResume?.();};
  for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,finish);
 }
 paintAnchoredText(){if(!this.anchorLayer||!this.plugin||!this.chart)return;const width=this.chart.timeScale().width(),height=this.chart.panes()[0].getHeight();this.anchorLayer.style.width=width+'px';this.anchorLayer.style.height=height+'px';const alive=new Set();
  for(const t of this.plugin._tools.values()){const a=anchorOf(t);if(!a)continue;const id=t.id();alive.add(id);let node=this.anchorNodes.get(id);if(!node){node=mk('div','tck-anchored-text',this.anchorLayer);node.dataset.drawingId=id;node.tabIndex=0;node.setAttribute('role','button');this.bindAnchoredText(node,id);this.anchorNodes.set(id,node);}const text=t.options().text,font=text.font,style=node.style;const value=String(text.value??'');if(node.textContent!==value)node.textContent=value;node.setAttribute('aria-label','錨定文字：'+value);node.classList.toggle('is-selected',this.anchoredSelected===id);style.pointerEvents=this.active?'none':'';style.color=font.color;style.fontSize=font.size+'px';style.fontFamily=font.family||'sans-serif';style.fontWeight=font.bold?'bold':'normal';style.fontStyle=font.italic?'italic':'normal';style.textAlign=text.alignment||'left';style.maxWidth=Math.max(1,width)+'px';style.maxHeight=Math.max(1,height)+'px';const d=this.anchorDrag?.id===id&&this.anchorDrag.moved?this.anchorDrag:null;style.left=clampPixel(d?d.nextX:a.x,width-node.offsetWidth)+'px';style.top=clampPixel(d?d.nextY:a.y,height-node.offsetHeight)+'px';}
  for(const [id,node] of this.anchorNodes)if(!alive.has(id)){node.remove();this.anchorNodes.delete(id);}
 }
 bindRRHandle(handle,id,kind){
  const stop=e=>{e.preventDefault();e.stopPropagation();};
  // Never suppress mouseup: the native engine listens on window, and it must
  // receive releases from gestures that began on its canvas before an overlay appeared.
  for(const name of ['mousedown','click','dblclick'])handle.addEventListener(name,stop);
  handle.addEventListener('pointerdown',e=>{if(e.button!==0||this.active||this.rrDrag)return;const t=this.plugin?._tools.get(id);if(!t?.options().editable||t.points().length!==3)return;if(kind==='entry'&&t.options().radar?.limitEnabled===false)return;stop(e);
   const im=this.plugin._interactionManager;if(im._draggedTool)im._resetEditingGestureStateOnly();
   if(!t.isSelected()){im.deselectAllTools();im._selectedTool=t;t.setSelected(true);this.plugin.fireSingleClickEvent(t,'selected');}
   const points=t.points().map(p=>({...p})),a=t.pointToScreenPoint(points[0]),b=t.pointToScreenPoint(points[1]),rect=this.host.getBoundingClientRect();
   if(!a||!b)return;const anchorX=kind==='width'?Math.min(a.x,b.x):Math.max(a.x,b.x);
   this.rrDrag={id,kind,pointer:e.pointerId,points,handle,startX:e.clientX,startY:e.clientY,offsetX:e.clientX-rect.left-anchorX,offsetY:e.clientY-rect.top-a.y,moved:false,changed:false};this.pointerHeld=true;this.panStart=null;handle.setPointerCapture(e.pointerId);this.paintLabels();});
  handle.addEventListener('pointermove',e=>{const d=this.rrDrag;if(!d||d.pointer!==e.pointerId||d.id!==id)return;stop(e);const t=this.plugin?._tools.get(id);if(!t)return;if(e.pointerType==='mouse'&&(e.buttons&1)===0){this.finishRRDrag(e);return;}
   if(!d.moved){if(Math.abs(kind==='width'?e.clientX-d.startX:e.clientY-d.startY)<3)return;d.moved=true;}
   const rect=this.host.getBoundingClientRect(),x=e.clientX-rect.left-(kind==='width'?d.offsetX:0),y=e.clientY-rect.top-(kind==='entry'?d.offsetY:0),p=d.points.map(v=>({...v}));const left=p[0].timestamp<=p[1].timestamp?0:1,right=left===0?1:0;
   if(kind==='width'){
    // The original right boundary stays fixed throughout this gesture. Keep the
    // entry/stop/target prices intact; only canonicalize their time coordinates.
    const entryY=this.series.priceToCoordinate(p[0].price);
    const point=entryY==null?null:this.plugin.getLogicalPoint(x,entryY);
    if(!point||!Number.isFinite(point.timestamp))return;
    const fixed=p[right].timestamp,step=stepMs(this.w.timeframe)/1000;
    if(point.timestamp!==fixed)d.movingRight=point.timestamp>fixed;
    const time=d.movingRight?Math.max(point.timestamp,fixed+step):Math.min(point.timestamp,fixed-step);
    p[0].timestamp=Math.min(fixed,time);p[1].timestamp=p[2].timestamp=Math.max(fixed,time);
   }
   else{let price=this.series.coordinateToPrice(y);if(e.ctrlKey){const snapped=this.plugin._interactionManager._getSnappedY(x,y);if(good(snapped.price))price=snapped.price;}if(!good(price))return;const tick=this.series.options().priceFormat.minMove||.01,lo=Math.min(p[1].price,p[2].price)+tick,hi=Math.max(p[1].price,p[2].price)-tick;if(lo>hi)return;p[0].price=Math.max(lo,Math.min(hi,Math.round(price/tick)*tick));}
   if(p.some((v,i)=>v.timestamp!==t.points()[i].timestamp||v.price!==t.points()[i].price)){d.changed=true;updateTool(t,p,{});this.plugin.requestUpdate();this.cb.refreshHeader();}
   if(kind==='entry'){
    // Keep the existing chart crosshair aligned with the candle under the pointer
    // and the actual (snapped/clamped) entry price, without altering time anchors.
    const ts=this.chart.timeScale(),logical=ts.coordinateToLogical(x);
    const row=logical==null?null:this.rows[Math.max(0,Math.min(this.rows.length-1,Math.round(logical)))];
    if(row){
     // The selected position already displays its white entry badge on the axis.
     // Avoid a second overlapping crosshair price badge at exactly the same Y.
     if(d.guideLabelVisible===undefined){d.guideLabelVisible=this.chart.options().crosshair.horzLine.labelVisible;this.chart.applyOptions({crosshair:{horzLine:{labelVisible:false}}});}
     this.plugin.setCrossHairXY(x,y,true,row.time,p[0].price);this.inspectionActive=true;this.inspectionTime=row.time;this.refreshOHLC();
    }
   }
   this.paintLabels();});
  handle.addEventListener('lostpointercapture',e=>{if(this.rrDrag?.handle===handle&&this.rrDrag.pointer===e.pointerId)this.finishRRDrag(e);});
 }
 finishRRDrag(e){const d=this.rrDrag;if(!d)return;if(e?.type!=='blur'&&e?.pointerId!==d.pointer)return;
  // Clear ownership BEFORE releasing capture; lostpointercapture can fire again.
  this.rrDrag=null;this.pointerHeld=false;this.panStart=null;
  try{if(d.handle.hasPointerCapture(d.pointer))d.handle.releasePointerCapture(d.pointer);}catch(_){}
  if(d.kind==='entry'){this.plugin?.clearCrossHair();this.inspectionActive=false;this.inspectionTime=null;this.refreshOHLC();if(d.guideLabelVisible!==undefined)this.chart?.applyOptions({crosshair:{horzLine:{labelVisible:d.guideLabelVisible}}});}
  if(d.changed)this.commit(d.id);if(this.chart){this.paintLabels();this.cb.onView();this.cb.onResume?.();}
 }
 paintLabels(){if(!this.plugin||!this.layer)return;const alive=new Set(),rects=new Set(),paneW=this.chart.timeScale().width();const axisWidth=this.chart.priceScale('right').width();if(this.toolbarAxisWidth!==axisWidth||this.toolbarPaneWidth!==paneW){this.toolbarAxisWidth=axisWidth;this.toolbarPaneWidth=paneW;this.w.applyToolbarPos?.();}this.layer.style.width=paneW+'px';if(this.analogZone){const last=this.rows.at(-1),xx=last?this.chart.timeScale().timeToCoordinate(last.time):null;if(xx!==null){const pos=Math.max(0,Math.min(paneW,xx+(this.chart.timeScale().options().barSpacing||10)/2));this.analogZone.style.left=pos+'px';this.analogZone.style.width=Math.max(0,paneW-pos)+'px';this.analogZone.hidden=false;}else this.analogZone.hidden=true;}this.paintLiveBeacon(paneW);if(!this.haGuide){this.haGuide=mk('div','tck-ha-guide',this.layer);this.haDot=mk('span','tck-ha-dot',this.haGuide);}const h=this.rows.find(r=>r.ha?.date===this.opts.selectedTimestamp),hx=h?this.chart.timeScale().timeToCoordinate(h.time):null,hy=h?this.series.priceToCoordinate(h.ha.price):null;this.haGuide.hidden=!this.opts.showHA||!h||h.ha.color==='gray'||hx==null||hy==null||hx>=paneW; if(!this.haGuide.hidden){this.haGuide.style.color=h.ha.color==='yellow'?'#ffe448':'#bda0e8';place(this.haGuide,Math.max(0,hx),hy);this.haGuide.style.width=Math.max(0,paneW-Math.max(0,hx))+'px';this.haDot.hidden=hx<0;}for(const t of this.plugin._tools.values()){const p=t.points();if(!t.options().visible||p.length<2)continue;const a=t.pointToScreenPoint(p[0]),b=t.pointToScreenPoint(p[1]);if(!a||!b)continue;const id=t.id(),l=Math.min(a.x,b.x),r=Math.max(a.x,b.x);if(t.toolType==='Rectangle'){let n=this.rectNodes.get(id);if(!n){n=mk('div','tck-rect-middle',this.layer);this.rectNodes.set(id,n);}rects.add(id);const yy=this.series.priceToCoordinate(Math.sqrt(p[0].price*p[1].price));n.hidden=yy===null||r<0||l>paneW;place(n,Math.max(0,l),yy);n.style.width=Math.max(0,Math.min(paneW,r)-Math.max(0,l))+'px';n.style.borderColor=t.options().rectangle.border.color;continue;}if(t.toolType!=='LongShortPosition'||p.length<3)continue;const d=t.pointToScreenPoint(p[2]);if(!d)continue;alive.add(id);let n=this.rrNodes.get(id);if(!n){const wrap=mk('div','tck-rr-wrap',this.layer);n={wrap,line:mk('div','tck-rr-line',wrap),risk:mk('div','tck-rr-label',wrap),reward:mk('div','tck-rr-label',wrap),entry:mk('div','tck-rr-label',wrap),rr:mk('div','tck-rr-label',wrap),toggle:mk('label','tck-rr-toggle',wrap),widthHandle:mk('div','tck-rr-handle tck-rr-width',wrap),entryHandle:mk('div','tck-rr-handle tck-rr-entry',wrap)};n.widthHandle.title='僅調整寬度';n.entryHandle.title='僅調整進場價｜CTRL 吸附';this.bindRRHandle(n.widthHandle,id,'width');this.bindRRHandle(n.entryHandle,id,'entry');n.rr.classList.add('tck-rr-width-label');n.rr.style.cursor='ew-resize';n.rr.style.touchAction='none';this.bindRRHandle(n.rr,id,'width');n.cb=mk('input','',n.toggle);n.cb.type='checkbox';n.toggle.append('掛單');for(const evt of ['pointerdown','mousedown','pointerup','click','dblclick'])n.toggle.addEventListener(evt,e=>e.stopPropagation());n.cb.onchange=()=>{const tool=this.plugin?._tools.get(id);if(!tool)return;const o=radarObj(tool);this.updatePosition(id,{...o,limitEnabled:n.cb.checked,entry:n.cb.checked?this.live:o.entry});};this.rrNodes.set(id,n);}const o=radarObj(t),cc=window.DrawingWorkspace.calcPosition(id===this.active?{...o,limitEnabled:true}:o,this.live),mid=(l+r)/2; n.wrap.hidden=r<0||l>paneW;place(n.line,l,a.y);n.line.style.width=Math.max(1,r-l)+'px';place(n.entry,r+6,a.y,this.formatPrice(o.entry),'translateY(-50%)');place(n.rr,l-6,a.y,cc?'RR '+cc.rr.toFixed(2):'RR —','translate(-100%,-50%)');const pct=v=>(Math.abs(v-o.entry)/o.entry*100).toFixed(2)+'%';place(n.risk,mid,b.y+(b.y>=a.y?5:-5),'止損 '+this.formatPrice(o.stop)+' (-'+pct(o.stop)+')',b.y>=a.y?'translateX(-50%)':'translate(-50%,-100%)');n.risk.style.color='#f17b89';place(n.reward,mid,d.y+(d.y<=a.y?-5:5),'止盈 '+this.formatPrice(o.target)+' (+'+pct(o.target)+')',d.y<=a.y?'translate(-50%,-100%)':'translateX(-50%)');n.reward.style.color='#28d59d';place(n.toggle,l+3,a.y+5);n.cb.checked=!!o.limitEnabled;n.toggle.hidden=id===this.active;const selected=t.isSelected()&&id!==this.active,ready=!this.active&&t.options().editable;
   // Hit zones are available BEFORE selection; keep the old visual appearance.
   // Otherwise the first click hits the native vertical anchor and may be released
   // on a newly appeared DOM handle, leaving the native gesture active.
   n.widthHandle.hidden=!ready;n.entryHandle.hidden=!ready||!o.limitEnabled;n.widthHandle.style.opacity=selected?'1':'0';n.entryHandle.style.opacity=selected?'1':'0';n.rr.style.pointerEvents=ready?'auto':'none';const crossed=this.rrDrag?.id===id&&this.rrDrag.kind==='width'&&this.rrDrag.movingRight;place(n.widthHandle,crossed?r:l,a.y,undefined,'translate(-50%,-50%)');place(n.entryHandle,crossed?l:r,a.y,undefined,'translate(-50%,-50%)');}for(const [id,n] of this.rrNodes)if(!alive.has(id)){n.wrap.remove();this.rrNodes.delete(id);}for(const [id,n] of this.rectNodes)if(!rects.has(id)){n.remove();this.rectNodes.delete(id);}}
 unmount(){this.clearAnalog(false);this.anchorDrag=null;this.anchoredSelected=null;this.anchorNodes.clear();this.anchorLayer=null;this.ohlcReady=false;this.ohlcRow=null;this.inspectionActive=false;this.inspectionTime=null;this.rrDrag=null;this.pointerHeld=false;this.panStart=null;this.w.isPanning=false;this.cancel(false);this.closePopup();clearTimeout(this.viewTimer);cancelAnimationFrame(this.frame);this.plugin?.destroy();this.plugin=null;this.chart?.remove();this.chart=null;this.series=null;this.lines={};this.rrNodes.clear();this.rectNodes.clear();this.priceAlertPlus=null;this.priceAlertPrice=null;this.cursorAlertPoint=null;this.cursorAlertTime=null;this.haGuide=null;this.haDot=null;this.beacon=null;this.el.classList.remove('dw-is-panning');this.el.replaceChildren();this.el.__liqProjection=null;this.identity=null;this.w.tckTextEdit.hidden=true;}
 dispose(){this.unmount();this.abort.abort();}
}
window.RadarTradingChartKit={attach:(w,cb)=>new Controller(w,cb)};
})();
