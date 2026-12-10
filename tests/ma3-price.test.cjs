const assert=require('node:assert/strict');
const M=require('../ma3-matrix.js');
const day=Date.UTC(2026,11,10),D=86400000;
const cases=[['above-up',110,120,115,130,'up',1,'上漲趨勢'],['above-flat',130,100,110,130,'flat',1,'等待方向'],['above-down',150,100,110,130,'down',1,'有跌破可能'],['below-up',70,120,130,100,'up',-1,'有突破可能'],['below-flat',100,120,130,100,'flat',-1,'等待方向'],['below-down',150,120,130,100,'down',-1,'下跌趨勢']];
for(const [kind,a,b,c,price,dir,side,name] of cases){const days=[a,b,c,price].map((c,i)=>({t:day-(3-i)*D,c}));const basis=M.priceBasis(days,day);const r=M.classifyPrice(basis,price);assert.equal(r.kind,kind);assert.equal(r.direction,dir);assert.equal(r.side,side);assert.equal(r.name,name);assert.equal(r.color,side===1?'#92d050':'#ff0000');assert.equal(r.ma,(b+c+price)/3);assert.equal(r.previousMA,(a+b+c)/3);assert.equal(r.mode,'price');assert.match(r.description,side===1?/高於/:/低於/);assert.match(r.interpretation,new RegExp(name));}
const basis=M.priceBasis([110,100,100,100].map((c,i)=>({t:day-(3-i)*D,c})),day);
assert.equal(M.classifyPrice(basis,100).kind,'contact');assert.equal(M.classifyPrice(basis,100).direction,'down');assert.equal(M.classifyPrice(basis,120).kind,'above-up');assert.equal(M.classifyPrice(basis,90).kind,'below-down');
for(const p of [null,NaN,0,Infinity])assert.equal(M.classifyPrice(basis,p).kind,'missing');assert.equal(M.classifyPrice(null,100).kind,'missing');assert.equal(M.priceBasis([{t:day,c:100}],day),null);assert.equal(M.priceBasis([1,2,3,4].map((c,i)=>({t:day-(4-i)*D,c})),day),null);
// Market holidays use the last actual daily bars, like chart4h.js, without inventing candles.
assert.ok(M.priceBasis([1,2,3,4].map((c,i)=>({t:day-[6,5,3,0][i]*D,c})),day));
console.log('PASS six price/MA3 states, contact, missing/stale, intraday and holiday gaps');
