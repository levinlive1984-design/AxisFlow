import subprocess,base64,json,math,time,os,sys,threading,mimetypes,re
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
from pathlib import Path
D=86400000;H=14400000
NOW=int(time.time()*1000);boundary=NOW//H*H;day=NOW//D*D;start=day-220*D
base=sys.argv[1];new=sys.argv[2]
syms=['AAVE','ADA','AIXBT','ALGO','APT','ARB','ASTER','ATOM','AVAX','BCH','BNB','BONK','BTC','CRV','DOGE','ENA','ETC','ETH','ETHFI','FARTCOIN','FIL','FLOKI','GRASS','HBAR','HYPE','ICP','INJ','JTO','JUP','KAITO','LDO','LIGHTER','LINK','LTC','MON','MOODENG','NEAR','ONDO','OP','PENDLE','PENGU','PEPE','PNUT','POL','POPCAT','PUMP','RENDER','S','SOL','STX','SUI','TAO','TIA','TRUMP','UNI','VIRTUAL','WIF','WLD','XLM','XPL','XRP','ZEC','ZRO','QQQX']
def make(sym):
 direction=-1 if sym=='BTC' else 1 if sym=='ETH' else 0
 bars=[]
 for i in range((boundary-start)//H+1):
  o=100+direction*.045*i+(math.sin(i/6)*.15 if direction else 0);c=o+direction*.12
  if sym=='BTC':o*=1250;c*=1250
  if sym=='PEPE':o*=1e-8;c*=1e-8
  h=max(o,c)*1.002;l=min(o,c)*.998
  bars.append([start+i*H,o,h,l,c,1])
 daily={}
 for t,o,h,l,c,v in bars:
  d=t//D*D
  if d not in daily:daily[d]=[d,o,h,l,c,v]
  else:
   p=daily[d];p[2]=max(p[2],h);p[3]=min(p[3],l);p[4]=c;p[5]+=v
 if sym=='QQQX':return bars[-60:],list(daily.values())[-20:]
 return bars,list(daily.values())
cache={s:make(s) for s in ['BTC','ETH','PEPE','QQQX','DEFAULT']}
# Controlled screenshot-like values, NOT historical market data.
from datetime import datetime,timezone
HIST=int(datetime(2026,11,21,tzinfo=timezone.utc).timestamp()*1000)
for row in cache['BTC'][1]:
 if row[0]==HIST:row[1:5]=[58500.,60120.,57000.,59650.]

def brain(size):return dict(size=size,W=[[0]*size for _ in range(20)],B=[0]*20,V=[[0]*20 for _ in range(29)],C=[0]*29,updates=1,seed=1)
pack=dict(version=1,source='bitstamp',modelFlavor='sstate',epoch=500,savedAt='2026-12-07T00:00:00Z',settings=dict(fee=.001,slip=.0003),evolution=dict(generation=1,winner='G001-A',mouse=0,graduated=False),brains=[brain(n) for n in (114,125,138)])
b=pack['brains'][0];b['W'][0][0]=20;b['V'][4][0]=10;b['V'][12][0]=-10;b['C'][0]=.2
# known fixture controlled only by the test; no production model or data fabricated.
requests=[];results={};out=Path(sys.argv[3] if len(sys.argv)>3 else 'mouse_radar_test');out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox','--no-proxy-server'])
 def setup(root,size,name,legacy=False):
  ctx=browser.new_context(viewport={'width':size[0],'height':size[1]},device_scale_factor=1)
  page=ctx.new_page();page.set_default_timeout(6000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  rootpath=Path(root)/'MultiAssetLiquidityRadar' if (Path(root)/'MultiAssetLiquidityRadar').exists() else Path(root)
  fixture = json.dumps({'bars':cache,'symbols':syms,'pack':pack,'now':NOW,'version':json.loads((rootpath/'VERSION.json').read_text())},separators=(',',':'))
  init="""<script>
window.__fixture=FIXTURE;window.__requests=[];window.__axisTexts=[];const originalFillText=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(String(text).includes('2026/11/21'))window.__axisTexts.push(String(text));if(window.__axisTexts.length>500)window.__axisTexts.shift();return originalFillText.call(this,text,...args)};const map=new Map();const mem={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear(),key:i=>[...map.keys()][i]||null,get length(){return map.size}};Object.defineProperty(window,'localStorage',{value:mem});mem.setItem('SStateLiquidityRadar.customPERP.v1',JSON.stringify(['BTC','ETH','QQQX']));Object.defineProperty(window,'indexedDB',{value:undefined});
window.fetch=async function(url,opts={}){const u=new URL(String(url),'https://fixture.invalid/'),p=u.pathname,q=u.searchParams;let data;const F=window.__fixture;if(p.endsWith('VERSION.json'))data=F.version;else if(p.endsWith('champion.json'))data=F.pack;else if(p.endsWith('adaptive-confidence.json')){if(!window.__qualityFixture){const Q=window.MTConfidence;const m={id:F.pack.evolution.winner,savedAt:F.pack.savedAt,weightKey:Q.weightKey(F.pack.brains[0])};const samples=Array.from({length:100},(_,i)=>Array.from({length:30},(_,j)=>({direction:'long',score:i,state:'rising',r:j%4===0?-1:1}))).flat();window.__qualityFixture=Q.fit(samples,m);}data=window.__qualityFixture;}else if(p.includes('/klines')){let s=(q.get('symbol')||'BTC_USDT_PERP').split('_')[0],i=q.get('interval')||'4H',n=+(q.get('limit')||130);window.__requests.push([s,i,n]);let a=F.bars[s]||F.bars.DEFAULT;let rows=a[i==='1D'?1:0].slice(-n);if(q.get('cache_only')==='1'){rows=rows.slice(-180);data={klines:rows,source:'R2_SHARED_DAILY',fetched_at:new Date(F.now-7200000).toISOString()};}else data={data:{klines:rows},source:'test-fixture',fetched_at:new Date(F.now).toISOString()};}else if(p.includes('/tickers'))data={tickers:F.symbols.map(symbol=>({symbol:symbol+'_USDT_PERP',price:(F.bars[symbol]||F.bars.DEFAULT)[0].at(-1)[4],time:F.now}))};else if(p.includes('/workspace'))data={revision:1,custom:['BTC','ETH','QQQX']};else if(p.includes('/settings'))data={revision:1,riskDefaults:{riskAmount1:1000,riskAmount2:100}};else if(p.includes('/drawings'))data={revision:1,drawings:[],tombstones:{},preferences:{}};else if(p.includes('coinglass'))data={ok:true,range:'7d',data:[{symbol:'BTC',maxLongLiquidationPrice:90000,maxShortLiquidationPrice:46000}]};else data={ok:true,alerts:[],items:[],data:[]};return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});};
class MockWS extends EventTarget{static OPEN=1;static CONNECTING=0;static CLOSED=3;constructor(){super();this.readyState=0;setTimeout(()=>{this.readyState=1;const e=new Event('open');this.dispatchEvent(e);this.onopen?.(e);},0);}send(raw){if(this.readyState!==1)return;try{const msg=JSON.parse(String(raw).split('~m~').at(-1));if(msg.m==='create_series'&&msg.p[4]==='1D'){const [session,series]=msg.p,frame=x=>{let j=JSON.stringify(x);return '~m~'+new TextEncoder().encode(j).length+'~m~'+j;};const rows=window.__fixture.bars.BTC[1].map((r,i)=>({v:[i,r[0]/1000,...r.slice(1)]}));setTimeout(()=>{if(this.readyState!==1)return;for(const d of [{m:'timescale_update',p:[session,{[series]:{s:rows}}]},{m:'series_completed',p:[session,series,'end']}]){const e=new MessageEvent('message',{data:frame(d)});this.dispatchEvent(e);this.onmessage?.(e);}},0);return;}}catch(_){}if(String(raw).includes('chart_create_session')||String(raw).includes('set_auth_token')||String(raw).includes('switch_timezone')||String(raw).includes('resolve_symbol'))return;setTimeout(()=>this.close(),0);}close(){if(this.readyState===3)return;this.readyState=3;const e=new Event('close');this.dispatchEvent(e);this.onclose?.(e);}}window.WebSocket=MockWS;
</script>""".replace('FIXTURE',fixture)
  # Exact main page and original scripts/CSS, inlined for restricted Chromium environments.
  source=(rootpath/'index.html').read_text()
  if (rootpath/'axisflow-logo.webp').exists():source=source.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((rootpath/'axisflow-logo.webp').read_bytes()).decode())
  def inline_script(m):
   file=(rootpath/m.group(1).split('?')[0]).resolve();code=file.read_text();code=code.replace('mouseChampionUrl: ""','mouseChampionUrl: "https://fixture.invalid/brains/champion.json"') if file.name=='config.js' else code;return '<script>'+code.replace('</script','<\\/script')+'</script>'
  source=re.sub(r'<script defer src="([^"]+)"></script>',inline_script,source)
  def inline_css(m):
   file=(rootpath/m.group(1).split('?')[0]).resolve();return '<style>'+file.read_text()+'</style>'
  source=re.sub(r'<link rel="stylesheet" href="([^"]+)">',inline_css,source)
  if legacy:
   init=init.replace('</script>',"mem.setItem('SStateLiquidityRadar.workspace.v1.5',JSON.stringify({layout:{version:2},activeId:'chart-1',windows:[{id:'chart-1',symbol:'BTC',behindCrypto:true,locked:true,showMA3:false,timeframe:'4H',geom:{x:7,y:7,w:320,h:360}}]}));</script>")
  source=source.replace('<head>','<head>'+init,1)
  page.set_content(source,wait_until='domcontentloaded');page.wait_for_function('window.LIQ_TEST && window.LIQ_WORKSPACE && LIQ_TEST.records.find(r=>r.id==="BTC")?.bars4h?.length>=21',timeout=30000)
  page.wait_for_function('LIQ_TEST.records.find(r=>r.id==="BTC")?.daily?.length>=60',timeout=45000)
  # wait all startup history jobs when possible, avoid layout comparison mid-boot
  # Only require chart data; note actions do not depend on all market rows.
  if False:
   page.wait_for_function('LIQ_TEST.records.find(r=>r.id==="BTC")?.syncDaily?.length===180',timeout=30000)
  page.wait_for_timeout(500)
  # Show the page containing BTC, and put BTC at top of chart for a repeatable baseline.
  page.evaluate('''()=>{const r=LIQ_TEST.records.find(x=>x.id==='BTC');LIQ_TEST.jumpToSymbol(r);for(let i=1;i<=3;i++){LIQ_TEST.setMarketPage(i);if(!document.querySelector('#liq-crypto-list [data-symbol="BTC"]').hidden)break;}}''')
  page.wait_for_timeout(500)
  geom=page.evaluate('''()=>{const rect=e=>{if(!e)return null;let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100)};const selectors=['#liq-crypto-nav','#liq-custom-nav','#chartWindowLayer','.floating-chart','.tck-canvas','#liq-crypto-list .liq-nav-row:not([hidden])','#liq-custom-list .liq-nav-row','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-item','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-symbol-group','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-values','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-indicators','#liq-custom-list .liq-nav-row .liq-nav-item','#liq-custom-list .liq-nav-row .liq-nav-values'];return Object.fromEntries(selectors.map(s=>[s,rect(document.querySelector(s))]))}''')
  requests.extend([[name,*r] for r in page.evaluate('window.__requests')]);page.screenshot(path=str(out/(name+'.png')))
  return ctx,page,geom,errors

 def metrics(page):
  return page.evaluate("""()=>{let c=LIQ_WORKSPACE.getActiveWindow().el;let box=e=>{let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};return {chart:box(c),head:box(c.querySelector('.chart-titlebar')),plot:box(c.querySelector('.radar-area')),list:box(document.querySelector('#liq-crypto-nav')),custom:box(document.querySelector('#liq-custom-nav')),buttons:Object.fromEntries([...c.querySelectorAll('.chart-head-buttons button')].map(b=>[b.classList[0],box(b)]))}}""")
 for size in [(1280,576),(1366,768),(390,844)]:
  ctx,pg,_,err=setup(base,size,'before-'+str(size[0]));old=metrics(pg);assert 'chart-send-back' in old['buttons'];assert not err,err;ctx.close()
  ctx,pg,_,err=setup(new,size,'after-'+str(size[0]));now=metrics(pg)
  assert 'chart-send-back' not in now['buttons'], 'obsolete send-back button still present'
  assert list(now['buttons'])==['chart-lock','chart-maximize','chart-reset','chart-minimize','chart-close'],now
  for k in ['chart','head','plot','list','custom']:
   assert max(abs(a-b) for a,b in zip(old[k],now[k]))<=1,(size,k,old[k],now[k])
  for k in now['buttons']:
   assert max(abs(a-b) for a,b in zip(old['buttons'][k][2:],now['buttons'][k][2:]))<=1,(size,k)
   if k!='chart-lock':assert max(abs(a-b) for a,b in zip(old['buttons'][k],now['buttons'][k]))<=1,(size,k,old['buttons'][k],now['buttons'][k])
  c=pg.locator('.floating-chart').first
  if size[0]<800 and pg.locator('#customHide').is_visible():pg.locator('#customHide').click()
  c.locator('.chart-lock').click();assert pg.evaluate('LIQ_WORKSPACE.getActiveWindow().locked')
  c.locator('.chart-lock').click();assert not pg.evaluate('LIQ_WORKSPACE.getActiveWindow().locked')
  c.locator('.chart-maximize').click();assert pg.evaluate('LIQ_WORKSPACE.getActiveWindow().maximized')
  c.locator('.chart-maximize').click();assert not pg.evaluate('LIQ_WORKSPACE.getActiveWindow().maximized')
  c.locator('.chart-reset').click();assert not pg.evaluate('LIQ_WORKSPACE.getActiveWindow().maximized')
  c.locator('.chart-minimize').click();assert not c.is_visible();pg.locator('.chart-task-tab').first.click();assert c.is_visible()
  c.locator('.chart-ma3-toggle').click();assert not pg.evaluate('LIQ_WORKSPACE.getActiveWindow().showMA3');c.locator('.chart-ma3-toggle').click();assert pg.evaluate('LIQ_WORKSPACE.getActiveWindow().showMA3')
  pg.locator('#chartAddWindow').click();assert pg.locator('.floating-chart').count()==2
  assert pg.locator('.chart-send-back').count()==0
  pg.evaluate('LIQ_WORKSPACE.focusWindow(LIQ_WORKSPACE.getWindows()[0].id)');assert pg.evaluate('LIQ_WORKSPACE.getActiveWindow().id===LIQ_WORKSPACE.getTopWindow().id')
  pg.locator('.floating-chart.is-focused .chart-close').click();assert pg.locator('.floating-chart').count()==1
  assert not err,err;results[str(size[0])]={'before':old,'after':now};ctx.close();print('PASS geometry and remaining controls',size,flush=True)
 ctx,pg,_,err=setup(new,(1366,768),'legacy-1366',True)
 assert pg.evaluate('LIQ_WORKSPACE.getActiveWindow().locked && !LIQ_WORKSPACE.getActiveWindow().showMA3')
 assert pg.evaluate('!LIQ_WORKSPACE.getActiveWindow().behindCrypto && !LIQ_WORKSPACE.getActiveWindow().el.classList.contains("behind-crypto")')
 assert pg.evaluate('typeof LIQ_WORKSPACE.sendBack === "undefined" && typeof LIQ_WORKSPACE.sendBackWindow === "undefined"')
 assert pg.evaluate('!JSON.parse(localStorage.getItem("SStateLiquidityRadar.workspace.v1.5")).windows[0].behindCrypto')
 assert not err,err;ctx.close();print('PASS legacy workspace migration',flush=True)
 (out/'geometry.json').write_text(json.dumps(results,indent=2));browser.close()
