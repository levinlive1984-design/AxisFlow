from pathlib import Path
from playwright.sync_api import sync_playwright
import re
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>[\s\S]*?</script>','',(ROOT/'index.html').read_text())
HTML=re.sub(r'<link\b[^>]+(?:rel="stylesheet"|rel="icon")[^>]*>','',HTML)
STUB='''
 window.fixtureErrors=[];window.onerror=(msg,url,line)=>window.fixtureErrors.push(String(msg)+'@'+line);
 window.AxisFlowSymbol={display:s=>String(s||'').replace(/_USDT_PERP$/,'')};
 window.LIQ_SHARED_STATE={ready:Promise.resolve(),setLayout:()=>{},getLayout:()=>({version:2}),changed:()=>{}};
 window.LIQ_PERSISTENT_SETTINGS={ready:Promise.resolve(),current:()=>({riskDefaults:{riskAmount1:49,riskAmount2:14}}),subscribe:()=>{},update:async()=>({valid:true,synced:true})};
 window.DrawingWorkspace={snapshot:()=>({drawings:[],tombstones:{},preferences:{showBollinger:true,showHaSteps:false},loaded:true}),subscribe:()=>{},symbolKey:s=>s,calcPosition:()=>null,setHa:()=>{},setPrefs:()=>{}};
 window.LiqMouseSignal={isFresh:()=>false};
 function candles(tf,n,symbol){const dt=tf==='1W'?7*86400:tf==='1D'?86400:4*3600,base=Date.UTC(2022,0,3);let mult={BTC:50000,ETH:3000,XAU:3200,TSMX:250,SOL:150}[symbol]||100;return Array.from({length:n},(_,i)=>{const p=mult*Math.exp(i*.0014+Math.sin(i*.16+mult*.005)*.06+Math.cos(i*.046+mult*.01)*.09),o=p*(1+Math.sin(i*.88)*.006),c=p*(1+Math.sin(i*.9+1)*.006);return {t:base+i*dt*1000,o,h:Math.max(o,c)*1.015,l:Math.min(o,c)*.985,c,v:1000+i};});}
 const all=['BTC','ETH','XAU','TSMX','SOL'];const cache=Object.fromEntries(all.map(s=>[s,{bars:candles('4H',220,s),daily:candles('1D',220,s),weeks:candles('1W',105,s)}]));
 window.LIQ_CHART_API={hasSymbol:s=>all.includes(s),getData:s=>({symbol:s,price:cache[s].daily.at(-1).c,priceText:cache[s].daily.at(-1).c.toFixed(2),source:'Pionex-shaped OHLC fixture',capsules:[],chart:{bars:cache[s].bars,daily:cache[s].daily,price:cache[s].daily.at(-1).c,upper:cache[s].daily.at(-1).c*1.12,lower:cache[s].daily.at(-1).c*.88,updatedAt:Date.now()}}),updateActiveSelection:()=>{},getHistoryState:()=>({phase:'loaded',count:220}),primeVisibleHistory:async()=>true};
 window.LIQ_WEEKLY_HISTORY={focus:()=>{},getWeeks:id=>cache[id].weeks,info:()=>({phase:'loaded',source:'Pionex 1D fixture',days:735}),ensure:async()=>true,loadOlder:async()=>false};
'''

