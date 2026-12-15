// BTC-only, on-demand bridge between the GitHub Pages chart and the official STUMPY Python runner.
// Secrets remain in Worker/GitHub Actions; no inference or fake probability is generated here.
const PREFIX='btc-stumpy-experiment-v1/';
const JOB=/^[a-f0-9-]{36}$/i;
function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});}
const key=id=>PREFIX+'job/'+id+'.json';
async function load(bucket,id){const obj=await bucket.get(key(id));return obj?JSON.parse(await obj.text()):null;}
async function write(bucket,id,value){await bucket.put(key(id),JSON.stringify(value));}
function verifyRows(rows,tf){
 if(!['4H','1D','1W'].includes(tf)||!Array.isArray(rows)||rows.length>1600||rows.length<(tf==='1W'?33:57))throw Error('BTC '+tf+' K 線資料不足或不合法');
 let time=0;
 for(const r of rows){const t=Number(r.time);const a=['open','high','low','close'].map(k=>Number(r[k]));
  if(!Number.isSafeInteger(t)||t<=time||a.some(v=>!Number.isFinite(v)||v<=0)||a[1]<Math.max(a[0],a[3])||a[2]>Math.min(a[0],a[3]))throw Error('K 線價格或時間不合法');time=t;}
}
function checkOrigin(request,env){
 const origin=request.headers.get('Origin');const allowed=String(env.STUMPY_ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 return !!origin&&allowed.includes(origin);
}
export async function serveStumpyJob(request,env,url){
 const pathname=url.pathname;
 if(!env.JSON_BUCKET)return response({ok:false,error:'STUMPY R2 儲存空間未設定'},503);
 const internal=pathname.match(/^\/api\/internal\/stumpy\/jobs\/([a-f\d-]{36})(?:\/(input))?$/i);
 if(internal){
  if(!env.CALLBACK_TOKEN||request.headers.get('Authorization')!=='Bearer '+env.CALLBACK_TOKEN)return response({ok:false,error:'unauthorized'},401);
  const [,id,op]=internal;const job=await load(env.JSON_BUCKET,id);
  if(!job)return response({ok:false,error:'job not found'},404);
  if(request.method==='GET'&&op==='input')return response({ok:true,timeframe:job.timeframe,rows:job.rows});
  if(request.method==='POST'&&!op){
   const input=await request.json().catch(()=>null);
   if(!input||!['ready','error'].includes(input.status))return response({ok:false,error:'invalid callback'},400);
   if(input.status==='ready'&&(!Array.isArray(input.result?.bars)||input.result.bars.length!==8||!String(input.result.engine).startsWith('official-stumpy-')))return response({ok:false,error:'invalid official result'},400);
   job.status=input.status;job.result=input.status==='ready'?input.result:null;job.error=input.status==='error'?String(input.error||'STUMPY error').slice(0,300):null;
   job.rows=undefined;job.updatedAt=Date.now();await write(env.JSON_BUCKET,id,job);
   return response({ok:true});
  }
  return response({ok:false,error:'method not allowed'},405);
 }
 if(pathname==='/api/monitor/stumpy/jobs'&&request.method==='POST'){
  if(env.STUMPY_PUBLIC_ENABLED!=='true'||!env.STUMPY_GH_TOKEN||!env.STUMPY_GH_REPO)return response({ok:false,error:'官方 STUMPY 服務未連線：需要設定 Worker 與 GitHub Actions 憑證'},503);
  if(!checkOrigin(request,env))return response({ok:false,error:'not allowed origin'},403);
  const text=await request.text();if(text.length>230000)return response({ok:false,error:'K 線資料過大'},413);
  let data;try{data=JSON.parse(text);}catch(_){return response({ok:false,error:'JSON 格式錯誤'},400);}
  if(data?.symbol!=='BTC')return response({ok:false,error:'STUMPY 實驗僅支援 BTC'},400);
  try{verifyRows(data.rows,data.timeframe);}catch(e){return response({ok:false,error:e.message},400);}
  const id=crypto.randomUUID();
  const job={id,status:'pending',symbol:'BTC',timeframe:data.timeframe,createdAt:Date.now(),updatedAt:Date.now(),rows:data.rows,result:null,error:null};
  // An isolated public rate gate; GitHub runner quota must not be callable without limit.
  const ip=request.headers.get('CF-Connecting-IP')||'anonymous';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip));
  const ipHash=Array.from(new Uint8Array(digest)).slice(0,10).map(x=>x.toString(16).padStart(2,'0')).join('');
  const gateKey=PREFIX+'rate/'+ipHash+'.json';
  const prev=await env.JSON_BUCKET.get(gateKey);const now=Date.now();
  let times=[];
  if(prev){try{times=(JSON.parse(await prev.text()).times||[]).filter(t=>now-t<600000);}catch(_){}}
  if(times.length>=3)return response({ok:false,error:'STUMPY 實驗目前限制 10 分鐘最多 3 次請求'},429);
  await env.JSON_BUCKET.put(gateKey,JSON.stringify({times:[...times,now]}));
  await write(env.JSON_BUCKET,id,job);
  try{
   const ownerRepo=String(env.STUMPY_GH_REPO);
   if(!/^[\w.-]+\/[\w.-]+$/.test(ownerRepo))throw Error('STUMPY_GH_REPO 配置不合法');
   const dispatch=await fetch('https://api.github.com/repos/'+ownerRepo+'/actions/workflows/stumpy-btc-on-demand.yml/dispatches',{
    method:'POST',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+env.STUMPY_GH_TOKEN,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'AxisFlow-STUMPY'},
    body:JSON.stringify({ref:'main',inputs:{job_id:id}})});
   if(!dispatch.ok)throw Error('GitHub Actions 觸發失敗（HTTP '+dispatch.status+'）');
  }catch(e){job.status='error';job.error=String(e.message||e);job.rows=undefined;await write(env.JSON_BUCKET,id,job);return response({ok:false,error:job.error},502);}
  return response({ok:true,jobId:id,status:'pending'},202);
 }
 const poll=pathname.match(/^\/api\/monitor\/stumpy\/jobs\/([a-f\d-]{36})$/i);
 if(poll&&request.method==='GET'){
  const job=await load(env.JSON_BUCKET,poll[1]);if(!job)return response({ok:false,error:'STUMPY 任務不存在'},404);
  if(Date.now()-job.createdAt>900000&&job.status==='pending')return response({ok:false,status:'error',error:'STUMPY 執行逾時，請檢查 GitHub Actions 記錄'},504);
  return response({ok:true,jobId:job.id,status:job.status,timeframe:job.timeframe,result:job.result,error:job.error});
 }
 return response({ok:false,error:'not found'},404);
}
