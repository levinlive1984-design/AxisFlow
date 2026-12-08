from pathlib import Path
import json,time,re,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
D=86400000; day=int(time.time()*1000)//D*D
bars=[dict(time=day-(179-i)*D,open=100+i*.02,high=101+i*.02,low=99+i*.02,close=100+i*.02,volume=1) for i in range(180)]
worker='axisflow.levinlive1984.workers.dev'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--no-proxy-server'])
 for kind in ['Daily','Weekly']:
  for fail in [False,True]:
   page=browser.new_page(viewport={'width':1366,'height':768});errors=[]
   page.on('pageerror',lambda e: errors.append(str(e)))
   source=(root/f'PIONEX_{kind}MA3_Scanner.html').read_text()
   source=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1].split('?')[0]).read_text().replace('</script','<\\/script')+'</script>',source)
   fixture={'bars':bars,'worker':worker,'fail':fail}
   init='''<script>window.seen=[];const F=FIXTURE;window.fetch=async(url,opts)=>{const u=new URL(url);seen.push([u.hostname,u.pathname]);let data;if(u.hostname==='scanner.tradingview.com')data={totalCount:1,data:[{s:'PIONEX:BTCUSDT.P',d:['BTC','BTC','PIONEX',104,103,105,102]}]};else if(u.hostname===F.worker&&u.pathname==='/api/monitor/klines'){if(F.fail)return new Response('{}',{status:502});data={klines:F.bars,source:'R2_FRESH'};}else if(u.hostname==='api.pionex.com'&&F.fail)data={data:{klines:F.bars}};else throw Error('unexpected '+url);return new Response(JSON.stringify(data),{status:200});};</script>'''.replace('FIXTURE',json.dumps(fixture))
   source=source.replace('<head>','<head>'+init,1);page.set_content(source);assert page.evaluate('SSTATE_CONFIG.workerUrl')=='https://'+worker
   page.locator('#run').click();page.wait_for_function('document.querySelector("#done").textContent==="1" && !document.querySelector("#run").disabled',timeout=12000)
   assert page.locator('#failed').inner_text()=='0',(kind,fail,page.locator('#diag').inner_text());assert not errors,errors
   seen=page.evaluate('seen');assert [worker,'/api/monitor/klines'] in seen;assert not any('r2.dev' in str(h) for h,_ in seen)
   assert any(h=='api.pionex.com' for h,_ in seen)==fail
   if not fail and len(sys.argv)>1: page.screenshot(path=str(Path(sys.argv[1])/f'{kind}-scanner.png'))
   print('PASS',kind,'Pionex fallback' if fail else 'new Worker R2',flush=True);page.close()
 browser.close()
