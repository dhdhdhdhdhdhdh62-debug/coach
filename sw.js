/* Coach Shshtawi service worker: يخلّي التطبيق يفتح أوفلاين */
const V='csh-v22';
const SHELL=['./','./index.html','./trainee.html','./exercises.js','./firebase-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo-mark.png','./icon-maskable-192.png','./icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))))});
// النسخة الجديدة بتستنى لحد ما المستخدم يضغط "تحديث" في الصفحة
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='csh-fonts').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  // مكتبات Firebase: خزّنها بعد أول تحميل عشان تشتغل أوفلاين
  if(u.hostname==='www.gstatic.com'&&u.pathname.startsWith('/firebasejs/')){
    e.respondWith(caches.open(V).then(c=>c.match(r).then(h=>h||fetch(r).then(n=>{c.put(r,n.clone());return n}))));return}
  // خط Cairo: يتخزن بعد أول تحميل عشان يشتغل أوفلاين
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open('csh-fonts').then(c=>c.match(r).then(h=>h||fetch(r).then(n=>{if(n.ok||n.type==='opaque')c.put(r,n.clone());return n}))));return}
  // طلبات Firestore/Auth: متتخزنش (الـ SDK بيتصرف لوحده)
  if(u.origin!==location.origin)return;
  // صفحاتنا: الأحدث من النت لو متاح، وإلا من الكاش
  e.respondWith(fetch(r).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}return n}).catch(()=>caches.match(r).then(h=>h||caches.match('./index.html'))));
});
