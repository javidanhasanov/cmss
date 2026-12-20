/**
 * CarboxMol Scientific Society (CMSS) — Interactive Cheminformatics SMILES & Lipinski Ro5 Workbench (v4.7.0)
 * Pure client-side SMILES graph parser, physicochemical descriptor engine & RDKit/Colab code generator.
 * Bridges Week 3 ( Kimya & Keminformatika) -> Week 24 (Molekulyar Dokinq & SBDD) & 12-Week Docking Course.
 */
(function (global) {
  'use strict';

  const ATOMIC_WEIGHTS = {
    H: 1.00794, B: 10.811, C: 12.0107, N: 14.0067, O: 15.9994, F: 18.9984,
    P: 30.97376, S: 32.065, Cl: 35.453, Br: 79.904, I: 126.90447,
    Na: 22.98977, K: 39.0983, Mg: 24.305, Ca: 40.078, Fe: 55.845, Zn: 65.38
  };

  // Standard valence tables for implicit H calculation (Daylight SMILES rules)
  const ORGANIC_VALENCES = {
    B: [3], C: [4], N: [3, 5], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1], Br: [1], I: [1]
  };

  // Atomic Crippen-like fragment contributions for fast educational cLogP estimation
  const LOGP_CONTRIB = {
    C_aliph: 0.25, C_arom: 0.29, C_carbonyl: -0.22,
    N_aliph: -0.78, N_arom: -0.32, O_oh: -0.68, O_ether: -0.25, O_carbonyl: -0.38,
    F: 0.42, Cl: 0.69, Br: 0.88, I: 1.15, S: 0.55, P: -0.20, default: 0.0
  };

  const PRESET_MOLECULES = [
    {
      id: 'astragalin',
      name: 'Astragalin (CMSS EGFR/CDK2 Flagman)',
      tag: 'Flavonol Glikozid • Dokinq',
      smiles: 'O=c1c(O[C@@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)c(-c2ccc(O)cc2)oc2cc(O)cc(O)c12',
      note: 'CMSS-in EGFR/CDK2 molekulyar dokinq və dərman dizaynı layihəsində əsas tədqiqat liqandı.'
    },
    {
      id: 'isoquercitrin',
      name: 'Isoquercitrin (Quercetin-3-O-glucoside)',
      tag: 'Flavonoid • Dokinq',
      smiles: 'O=c1c(O[C@@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)c(-c2ccc(O)c(O)c2)oc2cc(O)cc(O)c12',
      note: 'CMSS-2026/SK-08 EGFR/CDK2 dokinq layihəsinin ikinci əsas təbii polifenol liqandı.'
    },
    {
      id: 'gefitinib',
      name: 'Gefitinib (Iressa — EGFR İnhibitoru)',
      tag: 'FDA Onkologiya Dərmanı',
      smiles: 'COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1',
      note: 'Tirozin kinaza (EGFR) klinik referans inhibitoru — dokinq müqayisə standartı.'
    },
    {
      id: 'aspirin',
      name: 'Aspirin (Asetilsalisil turşusu)',
      tag: 'COX-1/COX-2 İnhibitoru',
      smiles: 'CC(=O)Oc1ccccc1C(=O)O',
      note: 'Klassik kiçik molekul nümunəsi — Lipinski Ro5 tam uyğundur (0 pozuntu).'
    },
    {
      id: 'caffeine',
      name: 'Kofein (Caffeine)',
      tag: 'Purin Alkaloidi',
      smiles: 'Cn1cnc2c1c(=O)n(C)c(=O)n2C',
      note: 'Aromatik heterotsiklik azot halqaları olan klassik CNS aktiv molekul.'
    },
    {
      id: 'ibuprofen',
      name: 'İbuprofen',
      tag: 'NSAID • Lipofilik',
      smiles: 'CC(C)Cc1ccc(C(C)C(=O)O)cc1',
      note: 'Fəal oral dərman profili: MW 206.3 Da, 1 HBD, 2 HBA, yüksək membran keçiriciliyi.'
    }
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Parse a SMILES string into an explicit molecular graph (atoms + bonds) and compute
   * accurate chemical formula, exact molecular weight, HBD, HBA, TPSA, rotatable bonds,
   * ring count, estimated cLogP, and Lipinski Rule-of-5 compliance.
   */
  function analyzeSmiles(rawSmiles) {
    const smiles = String(rawSmiles || '').trim().split(/\s+/)[0];
    if (!smiles) throw new Error('SMILES sətri boşdur.');

    const atoms = [];
    const bonds = [];
    const branchStack = [];
    const ringOpen = new Map();

    let prevIdx = -1;
    let pendingBond = null; // 1, 2, 3, 1.5
    let i = 0;

    const addBond = (a, b, order) => {
      if (a < 0 || b < 0 || a === b) return;
      const ord = order !== null ? order : ((atoms[a].aromatic && atoms[b].aromatic) ? 1.5 : 1);
      bonds.push({ a, b, order: ord });
      atoms[a].neighbors.push({ idx: b, order: ord });
      atoms[b].neighbors.push({ idx: a, order: ord });
    };

    while (i < smiles.length) {
      const ch = smiles[i];

      if (ch === '(') {
        branchStack.push(prevIdx);
        i++;
        continue;
      }
      if (ch === ')') {
        if (branchStack.length === 0) throw new Error('SMILES mötərizə balansı pozulub.');
        prevIdx = branchStack.pop();
        pendingBond = null;
        i++;
        continue;
      }
      if (ch === '.') {
        prevIdx = -1;
        pendingBond = null;
        i++;
        continue;
      }
      if (ch === '-' || ch === '/' || ch === '\\') {
        pendingBond = 1;
        i++;
        continue;
      }
      if (ch === '=') {
        pendingBond = 2;
        i++;
        continue;
      }
      if (ch === '#') {
        pendingBond = 3;
        i++;
        continue;
      }
      if (ch === ':') {
        pendingBond = 1.5;
        i++;
        continue;
      }

      // Ring closure: single digit or %NN
      if ((ch >= '0' && ch <= '9') || ch === '%') {
        let ringId = '';
        if (ch === '%') {
          ringId = smiles.slice(i + 1, i + 3);
          i += 3;
        } else {
          ringId = ch;
          i++;
        }
        if (prevIdx < 0) throw new Error(`Halqa bağlanması (${ringId}) atomdan əvvəl gələ bilməz.`);
        if (ringOpen.has(ringId)) {
          const open = ringOpen.get(ringId);
          ringOpen.delete(ringId);
          const bondOrd = pendingBond !== null ? pendingBond : open.bond;
          addBond(open.idx, prevIdx, bondOrd);
        } else {
          ringOpen.set(ringId, { idx: prevIdx, bond: pendingBond });
        }
        pendingBond = null;
        continue;
      }

      // Bracket atom e.g. [C@@H], [nH], [O-], [NH3+], [13C]
      if (ch === '[') {
        const closeIdx = smiles.indexOf(']', i + 1);
        if (closeIdx === -1) throw new Error('Bağlanmamış "[" atom bloku.');
        const inner = smiles.slice(i + 1, closeIdx);
        const m = inner.match(/^(\d*)([A-Z][a-z]?|[bcnops])(?:@@?)?(?:H(\d*))?([+-]\d*|[+-]+)?(?::\d+)?$/);
        if (!m) throw new Error(`Tanınmayan atom bloku: [${inner}]`);
        const rawSym = m[2];
        const aromatic = rawSym === rawSym.toLowerCase();
        const elem = aromatic ? rawSym.toUpperCase() : rawSym;
        if (!ATOMIC_WEIGHTS[elem]) throw new Error(`Dəstəklənməyən element: ${elem}`);
        let explicitH = 0;
        if (/H/.test(inner.slice(m[1].length + rawSym.length))) {
          explicitH = m[3] ? Number(m[3]) : 1;
        }
        let charge = 0;
        if (m[4]) {
          const cStr = m[4];
          const sign = cStr[0] === '+' ? 1 : -1;
          if (/^[+-]\d+$/.test(cStr)) charge = sign * Number(cStr.slice(1));
          else charge = sign * cStr.length;
        }
        const idx = atoms.length;
        atoms.push({ elem, aromatic, bracket: true, explicitH, charge, neighbors: [] });
        if (prevIdx >= 0) addBond(prevIdx, idx, pendingBond);
        prevIdx = idx;
        pendingBond = null;
        i = closeIdx + 1;
        continue;
      }

      // Organic subset atom (Cl, Br, or single-letter B,C,N,O,P,S,F,I or aromatic b,c,n,o,p,s)
      let rawSym = '';
      if (smiles.slice(i, i + 2) === 'Cl' || smiles.slice(i, i + 2) === 'Br') {
        rawSym = smiles.slice(i, i + 2);
        i += 2;
      } else if (/[BCNOPSFIbcnops]/.test(ch)) {
        rawSym = ch;
        i++;
      } else {
        throw new Error(`SMILES sintaksis xətası: "${ch}" (mövqe ${i + 1})`);
      }

      const aromatic = rawSym === rawSym.toLowerCase();
      const elem = aromatic ? rawSym.toUpperCase() : rawSym;
      const idx = atoms.length;
      atoms.push({ elem, aromatic, bracket: false, explicitH: 0, charge: 0, neighbors: [] });
      if (prevIdx >= 0) addBond(prevIdx, idx, pendingBond);
      prevIdx = idx;
      pendingBond = null;
    }

    if (atoms.length === 0) throw new Error('SMILES daxilində heç bir atom tapılmadı.');
    if (ringOpen.size > 0) throw new Error(`Bağlanmamış halqa indeksi: ${Array.from(ringOpen.keys()).join(', ')}`);

    // Compute implicit H for each atom
    atoms.forEach((a) => {
      if (a.bracket) {
        a.implicitH = 0;
      } else {
        const bondSum = a.neighbors.reduce((s, n) => s + n.order, 0);
        if (a.aromatic) {
          // Daylight aromatic valence: e.g. c (4), n (3), o/s (2)
          const aromDeg = a.neighbors.filter((n) => n.order === 1.5).length;
          const nonAromSum = a.neighbors.filter((n) => n.order !== 1.5).reduce((s, n) => s + n.order, 0);
          if (a.elem === 'C') {
            // Aromatic C uses 3 electrons in ring (when aromDeg>=2) -> 4 - 3 - nonAromSum (or 4 - round(bondSum) if fused)
            const used = aromDeg >= 3 ? 4 : (3 + nonAromSum);
            a.implicitH = Math.max(0, 4 - used);
          } else if (a.elem === 'N') {
            // Unbracketed aromatic 'n' has lone pair in sp2 (like pyridine) -> 0 implicit H
            a.implicitH = 0;
          } else {
            a.implicitH = 0;
          }
        } else {
          const valences = ORGANIC_VALENCES[a.elem] || [0];
          let targetVal = valences[valences.length - 1];
          for (const v of valences) {
            if (v >= bondSum) { targetVal = v; break; }
          }
          a.implicitH = Math.max(0, Math.round(targetVal - bondSum));
        }
      }
      a.totalH = a.explicitH + a.implicitH;
    });

    // Connected components (for exact ring count = E - V + C)
    const visited = new Array(atoms.length).fill(false);
    let components = 0;
    for (let idx = 0; idx < atoms.length; idx++) {
      if (visited[idx]) continue;
      components++;
      const stack = [idx];
      visited[idx] = true;
      while (stack.length) {
        const cur = stack.pop();
        for (const nb of atoms[cur].neighbors) {
          if (!visited[nb.idx]) {
            visited[nb.idx] = true;
            stack.push(nb.idx);
          }
        }
      }
    }

    // Bridge detection (Tarjan) to identify exact ring bonds vs non-ring bonds (for Rotatable Bonds)
    const disc = new Array(atoms.length).fill(-1);
    const low = new Array(atoms.length).fill(-1);
    const bridgeSet = new Set();
    let timer = 0;
    const dfsBridge = (u, parent) => {
      disc[u] = low[u] = timer++;
      for (const nb of atoms[u].neighbors) {
        const v = nb.idx;
        if (v === parent) continue;
        if (disc[v] === -1) {
          dfsBridge(v, u);
          low[u] = Math.min(low[u], low[v]);
          if (low[v] > disc[u]) {
            bridgeSet.add(u < v ? `${u}-${v}` : `${v}-${u}`);
          }
        } else {
          low[u] = Math.min(low[u], disc[v]);
        }
      }
    };
    for (let u = 0; u < atoms.length; u++) {
      if (disc[u] === -1) dfsBridge(u, -1);
    }

    // Element counts, MW, HBD, HBA, TPSA, cLogP
    const counts = {};
    let totalH = 0;
    let heavyAtoms = 0;
    let hbd = 0;
    let hba = 0;
    let tpsa = 0;
    let clogp = 0;
    let aromaticAtoms = 0;

    atoms.forEach((a) => {
      if (a.elem !== 'H') heavyAtoms++;
      counts[a.elem] = (counts[a.elem] || 0) + 1;
      totalH += a.totalH;
      if (a.aromatic) aromaticAtoms++;

      const hasDoubleO = a.neighbors.some((n) => n.order === 2 && atoms[n.idx].elem === 'O');
      const deg = a.neighbors.length;

      if (a.elem === 'O' || a.elem === 'N') {
        hba++;
        if (a.totalH > 0) hbd++;
      }

      // Ertl TPSA standard fragment values (Å²)
      if (a.elem === 'O') {
        if (a.totalH > 0) tpsa += 20.23; // -OH
        else if (a.neighbors.some((n) => n.order === 2)) tpsa += 17.07; // =O
        else if (a.aromatic) tpsa += 13.14; // aromatic -o-
        else tpsa += 9.23; // ether -O-
      } else if (a.elem === 'N') {
        if (a.aromatic && a.totalH > 0) tpsa += 15.79; // [nH]
        else if (a.aromatic) tpsa += 12.89; // aromatic n
        else if (a.totalH >= 2) tpsa += 26.02; // -NH2
        else if (a.totalH === 1) tpsa += 12.03; // -NH-
        else if (a.neighbors.some((n) => n.order === 3)) tpsa += 23.79; // -C#N
        else tpsa += 3.24; // tertiary N
      }

      // Educational atomic cLogP estimate
      if (a.elem === 'C') {
        clogp += hasDoubleO ? LOGP_CONTRIB.C_carbonyl : (a.aromatic ? LOGP_CONTRIB.C_arom : LOGP_CONTRIB.C_aliph);
      } else if (a.elem === 'N') {
        clogp += a.aromatic ? LOGP_CONTRIB.N_arom : LOGP_CONTRIB.N_aliph;
      } else if (a.elem === 'O') {
        if (a.totalH > 0) clogp += LOGP_CONTRIB.O_oh;
        else if (a.neighbors.some((n) => n.order === 2)) clogp += LOGP_CONTRIB.O_carbonyl;
        else clogp += LOGP_CONTRIB.O_ether;
      } else if (LOGP_CONTRIB[a.elem] !== undefined) {
        clogp += LOGP_CONTRIB[a.elem];
      }
      if (deg === 0 && a.elem === 'O') clogp -= 0.4;
    });

    if (totalH > 0) counts.H = (counts.H || 0) + totalH;

    // Exact Molecular Weight
    let mw = 0;
    Object.entries(counts).forEach(([el, n]) => {
      mw += (ATOMIC_WEIGHTS[el] || 0) * n;
    });

    // Hill System Molecular Formula (C, H, then alphabetical)
    const formulaParts = [];
    if (counts.C) formulaParts.push('C' + (counts.C > 1 ? counts.C : ''));
    if (counts.H) formulaParts.push('H' + (counts.H > 1 ? counts.H : ''));
    Object.keys(counts)
      .filter((el) => el !== 'C' && el !== 'H')
      .sort()
      .forEach((el) => {
        formulaParts.push(el + (counts[el] > 1 ? counts[el] : ''));
      });
    const formula = formulaParts.join('');

    // Rotatable bonds: non-ring (bridge) single bonds between non-terminal heavy atoms (excluding amide C(=O)-N)
    let rotBonds = 0;
    bonds.forEach((b) => {
      if (b.order !== 1) return;
      const key = b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`;
      if (!bridgeSet.has(key)) return; // inside a ring
      const atA = atoms[b.a];
      const atB = atoms[b.b];
      if (atA.neighbors.length <= 1 || atB.neighbors.length <= 1) return; // terminal bond
      const isAmide = (atA.elem === 'C' && atB.elem === 'N' && atA.neighbors.some((n) => n.order === 2 && atoms[n.idx].elem === 'O')) ||
                      (atB.elem === 'C' && atA.elem === 'N' && atB.neighbors.some((n) => n.order === 2 && atoms[n.idx].elem === 'O'));
      if (!isAmide) rotBonds++;
    });

    const ringCount = Math.max(0, bonds.length - atoms.length + components);
    const mwRound = Number(mw.toFixed(2));
    const tpsaRound = Number(tpsa.toFixed(1));
    const clogpRound = Number(clogp.toFixed(2));

    const ro5Checks = [
      { label: 'MW ≤ 500 Da', value: `${mwRound} Da`, pass: mwRound <= 500 },
      { label: 'HBD ≤ 5', value: String(hbd), pass: hbd <= 5 },
      { label: 'HBA ≤ 10', value: String(hba), pass: hba <= 10 },
      { label: 'cLogP ≤ 5', value: String(clogpRound), pass: clogpRound <= 5 }
    ];
    const ro5Violations = ro5Checks.filter((c) => !c.pass).length;
    const ro5Pass = ro5Violations <= 1;

    return {
      smiles,
      formula,
      mw: mwRound,
      heavyAtoms,
      ringCount,
      aromaticAtoms,
      hbd,
      hba,
      tpsa: tpsaRound,
      clogp: clogpRound,
      rotBonds,
      ro5Checks,
      ro5Violations,
      ro5Pass
    };
  }

  class CheminformaticsToolEngine {
    constructor() {
      this._initialized = false;
      this.currentPresetId = 'astragalin';
    }

    init() {
      this._initialized = true;
      this.renderShell();
      this.loadPreset('astragalin');
    }

    renderShell() {
      const root = document.getElementById('cheminformaticsToolMount');
      if (!root) return;

      root.innerHTML = `
        <div class="glass-panel p-6 sm:p-8 rounded-3xl border border-amber-500/35 bg-gradient-to-br from-slate-900/95 via-amber-950/15 to-slate-950/95 space-y-6 shadow-xl">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                 Həftə 3 (Keminformatika) &amp; Həftə 24 (Dokinq) Aləti
              </span>
              <h3 class="text-lg sm:text-2xl font-extrabold text-white mt-1.5 flex items-center gap-2">
                <i class="fa-solid fa-flask-vial text-amber-400"></i> CMSS Keminformatika: SMILES &amp; Lipinski Ro5 Analizatoru
              </h3>
              <p class="text-xs text-slate-300 mt-1 max-w-3xl">
                İstənilən SMILES kimyəvi sətrini brauzerdə real molekulyar qraf kimi təhlil edin: dəqiq formula, molekulyar kütlə (Da), HBD/HBA, Ertl TPSA, fırlanan rabitələr, Lipinski Ro5 dərman uyğunluğu və 1 kliklə hazır <strong>RDKit (Google Colab)</strong> Python kodu.
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0 flex-wrap">
              <button type="button" onclick="CheminformaticsToolEngine.copyRdkitCode()"
                class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-extrabold flex items-center gap-1.5 transition">
                <i class="fa-brands fa-python"></i> RDKit Colab Kodunu Kopyala
              </button>
            </div>
          </div>

          <!-- Preset Chips -->
          <div class="space-y-2">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">CMSS Tədqiqat &amp; Referans Liqand Nümunələri:</span>
            <div class="flex items-center gap-2 flex-wrap" id="chemPresetButtons">
              ${PRESET_MOLECULES.map((p) => `
                <button type="button" data-preset="${p.id}" onclick="CheminformaticsToolEngine.loadPreset('${p.id}')"
                  class="chem-preset-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-950/90 text-slate-300 border border-slate-800 hover:border-amber-500/45 hover:text-amber-200 transition">
                  ${esc(p.name)}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- SMILES Input + Action -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div class="lg:col-span-5 space-y-4">
              <div class="space-y-1.5">
                <label for="chemSmilesInput" class="block text-xs font-bold text-slate-300">SMILES Kimyəvi Təsviri:</label>
                <textarea id="chemSmilesInput" rows="3"
                  placeholder="Məs: CC(=O)Oc1ccccc1C(=O)O"
                  class="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-2xl p-3.5 text-amber-200 font-mono text-xs leading-relaxed outline-none"></textarea>
                <p id="chemPresetNote" class="text-[11px] text-slate-400 leading-relaxed"></p>
              </div>
              <button type="button" onclick="CheminformaticsToolEngine.runAnalysis()"
                class="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-teal-500 hover:from-amber-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2">
                <i class="fa-solid fa-atom"></i> Molekulu Analiz Et &amp; Lipinski Ro5 Hesabla
              </button>

              <!-- Ready-to-run RDKit Python Snippet -->
              <div class="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
                    <i class="fa-brands fa-python"></i> Google Colab / RDKit Kodu
                  </span>
                  <button type="button" onclick="CheminformaticsToolEngine.copyRdkitCode()"
                    class="text-[10px] font-bold text-slate-300 hover:text-white px-2 py-0.5 rounded bg-slate-800 border border-slate-700 transition">
                    Kopyala
                  </button>
                </div>
                <pre id="chemRdkitCodeBox" class="text-[10px] font-mono text-teal-200 bg-slate-900/90 p-3 rounded-xl overflow-x-auto leading-relaxed"></pre>
              </div>
            </div>

            <!-- Output Descriptors & Lipinski Card -->
            <div class="lg:col-span-7 space-y-4" id="chemResultsContainer">
              <!-- Populated dynamically -->
            </div>
          </div>
        </div>
      `;
    }

    loadPreset(presetId) {
      const preset = PRESET_MOLECULES.find((p) => p.id === presetId) || PRESET_MOLECULES[0];
      this.currentPresetId = preset.id;
      const input = document.getElementById('chemSmilesInput');
      const noteEl = document.getElementById('chemPresetNote');
      if (input) input.value = preset.smiles;
      if (noteEl) noteEl.innerText = `${preset.tag} — ${preset.note}`;

      document.querySelectorAll('.chem-preset-btn').forEach((btn) => {
        const active = btn.getAttribute('data-preset') === preset.id;
        btn.className = active
          ? 'chem-preset-btn px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500/20 text-amber-200 border border-amber-400/60 shadow transition'
          : 'chem-preset-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-950/90 text-slate-300 border border-slate-800 hover:border-amber-500/45 hover:text-amber-200 transition';
      });

      this.runAnalysis();
    }

    buildRdkitSnippet(smiles) {
      const safeSmiles = String(smiles || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      return `# !pip install -q rdkit
from rdkit import Chem
from rdkit.Chem import Descriptors, Lipinski, rdMolDescriptors

smiles = "${safeSmiles}"
mol = Chem.MolFromSmiles(smiles)
print("Formula :", rdMolDescriptors.CalcMolFormula(mol))
print("MW (Da) :", round(Descriptors.MolWt(mol), 2))
print("cLogP   :", round(Descriptors.MolLogP(mol), 2))
print("TPSA    :", round(rdMolDescriptors.CalcTPSA(mol), 1), "Å²")
print("HBD/HBA :", Lipinski.NumHDonors(mol), "/", Lipinski.NumHAcceptors(mol))
print("RotBonds:", Lipinski.NumRotatableBonds(mol))`;
    }

    copyRdkitCode() {
      const input = document.getElementById('chemSmilesInput');
      const snippet = this.buildRdkitSnippet(input ? input.value.trim() : '');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(snippet).then(() => {
          if (typeof global.showToast === 'function') global.showToast('RDKit Python kodu kopyalandı! Google Colab-a yapışdırıb işlədə bilərsiniz.', 'success');
        }).catch(() => {});
      }
    }

    runAnalysis() {
      const input = document.getElementById('chemSmilesInput');
      const out = document.getElementById('chemResultsContainer');
      const codeBox = document.getElementById('chemRdkitCodeBox');
      if (!input || !out) return;

      const raw = input.value.trim();
      if (codeBox) codeBox.textContent = this.buildRdkitSnippet(raw);

      try {
        const r = analyzeSmiles(raw);
        out.innerHTML = `
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Kimyəvi Formula</span>
              <span class="text-base font-black text-teal-300 font-mono mt-0.5 block">${esc(r.formula)}</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Molekulyar Kütlə (MW)</span>
              <span class="text-base font-black text-white font-mono mt-0.5 block">${r.mw} <span class="text-[11px] font-normal text-slate-400">Da</span></span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">TPSA (Polyar Səth)</span>
              <span class="text-base font-black text-cyan-300 font-mono mt-0.5 block">${r.tpsa} <span class="text-[11px] font-normal text-slate-400">Å²</span></span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">HBD / HBA</span>
              <span class="text-base font-black text-emerald-300 font-mono mt-0.5 block">${r.hbd} / ${r.hba}</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Təxmini cLogP</span>
              <span class="text-base font-black text-amber-300 font-mono mt-0.5 block">${r.clogp}</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Ağır Atom / Halqa / Fırlanan</span>
              <span class="text-sm font-extrabold text-slate-200 font-mono mt-1 block">${r.heavyAtoms} • ${r.ringCount} • ${r.rotBonds}</span>
            </div>
          </div>

          <!-- Lipinski Rule of 5 Assessment -->
          <div class="p-5 rounded-2xl border ${r.ro5Pass ? 'bg-emerald-950/20 border-emerald-500/40' : 'bg-amber-950/20 border-amber-500/40'} space-y-3 text-xs">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <strong class="text-sm text-white flex items-center gap-2">
                <i class="fa-solid ${r.ro5Pass ? 'fa-circle-check text-emerald-400' : 'fa-triangle-exclamation text-amber-400'}"></i>
                Lipinski «5 Qaydası» (Oral Dərman Uyğunluğu)
              </strong>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                r.ro5Pass
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }">
                ${r.ro5Pass ? `Uyğundur (${r.ro5Violations} pozuntu)` : `Xəbərdarlıq (${r.ro5Violations} pozuntu — təbii məhsul / glikozid profili)`}
              </span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${r.ro5Checks.map((c) => `
                <div class="p-2.5 rounded-xl bg-slate-950/85 border ${c.pass ? 'border-emerald-500/30' : 'border-rose-500/40'}">
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] text-slate-400 font-bold">${esc(c.label)}</span>
                    <i class="fa-solid ${c.pass ? 'fa-check text-emerald-400' : 'fa-xmark text-rose-400'} text-[10px]"></i>
                  </div>
                  <div class="text-xs font-mono font-extrabold text-white mt-0.5">${esc(c.value)}</div>
                </div>
              `).join('')}
            </div>
            <p class="text-[11px] text-slate-300 leading-relaxed">
              <strong>Elmi qeyd:</strong> Lipinski qaydası oral dərman namizədləri üçün ilkin filtrdir (≤ 1 pozuntu). Astragalin və Isoquercitrin kimi təbii qlikozidlər yüksək OH qrupu və TPSA (>140 Å²) səbəbindən 2 pozuntu göstərə bilər — bu, dərman dizaynında niyə aqlyukon (Kaempferol / Quercetin) optimizasiyasının aparıldığını izah edir.
            </p>
          </div>
        `;
      } catch (err) {
        out.innerHTML = `
          <div class="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2.5">
            <i class="fa-solid fa-circle-exclamation text-rose-400 text-base"></i>
            <span><strong>SMILES oxuma xətası:</strong> ${esc(err.message)}</span>
          </div>
        `;
      }
    }
  }

  global.CheminformaticsToolEngine = new CheminformaticsToolEngine();
  global.CMSS_AnalyzeSmiles = analyzeSmiles;
})(typeof window !== 'undefined' ? window : globalThis);
