"""Offline Playwright scanner acceptance. Run from repository root."""
import csv, io, json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/axisflow-scanner-checks'); OUT.mkdir(parents=True,exist_ok=True)
BASE=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
subprocess.run(['node',str(ROOT/'tests/daily-ma3-scanner.test.cjs'),str(OUT/'fixtures.json')],check=True)
fixtures=json.loads((OUT/'fixtures.json').read_text()); symbols=['YGG','BTC','ETH','NVDAX','INTCX','1000PEPE','CL','XAU','BRENTOIL','AAPLX','AMZNX','ASMLX','GOOGLX','TRIA']; tv_names=dict(zip(symbols,fixtures)); map_display={'CL':'WTI','TRIA':'LIT'};names={map_display.get(n,n):p for n,p in tv_names.items()};data={n:fixtures[p] for n,p in names.items()}; colors={1:'#92d050',-1:'#ff0000',0:'#a0adb9'}
rows=[{'s':f'PIONEX:{('LIGHTER' if n=='LIT' else 'CL' if n=='WTI' else n)}USDT.P','d':[n,n,'PIONEX',d[-1]['close'],d[-1]['open'],d[-1]['high'],d[-1]['low']]} for n,d in data.items()]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--no-proxy-server']);
 for w,h in [(1366,768),(1689,896),(390,844)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},accept_downloads=True); page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.clock.install(time=__import__('datetime').datetime(2026,12,8,12,0,tzinfo=__import__('datetime').timezone.utc))
  def scan(path, root=ROOT):
   import base64,re
   source=(root/path).read_text()
   source=re.sub(r'<script src="([^"?]+)(?:\?[^" ]*)?"></script>',lambda m:'<script>'+ (root/m.group(1)).read_text().replace('</script','<\\/script')+'</script>',source)
   source=source.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((root/'axisflow-logo.webp').read_bytes()).decode())
   init="""<script>const fixture=__FIXTURE_DATA__;const mem=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v))},configurable:true});window.fetch=async (url,opts)=>{const u=new URL(url);let d;if(u.hostname==='scanner.tradingview.com')d={totalCount:fixture.rows.length,data:fixture.rows};else if(u.pathname==='/api/monitor/klines')d={source:'FIXTURE',klines:fixture.data[u.searchParams.get('symbol').split('_')[0]]};else return new Response('{}',{status:404});return new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}})};</script>""".replace('__FIXTURE_DATA__',json.dumps({'rows':rows,'data':data}))
   # New page for baseline and updated page, preventing duplicate top-level declarations.
   page.set_content(source.replace('<head>','<head>'+init,1));page.locator('#allStates').check();page.locator('#run').click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('掃描完成')",timeout=15000);assert page.locator('#done').inner_text()==str(len(rows));assert page.locator('#failed').inner_text()=='0';assert page.locator('#rows tr').count()==len(rows)
  if BASE is not None:
   scan('PIONEX_DailyMA3_Scanner.html',BASE);page.screenshot(path=str(OUT/f'before-{w}.png'));before=page.locator('thead th').evaluate_all('(xs)=>xs.map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height}))');before_rows=page.locator('#rows tr').evaluate_all('(xs)=>Object.fromEntries(xs.map(r=>[r.cells[0].innerText,[...r.cells].map(c=>c.innerText)]))');before_height=page.locator('#rows tr').first.bounding_box()['height']
  if BASE is not None:
   page.close();page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.clock.install(time=__import__('datetime').datetime(2026,12,8,12,0,tzinfo=__import__('datetime').timezone.utc))
  scan('PIONEX_DailyMA3_Scanner.html');assert page.locator('h1').inner_text().endswith('v'+json.loads((ROOT/'VERSION.json').read_text())['version']);assert page.locator('.scanner-logo').evaluate('(e)=>e.complete&&e.naturalWidth>0');assert page.locator('thead th').count()==7;assert 'MA3與中軌差%' not in page.locator('thead').inner_text();assert page.locator('thead th').nth(5).inner_text().startswith('MA3 結構');assert page.locator('.ma3-tile').count()==len(rows)
  if BASE is not None:
   after_rows=page.locator('#rows tr').evaluate_all('(xs)=>Object.fromEntries(xs.map(r=>[r.cells[0].innerText,[...r.cells].map(c=>c.innerText)]))');assert {k:v[:5]+v[6:] for k,v in after_rows.items()}=={k:v[:5]+v[6:] for k,v in before_rows.items()};assert abs(page.locator('#rows tr').first.bounding_box()['height']-before_height)<=1; assert page.locator('thead th').evaluate_all('(xs)=>xs.map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height}))')==before
  assert page.locator('.ma3-tile').evaluate_all('''ts=>ts.every(t=>{const b=t.getBoundingClientRect();return getComputedStyle(t).borderTopWidth==='1px'&&[...t.children].filter(e=>getComputedStyle(e).display!=='none').every(e=>{const r=e.getBoundingClientRect();return r.left>=b.left+0.99&&r.right<=b.right-0.99&&r.top>=b.top+0.99&&r.bottom<=b.bottom-0.99;});})''')
  # Independently calculate price vs current MA3 and previous MA3 from raw scan fixture.
  expected={}
  for n,bars in data.items():
   a,b,c,price=[v['close'] for v in bars[-4:]];ma=(b+c+price)/3;prev=(a+b+c)/3
   side=(price>ma)-(price<ma);direction='up' if ma>prev else 'down' if ma<prev else 'flat';kind='contact' if side==0 else ('above-' if side>0 else 'below-')+direction
   expected[n]=(kind,direction,side)
   t=page.locator('#rows tr').filter(has=page.get_by_role('link',name=n,exact=True)).locator('.ma3-tile')
   assert (t.get_attribute('data-kind'),t.get_attribute('data-direction'),int(t.get_attribute('data-side')))==expected[n],(n,expected[n],t.get_attribute('data-kind'))
   if side:
    color=colors[side];band=t.locator('.ma3-band');assert band.evaluate('(e)=>getComputedStyle(e).fill')=='rgb('+', '.join(str(int(color[i:i+2],16)) for i in (1,3,5))+')';assert band.evaluate('(e)=>e.getBoundingClientRect().height')==2
   else:assert not t.locator('.ma3-band').is_visible()
  for n in names:
   link=page.get_by_role('link',name=n,exact=True); expected_url='https://www.pionex.com/zh-TW/futures/'+n+'.PERP_USDT/Manual'
   assert link.get_attribute('href')==expected_url,(n,link.get_attribute('href'),expected_url)
   assert link.get_attribute('target')=='_blank' and link.get_attribute('rel')=='noopener noreferrer'
  print(f'PASS {w}×{h}: {len(names)} Pionex hrefs and safe new-tab attributes',flush=True)
  page.screenshot(path=str(OUT/f'after-{w}.png'))
  page.locator('th[data-sort=ma3State] button').click();assert page.locator('.ma3-tile').first.get_attribute('data-kind')==min((v[0] for v in expected.values()),key=['above-up','above-flat','above-down','below-up','below-flat','below-down','contact','missing'].index);page.locator('th[data-sort=ma3State] button').click();assert page.locator('th[data-sort=ma3State]').get_attribute('aria-sort')=='descending';page.locator('#resetSort').click();assert page.locator('th[data-sort=ma3State]').get_attribute('aria-sort')=='none';page.locator('th[data-sort=ma3State] button').click()
  page.screenshot(path=str(OUT/f'matrix-{w}.png')); dims=page.locator('thead th').evaluate_all('(xs)=>xs.map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height}))'); print(w,'header widths',dims, 'before',before if BASE is not None else None)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert page.locator('.ma3-tile').first.evaluate('(e)=>e.getBoundingClientRect().width===43&&e.getBoundingClientRect().height===26')
  page.locator('.ma3-tile').first.scroll_into_view_if_needed();page.locator('.ma3-tile').first.hover();tip=page.locator('#ma3Tooltip');assert tip.is_visible();assert '現價：' in tip.inner_text() and '斜率：' in tip.inner_text() and '解讀：' in tip.inner_text();assert not tip.locator('svg').is_visible();b=tip.bounding_box();assert b['x']>=0 and b['y']>=0 and b['x']+b['width']<=w+1 and b['y']+b['height']<=h+1;page.screenshot(path=str(OUT/f'hover-{w}.png'));page.keyboard.press('Escape');assert not tip.is_visible()
  with page.expect_download() as dl:page.locator('#csv').click()
  assert dl.value.suggested_filename.startswith('PIONEX_DailyMA3_');exported=list(csv.DictReader(io.StringIO(Path(dl.value.path()).read_text(encoding='utf-8-sig'))));assert len(exported)==len(rows);assert 'MA3與中軌差%' not in exported[0];assert all(x['現價MA3狀態代碼']==expected[x['幣種']][0] and x['MA3形態代碼']==('missing' if names[x['幣種']]=='gap' else names[x['幣種']]) for x in exported);assert '現價與MA3差%' in exported[0]

  old_kinds=page.locator('.ma3-tile').evaluate_all('(xs)=>Object.fromEntries(xs.map(x=>[x.closest("tr").querySelector("a").textContent,x.dataset.kind]))');
  for v in ['20','5']:
   page.evaluate("v=>{localStorage.setItem('AxisFlow.ma3.friction.v1',v);window.dispatchEvent(new StorageEvent('storage',{key:'AxisFlow.ma3.friction.v1',newValue:v}));}",v);assert page.locator('#ma3Width').inner_text()==v+'%';assert page.locator('.ma3-tile').first.get_attribute('data-width')==v;new_kinds=page.locator('.ma3-tile').evaluate_all('(xs)=>Object.fromEntries(xs.map(x=>[x.closest("tr").querySelector("a").textContent,x.dataset.kind]))');assert new_kinds==old_kinds

  page.locator('#allStates').uncheck();assert page.locator('#rows tr').count()<=len(rows);page.locator('#allStates').check();assert page.locator('.ma3-tile').count()==len(rows);assert not errors,errors;ctx.close();print(f'PASS {w}×{h} scan, colors, sort, tooltip, CSV, storage, filter, layout')
 browser.close()
