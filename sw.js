/* Coach Shshtawi service worker: يخلّي التطبيق يفتح أوفلاين */
const V='csh-v30';
const FB='10.12.2';
const SHELL=['./','./index.html','./trainee.html','./exercises.js','./firebase-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo-mark.png','./icon-maskable-192.png','./icon-maskable-512.png'].concat([1, 2, 11, 12, 17, 18, 24, 40, 46, 53, 56, 57, 62, 82, 91, 92, 95, 107, 110, 118, 121, 125, 130, 133, 134, 136, 138, 142, 149, 151, 154, 156, 162, 165, 166, 184, 187, 192, 202, 207, 214, 218, 222, 225, 228, 229, 233, 235, 237, 248, 250, 252, 253, 254, 259, 261, 264, 266, 267, 268, 288, 292, 293, 296].map(i=>'./ex/'+i+'.webp'));
const FB_ENTRY=['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(f=>'https://www.gstatic.com/firebasejs/'+FB+'/'+f);
const NET_TIMEOUT=4000; // لو النت ضعيف: بعد 4 ثواني نفتح من الكاش

// تخزين مكتبات Firebase وكل الملفات اللي بتستوردها (بشكل متداخل) وقت التثبيت
async function cacheFirebase(c,url,seen){
  if(seen.has(url))return;seen.add(url);
  try{
    const res=await fetch(url);
    if(!res.ok)return;
    await c.put(url,res.clone());
    const txt=await res.text();
    const re=/(?:from|import)\s*["'](https:\/\/www\.gstatic\.com\/firebasejs\/[^"']+\.js)["']|["'](\.\/[^"']+\.js)["']/g;let m;const next=[];
    while((m=re.exec(txt))){next.push(m[1]||new URL(m[2],url).href)}
    await Promise.all(next.map(u=>cacheFirebase(c,u,seen)));
  }catch(e){}
}
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(async c=>{
  await Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
  const seen=new Set();await Promise.all(FB_ENTRY.map(u=>cacheFirebase(c,u,seen)));
}))});
// النسخة الجديدة بتستنى لحد ما المستخدم يضغط "تحديث" في الصفحة
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='csh-fonts').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

function timeout(p,ms){return new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),ms);p.then(v=>{clearTimeout(t);res(v)},er=>{clearTimeout(t);rej(er)})})}

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  // مكتبات Firebase: من الكاش الأول (الإصدار ثابت في الرابط)
  if(u.hostname==='www.gstatic.com'&&u.pathname.startsWith('/firebasejs/')){
    e.respondWith(caches.open(V).then(c=>c.match(r).then(h=>h||fetch(r).then(n=>{if(n.ok)c.put(r,n.clone());return n}))));return}
  // خط Cairo: يتخزن بعد أول تحميل عشان يشتغل أوفلاين
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open('csh-fonts').then(c=>c.match(r).then(h=>h||fetch(r).then(n=>{if(n.ok||n.type==='opaque')c.put(r,n.clone());return n}))));return}
  // طلبات Firestore/Auth: متتخزنش (الـ SDK بيتصرف لوحده)
  if(u.origin!==location.origin)return;
  // صفحاتنا: الأحدث من النت لو متاح (بمهلة)، وإلا من الكاش
  const fallback=()=>caches.match(r,{ignoreSearch:true}).then(h=>h||(r.mode==='navigate'?caches.match(/trainee/.test(u.pathname)?'./trainee.html':'./index.html'):undefined)||Response.error());
  e.respondWith(timeout(fetch(r),NET_TIMEOUT).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}return n}).catch(fallback));
});
