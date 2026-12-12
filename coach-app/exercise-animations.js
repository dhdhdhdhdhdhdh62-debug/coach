(function(w,d){
'use strict';
if(w.CSH_MOTION)return;
const appBase=/\/(coach-app|trainee-app)\//.test(location.pathname)?'../trainee-app/':'trainee-app/';
function loadMap(globalName,file,promiseName){
 if(w[globalName])return Promise.resolve(w[globalName]);
 if(w[promiseName])return w[promiseName];
 w[promiseName]=new Promise((resolve,reject)=>{
  const s=d.createElement('script');s.src=appBase+file;
  s.onload=()=>resolve(w[globalName]||{});s.onerror=reject;d.head.appendChild(s);
 });
 return w[promiseName];
}
const loadReal=()=>loadMap('CSH_REAL_VIDEOS','real-exercise-videos.js','CSH_REAL_VIDEOS_PROMISE');
const loadGifs=()=>loadMap('CSH_GIFD','gifd.js','CSH_GIFD_PROMISE');
function mount(id,host,exercise){
 if(!host)return;
 if(host.dataset.cshMotion===String(id))return;
 host.dataset.cshMotion=String(id);
 const old=host.querySelector('.csh-motion-box');if(old)old.remove();
 const box=d.createElement('section');box.className='csh-motion-box';
 box.style.cssText='margin:14px 0;padding:12px;border:1px solid var(--line,#303846);border-radius:14px;background:var(--panel,#111827)';
 const h=d.createElement('h4');h.textContent='صور الحركة والفيديو';
 h.style.cssText='margin:0 0 9px;color:var(--gold2,#e2bd58);font-size:14px';box.appendChild(h);
 const media=d.createElement('div');media.style.cssText='width:100%;max-width:560px;margin:auto;overflow:hidden;border-radius:10px;background:#080b12';box.appendChild(media);
 const message=msg=>{media.textContent='';const p=d.createElement('p');p.textContent=msg;p.style.cssText='margin:0;padding:16px;color:#aab4c3;font-size:13px;text-align:center';media.appendChild(p)};
 Promise.all([loadReal().catch(()=>({})),loadGifs().catch(()=>({}))]).then(([videos,gifs])=>{
  const video=videos&&videos[String(id)],gif=gifs&&gifs[String(id)];
  if(video&&video.url){
   const v=d.createElement('video');v.controls=true;v.loop=true;v.playsInline=true;v.preload='metadata';v.style.cssText='display:block;width:100%;aspect-ratio:16/9;object-fit:contain';v.src=video.url;
   v.addEventListener('error',()=>{v.remove();showGif(gif)},{once:true});media.appendChild(v);
   const cap=d.createElement('p');cap.textContent=video.name||((exercise&&exercise.en)||'فيديو أداء التمرين');cap.style.cssText='margin:7px 2px;color:#aab4c3;font-size:12px;text-align:center';media.appendChild(cap);
  }else showGif(gif);
  function showGif(src){
   media.textContent='';
   if(!src){message('لا توجد وسائط متاحة لهذا التمرين حاليًا.');return}
   const img=d.createElement('img');img.src=src;img.alt='الحركة التوضيحية للتمرين';img.loading='lazy';img.decoding='async';img.style.cssText='display:block;width:100%;max-width:560px;aspect-ratio:3/2;object-fit:contain;background:#080b12';media.appendChild(img);
   const cap=d.createElement('p');cap.textContent='عرض حركي متاح لهذا التمرين';cap.style.cssText='margin:7px 2px;color:#aab4c3;font-size:12px;text-align:center';media.appendChild(cap);
  }
 }).catch(()=>message('تعذر تحميل وسائط التمرين. حاول مرة أخرى مع اتصال بالإنترنت.'));
 const chips=d.createElement('div');chips.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;font-size:12px';
 function chip(label,value,main){if(!value||value==='—')return;const el=d.createElement('span');el.textContent=label+value;el.style.cssText='padding:4px 9px;border-radius:30px;background:'+(main?'rgba(249,171,0,.14);color:#f6d36d;border:1px solid #98721b':'rgba(88,166,255,.12);color:#8fc5ff;border:1px solid #315b83');chips.appendChild(el)}
 chip('العضلة الأساسية: ',exercise&&exercise.primary,true);chip('العضلات المساعدة: ',exercise&&exercise.secondary,false);if(chips.childNodes.length)box.appendChild(chips);
 host.appendChild(box);
}
w.CSH_MOTION={mount:mount};
})(window,document);
