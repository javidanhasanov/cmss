/**
 * CarboxMol — Macromolecular Crystallographic Studio Engine (OOP Architecture)
 * Classes:
 *  - MoleculeCatalog: Immutable crystallographic dataset & style strategies
 *  - OrientationTripodRenderer: Dirty-checked quaternion 2D RGB axis HUD
 *  - MolecularStudioController: WebGL 3Dmol controller with automatic off-screen
 *    and hidden-tab pausing (contentvisibilityautostatechange + IntersectionObserver
 *    + visibilitychange) so GPU/CPU usage drops to 0% when scrolled away.
 */
(function (global) {
  'use strict';

  class MoleculeCatalog {
    static ENTRIES = Object.freeze({
      dna: {
        id: 'dna',
        name: 'B-DNT (Cüt Spiral)',
        badge: 'DNT Heliks',
        pdbId: '1BNA',
        classification: 'Genetik Material / Nuklein Turşusu',
        organism: 'B-DNT Dodekamer (Dickerson-Drew)',
        resolution: '1.9 Å',
        method: 'X-RAY DIFFRACTION',
        description: 'Klassik B-formalı qoşa DNT spiralı. Qələvi cütləri (A-T və G-C), hidrogen rabitələri və antiparalel fosfodiester onurğa zənciri.',
        file: 'assets/models/1bna_dna.pdb',
        fallbackPdb: '1BNA',
        defaultStyle: 'cartoon',
        applyStyle(viewer, styleMode) {
          if (styleMode === 'stick') {
            viewer.setStyle({}, { stick: { radius: 0.22, colorscheme: 'Jmol' } });
          } else if (styleMode === 'sphere') {
            viewer.setStyle({}, { sphere: { scale: 0.75, colorscheme: 'Jmol' } });
          } else if (styleMode === 'surface') {
            viewer.setStyle({}, { cartoon: { color: 'spectrum', ribbon: true, thickness: 0.3 } });
            try {
              viewer.removeAllSurfaces();
              viewer.addSurface($3Dmol.SurfaceType.VDW, { opacity: 0.65, color: '#06b6d4' });
            } catch (e) {}
          } else {
            viewer.setStyle({}, {
              cartoon: { color: 'spectrum', ribbon: true, thickness: 0.38 },
              stick: { radius: 0.18, colorscheme: 'Jmol' }
            });
          }
        }
      },

      cyp1a1: {
        id: 'cyp1a1',
        name: 'CYP1A1 (Sitoxrom P450)',
        badge: 'Metabolik Ferment',
        pdbId: '4I8V',
        classification: 'Oksidoreduktaza / Hemoprotein',
        organism: 'Homo sapiens (İnsan)',
        resolution: '2.6 Å',
        method: 'X-RAY DIFFRACTION',
        description: 'İnsan Sitoxrom P450 1A1 fermenti. Dərman metabolizmi və kanserogenezdə iştirak edir. Aktiv mərkəzində Hem b (HEM) və alfa-naftoflavon (BHF) inhibitor kompleksi yerləşir.',
        file: 'assets/models/4i8v_cyp1a1.pdb',
        fallbackPdb: '4I8V',
        defaultStyle: 'cartoon',
        applyStyle(viewer, styleMode) {
          if (styleMode === 'stick') {
            viewer.setStyle({}, { stick: { radius: 0.2, colorscheme: 'element' } });
          } else if (styleMode === 'sphere') {
            viewer.setStyle({}, { sphere: { scale: 0.72, colorscheme: 'amino' } });
          } else if (styleMode === 'surface') {
            viewer.setStyle({ hetflag: false }, { cartoon: { color: 'spectrum' } });
            viewer.setStyle({ resn: 'HEM' }, { stick: { radius: 0.42, colorscheme: 'element' } });
            try {
              viewer.removeAllSurfaces();
              viewer.addSurface($3Dmol.SurfaceType.MS, { opacity: 0.6, color: '#0d9488' });
            } catch (e) {}
          } else {
            viewer.setStyle({ hetflag: false }, { cartoon: { color: 'spectrum', style: 'oval' } });
            viewer.setStyle({ resn: 'HEM' }, { stick: { radius: 0.42, colorscheme: 'element' } });
            viewer.setStyle({ elem: 'FE' }, { sphere: { radius: 0.95, color: '#ef4444' } });
            viewer.setStyle({ resn: 'BHF' }, { stick: { radius: 0.45, color: '#f59e0b' } });
          }
        }
      },

      akt1: {
        id: 'akt1',
        name: 'AKT1 (Zülal Kinaza B)',
        badge: 'Siqnal Kinazası',
        pdbId: '4GV1',
        classification: 'Transferaza / Onkologiya Hədəfi',
        organism: 'Homo sapiens (İnsan)',
        resolution: '1.99 Å',
        method: 'X-RAY DIFFRACTION',
        description: 'İnsan AKT1 (PKB alpha) serin/treonin kinaza domeni. Hüceyrə sağ qalması, böyüməsi və xərçəng siqnal yollarının (PI3K/AKT/mTOR) əsas tənzimləyicisidir. Kompleksində allosterik inhibitor (0XZ) mövcuddur.',
        file: 'assets/models/4gv1_akt1.pdb',
        fallbackPdb: '4GV1',
        defaultStyle: 'cartoon',
        applyStyle(viewer, styleMode) {
          if (styleMode === 'stick') {
            viewer.setStyle({}, { stick: { radius: 0.2, colorscheme: 'element' } });
          } else if (styleMode === 'sphere') {
            viewer.setStyle({}, { sphere: { scale: 0.72, colorscheme: 'amino' } });
          } else if (styleMode === 'surface') {
            viewer.setStyle({ hetflag: false }, { cartoon: { color: 'spectrum' } });
            viewer.setStyle({ resn: '0XZ' }, { stick: { radius: 0.45, color: '#ec4899' } });
            try {
              viewer.removeAllSurfaces();
              viewer.addSurface($3Dmol.SurfaceType.VDW, { opacity: 0.6, color: '#6366f1' });
            } catch (e) {}
          } else {
            viewer.setStyle({ hetflag: false }, { cartoon: { color: 'spectrum' } });
            viewer.setStyle({ resn: '0XZ' }, { stick: { radius: 0.45, color: '#ec4899' } });
            viewer.setStyle({ resn: 'TPO' }, { stick: { radius: 0.38, colorscheme: 'element' } });
          }
        }
      }
    });

    static get(molId) {
      return this.ENTRIES[molId] || null;
    }
  }

  /**
   * Dirty-checked 2D RGB crystallographic orientation tripod.
   * Skips canvas paint calls whenever quaternion remains unchanged.
   */
  class OrientationTripodRenderer {
    constructor(canvasId = 'studio-orientation-tripod') {
      this._canvasId = canvasId;
      this._lastQ = [NaN, NaN, NaN, NaN];
    }

    _rotateVector(qx, qy, qz, qw, vx, vy, vz) {
      const tx = 2 * (qy * vz - qz * vy + qw * vx);
      const ty = 2 * (qz * vx - qx * vz + qw * vy);
      const tz = 2 * (qx * vy - qy * vx + qw * vz);
      return {
        x: vx + (qy * tz - qz * ty),
        y: vy + (qz * tx - qx * tz),
        z: vz + (qx * ty - qy * tx)
      };
    }

    draw(viewer, force = false) {
      if (!viewer) return;
      const canvas = document.getElementById(this._canvasId);
      if (!canvas) return;

      let qx = 0, qy = 0, qz = 0, qw = 1;
      try {
        if (viewer.rotationGroup && viewer.rotationGroup.quaternion) {
          const q = viewer.rotationGroup.quaternion;
          qx = q.x; qy = q.y; qz = q.z; qw = q.w;
        } else {
          const v = viewer.getView();
          if (Array.isArray(v) && v.length >= 8) {
            qx = v[4]; qy = v[5]; qz = v[6]; qw = v[7];
          }
        }
      } catch (e) {}

      // Skip redundant 2D redraw if orientation has not changed meaningfully
      const eps = 1e-4;
      if (
        !force &&
        Math.abs(qx - this._lastQ[0]) < eps &&
        Math.abs(qy - this._lastQ[1]) < eps &&
        Math.abs(qz - this._lastQ[2]) < eps &&
        Math.abs(qw - this._lastQ[3]) < eps
      ) {
        return;
      }
      this._lastQ[0] = qx;
      this._lastQ[1] = qy;
      this._lastQ[2] = qz;
      this._lastQ[3] = qw;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const armLen = 20;

      ctx.clearRect(0, 0, w, h);

      const axes = [
        { name: 'X', color: '#ef4444', dir: this._rotateVector(qx, qy, qz, qw, 1, 0, 0) },
        { name: 'Y', color: '#10b981', dir: this._rotateVector(qx, qy, qz, qw, 0, 1, 0) },
        { name: 'Z', color: '#06b6d4', dir: this._rotateVector(qx, qy, qz, qw, 0, 0, 1) }
      ];
      axes.sort((a, b) => a.dir.z - b.dir.z);

      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < axes.length; i++) {
        const axis = axes[i];
        const endX = cx + axis.dir.x * armLen;
        const endY = cy - axis.dir.y * armLen;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = axis.color;
        ctx.stroke();

        ctx.fillStyle = axis.color;
        ctx.fillText(axis.name, cx + axis.dir.x * (armLen + 7), cy - axis.dir.y * (armLen + 7));
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  class MolecularStudioController {
    constructor() {
      this._viewer = null;
      this._initialized = false;
      this._currentMolecule = 'dna';
      this._currentStyle = 'cartoon';
      this._userWantsSpin = true;
      this._isPausedByLifecycle = false;
      this._spinDirection = 1;
      this._tripodFrame = null;
      this._isPointerDown = false;
      this._pointerStartX = 0;
      this._modelCache = new Map();
      this._initialViews = new Map();
      this._tripod = new OrientationTripodRenderer('studio-orientation-tripod');
      this._lifecycleDisposer = null;
      this._resizeObserver = null;
      this._uiBound = false;
    }

    init() {
      if (this._initialized) return;
      const container = document.getElementById('molViewerContainer');
      if (!container) return;

      if (typeof $3Dmol === 'undefined') {
        if (global.CMSS && global.CMSS.loader) {
          global.CMSS.loader.load('3dmol').then(() => this.init()).catch(() => this._showFallback2D());
        } else {
          setTimeout(() => this.init(), 200);
        }
        return;
      }

      this._initialized = true;
      const perfTier = (global.CMSS && global.CMSS.perf && global.CMSS.perf.tier) || 'high';

      try {
        container.innerHTML = '';
        this._viewer = $3Dmol.createViewer(container, {
          backgroundColor: '#090d16',
          antialias: perfTier !== 'lite',
          preserveDrawingBuffer: false,
          powerPreference: perfTier === 'lite' ? 'low-power' : 'default'
        });

        try {
          if (typeof this._viewer.enableFog === 'function') this._viewer.enableFog(true);
          if (this._viewer.config) this._viewer.config.disableFog = false;
          this._viewer.fogStart = 0.22;
        } catch (e) {}

        const origRender = this._viewer.render.bind(this._viewer);
        this._viewer.render = () => {
          origRender();
          this._tripod.draw(this._viewer);
        };

        container.addEventListener('pointermove', () => {
          if (this._isPointerDown) this._tripod.draw(this._viewer);
        }, { passive: true });

        this._bindUIControls();
        this._bindGestureTracking(container);
        this._bindViewportLifecycle();
        this._updateSpinButtonUI();

        const onResize = (global.CMSS && global.CMSS.scheduler)
          ? global.CMSS.scheduler.throttle(() => this._handleResize(), 120)
          : () => this._handleResize();

        global.addEventListener('resize', onResize, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
          this._resizeObserver = new ResizeObserver(onResize);
          this._resizeObserver.observe(container);
        }

        this.loadMolecule('dna');
      } catch (err) {
        console.error('[CMSS:MolStudio] WebGL init error:', err);
        this._initialized = false;
        this._showFallback2D();
      }
    }

    /**
     * Automatically pause WebGL spin & 2D tripod RAF loop whenever the studio is
     * off-screen, skipped by content-visibility, in another SPA tab, or tab hidden.
     */
    _bindViewportLifecycle() {
      const wrapper = document.getElementById('molStudioWrapper');
      if (!wrapper || !global.CMSS || !global.CMSS.perf) return;

      if (this._lifecycleDisposer) this._lifecycleDisposer();
      this._lifecycleDisposer = global.CMSS.perf.observeRenderLifecycle(wrapper, {
        rootMargin: '180px',
        onPause: () => this._pauseRendering(),
        onResume: () => this._resumeRendering()
      });
    }

    _pauseRendering() {
      this._isPausedByLifecycle = true;
      this._stopTripodLoop();
      if (this._viewer) {
        try { this._viewer.spin(false); } catch (e) {}
      }
    }

    _resumeRendering() {
      this._isPausedByLifecycle = false;
      if (!this._viewer) return;
      if (this._userWantsSpin && !this._isPointerDown) {
        try { this._viewer.spin('y', this._spinDirection * 0.8); } catch (e) {}
        this._startTripodLoop();
      } else {
        this._tripod.draw(this._viewer, true);
      }
    }

    _startTripodLoop() {
      if (this._tripodFrame !== null || this._isPausedByLifecycle || !this._userWantsSpin) return;
      const tick = () => {
        if (this._isPausedByLifecycle || !this._userWantsSpin || !this._viewer) {
          this._tripodFrame = null;
          return;
        }
        this._tripod.draw(this._viewer);
        this._tripodFrame = requestAnimationFrame(tick);
      };
      this._tripodFrame = requestAnimationFrame(tick);
    }

    _stopTripodLoop() {
      if (this._tripodFrame !== null) {
        cancelAnimationFrame(this._tripodFrame);
        this._tripodFrame = null;
      }
    }

    _handleResize() {
      if (!this._viewer || this._isPausedByLifecycle) return;
      this._viewer.resize();
      this._viewer.render();
      this._tripod.draw(this._viewer, true);
    }

    loadMolecule(molId) {
      if (!this._initialized) {
        this.init();
      }
      const mol = MoleculeCatalog.get(molId);
      if (!this._viewer || !mol) return;

      this._currentMolecule = molId;
      this._updateActiveTabs(molId);
      this._updateInfoBadge(mol);
      this._showLoader(true);

      const cached = this._modelCache.get(molId);
      if (cached) {
        this._renderModelData(cached, mol);
        return;
      }

      const base = (global.CMSS && global.CMSS.loader) ? global.CMSS.loader.resolveUrl(mol.file) : mol.file;
      fetch(base)
        .then((res) => {
          if (!res.ok) throw new Error('Local PDB not accessible');
          return res.text();
        })
        .then((pdbData) => {
          this._modelCache.set(molId, pdbData);
          this._renderModelData(pdbData, mol);
        })
        .catch(() => {
          fetch(`https://files.rcsb.org/download/${mol.fallbackPdb}.pdb`)
            .then((r) => r.text())
            .then((pdbData) => {
              this._modelCache.set(molId, pdbData);
              this._renderModelData(pdbData, mol);
            })
            .catch((err) => {
              console.error('[CMSS:MolStudio] PDB load failed:', err);
              this._showLoader(false);
            });
        });
    }

    _renderModelData(pdbData, mol) {
      if (!this._viewer) return;
      try {
        this._viewer.clear();
        this._viewer.removeAllSurfaces();
        this._viewer.addModel(pdbData, 'pdb');
        mol.applyStyle(this._viewer, this._currentStyle);
        this._viewer.zoomTo();
        this._viewer.render();

        this._initialViews.set(mol.id, this._viewer.getView());

        if (this._userWantsSpin && !this._isPausedByLifecycle) {
          this._viewer.spin('y', this._spinDirection * 0.8);
          this._startTripodLoop();
        } else {
          this._viewer.spin(false);
          this._stopTripodLoop();
        }

        this._tripod.draw(this._viewer, true);
        this._showLoader(false);
      } catch (err) {
        console.error('[CMSS:MolStudio] Render error:', err);
        this._showLoader(false);
      }
    }

    setStyle(styleName) {
      this._currentStyle = styleName;
      const mol = MoleculeCatalog.get(this._currentMolecule);
      if (!this._viewer || !mol) return;
      this._viewer.removeAllSurfaces();
      mol.applyStyle(this._viewer, this._currentStyle);
      this._viewer.render();
      this._tripod.draw(this._viewer, true);
      this._updateActiveStyleButtons(styleName);
    }

    toggleSpin() {
      if (!this._viewer) return;
      this._userWantsSpin = !this._userWantsSpin;
      if (this._userWantsSpin && !this._isPausedByLifecycle) {
        this._viewer.spin('y', this._spinDirection * 0.8);
        this._startTripodLoop();
      } else {
        this._viewer.spin(false);
        this._stopTripodLoop();
      }
      this._updateSpinButtonUI();
    }

    resetView() {
      if (!this._viewer) return;
      try { this._viewer.spin(false); } catch (e) {}

      const savedView = this._initialViews.get(this._currentMolecule);
      if (savedView) {
        this._viewer.setView(savedView);
      } else if (this._viewer.rotationGroup && this._viewer.rotationGroup.quaternion) {
        this._viewer.rotationGroup.quaternion.set(0, 0, 0, 1);
      }
      this._viewer.zoomTo();
      this._viewer.render();

      this._spinDirection = 1;
      if (!this._userWantsSpin) {
        this._userWantsSpin = true;
        this._updateSpinButtonUI();
      }
      if (!this._isPausedByLifecycle) {
        this._viewer.spin('y', 0.8);
        this._startTripodLoop();
      }
      this._tripod.draw(this._viewer, true);

      const resetBtn = document.getElementById('molResetBtn');
      if (resetBtn) {
        resetBtn.classList.add('ring-2', 'ring-cyan-400');
        setTimeout(() => resetBtn.classList.remove('ring-2', 'ring-cyan-400'), 350);
      }
    }

    toggleFullscreen() {
      const wrapper = document.getElementById('molStudioWrapper');
      if (!wrapper) return;
      if (!document.fullscreenElement) {
        if (wrapper.requestFullscreen) wrapper.requestFullscreen();
        else if (wrapper.webkitRequestFullscreen) wrapper.webkitRequestFullscreen();
      } else if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }

    _bindGestureTracking(container) {
      container.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        this._isPointerDown = true;
        this._pointerStartX = e.clientX;
        if (this._userWantsSpin && this._viewer) {
          try { this._viewer.spin(false); } catch (err) {}
        }
      }, { passive: true });

      const onRelease = (e) => {
        if (!this._isPointerDown) return;
        this._isPointerDown = false;
        if (e && typeof e.clientX === 'number') {
          const dx = e.clientX - this._pointerStartX;
          if (Math.abs(dx) > 20) this._spinDirection = dx > 0 ? 1 : -1;
        }
        if (this._userWantsSpin && !this._isPausedByLifecycle && this._viewer) {
          try { this._viewer.spin('y', this._spinDirection * 0.8); } catch (err) {}
          this._startTripodLoop();
        }
        this._tripod.draw(this._viewer, true);
      };

      global.addEventListener('pointerup', onRelease, { passive: true });
      global.addEventListener('pointercancel', onRelease, { passive: true });
    }

    _bindUIControls() {
      if (this._uiBound) return;
      this._uiBound = true;

      document.querySelectorAll('.mol-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const molId = btn.getAttribute('data-mol');
          if (molId && molId !== this._currentMolecule) this.loadMolecule(molId);
        });
      });

      document.querySelectorAll('.mol-style-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const style = btn.getAttribute('data-style');
          if (style) this.setStyle(style);
        });
      });

      const spinBtn = document.getElementById('molSpinBtn');
      if (spinBtn) spinBtn.addEventListener('click', () => this.toggleSpin());

      const resetBtn = document.getElementById('molResetBtn');
      if (resetBtn) resetBtn.addEventListener('click', () => this.resetView());

      const fsBtn = document.getElementById('molFullscreenBtn');
      if (fsBtn) fsBtn.addEventListener('click', () => this.toggleFullscreen());

      const infoToggleBtn = document.getElementById('molInfoToggleBtn');
      const infoModal = document.getElementById('molInfoDrawer');
      if (infoToggleBtn && infoModal) {
        infoToggleBtn.addEventListener('click', () => infoModal.classList.toggle('hidden'));
      }
    }

    _updateSpinButtonUI() {
      const spinBtn = document.getElementById('molSpinBtn');
      if (!spinBtn) return;
      spinBtn.innerHTML = this._userWantsSpin
        ? '<i class="fa-solid fa-pause text-xs text-cyan-400"></i> <span class="hidden sm:inline">Pauza</span>'
        : '<i class="fa-solid fa-play text-xs text-cyan-400"></i> <span class="hidden sm:inline">Fırlat</span>';
      spinBtn.classList.toggle('ring-1', this._userWantsSpin);
      spinBtn.classList.toggle('ring-cyan-400', this._userWantsSpin);
      spinBtn.setAttribute('title', this._userWantsSpin ? 'Döndürməni dayandır (Pauza)' : 'Avtomatik fırlanmanı başlat (Pley)');
    }

    _updateActiveTabs(molId) {
      document.querySelectorAll('.mol-tab-btn').forEach((btn) => {
        const isMatch = btn.getAttribute('data-mol') === molId;
        btn.classList.toggle('active', isMatch);
        if (isMatch) btn.setAttribute('data-active', 'true');
        else btn.removeAttribute('data-active');
      });
    }

    _updateActiveStyleButtons(styleName) {
      document.querySelectorAll('.mol-style-btn').forEach((btn) => {
        const isMatch = btn.getAttribute('data-style') === styleName;
        btn.classList.toggle('active', isMatch);
        if (isMatch) btn.setAttribute('data-active', 'true');
        else btn.removeAttribute('data-active');
      });
    }

    _updateInfoBadge(mol) {
      const titleEl = document.getElementById('molInfoTitle');
      const subtitleEl = document.getElementById('molInfoSubtitle');
      const badgeEl = document.getElementById('molInfoBadge');
      const descEl = document.getElementById('molInfoDesc');
      if (titleEl) titleEl.textContent = mol.name;
      if (subtitleEl) subtitleEl.textContent = `${mol.pdbId} • ${mol.resolution} • ${mol.method}`;
      if (badgeEl) badgeEl.textContent = mol.badge;
      if (descEl) descEl.textContent = mol.description;
    }

    _showLoader(show) {
      const loader = document.getElementById('molLoader');
      if (loader) loader.classList.toggle('hidden', !show);
    }

    _showFallback2D() {
      const container = document.getElementById('molViewerContainer');
      if (container) {
        container.innerHTML = '<div class="p-6 text-center text-slate-400 font-semibold text-xs">WebGL 3D dəstəklənmir.</div>';
      }
    }

    copyReference(btnEl) {
      const citationText = 'Hajizadeh, S. M., & Murshudov, G. N. (2026). CarboxMol: Macromolecular Crystallography & Structural Bioinformatics Workbench (Under Active Development). Official Web Platform: https://carboxmol.github.io';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(citationText).catch(() => {});
      } else {
        const ta = document.createElement('textarea');
        ta.value = citationText;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
      }

      if (btnEl) {
        const origHtml = btnEl.innerHTML;
        btnEl.innerHTML = '<i class="fa-solid fa-check text-[10px]"></i> <span>Kopyalandı</span>';
        setTimeout(() => { btnEl.innerHTML = origHtml; }, 2000);
      }

      if (typeof global.showToast === 'function') {
        global.showToast('CarboxMol akademik istinadı (Reference) mübadilə buferinə kopyalandı!', 'success');
      }
    }
  }

  const studio = new MolecularStudioController();

  global.MoleculeCatalog = MoleculeCatalog;
  global.OrientationTripodRenderer = OrientationTripodRenderer;
  global.MolecularStudioController = MolecularStudioController;
  global.copyCarboxMolReference = (btnEl) => studio.copyReference(btnEl);

  global.CarboxMolStudio = {
    loadMolecule: (id) => studio.loadMolecule(id),
    setStyle: (s) => studio.setStyle(s),
    toggleSpin: () => studio.toggleSpin(),
    resetView: () => studio.resetView(),
    toggleFullscreen: () => studio.toggleFullscreen(),
    copyReference: (btn) => studio.copyReference(btn),
    init: () => studio.init()
  };

  // Auto-init immediately when lazy-loaded by RouterController (or when script is already present)
  if (document.readyState !== 'loading') {
    studio.init();
  } else {
    document.addEventListener('DOMContentLoaded', () => studio.init());
  }
})(typeof window !== 'undefined' ? window : globalThis);
