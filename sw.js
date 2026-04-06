// ============================================================
// Service Worker — 离线缓存 + PWA 支持
// ============================================================
const CACHE_NAME = 'excel-ocr-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// CDN 资源（识别引擎体积大，按需缓存）
const CDN_CACHE = 'excel-ocr-cdn-v1';

// 安装 SW，预缓存本地资源
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
});

// 激活，清理旧缓存
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME && k !== CDN_CACHE)
            .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// 拦截请求：优先缓存，CDN 资源网络优先
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // CDN 资源：网络优先 → 缓存兜底
  if (url.includes('cdn.jsdelivr.net') || url.includes('tesseract')) {
    event.respondWith(
      fetch(event.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CDN_CACHE).then(c => c.put(event.request, clone));
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // 本地资源：缓存优先 → 网络兜底
  event.respondWith(
    caches.match(event.request).then(cached => {
      return cached || fetch(event.request).then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return res;
      });
    })
  );
});
