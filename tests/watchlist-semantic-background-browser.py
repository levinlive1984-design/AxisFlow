"""Browser regression against the actual AxisFlow DOM/CSS with controlled offline requests.
Run: python verify_watchlist_backgrounds.py PROJECT_ROOT OUTPUT_DIR
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,json,base64,re
ROOT=Path(sys.argv[1]).resolve(); OUT=Path(sys.argv[2]).resolve(); OUT.mkdir(parents=True,exist_ok=True)
def make_html():
 s=(ROOT/'index.html').read_text(encoding='utf-8')
 s=s.replace('./axisflow-logo.webp','data:image/webp;base64,'+base64.b64encode((ROOT/'axisflow-logo.webp').read_bytes()).decode('ascii'))
 s=re.sub(r'<link rel="stylesheet" href="\./([^"?]+)(?:\?[^" ]*)?">',lambda m:'<style>'+ (ROOT/m.group(1)).read_text(encoding='utf-8')+'</style>',s)
 def inline(m):
  c=(ROOT/m.group(1)).read_text(encoding='utf-8')
  return '<script>'+c.replace('</script','<\\/script')+'</script>'
 s=re.sub(r'<script defer src="\./([^"?]+)(?:\?[^" ]*)?"></script>',inline,s)
 init=r'''<script>
const mem=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k),clear:()=>mem.clear(),key:i=>[...mem.keys()][i]??null,get length(){return mem.size}},configurable:true});
Object.defineProperty(window,'indexedDB',{value:undefined});
window.fetch=async (url,opts={})=>{const u=new URL(String(url),'https://fixture.invalid/');const path=u.pathname;
let data;
if(path.endsWith('VERSION.json'))data={version:'1.0.0-rc.27'};
else if(path.includes('/api/monitor/symbols'))data={symbols:[]};
else if(path.includes('coinglass'))data={ok:true,range:'7d',data:[]};
else if(path.includes('settings'))data={revision:1,riskDefaults:{riskAmount1:49,riskAmount2:14}};
else if(path.includes('workspace'))data={revision:1,custom:[]};
else if(path.includes('drawings'))data={revision:1,drawings:[],tombstones:{},preferences:{}};
else if(path.includes('/klines')){data={data:{klines:[]}};}
else data={ok:true,items:[],data:[],symbols:[]};
return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}})};
class MockWS extends EventTarget{static OPEN=1;static CONNECTING=0;static CLOSED=3;constructor(){super();this.readyState=0;setTimeout(()=>{this.readyState=1;const e=new Event('open');this.dispatchEvent(e);this.onopen?.(e);},0);}send(){}close(){this.readyState=3;this.onclose?.(new Event('close'));}}
window.WebSocket=MockWS;
</script>'''
 s=s.replace('<head>','<head>'+init,1)
 return s
BASELINE='--baseline' in sys.argv
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height in [(1366,768),(1280,600),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://**/*',lambda route:route.abort())
        page.set_content(make_html(),wait_until='domcontentloaded')
        page.wait_for_function('window.LIQ_TEST && window.AxisFlowMA3UI && document.querySelectorAll("#liq-crypto-list .liq-nav-row").length>0',timeout=16000)
        page.evaluate('''()=>{LIQ_TEST.addCustomSymbol('CL_USDT_PERP');LIQ_TEST.addCustomSymbol('XAU_USDT_PERP');
          for(const [id,close] of [['BTC',105],['ETH',92],['CL',102],['XAU',98]]){
            const r=LIQ_TEST.records.find(x=>x.id===id);if(!r)continue;
            const day=AxisFlowDaily.dayOf(Date.now());
            r.ma3PriceBasis=AxisFlowMA3.priceBasis([100,100,100,100].map((c,i)=>({t:day-(3-i)*86400000,c})),day);
            r.price=close;r.priceAt=Date.now();LIQ_TEST.renderRow(r);
          }
          LIQ_TEST.renderAll();
        }''')
        data=page.evaluate('''()=>{
          const base='#0b2538',names=['liq-nav-item','liq-nav-mark-trigger','liq-alert-bell','mouse-signal-icon','metric-mid','mid-label','metric-ha','ha-color','metric-ma3','ma3-tile'];
          const c=(el,pseudo)=>el?getComputedStyle(el,pseudo).backgroundColor:null;
          const sample=(root,index)=>{
            const rows=[...document.querySelectorAll(root+' .liq-nav-row')].filter(x=>!x.hasAttribute('data-mark-color'));
            const row=rows[index]||rows[0];if(!row)return null;
            const mid=row.querySelector('.mid-label'),ha=row.querySelector('.ha-color');
            if(mid)mid.className='mid-label '+(['falling','rising','flattening','flat','unknown'][index]||'flat');
            if(ha){let v=['purple','yellow','purple','yellow','unknown'][index]||'yellow';ha.className='ha-color '+v;ha.textContent=v==='yellow'?'黃':v==='purple'?'紫':'—';}
            const obj={root,index,hex:base,cells:{},colors:{},rects:{}};
            for(const name of names){let el=row.querySelector('.'+name);if(!el)continue;
              obj.cells[name]=c(el);
              obj.colors[name]=getComputedStyle(el).color;
              const r=el.getBoundingClientRect();obj.rects[name]={x:r.x,y:r.y,width:r.width,height:r.height};
              if(name==='mouse-signal-icon')obj.cells['mouse-hidden-before']=c(el,'::before');
            }
            obj.symbol=row.querySelector('.liq-nav-symbol')?.textContent;
            obj.dotColors=[...row.querySelectorAll('.ma3-dot, .ha-dot, .ha-semantic-dot')].map(x=>getComputedStyle(x).backgroundColor);
            obj.row=row;
            return obj;
          };
          const arr=[];for(const root of ['#liq-crypto-list','#liq-custom-list'])for(let i=0;i<5;i++){
            const s=sample(root,i);if(!s)continue;delete s.row;arr.push(s);
          }
          return {arr,version:LIQ_TEST.version,pageErrors:window.__pageErrors||[],viewport:{w:innerWidth,h:innerHeight},
          chart:document.querySelector('.floating-chart')?.getBoundingClientRect().toJSON()};
        }''')
        assert not errors,errors
        if not BASELINE:
            for s in data['arr']:
                for key in ('liq-nav-item','liq-alert-bell','mouse-signal-icon','metric-mid','metric-ha','ma3-tile'):
                    if key not in s['cells']:continue
                    assert s['cells'][key]=='rgb(11, 37, 56)',(width,s['root'],key,s['cells'][key])
                assert s['cells']['mouse-hidden-before']=='rgb(11, 37, 56)',(width,s['root'],'hidden mouse',s['cells']['mouse-hidden-before'])
                # Background beneath the signal remains #0B2538, while the
                # two semantic overlays MUST retain the original rc.27 colors.
                expected_mid = ['rgb(75, 44, 58)','rgb(15, 64, 55)','rgb(73, 58, 40)','rgb(28, 54, 70)','rgb(25, 50, 70)'][s['index']]
                expected_ha = ['rgb(73, 50, 87)','rgb(101, 82, 26)','rgb(73, 50, 87)','rgb(101, 82, 26)','rgb(23, 48, 71)'][s['index']]
                assert s['cells'].get('mid-label')==expected_mid,(width,s['root'],'mid semantic',s['cells'].get('mid-label'),expected_mid)
                assert s['cells'].get('ha-color')==expected_ha,(width,s['root'],'HA semantic',s['cells'].get('ha-color'),expected_ha)
        page.evaluate("""()=>{const row=[...document.querySelectorAll('#liq-crypto-list .liq-nav-row')].find(x=>!x.hasAttribute('data-mark-color'));row.dataset.markColor='yellow';row.querySelector('.liq-alert-bell')?.classList.add('active');}""")
        page.wait_for_timeout(250)
        sem=page.evaluate('''()=>{
            const row=[...document.querySelectorAll('#liq-crypto-list .liq-nav-row')].find(x=>x.dataset.markColor==='yellow');
            const item=row.querySelector('.liq-nav-item');
            const mark=row.querySelector('.liq-nav-mark-trigger');
            const alarm=row.querySelector('.liq-alert-bell');
            if(alarm)alarm.classList.add('active');
            const c=e=>e?getComputedStyle(e).backgroundColor:null;
            const g=e=>e?getComputedStyle(e).color:null;
            return {markedRow:c(item),markedBorder:item?getComputedStyle(item).borderColor:null,markCell:c(mark),markBackground:getComputedStyle(mark).background,markBgPriority:mark.style.getPropertyPriority('background'),match:mark.matches('.liq-nav-row[data-mark-color] .liq-nav-mark-trigger'),notMatch:mark.matches('.liq-nav-row:not([data-mark-color]) .liq-nav-mark-trigger'),markVar:getComputedStyle(mark).getPropertyValue('--mark-color'),matchedRules:[...document.styleSheets].flatMap(sh=>{try{return [...sh.cssRules].filter(r=>r.selectorText&&r.style?.background&&mark.matches(r.selectorText)).map(r=>[r.selectorText,r.style.background]).slice(-12)}catch{return []}}).slice(-18),markGlyph:c(row.querySelector('.liq-nav-mark-glyph')),alarmActive:c(alarm),alarmColor:g(alarm)};
        }''')
        data['semantics']=sem
        assert sem['markedRow']!='rgb(11, 37, 56)',('marked row should keep highlight',sem)
        assert sem['alarmActive']!='rgb(11, 37, 56)',('armed alarm should keep highlight',sem)
        results.append(data)
        page.screenshot(path=str(OUT/f'AxisFlow_rc29_{width}.png'))
        page.close()
    browser.close()
(OUT/'semantic-background-check.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
print(('BASELINE ' if BASELINE else 'PASS ')+'background semantics: 3 viewports, 2 lists, semantic backgrounds restored; marked/alarm preserved')
