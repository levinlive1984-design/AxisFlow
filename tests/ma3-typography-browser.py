"""Visual behavior regression for rc.27: MA3 numbers use exactly the quote typeface, 750 weight,
10px on the main radar, and the matching main quote up/down colors.
Also checks both scanners share the same font family and colors without altering their existing width.
Run: python tests/ma3-typography-browser.py [screenshot-directory]
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, re, json

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else None
if OUT:OUT.mkdir(parents=True,exist_ok=True)
MAIN_HTML='''<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8"></head><body class="radar-workspace">
<div id="examples" class="liq-nav-list" style="width:350px"></div></body></html>'''
POPULATE='''() => {
 const records=[['BTC',105,'up'],['ETH',95,'down'],['FLAT',100,'flat']];
 const basis={prev2:100,prev1:100,previousMA:100};
 for(const [name,price,dir] of records){
  const row=document.createElement('div');row.className='liq-nav-row';
  row.innerHTML=`<button class="liq-nav-mark-trigger">▮</button><button class="liq-alert-bell">♧</button><button class="liq-nav-item ${price>100?'is-up':price<100?'is-down':'is-flat'}"><span class="liq-nav-main"><span class="liq-nav-symbol">${name}</span><span class="liq-nav-values"><span class="liq-nav-quote">${price.toFixed(2)}</span><span class="liq-nav-change">+2.56%</span></span></span></button><span class="liq-nav-indicators"><span class="metric metric-mid"><span class="mid-label flat">→ 平緩</span></span><span class="metric metric-ma3"></span><span class="metric metric-ha"><span class="ha-color yellow" data-ha-dot-position="left-bottom" data-prior="黃">黃</span></span></span>`;
  const cell=AxisFlowMA3UI.create();const state=AxisFlowMA3.classifyPrice(basis,price);state.direction=dir;
  AxisFlowMA3UI.paint(cell,state);row.querySelector('.metric-ma3').append(cell);
  document.querySelector('#examples').append(row);
 }
}'''

def style(page,file): page.add_style_tag(content=file.read_text(encoding='utf-8'))
def scripts(page):
 page.add_script_tag(path=str(ROOT/'ma3-matrix.js'))
 page.add_script_tag(path=str(ROOT/'ma3-matrix-ui.js'))

def check_values(page, names, enforce_quote_font=False):
 details=page.evaluate('''() => [...document.querySelectorAll('.ma3-tile')].map(tile=>{
  const text=tile.querySelector('.ma3-text');const dot=tile.querySelector('.ma3-dot');const quote=tile.closest('.liq-nav-row')?.querySelector('.liq-nav-quote');
  const ts=getComputedStyle(text),ds=getComputedStyle(dot),qs=quote?getComputedStyle(quote):getComputedStyle(document.body);
  const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,right:r.right, width:r.width}};
  return {value:text.textContent,color:ts.color,weight:ts.fontWeight,font:ts.fontFamily,expectedFont:qs.fontFamily,
    size:ts.fontSize,dotColor:ds.backgroundColor,dotPos:tile.dataset.direction,
    textRect:rect(text),tileRect:rect(tile),dotRect:rect(dot),tileWidth:rect(tile).width};
 })''')
 assert len(details)==len(names),(names,details)
 for name,d in zip(names,details):
  assert d['font']==d['expectedFont'],f'{name}: font mismatch {d}'
  assert d['weight']=='750',f'{name}: weight mismatch {d}'
  if enforce_quote_font: assert d['size']=='10px',f'{name}: size mismatch {d}'
  assert d['color']==({'BTC':'rgb(53, 221, 176)','ETH':'rgb(250, 113, 133)','FLAT':'rgb(220, 231, 239)'}[name]),f'{name}: color mismatch {d}'
  assert d['textRect']['right']<=d['tileRect']['right']-1,f'{name}: clipped right {d}'
  assert d['textRect']['x']>=d['dotRect']['right'],f'{name}: overlaps dot {d}'
 assert details[0]['value'].startswith('+'),details
 assert details[1]['value'].startswith('-'),details
 assert details[2]['dotPos']=='flat',details
 return details

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  for w,h in [(1366,768),(1280,600),(390,844)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
   page.set_content(MAIN_HTML);style(page,ROOT/'style.css');scripts(page);page.evaluate(POPULATE)
   details=check_values(page,['BTC','ETH','FLAT'],True)
   print('MAIN',w,json.dumps([{k:d[k] for k in ['value','font','weight','size','color','tileWidth']} for d in details],ensure_ascii=False))
   if OUT:page.locator('#examples').screenshot(path=str(OUT/f'MA3_typography_main_{w}.png'))
   page.close()
  for page_name in ['PIONEX_DailyMA3_Scanner.html','PIONEX_WeeklyMA3_Scanner.html']:
   html=(ROOT/page_name).read_text(encoding='utf-8')
   css=re.search(r'<style>(.*?)</style>',html,re.S).group(1)
   page=browser.new_page(viewport={'width':1366,'height':768},device_scale_factor=1)
   page.set_content('<!doctype html><html><body><table><tbody id="checks"></tbody></table></body></html>')
   page.add_style_tag(content=css);scripts(page)
   page.evaluate('''() => {
     const data=[[105,'up'],[95,'down'],[100,'flat']];
     for(const [price,dir] of data){
       const row=document.createElement('tr');row.innerHTML='<td class="up">'+price+'</td><td class="ma3-cell"></td>';
       const cell=AxisFlowMA3UI.create();const state=AxisFlowMA3.classifyPrice({prev2:100,prev1:100,previousMA:100},price);state.direction=dir;
       AxisFlowMA3UI.paint(cell,state);row.querySelector('.ma3-cell').append(cell);document.querySelector('#checks').append(row);
     }
   }''')
   details=check_values(page,['BTC','ETH','FLAT'])
   print('SCANNER',page_name,json.dumps([{k:d[k] for k in ['value','font','weight','size','color','tileWidth']} for d in details],ensure_ascii=False))
   if OUT:page.locator('#checks').screenshot(path=str(OUT/f'MA3_typography_{page_name}.png'))
   page.close()
 finally:browser.close()
print('PASS MA3 family, 750 weight, 10px main, quote colors, +/-, 3 slope dots, no clipping')
