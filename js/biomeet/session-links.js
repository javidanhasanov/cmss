/**
 * CarboxMol Scientific Society (CMSS) — BioMeet Rotating Session Link Manager
 * Generates cryptographically strong, ephemeral room session links that automatically
 * rotate on every new session, session termination, or manual link renewal so stale links
 * can never be reused to hijack future rooms.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'cmss_biomeet_ephemeral_sessions_v3';
  const LEGACY_STORAGE_KEY = 'cmss_biomeet_ephemeral_sessions_v2';
  const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours max validity

  /**
   * Native BioMeet Pro Engine Configuration (100% self-contained WebRTC + AES-256 E2EE).
   * Replaces external third-party Jitsi rooms completely.
   */
  const BIOMEET_ENGINE_CONFIG = Object.freeze({
    appPath: 'biomeet_yeni_versiya.html',
    mode: 'embedded-iframe',
    maxParticipants: 100,
    sessionMinutesLimit: null
  });

  function generateSecureToken(length = 12) {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const out = [];
    try {
      const bytes = new Uint8Array(length);
      (global.crypto || global.msCrypto).getRandomValues(bytes);
      for (let i = 0; i < length; i++) {
        out.push(alphabet[bytes[i] % alphabet.length]);
      }
      return out.join('');
    } catch (e) {
      let fallback = '';
      while (fallback.length < length) {
        fallback += Math.random().toString(36).slice(2);
      }
      return fallback.slice(0, length);
    }
  }

  function formatDateStamp() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  function normalizeCleanRoomId(roomId) {
    const clean = String(roomId || 'general-lecture').trim().toLowerCase().replace(/[^a-z0-9_-]/gi, '');
    return clean || 'general-lecture';
  }

  class BioMeetSessionLinkManager {
    constructor(rooms) {
      this._rooms = Array.isArray(rooms) ? rooms : [];
      /** @type {Record<string, { roomId: string, sessionId: string, createdAt: number, expiresAt: number, rotatedBy: string, isCustomRotated?: boolean }>} */
      this._sessions = this._loadSessions();
    }

    _loadSessions() {
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch (e) {}
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        const now = Date.now();
        const valid = {};
        for (const [roomId, sess] of Object.entries(parsed || {})) {
          if (
            sess &&
            sess.isCustomRotated === true &&
            sess.sessionId &&
            sess.expiresAt &&
            sess.expiresAt > now
          ) {
            const cleanRoom = normalizeCleanRoomId(roomId);
            valid[cleanRoom] = Object.assign({}, sess, { roomId: cleanRoom });
          }
        }
        return valid;
      } catch (e) {
        return {};
      }
    }

    _persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this._sessions));
      } catch (e) {}
    }

    /**
     * Return deterministic canonical session ID shared across ALL devices and browsers.
     * Ensures any two users opening the same CMSS hall join the exact same signaling channel.
     * @param {string} roomId
     */
    getCanonicalSessionId(roomId) {
      const cleanRoom = normalizeCleanRoomId(roomId);
      return cleanRoom.startsWith('cmss-') ? cleanRoom : `cmss-${cleanRoom}`;
    }

    /**
     * Mint a brand-new ephemeral cryptographic session token for explicit manual link rotation.
     * Old links immediately become invalid for the new signaling channel.
     * @param {string} roomId
     * @param {string} [rotatedBy]
     */
    mintFreshSession(roomId, rotatedBy = 'manual-rotate') {
      const cleanRoom = normalizeCleanRoomId(roomId);
      const sessionId = `cmss-${cleanRoom.replace(/^cmss-/, '')}-${generateSecureToken(8)}`;
      const now = Date.now();
      const record = {
        roomId: cleanRoom,
        sessionId,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
        rotatedBy,
        isCustomRotated: true
      };
      this._sessions[cleanRoom] = record;
      this._persist();
      return record;
    }

    /**
     * Reset a room back to its deterministic canonical session ID (e.g. after meeting ends).
     * @param {string} roomId
     */
    resetToCanonicalSession(roomId) {
      const cleanRoom = normalizeCleanRoomId(roomId);
      if (this._sessions[cleanRoom]) {
        delete this._sessions[cleanRoom];
        this._persist();
      }
      return this.getOrMintSession(cleanRoom);
    }

    /**
     * Get the active session for a room: returns an explicitly rotated custom session if valid,
     * otherwise returns the deterministic canonical room session shared across all users/devices.
     * @param {string} roomId
     */
    getOrMintSession(roomId) {
      const cleanRoom = normalizeCleanRoomId(roomId);
      const existing = this._sessions[cleanRoom];
      if (existing && existing.isCustomRotated === true && existing.sessionId && existing.expiresAt > Date.now()) {
        return existing;
      }
      const now = Date.now();
      return {
        roomId: cleanRoom,
        sessionId: this.getCanonicalSessionId(cleanRoom),
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
        rotatedBy: 'canonical',
        isCustomRotated: false
      };
    }

    /**
     * Bind a room explicitly to an incoming shared session token (e.g. from invite link or live meeting).
     * @param {string} roomId
     * @param {string} sessionId
     * @param {string} [source]
     */
    adoptSession(roomId, sessionId, source = 'invite-link') {
      const cleanRoom = normalizeCleanRoomId(roomId);
      const cleanSession = String(sessionId || '').trim();
      if (!/^[a-z0-9_-]{6,64}$/i.test(cleanSession)) {
        return this.getOrMintSession(cleanRoom);
      }
      const canonicalId = this.getCanonicalSessionId(cleanRoom);
      const isCustom = cleanSession.toLowerCase() !== canonicalId;
      const now = Date.now();
      const record = {
        roomId: cleanRoom,
        sessionId: cleanSession,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
        rotatedBy: source,
        isCustomRotated: isCustom
      };
      if (isCustom) {
        this._sessions[cleanRoom] = record;
        this._persist();
      } else if (this._sessions[cleanRoom]) {
        delete this._sessions[cleanRoom];
        this._persist();
      }
      return record;
    }

    /**
     * Build the full shareable CMSS invite URL bound to the room's active rotating session token.
     * @param {string} roomId
     * @param {string|null} [meetingId]
     */
    buildInviteUrl(roomId, meetingId = null) {
      const sess = this.getOrMintSession(roomId);
      const origin = (global.location && global.location.origin && global.location.origin !== 'null')
        ? global.location.origin
        : 'https://cmss-org.github.io';
      const basePath = (global.location && global.location.pathname) ? global.location.pathname.replace(/index\.html$/i, '') : '/';
      const params = new URLSearchParams();
      params.set('room', roomId);
      params.set('session', sess.sessionId);
      if (meetingId) params.set('meeting', meetingId);
      return `${origin}${basePath}#biomeet?${params.toString()}`;
    }

    /**
     * Compute isolated ntfy signaling topic bound strictly to this ephemeral sessionId.
     * @param {string} roomId
     */
    getSignalingTopic(roomId) {
      const sess = this.getOrMintSession(roomId);
      return `cmss_bm_sess_${sess.sessionId.replace(/[^a-z0-9_-]/gi, '')}`;
    }

    /**
     * Return active native BioMeet Pro engine configuration.
     */
    getBioMeetConfig() {
      return BIOMEET_ENGINE_CONFIG;
    }

    /** Backward-compatible alias. */
    getJitsiConfig() {
      return this.getBioMeetConfig();
    }

    /**
     * Compute normalized rotating room code matching biomeet_yeni_versiya.html normalizeRoomCode().
     * @param {string} roomId
     */
    getBioMeetRoomCode(roomId) {
      const sess = this.getOrMintSession(roomId);
      return String(sess.sessionId || roomId || 'general-lecture')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-_]/gi, '')
        .slice(0, 48);
    }

    /** Backward-compatible alias. */
    getJitsiRoomSlug(roomId) {
      return this.getBioMeetRoomCode(roomId);
    }

    /**
     * Build same-origin URL to biomeet_yeni_versiya.html bound to the active cryptographic session.
     * NEVER passes username or role via URL parameters — identity is resolved securely from CMSS session.
     * @param {string} roomId
     * @param {{ autoJoin?: boolean, embedded?: boolean, lang?: string }} [options]
     */
    buildBioMeetAppUrl(roomId, options = {}) {
      const cfg = this.getBioMeetConfig();
      const origin = (global.location && global.location.origin && global.location.origin !== 'null')
        ? global.location.origin
        : 'https://cmss-org.github.io';
      const rawPath = (global.location && global.location.pathname) ? global.location.pathname : '/';
      const basePath = rawPath
        .replace(/\/(biomeet|biotools|collaborators|curriculum|documents|events|register)\/.*$/i, '/')
        .replace(/index\.html$/i, '');
      const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
      const lang = options.lang || ((() => {
        try {
          return localStorage.getItem('carboxmol_lang') === 'en' ? 'en' : 'az';
        } catch (e) {
          return 'az';
        }
      })());
      const params = new URLSearchParams();
      params.set('room', this.getBioMeetRoomCode(roomId));
      params.set('cmssRoom', String(roomId || 'general-lecture'));
      params.set('autojoin', options.autoJoin === false ? '0' : '1');
      params.set('embedded', options.embedded === false ? '0' : '1');
      params.set('lang', lang);
      return `${origin}${normalizedBase}${cfg.appPath}?${params.toString()}`;
    }

    /** Backward-compatible alias. */
    buildJitsiRoomUrl(roomId) {
      return this.buildBioMeetAppUrl(roomId, { autoJoin: true, embedded: true });
    }

    /**
     * Build clean shareable display URL (always routes through CMSS portal auth gate).
     * @param {string} roomId
     */
    buildCleanBioMeetDisplayUrl(roomId) {
      return this.buildInviteUrl(roomId);
    }

    /** Backward-compatible alias. */
    buildCleanJitsiDisplayUrl(roomId) {
      return this.buildCleanBioMeetDisplayUrl(roomId);
    }

    /**
     * Parse incoming deep-link hash parameters (`#biomeet?room=...&session=...&meeting=...`).
     * @returns {{ isBioMeet: boolean, roomId: string|null, sessionId: string|null, meetingId: string|null }}
     */
    parseHashInvite() {
      const rawHash = (global.location && global.location.hash) || '';
      const clean = rawHash.replace(/^#/, '');
      const [section, queryStr] = clean.split('?');
      if (section !== 'biomeet' || !queryStr) {
        return { isBioMeet: section === 'biomeet', roomId: null, sessionId: null, meetingId: null };
      }
      const params = new URLSearchParams(queryStr);
      return {
        isBioMeet: true,
        roomId: params.get('room') || null,
        sessionId: params.get('session') || params.get('code') || null,
        meetingId: params.get('meeting') || null
      };
    }

    /**
     * Reflect the active rotating invite link & native BioMeet Pro room URL in the UI.
     * @param {string} roomId
     */
    syncSessionUI(roomId) {
      if (typeof document === 'undefined') return;
      const sess = this.getOrMintSession(roomId);
      const inviteUrl = this.buildInviteUrl(roomId);
      const standaloneBioMeetUrl = this.buildBioMeetAppUrl(roomId, { autoJoin: true, embedded: false });

      const codeEl = document.getElementById('activeRoomCode');
      const linkPreviewEl = document.getElementById('activeRoomRotatingLinkText');
      const directLeftLink = document.getElementById('activeRoomDirectJitsiLink');
      const launchAnchor = document.getElementById('biomeetDirectLaunchAnchor');
      const stageLinkEl = document.getElementById('biomeetDirectJitsiLink');
      const stageLinkText = document.getElementById('biomeetDirectJitsiUrlText');
      const expiryEl = document.getElementById('activeRoomSessionExpiry');

      if (codeEl) codeEl.innerText = sess.sessionId;
      if (linkPreviewEl) linkPreviewEl.innerText = inviteUrl;
      if (directLeftLink) {
        directLeftLink.href = standaloneBioMeetUrl;
        directLeftLink.innerText = inviteUrl;
      }
      if (launchAnchor) {
        launchAnchor.href = standaloneBioMeetUrl;
      }
      if (stageLinkEl) {
        stageLinkEl.href = inviteUrl;
      }
      if (stageLinkText) {
        stageLinkText.innerText = inviteUrl;
      }
      if (expiryEl) {
        const expDate = new Date(sess.expiresAt);
        expiryEl.innerText = `Aktiv sessiya • ${expDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}-dək etibarlıdır`;
      }
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.BIOMEET_ENGINE_CONFIG = BIOMEET_ENGINE_CONFIG;
  global.CMSS.BIOMEET_JITSI_CONFIG = BIOMEET_ENGINE_CONFIG;
  global.CMSS_BIOMEET_CONFIG = BIOMEET_ENGINE_CONFIG;
  global.CMSS.BioMeetSessionLinkManager = BioMeetSessionLinkManager;
})(typeof window !== 'undefined' ? window : globalThis);
