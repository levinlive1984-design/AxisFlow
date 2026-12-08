/* Daily MA3 structure: position, crossing, and independent MA3 direction. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AxisFlowMA3=api;})(globalThis,function(){'use strict';
 const DAY=86400000,KEY='AxisFlow.ma3.friction.v1';
 const colors={'cross-up':'#92d050','above-far':'#00b050','above-near':'#e2efda','cross-down':'#ff3333','below-far':'#c00000','below-near':'#fce4d6',contact:'#a0adb9',missing:'#526578'};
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
 return {points,classify,clampWidth,getWidth:()=>width,setWidth,KEY};
});
