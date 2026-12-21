const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
function loadHotkeys(){
 const context={window:{},localStorage:{getItem:()=>null},console};
 vm.runInNewContext(read('hotkeys.js'),context);
 return context.window.AxisFlowHotkeys;
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('Q owns the free list and A has no default action',()=>{
 const h=loadHotkeys();
 assert.equal(h.actionForEvent({code:'KeyQ'}),'focusCustom');
 assert.equal(h.actionForEvent({code:'KeyA'}),null);
 assert.equal(h.items.some(x=>x.id==='customToggle'),false);
 assert.equal(h.validate(h.defaults).ok,true);
});
test('legacy settings migrate and wire format remains compatible with the current Worker',()=>{
 const h=loadHotkeys();
 const old={...plain(h.defaults),customToggle:'KeyA'};
 const migrated=h.normalize(old);
 assert.deepEqual(plain(migrated),plain(h.defaults));
 const oldWorker={...old,customToggle:'KeyZ',focusMarket:'KeyE',cycleHold:'KeyW',drawHorizontal:'KeyH',priceAlert:'KeyP'};
 assert.deepEqual(plain(h.normalize(oldWorker)),plain(h.defaults));
 const custom={...plain(h.defaults),focusCustom:'KeyA'};
 const wire=plain(h.toWire(custom));
 assert.equal(Object.keys(wire).length,12);
 assert.equal(new Set(Object.values(wire)).size,12);
 assert.deepEqual(plain(h.normalize(wire)),custom);
});
test('wire encoding always finds an unused retired key for valid custom bindings',()=>{
 const h=loadHotkeys();
 const custom={...plain(h.defaults),focusCustom:'KeyA',focusMarket:'KeyZ',cycleHold:'F12',
  drawHorizontal:'Shift+F12',priceAlert:'F10',customPage1:'Shift+F10'};
 assert.equal(h.validate(custom).ok,true);
 assert.equal(new Set(Object.values(h.toWire(custom))).size,12);
});
