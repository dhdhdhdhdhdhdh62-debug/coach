/* Coach Shshtawy — backend-ready features: push token, chat, supplements */
const CSH_FEATURE_FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

(function(){
  'use strict';
  const traineeMode = /trainee/i.test(location.pathname);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key = (name, id) => `csh_${name}_${id || 'general'}`;
  const read = (k, fallback) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fallback : v; } catch (_) { return fallback; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const tidFromUrl = () => decodeURIComponent(location.hash.replace(/^#/, '')) || localStorage.getItem('csh_active_trainee') || '';
  let activeTid = traineeMode ? tidFromUrl() : localStorage.getItem('csh_active_trainee') || '';
  let role = traineeMode ? 'trainee' : 'coach';
  let api = null;
  let unsub = null;

  async function firestore(){
    if(api) return api;
    const cfg = window.FIREBASE_CONFIG || window.firebaseConfig;
    if(!cfg || !cfg.apiKey) throw new Error('Firebase config غير موجود');
    const [{getApps, initializeApp}, Au, Fs, St] = await Promise.all([
      import(CSH_FEATURE_FB + 'firebase-app.js'),
      import(CSH_FEATURE_FB + 'firebase-auth.js'),
      import(CSH_FEATURE_FB + 'firebase-firestore.js'),
      import(CSH_FEATURE_FB + 'firebase-storage.js')
    ]);
    const app = getApps().find(a => a.name === '[DEFAULT]') || initializeApp(cfg);
    const auth = Au.getAuth(app);
    if(!auth.currentUser && traineeMode) await Au.signInAnonymously(auth);
    if(!auth.currentUser) throw new Error('سجّل دخول الكابتن أولًا لمزامنة البيانات');
    api = { db: (window.cshDb?window.cshDb(Fs,app):Fs.getFirestore(app)), auth, storage: St.getStorage(app), storageRef: St.ref, uploadBytes: St.uploadBytes, getDownloadURL: St.getDownloadURL, deleteObject: St.deleteObject, ...Fs };
    return api;
  }

  function status(text, good){
    const el = document.getElementById('cshFeatureStatus');
    if(el){ el.textContent = text; el.className = 'csh-feature-status' + (good ? ' good' : ''); }
  }

  async function registerToken(){
    if(!window.CSHPush || !CSHPush.getToken()) return;
    try {
      const f = await firestore();
      const token = CSHPush.getToken();
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
      const id = Array.from(new Uint8Array(hash)).map(x => x.toString(16).padStart(2,'0')).join('').slice(0,40);
      const uid = f.auth.currentUser && f.auth.currentUser.uid;
      await f.setDoc(f.doc(f.db, 'pushTokens', `${uid || 'unknown'}_${id}`), {
        token, ownerUid: uid || null, role, traineeId: activeTid || null, updatedAt: Date.now(), platform: navigator.userAgent.slice(0,120)
      }, { merge: true });
      status('تمت مزامنة جهاز الإشعارات مع Firestore', true);
    } catch(e){
      status('التوكن محفوظ محليًا؛ Firestore يحتاج مراجعة Rules', false);
    }
  }

  function messages(){ return read(key('chat', activeTid), []); }
  function supplements(){ return read(key('supplements', activeTid), []); }
  const CHAT_TTL = 5 * 60 * 1000;
  function cleanupMap(){ return read('csh_chat_cleanup_v1', {}); }
  function saveCleanupMap(map){ write('csh_chat_cleanup_v1', map); }
  async function cleanupChat(tid){
    if(!tid)return;
    localStorage.removeItem(key('chat',tid));
    const map=cleanupMap();delete map[tid];saveCleanupMap(map);
    try{
      const f=await firestore();
      const snap=await f.getDocs(f.collection(f.db,'trainees',tid,'messages'));
      await Promise.all(snap.docs.map(async d=>{try{const data=d.data()||{};await f.deleteDoc(d.ref);if(f.deleteObject)await f.deleteObject(f.storageRef(f.storage,data.audioPath||('traineeAudio/'+tid+'/'+d.id+'.webm')))}catch(_){}}));
      status('اتحذفت رسائل الشات بعد 5 دقائق',true);
    }catch(_){ }
  }
  function scheduleChatCleanup(tid){
    if(!tid)return;
    const map=cleanupMap();map[tid]=Date.now()+CHAT_TTL;saveCleanupMap(map);
    setTimeout(()=>{const current=cleanupMap();if(current[tid]&&current[tid]<=Date.now())cleanupChat(tid)},CHAT_TTL+100);
  }
  function cancelChatCleanup(tid){if(!tid)return;const map=cleanupMap();if(map[tid]){delete map[tid];saveCleanupMap(map)}}
  function runChatCleanup(){
    const map=cleanupMap(),now=Date.now();Object.keys(map).forEach(tid=>{if(map[tid]<=now)cleanupChat(tid);else setTimeout(()=>{const current=cleanupMap();if(current[tid]&&current[tid]<=Date.now())cleanupChat(tid)},map[tid]-now+100)})
  }
  function renderMessages(){
    const box = document.getElementById('cshMessages'); if(!box) return;
    const rows = messages();
    box.innerHTML = rows.length ? rows.map((m,i) => `<div class="csh-msg ${m.from===role?'mine':''}"><b>${m.from==='coach'?'الكابتن':'المتدرب'}</b>${m.type==='audio'||m.audioUrl||m.audioData?`<span class="csh-audio-message"><span>رسالة صوتية</span><audio controls preload="metadata" src="${esc(m.audioUrl||m.audioData||'')}"></audio></span>`:`<span>${esc(m.text)}</span>`}<small>${new Date(m.createdAt).toLocaleString('ar-EG')} ${m.from===role?`<button type="button" class="csh-delete-msg" data-msg-del="${i}">مسح</button>`:''}</small></div>`).join('') : '<div class="csh-empty">مفيش رسائل لسه. ابدأ المحادثة.</div>';
    box.scrollTop = box.scrollHeight;
  }
  const dayKey = d => { d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
  const isDone = (x, d) => !!(x.log && x.log[dayKey(d)]);
  function suppStats(x){
    let week=0, streak=0, i=0; const now=new Date();
    for(i=0;i<7;i++){ const d=new Date(now); d.setDate(now.getDate()-i); if(isDone(x,d)) week++; }
    for(i=0;i<60;i++){ const d=new Date(now); d.setDate(now.getDate()-i); if(isDone(x,d)) streak++; else if(i>0) break; else continue; }
    return {week, pct:Math.round(week/7*100), streak};
  }
  function normalizeSupp(x){
    if(!x.log) x.log={};
    if(x.doneToday && x.lastDoneDate===dayKey()) x.log[dayKey()]=true;
    delete x.doneToday; delete x.lastDoneDate;
    const keep=Object.keys(x.log).sort().slice(-45); const o={}; keep.forEach(k=>o[k]=true); x.log=o;
    return x;
  }
  function suppRows(){ return supplements().map(normalizeSupp); }
  function renderSupplements(){
    const box = document.getElementById('cshSupplements'); if(!box) return;
    const rows = suppRows();
    box.innerHTML = rows.length ? rows.map((x,i) => { const st=suppStats(x), done=isDone(x); return `<div class="csh-supp"><div><b>${esc(x.name)}</b><small>${esc(x.dose||'بدون جرعة')}${x.time?' • '+esc(x.time):''}${x.remind?' • 🔔':''}</small><small>التزام الأسبوع: ${st.week}/7 (${st.pct}%)${st.streak>1?' • 🔥 '+st.streak+' أيام':''}</small></div>${traineeMode?`<button type="button" data-supp-done="${i}" class="csh-mini ${done?'done':''}">${done?'تم اليوم ✓':'سجّل اليوم'}</button><button type="button" data-supp-remind="${i}" class="csh-mini">${x.remind?'إيقاف التذكير':'🔔 ذكّرني'}</button>`:`<span class="csh-mini ${done?'done':''}">${done?'أخذه اليوم':'لسه اليوم'}</span>`}<button type="button" data-supp-del="${i}" class="csh-mini danger">حذف</button></div>`; }).join('') : '<div class="csh-empty">مفيش مكملات مضافة.</div>';
  }
  function saveSupps(rows){ write(key('supplements',activeTid),rows); renderSupplements(); syncSupplements(); }
  async function loadRemoteSupplements(){
    if(!activeTid) return;
    try{ const f=await firestore(); const snap=await f.getDoc(f.doc(f.db,'trainees',activeTid)); const r=snap.exists()&&snap.data().supplements; if(Array.isArray(r)){ const local=supplements(); const merged=r.map(rr=>{ const l=local.find(x=>x.name===rr.name&&x.createdAt===rr.createdAt); const log={...(rr.log||{}),...((l&&l.log)||{})}; return {...rr,...(l?{remind:l.remind}:{}),log}; }); write(key('supplements',activeTid),merged); renderSupplements(); } }catch(_){}
  }
  let lastReminderKey='';
  function checkSuppReminders(){
    if(!traineeMode||!activeTid||!('Notification' in window)||Notification.permission!=='granted') return;
    const now=new Date(), hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    suppRows().forEach(x=>{
      if(!x.remind||!/^\d{2}:\d{2}$/.test(x.time||'')||x.time!==hm||isDone(x)) return;
      const k=dayKey()+'_'+x.name+'_'+hm; if(k===lastReminderKey) return; lastReminderKey=k;
      const opts={body:'ميعاد '+x.name+(x.dose?' — '+x.dose:''),icon:'./icon-192.png',badge:'./icon-192.png',tag:'supp-'+x.name,data:{url:'./'}};
      if(navigator.serviceWorker) navigator.serviceWorker.ready.then(r=>r.showNotification('💊 تذكير المكمل',opts)).catch(()=>{}); else new Notification('💊 تذكير المكمل',opts);
    });
  }
  setInterval(checkSuppReminders,30000);
  async function syncMessage(message){
    if(!activeTid) return;
    try { const f=await firestore(); const remote={...message}; delete remote.audioData; await f.addDoc(f.collection(f.db,'trainees',activeTid,'messages'), remote); status('تمت مزامنة الرسالة مع Firestore', true); } catch(_){ status('الرسالة محفوظة محليًا وستحتاج Rules للمزامنة', false); }
  }
  async function sendMessage(text){
    text = String(text||'').trim(); if(!text) return;
    if(!traineeMode && !activeTid){ status('اختار متدرب من القائمة الأول',false); return; }
    const m={text,from:role,createdAt:Date.now(),id:crypto.randomUUID ? crypto.randomUUID() : String(Date.now())};
    const rows=messages(); rows.push(m); write(key('chat',activeTid),rows); renderMessages(); await syncMessage(m);
  }
  function audioDataUrl(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})}
  async function sendAudio(blob,duration){
    if(!activeTid)return;
    const id=crypto.randomUUID?crypto.randomUUID():String(Date.now()), audioPath='traineeAudio/'+activeTid+'/'+id+'.webm', base={type:'audio',from:role,createdAt:Date.now(),id,duration:Math.round(duration),audioPath};
    let url='',local='';
    try{const f=await firestore();const path=f.storageRef(f.storage,audioPath);await f.uploadBytes(path,blob,{contentType:blob.type||'audio/webm'});url=await f.getDownloadURL(path)}catch(_){try{local=await audioDataUrl(blob)}catch(e){}}
    if(!url&&!local){status('تعذر حفظ الرسالة الصوتية',false);return}
    const m={...base,...(url?{audioUrl:url}:{audioData:local})};const rows=messages();rows.push(m);write(key('chat',activeTid),rows);renderMessages();
    if(url)await syncMessage(m);else status('اتحفظت صوتيًا على الجهاز؛ الرفع السحابي يحتاج Storage Rules',false);
  }
  async function deleteMessage(index){
    const rows=messages(), message=rows[index]; if(!message) return;
    if(!confirm('تمسح الرسالة؟')) return;
    rows.splice(index,1); write(key('chat',activeTid),rows); renderMessages();
    if(activeTid && message.id){
      try { const f=await firestore(); await f.deleteDoc(f.doc(f.db,'trainees',activeTid,'messages',message.id)); status('تم حذف الرسالة من Firestore',true); }
      catch(_) { status('تم حذفها محليًا؛ تعذر حذف النسخة السحابية',false); }
    }
  }
  async function syncSupplements(){
    if(!activeTid) return;
    try { const f=await firestore(); await f.setDoc(f.doc(f.db,'trainees',activeTid),{supplements:suppRows(),supplementsUpdatedAt:Date.now()},{merge:true}); status('تمت مزامنة المكملات مع Firestore', true); } catch(_){ status('المكملات محفوظة محليًا وستتزامن بعد ضبط Rules', false); }
  }
  function addSupplement(){
    const name=prompt('اسم المكمل؟'); if(!name||!name.trim()) return;
    const dose=prompt('الجرعة أو الوصف؟','حسب توجيه الكابتن') || '';
    let time=(prompt('الموعد بصيغة 24 ساعة مثل 21:30 (اختياري)؟','')||'').trim();
    const m=time.match(/^(\d{1,2})[:.](\d{2})$/); time=m&&+m[1]<24&&+m[2]<60?String(+m[1]).padStart(2,'0')+':'+m[2]:'';
    const rows=suppRows(); rows.push({name:name.trim(),dose,time,remind:false,log:{},createdAt:Date.now()}); saveSupps(rows);
  }
  async function toggleRemind(i){
    const rows=suppRows(), x=rows[i]; if(!x) return;
    if(!x.time){ status('حدد موعد للمكمل الأول (مثلًا 21:30) عشان التذكير يشتغل',false); return; }
    if(!x.remind){
      if(!('Notification' in window)){ status('المتصفح لا يدعم الإشعارات',false); return; }
      const perm=Notification.permission==='granted'?'granted':await Notification.requestPermission();
      if(perm!=='granted'){ status('لازم تسمح بالإشعارات عشان التذكير يشتغل',false); return; }
    }
    x.remind=!x.remind; saveSupps(rows); status(x.remind?'التذكير متفعّل — بيشتغل والتطبيق مفتوح أو في الخلفية':'تم إيقاف التذكير',x.remind);
  }
  function coachTrainees(){
    const clients=read('csh_clients_v1',[]), links=read('csh_online_links_v1',{});
    return clients.map(c=>({name:c.name||'متدرب بدون اسم',tid:links[c.id]&&links[c.id].tid||''}));
  }
  function coachSelector(){
    const rows=coachTrainees();
    return rows.length ? '<label class="csh-tid-label">اختار المتدرب<select id="cshTraineeSelect"><option value="">اختار اسم المتدرب…</option>'+rows.map(x=>'<option value="'+esc(x.tid)+'" data-has-link="'+(x.tid?'1':'0')+'"'+(x.tid===activeTid?' selected':'')+(x.tid?'':' disabled')+'>'+esc(x.name)+(x.tid?'':' — مش مربوط أونلاين')+'</option>').join('')+'</select></label><small class="csh-picker-hint">اختار الاسم من القائمة. المتدرب غير المرتبط أونلاين يحتاج ربطه أولًا من قسم «المتدربين أونلاين».</small>' : '<div class="csh-empty">مفيش متدربين مضافين لسه.</div>';
  }
  function selectedTraineeName(){return coachTrainees().find(x=>x.tid===activeTid)?.name||'المتدرب'}
  function open(){
    cancelChatCleanup(activeTid);
    const old=document.getElementById('cshFeaturesModal'); if(old){old.hidden=false;return;}
    const modal=document.createElement('div'); modal.id='cshFeaturesModal'; modal.innerHTML=`<div class="csh-feature-backdrop" data-close-feature></div><section class="csh-feature-panel" role="dialog" aria-modal="true" aria-labelledby="cshFeatureTitle"><button class="csh-feature-close" type="button" data-close-feature>×</button><h2 id="cshFeatureTitle">${traineeMode?'تواصلك مع الكابتن':'شات '+esc(selectedTraineeName())}</h2>${traineeMode?'':'<div class="csh-trainee-picker">'+coachSelector()+'</div>'}<div class="csh-feature-tabs"><button class="active" data-ftab="chat">💬 الشات</button><button data-ftab="supp">💊 المكملات</button></div><div id="cshFeatureStatus" class="csh-feature-status">${traineeMode?'محليًا الآن — Firestore اختياري':'اختار متدرب من القائمة عشان تبدأ'}</div><div id="cshFeatureChat"><div id="cshMessages" class="csh-messages"></div><div id="cshDraftPreview" class="csh-chat-preview" aria-live="polite"><span>المعاينة هتظهر هنا أثناء الكتابة</span></div><form id="cshChatForm" class="csh-chat-form"><textarea id="cshChatInput" dir="rtl" rows="3" maxlength="600" placeholder="اكتب رسالتك هنا…" autocomplete="off" spellcheck="true"></textarea><button id="cshRecordAudio" class="csh-audio-btn" type="button" title="تسجيل رسالة صوتية">🎙 تسجيل</button><button class="btn primary" type="submit">إرسال</button></form></div><div id="cshFeatureSupp" hidden><div id="cshSupplements"></div><button type="button" class="btn primary" id="cshAddSupp">＋ إضافة مكمل</button></div></section>`;
    document.body.appendChild(modal); renderMessages(); renderSupplements();
    const picker=modal.querySelector('#cshTraineeSelect');
    if(picker) picker.addEventListener('change',()=>{
      const option=picker.options[picker.selectedIndex];
      activeTid=picker.value.trim();
      if(activeTid) localStorage.setItem('csh_active_trainee',activeTid);
      renderMessages(); renderSupplements(); loadRemoteSupplements();
      const title=modal.querySelector('#cshFeatureTitle'); if(title&&!traineeMode) title.textContent='شات '+selectedTraineeName();
      status(activeTid?'تم اختيار المتدرب — تقدر تستقبل وتبعت رسائل دلوقتي':'اختار متدرب من القائمة',!!activeTid);
      if(activeTid) listenRemote();
    });
    modal.addEventListener('click', e=>{
      if(e.target.closest('[data-close-feature]')){modal.hidden=true;scheduleChatCleanup(activeTid)}
      const tab=e.target.closest('[data-ftab]'); if(tab){modal.querySelectorAll('[data-ftab]').forEach(x=>x.classList.toggle('active',x===tab)); document.getElementById('cshFeatureChat').hidden=tab.dataset.ftab!=='chat'; document.getElementById('cshFeatureSupp').hidden=tab.dataset.ftab!=='supp';}
      const done=e.target.closest('[data-supp-done]'); if(done){const rows=suppRows();const x=rows[Number(done.dataset.suppDone)];if(x){const k=dayKey();if(x.log[k])delete x.log[k];else x.log[k]=true;saveSupps(rows);}}
      const rem=e.target.closest('[data-supp-remind]'); if(rem){toggleRemind(Number(rem.dataset.suppRemind));}
      const del=e.target.closest('[data-supp-del]'); if(del){if(confirm('تمسح المكمل؟')){const rows=suppRows();rows.splice(Number(del.dataset.suppDel),1);saveSupps(rows);}}
      const msgDel=e.target.closest('[data-msg-del]'); if(msgDel){deleteMessage(Number(msgDel.dataset.msgDel));}
      if(e.target.id==='cshAddSupp')addSupplement();
    });
    const chatInput=modal.querySelector('#cshChatInput');
    const draftPreview=modal.querySelector('#cshDraftPreview');
    chatInput.addEventListener('input',()=>{const value=chatInput.value;draftPreview.innerHTML=value?esc(value):'<span>المعاينة هتظهر هنا أثناء الكتابة</span>';});
    modal.querySelector('#cshChatForm').addEventListener('submit',e=>{e.preventDefault();const input=modal.querySelector('#cshChatInput');sendMessage(input.value);input.value='';draftPreview.innerHTML='<span>المعاينة هتظهر هنا أثناء الكتابة</span>';input.focus();});
    let recorder=null,audioChunks=[],audioStarted=0;
    const audioBtn=modal.querySelector('#cshRecordAudio');
    audioBtn.addEventListener('click',async()=>{
      if(recorder&&recorder.state==='recording'){recorder.stop();audioBtn.textContent='جاري الحفظ…';audioBtn.disabled=true;return}
      if(!activeTid){status('اختار متدرب الأول قبل التسجيل',false);return}
      if(!navigator.mediaDevices||!window.MediaRecorder){status('المتصفح لا يدعم تسجيل الصوت',false);return}
      try{
        const stream=await navigator.mediaDevices.getUserMedia({audio:true});
        const mime=MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
        audioChunks=[];audioStarted=Date.now();recorder=new MediaRecorder(stream,{mimeType:mime});
        recorder.ondataavailable=e=>{if(e.data&&e.data.size)audioChunks.push(e.data)};
        recorder.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(audioChunks,{type:mime});const duration=(Date.now()-audioStarted)/1000;recorder=null;audioBtn.disabled=false;audioBtn.classList.remove('recording');audioBtn.textContent='🎙 تسجيل';await sendAudio(blob,duration)};
        recorder.start();audioBtn.textContent='⏹ إيقاف التسجيل';audioBtn.classList.add('recording');status('جاري تسجيل الرسالة الصوتية… اضغط إيقاف عند الانتهاء',true);
      }catch(_){status('اسمح للمتصفح باستخدام الميكروفون عشان تسجل رسالة صوتية',false)}
    });
    if(activeTid){ listenRemote(); loadRemoteSupplements(); }
  }
  async function listenRemote(){
    if(!activeTid) return;
    try { const f=await firestore(); if(unsub)unsub(); const q=f.query(f.collection(f.db,'trainees',activeTid,'messages'),f.orderBy('createdAt','asc'),f.limit(100)); unsub=f.onSnapshot(q,snap=>{const remote=snap.docs.map(d=>({id:d.id,...d.data()}));if(remote.length){write(key('chat',activeTid),remote);renderMessages();status('الشات متصل بـ Firestore',true);}}); } catch(_){ status('الشات المحلي يعمل؛ تعذر الاتصال بـ Firestore',false); }
  }
  function install(){
    if(document.getElementById('cshFeaturesBtn'))return;
    const style=document.createElement('style'); style.textContent='.csh-feature-launch{position:fixed;left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 134px);z-index:9988;border:1px solid #765b2b;background:#e2b04e;color:#1a1405;border-radius:99px;padding:10px 14px;font:700 13px Cairo,system-ui;box-shadow:0 6px 20px #0008}.csh-feature-launch:hover{filter:brightness(1.08)}#cshFeaturesModal{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:16px}#cshFeaturesModal[hidden]{display:none}.csh-feature-backdrop{position:absolute;inset:0;background:#000b}.csh-feature-panel{position:relative;width:min(100%,560px);max-height:min(760px,92vh);overflow:auto;background:#111a28;color:#f4f6fb;border:1px solid #344c70;border-radius:22px;padding:20px;direction:rtl}.csh-feature-panel h2{margin:0 0 12px;color:#f0cc87}.csh-trainee-picker{padding:10px 0 2px}.csh-tid-label{display:grid;gap:5px;font-size:12px;color:#aebbd0}.csh-tid-label select{width:100%;background:#0b111a;border:1px solid #304666;color:#fff;border-radius:12px;padding:10px;direction:rtl}.csh-tid-label option:disabled{color:#8290a3}.csh-picker-hint{display:block;color:#92a4bc;font-size:10px;margin-top:6px}.csh-feature-close{position:absolute;left:13px;top:10px;border:0;background:none;color:#d7ad62;font-size:28px}.csh-id-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:8px 10px;margin-bottom:10px;border:1px dashed #50698d;border-radius:12px;font-size:11px;color:#aebbd0}.csh-id-row code{direction:ltr;unicode-bidi:isolate;direction:rtl;color:#f0cc87;word-break:break-all}.csh-feature-tabs{display:flex;gap:8px;margin:14px 0}.csh-feature-tabs button{flex:1;padding:10px;border:1px solid #334b70;border-radius:12px;background:#0b111a;color:#cbd5e4}.csh-feature-tabs button.active{background:#d7ad62;color:#17130c;font-weight:800}.csh-feature-status{font-size:11px;color:#9eb0c9;margin:8px 0}.csh-feature-status.good{color:#77dca8}.csh-messages{display:grid;gap:8px;min-height:180px;max-height:360px;overflow:auto;padding:4px}.csh-chat-preview{min-height:42px;margin-top:8px;padding:10px 12px;border:1px dashed #50698d;border-radius:12px;background:#0b111a;color:#f0cc87;direction:rtl;unicode-bidi:isolate;text-align:right;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;line-height:1.8}.csh-chat-preview span{color:#8290a3;font-size:11px}.csh-msg{display:grid;gap:2px;max-width:84%;padding:9px 11px;border:1px solid #304666;border-radius:14px;background:#172437;justify-self:start;direction:rtl;text-align:right}.csh-msg.mine{justify-self:end;background:#3b2e16;border-color:#876a32}.csh-msg b{font-size:11px;color:#f0cc87}.csh-msg span{font-size:13px;white-space:pre-wrap;word-break:normal;overflow-wrap:anywhere;letter-spacing:normal;word-spacing:normal;unicode-bidi:isolate;direction:rtl}.csh-msg small{font-size:10px;color:#92a4bc}.csh-delete-msg{border:0;background:none;color:#ffb2b2;font:inherit;font-size:10px;cursor:pointer}.csh-empty{text-align:center;color:#91a0b5;padding:35px 10px}.csh-chat-form{display:flex;gap:8px;margin-top:10px}.csh-chat-form input,.csh-tid-label input{flex:1;min-width:0;background:#0b111a;border:1px solid #304666;color:#fff;border-radius:12px;padding:10px;direction:rtl;text-align:right;letter-spacing:normal;word-spacing:normal}.csh-tid-label{display:grid;gap:5px;font-size:12px;color:#aebbd0}.csh-tid-label+.csh-mini{margin-top:7px}.csh-supp{display:flex;align-items:center;gap:7px;margin:8px 0;padding:10px;border:1px solid #304666;background:#172437;border-radius:13px}.csh-supp>div{flex:1;min-width:0}.csh-supp b,.csh-supp small{display:block}.csh-supp small{font-size:11px;color:#9eb0c9}.csh-mini{border:1px solid #50698d;background:#172437;color:#e6edf7;border-radius:9px;padding:7px 9px;font:inherit;font-size:11px}.csh-mini.done{background:#1c5b43;border-color:#5fc995}.csh-mini.danger{color:#ffb2b2}.csh-feature-panel .btn{margin-top:12px;width:100%}@media(max-width:560px){.csh-feature-launch{left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 130px);font-size:12px}}html[data-theme=light] .csh-feature-panel{background:#f7ead8;color:#3b2108;border-color:#c9a878}html[data-theme=light] .csh-msg{background:#f0dfc5;border-color:#c9a878};#cshFeaturesModal .csh-feature-panel{background:#fff;color:#172033;border:1px solid #c8d2df;box-shadow:0 18px 50px #0004}#cshFeaturesModal .csh-feature-panel h2{color:#8a5b12}#cshFeaturesModal .csh-feature-status{color:#5c6b7d}#cshFeaturesModal .csh-feature-tabs button{background:#f1f4f8;color:#25344a;border-color:#c7d2df}#cshFeaturesModal .csh-feature-tabs button.active{background:#e2b04e;color:#17130c;border-color:#c99535}#cshFeaturesModal .csh-messages{background:#f7f9fc;border:1px solid #d5dee9;border-radius:12px}#cshFeaturesModal .csh-msg{background:#fff;color:#172033;border-color:#cbd6e3}#cshFeaturesModal .csh-msg.mine{background:#fff4d8;border-color:#d9b45f}#cshFeaturesModal .csh-msg b{color:#8a5b12}#cshFeaturesModal .csh-msg small{color:#67778b}#cshFeaturesModal .csh-chat-preview{background:#fff;border:1px solid #b9c8d8;color:#172033;direction:rtl;unicode-bidi:plaintext;text-align:right}#cshFeaturesModal .csh-chat-preview span{color:#718096}#cshFeaturesModal .csh-chat-form{display:flex;gap:9px;align-items:stretch}#cshFeaturesModal #cshChatInput{display:block;flex:1;min-height:78px;resize:vertical;background:#fff!important;color:#172033!important;border:2px solid #9eb1c5!important;border-radius:12px;padding:12px 13px;font:16px/1.8 Cairo,system-ui,sans-serif;direction:rtl!important;unicode-bidi:plaintext!important;text-align:right!important;writing-mode:horizontal-tb!important;letter-spacing:normal!important;word-spacing:normal!important;outline:none}#cshFeaturesModal #cshChatInput:focus{border-color:#c18c2e!important;box-shadow:0 0 0 3px #e2b04e44}#cshFeaturesModal #cshChatInput::placeholder{color:#7a8796;opacity:1}#cshFeaturesModal .csh-chat-form .btn{align-self:stretch;width:auto;margin-top:0;padding:10px 18px};#cshFeaturesModal .csh-audio-btn{align-self:stretch;border:2px solid #9eb1c5;border-radius:12px;background:#f1f4f8;color:#25344a;font:700 12px Cairo,system-ui,sans-serif;padding:8px 12px;white-space:nowrap;cursor:pointer}#cshFeaturesModal .csh-audio-btn:hover{border-color:#c18c2e;background:#fff7e6}#cshFeaturesModal .csh-audio-btn.recording{background:#ffe0e0;border-color:#d95757;color:#9b2020}#cshFeaturesModal .csh-audio-message{display:grid;gap:5px}#cshFeaturesModal .csh-audio-message audio{width:min(280px,100%);height:38px}html:not([data-theme=light]) #cshFeaturesModal .csh-audio-btn{background:#182438;color:#e6edf7;border-color:#526987}html:not([data-theme=light]) #cshFeaturesModal .csh-audio-btn:hover{background:#243650;border-color:#d7ad62}'; document.head.appendChild(style);
    const b=document.createElement('button');b.id='cshFeaturesBtn';b.className='csh-feature-launch';b.type='button';b.textContent=traineeMode?'💬 الشات والمكملات':'💬 متابعة المتدربين';b.addEventListener('click',open);document.body.appendChild(b);
    window.addEventListener('csh:push-ready',registerToken); if(window.CSHPush&&CSHPush.getToken())registerToken();
  }
  window.CSHFeatures={open,sendMessage,registerToken};
  runChatCleanup();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
