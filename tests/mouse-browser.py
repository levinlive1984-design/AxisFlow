import base64,json,math,time,os,sys,threading,mimetypes,re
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
def brain(size):return dict(size=size,W=[[0]*size for _ in range(20)],B=[0]*20,V=[[0]*20 for _ in range(29)],C=[0]*29,updates=1,seed=1)
pack=dict(version=1,source='bitstamp',modelFlavor='sstate',epoch=500,savedAt='2026-12-07T00:00:00Z',settings=dict(fee=.001,slip=.0003),evolution=dict(generation=1,winner='G001-A',mouse=0,graduated=False),brains=[brain(n) for n in (114,125,138)])
b=pack['brains'][0];b['W'][0][0]=20;b['V'][4][0]=10;b['V'][12][0]=-10;b['C'][0]=.2
# known fixture controlled only by the test; no production model or data fabricated.
requests=[];results={};out=Path(sys.argv[3] if len(sys.argv)>3 else 'mouse_radar_test');out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox','--no-proxy-server'])
 def setup(root,size,name):
  ctx=browser.new_context(viewport={'width':size[0],'height':size[1]},device_scale_factor=1)
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  rootpath=Path(root)/'MultiAssetLiquidityRadar' if (Path(root)/'MultiAssetLiquidityRadar').exists() else Path(root)
  source=(rootpath/'index.html').read_text()
  if (rootpath/'axisflow-logo.webp').exists():source=source.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((rootpath/'axisflow-logo.webp').read_bytes()).decode())
  fixture = json.dumps({'bars':cache,'symbols':syms,'pack':pack,'now':NOW,'version':json.loads((rootpath/'VERSION.json').read_text())},separators=(',',':'))
  init="""<script>
window.__fixture=FIXTURE;window.__requests=[];const map=new Map();const mem={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear(),key:i=>[...map.keys()][i]||null,get length(){return map.size}};Object.defineProperty(window,'localStorage',{value:mem});mem.setItem('SStateLiquidityRadar.customPERP.v1',JSON.stringify(['BTC','ETH','QQQX']));Object.defineProperty(window,'indexedDB',{value:undefined});
window.fetch=async function(url,opts={}){const u=new URL(String(url),'https://fixture.invalid/'),p=u.pathname,q=u.searchParams;let data;const F=window.__fixture;if(p.endsWith('VERSION.json'))data=F.version;else if(p.endsWith('champion.json'))data=F.pack;else if(p.endsWith('adaptive-confidence.json')){if(!window.__qualityFixture){const Q=window.MTConfidence;const m={id:F.pack.evolution.winner,savedAt:F.pack.savedAt,weightKey:Q.weightKey(F.pack.brains[0])};const samples=Array.from({length:100},(_,i)=>Array.from({length:30},(_,j)=>({direction:'long',score:i,state:'rising',r:j%4===0?-1:1}))).flat();window.__qualityFixture=Q.fit(samples,m);}data=window.__qualityFixture;}else if(p.includes('/klines')){let s=(q.get('symbol')||'BTC_USDT_PERP').split('_')[0],i=q.get('interval')||'4H',n=+(q.get('limit')||130);window.__requests.push([s,i,n]);let a=F.bars[s]||F.bars.DEFAULT;data={data:{klines:a[i==='1D'?1:0].slice(-n)},source:'test-fixture',fetched_at:new Date(F.now).toISOString()};}else if(p.includes('/tickers'))data={tickers:F.symbols.map(symbol=>({symbol:symbol+'_USDT_PERP',price:(F.bars[symbol]||F.bars.DEFAULT)[0].at(-1)[4],time:F.now}))};else if(p.includes('/workspace'))data={revision:1,custom:['BTC','ETH','QQQX']};else if(p.includes('/settings'))data={revision:1,riskDefaults:{riskAmount1:1000,riskAmount2:100}};else if(p.includes('/drawings'))data={revision:1,drawings:[],tombstones:{},preferences:{}};else if(p.includes('coinglass'))data={ok:true,range:'7d',data:[{symbol:'BTC',maxLongLiquidationPrice:90,maxShortLiquidationPrice:60}]};else data={ok:true,alerts:[],items:[],data:[]};return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});};
class MockWS extends EventTarget{static OPEN=1;static CONNECTING=0;static CLOSED=3;constructor(){super();this.readyState=0;setTimeout(()=>{this.readyState=1;const e=new Event('open');this.dispatchEvent(e);this.onopen?.(e);},0);}send(){if(this.readyState!==1)return;setTimeout(()=>this.close(),0);}close(){if(this.readyState===3)return;this.readyState=3;const e=new Event('close');this.dispatchEvent(e);this.onclose?.(e);}}window.WebSocket=MockWS;
</script>""".replace('FIXTURE',fixture)
  def inline_script(m):
   file=(rootpath/m.group(1).split('?')[0]).resolve();code=file.read_text();code=code.replace('mouseChampionUrl: ""','mouseChampionUrl: "https://fixture.invalid/brains/champion.json"') if file.name=='config.js' else code;return '<script>'+code.replace('</script','<\\/script')+'</script>'
  source=re.sub(r'<script defer src="([^"]+)"></script>',inline_script,source)
  def inline_css(m):
   file=(rootpath/m.group(1).split('?')[0]).resolve();return '<style>'+file.read_text()+'</style>'
  source=re.sub(r'<link rel="stylesheet" href="([^"]+)">',inline_css,source)
  source=source.replace('<head>','<head>'+init,1)
  page.set_content(source,wait_until='domcontentloaded');page.wait_for_function('window.LIQ_TEST && window.LIQ_WORKSPACE && LIQ_TEST.records.find(r=>r.id==="BTC")?.bars4h?.length>=21',timeout=30000)
  page.wait_for_function('LIQ_TEST.records.find(r=>r.id==="BTC")?.daily?.length>=60',timeout=45000)
  # wait all startup history jobs when possible, avoid layout comparison mid-boot
  page.wait_for_function('LIQ_TEST.records.every(r=>r.lastAttempt.day&&r.lastAttempt.h4)&&LIQ_TEST.state.loadingJobs===0',timeout=90000)
  if name.startswith('new'):
   page.wait_for_function('LIQ_TEST.records.find(r=>r.id==="BTC")?.mouseSignal',timeout=30000)
  page.wait_for_timeout(500)
  # Show the page containing BTC, and put BTC at top of chart for a repeatable baseline.
  page.evaluate('''()=>{const r=LIQ_TEST.records.find(x=>x.id==='BTC');LIQ_TEST.jumpToSymbol(r);for(let i=1;i<=3;i++){LIQ_TEST.setMarketPage(i);if(!document.querySelector('#liq-crypto-list [data-symbol="BTC"]').hidden)break;}}''')
  page.wait_for_timeout(500)
  geom=page.evaluate('''()=>{const rect=e=>{if(!e)return null;let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100)};const selectors=['#liq-crypto-nav','#liq-custom-nav','#chartWindowLayer','.floating-chart','.tck-canvas','#liq-crypto-list .liq-nav-row:not([hidden])','#liq-custom-list .liq-nav-row','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-item','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-symbol-group','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-values','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-indicators','#liq-custom-list .liq-nav-row .liq-nav-item','#liq-custom-list .liq-nav-row .liq-nav-values'];return Object.fromEntries(selectors.map(s=>[s,rect(document.querySelector(s))]))}''')
  requests.extend([[name,*r] for r in page.evaluate('window.__requests')]);page.screenshot(path=str(out/(name+'.png')))
  return ctx,page,geom,errors
 for size in [(1792,864),(1366,768),(760,420)]:
  key=f'{size[0]}x{size[1]}'
  c0,p0,g0,e0=setup(base,size,'base-'+key);c0.close()
  c1,p1,g1,e1=setup(new,size,'new-'+key)
  assert g1['#liq-crypto-nav'][2]<g0['#liq-crypto-nav'][2],(key,g0,g1)
  assert g1['#liq-custom-nav'][2]<g0['#liq-custom-nav'][2],(key,g0,g1)
  assert p1.locator('.metric-s,.metric-cci,#signalSpotlightButton,#browserNotifyButton').count()==0
  assert p1.evaluate("[...document.querySelectorAll('.liq-nav-indicators')].every(e=>[...e.children].map(c=>c.className).join('|')==='metric metric-mid|metric metric-ha')")
  assert not p1.locator('.chart-semantic.cci,.chart-semantic.s').count()
  assert g1['.floating-chart'][2]>=g0['.floating-chart'][2]
  state=p1.evaluate('''()=>Object.fromEntries(['BTC','ETH','QQQX'].map(id=>{const r=LIQ_TEST.records.find(x=>x.id===id);return [id,{signal:r.mouseSignal?.direction||null,day:r.mouseDaily?.length,h4:r.mouseH4?.length}]}))''')
  assert state['QQQX']['signal'] is None,state
  assert state['BTC']['signal']=='long' and state['ETH']['signal']=='short',state
  assert p1.evaluate('LIQ_TEST.records.find(r=>r.id==="SOL").mouseSignal.direction')=='wait'
  # icons on main and mirror have identical signal state; no text overlap if rendered.
  fits=p1.evaluate('''()=>[...document.querySelectorAll('.mouse-signal-icon[data-fit="1"]:not([hidden])')].filter(b=>b.getBoundingClientRect().width&&b.getClientRects().length).map(b=>{const row=b.closest('.liq-nav-row'),n=row.querySelector('.liq-nav-symbol-group').getBoundingClientRect(),v=row.querySelector('.liq-nav-values').getBoundingClientRect(),a=b.getBoundingClientRect();const overlap=(x,y)=>x.left<y.right-.1&&x.right>y.left+.1&&x.top<y.bottom-.1&&x.bottom>y.top+.1;return {id:b.dataset.mouseSymbol,ok:!overlap(a,n)&&!overlap(a,v)}})''')
  assert fits and all(x['ok'] for x in fits),(key,fits)
  if size[0]>800:
   icon=p1.locator('#liq-custom-list .mouse-signal-icon[data-mouse-symbol="BTC"]');assert icon.is_visible();icon.click();p1.wait_for_selector('#mouse-signal-card:not([hidden])');card=p1.locator('#mouse-signal-card');assert '做多' in card.inner_text() and '未校準為勝率' in card.inner_text() and '止盈' in card.inner_text();assert '自適應交易品質' in card.inner_text() and '研究分・排序未通過' in card.inner_text();assert card.locator('progress').count()==1;box=card.bounding_box();assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=size[0]+1 and box['y']+box['height']<=size[1]+1;p1.screenshot(path=str(out/('card-'+key+'.png')))
   count=p1.evaluate('DrawingWorkspace.snapshot("BTC").drawings.length');card.locator('.mouse-chart-preview').click();p1.wait_for_function('LIQ_WORKSPACE.getActiveWindow()?.dwController?.lines?.["mouse-entry"]');assert p1.evaluate('DrawingWorkspace.snapshot("BTC").drawings.length')==count
   p1.screenshot(path=str(out/('rr-'+key+'.png')))
   icon.click();p1.locator('#mouse-signal-card .mouse-chart-preview').click();assert p1.evaluate('!LIQ_WORKSPACE.getActiveWindow()?.dwController?.lines?.["mouse-entry"]')
  if size[0]<=800:
   icon=p1.locator('#liq-custom-list .mouse-signal-icon[data-mouse-symbol="BTC"]');assert icon.is_visible();icon.click();card=p1.locator('#mouse-signal-card');box=card.bounding_box();assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=size[0]+1 and box['y']+box['height']<=size[1]+1;assert card.evaluate('(e)=>e.scrollHeight>e.clientHeight');p1.screenshot(path=str(out/('card-'+key+'.png')));card.locator('[data-mouse-close]').click()
  if size[0]==1792:
   # Simulate the next successful remote champion fetch, with a B-model policy.
   p1.evaluate('''()=>{const p=window.__fixture.pack;p.evolution={generation:2,winner:'G002-B',mouse:1,graduated:false};p.brains[1].C[10]=4;p.savedAt='2026-12-07T01:00:00Z';document.dispatchEvent(new Event('visibilitychange'));}''')
   p1.wait_for_function('LiqMouseSignal.inspect().champion==="G002-B" && LIQ_TEST.records.find(r=>r.id==="BTC").mouseSignal?.direction==="short"')
   assert p1.locator('#liq-custom-list .mouse-signal-icon[data-mouse-symbol="BTC"]').get_attribute('data-direction')=='short';assert p1.evaluate('LIQ_TEST.records.find(r=>r.id==="BTC").mouseSignal.quality.score===null');assert p1.evaluate('LIQ_TEST.records.find(r=>r.id==="ETH").mouseSignal.quality.status==="unsupported"')
   p1.screenshot(path=str(out/'champion-switch-1792x864.png'))
  assert not e1,(key,e1)
  results[key]={'rails_shrunk':True,'baseline_geometry':g0,'geometry':g1,'signals':state,'icons_checked':len(fits),'page_errors':e1,'base_errors':e0};print(key,results[key],flush=True);(out/'measurements.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));c1.close()
 browser.close()
(out/'measurements.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));(out/'requests.json').write_text(json.dumps(requests));print('browser PASS',flush=True)
