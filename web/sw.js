// يفتح التطبيق دون إنترنت: ملفات التطبيق من الشبكة أولًا (فيصل كل تحديث)، ومن الحفظ إن انقطعت.
// صور المصحف يحفظها التطبيق نفسه (page_backend_web.dart)، وبيانات الحساب لا تُحفظ هنا أبدًا.
const CACHE = 'app-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const font = url.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || (url.origin !== self.location.origin && !font)) return;
  e.respondWith(handle(e.request, url, font));
});

self.addEventListener('message', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  for (const u of new Set(e.data.map((x) => x.split('?')[0]))) {
    if (new URL(u).origin !== self.location.origin || await cache.match(u)) continue;
    await cache.add(u).catch(() => {});
  }
})()));

// تنبيه من الخادم (supabase/functions/push). الآيفون يوقف الاشتراك إن وصل تنبيه ولم يُعرض.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch (_) { /* نعرض العنوان وحده */ }
  e.waitUntil(self.registration.showNotification(d.title || 'وِرد قالون', {
    body: d.body || '', tag: d.tag, dir: 'rtl', lang: 'ar', icon: 'icons/icon-192.png',
    data: d.group_id || d.kind === 'feedback' || d.kind === 'reply' ? `${d.kind}|${d.group_id || '-'}` : null,
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const open = e.notification.data;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = all.find((c) => c.url.startsWith(self.registration.scope));
    if (!client) return self.clients.openWindow(open ? `./?open=${encodeURIComponent(open)}` : './');
    if (open) client.postMessage(open);
    return client.focus();
  })());
});

async function handle(req, url, font) {
  const cache = await caches.open(CACHE);
  // رمز الدعوة في الرابط، أو رقم منع التخزين، لا يغيّر الملف
  const key = url.origin + url.pathname;
  if (font) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  try {
    const res = await fetch(req, font ? {} : { cache: 'no-cache' });
    if (res.ok) await cache.put(key, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw err;
  }
}
