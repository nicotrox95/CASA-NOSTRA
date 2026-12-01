const C='cn-v2';
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

// INCOLLA QUI LO STESSO CONFIG DI index.html PER LE NOTIFICHE PUSH IN BACKGROUND
firebase.initializeApp({
  apiKey: "AIzaSyAq5mKZitfvQnLzAectINewg6FljGfXyqo",
  authDomain: "casanostra-db7c3.firebaseapp.com",
  projectId: "casanostra-db7c3",
  storageBucket: "casanostra-db7c3.firebasestorage.app",
  messagingSenderId: "190944947892",
  appId: "1:190944947892:web:cdc10f6b2abcafd7d931e1"
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'Casa Nostra';
  const options = {
    body: payload.notification?.body || 'Hai una nuova scadenza o un impegno',
    icon: 'icon-192.png',
    badge: 'icon-192.png'
  };
  self.registration.showNotification(title, options);
});

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'index.html', 'manifest.webmanifest'])));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const x = r.clone();
      caches.open(C).then(c => c.put(e.request, x));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
