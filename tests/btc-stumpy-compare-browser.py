import re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
html=(ROOT/'index.html').read_text()
html=re.sub(r'<script\b[^>]*>[\s\S]*?</script>','',html)
html=re.sub(r'<link\b[^>]+(?:rel="stylesheet"|rel="icon")[^>]*>','',html)
# stub only external market data and background persistence; real workspace and chart engine are loaded
stub='''
 window.fixtureErrors=[];window.onerror=(msg,url,line)=>window.fixtureErrors.push(String(msg)+'@'+line);
 window.AxisFlowSymbol={display:s=>String(s||'').replace(/_USDT_PERP$/,'')};
 window.LIQ_SHARED_STATE={ready:Promise.resolve(),setLayout:()=>{},getLayout:()=>({version:2}),changed:()=>{}};
 window.LIQ_PERSISTENT_SETTINGS={ready:Promise.resolve(),current:()=>({riskDefaults:{riskAmount1:49,riskAmount2:14}}),subscribe:()=>{},update:async()=>({valid:true,synced:true})};
 window.DrawingWorkspace={snapshot:()=>({drawings:[],tombstones:{},preferences:{showBollinger:true,showHaSteps:false},loaded:true}),subscribe:()=>{},symbolKey:s=>s,calcPosition:()=>null,setHa:()=>{},setPrefs:()=>{}};
 window.LiqMouseSignal={isFresh:()=>false};
 function bars(tf,n=220){const dt=tf==='1W'?7*86400:tf==='1D'?86400:4*3600,base=Date.UTC(2022,0,3);return Array.from({length:n},(_,i)=>{const p=47000*Math.exp(i*.0014+Math.sin(i*.16)*.06+Math.cos(i*.046)*.09),o=p*(1+Math.sin(i*.88)*.006),c=p*(1+Math.sin(i*.9+1)*.006);return {t:base+i*dt*1000,o,h:Math.max(o,c)*1.015,l:Math.min(o,c)*.985,c,v:1000+i};});}
 const h4=bars('4H',220),days=bars('1D',220),weeks=bars('1W',105);
 window.LIQ_CHART_API={hasSymbol:s=>s==='BTC',getData:s=>({symbol:s,price:days.at(-1).c,priceText:days.at(-1).c.toFixed(2),source:'BTC Controlled Pionex-shaped OHLC',capsules:[],chart:{bars:h4,daily:days,price:days.at(-1).c,upper:days.at(-1).c*1.12,lower:days.at(-1).c*.88,updatedAt:Date.now()}}),updateActiveSelection:()=>{},getWeeklySpec:()=>({pionex:'BTC_USDT_PERP',tv:'PIONEX:BTCUSDT.P'}),getHistoryState:()=>({phase:'loaded',count:220}),primeVisibleHistory:async()=>true};
 window.LIQ_WEEKLY_HISTORY={focus:()=>{},getWeeks:()=>weeks,info:()=>({phase:'loaded',source:'Controlled Pionex 1D',days:735}),ensure:async()=>true,loadOlder:async()=>false};
'''

