// Apka działa bez internetu: najpierw sieć (świeża wersja), potem kopia z telefonu.
const C = 'mata-4', CORE = ['./', 'index.html', 'style.css', 'narzedzia/szkielet.js', 'ruch3d.js', 'pozy.js', 'postac.bin', 'data.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-180.png'];
const FONT = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Gabarito:wght@600;700;800&display=swap';
const fonts = async c => { const r = await fetch(FONT), t = await r.clone().text(); await c.put(FONT, r); await c.addAll([...new Set([...t.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))]); };
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(CORE).then(() => fonts(c).catch(() => {}))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mata-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  const net = () => (font ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; });
  e.respondWith(font ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
