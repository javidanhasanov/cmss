/**
 * CarboxMol Scientific Society (CMSS) — Exclusive Super Admin Control Engine (v5.0.0)
 * ACCESS RESTRICTION: Strictly limited to Founder & System Administrator Süleyman Hacızadə (@suleimanhajizadeh).
 *
 * Modules:
 *  1. Encrypted Credential Vault Viewer (PBKDF2-SHA256 + AES-256-GCM + RSA-OAEP-2048, RAM-only decryption)
 *  2. Coordinators Council CRUD (currently 3 coordinators: Süleyman Hacızadə, Fatimə Piriyeva, Məsumə Dumanlı)
 *  3. Chairs Panel (Sədrlər Paneli) CRUD + Dashboard Renderer
 *  4. Full Tasks, Submissions & Grades God-Mode Override (across all teachers, coordinators, and members)
 *  5. Collective Council Decisions & Encrypted Account Provisioning
 */
(function (global) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _requireAdmin() {
    if (typeof global.isAdminLoggedIn !== 'function' || !global.isAdminLoggedIn()) {
      if (typeof global.showToast === 'function') {
        global.showToast('Bu əməliyyat yalnız Sistem Administratoru (Süleyman Hacızadə) üçündür.', 'error');
      }
      return false;
    }
    return true;
  }

  const AdminSuperControl = {
    activeTab: 'vault',
    vaultRoleFilter: 'all',
    vaultSearch: '',
    revealedIds: new Set(),

    setTab(tab) {
      this.activeTab = tab || 'vault';
      this.renderAll();
    },

    async renderAll() {
      const root = document.getElementById('adminSuperControlRoot');
      if (!root) return;
      if (!_requireAdmin()) {
        root.innerHTML = '';
        return;
      }

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const vault = global.CMSSCryptoVault;
      const unlocked = Boolean(vault && vault.isUnlocked());
      const coords = Array.isArray(data.coordinators) ? data.coordinators : [];
      const chairs = Array.isArray(data.chairs) ? data.chairs : [];
      const tasks = Array.isArray(data.tasks) ? data.tasks : [];
      const totalSubs = tasks.reduce((acc, t) => acc + ((t && Array.isArray(t.submissions)) ? t.submissions.length : 0), 0);

      const tabBtn = (key, label, icon, badge) => {
        const active = this.activeTab === key;
        const cls = active
          ? 'bg-amber-500 text-slate-950 font-extrabold shadow-md'
          : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800 font-bold';
        return `
          <button type="button" onclick="AdminSuperControl.setTab('${key}')"
            class="px-3.5 py-2 rounded-xl text-xs flex items-center gap-2 transition ${cls}">
            <i class="fa-solid ${icon}"></i>
            <span>${label}</span>
            ${badge !== undefined ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-300'}">${badge}</span>` : ''}
          </button>
        `;
      };

      let bodyHtml = '';
      if (this.activeTab === 'vault') {
        bodyHtml = await this._renderVaultTab(data, unlocked);
      } else if (this.activeTab === 'coordinators') {
        bodyHtml = this._renderCoordinatorsTab(data, coords);
      } else if (this.activeTab === 'chairs') {
        bodyHtml = this._renderChairsManageTab(data, chairs);
      } else if (this.activeTab === 'tasks-grades') {
        bodyHtml = this._renderTasksGradesTab(data, tasks);
      } else if (this.activeTab === 'decisions') {
        bodyHtml = this._renderDecisionsTab(data, coords);
      }

      root.innerHTML = `
        <div class="glass-panel p-5 sm:p-7 rounded-3xl border border-amber-500/40 bg-gradient-to-br from-slate-950 via-slate-900/95 to-amber-950/20 shadow-2xl space-y-5">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div class="space-y-1">
              <div class="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-extrabold uppercase tracking-widest">
                <i class="fa-solid fa-shield-halved"></i> Eksklüziv Super Admin Mərkəzi — Yalnız Süleyman Hacızadə
              </div>
              <h3 class="text-lg sm:text-2xl font-black text-white">Tam Sistem İdarəçiliyi və Şifrəli Məlumat Seyfi</h3>
              <p class="text-xs text-slate-400">
                Bütün üzvlər, müəllimlər, koordinatorlar (3 nəfər), sədrlər, tapşırıqlar, qiymətlər və AES-256-GCM şifrəli giriş məlumatları üzərində tam nəzarət.
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="px-3 py-1.5 rounded-xl text-[11px] font-bold border ${unlocked ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-slate-700 text-amber-300'}">
                <i class="fa-solid ${unlocked ? 'fa-lock-open' : 'fa-lock'} mr-1"></i>
                ${unlocked ? 'Seyf Açıqdır (RAM)' : 'Seyf Kilidlidir (AES-256-GCM)'}
              </span>
              ${unlocked ? `
                <button type="button" onclick="AdminSuperControl.lockVault()" class="px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-[11px] font-bold transition">
                  <i class="fa-solid fa-lock mr-1"></i> Seyfi Kilidlə
                </button>
              ` : ''}
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            ${tabBtn('vault', 'Şifrəli Məlumat Seyfi', 'fa-vault', unlocked ? 'Açıq' : 'Kilidli')}
            ${tabBtn('coordinators', 'Koordinatorlar Şurası', 'fa-sitemap', coords.length)}
            ${tabBtn('chairs', 'Sədrlər Paneli İdarəsi', 'fa-user-tie', chairs.length)}
            ${tabBtn('tasks-grades', 'Tapşırıqlar və Qiymətlər', 'fa-list-check', `${tasks.length} / ${totalSubs}`)}
            ${tabBtn('decisions', 'Kollektiv Şura Qərarları', 'fa-scale-balanced', (data.councilDecisions || []).length)}
          </div>

          <div id="adminSuperControlTabContent">${bodyHtml}</div>
        </div>
      `;
    },

    async _renderVaultTab(data, unlocked) {
      if (!unlocked) {
        return `
          <div class="p-5 sm:p-6 rounded-2xl bg-slate-950/90 border border-amber-500/30 space-y-4">
            <div class="flex items-start gap-3">
              <div class="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-key text-lg"></i>
              </div>
              <div class="space-y-1">
                <h4 class="text-sm sm:text-base font-extrabold text-white">AES-256-GCM + RSA-OAEP-2048 Şifrəli Seyfi Açın</h4>
                <p class="text-xs text-slate-300 leading-relaxed">
                  İctimai portal fayllarında heç bir açıq şifrə saxlanılmır. Bütün üzvlərin, müəllimlərin, koordinatorların və sədrlərin deşifrələnmiş login, şifrə və əlaqə məlumatlarını görmək üçün şəxsi məxfi arxivinizdəki <strong>Admin Seyf Master Açarını</strong> daxil edin. Açar heç vaxt yaddaşa yazılmır, yalnız aktiv sessiya zamanı RAM-da saxlanılır.
                </p>
              </div>
            </div>
            <form onsubmit="AdminSuperControl.unlockVault(event)" class="flex flex-col sm:flex-row gap-3">
              <input id="adminVaultMasterInput" type="password" required autocomplete="off"
                placeholder="CMSS-VAULT-XXXX-XXXX-XXXX-XXXX"
                class="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:border-amber-400 outline-none" />
              <button type="submit"
                class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs transition shrink-0">
                <i class="fa-solid fa-unlock-keyhole mr-1.5"></i> Seyfi Deşifrələ və Aç
              </button>
            </form>
          </div>
        `;
      }

      const vault = global.CMSSCryptoVault;
      const decMap = await vault.getDecryptedCredentialsMap(data);
      const records = [];
      const seen = new Set();

      const addRow = (roleType, roleLabel, rec) => {
        if (!rec) return;
        const u = String(rec.username || '').toLowerCase().replace(/^@/, '').trim();
        const e = String(rec.email || '').toLowerCase().trim();
        const k = `${roleType}::${u || e || rec.id}`;
        if (seen.has(k)) return;
        seen.add(k);
        const dec = (decMap && (decMap.get(String(rec.id || '').toLowerCase()) || decMap.get(u) || decMap.get(e))) || null;
        records.push({
          id: rec.id || k,
          roleType,
          roleLabel,
          fullName: rec.fullName || (dec && dec.fullName) || 'Adsız',
          username: u || (dec && dec.username) || '',
          password: (dec && dec.password) || (rec.password && rec.password !== '[ENCRYPTED]' ? rec.password : 'Yalnız həş (yeni şifrə təyin edilə bilər)'),
          email: rec.email || (dec && dec.email) || '',
          phone: rec.phone || (dec && dec.phone) || '',
          affiliation: rec.university || rec.faculty || rec.affiliation || '',
          status: rec.status || 'Aktiv'
        });
      };

      (data.coordinators || []).forEach(c => addRow('coordinator', 'Koordinator', c));
      (data.chairs || []).forEach(c => addRow('chair', 'Sədr', c));
      (data.teachers || []).forEach(t => addRow('teacher', 'Müəllim', t));
      (data.members || []).forEach(m => addRow('member', 'Üzv', m));

      const q = this.vaultSearch.toLowerCase().trim();
      const filtered = records.filter(r => {
        if (this.vaultRoleFilter !== 'all' && r.roleType !== this.vaultRoleFilter) return false;
        if (!q) return true;
        return `${r.fullName} ${r.username} ${r.email} ${r.phone} ${r.affiliation} ${r.roleLabel}`.toLowerCase().includes(q);
      });

      return `
        <div class="space-y-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2">
              <input type="text" value="${esc(this.vaultSearch)}" oninput="AdminSuperControl.setVaultSearch(this.value)"
                placeholder="Ad, @login, e-poçt və ya telefon üzrə axtar..."
                class="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs w-64 focus:border-amber-400 outline-none" />
              <select onchange="AdminSuperControl.setVaultRoleFilter(this.value)"
                class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs outline-none">
                <option value="all" ${this.vaultRoleFilter === 'all' ? 'selected' : ''}>Bütün Rollar (${records.length})</option>
                <option value="coordinator" ${this.vaultRoleFilter === 'coordinator' ? 'selected' : ''}>Koordinatorlar</option>
                <option value="chair" ${this.vaultRoleFilter === 'chair' ? 'selected' : ''}>Sədrlər</option>
                <option value="teacher" ${this.vaultRoleFilter === 'teacher' ? 'selected' : ''}>Müəllimlər</option>
                <option value="member" ${this.vaultRoleFilter === 'member' ? 'selected' : ''}>Üzvlər</option>
              </select>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="AdminSuperControl.rotateMasterKey()"
                class="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-300 text-[11px] font-bold transition">
                <i class="fa-solid fa-rotate mr-1"></i> Master Açarı Dəyiş
              </button>
              <button type="button" onclick="AdminSuperControl.downloadEncryptedVault()"
                class="px-3 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold transition">
                <i class="fa-solid fa-download mr-1"></i> Şifrəli Seyfi Yüklə (.enc.json)
              </button>
            </div>
          </div>

          <div class="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/80 max-h-[520px] overflow-y-auto">
            <table class="w-full text-left text-xs">
              <thead class="sticky top-0 bg-slate-900 text-slate-300 border-b border-slate-800 z-10">
                <tr>
                  <th class="p-3 font-bold">Rol</th>
                  <th class="p-3 font-bold">Ad, Soyad</th>
                  <th class="p-3 font-bold">Login (@username)</th>
                  <th class="p-3 font-bold">Deşifrələnmiş Şifrə</th>
                  <th class="p-3 font-bold">E-poçt & Telefon</th>
                  <th class="p-3 font-bold">Əməliyyat</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70 text-slate-200">
                ${filtered.map(r => {
                  const isRev = this.revealedIds.has(r.id);
                  const roleCls = r.roleType === 'coordinator'
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                    : r.roleType === 'teacher'
                      ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                      : r.roleType === 'chair'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-teal-500/15 text-teal-300 border-teal-500/35';
                  return `
                    <tr class="hover:bg-slate-900/60">
                      <td class="p-3"><span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${roleCls}">${esc(r.roleLabel)}</span></td>
                      <td class="p-3 font-bold text-white">${esc(r.fullName)}<div class="text-[10px] text-slate-500 font-normal">${esc(r.affiliation)}</div></td>
                      <td class="p-3 font-mono text-cyan-300">@${esc(r.username)}</td>
                      <td class="p-3 font-mono">
                        <span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-200">${isRev ? esc(r.password) : '••••••••••'}</span>
                        <button type="button" onclick="AdminSuperControl.toggleReveal('${esc(r.id)}')" class="ml-1.5 text-slate-400 hover:text-white" title="Göstər/Gizlət">
                          <i class="fa-regular ${isRev ? 'fa-eye-slash' : 'fa-eye'}"></i>
                        </button>
                      </td>
                      <td class="p-3 text-[11px] text-slate-300">
                        <div>${esc(r.email || '—')}</div>
                        <div class="text-slate-500">${esc(r.phone || '—')}</div>
                      </td>
                      <td class="p-3">
                        <button type="button" onclick="AdminSuperControl.changeAccountPassword('${esc(r.roleType)}','${esc(r.id)}','${esc(r.username)}','${esc(r.fullName)}')"
                          class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold transition whitespace-nowrap">
                          Şifrəni Dəyiş
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    _renderCoordinatorsTab(data, coords) {
      return `
        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-slate-950/85 border border-purple-500/30 space-y-3">
            <h4 class="text-sm font-extrabold text-purple-200">Yeni Koordinator Əlavə Et (Koordinatorlar Şurası)</h4>
            <form onsubmit="AdminSuperControl.addCoordinator(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
              <input id="admNewCoordName" type="text" required placeholder="Ad, Soyad" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <input id="admNewCoordUser" type="text" required placeholder="Login (@username)" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono" />
              <input id="admNewCoordEmail" type="email" required placeholder="E-poçt" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <input id="admNewCoordPass" type="password" placeholder="Şifrə (mövcud üzvdürsə boş qala bilər)" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <select id="admNewCoordTrack" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white">
                <option value="science">Elm və Tədris Koordinatoru</option>
                <option value="media">Media və Kommunikasiya Koordinatoru</option>
                <option value="operations">Təşkilat / Şura Koordinatoru</option>
              </select>
              <button type="submit" class="px-4 py-2 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-extrabold transition">Əlavə Et</button>
            </form>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            ${coords.map(c => `
              <div class="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="text-sm font-extrabold text-white">${esc(c.fullName)}</div>
                    <div class="text-[11px] font-mono text-cyan-300">@${esc(c.username)}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-[10px] font-bold">${esc(c.track || 'science')}</span>
                </div>
                <div class="text-xs text-slate-300">${esc(c.roleLabel || c.role || 'Koordinator')}</div>
                <div class="text-[11px] text-slate-500">${esc(c.email || '')} | ${esc(c.affiliation || '')}</div>
                <div class="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
                  ${c.isAdminAuth ? '<span class="text-[10px] text-amber-300 font-bold">Yaradıcı & Sistem İdarəçisi</span>' : `
                    <button type="button" onclick="AdminSuperControl.removeCoordinator('${esc(c.id)}')" class="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-[11px] font-bold transition">Koordinatorluqdan Çıxar</button>
                  `}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    _renderChairsManageTab(data, chairs) {
      return `
        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-slate-950/85 border border-amber-500/30 space-y-3">
            <h4 class="text-sm font-extrabold text-amber-200">Sədrlər Panelinə Yeni Hesab Əlavə Et</h4>
            <p class="text-xs text-slate-400">Koordinatorlar Şurasının konsensus qərarı ilə təyin olunan sədrlər üçün şifrəli giriş hesabı yaradın (şifrə dərhal SHA-256 + Admin Seyfində şifrələnir).</p>
            <form onsubmit="AdminSuperControl.addChair(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
              <input id="admNewChairName" type="text" required placeholder="Ad, Soyad" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <input id="admNewChairTitle" type="text" placeholder="Vəzifə (məs. Həmsədr)" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <input id="admNewChairUser" type="text" required placeholder="Login (@username)" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono" />
              <input id="admNewChairEmail" type="email" required placeholder="E-poçt" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <input id="admNewChairPass" type="password" required placeholder="Giriş şifrəsi" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
              <button type="submit" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold transition">Sədr Əlavə Et</button>
            </form>
          </div>

          <div class="space-y-2">
            ${chairs.length === 0 ? `
              <div class="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400">
                Hazırda Sədrlər Panelinə əlavə edilmiş ayrıca hesab yoxdur. Cəmiyyətin qərarverici orqanı Koordinatorlar Şurasıdır (3 koordinator).
              </div>
            ` : chairs.map(ch => `
              <div class="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div class="text-sm font-extrabold text-white">${esc(ch.fullName)} <span class="text-xs font-mono text-cyan-300 ml-1">@${esc(ch.username)}</span></div>
                  <div class="text-xs text-slate-400">${esc(ch.title || 'Sədr')} | ${esc(ch.email || '')} | Status: ${esc(ch.status || 'Aktiv')}</div>
                </div>
                <button type="button" onclick="AdminSuperControl.removeChair('${esc(ch.id)}')" class="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-bold transition">Sil</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    _renderTasksGradesTab(data, tasks) {
      return `
        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-slate-950/85 border border-teal-500/30 space-y-2">
            <h4 class="text-sm font-extrabold text-teal-300">Bütün Müəllim, Koordinator və Üzv Tapşırıqları / Qiymətləri Üzərində Tam Nəzarət</h4>
            <p class="text-xs text-slate-400">İstənilən tapşırığı silə, istənilən tələbənin həllini və müəllimin/koordinatorun verdiyi qiyməti birbaşa dəyişdirə və ya silə bilərsiniz.</p>
          </div>
          ${tasks.length === 0 ? '<div class="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400">Hazırda sistemdə qeydə alınmış tapşırıq yoxdur (yuxarıdakı Tapşırıqlar bölməsindən yeni tapşırıq əlavə edə bilərsiniz).</div>' : tasks.map(t => {
            const subs = Array.isArray(t.submissions) ? t.submissions : [];
            return `
              <div class="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div class="text-sm font-extrabold text-white">${esc(t.title || 'Adsız Tapşırıq')}</div>
                    <div class="text-[11px] text-slate-400">Müəllif: ${esc(t.assignedBy || t.createdBy || 'Müəllim / Admin')} | Son tarix: ${esc(t.deadline || 'Göstərilməyib')} | Həll sayı: ${subs.length}</div>
                  </div>
                  <button type="button" onclick="AdminSuperControl.deleteAnyTask('${esc(t.id)}')" class="px-3 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-bold transition">Tapşırığı Sil</button>
                </div>
                ${subs.length > 0 ? `
                  <div class="space-y-2 pt-2 border-t border-slate-800">
                    ${subs.map(s => `
                      <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span class="font-bold text-white">${esc(s.studentName || s.studentUsername || 'Üzv')}</span>
                          <span class="ml-2 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-mono">Qiymət: ${s.grade !== undefined && s.grade !== '' ? esc(s.grade) : 'Yoxdur'}</span>
                          <span class="ml-2 text-slate-400">Status: ${esc(s.status || 'Gözləyir')}</span>
                          ${s.feedback ? `<div class="text-[11px] text-slate-400 mt-1">Rəy: ${esc(s.feedback)}</div>` : ''}
                        </div>
                        <div class="flex items-center gap-1.5">
                          <button type="button" onclick="AdminSuperControl.overrideGrade('${esc(t.id)}','${esc(s.id)}')" class="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-200 text-[11px] font-bold transition">Qiyməti / Rəyi Dəyiş</button>
                          <button type="button" onclick="AdminSuperControl.deleteSubmission('${esc(t.id)}','${esc(s.id)}')" class="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-[11px] font-bold transition">Həlli Sil</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `;
    },

    _renderDecisionsTab(data, coords) {
      const decisions = Array.isArray(data.councilDecisions) ? data.councilDecisions : [];
      return `
        <div class="space-y-3">
          ${decisions.map(dec => `
            <div class="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-wrap items-start justify-between gap-3">
              <div class="space-y-1">
                <div class="text-sm font-extrabold text-white">${esc(dec.title)}</div>
                <div class="text-xs text-slate-300">${esc(dec.summary)}</div>
                <div class="text-[11px] text-slate-500">Status: ${esc(dec.status)} | Tarix: ${esc(dec.createdAt || '')}</div>
              </div>
              <button type="button" onclick="AdminSuperControl.deleteDecision('${esc(dec.id)}')" class="px-3 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-bold transition">Sil</button>
            </div>
          `).join('') || '<div class="text-xs text-slate-400">Qərar yoxdur.</div>'}
        </div>
      `;
    },

    async unlockVault(e) {
      if (e) e.preventDefault();
      if (!_requireAdmin()) return;
      const input = document.getElementById('adminVaultMasterInput');
      const key = (input && input.value || '').trim();
      if (!key) return;
      try {
        await global.CMSSCryptoVault.unlock(key);
        if (input) input.value = '';
        if (typeof global.showToast === 'function') {
          global.showToast('AES-256-GCM Admin Seyfi uğurla açıldı (yalnız RAM yaddaşında).', 'success');
        }
        this.renderAll();
        if (global.PresidentPortal) {
          if (typeof global.PresidentPortal.renderMembersAccountsTable === 'function') global.PresidentPortal.renderMembersAccountsTable();
          if (typeof global.PresidentPortal.renderTeachersAccountsTable === 'function') global.PresidentPortal.renderTeachersAccountsTable();
        }
      } catch (err) {
        if (typeof global.showToast === 'function') {
          global.showToast(err.message || 'Seyf açarı yanlışdır!', 'error');
        }
      }
    },

    lockVault() {
      if (global.CMSSCryptoVault) global.CMSSCryptoVault.lock();
      this.revealedIds.clear();
      if (typeof global.showToast === 'function') global.showToast('Şifrəli Admin Seyfi kilidləndi və RAM təmizləndi.', 'info');
      this.renderAll();
      if (global.PresidentPortal) {
        if (typeof global.PresidentPortal.renderMembersAccountsTable === 'function') global.PresidentPortal.renderMembersAccountsTable();
        if (typeof global.PresidentPortal.renderTeachersAccountsTable === 'function') global.PresidentPortal.renderTeachersAccountsTable();
      }
    },

    setVaultSearch(val) {
      this.vaultSearch = val || '';
      this.renderAll();
    },

    setVaultRoleFilter(val) {
      this.vaultRoleFilter = val || 'all';
      this.renderAll();
    },

    toggleReveal(id) {
      if (this.revealedIds.has(id)) this.revealedIds.delete(id);
      else this.revealedIds.add(id);
      this.renderAll();
    },

    async changeAccountPassword(roleType, id, username, fullName) {
      if (!_requireAdmin()) return;
      const newPass = prompt(`"${fullName}" (@${username}) üçün yeni şifrə daxil edin (minimum 6 simvol):`);
      if (!newPass || newPass.trim().length < 6) {
        if (newPass !== null && typeof global.showToast === 'function') global.showToast('Şifrə minimum 6 simvol olmalıdır.', 'warning');
        return;
      }
      const cleanPass = newPass.trim();
      const triple = await global.CMSSCryptoVault.hashPasswordWithSalt(cleanPass);
      const loginHash = await global.CMSSCryptoVault.hashLoginIdentifier(username);
      const encVault = await global.CMSSCryptoVault.sealForAdmin({ id, roleType, fullName, username, password: cleanPass });

      const data = global.getClubData();
      const applyHash = (arr) => {
        (arr || []).forEach(item => {
          if (!item) return;
          const match = item.id === id || item.memberId === id || item.teacherId === id ||
            (username && String(item.username || '').toLowerCase().replace(/^@/, '').trim() === username.toLowerCase());
          if (match) {
            item.authSalt = triple.authSalt;
            item.authHash = triple.authHash;
            item.loginHash = loginHash;
            item.encVault = encVault;
            item.password = '';
          }
        });
      };
      if (roleType === 'teacher') { applyHash(data.teachers); applyHash(data.teacherApplications); }
      else if (roleType === 'chair') { applyHash(data.chairs); }
      else { applyHash(data.members); applyHash(data.applications); applyHash(data.coordinators); }

      global.saveClubData(data);
      if (global.CMSSCryptoVault && global.CMSSCryptoVault.isUnlocked()) {
        await global.CMSSCryptoVault.upsertCredential({ id, roleType, fullName, username, password: cleanPass });
      }
      if (typeof global.showToast === 'function') {
        global.showToast(`"${fullName}" şifrəsi SHA-256 + AES-256-GCM ilə yeniləndi.`, 'success');
      }
      this.renderAll();
    },

    async rotateMasterKey() {
      if (!_requireAdmin() || !global.CMSSCryptoVault || !global.CMSSCryptoVault.isUnlocked()) return;
      const nextKey = prompt('Yeni Admin Seyf Master Açarını daxil edin (minimum 12 simvol):');
      if (!nextKey || nextKey.trim().length < 12) {
        if (nextKey !== null && typeof global.showToast === 'function') global.showToast('Master açar minimum 12 simvol olmalıdır.', 'warning');
        return;
      }
      await global.CMSSCryptoVault.reEncryptVault(nextKey.trim());
      if (typeof global.showToast === 'function') {
        global.showToast('Admin Seyfi yeni Master Açar ilə yenidən şifrələndi. Yeni .enc.json faylını yükləyib saxlayın.', 'success');
      }
    },

    downloadEncryptedVault() {
      if (!_requireAdmin() || !global.CMSSCryptoVault) return;
      const raw = global.CMSSCryptoVault.exportEncryptedVaultJson();
      if (!raw) return;
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'admin_vault.enc.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    async addCoordinator(e) {
      if (e) e.preventDefault();
      if (!_requireAdmin()) return;
      const fullName = (document.getElementById('admNewCoordName')?.value || '').trim();
      const username = (document.getElementById('admNewCoordUser')?.value || '').trim().toLowerCase().replace(/^@/, '');
      const email = (document.getElementById('admNewCoordEmail')?.value || '').trim().toLowerCase();
      const password = (document.getElementById('admNewCoordPass')?.value || '').trim();
      const track = (document.getElementById('admNewCoordTrack')?.value || 'science').trim();
      if (!fullName || !username || !email) return;

      const data = global.getClubData();
      data.coordinators = Array.isArray(data.coordinators) ? data.coordinators : [];
      if (data.coordinators.some(c => c && String(c.username || '').toLowerCase() === username)) {
        if (typeof global.showToast === 'function') global.showToast('Bu login artıq koordinator siyahısındadır.', 'warning');
        return;
      }

      const id = 'coord-' + track + '-' + Date.now();
      const matchedMem = (data.members || []).find(m => m && (String(m.username || '').toLowerCase() === username || String(m.email || '').toLowerCase() === email));
      const newCoord = {
        id,
        memberId: (matchedMem && matchedMem.id) || '',
        username,
        email,
        fullName,
        track,
        roleLabel: track === 'media' ? 'Media və Kommunikasiya Koordinatoru' : (track === 'operations' ? 'Təşkilat və Şura Koordinatoru' : 'Elm və Tədris Koordinatoru'),
        trackTitle: track === 'media' ? 'Media Koordinatoru Paneli' : (track === 'operations' ? 'Koordinatorlar Şurası Paneli' : 'Elm Koordinatoru Paneli'),
        affiliation: (matchedMem && (matchedMem.university || matchedMem.faculty)) || 'CarboxMol Scientific Society (CMSS)',
        status: 'Aktiv'
      };
      if (password && global.CMSSCryptoVault) {
        const triple = await global.CMSSCryptoVault.hashPasswordWithSalt(password);
        newCoord.authSalt = triple.authSalt;
        newCoord.authHash = triple.authHash;
        newCoord.loginHash = await global.CMSSCryptoVault.hashLoginIdentifier(username);
        newCoord.encVault = await global.CMSSCryptoVault.sealForAdmin({ id, roleType: 'coordinator', fullName, username, password, email });
        if (global.CMSSCryptoVault.isUnlocked()) {
          await global.CMSSCryptoVault.upsertCredential({ id, roleType: 'coordinator', fullName, username, password, email });
        }
      }
      data.coordinators.push(newCoord);
      global.saveClubData(data);
      if (global.CoordinatorsEngine && typeof global.CoordinatorsEngine.renderCoordinators === 'function') {
        global.CoordinatorsEngine.renderCoordinators();
      }
      if (typeof global.showToast === 'function') global.showToast(`"${fullName}" Koordinatorlar Şurasına əlavə edildi.`, 'success');
      this.renderAll();
    },

    removeCoordinator(coordId) {
      if (!_requireAdmin()) return;
      if (!confirm('Bu şəxsi Koordinatorlar Şurasından çıxarmaq istədiyinizə əminsiniz?')) return;
      const data = global.getClubData();
      data.deletedCoordinatorIds = Array.isArray(data.deletedCoordinatorIds) ? data.deletedCoordinatorIds : [];
      if (!data.deletedCoordinatorIds.includes(coordId)) data.deletedCoordinatorIds.push(coordId);
      data.coordinators = (data.coordinators || []).filter(c => c && c.id !== coordId);
      global.saveClubData(data);
      if (global.CoordinatorsEngine && typeof global.CoordinatorsEngine.renderCoordinators === 'function') {
        global.CoordinatorsEngine.renderCoordinators();
      }
      if (typeof global.showToast === 'function') global.showToast('Koordinator siyahıdan çıxarıldı.', 'info');
      this.renderAll();
    },

    async addChair(e) {
      if (e) e.preventDefault();
      if (!_requireAdmin()) return;
      const fullName = (document.getElementById('admNewChairName')?.value || '').trim();
      const title = (document.getElementById('admNewChairTitle')?.value || 'Sədr').trim();
      const username = (document.getElementById('admNewChairUser')?.value || '').trim().toLowerCase().replace(/^@/, '');
      const email = (document.getElementById('admNewChairEmail')?.value || '').trim().toLowerCase();
      const password = (document.getElementById('admNewChairPass')?.value || '').trim();
      if (!fullName || !username || !email || !password) return;

      const id = 'chair-' + Date.now();
      const triple = await global.CMSSCryptoVault.hashPasswordWithSalt(password);
      const loginHash = await global.CMSSCryptoVault.hashLoginIdentifier(username);
      const encVault = await global.CMSSCryptoVault.sealForAdmin({ id, roleType: 'chair', fullName, username, password, email });
      const data = global.getClubData();
      data.chairs = Array.isArray(data.chairs) ? data.chairs : [];
      data.chairs.unshift({
        id,
        fullName,
        title,
        username,
        email,
        password: '',
        authSalt: triple.authSalt,
        authHash: triple.authHash,
        loginHash,
        encVault,
        status: 'Aktiv',
        createdAt: new Date().toISOString().slice(0, 10)
      });
      global.saveClubData(data);
      if (global.CMSSCryptoVault && global.CMSSCryptoVault.isUnlocked()) {
        await global.CMSSCryptoVault.upsertCredential({ id, roleType: 'chair', fullName, username, password, email });
      }
      if (typeof global.showToast === 'function') global.showToast(`"${fullName}" Sədrlər Panelinə şifrəli hesabla əlavə edildi.`, 'success');
      this.renderAll();
    },

    removeChair(chairId) {
      if (!_requireAdmin()) return;
      if (!confirm('Bu sədr hesabını silmək istədiyinizə əminsiniz?')) return;
      const data = global.getClubData();
      data.chairs = (data.chairs || []).filter(c => c && c.id !== chairId);
      global.saveClubData(data);
      if (typeof global.showToast === 'function') global.showToast('Sədr hesabı silindi.', 'info');
      this.renderAll();
    },

    deleteAnyTask(taskId) {
      if (!_requireAdmin()) return;
      if (!confirm('Bu tapşırığı və bütün tələbə həllərini sistemdən tam silmək istədiyinizə əminsiniz?')) return;
      const data = global.getClubData();
      data.deletedTaskIds = Array.isArray(data.deletedTaskIds) ? data.deletedTaskIds : [];
      if (!data.deletedTaskIds.includes(taskId)) data.deletedTaskIds.push(taskId);
      data.tasks = (data.tasks || []).filter(t => t && t.id !== taskId);
      global.saveClubData(data);
      if (global.PresidentPortal && typeof global.PresidentPortal.renderTasksList === 'function') global.PresidentPortal.renderTasksList();
      if (typeof global.showToast === 'function') global.showToast('Tapşırıq Admin səlahiyyəti ilə silindi.', 'info');
      this.renderAll();
    },

    overrideGrade(taskId, subId) {
      if (!_requireAdmin()) return;
      const data = global.getClubData();
      const task = (data.tasks || []).find(t => t && t.id === taskId);
      const sub = task && (task.submissions || []).find(s => s && s.id === subId);
      if (!sub) return;
      const newGrade = prompt(`"${sub.studentName || sub.studentUsername}" üçün yeni qiymət (0–100):`, sub.grade != null ? String(sub.grade) : '');
      if (newGrade === null) return;
      const newFb = prompt('Admin rəyi / düzəliş qeydi:', sub.feedback || '');
      sub.grade = newGrade.trim();
      if (newFb !== null) sub.feedback = newFb.trim();
      sub.status = 'Qiymətləndirildi';
      sub.reviewedBy = 'Süleyman Hacızadə (Sistem İdarəçisi)';
      sub.reviewedAt = new Date().toISOString();
      global.saveClubData(data);
      if (typeof global.showToast === 'function') global.showToast('Qiymət və rəy Admin səlahiyyəti ilə yeniləndi.', 'success');
      this.renderAll();
    },

    deleteSubmission(taskId, subId) {
      if (!_requireAdmin()) return;
      if (!confirm('Bu tələbə həllini silmək istədiyinizə əminsiniz?')) return;
      const data = global.getClubData();
      const task = (data.tasks || []).find(t => t && t.id === taskId);
      if (!task) return;
      task.submissions = (task.submissions || []).filter(s => s && s.id !== subId);
      global.saveClubData(data);
      if (typeof global.showToast === 'function') global.showToast('Tələbə həlli silindi.', 'info');
      this.renderAll();
    },

    deleteDecision(decId) {
      if (!_requireAdmin()) return;
      const data = global.getClubData();
      data.councilDecisions = (data.councilDecisions || []).filter(d => d && d.id !== decId);
      global.saveClubData(data);
      this.renderAll();
    },

    renderChairsPortal() {
      const root = document.getElementById('chairsPortalDynamicBody');
      if (!root) return;
      const chair = typeof global.getActiveChair === 'function' ? global.getActiveChair() : null;
      const isAdmin = typeof global.isAdminLoggedIn === 'function' && global.isAdminLoggedIn();
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const canon = (global.CMSS && global.CMSS.store && typeof global.CMSS.store.getCanonicalCollections === 'function')
        ? global.CMSS.store.getCanonicalCollections()
        : null;
      const activeMembers = canon ? canon.counts.activeMembersCount : (data.members || []).length;
      const teachersCount = canon ? canon.counts.teachersTotal : (data.teachers || []).length;
      const coords = Array.isArray(data.coordinators) ? data.coordinators : [];
      const decisions = Array.isArray(data.councilDecisions) ? data.councilDecisions : [];

      if (!chair && !isAdmin) {
        root.innerHTML = `
          <div class="glass-panel p-8 rounded-3xl border border-amber-500/35 text-center space-y-4">
            <h3 class="text-xl font-extrabold text-white">Sədrlər Paneli</h3>
            <p class="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
              Bu bölmə Koordinatorlar Şurasının konsensus qərarı ilə təyin edilmiş sədrlər üçün nəzarət və hesabat panelidir.
            </p>
            <button type="button" onclick="openChairLoginModal()" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition">
              Sədr Hesabı ilə Giriş
            </button>
          </div>
        `;
        return;
      }

      root.innerHTML = `
        <div class="glass-panel p-6 sm:p-8 rounded-3xl border border-amber-500/35 space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span class="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">Sədrlər Paneli</span>
              <h2 class="text-2xl font-black text-white mt-1.5">${esc(chair ? chair.fullName : 'Admin Önizləməsi (Süleyman Hacızadə)')}</h2>
              <p class="text-xs text-slate-400">${esc(chair ? (chair.title || 'Təyin Edilmiş Sədr') : 'Qeyd: Süleyman Hacızadə Sədr deyil — Yaradıcı, Koordinator və Sistem İdarəçisidir.')}</p>
            </div>
            ${chair ? `<button type="button" onclick="logoutChair()" class="px-4 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold">Çıxış Et</button>` : ''}
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="p-4 rounded-2xl bg-slate-950/80 border border-slate-800"><span class="text-[11px] text-slate-400 block">Təsdiqli Üzvlər</span><span class="text-2xl font-black text-emerald-400">${activeMembers}</span></div>
            <div class="p-4 rounded-2xl bg-slate-950/80 border border-slate-800"><span class="text-[11px] text-slate-400 block">Akademik Müəllimlər</span><span class="text-2xl font-black text-indigo-400">${teachersCount}</span></div>
            <div class="p-4 rounded-2xl bg-slate-950/80 border border-slate-800"><span class="text-[11px] text-slate-400 block">Koordinatorlar Şurası</span><span class="text-2xl font-black text-purple-400">${coords.length}</span></div>
            <div class="p-4 rounded-2xl bg-slate-950/80 border border-slate-800"><span class="text-[11px] text-slate-400 block">Konsensus Qərarları</span><span class="text-2xl font-black text-teal-400">${decisions.length}</span></div>
          </div>
          <div class="space-y-2.5">
            <h3 class="text-sm font-extrabold text-white">Koordinatorlar Şurasının Son Kollektiv Qərarları</h3>
            ${decisions.map(d => `
              <div class="p-4 rounded-2xl bg-slate-950/85 border border-slate-800">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <strong class="text-sm text-white">${esc(d.title)}</strong>
                  <span class="px-2 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/35 text-teal-300 text-[10px] font-bold">${esc(d.status)}</span>
                </div>
                <p class="text-xs text-slate-300 mt-1">${esc(d.summary)}</p>
              </div>
            `).join('') || '<p class="text-xs text-slate-400">Hələlik qərar qeydi yoxdur.</p>'}
          </div>
        </div>
      `;
    }
  };

  global.AdminSuperControl = AdminSuperControl;
})(typeof window !== 'undefined' ? window : globalThis);
