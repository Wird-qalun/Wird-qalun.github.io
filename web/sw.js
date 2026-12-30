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
