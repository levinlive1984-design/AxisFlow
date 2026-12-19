/* SweepFlowLong v1.0.0 — Level detection. Extracted and adapted from the original
   PIONEX_SweepTurnBack_Scanner.html levelsOrig/norm; no future-looking confirmation. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
function norm(rows){const out=[];for(const r of rows||[]){let t=Number(r.time??r.t),o=Number(r.open??r.o),h=Number(r.high??r.h),l=Number(r.low??r.l),c=Number(r.close??r.c);if(t>1e9&&t<1e12)t*=1000;
 if([t,o,h,l,c].every(Number.isFinite)&&t>0&&o>0&&c>0&&l>0&&h>=Math.max(o,c,l)&&l<=Math.min(o,c,h))out.push({t,o,h,l,c});}
 out.sort((a,b)=>a.t-b.t);return out.filter((b,i)=>!i||b.t!==out[i-1].t);}
function detectRaw(bs,tol=.001,confirm=3){const out=[];for(let i=0;i+1<bs.length;i++){const x=bs[i],y=bs[i+1],top=x.c>x.o&&y.c<y.o,bottom=x.c<x.o&&y.c>y.o;if((!top&&!bottom)||Math.abs(y.o-x.c)/x.c>tol)continue;
  for(let j=i+1;j<=Math.min(i+confirm,bs.length-1);j++){if(top?bs[j].c<x.l:bs[j].c>x.h){out.push({id:`${top?'T':'B'}-${i}-${j}`,kind:top?'top':'bottom',price:x.c,sourceIndex:i,confirmedAt:j,sourceHigh:x.h,sourceLow:x.l,pairHigh:Math.max(x.h,y.h),pairLow:Math.min(x.l,y.l)});break;}}
 }return out.sort((a,b)=>a.confirmedAt-b.confirmedAt||a.sourceIndex-b.sourceIndex);}
/* Dedupe by price within tolerance, retaining stable ID of first known representative.
   Only levels confirmed BEFORE the evaluated candle can be considered. */
function usable(raw,index,tol=.001){const arr=raw.filter(x=>x.confirmedAt<index).sort((a,b)=>b.confirmedAt-a.confirmedAt||b.sourceIndex-a.sourceIndex),seen=[];
 for(const l of arr){const same=seen.find(s=>s.kind===l.kind&&Math.abs(s.price-l.price)/l.price<=tol);if(same){same.members.push(l.id);continue;}seen.push({...l,members:[l.id]});}return seen;}
function pristineLevels(raw,bars,index,tol=.001){return usable(raw,index,tol).filter(l=>{for(let j=l.confirmedAt+1;j<index;j++){if(bars[j]&&bars[j].l<l.price*(1-tol))return false;}return true;});}
function rankLevels(levels){return [...levels].sort((a,b)=>b.price-a.price||a.sourceIndex-b.sourceIndex).map((l,i)=>({...l,label:`S${i+1}`}));}
function latestClosed(bs,now=Date.now(),duration=864e5){return bs.filter(b=>b.t+duration<=now);}
SF.norm=norm;SF.detectRawLevels=detectRaw;SF.usableLevels=usable;SF.pristineLevels=pristineLevels;SF.rankLevels=rankLevels;SF.latestClosed=latestClosed;
})(typeof window!=='undefined'?window:globalThis);
