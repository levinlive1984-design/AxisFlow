/* The supplied MusicPlayer v1.2.1 embed protocol. No playback-engine changes. */
(()=>{'use strict';
 const trigger=document.getElementById('axisMusicTrigger');
 const panel=document.getElementById('axisMusicPanel');
 const frame=document.getElementById('axisMusicFrame');
 if(!trigger||!panel||!frame)return;
 let open=false,loaded=false;
 function notify(){
   if(loaded&&open&&frame.contentWindow)frame.contentWindow.postMessage({type:'truck-youtube-open'},location.origin);
 }
 function show(){
   open=true;panel.setAttribute('aria-hidden','false');panel.inert=false;trigger.setAttribute('aria-expanded','true');
   if(!loaded){loaded=true;frame.src=frame.dataset.src;}else notify();
 }
 function hide(){
   if(!open)return;
   open=false;trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});
   panel.setAttribute('aria-hidden','true');panel.inert=true;
   // Do not reset src, remove the frame or send pause/stop commands.
 }
 trigger.addEventListener('click',()=>open?hide():show());
 frame.addEventListener('load',notify);
 window.addEventListener('message',event=>{
   if(!loaded||event.source!==frame.contentWindow||event.origin!==location.origin)return;
   if(event.data?.type==='truck-youtube-close')hide();
 });
 document.addEventListener('keydown',event=>{if(open&&event.key==='Escape'){event.preventDefault();hide();}});
})();
