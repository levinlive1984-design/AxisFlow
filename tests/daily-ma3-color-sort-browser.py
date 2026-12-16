"""Real Chromium sort regression for the scanner's day/week MA3 slope-dot groups.
Only the data fixture is synthetic; actual scanner table/render/sort code executes.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64, csv, json, os, re, sys

R=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/mnt/data/axisflow_sort_rc43/checks')
OUT.mkdir(parents=True,exist_ok=True)

specs=[
    ('YA','up', 12,'down', 2),
    ('YB','up',-4,'up',-3),
    ('YC','up', 1,'up', 5),
    ('PD','down',50,'up', 1),
    ('PE','down',-2,'down',10),
    ('PF','down', 4,'down',-5),
    ('FG','flat',99,'flat',99),
    ('FH','flat',-99,'flat',-1),
    ('NM','none',None,'none',None),
]
weekcandles=[{'time':1_767_000_000_000+i*604800000,'open':100+i*.8,'close':100+i*.8+(.9 if i%2 else -.6),
  'high':102+i*.8,'low':99+i*.8,'ma3':100+i*.8,'provisional':i==7,'breakout':i in (1,5),'pullback':i==3} for i in range(8)]
rows=[]
for i,(name,direction,gap,weekdir,wgap) in enumerate(specs):
    week=None if weekdir=='none' else {'weekGapPct':wgap,'maDirection':weekdir,'weekClose':100,'weekMA3':100,
      'miniWeeks':weekcandles,'stage':'first-held','label':'首破後守住','tooltip':'週資料','breakouts':[],'breakoutLabel':'首破'}
    rows.append({'base':name,'symbol':name+'_USDT_PERP','price':100+i,'midState':'flat','midSlope':0,
     'priceGap':gap,'ma3PriceState':{'direction':direction,'gapPct':gap,'kind':'missing' if direction=='none' else 'above-up'},
     'ma3':100,'weekly':week,'weekGapPct':wgap,'weeklyRank':i,'source':'OFFLINE_SORT_TEST','gap':False})

html=(R/'PIONEX_DailyMA3_Scanner.html').read_text('utf-8')
html=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+(R/m.group(1)).read_text('utf-8').replace('</script',r'<\/script')+'</script>',html)
html=html.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((R/'axisflow-logo.webp').read_bytes()).decode())
assert 'const tpe=ms=>' in html
html=html.replace('const tpe=ms=>','window.__loadFixtureRows=rows=>{state.matched=rows;state.universe=rows;state.done=rows.length;state.live=rows.length;progress();render();status("測試資料：已分析 "+rows.length+" 檔（非即時市場）");};\nconst tpe=ms=>',1)

def get_order(page):
    return [x.strip() for x in page.locator('#rows tr td:first-child a').all_inner_texts()]

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height in [(1366,768),(1280,600),(390,844)]:
        ctx=browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
        page=ctx.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(html,wait_until='load')
        page.evaluate('(rows)=>window.__loadFixtureRows(rows)',rows)
        assert len(get_order(page))==9
        assert get_order(page)==[s[0] for s in specs],('weekly default changed',get_order(page))
        page.locator('th[data-sort="priceGap"] button').click()
        assert get_order(page)==['YA','YC','YB','PD','PF','PE','FG','FH','NM'],('day color percent descending',get_order(page))
        assert page.locator('th[data-sort="priceGap"]').get_attribute('aria-sort')=='descending'
        for name in ['YA','YB','YC']:
            assert page.locator('#rows tr').filter(has=page.get_by_role('link',name=name,exact=True)).locator('.ma3-tile').first.get_attribute('data-direction')=='up'
        page.screenshot(path=str(OUT/f'AxisFlow_rc43_Daily_Yellow_Purple_{width}.png'))
        page.locator('th[data-sort="priceGap"] button').click()
        assert get_order(page)==['YB','YC','YA','PE','PF','PD','FH','FG','NM'],('day reverse percentage within color',get_order(page))
        page.locator('th[data-sort="weekGapPct"] button').click()
        assert get_order(page)==['YC','PD','YB','PE','YA','PF','FG','FH','NM'],('weekly color percent descending',get_order(page))
        assert page.locator('th[data-sort="weekGapPct"]').get_attribute('aria-sort')=='descending'
        assert page.locator('.weekly-mini svg').count()==8
        page.screenshot(path=str(OUT/f'AxisFlow_rc43_Weekly_Yellow_Purple_{width}.png'))
        with page.expect_download() as dl:page.locator('#csv').click()
        with open(dl.value.path(),encoding='utf-8-sig',newline='') as f: exported=list(csv.DictReader(f))
        assert [x['幣種'] for x in exported]==get_order(page)
        page.locator('th[data-sort="weekGapPct"] button').click()
        assert get_order(page)==['YB','PD','YC','PF','YA','PE','FH','FG','NM'],('weekly reverse percentage within color',get_order(page))
        page.locator('th[data-sort="weeklyRank"] button').click()
        assert get_order(page)==[s[0] for s in specs],('restore weekly priority',get_order(page))
        page.locator('th[data-sort="price"] button').click()
        assert get_order(page)==[s[0] for s in reversed(specs)],('other numeric sort unaffected',get_order(page))
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),('page X overflow',width)
        assert not errors,(width,errors)
        print('PASS',width,'daily/week yellow purple +% to -%, reversed percent, CSV, ranking, width',flush=True)
        ctx.close()
    browser.close()
