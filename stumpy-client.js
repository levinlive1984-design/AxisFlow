/* BTC official STUMPY async Worker bridge. No secret is ever included in public JavaScript. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.AxisFlowOfficialStumpy=api;})(typeof window!=='undefined'?window:null,()=>{
 'use strict';
 function server(){const url=String(globalThis.SSTATE_CONFIG?.workerUrl||'').replace(/\/$/,'');if(!/^https:\/\//.test(url))throw Error('AxisFlow STUMPY Worker 尚未設定');return url;}
 async function call(path,options={}){const response=await fetch(server()+path,{mode:'cors',cache:'no-store',...options});let json;try{json=await response.json();}catch(_){throw Error('STUMPY 服務回傳非 JSON');}if(!response.ok||json.ok===false)throw Error(json.error||`STUMPY HTTP ${response.status}`);return json;}
 function validate(result,timeframe){if(!result||!String(result.engine).startsWith('official-stumpy-')||result.timeframe!==timeframe||!Array.isArray(result.bars)||result.bars.length!==8||!Number.isFinite(result.historicalRatePct)||!Number.isInteger(result.samples)||result.samples<1||result.historicalRatePct<0||result.historicalRatePct>100||!Number.isInteger(result.riseCount)||result.riseCount<0||result.riseCount>result.samples)throw Error('STUMPY 回傳資料驗證失敗');return result;}
 async function predict(rows,timeframe,{signal,onProgress=()=>{}}={}){
  if(!['4H','1D','1W'].includes(timeframe))throw Error('不支援的週期');
  if(!Array.isArray(rows)||rows.length<33)throw Error('BTC 歷史 K 線不足');
  const minimal=rows.map(x=>({time:x.time,open:x.open,high:x.high,low:x.low,close:x.close}));
  const job=await call('/api/monitor/stumpy/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({symbol:'BTC',timeframe,rows:minimal}),signal});
  if(!/^[a-f\d-]{36}$/i.test(job.jobId||''))throw Error('STUMPY 任務 ID 格式錯誤');
  const start=Date.now();let tries=0;
  while(Date.now()-start<9*60*1000){
   if(signal?.aborted)throw Error('已取消 STUMPY 請求');
   await new Promise((resolve,reject)=>{let onAbort=()=>{};const timer=setTimeout(()=>{signal?.removeEventListener('abort',onAbort);resolve();},2000);onAbort=()=>{clearTimeout(timer);signal?.removeEventListener('abort',onAbort);reject(Error('已取消 STUMPY 請求'));};signal?.addEventListener('abort',onAbort,{once:true});});
   const state=await call('/api/monitor/stumpy/jobs/'+job.jobId,{signal});
   if(state.status==='ready')return validate(state.result,timeframe);
   if(state.status==='error')throw Error(state.error||'STUMPY 計算失敗');
   tries++;if(tries%10===0)onProgress('STUMPY 官方 Python 計算中…');
  }
  throw Error('STUMPY 等候逾時；請查閱 GitHub Actions');
 }
 return Object.freeze({predict,validate});
});
