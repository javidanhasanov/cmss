// CarboxMol Scientific Society (CMSS) - Progressive Web App (PWA) və Canlı Avto-Sinxronizasiya Mühərriki

let deferredInstallPrompt = null;
let swRegistration = null;

function resolvePwaRootUrl(relPath) {
  if (window.CMSS && window.CMSS.sync && typeof window.CMSS.sync.getRootUrl === 'function') {
    return window.CMSS.sync.getRootUrl(relPath);
  }
  return './' + String(relPath || '').replace(/^\/+/, '');
}

function isAppleMobileOrIpad() {
  try {
    return (
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
      !window.MSStream
    );
  } catch (e) {
    return false;
  }
}

// 1. SERVICE WORKER QEYDİYYATI VƏ AVTOMATİK SİNXRONİZASİYA
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      const swUrl = resolvePwaRootUrl('sw.js');
      const swScope = resolvePwaRootUrl('');
      navigator.serviceWorker
        .register(swUrl, { scope: swScope })
        .then((registration) => {
          swRegistration = registration;
          console.log('[PWA] Service Worker aktivdir:', registration.scope);

          // Əgər internet varsa dərhal Service Worker yenilənməsini yoxla
          if (navigator.onLine) {
            registration.update().catch(() => {});
          }

          // Yeni versiya tapıldıqda
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  console.log('[PWA] Yeni versiya quraşdırıldı. Avtomatik sinxronlaşdırılır...');
                  newWorker.postMessage({ action: 'skipWaiting' });
                  if (typeof showToast === 'function') {
                    showToast('Tətbiqə ən son versiya avtomatik yüklənir...', 'info');
                  }
                }
              });
            }
          });
        })
        .catch((error) => {
          console.warn('[PWA] Service Worker qeydiyyat xətası:', error);
        });

      const hadController = Boolean(navigator.serviceWorker.controller);

      // Service Worker-dən birbaşa aktivləşmə siqnalı
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.action === 'SW_ACTIVATED') {
          console.log('[PWA] Yeni versiya aktivləşdi:', event.data.version || '');
        }
      });

      // Kontroller dəyişdikdə (Yalnız əvvəl köhnə kontroller var idisə və tək bir dəfə)
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing && hadController) {
          const reloadedKey = 'pwa_sw_reloaded_once';
          if (!sessionStorage.getItem(reloadedKey)) {
            refreshing = true;
            sessionStorage.setItem(reloadedKey, '1');
            console.log('[PWA] Tətbiq ən son versiya ilə yenilənir...');
            window.location.reload();
          }
        }
      });
    });

    // Cihaz internetə qoşulduqda ən son yenilikləri dərhal çək
    window.addEventListener('online', () => {
      if (swRegistration) swRegistration.update().catch(() => {});
      checkAppVersionSync();
    });

    // İstifadəçi tətbiqə və ya brauzer tabına qayıtdıqda arxa fonda yoxla
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        if (swRegistration) swRegistration.update().catch(() => {});
        checkAppVersionSync();
      }
    });

    // iOS / iPadOS Safari bfcache və standalone PWA oyanması
    window.addEventListener('pageshow', (event) => {
      if (event && event.persisted && navigator.onLine) {
        if (swRegistration) swRegistration.update().catch(() => {});
        checkAppVersionSync();
      }
    });

    // Hər 5 dəqiqədən bir yalnız tab görünən olduqda arxa fonda avtomatik sinxronizasiya yoxlanışı
    setInterval(() => {
      if (!document.hidden && navigator.onLine) {
        if (swRegistration) swRegistration.update().catch(() => {});
        checkAppVersionSync();
      }
    }, 5 * 60 * 1000);
  }
}