def main():
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for width,height in [(1366,768),(1280,600),(390,844)]:
   pg=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
   errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.set_content(HTML)
   for css in ['style.css','mouse-signal.css','youtube-player-host.css']:pg.add_style_tag(content=(ROOT/css).read_text())
   for js in ['vendor/engine.js','config.js','daily-sync.js','chart4h.js','stumpy-analog.js','stumpy-client.js','trading-chart-kit.js']:pg.add_script_tag(content=(ROOT/js).read_text())
   pg.add_script_tag(content=STUB);pg.add_script_tag(content=(ROOT/'workspace.js').read_text())
   pg.wait_for_timeout(850)
   if width<=1280:pg.evaluate("() => document.querySelectorAll('#liq-custom-nav,#liq-crypto-nav').forEach(e=>e.style.display='none')")
   assert pg.locator('.chart-analog-toggle:not(.chart-stumpy-toggle)').first.is_visible(),('js missing',width)
   assert pg.locator('.chart-stumpy-toggle').first.is_hidden(),('STUMPY unexpectedly visible',width)
   assert pg.locator('.chart-analog-toggle:not(.chart-stumpy-toggle)').first.inner_text()=='◈ 型態推演'
   for symbol,tf in ([('BTC','4H'),('ETH','1D'),('XAU','1W'),('TSMX','4H'),('SOL','1D')] if width==1366 else [('ETH','4H'),('XAU','1D'),('SOL','1W')]):
    assert pg.evaluate('(s)=>LIQ_WORKSPACE.selectSymbol(s)',symbol),symbol
    pg.wait_for_timeout(300)
    if pg.evaluate('LIQ_WORKSPACE.getActiveWindow().timeframe')!=tf:pg.locator(f'button[data-period="{tf}"]').first.evaluate('el=>el.click()');pg.wait_for_timeout(300)
    w=pg.evaluate('''() => ({symbol:LIQ_WORKSPACE.getActiveWindow().symbol,timeframe:LIQ_WORKSPACE.getActiveWindow().timeframe})''')
    assert w=={'symbol':symbol,'timeframe':tf},(w,symbol,tf)
    before=pg.evaluate('LIQ_WORKSPACE.getActiveWindow().dwController.chart.timeScale().getVisibleLogicalRange()')
    button=pg.locator('.chart-analog-toggle:not(.chart-stumpy-toggle)').first
    button.evaluate('el=>el.click()')
    pg.wait_for_function("LIQ_WORKSPACE.getActiveWindow().dwController.analogActive === true",timeout=10000)
    state=pg.evaluate('''() => ({engine:LIQ_WORKSPACE.getActiveWindow().dwController.analogEngine,bars:LIQ_WORKSPACE.getActiveWindow().dwController.analogResult.bars.length,summary:document.querySelector('.tck-analog-info')?.textContent,badge:document.querySelector('.tck-analog-info')?.getBoundingClientRect().toJSON(),badgeClientHeight:document.querySelector('.tck-analog-info')?.clientHeight,badgeScrollHeight:document.querySelector('.tck-analog-info')?.scrollHeight,button:document.querySelector('.chart-analog-toggle:not(.chart-stumpy-toggle)')?.getBoundingClientRect().toJSON(),error:window.fixtureErrors})''')
    assert state['engine']=='js' and state['bars']==8,state
    assert symbol in state['summary'] and ('4小時圖' if tf=='4H' else '日線圖' if tf=='1D' else '週線圖') in state['summary'],state
    assert ('預測未來'+('32小時' if tf=='4H' else '8天' if tf=='1D' else '8週')) in state['summary'],state
    assert ('上漲' in state['summary'] or '下跌' in state['summary']),state
    assert '歷史預測成功率' in state['summary'] and '參考歷史：' in state['summary'],state
    assert '8K' not in state['summary'] and '相似片段' not in state['summary'] and 'MA3' not in state['summary'],state
    assert state['button']['x']>=0 and state['button']['x']+state['button']['width']<=width+1,('button clipping',width,state)
    assert state['badge']['x']>=0 and state['badge']['x']+state['badge']['width']<=width+1,('badge clipping',width,state)
    assert state['badgeScrollHeight']<=state['badgeClientHeight']+1,('text clipping',width,state)
    if symbol=='ETH':pg.screenshot(path=str(ROOT.parent/'checks'/f'rc40_ETH_{width}.png'))
    button.evaluate('el=>el.click()');pg.wait_for_timeout(130)
    after=pg.evaluate('LIQ_WORKSPACE.getActiveWindow().dwController.chart.timeScale().getVisibleLogicalRange()')
    assert after==before,('range mismatch',symbol,tf,before,after)
    print('PASS',width,symbol,tf,'future-K, short success label, STUMPY hidden, restore',flush=True)
   assert not errors,errors
   print('PASS',width,'page errors',len(errors),flush=True)
   pg.close()
  browser.close()
if __name__=='__main__':main()
