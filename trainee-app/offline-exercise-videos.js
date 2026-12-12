/* الفيديوهات بتتحفظ أوفلاين لوحدها في الخلفية، والمعاينة بتتحمل بس لما الفيديو يظهر. */
(function(){
'use strict';
const CACHE='csh-exercise-videos-v1';
const DONE='csh-videos-ready';
const failed=new Set();
let running=false,again=false,timer=0;
const conn=()=>navigator.connection||{};
const metered=()=>conn().saveData||conn().type==='cellular'||/2g/.test(conn().effectiveType||'');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* تمارين برنامج المتدرب الأول، وبعدها باقي المكتبة (على الواي فاي بس) */
function wanted(){
  const list=[...document.querySelectorAll('#prog video[src]')].map(v=>v.src);
  if(!metered())for(const v of Object.values(window.CSH_REAL_VIDEOS||{}))if(v&&v.url)list.push(v.url);
  return [...new Set(list)].filter(u=>!/youtube\.com|youtu\.be/.test(u));
}
async function save(cache,url){
  if(failed.has(url)||await cache.match(url))return false;
  try{
    const r=await fetch(url,{mode:'cors',credentials:'omit',cache:'no-store'});
    if(r.status!==200)throw new Error('unavailable');
    await cache.put(url,r);
    return true;
  }catch(e){if(navigator.onLine)failed.add(url);return false}
}
function toast(msg){
  const t=document.createElement('div');
  t.setAttribute('role','status');
  t.textContent=msg;
  t.style.cssText='position:fixed;left:16px;right:16px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:9998;margin:auto;max-width:360px;padding:11px 14px;border-radius:12px;background:#101827;color:#ffe0a0;text-align:center;font:13px/1.6 system-ui,sans-serif;direction:rtl;pointer-events:none';
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),5000);
}
async function run(){
  if(!('caches' in window)||!navigator.onLine)return;
  if(running){again=true;return}
  running=true;
  try{
    const cache=await caches.open(CACHE);
    let added=0;
    for(const url of wanted()){
      if(!navigator.onLine)break;
      if(await save(cache,url)){added++;await wait(400)}
    }
    if(added&&!metered()){
      let ready=true;
      for(const url of wanted())if(!await cache.match(url)){ready=false;break}
      let told=false;try{told=!!localStorage.getItem(DONE)}catch(e){}
      if(ready&&!told){toast('فيديوهات التمارين بقت متاحة أوفلاين ✓');try{localStorage.setItem(DONE,'1')}catch(e){}}
    }
  }catch(e){console.warn('offline videos',e)}
  finally{running=false;if(again){again=false;schedule()}}
}
function schedule(){clearTimeout(timer);timer=setTimeout(run,4000)}
/* فيديوهات YouTube محتاجة مشغّل YouTube نفسه، ومش بتتحفظ أوفلاين */
const YT=/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/;
function youtube(v){
  const m=YT.exec(v.getAttribute('src')||'');
  if(!m)return false;
  const box=document.createElement('div');
  box.style.cssText='position:relative;width:100%;max-width:560px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:13px;text-align:center';
  if(navigator.onLine){
    const f=document.createElement('iframe');
    f.src='https://www.youtube-nocookie.com/embed/'+m[1]+'?rel=0';
    f.title='فيديو التمرين';
    f.loading='lazy';
    f.allow='accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share';
    f.allowFullscreen=true;
    f.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0';
    box.appendChild(f);
  }else box.textContent='الفيديو ده من YouTube ومحتاج إنترنت';
  v.replaceWith(box);
  return true;
}
function start(){
  const seen=new WeakSet();
  const io='IntersectionObserver' in window&&new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting)return;
    io.unobserve(e.target);
    if(e.target.preload==='none'&&e.target.paused){e.target.preload='metadata';e.target.load()}
  }),{rootMargin:'150px'});
  let queued=false;
  const scan=()=>{
    queued=false;
    let fresh=false;
    document.querySelectorAll('video[src]').forEach(v=>{if(!youtube(v)&&!seen.has(v)){seen.add(v);fresh=true;if(io)io.observe(v)}});
    if(fresh)schedule();
  };
  new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(scan)}}).observe(document.body,{childList:true,subtree:true});
  scan();
  /* أي فيديو بيتشغّل بيتحفظ، حتى على باقة الموبايل */
  document.addEventListener('play',e=>{const u=e.target.tagName==='VIDEO'&&e.target.src;if(u&&/^https?:/.test(u))caches.open(CACHE).then(c=>save(c,u)).catch(()=>{})},true);
  window.addEventListener('online',()=>{failed.clear();schedule()});
  if(conn().addEventListener)conn().addEventListener('change',schedule);
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  schedule();
}
if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
})();
