'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const analog=require('../stumpy-analog.js');
const rows=()=>Array.from({length:140},(_,i)=>{const close=100*Math.exp(i*.001+Math.sin(i*.23)*.03);return {time:1704067200+i*86400,open:close*.998,high:close*1.01,low:close*.99,close};});
test('the visible forecast summary reports predicted direction, historical walk-forward hit rate and source date, not rise rate',()=>{
 const result=analog.findAnalog(rows(),'1D');
 const summary=analog.formatSummary(result,'ETH','1D');
 const walk=result.experiment.walkForward.base;
 assert.match(summary,/ETH｜日線圖｜預測未來8天(?:上漲|下跌|持平)/);
 assert.match(summary,/上漲|下跌|持平/);
 assert.match(summary,/歷史預測成功率/);
 assert.match(summary,new RegExp(`${walk.hitRatePct.toFixed(1)}%`));
 assert.match(summary,new RegExp(`${walk.count}次中${walk.hits}次方向正確`));
 assert.match(summary,/參考歷史：20\d\d\/\d\d\/\d\d/);
 assert.doesNotMatch(summary,/8K|相似片段|歷史回測命中|歷史8K後上漲率|MA3 同結構|末K均誤/);
});
test('the summary never labels rise frequency as the accuracy of a falling projection',()=>{
 const result=analog.findAnalog(rows(),'1D');
 result.bars[result.bars.length-1].close=result.basePrice*.8;
 result.historicalRatePct=95;
 result.experiment.walkForward.base={hits:3,count:12,hitRatePct:25};
 const summary=analog.formatSummary(result,'XAU','1D');
 assert.match(summary,/預測未來8天下跌/);assert.match(summary,/25\.0%（12次中3次方向正確）/);assert.doesNotMatch(summary,/95%/);
});
test('missing walk-forward history produces no fabricated percentage',()=>{
 const result=analog.findAnalog(rows(),'1D');
 result.experiment.walkForward.base={hits:0,count:0,hitRatePct:null};
 const summary=analog.formatSummary(result,'SOL','1D');
 assert.match(summary,/樣本不足/);assert.doesNotMatch(summary,/0\.0%/);
});

test('each timeframe states the actual human-readable forecast duration and natural-language direction',()=>{
 for (const [tf,days,period] of [['4H','32小時','4小時圖'],['1D','8天','日線圖'],['1W','8週','週線圖']]) {
  const result={basePrice:100,bars:[{close:90}],horizon:8,matchFrom:1704067200,experiment:{walkForward:{base:{hits:7,count:18,hitRatePct:38.9}}}};
  const line=analog.formatSummary(result,'BTC',tf);
  assert.equal(line,`BTC｜${period}｜預測未來${days}下跌｜歷史預測成功率 38.9%（18次中7次方向正確）｜參考歷史：2024/01/01`);
  result.bars[0].close=110;
  assert.match(analog.formatSummary(result,'ETH',tf),new RegExp(`預測未來${days}上漲`));
 }
});
test('duration follows the horizon without describing trading-session gaps as a guaranteed wall-clock deadline',()=>{
 const result={basePrice:100,bars:[{close:90}],horizon:3,matchFrom:1704067200,experiment:{walkForward:{base:{hits:1,count:4,hitRatePct:25}}}};
 assert.match(analog.formatSummary(result,'BTC','4H'),/預測未來12小時下跌/);
 assert.match(analog.formatSummary(result,'BTC','1D'),/預測未來3天下跌/);
 assert.match(analog.formatSummary(result,'BTC','1W'),/預測未來3週下跌/);
});
