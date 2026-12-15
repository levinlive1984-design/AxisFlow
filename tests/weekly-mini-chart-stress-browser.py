"""Chromium large-table smoke/performance test; mocked network, production engines and renderer."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from datetime import datetime,timezone,timedelta
import base64, json, re, time, os, sys
R=Path(__file__).resolve().parents[1]
BASE=datetime(2026,1,5,tzinfo=timezone.utc);W=timedelta(days=7);N=int(sys.argv[1] if len(sys.argv)>1 else '120')
weeks=[(101,100)]*25;weeks[-4:]=[(99,120),(119,94),(93,91),(90,97)]
bars=[]
for i,(op,cl) in enumerate(weeks):
 for d in range(3 if i==24 else 7):
  dt=BASE+i*W+timedelta(days=d);o=op if d==0 else cl
  bars.append({'time':int(dt.timestamp()*1000),'open':o,'high':max(o,cl)+1,'low':min(o,cl)-1,'close':cl,'volume':100})
symbols=[f'X{i:04d}' for i in range(N)]
fixture={'rows':[{'s':f'PIONEX:{k}USDT.P','d':[k,k,'PIONEX',97,90,98,89]} for k in symbols],
 'symbols':[{'symbol':k+'_USDT_PERP','base':k,'type':'PERP','status':'TRADING'} for k in symbols],
 'bars':{k+'_USDT_PERP':bars for k in symbols}}
html=(R/'PIONEX_DailyMA3_Scanner.html').read_text(encoding='utf-8')
html=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+ (R/m.group(1)).read_text(encoding='utf-8').replace('</script',r'<\/script')+'</script>',html)
html=html.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((R/'axisflow-logo.webp').read_bytes()).decode())
init='''<script>const fixture=__DATA__;window._warm=[];window.fetch=async(url,options)=>{const u=new URL(url,location.href);let data;if(u.hostname==='scanner.tradingview.com')data={totalCount:fixture.rows.length,data:fixture.rows};else if(u.pathname.endsWith('/api/monitor/symbols'))data={symbols:fixture.symbols};else if(u.pathname.endsWith('/api/monitor/klines')){const sym=u.searchParams.get('symbol');window._warm.push(sym);data={source:'TEST',klines:fixture.bars[sym]||[]}}else return new Response('{}',{status:404});return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}})};</script>'''.replace('__DATA__',json.dumps(fixture))
html=html.replace('<head>','<head>'+init,1)
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1366,'height':768},accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.install(time=datetime(2026,6,24,12,0,tzinfo=timezone.utc))
 print(f'fixture size: {len(html)/1e6:.2f} MB; attaching DOM...',flush=True)
 page.set_content(html,wait_until='load',timeout=25000)
 print('DOM ready',flush=True)
 for el in page.locator('input[name="midState"]').all():el.check()
 start=time.perf_counter();print('click scan',flush=True);page.locator('#run').click();print('scanning',flush=True)
 try:
  page.wait_for_function("document.querySelector('#status').textContent.startsWith('掃描完成')",timeout=50000)
 except Exception:
  print('DIAG',page.locator('#status').inner_text(),page.locator('#done').inner_text(),page.locator('#diag').inner_text()[-800:],errors,flush=True)
  raise
 elapsed=time.perf_counter()-start
 counts=page.evaluate('''()=>({rows:document.querySelectorAll('#rows tr').length,svg:document.querySelectorAll('.weekly-mini svg').length,warm:window._warm.length,docScroll:document.documentElement.scrollWidth>innerWidth,tableScroll:document.querySelector('.gridbox').scrollWidth>document.querySelector('.gridbox').clientWidth})''')
 assert counts=={'rows':N,'svg':N,'warm':N,'docScroll':False,'tableScroll':False},counts
 assert not errors,errors
 page.locator('th[data-sort="weeklyRank"] button').click()
 assert page.locator('#rows tr').count()==N
 print(f'PASS: {N} OHLCV contracts, {N} SVG mini weekly charts, one Pionex daily warm per contract, no desktop table overflow, sorted render; elapsed {elapsed:.2f}s; browser errors={len(errors)}')
 page.close();browser.close()
