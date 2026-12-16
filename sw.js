/* Service worker : cache d'abord (rapide sur réseau faible, économe en batterie).
   Mise à jour en arrière-plan au plus une fois toutes les 6 heures. API externes : réseau direct, sauf Leaflet et le SDK Firebase (cache). Firestore et l'authentification passent toujours par le réseau. */
const CACHE = 'szcc-v10';
const ASSETS = ['./', 'index.html', 'app.js', 'data.js', 'map.json', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/mynita.png'];
// Bibliothèque de carte (cdnjs) : mise en cache à l’installation, sans bloquer l’installation si le réseau échoue
const CDN = ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js', 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css',
  // Firebase (comptes et synchronisation) : version figée, vérifiée par SRI dans app.js
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js'];
const cdnCache = c => Promise.allSettled(CDN.map(u => c.match(u).then(h => h || c.add(new Request(u, {mode: 'cors', credentials: 'omit'})))));
// La carte (≈ 475 Ko) ne change qu’avec une nouvelle version du cache : pas de re-téléchargement toutes les 6 h. Leaflet : mis en cache une seule fois.
const REFRESH = ASSETS.filter(a => !/map\.json/.test(a));
let lastRefresh = 0;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS).then(() => cdnCache(c))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function refresh() {
  if (Date.now() - lastRefresh < 6 * 3600e3) return;
  lastRefresh = Date.now();
  caches.open(CACHE).then(c => Promise.all(REFRESH.map(a => fetch(a, {cache: 'no-cache'}).then(r => r.ok && c.put(a, r)).catch(() => {}))).then(() => cdnCache(c)));
}

self.addEventListener('message', e => {
  if (e.data === 'precache') { lastRefresh = 0; refresh(); }
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (CDN.includes(u.href)) {
    e.respondWith(caches.match(u.href).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(u.href, c)); } return r; })));
    return;
  }
  if (u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.match(key, {ignoreSearch: true}).then(hit => {
    if (hit) { refresh(); return hit; }
    return fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return r; });
  }));
});
