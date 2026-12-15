"""AxisFlow daily scanner midline state multi-select regression using real browser UI.
Expected filters: flat (default), rising, flattening, falling; export reflects visible rows.
External scan API is replaced by four controlled contracts to test filter behavior precisely.
"""
import csv, io, json, os, re, base64, sys
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/mnt/data/axisflow_slope_filter/checks')
OUT.mkdir(parents=True, exist_ok=True)
try:
 source='''(()=>{
const names=['FLAT','RISE','TURN','FALL'];const prices=[101,102,103,104];const rows=names.map((n,i)=>({s:'PIONEX:'+n+'USDT.P',d:[n,n,'PIONEX',prices[i],prices[i]-0.5,prices[i]+0.5,prices[i]-1]}));
const day=Math.floor(Date.now()/86400000)*86400000;
const bars=Array.from({length:180},(_,i)=>({time:day-(179-i)*86400000,open:100,high:101,low:99,close:100,volume:1}));
window.fetch=async (url)=>{const u=new URL(url,location.href);let data;
 if(u.host==='scanner.tradingview.com'){data={totalCount:4,data:rows};}
 else if(u.pathname==='/api/monitor/symbols'){data={symbols:names.map(n=>({symbol:n+'_USDT_PERP',base:n,status:'TRADING'}))};}
 else if(u.pathname==='/api/monitor/klines'){data={source:'CONTROLLED_TEST',klines:bars};}
 else {throw new Error('Unexpected external fetch '+url);}
 return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
};
})();'''
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for w,h in [(1366,768),(1280,600),(390,844)]:
   context=browser.new_context(viewport={'width':w,'height':h},accept_downloads=True,device_scale_factor=1)
   page=context.new_page();errors=[]
   page.on('pageerror',lambda err:errors.append(str(err)))
   document=(ROOT/'PIONEX_DailyMA3_Scanner.html').read_text(encoding='utf-8')
   document=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+ (ROOT/m.group(1)).read_text(encoding='utf-8').replace('</script',r'<\/script')+'</script>',document)
   document=document.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((ROOT/'axisflow-logo.webp').read_bytes()).decode())
   page.set_content(document.replace('<head>','<head><script>'+source+'</script>',1),wait_until='load')
   page.wait_for_function('window.PionexDailyMA3 && window.AxisFlowMA3')
   page.evaluate('''() => {
     const regimes={101:'flat',102:'rising',103:'flattening',104:'falling'};
     PionexDailyMA3.calculate=(bars,quote)=>({
      price:quote.close,ma3:100,mid:100,midState:regimes[quote.close],midSlope:({flat:0.02,rising:0.32,flattening:-0.42,falling:-0.91})[regimes[quote.close]],flatDays:regimes[quote.close]==='flat'?9:0,flatCapped:false,
      compression:30,currentWidth:10,priceGap:quote.close-100,ma3Points:[],ma3PriceBasis:{prev1:100,prev2:100,previousMA:100},gap:false
     });
   }''')
   checks=page.locator('input[name="midState"]')
   assert checks.count()==4, f'Expected four checkboxes, found {checks.count()}'
   got={x.get_attribute('value'):x.is_checked() for x in checks.all()}
   assert got=={'flat':True,'rising':False,'flattening':False,'falling':False},got
   assert page.locator('#allStates').count()==0
   page.locator('#run').click()
   page.wait_for_function("document.querySelector('#status').textContent.startsWith('掃描完成')",timeout=25000)
   def selected():return page.locator('#rows tr a').all_inner_texts()
   assert selected()==['FLAT'],selected()
   assert page.locator('#matched').inner_text()=='1'
   page.screenshot(path=str(OUT/f'AxisFlow_Daily_MA3_filter_default_{w}.png'),full_page=True)
   page.locator('input[value="flattening"][name="midState"]').check()
   assert set(selected())=={'FLAT','TURN'},selected()
   assert page.locator('#matched').inner_text()=='2'
   assert '符合篩選 2' in page.locator('#status').inner_text()
   page.screenshot(path=str(OUT/f'AxisFlow_Daily_MA3_filter_flat_turn_{w}.png'),full_page=True)
   # CSV must follow current view, not all scanned symbols.
   with page.expect_download() as dl:page.locator('#csv').click()
   with open(dl.value.path(),encoding='utf-8-sig') as f:export=list(csv.DictReader(f))
   assert {x['幣種'] for x in export}=={'FLAT','TURN'},export
   page.locator('input[value="flat"][name="midState"]').uncheck()
   page.locator('input[value="flattening"][name="midState"]').uncheck()
   page.locator('input[value="rising"][name="midState"]').check()
   assert selected()==['RISE'],selected()
   page.screenshot(path=str(OUT/f'AxisFlow_Daily_MA3_filter_rising_{w}.png'),full_page=True)
   page.locator('th[data-sort="symbol"] button').click()
   assert selected()==['RISE'],selected()
   # Empty selection shows no results, with CSV disabled (never silently display all).
   page.locator('input[value="rising"][name="midState"]').uncheck()
   assert not selected() and page.locator('#csv').is_disabled()
   page.locator('input[value="falling"][name="midState"]').check()
   assert selected()==['FALL'],selected()
   page.locator('input[value="flat"][name="midState"]').check()
   page.locator('input[value="rising"][name="midState"]').check()
   page.locator('input[value="flattening"][name="midState"]').check()
   assert set(selected())=={'FLAT','RISE','TURN','FALL'}
   page.locator('th[data-sort="weeklyRank"] button').click()
   assert page.locator('th[data-sort="symbol"]').get_attribute('aria-sort')=='none'
   assert page.locator('#resetSort').count()==0
   assert page.locator('#rows tr').count()==4
   assert not errors, errors
   # No unwanted page-level horizontal scrolling. The table itself is allowed to scroll horizontally on mobile.
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (w,page.evaluate('document.documentElement.scrollWidth'))
   page.screenshot(path=str(OUT/f'AxisFlow_Daily_MA3_filter_{w}.png'),full_page=True)
   b=page.locator('.midstate-filter').bounding_box()
   print(f'PASS {w}x{h}: default flat, flat+flattening, rising only, falling only, all, none, sorting, CSV, geometry {b}',flush=True)
   context.close()
  browser.close()
finally:
 pass
