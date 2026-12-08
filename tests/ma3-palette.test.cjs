const assert=require('node:assert/strict');
const M=require('../ma3-matrix.js');
const p=ma=>({ma,mid:100,half:20});
const cases=[
 ['cross-up',[96,99,102],'#ffd400','up',1],
 ['above-far',[103,105,108],'#00e676','up',1],
 ['above-far',[115,114,110],'#00e676','down',1],
 ['above-near',[107,104,100.5],'#c8efc8','down',1],
 ['above-near',[104,100.4,100.8],'#c8efc8','up',1],
 ['cross-down',[104,101,98],'#b06cff','down',-1],
 ['below-far',[97,95,92],'#ff3030','down',-1],
 ['below-far',[90,92,95],'#ff3030','up',-1],
 ['below-near',[94,96,99.5],'#ffc8de','up',-1],
 ['below-near',[97,99.8,99.3],'#ffc8de','down',-1],
];
for(const [kind,values,color,direction,side] of cases){const r=M.classify(values.map(p),5);assert.equal(r.kind,kind);assert.equal(r.color,color,kind);assert.equal(r.direction,direction);assert.equal(r.side,side);}
assert.equal(M.classify([100,100,100].map(p),5).color,'#a0adb9');assert.equal(M.classify(null).color,'#526578');
console.log('PASS six colors, ten shapes and two neutral states');
