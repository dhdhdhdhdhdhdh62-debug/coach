/* Coach Shshtawi — كود الإحالة + لوحة الترتيب (leaderboard)
   ملف واحد بيشتغل في تطبيق المتدرب وتطبيق الكابتن. */
(function () {
  'use strict';
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const traineeMode = /trainee/i.test(location.pathname);
  const TID_RE = /^[a-z0-9]{16,40}$/;
  const LB_NAME_KEY = 'csh_lb_name';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} },
    del: k => { try { localStorage.removeItem(k); } catch (_) {} }
  };
  const cairo = d => {
    if (typeof window.cairoToday === 'function') return window.cairoToday(d);
    const x = d || new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  };

  function getTid() {
    let t = (location.hash || '').slice(1).trim();
    if (TID_RE.test(t)) return t;
    return ls.get('csh_trainee_app_tid') || ls.get('csh_tid') || '';
  }
  const codeOf = tid => 'CS' + tid.slice(0, 6).toUpperCase();
  /* هدايا الإحالة: اشتراك الصاحب الجديد ← شهور مجانية لصاحب الكود */
  const PLAN_LIST = ['شهري', 'ربع سنوي', 'نصف سنوي', 'سنوي'];
  const GIFT = { 'شهري': 1, 'ربع سنوي': 2, 'نصف سنوي': 3, 'سنوي': 6 };
  const giftOf = p => GIFT[p] || 0;
  const monthsTxt = n => n === 1 ? 'شهر' : n === 2 ? 'شهرين' : n + ' شهور';
  const giftTable = () => '<div class="muted" style="margin-top:8px">🎁 الهدية على حسب اشتراك صاحبك: شهري ← شهر مجاني • 3 شهور ← شهرين • 6 شهور ← 3 شهور • سنة ← 6 شهور.</div>';
  const refRowsTrainee = refs => refs.map(r => {
    if (!r) return '';
    const m = giftOf(r.plan);
    return '<div class="row"><span class="nm">' + esc(r.name) + (r.plan ? ' <span class="muted">• ' + esc(r.plan) + '</span>' : '') + '</span><span class="sc">' + (m ? '🎁 ' + monthsTxt(m) + (r.status === 'given' ? ' ✅' : '') : '—') + '</span></div>';
  }).join('');
  function addMonthsIso(iso, n) {
    const p = iso.split('-').map(Number);
    const t = new Date(Date.UTC(p[0], p[1] - 1 + n, 1));
    const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(p[2], last));
    return t.toISOString().slice(0, 10);
  }
  /* بيزوّد شهور الهدية على اشتراك المتدرب في قايمة الكابتن (dry=true معاينة بس). بيرجّع تاريخ الانتهاء الجديد أو null */
  function extendClient(clientId, months, dry) {
    try {
      const all = JSON.parse(ls.get('csh_clients_v1') || '[]');
      const i = all.findIndex(c => c && c.id === clientId);
      if (i < 0) return null;
      const c = all[i], today = cairo();
      const end = /^\d{4}-\d{2}-\d{2}$/.test(c.membershipEnd || '') ? c.membershipEnd : '';
      const ne = addMonthsIso(end && end >= today ? end : today, months);
      if (dry) return ne;
      c.membershipEnd = ne; c.membershipStatus = 'نشط';
      if (!c.membershipStart) c.membershipStart = today;
      c.updated = new Date().toISOString();
      ls.set('csh_clients_v1', JSON.stringify(all));
      try { if (typeof window.renderClients === 'function') window.renderClients(); } catch (_) {}
      return ne;
    } catch (_) { return null; }
  }
  async function patchRef(f, tid, r, patch) {
    const ref = f.doc(f.db, 'trainees', tid), snap = await f.getDoc(ref);
    const arr = Array.isArray(snap.data().referrals) ? snap.data().referrals.slice() : [];
    const i = arr.findIndex(x => x && x.at === r.at && x.name === r.name);
    if (i < 0) throw new Error('referral not found');
    arr[i] = Object.assign({}, arr[i], patch);
    await f.updateDoc(ref, { referrals: arr, updatedAt: Date.now() });
  }
  async function lbId(tid) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lb:' + tid));
    return Array.from(new Uint8Array(h)).map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
  }

  /* ---------- Firebase (بيتحمّل أول ما حد يفتح اللوحة بس) ---------- */
  let api = null;
  async function fb() {
    if (api) return api;
    const cfg = window.FIREBASE_CONFIG || window.firebaseConfig;
    if (!cfg || !cfg.apiKey) throw new Error('إعداد Firebase ناقص');
    const [A, Au, Fs] = await Promise.all([
      import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')
    ]);
    const app = A.getApps().find(a => a.name === '[DEFAULT]') || A.initializeApp(cfg);
    const auth = Au.getAuth(app);
    await auth.authStateReady();
    if (!auth.currentUser && traineeMode) await Au.signInAnonymously(auth);
    if (!auth.currentUser) throw new Error('سجّل دخول الكابتن الأول');
    api = { auth, db: (window.cshDb?window.cshDb(Fs,app):Fs.getFirestore(app)), ...Fs };
    return api;
  }

  /* ---------- حساب الالتزام: أيام التمرين في آخر 7 أيام ---------- */
  async function workoutDays7(f, tid) {
    const cutoff = cairo(new Date(Date.now() - 6 * 864e5));
    const snap = await f.getDocs(f.query(f.collection(f.db, 'trainees', tid, 'logs'), f.orderBy('createdAt', 'desc'), f.limit(500)));
    const days = new Set();
    snap.forEach(d => {
      const x = d.data();
      if (x.kind === 'workout' && !x.deleted && typeof x.date === 'string' && x.date >= cutoff) days.add(x.date);
    });
    return Math.min(7, days.size);
  }

  async function pushMyScore(f, tid) {
    const name = (ls.get(LB_NAME_KEY) || '').trim();
    if (!name) return null;
    const days = await workoutDays7(f, tid);
    const id = await lbId(tid);
    await f.setDoc(f.doc(f.db, 'leaderboard', id), { name: name.slice(0, 20), days, updatedAt: Date.now() });
    return { id, days };
  }

  /* ---------- الواجهة ---------- */
  function css() {
    if (document.getElementById('cshSocialCss')) return;
    const s = document.createElement('style');
    s.id = 'cshSocialCss';
    s.textContent = `
#cshSocialBtn{position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 132px);z-index:9997;width:44px;height:44px;border-radius:50%;border:1px solid #9b762e;background:#e2b04e;color:#2b1a05;font-size:22px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35)}
#cshSocialOv{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.6);display:none;align-items:flex-end;justify-content:center;direction:rtl;font-family:Cairo,system-ui,sans-serif}
#cshSocialOv.on{display:flex}
#cshSocialSheet{width:100%;max-width:560px;max-height:88vh;overflow:auto;background:#1a120a;color:#f4e6d0;border-radius:18px 18px 0 0;padding:16px 16px calc(env(safe-area-inset-bottom,0px) + 20px);box-sizing:border-box}
:root[data-theme="light"] #cshSocialSheet{background:#f3e3cc;color:#3b2410}
#cshSocialSheet h3{margin:0 0 4px;font-size:17px}
#cshSocialSheet .sec{background:rgba(226,176,78,.12);border:1px solid rgba(226,176,78,.35);border-radius:14px;padding:12px;margin:10px 0}
#cshSocialSheet .muted{opacity:.75;font-size:12.5px;line-height:1.6}
#cshSocialSheet .code{font-size:26px;font-weight:800;letter-spacing:3px;text-align:center;direction:ltr;color:#e2b04e;margin:6px 0}
:root[data-theme="light"] #cshSocialSheet .code{color:#a35d12}
#cshSocialSheet button.b,#cshSocialSheet a.b{border:0;border-radius:10px;padding:10px 14px;font:700 14px Cairo,system-ui,sans-serif;background:#e2b04e;color:#2b1a05;cursor:pointer;margin:3px}
#cshSocialSheet button.b.alt{background:transparent;color:inherit;border:1px solid rgba(226,176,78,.6)}
#cshSocialSheet button.b.red{background:#a8321f;color:#fff}
#cshSocialSheet input{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid rgba(226,176,78,.5);background:rgba(255,255,255,.08);color:inherit;font:14px Cairo,system-ui,sans-serif;margin:4px 0}
#cshSocialSheet .row{display:flex;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid rgba(226,176,78,.2)}
#cshSocialSheet .row.me{background:rgba(226,176,78,.22);border-radius:8px}
#cshSocialSheet .rk{width:30px;text-align:center;font-weight:800}
#cshSocialSheet .nm{flex:1}
#cshSocialSheet .sc{font-weight:800;color:#e2b04e}
:root[data-theme="light"] #cshSocialSheet .sc{color:#a35d12}
#cshSocialSheet .x{float:left;background:none;border:0;color:inherit;font-size:22px;cursor:pointer}
#cshSocialSheet .err{color:#ff8a7a;font-size:13px;margin:6px 0}
#cshSocialSheet select{box-sizing:border-box;padding:8px;border-radius:10px;border:1px solid rgba(226,176,78,.5);background:rgba(255,255,255,.08);color:inherit;font:13px Cairo,system-ui,sans-serif;margin:4px 0;width:100%}
#cshSocialSheet .rf{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:4px 6px 8px}
#cshSocialSheet .rf .nm{flex:1;min-width:90px}
#cshSocialSheet .rf select{width:auto;margin:0}
#cshSocialSheet .rf button.b{margin:0;padding:7px 10px;font-size:13px}
#cshSocialBtn{position:fixed}
#cshSocialBtn:not(.indock){width:34px;height:34px;font-size:17px;left:6px;bottom:calc(env(safe-area-inset-bottom,0px) + 70px);opacity:.55;box-shadow:none;transition:opacity .25s,transform .25s}
#cshSocialBtn:not(.indock):active{opacity:1}
#cshSocialBtn.hid{opacity:0;transform:translateX(-50px);pointer-events:none}
#cshSocialBtn:not(.indock) .bd{top:-6px;right:-6px}
#cshSocialBtn.indock{position:relative!important;inset:auto!important;left:auto!important;bottom:auto!important}
#cshSocialBtn .bd{position:absolute;top:-5px;right:-5px;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:99px;background:#d6401f;color:#fff;font:800 11px/17px Cairo,system-ui,sans-serif;text-align:center}`;
    document.head.appendChild(s);
  }

  function ui() {
    css();
    if (document.getElementById('cshSocialBtn')) return;
    const b = document.createElement('button');
    b.id = 'cshSocialBtn'; b.type = 'button';
    b.textContent = traineeMode ? '🏆' : '🎁';
    b.setAttribute('aria-label', traineeMode ? 'الترتيب وكود الإحالة' : 'الإحالات والترتيب');
    b.title = b.getAttribute('aria-label');
    const ov = document.createElement('div');
    ov.id = 'cshSocialOv';
    ov.innerHTML = '<div id="cshSocialSheet" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(b); document.body.appendChild(ov);
    { let t; const hide = () => { if (b.classList.contains('indock')) return; b.classList.add('hid'); clearTimeout(t); t = setTimeout(() => b.classList.remove('hid'), 1400); };
      window.addEventListener('scroll', hide, { passive: true, capture: true }); window.addEventListener('touchmove', hide, { passive: true }); }
    /* عند الكابتن: الأيقونة 🎁 تبقى في صف الاختصارات فوق (جنب الروبوت والصوت) بدل ما تطفو فوق الصفحة */
    if (!traineeMode) {
      let tries = 0;
      const dock = () => { const d = document.getElementById('cshTopActions'); if (d) { d.appendChild(b); b.classList.add('indock'); } else if (tries++ < 40) setTimeout(dock, 250); };
      dock();
    }
    const close = () => { ov.classList.remove('on'); clearInterval(ui.timer); };
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    b.onclick = () => { ov.classList.add('on'); render(); ui.timer = setInterval(() => { if (ov.classList.contains('on') && !ui.busy) render(true); }, 60000); };
    ov.addEventListener('click', e => { if (e.target.closest('.x')) close(); });
  }
  function setBadge(n) {
    const b = document.getElementById('cshSocialBtn'); if (!b) return;
    const old = b.querySelector('.bd'); if (old) old.remove();
    if (n > 0) { const s = document.createElement('span'); s.className = 'bd'; s.textContent = n > 9 ? '9+' : String(n); b.appendChild(s); }
    b.setAttribute('aria-label', (traineeMode ? 'الترتيب وكود الإحالة' : 'الإحالات والهدايا') + (n > 0 ? ' — ' + n + ' هدية مستحقة' : ''));
  }
  const sheet = () => document.getElementById('cshSocialSheet');
  const head = t => '<button class="x" type="button" aria-label="إغلاق">✕</button><h3>' + t + '</h3>';

  function lbRows(rows, myId) {
    if (!rows.length) return '<div class="muted">لسه مفيش حد مشترك في الترتيب.</div>';
    return rows.map((r, i) =>
      '<div class="row' + (r.id === myId ? ' me' : '') + '"><span class="rk">' + (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1) + '</span><span class="nm">' + esc(r.name) + (r.id === myId ? ' (أنت)' : '') + '</span><span class="sc">' + r.days + ' / 7</span>' +
      (traineeMode ? '' : '<button class="b red" type="button" data-del="' + esc(r.id) + '">حذف</button>') + '</div>'
    ).join('');
  }

  async function loadBoard(f) {
    const snap = await f.getDocs(f.query(f.collection(f.db, 'leaderboard'), f.orderBy('days', 'desc'), f.limit(40)));
    const fresh = Date.now() - 8 * 864e5;
    return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => r.updatedAt > fresh && typeof r.name === 'string')
      .sort((a, b) => b.days - a.days || b.updatedAt - a.updatedAt).slice(0, 20);
  }

  /* ---------- شاشة المتدرب ---------- */
  async function renderTrainee(quiet) {
    const el = sheet(); const tid = getTid();
    if (!TID_RE.test(tid)) { el.innerHTML = head('🏆 الترتيب') + '<div class="err">الرابط ناقص.</div>'; return; }
    if (!quiet) el.innerHTML = head('🏆 الترتيب والإحالة') + '<div class="muted">بحمّل…</div>';
    ui.busy = true;
    try {
      const f = await fb();
      const myId = await lbId(tid);
      const joined = !!(ls.get(LB_NAME_KEY) || '').trim();
      if (joined) { try { await pushMyScore(f, tid); } catch (e) { console.warn('lb push', e); } }
      let boardErr = false;
      const [board, tSnap] = await Promise.all([loadBoard(f).catch(e => { console.warn('leaderboard', e); boardErr = true; return []; }), f.getDoc(f.doc(f.db, 'trainees', tid))]);
      const T = tSnap.exists() ? tSnap.data() : {};
      const refs = Array.isArray(T.referrals) ? T.referrals : [];
      const code = codeOf(tid);
      const first = String(T.name || '').trim().split(/\s+/)[0] || '';
      const joinUrl = 'https://dhdhdhdhdhdhdh62-debug.github.io/coach-shshtawi/trainee-app/join.html?ref=' + code;
      const wa = 'https://wa.me/?text=' + encodeURIComponent('تعالى تمرن مع الكابتن ششتاوي 💪\nسجّل بياناتك من اللينك ده (كودي جاهز جواه):\n' + joinUrl + '\n\nأو اكتب كود الإحالة بتاعي: ' + code);
      el.innerHTML = head('🏆 الترتيب والإحالة') +
        '<div class="sec"><b>🎁 كود الإحالة بتاعك</b><div class="code" id="cshCode">' + code + '</div>' +
        '<div style="text-align:center"><button class="b" type="button" id="cshCopy">نسخ الكود</button><a class="b" style="text-decoration:none;display:inline-block;background:#25d366;color:#06240f" href="' + wa + '" target="_blank" rel="noopener">ابعته واتساب</a></div>' +
        '<div class="muted">أي صاحب يسجّل من لينكك (أو يقول الكود ده للكابتن) بيتسجّل لك. اتسجّل لك لحد دلوقتي: <b>' + refs.length + '</b></div>' + refRowsTrainee(refs) + giftTable() + '</div>' +
        '<div class="sec"><b>🏆 ترتيب الالتزام</b><div class="muted">الترتيب بعدد أيام التمرين اللي سجلتها آخر 7 أيام. الاشتراك اختياري، وبيظهر للمشتركين الاسم المستعار والنتيجة بس.</div>' +
        (boardErr ? '<div class="muted" style="margin-top:6px">الترتيب مش متاح دلوقتي — جرّب بعد شوية. كود الإحالة شغال عادي.</div>' : joined
          ? '<div style="margin-top:6px">' + lbRows(board, myId) + '</div><div style="text-align:center;margin-top:8px"><button class="b alt" type="button" id="cshLeave">انسحب من الترتيب</button></div>'
          : '<input id="cshNick" maxlength="20" placeholder="اسمك المستعار (يظهر للباقي)" value="' + esc(first) + '"><button class="b" type="button" id="cshJoin">اشترك في الترتيب</button><div id="cshErr" class="err"></div>') +
        '</div>';
      const $ = id => el.querySelector('#' + id);
      $('cshCopy').onclick = async () => { try { await navigator.clipboard.writeText(code); $('cshCopy').textContent = 'اتنسخ ✓'; } catch (_) { $('cshCopy').textContent = code; } };
      if ($('cshJoin')) $('cshJoin').onclick = async () => {
        const n = $('cshNick').value.trim().slice(0, 20);
        if (n.length < 2) { $('cshErr').textContent = 'اكتب اسم من حرفين على الأقل'; return; }
        ls.set(LB_NAME_KEY, n); ui.busy = false; renderTrainee();
      };
      if ($('cshLeave')) $('cshLeave').onclick = async () => {
        try { await f.deleteDoc(f.doc(f.db, 'leaderboard', myId)); } catch (e) { console.warn(e); }
        ls.del(LB_NAME_KEY); ui.busy = false; renderTrainee();
      };
    } catch (e) {
      console.error(e);
      el.innerHTML = head('🏆 الترتيب والإحالة') + '<div class="err">مقدرتش أحمّل دلوقتي — اتأكد من النت وحاول تاني.' + (e && e.code ? ' <span style="direction:ltr;display:inline-block;opacity:.7">(' + esc(e.code) + ')</span>' : '') + '</div>';
    } finally { ui.busy = false; }
  }

  /* ---------- شاشة الكابتن ---------- */
  function refRowCoach(t, r) {
    const key = esc(t.tid) + '|' + (r.at || 0), m = giftOf(r.plan);
    const sel = '<select data-plan="' + key + '"><option value="">الاشتراك؟</option>' + PLAN_LIST.map(p => '<option' + (r.plan === p ? ' selected' : '') + '>' + p + '</option>').join('') + '</select>';
    const act = r.status === 'given' ? '<span class="sc">✅ اتسلّمت</span>' : (m ? '<button class="b" type="button" data-give="' + key + '">🎁 سلّم ' + monthsTxt(m) + '</button>' : '');
    return '<div class="rf"><span class="nm">' + esc(r.name) + '</span>' + sel + act + '</div>';
  }
  async function renderCoach(quiet) {
    const el = sheet();
    if (!quiet) el.innerHTML = head('🎁 الإحالات والهدايا') + '<div class="muted">بحمّل…</div>';
    ui.busy = true;
    try {
      const f = await fb();
      let boardErr = false;
      const [tSnap, board] = await Promise.all([f.getDocs(f.collection(f.db, 'trainees')), loadBoard(f).catch(e => { console.warn('leaderboard', e); boardErr = true; return []; })]);
      const list = tSnap.docs.map(d => ({ tid: d.id, ...d.data() }));
      const refd = list.filter(t => Array.isArray(t.referrals) && t.referrals.length).sort((a, b) => b.referrals.length - a.referrals.length);
      const dueOf = t => t.referrals.filter(r => r && giftOf(r.plan) && r.status !== 'given').reduce((n, r) => n + giftOf(r.plan), 0);
      let pendingCount = 0; refd.forEach(t => t.referrals.forEach(r => { if (r && giftOf(r.plan) && r.status !== 'given') pendingCount++; }));
      setBadge(pendingCount);
      el.innerHTML = head('🎁 الإحالات والهدايا') +
        '<div class="sec"><b>سجّل إحالة جديدة</b><div class="muted">الأصحاب اللي بيسجّلوا من اللينك بتتسجل لوحدها لما تضيفهم كمتدربين. ودي لو حد قال الكود شفهيًا.</div>' +
        '<input id="cshRefCode" placeholder="الكود (مثال: CSAB12CD)" style="direction:ltr;text-transform:uppercase"><input id="cshRefName" placeholder="اسم الصاحب الجديد" maxlength="40">' +
        '<select id="cshRefPlan"><option value="">اشتراك الصاحب الجديد؟</option>' + PLAN_LIST.map(p => '<option>' + p + '</option>').join('') + '</select>' +
        '<button class="b" type="button" id="cshRefAdd">سجّل</button><div id="cshRefMsg" class="err"></div>' + giftTable() + '</div>' +
        '<div class="sec"><b>أكتر ناس جابوا أصحاب</b>' + (refd.length ? refd.map(t => {
          const due = dueOf(t);
          return '<div class="row"><span class="nm">' + esc(t.name || '—') + ' <span class="muted" style="direction:ltr;display:inline-block">' + codeOf(t.tid) + '</span></span><span class="sc">' + t.referrals.length + '</span></div>' +
            (due ? '<div class="muted" style="padding:0 6px">🎁 مستحق له: <b>' + monthsTxt(due) + '</b> مجانًا</div>' : '') +
            t.referrals.map(r => r ? refRowCoach(t, r) : '').join('');
        }).join('') : '<div class="muted">لسه مفيش إحالات.</div>') + '</div>' +
        '<div class="sec"><b>🏆 ترتيب الالتزام (آخر 7 أيام)</b><div style="margin-top:6px">' + (boardErr ? '<div class="muted">الترتيب مش متاح: انشر ملف firestore.rules الجديد (فيه صلاحيات leaderboard).</div>' : lbRows(board, '')) + '</div></div>';
      const $ = id => el.querySelector('#' + id);
      const find = key => { const i = key.lastIndexOf('|'), tid = key.slice(0, i), at = key.slice(i + 1); const t = list.find(x => x.tid === tid); return { t, r: t && (t.referrals || []).find(x => x && String(x.at || 0) === at) }; };
      $('cshRefAdd').onclick = async () => {
        const msg = $('cshRefMsg');
        const code = $('cshRefCode').value.trim().toUpperCase().replace(/^CS-?/, '').replace(/\s+/g, '');
        const name = $('cshRefName').value.trim().slice(0, 40), plan = $('cshRefPlan').value;
        if (code.length < 4 || !name) { msg.textContent = 'اكتب الكود والاسم'; return; }
        const hits = list.filter(t => t.tid.slice(0, code.length).toUpperCase() === code);
        if (hits.length !== 1) { msg.textContent = hits.length ? 'الكود ده ينفع أكتر من متدرب — اكتب كود أطول' : 'مفيش متدرب بالكود ده'; return; }
        const t = hits[0];
        if ((t.referrals || []).some(r => r && r.name === name)) { msg.textContent = 'الاسم ده متسجل قبل كده'; return; }
        try {
          await f.updateDoc(f.doc(f.db, 'trainees', t.tid), { referrals: f.arrayUnion({ name, at: Date.now(), plan: giftOf(plan) ? plan : '', status: 'pending' }), updatedAt: Date.now() });
          ui.busy = false; renderCoach();
        } catch (e) { console.error(e); msg.textContent = 'مقدرتش أسجّل — حاول تاني'; }
      };
      el.querySelectorAll('[data-plan]').forEach(sel => sel.onchange = async () => {
        const { t, r } = find(sel.dataset.plan); if (!r) return;
        try { await patchRef(f, t.tid, r, { plan: sel.value }); ui.busy = false; renderCoach(true); } catch (e) { console.error(e); alert('مقدرتش أحفظ الاشتراك — حاول تاني'); }
      });
      el.querySelectorAll('[data-give]').forEach(btn => btn.onclick = async () => {
        const { t, r } = find(btn.dataset.give); if (!r) return;
        const m = giftOf(r.plan); if (!m) return;
        const preview = extendClient(t.clientId, m, true);
        const ok = preview
          ? confirm('أزوّد ' + monthsTxt(m) + ' هدية على اشتراك ' + (t.name || 'المتدرب') + '؟\nاشتراكه هينتهي في ' + preview)
          : confirm('مش لاقي ملف ' + (t.name || 'المتدرب') + ' في قايمة متدربينك على الجهاز ده.\nأعلّم الهدية إنها اتسلّمت من غير ما أزوّد الاشتراك؟');
        if (!ok) return;
        try {
          if (preview) extendClient(t.clientId, m, false);
          await patchRef(f, t.tid, r, { status: 'given', givenAt: Date.now() });
          ui.busy = false; renderCoach(true);
        } catch (e) { console.error(e); alert('مقدرتش أسجّل التسليم — حاول تاني'); }
      });
      el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('تحذف الاسم ده من الترتيب؟')) return;
        try { await f.deleteDoc(f.doc(f.db, 'leaderboard', b.dataset.del)); ui.busy = false; renderCoach(); } catch (e) { console.error(e); }
      });
    } catch (e) {
      console.error(e);
      el.innerHTML = head('🎁 الإحالات والهدايا') + '<div class="err">' + esc(e && e.message ? e.message : 'حصلت مشكلة') + '</div>';
    } finally { ui.busy = false; }
  }

  function render(quiet) { return traineeMode ? renderTrainee(quiet) : renderCoach(quiet); }

  function init() {
    ui();
    /* الكابتن: نحسب الهدايا المستحقة في الخلفية ونعرضها كرقم على الأيقونة */
    if (!traineeMode) {
      const refreshBadge = async () => {
        try {
          const f = await fb();
          const snap = await f.getDocs(f.collection(f.db, 'trainees'));
          let n = 0; snap.forEach(d => { const r = d.data().referrals; if (Array.isArray(r)) r.forEach(x => { if (x && giftOf(x.plan) && x.status !== 'given') n++; }); });
          setBadge(n);
        } catch (_) {}
      };
      setTimeout(refreshBadge, 7000);
      window.addEventListener('online', () => setTimeout(refreshBadge, 3000));
    }
    /* لو المتدرب مشترك، نحدّث نتيجته في الخلفية بعد ما التطبيق يفتح */
    if (traineeMode && (ls.get(LB_NAME_KEY) || '').trim() && TID_RE.test(getTid())) {
      setTimeout(async () => { try { const f = await fb(); await pushMyScore(f, getTid()); } catch (_) {} }, 8000);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
