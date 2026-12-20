/**
 * CarboxMol Scientific Society (CMSS) — Coordinators Council Directory Engine (v5.0.0)
 * Dynamic renderer for the #coordinators section synced live with Admin Panel (`data.coordinators`).
 * Collective Governance Principle: All major CMSS decisions are made jointly through discussion,
 * evaluation, and consensus among the Coordinators Council.
 */
(function (global) {
  'use strict';

  const DEFAULT_CMSS_COORDINATORS = [
    {
      id: 'coord-founder-suleiman',
      memberId: 'admin-suleiman',
      username: 'suleimanhajizadeh',
      fullName: 'Süleyman Hacızadə',
      role: 'Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi',
      roleLabel: 'Təsisçi (Yaradıcı), Koordinator və Sistem İdarəçisi',
      category: 'operations',
      track: 'operations',
      departmentLabel: 'Yaradıcı, Koordinatorlar Şurası və Rəqəmsal Portal İdarəçiliyi',
      affiliation: 'Qərbi Kaspi Universiteti (WCU) / AR ETN Molekulyar Biologiya İnstitutu',
      photo: 'assets/images/suleyman.jpg',
      bio: 'CarboxMol Scientific Society (CMSS) cəmiyyətinin təsisçisi (yaradıcısı), Carbox və CarboxMol 3D Studio açıq elmi proqramlarının müəllifi, Koordinatorlar Şurasının üzvü və rəqəmsal portal/Admin sisteminin baş idarəçisidir. Cəmiyyətin bütün strateji qərarları Koordinatorlar Şurasının birgə müzakirəsi və konsensusu əsasında qəbul edilir.',
      responsibilities: [
        'Koordinatorlar Şurası ilə birgə elmi strategiya və konsensus qərarlarının hazırlanması',
        'Rəqəmsal portal, BioMeet Pro, Carbox / CarboxMol 3D Studio və şifrəli Admin sisteminin idarəsi',
        'Beynəlxalq alimlər, universitetlər və tərəfdaş qurumlarla elmi əməkdaşlıqların koordinasiyası'
      ],
      focusAreas: ['Struktur Bioinformatika', 'Krystalloqrafiya', 'Sistem Memarlığı', 'Açıq Elm'],
      email: 'suleyman.hacizade1@gmail.com',
      github: 'https://github.com/SuleimanHajizadeh',
      status: 'Aktiv'
    },
    {
      id: 'coord-science-fatima',
      memberId: 'mem-fatima-01',
      username: 'fatimapirieva',
      fullName: 'Fatimə Piriyeva',
      role: 'Elm və Tədris Koordinatoru',
      roleLabel: 'Elm və Tədris Koordinatoru',
      category: 'science',
      track: 'science',
      departmentLabel: 'Elm, Tədris və Akademik Koordinasiya',
      affiliation: 'Xəzər Universiteti',
      photo: '',
      bio: 'CMSS Koordinatorlar Şurasının üzvü və Elm və Tədris Koordinatorudur. İki-trekli bioinformatika sillabusu, aylıq Journal Club, elmi seminarlar və akademik müəllim-tələbə koordinasiyası üzrə birgə qərarvermədə və icrada iştirak edir.',
      responsibilities: [
        'Koordinatorlar Şurasında akademik proqramların müzakirəsi və kollektiv qərarların qəbulu',
        'İki-trekli tədris proqramı, Molecular Docking və Journal Club sessiyalarının koordinasiyası',
        'Akademik müəllimlər, mentorlar və tələbə tədqiqat qrupları arasında elmi əlaqələndirmə'
      ],
      focusAreas: ['Bioinformatika Tədrisi', 'Journal Club', 'Elmi Seminarlar', 'Tədqiqat Koordinasiyası'],
      email: 'fatimapirieva700@gmail.com',
      status: 'Aktiv'
    },
    {
      id: 'coord-media-mesume',
      memberId: 'mem-fs-mesume2008',
      username: 'mesume2008',
      fullName: 'Məsumə Dumanlı',
      role: 'Media və Kommunikasiya Koordinatoru',
      roleLabel: 'Media və Kommunikasiya Koordinatoru',
      category: 'media',
      track: 'media',
      departmentLabel: 'Media, Təşkilat və İctimai Kommunikasiya',
      affiliation: 'Qərbi Kaspi Universiteti (WCU)',
      photo: '',
      bio: 'CMSS Koordinatorlar Şurasının üzvü və Media və Kommunikasiya Koordinatorudur. Cəmiyyətin rəsmi elanları, tədbir təşkilatı, elmi maarifləndirmə materialları və universitetlərarası kommunikasiyanın kollektiv qərarlar əsasında idarə edilməsinə cavabdehdir.',
      responsibilities: [
        'Koordinatorlar Şurasında təşkilati və kommunikasiya qərarlarının birgə dəyərləndirilməsi',
        'Elmi tədbir, seminar və nəticələrin rəsmi media buraxılışlarının və posterlərinin hazırlanması',
        'Universitetlərarası tələbə şəbəkələşməsi və ictimai əlaqələrin koordinasiyası'
      ],
      focusAreas: ['Elmi Kommunikasiya', 'Tədbir Təşkilatı', 'Rəqəmsal Media', 'İcma Əlaqələri'],
      email: 'msmdumanli17@gmail.com',
      status: 'Aktiv'
    }
  ];

  function escapeCoordHtml(val) {
    return String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHref(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^(https?:\/\/|mailto:)/i.test(raw)) return raw;
    return '';
  }

  function getCategoryStyle(category) {
    if (category === 'media') {
      return {
        badgeBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
        ring: 'from-purple-600 via-indigo-500 to-teal-400',
        icon: 'fa-bullhorn text-purple-400'
      };
    }
    if (category === 'operations') {
      return {
        badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
        ring: 'from-amber-500 via-teal-400 to-emerald-400',
        icon: 'fa-diagram-project text-amber-400'
      };
    }
    return {
      badgeBg: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
      ring: 'from-teal-500 via-cyan-400 to-emerald-400',
      icon: 'fa-microscope text-teal-400'
    };
  }

  const CoordinatorsEngine = {
    _initialized: false,
    currentFilter: 'all',

    init() {
      this._initialized = true;
      this.renderCoordinators();
    },

    setFilter(filterKey = 'all') {
      this.currentFilter = filterKey || 'all';
      const btns = document.querySelectorAll('.coord-filter-btn');
      btns.forEach(btn => {
        const active = btn.getAttribute('data-coord-filter') === this.currentFilter;
        btn.classList.toggle('bg-teal-500', active);
        btn.classList.toggle('text-slate-950', active);
        btn.classList.toggle('shadow-md', active);
        btn.classList.toggle('bg-slate-800', !active);
        btn.classList.toggle('text-slate-300', !active);
      });
      this.renderCoordinators();
    },

    getAllMerged() {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : null;
      const liveCoords = (data && Array.isArray(data.coordinators) && data.coordinators.length > 0)
        ? data.coordinators.filter(c => c && c.status !== 'Silindi' && c.status !== 'Deaktiv')
        : null;
      const members = (data && Array.isArray(data.members)) ? data.members : [];
      const source = liveCoords || DEFAULT_CMSS_COORDINATORS;

      return source.map(item => {
        const def = DEFAULT_CMSS_COORDINATORS.find(d => d.id === item.id || d.username === item.username) || {};
        const mem = members.find(m => m && (m.id === item.memberId || (m.username && item.username && m.username.toLowerCase() === item.username.toLowerCase())));
        const cat = item.category || item.track || def.category || 'science';
        return Object.assign({}, def, item, {
          category: cat,
          role: item.roleLabel || item.role || def.role || 'Koordinator',
          affiliation: item.affiliation || (mem && mem.faculty) || def.affiliation || 'CarboxMol Scientific Society (CMSS)',
          photo: item.photo || (mem && mem.photo) || def.photo || '',
          email: item.email || (mem && mem.email) || def.email || '',
          bio: item.bio || def.bio || 'CMSS Koordinatorlar Şurasının üzvü.',
          responsibilities: Array.isArray(item.responsibilities) && item.responsibilities.length
            ? item.responsibilities
            : (def.responsibilities || ['Koordinatorlar Şurasında birgə müzakirə və kollektiv qərarvermə']),
          focusAreas: Array.isArray(item.focusAreas) && item.focusAreas.length
            ? item.focusAreas
            : (def.focusAreas || ['Koordinasiya', 'Bioinformatika'])
        });
      });
    },

    getList() {
      const all = this.getAllMerged();
      if (this.currentFilter === 'all') return all;
      return all.filter(item => item && item.category === this.currentFilter);
    },

    renderCoordinators() {
      const container = document.getElementById('coordinatorsGrid');
      const countBadge = document.getElementById('coordinatorsCountBadge');
      if (!container) return;

      const fullList = this.getAllMerged();
      const list = this.getList();

      if (countBadge) {
        countBadge.innerText = `${fullList.length} Koordinator`;
      }

      const governanceBanner = `
        <div class="col-span-full glass-panel p-5 sm:p-6 rounded-3xl border border-teal-500/35 bg-gradient-to-r from-teal-950/40 via-slate-900/95 to-purple-950/35 shadow-xl">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="space-y-1.5">
              <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/35 text-teal-300 text-[10px] font-extrabold uppercase tracking-widest">
                <i class="fa-solid fa-scale-balanced text-[10px]"></i> Kollektiv İdarəetmə və Konsensus Modeli
              </div>
              <h3 class="text-base sm:text-lg font-extrabold text-white">
                Koordinatorlar Şurası — CMSS-in Əsas Qərarverici Orqanı
              </h3>
              <p class="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-4xl">
                CarboxMol Scientific Society (CMSS) təkbaşına idarə edilmir: cəmiyyətin bütün strateji, akademik və təşkilati qərarları <strong>Koordinatorlar Şurasının (${fullList.length} koordinator)</strong> açıq müzakirəsi, dəyərləndirməsi və hər kəsin uyğun gördüyü birgə konsensus razılığı əsasında qəbul edilir. Rəqəmsal portalın və şifrəli sistem infrastrukturunun texniki idarəçiliyi isə Təsisçi (Yaradıcı) və Sistem İdarəçisi <strong>Süleyman Hacızadə</strong> tərəfindən həyata keçirilir.
              </p>
            </div>
            <div class="shrink-0">
              <button onclick="openCoordinatorLoginModal('operations')"
                class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-lg transition whitespace-nowrap">
                <i class="fa-solid fa-right-to-bracket"></i> Koordinator Panelinə Giriş
              </button>
            </div>
          </div>
        </div>
      `;

      const cardsHtml = list.map(person => {
        const st = getCategoryStyle(person.category);
        const initials = String(person.fullName || 'CM')
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map(w => w[0].toUpperCase())
          .join('');
        const emailHref = person.email ? `mailto:${encodeURIComponent(person.email)}` : '';
        const linkedinHref = safeHref(person.linkedin);
        const orcidHref = safeHref(person.orcid);
        const githubHref = safeHref(person.github);

        return `
          <article class="glass-panel p-6 rounded-3xl border border-slate-800 hover:border-teal-500/45 transition duration-300 flex flex-col justify-between space-y-5 bg-gradient-to-b from-slate-900/90 to-slate-950/90 shadow-xl">
            <div class="space-y-4">
              <div class="flex items-start gap-4">
                <div class="w-16 h-16 rounded-2xl bg-gradient-to-tr ${st.ring} p-[2px] shrink-0 shadow-lg overflow-hidden">
                  ${person.photo ? `
                    <img src="${escapeCoordHtml(person.photo)}" alt="${escapeCoordHtml(person.fullName)}" loading="lazy" decoding="async"
                      class="w-full h-full object-cover object-top rounded-[14px] bg-slate-950" />
                  ` : `
                    <div class="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center text-white font-black text-lg">
                      ${escapeCoordHtml(initials)}
                    </div>
                  `}
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${st.badgeBg}">
                    <i class="fa-solid ${st.icon} text-[9px]"></i> ${escapeCoordHtml(person.role || 'Koordinator')}
                  </span>
                  <h3 class="text-base sm:text-lg font-extrabold text-white leading-snug">
                    ${escapeCoordHtml(person.fullName)}
                  </h3>
                  ${person.affiliation ? `
                    <p class="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <i class="fa-solid fa-building-columns text-teal-500/80 text-[10px] shrink-0"></i>
                      <span class="truncate">${escapeCoordHtml(person.affiliation)}</span>
                    </p>
                  ` : ''}
                </div>
              </div>

              ${person.bio ? `<p class="text-xs text-slate-300 leading-relaxed">${escapeCoordHtml(person.bio)}</p>` : ''}

              ${Array.isArray(person.responsibilities) && person.responsibilities.length > 0 ? `
                <ul class="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                  ${person.responsibilities.map(r => `
                    <li class="flex items-start gap-2">
                      <i class="fa-solid fa-check text-teal-400 mt-0.5 text-[10px] shrink-0"></i>
                      <span>${escapeCoordHtml(r)}</span>
                    </li>
                  `).join('')}
                </ul>
              ` : ''}

              ${Array.isArray(person.focusAreas) && person.focusAreas.length > 0 ? `
                <div class="flex flex-wrap gap-1.5 pt-1">
                  ${person.focusAreas.map(tag => `
                    <span class="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-300">${escapeCoordHtml(tag)}</span>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            <div class="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                ${emailHref ? `<a href="${emailHref}" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-teal-300 font-semibold transition flex items-center gap-1.5"><i class="fa-solid fa-envelope text-[10px]"></i> E-poçt</a>` : ''}
                ${githubHref ? `<a href="${githubHref}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 font-semibold transition flex items-center gap-1.5"><i class="fa-brands fa-github text-[11px]"></i> GitHub</a>` : ''}
                ${linkedinHref ? `<a href="${linkedinHref}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-sky-300 font-semibold transition flex items-center gap-1.5"><i class="fa-brands fa-linkedin text-[11px]"></i> LinkedIn</a>` : ''}
                ${orcidHref ? `<a href="${orcidHref}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-emerald-300 font-semibold transition flex items-center gap-1.5"><i class="fa-brands fa-orcid text-[11px]"></i> ORCID</a>` : ''}
              </div>
              <button onclick="openCoordinatorLoginModal('${escapeCoordHtml(person.category || 'science')}')"
                class="px-3 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/35 text-teal-300 text-[11px] font-bold transition">
                Panelə Giriş
              </button>
            </div>
          </article>
        `;
      }).join('');

      container.innerHTML = governanceBanner + cardsHtml;
    }
  };

  global.CMSS_COORDINATORS = DEFAULT_CMSS_COORDINATORS;
  global.CoordinatorsEngine = CoordinatorsEngine;
})(typeof window !== 'undefined' ? window : globalThis);
