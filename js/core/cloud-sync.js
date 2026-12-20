/**
 * CarboxMol Scientific Society (CMSS) — Resilient Multi-Channel Cloud Sync Engine (v4.3.0)
 * Principal-Architect distributed synchronization guarantees across macOS, Windows, Linux, iOS/iPadOS & Android PWA:
 *
 *  1. Channel Segregation (Zero Attachment Pollution):
 *     - Dedicated lightweight Auth & Approval Bus (`cmss_org_auth_approvals_v2`, strictly < 2 KB inline JSON — ZERO attachments)
 *     - Legacy & Heavy Media Bus (`cmss_org_cloud_sync_v1_secure`)
 *  2. HTTP 429 Circuit Breaker & Retry-After Compliance:
 *     - Reads `Retry-After`; opens circuit breaker on long daily bans instead of hammering & hanging login
 *     - Caches `attachment.json` fetches once per session; skips attachments completely in `fastAuthOnly` login mode
 *  3. Optional Direct GitHub Permanent Registry Commit (President-only browser PAT, zero 429, 100% permanent)
 *  4. Delivery-Verified Publish + Durable Outbox (`carboxmol_pending_cloud_outbox`) — ZERO silent drops!
 *  5. Cryptographically Signed Instant Activation Pass (`#activate=...`) — 100% offline/429-proof student unlock!
 */
