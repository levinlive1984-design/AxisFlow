"""AxisFlow weekly scanner: offline contract.symbol and export regression, NOT a live-market test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, re, base64, csv, io, os
from datetime import datetime,timezone,timedelta
R=Path(__file__).resolve().parents[1]
O=R/'checks-symbol';O.mkdir(exist_ok=True)
day=datetime(2026,12,11,tzinfo=timezone.utc)
keys=[('LIT','LIGHTER',1.9),('WTI','CL',80),('BTC','BTC',47000)]
series={}
rows=[]
contracts=[]
for short,tv,base in keys:
 bars=[]
 for i in range(180):
  dt=day-timedelta(days=179-i)
  o=base*(1+.0032*i)
  c=o*1.0013
  bars.append(dict(time=int(dt.timestamp()*1000),open=o,high=c*1.004,low=o*.996,close=c,volume=100))
 series[short+'_USDT_PERP']=bars
 q=bars[-1]
 rows.append(dict(s='PIONEX:'+tv+'USDT.P',d=[tv,tv,'PIONEX',q['close']*1.005,q['open'],q['high']*1.01,q['low']]))
 contracts.append(dict(symbol=short+'_USDT_PERP',base=tv,type='PERP'))
source=(R/'PIONEX_WeeklyMA3_Scanner.html').read_text()
source=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+(R/m.group(1)).read_text().replace('</script','<\\/script')+'</script>',source)
source=source.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((R/'axisflow-logo.webp').read_bytes()).decode())
fixture={'rows':rows,'contracts':contracts,'series':series}
init='''<script>window.__requests=[];const F=__DATA__;window.fetch=async(url,opts)=>{let u=new URL(url),p=u.pathname,d;if(u.hostname==='scanner.tradingview.com'){d={data:F.rows,totalCount:F.rows.length};}else if(p.endsWith('/api/monitor/symbols')){d={symbols:F.contracts};}else if(p.endsWith('/api/monitor/klines')){const sym=u.searchParams.get('symbol');window.__requests.push(sym);d={klines:F.series[sym],source:'TEST_DATA'};}else {return new Response('{}',{status:404});}return new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}});};</script>'''.replace('__DATA__',json.dumps(fixture))
source=source.replace('<head>','<head>'+init,1)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server'])
 for w,h in [(1366,768),(390,844)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},accept_downloads=True)
  page=ctx.new_page();errs=[];page.on('pageerror',lambda x:errs.append(str(x)))
  page.clock.install(time=datetime(2026,12,11,12,0,tzinfo=timezone.utc))
  page.set_content(source);page.locator('#run').click()
  page.wait_for_function("document.querySelector('#status').textContent.startsWith('掃描完成')",timeout=30000)
  assert page.locator('#failed').inner_text()=='0',page.locator('#diag').inner_text()
  assert page.locator('#rows tr').count()==3,(w,page.locator('#status').inner_text())
  names=page.locator('#rows a').all_text_contents()
  assert set(names)=={'LIT','WTI','BTC'},(w,names)
  links={x.inner_text():x.get_attribute('href') for x in page.locator('#rows a').all()}
  assert 'LIGHTERUSDT.P' in links['LIT'] and 'CLUSDT.P' in links['WTI'],links
  reqs=page.evaluate('window.__requests');assert set(reqs)=={'LIT_USDT_PERP','WTI_USDT_PERP','BTC_USDT_PERP'},reqs
  with page.expect_download() as dl:page.locator('#csv').click()
  exported=list(csv.DictReader(io.StringIO(Path(dl.value.path()).read_text(encoding='utf-8-sig'))))
  assert set(x['幣種'] for x in exported)=={'LIT','WTI','BTC'},exported
  assert not errs,errs
  page.screenshot(path=str(O/f'weekly-{w}.png'),full_page=True)
  ctx.close();print(f'PASS weekly {w}x{h}: {names}, Pionex contracts, TradingView links, CSV, no console error',flush=True)
 browser.close()
