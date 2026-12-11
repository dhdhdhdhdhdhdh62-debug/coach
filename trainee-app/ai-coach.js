/* Coach Shshtawy AI layer: trainee requests/meal estimates + coach review and weekly signals. */
(() => {
  'use strict';
  const trainee = /\/trainee-app(?:\/|$)/i.test(location.pathname);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const css = `
    #cshAiFab{position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:9997;border:1px solid var(--gold,#e2b04e);background:var(--gold,#e2b04e);color:#1b1508;border-radius:999px;padding:11px 15px;font:800 13px Cairo,system-ui;box-shadow:0 6px 20px #0007;cursor:pointer}
    #cshAiModal{position:fixed;inset:0;z-index:99999;background:#000b;display:none;align-items:flex-end;justify-content:center;padding:10px;font:14px/1.7 Cairo,system-ui;direction:rtl;color:var(--txt,#eef2f8)}
    #cshAiModal.open{display:flex}#cshAiSheet{width:min(100%,620px);max-height:88vh;overflow:auto;background:var(--panel,#0d1626);border:1px solid var(--gold,#e2b04e);border-radius:20px;padding:14px;box-shadow:0 16px 48px #000b}
    #cshAiSheet h2{margin:0;color:var(--gold2,#f0c97a);font-size:18px}#cshAiSheet h3{margin:12px 0 6px;color:var(--gold2,#f0c97a);font-size:15px}
    #cshAiSheet p{margin:6px 0}#cshAiSheet .ai-muted{color:var(--mut,var(--muted,#93a1b8));font-size:12px}#cshAiSheet .ai-card{background:var(--panel2,#111d33);border:1px solid var(--line,#22304a);border-radius:14px;padding:10px;margin:8px 0}
    #cshAiSheet input,#cshAiSheet textarea{width:100%;box-sizing:border-box;background:var(--panel,#0d1626);border:1px solid var(--line,#22304a);color:var(--txt,#eef2f8);border-radius:10px;padding:10px;font:inherit}#cshAiSheet textarea{min-height:90px;resize:vertical}
    #cshAiSheet button{border:1px solid var(--gold,#e2b04e);background:var(--gold,#e2b04e);color:#1b1508;border-radius:10px;padding:8px 11px;font:700 13px Cairo,system-ui;cursor:pointer;margin:4px 2px}#cshAiSheet button.secondary{background:var(--panel2,#111d33);color:var(--txt,#eef2f8);border-color:var(--line,#22304a)}#cshAiSheet button.danger{background:var(--panel2,#111d33);color:var(--txt,#eef2f8);border-color:var(--line,#22304a)}
    #cshAiSheet button:disabled{opacity:.5}#cshAiSheet .ai-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#cshAiSheet .ai-row>*{flex:1}#cshAiSheet .ai-close{float:left;background:var(--panel2,#111d33);color:var(--txt,#eef2f8);border-color:var(--line,#22304a)}#cshAiSheet .ai-chip{display:inline-block;border:1px solid var(--line,#22304a);border-radius:99px;padding:1px 8px;font-size:11px;color:var(--txt,#eef2f8)}#cshAiSheet .ai-ok{color:var(--ok,var(--green,#7fe0a8))}#cshAiSheet .ai-warn{color:var(--gold2,#f0c97a)}#cshAiSheet .ai-bad{color:var(--bad,var(--red,#ff8a8a))}#cshAiSheet .ai-actions{display:flex;gap:6px;flex-wrap:wrap}#cshAiSheet .ai-actions button{flex:1}
    #cshAiSheet .ai-line{border-top:1px solid var(--line,#22304a);padding:8px 0}#cshAiSheet .ai-line:first-child{border-top:0}#cshAiSheet .ai-summary{font-size:13px;line-height:1.8}#cshAiSheet .ai-cal{font-weight:800;color:var(--gold2,#f0c97a)}
    #cshAiFab.docked,#cshLinksBtn{position:static!important;width:36px!important;height:36px!important;min-width:36px!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid #9b762e!important;background:#e2b04e!important;font-size:18px!important;line-height:1!important;display:inline-grid!important;place-items:center;flex:0 0 36px;box-shadow:none;cursor:pointer}
    @media(prefers-reduced-motion:reduce){#cshAiSheet *{scroll-behavior:auto!important}}
  `;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  if(trainee){const p=document.createElement('style');p.textContent=`html body #sync{position:static!important;max-width:100%!important;margin:6px 0 0!important}
html body header .hrow{flex-wrap:wrap;row-gap:8px}
html body header .hmain{flex:1 1 55%;min-width:0}
html body header #hello{font-size:20px;line-height:1.35;overflow-wrap:anywhere}
html body header #progName{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-size:12.5px}
html body header .logo{width:46px;height:46px}`;document.head.appendChild(p);}
  document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('[data-chip]');if(!c)return;const q=document.getElementById('cshAiQuestion');if(!q)return;q.value=c.dataset.chip;if(c.dataset.chip==='نظام')document.getElementById('cshAiAsk').click();else q.focus();});
  const P={'🤖':'<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 16h6"/>','🔗':'<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>','🔊':'<path d="M4 10v4h4l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M19 7a8 8 0 0 1 0 10"/>','🔇':'<path d="M4 10v4h4l5 4V6l-5 4zM16 10l5 5M21 10l-5 5"/>','🛡':'<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>','💬':'<path d="M4 5h16v11H9l-5 4z"/>'};
  const paint=d=>d.querySelectorAll('button').forEach(b=>b.childNodes.forEach(n=>{if(n.nodeType!==3)return;const k=n.textContent.replace(/\uFE0F/g,'').trim();if(!P[k])return;const t=document.createElement('span');t.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#17130c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;t.style.display='inline-flex';n.replaceWith(t);}));
  const watch=(n=0)=>{const d=document.getElementById('cshTopActions');if(d){paint(d);new MutationObserver(()=>paint(d)).observe(d,{childList:true,subtree:true,characterData:true});}else if(n<40)setTimeout(()=>watch(n+1),250);};setTimeout(watch,0);
  const modal = document.createElement('div'); modal.id = 'cshAiModal'; modal.innerHTML = '<section id="cshAiSheet" role="dialog" aria-modal="true" aria-label="مساعد الذكاء الاصطناعي"></section>'; document.body.appendChild(modal);
  const sheet = modal.querySelector('#cshAiSheet');
  const open = html => { sheet.innerHTML = html; modal.classList.add('open'); document.body.style.overflow='hidden'; };
  const close = () => { modal.classList.remove('open'); document.body.style.overflow=''; };
  modal.addEventListener('click',e=>{if(e.target===modal)close()});
  const head = title => `<button class="ai-close" data-ai-close>إغلاق</button><h2>${esc(title)}</h2>`;
  const notify = message => { if (typeof window.toast === 'function') window.toast(message); else alert(message); };
  const dayKey = () => new Date().toISOString().slice(0,10);
  const endpoint = () => String(window.CSH_AI_URL || '').trim();
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let fs=null, auth=null, db=null, apiReady=false, traineeId='';
  let openTraineeHandler=null, openCoachHandler=null;
  async function firebase(){
    if(apiReady)return {fs,auth,db};
    const [appM,authM,fsM]=await Promise.all([import(FB+'firebase-app.js'),import(FB+'firebase-auth.js'),import(FB+'firebase-firestore.js')]);
    const cfg=window.FIREBASE_CONFIG||window.firebaseConfig;
    if(!cfg||!cfg.apiKey)throw new Error('إعداد Firebase غير موجود');
    const app=appM.getApps().find(a=>a.options.projectId===cfg.projectId)||appM.initializeApp(cfg);
    fs=fsM;auth=authM.getAuth(app);db=(window.cshDb?window.cshDb(fsM,app):fsM.getFirestore(app));apiReady=true;return {fs,auth,db};
  }
  async function readyUser(coachMode=false){
    await firebase();
    if(auth.currentUser){if(coachMode&&(auth.currentUser.isAnonymous||String(auth.currentUser.email||'').toLowerCase()!=='taiso0n21o@gmail.com'))throw new Error('افتح لوحة الكابتن بالحساب المعتمد وسجّل دخولك أولًا');return auth.currentUser;}
    return await new Promise((resolve,reject)=>{
      let done=false;const timer=setTimeout(()=>{if(!done){done=true;unsub();reject(new Error('انتهت مهلة تسجيل الدخول؛ افتح التطبيق والإنترنت متاح.'))}},15000);
      const unsub=auth.onAuthStateChanged(u=>{if(done)return;if(u){done=true;clearTimeout(timer);unsub();if(coachMode&&(u.isAnonymous||String(u.email||'').toLowerCase()!=='taiso0n21o@gmail.com'))reject(new Error('سجّل دخول الكابتن بالحساب المعتمد أولًا'));else resolve(u);}},e=>{if(!done){done=true;clearTimeout(timer);unsub();reject(e)}});
    });
  }
  async function callAI(payload,user){
    const url=endpoint(); if(!url)throw new Error('خدمة الذكاء الاصطناعي غير مضبوطة بعد.');
    const token=await user.getIdToken();
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(payload),signal:AbortSignal.timeout(55000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||`تعذر تشغيل الذكاء الاصطناعي (${response.status})`);
    return data;
  }
  window.cshAiGetToken=async()=>{const u=await readyUser();return u.getIdToken();};
  window.cshAiTraineeId=()=>trainee?tidValue():'';
  async function contextFor(tid){
    await firebase();
    const {doc,getDoc,collection,getDocs,query,orderBy,limit}=fs;
    const snap=await getDoc(doc(db,'trainees',tid)); const traineeData=snap.exists()?snap.data():{};
    const logsSnap=await getDocs(query(collection(db,'trainees',tid,'logs'),orderBy('createdAt','desc'),limit(12)));
    const recent=logsSnap.docs.map(d=>{const x=d.data();return {kind:x.kind,date:x.date,exercise:x.exercise||x.name||'',weight:x.weight,reps:x.reps,sets:x.sets,goal:x.goal,pain:x.pain,water:x.water,sleep:x.sleep,food:x.food}});
    const p=traineeData.program||{};
    const program={name:p.name||'',days:Array.isArray(p.days)?p.days.slice(0,8).map(day=>({name:day.name||day.title||'',exercises:Array.isArray(day.items)?day.items.slice(0,12).map(it=>({name:it.name||it.exercise||'',sets:it.sets,reps:it.reps})):[]})):[],goal:traineeData.goal||{}};
    return {name:traineeData.name||'',goal:program.goal,program,recent};
  }
  const tidValue=()=>{const h=(location.hash||'').slice(1).trim();if(/^[a-z0-9]{16,40}$/.test(h))return h;try{const s=localStorage.getItem('csh_trainee_app_tid')||localStorage.getItem('csh_tid')||'';return /^[a-z0-9]{16,40}$/.test(s)?s:''}catch(_){return ''}};
  function launcher(text){const b=document.createElement('button');b.id='cshAiFab';b.type='button';b.textContent='🤖';b.title=text;b.setAttribute('aria-label',text);b.addEventListener('click',()=>{const fn=trainee?openTraineeHandler:openCoachHandler;if(typeof fn==='function')fn();});document.body.appendChild(b);
    const dockIt=(n=0)=>{const d=document.getElementById('cshTopActions');if(d){b.classList.add('docked');d.appendChild(b);
      if(!trainee&&!document.getElementById('cshLinksBtn')){const l=document.createElement('button');l.id='cshLinksBtn';l.type='button';l.textContent='🔗';l.title='تفعيل روابط المتدربين';l.setAttribute('aria-label',l.title);l.onclick=()=>{location.href='approve-device.html';};d.appendChild(l);const h=document.createElement('style');h.textContent='button[onclick*="approve-device"]{display:none!important}';document.head.appendChild(h);}}else if(n<40)setTimeout(()=>dockIt(n+1),250);};dockIt();}
  if(trainee){
    traineeId=tidValue(); if(!traineeId)return;
    launcher('اسأل الكابتن الذكي');
    let user=null,unsubRequests=null,requests=[];
    const pendingDraft={};
    function renderTrainee(){
      const active=sheet.dataset.view==='assistant'; if(!modal.classList.contains('open')||!active)return;
      sheet.innerHTML=head('مساعدك الذكي')+`<p class="ai-muted">اسأل عن تمرين أو أكلة أو نظام. الرد من ملفات التطبيق.</p><div class="ai-card"><h3>اسأل عن التدريب أو التغذية</h3><div class="ai-row"><button type="button" data-chip="بديل ">بديل تمرين</button><button type="button" data-chip="تمارين ">تمارين عضلة</button><button type="button" data-chip="100 جرام ">سعرات أكلة</button><button type="button" data-chip="نظام">الأنظمة الجاهزة</button></div><textarea id="cshAiQuestion" maxlength="800" placeholder="مثال: فاتني تمرين امبارح، أعمل إيه؟"></textarea><div class="ai-actions"><button id="cshAiAsk">اسأل</button></div><div id="cshAiDraft"></div></div><div class="ai-card"><h3>طلباتي وردود الكابتن</h3><div id="cshAiRequests">تحميل…</div></div>`;
      sheet.dataset.view='assistant';
      sheet.querySelector('[data-ai-close]').onclick=close;
      sheet.querySelector('#cshAiAsk').onclick=askQuestion;
      drawRequests();
    }
    function openTrainee(){sheet.dataset.view='assistant';modal.classList.add('open');document.body.style.overflow='hidden';renderTrainee();}
    openTraineeHandler=openTrainee;
/*LOCAL-START*/
    const norm=t=>String(t||'').toLowerCase().replace(/[\u064B-\u0652ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^a-z0-9ء-ي]+/g,' ').trim();
    const words=t=>norm(t).split(' ').map(w=>w.replace(/^(وال|بال|ال)(?=..)/,'')).filter(Boolean);
    const ALIAS={'بنش':'bench press','سكوات':'squat','ديدليفت':'deadlift','عقله':'pull up','متوازي':'dip','لانجز':'lunge','رفرفه':'raise','تفتيح':'fly','سحب':'pulldown row','بلانك':'plank'};
    const MUSCLE={'صدر':'Chest','ظهر':'Back','كتف':'Shoulders','اكتاف':'Shoulders','باي':'Biceps','تراي':'Triceps','ساعد':'Forearms','بطن':'Abs','رجل':'Quadriceps','فخذ':'Quadriceps','خلفي':'Hamstrings','ارداف':'Glutes','جلوتس':'Glutes','سمانه':'Calves','رقبه':'Neck'};
    function localAnswer(q,foods,exercises,plans){
      const w=words(q),text=' '+w.join(' ')+' ';
      if(w.some(x=>/^(الم|وجع|بيوجعني|واجعني|اصابه|مصاب|دوخه|تعبان)/.test(x)))return 'لو فيه ألم أو إصابة أو دوخة، وقف التمرين وابعت للكابتن. ولو الأعراض شديدة أو مستمرة اكشف عند دكتور.';
      const plan=plans.find(p=>w.includes(String(p.kcal)));
      if(plan||/ (نظام|دايت|خطه) /.test(text)){
        if(!plan)return 'الأنظمة الموجودة: '+plans.map(p=>p.kcal).join(' / ')+' سعر. اكتب مثلًا: نظام 2000';
        return `${plan.name} (${plan.goal})\nبروتين ${plan.target.protein} جم، كارب ${plan.target.carbs} جم، دهون ${plan.target.fat} جم\n`+plan.meals.map(m=>`\n${m.name}: `+m.items.map(i=>`${i.n} ${i.q} ${i.u}`).join('، ')).join('')+'\n\nده نظام عام، والمعتمد هو اللي الكابتن يحدده لك.';
      }
      const alt=w.includes('بديل')||w.includes('بدايل');
      const found=foods.map(f=>{const n=words(f.name);return {f,score:n.filter(x=>w.includes(x)).length,first:w.includes(n[0]),len:n.length}}).filter(x=>x.first).sort((a,b)=>b.score-a.score||a.len-b.len).filter((x,i,a)=>x.score===a[0].score).slice(0,3);
      if(found.length&&!alt){
        const m=norm(q).match(/(\d+)\s*(جرام|جم|غرام)/),g=m?+m[1]:100,r=v=>Math.round(v*g/10)/10;
        return found.map(({f})=>`${f.name} (${g} جم): ${r(f.kcal)} سعر، بروتين ${r(f.p)}، كارب ${r(f.c)}، دهون ${r(f.f)}`).join('\n')+'\n(قيم تقريبية)';
      }
      const muscle=w.map(x=>MUSCLE[x]).find(Boolean);
      const STOP=['بديل','بدايل','تمرين','تمارين','ازاي','العب','اعمل','طريقه','شرح','في','من','علي','عايز','عاوز'];
      const t=w.filter(x=>!STOP.includes(x)).flatMap(x=>[x,...(ALIAS[x]||'').split(' ')]).filter(Boolean);
      const best=exercises.map(x=>{let score=0,ratio=0;[x.eg,x.alias,x.en].forEach(name=>{const n=words(name),hit=n.filter(k=>t.includes(k)).length;if(hit>score||(hit===score&&hit/n.length>ratio)){score=hit;ratio=hit/n.length}});return {x,score,ratio}}).filter(a=>a.score).sort((a,b)=>b.score-a.score||b.ratio-a.ratio)[0];
      if(muscle&&(w.includes('تمارين')||!best)){const list=exercises.filter(x=>x.section.includes(muscle)).slice(0,8);if(list.length)return 'تمارين '+list[0].section+':\n'+list.map(x=>'• '+x.en).join('\n')+'\n\nاكتب اسم التمرين عشان أشرحه.';}
      if(best){const x=best.x;
        if(alt){const list=exercises.filter(o=>o!==x&&o.section===x.section&&o.region===x.region).slice(0,6);return list.length?`بدايل ${x.eg||x.en}:\n`+list.map(o=>`• ${o.eg||o.alias} (${o.en})`).join('\n'):'مفيش بديل مسجل للتمرين ده. ابعت للكابتن.';}
        return `${x.eg||x.alias} (${x.en})\nالعضلة: ${x.primary}\n\nالتجهيز: ${x.setup}\n\nالأداء: ${x.execution}\n\nالتنفس: ${x.breathing}\n\nأخطاء شائعة: ${x.mistakes}`;}
      return 'مش لاقي إجابة في ملفات التطبيق. ابعت سؤالك للكابتن.';
    }
    /*LOCAL-END*/
    const loadExercises=()=>typeof EXERCISES!=='undefined'?Promise.resolve():new Promise((ok,no)=>{const t=document.createElement('script');t.src='exercises.js';t.onload=ok;t.onerror=()=>{t.remove();no(new Error('ملف التمارين ما اتحملش'))};document.head.appendChild(t);});
    async function askQuestion(){
      const q=sheet.querySelector('#cshAiQuestion').value.trim();if(!q)return notify('اكتب سؤالك الأول.');
      const out=sheet.querySelector('#cshAiDraft');out.textContent='بدوّر…';
      try{await loadExercises();const answer=localAnswer(q,typeof FOODS!=='undefined'?FOODS:[],EXERCISES,window.CSH_PLANS||[]);
        pendingDraft.question={question:q,draft:answer.slice(0,600)};
        out.innerHTML=`<div class="ai-card"><p>${esc(answer).replace(/\n/g,'<br>')}</p><button id="cshAiSendQuestion">ابعت السؤال للكابتن</button></div>`;
        sheet.querySelector('#cshAiSendQuestion').onclick=async()=>{try{if(!user)user=await readyUser();await submitRequest('question',pendingDraft.question);}catch(e){notify('الإرسال فشل، جرّب تاني.');}};
      }catch(e){out.innerHTML=`<p class="ai-bad">${esc(e.message)}</p>`;}
    }
    async function imageData(file){
      const src=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
      const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src});
      const scale=Math.min(1,1280/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.72);
    }
    async function analyzePhoto(e){
      const file=e.target.files&&e.target.files[0];if(!file)return;if(!file.type.startsWith('image/'))return notify('اختار صورة فقط.');
      const host=sheet.querySelector('#cshAiMealPreview');host.textContent='بحلل الصورة…';
      try{if(!user)user=await readyUser();const image=await imageData(file);const result=await callAI({type:'meal_image',tid:traineeId,image},user);const items=(Array.isArray(result.items)?result.items:[]).map(x=>({name:String(x.name||'').slice(0,70),grams:Number(x.grams)||0,kcal:Number(x.kcal)||0,p:Number(x.p)||0,c:Number(x.c)||0,f:Number(x.f)||0})).filter(x=>x.name&&x.grams>0);if(!items.length)throw new Error('الصورة غير واضحة كفاية لتقدير الوجبة.');pendingDraft.meal={items,note:String(result.note||'تقدير بصري تقريبي')};const total=items.reduce((n,x)=>n+x.kcal,0);host.innerHTML=`<div class="ai-card"><b>التقدير التقريبي: <span class="ai-cal">${Math.round(total)} سعرة</span></b><p>${items.map(x=>`${esc(x.name)} (${Math.round(x.grams)} جم، ${Math.round(x.kcal)} سعرة)`).join('<br>')}</p><p class="ai-muted">${esc(result.note||'التقدير تقريبي وقد يختلف حسب المكونات والكمية.')}</p><button id="cshAiSendMeal">أرسل التقدير للكابتن للتصحيح</button></div>`;sheet.querySelector('#cshAiSendMeal').onclick=()=>submitRequest('meal',pendingDraft.meal);}
      catch(err){host.innerHTML=`<p class="ai-bad">${esc(err.message||'تعذر تحليل الصورة.')}</p>`}
    }
    async function submitRequest(type,data){
      try{if(!user)user=await readyUser();const {addDoc,collection}=fs;const docData={type,status:'pending_review',uid:user.uid,createdAt:Date.now()};if(type==='question'){docData.question=data.question;docData.draft=data.draft;}else{docData.items=data.items;docData.note=data.note||'';docData.mealDate=dayKey();}await addDoc(collection(db,'trainees',traineeId,'aiRequests'),docData);notify('وصل للكابتن للمراجعة. مش هيتبعت رد نهائي قبل موافقته.');pendingDraft[type]=null;drawRequests();}
      catch(e){notify(e.message||'تعذر إرسال الطلب للمراجعة.');}
    }
    function drawRequests(){
      const host=sheet.querySelector('#cshAiRequests');if(!host)return;
      if(!requests.length){host.innerHTML='<p class="ai-muted">لسه مفيش طلبات أو ردود.</p>';return;}
      host.innerHTML=requests.slice(0,12).map(r=>{const status=r.status==='approved'?'<span class="ai-ok">اعتمده الكابتن</span>':'<span class="ai-warn">بانتظار مراجعة الكابتن</span>';let detail='';if(r.type==='question')detail=`<p><b>سؤالك:</b> ${esc(r.question||'')}</p>${r.response?`<p><b>رد الكابتن:</b> ${esc(r.response).replace(/\n/g,'<br>')}</p>`:`<p class="ai-muted">المسودة المقترحة: ${esc(r.draft||'')}</p>`}`;else {const items=Array.isArray(r.items)?r.items:[];detail=`<p>${items.map(x=>`${esc(x.name)} — ${Math.round(Number(x.kcal)||0)} سعرة`).join('<br>')}</p><b>الإجمالي: ${Math.round(items.reduce((n,x)=>n+(Number(x.kcal)||0),0))} سعرة</b>`;if(r.status==='approved')detail+='<p class="ai-muted">التصحيح جاهز. هتلاقيه اتضاف لملخص أكلك اليومي.</p>';}
        return `<div class="ai-line"><span class="ai-chip">${r.type==='question'?'سؤال':'وجبة مصوّرة'}</span> ${status}${detail}</div>`;}).join('');
    }
    async function loadTraineeRequests(u){
      try{const {collection,query,orderBy,limit,onSnapshot}=fs;const q=query(collection(db,'trainees',traineeId,'aiRequests'),orderBy('createdAt','desc'),limit(20));if(unsubRequests)unsubRequests();unsubRequests=onSnapshot(q,snap=>{requests=snap.docs.map(d=>({id:d.id,...d.data()}));if(sheet.dataset.view==='assistant'&&modal.classList.contains('open'))drawRequests();const meals=requests.filter(r=>r.type==='meal'&&r.status==='approved');for(const r of meals)acceptMealLocally(r);},()=>{});}catch(_){ }
    }
    function acceptMealLocally(r){
      try{const marker='csh_ai_meal_done_'+r.id;if(localStorage.getItem(marker))return;const key='csh_xfood_'+traineeId+'_'+(r.mealDate||dayKey());const current=JSON.parse(localStorage.getItem(key)||'[]');const rows=Array.isArray(current)?current:[];for(const it of (r.items||[])){const g=Number(it.grams)||100,k=100/g;rows.push({cust:{name:String(it.name||'وجبة'),k:(Number(it.kcal)||0)*k,p:(Number(it.p)||0)*k,c:(Number(it.c)||0)*k,f:(Number(it.f)||0)*k},g});}localStorage.setItem(key,JSON.stringify(rows));localStorage.setItem(marker,'1');window.renderFood?.();}
      catch(_){ }
    }
    firebase().then(({auth:a})=>{authMWait(a)}).catch(()=>{});
    function authMWait(a){a.onAuthStateChanged(u=>{if(u&&!u.isAnonymous){return}if(u){user=u;loadTraineeRequests(u)}});}
  } else {
    launcher('ملخصات وطلبات AI');
    let coachUser=null, links={}, clients=[], cachedRequests=[];const unsubs=new Map();
    const local=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(_){return d}};
    function openCoach(){sheet.dataset.view='coach';modal.classList.add('open');document.body.style.overflow='hidden';renderCoach();refreshLinks();}
    openCoachHandler=openCoach;
    function refreshLinks(){links=local('csh_online_links_v1',{});clients=local('csh_clients_v1',[]);buildSummaries();refreshRequests();}
    const escId=s=>String(s).replace(/[^a-zA-Z0-9_-]/g,'');
    function sampleMetrics(tid){return null;}
    async function summarizeClient(client,link){
      const {doc,getDoc,collection,getDocs,query,where,orderBy,limit}=fs;
      const now=Date.now(),cut=now-35*86400000;let traineeDoc={};
      try{const d=await getDoc(doc(db,'trainees',link.tid));if(d.exists())traineeDoc=d.data();}catch(_){ }
      let logs=[];try{const snap=await getDocs(query(collection(db,'trainees',link.tid,'logs'),where('createdAt','>=',cut),orderBy('createdAt','desc'),limit(250)));logs=snap.docs.map(d=>d.data());}catch(e){return {error:'تعذر قراءة السجل؛ راجع اتصال/ربط المتدرب.'};}
      const seven=now-7*86400000,twentyOne=now-21*86400000;
      const workouts=logs.filter(x=>x.kind==='workout'&&Number(x.createdAt)>=seven&&!x.deleted);
      const workoutDays=new Set(workouts.map(x=>x.date||new Date(x.createdAt).toISOString().slice(0,10)));
      const planned=Number(link.days)||((traineeDoc.program&&Array.isArray(traineeDoc.program.days))?traineeDoc.program.days.length:0);
      const adherence=planned?Math.min(100,Math.round(workoutDays.size/planned*100)):null;
      const bodies=logs.filter(x=>x.kind==='body'&&Number(x.weight)>0&&Number(x.createdAt)>=twentyOne).sort((a,b)=>(Number(a.createdAt)||0)-(Number(b.createdAt)||0));
      let weightLine='الوزن: بيانات غير كافية خلال آخر ٣ أسابيع.';let weightStall=false;
      if(bodies.length>=3&&(Number(bodies.at(-1).createdAt)-Number(bodies[0].createdAt))>=18*86400000){const delta=Number(bodies.at(-1).weight)-Number(bodies[0].weight);weightLine=`الوزن ${delta>0?'+':''}${delta.toFixed(1)} كجم خلال ٣ أسابيع.`;weightStall=Math.abs(delta)<0.3;}
      const byExercise=new Map();for(const x of logs.filter(x=>x.kind==='workout'&&!x.deleted&&Number(x.createdAt)>=twentyOne)){const k=String(x.exerciseId||x.exercise||x.name||'تمرين');if(!byExercise.has(k))byExercise.set(k,[]);const reps=Number(x.reps)||0,w=Number(x.weight)||0;let score=w*(1+Math.max(0,reps)/30);if(Array.isArray(x.perSet)){for(const set of x.perSet){const sw=Number(set.weight)||w,sr=Number(set.reps)||reps;score=Math.max(score,sw*(1+Math.max(0,sr)/30));}}byExercise.get(k).push({at:Number(x.createdAt)||0,score,w,name:x.exercise||x.name||k});}
      const stalls=[];for(const xs of byExercise.values()){xs.sort((a,b)=>a.at-b.at);const first=xs[0],last=xs.at(-1);if(xs.length>=3&&last.at-first.at>=18*86400000&&last.at>=now-8*86400000&&xs.every(z=>Math.abs(z.score-first.score)<Math.max(1,first.score*.02)))stalls.push(last.name);}
      const habits=logs.filter(x=>x.kind==='habit'&&Number(x.createdAt)>=seven);const pain=logs.some(x=>x.kind==='pain'&&Number(x.createdAt)>=seven);const dataEnough=logs.some(x=>x.kind==='workout'||x.kind==='body');
      let line1=adherence==null?`${workoutDays.size} حصص مسجلة آخر أسبوع؛ مفيش جدول مرتبط لحساب الالتزام.`:`الالتزام: ${workoutDays.size}/${planned} حصص (${adherence}%) آخر أسبوع.`;
      let progress=weightLine;if(stalls.length)progress+=` ثبات أحمال: ${stalls.slice(0,2).join('، ')}.`;else if(workouts.length)progress+=` ${workouts.length} تسجيلات تدريبية هذا الأسبوع.`;
      let action='المطلوب منك: '+(pain?'راجع بلاغ الألم أولًا قبل اقتراح زيادة الحمل.':!dataEnough?'اطلب من المتدرب تسجيل الوزن/التمرين لتحسين المتابعة.':adherence!==null&&adherence<70?'تواصل لمعرفة سبب تفويت الحصص قبل تغيير البرنامج.':weightStall||stalls.length?'راجع الهدف والالتزام والتعافي، ثم قرر تعديلًا تدريجيًا (لا يُطبق تلقائيًا).':adherence!==null&&adherence>=85?'شجّع الاستمرار وراجع التقدم الأسبوع القادم.':'راجع السجل وأكمل بيانات القياسات الناقصة.');
      if(habits.length)action+=` العادات المسجلة: ${habits.length} أيام.`;
      return {line1,progress,action,stalled:weightStall||stalls.length>0,adherence};
    }
    async function buildSummaries(){
      if(!fs||!db)return;const host=sheet.querySelector('#cshAiSummaries');if(!host)return;host.innerHTML='<p class="ai-muted">بيتم تجميع آخر ٧ أيام من سجلات المتدربين المرتبطين…</p>';
      const entries=Object.entries(links).filter(([,v])=>v&&v.tid);if(!entries.length){host.innerHTML='<p class="ai-muted">لا توجد روابط متدربين متصلة على هذا الجهاز حاليًا. افتح «المتدربين أونلاين» وانتظر المزامنة.</p>';return;}
      const byId=new Map(clients.map(c=>[String(c.id),c]));const results=await Promise.all(entries.map(async([cid,l])=>({cid,name:(byId.get(String(cid))||{}).name||l.name||'متدرب',...(await summarizeClient(byId.get(String(cid))||{id:cid,name:l.name},l))})));
      const all=results.map(r=>{if(r.error)return `<article class="ai-card"><b>${esc(r.name)}</b><p class="ai-bad">${esc(r.error)}</p></article>`;const badge=r.stalled?'<span class="ai-chip ai-warn">تنبيه ركود محتمل</span>':'<span class="ai-chip">متابعة</span>';return `<article class="ai-card"><b>${esc(r.name)}</b> ${badge}<div class="ai-summary"><div>${esc(r.line1)}</div><div>${esc(r.progress)}</div><div><b>${esc(r.action)}</b></div></div></article>`;}).join('');
      host.innerHTML=`<p class="ai-muted">تُحسب تلقائيًا من السجلات السحابية الحديثة عند فتح اللوحة. آخر تحديث: ${new Date().toLocaleString('ar-EG')}.</p>${all}`;
    }
    async function refreshRequests(){
      if(!coachUser||!fs||!db)return;const next=Object.entries(links).filter(([,l])=>l&&l.tid);const alive=new Map(next.map(([cid,l])=>[cid,l.tid]));for(const [cid,entry]of unsubs){if(!alive.has(cid)||alive.get(cid)!==entry.tid){entry.stop();unsubs.delete(cid);cachedRequests=cachedRequests.filter(x=>x.cid!==cid);}}
      for(const [cid,l]of next){if(unsubs.has(cid))continue;try{const {collection,query,where,orderBy,limit,onSnapshot}=fs;const q=query(collection(db,'trainees',l.tid,'aiRequests'),where('status','==','pending_review'),orderBy('createdAt','desc'),limit(10));const stop=onSnapshot(q,snap=>{const vals=snap.docs.map(d=>({id:d.id,cid,tid:l.tid,...d.data()}));cachedRequests=cachedRequests.filter(x=>x.cid!==cid).concat(vals);renderRequests();},()=>{});unsubs.set(cid,{tid:l.tid,stop});}catch(_){}}
    }
    function renderCoach(){
      sheet.dataset.view='coach';sheet.innerHTML=head('مساعد الكابتن والتقارير')+`<p class="ai-muted">الردود لا تُرسل للمتدرب إلا بعد اعتمادك. الملخصات وتنبيهات الركود مبنية على سجلات آخر ٣ أسابيع، ولا تغيّر البرنامج تلقائيًا.</p><div class="ai-card"><h3>ملخص أسبوعي لكل عميل وتنبيهات الركود</h3><div id="cshAiSummaries">انتظر الاتصال…</div></div><div class="ai-card"><h3>طلبات تنتظر مراجعتك</h3><div id="cshAiPending">لا توجد طلبات معلقة.</div></div>`;
      sheet.querySelector('[data-ai-close]').onclick=close;buildSummaries();renderRequests();
    }
    function renderRequests(){
      const host=sheet.querySelector('#cshAiPending');if(!host)return;
      if(!cachedRequests.length){host.innerHTML='<p class="ai-muted">لا توجد طلبات معلقة حاليًا.</p>';return;}
      const names=new Map(clients.map(c=>[String(c.id),c.name]));host.innerHTML=cachedRequests.slice().sort((a,b)=>b.createdAt-a.createdAt).map(r=>{
        const title=names.get(String(r.cid))||'متدرب';let body='';
        if(r.type==='question')body=`<p><b>سؤال المتدرب:</b> ${esc(r.question||'')}</p><p class="ai-muted"><b>مسودة AI:</b> ${esc(r.draft||'')}</p><textarea data-ai-response="${esc(r.id)}" maxlength="600">${esc(r.draft||'')}</textarea><button data-ai-approve="${esc(r.id)}">اعتماد وإرسال الرد</button>`;
        else {const rows=(r.items||[]).map(x=>[x.name,x.grams,x.kcal,x.p,x.c,x.f].join('|')).join('\n');body=`<p><b>التقدير الأولي:</b> ${(r.items||[]).map(x=>`${esc(x.name)} — ${Math.round(Number(x.kcal)||0)} سعرة`).join('، ')}</p><p class="ai-muted">صحّح كل سطر بهذا الترتيب: الاسم | جرام | سعرات | بروتين | كارب | دهون</p><textarea data-ai-meal="${esc(r.id)}" rows="5">${esc(rows)}</textarea><button data-ai-meal-approve="${esc(r.id)}">اعتماد التصحيح وإرساله</button>`;}
        return `<article class="ai-card" data-ai-item="${esc(r.id)}"><b>${esc(title)}</b> <span class="ai-chip">${r.type==='question'?'سؤال تدريب/تغذية':'صورة وجبة'}</span>${body}</article>`;}).join('');
      host.querySelectorAll('[data-ai-approve]').forEach(b=>b.onclick=()=>approveQuestion(b.dataset.aiApprove));host.querySelectorAll('[data-ai-meal-approve]').forEach(b=>b.onclick=()=>approveMeal(b.dataset.aiMealApprove));
    }
    async function approveQuestion(requestId){
      const r=cachedRequests.find(x=>x.id===requestId);if(!r)return;const response=sheet.querySelector(`[data-ai-response="${CSS.escape(requestId)}"]`)?.value.trim();if(!response)return notify('اكتب الرد أو اعتمد المسودة.');if(response.length>600)return notify('الرد طويل؛ اختصره إلى ٦٠٠ حرف كحد أقصى.');
      try{const {doc,collection,runTransaction}=fs;const reqRef=doc(db,'trainees',r.tid,'aiRequests',requestId),msgRef=doc(collection(db,'trainees',r.tid,'messages')),now=Date.now();await runTransaction(db,async tx=>{const snap=await tx.get(reqRef);if(!snap.exists()||snap.data().status!=='pending_review')throw new Error('الطلب اتراجع أو اتعالج بالفعل.');tx.update(reqRef,{status:'approved',response,reviewedAt:now,reviewerUid:coachUser.uid});tx.set(msgRef,{from:'coach',type:'text',text:response,createdAt:now,aiRequestId:requestId});});notify('تم اعتماد الرد وإرساله للمتدرب.');}
      catch(e){notify(e.message||'تعذر اعتماد الرد.');}
    }
    async function approveMeal(requestId){
      const r=cachedRequests.find(x=>x.id===requestId);if(!r)return;const text=sheet.querySelector(`[data-ai-meal="${CSS.escape(requestId)}"]`)?.value||'';const items=text.split(/\n+/).map(line=>line.split('|').map(x=>x.trim())).filter(x=>x.length>=6).map(x=>({name:x[0].slice(0,70),grams:Number(x[1]),kcal:Number(x[2]),p:Number(x[3]),c:Number(x[4]),f:Number(x[5])}));if(!items.length||items.some(x=>!x.name||!(x.grams>0)||x.kcal<0))return notify('راجع الأسطر؛ استخدم: الاسم | جرام | سعرات | بروتين | كارب | دهون.');
      try{const {doc,runTransaction}=fs;const ref=doc(db,'trainees',r.tid,'aiRequests',requestId);await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists()||snap.data().status!=='pending_review')throw new Error('الطلب اتراجع أو اتعالج بالفعل.');tx.update(ref,{status:'approved',items,reviewedAt:Date.now(),reviewerUid:coachUser.uid,note:'راجعه وصححه الكابتن'});});notify('تم اعتماد تصحيح الوجبة؛ سيظهر للمتدرب.');}
      catch(e){notify(e.message||'تعذر اعتماد التصحيح.');}
    }
    async function initCoach(){
      try{const {auth:a}=await firebase();a.onAuthStateChanged(u=>{if(u&&!u.isAnonymous&&String(u.email||'').toLowerCase()==='taiso0n21o@gmail.com'){coachUser=u;refreshLinks();}else{coachUser=null;for(const entry of unsubs.values())entry.stop();unsubs.clear();cachedRequests=[];renderRequests();}});setInterval(refreshLinks,60000);}
      catch(_){ }
    }
    window.addEventListener('storage',e=>{if(['csh_online_links_v1','csh_clients_v1','csh_logs_v1','csh_measurements_v1'].includes(e.key))refreshLinks()});
    initCoach();
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-ai-close]'))close()});
})();
