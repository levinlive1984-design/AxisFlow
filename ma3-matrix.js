/* Daily MA3 structure: position, crossing, and independent MA3 direction. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.AxisFlowMA3=api;})(globalThis,function(){'use strict';
 const DAY=86400000,KEY='AxisFlow.ma3.friction.v1';
 const colors={'cross-up':'#ffd400','above-far':'#00e676','above-near':'#c8efc8','cross-down':'#b06cff','below-far':'#ff3030','below-near':'#ffc8de',contact:'#a0adb9',missing:'#526578'};
 const clampWidth=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?5:Math.max(5,Math.min(20,Math.round(Number(v))));
 function getWidth(){try{return clampWidth(localStorage.getItem(KEY));}catch{return 5;}}
 let width=getWidth();
 function setWidth(v){width=clampWidth(v);try{localStorage.setItem(KEY,String(width));}catch{}return width;}
 const sign=(a,b)=>Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:a>b?1:-1;
 function points(days,engine,today=Math.floor(Date.now()/DAY)*DAY){
   if(!Array.isArray(days)||days.length<22||days.at(-1)?.t!==today)return null;
   const sample=days.slice(-22);
   if(sample.some((d,i)=>!Number.isFinite(d.c)||d.c<=0||!Number.isFinite(d.t)||(i>0&&d.t-sample[i-1].t!==DAY)))return null;
   const bb=engine.rollingBollinger(sample.map(d=>({time:d.t,open:d.o,high:d.h,low:d.l,close:d.c,volume:d.v||0})));
   if(bb.length!==22)return null;
   return [19,20,21].map(i=>({ma:(sample[i].c+sample[i-1].c+sample[i-2].c)/3,mid:bb[i].mid,half:bb[i].upper-bb[i].mid}));
 }
 const valid=p=>p&&[p.ma,p.mid,p.half].every(Number.isFinite)&&p.ma>0&&p.mid>0&&p.half>=0;
 const descriptions={
  'cross-up':['剛上穿','日 MA3 由日中軌下方或交界穿至上方。','多方初動候選；仍需中軌及平均K確認。'],
  'cross-down':['剛跌破','日 MA3 由日中軌上方或交界穿至下方。','偏空警訊。'],
  'above-up':['站上延續','MA3 在中軌上方、今日繼續上升。','多方延續，注意追價風險。'],
  'above-down':['高位轉弱','MA3 在中軌上方、今日向下。','留意修正，不是新的起漲訊號。'],
  'below-up':['下方回升中','MA3 在中軌下方、今日上升。','仍在回升，尚未確認突破。'],
  'below-down':['下方深處','MA3 在中軌下方、今日下降。','偏空，等待結構改善。'],
  'floor-test':['地板測試中','MA3 在中軌上方摩擦區並向下。','可能失守，先觀察。'],
  'floor-rebound':['地板回踩轉強','MA3 昨日位於上方摩擦區且先前下降，今日重新上升。','高RR做多候選，需確認實際進場、止損與目標。'],
  'floor-up':['地板附近上升','MA3 在中軌上方摩擦區並上升，尚無昨日回踩轉向證據。','觀察，不直接標記回踩成功。'],
  'ceiling-test':['天花板測試中','MA3 在中軌下方摩擦區並上升。','高RR做多觀察候選，尚未突破。'],
  'ceiling-reject':['天花板突破受阻','MA3 接近中軌後由上升轉為下降，仍在下方摩擦區。','留意反彈失敗。'],
  'ceiling-down':['天花板附近下降','MA3 在中軌下方摩擦區並下降，未確認反彈轉折。','觀察偏弱。'],
  'flat':['MA3 持平','今日 MA3 與昨日相等。','等待方向。'],
  'contact':['中軌接觸','MA3 與日中軌相等。','尚未明確穿越，等待方向確認。'],
  'missing':['等待日線','日線不足、日期不連續或今日資料尚未取得。','不產生交易訊號。']
 };
 function classify(pts,pct=width){pct=clampWidth(pct);const make=(kind,pattern,direction,side,extra={})=>({kind,pattern,direction,side,color:colors[kind],name:descriptions[pattern][0],description:descriptions[pattern][1],interpretation:descriptions[pattern][2],candidate:['floor-rebound','ceiling-test','cross-up'].includes(pattern)&&direction==='up',...extra});
   if(!Array.isArray(pts)||pts.length!==3||!pts.every(valid))return make('missing','missing','none',0);
   const [old,prev,cur]=pts,side=sign(cur.ma,cur.mid),prevSide=sign(prev.ma,prev.mid),oldSide=sign(old.ma,old.mid),lastSide=prevSide||oldSide,delta=sign(cur.ma,prev.ma),priorDelta=sign(prev.ma,old.ma),direction=delta>0?'up':delta<0?'down':'flat';
   const near=p=>Math.abs(p.ma-p.mid)<=p.half*pct/100+16*Number.EPSILON*Math.max(p.ma,p.mid);
   const friction=near(cur),rebound=side>0&&lastSide>0&&near(prev)&&priorDelta<0&&delta>0;
   const extra={ma:cur.ma,mid:cur.mid,half:cur.half,relative:cur.half>0?(cur.ma-cur.mid)/cur.half:null,width:pct};
   if(side===0)return make('contact','contact',direction,0,extra);
   if(side>0&&lastSide<0)return make('cross-up','cross-up',direction,1,extra);
   if(side<0&&lastSide>0)return make('cross-down','cross-down',direction,-1,extra);
   const kind=side>0?(friction||rebound?'above-near':'above-far'):(friction?'below-near':'below-far');
   let pattern=delta===0?'flat':kind==='above-near'?(rebound?'floor-rebound':delta<0?'floor-test':'floor-up'):kind==='below-near'?(delta>0?'ceiling-test':priorDelta>0?'ceiling-reject':'ceiling-down'):side>0?(delta>0?'above-up':'above-down'):(delta>0?'below-up':'below-down');
   return make(kind,pattern,direction,side,extra);
 }
 // The visual matrix is independent of the historical MA3/BB strategy.
 // Match chart4h.js: SMA of the last three actual daily closes, including today.
 // Four actual candles are needed to compare today's MA3 with its previous value.
 function priceBasis(days,today=Math.floor(Date.now()/DAY)*DAY){
   if(!Array.isArray(days)||days.length<4||days.at(-1)?.t!==today)return null;
   const tail=days.slice(-4);
   if(tail.some((d,i)=>!Number.isFinite(d.t)||!Number.isFinite(d.c)||d.c<=0||(i&&d.t<=tail[i-1].t)))return null;
   const [a,b,c]=tail;return {day:today,prev2:b.c,prev1:c.c,previousMA:(a.c+b.c+c.c)/3};
 }
 function classifyPrice(basis,price){
   const missing={mode:'price',kind:'missing',pattern:'missing',direction:'none',side:0,color:colors.missing,name:'等待資料',description:'現價或日 MA3 資料不足。',interpretation:'暫不判斷方向。'};
   if(!basis||![basis.prev2,basis.prev1,basis.previousMA,price].every(v=>Number.isFinite(v)&&v>0))return missing;
   const ma=(basis.prev2+basis.prev1+price)/3,previousMA=basis.previousMA;
   const side=sign(price,ma),delta=sign(ma,previousMA),direction=delta>0?'up':delta<0?'down':'flat';
   const name=side===0?'等待方向':side>0?(delta>0?'上漲趨勢':delta<0?'有跌破可能':'等待方向'):(delta>0?'有突破可能':delta<0?'下跌趨勢':'等待方向');
   const meaning=side===0?'等待方向：現價與 MA3 接觸，尚未明確站上或跌破。':side>0?(delta>0?'上漲趨勢，多方較強。':delta<0?'有跌破可能，留意 MA3 支撐。':'等待方向，現價仍在 MA3 上方。'):(delta>0?'有突破可能，留意是否站回 MA3。':delta<0?'下跌趨勢，空方較強。':'等待方向，現價仍在 MA3 下方。');
   const kind=side===0?'contact':(side>0?'above-':'below-')+direction;
   const gapPct=ma>0?(price/ma-1)*100:null;
   return {mode:'price',kind,pattern:kind,direction,side,color:side>0?'#92d050':side<0?'#ff0000':colors.contact,name,description:'現價：'+(side>0?'高於 MA3':side<0?'低於 MA3':'等於 MA3'),interpretation:'解讀：'+meaning,price,ma,previousMA,gapPct};
 }
 return {points,classify,priceBasis,classifyPrice,clampWidth,getWidth:()=>width,setWidth,KEY};
});
