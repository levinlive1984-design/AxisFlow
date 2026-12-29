/* AxisFlow 一鍵複製圖表：只輸出單一圖表視窗（K 線、繪圖、價格軸、上下資訊列）成 PNG。
 * 浮動清單、市場雷達、其他圖表都不在這個視窗的 DOM 裡，所以不會被畫進來。
 * 純前端、不連網；K 線用圖表引擎原生截圖，其餘文字與按鈕依畫面實際位置重畫。
 */
(root=>{'use strict';
const SVG='http://www.w3.org/2000/svg';
const SKIP='.chart-copy,.chart-resize,.tck-canvas,.tck-palette,.tck-text-pop,select,option,script,style,title,defs,clipPath';
const px=v=>parseFloat(v)||0;
const COLOR=/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi;
const seen=c=>Boolean(c)&&c!=='transparent'&&!/^rgba\(.*,\s*0\)$/.test(c);
const fontOf=s=>`${s.fontStyle||'normal'} ${s.fontWeight||400} ${s.fontSize||'12px'} ${s.fontFamily||'sans-serif'}`;
function boxPath(ctx,x,y,w,h,r){
 r=Math.max(0,Math.min(r,w/2,h/2));ctx.beginPath();ctx.moveTo(x+r,y);
 ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function paintBox(ctx,s,b){
 const r=px(s.borderTopLeftRadius);
 const colors=/gradient/.test(s.backgroundImage||'')?s.backgroundImage.match(COLOR)||[]:[];
 for(const fill of [s.backgroundColor,colors]){
  if(Array.isArray(fill)?fill.length<2:!seen(fill))continue;
  boxPath(ctx,b.x,b.y,b.w,b.h,r);
  if(Array.isArray(fill)){
   const across=/90deg|to right/.test(s.backgroundImage),g=ctx.createLinearGradient(b.x,b.y,across?b.x+b.w:b.x,across?b.y:b.y+b.h);
   fill.forEach((c,i)=>g.addColorStop(i/(fill.length-1),c));ctx.fillStyle=g;
  }else ctx.fillStyle=fill;
  ctx.fill();
 }
 const sides=['Top','Right','Bottom','Left'].map(k=>({w:s[`border${k}Style`]==='none'?0:px(s[`border${k}Width`]),c:s[`border${k}Color`],dash:s[`border${k}Style`]==='dashed'}));
 const [t,rt,bt,l]=sides,same=t.w>0&&sides.every(v=>v.w===t.w&&v.c===t.c&&v.dash===t.dash);
 if(same&&seen(t.c)){
  ctx.strokeStyle=t.c;ctx.lineWidth=t.w;ctx.setLineDash(t.dash?[4,3]:[]);
  boxPath(ctx,b.x+t.w/2,b.y+t.w/2,Math.max(0,b.w-t.w),Math.max(0,b.h-t.w),r-t.w/2);ctx.stroke();ctx.setLineDash([]);
 }else for(const [v,x0,y0,x1,y1] of [
  [t,b.x,b.y+t.w/2,b.x+b.w,b.y+t.w/2],[bt,b.x,b.y+b.h-bt.w/2,b.x+b.w,b.y+b.h-bt.w/2],
  [l,b.x+l.w/2,b.y,b.x+l.w/2,b.y+b.h],[rt,b.x+b.w-rt.w/2,b.y,b.x+b.w-rt.w/2,b.y+b.h]]){
  if(!v.w||!seen(v.c))continue;
  ctx.strokeStyle=v.c;ctx.lineWidth=v.w;ctx.setLineDash(v.dash?[4,3]:[]);
  ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();ctx.setLineDash([]);
 }
}
// Read the browser's own line boxes, so wrapped and pre-wrapped text stays where the user sees it.
function textLines(node){
 const text=node.nodeValue,range=document.createRange(),lines=[];
 range.selectNodeContents(node);
 const rects=[...range.getClientRects()].filter(r=>r.width>0);
 if(!rects.length)return lines;
 if(rects.length===1&&!text.includes('\n'))return [{text:text.replace(/\s+/g,' ').trim(),rect:rects[0]}];
 let at=0;
 for(const ch of text){
  range.setStart(node,at);at+=ch.length;range.setEnd(node,at);
  const r=range.getClientRects()[0];if(!r||!r.width||ch==='\n')continue;
  const last=lines.at(-1);
  if(last&&Math.abs(last.rect.top-r.top)<2)last.text+=ch;else lines.push({text:ch,rect:r});
 }
 return lines;
}
function paintText(ctx,node,s,at){
 for(const {text,rect} of textLines(node)){
  if(!text.trim())continue;
  ctx.font=fontOf(s);ctx.fillStyle=s.color||'#fff';ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const m=ctx.measureText(text),up=m.fontBoundingBoxAscent??px(s.fontSize)*.8,down=m.fontBoundingBoxDescent??px(s.fontSize)*.2;
  const shadow=/^(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/.exec(s.textShadow||'');
  if(shadow){ctx.shadowColor=shadow[1];ctx.shadowOffsetX=+shadow[2];ctx.shadowOffsetY=+shadow[3];ctx.shadowBlur=+shadow[4];}
  ctx.fillText(text,rect.left-at.left,rect.top-at.top+(rect.height-up-down)/2+up);
  ctx.shadowColor='transparent';ctx.shadowBlur=ctx.shadowOffsetX=ctx.shadowOffsetY=0;
  if(/line-through/.test(s.textDecorationLine||s.textDecoration||'')){
   const size=px(s.fontSize);
   ctx.fillRect(rect.left-at.left,rect.top-at.top+(rect.height-up-down)/2+up-size*.32,rect.width,Math.max(1,size/12));
  }
 }
}
function paintSvg(ctx,svg,at){
 const b=svg.getBoundingClientRect(),vb=(svg.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number);
 const [vx,vy,vw,vh]=vb.length===4&&vb.every(Number.isFinite)?vb:[0,0,b.width,b.height];
 if(!b.width||!vw||!vh)return;
 ctx.save();ctx.translate(b.left-at.left,b.top-at.top);ctx.scale(b.width/vw,b.height/vh);ctx.translate(-vx,-vy);
 for(const e of svg.querySelectorAll('path,circle,rect,line')){
  if(e.closest('defs,clipPath'))continue;
  const s=getComputedStyle(e),n=k=>px(e.getAttribute(k)),shape=new Path2D(e.tagName==='path'?e.getAttribute('d'):undefined);
  if(e.tagName==='circle')shape.arc(n('cx'),n('cy'),n('r'),0,Math.PI*2);
  if(e.tagName==='rect')shape.rect(n('x'),n('y'),n('width'),n('height'));
  if(e.tagName==='line'){shape.moveTo(n('x1'),n('y1'));shape.lineTo(n('x2'),n('y2'));}
  ctx.globalAlpha=s.opacity===''?1:Number(s.opacity);
  if(seen(s.fill)&&s.fill!=='none'){ctx.fillStyle=s.fill;ctx.fill(shape,s.fillRule==='evenodd'?'evenodd':'nonzero');}
  if(seen(s.stroke)&&s.stroke!=='none'){ctx.strokeStyle=s.stroke;ctx.lineWidth=px(s.strokeWidth)||1;ctx.stroke(shape);}
 }
 ctx.restore();
}
function paintCheckbox(ctx,e,s,b){
 boxPath(ctx,b.x,b.y,b.w,b.h,2);
 const on=e.checked,accent=seen(s.accentColor)&&s.accentColor!=='auto'?s.accentColor:'#28d59d';
 ctx.fillStyle=on?accent:'#fff';ctx.fill();if(!on){ctx.strokeStyle='#767676';ctx.lineWidth=1;ctx.stroke();return;}
 ctx.strokeStyle='#101116';ctx.lineWidth=Math.max(1.4,b.w/7);ctx.beginPath();
 ctx.moveTo(b.x+b.w*.22,b.y+b.h*.52);ctx.lineTo(b.x+b.w*.43,b.y+b.h*.73);ctx.lineTo(b.x+b.w*.79,b.y+b.h*.28);ctx.stroke();
}
function paint(ctx,e,at){
 if(e.nodeType===3){const p=e.parentElement;paintText(ctx,e,getComputedStyle(p),at);return;}
 if(e.nodeType!==1||e.matches(SKIP))return;
 const s=getComputedStyle(e);
 if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0&&s.opacity!=='')return;
 const r=e.getBoundingClientRect(),b={x:r.left-at.left,y:r.top-at.top,w:r.width,h:r.height};
 if(e.namespaceURI===SVG){if(e.tagName==='svg')paintSvg(ctx,e,at);return;}
 ctx.save();
 if(s.opacity!=='')ctx.globalAlpha*=Number(s.opacity);
 if(/grayscale/.test(s.filter||''))ctx.filter=s.filter;
 if(e.matches('input[type=checkbox]'))paintCheckbox(ctx,e,s,b);
 else{
  if(b.w>0&&(b.h>0||px(s.borderTopWidth)))paintBox(ctx,s,b);
  const clipped=v=>v&&v!=='visible';
  if(clipped(s.overflowX)||clipped(s.overflowY)||clipped(s.overflow)){ctx.beginPath();ctx.rect(b.x,b.y,b.w,b.h);ctx.clip();}
  for(const child of e.childNodes)paint(ctx,child,at);
 }
 ctx.restore();
}
function render(w){
 const chart=w?.dwController?.chart,host=w?.dwController?.host;
 if(!chart||!host||w.minimized)throw Error('圖表尚未載入，請稍候再複製');
 const at=w.el.getBoundingClientRect(),area=host.getBoundingClientRect();
 // Second argument stays false: the mouse crosshair is never part of the picture.
 const shot=chart.takeScreenshot(true,false);
 if(!shot?.width||!area.width||!at.width)throw Error('圖表尚未就緒');
 const ratio=Math.max(1,root.devicePixelRatio||1),out=document.createElement('canvas');
 out.width=Math.round(at.width*ratio);out.height=Math.round(at.height*ratio);
 const ctx=out.getContext('2d');ctx.scale(ratio,ratio);
 ctx.fillStyle='#101116';ctx.fillRect(0,0,at.width,at.height);
 ctx.drawImage(shot,area.left-at.left,area.top-at.top,area.width,area.height);
 const logo=host.querySelector('#tv-attr-logo');if(logo)paint(ctx,logo,at);
 const plot=[...w.plot.childNodes],rest=[...w.el.childNodes].filter(e=>e!==w.plot);
 // Same stacking as the screen: chart overlays, then the footer, then the top OHLC strip.
 const front=rest.filter(e=>e.classList?.contains('tck-inspection'));
 for(const e of [...plot,...rest.filter(e=>!front.includes(e)),...front])paint(ctx,e,at);
 return out;
}
const toBlob=canvas=>new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('圖片產生失敗')),'image/png'));
function fileName(w,now=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
 return `AxisFlow_${String(w.symbol).replace(/[^\w-]/g,'')}_${w.timeframe}_${p.year}${p.month}${p.day}-${p.hour}${p.minute}.png`;
}
// Resolves to 'copied', or 'saved' when this browser refuses image clipboard writes.
async function copy(w){
 const image=toBlob(render(w));
 try{
  if(!root.ClipboardItem||!navigator.clipboard?.write)throw Error('clipboard unavailable');
  // write() starts inside the click itself; the PNG may finish encoding afterwards.
  await navigator.clipboard.write([new ClipboardItem({'image/png':image})]);
  return 'copied';
 }catch(e){
  console.warn('[AxisFlow 複製圖表]',e);
  const url=URL.createObjectURL(await image),a=document.createElement('a');
  a.href=url;a.download=fileName(w);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  return 'saved';
 }
}
root.AxisFlowChartCopy=Object.freeze({copy,render,fileName});
})(window);
