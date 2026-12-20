/**
 * CarboxMol Scientific Society (CMSS) — Adaptive Performance & Lifecycle Engine
 * Detects device capabilities (CPU/RAM/Save-Data/Reduced-Motion), sets adaptive
 * GPU rendering tiers, pauses off-screen / hidden background tasks via
 * contentvisibilityautostatechange + IntersectionObserver + visibilitychange,
 * and collects non-intrusive Core Web Vitals telemetry.
 */
(function (global) {
  'use strict';

  class PerformanceEngine {
    constructor() {
      this.tier = 'high';
      /** @type {Set<{ el: Element, dispose: Function }>} */
      this._observedComponents = new Set();
      this._metrics = {
        bootStart: performance.now(),
        lcpMs: null,
        clsScore: 0,
        longTasksCount: 0,
        maxLongTaskMs: 0
      };
      this.applyAdaptiveTier();
      this._initVitalsObservers();
    }

    /**
     * Classify hardware tier so low-power laptops/phones never suffer GPU blur freezes.
     * Sets data-perf-tier="high" | "balanced" | "lite" on <html>.
     */
    applyAdaptiveTier() {
      const cores = navigator.hardwareConcurrency || 4;
      const memGB = navigator.deviceMemory || 4;
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      const saveData = Boolean(conn && conn.saveData);
      const reducedMotion = Boolean(
        typeof global.matchMedia === 'function' &&
        global.matchMedia('(prefers-reduced-motion: reduce)').matches
      );

      if (reducedMotion || saveData || cores <= 2 || memGB <= 2) {
        this.tier = 'lite';
      } else if (cores <= 4 || memGB <= 4) {
        this.tier = 'balanced';
      } else {
        this.tier = 'high';
      }

      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.setAttribute('data-perf-tier', this.tier);
      }
      return this.tier;
    }

    /**
     * Pause/resume rendering-heavy widgets (WebGL, canvas, polling) whenever they are
     * off-screen, hidden in another SPA section, or the browser tab is backgrounded.
     * Uses direct `contentvisibilityautostatechange` listener with IntersectionObserver fallback.
     *
     * @param {HTMLElement} element
     * @param {{ onPause: Function, onResume: Function, rootMargin?: string }} callbacks
     * @returns {Function} disposer
     */
    observeRenderLifecycle(element, { onPause, onResume, rootMargin = '200px' }) {
      if (!element) return () => {};
      let isSkipped = false;
      let isIntersecting = true;
      let isPaused = false;

      const evaluate = () => {
        const hiddenByDoc = typeof document !== 'undefined' && document.hidden;
        const hiddenByAncestors = element.offsetParent === null && getComputedStyle(element).position !== 'fixed';
        const shouldPause = hiddenByDoc || isSkipped || !isIntersecting || hiddenByAncestors;

        if (shouldPause && !isPaused) {
          isPaused = true;
          try { if (typeof onPause === 'function') onPause(); } catch (e) {}
        } else if (!shouldPause && isPaused) {
          isPaused = false;
          try { if (typeof onResume === 'function') onResume(); } catch (e) {}
        }
      };

      const disposers = [];

      // 1. Direct listener on element with content-visibility: auto (event does not bubble reliably)
      const supportsCV = typeof document !== 'undefined' && 'contentVisibility' in document.documentElement.style;
      if (supportsCV) {
        const onCVChange = (event) => {
          isSkipped = Boolean(event.skipped);
          evaluate();
        };
        element.addEventListener('contentvisibilityautostatechange', onCVChange);
        disposers.push(() => element.removeEventListener('contentvisibilityautostatechange', onCVChange));
      }

      // 2. IntersectionObserver (both fallback for non-CV browsers and accurate viewport boundary guard)
      if (typeof IntersectionObserver !== 'undefined') {
        const io = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.target === element) {
                isIntersecting = entry.isIntersecting;
                evaluate();
              }
            }
          },
          { rootMargin }
        );
        io.observe(element);
        disposers.push(() => io.disconnect());
      }

      // 3. Document tab visibility changes
      const onVisChange = () => evaluate();
      document.addEventListener('visibilitychange', onVisChange);
      disposers.push(() => document.removeEventListener('visibilitychange', onVisChange));

      // 4. SPA route switches via EventBus
      if (global.CMSS && global.CMSS.bus) {
        const offNav = global.CMSS.bus.on('router:navigated', () => evaluate());
        disposers.push(offNav);
      }

      const dispose = () => {
        for (const fn of disposers) {
          try { fn(); } catch (e) {}
        }
        this._observedComponents.delete(record);
      };
      const record = { el: element, dispose };
      this._observedComponents.add(record);
      return dispose;
    }

    /** Non-intrusive buffered PerformanceObserver tracking LCP, CLS, and Long Tasks. */
    _initVitalsObservers() {
      if (typeof PerformanceObserver === 'undefined') return;
      try {
        const lcpObs = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          if (entries.length > 0) {
            this._metrics.lcpMs = Math.round(entries[entries.length - 1].startTime);
          }
        });
        lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (e) {}

      try {
        const clsObs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) {
              this._metrics.clsScore = Number((this._metrics.clsScore + entry.value).toFixed(4));
            }
          }
        });
        clsObs.observe({ type: 'layout-shift', buffered: true });
      } catch (e) {}

      try {
        const ltObs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            this._metrics.longTasksCount += 1;
            if (entry.duration > this._metrics.maxLongTaskMs) {
              this._metrics.maxLongTaskMs = Math.round(entry.duration);
            }
          }
        });
        ltObs.observe({ type: 'longtask', buffered: true });
      } catch (e) {}
    }

    /** Return live runtime performance telemetry snapshot. */
    getMetrics() {
      return {
        tier: this.tier,
        lcpMs: this._metrics.lcpMs,
        clsScore: this._metrics.clsScore,
        longTasksCount: this._metrics.longTasksCount,
        maxLongTaskMs: this._metrics.maxLongTaskMs,
        loadedModules: global.CMSS && global.CMSS.loader ? Array.from(global.CMSS.loader.loaded) : []
      };
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.PerformanceEngine = PerformanceEngine;
  global.CMSS.perf = global.CMSS.perf || new PerformanceEngine();
})(typeof window !== 'undefined' ? window : globalThis);
