import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../cloudflare/worker.js';
// Exercise the shipped single-file Worker, not the retired duplicate module.
const serveStumpyJob=(request,env)=>worker.fetch(request,env);
class MockBucket{
 constructor(){this.store=new Map();}
 async get(k){const v=this.store.get(k);return v===undefined?null:{text:async()=>v};}
 async put(k,v){this.store.set(k,v);}
}
const url='https://worker.example/api/monitor/stumpy/jobs';
function bars(n=130){return Array.from({length:n},(_,i)=>({time:1672617600+i*86400,open:100+i,high:104+i,low:99+i,close:102+i}));}
const env=()=>({JSON_BUCKET:new MockBucket(),STUMPY_PUBLIC_ENABLED:'true',STUMPY_GH_REPO:'owner/repo',STUMPY_GH_TOKEN:'secret',STUMPY_ALLOWED_ORIGINS:'https://levinlive1984-design.github.io',CALLBACK_TOKEN:'callback-secret'});
function req(path,method,body=null,headers={}){return new Request(path,{method,headers:{'Origin':'https://levinlive1984-design.github.io',...headers},...(body?{body:JSON.stringify(body)}:{})});}
test('requires configured backend, refuses spoofing a JS result as official',async()=>{
 const e=env();delete e.STUMPY_GH_TOKEN;
 let r=await serveStumpyJob(req(url,'POST',{symbol:'BTC',timeframe:'1D',rows:bars()}),e,new URL(url));
 assert.equal(r.status,503);
});
test('starts a real GitHub workflow, authenticates callback, and makes result pollable',async()=>{
 const e=env();let dispatchCount=0;const before=globalThis.fetch;
 globalThis.fetch=async (u,opts)=>{dispatchCount++;assert.match(u,/actions\/workflows\/stumpy-btc-on-demand.yml\/dispatches/);const b=JSON.parse(opts.body);assert.match(b.inputs.job_id,/^[a-f\d-]{36}$/);return new Response(null,{status:204});};
 try{
  const start=await serveStumpyJob(req(url,'POST',{symbol:'BTC',timeframe:'1D',rows:bars()}),e,new URL(url));
  assert.equal(start.status,202);assert.equal(dispatchCount,1);const {jobId}=await start.json();
  const inputURL=`https://worker.example/api/internal/stumpy/jobs/${jobId}/input`;
  const unauthorized=await serveStumpyJob(req(inputURL,'GET'),e,new URL(inputURL));assert.equal(unauthorized.status,401);
  const authorized=await serveStumpyJob(req(inputURL,'GET',null,{Authorization:'Bearer callback-secret'}),e,new URL(inputURL));assert.equal((await authorized.json()).rows.length,130);
  const result={engine:'official-stumpy-1.14.1',timeframe:'1D',bars:bars(8),samples:2,riseCount:1,historicalRatePct:50};
  const callbackURL=`https://worker.example/api/internal/stumpy/jobs/${jobId}`;
  const fake=await serveStumpyJob(req(callbackURL,'POST',{status:'ready',result:{...result,engine:'axisflow-js-analog'}},{Authorization:'Bearer callback-secret'}),e,new URL(callbackURL));assert.equal(fake.status,400);
  const reply=await serveStumpyJob(req(callbackURL,'POST',{status:'ready',result},{Authorization:'Bearer callback-secret'}),e,new URL(callbackURL));assert.equal(reply.status,200);
  const pollURL=url+'/'+jobId;const poll=await serveStumpyJob(req(pollURL,'GET'),e,new URL(pollURL));
  assert.equal((await poll.json()).result.engine,'official-stumpy-1.14.1');
 }finally{globalThis.fetch=before;}
});
test('rejects other symbols and disallowed origins',async()=>{
 const e=env();let r=await serveStumpyJob(req(url,'POST',{symbol:'ETH',timeframe:'1D',rows:bars()}),e,new URL(url));assert.equal(r.status,400);
 r=await serveStumpyJob(req(url,'POST',{symbol:'BTC',timeframe:'1D',rows:bars()},{Origin:'https://evil.site'}),e,new URL(url));assert.equal(r.status,403);
});
