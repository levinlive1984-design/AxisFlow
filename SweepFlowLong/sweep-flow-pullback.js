/* Only an already TURN-confirmed cycle can pull back to protected highest swept S. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
SF.tryPullback=function(c,bar,i,tol=.001,near=.006){if(i<=c.turnIndex||!c.guard)return false;
 const limit=c.guard.price;if(bar.c<limit*(1-tol)){c.state='INVALID';c.invalidIndex=i;c.note='回踩收盤失守 '+c.guard.label+'，重新評估更深底齊';c.events.push({type:'失效',index:i,time:bar.t,label:c.note});return false;}
 if(bar.l<=limit*(1+near)){c.state='PULLBACK';c.backIndex=i;c.events.push({type:'回',index:i,time:bar.t,label:`回踩守住 ${c.guard.label}`});return true;}return false;};
SF.checkGuard=function(c,bar,i,tol=.001){if(!c.guard)return false;if(bar.c<c.guard.price*(1-tol)){c.state='INVALID';c.invalidIndex=i;c.note=`收盤失守 ${c.guard.label}`;c.events.push({type:'失效',index:i,time:bar.t,label:c.note});return true;}return false;};
})(typeof window!=='undefined'?window:globalThis);
