/* Coach Shshtawi — Training Load & Recovery Intelligence
 * Additive module: preserves all existing app code and storage.
 * New localStorage keys only:
 *   csh_session_load_v1
 *   csh_recovery_checkins_v1
 */
(() => {
  'use strict';
  if (window.__cshRecoveryModuleLoaded) return;
  window.__cshRecoveryModuleLoaded = true;

  const KEYS = {
    load: 'csh_session_load_v1',
    recovery: 'csh_recovery_checkins_v1'
  };
  const $ = id => document.getElementById(id);
  const read = key => {
    try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
    catch (_) { return []; }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const today = () => typeof window.cairoToday === 'function'
    ? window.cairoToday()
    : new Date().toISOString().slice(0, 10);
  const notify = msg => typeof window.toast === 'function' ? window.toast(msg) : alert(msg);

  function selectedClient() {
    return $('logClient')?.value || $('volumeClient')?.value || '';
  }

  function ensureStyles() {
    if ($('cshRecoveryStyles')) return;
    const style = document.createElement('style');
    style.id = 'cshRecoveryStyles';
    style.textContent = `
      .csh-rec-card{margin-top:14px;padding:16px;border:1px solid #34445d;border-radius:16px;background:linear-gradient(145deg,#121d2a,#0b111a);color:#f4f6fb}
      .csh-rec-card h3{margin:0 0 5px;color:#eabe66}.csh-rec-muted{color:#9ba8ba;font-size:12px;line-height:1.8}
      .csh-rec-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:12px 0}
      .csh-rec-field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:#c5ced9}
      .csh-rec-field input,.csh-rec-field select{width:100%;padding:10px;border-radius:10px;border:1px solid #34445d;background:#080e17;color:#fff}
      .csh-rec-result{padding:12px;border-radius:12px;background:#101b29;border:1px solid #34445d;margin-top:10px;line-height:1.8}
      .csh-rec-good{border-color:#39775b}.csh-rec-warn{border-color:#8a6b32}.csh-rec-stop{border-color:#854747}
      .csh-rec-btn{padding:10px 14px;border:0;border-radius:10px;background:#d7ad62;color:#17130c;font-weight:800;cursor:pointer}
      @media(max-width:600px){.csh-rec-grid{grid-template-columns:1fr 1fr}}
    `;
    document.head.appendChild(style);
  }

  function addSessionFields() {
    const notes = $('logNotes');
    if (!notes || $('cshSessionDuration')) return;
    const wrap = document.createElement('div');
    wrap.className = 'csh-rec-grid';
    wrap.id = 'cshSessionFields';
    wrap.innerHTML = `
      <label class="csh-rec-field">مدة الحصة بالدقائق
        <input id="cshSessionDuration" type="number" min="1" max="360" step="1" placeholder="مثال: 60">
      </label>
      <label class="csh-rec-field">RPE للحصة كاملة (1–10)
        <input id="cshSessionRpe" type="number" min="1" max="10" step=".5" placeholder="مثال: 7">
      </label>
      <label class="csh-rec-field">نوع الحصة
        <select id="cshSessionType"><option value="strength">حديد / قوة</option><option value="endurance">لياقة / تحمل</option><option value="both">مختلط</option></select>
      </label>`;
    notes.parentElement.insertAdjacentElement('afterend', wrap);
  }

  function hookSave() {
    if (window.__cshRecoverySaveWrapped || typeof window.saveTrainingLog !== 'function') return;
    const original = window.saveTrainingLog;
    window.saveTrainingLog = function () {
      const duration = Number($('cshSessionDuration')?.value || 0);
      const rpe = Number($('cshSessionRpe')?.value || 0);
      const type = $('cshSessionType')?.value || 'strength';
      const clientId = selectedClient();
      const before = read('csh_logs_v1').length;
      const result = original.apply(this, arguments);
      const logs = read('csh_logs_v1');
      if (logs.length > before && duration > 0 && rpe >= 1 && rpe <= 10) {
        const newest = logs[0];
        const record = {
          id: 'sl_' + Date.now(), clientId: newest?.clientId || clientId,
          date: newest?.date || today(), duration, sessionRpe: rpe,
          type, load: Math.round(duration * rpe)
        };
        const loads = read(KEYS.load);
        loads.unshift(record);
        write(KEYS.load, loads.slice(0, 500));
      }
      ['cshSessionDuration','cshSessionRpe'].forEach(id => { if ($(id)) $(id).value = ''; });
      render();
      return result;
    };
    window.__cshRecoverySaveWrapped = true;
  }

  function scoreRecovery(entry) {
    // 0–100 readiness estimate; pain is a safety override, not a diagnosis.
    const sleep = Number(entry.sleep);
    const soreness = Number(entry.soreness);
    const fatigue = Number(entry.fatigue);
    const performance = Number(entry.performance);
    const score = Math.round((sleep * 20) + ((10 - soreness) * 2.5) +
      ((10 - fatigue) * 2.5) + (performance * 2.5));
    return Math.max(0, Math.min(100, score));
  }

  function recommendation(entry, weeklyLoad, previousLoad) {
    const score = scoreRecovery(entry);
    if (Number(entry.pain) >= 5) return {
      cls:'csh-rec-stop', title:'أوقف التقدم وقيّم الألم',
      text:'الألم مرتفع. لا تزود الحمل ولا تتمرن على حركة مؤلمة. قيّم السبب واطلب مختصًا عند استمرار الألم أو شدته.'
    };
    if (score < 45 || Number(entry.performance) <= 2) return {
      cls:'csh-rec-stop', title:'خفض الحمل أو راحة',
      text:'مؤشرات الاستشفاء أو الأداء منخفضة. خفّض حجم/شدة الحصة أو خذ راحة، ثم أعد التقييم.'
    };
    if (score < 65 || Number(entry.fatigue) >= 8 || Number(entry.soreness) >= 8) return {
      cls:'csh-rec-warn', title:'ثبّت الحمل',
      text:'لا تزود الحمل الآن. حافظ على الجهد المعتدل وراقب النوم والإجهاد والأداء في التقييم القادم.'
    };
    if (previousLoad > 0 && weeklyLoad > previousLoad * 1.25) return {
      cls:'csh-rec-warn', title:'ثبّت الحمل وراقب التراكم',
      text:'الحمل الأسبوعي أعلى بأكثر من 25% من الأسبوع السابق. تجنب زيادة الحجم والشدة معًا، وراجع اتجاه الأداء والاستشفاء.'
    };
    if (score >= 80 && Number(entry.performance) >= 7 && Number(entry.fatigue) <= 4 &&
        Number(entry.soreness) <= 4 && Number(entry.pain) === 0) return {
      cls:'csh-rec-good', title:'يمكن التفكير في زيادة تدريجية',
      text:'المؤشرات جيدة. زد متغيرًا واحدًا فقط وبخطوة صغيرة (مثل تكرار أو وزن بسيط)، بشرط ثبات التقنية وعدم ظهور ألم.'
    };
    return {
      cls:'csh-rec-warn', title:'استمر دون زيادة حاليًا',
      text:'البيانات لا تبرر زيادة واضحة. كرر التقييم وسجل الحصص بانتظام قبل تغيير الحمل.'
    };
  }

  function saveCheckin() {
    const clientId = $('cshRecClient')?.value || selectedClient();
    if (!clientId) { notify('حدد المتدرب أولًا من سجل الأداء أو مقارنة الحجم.'); return; }
    const entry = {
      id:'rc_' + Date.now(), clientId, date:today(),
      sleep:Number($('cshRecSleep')?.value || 0),
      soreness:Number($('cshRecSoreness')?.value || 0),
      fatigue:Number($('cshRecFatigue')?.value || 0),
      pain:Number($('cshRecPain')?.value || 0),
      performance:Number($('cshRecPerformance')?.value || 0),
      note:$('cshRecNote')?.value || ''
    };
    if (!entry.sleep || !entry.soreness || !entry.fatigue || !entry.performance) {
      notify('أكمل تقييم النوم والشد العضلي والإجهاد والأداء.'); return;
    }
    const all = read(KEYS.recovery);
    all.unshift(entry);
    write(KEYS.recovery, all.slice(0, 500));
    render();
    notify('تم حفظ تقييم الاستشفاء');
  }

  function ensureHost() {
    let host = $('trainingIntelligence');
    if (host) return host;
    host = document.createElement('div');
    host.id = 'trainingIntelligence';
    host.style.cssText = 'max-width:1100px;margin:18px auto;padding:0 12px;';
    const anchor = $('logNotes')?.closest('section, .card, .panel') || $('logNotes')?.parentElement;
    if (anchor && anchor.parentElement) anchor.insertAdjacentElement('afterend', host);
    else (document.querySelector('main') || document.body).appendChild(host);
    return host;
  }

  function render() {
    const host = ensureHost();
    if (!host || $('cshRecoveryPanel')) return;
    const clientId = selectedClient();
    const clients = (() => { try { return JSON.parse(localStorage.getItem('csh_clients_v1') || '[]'); } catch (_) { return []; } })();
    const clientOptions = clients.map(c => `<option value="${esc(c.id)}" ${c.id===clientId?'selected':''}>${esc(c.name || 'متدرب')}</option>`).join('');
    const checkins = read(KEYS.recovery).filter(x => !clientId || x.clientId === clientId);
    const latest = checkins[0];
    const loads = read(KEYS.load).filter(x => !clientId || x.clientId === clientId);
    const from = new Date(); from.setDate(from.getDate()-7);
    const weekly = loads.filter(x => new Date((x.date || '')+'T00:00:00') >= from)
      .reduce((sum,x)=>sum+(Number(x.load)||0),0);
    const priorFrom = new Date(); priorFrom.setDate(priorFrom.getDate()-14);
    const previous = loads.filter(x => {
      const d = new Date((x.date || '')+'T00:00:00');
      return d >= priorFrom && d < from;
    }).reduce((sum,x)=>sum+(Number(x.load)||0),0);
    const rec = latest ? recommendation(latest, weekly, previous) : null;
    const panel = document.createElement('section');
    panel.id = 'cshRecoveryPanel';
    panel.className = 'csh-rec-card';
    panel.innerHTML = `
      <h3>الاستشفاء وإدارة الحمل الذكية</h3>
      <p class="csh-rec-muted">سجّل مدة الحصة وRPE للحصة لحساب الحمل الداخلي (الدقائق × RPE)، ثم أدخل تقييم الاستشفاء. النظام يقترح ولا يغيّر البرنامج تلقائيًا.</p>
      <div class="csh-rec-grid">
        <label class="csh-rec-field">المتدرب
          <select id="cshRecClient">${clientOptions || '<option value="">اختر المتدرب من سجل الأداء</option>'}</select>
        </label>
        <label class="csh-rec-field">النوم (1 ضعيف – 5 ممتاز)
          <select id="cshRecSleep"><option value="">اختر</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select>
        </label>
        <label class="csh-rec-field">الشد العضلي (0–10)
          <input id="cshRecSoreness" type="number" min="0" max="10" value="3">
        </label>
        <label class="csh-rec-field">الإجهاد العام (0–10)
          <input id="cshRecFatigue" type="number" min="0" max="10" value="3">
        </label>
        <label class="csh-rec-field">الألم (0–10)
          <input id="cshRecPain" type="number" min="0" max="10" value="0">
        </label>
        <label class="csh-rec-field">الأداء اليوم (1 ضعيف – 10 ممتاز)
          <input id="cshRecPerformance" type="number" min="1" max="10" value="7">
        </label>
      </div>
      <label class="csh-rec-field">ملاحظات (اختياري)
        <input id="cshRecNote" type="text" placeholder="مثال: نوم متقطع أو إجهاد غير معتاد">
      </label>
      <button class="csh-rec-btn" id="cshRecSave" type="button">حفظ تقييم الاستشفاء</button>
      <div class="csh-rec-result">
        <b>الحمل الداخلي آخر 7 أيام:</b> ${weekly} وحدة
        <br><b>الأسبوع السابق:</b> ${previous} وحدة
        ${rec ? `<div class="${rec.cls}" style="margin-top:10px;padding:10px;border:1px solid;border-radius:10px"><b>${rec.title}</b><br>${rec.text}<br><small>درجة الاستشفاء التقديرية: ${scoreRecovery(latest)}/100</small></div>` : '<p class="csh-rec-muted">لا يوجد تقييم استشفاء محفوظ بعد.</p>'}
      </div>
      <p class="csh-rec-muted">مهم: الدرجة أداة متابعة وليست تشخيصًا طبيًا. لا تعتمد على يوم واحد وحده، ولا تتجاهل الألم أو تدهور التقنية.</p>`;
    host.appendChild(panel);
    $('cshRecSave')?.addEventListener('click', saveCheckin);
  }

  function boot() {
    ensureStyles();
    addSessionFields();
    hookSave();
    render();
  }

  document.addEventListener('DOMContentLoaded', boot);
  boot();
  const observer = new MutationObserver(() => {
    addSessionFields();
    hookSave();
    const host = $('trainingIntelligence');
    if (!host || !$('cshRecoveryPanel')) render();
  });
  observer.observe(document.documentElement, {childList:true,subtree:true});
})();