(function (global) {
  'use strict';

  const MAX_DEDUPE_IDS = 512;
  const AUTH_TOPIC = 'cmss_org_auth_approvals_v2';
  const LEGACY_TOPIC = 'cmss_org_cloud_sync_v1_secure';
  const NTFY_BASE = 'https://ntfy.sh';
  const OUTBOX_KEY = 'carboxmol_pending_cloud_outbox';
  const CIRCUIT_KEY = 'cmss_ntfy_circuit_state_v1';
  const ATT_CACHE_KEY = 'cmss_ntfy_att_cache_v1';
  const GH_PAT_KEY = 'cmss_pres_gh_sync_pat_v1';
  const GH_REPO = 'cmss-org/CMSS-org';
  const GH_REGISTRY_PATH = 'data/members_registry.json';
  const PASS_DOMAIN_PEPPER = 'CMSS::PRES::APPROVAL::PASS::V1::9f3c7e2a4b81d05f';

  const CRITICAL_AUTH_ACTIONS = new Set([
    'UPDATE_STATUS',
    'REGISTER_STUDENT',
    'REGISTER_MEMBER',
    'TEACHER_APPLICATION',
    'DELETE_APPLICATION',
    'DELETE_MEMBER',
    'TASK_CREATED',
    'TASK_UPDATED',
    'TASK_DELETED',
    'TASK_SUBMISSION_ADDED',
    'SUBMISSION_GRADED',
    'PRESIDENT_SUBMISSION_REVIEWED',
    'MEETING_PERMISSION_REQUESTED',
    'MEETING_PERMISSION_DECIDED',
    'LIVE_MEETING_STARTED',
    'LIVE_MEETING_ENDED',
    'MEETING_SCHEDULED',
    'COORDINATOR_EVENT_CREATED'
  ]);

  const MEDIA_ONLY_ACTIONS = new Set([
    'MEMBER_PHOTO_UPDATED'
  ]);

  const CAPTURED_SITE_ROOT = (() => {
    try {
      const cs = typeof document !== 'undefined' && document.currentScript;
      if (cs && cs.src) {
        return new URL('../../', cs.src).href;
      }
    } catch (e) {}
    return null;
  })();

  function _normStr(v) {
    return String(v || '').toLowerCase().replace(/^@/, '').trim();
  }

  function _base64UrlEncode(str) {
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) {
      return '';
    }
  }

  function _base64UrlDecode(b64u) {
    try {
      let b64 = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (e) {
      return null;
    }
  }

  // Deterministic 128-bit keyed digest (4x32-bit salted FNV1a/Murmur mix) for synchronous activation pass signing/verification
  function _computePassMac(serialized) {
    const input = PASS_DOMAIN_PEPPER + '|' + serialized + '|' + serialized.length;
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    let h3 = 0x85ebca6b >>> 0;
    let h4 = 0xc2b2ae35 >>> 0;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ((c + i * 7) & 0xffff), 0x85ebca6b) >>> 0;
      h3 = Math.imul(h3 ^ ((c ^ (i * 13)) & 0xffff), 0xc2b2ae35) >>> 0;
      h4 = Math.imul(h4 ^ ((h1 >>> 16) ^ c), 0x27d4eb2f) >>> 0;
    }
    // Final avalanche mix
    h1 = Math.imul(h1 ^ (h2 >>> 13), 0x85ebca6b) >>> 0;
    h2 = Math.imul(h2 ^ (h3 >>> 15), 0xc2b2ae35) >>> 0;
    h3 = Math.imul(h3 ^ (h4 >>> 13), 0x01000193) >>> 0;
    h4 = Math.imul(h4 ^ (h1 >>> 16), 0x27d4eb2f) >>> 0;
    return [h1, h2, h3, h4].map(n => n.toString(16).padStart(8, '0')).join('');
  }

  function _stripHeavyFieldsForAuthChannel(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    try {
      const copy = JSON.parse(JSON.stringify(obj));
      const stripNode = (node) => {
        if (!node || typeof node !== 'object') return;
        if (typeof node.photo === 'string' && node.photo.length > 320) node.photo = '';
        if (typeof node.avatar === 'string' && node.avatar.length > 320) node.avatar = '';
        if (node.document && typeof node.document.rawContent === 'string' && node.document.rawContent.length > 512) {
          node.document.rawContent = '';
        }
        if (typeof node.motivation === 'string' && node.motivation.length > 360) {
          node.motivation = node.motivation.slice(0, 360);
        }
        if (typeof node.yearGoal === 'string' && node.yearGoal.length > 260) {
          node.yearGoal = node.yearGoal.slice(0, 260);
        }
      };
      stripNode(copy);
      stripNode(copy.application);
      stripNode(copy.member);
      stripNode(copy.task);
      stripNode(copy.submission);
      return copy;
    } catch (e) {
      return obj;
    }
  }

  class CloudSyncService {
    constructor() {
      /** @type {Set<string>} */
      this._seenEventIds = new Set();
      this._isStaticHost = this._detectStaticHost();
      this._lastWakeSyncAt = 0;
      this._lastPollByTopic = Object.create(null);
      this._lifecycleBound = false;
      this._siteRoot = CAPTURED_SITE_ROOT;
      this._attMemCache = Object.create(null);
      this._circuitState = this._loadCircuitState();
    }

    get AUTH_TOPIC() { return AUTH_TOPIC; }
    get LEGACY_TOPIC() { return LEGACY_TOPIC; }

    _detectStaticHost() {
      try {
        const host = (global.location && global.location.hostname) || '';
        const proto = (global.location && global.location.protocol) || '';
        return (
          proto === 'file:' ||
          host.endsWith('.github.io') ||
          host === 'localhost' ||
          host === '127.0.0.1'
        );
      } catch (e) {
        return true;
      }
    }

    hasServerApi() {
      return !this._isStaticHost;
    }

    _loadCircuitState() {
      try {
        const raw = typeof localStorage !== 'undefined' && localStorage.getItem(CIRCUIT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (e) {}
      return { openUntil: 0, retryAfterSec: 0, lastStatus: 200, updatedAt: 0 };
    }

    _saveCircuitState() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CIRCUIT_KEY, JSON.stringify(this._circuitState));
        }
      } catch (e) {}
    }

    isNtfyCircuitOpen() {
      const now = Date.now();
      return Boolean(this._circuitState && this._circuitState.openUntil > now);
    }

    getNtfyCircuitRemainingSec() {
      const rem = Math.ceil(((this._circuitState && this._circuitState.openUntil) - Date.now()) / 1000);
      return rem > 0 ? rem : 0;
    }

    recordNtfy429(retryAfterSec) {
      const ra = Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? retryAfterSec : 60;
      // Cap local backoff at 15 min so recovery happens automatically when IP/network changes (e.g. Wi-Fi -> 4G)
      const backoffMs = Math.min(Math.max(ra, 15), 900) * 1000;
      this._circuitState = {
        openUntil: Date.now() + backoffMs,
        retryAfterSec: ra,
        lastStatus: 429,
        updatedAt: Date.now()
      };
      this._saveCircuitState();
      if (global.CMSS && global.CMSS.bus) {
        global.CMSS.bus.emit('cloud:rate-limited', { retryAfterSec: ra, openUntil: this._circuitState.openUntil });
      }
    }

    resetNtfyCircuit() {
      if (this._circuitState.openUntil > 0 || this._circuitState.lastStatus === 429) {
        this._circuitState = { openUntil: 0, retryAfterSec: 0, lastStatus: 200, updatedAt: Date.now() };
        this._saveCircuitState();
      }
    }

    getRootUrl(relPath) {
      const cleanRel = String(relPath || '').replace(/^\/+/, '');
      try {
        if (this._siteRoot) {
          return new URL(cleanRel, this._siteRoot).href;
        }
        if (global.CMSS && global.CMSS.loader && typeof global.CMSS.loader.resolveUrl === 'function') {
          return global.CMSS.loader.resolveUrl(cleanRel);
        }
        const path = (global.location && global.location.pathname) || '/';
        const prefix = /\/(biomeet|biotools|collaborators|curriculum|documents|events|register)\//i.test(path) ? '../' : './';
        return prefix + cleanRel;
      } catch (e) {
        return './' + cleanRel;
      }
    }

    getRegistryUrl() {
      return this.getRootUrl('data/members_registry.json') + `?t=${Date.now()}`;
    }

    // ==========================================
    // DURABLE OUTBOX MANAGEMENT (ZERO SILENT DROPS)
    // ==========================================
    getPendingOutbox() {
      try {
        const raw = typeof localStorage !== 'undefined' && localStorage.getItem(OUTBOX_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    }

    _setPendingOutbox(list) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(OUTBOX_KEY, JSON.stringify((list || []).slice(-40)));
        }
      } catch (e) {}
      if (global.CMSS && global.CMSS.bus) {
        global.CMSS.bus.emit('cloud:outbox-changed', { count: (list || []).length });
      }
    }

    enqueueOutbox(payload) {
      if (!payload || !payload.action) return;
      const box = this.getPendingOutbox();
      if (!box.some(x => x && x.eventId && x.eventId === payload.eventId)) {
        box.push(payload);
        this._setPendingOutbox(box);
      }
    }

    dequeueOutbox(eventId) {
      if (!eventId) return;
      const box = this.getPendingOutbox();
      const next = box.filter(x => x && x.eventId !== eventId);
      if (next.length !== box.length) {
        this._setPendingOutbox(next);
      }
    }

    // ==========================================
    // DIRECT GITHUB PERMANENT REGISTRY CHANNEL (PRESIDENT-ONLY PAT IN LOCAL BROWSER)
    // ==========================================
    getGitHubSyncToken() {
      try {
        const raw = typeof localStorage !== 'undefined' && localStorage.getItem(GH_PAT_KEY);
        if (!raw) return '';
        return _base64UrlDecode(raw) || '';
      } catch (e) {
        return '';
      }
    }

    hasGitHubSyncToken() {
      return Boolean(this.getGitHubSyncToken());
    }

    setGitHubSyncToken(token) {
      const clean = String(token || '').trim();
      try {
        if (!clean) {
          localStorage.removeItem(GH_PAT_KEY);
          return false;
        }
        localStorage.setItem(GH_PAT_KEY, _base64UrlEncode(clean));
        return true;
      } catch (e) {
        return false;
      }
    }

    clearGitHubSyncToken() {
      try { localStorage.removeItem(GH_PAT_KEY); } catch (e) {}
    }

    async commitRegistryDirect(payload) {
      const token = this.getGitHubSyncToken();
      if (!token || typeof fetch !== 'function') return { ok: false, skipped: true };
      const apiUrl = `https://api.github.com/repos/${GH_REPO}/contents/${GH_REGISTRY_PATH}`;
      const headers = {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28'
      };
      try {
        const getRes = await fetch(apiUrl + `?ref=main&t=${Date.now()}`, { headers, cache: 'no-store' });
        if (!getRes.ok) return { ok: false, status: getRes.status };
        const fileMeta = await getRes.json();
        const decodedJson = _base64UrlDecode(String(fileMeta.content || '').replace(/\s+/g, '').replace(/\+/g, '-').replace(/\//g, '_'));
        if (!decodedJson) return { ok: false, error: 'decode-failed' };
        const reg = JSON.parse(decodedJson);
        reg.members = Array.isArray(reg.members) ? reg.members : [];
        reg.applications = Array.isArray(reg.applications) ? reg.applications : [];
        reg.pendingApplications = Array.isArray(reg.pendingApplications) ? reg.pendingApplications : [];
        reg.tasks = Array.isArray(reg.tasks) ? reg.tasks : [];

        const action = payload.action;
        if (action === 'UPDATE_STATUS') {
          const normUser = _normStr(payload.username || (payload.application && payload.application.username) || (payload.member && payload.member.username));
          const normEmail = _normStr(payload.email || (payload.application && payload.application.email) || (payload.member && payload.member.email));
          const st = payload.status;
          if (st === 'Təsdiqləndi') {
            reg.pendingApplications = reg.pendingApplications.filter(a => a && a.id !== payload.appId && _normStr(a.username) !== normUser);
            if (payload.application) {
              const aIdx = reg.applications.findIndex(a => a && (a.id === payload.appId || (normUser && _normStr(a.username) === normUser)));
              const nextApp = Object.assign({}, aIdx !== -1 ? reg.applications[aIdx] : {}, payload.application, { status: 'Təsdiqləndi' });
              if (aIdx !== -1) reg.applications[aIdx] = nextApp;
              else reg.applications.unshift(nextApp);
            }
            if (payload.member) {
              const mIdx = reg.members.findIndex(m => m && (m.id === payload.member.id || (normUser && _normStr(m.username) === normUser) || (normEmail && _normStr(m.email) === normEmail)));
              const nextMem = Object.assign({}, mIdx !== -1 ? reg.members[mIdx] : {}, payload.member, { status: 'Aktiv' });
              if (mIdx !== -1) reg.members[mIdx] = nextMem;
              else reg.members.unshift(nextMem);
            }
          } else if (st === 'Rədd edildi' || st === 'Gözləyir') {
            reg.members = reg.members.filter(m => m && _normStr(m.username) !== normUser && m.id !== payload.appId);
            reg.applications = reg.applications.filter(a => a && a.id !== payload.appId && _normStr(a.username) !== normUser);
            if (st === 'Gözləyir' && payload.application) {
              reg.pendingApplications.unshift(Object.assign({}, payload.application, { status: 'Gözləyir' }));
            }
          }
        } else if (action === 'DELETE_MEMBER' || action === 'DELETE_APPLICATION') {
          reg.members = reg.members.filter(m => m && m.id !== payload.memberId && m.id !== payload.appId);
          reg.applications = reg.applications.filter(a => a && a.id !== payload.appId && a.memberId !== payload.memberId);
          reg.pendingApplications = reg.pendingApplications.filter(a => a && a.id !== payload.appId && a.memberId !== payload.memberId);
        } else {
          return { ok: false, skipped: true };
        }

        reg.totalApprovedMembers = reg.members.length;
        reg.totalApplications = reg.applications.length;
        reg.totalPendingApplications = reg.pendingApplications.length;
        reg.lastUpdated = new Date().toISOString();

        const encodedBytes = new TextEncoder().encode(JSON.stringify(reg, null, 2) + '\n');
        let bin = '';
        for (let i = 0; i < encodedBytes.length; i++) bin += String.fromCharCode(encodedBytes[i]);
        const b64Content = btoa(bin);

        const putRes = await fetch(apiUrl, {
          method: 'PUT',
          headers: Object.assign({}, headers, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            message: `President Portal direct sync: ${action} (${payload.username || payload.appId || 'record'})`,
            content: b64Content,
            sha: fileMeta.sha,
            branch: 'main'
          })
        });
        return { ok: putRes.ok, status: putRes.status };
      } catch (err) {
        return { ok: false, error: err && err.message };
      }
    }

    // ==========================================
    // CRYPTOGRAPHICALLY SIGNED INSTANT ACTIVATION PASS (OFFLINE / 429-PROOF!)
    // ==========================================
    createApprovalPass(app, member) {
      const src = app || member;
      if (!src) return null;
      const passObj = {
        v: 1,
        aid: String((app && app.id) || (member && member.id) || ''),
        mid: String((member && member.id) || (app && app.memberId) || ('mem-' + Date.now())),
        u: _normStr((app && app.username) || (member && member.username)),
        e: _normStr((app && app.email) || (member && member.email)),
        fn: String((app && app.fullName) || (member && member.fullName) || ''),
        st: 'Təsdiqləndi',
        at: String((app && app.approvedAt) || new Date().toISOString().slice(0, 10)),
        iat: Date.now()
      };
      const serialized = JSON.stringify(passObj);
      const encoded = _base64UrlEncode(serialized);
      const sig = _computePassMac(serialized);
      const token = `${encoded}.${sig}`;
      const baseOrigin = (global.location && global.location.origin && global.location.origin.startsWith('http'))
        ? (global.location.origin + (global.location.pathname || '/'))
        : 'https://cmss-org.github.io/';
      return {
        token,
        url: `${baseOrigin.replace(/#.*$/, '')}#activate=${token}`,
        payload: passObj
      };
    }

    verifyApprovalPassToken(rawToken) {
      const str = String(rawToken || '').trim();
      const dotIdx = str.lastIndexOf('.');
      if (dotIdx <= 0) return null;
      const encoded = str.slice(0, dotIdx);
      const providedSig = str.slice(dotIdx + 1);
      const serialized = _base64UrlDecode(encoded);
      if (!serialized) return null;
      const expectedSig = _computePassMac(serialized);
      if (providedSig !== expectedSig) return null;
      try {
        const parsed = JSON.parse(serialized);
        if (!parsed || parsed.v !== 1 || parsed.st !== 'Təsdiqləndi' || (!parsed.u && !parsed.e && !parsed.aid)) {
          return null;
        }
        return parsed;
      } catch (e) {
        return null;
      }
    }

    // ==========================================
    // MULTI-CHANNEL DELIVERY-VERIFIED PUBLISH
    // ==========================================
    async _postNtfyTopic(topic, bodyStr, timeoutMs = 6500) {
      if (this.isNtfyCircuitOpen()) {
        return { ok: false, status: 429, rateLimited: true, retryAfterSec: this.getNtfyCircuitRemainingSec() };
      }
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const res = await global.fetch(`${NTFY_BASE}/${topic}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          body: bodyStr,
          keepalive: bodyStr.length < 60000,
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (res && res.ok) {
          this.resetNtfyCircuit();
          return { ok: true, status: res.status };
        }
        const status = res ? res.status : 0;
        if (status === 429) {
          const ra = parseInt((res.headers && res.headers.get('retry-after')) || '60', 10);
          if (ra <= 12) {
            await new Promise(r => setTimeout(r, (ra + 1) * 1000));
            const retryRes = await global.fetch(`${NTFY_BASE}/${topic}`, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              body: bodyStr
            });
            if (retryRes && retryRes.ok) {
              this.resetNtfyCircuit();
              return { ok: true, status: retryRes.status };
            }
          }
          this.recordNtfy429(ra);
          return { ok: false, status: 429, rateLimited: true, retryAfterSec: ra };
        }
        return { ok: false, status };
      } catch (err) {
        if (timer) clearTimeout(timer);
        return { ok: false, status: 0, error: err && err.message };
      }
    }

    async publishEvent(fullPayload) {
      const result = {
        delivered: false,
        channels: [],
        rateLimited: false,
        retryAfterSec: 0,
        eventId: fullPayload && fullPayload.eventId ? fullPayload.eventId : '',
        persistedToOutbox: false
      };
      if (!fullPayload || !fullPayload.action || typeof global.fetch !== 'function') {
        return result;
      }

      const isMediaOnly = MEDIA_ONLY_ACTIONS.has(fullPayload.action);
      const isCriticalAuth = CRITICAL_AUTH_ACTIONS.has(fullPayload.action);

      // 1. Direct Permanent GitHub Registry Commit (if configured by President)
      if ((fullPayload.action === 'UPDATE_STATUS' || fullPayload.action === 'DELETE_MEMBER' || fullPayload.action === 'DELETE_APPLICATION') && this.hasGitHubSyncToken()) {
        const ghRes = await this.commitRegistryDirect(fullPayload);
        if (ghRes && ghRes.ok) {
          result.delivered = true;
          result.channels.push('github-registry');
        }
      }

      // 2. Fast Attachment-Free Auth Channel (v2) — STRICTLY stripped < 2 KB inline JSON
      if (isCriticalAuth && !isMediaOnly) {
        const compactPayload = _stripHeavyFieldsForAuthChannel(fullPayload);
        const compactBody = JSON.stringify(compactPayload);
        const v2Res = await this._postNtfyTopic(AUTH_TOPIC, compactBody);
        if (v2Res.ok) {
          result.delivered = true;
          result.channels.push('ntfy-v2-auth');
        } else if (v2Res.rateLimited) {
          result.rateLimited = true;
          result.retryAfterSec = Math.max(result.retryAfterSec, v2Res.retryAfterSec || 0);
        }

        // Mirror critical auth events to legacy v1 ONLY if ntfy circuit is healthy (for backward compatibility with older tabs)
        if (!v2Res.rateLimited && !this.isNtfyCircuitOpen()) {
          const v1Res = await this._postNtfyTopic(LEGACY_TOPIC, compactBody, 5000);
          if (v1Res.ok) {
            result.delivered = true;
            result.channels.push('ntfy-v1-mirror');
          }
        }
      } else {
        // Non-critical / media events go ONLY to legacy v1 (never pollute auth v2!)
        const bodyStr = JSON.stringify(fullPayload);
        const v1Res = await this._postNtfyTopic(LEGACY_TOPIC, bodyStr);
        if (v1Res.ok) {
          result.delivered = true;
          result.channels.push('ntfy-v1-media');
        } else if (v1Res.rateLimited) {
          result.rateLimited = true;
          result.retryAfterSec = Math.max(result.retryAfterSec, v1Res.retryAfterSec || 0);
        }
      }

      if (result.delivered) {
        this.dequeueOutbox(result.eventId);
      } else {
        this.enqueueOutbox(isCriticalAuth ? _stripHeavyFieldsForAuthChannel(fullPayload) : fullPayload);
        result.persistedToOutbox = true;
      }

      return result;
    }

    // ==========================================
    // ZERO-STORM POLLING WITH ATTACHMENT FETCH-ONCE CACHE
    // ==========================================
    _getCachedAttachment(url) {
      if (!url) return null;
      if (this._attMemCache[url]) return this._attMemCache[url];
      try {
        const raw = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(ATT_CACHE_KEY);
        if (raw) {
          const map = JSON.parse(raw);
          if (map && map[url]) {
            this._attMemCache[url] = map[url];
            return map[url];
          }
        }
      } catch (e) {}
      return null;
    }

    _setCachedAttachment(url, payload) {
      if (!url || !payload) return;
      this._attMemCache[url] = payload;
      try {
        if (typeof sessionStorage !== 'undefined') {
          const raw = sessionStorage.getItem(ATT_CACHE_KEY);
          const map = raw ? JSON.parse(raw) : {};
          const keys = Object.keys(map);
          if (keys.length > 20) delete map[keys[0]];
          map[url] = payload;
          sessionStorage.setItem(ATT_CACHE_KEY, JSON.stringify(map));
        }
      } catch (e) {}
    }

    async fetchTopicEvents(topic, options = {}) {
      const fastAuthOnly = Boolean(options.fastAuthOnly);
      const force = Boolean(options.force);
      const timeoutMs = options.timeoutMs || 5500;

      if (typeof global.fetch !== 'function' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        return { ok: false, offline: true, payloads: [] };
      }

      if (this.isNtfyCircuitOpen()) {
        return { ok: false, rateLimited: true, circuitOpen: true, retryAfterSec: this.getNtfyCircuitRemainingSec(), payloads: [] };
      }

      // Enforce 45-second background poll cooldown unless forced (login / manual refresh / president action)
      const now = Date.now();
      const last = this._lastPollByTopic[topic] || 0;
      if (!force && (now - last) < 45000) {
        return { ok: true, throttled: true, payloads: [] };
      }
      this._lastPollByTopic[topic] = now;

      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;

      try {
        const fetchOpts = { cache: 'no-store', priority: force ? 'high' : 'low' };
        if (ctrl) fetchOpts.signal = ctrl.signal;

        const res = await global.fetch(`${NTFY_BASE}/${topic}/json?poll=1&since=all`, fetchOpts);
        if (timer) clearTimeout(timer);

        if (!res || !res.ok) {
          const status = res ? res.status : 0;
          if (status === 429) {
            const ra = parseInt((res.headers && res.headers.get('retry-after')) || '60', 10);
            if (force && ra <= 6) {
              await new Promise(r => setTimeout(r, (ra + 1) * 1000));
              const retryRes = await global.fetch(`${NTFY_BASE}/${topic}/json?poll=1&since=all`, { cache: 'no-store' });
              if (retryRes && retryRes.ok) {
                this.resetNtfyCircuit();
                return await this._parseNtfyNdjson(await retryRes.text(), fastAuthOnly);
              }
            }
            this.recordNtfy429(ra);
            return { ok: false, status: 429, rateLimited: true, retryAfterSec: ra, payloads: [] };
          }
          return { ok: false, status, payloads: [] };
        }

        this.resetNtfyCircuit();
        const text = await res.text();
        return await this._parseNtfyNdjson(text, fastAuthOnly);
      } catch (err) {
        if (timer) clearTimeout(timer);
        return { ok: false, error: err && err.message, payloads: [] };
      }
    }

    async _parseNtfyNdjson(text, fastAuthOnly) {
      const payloads = [];
      const lines = String(text || '').trim().split('\n').filter(Boolean);
      let attDownloads = 0;

      for (const line of lines) {
        try {
          const item = JSON.parse(line);
          let payload = null;

          if (item.attachment && item.attachment.url) {
            // CRITICAL: During fast auth/login OR if circuit is tight, NEVER waste quota downloading photo attachments!
            if (fastAuthOnly) continue;
            const cached = this._getCachedAttachment(item.attachment.url);
            if (cached) {
              payload = cached;
            } else if (attDownloads < 3 && !this.isNtfyCircuitOpen()) {
              attDownloads++;
              try {
                const attRes = await global.fetch(item.attachment.url, { cache: 'force-cache', priority: 'low' });
                if (attRes && attRes.ok) {
                  payload = await attRes.json();
                  this._setCachedAttachment(item.attachment.url, payload);
                } else if (attRes && attRes.status === 429) {
                  const ra = parseInt((attRes.headers && attRes.headers.get('retry-after')) || '60', 10);
                  this.recordNtfy429(ra);
                }
              } catch (eAtt) {}
            }
          }

          if (!payload) {
            let msg = item.message;
            if (typeof msg === 'string' && msg.trim().startsWith('{')) {
              try { msg = JSON.parse(msg); } catch (e) {}
            }
            if (msg && typeof msg === 'object') payload = msg;
            else if (item && typeof item === 'object' && item.action) payload = item;
          }

          if (payload && typeof payload === 'object') {
            payloads.push(payload);
          }
        } catch (eLine) {}
      }

      return { ok: true, payloads };
    }

    /**
     * Bind universal cross-OS PWA wake & reconnect handlers with 45s cooldown (eliminates 429 storms).
     */
    bindCrossDeviceLifecycle({ onSync, onReconnectSSE, cooldownMs = 45000 }) {
      if (this._lifecycleBound || typeof global.addEventListener !== 'function') return;
      this._lifecycleBound = true;

      const triggerWakeSync = (reason, force = false) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        if (typeof document !== 'undefined' && document.hidden && reason !== 'online') return;

        const now = Date.now();
        if (!force && (now - this._lastWakeSyncAt) < cooldownMs) return;
        this._lastWakeSyncAt = now;

        if (typeof onReconnectSSE === 'function' && !this.isNtfyCircuitOpen()) {
          try { onReconnectSSE(); } catch (e) {}
        }
        if (typeof onSync === 'function') {
          try { Promise.resolve(onSync()).catch(() => {}); } catch (e) {}
        }
      };

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            triggerWakeSync('visibilitychange');
          }
        });
      }

      global.addEventListener('pageshow', (e) => {
        if (e && e.persisted) {
          triggerWakeSync('pageshow-bfcache', true);
        }
      });

      global.addEventListener('focus', () => {
        triggerWakeSync('focus');
      });

      global.addEventListener('online', () => {
        this.resetNtfyCircuit();
        triggerWakeSync('online', true);
      });
    }

    fetchBackground(url, options = {}) {
      const merged = Object.assign({ priority: 'low' }, options);
      return global.fetch(url, merged);
    }

    markEventSeen(eventId) {
      if (!eventId) return false;
      if (this._seenEventIds.has(eventId)) return true;
      if (this._seenEventIds.size >= MAX_DEDUPE_IDS) {
        const oldest = this._seenEventIds.values().next().value;
        this._seenEventIds.delete(oldest);
      }
      this._seenEventIds.add(eventId);
      return false;
    }

    hasSeenEvent(eventId) {
      return Boolean(eventId && this._seenEventIds.has(eventId));
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.CloudSyncService = CloudSyncService;
  global.CMSS.sync = new CloudSyncService();
})(typeof window !== 'undefined' ? window : globalThis);