// 2. REAL-TIME VERSİYA VƏ CANLI SİNXRONİZASİYA YOXLANILIŞI
async function checkAppVersionSync(isManual = false) {
  if (!navigator.onLine) {
    if (isManual && typeof showToast === 'function') {
      showToast('Hazırda oflayn rejimdəsiniz. İnternet bərpa olunan kimi ən son yeniliklər avtomatik çəkiləcək.', 'info');
    }
    return;
  }

  try {
    const versionUrl = resolvePwaRootUrl('version.json') + `?_nocache=${Date.now()}`;
    const res = await fetch(versionUrl, {
      cache: 'no-store',
      priority: isManual ? 'high' : 'low',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }
    });
    if (!res.ok) return;

    const remoteData = await res.json();
    const remoteId = remoteData.version + '_' + remoteData.build;
    const localId = localStorage.getItem('cmss_installed_pwa_version') || localStorage.getItem('wcu_installed_pwa_version');

    if (localId && localId !== remoteId) {
      console.log(`[PWA Auto-Sync] Yeni versiya tapıldı: ${remoteId} (Cari: ${localId}). Avtomatik sinxronlaşdırılır...`);
      localStorage.setItem('cmss_installed_pwa_version', remoteId);
      localStorage.setItem('wcu_installed_pwa_version', remoteId);

      // Keşləri təmizlə
      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((k) => caches.delete(k)));
      }

      // Service Worker yenilə
      if ('serviceWorker' in navigator && swRegistration) {
        await swRegistration.update().catch(() => {});
      }

      if (typeof showToast === 'function') {
        showToast('Tətbiqə ən son yeniliklər sinxronlaşdırılır...', 'success');
      }

      setTimeout(() => {
        window.location.reload();
      }, 700);
    } else {
      localStorage.setItem('cmss_installed_pwa_version', remoteId);
      localStorage.setItem('wcu_installed_pwa_version', remoteId);
      if (isManual && typeof showToast === 'function') {
        showToast('Tətbiq artıq ən son versiyadadır və tam sinxrondur!', 'success');
      }
    }
  } catch (err) {
    console.warn('[PWA Auto-Sync] Versiya sorğusu xətası:', err);
  }
}
window.checkAppVersionSync = checkAppVersionSync;

// Əllə məcburi sinxronlaşdırma düyməsi funksiyası
async function forceSyncAppUpdates() {
  if (typeof showToast === 'function') {
    showToast('Ən son yeniliklər və canlı bulud reyestri sinxronlaşdırılır...', 'info');
  }
  if ('serviceWorker' in navigator && swRegistration) {
    await swRegistration.update().catch(() => {});
  }
  if (typeof window.syncCloudApprovals === 'function') {
    await window.syncCloudApprovals().catch(() => {});
  }
  if (window.PresidentPortal && !window.PresidentPortal.__cmssLazyProxy && typeof window.PresidentPortal.syncFromCloud === 'function') {
    await window.PresidentPortal.syncFromCloud(true).catch(() => {});
  }
  if (window.MembersPortal && !window.MembersPortal.__cmssLazyProxy && typeof window.MembersPortal.renderMembersDirectory === 'function') {
    window.MembersPortal.renderMembersDirectory();
  }
  await checkAppVersionSync(true);
}
window.forceSyncAppUpdates = forceSyncAppUpdates;

// 3. QURAŞDIRMA (INSTALL PROMPT) İDARƏ EDİLMƏSİ
function initPwaInstallUI() {
  const installBtn = document.getElementById('pwaInstallBtn');
  const mobileInstallBtn = document.getElementById('mobilePwaInstallBtn');

  // Əgər tətbiq artıq standalone (quraşdırılmış) rejimdə açılıbsa
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                       window.navigator.standalone === true;

  if (isStandalone) {
    if (installBtn) installBtn.classList.add('hidden');
    if (mobileInstallBtn) mobileInstallBtn.classList.add('hidden');
    return;
  }

  // Brauzerin native quraşdırma hadisəsini yaxala
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;

    // Düymələri görünən et
    if (installBtn) {
      installBtn.classList.remove('hidden');
      installBtn.classList.add('flex');
    }
    if (mobileInstallBtn) {
      mobileInstallBtn.classList.remove('hidden');
      mobileInstallBtn.classList.add('flex');
    }
  });

  // Quraşdırma tamamlandıqda
  window.addEventListener('appinstalled', () => {
    console.log('[PWA] Tətbiq uğurla quraşdırıldı.');
    deferredInstallPrompt = null;
    if (installBtn) installBtn.classList.add('hidden');
    if (mobileInstallBtn) mobileInstallBtn.classList.add('hidden');
    if (typeof showToast === 'function') {
      showToast('Tətbiq uğurla cihazınıza quraşdırıldı!', 'success');
    }
  });

  // Düymə klikləri
  if (installBtn) {
    installBtn.addEventListener('click', handleInstallClick);
  }
  if (mobileInstallBtn) {
    mobileInstallBtn.addEventListener('click', handleInstallClick);
  }

  // iOS / iPadOS Safari üçün yoxlanış
  const isIos = isAppleMobileOrIpad();
  if (isIos && !isStandalone) {
    if (installBtn) {
      installBtn.classList.remove('hidden');
      installBtn.classList.add('flex');
    }
    if (mobileInstallBtn) {
      mobileInstallBtn.classList.remove('hidden');
      mobileInstallBtn.classList.add('flex');
    }
  }
}

