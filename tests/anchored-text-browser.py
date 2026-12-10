"""Native TradingChartKit + original drawing persistence, actual Chromium gestures."""
import os,sys,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1]);OUT.mkdir(parents=True,exist_ok=True)
HTML='''<!doctype html><html><body class="radar-workspace"><div id="w" class="floating-chart" style="position:absolute;inset:0;width:100%;height:100%;background:#101116"><div id="ohlc" class="tck-ohlc" style="position:absolute;top:6px;left:6px;color:white"></div><div id="plot" style="position:absolute;inset:35px 0 0"></div><div class="dw-toolbar" style="top:5px;left:52%"><button id="text">T</button><button id="edit" class="tck-text-edit" hidden>文字設定</button></div></div></body></html>'''
INIT='''()=>{window.SSTATE_CONFIG={workerUrl:'https://fixture.invalid'};window.fetch=async()=>{throw Error('fixture offline')};window.testStore={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>testStore[k]??null,setItem:(k,v)=>testStore[k]=String(v),removeItem:k=>delete testStore[k]},configurable:true})}'''
CREATE='''()=>{const w={el:document.querySelector('#w'),plot:document.querySelector('#plot'),tckOHLC:document.querySelector('#ohlc'),tckTextEdit:document.querySelector('#edit'),symbol:'BTC',timeframe:'4H',displayMode:'candles',viewCount:44,priceView:null};window.c=RadarTradingChartKit.attach(w,{setMagnet(){},onView(){},onResume(){},setTool(){},refreshHeader(){},getDefaultRisk(){return {riskAmount1:1000,riskAmount2:100}},getDefaultLimit(){return true}});document.querySelector('#text').onclick=()=>c.setTool('text');w.tckTextEdit.onclick=()=>c.editText();const dt=Date.UTC(2026,8,1),day=86400000;const make=(step,n)=>Array.from({length:n},(_,i)=>{let o=52000+Math.sin(i/3)*6000+i*80,cl=o+Math.cos(i)*2000;return {t:dt+i*step,o,h:Math.max(o,cl)+1000,l:Math.min(o,cl)-1000,c:cl}});const bars=make(day/6,60),daily=make(day,60),weekly=make(day*7,60);window.o={bars,daily,weekly,price:bars.at(-1).c,updatedAt:bars.at(-1).t,timeframe:'4H',showBB:true,showHA:false,showMA3:true,selectedTimestamp:null};c.render(o);window.LIQ_WORKSPACE={getActiveWindow:()=>w};}'''
def loc(page):return page.locator('.tck-anchored-text')
def position(page):
 r=loc(page).bounding_box(); b=page.locator('#plot').bounding_box();return [r['x']-b['x'],r['y']-b['y'],r['width'],r['height']]
