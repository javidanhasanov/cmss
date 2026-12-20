/**
 * CarboxMol Scientific Society (CMSS) — On-Demand Modular Script Loader
 * Implements dependency-graph code splitting, deduplicated in-flight Promises,
 * hover/idle prefetching, retry with backoff, and zero-breakage lazy facades
 * so >1.35 MB of feature modules never block initial page load.
 */
(function (global) {
  'use strict';

  const ASSET_VERSION = '20261220_cmss_v510';

  /** @type {Record<string, { src: string, deps?: string[], onLoad?: () => void, priority?: 'high'|'low' }>} */
  const MODULE_MANIFEST = {
    'doc-contents': {
      src: `js/doc-contents.js?v=${ASSET_VERSION}`,
      priority: 'low'
    },
    'bio-tools': {
      src: `js/bio-tools.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'bio-analysis': {
      src: `js/bio-analysis.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.BioAnalysisEngine && typeof global.BioAnalysisEngine.init === 'function') {
          global.BioAnalysisEngine.init();
        }
      }
    },
    'bioconductor': {
      src: `js/bioconductor.js?v=${ASSET_VERSION}`,
      deps: ['bio-tools', 'bio-analysis'],
      priority: 'high',
      onLoad: () => {
        if (global.BioconductorEngine && !global.BioconductorEngine._initialized) {
          global.BioconductorEngine._initialized = true;
          global.BioconductorEngine.init();
        }
        if (typeof global.initBioToolsView === 'function' && !global._bioToolsBound) {
          global._bioToolsBound = true;
          global.initBioToolsView();
        }
      }
    },
    'collaborators': {
      src: `js/collaborators.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.CollaboratorsEngine && !global.CollaboratorsEngine._initialized) {
          global.CollaboratorsEngine._initialized = true;
          global.CollaboratorsEngine.init();
        }
      }
    },
    'coordinators': {
      src: `js/coordinators.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.CoordinatorsEngine && !global.CoordinatorsEngine._initialized) {
          global.CoordinatorsEngine._initialized = true;
          global.CoordinatorsEngine.init();
        }
      }
    },
    'coordinator-portal': {
      src: `js/coordinator-portal.js?v=${ASSET_VERSION}`,
      deps: ['biomeet', 'two-track-curriculum'],
      priority: 'high',
      onLoad: () => {
        if (global.CoordinatorPortal && typeof global.CoordinatorPortal.renderDashboard === 'function') {
          global.CoordinatorPortal.renderDashboard();
        }
      }
    },
    'two-track-curriculum': {
      src: `js/two-track-curriculum.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.TwoTrackCurriculumEngine && typeof global.TwoTrackCurriculumEngine.init === 'function') {
          global.TwoTrackCurriculumEngine.init();
        }
      }
    },
    'track-diagnostic': {
      src: `js/track-diagnostic.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.TrackDiagnosticEngine && typeof global.TrackDiagnosticEngine.renderPanel === 'function') {
          global.TrackDiagnosticEngine.renderPanel();
        }
      }
    },
    'cheminformatics-tool': {
      src: `js/cheminformatics-tool.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.CheminformaticsToolEngine && !global.CheminformaticsToolEngine._initialized) {
          global.CheminformaticsToolEngine.init();
        }
      }
    },
    'biomeet-access': {
      src: `js/biomeet/access-controller.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'biomeet-links': {
      src: `js/biomeet/session-links.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'biomeet-media': {
      src: `js/biomeet/media-compositor.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'biomeet-vault': {
      src: `js/biomeet/recording-vault.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'biomeet-mesh': {
      src: `js/biomeet/webrtc-mesh.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'biomeet': {
      src: `js/biomeet.js?v=${ASSET_VERSION}`,
      deps: ['biomeet-access', 'biomeet-links', 'biomeet-media', 'biomeet-vault', 'biomeet-mesh'],
      priority: 'high',
      onLoad: () => {
        if (global.BioMeetEngine && !global.BioMeetEngine._initialized) {
          global.BioMeetEngine._initialized = true;
          global.BioMeetEngine.init();
        }
      }
    },
    '3dmol': {
      src: `js/3Dmol-min.js?v=${ASSET_VERSION}`,
      priority: 'low'
    },
    'mol-viewer': {
      src: `js/mol-viewer.js?v=${ASSET_VERSION}`,
      deps: ['3dmol'],
      priority: 'low'
    },
    'members': {
      src: `js/members.js?v=${ASSET_VERSION}`,
      deps: ['track-diagnostic'],
      priority: 'high',
      onLoad: () => {
        if (global.MembersPortal && typeof global.MembersPortal.renderMembersDirectory === 'function') {
          global.MembersPortal.renderMembersDirectory();
        }
      }
    },
    'teacher': {
      src: `js/teacher.js?v=${ASSET_VERSION}`,
      deps: ['members'],
      priority: 'high'
    },
    'admin-super-control': {
      src: `js/admin-super-control.js?v=${ASSET_VERSION}`,
      priority: 'high'
    },
    'president': {
      src: `js/president.js?v=${ASSET_VERSION}`,
      deps: ['members', 'teacher', 'admin-super-control'],
      priority: 'high'
    },
    'resources': {
      src: `js/resources.js?v=${ASSET_VERSION}`,
      priority: 'high',
      onLoad: () => {
        if (global.ResourcesEngine && !global.ResourcesEngine._initialized) {
          global.ResourcesEngine._initialized = true;
          if (typeof global.ResourcesEngine.init === 'function') {
            global.ResourcesEngine.init();
          }
        }
      }
    }
  };

  class ModuleLoader {
    constructor(manifest) {
      this._manifest = manifest || MODULE_MANIFEST;
      /** @type {Set<string>} */
      this.loaded = new Set();
      /** @type {Map<string, Promise<void>>} */
      this._inFlight = new Map();
      /** @type {Set<string>} */
      this._prefetched = new Set();
      this._basePath = this._detectBasePath();
    }

    _detectBasePath() {
      try {
        const p = (global.location && global.location.pathname) || '/';
        return /\/(biomeet|biotools|collaborators|curriculum|documents|events|register)\//i.test(p) ? '../' : '';
      } catch (e) {
        return '';
      }
    }

    /**
     * Resolve relative asset path cleanly from both root and sub-routes.
     * @param {string} src
     */
    resolveUrl(src) {
      if (/^https?:\/\//i.test(src) || src.startsWith('/')) return src;
      return this._basePath + src;
    }

    /** Check whether a module is already loaded. */
    isLoaded(key) {
      return this.loaded.has(key);
    }

    /**
     * Load a single module (and its recursive dependencies) once, with retry.
     * @param {string} key
     * @returns {Promise<void>}
     */
    load(key) {
      if (this.loaded.has(key)) return Promise.resolve();
      if (this._inFlight.has(key)) return this._inFlight.get(key);

      const entry = this._manifest[key];
      if (!entry) {
        return Promise.reject(new Error(`[CMSS:ModuleLoader] Unknown module "${key}"`));
      }

      const promise = (async () => {
        // Resolve dependency graph in parallel first
        if (Array.isArray(entry.deps) && entry.deps.length > 0) {
          await Promise.all(entry.deps.map((dep) => this.load(dep)));
        }

        await this._injectScriptWithRetry(this.resolveUrl(entry.src), entry.priority || 'high', 2);
        this.loaded.add(key);

        if (typeof entry.onLoad === 'function') {
          try {
            entry.onLoad();
          } catch (err) {
            console.error(`[CMSS:ModuleLoader] onLoad error for "${key}":`, err);
          }
        }

        if (global.CMSS && global.CMSS.bus) {
          global.CMSS.bus.emit('module:loaded', { key });
        }
      })().finally(() => {
        this._inFlight.delete(key);
      });

      this._inFlight.set(key, promise);
      return promise;
    }

    /**
     * Load a batch of modules concurrently.
     * @param {string[]} keys
     */
    loadAll(keys) {
      if (!Array.isArray(keys) || keys.length === 0) return Promise.resolve();
      return Promise.all(keys.map((k) => this.load(k)));
    }

    /**
     * Hint the browser to prefetch a module script at low priority without executing it yet.
     * @param {string} key
     */
    prefetch(key) {
      if (this.loaded.has(key) || this._inFlight.has(key) || this._prefetched.has(key)) return;
      const entry = this._manifest[key];
      if (!entry || typeof document === 'undefined') return;
      this._prefetched.add(key);

      if (Array.isArray(entry.deps)) {
        entry.deps.forEach((dep) => this.prefetch(dep));
      }

      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.as = 'script';
      link.href = this.resolveUrl(entry.src);
      document.head.appendChild(link);
    }

    /**
     * Inject a <script> tag with retry & exponential backoff on transient failures.
     */
    _injectScriptWithRetry(url, priority, retriesLeft) {
      return new Promise((resolve, reject) => {
        // Avoid duplicate DOM script if already present in document
        const existing = document.querySelector(`script[data-cmss-src="${url}"]`);
        if (existing && existing.getAttribute('data-loaded') === 'true') {
          resolve();
          return;
        }

        const script = document.createElement('script');
        script.src = url;
        script.async = true;
        script.setAttribute('data-cmss-src', url);
        if (priority === 'low' || priority === 'high') {
          script.setAttribute('fetchpriority', priority);
        }

        script.onload = () => {
          script.setAttribute('data-loaded', 'true');
          resolve();
        };
        script.onerror = () => {
          script.remove();
          if (retriesLeft > 0) {
            setTimeout(() => {
              this._injectScriptWithRetry(url, priority, retriesLeft - 1).then(resolve, reject);
            }, 350 * (3 - retriesLeft));
          } else {
            reject(new Error(`[CMSS:ModuleLoader] Failed to load script: ${url}`));
          }
        };

        document.head.appendChild(script);
      });
    }

    /**
     * Register a transparent Proxy stub on window[globalName] so inline onclick handlers
     * can invoke methods on lazy-loaded engines seamlessly before the script finishes loading.
     * When the real script loads, it replaces window[globalName] directly.
     *
     * @param {string} globalName
     * @param {string} moduleKey
     */
    registerLazyObject(globalName, moduleKey) {
      if (global[globalName] && !global[globalName].__cmssLazyProxy) return;
      const loader = this;
      const target = { __cmssLazyProxy: true, __moduleKey: moduleKey };
      global[globalName] = new Proxy(target, {
        get(obj, prop) {
          if (prop in obj) return obj[prop];
          if (typeof prop === 'symbol') return undefined;
          return (...args) => {
            return loader.load(moduleKey).then(() => {
              const realObj = global[globalName];
              if (realObj && !realObj.__cmssLazyProxy && typeof realObj[prop] === 'function') {
                return realObj[prop](...args);
              }
            });
          };
        }
      });
    }

    /**
     * Register a lazy global function stub (e.g. openAnnouncementsModal, filterAnnouncements).
     * @param {string} fnName
     * @param {string} moduleKey
     */
    registerLazyFunction(fnName, moduleKey) {
      if (typeof global[fnName] === 'function' && !global[fnName].__cmssLazyFn) return;
      const loader = this;
      const stub = function (...args) {
        return loader.load(moduleKey).then(() => {
          const realFn = global[fnName];
          if (typeof realFn === 'function' && !realFn.__cmssLazyFn) {
            return realFn.apply(this, args);
          }
        });
      };
      stub.__cmssLazyFn = true;
      global[fnName] = stub;
    }
  }

  const loader = new ModuleLoader(MODULE_MANIFEST);

  // Register zero-breakage lazy facades immediately before DOMContentLoaded
  loader.registerLazyObject('BioconductorEngine', 'bioconductor');
  loader.registerLazyObject('BioAnalysisEngine', 'bio-analysis');
  loader.registerLazyObject('BioMeetEngine', 'biomeet');
  loader.registerLazyObject('CollaboratorsEngine', 'collaborators');
  loader.registerLazyObject('CoordinatorsEngine', 'coordinators');
  loader.registerLazyObject('CoordinatorPortal', 'coordinator-portal');
  loader.registerLazyObject('ResourcesEngine', 'resources');
  loader.registerLazyObject('MembersPortal', 'members');
  loader.registerLazyObject('TeacherPortal', 'teacher');
  loader.registerLazyObject('PresidentPortal', 'president');
  loader.registerLazyObject('CarboxMolStudio', 'mol-viewer');
  loader.registerLazyFunction('openAnnouncementsModal', 'bio-analysis');
  loader.registerLazyFunction('filterAnnouncements', 'bio-analysis');
  loader.registerLazyFunction('openBookModal', 'resources');
  loader.registerLazyFunction('copyCarboxMolReference', 'mol-viewer');

  global.CMSS = global.CMSS || {};
  global.CMSS.ASSET_VERSION = ASSET_VERSION;
  global.CMSS.ModuleLoader = ModuleLoader;
  global.CMSS.loader = loader;
})(typeof window !== 'undefined' ? window : globalThis);
