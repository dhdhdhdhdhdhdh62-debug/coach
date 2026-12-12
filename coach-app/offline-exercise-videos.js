(function(){
'use strict';
const CACHE='csh-exercise-videos-v1';
const BASE=(location.pathname.indexOf('/coach-app/')!==-1?'../exercises-media/':'exercises-media/');
function addOfflineControl(){
 if(document.getElementById('csh-offline-video-box'))return;
 const box=document.createElement('div');
 box.id='csh-offline-video-box';
 box.style.cssText='position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9998;max-width:min(320px,calc(100vw - 24px));font:13px/1.5 system-ui,sans-serif';
 const btn=document.createElement('button');btn.type='button';btn.textContent='⬇ تحميل 199 فيديو تمرين للأوفلاين';
 btn.style.cssText='border:1px solid #b88936;border-radius:999px;padding:11px 14px;background:#172235;color:#ffe0a0;font-weight:700;box-shadow:0 3px 14px #0005';
 const status=document.createElement('div');status.setAttribute('role','status');status.style.cssText='display:none;margin-top:7px;padding:9px 11px;border-radius:10px;background:#101827;color:#f3f4f6;box-shadow:0 2px 12px #0005;overflow-wrap:anywhere';
 box.append(btn,status);document.body.appendChild(box);
 const say=m=>{status.textContent=m;status.style.display='block'};
 btn.addEventListener('click',async()=>{
  btn.disabled=true;btn.style.opacity='.65';
  try{
   const mr=await fetch(BASE+'manifest.json',{cache:'no-store'});
   if(!mr.ok)throw new Error('manifest');
   const manifest=await mr.json();
   const ids=Array.isArray(manifest.files)?manifest.files:[];
   if(!ids.length)throw new Error('empty manifest');
   const cache=await caches.open(CACHE);let done=0,failed=[];
   for(const id of ids){
    const url=new URL(BASE+'ex-'+encodeURIComponent(id)+'.mp4',location.href).href;
    try{
     if(!await cache.match(url)){
      const response=await fetch(url);
      if(!response.ok||response.type==='opaque')throw new Error('video unavailable');
      await cache.put(url,response.clone());
     }
     done++;
    }catch(e){failed.push(id)}
    say('تم حفظ '+done+' من '+ids.length+' فيديو'+(failed.length?' · فشل '+failed.length:'')+'…');
   }
   say('اكتمل التحميل: '+done+' من '+ids.length+' فيديو محفوظة على الجهاز.'+(failed.length?' تعذر حفظ التمارين: '+failed.join(', '):' يمكنك الآن تشغيلها دون إنترنت.'));
  }catch(e){say('تعذر تحميل قائمة الفيديوهات. افتح التطبيق بالإنترنت ثم حاول مرة أخرى.')}
  finally{btn.disabled=false;btn.style.opacity='1'}
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addOfflineControl,{once:true});else addOfflineControl();
})();