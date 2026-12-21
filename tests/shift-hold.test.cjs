const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),ctx={window:{},localStorage:{getItem:()=>null},console};
vm.runInNewContext(fs.readFileSync(path.join(root,'hotkeys.js'),'utf8'),ctx);
const h=ctx.window.AxisFlowHotkeys,plain=x=>JSON.parse(JSON.stringify(x));
const worker=fs.readFileSync(path.join(root,'cloudflare','worker.js'),'utf8');
const start=worker.indexOf('const RADAR_HOTKEY_DEFAULTS'),end=worker.indexOf('async function readRadarSettings',start);
assert(start>=0&&end>start);
const workerValid=vm.runInNewContext(worker.slice(start,end)+';validRadarHotkeys');
test('standalone Shift is a hold key and can be rebound',()=>{
 assert.equal(h.defaults.cycleHold,'Shift');
 for(const code of ['ShiftLeft','ShiftRight'])assert.equal(h.fromEvent({key:'Shift',code,shiftKey:true}),'Shift');
 assert.equal(h.validate({...h.defaults,focusCustom:'Shift'}).ok,false);
 assert.equal(h.validate({...h.defaults,cycleHold:'KeyZ'}).ok,true);
 assert.equal(h.fromEvent({key:'Z',code:'KeyZ',shiftKey:true}),'Shift+KeyZ');
});
test('Shift survives the existing Worker schema and round trips',()=>{
 const wire=h.toWire(h.defaults);
 assert.equal(workerValid(wire),true);
 assert.deepEqual(plain(h.normalize(wire)),plain(h.defaults));
 const custom={...h.defaults,cycleHold:'KeyZ'};
 assert.equal(workerValid(h.toWire(custom)),true);
 assert.deepEqual(plain(h.normalize(h.toWire(custom))),plain(custom));
});
test('existing factory settings migrate and custom bindings remain editable',()=>{
 const old={...h.defaults,cycleHold:'KeyZ',customToggle:'KeyA'};
 assert.equal(h.normalize(old).cycleHold,'Shift');
 const custom={...h.defaults,cycleHold:'KeyV',focusCustom:'KeyB'};
 assert.deepEqual(plain(h.normalize(h.toWire(custom))),plain(custom));
 assert.equal(h.validate({...h.defaults,focusCustom:'Shift+F12'}).ok,false);
});
