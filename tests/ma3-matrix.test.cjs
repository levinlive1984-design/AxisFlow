const assert=require('node:assert/strict');
const E=require('../monitor-engine.js');
const M=require('../ma3-matrix.js');
const p=(ma,mid=100,half=20)=>({ma,mid,half});
const cases=[
 ['cross-up',[p(96),p(99),p(102)],'cross-up','up'],
 ['cross-down',[p(104),p(101),p(98)],'cross-down','down'],
 ['far-above-up',[p(103),p(105),p(108)],'above-far','up'],
 ['far-above-down',[p(115),p(114),p(110)],'above-far','down'],
 ['floor-test',[p(107),p(104),p(100.5)],'above-near','down'],
 ['floor-rebound',[p(104),p(100.4),p(100.8)],'above-near','up'],
 ['floor-rebound-exit',[p(104),p(100.4),p(104)],'above-near','up'],
 ['far-below-down',[p(97),p(95),p(92)],'below-far','down'],
 ['far-below-up',[p(90),p(92),p(95)],'below-far','up'],
 ['ceiling-test',[p(94),p(96),p(99.5)],'below-near','up'],
 ['ceiling-reject',[p(97),p(99.8),p(99.3)],'below-near','down'],
 ['flat',[p(103),p(103),p(103)],'above-far','flat'],
 ['equal',[p(103),p(101),p(100)],'contact','down'],
 ['touch-return-above',[p(104),p(100),p(102)],'above-near','up'],
 ['touch-return-below',[p(96),p(100),p(99.5)],'below-near','down'],
 ['touch-cross-up',[p(96),p(100),p(102)],'cross-up','up'],
 ['touch-cross-down',[p(104),p(100),p(98)],'cross-down','down'],
 ['zero-width',[p(100,100,0),p(100,100,0),p(100,100,0)],'contact','flat'],
 ['cross-with-falling-ma',[p(100,105),p(99,100),p(98,97)],'cross-up','down'],
];
for(const [name,points,kind,dir] of cases){const r=M.classify(points,5);assert.equal(r.kind,kind,name);assert.equal(r.direction,dir,name);if(name==='floor-rebound-exit')assert.equal(r.pattern,'floor-rebound');}
assert.equal(M.classify([p(95),p(96),p(98)],5).kind,'below-far');assert.equal(M.classify([p(95),p(96),p(98)],20).kind,'below-near');
for(const factor of [1e-8,1,1e5]){const pts=[p(95),p(96),p(98)].map(a=>({ma:a.ma*factor,mid:a.mid*factor,half:a.half*factor}));assert.equal(M.classify(pts,20).kind,'below-near');}
for(const [v,w] of [[null,5],['',5],['bad',5],[0,5],[99,20],[8.6,9]])assert.equal(M.clampWidth(v),w);
const D=86400000,day=Date.UTC(2026,11,8);const days=Array.from({length:30},(_,i)=>({t:day-(29-i)*D,o:100+i,h:101+i,l:99+i,c:100+i}));const points=M.points(days,E,day);assert.equal(points.length,3);const bb=E.rollingBollinger(days.map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c}))).at(-1);assert.equal(points.at(-1).mid,bb.mid);assert.equal(points.at(-1).ma,128);assert.equal(M.points(days.slice(0,-1),E,day),null);assert.equal(M.points(days.filter((_,i)=>i!==15),E,day),null);assert.equal(M.classify(null,5).kind,'missing');
console.log('PASS MA3: 19 state cases + width, scale, BB parity, data gaps');
const vm=require('node:vm'),fs=require('node:fs');const source=fs.readFileSync(require.resolve('../ma3-matrix.js'),'utf8'),store=new Map();const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const load=()=>{const ctx=vm.createContext({localStorage});vm.runInContext(source,ctx);return ctx.AxisFlowMA3;};
assert.equal(load().getWidth(),5);assert.equal(load().setWidth(17),17);assert.equal(load().getWidth(),17);assert.equal(load().setWidth(5),5);assert.equal(load().getWidth(),5);console.log('PASS settings persistence across module reload');
