"""AxisFlow rc32: browser test of actual daily + weekly engines with controlled OHLCV.
No test doubles for calculation engines; only external network responses are simulated.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from datetime import datetime,timezone,timedelta
import json,re,base64,csv,os,sys

R=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/mnt/data/axisflow_rc34_work/checks');OUT.mkdir(parents=True,exist_ok=True)
WEEK=timedelta(days=7);START=datetime(2026,1,5,tzinfo=timezone.utc)

def make_weeks(second,events=True):
    w=[(101,100)]*25
    if events:
        w[-4]=(99,120);w[-3]=(119,94);w[-2]=(93,91);w[-1]=(90,second)
    daily=[]
    for i,(op,cl) in enumerate(w):
        for d in range(3 if i==len(w)-1 else 7):
            dt=START+i*WEEK+timedelta(days=d)
            o=op if d==0 else cl
            daily.append({'time':int(dt.timestamp()*1000),'open':o,'high':max(o,cl)+1,'low':min(o,cl)-1,'close':cl,'volume':100})
    return daily

cases={'BDOWN':make_weeks(97),'BUP':make_weeks(127),'NOCROSS':make_weeks(100,False)}
# Seven days of one missing recent week: valid daily scan, but weekly history cannot be trusted.
cases['WGAP']=[b for b in make_weeks(100,False) if not (START+19*WEEK <= datetime.fromtimestamp(b['time']/1000,timezone.utc) < START+20*WEEK)]
symbols={x:x+'_USDT_PERP' for x in cases}
rows=[{'s':f'PIONEX:{s}USDT.P','d':[s,s,'PIONEX',data[-1]['close'],data[-1]['open'],data[-1]['high'],data[-1]['low']]} for s,data in cases.items()]
# Raw Pionex quotes are in existing TradingView OHLC format. Same OHLCV used by both engines.
fixture={'rows':rows,'symbols':[{'symbol':v,'base':k,'type':'PERP','status':'TRADING'} for k,v in symbols.items()], 'bars':{symbols[k]:v for k,v in cases.items()}}
html=(R/'PIONEX_DailyMA3_Scanner.html').read_text(encoding='utf-8')
html=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+ (R/m.group(1)).read_text(encoding='utf-8').replace('</script',r'<\/script')+'</script>',html)
html=html.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((R/'axisflow-logo.webp').read_bytes()).decode())
init='''<script>window._calls=[];const fixture=__FIXTURE__;
window.fetch=async(url,options)=>{
 const u=new URL(url,location.href);let data;
 if(u.hostname==='scanner.tradingview.com'){data={totalCount:fixture.rows.length,data:fixture.rows};}
 else if(u.pathname.endsWith('/api/monitor/symbols'))data={symbols:fixture.symbols};
 else if(u.pathname.endsWith('/api/monitor/klines')){const sym=u.searchParams.get('symbol');window._calls.push(sym);data={source:'OFFLINE_TEST',klines:fixture.bars[sym]||[]};}
 else return new Response('{}',{status:404});
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};</script>'''.replace('__FIXTURE__',json.dumps(fixture))
html=html.replace('<head>','<head>'+init,1)

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1366,768),(1280,600),(390,844)]:
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    print('install clock',w,flush=True);page.clock.install(time=datetime(2026,6,24,12,0,tzinfo=timezone.utc))
    print('set content',w,flush=True);page.set_content(html,wait_until='load');print('content loaded',w,flush=True)
    assert [x.replace('\n',' ').strip() for x in page.locator('thead th').all_inner_texts()]==['幣種 ↕','現價 ↕','日中軌斜率 ↕','日 MA3 ↕','近8週週K·MA3','週線續勢 ▲','週 MA3 ↕'],page.locator('thead').inner_text()
    assert page.locator('input[name="midState"]').count()==4
    assert page.locator('input[name="midState"][value="flat"]').is_checked()
    assert page.locator('#resetSort').count()==0, 'obsolete reset sort button must be removed'
    assert page.locator('details.note').count()==1, 'documentation collapsible details must exist'
    assert not page.locator('details.note').evaluate('(x)=>x.open'), 'documentation must default collapsed'
    page.locator('details.note > summary').click()
    assert page.locator('details.note').evaluate('(x)=>x.open')
    if w==1366: page.screenshot(path=str(OUT/'AxisFlow_rc34_ExpandedNotes_1366.png'),full_page=False)
    page.locator('details.note > summary').click()
    assert not page.locator('details.note').evaluate('(x)=>x.open')
    if w>=1280:
       panel=page.locator('.scanner-heading').bounding_box()
       buttons=page.locator('.controls').bounding_box()
       assert buttons['x']>panel['x']+panel['width']*.57, (w,panel,buttons)
       assert abs(panel['y']-buttons['y'])<80,(w,panel,buttons)

    assert page.locator('input[name="weekState"]').count()==0
    assert page.locator('[data-mode="weekly"]').count()==0
    for el in page.locator('input[name="midState"]').all():el.check()
    print('click scan',w,flush=True);page.locator('#run').click();print('clicked scan',w,flush=True)
    print('wait scan',w,flush=True)
    try:page.wait_for_function("document.querySelector('#status').textContent.startsWith('掃描完成')",timeout=12000)
    except Exception:
       print('SCAN DEBUG',w,'status',page.locator('#status').inner_text(),'diag',page.locator('#diag').inner_text(),'requests',page.evaluate('window._calls'),'errors',errors,flush=True)
       raise
    print('status:',page.locator('#status').inner_text(),flush=True)
    assert page.locator('#failed').inner_text()=='0',(w,page.locator('#diag').inner_text())
    assert page.locator('#rows tr').count()==4,(w,page.locator('#status').inner_text(),page.locator('#diag').inner_text())
    def row(s):return page.locator('#rows tr').filter(has=page.get_by_role('link',name=s,exact=True))
    assert row('BDOWN').locator('.week-event').count()==0
    assert row('BUP').locator('.week-event').count()==0
    assert row('NOCROSS').locator('.week-event').count()==0
    assert row('WGAP').locator('.week-stage').inner_text()=='週資料不足'
    assert row('WGAP').locator('.weekly-mini svg').count()==0
    for sym in ['BDOWN','BUP','NOCROSS']:
        mini=row(sym).locator('.weekly-mini')
        assert mini.count()==1
        assert mini.locator('svg line').count()==9
        assert mini.locator('svg rect').count()==9  # eight candle bodies and live-week lane
        assert mini.locator('svg polyline').count()==1
        assert mini.get_attribute('role')=='img'
        assert '週' in mini.get_attribute('aria-label')
    assert row('BDOWN').locator('.weekly-mini svg circle').count()==3  # two breakouts + one pullback
    assert row('NOCROSS').locator('.weekly-mini svg circle').count()==0
    assert row('BUP').locator('.weekly-mini svg polyline').get_attribute('stroke')=='#f238a8'
    chart=row('BDOWN').locator('.weekly-mini');chart.scroll_into_view_if_needed();chart.hover();
    guide=chart.locator('svg .weekly-hover-guide')
    assert guide.count()==1, 'missing chart dashed horizontal cursor'
    assert guide.evaluate('(x)=>Number.parseFloat(getComputedStyle(x).opacity)')==1
    assert page.locator('#weeklyTooltip').is_hidden(), 'mini chart must not show old tooltip'
    b=chart.bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+20)
    first_y=float(guide.get_attribute('y1'))
    page.mouse.move(b['x']+b['width']/2,b['y']+46)
    next_y=float(guide.get_attribute('y1'))
    assert next_y>first_y+20,(first_y,next_y)
    assert guide.get_attribute('y1')==guide.get_attribute('y2'), 'guide must be horizontal'
    page.screenshot(path=str(OUT/f'AxisFlow_rc34_HoverGuide_{w}.png'),full_page=False)
    page.mouse.move(4,4)
    assert guide.evaluate('(x)=>Number.parseFloat(getComputedStyle(x).opacity)')==0
    assert page.locator('#weeklyTooltip').is_hidden()
    assert '缺口' in row('WGAP').locator('.week-stage').get_attribute('data-tip')
    assert row('BDOWN').locator('.week-stage').inner_text()=='二突·下斜'
    assert row('BUP').locator('.week-stage').inner_text()=='二突·上斜'
    assert row('NOCROSS').locator('.week-stage').inner_text()=='無突破記憶'
    assert '首破(3週前)' in row('BDOWN').locator('.week-stage').get_attribute('data-tip')
    assert '2次 / 8週' in row('BDOWN').locator('.week-stage').get_attribute('data-tip')
    assert '回落(2週前)' in row('BDOWN').locator('.week-stage').get_attribute('data-tip')
    assert '二突(本週·預)' in row('BDOWN').locator('.week-stage').get_attribute('data-tip')
    stage=row('BDOWN').locator('.week-stage')
    stage.scroll_into_view_if_needed();stage.hover();page.locator('#weeklyTooltip').wait_for(state='visible',timeout=2000)
    assert '首破(3週前)' in page.locator('#weeklyTooltip').inner_text()
    tooltip_box=page.locator('#weeklyTooltip').bounding_box()
    assert tooltip_box['x']>=0 and tooltip_box['y']>=0 and tooltip_box['x']+tooltip_box['width']<=w+1 and tooltip_box['y']+tooltip_box['height']<=h+1,tooltip_box
    page.screenshot(path=str(OUT/f'AxisFlow_rc34_Tooltip_{w}.png'),full_page=False)
    stage.press('Tab');page.locator('#weeklyTooltip').wait_for(state='hidden',timeout=2000)
    assert row('BDOWN').locator('.ma3-tile').count()==2
    assert row('BDOWN').locator('td').count()==7
    assert row('BDOWN').locator('.ma3-tile').nth(1).get_attribute('data-direction')=='down'
    assert row('BUP').locator('.ma3-tile').nth(1).get_attribute('data-direction')=='up'
    # Confirm all three contracts used only ONE warm daily K request each, not separate weekly requests.
    assert sorted(page.evaluate('window._calls'))==sorted(symbols.values()),page.evaluate('window._calls')
    with page.expect_download() as d:page.locator('#csv').click()
    exported=list(csv.DictReader(open(d.value.path(),encoding='utf-8-sig')))
    assert len(exported)==4
    assert {'週線續勢','週突破時間軸','現價與週MA3差%','週上穿紀錄'}<=exported[0].keys()
    assert '平緩天數' not in exported[0] and '布林壓縮%' not in exported[0]
    assert {x['幣種'] for x in exported}==set(symbols)
    assert page.locator('#rows .week-stage').first.inner_text()=='二突·下斜'
    assert page.locator('th[data-sort="weeklyRank"]').get_attribute('aria-sort')=='ascending'
    page.locator('th[data-sort="weeklyRank"] button').click()
    assert page.locator('th[data-sort="weeklyRank"]').get_attribute('aria-sort')=='descending'
    assert page.locator('th[data-sort="weeklyCount"]').count()==0
    page.locator('th[data-sort="weeklyRank"] button').click()
    assert page.locator('th[data-sort="weeklyRank"]').get_attribute('aria-sort')=='ascending'
    dimensions=page.evaluate('''()=>({body:document.documentElement.scrollWidth,viewport:innerWidth,head:[...document.querySelectorAll('thead th')].map(x=>({w:Math.round(x.getBoundingClientRect().width),h:Math.round(x.getBoundingClientRect().height)})),rows:[...document.querySelectorAll('#rows tr')].map(x=>Math.round(x.getBoundingClientRect().height))})''')
    assert dimensions['body']<=w+1,(w,dimensions)
    if w==1366:assert page.evaluate('document.querySelector(".gridbox").scrollWidth <= document.querySelector(".gridbox").clientWidth+1'),dimensions
    assert len(dimensions['head'])==7 and min(dimensions['rows'])>=72 and max(dimensions['rows'])<=109,(w,dimensions)
    assert not errors,(w,errors)
    # Reset the table's internal scroll after sortable-column interactions.
    page.evaluate("document.querySelector('.gridbox').scrollLeft=0")
    page.screenshot(path=str(OUT/f'AxisFlow_rc34_MiniWeek_{w}.png'),full_page=True)
    # A second screenshot centers the mini SVG column in the horizontal viewport.
    page.evaluate("document.querySelector('.gridbox').scrollLeft=" + ("750" if w==390 else "110"))
    page.screenshot(path=str(OUT/f'AxisFlow_rc34_MiniWeek_chart_{w}.png'),full_page=False)
    print(f'PASS {w}x{h}: 7cols, 8 weekly K SVG, 8wk records, second up/down, tooltip, sorting, CSV, 4 warm requests, weekly gap retained, layout {dimensions}',flush=True)
    ctx.close()
 browser.close()
print('PASS: Daily/Weekly Scanner integrated real OHLC calculators, no browser errors')
