/* 日 MA3 弧度：最近 20 天的日 MA3 小線，加上「剛翹／翹 N 天／走平／下斜」。
   只用掃描時已經抓到的日 K，不另外抓資料；不影響黃點、篩選、排序和掃轉回進度。 */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AxisFlowMA3Curve=api;})(globalThis,function(){'use strict';
 // days 是小線看幾天；其餘的單位都是「這一檔平常一天的 MA3 變動」（近 60 天的中位數）。
 const RULE=Object.freeze({days:20,unitDays:60,flat:1.5,drop:5,baseDays:4,freshDays:4,lift:.8,swing:4,floor:2.5,low:.25});
 const COLOR=Object.freeze({fresh:'#ffeb3b',up:'#7fd6b2',flat:'#b9c6d2',down:'#b39ddb'});
 const median=a=>{const s=[...a].sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2;};
 // closes：日收盤，舊到新，最後一個是今日盤中。
 function classify(closes){
  if(!Array.isArray(closes)||closes.length<RULE.unitDays+4||!closes.every(v=>Number.isFinite(v)&&v>0))return null;
  const ma=closes.slice(2).map((c,i)=>(c+closes[i]+closes[i+1])/3);
  const step=ma.slice(1).map((v,i)=>(v/ma[i]-1)*100),unit=Math.max(median(step.slice(-RULE.unitDays).map(Math.abs)),1e-6);
  const v=[0];for(const x of step.slice(-RULE.days))v.push(v.at(-1)+x/unit);
  const n=v.length-1,recent=v[n]-v[n-3];
  // 這一段的低點：從今天往左找，遇到比低點高出一大段就停。
  let lo=n;for(let i=n;i>=0;i--){if(v[i]<v[lo])lo=i;else if(v[i]-v[lo]>RULE.swing&&i<lo)break;}
  // 離開低點的那一天，和低點左邊平了多久。
  let leave=lo;for(let i=lo;i<=n;i++)if(v[i]<=v[lo]+RULE.lift)leave=i;
  let base=lo;while(base>0&&v[base-1]<=v[lo]+RULE.floor)base--;
  const days=n-leave,drop=Math.max(...v.slice(0,lo+1))-v[lo],min=Math.min(...v),max=Math.max(...v);
  const fresh=v[n]>v[n-1]&&days>=1&&days<=RULE.freshDays&&leave-base>=RULE.baseDays&&drop>=RULE.drop&&v[n]-v[lo]>=RULE.lift&&v[lo]-min<=RULE.low*(max-min);
  const kind=fresh?'fresh':Math.abs(recent)<RULE.flat?'flat':recent<0?'down':'up',shown=Math.max(1,days);
  const label=kind==='fresh'?`剛翹 ${shown}天`:kind==='up'?`翹 ${shown>=RULE.days?RULE.days+'+':shown}天`:kind==='flat'?'走平':'下斜';
  return {kind,label,days:kind==='fresh'||kind==='up'?shown:null,line:ma.slice(-(RULE.days+1))};
 }
 function points(line,w=38,h=13,pad=1.6){
  const min=Math.min(...line),span=(Math.max(...line)-min)||1;
  return line.map((v,i)=>[pad+i*(w-2*pad)/(line.length-1),h-pad-(v-min)/span*(h-2*pad)]);
 }
 function render(curve){
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),p=points(curve.line),end=p.at(-1);
  svg.setAttribute('viewBox','0 0 38 13');svg.setAttribute('class','ma3-curve');svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(NS,'polyline'),dot=document.createElementNS(NS,'circle');
  for(const [k,v] of Object.entries({points:p.map(q=>q.map(x=>x.toFixed(2)).join(',')).join(' '),fill:'none',stroke:COLOR[curve.kind],'stroke-width':1.4,'stroke-linecap':'round','stroke-linejoin':'round'}))line.setAttribute(k,v);
  for(const [k,v] of Object.entries({cx:end[0].toFixed(2),cy:end[1].toFixed(2),r:1.5,fill:COLOR[curve.kind]}))dot.setAttribute(k,v);
  svg.append(line,dot);return svg;
 }
 return {classify,points,render,RULE,COLOR};
});
