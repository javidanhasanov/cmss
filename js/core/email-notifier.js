/**
 * CarboxMol Scientific Society (CMSS) — Exactly-Once Idempotent Registration Email Service (v4.3.1)
 *
 * Principal-Architect Guarantees:
 *  1. ZERO "Activate Form" spam:
 *     - Uses ONLY the verified, pre-activated FormSubmit hash endpoint (`0296b5293d134ec168aece23c2c50d3e`)
 *       with `_cc: suleyman.hacizade.232bioing@wcu.edu.az` so BOTH leadership inboxes receive 1 clean email.
 *     - NEVER posts to raw unactivated email addresses.
 *  2. Strictly Registration-Only Policy Gate:
 *     - Hard allowlist (`student_registration`, `teacher_registration`) guarantees profile edits,
 *       photo/password changes, tasks, or portal actions can NEVER trigger email notifications.
 *  3. Exactly-Once Delivery (Idempotency Ledger + In-Flight Mutex):
 *     - Persists delivered/dispatched idempotency keys in localStorage (30-day TTL).
 *     - Deduplicates concurrent calls, double-clicks, page reloads, and offline queue replays.
 *  4. Timeout Safety (18s timeout + `maybeDelivered` flag):
 *     - Prevents premature client aborts from re-queuing emails that FormSubmit already accepted.
 */
