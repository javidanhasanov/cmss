/**
 * CarboxMol Scientific Society (CMSS) — Two-Track Coordinator Portal Engine
 * Dedicated operational workspaces for:
 *  1) Media Koordinatoru Paneli (Media & Kommunikasiya Koordinatoru)
 *  2) Elm Koordinatoru Paneli   (Elm & Tədris Koordinatoru)
 *
 * Capabilities:
 *  - Direct manual BioMeet live class / training launch & scheduling (no approval needed)
 *  - Review, approve, or reject student requests to create BioMeet classes
 *  - Manual training / workshop / seminar / announcement organizer (synced to Events & Announcements)
 *  - Track-specific overview & operational checklist
 *
 * Security:
 *  - Strict single-session enforcement (cannot be open alongside Member, Teacher, or President session)
 *  - Authenticates dynamically using the coordinator's existing CMSS membership login & password
 */
(function (global) {
  'use strict';

  function escCoord(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const CoordinatorPortal = {
    getActive() {
      return typeof global.getActiveCoordinator === 'function' ? global.getActiveCoordinator() : null;
    },

    renderDashboard() {
      const coord = this.getActive();
      const lockedBox = document.getElementById('coordinatorPortalLockedNotice');
      const dashRoot = document.getElementById('coordinatorActiveDashboard');

      if (!coord) {
        if (lockedBox) lockedBox.classList.remove('hidden');
        if (dashRoot) dashRoot.classList.add('hidden');
        return;
      }

      if (lockedBox) lockedBox.classList.add('hidden');
      if (dashRoot) dashRoot.classList.remove('hidden');

      const isMedia = coord.track === 'media';
      const themeBorder = isMedia ? 'border-purple-500/45' : 'border-teal-500/45';
      const themeGrad = isMedia
        ? 'from-purple-950/50 via-slate-900/95 to-slate-900/95'
        : 'from-teal-950/50 via-slate-900/95 to-slate-900/95';
      const badgeCls = isMedia
        ? 'bg-purple-500/20 text-purple-200 border-purple-500/40'
        : 'bg-teal-500/20 text-teal-200 border-teal-500/40';
      const iconCls = isMedia ? 'fa-bullhorn text-purple-300' : 'fa-microscope text-teal-300';

      // Update Hero Header
      const heroCard = document.getElementById('coordinatorHeroCard');
      if (heroCard) {
        heroCard.className = `glass-panel p-6 sm:p-8 rounded-3xl border ${themeBorder} bg-gradient-to-br ${themeGrad} shadow-2xl space-y-6`;
      }

      const trackBadge = document.getElementById('coordinatorTrackBadge');
      if (trackBadge) {
        trackBadge.className = `inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider ${badgeCls}`;
        trackBadge.innerHTML = `<i class="fa-solid ${iconCls}"></i> <span>${escCoord(coord.trackTitle)}</span>`;
      }

      const setEl = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.innerText = text;
      };
      setEl('coordinatorDisplayName', coord.fullName || 'CMSS Koordinatoru');
      setEl('coordinatorDisplayUsername', '@' + (coord.username || 'koordinator'));
      setEl('coordinatorDisplayMeta', `${coord.affiliation || 'CarboxMol Scientific Society (CMSS)'} • ${coord.roleLabel}`);

      const avatarEl = document.getElementById('coordinatorAvatarImg');
      if (avatarEl) {
        avatarEl.src = coord.photo || 'assets/images/cmss_logo.png';
      }

      // Live canonical stats
      const canon = (global.CMSS && global.CMSS.store && typeof global.CMSS.store.getCanonicalCollections === 'function')
        ? global.CMSS.store.getCanonicalCollections()
        : null;
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const activeMembersCount = canon ? canon.counts.activeMembersCount : (data.members || []).length;
      const teachersCount = canon ? canon.counts.teachersTotal : (data.teachers || []).length;
      const liveMeetingsCount = (data.meetings || []).filter((m) => m && m.status === 'live').length;
      const pendingReqCount = (data.meetingRequests || []).filter((r) => r && r.status === 'pending').length;

      setEl('coordMetricMembers', String(activeMembersCount));
      setEl('coordMetricTeachers', String(teachersCount));
      setEl('coordMetricLiveClasses', String(liveMeetingsCount));
      setEl('coordMetricPendingReqs', String(pendingReqCount));

      // Track-specific manual organizer header & guide
      const organizerTitle = document.getElementById('coordOrganizerTitle');
      const organizerSubtitle = document.getElementById('coordOrganizerSubtitle');
      const eventTypeSelect = document.getElementById('coordEventType');
      if (organizerTitle && organizerSubtitle) {
        if (isMedia) {
          organizerTitle.innerText = 'Manual Təlim, Tədbir və Media Elanı Təşkili';
          organizerSubtitle.innerText = 'Media Koordinatoru olaraq yeni təlim, seminar, orientasiya və ya elmi media elanını manual əlavə edin — dərhal cəmiyyətin Tədbirlər və Elanlar bölməsində dərc olunsun.';
        } else {
          organizerTitle.innerText = 'Manual Elmi Təlim, Seminar və Laboratoriya Dərsi Təşkili';
          organizerSubtitle.innerText = 'Elm Koordinatoru olaraq iki-trekli sillabus (Biologiya/Kimya & İT), Journal Club və praktiki bioinformatika təlimlərini manual yaradın və cədvələ əlavə edin.';
        }
      }
      if (eventTypeSelect) {
        eventTypeSelect.value = isMedia ? 'Media & Təlim Elanı' : 'Elmi Təlim & Seminar';
      }

      // Track-specific duties card
      const dutiesContainer = document.getElementById('coordinatorTrackWorkspaceBody');
      if (dutiesContainer) {
        if (isMedia) {
          dutiesContainer.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div class="p-4 rounded-2xl bg-slate-950/75 border border-purple-500/30 space-y-2">
                <div class="flex items-center gap-2 text-purple-300 font-extrabold">
                  <i class="fa-solid fa-video"></i> Canlı Təlim & Yayım Koordinasiyası
                </div>
                <p class="text-slate-300 leading-relaxed">
                  BioMeet otaqlarını manual açın, dinamik sessiya linkini paylaşın, dərslərin təlimat və qeydiyyat axınını idarə edin.
                </p>
              </div>
              <div class="p-4 rounded-2xl bg-slate-950/75 border border-purple-500/30 space-y-2">
                <div class="flex items-center gap-2 text-purple-300 font-extrabold">
                  <i class="fa-solid fa-bullhorn"></i> Tədbir, Afişa və Sosial Media
                </div>
                <p class="text-slate-300 leading-relaxed">
                  LinkedIn, Instagram və rəsmi kanallarda təlim afişaları, elmi xəbərlər və tərəfdaş qurumlarla kommunikasiyanı aparın.
                </p>
              </div>
              <div class="p-4 rounded-2xl bg-slate-950/75 border border-purple-500/30 space-y-2">
                <div class="flex items-center gap-2 text-purple-300 font-extrabold">
                  <i class="fa-solid fa-handshake-angle"></i> İnstitut & Sənaye Əməkdaşlığı
                </div>
                <p class="text-slate-300 leading-relaxed">
                  Universitet, institut, təşkilat və sənaye nümayəndələrini araşdırıb cəmiyyətə inteqrasiya axınını dəstəkləyin (Həftəiçi 1 saat + Bazar 19:00 görüşü).
                </p>
              </div>
            </div>
          `;
        } else {
          dutiesContainer.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div class="p-4 rounded-2xl bg-slate-950/75 border border-teal-500/30 space-y-2">
                <div class="flex items-center gap-2 text-teal-300 font-extrabold">
                  <i class="fa-solid fa-chalkboard-user"></i> Manual Təlim & Dərs Açılışı
                </div>
                <p class="text-slate-300 leading-relaxed">
                  BioMeet üzərindən praktiki bioinformatika, keminformatika, struktur biologiyası və Journal Club dərslərini birbaşa açın və idarə edin.
                </p>
              </div>
              <div class="p-4 rounded-2xl bg-slate-950/75 border border-teal-500/30 space-y-2">
                <div class="flex items-center gap-2 text-teal-300 font-extrabold">
                  <i class="fa-solid fa-code-branch"></i> İki-Trekli Sillabus Araşdırması
                </div>
                <p class="text-slate-300 leading-relaxed">
                  Biologiya/Kimya & Müəllimlər və İT/Proqramlaşdırma istiqamətləri üzrə sillabusun təkmilləşdirilməsi və müəllim cəlbi prosesini aparın.
                </p>
              </div>
              <div class="p-4 rounded-2xl bg-slate-950/75 border border-teal-500/30 space-y-2">
                <div class="flex items-center gap-2 text-teal-300 font-extrabold">
                  <i class="fa-solid fa-user-check"></i> Tələbə Dərs İcazələrinə Nəzarət
                </div>
                <p class="text-slate-300 leading-relaxed">
                  Üzvlərin BioMeet-də yeni dərs/müzakirə açmaq üçün göndərdiyi icazə müraciətlərini yoxlayıb təsdiqləyin və ya yönləndirin (Bazar 19:00 görüşü).
                </p>
              </div>
            </div>
          `;
        }
      }

      // Render BioMeet live rooms + pending student class requests + manual trainings list
      if (global.BioMeetEngine && typeof global.BioMeetEngine.renderPortalMeetings === 'function') {
        global.BioMeetEngine.renderPortalMeetings('coordinator');
      }
      if (global.BioMeetEngine && typeof global.BioMeetEngine.renderMeetingRequestsForPortal === 'function') {
        global.BioMeetEngine.renderMeetingRequestsForPortal('coordinatorMeetingRequestsContainer', 'coordinator');
      }
      this.renderSk08OpsSuite();
      this.renderManualTrainingsList();
      this.renderCouncilDecisions();
    },

    renderCouncilDecisions() {
      const host = document.getElementById('coordinatorCouncilDecisionsPanel');
      if (!host) return;
      const coord = this.getActive();
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const roster = typeof global.getCoordinatorRoster === 'function' ? global.getCoordinatorRoster() : [];
      const decisions = Array.isArray(data.councilDecisions) ? data.councilDecisions : [];
      const myUser = coord ? String(coord.username || '').toLowerCase() : '';

      host.innerHTML = `
        <div class="glass-panel p-5 sm:p-6 rounded-3xl border border-teal-500/35 bg-gradient-to-br from-slate-900/95 via-slate-950/95 to-teal-950/30 space-y-5 shadow-xl">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/35 text-teal-300 text-[10px] font-extrabold uppercase tracking-wider">
                <i class="fa-solid fa-scale-balanced"></i> Kollektiv Qərarvermə Mərkəzi (${roster.length} Koordinator)
              </span>
              <h3 class="text-base sm:text-lg font-extrabold text-white mt-1.5">Koordinatorlar Şurası — Müzakirə, Dəyərləndirmə və Konsensus</h3>
              <p class="text-xs text-slate-400 mt-0.5">Hər bir qərar bütün koordinatorların (${roster.map(r => escCoord(r.fullName)).join(', ')}) müzakirəsi və birgə razılığı ilə təsdiqlənir.</p>
            </div>
          </div>

          <form onsubmit="CoordinatorPortal.submitCouncilProposal(event)" class="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
            <input id="councilPropTitle" type="text" required placeholder="Yeni qərar / təklif mövzusu..." class="md:col-span-4 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:border-teal-400 outline-none" />
            <input id="councilPropSummary" type="text" required placeholder="Müzakirə üçün əsaslandırma və detallar..." class="md:col-span-6 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:border-teal-400 outline-none" />
            <button type="submit" class="md:col-span-2 px-3 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold text-xs transition">
              Təklif Əlavə Et
            </button>
          </form>

          <div class="space-y-3">
            ${decisions.length === 0 ? '<p class="text-xs text-slate-400">Hələlik qeydə alınmış şura qərarı yoxdur.</p>' : decisions.map(dec => {
              const votes = dec.votes || {};
              const agreedCount = roster.filter(r => votes[String(r.username || '').toLowerCase()] === 'Razıyam').length;
              const isConsensus = roster.length > 0 && agreedCount === roster.length;
              const statusLabel = isConsensus ? 'Təsdiqləndi (Kollektiv Konsensus)' : (dec.status || 'Müzakirə və Dəyərləndirmədə');
              const statusCls = isConsensus
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/40';
              return `
                <div class="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 class="text-sm font-extrabold text-white">${escCoord(dec.title)}</h4>
                      <p class="text-xs text-slate-300 mt-1">${escCoord(dec.summary)}</p>
                      <div class="text-[11px] text-slate-500 mt-1">Təklif edən: ${escCoord(dec.proposedBy || 'Koordinator')} | Tarix: ${escCoord(dec.createdAt || '')}</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full border text-[10px] font-extrabold ${statusCls}">${escCoord(statusLabel)} (${agreedCount}/${roster.length})</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                    ${roster.map(r => {
                      const rk = String(r.username || '').toLowerCase();
                      const v = votes[rk] || 'Gözləyir';
                      const vCls = v === 'Razıyam' ? 'border-emerald-500/40 text-emerald-300 bg-emerald-950/40' : (v === 'Dəyişiklik' ? 'border-amber-500/40 text-amber-300 bg-amber-950/40' : 'border-slate-700 text-slate-400 bg-slate-900');
                      return `<span class="px-2 py-0.5 rounded-lg border ${vCls}">${escCoord(r.fullName)}: <strong>${escCoord(v)}</strong></span>`;
                    }).join('')}
                  </div>
                  ${myUser ? `
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                      <button type="button" onclick="CoordinatorPortal.voteCouncilDecision('${escCoord(dec.id)}', 'Razıyam')" class="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold transition">Razıyam</button>
                      <button type="button" onclick="CoordinatorPortal.voteCouncilDecision('${escCoord(dec.id)}', 'Müzakirədə')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold transition">Müzakirədə</button>
                      <button type="button" onclick="CoordinatorPortal.voteCouncilDecision('${escCoord(dec.id)}', 'Dəyişiklik')" class="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-amber-200 text-[11px] font-bold transition">Dəyişiklik Təklif Edirəm</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    },

    submitCouncilProposal(e) {
      if (e) e.preventDefault();
      const coord = this.getActive();
      if (!coord) return;
      const title = (document.getElementById('councilPropTitle')?.value || '').trim();
      const summary = (document.getElementById('councilPropSummary')?.value || '').trim();
      if (!title || !summary) return;
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.councilDecisions = Array.isArray(data.councilDecisions) ? data.councilDecisions : [];
      const myUser = String(coord.username || '').toLowerCase();
      data.councilDecisions.unshift({
        id: 'dec-' + Date.now(),
        title,
        summary,
        proposedBy: coord.fullName,
        status: 'Müzakirə və Dəyərləndirmədə',
        createdAt: new Date().toISOString().slice(0, 10),
        votes: { [myUser]: 'Razıyam' },
        notes: []
      });
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      this.renderCouncilDecisions();
      if (typeof global.showToast === 'function') global.showToast('Yeni kollektiv qərar təklifi Koordinatorlar Şurasına əlavə olundu.', 'success');
    },

    voteCouncilDecision(decisionId, voteChoice) {
      const coord = this.getActive();
      if (!coord) return;
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const dec = (data.councilDecisions || []).find(d => d && d.id === decisionId);
      if (!dec) return;
      const myUser = String(coord.username || '').toLowerCase();
      dec.votes = dec.votes || {};
      dec.votes[myUser] = voteChoice;
      const roster = typeof global.getCoordinatorRoster === 'function' ? global.getCoordinatorRoster() : [];
      const allAgreed = roster.length > 0 && roster.every(r => dec.votes[String(r.username || '').toLowerCase()] === 'Razıyam');
      dec.status = allAgreed ? 'Təsdiqləndi (Kollektiv Konsensus)' : 'Müzakirə və Dəyərləndirmədə';
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      this.renderCouncilDecisions();
      if (typeof global.showToast === 'function') global.showToast(`Rəyiniz qeydə alındı: ${voteChoice}.`, 'success');
    },

    submitManualTraining(e) {
      if (e) e.preventDefault();
      const coord = this.getActive();
      if (!coord) {
        if (typeof global.showToast === 'function') global.showToast('Əvvəlcə Koordinator panelinə daxil olun.', 'warning');
        return;
      }

      const title = (document.getElementById('coordEventTitle')?.value || '').trim();
      const type = (document.getElementById('coordEventType')?.value || '').trim() || (coord.track === 'media' ? 'Media & Təlim Elanı' : 'Elmi Təlim & Seminar');
      const date = (document.getElementById('coordEventDate')?.value || '').trim();
      const time = (document.getElementById('coordEventTime')?.value || '').trim() || '19:00';
      const location = (document.getElementById('coordEventLocation')?.value || '').trim() || 'BioMeet Onlayn Studiya';
      const speaker = (document.getElementById('coordEventSpeaker')?.value || '').trim() || `${coord.fullName} (${coord.roleLabel})`;
      const desc = (document.getElementById('coordEventDesc')?.value || '').trim();
      const alsoScheduleBioMeet = Boolean(document.getElementById('coordEventCreateBioMeet')?.checked);
      const roomId = (document.getElementById('coordEventRoomId')?.value || 'general-lecture').trim();

      if (!title || !date) {
        if (typeof global.showToast === 'function') global.showToast('Təlimin adını və tarixini daxil edin.', 'warning');
        return;
      }

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.events = Array.isArray(data.events) ? data.events : [];

      const eventObj = {
        id: `ev-coord-${Date.now()}`,
        title,
        type,
        date,
        time,
        location,
        speaker,
        description: desc || `${coord.roleLabel} tərəfindən təşkil edilmiş rəsmi CMSS təlimi.`,
        status: 'upcoming',
        badge: coord.track === 'media' ? 'Media Koordinatoru • Təlim' : 'Elm Koordinatoru • Təlim',
        organizedBy: coord.fullName,
        organizedByRole: coord.roleLabel,
        organizedByTrack: coord.track,
        createdAt: new Date().toISOString()
      };

      data.events.unshift(eventObj);

      // Also publish to announcements feed for instant member visibility
      data.teacherAnnouncements = Array.isArray(data.teacherAnnouncements) ? data.teacherAnnouncements : [];
      const annObj = {
        id: `ann-coord-${Date.now()}`,
        title: `[${coord.roleLabel}] ${title}`,
        content: `${desc || 'Yeni təlim / dərs elan olundu.'} • Tarix: ${date} (${time}) • Məkan: ${location} • Spiker: ${speaker}`,
        author: coord.fullName,
        authorRole: coord.roleLabel,
        category: coord.track === 'media' ? 'Media & Tədbir' : 'Elmi Təlim',
        date: new Date().toISOString().slice(0, 10),
        createdAt: Date.now()
      };
      data.teacherAnnouncements.unshift(annObj);

      // Optionally also create a scheduled BioMeet session automatically!
      let newMeeting = null;
      if (alsoScheduleBioMeet && global.BioMeetEngine) {
        const rooms = Array.isArray(global.BIOMEET_ROOMS) ? global.BIOMEET_ROOMS : [];
        const room = rooms.find((r) => r.id === roomId) || rooms[0] || { id: 'general-lecture', name: 'Ümumi Elmi Mühazirə Zalı' };
        const freshSession = global.BioMeetEngine.links
          ? global.BioMeetEngine.links.mintFreshSession(room.id, `coordinator:${coord.username}`)
          : { sessionId: `cmss-${Date.now().toString(36)}` };
        newMeeting = {
          id: `meet_coord_${Date.now()}`,
          title,
          room: room.name,
          roomId: room.id,
          sessionId: freshSession.sessionId,
          meetingCode: freshSession.sessionId,
          hostName: speaker,
          hostRole: coord.roleLabel,
          hostOwnerKey: `coordinator:${String(coord.username || '').toLowerCase()}`,
          hostBadge: coord.track === 'media' ? 'Media Koordinatoru' : 'Elm Koordinatoru',
          hostBadgeColor: coord.track === 'media'
            ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
            : 'bg-teal-500/20 text-teal-300 border-teal-500/40',
          date,
          startTime: time,
          durationMinutes: 60,
          status: 'scheduled',
          attendeesCount: 1,
          maxAttendees: 100,
          agenda: desc || `${coord.roleLabel} tərəfindən planlaşdırılmış rəsmi CMSS təlimi.`,
          allowStudentMic: true,
          isRecorded: true,
          meetingType: type
        };
        data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
        data.meetings.unshift(newMeeting);
      }

      if (typeof global.saveClubData === 'function') {
        global.saveClubData(data);
      }

      if (typeof global.initEventsView === 'function') {
        global.initEventsView();
      }
      if (global.BioMeetEngine && typeof global.BioMeetEngine.renderMeetings === 'function') {
        global.BioMeetEngine.renderMeetings();
        global.BioMeetEngine.renderPortalMeetings('coordinator');
      }

      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-coord-ev-${Date.now()}`,
          action: 'COORDINATOR_EVENT_CREATED',
          event: eventObj,
          announcement: annObj,
          meeting: newMeeting,
          actorName: coord.fullName,
          actorRole: coord.roleLabel,
          timestamp: Date.now()
        });
      }

      const form = document.getElementById('coordManualTrainingForm');
      if (form) form.reset();

      this.renderManualTrainingsList();
      if (typeof global.showToast === 'function') {
        global.showToast(`"${title}" təlimi uğurla yaradıldı${alsoScheduleBioMeet ? ' və BioMeet cədvəlinə əlavə olundu' : ''}!`, 'success');
      }
    },

    deleteManualTraining(eventId) {
      const coord = this.getActive();
      if (!coord || !eventId) return;
      if (!confirm('Bu təlim elanını siyahıdan silmək istədiyinizə əminsiniz?')) return;
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.events = (data.events || []).filter((ev) => ev && ev.id !== eventId);
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      if (typeof global.initEventsView === 'function') global.initEventsView();
      this.renderManualTrainingsList();
      if (typeof global.showToast === 'function') global.showToast('Təlim qeydi silindi.', 'info');
    },

    renderManualTrainingsList() {
      const container = document.getElementById('coordManualTrainingsList');
      if (!container) return;
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const events = (data.events || []).filter((ev) => ev && ev.id);

      if (events.length === 0) {
        container.innerHTML = `
          <div class="p-6 text-center rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-xs text-slate-400">
            Hələ manual əlavə edilmiş təlim yoxdur. Yuxarıdakı formadan ilk təliminizi təşkil edə bilərsiniz.
          </div>
        `;
        return;
      }

      container.innerHTML = events.slice(0, 12).map((ev) => {
        const isCoordCreated = String(ev.id || '').startsWith('ev-coord-');
        return `
          <div class="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-teal-500/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/35">${escCoord(ev.type || 'Təlim')}</span>
                <span class="text-[11px] font-mono text-amber-300">${escCoord(ev.date || '')}${ev.time ? ' • ' + escCoord(ev.time) : ''}</span>
                ${ev.organizedBy ? `<span class="text-[10px] text-slate-400">Təşkilatçı: ${escCoord(ev.organizedBy)}</span>` : ''}
              </div>
              <h5 class="text-sm font-extrabold text-white truncate">${escCoord(ev.title)}</h5>
              <p class="text-[11px] text-slate-400 line-clamp-2">${escCoord(ev.description || '')}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-slate-300 font-semibold">${escCoord(ev.location || 'BioMeet')}</span>
              ${isCoordCreated ? `
                <button onclick="CoordinatorPortal.deleteManualTraining('${escCoord(ev.id)}')"
                  class="p-2 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-500/30 text-xs transition" title="Sil">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');
    },

    // =========================================================================
    // CMSS-2026/SK-08 OPERATIONS SUITE: KPI, 48H HANDOFF, JOURNAL CLUB & CRM
    // =========================================================================

    _defaultPartners() {
      return [
        {
          id: 'ptr-wcu',
          name: 'Qərbi Kaspi Universiteti (WCU)',
          category: 'Universitet',
          contact: 'Təbiət Elmləri Kafedrası / TGT',
          focus: 'İlk Təməl Universitet Tərəfdaşı • Auditoriya & Laboratoriya Dəstəyi',
          status: 'Aktiv Tərəfdaş',
          addedBy: 'CMSS Rəhbərliyi'
        },
        {
          id: 'ptr-imb',
          name: 'AR ETN Molekulyar Biologiya İnstitutu',
          category: 'Elmi-Tədqiqat İnstitutu',
          contact: 'Hesablama Struktur Biologiyası Lab (Prof. Q. Mürşüdov)',
          focus: 'Carbox & CarboxMol tədqiqatları, birgə elmi məqalə və mentorluq',
          status: 'Aktiv Tərəfdaş',
          addedBy: 'CMSS Rəhbərliyi'
        },
        {
          id: 'ptr-mrc-lmb',
          name: 'MRC Laboratory of Molecular Biology (Kembric, UK)',
          category: 'Beynəlxalq İnstitut',
          contact: 'Prof. Qərib Mürşüdov (Qrup Rəhbəri)',
          focus: 'Beynəlxalq qonaq mühazirələri və kristalloqrafiya metodologiyası',
          status: 'Aktiv Tərəfdaş',
          addedBy: 'CMSS Rəhbərliyi'
        },
        {
          id: 'ptr-cu-anschutz',
          name: 'University of Colorado Anschutz Medical Campus (ABŞ)',
          category: 'Beynəlxalq İnstitut',
          contact: 'Elbay Əliyev, MSc (Senior Data Scientist)',
          focus: 'Biotibbi data elmi, genomika seminarları və məqalə mentorluğu',
          status: 'Aktiv Tərəfdaş',
          addedBy: 'CMSS Rəhbərliyi'
        }
      ];
    },

    getPartnersList() {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const custom = Array.isArray(data.partnerPipeline) ? data.partnerPipeline : [];
      const merged = [...custom];
      this._defaultPartners().forEach((def) => {
        if (!merged.some((x) => x && x.id === def.id)) merged.push(def);
      });
      return merged;
    },

    getJournalClubList() {
      if (global.TwoTrackCurriculumEngine && typeof global.TwoTrackCurriculumEngine.getJournalClubSessions === 'function') {
        return global.TwoTrackCurriculumEngine.getJournalClubSessions();
      }
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      return Array.isArray(data.journalClubSessions) ? data.journalClubSessions : [];
    },

    renderSk08OpsSuite() {
      const root = document.getElementById('coordinatorSk08OpsSuite');
      if (!root) return;
      const coord = this.getActive();
      if (!coord) {
        root.innerHTML = '';
        return;
      }

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      const canon = (global.CMSS && global.CMSS.store && typeof global.CMSS.store.getCanonicalCollections === 'function')
        ? global.CMSS.store.getCanonicalCollections()
        : null;
      const members = canon ? canon.activeMembers : (data.members || []);
      const trekACount = members.filter((m) => m && m.track === 'trek_a').length;
      const trekBCount = members.filter((m) => m && m.track === 'trek_b').length;
      const tasks = Array.isArray(data.tasks) ? data.tasks : [];
      const totalSubs = tasks.reduce((acc, t) => acc + (Array.isArray(t && t.submissions) ? t.submissions.length : 0), 0);
      const handoffs = Array.isArray(data.coordinatorHandoffs) ? data.coordinatorHandoffs : [];
      const jcList = this.getJournalClubList();
      const partners = this.getPartnersList();
      const activePartnersCount = partners.filter((p) => p && p.status === 'Aktiv Tərəfdaş').length;

      root.innerHTML = `
        <!-- 1. SK-08 Live Monthly KPI Strip -->
        <div class="glass-panel p-5 sm:p-6 rounded-3xl border border-indigo-500/35 bg-gradient-to-br from-indigo-950/25 via-slate-950/90 to-slate-900/95 space-y-4 shadow-xl">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-widest text-indigo-300 flex items-center gap-1.5">
                <i class="fa-solid fa-gauge-high text-indigo-400"></i> CMSS-2026/SK-08 • Ölçülə Bilən Uğur Göstəriciləri (KPI)
              </span>
              <h3 class="text-base sm:text-xl font-extrabold text-white mt-0.5">Koordinatorlar İdarəetmə Paneli (Həftəiçi 1 Saat + Bazar 19:00)</h3>
            </div>
            <span class="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35 text-[11px] font-extrabold">
              <i class="fa-solid fa-clock mr-1"></i> Rəsmi Görüş: Hər Bazar 19:00
            </span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
            <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 font-bold block">İki-Trekli Yerləşdirmə</span>
              <div class="text-sm font-black text-white font-mono">
                <span class="text-emerald-400">A: ${trekACount}</span> / <span class="text-cyan-400">B: ${trekBCount}</span>
              </div>
              <span class="text-[10px] text-slate-500 block">Cəmi ${members.length} aktiv üzv</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 font-bold block">Tapşırıq Təhvili (≥75%)</span>
              <div class="text-sm font-black text-teal-300 font-mono">${totalSubs} həll / ${tasks.length} tapşırıq</div>
              <span class="text-[10px] text-slate-500 block">0–100 fərdi qiymətləndirmə</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 font-bold block">Journal Club (≥1/ay)</span>
              <div class="text-sm font-black text-purple-300 font-mono">${jcList.length} sessiya</div>
              <span class="text-[10px] text-slate-500 block">Trek A + Trek B təqdimatı</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 font-bold block">48s Elm -> Media Zənciri</span>
              <div class="text-sm font-black text-amber-300 font-mono">${handoffs.length} paket</div>
              <span class="text-[10px] text-slate-500 block">Afişa -> 24s/1s -> 48s Recap</span>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 font-bold block">Tərəfdaş &amp; Sənaye CRM</span>
              <div class="text-sm font-black text-emerald-300 font-mono">${partners.length} qurum</div>
              <span class="text-[10px] text-slate-500 block">${activePartnersCount} aktiv tərəfdaş</span>
            </div>
          </div>
        </div>

        <!-- 2. 48-Hour Elm -> Media Handoff Chain -->
        <div class="glass-panel p-5 sm:p-6 rounded-3xl border border-teal-500/35 space-y-5 shadow-xl">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-widest text-teal-400">SK-08 Prinsip #2 • Elm <-> Media Məlumat Zənciri</span>
              <h3 class="text-base sm:text-xl font-extrabold text-white mt-0.5">48-Saatlıq Dərs &amp; Tədbir Ötürmə Paketi</h3>
              <p class="text-xs text-slate-400 mt-0.5">Elmi Koordinator dərsdən ən azı 48 saat əvvəl təsdiqlənmiş mövzu, spiker titulu və materialları bura əlavə edir -> Media Koordinatoru afişa, 24s/1s xatırlatma və 48s recap mərhələlərini qeyd edir.</p>
            </div>
          </div>

          <form onsubmit="CoordinatorPortal.submitHandoffPacket(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <input id="hoTitle" type="text" required placeholder="Dərs / Tədbir mövzusu *"
              class="lg:col-span-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400" />
            <select id="hoTrack" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400">
              <option value="Ortaq">Ortaq Dərs</option>
              <option value="Trek A (Bio/Kimya)">Trek A (Bio/Kimya)</option>
              <option value="Trek B (İT/CS)">Trek B (İT/CS)</option>
              <option value="Molecular Docking (12h)">Molecular Docking</option>
              <option value="Journal Club">Journal Club</option>
            </select>
            <input id="hoSpeaker" type="text" required placeholder="Spiker &amp; Elmi Titul *"
              class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400" />
            <input id="hoDateTime" type="text" required placeholder="Tarix &amp; Saat (məs: 14.12 21:00) *"
              class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400" />
            <button type="submit"
              class="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-extrabold transition flex items-center justify-center gap-1.5">
              <i class="fa-solid fa-paper-plane"></i> Paketi Ötür
            </button>
          </form>

          <div class="space-y-2.5 text-xs">
            ${handoffs.length === 0 ? `
              <div class="p-4 rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-slate-400 text-center">
                Hələ 48-saatlıq ötürmə paketi yoxdur. Yuxarıdakı formadan ilk dərs məlumat paketini Media Koordinatoruna ötürün.
              </div>
            ` : handoffs.slice(0, 10).map((h) => `
              <div class="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/35">${escCoord(h.track || 'Ortaq')}</span>
                    <span class="text-[11px] font-mono text-amber-300">${escCoord(h.dateTime || '')}</span>
                    <span class="text-[10px] text-slate-400">Spiker: <strong class="text-slate-200">${escCoord(h.speaker || '')}</strong></span>
                  </div>
                  <div class="text-sm font-extrabold text-white">${escCoord(h.title || '')}</div>
                  <div class="text-[10px] text-slate-500">Ötürən: ${escCoord(h.createdBy || 'Koordinator')}</div>
                </div>
                <div class="flex items-center gap-2 flex-wrap shrink-0">
                  <button type="button" onclick="CoordinatorPortal.toggleHandoffStep('${escCoord(h.id)}', 'posterDone')"
                    class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${h.posterDone ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'}">
                    <i class="fa-solid ${h.posterDone ? 'fa-check-circle' : 'fa-circle'} mr-1"></i> Afişa &amp; Elan
                  </button>
                  <button type="button" onclick="CoordinatorPortal.toggleHandoffStep('${escCoord(h.id)}', 'reminderDone')"
                    class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${h.reminderDone ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'}">
                    <i class="fa-solid ${h.reminderDone ? 'fa-check-circle' : 'fa-circle'} mr-1"></i> 24s / 1s Xatırlatma
                  </button>
                  <button type="button" onclick="CoordinatorPortal.toggleHandoffStep('${escCoord(h.id)}', 'recapDone')"
                    class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${h.recapDone ? 'bg-purple-500/20 text-purple-200 border-purple-500/45' : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'}">
                    <i class="fa-solid ${h.recapDone ? 'fa-check-circle' : 'fa-circle'} mr-1"></i> 48s Recap
                  </button>
                  <button type="button" onclick="CoordinatorPortal.deleteHandoff('${escCoord(h.id)}')"
                    class="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 transition" title="Sil">
                    <i class="fa-solid fa-trash-can text-[11px]"></i>
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- 3. Monthly Journal Club + Institutional Partners & Industry CRM -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <!-- Left: Monthly Journal Club Manager -->
          <div class="lg:col-span-5 glass-panel p-5 sm:p-6 rounded-3xl border border-purple-500/35 space-y-4 shadow-xl">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-widest text-purple-300">Aylıq KPI • ≥1 Journal Club / Ay</span>
              <h3 class="text-base font-extrabold text-white mt-0.5">Journal Club Sessiyası Əlavə Et</h3>
              <p class="text-[11px] text-slate-400 mt-0.5">Əlavə edilən sessiyalar birbaşa saytın Sillabus -> Aylıq Journal Club bölməsində dərc olunur.</p>
            </div>
            <form onsubmit="CoordinatorPortal.submitJournalClub(event)" class="space-y-2.5 text-xs">
              <input id="jcTitle" type="text" required placeholder="Məqalə başlığı / Mövzu *"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-400" />
              <div class="grid grid-cols-2 gap-2">
                <input id="jcJournal" type="text" placeholder="Jurnal (Nature, JCIM...)"
                  class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-400" />
                <input id="jcDate" type="date" required
                  class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-400" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <input id="jcTrekA" type="text" placeholder="Trek A (Bioloji şərh)"
                  class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-400" />
                <input id="jcTrekB" type="text" placeholder="Trek B (Metod / Kod)"
                  class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-400" />
              </div>
              <input id="jcUrl" type="url" placeholder="Məqalə DOI / URL linki (istəyə bağlı)"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-400" />
              <button type="submit"
                class="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:from-purple-400 hover:to-fuchsia-400 text-white font-extrabold transition">
                <i class="fa-solid fa-book-open-reader mr-1.5"></i> Journal Club Əlavə Et
              </button>
            </form>
            <div class="space-y-2 max-h-60 overflow-y-auto pr-1 text-[11px]">
              ${jcList.map((s) => `
                <div class="p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-bold text-white truncate">${escCoord(s.title)}</div>
                    <div class="text-[10px] text-purple-300 font-mono">${escCoord(s.date)} • ${escCoord(s.journal || 'Jurnal')}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-purple-500/15 text-purple-200 border border-purple-500/30 text-[10px] font-bold shrink-0">${escCoord(s.status || 'Planlaşdırılıb')}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Right: Partners, LinkedIn Speakers & Industry CRM -->
          <div class="lg:col-span-7 glass-panel p-5 sm:p-6 rounded-3xl border border-amber-500/35 space-y-4 shadow-xl">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">SK-08 Tapşırıq #2 &amp; #3 • İnstitusional Miras</span>
                <h3 class="text-base font-extrabold text-white mt-0.5">İnstitut, Universitet, LinkedIn Alim &amp; Sənaye CRM</h3>
              </div>
              <button type="button" onclick="CoordinatorPortal.exportPartnersCsv()"
                class="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/40 text-[11px] font-bold transition">
                <i class="fa-solid fa-file-csv mr-1"></i> CSV İxrac (Bazar 19:00)
              </button>
            </div>

            <form onsubmit="CoordinatorPortal.submitPartnerEntry(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
              <input id="ptrName" type="text" required placeholder="Qurum / Alim / Şirkət adı *"
                class="lg:col-span-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400" />
              <select id="ptrCategory" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400">
                <option value="Universitet">Universitet</option>
                <option value="Elmi-Tədqiqat İnstitutu">Elmi-Tədqiqat İnstitutu</option>
                <option value="LinkedIn Müəllim / Alim">LinkedIn Müəllim / Alim</option>
                <option value="Biotexnologiya / Sənaye">Biotexnologiya / Sənaye</option>
                <option value="QHT / Elm Platforması">QHT / Elm Platforması</option>
              </select>
              <input id="ptrContact" type="text" placeholder="Əlaqə / LinkedIn URL"
                class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400" />
              <button type="submit"
                class="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-teal-500 hover:from-amber-400 hover:to-teal-400 text-slate-950 font-extrabold transition">
                + Əlavə Et
              </button>
              <input id="ptrFocus" type="text" placeholder="Əməkdaşlıq istiqaməti (məs: 2-trekli müəllim, hakaton sponsoru, staj...)"
                class="sm:col-span-2 lg:col-span-5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400" />
            </form>

            <div class="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
              ${partners.map((p) => `
                <div class="p-3 rounded-2xl bg-slate-950/85 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div class="min-w-0 space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] font-bold text-cyan-300">${escCoord(p.category || 'Tərəfdaş')}</span>
                      <strong class="text-white truncate">${escCoord(p.name)}</strong>
                    </div>
                    <div class="text-[11px] text-slate-300">${escCoord(p.focus || '')}</div>
                    <div class="text-[10px] text-slate-500">${escCoord(p.contact || '')}</div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <select onchange="CoordinatorPortal.updatePartnerStatus('${escCoord(p.id)}', this.value)"
                      class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-200 focus:outline-none">
                      ${['Araşdırılır', 'Əlaqə Qurulub', 'Müzakirə', 'Aktiv Tərəfdaş'].map((st) => `
                        <option value="${st}" ${p.status === st ? 'selected' : ''}>${st}</option>
                      `).join('')}
                    </select>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    },

    submitHandoffPacket(e) {
      if (e) e.preventDefault();
      const coord = this.getActive();
      if (!coord) return;
      const title = (document.getElementById('hoTitle')?.value || '').trim();
      const track = (document.getElementById('hoTrack')?.value || 'Ortaq').trim();
      const speaker = (document.getElementById('hoSpeaker')?.value || '').trim();
      const dateTime = (document.getElementById('hoDateTime')?.value || '').trim();
      if (!title || !speaker || !dateTime) return;

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.coordinatorHandoffs = Array.isArray(data.coordinatorHandoffs) ? data.coordinatorHandoffs : [];
      const item = {
        id: `ho-${Date.now()}`,
        title,
        track,
        speaker,
        dateTime,
        posterDone: false,
        reminderDone: false,
        recapDone: false,
        createdBy: `${coord.fullName} (${coord.roleLabel})`,
        createdAt: new Date().toISOString()
      };
      data.coordinatorHandoffs.unshift(item);
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-ho-${Date.now()}`,
          action: 'COORD_HANDOFF_UPDATED',
          handoff: item,
          actorName: coord.fullName,
          timestamp: Date.now()
        });
      }
      this.renderSk08OpsSuite();
      if (typeof global.showToast === 'function') global.showToast('48-saatlıq məlumat paketi Media Koordinatoruna ötürüldü!', 'success');
    },

    toggleHandoffStep(id, field) {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.coordinatorHandoffs = Array.isArray(data.coordinatorHandoffs) ? data.coordinatorHandoffs : [];
      const item = data.coordinatorHandoffs.find((x) => x && x.id === id);
      if (!item) return;
      item[field] = !item[field];
      item.updatedAt = new Date().toISOString();
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-ho-upd-${Date.now()}`,
          action: 'COORD_HANDOFF_UPDATED',
          handoff: item,
          timestamp: Date.now()
        });
      }
      this.renderSk08OpsSuite();
    },

    deleteHandoff(id) {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.coordinatorHandoffs = (data.coordinatorHandoffs || []).filter((x) => x && x.id !== id);
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      this.renderSk08OpsSuite();
    },

    submitJournalClub(e) {
      if (e) e.preventDefault();
      const coord = this.getActive();
      if (!coord) return;
      const title = (document.getElementById('jcTitle')?.value || '').trim();
      const journal = (document.getElementById('jcJournal')?.value || 'Bioinformatics / Nature').trim();
      const date = (document.getElementById('jcDate')?.value || '').trim();
      const trekAPresenter = (document.getElementById('jcTrekA')?.value || 'Trek A (Biologiya / Kimya)').trim();
      const trekBPresenter = (document.getElementById('jcTrekB')?.value || 'Trek B (İT / Hesablama)').trim();
      const paperUrl = (document.getElementById('jcUrl')?.value || '').trim();
      if (!title || !date) return;

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.journalClubSessions = Array.isArray(data.journalClubSessions) ? data.journalClubSessions : [];
      const session = {
        id: `jc-${Date.now()}`,
        month: date.slice(0, 7),
        date,
        time: '19:30',
        journal,
        title,
        paperUrl,
        trekAPresenter,
        trekBPresenter,
        status: 'Planlaşdırılıb',
        roomId: 'journal-club',
        createdBy: coord.fullName
      };
      data.journalClubSessions.unshift(session);
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-jc-${Date.now()}`,
          action: 'JOURNAL_CLUB_UPDATED',
          session,
          actorName: coord.fullName,
          timestamp: Date.now()
        });
      }
      this.renderSk08OpsSuite();
      if (global.TwoTrackCurriculumEngine && typeof global.TwoTrackCurriculumEngine.render === 'function') {
        global.TwoTrackCurriculumEngine.render();
      }
      if (typeof global.showToast === 'function') global.showToast('Aylıq Journal Club sessiyası təqvimə əlavə olundu!', 'success');
    },

    submitPartnerEntry(e) {
      if (e) e.preventDefault();
      const coord = this.getActive();
      if (!coord) return;
      const name = (document.getElementById('ptrName')?.value || '').trim();
      const category = (document.getElementById('ptrCategory')?.value || 'Universitet').trim();
      const contact = (document.getElementById('ptrContact')?.value || '').trim();
      const focus = (document.getElementById('ptrFocus')?.value || '').trim();
      if (!name) return;

      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.partnerPipeline = Array.isArray(data.partnerPipeline) ? data.partnerPipeline : [];
      const entry = {
        id: `ptr-${Date.now()}`,
        name,
        category,
        contact,
        focus: focus || 'Elmi əməkdaşlıq / seminar / müəllim cəlbi',
        status: 'Araşdırılır',
        addedBy: coord.fullName,
        createdAt: new Date().toISOString()
      };
      data.partnerPipeline.unshift(entry);
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-ptr-${Date.now()}`,
          action: 'PARTNER_CRM_UPDATED',
          partner: entry,
          actorName: coord.fullName,
          timestamp: Date.now()
        });
      }
      this.renderSk08OpsSuite();
      if (typeof global.showToast === 'function') global.showToast(`"${name}" tərəfdaş CRM siyahısına əlavə edildi!`, 'success');
    },

    updatePartnerStatus(partnerId, newStatus) {
      const data = typeof global.getClubData === 'function' ? global.getClubData() : {};
      data.partnerPipeline = Array.isArray(data.partnerPipeline) ? data.partnerPipeline : [];
      let item = data.partnerPipeline.find((p) => p && p.id === partnerId);
      if (!item) {
        const def = this._defaultPartners().find((p) => p.id === partnerId);
        if (!def) return;
        item = { ...def, status: newStatus };
        data.partnerPipeline.unshift(item);
      } else {
        item.status = newStatus;
      }
      item.updatedAt = new Date().toISOString();
      if (typeof global.saveClubData === 'function') global.saveClubData(data);
      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-ptr-st-${Date.now()}`,
          action: 'PARTNER_CRM_UPDATED',
          partner: item,
          timestamp: Date.now()
        });
      }
      this.renderSk08OpsSuite();
    },

    exportPartnersCsv() {
      const rows = this.getPartnersList();
      const escCsv = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
      const lines = [
        ['Qurum/Alim', 'Kateqoriya', 'Status', 'Əlaqə/LinkedIn', 'Əməkdaşlıq İstiqaməti', 'Əlavə Edən'].map(escCsv).join(','),
        ...rows.map((r) => [r.name, r.category, r.status, r.contact, r.focus, r.addedBy].map(escCsv).join(','))
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CMSS_Terefdas_CRM_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  global.CoordinatorPortal = CoordinatorPortal;
})(typeof window !== 'undefined' ? window : globalThis);
