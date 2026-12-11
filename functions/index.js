const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');

initializeApp();
const XAI_API_KEY = defineSecret('XAI_API_KEY');
const ALLOWED_ORIGINS = [
  'https://dhdhdhdhdhdhdh62-debug.github.io',
  'https://dhdhdhdhdhdhdh62-debug.github.io/coach-shshtawi',
];
const rateWindow = new Map();

function send(res, status, body) {
  res.status(status).set('Cache-Control', 'no-store').json(body);
}
function safeString(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
function cors(req, res) {
  const origin = req.get('origin') || '';
  if (origin === 'https://dhdhdhdhdhdhdh62-debug.github.io') {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Max-Age', '3600');
  }
  if (req.method === 'OPTIONS') { res.status(204).send(''); return true; }
  if (origin && origin !== 'https://dhdhdhdhdhdhdh62-debug.github.io') { send(res, 403, { error: 'مصدر الطلب غير مسموح.' }); return true; }
  return false;
}
function rateLimited(uid) {
  const now = Date.now();
  const old = rateWindow.get(uid);
  if (old && now - old.started < 60000) {
    if (old.count >= 12) return true;
    old.count += 1;
  } else rateWindow.set(uid, { started: now, count: 1 });
  if (rateWindow.size > 5000) for (const [key, val] of rateWindow) if (now - val.started > 120000) rateWindow.delete(key);
  return false;
}
function validTid(tid) { return /^[a-z0-9]{16,40}$/.test(tid); }
async function authorize(req) {
  const authHeader = req.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) throw Object.assign(new Error('سجّل الدخول ثم حاول مجددًا.'), { status: 401 });
  let decoded;
  try { decoded = await getAuth().verifyIdToken(match[1]); }
  catch (_) { throw Object.assign(new Error('انتهت صلاحية تسجيل الدخول؛ أعد فتح التطبيق.'), { status: 401 }); }
  const coach = String(decoded.email || '').toLowerCase() === 'taiso0n21o@gmail.com'
    && decoded.firebase?.sign_in_provider !== 'anonymous';
  return { decoded, coach };
}
async function getTraineeContext(tid) {
  const db = getFirestore();
  const traineeSnap = await db.doc(`trainees/${tid}`).get();
  const trainee = traineeSnap.exists ? traineeSnap.data() : {};
  const logSnap = await db.collection(`trainees/${tid}/logs`).orderBy('createdAt', 'desc').limit(12).get();
  const recent = logSnap.docs.map(doc => {
    const x = doc.data();
    return {
      kind: safeString(x.kind, 24), date: safeString(x.date, 24),
      exercise: safeString(x.exercise || x.name, 80),
      weight: Number(x.weight) || null, reps: Number(x.reps) || null,
      sets: Number(x.sets) || null, goal: safeString(x.goal, 80),
      pain: safeString(x.pain, 160), water: Number(x.water) || null,
      sleep: Number(x.sleep) || null,
    };
  });
  const raw = trainee.program || {};
  const program = {
    name: safeString(raw.name, 80),
    days: Array.isArray(raw.days) ? raw.days.slice(0, 8).map(day => ({
      name: safeString(day.name || day.title, 80),
      exercises: Array.isArray(day.items) ? day.items.slice(0, 12).map(item => ({
        name: safeString(item.name || item.exercise, 80),
        sets: safeString(String(item.sets ?? ''), 24),
        reps: safeString(String(item.reps ?? ''), 24),
      })) : [],
    })) : [],
  };
  return { name: safeString(trainee.name, 80), goal: trainee.goal || {}, program, recent };
}
function parseJsonText(text) {
  let cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{'); const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) cleaned = cleaned.slice(start, end + 1);
  return JSON.parse(cleaned);
}
async function xai(messages, maxTokens = 700) {
  const response = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${XAI_API_KEY.value()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'grok-4.7', messages, temperature: 0.2, max_tokens: maxTokens }),
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('xAI request failed', response.status, JSON.stringify(data).slice(0, 1000));
    throw Object.assign(new Error('تعذر الاتصال بخدمة الذكاء الاصطناعي؛ حاول بعد قليل.'), { status: 502 });
  }
  const content = data.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(x => x.text || '').join('\n');
  throw Object.assign(new Error('وصل رد غير مفهوم من خدمة الذكاء الاصطناعي.'), { status: 502 });
}
function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 12).map(item => ({
    name: safeString(item?.name, 70), grams: Math.round(Number(item?.grams) || 0),
    kcal: Math.round(Number(item?.kcal) || 0), p: Math.round(Number(item?.p) || 0),
    c: Math.round(Number(item?.c) || 0), f: Math.round(Number(item?.f) || 0),
  })).filter(x => x.name && x.grams > 0 && x.kcal >= 0);
}

