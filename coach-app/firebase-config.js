/* إعداد Firebase للواجهة العامة — لا يحتوي على مفاتيح خادم سرية. */
const firebaseConfig = {
  apiKey: "AIzaSyAehRoeNAtfMpwiqcePoIWG5snBj-DBzOQ",
  authDomain: "coach-shshtawy.firebaseapp.com",
  projectId: "coach-shshtawy",
  storageBucket: "coach-shshtawy.firebasestorage.app",
  messagingSenderId: "770758423675",
  appId: "1:770758423675:web:75903a4bec473b35b11ede"
};

// الاسمان مدعومان لأن النسخ الحالية من الصفحتين تستخدم FIREBASE_CONFIG.
window.firebaseConfig = firebaseConfig;
window.FIREBASE_CONFIG = firebaseConfig;
window.CSH_VAPID_KEY = 'BPLB9skhXt8u3EVNPMF64z49I77VdUVfuNDtqQ3u84kzMcx5qKRU4Or-wzZJVN_ozh4oXCHDhL0zkdVTpOXMynM';

/* Firestore بكاش دائم (IndexedDB): القراءة والكتابة تشتغل أوفلاين وتتزامن لما النت يرجع.
   كل الملفات لازم تنادي cshDb بدل getFirestore عشان أول استدعاء هو اللي يفعّل الكاش. */
(function(){
  const cache=new WeakMap();
  window.cshDb=function(Fs,app){
    if(cache.has(app))return cache.get(app);
    let db;
    try{
      db=Fs.initializeFirestore(app,{localCache:Fs.persistentLocalCache({tabManager:Fs.persistentMultipleTabManager()})});
    }catch(e){
      db=Fs.getFirestore(app);
    }
    cache.set(app,db);
    return db;
  };
})();
