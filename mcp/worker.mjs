/**
 * AxisFlow MCP v1.0.0-rc.7 – Pionex-only quote and indicator Worker.
 * Imports the ORIGINAL root monitor-engine.js without changing any indicator formulas.
 */
import '../monitor-engine.js';
import '../daily-sync.js';
import '../ma3-matrix.js';
import { getPionexQuotes } from './pionex-live.mjs';
import { getLiquidityBounds, getFearGreedToday } from './radar-data.mjs';
import { getPionexContracts } from './pionex-contracts.mjs';
const Engine = globalThis.SStateMonitorEngine;
const DEFAULT_UPSTREAM = 'https://axisflow.levinlive1984.workers.dev';
const VERSION = '1.0.0-rc.7';
const Daily=globalThis.AxisFlowDaily;
const Matrix=globalThis.AxisFlowMA3;
const frictionProp={type:'integer',minimum:5,maximum:20,default:5,description:'MA3 friction zone as percent of own daily Bollinger half-width. Match browser local setting manually; default 5.'};
const ma3Filters={ma3_state:{type:'string',enum:['cross-up','cross-down','above-far','below-far','above-near','below-near','contact']},ma3_pattern:{type:'string',enum:['cross-up','cross-down','above-up','above-down','below-up','below-down','floor-test','floor-rebound','floor-up','ceiling-test','ceiling-reject','ceiling-down','flat','contact']},ma3_direction:{type:'string',enum:['up','down','flat']},ma3_long_candidate:{type:'boolean',description:'Upward MA3 cross-up, floor-rebound or ceiling-test; structural observation, not actual RR or trade recommendation.'}};
const PRICE_RULE='web-rc.19';
const priceFilters={ma3_price_state:{type:'string',enum:['above-up','above-flat','above-down','below-up','below-flat','below-down','contact'],description:'Current price vs daily MA3, combined with MA3 slope; above-up=上漲趨勢, above-down=有跌破可能, below-up=有突破可能, below-down=下跌趨勢, flat/contact=等待方向.'},ma3_price_position:{type:'string',enum:['above','below','equal']},ma3_price_direction:{type:'string',enum:['up','flat','down']}};
// The web classifier is the sole source of six-state semantics. Freshness is
// independent of Bollinger/HA history requirements; four actual daily bars suffice.
function priceFields(basis,price,fresh,status){
 const m=Matrix.classifyPrice(fresh?basis:null,price),usable=m.kind!=='missing';
 return {ma3_price_state:m.kind,ma3_price_position:!usable?'unknown':m.side>0?'above':m.side<0?'below':'equal',ma3_price_direction:m.direction,ma3_price_color:m.color,ma3_price_name:m.name,ma3_price_interpretation:m.interpretation,ma3_price_details:m,ma3_price_signal_usable:usable,ma3_price_value:m.ma??null,ma3_price_previous_value:m.previousMA??null,ma3_price_reference:m.price??null,ma3_price_status:usable?'intraday_provisional':status};
}
const DAY=86400000;
const SCHEMA = {type:'object',additionalProperties:false};
const symbolList = n => ({type:'array',items:{type:'string',minLength:1,maxLength:45},minItems:1,maxItems:n});
const symProps = {symbols:symbolList(20),type:{type:'string',enum:['PERP','SPOT']},use_live:{type:'boolean'},ma3_friction_pct:frictionProp};
const TOOLS=[
{name:'get_liquidation_bounds',description:'CoinGlass original 7D bounds ONLY. Estimated/15m proxy zones are disabled, including when allow_proxy=true.',inputSchema:{...SCHEMA,properties:{symbol:{type:'string',minLength:1,maxLength:45},allow_proxy:{type:'boolean'}},required:['symbol']}},
{name:'get_fear_greed_today',description:'Read today latest CMC cryptocurrency Fear and Greed index (0-100) from the shared AxisFlow main Worker, with official CMC fallback; include sentiment classification, date, update time, stale marker and six-color semantics. Not Alternative.me.',inputSchema:{...SCHEMA,properties:{}}},
{name:'get_pionex_contracts',description:'Search the shared AxisFlow Pionex R2 contract universe, with official fallback when unavailable; source, timestamp, staleness and partial flags are explicit. No third-party symbol source.',inputSchema:{...SCHEMA,properties:{type:{type:'string',enum:['PERP','SPOT','ALL']},query:{type:'string',maxLength:50},offset:{type:'integer',minimum:0,maximum:20000},limit:{type:'integer',minimum:1,maximum:2000}}}},
{name:'get_market_states',description:'Pionex-only daily midline, MA3 current-price six-state matrix (web rc.19), legacy MA3/Bollinger structure (web rc.10) and HA, using original indicator engine; Pionex WebSocket TRADE or official ticker + shared AxisFlow R2 daily OHLC. Never cross-exchange spot proxies; missing data remains unavailable.',inputSchema:{...SCHEMA,properties:symProps,required:['symbols']}},
{name:'scan_market_states',description:'Filter Pionex-only technical states including rc.19 ma3_price_state/position/direction, and legacy MA3 state/pattern/direction/long candidate. New price filters exclude unavailable signals; combine both matrices with AND. MA3 candidate = upward cross-up (剛上穿), floor-rebound (地板回踩轉強), or ceiling-test (天花板測試中); combine with midline and average_k as needed. Does not match stale or missing MA3 signals when MA3 filters are used. Uses original daily indicator engine.',inputSchema:{...SCHEMA,properties:{...symProps,...ma3Filters,...priceFilters,symbols:symbolList(30),source:{type:'string',enum:['symbols','watchlist']},midline:{type:'string',enum:['rising','flat','flattening','falling','unknown']},average_k:{type:'string',enum:['yellow','purple','gray']},limit:{type:'integer',minimum:1,maximum:30},sort_by:{type:'string',enum:['symbol','day_change_pct','midline']}},required:[]}},
{name:'get_symbol_detail',description:'Pionex-only market detail, MA3 current-price six-state matrix (web rc.19), legacy MA3/Bollinger structure and daily original indicators; token stock aliases like NVDA resolve to NVDAX, only when confirmed by the unified Pionex contract universe. No third-party indicator proxy.',inputSchema:{...SCHEMA,properties:{symbol:{type:'string'},type:{type:'string',enum:['PERP','SPOT']},use_live:{type:'boolean'},ma3_friction_pct:frictionProp},required:['symbol']}},
{name:'get_pionex_quotes',description:'One-shot Pionex TRADE WebSocket snapshot via the same radar Worker relay; only Pionex official tickers as same-exchange fallback; never Gate/other exchanges. Returns source per price.',inputSchema:{...SCHEMA,properties:{symbols:symbolList(20)},required:['symbols']}},
{name:'get_watchlist',description:'Read private monitoring watchlist ONLY when ENABLE_PRIVATE_WATCHLIST=true and MCP_READ_TOKEN matches Authorization bearer token.',inputSchema:{...SCHEMA,properties:{}}},
{name:'find_symbols',description:'Search all active Pionex USDT PERP contracts, including tokenized stocks, from the official or shared R2 universe. No separate stock directory.',inputSchema:{...SCHEMA,properties:{query:{type:'string',minLength:1,maxLength:40},limit:{type:'integer',minimum:1,maximum:50}},required:['query']}},
];
const byName = new Map(TOOLS.map(t=>[t.name,t]));
const j = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const error = (id,code,message) => ({jsonrpc:'2.0',id,error:{code,message}});
const good = (id,result) => ({jsonrpc:'2.0',id,result});
const success = (id,val) => good(id,{content:[{type:'text',text:JSON.stringify(val)}],structuredContent:val,isError:false});
const failure = (id,e) => good(id,{content:[{type:'text',text:String(e.message||e)}],isError:true});
function upstream(env){const u = new URL(env.UPSTREAM_BASE_URL||DEFAULT_UPSTREAM);if(u.protocol!=='https:')throw Error('UPSTREAM_BASE_URL must be HTTPS');return u.origin;}
// Same-account Worker requests must use a service binding when available.
// Only route requests to the configured SState origin; external Pionex/R2 remain unchanged.
function marketFetch(env){return (url,options={})=>{
 const u=new URL(url);const binding=env.SSTATE_MARKET;
 if(binding&&u.origin===upstream(env))return binding.fetch(new Request(u,{...options,redirect:'manual'}));
 return fetch(url,options);
};}
async function readJson(url,options={},fetcher=fetch,timeout=13000){
 const controller = new AbortController();
 const timer = setTimeout(()=>controller.abort(),timeout);
 try{
  const res=await fetcher(url,{...options,signal:controller.signal,headers:{accept:'application/json',...(options.headers||{})}});
  if(!res.ok){const e=Error('upstream HTTP '+res.status+' '+new URL(url).hostname);e.status=res.status;e.retryAfter=Number(res.headers.get('Retry-After'))||0;throw e;}
  const p=await res.json();
  if(p&&p.ok===false)throw Error(String(p.error||p.message||'upstream rejected'));
  return p;
 }finally{clearTimeout(timer);}
}
const api=(env,path)=>readJson(upstream(env)+path,{},marketFetch(env));
function canonical(raw,type='PERP'){
 const s=String(raw||'').trim().toUpperCase();
 if(!/^[A-Z0-9._-]{1,45}$/.test(s))throw Error('invalid symbol '+s.slice(0,45));
 if(s.endsWith('_USDT_PERP'))return {symbol:s,type:'PERP'};
 if(s.endsWith('_USDT'))return {symbol:s,type:'SPOT'};
 if(s.endsWith('_PERP'))return {symbol:s.slice(0,-5)+'_USDT_PERP',type:'PERP'};
 return {symbol:s+'_USDT'+(type==='SPOT'?'':'_PERP'),type};
}
function canonMany(raw,type,max){
 if(!Array.isArray(raw)||raw.length<1||raw.length>max)throw Error('symbols must have 1 to '+max+' elements');
 return [...new Map(raw.map(x=>{let y=canonical(x,type);return [y.symbol,y]})).values()];
}
// Alias resolution uses the SAME complete contract directory as general search.
// Prefer the shared R2 mirror for repeated quote/detail calls, then the existing official/Worker fallback.
async function contractDirectory(env){
 let rows=null;
 try{
  const obj=await env.JSON_BUCKET?.get('pionex/cache/monitor_universe.json');
  if(obj){const p=JSON.parse(await obj.text());if(Array.isArray(p.symbols)&&p.symbols.length&&p.partial!==true&&p.fetched_at&&Date.now()-Date.parse(p.fetched_at)<8*3600000)rows=p.symbols;}
 }catch(_){}
 if(!rows){const p=await getPionexContracts({type:'PERP'},{getJSON:(url,options)=>readJson(url,options,marketFetch(env)),monitorOrigin:upstream(env),bucket:env.JSON_BUCKET});rows=p.symbols;}
 const symbols=new Map();
 for(const row of rows){const full=String(row?.symbol||'').toUpperCase(),base=full.replace(/_USDT_PERP$/,'');if(row?.active!==false&&row?.enable!==false&&(!row?.status||['TRADING','ACTIVE','ONLINE'].includes(String(row.status).toUpperCase()))&&/^[A-Z0-9._-]{1,45}_USDT_PERP$/.test(full))symbols.set(base,full);}
 return {symbols};
}
async function resolveSymbol(raw,type,dir){
 const c=canonical(raw,type);
 if(c.type!=='PERP'||!dir?.symbols?.size)return c;
 let name=c.symbol.replace(/_USDT_PERP$/,'');
 // An explicitly named pair or existing exact ticker always wins over aliases.
 if(dir.symbols.has(name)||/_PERP$|_USDT$/i.test(String(raw)))return c;
 if(name==='CL'&&dir.symbols.has('WTI'))return {symbol:dir.symbols.get('WTI'),type:'PERP'};
 if(dir.symbols.has(name+'X'))return {symbol:dir.symbols.get(name+'X'),type:'PERP'};
 return c;
}
async function resolveMany(raw,type,max,stock){
 if(!Array.isArray(raw)||raw.length<1||raw.length>max)throw Error('symbols must have 1 to '+max+' elements');
 const values=await Promise.all(raw.map(x=>resolveSymbol(x,type,stock)));
 return [...new Map(values.map(x=>[x.symbol,x])).values()];
}
function normalizePionexBars(rows){
 return Daily.fromExchange(rows).filter(x=>x.t>1e12&&x.t<=Date.now()).map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c,volume:x.v}));
}
function validPionexHistory(p,origin){
 if(p?.cross_exchange_proxy || /PROXY/i.test(String(p?.market_basis||'')) || /(GATE|BINANCE|OKX|BYBIT|COINBASE|KRAKEN|CROSS[_-]?EXCHANGE|SPOT[_-]?PROXY)/i.test(String(p?.source||'')))throw Error('cross-exchange OHLC rejected');
 const normalized=normalizePionexBars(p?.klines||p?.data?.klines||p?.data).slice(-200);
 if(!normalized.length)throw Error('no valid Pionex daily OHLC bars');
 return {...p,klines:normalized,source:origin||p.source||'PIONEX_UNKNOWN'};
}
async function cachedHistory(env,item,interval){
 const obj=await env.JSON_BUCKET?.get('pionex/cache/monitor_klines/'+interval+'/'+encodeURIComponent(item.symbol)+'.json');
 return obj?JSON.parse(await obj.text()):null;
}
async function loadDailyBars(env,item,batch){
 let cached=null,four=[];const errors=[];
 try{const p=await cachedHistory(env,item,'1D');if(p)cached=validPionexHistory(p,'PIONEX_R2_DIRECT');}catch(e){errors.push('R2: '+e.message);}
 try{const p=await cachedHistory(env,item,'4H');if(p&&!p.cross_exchange_proxy&&!/(GATE|BINANCE|OKX|BYBIT|PROXY)/i.test(String(p.source||'')))four=Daily.todayRows(Daily.fromExchange(p.klines));}catch(_){}
 // If only the service binding is configured, read the same cache-only route before refreshing.
 if(!cached&&!env.JSON_BUCKET){try{const p=await api(env,'/api/monitor/klines?symbol='+encodeURIComponent(item.symbol)+'&interval=1D&limit=200&cache_only=1');if(p.source==='R2_SHARED_DAILY')cached=validPionexHistory(p,'PIONEX_WORKER_R2_SHARED_DAILY');}catch(_){} }
 const now=Date.now(),today=Daily.dayOf(now);
 const hasToday=p=>p?.klines?.at(-1)?.time===today;
 // Current UTC-day R2 OHLC is the base, not an old signal: price is projected on it below.
 // Real 00:00 UTC 4H can supply today's open if 1D has not rolled yet.
 if(cached&&cached.klines.length>=40&&(hasToday(cached)||cached.klines.at(-1)?.time===today-DAY&&Daily.hasToday(four,now)))return {...cached,four};
 if(!batch.cooling&&Date.now()<batch.deadline){try{
   const p=await api(env,'/api/monitor/klines?symbol='+encodeURIComponent(item.symbol)+'&interval=1D&limit=200'+(cached?'&refresh=1':''));
   const result=validPionexHistory(p,'PIONEX_WORKER_'+String(p.source||'DIRECT'));
   if(/rate.limit|cooling|429/i.test(String(p.refresh_error||'')))batch.cooling=true;
   return {...result,four};
 }catch(e){errors.push('AxisFlow: '+e.message);if(e.status===429||/rate.limit|cooling|429/i.test(e.message))batch.cooling=true;}}
 else errors.push(batch.cooling?'AxisFlow daily refresh skipped after 429 in this batch':'AxisFlow daily refresh budget exceeded; cache miss remains unavailable');
 if(cached)return {...cached,four,source:hasToday(cached)&&cached.klines.length<40?cached.source:'PIONEX_R2_STALE',refresh_error:errors.join(' | ')};
 throw Error('Pionex daily OHLC unavailable; other-exchange proxies disabled: '+errors.join(' | '));
}
function analysis(item,p,tick,detail,width){
 const now=Date.now(),today=Daily.dayOf(now),days=Daily.fromExchange(p.klines);
 const quoted=Number(tick?.price),quoteAt=Date.parse(tick?.trade_at||'');
 const freshQuote=Number.isFinite(quoted)&&quoted>0&&Number.isFinite(quoteAt)&&quoteAt<=now+60000&&now-quoteAt<90000;
 const usableQuote=freshQuote&&quoteAt>=today;
 const existing=days.at(-1)?.t===today;
 const four=Daily.todayRows(p.four||[],now);
 const realOpen=existing?days.at(-1).o:days.at(-1)?.t===today-DAY&&Daily.hasToday(four,now)?four.find(b=>b.t===today).o:null;
 const qHigh=Number(tick?.high),qLow=Number(tick?.low);
 const liveOHLC=usableQuote&&realOpen?{day:today,o:realOpen,h:Math.max(realOpen,quoted,Number.isFinite(qHigh)&&qHigh>0?qHigh:quoted),l:Math.min(realOpen,quoted,Number.isFinite(qLow)&&qLow>0?qLow:quoted),c:quoted}:null;
 // Use the exact chart/list projection. A later 4H bar alone cannot establish daily open.
 const projected=Daily.projectDaily(days,realOpen?four:[],usableQuote?quoted:null,now,liveOHLC);
 const last=projected.at(-1);if(!last)throw Error('indicator calculation returned null');
 const hasToday=last.t===today,applied=hasToday&&usableQuote&&!!realOpen;
 const stats=Daily.indicators(projected),age=now-Date.parse(p.fetched_at||'');
 const freshObservation=Number.isFinite(age)&&age>=0&&age<15*60_000&&!String(p.source).includes('STALE');
 const signalFresh=hasToday&&!!stats.ha&&!!stats.midline&&(applied||freshObservation);
 const matrixPoints=Matrix.points(projected,Engine,today);
 const matrix=Matrix.classify(signalFresh?matrixPoints:null,width);
 const ma3Usable=signalFresh&&matrix.kind!=='missing';
 const marketPrice=freshQuote?quoted:last.c;
 const priceFresh=hasToday&&(applied||freshObservation)&&(!freshQuote||usableQuote);
 const priceMatrixFields=priceFields(Matrix.priceBasis(projected,today),last.c,priceFresh,priceFresh?'insufficient_daily_bars':'stale_or_no_current_day');
 const dayPct=hasToday&&last.o>0&&(!freshQuote||usableQuote)?(marketPrice/last.o-1)*100:null;
 const out={symbol:item.symbol,market_type:item.type,price:marketPrice,day_change_pct:dayPct,indicator_last_close:last.c,indicator_as_of:new Date(last.t).toISOString(),signal_usable:signalFresh,
  midline:stats.midline?.state||'unknown',midline_details:stats.midline||null,average_k:stats.ha?.color==='黃'?'yellow':stats.ha?.color==='紫'?'purple':'gray',
  ma3:stats.ma3,ma3_state:matrix.kind,ma3_pattern:matrix.pattern,ma3_direction:matrix.direction,ma3_color:matrix.color,
  ma3_details:matrix,ma3_friction_pct:width,ma3_signal_usable:ma3Usable,ma3_long_candidate:ma3Usable&&matrix.candidate,
  ...priceMatrixFields,ma3_price_reference_source:priceMatrixFields.ma3_price_signal_usable?(applied?tick.source:'projected_daily_close'):null,ma3_status:ma3Usable?'intraday_provisional':!signalFresh?'stale_or_no_current_day':'insufficient_or_nonconsecutive_daily_bars',
  bb_midline:stats.bb?.mid??null,bb_upper:stats.bb?.upper??null,bb_lower:stats.bb?.lower??null,day_open:hasToday?last.o:null,day_high:hasToday?last.h:null,day_low:hasToday?last.l:null,
  kline_source:p.source||null,kline_fetched_at:p.fetched_at||null,history_age_seconds:Number.isFinite(age)&&age>=0?Math.floor(age/1000):null,
  intraday_ohlc_may_be_incomplete:!hasToday||!freshObservation||(applied&&quoteAt>Date.parse(p.fetched_at||'')),indicator_market_basis:item.type==='PERP'?'PIONEX_PERP':'PIONEX_SPOT',indicator_quote_currency:'USDT',cross_exchange_proxy:false,
  market_quote_price:freshQuote?quoted:null,indicator_quote_applied:applied,quote_source:tick?.source||null,quote_fetched_at:tick?.fetched_at||null,quote_trade_at:tick?.trade_at||null,
  last_kline_time:new Date(last.t).toISOString(),is_live_quote:freshQuote&&!!tick?.is_live_quote,stale_kline:!signalFresh,refresh_error:p.refresh_error||null,calculation_engine:Engine.constants.ENGINE_VERSION,indicator_timeframe:'1D',daily_reset_timezone:'Asia/Taipei 08:00 (UTC 00:00)'};
 if(detail)out.chart_30d=Engine.buildChart30d(projected.map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c,volume:x.v})),false);
 return out;
}
async function collect(env,items,opts={}){
 // First obtain history through the shared cache. Sequential misses only; no duplicate direct Pionex retries.
 const width=opts.width??5;
 const batch={cooling:false,deadline:Date.now()+20000},histories=[];
 for(const item of items){try{histories.push({p:await loadDailyBars(env,item,batch)});}catch(e){histories.push({error:String(e.message||e)});}}
 // Quote last so a slow cache miss cannot make an earlier quote appear fresh.
 const quotes=opts.live===false?{quotes:new Map(),warnings:[],received_ws:0,received_pionex_rest:0,missing:[]}:
   await getPionexQuotes(items.filter(x=>x.type==='PERP').map(x=>x.symbol),{relay:upstream(env),fetcher:marketFetch(env),fetchJson:(url,options)=>readJson(url,options,marketFetch(env))});
 const results=items.map((item,i)=>{try{if(histories[i].error)throw Error(histories[i].error);return analysis(item,histories[i].p,quotes.quotes.get(item.symbol),opts.detail,width);}catch(e){return {symbol:item.symbol,available:false,signal_usable:false,ma3_signal_usable:false,ma3_state:'missing',ma3_pattern:'missing',ma3_direction:'none',ma3_color:Matrix.classify(null,width).color,ma3_long_candidate:false,ma3_friction_pct:width,ma3_details:Matrix.classify(null,width),ma3_status:'unavailable',...priceFields(null,null,false,'unavailable'),ma3_price_reference_source:null,error:String(e.message||e)};}});
 return {as_of:new Date().toISOString(),ma3_friction_pct:width,ma3_rule_version:'web-rc.10',ma3_price_rule_version:PRICE_RULE,count:items.length,success:results.filter(x=>!x.error).length,results,
  quote_diagnostics:{websocket:quotes.received_ws,pionex_rest:quotes.received_pionex_rest,missing:quotes.missing||[],warnings:quotes.warnings},
  price_data_note:'Shared AxisFlow daily projection and R2 Pionex history + current-day Pionex TRADE/official ticker. Old fetch time alone is not a stale signal when today has a real OHLC base and a fresh quote. Show quote time and intraday_ohlc_may_be_incomplete; independent WS sessions may observe different intraday extremes. No invented daily open or cross-exchange OHLC.'};
}
function authorized(request,env){const actual=String(env.MCP_READ_TOKEN||'');return !!actual && request.headers.get('Authorization')==='Bearer '+actual;}
async function privateWatchlist(env,req){
 if(env.ENABLE_PRIVATE_WATCHLIST!=='true'||!authorized(req,env))throw Error('Private watchlist disabled: needs ENABLE_PRIVATE_WATCHLIST and bearer MCP_READ_TOKEN');
 const p=await api(env,'/api/monitor/watchlist');
 return {version:p.version,updated_at:p.updated_at,sort:p.sort,items:(p.items||[]).map(x=>({symbol:x.symbol,type:x.type,order:x.order}))};
}
function validate(name,args){
 const tool=byName.get(name);
 if(!tool)throw Error('Unknown tool: '+name);
 if(!args||typeof args!=='object'||Array.isArray(args))throw Error('arguments must be an object');
 for(const k of Object.keys(args))if(!(k in tool.inputSchema.properties))throw Error('unknown argument: '+k);
 for(const k of tool.inputSchema.required||[])if(!(k in args))throw Error('missing argument: '+k);
 for(const k of ['ma3_friction_pct',...Object.keys(ma3Filters),...Object.keys(priceFilters)])if(Object.hasOwn(args,k)){
  const spec=tool.inputSchema.properties[k],v=args[k];
  if(spec.type==='integer'&&(!Number.isInteger(v)||v<spec.minimum||v>spec.maximum)||spec.type==='boolean'&&typeof v!=='boolean'||spec.enum&&!spec.enum.includes(v))throw Error('invalid argument: '+k);
 }
}
async function invoke(name,args,env,req){
 if(name==='get_liquidation_bounds'){if(args.allow_proxy===true)throw Error('Proxy liquidation zones disabled; CoinGlass 7D only');return getLiquidityBounds(args.symbol,{allowProxy:false,upstream:upstream(env),priceReader:async raw=>{let dir=null;try{dir=await contractDirectory(env)}catch(_){}const item=await resolveSymbol(raw,'PERP',dir);const d=await getPionexQuotes([item.symbol],{relay:upstream(env),fetcher:marketFetch(env),fetchJson:(url,options)=>readJson(url,options,marketFetch(env))});const q=d.quotes.get(item.symbol);if(!q||Date.now()-Date.parse(q.trade_at)>90000)throw Error('No fresh Pionex quote');return q;}});}
 if(name==='get_fear_greed_today')return getFearGreedToday({monitorOrigin:upstream(env),getJSON:(url,options,timeout)=>readJson(url,options,marketFetch(env),timeout)});
 if(name==='get_pionex_contracts')return getPionexContracts(args,{getJSON:(url,options)=>readJson(url,options,marketFetch(env)),monitorOrigin:upstream(env),bucket:env.JSON_BUCKET});
 if(name==='get_pionex_quotes'){let dir=null;try{dir=await contractDirectory(env)}catch(_){};const items=await resolveMany(args.symbols,'PERP',20,dir);const d=await getPionexQuotes(items.map(x=>x.symbol),{relay:upstream(env),fetcher:marketFetch(env),fetchJson:(url,options)=>readJson(url,options,marketFetch(env))});return {as_of:new Date().toISOString(),results:items.map(x=>d.quotes.get(x.symbol)||{symbol:x.symbol,available:false}),websocket_count:d.received_ws,pionex_rest_count:d.received_pionex_rest,missing:d.missing,warnings:d.warnings};}
 if(name==='get_watchlist')return privateWatchlist(env,req);
 if(name==='find_symbols'){
  const q=String(args.query||'').toUpperCase().trim();if(!q||q.length>40)throw Error('query required');
  const result=await getPionexContracts({type:'PERP',query:q,limit:Math.min(50,Math.max(1,Number(args.limit)||20))},{getJSON:(url,options)=>readJson(url,options,marketFetch(env)),monitorOrigin:upstream(env),bucket:env.JSON_BUCKET});
  return {market:'PIONEX_PERP',kind:'pionex_contract_universe',source:result.source,total:result.total,matched_total:result.matched_total,partial:result.partial,stale:result.stale,rows:result.symbols.map(x=>({symbol:x.base,api_symbol:x.symbol,market:'PIONEX_PERP'}))};
 }
 if(name==='get_symbol_detail'){let dir=null;try{dir=await contractDirectory(env)}catch(_){};return collect(env,[await resolveSymbol(args.symbol,args.type,dir)],{detail:true,live:args.use_live!==false,width:args.ma3_friction_pct});}
 if(name==='get_market_states'){let dir=null;try{dir=await contractDirectory(env)}catch(_){};return collect(env,await resolveMany(args.symbols,args.type,20,dir),{live:args.use_live!==false,width:args.ma3_friction_pct});}
 if(name==='scan_market_states'){
  let dir=null;try{dir=await contractDirectory(env)}catch(_){};const items=args.source==='watchlist'?await resolveMany((await privateWatchlist(env,req)).items.slice(0,30).map(x=>x.symbol),args.type,30,dir):await resolveMany(args.symbols,args.type,30,dir);
  const data=await collect(env,items,{live:args.use_live!==false,width:args.ma3_friction_pct});
  const priceKeys=Object.keys(priceFilters).filter(k=>Object.hasOwn(args,k));
  const requiresLegacy=!priceKeys.length||!!args.midline||!!args.average_k||Object.keys(ma3Filters).some(k=>Object.hasOwn(args,k));
  let rows=data.results.filter(x=>!x.error && (!requiresLegacy||x.signal_usable));
  if(priceKeys.length)rows=rows.filter(x=>x.ma3_price_signal_usable&&priceKeys.every(k=>x[k]===args[k]));
  for(const key of ['midline','average_k'])if(args[key])rows=rows.filter(x=>x[key]===args[key]);
  const ma3Keys=Object.keys(ma3Filters).filter(k=>Object.hasOwn(args,k));
  if(ma3Keys.length)rows=rows.filter(x=>x.ma3_signal_usable&&ma3Keys.every(k=>x[k]===args[k]));
  const sort=args.sort_by||'symbol';
  if(sort==='day_change_pct')rows.sort((a,b)=>(b.day_change_pct||0)-(a.day_change_pct||0));
  else if(sort==='midline')rows.sort((a,b)=>['rising','flat','flattening','falling'].indexOf(a.midline)-['rising','flat','flattening','falling'].indexOf(b.midline));
  else rows.sort((a,b)=>a.symbol.localeCompare(b.symbol));
  return {...data,filtered_count:rows.length,skipped_ma3_price_unavailable:priceKeys.length?data.results.filter(x=>!x.ma3_price_signal_usable).map(x=>x.symbol):[],skipped_ma3_unavailable:ma3Keys.length?data.results.filter(x=>!x.error&&!x.ma3_signal_usable).map(x=>x.symbol):[],skipped_stale:data.results.filter(x=>!x.error&&(requiresLegacy?!x.signal_usable:!x.ma3_price_signal_usable)).map(x=>x.symbol),matched:rows.slice(0,Math.min(30,Math.max(1,Number(args.limit)||20))),failed:data.results.filter(x=>x.error)};
 }
 throw Error('Unknown tool '+name);
}
export default {
 async fetch(req,env={}){
  const url=new URL(req.url);
  if(url.pathname==='/health'&&req.method==='GET')return j({ok:true,service:'AxisFlow MCP',version:VERSION,engine:Engine.constants.ENGINE_VERSION,ma3_rule_version:'web-rc.10',ma3_price_rule_version:PRICE_RULE,ma3_friction_default:5,upstream:upstream(env),upstream_transport:env.SSTATE_MARKET?'service-binding':'public-fetch',watchlist_private:env.ENABLE_PRIVATE_WATCHLIST==='true',deploy_commit:env.DEPLOY_COMMIT||null});
  if(url.pathname!=='/mcp')return j({error:'Not Found'},404);
  if(req.method!=='POST')return j({error:'Use POST'},405,{allow:'POST'});
  const origin=req.headers.get('origin');
  if(origin&&!['https://chatgpt.com','https://chat.openai.com','https://platform.openai.com','http://localhost:8787','http://127.0.0.1:8787'].includes(origin))return j({error:'Origin denied'},403);
  let p;try{p=await req.json();}catch{return j(error(null,-32700,'Parse error'),400);}
  if(!p||Array.isArray(p)||p.jsonrpc!=='2.0'||typeof p.method!=='string')return j(error(p?.id??null,-32600,'Invalid Request'),400);
  if(p.method.startsWith('notifications/'))return new Response(null,{status:202});
  if(!Object.hasOwn(p,'id'))return j(error(null,-32600,'Missing JSON-RPC id'),400);
  if(p.method==='initialize')return j(good(p.id,{protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(p.params?.protocolVersion)?p.params.protocolVersion:'2025-03-26',capabilities:{tools:{listChanged:false}},serverInfo:{name:'axisflow',version:VERSION},instructions:'Read-only. Pionex TRADE WebSocket/same-exchange official tickers; Pionex historical OHLC only. No Gate/Binance/OKX/Bybit indicator proxies. Shared AxisFlow daily indicator engine. Default visible MA3 matrix is web rc.19: ma3_price_state/position/direction/color/name/interpretation/details, independent of legacy MA3/BB structure (ma3_state etc., rc.10). Green floor #92d050 means price above MA3; red ceiling #ff0000 means below MA3; up=lower-left, flat=middle-left, down=upper-left. Contact has no band; missing has no direction. Filter with ma3_price_state, ma3_price_position, ma3_price_direction. Do not present missing or stale as a signal. Price-only filtering needs four actual daily bars, not necessarily consecutive calendar days; combined legacy filters retain legacy freshness requirements. Legacy MA3 rules: MA3 friction uses 5–20% of each symbol’s Bollinger half-width (default 5); browser LocalStorage is not synced. MA3 colors: cross-up yellow, cross-down purple, above-far bright green, below-far bright red, above-near pale green, below-near pale pink. Direction up = lower-left dot, down = upper-left dot. MA3 long candidates are structural observations, not measured RR, and today’s daily candle is provisional. Report current quote timestamp, history age and incomplete intraday OHLC separately; do not call a current-day quote-projected R2 candle stale solely due to history fetch age. Taiwan reset 08:00.'}));
  if(p.method==='ping')return j(good(p.id,{}));
  if(p.method==='tools/list')return j(good(p.id,{tools:TOOLS.map(t=>({...t,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true}}))}));
  if(p.method==='tools/call'){
   const tool=byName.get(p.params?.name);
   if(!tool)return j(error(p.id,-32602,'Unknown tool'),200);
   try{const args=p.params?.arguments||{};validate(tool.name,args);return j(success(p.id,await invoke(tool.name,args,env,req)));}
   catch(e){return j(failure(p.id,e));}
  }
  return j(error(p.id,-32601,'Method not found'));
 }
};