async function handleInstallClick() {
  const isIos = isAppleMobileOrIpad();

  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    console.log(`[PWA] İstifadəçi seçimi: ${outcome}`);
    if (outcome === 'accepted') {
      deferredInstallPrompt = null;
    }
  } else if (isIos) {
    openIosInstallModal();
  } else {
    // Standart masaüstü / mobil məlumat
    if (typeof showToast === 'function') {
      showToast('Tətbiqi quraşdırmaq üçün brauzerin ünvan sətrindəki və ya menyudan "Quraşdır" seçin.', 'info');
    }
  }
}
window.handleInstallClick = handleInstallClick;

function openIosInstallModal() {
  const modal = document.getElementById('iosInstallModal');
  if (modal) modal.classList.remove('hidden');
}
window.openIosInstallModal = openIosInstallModal;

function closeIosInstallModal() {
  const modal = document.getElementById('iosInstallModal');
  if (modal) modal.classList.add('hidden');
}
window.closeIosInstallModal = closeIosInstallModal;

// 4. ŞƏBƏKƏ STATUSU VƏ OFLAYN REJİMİN İDARƏ EDİLMƏSİ
function initNetworkStatus() {
  updateNetworkUI(navigator.onLine);

  window.addEventListener('online', () => {
    updateNetworkUI(true);
    if (typeof showToast === 'function') {
      showToast('İnternet bağlantısı bərpa olundu. Sistem onlayndır.', 'success');
    }
    // Oflayn saxlanılmış növbəni sinxronlaşdır
    syncOfflineQueue();
    if (typeof window.flushPendingCloudOutbox === 'function') {
      window.flushPendingCloudOutbox();
    }
    checkAppVersionSync();
  });

  window.addEventListener('offline', () => {
    updateNetworkUI(false);
    if (typeof showToast === 'function') {
      showToast('Oflayn rejim aktivdir. Tətbiq internet olmadan tam funksional işləyir.', 'warning');
    }
  });
}

function updateNetworkUI(isOnline) {
  const banner = document.getElementById('offlineBanner');
  if (isOnline) {
    if (banner) banner.classList.add('hidden');
  } else {
    if (banner) banner.classList.remove('hidden');
  }
}

function dismissOfflineBanner() {
  const banner = document.getElementById('offlineBanner');
  if (banner) banner.classList.add('hidden');
}
window.dismissOfflineBanner = dismissOfflineBanner;

// 5. OFLAYN NÖVBƏ (OFFLINE QUEUE) — SƏRT İDEMPOTENTLİK, TƏK-AXIN MUTEX VƏ TTL (v4.3.1)
const OFFLINE_QUEUE_KEY = 'wcu_offline_sync_queue';
const MAX_OFFLINE_RETRIES = 2;
const MAX_OFFLINE_AGE_MS = 24 * 60 * 60 * 1000; // 24 saatdan köhnə növbə avtomatik təmizlənir
let _isSyncingOfflineQueue = false;

function _resolveQueueIdempotencyKey(item) {
  if (!item) return '';
  if (item.idempotencyKey) return String(item.idempotencyKey).toLowerCase().trim();
  if (window.CMSS && window.CMSS.email && typeof window.CMSS.email.buildIdempotencyKey === 'function') {
    const kind = item.type === 'teacher_application' ? 'teacher_registration' : 'student_registration';
    return window.CMSS.email.buildIdempotencyKey(item.data || {}, { eventKind: kind });
  }
  return '';
}

