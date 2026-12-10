"""Compare rendered rc.21 MA3 tile with both actual MCP builds (controlled OHLC)."""
import json, os, re, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; out=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/mcp-ma3-display');out.mkdir(parents=True,exist_ok=True)
D=86400000; now=int(time.time()*1000);today=now//D*D
cases=[('above-up',110,120,115,130),('above-flat',130,100,110,130),('above-down',150,100,110,130),('below-up',70,120,130,100),('below-flat',100,120,130,100),('below-down',150,120,130,100),('contact',110,100,100,100)]
data=[]
for i,(kind,*cs) in enumerate(cases):
 cs=[100]*41+cs; days=[dict(t=today-(len(cs)-1-j)*D,o=c,h=c,l=c,c=c,v=1) for j,c in enumerate(cs)]
 data.append(dict(symbol=f'T{i}_USDT_PERP',history=days,history4h=[],quote=dict(price=cs[-1],high=cs[-1],low=cs[-1],t=now),kind=kind))
for variant in ['0','1']:
 result=subprocess.run(['node',str(root/'mcp/test-browser-parity.mjs')],input=json.dumps(data),text=True,capture_output=True,env={**os.environ,'TEST_DASHBOARD':variant},check=True)
 rows=json.loads(result.stdout);assert len(rows)==len(data)
 for a,b in zip(data,rows):assert a['kind']==b['ma3_price_state'] and b['ma3_price_signal_usable']
 if variant=='0':expected=rows
 else:
  for a,b in zip(expected,rows):assert {k:v for k,v in a.items() if k.startswith('ma3_price_')}=={k:v for k,v in b.items() if k.startswith('ma3_price_')}
checks=0
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server'])
 for mode,css in [('main',(root/'style.css').read_text()),('scanner',re.search(r'<style>(.*?)</style>',(root/'PIONEX_DailyMA3_Scanner.html').read_text(),re.S)[1])]:
  for width,height in [(1366,768),(390,844)]:
   page=browser.new_page(viewport={'width':width,'height':height});page.set_content('<html><body class="radar-workspace"><div id="fixture" style="display:grid;gap:10px;padding:20px;width:280px;position:relative;z-index:5"></div></body></html>');page.add_style_tag(content=css);page.add_script_tag(path=str(root/'ma3-matrix.js'));page.add_script_tag(path=str(root/'ma3-matrix-ui.js'))
   rendered=page.evaluate('''data=>{const host=document.querySelector('#fixture');const rgb=s=>'#'+s.match(/\\d+/g).slice(0,3).map(n=>(+n).toString(16).padStart(2,'0')).join('');return data.map(a=>{const s=AxisFlowMA3.classifyPrice(AxisFlowMA3.priceBasis(a.history),a.quote.price);const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:8px;color:#e1eaf2';const tile=AxisFlowMA3UI.create();tile.style.width='43px';tile.style.height='26px';AxisFlowMA3UI.paint(tile,s);row.append(tile,document.createTextNode(s.name));host.append(row);const d=tile.querySelector('.ma3-dot'),b=tile.querySelector('.ma3-band'),t=tile.querySelector('.ma3-text'),dr=d.getBoundingClientRect(),tr=tile.getBoundingClientRect(),br=b.getBoundingClientRect(),xr=t.getBoundingClientRect();const pos=dr.top+dr.height/2-tr.top-tr.height/2;return {state:s,kind:tile.dataset.kind,direction:tile.dataset.direction,dot_color:rgb(getComputedStyle(d).backgroundColor),dot_position:pos>1?'left-bottom':pos< -1?'left-top':'left-middle',band_position:getComputedStyle(b).display==='none'?null:br.top>=xr.bottom-.1?'bottom':'top',band_color:tile.style.getPropertyValue('--ma3-color'),name:tile.dataset.name,interpretation:tile.dataset.interpretation}})}''',data)
   for a,b in zip(rendered,expected):
    assert a['state']==b['ma3_price_details'],(mode,width,a,b)
    for x,y in [('kind','ma3_price_state'),('direction','ma3_price_direction'),('dot_color','ma3_price_dot_color'),('dot_position','ma3_price_dot_position'),('band_position','ma3_price_band_position'),('band_color','ma3_price_color'),('name','ma3_price_name'),('interpretation','ma3_price_interpretation')]:assert a[x]==b[y],(mode,width,x,a[x],b[y])
    checks+=9
   page.screenshot(path=str(out/f'{mode}-{width}.png'));page.close();print(f'PASS {mode} {width}: 7 actual rendered states, 9 fields each, against module and dashboard',flush=True)
 browser.close()
print(f'PASS {checks} rendered-field checks against both builds',flush=True)
