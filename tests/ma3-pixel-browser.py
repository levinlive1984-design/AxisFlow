"""Actual screenshot pixel regression, including fractional row positions and changing DPR.
Run: python tests/ma3-pixel-browser.py [output-directory] [optional baseline root]
"""
import base64, io, json, math, os, re, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ma3-pixel'); OUT.mkdir(parents=True,exist_ok=True)
MATRIX=re.search(r"MATRIX='''(.*?)'''",(ROOT/'tests/ma3-frame-browser.py').read_text(),re.S)[1]
ratios=[1,.67,.8,.9,1.1,1.25,1.5,1.75,2,2.5,3,1]
fail=[]; reports=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
 for w,h in [(1366,768),(390,844)]:
  for mode in ['main','scanner']:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   css=(ROOT/'style.css').read_text() if mode=='main' else re.search(r'<style>(.*?)</style>',(ROOT/'PIONEX_DailyMA3_Scanner.html').read_text(),re.S)[1]
   host='<div class="fixture" data-main="1" id="liq-crypto-list"></div><div class="fixture" data-main="1" id="liq-custom-list"></div>' if mode=='main' else '<div class="fixture"></div>'
   page.set_content('<style>'+css+'</style><body class="'+('radar-workspace' if mode=='main' else '')+'"><div style="display:flex;gap:24px;padding:12px;position:relative;z-index:5">'+host+'</div></body>')
   for f in ['ma3-matrix.js','ma3-matrix-ui.js']:page.add_script_tag(path=str(ROOT/f))
   page.evaluate(MATRIX)
   page.evaluate('''()=>{for(const h of document.querySelectorAll('.fixture')){h.style.display='flex';h.style.flexDirection='column';h.style.gap='1.37px';[...h.children].forEach((r,i)=>{r.style.marginTop=(i%5)*.17+'px'})}}''')
   cdp=page.context.new_cdp_session(page)
   for i,ratio in enumerate(ratios):
    cdp.send('Emulation.setDeviceMetricsOverride',{'width':w,'height':h,'deviceScaleFactor':ratio,'mobile':False})
    page.wait_for_function('d=>Math.abs(devicePixelRatio-d)<.0001',arg=ratio)
    page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    actual=page.evaluate('devicePixelRatio'); expected=max(1,math.floor(2*actual+.5))
    rows=page.locator('.ma3-tile').evaluate_all('''ts=>ts.filter(t=>t.dataset.side!=='0').map(t=>{const e=t.querySelector('.ma3-band'),r=e.getBoundingClientRect(),x=t.querySelector('.ma3-text').getBoundingClientRect();return {r:[r.left,r.top,r.right,r.bottom],color:t.style.getPropertyValue('--ma3-color'),side:t.dataset.side,gap:t.dataset.side==='1'?r.top-x.bottom:x.top-r.bottom}})''')
    png=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True})['data']); (OUT/f'{mode}-{w}-{i}-{ratio}.png').write_bytes(png); im=Image.open(io.BytesIO(png)).convert('RGB'); assert abs(im.width-w*actual)<=1 and abs(im.height-h*actual)<=1; heights=[]
    for a in rows:
     l,t,r,bt=a['r'];c=tuple(bytes.fromhex(a['color'][1:]));ys=range(max(0,math.floor(t*actual)-2),min(im.height,math.ceil(bt*actual)+2))
     for f in [.25,.5,.75]:
      x=round((l+(r-l)*f)*actual);heights.append(sum(im.getpixel((x,y))==c for y in ys))
    good=bool(heights) and set(heights)=={expected} and all(abs(a['gap'])<=.06 for a in rows)
    record={'mode':mode,'viewport':[w,h],'dpr':actual,'bands':len(rows),'expected_pixels':expected,'measured_pixels':sorted(set(heights)),'passed':good};reports.append(record)
    if not good:fail.append(record)
    print(record,flush=True)
   assert not errors,errors
   page.close()
 browser.close()
(OUT/'report.json').write_text(json.dumps(reports,indent=2));print('TOTAL',sum(r['bands'] for r in reports),'bands;',len(fail),'failing groups',flush=True);sys.exit(bool(fail))
