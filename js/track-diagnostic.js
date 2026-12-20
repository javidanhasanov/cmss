/**
 * CarboxMol Scientific Society (CMSS) — Interactive Diagnostic Quiz, Track Placement & Certificate Readiness Engine (v4.7.0)
 * Based on CMSS Coordinator Report (06.12.2026) & CMSS-2026/SK-08:
 *  - 10-question diagnostic assessment (5 Biology/Chemistry/Structure + 5 Linux/Python/Algorithms)
 *  - Non-stigmatizing ISCB v3.0 track framing ("Sahə Əsasları" vs "Hesablama Əsasları")
 *  - 14-day free track-switch rule after initial placement (President/Science Coordinator review thereafter)
 *  - Real-time Certificate Readiness Meter across SK-08's 3 mandatory criteria:
 *      1. Individual Tasks (0–100 score, ≥75% submission rate)
 *      2. Live Attendance (≥65–70% target)
 *      3. Mixed Pod Hackathon & Poster Defense
 *  - Full localStorage + IndexedDB + ntfy.sh cloud persistence (MEMBER_TRACK_UPDATED)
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

  const DIAGNOSTIC_QUESTIONS = [
    // 5 Biology / Chemistry / Structure questions (domain: 'bio')
    {
      id: 'q1',
      domain: 'bio',
      text: '1. Molekulyar biologiyada «Mərkəzi Doqma» (Central Dogma) genetik informasiyanın əsas axınını necə təsvir edir?',
      options: [
        'Zülal -> RNT -> DNT',
        'DNT -> RNT -> Zülal',
        'RNT -> Lipid -> DNT',
        'Amin turşusu -> Nukleotid -> RNT'
      ],
      correct: 1
    },
    {
      id: 'q2',
      domain: 'bio',
      text: '2. Genetik kodda 1 amin turşusu mRNT üzərində neçə ardıcıl nukleotiddən ibarət kodonla şifrələnir?',
      options: ['1 nukleotid', '2 nukleotid', '3 nukleotid', '4 nukleotid'],
      correct: 2
    },
    {
      id: 'q3',
      domain: 'bio',
      text: '3. Zülalların eksperimental 3D atom koordinatlarını (X, Y, Z) saxlayan əsas struktur fayl standartları hansılardır?',
      options: ['FASTQ və SAM', 'PDB və mmCIF', 'BED və VCF', 'CSV və JSON'],
      correct: 1
    },
    {
      id: 'q4',
      domain: 'bio',
      text: '4. Keminformatikada SMILES (məs: CC(=O)Oc1ccccc1C(=O)O) nəyi ifadə edir?',
      options: [
        'Zülalın amin turşusu ardıcıllığını',
        'Kiçik kimyəvi molekulun quruluşunu standart mətn sətri kimi',
        'RNA-Seq ekspressiya matrisini',
        'Filogenetik ağacın şaxə uzunluqlarını'
      ],
      correct: 1
    },
    {
      id: 'q5',
      domain: 'bio',
      text: '5. Molekulyar dokinqdə (AutoDock Vina) iki liqandın bağlanma enerjisi ΔG = -9.4 kcal/mol və ΔG = -5.2 kcal/mol çıxıb. Hansı daha güclü bağlanma affinliyini göstərir?',
      options: [
        '-5.2 kcal/mol (daha böyük rəqəm olduğu üçün)',
        '-9.4 kcal/mol (daha mənfi ΔG daha stabil kompleks deməkdir)',
        'Hər ikisi eyni affinliyə malikdir',
        'ΔG yalnız müsbət olduqda bağlanma baş verir'
      ],
      correct: 1
    },
    // 5 Linux / Python / Algorithms questions (domain: 'code')
    {
      id: 'q6',
      domain: 'code',
      text: '6. Linux / Bash terminalında böyük bir FASTA faylının içindən «>» ilə başlayan bütün başlıq sətirlərini süzmək üçün hansı əmr işlədilir?',
      options: ['mkdir', 'grep "^>" file.fasta', 'chmod +x', 'cd ..'],
      correct: 1
    },
    {
      id: 'q7',
      domain: 'code',
      text: '7. Python-da seq = "ATGCGCTA" verilərsə, seq.count("G") + seq.count("C") ifadəsinin nəticəsi nə olar?',
      options: ['2', '4', '6', '8'],
      correct: 1
    },
    {
      id: 'q8',
      domain: 'code',
      text: '8. Python-da milyonlarla gen ID-si üzrə O(1) sürətli axtarış və açar-dəyər (key-value) saxlamaq üçün ən uyğun məlumat strukturu hansıdır?',
      options: ['dict (lüğət / hash map)', 'sadə string', 'int', 'float'],
      correct: 0
    },
    {
      id: 'q9',
      domain: 'code',
      text: '9. Standart FASTA ardıcıllıq faylında hər bir yeni gen/zülal qeydinin başlıq (header) sətri hansı simvolla başlayır?',
      options: ['#', '@', '>', '$'],
      correct: 2
    },
    {
      id: 'q10',
      domain: 'code',
      text: '10. Komanda layihəsində (Git / GitHub) yeni analiz skriptini əsas (main) kodu pozmadan paralel hazırlamaq üçün nə yaradılır?',
      options: ['Yeni branch (budaq)', 'Yeni zip arxivi', 'Ekran görüntüsü', 'PDF faylı'],
      correct: 0
    }
  ];

  const TRACK_META = {
    trek_a: {
      id: 'trek_a',
      shortLabel: 'Trek A',
      title: 'Trek A — Sahə Əsasları',
      subtitle: 'Biologiya / Kimya / Sahə Müəllimləri Profili',
      bridgeSummary: 'Həftə 2–6: Linux/Bash, Python 3, Biopython, FASTA/FASTQ və Ensembl/UniProt.',
      podRole: 'Bioloji sualın qoyulması, eksperimental dizayn və nəticələrin elmi şərhi',
      roomId: 'trek-a-bio',
      roomName: 'Trek A — Sahə Əsasları Zalı',
      badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      icon: 'fa-dna'
    },
    trek_b: {
      id: 'trek_b',
      shortLabel: 'Trek B',
      title: 'Trek B — Hesablama Əsasları',
      subtitle: 'İT / Kompüter Elmləri / Mühəndislik Profili',
      bridgeSummary: 'Həftə 2–6:  Molekulyar Biologiya,  Kimya/Keminformatika (RDKit),  Sürətləndirilmiş Biopython,  Struktur Biologiyası.',
      podRole: 'Alqoritm, reproduktiv kod pipeline-ı, avtomatlaşdırma və ML/dokinq skriptləri',
      roomId: 'trek-b-it',
      roomName: 'Trek B — Hesablama Əsasları Zalı',
      badgeCls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
      icon: 'fa-terminal'
    }
  };

  class TrackDiagnosticEngine {
    constructor() {
      this._quizOpen = false;
      this._answers = {};
    }

    getTrackMeta(trackId) {
      return TRACK_META[trackId] || null;
    }

    getTrackBadgeHtml(trackId, compact = false) {
      const meta = TRACK_META[trackId];
      if (!meta) return '';
      if (compact) {
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${meta.badgeCls}"><i class="fa-solid ${meta.icon} text-[9px]"></i> ${esc(meta.shortLabel)}</span>`;
      }
      return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${meta.badgeCls}"><i class="fa-solid ${meta.icon} text-[10px]"></i> ${esc(meta.title)}</span>`;
    }

    /**
     * Non-destructive smart advisory hint computed strictly from existing registration fields.
     * NEVER mutates member.track automatically — only guides the member before they confirm.
     */
    inferAdvisoryTrack(member, app) {
      const text = `${(member && member.faculty) || ''} ${(member && member.major) || ''} ${(app && app.major) || ''}`.toLowerCase();
      const prog = `${(app && app.programmingSkill) || (member && member.programmingSkill) || ''}`.toLowerCase();
      const isIT = /(komp[üu]ter|informasiya|\bit\b|proqram|software|data|riyaz|m[üu]h[əe]ndis|cyber|kiber|computer|information)/i.test(text) && !/bio/.test(text);
      const strongProg = prog.includes('orta') || prog.includes('yüksək') || prog.includes('irəli') || prog.includes('advanced');
      if (isIT || strongProg) return 'trek_b';
      return 'trek_a';
    }

    getSwitchWindowStatus(member) {
      if (!member || !member.trackAssignedAt) {
        return { canSwitch: true, daysLeft: 14 };
      }
      const assignedMs = Date.parse(member.trackAssignedAt);
      if (!Number.isFinite(assignedMs)) return { canSwitch: true, daysLeft: 14 };
      const elapsedDays = (Date.now() - assignedMs) / (1000 * 60 * 60 * 24);
      const daysLeft = Math.max(0, Math.ceil(14 - elapsedDays));
      return { canSwitch: elapsedDays <= 14, daysLeft };
    }

    computeCertificateMetrics(member) {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const tasks = Array.isArray(data.tasks) ? data.tasks : [];
      const norm = (v) => String(v || '').trim().toLowerCase().replace(/^@/, '');
      const mId = norm(member && member.id);
      const mUser = norm(member && member.username);
      const mEmail = norm(member && member.email);
      const mName = norm(member && member.fullName);
      const mTrack = (member && member.track) || '';

      const relevantTasks = tasks.filter((t) => {
        if (!t) return false;
        const assignedOk = !t.assignedTo || t.assignedTo === 'all' ||
          (mId && norm(t.assignedTo) === mId) ||
          (mUser && (norm(t.assignedTo) === mUser || norm(t.assignedToUsername) === mUser)) ||
          (mEmail && norm(t.assignedTo) === mEmail);
        if (!assignedOk) return false;
        if (!t.trackScope || t.trackScope === 'all' || !mTrack) return true;
        return t.trackScope === mTrack;
      });

      let submittedCount = 0;
      let gradedScores = [];

      relevantTasks.forEach((t) => {
        const subs = Array.isArray(t.submissions) ? t.submissions : [];
        const mySub = subs.find((s) =>
          s && (
            (mId && s.memberId && norm(s.memberId) === mId) ||
            (mUser && s.studentUsername && norm(s.studentUsername) === mUser) ||
            (mEmail && s.studentEmail && norm(s.studentEmail) === mEmail) ||
            (mName && s.studentName && norm(s.studentName) === mName)
          )
        );
        if (mySub) {
          submittedCount++;
          const g = Number(mySub.grade);
          if (mySub.grade !== undefined && mySub.grade !== null && mySub.grade !== '' && Number.isFinite(g)) {
            gradedScores.push(g);
          }
        }
      });

      const totalTasks = relevantTasks.length;
      const submissionPct = totalTasks > 0 ? Math.round((submittedCount / totalTasks) * 100) : 0;
      const avgGrade = gradedScores.length > 0
        ? Math.round(gradedScores.reduce((a, b) => a + b, 0) / gradedScores.length)
        : null;
      const attendancePct = Number.isFinite(Number(member && member.attendancePct))
        ? Math.min(100, Math.max(0, Number(member.attendancePct)))
        : null;
      const hackathonStatus = (member && member.hackathonStatus) || 'Planlaşdırılıb (Həftə 26–28)';

      return {
        totalTasks,
        submittedCount,
        submissionPct,
        gradedCount: gradedScores.length,
        avgGrade,
        attendancePct,
        hackathonStatus
      };
    }

    openQuiz() {
      this._quizOpen = true;
      this._answers = {};
      this.renderPanel();
      const box = document.getElementById('cmssDiagnosticQuizBox');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    closeQuiz() {
      this._quizOpen = false;
      this.renderPanel();
    }

    selectOption(qId, optIdx) {
      this._answers[qId] = Number(optIdx);
    }

    submitQuiz(e) {
      if (e) e.preventDefault();
      const unanswered = DIAGNOSTIC_QUESTIONS.filter((q) => this._answers[q.id] === undefined);
      if (unanswered.length > 0) {
        if (typeof global.showToast === 'function') {
          global.showToast(`Zəhmət olmasa bütün 10 sualı cavablandırın (${unanswered.length} sual boş qalıb).`, 'warning');
        }
        return;
      }

      let bioScore = 0;
      let codeScore = 0;
      DIAGNOSTIC_QUESTIONS.forEach((q) => {
        if (this._answers[q.id] === q.correct) {
          if (q.domain === 'bio') bioScore++;
          else codeScore++;
        }
      });

      // Recommend the track whose foundation matches the participant's strength so Weeks 2-6 bridge the gap
      const recommendedTrack = codeScore > bioScore ? 'trek_b' : 'trek_a';
      const diagResult = {
        bioScore,
        codeScore,
        totalScore: bioScore + codeScore,
        recommendedTrack,
        completedAt: new Date().toISOString()
      };

      this._quizOpen = false;
      this.assignTrack(recommendedTrack, diagResult, true);
    }

    assignTrack(trackId, diagnosticResult = null, isFromQuiz = false) {
      const meta = TRACK_META[trackId];
      if (!meta) return;
      const active = typeof global.getActiveMember === 'function' ? global.getActiveMember() : null;
      if (!active) return;

      const sw = this.getSwitchWindowStatus(active);
      if (active.track && active.track !== trackId && !sw.canSwitch && !isFromQuiz) {
        if (typeof global.showToast === 'function') {
          global.showToast('İlk 14 günlük sərbəst trek dəyişmə müddəti bitmişdir. Dəyişiklik üçün Elm Koordinatoruna və ya Sədrə müraciət edin.', 'warning');
        }
        return;
      }

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.members = Array.isArray(data.members) ? data.members : [];
      data.applications = Array.isArray(data.applications) ? data.applications : [];

      const nowIso = new Date().toISOString();
      const norm = (v) => String(v || '').trim().toLowerCase().replace(/^@/, '');
      const u = norm(active.username);
      const em = norm(active.email);

      const updateObj = (obj) => {
        if (!obj) return;
        obj.track = trackId;
        if (!obj.trackAssignedAt) obj.trackAssignedAt = nowIso;
        obj.trackUpdatedAt = nowIso;
        obj.lastProfileEditedAt = nowIso;
        if (diagnosticResult) {
          obj.diagnosticResult = diagnosticResult;
        }
      };

      const memIdx = data.members.findIndex((m) => m && (m.id === active.id || (u && norm(m.username) === u) || (em && norm(m.email) === em)));
      if (memIdx !== -1) updateObj(data.members[memIdx]);
      const appIdx = data.applications.findIndex((a) => a && (a.memberId === active.id || (u && norm(a.username) === u) || (em && norm(a.email) === em)));
      if (appIdx !== -1) updateObj(data.applications[appIdx]);

      updateObj(active);

      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      try { localStorage.setItem('wcu_active_member', JSON.stringify(active)); } catch {}
      if (global.ClubDatabase && typeof global.ClubDatabase.provisionMember === 'function') {
        global.ClubDatabase.provisionMember(active);
      }

      const evtId = `evt-track-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: evtId,
          action: 'MEMBER_TRACK_UPDATED',
          memberId: active.id,
          username: active.username,
          email: active.email,
          track: trackId,
          trackAssignedAt: active.trackAssignedAt,
          trackUpdatedAt: nowIso,
          diagnosticResult: active.diagnosticResult || null,
          actorRole: 'member',
          actorName: active.fullName,
          actorUsername: active.username,
          actionLabel: `${meta.title} seçildi`,
          changedFields: ['Tədris Treki'],
          timestamp: Date.now()
        });
      }

      this.renderPanel();
      if (global.MembersPortal) {
        if (typeof global.MembersPortal.renderMembersDirectory === 'function') global.MembersPortal.renderMembersDirectory();
        if (typeof global.MembersPortal.renderTasks === 'function') global.MembersPortal.renderTasks();
      }
      if (typeof global.showToast === 'function') {
        const scoreNote = diagnosticResult ? ` (Biologiya/Kimya: ${diagnosticResult.bioScore}/5 • Kod/İT: ${diagnosticResult.codeScore}/5)` : '';
        global.showToast(`${meta.title} profilinizdə təsdiqləndi${scoreNote}! İlk 14 gün ərzində istəsəniz digər trekə keçə bilərsiniz.`, 'success');
      }
    }

    renderPanel() {
      const container = document.getElementById('memberTrackAndCertPanel');
      if (!container) return;
      const member = typeof global.getActiveMember === 'function' ? global.getActiveMember() : null;
      if (!member) {
        container.innerHTML = '';
        return;
      }

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const app = (data.applications || []).find((a) =>
        a && (a.memberId === member.id || (a.username && member.username && a.username.toLowerCase() === member.username.toLowerCase()))
      ) || {};

      const currentTrack = member.track || app.track || '';
      const meta = TRACK_META[currentTrack] || null;
      const advisoryId = this.inferAdvisoryTrack(member, app);
      const advisoryMeta = TRACK_META[advisoryId];
      const diag = member.diagnosticResult || app.diagnosticResult || null;
      const sw = this.getSwitchWindowStatus(member);
      const cert = this.computeCertificateMetrics(member);

      const otherTrackId = currentTrack === 'trek_a' ? 'trek_b' : 'trek_a';
      const otherMeta = TRACK_META[otherTrackId];

      const quizHtml = this._quizOpen ? `
        <form id="cmssDiagnosticQuizBox" onsubmit="TrackDiagnosticEngine.submitQuiz(event)"
          class="mt-5 p-5 sm:p-6 rounded-3xl bg-slate-950/95 border border-teal-500/45 space-y-5 shadow-2xl">
          <div class="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-teal-400">Həftə 1 • ISCB v3.0 Diaqnostik Yerləşdirmə</span>
              <h4 class="text-base sm:text-lg font-extrabold text-white mt-0.5">10 Suallıq Başlanğıc Profili Testi (5 Biologiya/Kimya + 5 Kod/İT)</h4>
              <p class="text-xs text-slate-400 mt-0.5">Bu imtahan deyil — məqsəd 2–6-cı həftələrdə sizin üçün ən faydalı körpü modulunu müəyyən etməkdir.</p>
            </div>
            <button type="button" onclick="TrackDiagnosticEngine.closeQuiz()"
              class="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="space-y-4">
            ${DIAGNOSTIC_QUESTIONS.map((q) => `
              <div class="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5 text-xs">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <strong class="text-white leading-relaxed">${esc(q.text)}</strong>
                  <span class="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                    q.domain === 'bio' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  }">${q.domain === 'bio' ? 'Biologiya / Kimya' : 'Linux / Python / İT'}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  ${q.options.map((opt, idx) => `
                    <label class="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-teal-500/45 cursor-pointer transition">
                      <input type="radio" name="diag_${q.id}" value="${idx}" onchange="TrackDiagnosticEngine.selectOption('${q.id}', ${idx})"
                        class="text-teal-500 focus:ring-teal-500" />
                      <span class="text-slate-200">${esc(opt)}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <button type="button" onclick="TrackDiagnosticEngine.closeQuiz()"
              class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-bold transition">
              Ləğv Et
            </button>
            <button type="submit"
              class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs shadow-lg transition flex items-center gap-2">
              <i class="fa-solid fa-check-double"></i> Testi Tamamla və Trekimi Təsdiqlə
            </button>
          </div>
        </form>
      ` : '';

      container.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Left: Track Placement & Diagnostic Card -->
          <div class="lg:col-span-7 glass-panel p-5 sm:p-6 rounded-3xl border ${meta ? (meta.id === 'trek_a' ? 'border-emerald-500/40' : 'border-cyan-500/40') : 'border-amber-500/40'} bg-gradient-to-br from-slate-900/95 via-slate-950/90 to-slate-900/95 space-y-4 shadow-xl">
            <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-800">
              <div class="space-y-1">
                <span class="text-[10px] font-extrabold uppercase tracking-widest text-teal-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-compass"></i> İki-Trekli Tədris Profili («Körpü + Ortaq Nüvə»)
                </span>
                <h3 class="text-base sm:text-xl font-extrabold text-white">
                  ${meta ? esc(meta.title) : 'Tədris Trekiniz Hələ Təsdiqlənməyib'}
                </h3>
                <p class="text-xs text-slate-300">
                  ${meta ? esc(meta.subtitle) : '10 suallıq qısa diaqnostik testdən keçərək 2–6-cı həftəlik təməl trekinizi (Trek A və ya Trek B) təsdiqləyin.'}
                </p>
              </div>
              <div>
                ${meta ? this.getTrackBadgeHtml(meta.id) : '<span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-extrabold">Diaqnostika Gözləyir</span>'}
              </div>
            </div>

            ${meta ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
                  <span class="text-[10px] font-bold uppercase text-teal-400 block">2–6-cı Həftə Körpü Planınız</span>
                  <p class="text-slate-300 leading-relaxed">${esc(meta.bridgeSummary)}</p>
                </div>
                <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
                  <span class="text-[10px] font-bold uppercase text-cyan-400 block">Qarışıq Komanda (Pod) Rolunuz</span>
                  <p class="text-slate-300 leading-relaxed">${esc(meta.podRole)}</p>
                </div>
              </div>
              ${diag ? `
                <div class="flex flex-wrap items-center gap-2 text-[11px] pt-1">
                  <span class="px-2.5 py-1 rounded-lg bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 font-bold">Biologiya / Kimya: ${diag.bioScore}/5</span>
                  <span class="px-2.5 py-1 rounded-lg bg-cyan-950/50 border border-cyan-500/30 text-cyan-300 font-bold">Kod / Linux / İT: ${diag.codeScore}/5</span>
                  <span class="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 font-mono">Ümumi: ${diag.totalScore}/10</span>
                </div>
              ` : ''}
            ` : `
              <div class="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/30 text-xs text-slate-200 space-y-1.5">
                <div class="font-bold text-amber-300 flex items-center gap-1.5">
                  <i class="fa-solid fa-lightbulb"></i> Qeydiyyat anketinizə əsasən ilkin tövsiyə: ${esc(advisoryMeta.title)}
                </div>
                <p class="text-slate-300 text-[11px]">
                  Qeydiyyat profiliniz toxunulmaz qalır — istəsəniz 3 dəqiqəlik diaqnostik testi keçə və ya birbaşa öz trekinizi təsdiqləyə bilərsiniz.
                </p>
              </div>
            `}

            <div class="flex flex-wrap items-center gap-2 pt-1">
              <button type="button" onclick="TrackDiagnosticEngine.openQuiz()"
                class="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow transition">
                <i class="fa-solid fa-clipboard-question"></i> ${diag ? 'Diaqnostik Testi Yenidən Keç' : '10 Suallıq Diaqnostik Testi Başlat'}
              </button>
              ${!meta ? `
                <button type="button" onclick="TrackDiagnosticEngine.assignTrack('trek_a')"
                  class="px-3.5 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 text-emerald-200 border border-emerald-500/40 font-bold text-xs transition">
                  Trek A Seç (Bio/Kimya)
                </button>
                <button type="button" onclick="TrackDiagnosticEngine.assignTrack('trek_b')"
                  class="px-3.5 py-2 rounded-xl bg-cyan-950/70 hover:bg-cyan-900 text-cyan-200 border border-cyan-500/40 font-bold text-xs transition">
                  Trek B Seç (İT/CS)
                </button>
              ` : (sw.canSwitch ? `
                <button type="button" onclick="TrackDiagnosticEngine.assignTrack('${otherTrackId}')"
                  class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-bold text-xs transition"
                  title="İlk 14 gün ərzində treki sərbəst dəyişmək mümkündür">
                  <i class="fa-solid fa-arrows-rotate mr-1 text-teal-400"></i> ${esc(otherMeta.shortLabel)}-yə Keç (${sw.daysLeft} gün aktiv)
                </button>
              ` : `
                <span class="text-[11px] text-slate-400 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800">
                  14 günlük sərbəst keçid bitib (dəyişiklik üçün Elm Koordinatoru / Sədr rəyi)
                </span>
              `)}
            </div>
          </div>

          <!-- Right: CMSS Official Certificate Readiness Meter (SK-08) -->
          <div class="lg:col-span-5 glass-panel p-5 sm:p-6 rounded-3xl border border-amber-500/35 bg-gradient-to-br from-amber-950/15 via-slate-950/90 to-slate-900/95 space-y-4 shadow-xl">
            <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-award"></i> CMSS-2026/SK-08 Sertifikat Meyarları
                </span>
                <h3 class="text-base sm:text-lg font-extrabold text-white mt-0.5">Sertifikat Hazırlıq Ölçəri</h3>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35 text-[10px] font-bold">Vahid Meyar</span>
            </div>

            <div class="space-y-3 text-xs">
              <!-- Criterion 1: Tasks -->
              <div class="p-3 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-slate-200">1. Fərdi Tapşırıq Təhvili (Hədəf: ≥75%)</span>
                  <span class="font-mono font-extrabold ${cert.submissionPct >= 75 ? 'text-emerald-400' : 'text-amber-300'}">${cert.submittedCount}/${cert.totalTasks} (${cert.submissionPct}%)</span>
                </div>
                <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-400 transition-all duration-500" style="width: ${cert.submissionPct}%"></div>
                </div>
                <div class="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Qiymətləndirilmiş orta bal (0–100):</span>
                  <strong class="text-cyan-300 font-mono">${cert.avgGrade !== null ? cert.avgGrade + ' / 100' : 'Hələ qiymətləndirilməyib'}</strong>
                </div>
              </div>

              <!-- Criterion 2: Attendance -->
              <div class="p-3 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-slate-200">2. Canlı Dərs Davamiyyəti (Hədəf: ≥65–70%)</span>
                  <span class="font-mono font-bold text-teal-300">${cert.attendancePct !== null ? cert.attendancePct + '%' : 'Başlanğıc'}</span>
                </div>
                <p class="text-[11px] text-slate-400">BioMeet Pro canlı dərsləri + WCU əyani laboratoriya sessiyaları üzrə izlənir.</p>
              </div>

              <!-- Criterion 3: Hackathon & Poster Defense -->
              <div class="p-3 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-slate-200">3. Hakaton & Poster Müdafiəsi</span>
                  <span class="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/35 text-[10px] font-bold">${esc(cert.hackathonStatus)}</span>
                </div>
                <p class="text-[11px] text-slate-400">Qarışıq komanda (3–4 Trek A + 1 Trek B) layihəsi və 28-ci həftə elmi sərgi müdafiəsi.</p>
              </div>
            </div>
          </div>
        </div>
        ${quizHtml}
      `;
    }
  }

  global.TrackDiagnosticEngine = new TrackDiagnosticEngine();
  global.CMSS_TRACK_META = TRACK_META;
})(typeof window !== 'undefined' ? window : globalThis);
