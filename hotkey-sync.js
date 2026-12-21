/* Hotkey preferences: one shared R2 object, existing radar settings endpoint. */
(()=>{'use strict';
 const hotkeys=window.AxisFlowHotkeys;
 if(!hotkeys)return;
 const root=String(window.SSTATE_CONFIG?.workerUrl||'https://axisflow.levinlive1984.workers.dev').replace(/\/$/,'');
 const API=root+'/api/monitor/radar/settings';
 const LOCAL=hotkeys.localKey;
 let revision=0,dirty=false,online=false,lastError='',saving=null;
 try{const l=JSON.parse(localStorage.getItem(LOCAL)||'null');dirty=!!l?.dirty&&!!hotkeys.normalize(l.bindings);}catch(_){}
 const observers=new Set();
 const state=()=>({online,dirty,revision,error:lastError});
 function notify(){for(const cb of observers)try{cb(state());}catch(e){console.warn('[Hotkey sync]',e);}}
 function persist(){try{localStorage.setItem(LOCAL,JSON.stringify({schema:2,bindings:hotkeys.bindings(),dirty,updatedAt:Date.now()}));}catch(_){}}
 async function request(init={}){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6500);
  try{const r=await fetch(API,{cache:'no-store',...init,signal:ctl.signal});const j=await r.json();if(!r.ok){const e=Error(j.error||'HTTP '+r.status);e.status=r.status;throw e;}return j;}
  finally{clearTimeout(timer);}
 }
 async function pull(){
  try{const r=await request();revision=Number(r.revision)||0;online=true;lastError='';
   if(!dirty&&r.hotkeys_configured){const migrated=hotkeys.normalize(r.hotkeys);if(migrated)hotkeys.setBindings(migrated);}
   else if(!dirty&&!r.hotkeys_configured&&JSON.stringify(hotkeys.bindings())!==JSON.stringify(hotkeys.defaults))dirty=true;
   persist();notify();if(dirty)void flush();return true;
  }catch(e){online=false;lastError=String(e.message||e);notify();return false;}
 }
 async function flush(){
  if(saving)return saving;
  saving=(async()=>{
   if(!dirty)return true;
   const snapshot=hotkeys.bindings();
   for(let attempt=0;attempt<4;attempt++){
    try{
     const r=await request({method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({expected_revision:revision,section:'hotkeys',values:hotkeys.toWire(snapshot)})});
     revision=Number(r.revision)||revision+1;online=true;lastError='';
     if(JSON.stringify(hotkeys.bindings())===JSON.stringify(snapshot))dirty=false;
     persist();notify();return !dirty;
    }catch(e){
     if(e.status!==409){online=false;lastError=String(e.message||e);notify();return false;}
     try{const r=await request();revision=Number(r.revision)||0;online=true;}
     catch(err){online=false;lastError=String(err.message||err);notify();return false;}
    }
   }
   lastError='儲存衝突，請重試';notify();return false;
  })();
  try{return await saving;}finally{saving=null;}
 }
 const ready=pull();
 async function save(bindings){
  const valid=hotkeys.validate(bindings);if(!valid.ok)return {...valid,synced:false};
  hotkeys.setBindings(bindings);dirty=true;persist();notify();
  await ready;
  const synced=await flush();return {ok:true,synced,status:state()};
 }
 window.AxisFlowHotkeySync=Object.freeze({API,ready,state,save,pull,flush,subscribe(fn){observers.add(fn);return ()=>observers.delete(fn);}});
 window.addEventListener('online',()=>{void pull();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void pull();});
})();
