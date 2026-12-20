/* AxisFlow keyboard shortcuts — shared by chart, watchlists and settings. */
(()=>{'use strict';
 const ITEMS=Object.freeze([
  {id:'customToggle',name:'自由清單顯示／隱藏',group:'自由清單',key:'KeyZ'},
  {id:'customPage1',name:'自由清單第 1 頁',group:'自由清單',key:'Digit1'},
  {id:'customPage2',name:'自由清單第 2 頁',group:'自由清單',key:'Digit2'},
  {id:'drawHorizontal',name:'開始繪製水平線',group:'圖表',key:'KeyH'},
  {id:'periodPrevious',name:'前一個週期（1W → 1D → 4H）',group:'圖表',key:'BracketLeft'},
  {id:'periodNext',name:'後一個週期（4H → 1D → 1W）',group:'圖表',key:'BracketRight'},
  {id:'priceAlert',name:'以水平線／游標價位設定提醒',group:'圖表',key:'KeyP'},
  {id:'navUp',name:'清單上一檔',group:'三區導航',key:'ArrowUp'},
  {id:'navDown',name:'清單下一檔',group:'三區導航',key:'ArrowDown'},
  {id:'navLeft',name:'往左切換焦點',group:'三區導航',key:'ArrowLeft'},
  {id:'navRight',name:'往右切換焦點',group:'三區導航',key:'ArrowRight'}
 ]);
 const defaults=Object.freeze(Object.fromEntries(ITEMS.map(x=>[x.id,x.key])));
 const localKey='SStateLiquidityRadar.hotkeys.v1';
 const allowed=code=>/^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right)|Bracket(?:Left|Right)|Minus|Equal|Backquote|Backslash|Semicolon|Quote|Comma|Period|Slash|Space|F(?:2|3|4|6|7|8|9|10|12))$/.test(code);
 const chordOk=v=>typeof v==='string'&&v.length<=32&&allowed(v.startsWith('Shift+')?v.slice(6):v);
 function validate(bindings){
  if(!bindings||typeof bindings!=='object'||Array.isArray(bindings))return {ok:false,error:'熱鍵設定格式不正確'};
  const keys=Object.keys(bindings);
  if(keys.length!==ITEMS.length||keys.some(k=>!Object.hasOwn(defaults,k)))return {ok:false,error:'熱鍵設定項目不完整'};
  const seen=new Map();
  for(const item of ITEMS){const key=bindings[item.id];if(!chordOk(key))return {ok:false,error:item.name+'：只接受單鍵或 Shift＋按鍵（Ctrl 吸附保留原功能）'};
   if(seen.has(key))return {ok:false,error:item.name+' 與 '+seen.get(key)+' 重複使用 '+display(key)};
   seen.set(key,item.name);
  }
  return {ok:true};
 }
 const display=v=>{
  if(typeof v!=='string')return '';
  const part=v.startsWith('Shift+')?v.slice(6):v;
  const labels={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',BracketLeft:'[',BracketRight:']',Minus:'-',Equal:'=',Backquote:'`',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Space:'空白鍵'};
  const name=labels[part]||(/^Key[A-Z]$/.test(part)?part.slice(3):/^Digit\d$/.test(part)?part.slice(5):part);
  return (v.startsWith('Shift+')?'Shift + ':'')+name;
 };
 function fromEvent(e){
  if(!e||e.ctrlKey||e.altKey||e.metaKey||!allowed(e.code))return null;
  return (e.shiftKey?'Shift+':'')+e.code;
 }
 let bindings={...defaults};
 try{const local=JSON.parse(localStorage.getItem(localKey)||'null');if(validate(local?.bindings).ok)bindings={...local.bindings};}catch(_){}
 const observers=new Set();
 function setBindings(next){const result=validate(next);if(!result.ok)return result;bindings={...next};for(const fn of observers)try{fn(bindingsSnapshot());}catch(e){console.warn('[Hotkeys listener]',e);}return result;}
 const bindingsSnapshot=()=>({...bindings});
 const matches=(e,id)=>!!defaults[id]&&fromEvent(e)===bindings[id];
 const actionForEvent=e=>{const key=fromEvent(e);return ITEMS.find(item=>item.id&&bindings[item.id]===key)?.id||null;};
 window.AxisFlowHotkeys=Object.freeze({items:ITEMS,defaults,localKey,bindings:bindingsSnapshot,validate,display,fromEvent,matches,actionForEvent,setBindings,subscribe(fn){observers.add(fn);return ()=>observers.delete(fn);}});
})();
