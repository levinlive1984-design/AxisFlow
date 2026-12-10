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
 def setup(root,size,name):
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


 for size in [(1074,610),(1366,768),(390,844)]:
  ctx,page,geom,errors=setup(new,size,'new-'+str(size[0]));page.wait_for_function('LIQ_WORKSPACE.getActiveWindow()?.dwController?.chart')
  page.evaluate('window.c=LIQ_WORKSPACE.getActiveWindow().dwController');chart=page.locator('.floating-chart').filter(has=page.locator('.tck-canvas')).first
  # Use the real active chart, toolbar and screen hit-test.
  page.evaluate('c.w.el.id="anchor-test-chart"');chart=page.locator('#anchor-test-chart')
  if size[0]<800 and page.locator('#customHide').is_visible():page.locator('#customHide').click()
  chart.locator('[data-tool="text"]').click();xy=page.evaluate("""()=>{let b=c.host.getBoundingClientRect();let w=c.chart.timeScale().width(),h=c.chart.panes()[0].getHeight();for(let y of [.28,.35,.45,.2])for(let x of [.62,.50,.74,.40]){let px=b.x+w*x,py=b.y+h*y,el=document.elementFromPoint(px,py);if(el?.closest('.tck-canvas')===c.host)return [px,py];}throw Error('no uncovered chart point')}""");page.mouse.click(*xy);page.wait_for_timeout(300)
  chart.locator('.tck-text-edit').click();pop=chart.locator('.tck-text-pop');pop.locator('textarea').fill('方向：做空\n入場：5.29–5.34萬附近\n信心度：中\n倉位：10%\n交易計畫備忘');pop.locator('select[data-text-position]').select_option('anchored');pop.locator('button[title=白]').click();pop.get_by_text('儲存',exact=True).click();page.wait_for_timeout(300)
  note=chart.locator('.tck-anchored-text');assert note.count()==1;position=lambda:note.evaluate('(n)=>[parseFloat(n.style.left),parseFloat(n.style.top),n.offsetWidth,n.offsetHeight]');a=position();page.screenshot(path=str(out/f'full-{size[0]}-before.png'))
  page.evaluate('c.chart.timeScale().setVisibleLogicalRange({from:10,to:40});c.setRawRange(30000,100000)');page.wait_for_timeout(250);assert max(abs(x-y) for x,y in zip(a,position()))<=1,(a,position());page.screenshot(path=str(out/f'full-{size[0]}-after.png'))
  for tf in ['1D','1W','4H']:
   print('switch period',size,tf,flush=True);chart.locator('[data-period="'+tf+'"]').evaluate('(b)=>b.click()');page.wait_for_function('tf=>c.identity?.includes("|"+tf+"|")&&c.anchorNodes.size===1',arg=tf,timeout=12000);page.wait_for_timeout(200);assert max(abs(x-y) for x,y in zip(a,position()))<=1,(tf,a,position())
  # Settings panel visible and contains correct mode.
  print('edit note',size,flush=True);note.dblclick(timeout=5000);assert pop.locator('select[data-text-position]').input_value()=='anchored';assert pop.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'), 'text settings horizontal overflow';assert pop.locator('.tck-text-align button').last.evaluate('(b)=>b.getBoundingClientRect().right<=b.closest(".tck-text-pop").getBoundingClientRect().right'), 'alignment button clipped';page.screenshot(path=str(out/f'full-{size[0]}-settings.png'));pop.get_by_text('取消',exact=True).click();assert not errors,errors
  print('PASS full workspace',size,'actual T, settings, fixed coordinates, 1D/1W/4H toolbar handlers, edit',flush=True);ctx.close()
 browser.close()
