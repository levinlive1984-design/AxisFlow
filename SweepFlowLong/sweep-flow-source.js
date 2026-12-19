/* AxisFlow network adapter. Preserves original scanner's TradingView PIONEX universe,
   contract symbol mapping, Worker R2 cache-first strategy, serial >=1100ms live refresh,
   Retry-After 429 cooloff. No cross-exchange proxies and no embedded secrets. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
const BASE=String(g.SSTATE_CONFIG?.workerUrl||'').replace(/\/$/,'');
const TV='https://scanner.tradingview.com/crypto/scan';
const Identity=g.AxisFlowSymbol||{directory:()=>({resolve:()=>null}),fromContract:s=>String(s).replace(/_USDT_PERP$/,'')};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function fetchJson(url,options={},timeout=16000){const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);try{const res=await fetch(url,{cache:'no-store',...options,signal:ctrl.signal});let data;try{data=await res.json();}catch(_){data=null;}
 return {ok:res.ok,status:res.status,data,retryAfter:Number(res.headers.get('Retry-After')||data?.retryAfter)||0};}
 catch(e){return {ok:false,status:0,error:e.name==='AbortError'?'請求逾時':String(e.message||e)};}finally{clearTimeout(timer);}}
async function catalog(){const r=await fetchJson(BASE+'/api/monitor/symbols',{},8000);const rows=Array.isArray(r.data?.symbols)?r.data.symbols:[];return {directory:Identity.directory(rows),rows,ok:r.ok};}
async function universe(onProgress=()=>{},shouldStop=()=>false){if(!BASE)throw Error('config.js 未設定 workerUrl');const catalogJob=catalog();let start=0,total=Infinity;const size=400,found=new Map();
 while(start<total&&!shouldStop()){const body={filter:[{left:'exchange',operation:'equal',right:'PIONEX'}],options:{lang:'en'},columns:['name','description','exchange','close','open','high','low'],range:[start,start+size-1]};
  const r=await fetchJson(TV,{method:'POST',mode:'cors',headers:{Accept:'application/json','Content-Type':'text/plain'},body:JSON.stringify(body)},24000);
  if(!r.ok||!Array.isArray(r.data?.data)){const fallback=await catalogJob;if(!fallback.rows.length)throw Error('TradingView / Worker Pionex 清單均無法讀取：'+(r.error||'HTTP '+r.status));onProgress('TradingView 清單不可用，改用同一 Worker 官方合約清單（現價欄改用已收盤價格）');const items=fallback.rows.filter(x=>/^[A-Z0-9]{1,32}_USDT_PERP$/.test(String(x.symbol||''))&&(!x.status||['TRADING','ACTIVE','ONLINE'].includes(String(x.status).toUpperCase()))&&x.active!==false&&x.enable!==false).map(x=>({symbol:x.symbol,base:Identity.fromContract(x.symbol),ticker:null,price:null}));return {items,catalogOk:true,fallback:true};}total=Number.isFinite(+r.data.totalCount)?+r.data.totalCount:start+r.data.data.length;
  for(const row of r.data.data){const ticker=String(row.s||'').toUpperCase();if(!ticker.startsWith('PIONEX:')||!ticker.endsWith('USDT.P'))continue;const base=ticker.slice(7,-6);if(!/^[A-Z0-9]{1,30}$/.test(base))continue;
   found.set(ticker,{base,ticker,symbol:(base==='CL'?'WTI':base)+'_USDT_PERP',price:Number(row.d?.[3])||null});}
  start+=r.data.data.length;onProgress(`取得派網 USDT PERP 清單：${start}/${total}，${found.size} 檔`);if(!r.data.data.length)break;}
 const c=await catalogJob;for(const item of found.values()){const full=c.directory.resolve(item.base);if(full)item.symbol=full;item.base=Identity.fromContract(item.symbol);}
 return {items:[...found.values()].sort((a,b)=>a.base.localeCompare(b.base)),catalogOk:c.ok};}
const q=(symbol,extra='')=>`${BASE}/api/monitor/klines?symbol=${encodeURIComponent(symbol)}&interval=1D&limit=300${extra}`;
function parse(data){const bars=SF.norm(data?.klines||data?.data?.klines||[]);let at=Date.parse(data?.fetched_at||data?.stored_at||'');if(!Number.isFinite(at)&&bars.length)at=bars.at(-1).t+432e5;return {bars,at:Number.isFinite(at)?at:0,source:data?.source||''};}
async function readCache(symbol){const r=await fetchJson(q(symbol,'&cache_only=1'),{},10000);const d=parse(r.data);return {ok:r.ok&&d.bars.length>=30,status:r.status,bars:d.bars,at:d.at,source:'cache',error:r.error};}
let queue=Promise.resolve(),nextAt=0,coolUntil=0,errors429=0;
function resetRate(){queue=Promise.resolve();nextAt=0;coolUntil=0;errors429=0;}
function liveRefresh(symbol,{shouldStop=()=>false,onStatus=()=>{},gapMs=1100,minCool=65000,max429=3}={}){const task=async()=>{let attempts=0;while(!shouldStop()){
  const wait=Math.max(nextAt,coolUntil)-Date.now();if(wait>0){onStatus(`Pionex 限流保護，等待 ${Math.ceil(wait/1000)} 秒`);for(let left=wait;left>0&&!shouldStop();left-=350)await delay(Math.min(left,350));}
  if(shouldStop())return {ok:false,error:'已停止'};nextAt=Date.now()+gapMs;
  const r=await fetchJson(q(symbol,'&refresh=1'),{},17000);
  if(r.status===429){attempts++;errors429++;coolUntil=Date.now()+Math.max(minCool,r.retryAfter*1000);onStatus(`Worker 回 429（${attempts}/${max429}），已進入冷卻`);if(attempts>=max429)return {ok:false,limited:true,status:429,error:'連續 429，已停止補抓'};continue;}
  if(r.ok){errors429=0;const d=parse(r.data);if(d.bars.length>=30)return {ok:true,bars:d.bars,at:d.at,source:r.data?.source==='R2_STALE'?'stale':'live'};}
  return {ok:false,status:r.status,error:r.error||`HTTP ${r.status} / K線不足`};}
  return {ok:false,error:'已停止'};};
 const p=queue.then(task,task);queue=p.catch(()=>{});return p;}
SF.marketSource={BASE,universe,readCache,liveRefresh,resetRate,fetchJson,parse};
})(typeof window!=='undefined'?window:globalThis);
