// Service Worker for 鹿児島学童クラブ PWA
// キャッシュ戦略: ネットワーク優先、オフラインはキャッシュからフォールバック

const CACHE_NAME = 'gakudo-cache-v1';
const OFFLINE_URLS = [
  '/',
  '/manifest.json',
];

// インストール時: 基本ページをキャッシュ
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_URLS))
  );
  self.skipWaiting();
});

// アクティベート時: 古いキャッシュを削除
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// フェッチ: ネットワーク優先、失敗したらキャッシュ
self.addEventListener('fetch', (event) => {
  // API リクエストはキャッシュしない
  if (event.request.url.includes('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        // 成功したらキャッシュに保存
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
