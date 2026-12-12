(function(){
'use strict';
const CACHE='csh-exercise-videos-v1';
function addOfflineControl(){
  if(document.getElementById('csh-offline-video-box'))return;
  const box=document.createElement('div');
  box.id='csh-offline-video-box';
  box.style.cssText='position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9998;max-width:min(310px,calc(100vw - 24px));font:13px/1.5 system-ui,sans-serif';
  const btn=document.createElement('button');
  btn.type='button';
  btn.textContent='⬇ تحميل فيديوهات التمارين للأوفلاين';
  btn.style.cssText='border:1px solid #b88936;border-radius:999px;padding:11px 14px;background:#172235;color:#ffe0a0;font-weight:700;box-shadow:0 3px 14px #0005';
  const status=document.createElement('div');
  status.setAttribute('role','status');
  status.style.cssText='display:none;margin-top:7px;padding:9px 11px;border-radius:10px;background:#101827;color:#f3f4f6;box-shadow:0 2px 12px #0005;overflow-wrap:anywhere';
  box.append(btn,status);
  document.body.appendChild(box);
  const say=(msg)=>{status.textContent=msg;status.style.display='block'};
  btn.addEventListener('click',async()=>{
    const map=window.CSH_REAL_VIDEOS||{};
    const entries=Object.entries(map).filter(([,v])=>v&&v.url);
    if(!entries.length){say('قائمة الفيديوهات لم تُحمّل بعد. حدّث الصفحة وحاول مرة أخرى.');return}
    btn.disabled=true;btn.style.opacity='.65';
    try{
      const cache=await caches.open(CACHE);
      let done=0,skipped=0,failed=[];
      for(let i=0;i<entries.length;i++){
        const [id,item]=entries[i];
        const url=item.url;
        try{
          if(await cache.match(url)){skipped++;done++;say('تم تجهيز '+done+' من '+entries.length+' فيديو…');continue}
          const response=await fetch(url,{mode:'cors',credentials:'omit'});
          if(!response.ok||response.type==='opaque')throw new Error('video unavailable');
          await cache.put(url,response.clone());
          done++;
        }catch(e){failed.push(id)}
        say('تم تجهيز '+done+' من '+entries.length+' فيديو…'+(failed.length?' · تعذر '+failed.length:''));
      }
      say('اكتمل التحميل: '+(done-failed.length)+' فيديو محفوظ على الجهاز. '+(failed.length?'تعذر تحميل '+failed.length+' فيديو؛ تحتاج إنترنت لها.':'يمكن تشغيل الفيديوهات المحفوظة دون إنترنت.'));
    }catch(e){say('تعذر حفظ الفيديوهات. تأكد من مساحة الجهاز واتصال الإنترنت.')}
    finally{btn.disabled=false;btn.style.opacity='1'}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addOfflineControl,{once:true});else addOfflineControl();
})();