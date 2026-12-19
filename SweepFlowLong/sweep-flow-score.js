/* Deterministic STRUCTURE COMPLETENESS only (not confidence, win rate or profitability). */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
SF.structureScore=function(r){if(!r||!r.dataValid||r.state==='NONE'||r.state==='INVALID')return 0;
 const swept=r.swept?.length||0,broken=r.broken?.length||0,reclaimed=r.reclaimed?.length||0;
 if(!swept)return 0;let score=20+Math.round(25*(broken?reclaimed/broken:1));
 if(['TURN','PULLBACK','ENTRY'].includes(r.state))score+=25;
 if(['PULLBACK','ENTRY'].includes(r.state))score+=20;
 if(r.state==='ENTRY')score+=10;
 return Math.min(100,score);};
})(typeof window!=='undefined'?window:globalThis);
