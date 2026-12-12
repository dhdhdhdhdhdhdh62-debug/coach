(function(w,d){
'use strict';
if(w.CSH_MOTION)return;
const appBase=/\/(coach-app|trainee-app)\//.test(location.pathname)?'../trainee-app/':'trainee-app/';
function loadMap(globalName,file,promiseName){
  if(w[globalName])return Promise.resolve(w[globalName]);
  if(w[promiseName])return w[promiseName];
  w[promiseName]=new Promise((resolve,reject)=>{
    const s=d.createElement('script');
    s.src=appBase+file;
    s.onload=()=>resolve(w[globalName]||{});
    s.onerror=reject;
    d.head.appendChild(s);
  });
  return w[promiseName];
}
const loadReal=()=>loadMap('CSH_REAL_VIDEOS','real-exercise-videos.js','CSH_REAL_VIDEOS_PROMISE');
const loadGif=()=>loadMap('CSH_GIFD','gifd.js','CSH_GIFD_PROMISE');
function mount(id,host,exercise){
  if(!host||host.dataset.cshMotion===String(id))return;
  host.dataset.cshMotion=String(id);
  const old=host.querySelector('.csh-motion-box');
  if(old)old.remove();
  const box=d.createElement('section');
  box.className='csh-motion-box';
  box.style.cssText='margin:14px 0;padding:12px;border:1px solid var(--line,#303846);border-radius:14px;background:var(--panel,#111827)';
  const h=d.createElement('h4');
  h.textContent='الحركة التوضيحية';
  h.style.cssText='margin:0 0 9px;color:var(--gold2,#e2bd58);font-size:14px';
  box.appendChild(h);
  const media=d.createElement('div');
  media.style.cssText='width:100%;max-width:560px;margin:auto;overflow:hidden;border-radius:10px;background:#080b12';
  box.appendChild(media);
  const message=(msg)=>{
    media.textContent='';
    const p=d.createElement('p');
    p.textContent=msg;
    p.style.cssText='margin:0;padding:16px;color:#aab4c3;font-size:13px;text-align:center';
    media.appendChild(p);
  };
  const showGif=()=>loadGif().then(map=>{
    const src=map&&map[String(id)];
    if(!src){message('الفيديو الحقيقي لهذا التمرين لم يُضف بعد. لن نعرض حركة بديلة غير مطابقة.');return}
    media.textContent='';
    const img=d.createElement('img');
    img.src=src;
    img.alt='الأداء الحركي للتمرين '+id;
    img.loading='lazy';
    img.decoding='async';
    img.style.cssText='display:block;width:100%;aspect-ratio:3/2;object-fit:contain';
    media.appendChild(img);
  }).catch(()=>message('تعذر تحميل الحركة التوضيحية حاليًا. حاول مرة أخرى مع اتصال بالإنترنت.'));
  loadReal().then(map=>{
    const item=map&&map[String(id)];
    if(!item||!item.url)return showGif();
    media.textContent='';
    const video=d.createElement('video');
    video.controls=true;
    video.loop=true;
    video.muted=true;
    video.playsInline=true;
    video.preload='metadata';
    video.style.cssText='display:block;width:100%;aspect-ratio:16/9;object-fit:contain';
    video.src=item.url;
    video.addEventListener('error',()=>{video.remove();showGif()},{once:true});
    media.appendChild(video);
    if(item.credit||item.creditText){
      const credit=d.createElement('p');
      credit.style.cssText='margin:7px 2px 0;color:#9aa7b8;font-size:11px;text-align:center';
      credit.textContent='المصدر: '+(item.creditText||item.credit);
      if(item.creditUrl){
        const a=d.createElement('a');
        a.href=item.creditUrl;
        a.target='_blank';
        a.rel='noopener noreferrer';
        a.textContent=' تفاصيل الترخيص';
        a.style.color='var(--gold2,#e2bd58)';
        credit.appendChild(a);
      }
      media.appendChild(credit);
    }
  }).catch(showGif);
  const chips=d.createElement('div');
  chips.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;font-size:12px';
  function chip(label,value,main){
    if(!value||value==='—')return;
    const el=d.createElement('span');
    el.textContent=label+value;
    el.style.cssText='padding:4px 9px;border-radius:30px;background:'+(main?'rgba(249,171,0,.14);color:#f6d36d;border:1px solid #98721b':'rgba(88,166,255,.12);color:#8fc5ff;border:1px solid #315b83');
    chips.appendChild(el);
  }
  chip('العضلة الأساسية: ',exercise&&exercise.primary,true);
  chip('العضلات المساعدة: ',exercise&&exercise.secondary,false);
  if(chips.childNodes.length)box.appendChild(chips);
  host.appendChild(box);
}
w.CSH_MOTION={mount:mount};
})(window,document);
