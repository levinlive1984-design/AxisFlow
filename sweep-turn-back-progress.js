/* 掃轉回判定。純計算，不抓資料。K 線格式 {open,high,low,close}，由舊到新，最後一根可以是未收盤。
   規則說明見同資料夾的「規則說明.md」。只看做多。 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.SweepTurnBack=api;})(globalThis,function(){'use strict';
 const DEFAULTS={look:13,window:26,mid:20,align:.002,touch:.01,useMid:false,view:26,back:26};
 const median=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1];};
 const red=b=>b.close<b.open,green=b=>b.close>b.open;
 const aligned=(a,b,o)=>typeof o.align==='function'?o.align(a,b):Math.abs(b-a)<=a*o.align;
 // 誤差跟著這檔近 13 根平常的高低幅度走，用百分比算，剛崩跌過的也不會失真。
 const swing=(B,look)=>median(B.slice(-look).map(b=>(b.high-b.low)/b.close));
 // 圖上看得到的高低範圍（近 13 根最高到最低）
 const height=(B,look)=>{const v=B.slice(-look);return Math.max(...v.map(b=>b.high))-Math.min(...v.map(b=>b.low));};
 // 底齊：紅K收盤和下一根綠K開盤對齊
 const isBottom=(B,i,o)=>i+1<B.length&&red(B[i])&&green(B[i+1])&&aligned(B[i].close,B[i+1].open,o);
 // 頂齊：綠K收盤和下一根紅K開盤對齊
 const isTop=(B,i,o)=>i+1<B.length&&green(B[i])&&red(B[i+1])&&aligned(B[i].close,B[i+1].open,o);
 // 掃：影線低於底齊那兩根的低點，或收盤明顯跌到底齊下方（超過 near），第一次發生的那根；沒有回傳 -1
 function firstSweep(B,i,near=0){const floor=Math.min(B[i].low,B[i+1].low);for(let k=i+2;k<B.length;k++)if(B[k].low<floor||B[k].close<B[i].close-near)return k;return -1;}
 // 掃的那一根：這一組裡最低價的一根
 const isLowerSweep=(B,k,s)=>B[k].low<B[s].low;
 // 這次要站上的頂齊
 function topFor(B,i,s,o,from){
  const L=B[i].close,open=k=>isTop(B,k,o)&&B[k].close>L&&!B.slice(k+1,s).some(b=>b.close>B[k].close);let t=-1;
  for(let k=i+1;k+1<=s;k++)if(open(k)&&(t<0||B[k].close<B[t].close))t=k;
  // 底齊之後做過的頂齊在掃之前都站上過了，就用底齊到掃之間最高的收盤。
  if(t<0&&B.slice(i+1,s-1).some((b,j)=>isTop(B,i+1+j,o)&&b.close>L)){for(let k=i+1;k<s;k++)if(t<0||B[k].close>=B[t].close)t=k;return t;}
  if(t<0)for(let k=i-1;k>=from;k--)if(open(k))return k;
  return t;}
 // 轉：綠K實體碰到頂齊就算，只有上影線碰到不算。
 // 圖上看起來貼著線就是碰到：差距在圖高的 1% 以內（約一條線的粗細）；底齊到頂齊很薄時，最多差那段的四分之一。
 const isTurn=(b,top,bottom,slack)=>green(b)&&b.close>=top-Math.min(slack,(top-bottom)/4);
 // 回：轉之後的紅K
 const isBack=b=>red(b);
 function track(B,i,o,unit,slack,from){
  const L=B[i].close,near=L*unit/4,first=firstSweep(B,i,near),r={bottom:i,price:L,near,sweep:-1,turn:-1,back:-1,top:-1,stage:'unbroken',failed:false};
  if(first<0)return r;
  for(let k=first;k<B.length;k++){const b=B[k];
   if(k===first||isLowerSweep(B,k,r.sweep)){r.sweep=k;r.turn=r.back=-1;r.top=topFor(B,i,k,o,from);} // 再破低就重新從掃開始
   if(r.turn<0){if(r.top>=0&&isTurn(b,B[r.top].close,L,slack))r.turn=k;}
   else if(r.back<0&&isBack(b))r.back=k;
  }
  // 回踩途中短暫跌破底齊不算壞掉；現在的收盤還在底齊下方，才退回「掃」。
  if(r.turn>=0&&B[B.length-1].close<L-near){r.failed=true;r.turn=r.back=-1;}
  r.stage=r.back>=0?'掃轉回':r.turn>=0?'掃轉':'掃';
  return r;}
 // 同一次掃到的底齊放一組，離掃近的在前
 const bySweep=list=>{const m=new Map();for(const r of list)if(r.stage!=='unbroken')m.set(r.sweep,[...(m.get(r.sweep)||[]),r]);return[...m.values()].map(g=>g.sort((a,b)=>b.bottom-a.bottom));};
 // 微型掃轉：掃轉回之後，回檔又做出一條小底齊，再被掃一次。取最近的一次。
 const microFor=(r,all)=>r.back<0?null:bySweep(all.filter(m=>m.bottom>r.turn&&m.price>=r.price-r.near)).map(g=>g[0]).sort((a,b)=>b.sweep-a.sweep)[0]||null;
 function analyze(B,options){
  const o={...DEFAULTS,...options},n=B.length,from=Math.max(0,n-o.window),unit=swing(B,o.look),slack=height(B,o.look)*o.touch,all=[];
  for(let i=from;i+2<n;i++)if(isBottom(B,i,o))all.push(track(B,i,o,unit,slack,from));
  const live=[],why=new Set();
  for(const group of bySweep(all)){
   const s=group[0].sweep;if(s<n-o.look){why.add('old');continue;}
   let mid=null;if(o.useMid){const at=Math.max(s,o.mid-1);if(at>=n){why.add('nomid');continue;}mid=B.slice(at-o.mid+1,at+1).reduce((a,b)=>a+b.close,0)/o.mid;}
   // 圖上（近 13 根）中軌之下的底齊，取和最低影線最同層級的那條，也就是最低的；差不多低就取離掃近的。
   // 圖上沒有，才看圖外離掃最近的那條，它在中軌之上就不算。
   const under=r=>mid===null||r.price<=mid;let seen=group.filter(r=>r.bottom>=n-o.look&&under(r));
   const ma=k=>B.slice((k=Math.min(n-1,Math.max(k,o.mid-1)))-o.mid+1,k+1).reduce((a,b)=>a+b.close,0)/o.mid;if(seen.length&&n>=o.mid)seen=seen.filter(r=>r===seen[0]||!B.slice(r.bottom+1,seen[0].bottom).some((b,j)=>b.close>ma(r.bottom+1+j)));
   const low=Math.min(...seen.map(r=>r.price));
   const base=seen.find(r=>r.price<=low+r.near)||(under(group[0])?group[0]:null);
   if(!base){why.add('above');continue;}
   const r={...base,mid,micro:microFor(base,all)};
   r.upper=group.filter(u=>u.bottom<r.bottom&&u.price>r.price+r.near&&!u.failed&&B.slice(u.bottom+2,r.bottom+1).some(b=>b.close<u.price)&&B.slice(s).some(b=>b.close>u.price)&&B[n-1].close>=u.price-u.near&&(mid===null||u.price<=mid))[0]||null;
   live.push(r);}
  // 看圖第一眼：先看圖上最低的影線，左邊有底齊就用它（一樣低的取較近的）。
  // 最低那根左邊沒有合格的底齊，才看其他結構，進度多的優先。
  const lowest=Math.min(...B.slice(-o.look).map(b=>b.low)),atLow=r=>B[r.sweep].low<=lowest*(1+unit/10),rank={掃轉回:0,掃轉:1,掃:2};
  live.sort((a,b)=>atLow(b)-atLow(a)||(atLow(a)?b.sweep-a.sweep:rank[a.stage]-rank[b.stage]||a.failed-b.failed||a.sweep-b.sweep));
  const pick=live[0]||null;
  return{pick,live,stage:pick?pick.stage:'無',label:pick?pick.stage+(pick.micro?'＋微型'+pick.micro.stage:''):'無',reason:pick?null:['above','old','nomid'].find(x=>why.has(x))||(all.length?'unbroken':'nopair')};}
 // ===== 大結構：先看整體輪廓，再找底齊（使用者 2026-12-26：「先看整體輪廓 才去找 低點 然後往左邊找底齊」）=====
 // 最近 view 根裡，之後沒再被跌破的低點都可能是大結構的掃；看它後來突破了左邊哪些頂齊，再往左找比頂齊低的底齊。
 // 停的方法：底齊從掃再往左最多 back 根；往左遇到比掃更低的地方就停。26 和 26 是 Claude 訂的。
 // 同一個掃有好幾條底齊可選時取最順的：頂齊離掃的低點越高越好，底齊太貼近頂齊或太貼近低點都扣分，不用硬界線。
 const smooth=(L,T,low)=>{const f=(L-low)/(T-low);return(T-low)*Math.min(1,(1-f)/.25)*Math.min(1,f/.3);};
 function structureAt(B,s,slack,o){
  const n=B.length,low=B[s].low,peak=Math.max(...B.slice(s).filter(b=>b.close>=b.open).map(b=>b.close),-1),c=[];let top=-1;
  for(let i=s-2;i>=Math.max(0,s-o.back);i--){
   if(B[i].low<low)break;
   if(isTop(B,i+1,o)&&i+2<=s&&(top<0||B[i+1].close>B[top].close))top=i+1;
   if(top<0||!isBottom(B,i,o))continue;
   const L=B[i].close,T=B[top].close;if(T<=L||L<=low||!(low<Math.min(B[i].low,B[i+1].low)||B[s].close<L))continue;
   c.push({bottom:i,price:L,top,topPrice:T,score:smooth(L,T,low),broken:peak>=T-Math.min(slack,(T-L)/4)});}
  if(!c.length)return null;
  // 有突破過的頂齊，取最順的；都沒突破，取最近的一道等它轉。
  const br=c.filter(x=>x.broken),p=br.length?br.reduce((a,b)=>b.score>a.score?b:a):c[0],r={...p,sweep:s,turn:-1,back:-1,tops:new Set(br.map(x=>x.topPrice)).size};
  if(p.broken)for(let k=s;k<n;k++){if(r.turn<0){if(isTurn(B[k],p.topPrice,p.price,slack))r.turn=k;}else if(isBack(B[k])){r.back=k;break;}}
  r.stage=r.back>=0?'掃轉回':r.turn>=0?'掃轉':'掃';return r;}
 function outline(B,options){
  const o={...DEFAULTS,...options},n=B.length;if(n<4)return null;const slack=height(B,o.view)*o.touch;let min=Infinity,best=null;
  for(let s=n-1;s>=Math.max(0,n-o.view);s--)if(B[s].low<min){min=B[s].low;const r=structureAt(B,s,slack,o);if(r){r.area=r.score*(n-s);if(!best||r.area>best.area)best=r;}} // 取輪廓面積（高度乘時間）最大的
  return best;}
 const stageRank=s=>({掃轉回:3,掃轉:2,掃:1})[s]||0;
 // 大小兩層一起看。mode：'two' 另有一次更大的掃，大小都標；'more' 同一次掃但連闖更高的頂齊，只標一組、轉改用較高的頂齊；'one' 只有原本那組。
 // best 是大小兩層裡進度比較前面的，排序用它。
 function layers(B,options){
  const small=analyze(B,options),g=outline(B,options),p=small.pick;let mode='one';
  if(g&&(!p||p.sweep!==g.sweep))mode='two';
  else if(g&&p.bottom!==g.bottom&&g.broken&&g.topPrice>(p.top>=0?B[p.top].close:0)*1.0001)mode='more';
  const big=mode==='one'?null:g,best=big&&stageRank(big.stage)>stageRank(small.stage)?big.stage:small.stage;
  return{small,big,mode,best:mode==='more'?big.stage:best};}
 return{outline,layers,stageRank,DEFAULTS,isBottom,isTop,firstSweep,isLowerSweep,topFor,isTurn,isBack,analyze};
});
