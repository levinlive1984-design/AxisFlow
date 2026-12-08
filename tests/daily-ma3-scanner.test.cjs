const assert=require('node:assert/strict');
const E=require('../monitor-engine.js'), M=require('../ma3-matrix.js'), S=require('../daily-ma3-engine.js');
const D=86400000, day=Date.UTC(2026,11,8), stamp=day+3600000;
let seed=7;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const samples=new Map();
function make(closes){return closes.map((close,i)=>({time:day-(closes.length-1-i)*D,open:close,high:close,low:close,close,volume:1}));}
function expected(bars,width){return M.classify(M.points(bars.map(b=>({t:b.time,c:b.close,o:b.open,h:b.high,l:b.low,v:b.volume})),E,day),width);}
const wanted=['cross-up','cross-down','above-up','above-down','below-up','below-down','floor-test','floor-rebound','ceiling-test','ceiling-reject','floor-up','ceiling-down'];
for(let j=0;j<20000&&samples.size<12;j++){let x=100;const bars=make([...Array(135).fill(100),...Array.from({length:45},()=>x+=rand()*8-4)]);const s=expected(bars,5);if(wanted.includes(s.pattern)&&!samples.has(s.pattern))samples.set(s.pattern,bars);}
for(const p of wanted)assert(samples.has(p),p);
samples.set('contact',make(Array(180).fill(100)));samples.set('gap',samples.get('cross-up').filter((_,i)=>i!==170));
for(const [name,bars] of samples){for(const w of [5,20]){const quote=bars.at(-1);for(const hist of [bars,bars.slice(0,-1)]){const r=S.calculate(hist,quote,stamp,E,M);assert.deepEqual(M.classify(r.ma3Points,w),expected(bars,w),name+' '+w);assert.equal(r.ma3,r.ma3Points?.at(-1).ma??r.ma3);assert.equal(r.mid,r.ma3Points?.at(-1).mid??r.mid);}}}
console.log('PASS scanner OHLC parity: 14 fixtures, 5/20%, today replacement and append, missing dates');
if(process.argv[2])require('node:fs').writeFileSync(process.argv[2],JSON.stringify(Object.fromEntries(samples)));
