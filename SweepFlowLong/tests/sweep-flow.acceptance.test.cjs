'use strict';const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const folder=path.resolve(__dirname,'..');const ctx=vm.createContext({console,Date,Set,Map,Math,Number,Array,Object,String,Error,Boolean,Intl});
for(const file of ['sweep-flow-levels.js','sweep-flow-sweep.js','sweep-flow-turn.js','sweep-flow-pullback.js','sweep-flow-entry.js','sweep-flow-state.js','sweep-flow-ui.js'])vm.runInContext(fs.readFileSync(path.join(folder,file),'utf8'),ctx,{filename:file});const SF=ctx.SweepFlow;
const DAY=864e5,start=Date.UTC(2026,9,1),seq=[];const add=(o,c,l=Math.min(o,c)-1,h=Math.max(o,c)+1)=>{seq.push({t:start+seq.length*DAY,o,c,l,h});};for(let i=0;i<35;i++)add(120,120,118,122);
const levels=[110,105,100,95,90,85].map((price,i)=>({id:`B${i}`,kind:'bottom',price,sourceIndex:1,confirmedAt:4}));
const opts={now:start+110*DAY,knownLevels:levels,mssOverride:116,maxSignalBars:80,tol:.001};
let n=0,fail=0;function check(name,fn){try{fn();n++;console.log('PASS',name);}catch(e){fail++;console.error('FAIL',name,e.message);}}
function a(){return SF.analyze(seq,opts);}
check('AC-01 no sweep',()=>assert.equal(a().state,'NONE'));
add(120,108,107,121);check('AC-03 sweep S1',()=>{const r=a();assert.equal(r.state,'SWEEP');assert.equal(r.swept.length,1);assert.equal(r.missing.join(','),'S1');});
add(108,98,97,109);check('AC-04 next S2 and S3',()=>{const r=a();assert.equal(r.state,'SWEEP');assert.equal(r.swept.length,3);});
add(98,84,82,99);check('AC-29 six levels',()=>{const r=a();assert.equal(r.swept.length,6);assert.equal(r.broken.length,6);});
add(84,107,82,108);check('AC-31 reclaimed five',()=>{const r=a();assert.equal(r.state,'SWEEP');assert.equal(r.missing.join(','),'S1');assert.equal(r.reclaimed.length,5);});
add(107,112,106,114);check('AC-32 all reclaimed, no MSS',()=>{const r=a();assert.equal(r.state,'SWEEP');assert.equal(r.missing.length,0);});
add(112,118,111,119);check('AC-33 MSS turn',()=>{const r=a();assert.equal(r.state,'TURN');assert.equal(r.guard.price,110);});
add(118,116,109,119);check('AC-13 pullback wick below S1, closes above',()=>{const r=a();assert.equal(r.state,'PULLBACK');});
add(116,120,115,121);check('AC-16 entry after pullback',()=>{const r=a();assert.equal(r.state,'ENTRY');assert.equal(r.entryPrice,120);});
add(120,109,108,121);check('AC-18 entry invalid on closed break S1',()=>assert.equal(a().state,'INVALID'));
check('AC-25 unclosed next bar ignored',()=>{const b=[...seq,{t:start+seq.length*DAY,o:109,h:150,l:50,c:140}];const r=SF.analyze(b,{...opts,now:b.at(-1).t+12*3600000});assert.equal(r.state,'INVALID');});
check('AC-30 one-candle six layers',()=>{const b=seq.slice(0,35).concat([{t:start+35*DAY,o:120,h:121,l:83,c:84}]);const r=SF.analyze(b,opts);assert.equal(r.state,'SWEEP');assert.equal(r.swept.length,6);assert.equal(r.broken.length,6);});
check('AC-35 arbitrary N=12',()=>{const lv=Array.from({length:12},(_,i)=>({...levels[0],id:'M'+i,price:115-i*4}));const b=seq.slice(0,35).concat([{t:start+35*DAY,o:120,h:121,l:67,c:68}]);const r=SF.analyze(b,{...opts,knownLevels:lv});assert.equal(r.swept.length,12);});
check('AC-21 no future level use',()=>{const lv=[{...levels[0],confirmedAt:35}];const b=seq.slice(0,35).concat([{t:start+35*DAY,o:120,h:121,l:100,c:105}]);assert.equal(SF.analyze(b,{...opts,knownLevels:lv}).state,'NONE');});
check('AC-26 de-duplicate same-price level',()=>{const inp=[levels[0],{...levels[0],id:'dup',price:110.05}];assert.equal(SF.usableLevels(inp,30,.001).length,1);});
check('AC-20 invalid OHLC filtered',()=>{const b=SF.norm([{time:1000000000000,open:100,high:90,low:95,close:98},{time:1000000000001,open:100,high:120,low:90,close:102}]);assert.equal(b.length,1);});
check('CSV produces contracted symbols',()=>{const csv=SF.ui.csv([{item:{symbol:'BTC_USDT_PERP'},result:a(),source:'cache'}]);assert.ok(csv.includes('BTC_USDT_PERP'));});
check('consistent labels S1→Sn',()=>assert.deepEqual(Array.from(SF.rankLevels(levels),x=>x.label),['S1','S2','S3','S4','S5','S6']));
check('one and only one current state',()=>assert.equal(typeof a().state,'string'));
check('AC-39 coverage metadata',()=>assert.equal(a().coverage.length,2));
console.log(`RESULT ${n} passed, ${fail} failed`);if(fail)process.exit(1);
