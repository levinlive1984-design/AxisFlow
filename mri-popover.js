/* AxisFlow — standalone MRI card, using the existing Fear & Greed popover geometry. */
(()=>{'use strict';
 const root=document.getElementById('mriPopover'),trigger=document.getElementById('mriTrigger'),panel=document.getElementById('mriPanel'),frame=document.getElementById('mriFrame');
 if(!root||!trigger||!panel||!frame)return;
 document.body.append(panel);
 let open=false,closeTimer=0;
 function position(){
   const width=Math.min(1020,innerWidth-30),height=Math.min(660,innerHeight-82);
   const left=Math.max(12,Math.min(innerWidth-width-12,trigger.getBoundingClientRect().right-width));
   const top=Math.max(12,innerHeight-height-56);
   Object.assign(panel.style,{width:width+'px',height:height+'px',left:left+'px',top:top+'px'});
 }
 function show(){
   clearTimeout(closeTimer);open=true;position();panel.classList.add('fg-click-open');
   trigger.setAttribute('aria-expanded','true');panel.setAttribute('aria-hidden','false');panel.inert=false;
   if(!frame.getAttribute('src'))frame.src=frame.dataset.src;
 }
 function hide(){
   clearTimeout(closeTimer);if(!open)return;open=false;panel.classList.remove('fg-click-open');
   trigger.setAttribute('aria-expanded','false');panel.setAttribute('aria-hidden','true');panel.inert=true;
 }
 trigger.addEventListener('click',event=>{event.stopPropagation();open?hide():show();});
 trigger.addEventListener('pointerleave',event=>{if(open&&event.pointerType==='mouse')closeTimer=setTimeout(()=>{if(!panel.matches(':hover'))hide();},600);});
 panel.addEventListener('pointerenter',()=>clearTimeout(closeTimer));
 trigger.addEventListener('pointerenter',()=>clearTimeout(closeTimer));
 panel.addEventListener('pointerleave',event=>{if(open&&event.pointerType==='mouse')closeTimer=setTimeout(()=>{if(!root.matches(':hover')&&!panel.matches(':hover'))hide();},200);});
 document.addEventListener('pointerdown',event=>{if(open&&!panel.contains(event.target)&&!root.contains(event.target))hide();});
 document.addEventListener('keydown',event=>{if(open&&event.key==='Escape'){hide();trigger.focus({preventScroll:true});}});
 // Both published projects share the GitHub Pages origin. Let Escape work inside the iframe too.
 frame.addEventListener('load',()=>{try{frame.contentDocument?.addEventListener('keydown',event=>{
   if(open&&event.key==='Escape'&&frame.contentDocument.getElementById('settingsModal')?.hidden!==false){hide();trigger.focus({preventScroll:true});}
 },true);}catch{/* Cross-origin fallback: footer trigger / outside click still closes. */}});
 window.addEventListener('resize',()=>{if(open)position();});
})();
