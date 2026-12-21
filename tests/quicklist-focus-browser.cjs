// Run with Playwright installed. PLAYWRIGHT_MODULE and CHROMIUM_BIN are optional.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const out=path.resolve(process.env.TEST_OUTPUT||path.join(root,'test-results','quicklist'));
fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(data);});
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN}:{}),args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1440,height:900},{width:1280,height:720}]){
   const page=await browser.newPage({viewport,deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   // Isolate external services. The application and its own scripts are served unchanged.
   await page.addInitScript(()=>{
    const nativeFetch=window.fetch.bind(window);let storedHotkeys=null,revision=0;
    window.fetch=async(input,options={})=>{
     const url=new URL(typeof input==='string'?input:input.url,location.href);
     if(url.origin===location.origin)return nativeFetch(input,options);
     let data={ok:true,revision,hotkeys_configured:!!storedHotkeys,hotkeys:storedHotkeys};
     if(url.pathname.includes('/settings')&&options.method==='PUT'){
      const body=JSON.parse(options.body);if(body.section==='hotkeys')storedHotkeys=body.values;
      revision++;data={...data,revision,hotkeys:storedHotkeys,hotkeys_configured:!!storedHotkeys};
     }
     return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
    };
    window.WebSocket=class extends EventTarget{
     static OPEN=1;static CONNECTING=0;static CLOSED=3;
     constructor(){super();this.readyState=0;setTimeout(()=>{this.readyState=3;this.dispatchEvent(new Event('close'));this.onclose?.(new Event('close'));},30);}
     send(){} close(){this.readyState=3;}
    };
   });
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
   await page.waitForFunction(()=>window.LIQ_KEYBOARD_NAV&&window.LIQ_WORKSPACE&&document.querySelector('#liq-crypto-list .liq-nav-row'),null,{timeout:20000});
   const region=()=>page.evaluate(()=>LIQ_KEYBOARD_NAV.getRegion());
   const hidden=()=>page.locator('#liq-custom-nav').evaluate(e=>e.hidden);
   const press=key=>page.keyboard.press(key);
   const geometry=()=>page.evaluate(()=>{
    const rect=selector=>{const e=document.querySelector(selector);if(!e||e.hidden)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10);};
    return {market:rect('#liq-crypto-nav'),custom:rect('#liq-custom-nav'),chart:rect('.floating-chart'),settings:rect('.dw-manager-card')};
   });
   const tag=viewport.width;
   const checkShift=async(step,owner)=>{
    const period=()=>page.evaluate(()=>LIQ_WORKSPACE.getActiveWindow().timeframe);
    const prior=await period(),periods=['4H','1D','1W'];
    const expected=periods[(periods.indexOf(prior)+step+3)%3];
    await page.keyboard.down('Shift');
    try{
     await press(step>0?'ArrowRight':'ArrowLeft');
     await page.waitForFunction(p=>LIQ_WORKSPACE.getActiveWindow().timeframe===p,expected);
     assert.equal(await region(),owner);
     assert.equal(await page.evaluate(()=>LIQ_KEYBOARD_NAV.getVisualRegion()),'chart');
    }finally{await page.keyboard.up('Shift');}
    assert.equal(await page.evaluate(()=>LIQ_KEYBOARD_NAV.getVisualRegion()),owner);
   };
   await press('w');assert.equal(await region(),'market');
   await checkShift(1,'market');
   await press('q');assert.equal(await region(),'custom');assert.equal(await hidden(),false);
   assert.equal(await page.locator('#liq-custom-nav').evaluate(e=>e.classList.contains('liq-keyboard-focus')),true);
   await checkShift(-1,'custom');
   const before=await geometry();
   const captureList=()=>page.locator('#liq-custom-nav').screenshot({animations:'disabled',style:'#liq-custom-nav .liq-nav-quote { visibility: hidden !important; }'});
   await page.evaluate(()=>LIQ_TEST.renderAll());
   const firstListImage=await captureList();
   fs.writeFileSync(path.join(out,'list-before-'+tag+'.png'),firstListImage);
   await page.screenshot({path:path.join(out,'free-'+tag+'.png')});
   await press('2');assert.equal(await page.locator('[data-custom-page="2"]').getAttribute('aria-pressed'),'true');
   await press('1');assert.equal(await page.locator('[data-custom-page="1"]').getAttribute('aria-pressed'),'true');
   await press('q');assert.equal(await region(),'market');assert.equal(await hidden(),true);
   await press('a');assert.equal(await hidden(),true);assert.equal(await region(),'market');
   await press('q');assert.equal(await region(),'custom');assert.equal(await hidden(),false);
   const after=await geometry();
   assert.deepEqual(after.market,before.market);assert.deepEqual(after.custom,before.custom);
   await page.evaluate(()=>LIQ_TEST.renderAll());
   const secondListImage=await captureList();
   fs.writeFileSync(path.join(out,'list-after-'+tag+'.png'),secondListImage);
   const comparison=await page.evaluate(async([a,b])=>{
    const decode=async data=>{
     const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
     const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
     const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
     return {width:image.width,height:image.height,pixels:ctx.getImageData(0,0,image.width,image.height).data};
    };
    const x=await decode(a),y=await decode(b);
    if(x.width!==y.width||x.height!==y.height)return {ratio:1};
    let changed=0;
    for(let i=0;i<x.pixels.length;i+=4){
     if(Math.max(...[0,1,2].map(c=>Math.abs(x.pixels[i+c]-y.pixels[i+c])))>30)changed++;
    }
    return {changed,ratio:changed/(x.width*x.height)};
   },[firstListImage.toString('base64'),secondListImage.toString('base64')]);
   console.log('List screenshot comparison',comparison);
   assert(comparison.ratio<0.01,'自由清單重開後截圖差異過大 '+comparison.ratio);
   await press('q');assert.equal(await region(),'market');assert.equal(await hidden(),true);
   await page.locator('.floating-chart .chart-titlebar').first().click({position:{x:12,y:10}});
   assert.equal(await region(),'chart');
   await checkShift(1,'chart');
   await press('q');assert.equal(await region(),'custom');assert.equal(await hidden(),false);
   await press('q');assert.equal(await region(),'chart');assert.equal(await hidden(),true);
   await press('q');await page.locator('#liq-crypto-nav .liq-nav-heading').click();
   assert.equal(await region(),'market');assert.equal(await hidden(),false);
   await press('q');assert.equal(await region(),'custom');assert.equal(await hidden(),false);
   await page.locator('#customHide').click();assert.equal(await region(),'market');assert.equal(await hidden(),true);
   await page.locator('#drawingManageButton').click();
   await page.locator('#dwManageModal').waitFor({state:'visible'});
   const modalPeriod=await page.evaluate(()=>LIQ_WORKSPACE.getActiveWindow().timeframe);
   await page.keyboard.down('Shift');await press('ArrowRight');await page.keyboard.up('Shift');
   assert.equal(await page.evaluate(()=>LIQ_WORKSPACE.getActiveWindow().timeframe),modalPeriod);
   const rows=await page.locator('[data-hotkey-action]').evaluateAll(es=>es.map(e=>[e.dataset.hotkeyAction,e.value]));
   assert.match(await page.locator('#dwHotkeyHelp').innerText(),/Shift/);
   assert.equal(rows.some(([id])=>id==='customToggle'),false);
   assert.equal(rows.find(([id])=>id==='focusCustom')[1],'Q');
   const card=await page.locator('.dw-manager-card').boundingBox();
   assert(card.x>=0&&card.y>=0&&card.x+card.width<=viewport.width+1&&card.y+card.height<=viewport.height+1,JSON.stringify(card));
   await page.screenshot({path:path.join(out,'settings-'+tag+'.png')});
   await page.locator('[data-hotkey-action="cycleHold"]').scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(out,'shift-setting-'+tag+'.png')});
   await page.locator('[data-hotkey-action="focusCustom"]').click();await page.keyboard.press('F8');
   assert.match(await page.locator('#dwHotkeyHelp').innerText(),/F8 顯示並聚焦自由清單/);
   await page.locator('#dwHotkeySave').click();
   await page.waitForFunction(()=>window.AxisFlowHotkeys.bindings().focusCustom==='F8');
   await page.locator('#dwManageClose').click();
   await press('F8');assert.equal(await region(),'custom');assert.equal(await hidden(),false);
   await press('F8');assert.equal(await region(),'market');assert.equal(await hidden(),true);
   await page.locator('#drawingManageButton').click();
   await page.locator('[data-hotkey-action="cycleHold"]').click();await page.keyboard.press('z');
   await page.locator('#dwHotkeySave').click();
   await page.waitForFunction(()=>AxisFlowHotkeys.bindings().cycleHold==='KeyZ');
   await page.locator('#dwManageClose').click();
   const prior=await page.evaluate(()=>LIQ_WORKSPACE.getActiveWindow().timeframe);
   await page.keyboard.down('Shift');await press('ArrowRight');await page.keyboard.up('Shift');
   assert.equal(await page.evaluate(()=>LIQ_WORKSPACE.getActiveWindow().timeframe),prior);
   await page.keyboard.down('z');await press('ArrowRight');await page.keyboard.up('z');
   assert.notEqual(await page.evaluate(()=>LIQ_WORKSPACE.getActiveWindow().timeframe),prior);
   await page.locator('#drawingManageButton').click();
   await page.locator('[data-hotkey-action="cycleHold"]').click();await page.keyboard.press('Shift');
   assert.equal(await page.locator('[data-hotkey-action="cycleHold"]').inputValue(),'Shift');
   await page.locator('#dwHotkeySave').click();
   await page.waitForFunction(()=>AxisFlowHotkeys.bindings().cycleHold==='Shift');
   await page.locator('#dwHotkeyReload').click();
   await page.waitForFunction(()=>AxisFlowHotkeys.bindings().cycleHold==='Shift');
   await page.locator('#dwManageClose').click();
   await checkShift(1,'market');
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({viewport,geometry:before,settings:card,rows,errors,result:'PASS'}));
   await page.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
