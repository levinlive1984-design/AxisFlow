/* Chronological finite-state machine. No preview bars, no future levels, no forced S3 cap. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};const DAY=864e5;
function analyze(rows,options={}){const o={tol:.001,confirm:3,maxSignalBars:28,now:Date.now(),...options};const all=SF.norm(rows),bars=o.includeUnclosed?all:SF.latestClosed(all,o.now);
 if(bars.length<30)return {state:'UNKNOWN',reason:`已收盤 K 不足30根（${bars.length}）`,bars,levels:[],events:[],dataValid:false};
 const raw=o.knownLevels||SF.detectRawLevels(bars,o.tol,o.confirm);let c=null,previousCycle=null;const transitions=[];
 // Activate each pre-confirmed level once; remove it after the first violation.
 // The event retains its own fixed IDs after levels are removed from 'alive'.
 const chronological=[...raw].sort((a,b)=>a.confirmedAt-b.confirmedAt||a.sourceIndex-b.sourceIndex);
 let pointer=0,alive=[];
 const consume=b=>{alive=alive.filter(l=>l.kind==='top'?b.c<=l.price*(1+o.tol):b.l>=l.price*(1-o.tol));};
 for(let i=1;i<bars.length;i++){const b=bars[i],prev=bars[i-1];
  while(pointer<chronological.length&&chronological[pointer].confirmedAt<i){const l=chronological[pointer++];
   let alreadyBroken=false;for(let k=l.sourceIndex+2;k<l.confirmedAt;k++){if(!bars[k])continue;
    if(l.kind==='bottom'?bars[k].l<l.price*(1-o.tol):bars[k].c>l.price*(1+o.tol)){alreadyBroken=true;break;}}
   if(!alreadyBroken)alive.push(l);}
  const available=SF.usableLevels(alive,Infinity,o.tol);
  if(c&&c.state==='INVALID'){previousCycle=c;c=null;}
  if(!c){const existing=available.filter(l=>l.kind==='bottom'&&l.price<=prev.c*(1+o.tol));const initial=SF.newCycle(b,i,existing,{tol:o.tol,prev});if(initial){c=initial;c.mss=(typeof o.mssOverride==='number'?{price:o.mssOverride,source:'測試指定'}:SF.pickMSS(available,bars,i,c));SF.advanceSweep(c,b,i,c.levels,o.tol);transitions.push(...c.events.slice(-1));}consume(b);continue;}
  if(c.state==='SWEEP'){
   const old=c.events.length;SF.extendSweep(c,b,i,available,o.tol,prev);if(c.events.length>old)transitions.push(...c.events.slice(old));
   if(SF.tryTurn(c,b,i,o.tol))transitions.push(c.events[c.events.length-1]);
  }else if(c.state==='TURN'){
   if(SF.tryPullback(c,b,i,o.tol,o.pullbackNear??.006))transitions.push(c.events[c.events.length-1]);else if(c.state==='INVALID')transitions.push(c.events[c.events.length-1]);
  }else if(c.state==='PULLBACK'){
   if(SF.checkGuard(c,b,i,o.tol))transitions.push(c.events[c.events.length-1]);else if(SF.tryEntry(c,b,prev,i))transitions.push(c.events[c.events.length-1]);
  }else if(c.state==='ENTRY'){
   if(SF.checkGuard(c,b,i,o.tol))transitions.push(c.events[c.events.length-1]);
  }
  consume(b);
 }
 const newest=bars[bars.length-1];const allLevels=SF.usableLevels(alive,Infinity,o.tol);const snapshot=c||previousCycle;
 if(!snapshot)return {state:'NONE',reason:'目前沒有有效掃破事件',bars,levels:SF.rankLevels(allLevels.filter(l=>l.kind==='bottom')),events:transitions,dataValid:true,lastTime:newest.t,closedPrice:newest.c};
 let state=c?c.state:'INVALID';const since=(c?c.entryIndex??c.backIndex??c.turnIndex??c.lastSweepIndex:previousCycle.invalidIndex)??0;
 if(bars.length-1-since>o.maxSignalBars){state='NONE';}
 const levels=snapshot.levels.slice(),swept=levels.filter(l=>snapshot.swept.has(l.id)),broken=levels.filter(l=>snapshot.broken.has(l.id));
 const rec=SF.recovery(snapshot),byId=id=>levels.find(l=>l.id===id)?.label||id;
 let reason='';if(state==='SWEEP')reason=`掃破 ${swept.length} 層，收回 ${rec.reclaimed.length}/${broken.length} 道收盤失守底齊`+(rec.missing.length?`；尚缺 ${rec.missing.map(byId).join('、')}`:'；等待 MSS');
 else if(state==='TURN')reason=`已收回所有失守底齊，站上 MSS；等待回踩 ${snapshot.guard?.label||'底齊'}`;
 else if(state==='PULLBACK')reason=`回踩守住 ${snapshot.guard?.label||'底齊'}；等待已收盤進場確認`;
 else if(state==='ENTRY')reason=`回踩後陽K收盤突破前K高，進場候選（非下單指令）`;
 else if(state==='INVALID')reason=snapshot.note||'結構失效，重新等待掃破';
 else reason=`上次訊號已超過 ${o.maxSignalBars} 根已收盤 K`;
 return {state,reason,bars,levels,swept,broken,reclaimed:rec.reclaimed.map(byId),missing:rec.missing.map(byId),events:transitions,lastTime:newest.t,closedPrice:newest.c,mss:snapshot.mss?.price??null,mssSource:snapshot.mss?.source||'',guard:snapshot.guard||null,entryPrice:snapshot.entryPrice??null,cycleId:snapshot.id,sweepIndex:snapshot.sweepIndex,turnIndex:snapshot.turnIndex,backIndex:snapshot.backIndex,entryIndex:snapshot.entryIndex,dataValid:true,coverage:[bars[0].t,newest.t]};
}
SF.analyze=analyze;
})(typeof window!=='undefined'?window:globalThis);
