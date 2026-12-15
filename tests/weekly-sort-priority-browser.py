"""Regression: RC33 weekly-stage default ordering, stale breakouts and deleted display column.
Real existing MA3 computation with controlled Pionex OHLCV; mock external HTTP only.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from datetime import datetime, timezone, timedelta
import base64, json, re, os
R=Path(__file__).resolve().parents[1]
START=datetime(2026,1,5,tzinfo=timezone.utc); WEEK=timedelta(days=7)
def sample(changes):
    weeks=[(101,100)]*25
    for i,v in changes.items():weeks[i]=v
    bars=[]
    for i,(op,cl) in enumerate(weeks):
        for d in range(3 if i==24 else 7):
            t=START+i*WEEK+timedelta(days=d)
            o=op if d==0 else cl
            bars.append({'time':int(t.timestamp()*1000),'open':o,'high':max(o,cl)+1,'low':min(o,cl)-1,'close':cl,'volume':100})
    return bars
cases={
    'BDOWN':sample({21:(99,120),22:(119,94),23:(93,91),24:(90,97)}),
    'BUP':sample({21:(99,120),22:(119,94),23:(93,91),24:(90,127)}),
    'EXTENDED':sample({20:(99,120),21:(119,94),22:(93,91),23:(90,120),24:(119,125)}),
    'FIRSTFAIL':sample({22:(99,120),23:(119,94),24:(93,90)}),
    'LATELOSS':sample({21:(99,120),22:(119,94),23:(93,120),24:(119,80)}),
    'OLDLOSS':sample({17:(99,120),18:(119,94),19:(93,120),20:(119,80),21:(79,80),22:(80,78),23:(79,77),24:(77,75)}),
}
rows=[]
for k,bars in cases.items():
    b=bars[-1];rows.append({'s':'PIONEX:'+k+'USDT.P','d':[k,k,'PIONEX',b['close'],b['open'],b['high'],b['low']]})
fixture={'rows':rows,'symbols':[{'symbol':s+'_USDT_PERP','base':s,'type':'PERP','status':'TRADING'} for s in cases],
         'bars':{s+'_USDT_PERP':v for s,v in cases.items()}}
html=(R/'PIONEX_DailyMA3_Scanner.html').read_text(encoding='utf-8')
html=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+(R/m.group(1)).read_text(encoding='utf-8').replace('</script',r'<\/script')+'</script>',html)
html=html.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((R/'axisflow-logo.webp').read_bytes()).decode())
init='''<script>const fixture=__DATA__;window.fetch=async(url)=>{const u=new URL(url,location.href);let data;if(u.hostname==='scanner.tradingview.com')data={totalCount:fixture.rows.length,data:fixture.rows};else if(u.pathname.endsWith('/api/monitor/symbols'))data={symbols:fixture.symbols};else if(u.pathname.endsWith('/api/monitor/klines'))data={source:'TEST',klines:fixture.bars[u.searchParams.get('symbol')]||[]};else return new Response('{}',{status:404});return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}})};</script>'''.replace('__DATA__',json.dumps(fixture))
html=html.replace('<head>','<head>'+init,1)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1366,'height':768})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.clock.install(time=datetime(2026,6,24,12,0,tzinfo=timezone.utc))
    page.set_content(html,wait_until='load')
    assert page.locator('th[data-sort="weeklyRank"]').get_attribute('aria-sort')=='ascending'
    assert page.locator('th[data-sort="weeklyCount"]').count()==0
    for input in page.locator('input[name="midState"]').all():input.check()
    page.locator('#run').click()
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('掃描完成')",timeout=15000)
    assert page.locator('#rows tr:first-child td').count()==7
    got=[tr.locator('a').first.inner_text() for tr in page.locator('#rows tr').all()]
    expected=['BDOWN','BUP','EXTENDED','FIRSTFAIL','LATELOSS','OLDLOSS']
    assert got==expected, ('weekly ranking',got,expected,page.locator('#diag').inner_text())
    row=lambda name:page.locator('#rows tr').filter(has=page.get_by_role('link',name=name,exact=True))
    assert row('OLDLOSS').locator('.week-stage').get_attribute('data-stage')=='second-lost'
    assert '2次 / 8週' in row('OLDLOSS').locator('.week-stage').get_attribute('data-tip')
    assert row('OLDLOSS').locator('.weekly-mini svg').count()==1
    assert [c.get_attribute('data-sort') for c in page.locator('thead th').all()]==['symbol','price','midSlope','priceGap',None,'weeklyRank','weekGapPct']
    assert not page.evaluate('document.querySelector(".gridbox").scrollWidth > document.querySelector(".gridbox").clientWidth'), 'unexpected desktop horizontal scrollbar'
    page.locator('th[data-sort="price"] button').click()
    assert page.locator('th[data-sort="price"]').get_attribute('aria-sort')=='descending'
    page.locator('th[data-sort="weeklyRank"] button').click()
    assert page.locator('th[data-sort="weeklyRank"]').get_attribute('aria-sort')=='ascending'
    assert page.locator('#resetSort').count()==0
    got_after=[tr.locator('a').first.inner_text() for tr in page.locator('#rows tr').all()]
    assert got_after==expected,got_after
    assert not errors,errors
    print('PASS: default weekly-stage order, recent second precedes stale lost second, 7 columns, weekly header sorting, desktop no X-scroll',got)
    browser.close()