exports.coachAI = onRequest({
  region: 'us-central1',
  timeoutSeconds: 60,
  memory: '512MiB',
  maxInstances: 4,
  secrets: [XAI_API_KEY],
  cors: ['https://dhdhdhdhdhdhdh62-debug.github.io'],
}, async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return send(res, 405, { error: 'استخدم POST فقط.' });
  try {
    const { decoded, coach } = await authorize(req);
    const type = safeString(req.body?.type, 24);
    const tid = safeString(req.body?.tid, 40);
    if (!validTid(tid)) return send(res, 400, { error: 'معرّف المتدرب غير صالح.' });
    if (!coach) {
      if (decoded.firebase?.sign_in_provider !== 'anonymous') return send(res, 403, { error: 'هذا الحساب غير مخوّل.' });
      const db = getFirestore();
      const member = await db.doc(`trainees/${tid}/members/${decoded.uid}`).get();
      const linkAccess = await db.doc(`trainees/${tid}/linkAccess/status`).get();
      if (!member.exists && !(linkAccess.exists && linkAccess.data().enabled === true)) return send(res, 403, { error: 'رابط المتدرب غير مفعّل لهذا الحساب.' });
    } else {
      return send(res, 403, { error: 'استخدم حساب المتدرب لإرسال أسئلة المساعد.' });
    }
    if (rateLimited(decoded.uid)) return send(res, 429, { error: 'وصلت للحد المؤقت؛ انتظر دقيقة ثم حاول.' });
    const context = await getTraineeContext(tid);
    if (type === 'question') {
      const question = safeString(req.body?.question, 800);
      if (!question) return send(res, 400, { error: 'السؤال فارغ.' });
      const draft = await xai([
        { role: 'system', content: 'أنت مساعد تدريب وتغذية عام لمتدرب في مصر. أجب بالعربية المصرية الواضحة وباختصار (حد أقصى 180 كلمة). استخدم البرنامج والسجل المرفقين عند صلتهما، لكن يمكنك تقديم نصيحة عامة آمنة إذا لم توجد إجابة فيهما. لا تخترع تفاصيل برنامج غير موجودة. إذا فات تمرين، لا توصي بمضاعفة الجرعة أو جمع حصتين شاقتين؛ اقترح استئناف الجدول أو تحريك الحصة حسب التعافي واسأل الكابتن عند تضارب الأيام. لا تشخّص ولا تصف علاجًا؛ عند ألم حاد/إصابة أو حالة طبية، أوقف ما يسبب الألم ووجّه للتواصل مع الكابتن ومختص صحي. وضّح أن الرد مسودة تحتاج موافقة الكابتن.' },
        { role: 'user', content: `بيانات المتدرب وبرنامجه وسجله (قد تكون ناقصة): ${JSON.stringify(context).slice(0, 12000)}\n\nسؤال المتدرب: ${question}` },
      ]);
      return send(res, 200, { draft: safeString(draft, 1800) });
    }
    if (type === 'meal_image') {
      const image = safeString(req.body?.image, 5_500_000);
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return send(res, 400, { error: 'الصورة غير صالحة أو حجمها كبير.' });
      const text = await xai([
        { role: 'system', content: 'قدّر مكونات وكمية الطعام الظاهرة في الصورة تقديرًا تقريبيًا فقط. لا تدّعِ دقة غير ممكنة من صورة واحدة. أعد JSON صالحًا فقط بالشكل {"items":[{"name":"...","grams":100,"kcal":150,"p":10,"c":20,"f":5}],"note":"..."}. السعرات والماكروز لكل عنصر بالكمية المذكورة، ويفضّل العناصر القابلة للتصحيح من المدرب. لا تضع نصًا خارج JSON.' },
        { role: 'user', content: [
          { type: 'text', text: 'حلل الوجبة الظاهرة. إن لم تكن صورة طعام واضحة، أعد items فارغة واشرح ذلك في note. هذا تقدير غذائي غير طبي وسيُراجع من الكابتن.' },
          { type: 'image_url', image_url: { url: image } },
        ] },
      ], 700);
      let result;
      try { result = parseJsonText(text); } catch (_) { throw Object.assign(new Error('لم أستطع استخراج تقدير واضح من الصورة. جرّب صورة أوضح.'), { status: 422 }); }
      const items = cleanItems(result.items);
      if (!items.length) return send(res, 422, { error: safeString(result.note, 200) || 'الصورة غير واضحة كفاية لتقدير الوجبة.' });
      return send(res, 200, { items, note: safeString(result.note, 240) || 'تقدير بصري تقريبي؛ راجعه مع الكابتن.' });
    }
    if (type === 'meal_text') {
      const description = safeString(req.body?.text, 800);
      if (!description) return send(res, 400, { error: 'اكتب مكونات الوجبة والكمية.' });
      const text = await xai([
        { role: 'system', content: 'قدّر السعرات والماكروز من وصف الطعام والكمية. أعد JSON صالحًا فقط بالشكل {"items":[{"name":"...","grams":100,"kcal":150,"p":10,"c":20,"f":5}],"note":"..."}. كل القيم تقديرية. عند نقص الكمية، اذكر افتراضًا مختصرًا في note ولا تختلق دقة.' },
        { role: 'user', content: `وصف الطعام: ${description}` },
      ], 700);
      let result;
      try { result = parseJsonText(text); } catch (_) { throw Object.assign(new Error('تعذر فهم تقدير الوجبة.'), { status: 502 }); }
      const items = cleanItems(result.items);
      if (!items.length) return send(res, 422, { error: 'اكتب تفاصيل أوضح عن الكمية ومكونات الوجبة.' });
      return send(res, 200, { items, note: safeString(result.note, 240) });
    }
    return send(res, 400, { error: 'نوع الطلب غير مدعوم.' });
  } catch (error) {
    const status = Number(error.status) || 500;
    if (status >= 500) console.error('coachAI failed', error);
    return send(res, status, { error: status >= 500 ? 'حصل عطل مؤقت بالخدمة؛ حاول بعد قليل.' : safeString(error.message, 240) });
  }
});
  
