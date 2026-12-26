/* Offline file of the Tester dash. Raise VERSION with every change (tools/build.js does it). */
const PREFIX = 'tester-dash-', VERSION = PREFIX + '1.9';     // never "scanner-" or "dashboard-": those belong to the other pages on this address
const FILES = ["./","index.html","map.svg","manifest.webmanifest","../scanner/logo.png","../scanner/icon-192.png","../scanner/icon-512.png","../lib/bridge.js","../lib/rules.js","../lib/stats.js","../lib/sample.js","../lib/mods.js","../mods/01-sync-newest.js","../mods/02-one-sign-in.js","../mods/03-roll-call.js","../mods/04-announcements.js","../mods/05-requests.js","../mods/06-time-at-post.js","../mods/07-situation-report.js","../mods/08-activity-log.js","../mods/09-heat-and-rain.js","../mods/10-who-is-where.js","../mods/11-screen.js","../mods/12-practice-day.js","../lib/fb/firebase-app.js","../lib/fb/firebase-auth.js","../lib/fb/firebase-firestore.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
