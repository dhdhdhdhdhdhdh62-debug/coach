/* ============================================================
   نظام أنيميشن التمارين — يعمل في التطبيقات الثلاثة
   يكتشف لوحة تفاصيل التمرين تلقائيًا ويحقن مشغل الفيديو.
   التسمية: exercises-media/ex-<id>.mp4
   ============================================================ */
(function(){
  'use strict';
  if (typeof EXERCISES === 'undefined' || !Array.isArray(EXERCISES)) return;

  var IN_APP = /\/(coach-app|trainee-app)\//.test(location.pathname);
  var MEDIA_BASE = IN_APP ? '../exercises-media/' : 'exercises-media/';
  var HANDLED = 'data-exanim';

  var urlFor = function(id){ return MEDIA_BASE + 'ex-' + id + '.mp4'; };
  var hasAnim = function(id){
    // إذا وُجد ملف الخريطة استخدمه، وإلا افترض أن الملف موجود بالتسمية القياسية
    return true;
  };

  /* ---------- بناء مشغل الفيديو ---------- */
  function buildPlayer(ex){
    var wrap = document.createElement('div');
    wrap.className = 'ex-anim-player';
    wrap.style.cssText = 'margin:12px 0;border-radius:14px;overflow:hidden;background:#0d1117;position:relative;';

    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('playsinline','');
    v.style.cssText = 'width:100%;display:block;max-height:340px;';
    v.dataset.src = urlFor(ex.id);

    var bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:8px;align-items:center;padding:8px 10px;background:#161b22;flex-wrap:wrap;';
    function btn(label, title){
      var b = document.createElement('button');
      b.textContent = label; b.title = title||label;
      b.style.cssText = 'background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:6px 12px;font-size:14px;cursor:pointer;';
      return b;
    }
    var play = btn('▶ تشغيل','تشغيل / إيقاف');
    var replay = btn('↺ إعادة','إعادة من البداية');
    var speed = document.createElement('select');
    [0.5,1,1.5].forEach(function(s){
      var o = document.createElement('option'); o.value = s;
      o.textContent = s + 'x'; if(s===1) o.selected = true; speed.appendChild(o);
    });
    speed.style.cssText = 'background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:6px;font-size:14px;';
    var full = btn('⛶ ملء الشاشة','ملء الشاشة');

    play.onclick = function(){ if(v.paused){ v.play(); play.textContent='⏸ إيقاف'; } else { v.pause(); play.textContent='▶ تشغيل'; } };
    replay.onclick = function(){ v.currentTime = 0; v.play(); play.textContent='⏸ إيقاف'; };
    speed.onchange = function(){ v.playbackRate = parseFloat(speed.value); };
    full.onclick = function(){ if(v.requestFullscreen) v.requestFullscreen(); else if(v.webkitEnterFullscreen) v.webkitEnterFullscreen(); };
    v.addEventListener('ended', function(){ play.textContent='▶ تشغيل'; });

    bar.appendChild(play); bar.appendChild(replay);
    var sl = document.createElement('label'); sl.style.color='#8b949e'; sl.style.fontSize='13px';
    sl.textContent = 'السرعة '; sl.appendChild(speed); bar.appendChild(sl);
    bar.appendChild(full);

    /* رقائق العضلات العاملة */
    var chips = document.createElement('div');
    chips.style.cssText = 'padding:8px 10px;background:#161b22;font-size:13px;color:#c9d1d9;display:flex;gap:6px;flex-wrap:wrap;';
    function chip(t, main){
      var c = document.createElement('span');
      c.textContent = t;
      c.style.cssText = 'padding:3px 10px;border-radius:999px;' + (main
        ? 'background:rgba(249,171,0,.15);border:1px solid #f9ab00;color:#ffd866;'
        : 'background:rgba(88,166,255,.12);border:1px solid #58a6ff;color:#79c0ff;');
      return c;
    }
    chips.appendChild(chip('الأساسية: ' + ex.primary, true));
    if (ex.secondary && ex.secondary !== '—') chips.appendChild(chip('مساعدة: ' + ex.secondary, false));

    wrap.appendChild(v); wrap.appendChild(bar); wrap.appendChild(chips);
    return wrap;
  }

  /* ---------- تحميل كسول: لا يُحمّل الفيديو إلا عند الاقتراب من الشاشة ---------- */
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if (en.isIntersecting){
        var v = en.target;
        if (!v.src && v.dataset.src){ v.src = v.dataset.src; v.load(); }
        io.unobserve(v);
      }
    });
  }, {rootMargin:'200px'}) : null;

  /* ---------- مطابقة لوحة التفاصيل مع التمرين ---------- */
  function matchExercise(panelText){
    var best = null, bestLen = 0;
    for (var i = 0; i < EXERCISES.length; i++){
      var e = EXERCISES[i], names = [e.en, e.ar, e.alias, e.eg];
      for (var j = 0; j < names.length; j++){
        var n = (names[j]||'').trim();
        if (n.length >= 4 && panelText.indexOf(n) !== -1 && n.length > bestLen){ best = e; bestLen = n.length; }
      }
    }
    return best;
  }

  /* ---------- الحقن عند فتح تفاصيل تمرين ---------- */
  function tryInject(){
    // لوحة التفاصيل تحتوي دائمًا على عنوان "وضع البداية"
    var nodes = document.querySelectorAll('h1,h2,h3,h4,strong,div,section');
    for (var i = 0; i < nodes.length; i++){
      var n = nodes[i];
      if (n.querySelector && n.querySelector('['+HANDLED+']')) continue;
      var txt = n.textContent || '';
      if (txt.indexOf('وضع البداية') === -1) continue;
      var panel = n.closest('div,section,article') || n.parentElement;
      if (!panel || panel.getAttribute(HANDLED)) continue;
      var ex = matchExercise(txt);
      if (!ex) continue;
      var player = buildPlayer(ex);
      panel.setAttribute(HANDLED,'1');
      panel.insertBefore(player, panel.firstChild);
      var vid = player.querySelector('video');
      if (io) io.observe(vid); else { vid.src = vid.dataset.src; vid.load(); }
      return; /* تمرين واحد في كل دورة */
    }
  }

  var t = null;
  var mo = new MutationObserver(function(){
    clearTimeout(t); t = setTimeout(tryInject, 120);
  });
  mo.observe(document.body, {childList:true, subtree:true});
  document.addEventListener('DOMContentLoaded', tryInject);
  tryInject();
})();
