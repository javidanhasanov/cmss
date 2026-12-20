// CarboxMol Scientific Society (CMSS) - PWA Service Worker (v5.1.3 Native BioMeet Pro 20-100p 1-Hour Endurance Hardening)
// Versiya: 5.1.3

const CACHE_VERSION = 'cmss-scientific-society-v5.1.3';
const CORE_CACHE = `core-${CACHE_VERSION}`;
const RUNTIME_CACHE = `runtime-${CACHE_VERSION}`;

// Lean App Shell ONLY — installs in <1s without flooding first-visit bandwidth;
// heavy feature modules (3Dmol, BioMeet, Bioconductor, Portals, PDFs, Photos) cache on demand in RUNTIME_CACHE.
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './404.html',
  './manifest.webmanifest',
  './version.json',
  './css/tailwind.min.css',
  './css/style.css',
  './js/core/event-bus.js',
  './js/core/task-scheduler.js',
  './js/core/perf-monitor.js',
  './js/core/module-loader.js',
  './js/core/state-store.js',
  './js/core/search-engine.js',
  './js/core/cloud-sync.js',
  './js/core/email-notifier.js',
  './js/core/router.js',
  './js/core/crypto-vault.js',
  './js/data.js',
  './js/db.js',
  './js/security.js',
  './js/app.js',
  './js/seo-responsive-engine.js',
  './js/i18n.js',
  './js/pwa.js',
  './favicon.ico',
  './favicon-32x32.png',
  './assets/images/cmss_logo.png',
  './assets/images/backgrounds/cmss-seal-bg-1x.avif',
  './assets/images/backgrounds/cmss-seal-bg-1x.webp'
];

// 1. QURAŞDIRMA (INSTALL)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE).then(async (cache) => {
      const cachePromises = PRECACHE_ASSETS.map((url) => {
        return cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
          console.warn(`[PWA SW] Precache bildirişi (${url}):`, err.message);
        });
      });
      await Promise.all(cachePromises);
      return self.skipWaiting(); // Dərhal yeni versiyaya keç
    })
  );
});

// 2. AKTİVLƏŞDİRMƏ (ACTIVATE)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CORE_CACHE && name !== RUNTIME_CACHE) {
            console.log(`[PWA SW] Köhnə keş təmizləndi: ${name}`);
            return caches.delete(name);
          }
        })
      );
    }).then(() => {
      return self.clients.claim(); // Bütün aktiv pəncərələri dərhal idarəetməyə götür
    }).then(() => {
      // Bütün açıq pəncərələrə və PWA-lara yeni versiyanın aktivləşdiyini xəbər ver
      return self.clients.matchAll({ type: 'window' }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ action: 'SW_ACTIVATED', version: CACHE_VERSION });
        });
      });
    })
  );
});

// 3. ŞƏBƏKƏ VƏ KEŞ SORĞULARININ İDARƏ EDİLMƏSİ (FETCH)
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Yalnız GET sorğularını idarə et
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) {
    return;
  }
  const isSameOrigin = url.origin === self.location.origin;

  // Real-time bulud sinxronizasiya şini (ntfy.sh), BioMeet Pro MQTT brokerləri, SSE axınları və API sorğuları HEÇ VAXT keşlənməməlidir!
  if (
    url.hostname === 'ntfy.sh' ||
    url.hostname.endsWith('.ntfy.sh') ||
    url.hostname === 'broker.emqx.io' ||
    url.hostname === 'broker.hivemq.com' ||
    url.hostname === 'mqtt.eclipseprojects.io' ||
    url.pathname.startsWith('/api/') ||
    (request.headers.get('accept') || '').includes('text/event-stream')
  ) {
    return;
  }

  // 0) VERSION.JSON və MEMBERS_REGISTRY.JSON - Həmişə ən son versiyanı şəbəkədən yoxla (no-store) və oflayn üçün kanonik açarda saxla
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/data/members_registry.json')) {
    const canonicalCacheKey = url.pathname.endsWith('/data/members_registry.json') ? './data/members_registry.json' : './version.json';
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CORE_CACHE).then((cache) => cache.put(canonicalCacheKey, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          return (await caches.match(canonicalCacheKey)) || (await caches.match(request)) || new Response('{"offline": true}', { headers: { 'Content-Type': 'application/json' } });
        })
    );
    return;
  }

  // A) NAVİQASİYA SORĞULARI (HTML səhifələrinin açılması — sub-səhifələr index.html keşini əzməməlidir!)
  if (request.mode === 'navigate') {
    const isRootIndex = url.pathname === '/' || url.pathname.endsWith('/index.html');
    const navCacheKey = isRootIndex ? './index.html' : (url.origin + url.pathname);
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          // İnternet olduqda: ən son səhifəni şəbəkədən çək və öz kanonik açarında keşlə
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CORE_CACHE).then((cache) => cache.put(navCacheKey, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          // İnternet kəsildikdə: əvvəlcə həmin səhifənin öz keşinə bax, sonra index.html-ə düş
          const cachedPage = await caches.match(navCacheKey) || await caches.match('./index.html') || await caches.match('/');
          if (cachedPage) return cachedPage;
          return new Response(
            `<!DOCTYPE html><html lang="az"><head><meta charset="UTF-8"><title>CarboxMol Scientific Society (CMSS) - Oflayn</title></head><body style="background:#081216;color:#fff;text-align:center;padding:50px;font-family:sans-serif;"><h1>Oflayn Rejim</h1><p>CarboxMol Scientific Society (CMSS) portalı yüklənir...</p></body></html>`,
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // B) YERLİ LAYİHƏ FAYLLARI (JS, CSS, Sənədlər, İkonlar) - Network-First, Oflaynda Keş
  if (isSameOrigin) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          // İnternet olduqda ən son yenilikləri şəbəkədən çək və keşi yenilə
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CORE_CACHE).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          // İnternet yoxdursa: keşdəki nüsxəni dərhal təqdim et
          const cached = await caches.match(request);
          if (cached) return cached;
          if (request.destination === 'image') {
            return (await caches.match('./assets/images/cmss_logo.png')) || (await caches.match('./apple-touch-icon.png'));
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // C) XARİCİ CDN VƏ ŞRİFTLƏR (Tailwind, FontAwesome, Google Fonts) - Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => null);

      return cachedResponse || fetchPromise.then((res) => {
        if (res) return res;
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});

// 4. MƏLUMAT VƏ SİNXRONİZASİYA (MESSAGES)
self.addEventListener('message', (event) => {
  if (event.data && event.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});
