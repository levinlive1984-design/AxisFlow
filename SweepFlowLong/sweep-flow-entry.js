/* Entry: completed bullish candle CLOSES above previous completed candle HIGH. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
SF.tryEntry=function(c,bar,prev,i){if(i<=c.backIndex||!prev)return false;
 if(bar.c>bar.o&&bar.c>prev.h){c.state='ENTRY';c.entryIndex=i;c.entryPrice=bar.c;c.events.push({type:'進',index:i,time:bar.t,label:'陽K收盤突破前K高'});return true;}return false;};
})(typeof window!=='undefined'?window:globalThis);
