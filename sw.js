// ใช้ไฟล์ล่าสุดจากเว็บก่อน ถ้าไม่มีอินเทอร์เน็ตใช้ไฟล์ที่เก็บไว้ (ไม่มีข้อมูลผู้ป่วยในนี้)
const C = 'burnpi-v1', F = ['./', 'app.js', 'logic.js', 'local.js', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(async () => await (await caches.open(C)).match(e.request, { ignoreSearch: true }) || Response.error()));
});
