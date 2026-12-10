/* Shared, delegated MA3 tooltip for market rows and cloned free-list rows. */
(()=>{'use strict';
 const M=window.AxisFlowMA3,$=id=>document.getElementById(id);
 // A thin band is drawn in whole device pixels, including at fractional browser zoom.
 let pixelMedia=null,lastPixelRatio=0;
 function syncBandPixels(){const ratio=window.devicePixelRatio||1;if(ratio===lastPixelRatio)return;lastPixelRatio=ratio;document.documentElement.style.setProperty('--ma3-pixel-height',Math.max(1,Math.round(2*ratio))/ratio+'px');if(pixelMedia)pixelMedia.removeEventListener('change',syncBandPixels);pixelMedia=window.matchMedia(`(resolution: ${ratio}dppx)`);pixelMedia.addEventListener('change',syncBandPixels);}
 syncBandPixels();window.addEventListener('resize',syncBandPixels);
 const charts={
 'cross-up':'M8 91 C48 94 68 65 104 23', 'cross-down':'M8 20 C43 21 62 50 104 96',
 'above-up':'M8 91 C30 82 39 44 68 29 S103 17 142 8', 'above-down':'M8 93 C39 83 44 12 89 12 Q119 12 142 33',
 'below-up':'M8 23 C32 45 45 98 90 96 Q121 93 142 76', 'below-down':'M8 23 C39 33 64 79 142 98',
 'floor-test':'M8 92 C35 94 45 15 76 18 S115 48 142 55', 'floor-rebound':'M8 91 C34 95 39 16 74 18 S92 56 110 55 Q128 54 142 34',
 'floor-up':'M8 57 Q60 56 142 48', 'ceiling-test':'M8 89 C45 107 101 100 142 65',
 'ceiling-reject':'M8 88 C35 96 64 91 86 72 S115 61 142 83', 'ceiling-down':'M8 65 Q80 68 142 77',
 'contact':'M8 89 Q82 87 142 60', 'flat':'M8 39 L142 39'};
 const card=document.createElement('div');card.id='ma3Tooltip';card.className='ma3-tooltip';card.setAttribute('role','tooltip');card.hidden=true;
 card.innerHTML='<strong class="ma3-tip-title"></strong><svg viewBox="0 0 150 110" aria-label="桃紅 MA3，橘色中軌"><path d="M5 60 L145 60" stroke="#ff9700" stroke-width="3" fill="none" stroke-linecap="round"/><path class="ma3-tip-path" stroke="#ee1595" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg><div class="ma3-tip-desc"></div><div class="ma3-tip-direction"></div><div class="ma3-tip-meaning"></div><small class="ma3-tip-meta"></small>';
 document.body.append(card);let anchor=null;
 const close=()=>{card.hidden=true;anchor=null;};
 function position(){if(!anchor||!anchor.isConnected||!anchor.getClientRects().length){close();return;}const r=anchor.getBoundingClientRect();const w=card.offsetWidth,h=card.offsetHeight;const margin=7;let x=r.left-w-margin;if(x<margin)x=r.right+margin;if(x+w>innerWidth-margin)x=Math.max(margin,innerWidth-w-margin);let y=Math.max(margin,Math.min(r.top-(h-r.height)/2,innerHeight-h-margin));card.style.left=x+'px';card.style.top=y+'px';}
 function open(a){anchor=a;const d=a.dataset;card.querySelector('.ma3-tip-title').textContent=d.name||'等待日線';const path=card.querySelector('.ma3-tip-path');path.setAttribute('d',d.pattern==='flat'&&d.side==='-1'?'M8 81 L142 81':charts[d.pattern]||'');card.querySelector('svg').style.display=d.mode==='price'||d.pattern==='missing'?'none':'';
 card.querySelector('.ma3-tip-desc').textContent=d.description||'';const direction=card.querySelector('.ma3-tip-direction');direction.hidden=d.mode!=='price';direction.textContent='斜率：'+(({up:'上斜',down:'下斜',flat:'平緩',none:'未知'})[d.direction]||'未知');card.querySelector('.ma3-tip-meaning').textContent=d.interpretation||'';card.querySelector('.ma3-tip-meta').textContent=d.mode==='price'?'日 MA3｜今日與前一根日 K 的 MA3 比較｜盤中可能變動':`方向：${({up:'上升',down:'下降',flat:'持平',none:'未知'})[d.direction]||'未知'}｜摩擦區 ${M.getWidth()}%（半帶寬）｜日線盤中可能變動`;card.hidden=false;position();}
 function target(e){return e.target.closest?.('.ma3-tile');}
 document.addEventListener('pointerover',e=>{const a=target(e);if(a&&a!==anchor)open(a);});
 document.addEventListener('pointerout',e=>{const a=target(e);if(a&&a===anchor&&!(e.relatedTarget instanceof Node&&a.contains(e.relatedTarget)))close();});
 document.addEventListener('focusin',e=>{const a=target(e);if(a)open(a);});document.addEventListener('focusout',e=>{if(target(e)===anchor)close();});
 document.addEventListener('click',e=>{const a=target(e);if(a){open(a);return;}close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});window.addEventListener('resize',position);document.addEventListener('scroll',position,true);
 const observer=new MutationObserver(()=>{if(anchor){if(anchor.isConnected&&anchor.getClientRects().length)open(anchor);else close();}});
 function watch(){observer.disconnect();for(const id of ['liq-crypto-list','liq-custom-list']){const node=$(id);if(node)observer.observe(node,{subtree:true,attributes:true,attributeFilter:['data-pattern','data-direction','data-name','data-description','data-interpretation','data-mode','data-width','hidden'],childList:true});}}
 function create(){const b=document.createElement('button');b.type='button';b.className='ma3-tile';b.innerHTML='<span class="ma3-dot" aria-hidden="true"></span><span class="ma3-text">MA3</span><svg class="ma3-band-layer" aria-hidden="true" shape-rendering="crispEdges"><rect class="ma3-band" fill="currentColor"/></svg>';paint(b,M.classifyPrice(null,null));return b;}
 function paint(b,s){if(!b)return;for(const [k,v] of Object.entries({mode:s.mode||'legacy',kind:s.kind,pattern:s.pattern,direction:s.direction,side:s.side,name:s.name,description:s.description,interpretation:s.interpretation,width:M.getWidth()})){if(b.dataset[k]!==String(v))b.dataset[k]=String(v);}if(b.style.getPropertyValue('--ma3-color')!==s.color)b.style.setProperty('--ma3-color',s.color);b.setAttribute('aria-label','MA3：'+s.name+'，'+s.description);}
 function bindSettings(onChange){const slider=$('ma3Friction'),out=$('ma3FrictionValue');const fill=()=>{slider.value=M.getWidth();out.textContent=M.getWidth()+'%';};const apply=v=>{M.setWidth(v);fill();onChange();};fill();slider.addEventListener('input',()=>apply(slider.value));$('ma3FrictionReset').addEventListener('click',()=>apply(5));watch();}
 window.AxisFlowMA3UI={create,paint,bindSettings,close};
})();