def same(a,b):assert max(abs(x-y) for x,y in zip(a,b))<1,(a,b)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1074,610),(1366,768),(390,844)]:
  page=browser.new_page(viewport={'width':w,'height':h});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(HTML);page.evaluate(INIT);page.add_style_tag(path=str(ROOT/'style.css'))
  for f in ['daily-sync.js','chart4h.js','drawing-workspace.js','vendor/engine.js','trading-chart-kit.js']:page.add_script_tag(path=str(ROOT/f))
  page.evaluate(CREATE);page.wait_for_function('DrawingWorkspace.snapshot(c.w.symbol).loaded');page.wait_for_timeout(250)
  page.locator('#text').click();xy=page.evaluate('''()=>{let b=c.host.getBoundingClientRect();return [b.x+c.chart.timeScale().width()*.60,b.y+c.chart.panes()[0].getHeight()*.28]}''');page.mouse.click(*xy);page.wait_for_timeout(250)
  assert page.locator('#edit').is_visible();page.locator('#edit').click();pop=page.locator('.tck-text-pop');pop.locator('textarea').fill('方向：做空\n交易計畫備忘');
  assert pop.locator('select[data-text-position]').count()==1,'Missing Anchored Text mode in original text settings'
  pop.locator('select[data-text-position]').select_option('anchored');pop.locator('input[type=number]').fill('12');pop.locator('button[title=白]').click();pop.get_by_text('儲存',exact=True).click();page.wait_for_timeout(200)
  assert loc(page).count()==1 and loc(page).inner_text()=='方向：做空\n交易計畫備忘';a=position(page);saved=page.evaluate('DrawingWorkspace.snapshot("BTC").drawings[0]');assert saved['native']['options']['radarTextAnchor']['mode']=='anchored'
  page.screenshot(path=str(OUT/f'{w}-before.png'))
  # Actual wheel zoom and canvas drag away from the note.
  pane=page.evaluate('''()=>{let b=c.host.getBoundingClientRect();return [b.x+c.chart.timeScale().width()*.25,b.y+c.chart.panes()[0].getHeight()*.65]}''');page.mouse.move(*pane);page.mouse.wheel(0,-350);page.wait_for_timeout(150);same(a,position(page));page.mouse.down();page.mouse.move(pane[0]+35,pane[1]+50,steps=8);page.mouse.up();page.wait_for_timeout(200);same(a,position(page))
  # Different price range and visible time range must not move the note.
  page.evaluate('c.setRawRange(30000,90000);c.chart.timeScale().setVisibleLogicalRange({from:0,to:24})');page.wait_for_timeout(150);same(a,position(page));page.screenshot(path=str(OUT/f'{w}-after.png'))
  for tf in ['1D','1W','4H']:
   page.evaluate('tf=>{c.w.timeframe=tf;o={...o,timeframe:tf};c.render(o)}',tf);page.wait_for_timeout(180);same(a,position(page))
  page.evaluate('o={...o,price:o.price*.98};c.render(o)');page.wait_for_timeout(100);same(a,position(page))
  # Drag, persist, remount; check stored native record and pixel location.
  r=loc(page).bounding_box();page.mouse.move(r['x']+5,r['y']+5);page.mouse.down();page.mouse.move(r['x']-15,r['y']+35,steps=8);page.mouse.up();page.wait_for_timeout(200);b=position(page);assert abs(b[0]-a[0]+20)<1 and abs(b[1]-a[1]-30)<1,(a,b)
  record=page.evaluate('DrawingWorkspace.snapshot("BTC").drawings[0]');assert record['native']['options']['radarTextAnchor']!=saved['native']['options']['radarTextAnchor'];assert page.evaluate('JSON.parse(localStorage.getItem("SStateLiquidityRadar.drawings.v2.BTC_USDT_PERP")).drawings[0]')==record
  page.evaluate('c.unmount();c.render(o)');page.wait_for_timeout(150);same(b,position(page));
  # Symbol isolation, then restore.
  page.evaluate('c.w.symbol="ETH";c.render(o)');page.wait_for_timeout(150);assert loc(page).count()==0;page.evaluate('c.w.symbol="BTC";c.render(o)');page.wait_for_timeout(150);same(b,position(page))
  # Reopen settings via double-click, edit, convert to normal and back.
  loc(page).dblclick();pop=page.locator('.tck-text-pop');assert pop.locator('select[data-text-position]').input_value()=='anchored';pop.locator('textarea').fill('固定交易計畫');pop.get_by_text('儲存',exact=True).click();page.wait_for_timeout(150);assert loc(page).inner_text()=='固定交易計畫';
  loc(page).dblclick();pop.locator('select[data-text-position]').select_option('normal');pop.get_by_text('儲存',exact=True).click();page.wait_for_timeout(150);assert loc(page).count()==0;assert page.evaluate('DrawingWorkspace.snapshot("BTC").drawings[0].native.options.visible') is True
  # Undo conversion, then delete and undo using existing shortcut.
  page.keyboard.press('Control+z');page.wait_for_timeout(150);assert loc(page).count()==1;loc(page).click();page.keyboard.press('Delete');page.wait_for_timeout(150);assert loc(page).count()==0;page.keyboard.press('Control+z');page.wait_for_timeout(150);assert loc(page).count()==1
  assert not errors,errors;print('PASS',w,h,'create, settings, zoom, pan, price range, periods, live refresh, drag, local store, remount, symbol, edit, convert, delete, undo',flush=True);page.close()
 browser.close()
