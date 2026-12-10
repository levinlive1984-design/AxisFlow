"""Real Chromium geometry checks for the shared renderer in both page styles."""
import os, re, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ma3-frame');OUT.mkdir(parents=True,exist_ok=True)
MATRIX='''()=>{const cases=[[110,120,115,130],[130,100,110,130],[150,100,110,130],[70,120,130,100],[100,120,130,100],[150,120,130,100],[110,120,115,130],[130,100,110,130],[150,100,110,130],[70,120,130,100],[100,120,130,100],[150,120,130,100],[110,100,100,100],null];for(const host of document.querySelectorAll('.fixture'))for(const values of cases){const t=AxisFlowMA3UI.create(),day=Math.floor(Date.now()/86400000)*86400000,b=AxisFlowMA3.priceBasis(values?.map((c,i)=>({t:day-(3-i)*86400000,c})),day);AxisFlowMA3UI.paint(t,AxisFlowMA3.classifyPrice(b,values?.at(-1)));const row=document.createElement('div');row.className=host.dataset.main?'liq-nav-row':'ma3-cell';row.innerHTML=host.dataset.main?'<div class="liq-nav-indicators"><div class="metric metric-ma3"></div></div>':'';(row.querySelector('.metric-ma3')||row).append(t);host.append(row)}}'''
CHECK='''(t)=>{const b=t.getBoundingClientRect(),style=getComputedStyle(t),text=t.querySelector('.ma3-text'),dot=t.querySelector('.ma3-dot'),band=t.querySelector('.ma3-band'),inside=e=>{const r=e.getBoundingClientRect();return r.left>=b.left+1-.01&&r.right<=b.right-1+.01&&r.top>=b.top+1-.01&&r.bottom<=b.bottom-1+.01},d=dot.getBoundingClientRect(),x=text.getBoundingClientRect(),s=band.getBoundingClientRect();return {kind:t.dataset.kind,dir:t.dataset.direction,side:t.dataset.side,w:b.width,h:b.height,border:style.borderTopWidth,inside:[text,dot,band].filter(e=>getComputedStyle(e).display!=='none').every(inside),dotHidden:getComputedStyle(dot).display==='none',bandHidden:getComputedStyle(band).display==='none',dotSide:d.right<=x.left+.01, dotY:d.top+d.height/2-b.top-b.height/2,bandRect:[s.left,s.top,s.right,s.bottom],textRect:[x.left,x.top,x.right,x.bottom],bandHeight:s.height,bandGap:t.dataset.side==='1'?s.top-x.bottom:t.dataset.side==='-1'?x.top-s.bottom:0,textHeight:x.height,textFont:parseFloat(getComputedStyle(text).fontSize),textCenter:x.top+x.height/2-b.top-b.height/2,bandLeft:s.left-x.left,bandRight:s.right-x.right,bandSide:t.dataset.side==='1'?s.top>=x.bottom-.01:t.dataset.side==='-1'?s.bottom<=x.top+.01:true, color:getComputedStyle(band).fill,textFits:text.scrollWidth<=text.clientWidth+1&&text.scrollHeight<=text.clientHeight+3}}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
 for w,h in [(1366,768),(1280,600),(390,844),(320,568)]:
  for mode in ['main','scanner']:
   page=b.new_page(viewport={'width':w,'height':h}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   css=(ROOT/'style.css').read_text() if mode=='main' else re.search(r'<style>(.*?)</style>',(ROOT/'PIONEX_DailyMA3_Scanner.html').read_text(),re.S).group(1)
   host='<div class="fixture" data-main="1" id="liq-crypto-list"></div><div class="fixture" data-main="1" id="liq-custom-list"></div>' if mode=='main' else '<div class="fixture"></div>'
   page.set_content('<style>'+css+'</style><body class="'+('radar-workspace' if mode=='main' else '')+'"><div style="display:flex;gap:24px;padding:12px;position:relative;z-index:5">'+host+'</div></body>')
   for file in ['ma3-matrix.js','ma3-matrix-ui.js']:page.add_script_tag(path=str(ROOT/file))
   page.evaluate(MATRIX);tiles=page.locator('.ma3-tile');results=tiles.evaluate_all('(ts)=>ts.map('+CHECK+')');page.screenshot(path=str(OUT/f'{mode}-{w}x{h}.png'))
   for r in results:
    assert r['border']=='1px' and r['inside'],(mode,w,r)
    assert r['bandHidden']==(r['side']=='0') and r['dotHidden']==(r['kind']=='missing'),r
    assert r['textFits'] and r['bandSide'],r
    assert abs(r['textCenter'])<=.05 and abs(r['textHeight']-r['textFont'])<=.05,r
    if not r['bandHidden']:
     assert abs(r['bandHeight']-2)<=.05 and abs(r['bandGap'])<=.05 and abs(r['bandLeft'])<=.05 and abs(r['bandRight'])<=.05,r
    if not r['dotHidden']:
     assert r['dotSide'],r
     assert (r['dotY']>1 if r['dir']=='up' else r['dotY']< -1 if r['dir']=='down' else abs(r['dotY'])<=.51),r
   assert not errors,errors
   print('PASS',mode,w,h,len(results),'tiles',results[0]['w'],results[0]['h'],flush=True)
   (OUT/f'{mode}-{w}x{h}.json').write_text(json.dumps(results,indent=2));page.close()
 b.close()
