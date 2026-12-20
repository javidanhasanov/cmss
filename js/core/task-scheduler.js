/**
 * CarboxMol Scientific Society (CMSS) — Cooperative Task & Frame Scheduler
 * Prevents main-thread freezing (INP < 50ms) via scheduler.yield(),
 * 50ms time-sliced chunking, rAF coalescing, and read/write DOM batching.
 */
(function (global) {
  'use strict';

  class TaskScheduler {
    constructor(budgetMs = 50) {
      this._budgetMs = budgetMs;
      /** @type {Map<string, number>} */
      this._rafHandles = new Map();
      /** @type {Array<Function>} */
      this._readQueue = [];
      /** @type {Array<Function>} */
      this._writeQueue = [];
      this._batchScheduled = false;
    }

    /**
     * Yield control to the browser main thread so pending input and paint run immediately.
     * Uses modern scheduler.yield() with setTimeout(0) fallback for Safari/older engines.
     * @returns {Promise<void>}
     */
    async yieldToMain() {
      if (typeof global !== 'undefined' && 'scheduler' in global && typeof global.scheduler.yield === 'function') {
        return global.scheduler.yield();
      }
      return new Promise((resolve) => setTimeout(resolve, 0));
    }

    /**
     * Process an iterable in cooperative slices respecting a 50ms frame budget.
     * Guarantees heavy loops never freeze user interactions.
     * @template T
     * @param {Array<T>} items
     * @param {(item: T, index: number) => void} processor
     * @param {{ budgetMs?: number, signal?: AbortSignal }} [options]
     * @returns {Promise<boolean>} true if completed, false if aborted
     */
    async runChunked(items, processor, options = {}) {
      if (!Array.isArray(items) || items.length === 0) return true;
      const budget = options.budgetMs || this._budgetMs;
      const signal = options.signal;
      let deadline = performance.now() + budget;

      for (let i = 0; i < items.length; i++) {
        if (signal && signal.aborted) return false;
        processor(items[i], i);

        if (performance.now() >= deadline) {
          await this.yieldToMain();
          if (signal && signal.aborted) return false;
          deadline = performance.now() + budget;
        }
      }
      return true;
    }

    /**
     * Coalesce rapid updates for a named UI key into a single requestAnimationFrame callback.
     * @param {string} key
     * @param {Function} callback
     */
    scheduleFrame(key, callback) {
      const existing = this._rafHandles.get(key);
      if (existing) cancelAnimationFrame(existing);
      const id = requestAnimationFrame((ts) => {
        this._rafHandles.delete(key);
        callback(ts);
      });
      this._rafHandles.set(key, id);
    }

    /**
     * Batch DOM measure (read) then mutate (write) passes to avoid layout thrashing.
     * @param {Function|null} readFn
     * @param {Function|null} writeFn
     */
    batchDOM(readFn, writeFn) {
      if (typeof readFn === 'function') this._readQueue.push(readFn);
      if (typeof writeFn === 'function') this._writeQueue.push(writeFn);
      if (this._batchScheduled) return;
      this._batchScheduled = true;

      requestAnimationFrame(() => {
        this._batchScheduled = false;
        const reads = this._readQueue.splice(0);
        const writes = this._writeQueue.splice(0);
        for (let i = 0; i < reads.length; i++) {
          try { reads[i](); } catch (e) { console.error('[CMSS:Scheduler] read error:', e); }
        }
        for (let i = 0; i < writes.length; i++) {
          try { writes[i](); } catch (e) { console.error('[CMSS:Scheduler] write error:', e); }
        }
      });
    }

    /**
     * Defer non-critical background work until the browser is idle.
     * @param {Function} callback
     * @param {number} [timeout=1800]
     * @returns {number}
     */
    whenIdle(callback, timeout = 1800) {
      if (typeof global.requestIdleCallback === 'function') {
        return global.requestIdleCallback(callback, { timeout });
      }
      return setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 12 }), 120);
    }

    /**
     * Debounce rapid events (e.g. search inputs) with explicit cancel support.
     * @param {Function} fn
     * @param {number} [waitMs=120]
     */
    debounce(fn, waitMs = 120) {
      let timer = null;
      const debounced = function (...args) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          fn.apply(this, args);
        }, waitMs);
      };
      debounced.cancel = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      };
      return debounced;
    }

    /**
     * Throttle high-frequency events (scroll, resize, pointermove).
     * @param {Function} fn
     * @param {number} [intervalMs=100]
     */
    throttle(fn, intervalMs = 100) {
      let last = 0;
      let trailingTimer = null;
      return function (...args) {
        const now = performance.now();
        const remaining = intervalMs - (now - last);
        if (remaining <= 0) {
          if (trailingTimer) {
            clearTimeout(trailingTimer);
            trailingTimer = null;
          }
          last = now;
          fn.apply(this, args);
        } else if (!trailingTimer) {
          trailingTimer = setTimeout(() => {
            last = performance.now();
            trailingTimer = null;
            fn.apply(this, args);
          }, remaining);
        }
      };
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.TaskScheduler = TaskScheduler;
  global.CMSS.scheduler = global.CMSS.scheduler || new TaskScheduler(50);
})(typeof window !== 'undefined' ? window : globalThis);
