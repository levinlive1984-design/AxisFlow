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
window.fetch=async function(url,opts={}){const u=new URL(String(url),'https://fixture.invalid/'),p=u.pathname,q=u.searchParams;let data;const F=window.__fixture;if(p.endsWith('VERSION.json'))data=F.version;else if(p.endsWith('champion.json'))data=F.pack;else if(p.endsWith('adaptive-confidence.json')){if(!window.__qualityFixture){const Q=window.MTConfidence;const m={id:F.pack.evolution.winner,savedAt:F.pack.savedAt,weightKey:Q.weightKey(F.pack.brains[0])};const samples=Array.from({length:100},(_,i)=>Array.from({length:30},(_,j)=>({direction:'long',score:i,state:'rising',r:j%4===0?-1:1}))).flat();window.__qualityFixture=Q.fit(samples,m);}data=window.__qualityFixture;}else if(p.includes('/klines')){let s=(q.get('symbol')||'BTC_USDT_PERP').split('_')[0],i=q.get('interval')||'4H',n=+(q.get('limit')||130);window.__requests.push([s,i,n]);let a=F.bars[s]||F.bars.DEFAULT;let rows=a[i==='1D'?1:0];if(q.has('endTime'))rows=rows.filter(b=>b[0]<=+q.get('endTime'));data={data:{klines:rows.slice(-n)},source:q.has('endTime')?'PIONEX_HISTORY':'test-fixture',fetched_at:new Date(F.now).toISOString()};}else if(p.includes('/tickers'))data={tickers:F.symbols.map(symbol=>({symbol:symbol+'_USDT_PERP',price:(F.bars[symbol]||F.bars.DEFAULT)[0].at(-1)[4],time:F.now}))};else if(p.includes('/workspace'))data={revision:1,custom:['BTC','ETH','QQQX']};else if(p.includes('/settings'))data={revision:1,riskDefaults:{riskAmount1:1000,riskAmount2:100}};else if(p.includes('/drawings'))data={revision:1,drawings:[],tombstones:{},preferences:{}};else if(p.includes('coinglass'))data={ok:true,range:'7d',data:[{symbol:'BTC',maxLongLiquidationPrice:90,maxShortLiquidationPrice:60}]};else data={ok:true,alerts:[],items:[],data:[]};return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});};
class MockWS extends EventTarget{static OPEN=1;static CONNECTING=0;static CLOSED=3;constructor(){super();this.readyState=0;setTimeout(()=>{this.readyState=1;const e=new Event('open');this.dispatchEvent(e);this.onopen?.(e);},0);}send(){if(this.readyState!==1)return;setTimeout(()=>this.close(),0);}close(){if(this.readyState===3)return;this.readyState=3;const e=new Event('close');this.dispatchEvent(e);this.onclose?.(e);}}window.WebSocket=MockWS;
</script>""".replace('FIXTURE',fixture)
  def inline_script(m):
   file=(rootpath/m.group(1).split('?')[0]).resolve();code=file.read_text();code=code.replace("{type:'truck-youtube-open'},location.origin","{type:'truck-youtube-open'},'*'") if file.name=='youtube-player-host.js' else code;code=code.replace("{type:'SSTATE_FG_VISIBILITY',open},location.origin","{type:'SSTATE_FG_VISIBILITY',open},'*'") if file.name=='fear-greed-popover.js' else code;code=code.replace('mouseChampionUrl: ""','mouseChampionUrl: "https://fixture.invalid/brains/champion.json"') if file.name=='config.js' else code;return '<script>'+code.replace('</script','<\\/script')+'</script>'
  source=re.sub(r'<script defer src="([^"]+)"></script>',inline_script,source)
  def inline_css(m):
   file=(rootpath/m.group(1).split('?')[0]).resolve();return '<style>'+file.read_text()+'</style>'
  source=re.sub(r'<link rel="stylesheet" href="([^"]+)">',inline_css,source)
  source=source.replace('<head>','<head>'+init,1)
  page.route('https://img.youtube.com/**',lambda route:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="120" height="90" fill="#334b60"/><path d="M48 25L85 45 48 65Z" fill="#e9edef"/></svg>'))
  page.set_content(source,wait_until='domcontentloaded');page.wait_for_function('window.LIQ_TEST && window.LIQ_WORKSPACE && LIQ_TEST.records.find(r=>r.id==="BTC")?.bars4h?.length>=21',timeout=30000)
  page.wait_for_function('LIQ_TEST.records.find(r=>r.id==="BTC")?.daily?.length>=60',timeout=45000)
  page.wait_for_function('LIQ_TEST.records.every(r=>r.lastAttempt.day&&r.lastAttempt.h4)&&LIQ_TEST.state.loadingJobs===0',timeout=90000)
  # wait all startup history jobs when possible, avoid layout comparison mid-boot
  # Geometry is independent of full market warmup. The chart has both daily and 4H history.
  page.wait_for_timeout(500)
  # Show the page containing BTC, and put BTC at top of chart for a repeatable baseline.
  page.evaluate('''()=>{const r=LIQ_TEST.records.find(x=>x.id==='BTC');LIQ_TEST.jumpToSymbol(r);for(let i=1;i<=3;i++){LIQ_TEST.setMarketPage(i);if(!document.querySelector('#liq-crypto-list [data-symbol="BTC"]').hidden)break;}}''')
  page.wait_for_timeout(500)
  geom=page.evaluate('''()=>{const rect=e=>{if(!e)return null;let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100)};const selectors=['#liq-crypto-nav','#liq-custom-nav','#chartWindowLayer','.floating-chart','.tck-canvas','#liq-crypto-list .liq-nav-row:not([hidden])','#liq-custom-list .liq-nav-row','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-item','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-symbol-group','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-values','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-indicators','#liq-custom-list .liq-nav-row .liq-nav-item','#liq-custom-list .liq-nav-row .liq-nav-values'];return Object.fromEntries(selectors.map(s=>[s,rect(document.querySelector(s))]))}''')
  requests.extend([[name,*r] for r in page.evaluate('window.__requests')]);page.screenshot(path=str(out/(name+'.png')))
  return ctx,page,geom,errors



 for w,h in [(1366,768),(1280,600),(390,844)]:
  tag=f'{w}x{h}'
  c0,p0,g0,e0=setup(base,(w,h),'before-'+tag);c0.close()
  c1,p1,g1,e1=setup(new,(w,h),'after-'+tag)
  assert not e0 and not e1,(e0,e1)
  print(tag,'geometry',g0,g1,flush=True)
  expected=0
  for sel in ['#liq-crypto-nav','#liq-custom-nav']:
   assert abs(g1[sel][2]-g0[sel][2]-expected)<.2,(sel,g0[sel],g1[sel])
  for sel in ['#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-item','#liq-custom-list .liq-nav-row .liq-nav-item']:
   assert abs(g1[sel][2]-g0[sel][2])<=1 and abs(g1[sel][3]-g0[sel][3])<=1,(sel,g0[sel],g1[sel])
  assert abs(g1['.floating-chart'][2]-g0['.floating-chart'][2]+expected)<=1
  assert abs(g1['.floating-chart'][3]-g0['.floating-chart'][3])<=1
  p1.evaluate("""()=>{let r=LIQ_TEST.records.find(x=>x.id==='BTC');r.ma3Points=[{ma:95,mid:100,half:20},{ma:96,mid:100,half:20},{ma:98,mid:100,half:20}];r.ma3State=AxisFlowMA3.classify(r.ma3Points);LIQ_TEST.renderRow(r);LIQ_TEST.reorder();for(let i=1;i<=3;i++){LIQ_TEST.setMarketPage(i);if(!document.querySelector('#liq-crypto-list [data-symbol="BTC"]').hidden)break;}}""")
  row=p1.locator('#liq-crypto-list [data-symbol="BTC"].liq-nav-row'); mirror=p1.locator('#liq-custom-list [data-symbol="BTC"].liq-nav-row')
  assert row.locator('.metric-ma3 button').get_attribute('data-kind')=='below-far'
  assert mirror.locator('.metric-ma3 button').get_attribute('data-kind')=='below-far'
  for r in [row,mirror]:
   assert r.locator('.liq-nav-indicators').evaluate('(e)=>Array.from(e.children).map(x=>x.className).join("|")')=='metric metric-mid|metric metric-ma3|metric metric-ha'
   boxes=[r.locator(s).evaluate('(e)=>{let b=e.getBoundingClientRect();return {x:b.x,width:b.width}}') for s in ['.liq-nav-item','.mouse-signal-icon','.metric-mid','.metric-ma3','.metric-ha']]
   assert all(a['x']+a['width']<=b['x']+.5 for a,b in zip(boxes,boxes[1:])),boxes
   assert r.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'),r.bounding_box()
  tile=row.locator('.ma3-tile');tile.hover(); tip=p1.locator('#ma3Tooltip');assert tip.is_visible();assert '下方回升中' in tip.inner_text();b=tip.bounding_box();assert b['x']>=0 and b['x']+b['width']<=w and b['y']>=0 and b['y']+b['height']<=h,b
  p1.screenshot(path=str(out/('hover-'+tag+'.png')))
  p1.keyboard.press('Escape');assert not tip.is_visible()
  p1.locator('#drawingManageButton').click();modal=p1.locator('#dwManageModal');assert modal.is_visible();assert '設定' in p1.locator('#drawingManageButton').inner_text();assert p1.locator('#ma3Friction').input_value()=='5'
  assert p1.locator('#dwDefaultRiskSave').is_visible() and p1.locator('#dwManagerRefresh').count()==1
  p1.locator('#ma3Friction').evaluate('(e)=>{e.value=20;e.dispatchEvent(new Event("input",{bubbles:true}));}');assert p1.locator('#ma3FrictionValue').inner_text()=='20%'
  assert row.locator('.ma3-tile').get_attribute('data-kind')=='below-near';assert mirror.locator('.ma3-tile').get_attribute('data-kind')=='below-near';assert p1.evaluate('localStorage.getItem(AxisFlowMA3.KEY)')=='20'
  p1.screenshot(path=str(out/('settings-'+tag+'.png')))
  p1.locator('#ma3FrictionReset').click();assert p1.locator('#ma3Friction').input_value()=='5';assert row.locator('.ma3-tile').get_attribute('data-kind')=='below-far'
  p1.locator('#dwManageClose').click();assert not modal.is_visible();mirror.locator('.ma3-tile').hover();assert tip.is_visible();assert '下方回升中' in tip.inner_text()
  p1.keyboard.press('Escape');p1.locator('#liq-custom-list .liq-nav-item[data-symbol="ETH"]').click();p1.wait_for_function('LIQ_WORKSPACE.getActiveWindow()?.symbol==="ETH"')
  p1.locator('#liq-custom-list .liq-nav-row[data-symbol="ETH"] .liq-alert-bell').click();assert p1.locator('#liq-alert-modal').is_visible();p1.locator('#liq-alert-close').click()
  p1.locator('#liq-custom-list .liq-nav-row[data-symbol="ETH"] .liq-nav-mark-trigger').click();assert p1.locator('#liq-mark-palette').is_visible();p1.keyboard.press('Escape');assert not p1.locator('#liq-mark-palette').is_visible()
  if True:
   # Assert actual rendered color and direction on ten shapes.
   data=p1.evaluate('''()=>{const cases=[[96,99,102],[103,105,108],[115,114,110],[107,104,100.5],[104,100.4,100.8],[104,101,98],[97,95,92],[90,92,95],[94,96,99.5],[97,99.8,99.3]],results=[];const rows=[...document.querySelectorAll('#liq-crypto-list .liq-nav-row:not([hidden])')];for(let i=0;i<cases.length;i++){const r=LIQ_TEST.records.find(x=>x.id===rows[i].dataset.symbol);r.ma3Points=cases[i].map(ma=>({ma,mid:100,half:20}));r.ma3State=AxisFlowMA3.classify(r.ma3Points);LIQ_TEST.renderRow(r);results.push(r.ma3State.pattern);}return results;}''')
   assert data==['cross-up','above-up','above-down','floor-test','floor-rebound','cross-down','below-down','below-up','ceiling-test','ceiling-reject'],data
   palette={'cross-up':'rgb(255, 212, 0)','above-far':'rgb(0, 230, 118)','above-near':'rgb(200, 239, 200)','cross-down':'rgb(176, 108, 255)','below-far':'rgb(255, 48, 48)','below-near':'rgb(255, 200, 222)'}
   for t in p1.locator('#liq-crypto-list .liq-nav-row:not([hidden]) .ma3-tile').all()[:10]:
    kind=t.get_attribute('data-kind');assert t.locator('.ma3-band').evaluate('(e)=>getComputedStyle(e).backgroundColor')==palette[kind],kind
    geometry=t.evaluate("""e=>{let b=e.querySelector('.ma3-band').getBoundingClientRect(),x=e.querySelector('.ma3-text').getBoundingClientRect(),d=e.querySelector('.ma3-dot').getBoundingClientRect();return {band:b.y,text:x.y,textEnd:x.bottom,dot:d.y+d.height/2,center:x.y+x.height/2}}""")
    assert (geometry['band']>=geometry['textEnd']-.5 if t.get_attribute('data-side')=='1' else geometry['band']<geometry['text']),geometry
    assert (geometry['dot']>geometry['center'] if t.get_attribute('data-direction')=='up' else geometry['dot']<geometry['center']),geometry
   p1.screenshot(path=str(out/('matrix-'+tag+'.png')))
   for values,kind in [([96,99,102],'cross-up'),([103,105,108],'above-far'),([107,104,100.5],'above-near'),([104,101,98],'cross-down'),([97,95,92],'below-far'),([94,96,99.5],'below-near')]:
    p1.evaluate("""values=>{const r=LIQ_TEST.records.find(x=>x.id==='BTC');r.ma3Points=values.map(ma=>({ma,mid:100,half:20}));r.ma3State=AxisFlowMA3.classify(r.ma3Points);LIQ_TEST.renderRow(r);LIQ_TEST.reorder();}""",values)
    for t in [row.locator('.ma3-tile'),mirror.locator('.ma3-tile')]:
     assert t.get_attribute('data-kind')==kind,(kind,t.get_attribute('data-kind'));assert t.locator('.ma3-band').evaluate('(e)=>getComputedStyle(e).backgroundColor')==palette[kind]
  assert not e1,e1
  c1.close();print('PASS',tag,flush=True)
 browser.close()
