/**
 * CarboxMol Scientific Society (CMSS) — Modular SPA Router & Prefetch Controller
 * Maps sections to their lazy JS module bundles, hydrates modules on demand,
 * prefetches modules on nav hover/focus intent, and coordinates 3D Mol Studio
 * lazy viewport hydration without blocking startup.
 */
(function (global) {
  'use strict';

  /** @type {Record<string, string[]>} */
  const SECTION_MODULES = Object.freeze({
    home: [],
    documents: [],
    curriculum: ['two-track-curriculum'],
    events: [],
    register: [],
    biotools: ['bioconductor', 'cheminformatics-tool'],
    resources: ['resources'],
    collaborators: ['collaborators'],
    coordinators: ['coordinators'],
    'coordinator-portal': ['coordinator-portal', 'biomeet', 'two-track-curriculum'],
    biomeet: ['biomeet'],
    'members-portal': ['members', 'track-diagnostic'],
    'teacher-portal': ['teacher'],
    'chairs-portal': ['president', 'coordinator-portal'],
    'admin-portal': ['president'],
    'president-portal': ['president']
  });

  class RouterController {
    constructor(loader, bus, scheduler) {
      this._loader = loader;
      this._bus = bus;
      this._scheduler = scheduler;
      this.currentSection = 'home';
      this._molStudioBootstrapped = false;
    }

    /**
     * Ensure all required lazy modules for a section are loaded before rendering.
     * @param {string} sectionId
     * @returns {Promise<void>}
     */
    async hydrateSection(sectionId) {
      this.currentSection = sectionId || 'home';
      const modules = SECTION_MODULES[sectionId] || [];
      if (modules.length > 0 && this._loader) {
        await this._loader.loadAll(modules);
      }
      if (this._bus) {
        this._bus.emit('router:navigated', { sectionId: this.currentSection });
      }
    }

    /**
     * Prefetch scripts for a target section on user hover/focus intent.
     * @param {string} sectionId
     */
    prefetchSection(sectionId) {
      const modules = SECTION_MODULES[sectionId];
      if (!modules || modules.length === 0 || !this._loader) return;
      for (let i = 0; i < modules.length; i++) {
        this._loader.prefetch(modules[i]);
      }
    }

    /**
     * Attach lightweight event delegation on nav links for zero-latency hover prefetching.
     */
    bindIntentPrefetch() {
      if (typeof document === 'undefined') return;
      const onIntent = (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('[data-target]') : null;
        if (!btn) return;
        const target = btn.getAttribute('data-target');
        if (target) this.prefetchSection(target);
      };
      document.addEventListener('pointerenter', onIntent, { capture: true, passive: true });
      document.addEventListener('focusin', onIntent, { passive: true });
    }

    /**
     * Lazy-bootstrap the heavy 470 KB 3Dmol WebGL Studio ONLY when #molStudioWrapper
     * scrolls near the viewport or when the user interacts with it.
     */
    bindLazyMolStudio() {
      if (this._molStudioBootstrapped || typeof document === 'undefined') return;
      const studioEl = document.getElementById('molStudioWrapper');
      if (!studioEl || !this._loader) return;

      const triggerLoad = () => {
        if (this._molStudioBootstrapped) return;
        this._molStudioBootstrapped = true;
        this._loader.load('mol-viewer').then(() => {
          if (global.CarboxMolStudio && !global.CarboxMolStudio.__cmssLazyProxy && typeof global.CarboxMolStudio.init === 'function') {
            global.CarboxMolStudio.init();
          }
        }).catch((err) => {
          console.error('[CMSS:Router] Failed to load 3Dmol studio:', err);
          this._molStudioBootstrapped = false;
        });
      };

      // User click/touch immediately wakes the 3D studio
      studioEl.addEventListener('pointerdown', triggerLoad, { once: true, passive: true });

      if (typeof IntersectionObserver !== 'undefined') {
        const io = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                io.disconnect();
                triggerLoad();
                break;
              }
            }
          },
          { rootMargin: '260px 0px' }
        );
        io.observe(studioEl);
      } else if (this._scheduler) {
        this._scheduler.whenIdle(triggerLoad, 2500);
      }
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.RouterController = RouterController;
  global.CMSS.router = global.CMSS.router || new RouterController(
    global.CMSS.loader,
    global.CMSS.bus,
    global.CMSS.scheduler
  );
})(typeof window !== 'undefined' ? window : globalThis);