import sys, os
sys.path.insert(0,str(ROOT/'engine'))
from stumpy_predict import compute_prediction
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,height in [v for v in [(1366,768),(1280,600),(390,844)] if str(v[0]) in os.environ.get("AXISFLOW_BROWSER_WIDTHS","1366,1280,390").split(",")]:
  page=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content(html)
  for css in ['style.css','mouse-signal.css','youtube-player-host.css']:page.add_style_tag(content=(ROOT/css).read_text())
  for js in ['vendor/engine.js','daily-sync.js','chart4h.js','stumpy-analog.js','stumpy-client.js','trading-chart-kit.js']:page.add_script_tag(content=(ROOT/js).read_text())
  page.add_script_tag(content=stub)
  # Test the retained optional official STUMPY branch with the normally-off flag explicitly enabled.
  page.evaluate('window.SSTATE_CONFIG = { enableOfficialStumpy: true }')
  page.add_script_tag(content=(ROOT/'workspace.js').read_text())
  page.wait_for_timeout(900)
  assert page.locator('.chart-analog-toggle').count()>=2,(width,errors)
  if width<=1280:
   page.evaluate('''() => { document.querySelectorAll('#liq-custom-nav,#liq-crypto-nav').forEach(e=>{e.style.display='none'}); }''')
  def official(argument):
   return compute_prediction(argument['rows'],argument['tf'])
  page.expose_function('officialPython',official)
  page.evaluate('''() => {window.AxisFlowOfficialStumpy={predict:async (rows,tf)=>await window.officialPython({rows,tf})};}''')
  print('WIDTH',width,'BUTTONS',page.locator('.chart-analog-toggle').count(), 'ERRORS',errors,flush=True)
  for tf in [x for x in ['4H','1D','1W'] if x in os.environ.get('AXISFLOW_BROWSER_TFS','4H,1D,1W').split(',')]:
   print('STEP period', width, tf, flush=True)
   if tf!='4H':page.locator(f'button[data-period="{tf}"]').first.evaluate("el=>el.click()");page.wait_for_timeout(380)
   original=page.evaluate('LIQ_WORKSPACE.getActiveWindow().dwController.chart.timeScale().getVisibleLogicalRange()')
   j=page.locator('.chart-analog-toggle:not(.chart-stumpy-toggle)').first
   o=page.locator('.chart-stumpy-toggle').first
   print("STEP js click",width,tf,flush=True);j.click(timeout=6000);page.wait_for_timeout(260)
   jsstate=page.evaluate('''({engine:LIQ_WORKSPACE.getActiveWindow().dwController.analogEngine,label:document.querySelector('.tck-analog-info')?.textContent,match:LIQ_WORKSPACE.getActiveWindow().dwController.analogResult.matches.map(x=>x.startIndex),rate:LIQ_WORKSPACE.getActiveWindow().dwController.analogResult.historicalRatePct})''')
   assert jsstate['engine']=='js' and '歷史預測成功率' in jsstate['label'],jsstate
   assert '參考歷史：' in jsstate['label'],'JS 片段來源缺失'
   if width==390: assert page.locator('.tck-analog-info').is_visible(),'手機沒有推演資訊'
   if tf=='1D' and width==1366:
    folder=ROOT.parent/'checks';folder.mkdir(exist_ok=True)
    page.screenshot(path=str(folder/'rc38_JS_1366.png'))
   print("STEP official click",width,tf,flush=True);o.click(timeout=6000);page.wait_for_function("LIQ_WORKSPACE.getActiveWindow().dwController.analogEngine === 'stumpy'",timeout=30000)
   state=page.evaluate('''({engine:LIQ_WORKSPACE.getActiveWindow().dwController.analogEngine,label:document.querySelector('.tck-analog-info')?.textContent,bars:LIQ_WORKSPACE.getActiveWindow().dwController.analogResult.bars.length,prev:document.querySelector('.tck-analog-official')?.textContent,buttons:[...document.querySelectorAll('.chart-analog-toggle')].map(e=>e.getAttribute('aria-pressed'))})''')
   assert state['engine']=='stumpy' and state['bars']==8 and '歷史預測成功率' in state['label'] and state['buttons']==['false','true'],state
   official_stats=page.evaluate('''({match:LIQ_WORKSPACE.getActiveWindow().dwController.analogResult.matches.map(x=>x.startIndex),rate:LIQ_WORKSPACE.getActiveWindow().dwController.analogResult.historicalRatePct})''')
   assert official_stats['match']==jsstate['match'] and official_stats['rate']==jsstate['rate'],('candidate mismatch',tf,jsstate,official_stats)
   assert '參考歷史：' in state['label'],'官方 STUMPY 片段來源缺失'
   if tf=='1D':
    out=ROOT.parent/'checks';out.mkdir(exist_ok=True)
    page.screenshot(path=str(out/f'rc38_official_STUMPY_{width}.png'),full_page=False)
   o.click(timeout=6000);page.wait_for_timeout(180)
   restored=page.evaluate('LIQ_WORKSPACE.getActiveWindow().dwController.chart.timeScale().getVisibleLogicalRange()')
   assert restored==original,('restore',tf,original,restored)
   print('PASS',width,tf,'JS and Python STUMPY overlay, percentage, restore',flush=True)
  assert not errors,errors
  print('PASS errors',width,len(errors),flush=True)
  page.close()
 b.close()
