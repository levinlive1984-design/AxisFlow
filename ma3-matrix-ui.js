/* Shared MA3 tile: intraday price-vs-MA3 % + slope dot. */
(()=>{'use strict';
 const M=window.AxisFlowMA3,$=id=>document.getElementById(id);
 const fmtPct=v=>Number.isFinite(v)?`${v>0?'+':v<0?'':''}${Math.abs(v).toFixed(Math.abs(v)>=100?0:2)}%`:'—';
 const dotText=dir=>({up:'上斜',down:'下斜',flat:'平緩',none:'未知'})[dir]||'未知';
 const gapOf=s=>Number.isFinite(s?.gapPct)?s.gapPct:(Number.isFinite(s?.price)&&Number.isFinite(s?.ma)&&s.ma>0?(s.price/s.ma-1)*100:null);
 function create(){
  const b=document.createElement('button');
  b.type='button';b.className='ma3-tile';b.tabIndex=-1;
  b.innerHTML='<span class="ma3-dot" aria-hidden="true"></span><span class="ma3-text">—</span>';
  paint(b,M.classifyPrice(null,null));
  return b;
 }
 function paint(b,s){
  if(!b)return;
  const gap=gapOf(s),text=fmtPct(gap);
  for(const [k,v] of Object.entries({mode:s.mode||'price',kind:s.kind||'missing',pattern:s.pattern||'missing',direction:s.direction||'none',side:Number.isFinite(Number(s.side))?s.side:0,name:s.name||'',description:s.description||'',interpretation:s.interpretation||''}))b.dataset[k]=String(v);
  const label=b.querySelector('.ma3-text'); if(label)label.textContent=text;
  const color=!Number.isFinite(gap)?'#8295a3':gap>0?'#58e6c5':gap<0?'#f3839b':'#dce7ef';
  b.style.setProperty('--ma3-value-color',color);
  b.setAttribute('aria-label',`現價與 MA3 差 ${text}，MA3 ${dotText(s.direction)}。${s.interpretation||''}`.trim());
 }
 function bindSettings(onChange){const slider=$('ma3Friction'),out=$('ma3FrictionValue');if(!slider||!out)return;const fill=()=>{slider.value=M.getWidth();out.textContent=M.getWidth()+'%';};const apply=v=>{M.setWidth(v);fill();onChange();};fill();slider.addEventListener('input',()=>apply(slider.value));$('ma3FrictionReset')?.addEventListener('click',()=>apply(5));}
 window.AxisFlowMA3UI={create,paint,bindSettings,close(){}};
})();
