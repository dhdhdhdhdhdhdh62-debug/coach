/* Coach Shshtawy — FCM browser adapter
 * لا يطلب إذن الإشعارات تلقائيًا؛ استدعِ CSHPush.enable() بعد ضغط المستخدم على زر.
 */
const CSH_FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

async function cshGetPushToken() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    throw new Error('المتصفح لا يدعم إشعارات الهاتف');
  }
  if (!window.FIREBASE_CONFIG || !window.CSH_VAPID_KEY) {
    throw new Error('إعدادات الإشعارات غير مكتملة');
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('تم رفض إذن الإشعارات');

  const registration = await navigator.serviceWorker.ready;
  const [{ getApps, initializeApp }, { getMessaging, getToken, onMessage }] = await Promise.all([
    import(CSH_FB + 'firebase-app.js'),
    import(CSH_FB + 'firebase-messaging.js')
  ]);
  const app = getApps().length ? getApps()[0] : initializeApp(window.FIREBASE_CONFIG);
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: window.CSH_VAPID_KEY,
    serviceWorkerRegistration: registration
  });
  if (!token) throw new Error('لم يتم إنشاء رمز الجهاز');

  localStorage.setItem('csh_fcm_token', token);
  localStorage.setItem('csh_fcm_enabled_at', new Date().toISOString());
  window.dispatchEvent(new CustomEvent('csh:push-ready', { detail: { token } }));
  onMessage(messaging, payload => {
    const n = payload.notification || {};
    window.dispatchEvent(new CustomEvent('csh:push-message', {
      detail: { title: n.title || 'Coach Shshtawy', body: n.body || '', data: payload.data || {} }
    }));
  });
  return token;
}

window.CSHPush = {
  enable: cshGetPushToken,
  getToken: () => localStorage.getItem('csh_fcm_token') || '',
  getEnabledAt: () => localStorage.getItem('csh_fcm_enabled_at') || '',
  isSupported: () => 'Notification' in window && 'serviceWorker' in navigator
};

window.addEventListener('csh:enable-push', () => {
  cshGetPushToken().catch(error => {
    window.dispatchEvent(new CustomEvent('csh:push-error', { detail: { error } }));
  });
});