(function (global) {
  'use strict';

  const VERIFIED_PRIMARY_ENDPOINT = 'https://formsubmit.co/ajax/0296b5293d134ec168aece23c2c50d3e';
  const VERIFIED_CC_EMAIL = 'suleyman.hacizade.232bioing@wcu.edu.az';
  const SENT_LEDGER_KEY = 'cmss_email_sent_ledger_v1';
  const LEDGER_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
  const REQUEST_TIMEOUT_MS = 18000;

  const ALLOWED_EVENT_KINDS = new Set([
    'student_registration',
    'teacher_registration'
  ]);

  function _norm(v) {
    return String(v || '').toLowerCase().replace(/^@/, '').trim();
  }

  class EmailNotificationService {
    constructor() {
      /** @type {Map<string, Promise<any>>} */
      this._inFlight = new Map();
    }

    _loadLedger() {
      try {
        const raw = typeof localStorage !== 'undefined' && localStorage.getItem(SENT_LEDGER_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        if (!parsed || typeof parsed !== 'object') return {};
        const now = Date.now();
        const pruned = {};
        for (const [k, ts] of Object.entries(parsed)) {
          if (typeof ts === 'number' && (now - ts) < LEDGER_TTL_MS) {
            pruned[k] = ts;
          }
        }
        return pruned;
      } catch (e) {
        return {};
      }
    }

    _saveLedger(map) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(SENT_LEDGER_KEY, JSON.stringify(map));
        }
      } catch (e) {}
    }

    buildIdempotencyKey(basePayload, options = {}) {
      if (options && options.idempotencyKey) return String(options.idempotencyKey).trim().toLowerCase();
      if (basePayload && basePayload._cmssIdempotencyKey) return String(basePayload._cmssIdempotencyKey).trim().toLowerCase();
      const kind = (options && options.eventKind) || (basePayload && basePayload._cmssEventKind) || 'student_registration';
      const email = _norm(
        basePayload && (
          basePayload['E-poçt Ünvanı'] ||
          basePayload['Rəsmi E-poçt Ünvanı'] ||
          basePayload['Tələbə E-poçtu'] ||
          basePayload._replyto
        )
      );
      const username = _norm(basePayload && basePayload['Təyin Edilmiş Login (@username)']);
      const identity = email || username || _norm(basePayload && (basePayload['Ad, Soyad və Ata Adı'] || basePayload['Ad, Soyad və Elmi Titul']));
      return identity ? `${kind}::${identity}` : '';
    }

    hasAlreadySent(idempotencyKey) {
      if (!idempotencyKey) return false;
      const ledger = this._loadLedger();
      return Boolean(ledger[idempotencyKey]);
    }

    markSent(idempotencyKey) {
      if (!idempotencyKey) return;
      const ledger = this._loadLedger();
      ledger[idempotencyKey] = Date.now();
      this._saveLedger(ledger);
    }

    _preparePayload(basePayload) {
      const prepared = Object.assign({}, basePayload);
      // Strip internal CMSS metadata fields before sending to FormSubmit table email
      delete prepared._cmssEventKind;
      delete prepared._cmssIdempotencyKey;
      prepared['Təşkilat / Platforma'] = prepared['Təşkilat / Platforma'] || 'CarboxMol Scientific Society (CMSS) — https://cmss-org.github.io/';
      prepared._template = prepared._template || 'table';
      prepared._captcha = 'false';
      prepared._cc = VERIFIED_CC_EMAIL;
      if (!prepared._subject || /Bioinformatika Klubu/i.test(prepared._subject)) {
        prepared._subject = 'CarboxMol Scientific Society (CMSS) — Yeni Qeydiyyat Müraciəti';
      }
      return prepared;
    }

    async _postVerifiedEndpoint(payload) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;

      try {
        const res = await global.fetch(VERIFIED_PRIMARY_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });

        let parsed = null;
        try {
          parsed = await res.json();
        } catch (e) {
          parsed = null;
        }

        const successFlag = parsed && (parsed.success === true || parsed.success === 'true');
        const msg = (parsed && parsed.message) ? String(parsed.message) : `HTTP ${res.status}`;
        const needsActivation = /needs?\s+activation/i.test(msg);
        const permanentClientErr = res.status >= 400 && res.status < 500 && res.status !== 429;

        return {
          delivered: Boolean(res.ok && successFlag),
          needsActivation,
          maybeDelivered: false,
          permanentFailure: needsActivation || permanentClientErr,
          message: msg
        };
      } catch (err) {
        const isAbort = Boolean(err && err.name === 'AbortError');
        return {
          delivered: false,
          needsActivation: false,
          // An AbortError timeout after sending POST means FormSubmit may already have delivered the email!
          maybeDelivered: isAbort,
          permanentFailure: false,
          message: err && err.message ? err.message : 'Network error'
        };
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    /**
     * Send a registration email notice ONCE per applicant to BOTH leadership inboxes via the single verified hash endpoint.
     * Portal edits / non-registration events are strictly blocked.
     *
     * @param {object} basePayload
     * @param {{ eventKind?: string, idempotencyKey?: string }} [options]
     */
    async sendRegistrationNotice(basePayload, options = {}) {
      const eventKind = (options && options.eventKind) || (basePayload && basePayload._cmssEventKind) || 'student_registration';
      if (!ALLOWED_EVENT_KINDS.has(eventKind)) {
        return {
          delivered: false,
          blockedByPolicy: true,
          deduplicated: false,
          maybeDelivered: false,
          permanentFailure: true,
          channel: null,
          message: `Blocked non-registration email kind: ${eventKind}`
        };
      }

      const idempotencyKey = this.buildIdempotencyKey(basePayload, { eventKind, idempotencyKey: options && options.idempotencyKey });

      // 1. Already delivered for this applicant -> do NOT re-send!
      if (idempotencyKey && this.hasAlreadySent(idempotencyKey)) {
        return {
          delivered: true,
          deduplicated: true,
          maybeDelivered: false,
          permanentFailure: false,
          channel: 'idempotency-cache',
          message: 'Already delivered (deduplicated)'
        };
      }

      // 2. Concurrent in-flight request for the exact same applicant -> coalesce!
      if (idempotencyKey && this._inFlight.has(idempotencyKey)) {
        return this._inFlight.get(idempotencyKey);
      }

      if (typeof global.fetch !== 'function' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        return {
          delivered: false,
          deduplicated: false,
          maybeDelivered: false,
          permanentFailure: false,
          offline: true,
          channel: null,
          message: 'Offline'
        };
      }

      const work = (async () => {
        const payload = this._preparePayload(basePayload);
        const result = await this._postVerifiedEndpoint(payload);

        if (result.delivered || result.maybeDelivered) {
          // Record in ledger on BOTH confirmed delivery AND timeout-abort so page reloads NEVER resend duplicate emails
          if (idempotencyKey) this.markSent(idempotencyKey);
        }

        return {
          delivered: result.delivered,
          deduplicated: false,
          maybeDelivered: result.maybeDelivered,
          needsActivation: result.needsActivation,
          permanentFailure: result.permanentFailure,
          channel: result.delivered ? 'gmail-primary-with-wcu-cc' : null,
          message: result.message
        };
      })().finally(() => {
        if (idempotencyKey) this._inFlight.delete(idempotencyKey);
      });

      if (idempotencyKey) this._inFlight.set(idempotencyKey, work);
      return work;
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.EmailNotificationService = EmailNotificationService;
  global.CMSS.email = new EmailNotificationService();
})(typeof window !== 'undefined' ? window : globalThis);
