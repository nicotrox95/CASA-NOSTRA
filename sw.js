const C='cn-v3';
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

// Stesso config di index.html (serve alle notifiche push con l'app chiusa)
firebase.initializeApp({
  apiKey: "AIzaSyAq5mKZitfvQnLzAectINewg6FljGfXyqo",
  authDomain: "casanostra-db7c3.firebaseapp.com",
  projectId: "casanostra-db7c3",
  storageBucket: "casanostra-db7c3.firebasestorage.app",
  messagingSenderId: "190944947892",
  appId: "1:190944947892:web:cdc10f6b2abcafd7d931e1"
});

const messaging = firebase.messaging();
// notify.js invia messaggi "solo dati" (payload.data): leggiamo titolo e testo da lì
messaging.onBackgroundMessage((payload) => {
  const n = payload.notification || {}, d = payload.data || {};
  self.registration.showNotification(n.title || d.title || 'Casa Nostra', {
    body: n.body || d.body || 'Hai una nuova scadenza o un impegno',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || undefined
  });
});

// Toccando la notifica si apre (o si porta in primo piano) l'app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      return self.clients.openWindow('./');
    })
  );
});

// Librerie per codici a barre e QR: messe in cache per mostrare le carte fedeltà anche senza rete
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(C).then(async c => {
      await c.addAll(['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']).catch(() => {});
      await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'no-cors' })).catch(() => {})));
    })
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Librerie CDN: prima la cache (veloce e offline), aggiornate in background
  if (LIBS.includes(req.url)) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(r => {
          if (r && (r.ok || r.type === 'opaque')) { const x = r.clone(); caches.open(C).then(c => c.put(req, x)); }
          return r;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // File dell'app: prima la rete, se manca la rete l'ultima copia salvata
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(r => {
      if (r && r.ok && r.type === 'basic') { const x = r.clone(); caches.open(C).then(c => c.put(req, x)); }
      return r;
    }).catch(() =>
      caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
    )
  );
});
