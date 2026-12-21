/* AxisFlow keyboard shortcuts — shared by chart, watchlists and settings. */
(()=>{'use strict';
 const ITEMS=Object.freeze([
  {id:'customPage1',name:'自由清單第 1 頁',group:'自由清單',key:'Digit1'},
  {id:'customPage2',name:'自由清單第 2 頁',group:'自由清單',key:'Digit2'},
  {id:'focusCustom',name:'自由清單顯示／焦點／隱藏並返回',group:'三區導航',key:'KeyQ'},
  {id:'focusMarket',name:'直接切到右側主清單焦點',group:'三區導航',key:'KeyW'},
  {id:'navUp',name:'清單上一檔',group:'三區導航',key:'ArrowUp'},
  {id:'navDown',name:'清單下一檔',group:'三區導航',key:'ArrowDown'},
  {id:'navLeft',name:'圖表上一週期',group:'圖表',key:'ArrowLeft'},
  {id:'navRight',name:'圖表下一週期',group:'圖表',key:'ArrowRight'},
  {id:'cycleHold',name:'按住暫時操作圖表（搭配 ←／→，循環切週期）',group:'圖表',key:'Shift'},
  {id:'drawHorizontal',name:'開始繪製水平線',group:'圖表',key:'KeyX'},
  {id:'priceAlert',name:'以水平線／游標價位設定提醒',group:'圖表',key:'KeyC'}
 ]);
 const defaults=Object.freeze(Object.fromEntries(ITEMS.map(x=>[x.id,x.key])));
 // The deployed R2 schema still includes the retired toggle field.
 const oldFactory=Object.freeze({...defaults,cycleHold:'KeyZ',customToggle:'KeyA'});
 const previousFactory=Object.freeze({...defaults,cycleHold:'KeyZ'});
 const oldWorkerFactory=Object.freeze({...defaults,customToggle:'KeyZ',focusMarket:'KeyE',cycleHold:'KeyW',drawHorizontal:'KeyH',priceAlert:'KeyP'});
 const sameValues=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
 const legacyIds=['customToggle','customPage1','customPage2','drawHorizontal','periodPrevious','periodNext','priceAlert','navUp','navDown','navLeft','navRight'];
 const localKey='SStateLiquidityRadar.hotkeys.v1';
 const allowed=code=>/^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right)|Bracket(?:Left|Right)|Minus|Equal|Backquote|Backslash|Semicolon|Quote|Comma|Period|Slash|Space|F(?:2|3|4|6|7|8|9|10|12))$/.test(code);
 const chordOk=v=>typeof v==='string'&&v.length<=32&&allowed(v.startsWith('Shift+')?v.slice(6):v);
 const display=v=>{
  if(typeof v!=='string')return '';
  const part=v.startsWith('Shift+')?v.slice(6):v;
  const labels={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',BracketLeft:'[',BracketRight:']',Minus:'-',Equal:'=',Backquote:'`',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Space:'空白鍵'};
  const name=labels[part]||(/^Key[A-Z]$/.test(part)?part.slice(3):/^Digit\d$/.test(part)?part.slice(5):part);
  return (v.startsWith('Shift+')?'Shift + ':'')+name;
 };
 function validate(bindings){
  if(!bindings||typeof bindings!=='object'||Array.isArray(bindings))return {ok:false,error:'熱鍵設定格式不正確'};
  const keys=Object.keys(bindings);
  if(keys.length!==ITEMS.length||keys.some(k=>!Object.hasOwn(defaults,k)))return {ok:false,error:'熱鍵設定項目不完整'};
  const seen=new Map();
  for(const item of ITEMS){const key=bindings[item.id];if(!(item.id==='cycleHold'&&key==='Shift')&&!chordOk(key))return {ok:false,error:item.name+'：只接受單鍵或 Shift＋按鍵（Ctrl 吸附保留原功能）'};
   if(bindings.cycleHold==='Shift'&&item.id!=='cycleHold'&&['Shift+F10','Shift+F12'].includes(key))return {ok:false,error:'此鍵保留供 Shift 設定同步，請選其他鍵'};
   if(item.id==='cycleHold'&&/^((Shift\+)?Arrow)/.test(key))return {ok:false,error:'暫時週期操作的按住鍵不能使用方向鍵'};
   if(seen.has(key))return {ok:false,error:item.name+' 與 '+seen.get(key)+' 重複使用 '+display(key)};
   seen.set(key,item.name);
  }
  return {ok:true};
 }
 // Migrate saved bindings without changing custom assignments.
 function normalize(input,migrateLegacy=true){
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  // Encode a standalone Shift using two unused legacy fields for the deployed R2 schema.
  if(input.customToggle==='Shift+F12'&&input.cycleHold==='Shift+F10'){
   const {customToggle,...next}=input;next.cycleHold='Shift';return validate(next).ok?next:null;
  }
  if(migrateLegacy&&(sameValues(input,oldFactory)||sameValues(input,oldWorkerFactory)||sameValues(input,previousFactory)))return {...defaults};
  if(validate(input).ok)return {...input};
  if(Object.keys(input).length===ITEMS.length+1&&Object.hasOwn(input,'customToggle')&&chordOk(input.customToggle)){
   const {customToggle,...next}=input;
   return validate(next).ok?next:null;
  }
  if(Object.keys(input).length!==legacyIds.length||Object.keys(input).some(k=>!legacyIds.includes(k)))return null;
  if(legacyIds.some(k=>!chordOk(input[k]))||new Set(Object.values(input)).size!==legacyIds.length)return null;
  const next={};
  for(const id of Object.keys(defaults))if(Object.hasOwn(input,id))next[id]=input[id];
  const used=new Set(Object.values(next));
  for(const id of ['focusCustom','focusMarket','cycleHold']){
   const base=defaults[id];
   const key=[base,'Shift+'+base,'F6','F7','F8','Shift+F6','Shift+F7','Shift+F8'].find(v=>!used.has(v));
   if(!key)return null;
   next[id]=key;used.add(key);
  }
  return validate(next).ok?next:null;
 }
 function toWire(bindings){
  if(bindings.cycleHold==='Shift')return {...bindings,cycleHold:'Shift+F10',customToggle:'Shift+F12'};
  const used=new Set(Object.values(bindings));
  const retired=['F12','F10','F9','F8','F7','F6','F4','F3','F2',...Array.from({length:26},(_,i)=>'Key'+String.fromCharCode(65+i)).filter(k=>k!=='KeyA'&&k!=='KeyZ')].find(key=>!used.has(key));
  if(!retired)throw Error('無法同步舊版熱鍵格式');
  return {...bindings,customToggle:retired};
 }
 function fromEvent(e){
  if(!e||e.ctrlKey||e.altKey||e.metaKey)return null;
  if(e.key==='Shift')return 'Shift';
  if(!allowed(e.code))return null;
  return (e.shiftKey?'Shift+':'')+e.code;
 }
 let bindings={...defaults};
 try{const local=JSON.parse(localStorage.getItem(localKey)||'null');const migrated=normalize(local?.bindings,local?.schema!==2);if(migrated)bindings=migrated;}catch(_){}
 const observers=new Set();
 const bindingsSnapshot=()=>({...bindings});
 function setBindings(next){const result=validate(next);if(!result.ok)return result;bindings={...next};for(const fn of observers)try{fn(bindingsSnapshot());}catch(e){console.warn('[Hotkeys listener]',e);}return result;}
 const matches=(e,id)=>!!defaults[id]&&fromEvent(e)===bindings[id];
 const actionForEvent=e=>{const key=fromEvent(e);return ITEMS.find(item=>item.id&&bindings[item.id]===key)?.id||null;};
 window.AxisFlowHotkeys=Object.freeze({items:ITEMS,defaults,localKey,bindings:bindingsSnapshot,validate,normalize,toWire,display,fromEvent,matches,actionForEvent,setBindings,subscribe(fn){observers.add(fn);return ()=>observers.delete(fn);}});
})();
