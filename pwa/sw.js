// 鹿児島学童クラブ お知らせアプリ - Service Worker
// ページのキャッシュを行い、オフラインでも基本表示できるようにします

var CACHE_NAME = 'kagoshima-gakudo-v1';
var CACHE_URLS = [
  './',
  './index.html',
  './manifest.json'
];

// インストール時：基本ファイルをキャッシュ
self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(CACHE_URLS);
    })
  );
});

// アクティベート時：古いキャッシュを削除
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(key) {
          return key !== CACHE_NAME;
        }).map(function(key) {
          return caches.delete(key);
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

// フェッチ：キャッシュ優先（ネットワークにフォールバック）
self.addEventListener('fetch', function(event) {
  // OneSignal関連のリクエストはそのままスルー
  if (event.request.url.includes('onesignal')) return;

  event.respondWith(
    caches.match(event.request).then(function(cached) {
      if (cached) return cached;
      return fetch(event.request).then(function(response) {
        // 成功したレスポンスをキャッシュに追加
        if (response && response.status === 200 && response.type === 'basic') {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(event.request, clone);
          });
        }
        return response;
      });
    }).catch(function() {
      // オフライン時：index.htmlを返す
      return caches.match('./index.html');
    })
  );
});

// プッシュ通知受信（OneSignalが処理するが、念のためフォールバック）
self.addEventListener('push', function(event) {
  if (!event.data) return;
  try {
    var data = event.data.json();
    var title = data.title || '鹿児島学童クラブ';
    var body  = data.body  || data.message || '';
    event.waitUntil(
      self.registration.showNotification(title, {
        body: body,
        icon: './icon-192.png',
        badge: './icon-192.png'
      })
    );
  } catch(e) {
    console.warn('push event parse error:', e);
  }
});
