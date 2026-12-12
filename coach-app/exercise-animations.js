(function(w,d){
'use strict';
if(w.CSH_MOTION)return;
const loadGif=()=>{
  if(w.CSH_GIFD)return Promise.resolve(w.CSH_GIFD);
  if(w.CSH_GIFD_PROMISE)return w.CSH_GIFD_PROMISE;
  w.CSH_GIFD_PROMISE=new Promise((resolve,reject)=>{
    const s=d.createElement('script');
    s.src=/\/(coach-app|trainee-app)\//.test(location.pathname)?'../trainee-app/gifd.js':'trainee-app/gifd.js';
    s.onload=()=>resolve(w.CSH_GIFD||{});
    s.onerror=reject;
    d.head.appendChild(s);
  });
  return w.CSH_GIFD_PROMISE;
};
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
  const showMessage=(message)=>{
    media.textContent='';
    const p=d.createElement('p');
    p.textContent=message;
    p.style.cssText='margin:0;padding:16px;color:#aab4c3;font-size:13px;text-align:center';
    media.appendChild(p);
  };
  box.appendChild(media);
  loadGif().then(map=>{
    const src=map&&map[String(id)];
    if(!src){
      showMessage('الفيديو الحقيقي لهذا التمرين لم يُضف بعد. لن نعرض حركة بديلة غير مطابقة.');
      return;
    }
    const img=d.createElement('img');
    img.src=src;
    img.alt='الأداء الحركي الحقيقي للتمرين '+id;
    img.loading='lazy';
    img.decoding='async';
    img.style.cssText='display:block;width:100%;aspect-ratio:3/2;object-fit:contain';
    media.appendChild(img);
  }).catch(()=>{
    showMessage('تعذر تحميل الحركة التوضيحية حاليًا. حاول مرة أخرى مع اتصال بالإنترنت.');
  });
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
