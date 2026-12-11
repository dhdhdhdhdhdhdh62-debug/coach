/* طلبات الانضمام: المتدرب يسجّل بياناته من الرابط، وتظهر هنا للكابتن عشان يضيفه بضغطة. */
const FB='https://www.gstatic.com/firebasejs/10.12.2/';
const $=id=>document.getElementById(id);
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let db=null,F=null,unsub=null,items=[],first=true,showAll=false,signed=false;
const say=m=>{try{if(typeof window.toast==='function')return window.toast(m)}catch(e){}alert(m)};
const LS=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'')||d}catch(e){return d}};
function joinLink(){return new URL(location.pathname.indexOf('/coach-app/')>=0?'../trainee-app/join.html':'./trainee-app/join.html',location.href).href}
function waLink(){return 'https://wa.me/?text='+encodeURIComponent('أهلًا بيك مع الكابتن ششتاوي 💪\nسجّل بياناتك من اللينك ده (دقيقتين) وهتوصل للكابتن على طول:\n'+joinLink())}
const GIFT={'شهري':1,'ربع سنوي':2,'نصف سنوي':3,'سنوي':6};
const mTxt=n=>n===1?'شهر':n===2?'شهرين':n+' شهور';
async function findReferrer(code){
  code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^CS/,'');
  if(code.length<4||!F||!db)return null;
  const snap=await F.getDocs(F.collection(db,'trainees'));
  const hits=snap.docs.filter(d=>d.id.slice(0,code.length).toUpperCase()===code);
  return hits.length===1?{id:hits[0].id,data:hits[0].data()}:null;
}
async function creditReferral(r,clientId){
  if(!r.ref)return null;
  try{
    const ref=await findReferrer(r.ref);
    if(!ref)return {err:'كود الإحالة '+r.ref+' مش مطابق لأي متدرب — سجّلها يدويًا من 🎁'};
    const list=Array.isArray(ref.data.referrals)?ref.data.referrals:[];
    if(list.some(x=>x&&(x.reqId===r.id||x.name===r.name)))return {name:ref.data.name,dup:true};
    await F.updateDoc(F.doc(db,'trainees',ref.id),{referrals:F.arrayUnion({name:r.name,at:Date.now(),plan:GIFT[r.plan]?r.plan:'',reqId:r.id,clientId:clientId,status:'pending'}),updatedAt:Date.now()});
    return {name:ref.data.name,months:GIFT[r.plan]||0};
  }catch(e){console.error(e);return {err:'مقدرتش أسجّل الإحالة — سجّلها يدويًا من 🎁'}}
}
function normPhone(p){let ph=String(p||'').replace(/[^\d]/g,'');if(ph.indexOf('00')===0)ph=ph.slice(2);if(ph.length===11&&ph.charAt(0)==='0')ph='20'+ph.slice(1);return ph}
function lines(r){
  const L=[];const add=(t,v)=>{if(v)L.push(t+': '+v)};
  add('الهدف',r.goal);
  if(r.daysPerWeek)L.push('أيام التمرين: '+r.daysPerWeek+' أيام في الأسبوع'+(r.trainDays?' ('+r.trainDays+')':''));else add('الأيام المناسبة',r.trainDays);
  add('المستوى',r.level);add('مكان التمرين',r.place);add('بيحب يتمرن',r.likesTrain);add('إصابات / ظروف صحية',r.injuries);
  add('بيحب ياكل',r.foodLikes);add('مبياكلش',r.foodDislikes);add('حساسية أكل',r.allergies);add('عدد الوجبات',r.mealsPerDay);
  add('الاشتراك المطلوب',r.plan);add('ملاحظات المتدرب',r.notes);add('جاي من كود إحالة',r.ref);
  return L;
}
function css(){
  if($('cshJoinCss'))return;const s=document.createElement('style');s.id='cshJoinCss';
  s.textContent='#cshJoinCard{margin:0 0 14px}#cshJoinCard .jr{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap;padding:10px 0;border-top:1px solid rgba(226,176,78,.22)}#cshJoinCard .jr b{display:block}#cshJoinCard .jr small{opacity:.75}#cshJoinCard .jb{display:inline-block;min-width:22px;padding:1px 8px;border-radius:99px;background:#e2b04e;color:#1a1405;font-weight:800;font-size:13px;text-align:center}'
  +'#cshJoinMod{position:fixed;inset:0;z-index:99991;background:#000b;display:flex;align-items:flex-end;justify-content:center}#cshJoinMod .sh{width:100%;max-width:560px;max-height:88vh;overflow:auto;background:#101a2c;color:#eef2f8;border-radius:20px 20px 0 0;padding:16px 16px calc(env(safe-area-inset-bottom,0px) + 18px);direction:rtl}html[data-theme=light] #cshJoinMod .sh{background:#fff7ea;color:#3b2108}#cshJoinMod pre{white-space:pre-wrap;font:inherit;line-height:1.8;margin:8px 0 12px}#cshJoinMod .ac{display:flex;gap:8px;flex-wrap:wrap}';
  document.head.appendChild(s);
}
function card(){
  const sec=$('page-clients');if(!sec)return null;
  let c=$('cshJoinCard');
  if(!c){css();c=document.createElement('div');c.id='cshJoinCard';c.className='panel';
    const h=sec.querySelector('.sectionhead');if(h)h.insertAdjacentElement('afterend',c);else sec.prepend(c)}
  return c;
}
function render(){
  const c=card();if(!c)return;
  const pend=items.filter(r=>r.status!=='imported'),done=items.filter(r=>r.status==='imported');
  let h='<h3>📝 تسجيل المتدربين بالرابط '+(pend.length?'<span class="jb">'+pend.length+'</span>':'')+'</h3>'
   +'<div class="muted" style="margin-bottom:8px">ابعت الرابط لأي متدرب جديد، وهو يملا بياناته (اسمه، اشتراكه، أيام تمرينه، أكله...) وتظهر هنا.</div>'
   +'<div class="actions"><button class="btn primary" type="button" id="jnWa">📤 ابعت الرابط واتساب</button><button class="btn" type="button" id="jnCp">📋 نسخ الرابط</button></div>';
  if(!signed)h+='<div class="muted" style="margin-top:10px">سجّل دخول الكابتن (Google) من القايمة عشان تظهر الطلبات هنا.</div>';
  else if(!pend.length)h+='<div class="muted" style="margin-top:10px">مفيش طلبات جديدة دلوقتي.</div>';
  pend.forEach(r=>{h+='<div class="jr"><div><b>'+E(r.name)+'</b><small>'+E(r.phone||'')+(r.goal?' • '+E(r.goal):'')+(r.daysPerWeek?' • '+E(r.daysPerWeek)+' أيام':'')+(r.ref?' • 🎁 إحالة':'')+'</small></div><button class="btn primary" type="button" data-jv="'+E(r.id)+'">عرض وإضافة</button></div>'});
  if(done.length){h+='<div style="margin-top:8px"><button class="btn" type="button" id="jnMore">'+(showAll?'إخفاء':'تمت إضافتهم ('+done.length+')')+'</button></div>';
    if(showAll)done.forEach(r=>{h+='<div class="jr"><div><b>'+E(r.name)+'</b><small>اتضاف ✅</small></div><button class="btn" type="button" data-jd="'+E(r.id)+'">حذف</button></div>'})}
  c.innerHTML=h;
  $('jnWa').onclick=()=>window.open(waLink(),'_blank','noopener');
  $('jnCp').onclick=()=>{const l=joinLink();if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(l).then(()=>say('تم نسخ الرابط'),()=>prompt('انسخ الرابط:',l));else prompt('انسخ الرابط:',l)};
  const mo=$('jnMore');if(mo)mo.onclick=()=>{showAll=!showAll;render()};
  c.querySelectorAll('[data-jv]').forEach(b=>b.onclick=()=>open(b.dataset.jv));
  c.querySelectorAll('[data-jd]').forEach(b=>b.onclick=()=>del(b.dataset.jd));
  badge(pend.length);
}
function badge(n){
  const b=document.querySelector('[onclick*="page-clients"],[onclick*="\'clients\'"],[data-page="clients"]');if(!b)return;
  let s=b.querySelector('.jb');if(!n){if(s)s.remove();return}
  if(!s){s=document.createElement('span');s.className='jb';s.style.marginInlineStart='6px';s.style.cssText+=';display:inline-block;min-width:18px;padding:0 6px;border-radius:99px;background:#e2b04e;color:#1a1405;font-weight:800;font-size:12px;text-align:center';b.appendChild(s)}
  s.textContent=n;
}
function close(){const m=$('cshJoinMod');if(m)m.remove()}
function open(id){
  const r=items.find(x=>x.id===id);if(!r)return;close();
  const m=document.createElement('div');m.id='cshJoinMod';
  const body=[['الاسم',r.name],['الواتساب',r.phone],['السن',r.age],['الطول',r.height&&r.height+' سم'],['الوزن',r.weight&&r.weight+' كجم']].filter(x=>x[1]).map(x=>x[0]+': '+x[1]).concat(lines(r)).join('\n');
  m.innerHTML='<div class="sh"><h3 style="margin:0">'+E(r.name)+'</h3><pre>'+E(body)+'</pre><div class="ac"><button class="btn primary" type="button" id="jmAdd">➕ إضافة كمتدرب</button><button class="btn" type="button" id="jmWa">واتساب</button><button class="btn" type="button" id="jmDel">حذف الطلب</button><button class="btn" type="button" id="jmX">قفل</button></div></div>';
  m.addEventListener('click',e=>{if(e.target===m)close()});document.body.appendChild(m);
  if(r.ref){const pre=m.querySelector('pre');findReferrer(r.ref).then(x=>{if(!pre)return;pre.textContent+='\n'+(x?'🎁 صاحب الكود: '+x.data.name+(GIFT[r.plan]?' — هديته '+mTxt(GIFT[r.plan])+' مجانًا لما يتفعّل اشتراكك':''):'⚠️ الكود مش مطابق لأي متدرب')}).catch(()=>{})}
  $('jmX').onclick=close;$('jmAdd').onclick=()=>add(r);$('jmDel').onclick=()=>del(r.id);
  $('jmWa').onclick=()=>{const p=normPhone(r.phone);window.open('https://wa.me/'+p+'?text='+encodeURIComponent('أهلًا '+String(r.name).split(' ')[0]+'، وصلتني بياناتك 💪 هنبدأ على طول.\n— الكابتن ششتاوي'),'_blank','noopener')};
}
async function add(r){
  const ph=normPhone(r.phone),all=LS('csh_clients_v1',[]);
  const dup=ph&&all.find(c=>normPhone(c.phone)===ph);
  if(dup&&!confirm('فيه متدرب بنفس الرقم ('+dup.name+'). تضيفه برضه؟'))return;
  const id='cl_'+Date.now(),types=['شهري','ربع سنوي','نصف سنوي','سنوي','جلسات','تجريبي'];
  const intake={};['goal','plan','daysPerWeek','trainDays','place','level','likesTrain','foodLikes','foodDislikes','allergies','injuries','mealsPerDay','notes','ref'].forEach(k=>{if(r[k])intake[k]=r[k]});
  const obj={id,name:r.name,phone:ph,age:r.age||'',height:r.height||'',weight:r.weight||'',notes:lines(r).join('\n'),
    membershipType:types.includes(r.plan)?r.plan:'شهري',membershipStatus:'معلق',membershipStart:'',membershipEnd:'',membershipFee:'',photo:'',intake,source:'join',updated:new Date().toISOString()};
  all.unshift(obj);localStorage.setItem('csh_clients_v1',JSON.stringify(all));
  const pm=LS('csh_phones_v1',{});if(ph){pm[id]=ph;localStorage.setItem('csh_phones_v1',JSON.stringify(pm))}
  try{await F.updateDoc(F.doc(db,'joinRequests',r.id),{status:'imported',importedAs:id,importedAt:Date.now()})}catch(e){console.error(e)}
  close();
  try{if(typeof window.renderClients==='function')window.renderClients();if(typeof window.refreshClientSelectors==='function')window.refreshClientSelectors()}catch(e){}
  let extra='';
  if(r.ref){const cr=await creditReferral(r,id);if(cr)extra=cr.err?'\n⚠️ '+cr.err:cr.dup?'\n🎁 الإحالة متسجّلة قبل كده لـ '+cr.name:'\n🎁 اتسجّلت إحالة لـ '+cr.name+(cr.months?' — هديته '+mTxt(cr.months)+' مجانًا':'')}
  say('اتضاف '+r.name+' لقايمة المتدربين (الاشتراك معلّق لحد ما تجدده)'+extra);
}
async function del(id){
  if(!confirm('تحذف الطلب ده؟'))return;
  try{await F.deleteDoc(F.doc(db,'joinRequests',id));close()}catch(e){say('تعذر الحذف')}
}
function stop(){if(unsub){unsub();unsub=null}items=[];first=true;render()}
function listen(){
  if(unsub)return;
  unsub=F.onSnapshot(F.query(F.collection(db,'joinRequests'),F.orderBy('createdAt','desc'),F.limit(100)),snap=>{
    const fresh=[];
    snap.docChanges().forEach(ch=>{if(!first&&ch.type==='added'&&ch.doc.data().status!=='imported')fresh.push(ch.doc.data().name)});
    items=snap.docs.map(d=>({id:d.id,...d.data()}));first=false;render();
    if(fresh.length)say('🔔 طلب انضمام جديد: '+fresh.join('، '));
  },e=>console.error('joinRequests',e));
}
async function boot(){
  render();
  const c=window.FIREBASE_CONFIG;if(!c||!c.apiKey)return;
  const [A,Au,Fs]=await Promise.all([import(FB+'firebase-app.js'),import(FB+'firebase-auth.js'),import(FB+'firebase-firestore.js')]);
  const app=A.getApps().find(a=>a.name==='[DEFAULT]')||A.initializeApp(c);
  F=Fs;const auth=Au.getAuth(app);db=(window.cshDb?window.cshDb(Fs,app):Fs.getFirestore(app));
  Au.onAuthStateChanged(auth,u=>{signed=!!(u&&!u.isAnonymous);if(signed)listen();else stop()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>boot().catch(console.error));else boot().catch(console.error);
