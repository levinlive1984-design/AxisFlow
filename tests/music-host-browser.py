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
  # wait all startup history jobs when possible, avoid layout comparison mid-boot
  # Geometry is independent of full market warmup. The chart has both daily and 4H history.
  page.wait_for_timeout(500)
  # Show the page containing BTC, and put BTC at top of chart for a repeatable baseline.
  page.evaluate('''()=>{const r=LIQ_TEST.records.find(x=>x.id==='BTC');LIQ_TEST.jumpToSymbol(r);for(let i=1;i<=3;i++){LIQ_TEST.setMarketPage(i);if(!document.querySelector('#liq-crypto-list [data-symbol="BTC"]').hidden)break;}}''')
  page.wait_for_timeout(500)
  geom=page.evaluate('''()=>{const rect=e=>{if(!e)return null;let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100)};const selectors=['#liq-crypto-nav','#liq-custom-nav','#chartWindowLayer','.floating-chart','.tck-canvas','#liq-crypto-list .liq-nav-row:not([hidden])','#liq-custom-list .liq-nav-row','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-item','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-symbol-group','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-values','#liq-crypto-list .liq-nav-row:not([hidden]) .liq-nav-indicators','#liq-custom-list .liq-nav-row .liq-nav-item','#liq-custom-list .liq-nav-row .liq-nav-values'];return Object.fromEntries(selectors.map(s=>[s,rect(document.querySelector(s))]))}''')
  requests.extend([[name,*r] for r in page.evaluate('window.__requests')]);page.screenshot(path=str(out/(name+'.png')))
  return ctx,page,geom,errors


 # HTTP navigation is blocked here: use srcdoc for test only. The URL is
 # asserted separately; real DOM and postMessage exercise the embed protocol.
 music=(Path(new)/'youtube-player/index.html').read_text()
 music=music.replace('(async function App() {', "window.YT={PlayerState:{PLAYING:1,PAUSED:2,ENDED:0},Player:function(target,o){\nthis.state=-1;this.id='';this.ids=['CmakzijsMVM','IsyK6YJvvmo','u7La1XWubp8',...Array.from({length:196},(_,i)=>'mock'+String(i).padStart(7,'0'))];\nthis.getPlaylist=()=>this.ids;this.cuePlaylist=()=>{};this.getPlayerState=()=>this.state;this.getCurrentTime=()=>12;this.getDuration=()=>210;this.setVolume=()=>{};this.seekTo=()=>{};\nthis.change=(s)=>{this.state=s;o.events.onStateChange?.({data:s})};this.loadVideoById=(id)=>{this.id=id;this.change(1)};this.cueVideoById=(id)=>{this.id=id;this.change(2)};this.playVideo=()=>this.change(1);this.pauseVideo=()=>this.change(2);this.stopVideo=()=>this.change(0);this.destroy=()=>{};\nsetTimeout(()=>o.events.onReady?.({target:this}),5);}};"+'\n'+'const testTracks=[],testPlaylists=[],testPrefs={},testState={};Object.assign(DB,{open:async()=>{},getAllTracks:async()=>structuredClone(testTracks),getAllPlaylists:async()=>structuredClone(testPlaylists),addTrackMeta:async t=>{const id=testTracks.length+1;testTracks.push({...t,id});return id},updateTrackMeta:async t=>{testTracks[t.id-1]=structuredClone(t)},addPlaylist:async p=>{const id=testPlaylists.length+1;testPlaylists.push({...p,id});return id},updatePlaylist:async p=>{testPlaylists[p.id-1]=structuredClone(p)},getPref:async k=>testPrefs[k]??null,savePref:async(k,v)=>testPrefs[k]=v,getState:async k=>testState[k]??null,saveState:async(k,v)=>testState[k]=v});window.fetch=async()=>({ok:false});'+'\n(async function App() {',1)
 music=music.replace("const truckEmbed=new URLSearchParams(location.search).get('truckEmbed')==='1';","const truckEmbed=true;")
 music=music.replace("const origin=location.protocol==='file:'?'*':location.origin;","const origin='*';")
 def foot(page):
  return page.evaluate("""()=>{const rect=s=>{let e=document.querySelector(s);if(!e)return null;let r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,visible:!!(r.width&&r.height)}};return Object.fromEntries(['#fgTrigger','#axisMusicTrigger','#clock','#diagToggle','#terminalStatus','#chartTaskbar','#workspaceFooter','#liq-crypto-nav','#liq-custom-nav','.floating-chart'].map(s=>[s,rect(s)]))}""")
 sizes=[tuple(map(int,s.split('x'))) for s in os.getenv('TEST_SIZES','1280x600,1366x768,390x844,760x420').split(',')]
 for w,h in sizes:
  key=f'{w}x{h}'
  c0,p0,g0,e0=setup(base,(w,h),'before-'+key);f0=foot(p0);c0.close()
  c1,p1,g1,e1=setup(new,(w,h),'after-'+key);f1=foot(p1)
  assert not e0 and not e1,(key,e0,e1)
  a=f1['#fgTrigger'];b=f1['#axisMusicTrigger'];d=f1['#diagToggle'];t=f1['#chartTaskbar'];old=f0['#fgTrigger']
  assert a['right']<=b['x']+.1 and b['right']<=d['x']+.1,(key,f1)
  assert 30<=old['x']-a['x']<=45,(key,f0,f1)
  assert abs(f1['#diagToggle']['x']-f0['#diagToggle']['x'])<=1,(key,f0,f1)
  assert abs(b['y']+b['h']/2-(a['y']+a['h']/2))<=1,(key,f1)
  assert t['right']<=a['x']+1 or t['bottom']<=a['y']+1,(key,'taskbar overlap',f1)
  assert f1['#terminalStatus']['right']<=a['x']+1,(key,'terminal overlay',f1)
  assert p1.evaluate("document.elementFromPoint(...[document.getElementById('axisMusicTrigger').getBoundingClientRect()].flatMap(r=>[r.x+r.width/2,r.y+r.height/2])).closest('#axisMusicTrigger')!==null")
  for sel in ['#liq-crypto-nav','#liq-custom-nav','.floating-chart']:
   for k in ['x','y','w','h']: assert abs(f0[sel][k]-f1[sel][k])<=1,(key,sel,f0[sel],f1[sel])
  assert p1.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),key
  trigger=p1.locator('#axisMusicTrigger'); panel=p1.locator('#axisMusicPanel'); fr=p1.locator('#axisMusicFrame')
  assert not panel.is_visible() and fr.get_attribute('src') is None,key
  assert fr.get_attribute('data-src')=='./youtube-player/index.html?truckEmbed=1&v=1.0.0-rc.8'
  p1.evaluate("""html=>{const frame=document.getElementById('axisMusicFrame');let calls=0;Object.defineProperty(frame,'src',{set(v){calls++;window.__musicSrc=v;window.__musicLoads=calls;frame.srcdoc=html;}});}""",music)
  trigger.click();assert panel.is_visible();assert trigger.get_attribute('aria-expanded')=='true';assert p1.evaluate('window.__musicLoads')==1
  child=p1.frame_locator('#axisMusicFrame'); child.locator('#btn-add-yt-welcome').wait_for(timeout=10000)
  p1.wait_for_function('document.getElementById("axisMusicFrame").contentWindow.__truckPlayerReady===true',timeout=15000)
  box=panel.bounding_box();assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=w+1 and box['y']+box['height']<=h+1,(key,box)
  assert box['y']+box['height']<=f1['#workspaceFooter']['y'],(key,box)
  p1.screenshot(path=str(out/('music-welcome-'+key+'.png')))
  child.locator('#btn-add-yt-welcome').click();child.locator('#prompt-input').fill('https://youtube.com/playlist?list=PLq79Dm7z59pl4cgbHkTphDuhqu5HcxSsn');child.locator('#prompt-confirm').click()
  inner=p1.locator('#axisMusicFrame').element_handle().content_frame()
  inner.wait_for_function('Library.getAll().length===199 && Player.isPlaying()',timeout=20000)
  assert child.locator('.track-item').count()==199;assert child.locator('#mini-player').is_visible()
  p1.screenshot(path=str(out/('music-playlist-'+key+'.png')))
  before=inner.evaluate('Player.getCurrentTrack().videoId');child.locator('#mini-next').click();inner.wait_for_function('(id)=>Player.getCurrentTrack().videoId!==id',arg=before)
  child.locator('#mini-play').click();assert not inner.evaluate('Player.isPlaying()');child.locator('#mini-play').click();assert inner.evaluate('Player.isPlaying()')
  track=inner.evaluate('Player.getCurrentTrack().videoId');child.locator('#truck-card-close').click();panel.wait_for(state='hidden');assert inner.evaluate('Player.isPlaying()')
  trigger.click();panel.wait_for(state='visible');assert inner.evaluate('Player.getCurrentTrack().videoId')==track;assert inner.evaluate('Player.isPlaying()');assert p1.evaluate('window.__musicLoads')==1
  p1.evaluate("window.postMessage({type:'truck-youtube-close'},'*')");p1.wait_for_timeout(100);assert panel.is_visible()
  trigger.click();assert not panel.is_visible();assert inner.evaluate('Player.isPlaying()');trigger.click();assert panel.is_visible()
  trigger.click();p1.locator('#fgTrigger').click();assert p1.locator('#fgPanel').is_visible();p1.locator('#fgTrigger').click();assert not p1.locator('#fgPanel').is_visible()
  p1.locator('#liq-custom-list .liq-nav-item[data-symbol="ETH"]').click();p1.wait_for_function('LIQ_WORKSPACE.getActiveWindow()?.symbol==="ETH"')
  assert not e1,(key,e1)
  results[key]={'before':f0,'after':f1,'musicPanel':box,'playlistMockCount':199,'errors':e1};print('PASS',key,'footer shift',round(old['x']-a['x'],2),'199 simulated tracks, next/pause/resume, close/reopen, Fear & Greed, market click',flush=True);c1.close()
 browser.close()
(out/'measurements.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print('PASS music host browser regression',flush=True)