function addToOfflineQueue(item) {
  try {
    if (!item || (item.type !== 'application' && item.type !== 'teacher_application')) return;
    const key = _resolveQueueIdempotencyKey(item);
    // Artıq e-poçt çatdırılıbsa növbəyə HEÇ VAXT əlavə etmə!
    if (key && window.CMSS && window.CMSS.email && typeof window.CMSS.email.hasAlreadySent === 'function' && window.CMSS.email.hasAlreadySent(key)) {
      return;
    }
    const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    if (!Array.isArray(queue)) return;
    // Eyni şəxs üçün dublikat növbə yazısını blokla
    if (key && queue.some(q => q && _resolveQueueIdempotencyKey(q) === key)) {
      return;
    }
    queue.push({
      id: item.id || 'queue-' + Date.now(),
      type: item.type || 'application',
      idempotencyKey: key,
      attempts: 0,
      data: item.data,
      timestamp: new Date().toISOString()
    });
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue.slice(-15)));
  } catch (err) {
    console.error('[PWA] Oflayn növbəyə yazılarkən xəta:', err);
  }
}
window.addToOfflineQueue = addToOfflineQueue;

async function syncOfflineQueue() {
  if (!navigator.onLine || _isSyncingOfflineQueue) return;
  _isSyncingOfflineQueue = true;

  try {
    const rawQueue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    if (!Array.isArray(rawQueue) || rawQueue.length === 0) return;

    const now = Date.now();
    const seenKeys = new Set();
    const remaining = [];
    let successCount = 0;

    for (const item of rawQueue) {
      if (!item || (item.type !== 'application' && item.type !== 'teacher_application')) continue;

      // Köhnə (v4.1.1 və ya 24 saatdan əvvəl ilişib qalmış) növbə yazısını təmizlə — sonsuz spam dövrəsini dayandır!
      const createdMs = item.timestamp ? Date.parse(item.timestamp) : 0;
      const isLegacyStuck = !item.idempotencyKey;
      const isExpired = !createdMs || (now - createdMs) > MAX_OFFLINE_AGE_MS;
      const attempts = Number(item.attempts || 0);
      if (isLegacyStuck || isExpired || attempts >= MAX_OFFLINE_RETRIES) {
        continue;
      }

      const key = _resolveQueueIdempotencyKey(item);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);

      if (key && window.CMSS && window.CMSS.email && typeof window.CMSS.email.hasAlreadySent === 'function' && window.CMSS.email.hasAlreadySent(key)) {
        continue;
      }

      try {
        const eventKind = item.type === 'teacher_application' ? 'teacher_registration' : 'student_registration';
        let result = { delivered: false, maybeDelivered: false, permanentFailure: false };
        if (window.CMSS && window.CMSS.email && typeof window.CMSS.email.sendRegistrationNotice === 'function') {
          result = await window.CMSS.email.sendRegistrationNotice(item.data, { eventKind, idempotencyKey: key });
        }

        if (result && result.delivered) {
          if (!result.deduplicated) successCount++;
        } else if (result && (result.maybeDelivered || result.permanentFailure || result.needsActivation || result.blockedByPolicy)) {
          // Timeout/permanent error halında bir daha təkrar e-poçt göndərmə!
          continue;
        } else {
          remaining.push(Object.assign({}, item, { attempts: attempts + 1 }));
        }
      } catch (e) {
        if (attempts + 1 < MAX_OFFLINE_RETRIES) {
          remaining.push(Object.assign({}, item, { attempts: attempts + 1 }));
        }
      }
    }

    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));

    if (successCount > 0 && typeof showToast === 'function') {
      showToast(`${successCount} ədəd oflayn müraciət Sədrə uğurla çatdırıldı!`, 'success');
    }
  } catch (err) {
    console.warn('[PWA] Sinxronizasiya xətası:', err);
  } finally {
    _isSyncingOfflineQueue = false;
  }
}
window.syncOfflineQueue = syncOfflineQueue;

// İlkin işə salma
registerServiceWorker();
document.addEventListener('DOMContentLoaded', () => {
  initPwaInstallUI();
  initNetworkStatus();
  // Səhifə açılanda dərhal versiyanı və oflayn növbəni yoxla
  if (navigator.onLine) {
    syncOfflineQueue();
    checkAppVersionSync();
  }
});
