/* Isolated scanner controller. Does not touch original AxisFlow app/cache/localStorage. */
(function(g){'use strict';const SF=g.SweepFlow;const $=id=>document.getElementById(id);
const state={items:[],results:new Map(),candles:new Map(),queue:[],failed:[],running:false,stop:false,selected:null,filter:'ALL',sort:'stage',reverse:false,logs:[],done:0,total:0,tests:false,blocked:false};
const stageRank={ENTRY:0,PULLBACK:1,TURN:2,SWEEP:3,INVALID:4,NONE:5,UNKNOWN:6};
function log(msg){state.logs.push(`${SF.ui.date(Date.now())} ${msg}`);state.logs=state.logs.slice(-120);$('logs').textContent=state.logs.join('\n');}
function status(msg){$('status').textContent=msg;}
function options(){const tol=+($('tolerance').value||0.10)/100,near=+($('near').value||0.60)/100,fresh=+($('fresh').value||720);if(!(tol>.00001&&tol<=.01&&near>=0&&near<.10&&fresh>=5))throw Error('請檢查頂底齊容差／回踩距離／資料年齡');return {tol,pullbackNear:near,freshMs:fresh*60e3};}
function buttonState(){ $('run').disabled=state.running;$('stop').disabled=!state.running;$('resume').disabled=state.running||!state.queue.length;$('recalc').disabled=state.running||!state.candles.size;$('csv').disabled=!state.results.size;
 $('done').textContent=state.done;$('total').textContent=state.total||'—';$('progress').max=Math.max(1,state.total);$('progress').value=state.done;}
function sorted(){const term=$('search').value.trim().toUpperCase(),highOnly=$('highOnly').checked;let arr=[...state.results.values()].filter(r=>(state.filter==='ALL'||r.result?.state===state.filter)&&(!term||r.item.base.includes(term)||r.item.symbol.includes(term))&&(!highOnly||['ENTRY','PULLBACK','TURN'].includes(r.result?.state)));
 arr.sort((a,b)=>{let d=0;if(state.sort==='symbol')d=a.item.base.localeCompare(b.item.base);else if(state.sort==='price')d=(a.item.price??a.result?.closedPrice??0)-(b.item.price??b.result?.closedPrice??0);else if(state.sort==='swept')d=(a.result?.swept?.length||0)-(b.result?.swept?.length||0);else if(state.sort==='reclaimed')d=(a.result?.reclaimed?.length||0)-(b.result?.reclaimed?.length||0);else if(state.sort==='score')d=(b.result?.score||0)-(a.result?.score||0);else d=(stageRank[a.result?.state]??9)-(stageRank[b.result?.state]??9);return (state.reverse?-d:d)||a.item.base.localeCompare(b.item.base);});return arr;}
function render(){const arr=sorted();$('rows').innerHTML=SF.ui.table(arr,state.selected);$('matched').textContent=arr.length;
 const counts={SWEEP:0,TURN:0,PULLBACK:0,ENTRY:0};for(const r of state.results.values())if(counts[r.result?.state]!=null)counts[r.result.state]++;
 for(const [name,count] of Object.entries(counts)){$('count-'+name).textContent=count;}$('split').textContent=Object.values(counts).join(' / ');
 document.querySelectorAll('.filter-chip').forEach(b=>{b.classList.toggle('active',b.dataset.filter===state.filter);b.setAttribute('aria-pressed',b.dataset.filter===state.filter?'true':'false');});
 buttonState();}
function detail(){const r=state.results.get(state.selected);if(!r){$('detail-title').textContent='選取標的';$('detail-body').innerHTML='<div class="empty-chart">點擊表格內的標的，即可查看底齊及掃、轉、回、進事件。</div>';return;}
 const a=r.result||{},lab=SF.ui.names[a.state]||'—',html=SF.ui.esc;
 $('detail-title').innerHTML=`${html(r.item.base)} <span class="mini-status">${SF.ui.badge(a.state)}</span>`;
 $('detail-body').innerHTML=`<div class="detail-grid"><div class="detail-kv"><span>當前程序</span><strong>${lab}</strong></div><div class="detail-kv"><span>掃破層數</span><strong>${a.swept?.length||0} 層</strong></div><div class="detail-kv"><span>已收回</span><strong>${a.reclaimed?.length||0} / ${a.broken?.length||0}</strong></div><div class="detail-kv"><span>進場確認</span><strong>${a.entryPrice?SF.ui.fmt(a.entryPrice):'待確認'}</strong></div></div>
 <div class="reason-detail">${html(a.reason||r.error||'—')}</div>${SF.ui.chart(a)}<div class="info-line">已收盤K：${SF.ui.date(a.lastTime)}（台北時間） · 資料：${html(r.source||'—')} · ${html(a.mssSource||'')} · ${a.coverage?.length?'覆蓋 '+SF.ui.date(a.coverage[0])+' ～ '+SF.ui.date(a.coverage[1]):''}</div>`;
}
function consume(item,got,opts){const result=SF.analyze(got.bars,opts);const stale=got.source==='stale'||Date.now()-got.at>opts.freshMs||(result.lastTime&&Date.now()-result.lastTime>4*864e5);result.score=SF.structureScore(result);const saved={item,result,source:stale?'stale':got.source,stale,at:got.at};state.results.set(item.symbol,saved);state.candles.set(item.symbol,got.bars);if(!state.selected)state.selected=item.symbol;}
async function pooled(tasks,limit,fn){let cursor=0;await Promise.all(Array.from({length:limit},async()=>{while(!state.stop){const i=cursor++;if(i>=tasks.length)return;await fn(tasks[i]);}}));}
async function phase2(opts){while(state.queue.length&&!state.stop){const job=state.queue[0];status(`更新 ${job.item.base} 日線｜剩餘 ${state.queue.length} 檔（Worker 逐筆保護）`);
 const got=await SF.marketSource.liveRefresh(job.item.symbol,{shouldStop:()=>state.stop,onStatus:status});if(state.stop)break;
 if(!got.ok){if(got.limited){state.blocked=true;log('Worker 多次 429；已停止後續補抓，請稍後按「繼續補抓」');break;}
  state.failed.push({item:job.item,error:got.error});if(!state.results.has(job.item.symbol))state.results.set(job.item.symbol,{item:job.item,source:'error',result:{state:'UNKNOWN',reason:got.error}});log(`${job.item.base}：${got.error}`);
 }else consume(job.item,got,opts);
 state.queue.shift();state.done++;render();if(state.selected===job.item.symbol)detail();}
}
async function start(resume=false){if(state.running)return;let opts;try{opts=options();}catch(e){status(e.message);return;}
 state.running=true;state.stop=false;state.blocked=false;state.tests=false;SF.marketSource.resetRate();if(!resume){state.items=[];state.results.clear();state.candles.clear();state.queue=[];state.failed=[];state.done=0;state.selected=null;state.logs=[];state.total=0;}
 $('demo-badge').hidden=true;render();
 try{if(!resume){status('取得 Pionex 交易清單及 Worker 官方合約代號…');const out=await SF.marketSource.universe(status,()=>state.stop);state.items=out.items;
 const only=$('only').value.trim().toUpperCase().split(/[\s,，;]+/).filter(Boolean);if(only.length)state.items=state.items.filter(item=>only.includes(item.base)||only.includes(item.symbol));state.total=state.items.length;if(!out.catalogOk)log('Worker 合約清單未成功讀取，沿用 TradingView ticker 對照');
 if(!state.total){status('清單沒有符合的標的');return;}buttonState();
 status(`第一階段：讀取 ${state.total} 檔 Worker R2 快取，不打 Pionex`);
 await pooled(state.items,6,async item=>{const got=await SF.marketSource.readCache(item.symbol);
 if(state.stop)return;const age=Date.now()-got.at;const closed=SF.latestClosed(got.bars),barAge=closed.length?Date.now()-closed.at(-1).t:Infinity;const old=age>opts.freshMs||barAge>4*864e5;
 if(got.ok){consume(item,{...got,source:old?'stale':'cache'},opts);if(!old)state.done++;else state.queue.push({item});}
 else state.queue.push({item});
 if((state.done+state.queue.length)%8===0){render();status(`已檢查 ${state.done+state.queue.length}/${state.total}｜有效 ${state.done}｜待更新 ${state.queue.length}`);}});
 state.queue.sort((a,b)=>(state.candles.has(a.item.symbol)?0:1)-(state.candles.has(b.item.symbol)?0:1)||a.item.base.localeCompare(b.item.base));render();detail();}
 if(!state.stop&&state.queue.length)await phase2(opts);
 status(state.stop?`已停止，保留 ${state.queue.length} 檔待續抓`:state.blocked?`Worker 限流，保留 ${state.queue.length} 檔待續抓`:`掃描完畢 ${state.done}/${state.total}｜失敗 ${state.failed.length}`);
 }catch(e){status('掃描失敗：'+e.message);log(e.stack||e.message);}finally{state.running=false;render();detail();}}
function recalc(){let opts;try{opts=options();}catch(e){status(e.message);return;}
 for(const item of state.items){const bars=state.candles.get(item.symbol);if(!bars)continue;const old=state.results.get(item.symbol);consume(item,{bars,at:old?.at||Date.now(),source:old?.source||'cache'},opts);}
 render();detail();status(`已重算 ${state.candles.size} 檔（未重新呼叫 API）`);}
function download(){const content=SF.ui.csv(sorted()),blob=new Blob([content],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`AxisFlow_SweepFlow_${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
/* Obvious, isolated deterministic QA scenario, NEVER presented as market data. */
function demo(){if(state.running)return;state.tests=true;state.items=[];state.results.clear();state.candles.clear();state.queue=[];state.failed=[];state.done=0;state.selected=null;const cases=['MOCK-ENTRY','MOCK-PULLBACK','MOCK-TURN','MOCK-SWEEP','MOCK-NONE','MOCK-INVALID'];
 for(const [i,id] of cases.entries()){const item={base:id,symbol:id,price:100+i},res=SF.qa?.scenario?.(i)||{state:'UNKNOWN',reason:'尚未載入測試資料'};res.score=SF.structureScore({...res,dataValid:true});state.items.push(item);state.results.set(id,{item,result:res,source:'測試資料',at:Date.now()});state.candles.set(id,res.bars||[]);}
 state.done=cases.length;state.total=cases.length;state.selected=cases[0];$('demo-badge').hidden=false;status('展示模式：所有數據均為假設測資，不能作為真實訊號');render();detail();}
function init(){document.querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>{state.filter=b.dataset.filter;render();}));
 $('search').addEventListener('input',render);$('highOnly').addEventListener('change',render);
 $('run').addEventListener('click',()=>start());$('stop').addEventListener('click',()=>{state.stop=true;status('停止中，完成正在進行的請求後保留待辦清單');});$('resume').addEventListener('click',()=>start(true));$('recalc').addEventListener('click',recalc);$('csv').addEventListener('click',download);$('demo').addEventListener('click',demo);
 $('rows').addEventListener('click',e=>{const tr=e.target.closest('tr[data-symbol]');if(tr){state.selected=tr.dataset.symbol;render();detail();document.querySelector('#detail-panel').scrollIntoView({block:'nearest',behavior:'smooth'});}});
 $('rows').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const tr=e.target.closest('tr[data-symbol]');if(tr){e.preventDefault();state.selected=tr.dataset.symbol;render();detail();}});
 document.querySelectorAll('th[data-sort]').forEach(h=>h.addEventListener('click',()=>{state.reverse=state.sort===h.dataset.sort?!state.reverse:false;state.sort=h.dataset.sort;render();}));
 render();detail();}
SF.app={state,start,recalc,demo,render,detail,init};if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof window!=='undefined'?window:globalThis);
