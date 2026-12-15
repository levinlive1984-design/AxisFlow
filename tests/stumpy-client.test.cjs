'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const client=require('../stumpy-client.js');
test('never identifies fabricated JS analog as original Python STUMPY',()=>{
 assert.throws(()=>client.validate({engine:'axisflow-js-analog',bars:Array(8).fill({}),samples:10,historicalRatePct:70,timeframe:'1D'},'1D'),/驗證失敗/);
});
test('requires genuine STUMPY backend and eight candles for same timeframe',()=>{
 const result={engine:'official-stumpy-1.14.1',bars:Array(8).fill({time:10,open:1,high:2,low:1,close:2}),samples:4,riseCount:2,historicalRatePct:50,timeframe:'1D'};
 assert.equal(client.validate(result,'1D'),result);
 assert.throws(()=>client.validate({...result,bars:[]},'1D'),/驗證失敗/);
 assert.throws(()=>client.validate(result,'1W'),/驗證失敗/);
});
