/* Drawing manager v2.0.0 — list and clear only per-symbol drawings; workspace stays intact. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),api=window.DrawingWorkspace;
 if(!api)return;
 const modal=$('dwManageModal'),status=$('dwManagerStatus'),list=$('dwManagerList');
 const clear=()=>{modal.hidden=true;};
 const selected=new Set();let deleting=false;
 const selectAll=$('dwManagerSelectAll'),batch=$('dwManagerBatchDelete');
 function updateSelection(){
   const checks=[...list.querySelectorAll('input[data-dw-symbol]')];
   const checked=checks.filter(c=>c.checked);
   batch.disabled=deleting||checked.length===0;
   batch.textContent=`清除勾選 (${checked.length})`;
   selectAll.disabled=deleting||checks.length===0;
   selectAll.checked=checks.length>0&&checked.length===checks.length;
   selectAll.indeterminate=checked.length>0&&checked.length<checks.length;
 }
 selectAll.addEventListener('change',()=>{
   for(const box of list.querySelectorAll('input[data-dw-symbol]')){
     box.checked=selectAll.checked;
     if(box.checked)selected.add(box.dataset.dwSymbol);else selected.delete(box.dataset.dwSymbol);
   }updateSelection();
 });
 batch.addEventListener('click',async()=>{
   if(deleting)return;
   const symbols=[...list.querySelectorAll('input[data-dw-symbol]:checked')].map(c=>c.dataset.dwSymbol);
   if(!symbols.length||!confirm(`確定清除已勾選的 ${symbols.length} 個幣種所有繪圖記憶？\n只清除繪圖及 HA 延伸，不會刪除監控清單。`))return;
   deleting=true;updateSelection();let okCount=0,failed=[];
   for(let i=0;i<symbols.length;i++){
     status.textContent=`正在清除 ${i+1}/${symbols.length}：${symbols[i]}`;
     try{if(await api.clearSymbol(symbols[i]))okCount++;else failed.push(symbols[i]);}
     catch(e){failed.push(symbols[i]);}
     selected.delete(symbols[i]);
   }
   deleting=false;
   await render();
   status.textContent=`已清除並同步 R2：${okCount} 檔`+(failed.length?`；${failed.length} 檔未確認同步（請重新整理遠端清單後重試）：${failed.join('、')}`:'');
 });
 const fillRisk=()=>{const d=window.LIQ_WORKSPACE?.getDefaultRisk?.();if(!d)return;$('dwDefaultRisk1').value=d.riskAmount1;$('dwDefaultRisk2').value=d.riskAmount2;};
 $('dwDefaultRiskSave')?.addEventListener('click',async()=>{const data={riskAmount1:Number($('dwDefaultRisk1').value),riskAmount2:Number($('dwDefaultRisk2').value)};const ok=await window.LIQ_WORKSPACE?.setDefaultRisk?.(data);$('dwDefaultRiskStatus').textContent=!ok?.valid?'請輸入兩個有效且大於 0 的金額':ok.synced?'止損金額已存入獨立 R2 設定；新畫部位將使用此金額':'止損金額已存本機，R2 尚未同步成功；連線恢復後重試';});
 async function render(){list.replaceChildren();status.textContent='正在讀取 R2 與本機繪圖…';
   const rows=await api.listRemote();status.textContent=rows.length?`共有 ${rows.length} 個具備繪圖記憶的標的`:'沒有可列出的繪圖記憶（遠端若未部署，請檢查 Worker）';
   const present=new Set(rows.map(x=>x.symbol));for(const id of selected)if(!present.has(id))selected.delete(id);
   for(const x of rows){const row=document.createElement('div');row.className='dw-manager-item';
     const cb=document.createElement('input');cb.type='checkbox';cb.className='dw-manager-checkbox';cb.dataset.dwSymbol=x.symbol;
     cb.setAttribute('aria-label','選取 '+window.AxisFlowSymbol.fromContract(x.symbol)+' 繪圖記憶');cb.checked=selected.has(x.symbol);
     cb.addEventListener('change',()=>{if(cb.checked)selected.add(x.symbol);else selected.delete(x.symbol);updateSelection();});
     const info=document.createElement('span');info.textContent=`${window.AxisFlowSymbol.fromContract(x.symbol)}｜${x.count||0} 個｜${x.updatedAt?new Date(x.updatedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'本機資料'}`;
     const del=document.createElement('button');del.type='button';del.textContent='清除該幣';del.title='僅清除此幣的繪圖及 HA 延伸，不影響監控清單與視窗';
     del.addEventListener('click',async()=>{if(!confirm('確定清空 '+window.AxisFlowSymbol.fromContract(x.symbol)+' 所有繪圖記憶？\n不會刪除監控清單或圖表視窗。'))return;
       del.disabled=true;const ok=await api.clearSymbol(x.symbol);status.textContent=ok?'已清除並寫入 R2':'尚未確認清除已同步 R2（請重新整理後重試）';await render();});
     const chartId=window.LIQ_CHART_API?.getIdForContract?.(x.symbol);
     if(chartId){
       const show=document.createElement('button');show.type='button';show.textContent='開啟圖表';
       show.addEventListener('click',()=>{window.LIQ_WORKSPACE?.addWindow?.(chartId);modal.hidden=true;});
       row.append(cb,info,show,del);
     }else row.append(cb,info,del);
     list.append(row);
   }updateSelection();
 }
 // Shared keyboard shortcuts, displayed below the drawing-memory management section.
 const hotkeys=window.AxisFlowHotkeys,hotkeySync=window.AxisFlowHotkeySync;
 const hotkeyList=$('dwHotkeyList'),hotkeyStatus=$('dwHotkeyStatus'),hotkeySave=$('dwHotkeySave');
 let hotkeyDraft=hotkeys?.bindings?.()||{},hotkeyChanged=false,hotkeyBusy=false;
 const hotkeyMessage=(message,error=false)=>{if(hotkeyStatus){hotkeyStatus.textContent=message;hotkeyStatus.classList.toggle('is-error',error);}};
 function updateHotkeyMessage(){
   if(hotkeyChanged){hotkeyMessage('有尚未儲存的鍵位；按「儲存快捷鍵」後才會同步所有設備。');return;}
   const info=hotkeySync?.state?.();
   hotkeyMessage(info?.dirty?'鍵位已套用本機，但尚未寫入 R2；請重試儲存。':info?.online?'快捷鍵已與 R2 同步，可以跨設備使用。':'無法連接 R2'+(info?.error?'：'+info.error:'；目前使用本機設定。'),!info?.online||!!info?.dirty);
 }
 function updateHotkeyHelp(){
   const help=$('dwHotkeyHelp');if(!help||!hotkeys)return;
   const key=id=>hotkeys.display(hotkeyDraft[id]);
   help.textContent='點擊按鍵框後，直接按下新鍵。'+key('focusCustom')+' 顯示並聚焦自由清單，再按一次隱藏並回到先前的圖表或主清單。清單已顯示時，先按此鍵聚焦。'+key('focusMarket')+' 聚焦右側主清單。圖表有焦點時用 '+key('navLeft')+'／'+key('navRight')+' 切換週期，按 '+key('drawHorizontal')+' 畫水平線、按 '+key('priceAlert')+' 設定價格提醒。清單有焦點時按住 '+key('cycleHold')+' 再按左右鍵暫時切週期，放開後恢復清單焦點。支援單鍵與 Shift + 鍵，Ctrl 吸附、Esc 取消、Ctrl+Z 復原維持原樣。';
 }
 function renderHotkeys(){
   updateHotkeyHelp();
   if(!hotkeys||!hotkeyList)return;
   hotkeyList.replaceChildren();let lastGroup='';
   for(const item of hotkeys.items){
     if(item.group!==lastGroup){lastGroup=item.group;const h=document.createElement('h4');h.className='dw-hotkey-group';h.textContent=item.group;hotkeyList.append(h);}
     const row=document.createElement('label');row.className='dw-hotkey-row';
     const title=document.createElement('span');title.textContent=item.name;
     const key=document.createElement('input');key.type='text';key.readOnly=true;key.spellcheck=false;key.value=hotkeys.display(hotkeyDraft[item.id]);key.title='點一下後，直接按下要使用的快捷鍵';key.setAttribute('aria-label',item.name+' 快捷鍵');key.dataset.hotkeyAction=item.id;
     key.addEventListener('keydown',ev=>{
       ev.preventDefault();ev.stopPropagation();
       if(ev.key==='Escape'){key.blur();return;}
       if(ev.repeat||ev.isComposing||['Control','Alt','Meta'].includes(ev.key)||(ev.key==='Shift'&&item.id!=='cycleHold'))return;
       const next=hotkeys.fromEvent(ev);
       if(!next){hotkeyMessage('這個按鍵不支援。暫時操作圖表鍵可單獨設定 Shift；其他鍵可用單鍵或 Shift＋單鍵。',true);return;}
       const candidate={...hotkeyDraft,[item.id]:next},valid=hotkeys.validate(candidate);
       if(!valid.ok){hotkeyMessage(valid.error,true);return;}
       hotkeyDraft=candidate;hotkeyChanged=true;key.value=hotkeys.display(next);key.classList.add('is-pending');updateHotkeyHelp();updateHotkeyMessage();
     });
     row.append(title,key);hotkeyList.append(row);
   }
   updateHotkeyMessage();
 }
 hotkeySync?.subscribe?.(()=>{if(!hotkeyChanged){hotkeyDraft=hotkeys.bindings();renderHotkeys();}else updateHotkeyMessage();});
 hotkeys?.subscribe?.(()=>{if(!hotkeyChanged){hotkeyDraft=hotkeys.bindings();renderHotkeys();}});
 $('dwHotkeyDefault')?.addEventListener('click',()=>{hotkeyDraft={...hotkeys.defaults};hotkeyChanged=true;renderHotkeys();});
 $('dwHotkeyReload')?.addEventListener('click',async()=>{
   if(hotkeyBusy)return;
   if(hotkeyChanged&&!confirm('放棄目前尚未儲存的快捷鍵變更，重新讀取 R2 嗎？'))return;
   hotkeyBusy=true;const ok=await hotkeySync.pull();hotkeyBusy=false;
   if(ok){hotkeyDraft=hotkeys.bindings();hotkeyChanged=false;renderHotkeys();}
   else updateHotkeyMessage();
 });
 hotkeySave?.addEventListener('click',async()=>{
   if(hotkeyBusy)return;
   const valid=hotkeys.validate(hotkeyDraft);if(!valid.ok){hotkeyMessage(valid.error,true);return;}
   hotkeyBusy=true;hotkeySave.disabled=true;
   const result=await hotkeySync.save(hotkeyDraft);
   hotkeyBusy=false;hotkeySave.disabled=false;
   if(result.ok){hotkeyChanged=false;hotkeyDraft=hotkeys.bindings();renderHotkeys();
    hotkeyMessage(result.synced?'快捷鍵已成功寫入 R2；其他設備重新開啟網頁即可使用。':'鍵位已套用並保存在本機，R2 尚未同步；請檢查 Worker 部署與網路後重試。',!result.synced);
   }else hotkeyMessage(result.error||'無效的快捷鍵',true);
 });
 renderHotkeys();
 $('drawingManageButton')?.addEventListener('click',()=>{modal.hidden=false;fillRisk();void render();if(!hotkeyChanged){hotkeyDraft=hotkeys?.bindings?.()||{};renderHotkeys();}});
 $('dwManageClose')?.addEventListener('click',clear);
 $('dwManagerRefresh')?.addEventListener('click',()=>void render());
 modal.addEventListener('click',e=>{if(e.target===modal)clear();});
 $('dwPositionModal')?.addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.hidden=true;});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('dwPositionModal').hidden=true;clear();}});
})();
