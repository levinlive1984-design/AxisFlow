/* Turn requires reclaim of every close-broken support, plus precommitted MSS. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
SF.pickMSS=function(levels,bars,index,cycle){const first=cycle.levels[0];const ceiling=Math.max(...cycle.levels.map(l=>l.price));
 const tops=levels.filter(l=>l.kind==='top'&&l.price>ceiling&&l.confirmedAt<index&&l.sourceIndex>first.sourceIndex).sort((a,b)=>a.price-b.price||b.sourceIndex-a.sourceIndex);
 if(tops.length)return {price:tops[0].price,source:'已確認頂齊',id:tops[0].id};
 // Explicit structural fallback, frozen before sweep, never use any future bar.
 const previous=bars.slice(Math.max(0,index-8),index);return previous.length?{price:Math.max(...previous.map(b=>b.h)),source:'掃前8根最高價（備援）',id:null}:null;};
SF.recovery=function(c){const ids=[...c.broken];const reclaimed=ids.filter(id=>c.recovered.has(id)),missing=ids.filter(id=>!c.recovered.has(id));return {reclaimed,missing,complete:missing.length===0};};
SF.tryTurn=function(c,bar,i,tol=.001){if(i<=c.sweepIndex)return false;const r=SF.recovery(c);if(!r.complete||!c.mss||!(bar.c>c.mss.price*(1+tol)))return false;
 c.state='TURN';c.turnIndex=i;c.guard=c.levels.filter(l=>c.swept.has(l.id)).sort((a,b)=>b.price-a.price)[0]||null;c.events.push({type:'轉',index:i,time:bar.t,label:'全部收回 + MSS'});return true;};
})(typeof window!=='undefined'?window:globalThis);
