/* Sweep event: record ALL valid S1..Sn levels pierced, distinguish wick from close. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
SF.newCycle=function(bar,i,eligible,opts={}){const tol=opts.tol??.001,prev=opts.prev,levels=eligible.filter(l=>l.kind==='bottom'&&prev&&prev.c>=l.price*(1-tol)&&bar.l<l.price*(1-tol));if(!levels.length)return null;
 const fixed=SF.rankLevels(levels);return {id:`C-${bar.t}`,state:'SWEEP',sweepIndex:i,sweepLow:bar.l,lastSweepIndex:i,levels:fixed,swept:new Set(),broken:new Set(),recovered:new Set(),events:[],turnIndex:null,backIndex:null,entryIndex:null,guard:null,mss:null,invalidIndex:null,note:''};};
SF.advanceSweep=function(c,bar,i,available,tol=.001){const prevLevels=new Set(c.swept);for(const l of available){if(l.kind!=='bottom'||c.swept.has(l.id))continue;const eligible=c.levels.some(x=>x.id===l.id);if(!eligible)continue;if(bar.l<l.price*(1-tol))c.swept.add(l.id);}
 if(c.swept.size>prevLevels.size){c.sweepLow=Math.min(c.sweepLow,bar.l);c.lastSweepIndex=i;c.events.push({type:'掃',index:i,time:bar.t,label:`掃 ${c.swept.size} 層`});}
 for(const l of c.levels){if(!c.swept.has(l.id))continue;if(bar.c<l.price*(1-tol))c.broken.add(l.id);}
 for(const id of c.broken){const l=c.levels.find(x=>x.id===id);if(l&&bar.c>=l.price*(1-tol))c.recovered.add(id);else c.recovered.delete(id);}
 return c;};
/* Extend event down to additional levels that were ALREADY confirmed at the time,
   but not included in the first sweep (e.g. S2 hit next day). IDs stay stable. */
SF.extendSweep=function(c,bar,i,known,tol=.001,prev=null){const extra=known.filter(l=>l.kind==='bottom'&&!c.levels.some(x=>x.id===l.id)&&l.price<=Math.max(...c.levels.map(x=>x.price))&&prev&&prev.c>=l.price*(1-tol)&&bar.l<l.price*(1-tol));
 if(extra.length)c.levels=SF.rankLevels([...c.levels,...extra]);return SF.advanceSweep(c,bar,i,c.levels,tol);};
})(typeof window!=='undefined'?window:globalThis);
