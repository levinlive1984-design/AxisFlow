/* Multi-Asset Liquidity Radar v1.8.2 · SState Monitor shared Telegram price alerts.
 * No credentials or Telegram endpoints are stored in this browser script.
 * All persistence, Cron checks, Telegram delivery and one-shot deletion
 * remain in the existing SStateMarketTerminal Cloudflare Worker.
 */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 // The market context is asynchronous since workspace/R2 restore (v1.7).
 // Bind only AFTER app.js has created it; never silently abandon bell listeners.
 let ctx=null,records=[];
 const worker=String(window.SSTATE_CONFIG?.workerUrl||'').replace(/\/$/,'');
 const state={alerts:new Map(),telegramConfigured:null,activeSymbol:'',busy:false,refreshing:false,checking:false,toastTimer:null};
 // Resolve on demand: members added to the PERP custom list must work too.
 const bySymbol={get(symbol){return records.find(r=>String(r.s?.pionex||'').toUpperCase()===symbol);}};
 let initialized=false;
 const formatPrice=n=>{
   const x=Number(n); if(!Number.isFinite(x)||x<=0)return '—';
   if(x>=100)return x.toLocaleString('en-US',{maximumFractionDigits:4});
   if(x>=1)return x.toLocaleString('en-US',{maximumFractionDigits:6});
   if(x>=.001)return x.toLocaleString('en-US',{maximumFractionDigits:9});
   return x.toLocaleString('en-US',{maximumFractionDigits:15});
 };
 function toast(message,error=false){const el=$('liq-alert-toast');if(!el)return;el.textContent=message;el.classList.toggle('error',error);el.hidden=false;clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.hidden=true,4200);}
 async function api(path,options={}){
   if(!worker)throw Error('SState config.js 尚未設定 Cloudflare Worker');
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
   try{
     const res=await fetch(worker+path,{cache:'no-store',...options,signal:ctrl.signal,headers:{'Content-Type':'application/json',...(options.headers||{})}});
     let body=null;try{body=await res.json();}catch(_){/* Some failures are not JSON */}
     if(!res.ok||body?.ok===false)throw Error(body?.error||body?.message||'HTTP '+res.status);
     return body||{};
   }finally{clearTimeout(timer);}
 }
 function normalizeAlert(row){
   const symbol=String(row?.symbol||'').trim().toUpperCase(),price=Number(row?.target_price);
   if(!symbol||!Number.isFinite(price)||price<=0)return null;
   return {id:String(row.id||''),symbol,type:row.type==='SPOT'?'SPOT':'PERP',target_price:price,direction:String(row.direction||'').toUpperCase()==='BELOW'?'BELOW':'ABOVE',source:(row.source==='MA3_LIVE'||row.source==='MA3_4H')?'MA3_LIVE':'PRICE',note:String(row.note||''),armed:row.armed===true,last_price:Number(row.last_price)||null,pending_baseline:(row.source==='MA3_LIVE'||row.source==='MA3_4H')&&!(Number(row.last_price)>0)};
 }
 function setAlerts(rows){state.alerts=new Map((Array.isArray(rows)?rows:[]).map(normalizeAlert).filter(Boolean).map(x=>[x.symbol,x]));refreshBells();}
 // The bell hint always names the key that is bound right now in the settings page.
 const alertKey=()=>{const keys=window.AxisFlowHotkeys;return keys?.display(keys.bindings().priceAlert)||'C';};
 function refreshBells(){
   const key=alertKey();
   // The same contract may appear in both the market and custom lists. Their
   // buttons share one Worker record; mirrored DOM rows are read-only views.
   for(const bell of document.querySelectorAll('.liq-alert-bell')){
     const symbol=String(bell.dataset.alertSymbol||'').toUpperCase();if(!symbol)continue;
     const alert=state.alerts.get(symbol),name=window.AxisFlowSymbol.fromContract(symbol);
     bell.classList.toggle('active',Boolean(alert));
     const label=alert?`${name} · 提醒啟用中\n${alert.source==='MA3_LIVE'?'日 MA3(即時)':'現價'} ${alert.direction==='BELOW'?'下穿':'上穿'} ${formatPrice(alert.target_price)}${alert.note?'\n備註：'+alert.note:''}${alert.pending_baseline?'\n等待即時 MA3 基準':''}\n如需修改，請在圖表選定價位後按 ${key}`:`${name} · 尚無提醒\n請在圖表選定價位後按 ${key} 新增`;
     bell.title=label;bell.setAttribute('aria-label',label);
   }
 }
 function serviceStatus(msg,error=false){const el=$('liq-alert-service');el.textContent=msg;el.classList.toggle('error',error);}
 async function refreshAlerts(silent=true){
   if(state.refreshing)return;
   state.refreshing=true;
   try{
     const out=await api('/api/monitor/alerts');setAlerts(out.alerts||[]);
     state.telegramConfigured=out.telegram_configured!==false;
     if(!state.telegramConfigured){serviceStatus('Worker 尚未讀取到 Telegram Token 或 Chat ID',true);if(!silent)toast('Telegram 尚未配置',true);}
     else if([...state.alerts.values()].some(a=>a.pending_baseline))serviceStatus('MA3 提醒已儲存，但尚未建立有效 MA3 起始值；等候下一次 Cron 取得行情',true);
     else if(out.last_check?.ok===false&&[...state.alerts.values()].some(a=>a.source==='MA3_LIVE'))
       serviceStatus('MA3 Cron 檢查異常：'+String(out.last_check.errors?.[0]||'請查看 Worker /alerts/status'),true);
     else serviceStatus('已連線 SState 原有 Cloudflare／R2 提醒系統');
   }catch(e){serviceStatus('提醒同步失敗：'+e.message,true);if(!silent)toast('提醒同步失敗：'+e.message,true);}
   finally{state.refreshing=false;}
 }
 function currentPrice(symbol){const n=Number(ctx?.getCurrentPrice?.(symbol));return Number.isFinite(n)&&n>0?n:null;}
 function updateHint(){
   const price=currentPrice(state.activeSymbol),target=Number($('liq-alert-target').value),direction=$('liq-alert-direction').value,source=$('liq-alert-source').value;
   const hint=$('liq-alert-hint');
   if(!Number.isFinite(target)||target<=0){hint.textContent='輸入目標價格，並明確選擇上破／下破；不會自動猜方向。';return;}
   if(direction!=='ABOVE'&&direction!=='BELOW'){hint.textContent='請選擇穿越方向：上破＝先在下方再往上；下破＝先在上方再往下。';return;}
   const isAbove=direction==='ABOVE';
   const base=isAbove?`上破 ${formatPrice(target)}：必須先低於目標，再上穿 ≥ ${formatPrice(target)} 才提醒。`:`下破 ${formatPrice(target)}：必須先高於目標，再跌破 ≤ ${formatPrice(target)} 才提醒。`;
   if(source==='MA3_LIVE'){hint.textContent='日 MA3＝（現價＋昨日收盤＋前日收盤）÷3；雲端 Cron 每分鐘確認是否'+(isAbove?'上穿 ':'下穿 ')+formatPrice(target)+'，不需要 4H K 線。';return;}
   if(!price){hint.textContent=base+' 現價尚未取得；雲端將自行確認起始位置。';return;}
   const ready=isAbove?price<target:price>target;
   hint.textContent=base+(ready?' 畫面現價位於起始側；以 Worker 最新報價確認是否啟動。':' 畫面現價已在觸發側，將等待返回起始側後再次穿越，不會立刻誤報。');
 }
 function openModal(symbol,options={}){
   const r=bySymbol.get(symbol);if(!r)return;
   state.activeSymbol=symbol;
   const alert=state.alerts.get(symbol),price=currentPrice(symbol);
   $('liq-alert-symbol').textContent=window.AxisFlowSymbol.fromContract(r.s.pionex);
   $('liq-alert-current').textContent=price?'現價 '+formatPrice(price):'現價尚未就緒';
   const chartPrice=Number(options.price);
   $('liq-alert-target').value=Number.isFinite(chartPrice)&&chartPrice>0?String(Number(chartPrice.toPrecision(12))):alert?String(alert.target_price):'';
   $('liq-alert-direction').value=alert?alert.direction:'';
   $('liq-alert-source').value=alert?.source||'PRICE';
   $('liq-alert-note').value=alert?.note||'';
   $('liq-alert-delete').hidden=!alert;
   $('liq-alert-modal').hidden=false;$('liq-alert-modal').setAttribute('aria-hidden','false');
   positionAlertCard();updateHint();setTimeout(()=>$('liq-alert-target').focus(),20);
 }
 function closeModal(){state.activeSymbol='';$('liq-alert-modal').hidden=true;$('liq-alert-modal').setAttribute('aria-hidden','true');}
 function positionAlertCard(){const card=$('liq-alert-modal').querySelector('.liq-alert-card');if(!card)return;card.style.left=Math.max(8,Math.round((innerWidth-card.offsetWidth)/2))+'px';card.style.top=Math.max(8,Math.round((innerHeight-card.offsetHeight)/2))+'px';}
 function installAlertDrag(){const card=$('liq-alert-modal').querySelector('.liq-alert-card'),header=card?.querySelector('header');if(!header)return;let drag=null;
   header.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,a,input,select'))return;const r=card.getBoundingClientRect();drag={pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:r.left,y:r.top};header.setPointerCapture(e.pointerId);e.preventDefault();});
   header.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointer)return;const maxX=Math.max(8,innerWidth-card.offsetWidth-8),maxY=Math.max(8,innerHeight-card.offsetHeight-8);card.style.left=Math.max(8,Math.min(maxX,drag.x+e.clientX-drag.startX))+'px';card.style.top=Math.max(8,Math.min(maxY,drag.y+e.clientY-drag.startY))+'px';});
   const finish=e=>{if(drag&&e.pointerId===drag.pointer){drag=null;try{if(header.hasPointerCapture(e.pointerId))header.releasePointerCapture(e.pointerId);}catch(_){}}};header.addEventListener('pointerup',finish);header.addEventListener('pointercancel',finish);
   window.addEventListener('resize',()=>{if($('liq-alert-modal').hidden)return;const r=card.getBoundingClientRect();card.style.left=Math.max(8,Math.min(innerWidth-card.offsetWidth-8,r.left))+'px';card.style.top=Math.max(8,Math.min(innerHeight-card.offsetHeight-8,r.top))+'px';});
 }
 function chartSymbolToContract(symbol){const raw=String(symbol||'').trim().toUpperCase();const row=records.find(r=>[r.id,r.s?.id,r.s?.pionex,window.AxisFlowSymbol?.fromContract?.(r.s?.pionex)].some(s=>String(s||'').toUpperCase()===raw));return row?String(row.s.pionex).toUpperCase():null;}
 async function saveAlert(){
   if(state.busy)return;
   const symbol=state.activeSymbol,r=bySymbol.get(symbol);if(!r)return;
   const price=currentPrice(symbol),target=Number($('liq-alert-target').value),direction=$('liq-alert-direction').value;
   const source=$('liq-alert-source').value,note=$('liq-alert-note').value.trim().slice(0,160);
   if(!price){toast('即時現價尚未載入或已過期，請稍候再試',true);return;}
   if(!Number.isFinite(target)||target<=0){toast('請輸入大於 0 的觸發價格',true);$('liq-alert-target').focus();return;}
   if(!['ABOVE','BELOW'].includes(direction)){toast('請明確選擇上破或下破方向',true);$('liq-alert-direction').focus();return;}
   state.busy=true;$('liq-alert-save').disabled=true;$('liq-alert-delete').disabled=true;
   try{
     const out=await api('/api/monitor/alerts',{method:'POST',body:JSON.stringify({symbol,type:'PERP',target_price:target,current_price:price,direction,source,note})});
     const alert=normalizeAlert(out.alert);if(!alert)throw Error('Worker 沒有回傳有效的提醒紀錄');
     state.alerts.set(symbol,alert);state.telegramConfigured=out.telegram_configured!==false;
     refreshBells();closeModal();
     if(!state.telegramConfigured)toast(`${window.AxisFlowSymbol.fromContract(r.s.pionex)} 提醒已儲存，但 Cloudflare 尚未有 Telegram 設定`,true);
     else if(source==='MA3_LIVE'&&out.price_verified===false)toast(window.AxisFlowSymbol.fromContract(r.s.pionex)+' MA3 提醒已儲存，但目前無法取得有效的即時 MA3；雲端將繼續建立基準');
     else toast(`${window.AxisFlowSymbol.fromContract(r.s.pionex)} ${source==='MA3_LIVE'?'日 MA3(即時)':'價格'}${alert.direction==='BELOW'?'下破':'上破'} ${formatPrice(target)} · ${alert.armed?'等待穿越':'等待回到起始側'} · 關閉網頁仍會監控`);
   }catch(e){toast('提醒儲存失敗：'+e.message,true);}
   finally{state.busy=false;$('liq-alert-save').disabled=false;$('liq-alert-delete').disabled=false;}
 }
 async function deleteAlert(){
   if(state.busy)return;
   const symbol=state.activeSymbol,alert=state.alerts.get(symbol),r=bySymbol.get(symbol);
   if(!alert)return;
   state.busy=true;$('liq-alert-delete').disabled=true;$('liq-alert-save').disabled=true;
   try{
     await api('/api/monitor/alerts',{method:'DELETE',body:JSON.stringify({symbol,id:alert.id})});
     state.alerts.delete(symbol);refreshBells();closeModal();toast(`${r?.id||symbol} 價格提醒已刪除`);
   }catch(e){toast('刪除提醒失敗：'+e.message,true);}
   finally{state.busy=false;$('liq-alert-delete').disabled=false;$('liq-alert-save').disabled=false;}
 }
 async function checkAlerts(){
   // The Cloudflare Cron continues without this page. Avoid unnecessary client
   // requests when the page is hidden; browser-side checks match monitor.html.
   if(document.hidden||state.checking||!state.alerts.size)return;
   state.checking=true;
   try{
     const out=await api('/api/monitor/alerts/check',{method:'POST',body:'{}'});
     if(Array.isArray(out.alerts))setAlerts(out.alerts);
     if(out.triggered?.length){
       const labels=out.triggered.map(x=>bySymbol.get(String(x.symbol).toUpperCase())?.id||String(x.symbol).replace(/_USDT_PERP$/,'')).join('、');
       toast(labels+' 價格提醒已觸發 Telegram，並自動取消監控');
     }
   }catch(e){/* Cron continues watching in Cloudflare even when a browser check fails. */console.warn('[Radar Price Alert]',e.message);}
   finally{state.checking=false;}
 }
 function setup(){
   if(initialized)return;
   ctx=window.LIQ_RADAR_ALERT_CONTEXT;
   if(!Array.isArray(ctx?.records))return;
   records=ctx.records;
   initialized=true;
   document.addEventListener('click',e=>{
     const btn=e.target.closest('.liq-alert-bell');if(!btn)return;
     // Read-only status bell. Keep hover / focus tooltip; configure on chart.
     e.preventDefault();e.stopPropagation();btn.focus();
   });
   document.addEventListener('liq-radar-chart-alert-request',e=>{const symbol=chartSymbolToContract(e.detail?.symbol);if(symbol)openModal(symbol,{price:e.detail?.price});});
   installAlertDrag();
   window.AxisFlowHotkeys?.subscribe(refreshBells);
   for(const id of ['liq-crypto-list','liq-custom-list']){const list=$(id);if(list)new MutationObserver(()=>refreshBells()).observe(list,{childList:true,subtree:true});}
   $('liq-alert-close').addEventListener('click',closeModal);
   $('liq-alert-cancel').addEventListener('click',closeModal);
   $('liq-alert-modal').addEventListener('click',e=>{if(e.target.dataset.closeLiqAlert)closeModal();});
   $('liq-alert-target').addEventListener('input',updateHint);
   $('liq-alert-direction').addEventListener('change',updateHint);
   $('liq-alert-source').addEventListener('change',updateHint);
   $('liq-alert-target').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveAlert();}});
   $('liq-alert-save').addEventListener('click',saveAlert);
   $('liq-alert-delete').addEventListener('click',deleteAlert);
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('liq-alert-modal').hidden)closeModal();});
   refreshAlerts();
   // Same intervals as the original SState monitor; checking is optional in tab,
   // whereas Worker Cron handles continuous 1-minute checks when the tab is closed.
   setInterval(()=>{if(!document.hidden)refreshAlerts();},30000);
   setInterval(checkAlerts,10000);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAlerts();});
   window.LIQ_ALERT_TEST={state,normalizeAlert,setAlerts,refreshBells,updateHint,openModal,closeModal,saveAlert,deleteAlert,checkAlerts,currentPrice};
 }
 // app.js dispatches this after asynchronous workspace restore and record creation.
 // Also handle the fast path when app.js was already initialized.
 if(window.LIQ_RADAR_ALERT_CONTEXT)setup();
 else window.addEventListener('liq-radar-alert-context-ready',setup,{once:true});
})();
