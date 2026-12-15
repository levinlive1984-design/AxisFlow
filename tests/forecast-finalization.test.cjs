'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const analog=require('../stumpy-analog.js');
const rows=()=>Array.from({length:140},(_,i)=>{const close=100*Math.exp(i*.001+Math.sin(i*.23)*.03);return {time:1704067200+i*86400,open:close*.998,high:close*1.01,low:close*.99,close};});
test('the visible forecast summary reports predicted direction, historical walk-forward hit rate and source date, not rise rate',()=>{
 const result=analog.findAnalog(rows(),'1D');
 const summary=analog.formatSummary(result,'ETH','1D');
 const walk=result.experiment.walkForward.base;
 assert.match(summary,/ETH 1D/);
 assert.match(summary,/看漲|看跌|持平/);
 assert.match(summary,/歷史回測命中/);
 assert.match(summary,new RegExp(`${walk.hitRatePct.toFixed(1)}%`));
 assert.match(summary,new RegExp(`${walk.hits}\\/${walk.count}`));
 assert.match(summary,/相似片段 20\d\d\/\d\d\/\d\d/);
 assert.doesNotMatch(summary,/歷史8K後上漲率|MA3 同結構|末K均誤/);
});
test('the summary never labels rise frequency as the accuracy of a falling projection',()=>{
 const result=analog.findAnalog(rows(),'1D');
 result.bars[result.bars.length-1].close=result.basePrice*.8;
 result.historicalRatePct=95;
 result.experiment.walkForward.base={hits:3,count:12,hitRatePct:25};
 const summary=analog.formatSummary(result,'XAU','1D');
 assert.match(summary,/看跌/);assert.match(summary,/25\.0%（3\/12）/);assert.doesNotMatch(summary,/95%/);
});
test('missing walk-forward history produces no fabricated percentage',()=>{
 const result=analog.findAnalog(rows(),'1D');
 result.experiment.walkForward.base={hits:0,count:0,hitRatePct:null};
 const summary=analog.formatSummary(result,'SOL','1D');
 assert.match(summary,/樣本不足/);assert.doesNotMatch(summary,/0\.0%/);
});
