/**
 * CarboxMol Scientific Society (CMSS) — Core Event Bus
 * Decoupled O(1) pub/sub messaging layer isolating cross-module communication.
 */
(function (global) {
  'use strict';

  class EventBus {
    constructor() {
      /** @type {Map<string, Set<Function>>} */
      this._listeners = new Map();
      this._debug = false;
    }

    /**
     * Subscribe to an event topic.
     * @param {string} event
     * @param {Function} handler
     * @returns {Function} Unsubscribe disposer
     */
    on(event, handler) {
      if (typeof handler !== 'function') return () => {};
      let bucket = this._listeners.get(event);
      if (!bucket) {
        bucket = new Set();
        this._listeners.set(event, bucket);
      }
      bucket.add(handler);
      return () => this.off(event, handler);
    }

    /**
     * Subscribe to an event topic once.
     * @param {string} event
     * @param {Function} handler
     * @returns {Function} Unsubscribe disposer
     */
    once(event, handler) {
      if (typeof handler !== 'function') return () => {};
      const wrapper = (payload) => {
        this.off(event, wrapper);
        handler(payload);
      };
      return this.on(event, wrapper);
    }

    /**
     * Unsubscribe a handler from an event topic.
     * @param {string} event
     * @param {Function} handler
     */
    off(event, handler) {
      const bucket = this._listeners.get(event);
      if (!bucket) return;
      bucket.delete(handler);
      if (bucket.size === 0) {
        this._listeners.delete(event);
      }
    }

    /**
     * Emit an event synchronously with isolated per-handler error boundaries.
     * @param {string} event
     * @param {*} payload
     */
    emit(event, payload) {
      if (this._debug) {
        console.debug(`[CMSS:Bus] ${event}`, payload);
      }
      const bucket = this._listeners.get(event);
      if (bucket && bucket.size > 0) {
        for (const fn of Array.from(bucket)) {
          try {
            fn(payload);
          } catch (err) {
            console.error(`[CMSS:EventBus] Handler error on "${event}":`, err);
          }
        }
      }
      if (event !== '*') {
        const wildcard = this._listeners.get('*');
        if (wildcard && wildcard.size > 0) {
          for (const fn of Array.from(wildcard)) {
            try {
              fn({ event, payload });
            } catch (err) {
              console.error('[CMSS:EventBus] Wildcard handler error:', err);
            }
          }
        }
      }
    }

    /** Remove all listeners for an event (or all events if omitted). */
    clear(event) {
      if (event) this._listeners.delete(event);
      else this._listeners.clear();
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.EventBus = EventBus;
  global.CMSS.bus = global.CMSS.bus || new EventBus();
})(typeof window !== 'undefined' ? window : globalThis);
