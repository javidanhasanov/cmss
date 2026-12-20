/**
 * CarboxMol Scientific Society (CMSS) — BioMeet Studio Orchestrator (v4.2.0)
 * Coordinates 5 decoupled Senior-Architect OOP subsystems:
 *  - BioMeetAccessController   (strict RBAC: authenticated President, Teacher, Member only)
 *  - BioMeetSessionLinkManager (cryptographically rotating ephemeral room links & deep-link routing)
 *  - BioMeetMediaCompositor    (decoupled Camera/Mic + Screen Share + AudioContext Mixer + Zero-Freeze Canvas REC)
 *  - BioMeetRecordingVault     (strict recorder-owned private IndexedDB recording archive)
 *  - BioMeetWebRTCMesh         (W3C Perfect Negotiation + ICE batching + session-isolated signaling)
 */
(function (global) {
  'use strict';

  const BIOMEET_ROOMS = [
    {
      id: 'general-lecture',
      name: 'Ümumi Elmi Mühazirə Zalı',
      code: 'CMSS_General_Lecture',
      description: 'CarboxMol Scientific Society (CMSS)-in həftəlik elmi mühazirələri, açılış dərsləri və ümumi görüşləri.',
      badge: 'Əsas Zal',
      badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30'
    },
    {
      id: 'trek-a-bio',
      name: 'Trek A — Sahə Əsasları Zalı (Biologiya / Kimya)',
      code: 'CMSS_Trek_A_Bio',
      description: '2–6-cı həftə paralel təməl zalları: Biologiya, Kimya və sahə müəllimləri üçün Linux/Bash, Python və Biopython canlı praktikumu (100 nəfər).',
      badge: 'Trek A • Paralel',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
    },
    {
      id: 'trek-b-it',
      name: 'Trek B — Hesablama Əsasları Zalı (İT / CS)',
      code: 'CMSS_Trek_B_IT',
      description: '2–6-cı həftə paralel təməl zalları: İT/Kompüter Elmləri qrupu üçün Molekulyar Biologiya, Kimya/Keminformatika (RDKit) və Struktur Biologiyası (100 nəfər).',
      badge: 'Trek B • Paralel',
      badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/35'
    },
    {
      id: 'bioc-lab',
      name: 'Bioconductor & Kodlaşdırma Laboratoriyası',
      code: 'CMSS_Bioc_Lab',
      description: 'R, Python, Bash, NGS və AlphaFold üzrə praktiki kompüter laboratoriyası və canlı kod paylaşımı.',
      badge: 'Praktiki Kod',
      badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
    },
    {
      id: 'guest-seminars',
      name: 'Beynəlxalq Alimlər & Qonaq Seminarı',
      code: 'CMSS_Guest_Seminars',
      description: 'Dünya şöhrətli alimlər (Prof. Qərib Mürşüdov və s.) ilə onlayn elmi müzakirələr və ustad dərsləri.',
      badge: 'Xüsusi Zal',
      badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
    },
    {
      id: 'journal-club',
      name: 'Journal Club & Elmi Debat Otağı',
      code: 'CMSS_Journal_Club',
      description: 'Nature, Cell, Science jurnallarındakı ən son bioinformatika məqalələrinin müzakirəsi.',
      badge: 'Elmi Debat',
      badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30'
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

  class BioMeetOrchestrator {
    constructor() {
      const CMSS = global.CMSS || {};
      this.access = new CMSS.BioMeetAccessController();
      this.links = new CMSS.BioMeetSessionLinkManager(BIOMEET_ROOMS);
      this.media = new CMSS.BioMeetMediaCompositor();
      this.vault = new CMSS.BioMeetRecordingVault(this.access);
      this.mesh = new CMSS.BioMeetWebRTCMesh({
        getLocalProfile: () => this.getLocalProfile(),
        getOutgoingTracks: () => this.media.getOutgoingTracks(),
        getOutgoingStream: () => this.media.getOutgoingStream(),
        onPeersChanged: () => this.renderParticipantsGrid(),
        onRemoteStream: (peerId, stream, profile) => {
          this.media.attachRemotePeerAudio(peerId, stream);
          this.attachRemoteStreamToUI(peerId, stream, profile);
        },
        onRemotePeerRemoved: (peerId) => {
          this.media.detachRemotePeerAudio(peerId);
          const card = document.getElementById('participant_card_' + peerId);
          if (card) card.remove();
        },
        onRemoteStateUpdate: (peerId) => this.updateRemoteParticipantUI(peerId),
        onChatMessage: (msg) => this.appendChatMessage(msg),
        onReaction: (emoji) => this.showFloatingReaction(emoji),
        onMeetingTerminated: (payload) => this.handleMeetingTerminatedByHost({
          roomId: payload.roomId,
          hostName: payload.hostName || 'Rəhbərlik',
          hostRole: payload.hostRole || 'CMSS Rəhbərliyi',
          isLocalHost: false
        }),
        onSessionRotated: (payload) => this._handleRemoteSessionRotated(payload)
      });

      this.currentRoom = BIOMEET_ROOMS[0];
      this.activeMeeting = null;
      this.recordingsFilter = 'all';
      this.recordingsSearchQuery = '';
      this.chatMessages = [];
      this.isChatOpen = false;
      this.bannerDismissedMeetingId = null;
      this.originalDocTitle = '';
      this._liveHeartbeat = null;
      this._playerObjectUrl = null;
      this._initialized = false;
      this._eventsBound = false;
      this._pendingModalMode = 'direct';
      this._mountedBioMeetUrl = '';
      this._lastLiveBannerSig = '';
    }

    get peers() {
      return this.mesh.peers;
    }

    get localPeerId() {
      return this.mesh.localPeerId;
    }

    get isRecording() {
      return this.media.isRecording;
    }

    get isScreenSharing() {
      return this.media.isScreenSharing;
    }

    get isVideoMuted() {
      return this.media.isVideoMuted;
    }

    get isAudioMuted() {
      return this.media.isAudioMuted;
    }

    init() {
      this._initialized = true;
      this.applyDeepLinkFromHash(false);
      this.access.syncGateUI();
      this.renderRoomsList();
      this.links.syncSessionUI(this.currentRoom.id, this.access.getCurrentActor());
      this.renderMeetings();
      this.renderRecordingsArchive();
      this.renderPortalMeetings('member');
      this.renderPortalMeetings('teacher');
      this.renderPortalMeetings('coordinator');
      this.renderPortalMeetings('president');
      this.renderAllPortalMeetingRequests();
      this.bindEvents();
      this.checkAndSyncLiveMeetingState();
      this.startLiveSyncHeartbeat();
      this.updateLocalParticipantUI();
      this.syncBioMeetStageUI();
    }

    /** Called by app.js updateAuthUI() whenever a user logs in or logs out. */
    onAuthStateChanged() {
      const authorized = this.access.isAuthorized();
      this.access.syncGateUI();
      this.updateLocalParticipantUI();
      this.renderRecordingsArchive();
      this.renderMeetings();
      this.renderRoomsList();
      this.renderAllPortalMeetingRequests();
      this.syncBioMeetStageUI();

      if (!authorized) {
        this.media.stopAllMedia();
        this.closeEmbeddedBioMeet(true);
        this.updateRecordingUI(false);
        this.updateStatusPill(false);
      }
    }

    _connectActiveRoomSession() {
      if (!this.access.isAuthorized()) return;
      const roomId = this.currentRoom.id;
      this.links.getOrMintSession(roomId);
      this.access.syncActorPassport();
      this.syncBioMeetStageUI();
    }

    getBioMeetConfig() {
      return typeof this.links.getBioMeetConfig === 'function'
        ? this.links.getBioMeetConfig()
        : { appPath: 'biomeet_yeni_versiya.html', mode: 'embedded-iframe', maxParticipants: 100, sessionMinutesLimit: null };
    }

    getJitsiConfig() {
      return this.getBioMeetConfig();
    }

    getActiveBioMeetUrl(roomId = null, options = {}) {
      const targetRoomId = roomId || (this.currentRoom && this.currentRoom.id) || BIOMEET_ROOMS[0].id;
      if (typeof this.links.buildBioMeetAppUrl === 'function') {
        return this.links.buildBioMeetAppUrl(targetRoomId, options);
      }
      return this.links.buildJitsiRoomUrl(targetRoomId);
    }

    getActiveJitsiUrl(roomId = null) {
      return this.getActiveBioMeetUrl(roomId, { autoJoin: true, embedded: true });
    }

    syncBioMeetStageUI() {
      this.access.syncActorPassport();
      if (typeof document === 'undefined') return;
      const room = this.currentRoom || BIOMEET_ROOMS[0];
      const actor = this.access.getCurrentActor();
      const cfg = this.getBioMeetConfig();
      const liveInRoom = this.getMeetings().find((m) => m && m.roomId === room.id && m.status === 'live') || null;

      this.links.syncSessionUI(room.id, actor);

      const stageRoomTitle = document.getElementById('biomeetStageRoomTitle');
      const stageRoomDesc = document.getElementById('biomeetStageRoomDesc');
      const stageRoomBadge = document.getElementById('biomeetStageRoomBadge');
      const stageLivePill = document.getElementById('biomeetStageLiveStatusPill');
      const stageHostLine = document.getElementById('biomeetStageActiveHostInfo');
      const modeBadge = document.getElementById('biomeetEngineModePill');
      const btnRotateStage = document.getElementById('btnRotateRoomLinkStage');
      const btnEnd = document.getElementById('btnEndMeetingAction');
      const launchLabel = document.getElementById('biomeetLaunchBtnLabel');
      const unameSub = document.getElementById('localParticipantUsernameSub');

      if (stageRoomTitle) {
        stageRoomTitle.innerText = liveInRoom ? liveInRoom.title : room.name;
      }
      if (stageRoomDesc) {
        stageRoomDesc.innerText = liveInRoom
          ? `${room.name} • ${liveInRoom.agenda || room.description}`
          : room.description;
      }
      if (stageRoomBadge) {
        stageRoomBadge.innerText = room.badge;
        stageRoomBadge.className = `px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${room.badgeColor}`;
      }
      if (stageLivePill) {
        if (liveInRoom) {
          stageLivePill.className = 'px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/50 text-[11px] font-extrabold flex items-center gap-1.5';
          stageLivePill.innerHTML = '<span class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span> <span>CANLI DƏRS AKTİVDİR</span>';
        } else {
          stageLivePill.className = 'px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1.5';
          stageLivePill.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400"></span> <span>100 Nəfərlik Zal Hazırdır</span>';
        }
      }
      if (stageHostLine) {
        if (liveInRoom) {
          stageHostLine.classList.remove('hidden');
          stageHostLine.innerHTML = `<i class="fa-solid fa-chalkboard-user text-teal-400 mr-1.5"></i> Moderator: <strong class="text-white">${esc(liveInRoom.hostName || 'CMSS Rəhbərliyi')}</strong> (${esc(liveInRoom.hostRole || 'Moderator')})`;
        } else {
          stageHostLine.classList.add('hidden');
        }
      }
      if (modeBadge) {
        modeBadge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> <span>Daxili BioMeet Pro • AES-256 • Limitsiz • 100 Nəfər</span>';
      }
      if (launchLabel) {
        launchLabel.innerText = `BioMeet Pro Zalına Daxil Ol (Səhifə Daxilində • ${cfg.maxParticipants} Nəfər)`;
      }
      if (unameSub) {
        unameSub.innerText = actor.authenticated && actor.username ? `@${actor.username}` : '';
      }
      if (btnRotateStage) {
        btnRotateStage.classList.toggle('hidden', !this.access.canCreateClassDirectly());
      }
      if (btnEnd) {
        btnEnd.classList.toggle('hidden', !this.canEndMeetingForAll());
      }
      const recBar = document.getElementById('biomeetHostRecordingBar');
      if (recBar) {
        recBar.classList.toggle('hidden', !this.access.canRecordClass());
      }
    }

    syncJitsiStageUI() {
      return this.syncBioMeetStageUI();
    }

    openAndRecordFromPortal(type = 'video') {
      if (!this.access.canRecordClass()) {
        if (typeof global.showToast === 'function') {
          global.showToast('Dərsi yazmaq (REC) səlahiyyəti yalnız Sistem İdarəçisi, Sədrlər, Koordinatorlar və Müəllimlərə aiddir.', 'error');
        }
        return;
      }
      if (typeof global.navigateTo === 'function') global.navigateTo('biomeet');
      this.syncBioMeetStageUI();
      setTimeout(() => {
        const recBar = document.getElementById('biomeetHostRecordingBar');
        if (recBar) recBar.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      this.startRecording(type);
    }

    handleDirectBioMeetClick(event) {
      if (event) event.preventDefault();
      if (!this.access.requireAuth('100 nəfərlik canlı BioMeet Pro zalına qoşulmaq')) {
        return false;
      }
      this.access.syncActorPassport();
      const room = this.currentRoom || BIOMEET_ROOMS[0];
      const liveInRoom = this.getMeetings().find((m) => m && m.roomId === room.id && m.status === 'live') || null;
      if (liveInRoom && liveInRoom.sessionId) {
        this.links.adoptSession(room.id, liveInRoom.sessionId, 'direct-launch');
      } else if (this.access.canCreateClassDirectly()) {
        this.ensureLiveMeetingForRoom(room, 'Canlı Elmi Dərs & Təlim (BioMeet Pro)');
      }

      const targetUrl = this.getActiveBioMeetUrl(room.id, { autoJoin: true, embedded: true });
      this.syncBioMeetStageUI();
      this._mountEmbeddedBioMeetIframe(targetUrl, room.name);
      if (liveInRoom) this.broadcastLiveAttendeeJoin(liveInRoom.id);
      if (typeof global.showToast === 'function') {
        global.showToast(`"${room.name}" BioMeet Pro zalı səhifə daxilində açıldı (AES-256 • Limitsiz).`, 'success');
      }
      return false;
    }

    handleDirectJitsiClick(event) {
      return this.handleDirectBioMeetClick(event);
    }

    openBioMeetLobbyPreview() {
      if (!this.access.requireAuth('BioMeet Pro kamera və mikrofon önizləməsini açmaq')) return;
      this.access.syncActorPassport();
      const room = this.currentRoom || BIOMEET_ROOMS[0];
      const liveInRoom = this.getMeetings().find((m) => m && m.roomId === room.id && m.status === 'live') || null;
      if (liveInRoom && liveInRoom.sessionId) {
        this.links.adoptSession(room.id, liveInRoom.sessionId, 'lobby-preview');
      }
      const targetUrl = this.getActiveBioMeetUrl(room.id, { autoJoin: false, embedded: true });
      this.syncBioMeetStageUI();
      this._mountEmbeddedBioMeetIframe(targetUrl, `${room.name} — Lobby`);
      setTimeout(() => {
        const box = document.getElementById('biomeetEmbeddedIframeContainer');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }

    openBioMeetNewTab(roomId = null, autoJoin = true) {
      if (!this.access.requireAuth('BioMeet Pro zalını yeni pəncərədə açmaq')) return;
      this.access.syncActorPassport();
      const box = document.getElementById('biomeetEmbeddedIframeContainer');
      if (box && !box.classList.contains('hidden')) {
        this.closeEmbeddedBioMeet(true);
      }
      const room = (roomId && BIOMEET_ROOMS.find((r) => r.id === roomId)) || this.currentRoom || BIOMEET_ROOMS[0];
      this.currentRoom = room;
      const liveInRoom = this.getMeetings().find((m) => m && m.roomId === room.id && m.status === 'live') || null;
      if (liveInRoom && liveInRoom.sessionId) {
        this.links.adoptSession(room.id, liveInRoom.sessionId, 'new-tab-launch');
      } else if (this.access.canCreateClassDirectly()) {
        this.ensureLiveMeetingForRoom(room, 'Canlı Elmi Dərs & Təlim (BioMeet Pro)');
      }
      const targetUrl = this.getActiveBioMeetUrl(room.id, { autoJoin, embedded: false });
      this.syncBioMeetStageUI();
      const win = global.open(targetUrl, '_blank', 'noopener,noreferrer');
      if (!win && typeof global.showToast === 'function') {
        global.showToast('Yeni pəncərə brauzer tərəfindən məhdudlaşdırıldı — səhifə daxilində "BioMeet Pro Zalına Daxil Ol" düyməsindən istifadə edin.', 'info');
      } else if (typeof global.showToast === 'function') {
        global.showToast(`"${room.name}" yeni tam-ekran pəncərədə açıldı (AES-256 • Limitsiz).`, 'success');
      }
    }

    openLiveBioMeetRoom(roomId = null, meetingObj = null, options = {}) {
      if (!this.access.requireAuth('Canlı BioMeet Pro zalını açmaq')) return;
      this.access.syncActorPassport();
      const room = (roomId && BIOMEET_ROOMS.find((r) => r.id === roomId)) || this.currentRoom || BIOMEET_ROOMS[0];
      this.currentRoom = room;
      if (meetingObj && meetingObj.sessionId) {
        this.links.adoptSession(room.id, meetingObj.sessionId, 'open-live');
      } else if (this.access.canCreateClassDirectly()) {
        this.ensureLiveMeetingForRoom(room, 'Canlı Elmi Dərs & Təlim (BioMeet Pro)');
      }
      this.syncBioMeetStageUI();

      if (options && options.newTab === true) {
        this.openBioMeetNewTab(room.id, true);
        return;
      }

      const targetUrl = this.getActiveBioMeetUrl(room.id, { autoJoin: true, embedded: true });
      this._mountEmbeddedBioMeetIframe(targetUrl, (meetingObj && meetingObj.title) || room.name);
      setTimeout(() => {
        const box = document.getElementById('biomeetEmbeddedIframeContainer');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }

    openLiveJitsiRoom(roomId = null, meetingObj = null) {
      return this.openLiveBioMeetRoom(roomId, meetingObj);
    }

    _mountEmbeddedBioMeetIframe(url, roomName = 'BioMeet Pro') {
      const box = document.getElementById('biomeetEmbeddedIframeContainer');
      const frame = document.getElementById('biomeetEmbeddedJitsiFrame');
      const launchCard = document.getElementById('biomeetLaunchHeroCard');
      const label = document.getElementById('biomeetEmbeddedRoomLabel');
      const studio = document.getElementById('localStudioContainer');
      if (!box || !frame) {
        global.open(url, '_blank', 'noopener,noreferrer');
        return;
      }
      if (label) label.innerText = roomName || 'BioMeet Pro';
      if (!box.classList.contains('hidden') && this._mountedBioMeetUrl === url) {
        return;
      }
      if (!box.classList.contains('hidden') && frame.contentWindow && this._mountedBioMeetUrl && this._mountedBioMeetUrl !== url) {
        try {
          frame.contentWindow.postMessage({ type: 'CMSS_BIOMEET_FORCE_LEAVE' }, global.location.origin);
        } catch (e) {}
      }
      this._mountedBioMeetUrl = url;
      frame.src = url;
      box.classList.remove('hidden');
      if (launchCard) launchCard.classList.add('hidden');
      if (studio) studio.classList.add('biomeet-live-active');
    }

    _mountEmbeddedJitsiIframe(url) {
      return this._mountEmbeddedBioMeetIframe(url, (this.currentRoom && this.currentRoom.name) || 'BioMeet Pro');
    }

    closeEmbeddedBioMeet(notifyFrame = true) {
      const box = document.getElementById('biomeetEmbeddedIframeContainer');
      const frame = document.getElementById('biomeetEmbeddedJitsiFrame');
      const launchCard = document.getElementById('biomeetLaunchHeroCard');
      const studio = document.getElementById('localStudioContainer');
      this._mountedBioMeetUrl = '';
      if (studio) studio.classList.remove('biomeet-live-active');
      if (frame) {
        if (notifyFrame && frame.contentWindow) {
          try {
            frame.contentWindow.postMessage({ type: 'CMSS_BIOMEET_FORCE_LEAVE' }, global.location.origin);
          } catch (e) {}
          const f = frame;
          setTimeout(() => {
            try {
              if (box && box.classList.contains('hidden')) f.src = 'about:blank';
            } catch (e) {}
          }, 180);
        } else {
          frame.src = 'about:blank';
        }
      }
      if (box) box.classList.add('hidden');
      if (launchCard) launchCard.classList.remove('hidden');
    }

    closeEmbeddedJitsiIframe() {
      return this.closeEmbeddedBioMeet(true);
    }

    toggleEmbeddedFullscreen() {
      const box = document.getElementById('biomeetEmbeddedIframeContainer');
      if (!box) return;
      if (!document.fullscreenElement) {
        if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    copyDirectBioMeetLink() {
      if (!this.access.requireAuth('Canlı dərs linkini kopyalamaq')) return;
      const cleanUrl = this.links.buildInviteUrl(this.currentRoom.id);
      this._copyToClipboard(cleanUrl, '100 nəfərlik BioMeet Pro dəvət linki kopyalandı!');
    }

    copyDirectJitsiLink() {
      return this.copyDirectBioMeetLink();
    }

    /** Parse `#biomeet?room=...&session=...&meeting=...` and bind directly to that rotating session. */
    applyDeepLinkFromHash(notify = true) {
      const parsed = this.links.parseHashInvite();
      if (!parsed.isBioMeet) return;

      if (parsed.roomId) {
        const room = BIOMEET_ROOMS.find((r) => r.id === parsed.roomId);
        if (room) this.currentRoom = room;
      }

      if (parsed.sessionId) {
        this.links.adoptSession(this.currentRoom.id, parsed.sessionId, 'invite-link');
      }

      this.syncJitsiStageUI();

      if (notify && parsed.sessionId) {
        if (!this.access.isAuthorized()) {
          this.access.requireAuth('Dəvət linki ilə otağa qoşulmaq');
        } else {
          this._connectActiveRoomSession();
          if (typeof global.showToast === 'function') {
            global.showToast(`"${this.currentRoom.name}" canlı sessiyasına qoşuldunuz.`, 'success');
          }
        }
      }
    }

    // ==========================================
    // 1. OTAQ SEÇİMİ VƏ AVTOMATİK YENİLƏNƏN LİNKLƏR (ROTATING SESSION LINKS)
    // ==========================================

    renderRoomsList() {
      const container = document.getElementById('biomeetRoomsList');
      if (!container) return;

      const liveMeetings = this.getMeetings().filter((m) => m.status === 'live');

      container.innerHTML = BIOMEET_ROOMS.map((room) => {
        const isSelected = room.id === this.currentRoom.id;
        const liveMeetingInRoom = liveMeetings.find((m) => m.roomId === room.id);
        return `
          <button onclick="BioMeetEngine.selectRoom('${esc(room.id)}')" class="w-full text-left p-3.5 rounded-2xl border transition flex flex-col gap-1.5 ${isSelected ? 'bg-teal-950/60 border-teal-500/60 text-white shadow-lg' : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 text-slate-300'}">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-xs ${isSelected ? 'text-teal-300' : 'text-white'} flex items-center gap-1.5">
                ${liveMeetingInRoom ? '<span class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>' : ''}
                ${esc(room.name)}
              </span>
              <div class="flex items-center gap-1">
                ${liveMeetingInRoom ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40">CANLI</span>' : ''}
                <span class="px-2 py-0.5 rounded text-[10px] font-bold border ${room.badgeColor}">${esc(room.badge)}</span>
              </div>
            </div>
            <p class="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">${esc(room.description)}</p>
          </button>
        `;
      }).join('');

      const activeRoomTitle = document.getElementById('activeRoomTitle');
      if (activeRoomTitle) activeRoomTitle.innerText = this.currentRoom.name;
      this.syncJitsiStageUI();
    }

    selectRoom(roomId) {
      const room = BIOMEET_ROOMS.find((item) => item.id === roomId);
      if (!room) return;

      const isSame = this.currentRoom && this.currentRoom.id === roomId;
      if (!isSame) {
        this.mesh.disconnectSession(true);
      }

      this.currentRoom = room;
      // If there is a live meeting in this room with a sessionId, adopt its rotating session link
      const liveInRoom = this.getMeetings().find((m) => m.roomId === roomId && m.status === 'live');
      if (liveInRoom && liveInRoom.sessionId) {
        this.links.adoptSession(roomId, liveInRoom.sessionId, 'live-meeting');
      } else {
        this.links.getOrMintSession(roomId);
      }

      this.renderRoomsList();
      this.renderParticipantsGrid();
      this.renderChatMessagesForCurrentRoom();

      if (this.access.isAuthorized()) {
        this._connectActiveRoomSession();
      }
      if (!isSame && typeof global.showToast === 'function') {
        global.showToast(`"${room.name}" seçildi.`, 'info');
      }
    }

    /**
     * Mint a brand-new cryptographic room link & invalidate the old session link immediately.
     * Authorized for President, Teacher, and Member only.
     */
    rotateRoomLink(silent = false) {
      if (!this.access.requireAuth('Otaq linkini yeniləmək')) return null;

      const actor = this.access.getCurrentActor();
      const oldSession = this.links.getOrMintSession(this.currentRoom.id);
      const freshSession = this.links.mintFreshSession(this.currentRoom.id, actor.ownerKey);

      // Inform active participants on the old channel before migrating signaling to the fresh session
      if (oldSession && oldSession.sessionId !== freshSession.sessionId) {
        this.mesh.sendSignal('SESSION_ROTATED', {
          newSessionId: freshSession.sessionId,
          rotatedBy: actor.fullName
        });
      }

      // Update active meeting record if this room is currently live
      const liveMeeting = this.getMeetings().find((m) => m.roomId === this.currentRoom.id && m.status === 'live');
      if (liveMeeting) {
        liveMeeting.sessionId = freshSession.sessionId;
        liveMeeting.meetingCode = freshSession.sessionId;
        this._persistMeeting(liveMeeting);
        this.broadcastLiveMeetingStart(liveMeeting);
      }

      this.links.syncSessionUI(this.currentRoom.id);
      this._connectActiveRoomSession();

      if (!silent && typeof global.showToast === 'function') {
        global.showToast('Otaq üçün yeni təhlükəsiz link yaradıldı! Köhnə link artıq etibarsızdır.', 'success');
      }
      return freshSession;
    }

    _handleRemoteSessionRotated(payload) {
      if (!payload || !payload.newSessionId) return;
      this.links.adoptSession(this.currentRoom.id, payload.newSessionId, 'host-rotation');
      this.links.syncSessionUI(this.currentRoom.id);
      if (this.access.isAuthorized()) {
        this._connectActiveRoomSession();
      }
      if (typeof global.showToast === 'function') {
        global.showToast(`Otaq linki ${payload.rotatedBy || 'moderator'} tərəfindən yeniləndi.`, 'info');
      }
    }

    copyRoomLink() {
      if (!this.access.requireAuth('Otaq linkini paylaşmaq')) return;
      const url = this.links.buildInviteUrl(this.currentRoom.id, this.activeMeeting ? this.activeMeeting.id : null);
      this._copyToClipboard(url, 'Dinamik otaq dəvət linki kopyalandı!');
    }

    copyMeetingInvite(meetingId) {
      if (!this.access.requireAuth('Görüş dəvətini paylaşmaq')) return;
      const m = this.getMeetings().find((item) => item.id === meetingId);
      if (!m) return;
      const targetRoomId = m.roomId || this.currentRoom.id;
      if (m.sessionId) {
        this.links.adoptSession(targetRoomId, m.sessionId, 'meeting-invite');
      }
      const portalUrl = this.links.buildInviteUrl(targetRoomId, m.id);
      const text = `[CarboxMol Scientific Society (CMSS)] Canlı BioMeet Pro Dəvəti (100 Nəfərlik Zal):\n\nMövzu: ${m.title}\nZal: ${m.room}\nModerator: ${m.hostName}\nVaxt: ${m.date} (${m.startTime})\nCMSS Portal Linki: ${portalUrl}\nQeyd: Qoşulmaq üçün CMSS hesabınızla daxil olun (ad avtomatik təyin edilir).`;
      this._copyToClipboard(text, 'Görüşün yenilənmiş rəsmi dəvət linki kopyalandı!');
    }

    _copyToClipboard(text, successMsg) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(() => {
          if (typeof global.showToast === 'function') global.showToast(successMsg, 'success');
        }).catch(() => {
          if (typeof global.copyText === 'function') global.copyText(text, 'BioMeet Linki');
        });
      } else if (typeof global.copyText === 'function') {
        global.copyText(text, 'BioMeet Linki');
      }
    }

    // ==========================================
    // 2. ƏDALƏTLİ GÖRÜŞ VƏ CƏDVƏL SİSTEMİ
    // ==========================================

    getMeetings() {
      if (typeof global.getClubData === 'function') {
        const data = global.getClubData();
        return Array.isArray(data.meetings) ? data.meetings : [];
      }
      return [];
    }

    async _persistMeeting(meeting) {
      if (global.ClubDatabase && typeof global.ClubDatabase.saveMeeting === 'function') {
        await global.ClubDatabase.saveMeeting(meeting);
      } else if (typeof global.getClubData === 'function' && typeof global.saveClubData === 'function') {
        const data = global.getClubData();
        data.meetings = data.meetings || [];
        const idx = data.meetings.findIndex((m) => m.id === meeting.id);
        if (idx === -1) data.meetings.unshift(meeting);
        else data.meetings[idx] = Object.assign({}, data.meetings[idx], meeting);
        global.saveClubData(data);
      }
    }

    renderMeetings() {
      const liveContainer = document.getElementById('liveMeetingsContainer');
      const scheduledContainer = document.getElementById('scheduledMeetingsContainer');
      const liveCountBadge = document.getElementById('liveMeetingsCountBadge');
      const schedCountBadge = document.getElementById('schedMeetingsCountBadge');

      const meetings = this.getMeetings();
      const liveMeetings = meetings.filter((m) => m.status === 'live');
      const scheduledMeetings = meetings.filter((m) => m.status === 'scheduled');

      if (liveCountBadge) liveCountBadge.innerText = `${liveMeetings.length} Canlı`;
      if (schedCountBadge) schedCountBadge.innerText = `${scheduledMeetings.length} Planlaşdırılmış`;

      if (liveContainer) {
        if (liveMeetings.length === 0) {
          liveContainer.innerHTML = `
            <div class="col-span-full p-6 text-center bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2">
              <span class="w-3 h-3 rounded-full bg-slate-600 inline-block"></span>
              <p class="text-xs text-slate-400">Hazırda canlı görüş yoxdur. Müəllimlər, Elm/Media Koordinatorları və Sədr yeni dinamik linklə canlı dərs başlada bilər; tələbə üzvlər isə icazə tələbi göndərə bilər.</p>
            </div>
          `;
        } else {
          liveContainer.innerHTML = liveMeetings.map((m) => `
            <div class="glass-panel p-5 rounded-2xl border border-rose-500/40 bg-gradient-to-br from-slate-900 via-rose-950/20 to-slate-900 shadow-xl space-y-3.5 relative overflow-hidden">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/50 flex items-center gap-1.5 shadow-sm">
                  <span class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span> İNDİ CANLI
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-teal-300 border border-slate-700">${esc(m.room)}</span>
              </div>
              <div class="space-y-1">
                <h4 class="text-sm font-bold text-white line-clamp-2">${esc(m.title)}</h4>
                <p class="text-xs text-slate-300 flex items-center gap-1.5">
                  <i class="fa-solid fa-chalkboard-user text-teal-400"></i> Moderator: <strong>${esc(m.hostName)}</strong>
                  <span class="px-1.5 py-0.2 rounded text-[10px] border ${m.hostBadgeColor || 'bg-slate-800 text-slate-300 border-slate-700'}">${esc(m.hostRole || 'CMSS')}</span>
                </p>
              </div>
              <p class="text-[11px] text-slate-400 line-clamp-2 leading-relaxed bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/60">${esc(m.agenda || 'Canlı elmi müzakirə və laboratoriya dərsi.')}</p>
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                <span class="text-slate-400 flex items-center gap-1 text-[11px]">
                  <i class="fa-solid fa-users text-teal-400"></i> <strong>${m.attendeesCount || 1}</strong> / ${m.maxAttendees || 50} nəfər
                </span>
                <div class="flex items-center gap-2">
                  <button onclick="BioMeetEngine.joinMeeting('${esc(m.id)}')" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow-md transition">
                    <i class="fa-solid fa-door-open"></i> <span>Dərsə Qoşul</span>
                  </button>
                  <button onclick="BioMeetEngine.copyMeetingInvite('${esc(m.id)}')" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition" title="Dinamik Dəvət Linkini Kopyala">
                    <i class="fa-regular fa-copy"></i>
                  </button>
                </div>
              </div>
            </div>
          `).join('');
        }
      }

      if (scheduledContainer) {
        if (scheduledMeetings.length === 0) {
          scheduledContainer.innerHTML = `
            <div class="col-span-full p-6 text-center bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2">
              <i class="fa-regular fa-calendar-xmark text-slate-500 text-2xl"></i>
              <p class="text-xs text-slate-400">Planlaşdırılmış görüş yoxdur. "Görüş Rezervasiya Et" düyməsindən yeni sessiya planlaşdıra bilərsiniz.</p>
            </div>
          `;
        } else {
          scheduledContainer.innerHTML = scheduledMeetings.map((m) => `
            <div class="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition bg-slate-900/60 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 flex items-center gap-1">
                  <i class="fa-regular fa-calendar"></i> ${esc(m.date)} • ${esc(m.startTime)}
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700 truncate max-w-[140px]">${esc(m.room)}</span>
              </div>
              <div class="space-y-1">
                <h4 class="text-sm font-bold text-white line-clamp-2">${esc(m.title)}</h4>
                <p class="text-xs text-slate-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-user text-indigo-400"></i> ${esc(m.hostName)}
                  <span class="px-1.5 py-0.2 rounded text-[10px] border ${m.hostBadgeColor || 'bg-slate-800 text-slate-300 border-slate-700'}">${esc(m.hostRole || 'CMSS Üzvü')}</span>
                </p>
              </div>
              <p class="text-[11px] text-slate-400 line-clamp-2 leading-relaxed bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/60">${esc(m.agenda || 'Mövzu üzrə seminar və sual-cavab.')}</p>
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                <span class="text-slate-400 text-[11px] flex items-center gap-1 font-mono">
                  <i class="fa-regular fa-clock text-amber-400"></i> ${m.durationMinutes || 45} dəqiqə
                </span>
                <div class="flex items-center gap-2">
                  <button onclick="BioMeetEngine.startScheduledMeeting('${esc(m.id)}')" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 font-bold text-xs flex items-center gap-1 border border-teal-500/30 transition">
                    <i class="fa-solid fa-play text-[10px]"></i> <span>İndi Başlat</span>
                  </button>
                  <button onclick="BioMeetEngine.copyMeetingInvite('${esc(m.id)}')" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition" title="Dəvət Linkini Kopyala">
                    <i class="fa-regular fa-copy"></i>
                  </button>
                </div>
              </div>
            </div>
          `).join('');
        }
      }
    }

    // ==========================================
    // 2B. TƏLƏBƏ DƏRS YARATMA İCAZƏ SİSTEMİ (APPROVAL WORKFLOW)
    // ==========================================

    getMeetingRequests() {
      if (typeof global.getClubData === 'function') {
        const data = global.getClubData();
        return Array.isArray(data.meetingRequests) ? data.meetingRequests : [];
      }
      return [];
    }

    _saveMeetingRequests(requests) {
      if (typeof global.getClubData === 'function' && typeof global.saveClubData === 'function') {
        const data = global.getClubData();
        data.meetingRequests = Array.isArray(requests) ? requests : [];
        global.saveClubData(data);
      }
    }

    renderAllPortalMeetingRequests() {
      this.renderMeetingRequestsForPortal('presidentPortalMeetingRequestsContainer', 'president');
      this.renderMeetingRequestsForPortal('teacherPortalMeetingRequestsContainer', 'teacher');
      this.renderMeetingRequestsForPortal('coordinatorMeetingRequestsContainer', 'coordinator');
      this.renderMeetingRequestsForPortal('memberPortalMeetingRequestsContainer', 'member');
    }

    renderMeetingRequestsForPortal(containerId, portalRole) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const allReqs = this.getMeetingRequests();
      const actor = this.access.getCurrentActor();

      if (portalRole === 'member') {
        const myReqs = allReqs.filter((r) => r && (r.requesterOwnerKey === actor.ownerKey || (actor.username && r.requesterUsername === actor.username)));
        if (myReqs.length === 0) {
          container.innerHTML = `
            <div class="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-400">
              <i class="fa-solid fa-circle-info text-teal-400 mr-1.5"></i>
              Öz təşəbbüsünüzlə yeni BioMeet dərsi və ya qrup müzakirəsi açmaq üçün <strong>"Dərs Yaratmaq Üçün İcazə İstə"</strong> düyməsinə basın. Tələbiniz Sədr, Müəllim və ya Koordinatorlar tərəfindən təsdiqləndikdə burada açılış düyməsi aktiv olacaq.
            </div>
          `;
          return;
        }
        container.innerHTML = myReqs.slice(0, 8).map((r) => {
          const isApproved = r.status === 'approved';
          const isRejected = r.status === 'rejected';
          const badge = isApproved
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">İcazə Verildi</span>'
            : (isRejected
              ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40">Rədd Edildi</span>'
              : '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">Təsdiq Gözləyir</span>');
          return `
            <div class="p-4 rounded-2xl bg-slate-950/80 border ${isApproved ? 'border-emerald-500/40' : 'border-slate-800'} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  ${badge}
                  <span class="text-[10px] font-mono text-slate-400">${esc(r.date || '')} • ${esc(r.startTime || '')}</span>
                  <span class="text-[10px] text-teal-300 font-semibold">${esc(r.room || '')}</span>
                </div>
                <h5 class="text-xs sm:text-sm font-bold text-white truncate">${esc(r.title)}</h5>
                ${r.decidedBy ? `<p class="text-[10px] text-slate-400">Qərar verən: ${esc(r.decidedBy)}</p>` : ''}
              </div>
              ${isApproved && r.meetingId ? `
                <button onclick="BioMeetEngine.startScheduledMeeting('${esc(r.meetingId)}')"
                  class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs shrink-0 flex items-center gap-1.5 shadow-md transition">
                  <i class="fa-solid fa-play"></i> <span>Təsdiqlənmiş Dərsi Başlat</span>
                </button>
              ` : ''}
            </div>
          `;
        }).join('');
        return;
      }

      // Approver view (President, Teacher, Coordinator)
      const pending = allReqs.filter((r) => r && r.status === 'pending');
      const recentDecided = allReqs.filter((r) => r && r.status !== 'pending').slice(0, 4);
      const list = [...pending, ...recentDecided];

      const badgeEl = document.getElementById('coordMetricPendingReqs');
      if (badgeEl) badgeEl.innerText = String(pending.length);

      if (list.length === 0) {
        container.innerHTML = `
          <div class="p-5 text-center rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-xs text-slate-400">
            Hazırda tələbələrdən gözləyən BioMeet dərs açma icazə müraciəti yoxdur.
          </div>
        `;
        return;
      }

      container.innerHTML = list.map((r) => {
        const isPending = r.status === 'pending';
        const statusPill = isPending
          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">İcazə Gözləyir</span>'
          : (r.status === 'approved'
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">Təsdiqləndi</span>'
            : '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40">Rədd Edildi</span>');
        return `
          <div class="p-4 rounded-2xl bg-slate-950/85 border ${isPending ? 'border-amber-500/45' : 'border-slate-800'} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                ${statusPill}
                <strong class="text-xs text-white">${esc(r.requesterName || 'CMSS Üzvü')}</strong>
                <span class="text-[10px] font-mono text-cyan-300">@${esc(r.requesterUsername || 'uzv')}</span>
                <span class="text-[10px] font-mono text-slate-400">${esc(r.date || '')} • ${esc(r.startTime || '')}</span>
              </div>
              <h5 class="text-sm font-bold text-white">${esc(r.title)}</h5>
              <p class="text-[11px] text-slate-400">${esc(r.room || '')} • ${esc(r.agenda || 'Tələbə təşəbbüsü ilə dərs / müzakirə.')}</p>
              ${r.decidedBy ? `<p class="text-[10px] text-slate-500">Qərar: ${esc(r.decidedBy)}</p>` : ''}
            </div>
            ${isPending ? `
              <div class="flex items-center gap-2 shrink-0">
                <button onclick="BioMeetEngine.approveMeetingRequest('${esc(r.id)}')"
                  class="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow transition">
                  <i class="fa-solid fa-check"></i> <span>İcazə Ver</span>
                </button>
                <button onclick="BioMeetEngine.rejectMeetingRequest('${esc(r.id)}')"
                  class="px-3 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-500/40 font-bold text-xs flex items-center gap-1.5 transition">
                  <i class="fa-solid fa-xmark"></i> <span>Rədd Et</span>
                </button>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    }

    async approveMeetingRequest(reqId) {
      if (!this.access.canCreateClassDirectly()) {
        if (typeof global.showToast === 'function') global.showToast('İcazə vermək hüququ yalnız Sədr, Müəllim və Koordinatorlara aiddir.', 'error');
        return;
      }
      const actor = this.access.getCurrentActor();
      const requests = this.getMeetingRequests();
      const req = requests.find((r) => r && r.id === reqId);
      if (!req) return;

      const selectedRoom = BIOMEET_ROOMS.find((r) => r.id === req.roomId) || BIOMEET_ROOMS[0];
      const activeSession = this.links.getOrMintSession(selectedRoom.id);
      const approvedMeeting = {
        id: `meet_req_${Date.now()}`,
        title: req.title,
        room: selectedRoom.name,
        roomId: selectedRoom.id,
        sessionId: activeSession.sessionId,
        meetingCode: activeSession.sessionId,
        hostName: req.requesterName || 'CMSS Üzvü',
        hostRole: 'Təsdiqlənmiş Üzv Moderator',
        hostOwnerKey: req.requesterOwnerKey || '',
        hostBadge: 'Təsdiqli Üzv',
        hostBadgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
        approvedBy: `${actor.fullName} (${actor.roleLabel})`,
        date: req.date || new Date().toISOString().slice(0, 10),
        startTime: req.startTime || '19:00',
        durationMinutes: parseInt(req.durationMinutes, 10) || 45,
        status: 'scheduled',
        attendeesCount: 1,
        maxAttendees: 50,
        agenda: req.agenda || 'Təsdiqlənmiş tələbə seminarı.',
        allowStudentMic: true,
        isRecorded: true,
        meetingType: req.meetingType || 'Tələbə Elmi Debatı (Journal Club)'
      };

      req.status = 'approved';
      req.decidedBy = `${actor.fullName} (${actor.roleLabel})`;
      req.decidedAt = new Date().toISOString();
      req.meetingId = approvedMeeting.id;

      this._saveMeetingRequests(requests);
      await this._persistMeeting(approvedMeeting);

      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-mreq-ok-${Date.now()}`,
          action: 'MEETING_PERMISSION_DECIDED',
          requestId: req.id,
          status: 'approved',
          decidedBy: req.decidedBy,
          decidedAt: req.decidedAt,
          meetingId: approvedMeeting.id,
          meeting: approvedMeeting,
          timestamp: Date.now()
        });
      }

      this.renderMeetings();
      this.renderAllPortalMeetingRequests();
      if (typeof global.showToast === 'function') {
        global.showToast(`${req.requesterName} üçün "${req.title}" dərs icazəsi təsdiqləndi!`, 'success');
      }
    }

    rejectMeetingRequest(reqId) {
      if (!this.access.canCreateClassDirectly()) {
        if (typeof global.showToast === 'function') global.showToast('Bu əməliyyat yalnız Sədr, Müəllim və Koordinatorlar üçündür.', 'error');
        return;
      }
      const actor = this.access.getCurrentActor();
      const requests = this.getMeetingRequests();
      const req = requests.find((r) => r && r.id === reqId);
      if (!req) return;

      req.status = 'rejected';
      req.decidedBy = `${actor.fullName} (${actor.roleLabel})`;
      req.decidedAt = new Date().toISOString();
      this._saveMeetingRequests(requests);

      if (typeof global.publishCloudSyncEvent === 'function') {
        global.publishCloudSyncEvent({
          eventId: `evt-mreq-rej-${Date.now()}`,
          action: 'MEETING_PERMISSION_DECIDED',
          requestId: req.id,
          status: 'rejected',
          decidedBy: req.decidedBy,
          decidedAt: req.decidedAt,
          timestamp: Date.now()
        });
      }

      this.renderAllPortalMeetingRequests();
      if (typeof global.showToast === 'function') {
        global.showToast(`"${req.title}" icazə tələbi rədd edildi.`, 'info');
      }
    }

    openScheduleModal(isInstant = false) {
      if (!this.access.requireAuth('Yeni görüş başlatmaq / rezervasiya etmək')) return;

      const modal = document.getElementById('scheduleMeetingModal');
      if (!modal) return;
      const actor = this.access.getCurrentActor();
      const canDirect = this.access.canCreateClassDirectly();
      this._pendingModalMode = canDirect ? 'direct' : 'request';

      const titleEl = document.getElementById('schedModalTitle');
      const modeToggleBox = document.getElementById('schedLiveNowToggleWrap');
      const permNotice = document.getElementById('schedPermissionNotice');
      const submitBtn = document.getElementById('schedSubmitBtn');
      const isInstantRadio = document.getElementById('schedIsLiveNow');
      const isLaterRadio = document.getElementById('schedIsLater');
      const dateTimeGroup = document.getElementById('schedDateTimeGroup');
      const hostNameInput = document.getElementById('schedHostName');
      const hostRoleSelect = document.getElementById('schedHostRole');

      if (!canDirect) {
        if (titleEl) titleEl.innerText = 'Dərs Yaratmaq Üçün İcazə Tələbi Göndər';
        if (modeToggleBox) modeToggleBox.classList.add('hidden');
        if (permNotice) permNotice.classList.remove('hidden');
        if (submitBtn) submitBtn.innerText = 'İcazə Tələbini Göndər';
        if (isInstantRadio) isInstantRadio.checked = false;
        if (isLaterRadio) isLaterRadio.checked = true;
        if (dateTimeGroup) dateTimeGroup.classList.remove('hidden');
      } else {
        if (titleEl) {
          titleEl.innerText = isInstant ? 'İndi Canlı Dərs / Təlim Başlat (Yeni Dinamik Link)' : 'Yeni Dərs və ya Təlim Rezervasiya Et';
        }
        if (modeToggleBox) modeToggleBox.classList.remove('hidden');
        if (permNotice) permNotice.classList.add('hidden');
        if (submitBtn) submitBtn.innerText = isInstant ? 'İndi Canlı Başlat' : 'Təsdiq Et və Yadda Saxla';
        if (isInstantRadio && isLaterRadio) {
          isInstantRadio.checked = isInstant;
          isLaterRadio.checked = !isInstant;
          if (dateTimeGroup) dateTimeGroup.classList.toggle('hidden', isInstant);
        }
      }

      const roomSelect = document.getElementById('schedRoomId');
      if (roomSelect && this.currentRoom && this.currentRoom.id) {
        roomSelect.value = this.currentRoom.id;
      }

      if (hostNameInput) {
        hostNameInput.value = actor.fullName;
        hostNameInput.readOnly = true;
      }
      if (hostRoleSelect) {
        const targetRole = String(actor.roleLabel || 'CMSS Üzvü').trim();
        let hasOpt = false;
        for (let i = 0; i < hostRoleSelect.options.length; i++) {
          if (hostRoleSelect.options[i].value === targetRole) {
            hasOpt = true;
            break;
          }
        }
        if (!hasOpt) {
          const opt = document.createElement('option');
          opt.value = targetRole;
          opt.textContent = targetRole;
          hostRoleSelect.appendChild(opt);
        }
        hostRoleSelect.value = targetRole;
        hostRoleSelect.disabled = true;
      }

      const now = new Date();
      const dateInput = document.getElementById('schedDate');
      const timeInput = document.getElementById('schedTime');
      if (dateInput) dateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      if (timeInput) timeInput.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      modal.classList.remove('hidden');
      const schedTitleInput = document.getElementById('schedTitle');
      if (schedTitleInput) {
        setTimeout(() => {
          try { schedTitleInput.focus(); } catch (e) {}
        }, 40);
      }
    }

    closeScheduleModal() {
      const modal = document.getElementById('scheduleMeetingModal');
      if (modal) modal.classList.add('hidden');
    }

    toggleScheduleTime(isLiveNow) {
      const dateTimeGroup = document.getElementById('schedDateTimeGroup');
      if (dateTimeGroup) dateTimeGroup.classList.toggle('hidden', isLiveNow);
    }

    async submitMeeting(e) {
      if (e) e.preventDefault();
      if (!this.access.requireAuth('Görüş yaratmaq')) return;

      const actor = this.access.getCurrentActor();
      const canDirect = this.access.canCreateClassDirectly();
      const title = document.getElementById('schedTitle')?.value.trim();
      const roomId = document.getElementById('schedRoomId')?.value;
      const meetingType = document.getElementById('schedMeetingType')?.value;
      const hostName = actor.fullName;
      const hostRole = actor.roleLabel;
      const isLiveNow = canDirect && Boolean(document.getElementById('schedIsLiveNow')?.checked);
      const date = document.getElementById('schedDate')?.value;
      const time = document.getElementById('schedTime')?.value;
      const duration = document.getElementById('schedDuration')?.value || '45';
      const maxAttendees = document.getElementById('schedMaxAttendees')?.value || '50';
      const agenda = document.getElementById('schedAgenda')?.value.trim();

      if (!title) {
        if (typeof global.showToast === 'function') global.showToast('Zəhmət olmasa görüşün mövzusunu daxil edin.', 'warning');
        return;
      }

      const selectedRoom = BIOMEET_ROOMS.find((r) => r.id === roomId) || this.currentRoom;

      // Adi Üzv (Member): birbaşa dərs aça bilməz — Sədr/Müəllim/Koordinator təsdiqinə icazə tələbi göndərir!
      if (!canDirect) {
        const reqObj = {
          id: `mreq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          roomId: selectedRoom.id,
          room: selectedRoom.name,
          meetingType: meetingType || 'Tələbə Elmi Debatı (Journal Club)',
          date: date || new Date().toISOString().slice(0, 10),
          startTime: time || '19:00',
          durationMinutes: parseInt(duration, 10) || 45,
          agenda: agenda || 'Tələbə təşəbbüsü ilə elmi müzakirə / təlim.',
          requesterName: actor.fullName,
          requesterUsername: actor.username,
          requesterOwnerKey: actor.ownerKey,
          status: 'pending',
          createdAt: new Date().toISOString()
        };
        const list = this.getMeetingRequests();
        list.unshift(reqObj);
        this._saveMeetingRequests(list);

        if (typeof global.publishCloudSyncEvent === 'function') {
          global.publishCloudSyncEvent({
            eventId: `evt-mreq-${Date.now()}`,
            action: 'MEETING_PERMISSION_REQUESTED',
            request: reqObj,
            timestamp: Date.now()
          });
        }

        this.closeScheduleModal();
        this.renderAllPortalMeetingRequests();
        if (typeof global.showToast === 'function') {
          global.showToast(`"${title}" üçün dərs açma icazəsi göndərildi! Sədr, Müəllim və ya Koordinator təsdiq etdikdən sonra dərsi başlada bilərsiniz.`, 'success');
        }
        return;
      }

      if (isLiveNow) {
        const activeInRoom = this.getMeetings().find((m) => m.roomId === selectedRoom.id && m.status === 'live');
        if (activeInRoom) {
          const isStale = Boolean(activeInRoom.createdAtMs && (Date.now() - activeInRoom.createdAtMs > 4 * 3600 * 1000));
          const canReplace =
            Boolean(activeInRoom.isAutoPlaceholder) ||
            (activeInRoom.hostOwnerKey && activeInRoom.hostOwnerKey === actor.ownerKey) ||
            actor.role === 'president' ||
            isStale;
          if (canReplace) {
            activeInRoom.status = 'completed';
            activeInRoom.endedAt = new Date().toISOString();
            await this._persistMeeting(activeInRoom);
          } else {
            if (typeof global.showToast === 'function') {
              global.showToast(`"${selectedRoom.name}" zalında hazırda "${activeInRoom.title}" dərsi gedir. Başqa otaq seçin.`, 'error');
            }
            return;
          }
        }
      }

      // Use deterministic canonical session code unless explicitly rotated by a moderator
      const activeSession = this.links.getOrMintSession(selectedRoom.id);

      const newMeeting = {
        id: `meet_${Date.now()}`,
        title,
        room: selectedRoom.name,
        roomId: selectedRoom.id,
        sessionId: activeSession.sessionId,
        meetingCode: activeSession.sessionId,
        hostName,
        hostRole,
        hostOwnerKey: actor.ownerKey,
        hostBadge: actor.roleBadge,
        hostBadgeColor: actor.badgeColor,
        date: isLiveNow ? 'İndi Canlı' : date,
        startTime: isLiveNow ? 'Hazırda' : time,
        durationMinutes: parseInt(duration, 10) || 45,
        status: isLiveNow ? 'live' : 'scheduled',
        attendeesCount: 1,
        maxAttendees: parseInt(maxAttendees, 10) || 50,
        agenda: agenda || 'CarboxMol Scientific Society (CMSS) elmi tədris sessiyası.',
        allowStudentMic: true,
        isRecorded: true,
        meetingType: meetingType || 'Ümumi Mühazirə',
        createdAtMs: Date.now(),
        isAutoPlaceholder: false
      };

      await this._persistMeeting(newMeeting);
      this.closeScheduleModal();
      this.renderMeetings();
      this.renderRoomsList();
      this.renderPortalMeetings('member');
      this.renderPortalMeetings('teacher');
      this.renderPortalMeetings('coordinator');
      this.renderPortalMeetings('president');

      if (isLiveNow) {
        this.currentRoom = selectedRoom;
        this.links.adoptSession(selectedRoom.id, activeSession.sessionId, 'new-meeting');
        this.activeMeeting = newMeeting;
        this.broadcastLiveMeetingStart(newMeeting);
        if (typeof global.navigateTo === 'function') global.navigateTo('biomeet');
        this.openLiveBioMeetRoom(selectedRoom.id, newMeeting);
        if (typeof global.showToast === 'function') {
          global.showToast(`"${title}" canlı dərsi başladı!`, 'success');
        }
      } else {
        this._broadcastCrossClientEvent('MEETING_SCHEDULED', {
          type: 'MEETING_SCHEDULED',
          action: 'MEETING_SCHEDULED',
          meeting: newMeeting,
          timestamp: Date.now()
        });
        if (typeof global.showToast === 'function') {
          global.showToast('Görüş cədvələ əlavə edildi!', 'success');
        }
      }
    }

    joinMeeting(meetingId) {
      this.joinActiveLiveMeeting(meetingId);
    }

    async startScheduledMeeting(meetingId) {
      if (!this.access.requireAuth('Planlaşdırılmış görüşü başlatmaq')) return;
      const m = this.getMeetings().find((item) => item.id === meetingId);
      if (!m) return;

      const actor = this.access.getCurrentActor();
      const canStartThis = this.access.canCreateClassDirectly() || (m.approvedBy && m.hostOwnerKey && m.hostOwnerKey === actor.ownerKey);
      if (!canStartThis) {
        if (typeof global.showToast === 'function') {
          global.showToast('Yalnız Sədr, Müəllim, Koordinator və ya rəsmi icazə almış üzv bu dərsi başlada bilər.', 'warning');
        }
        return;
      }

      const activeSession = this.links.getOrMintSession(m.roomId || this.currentRoom.id);
      m.status = 'live';
      m.date = 'İndi Canlı';
      m.startTime = 'Hazırda';
      m.sessionId = activeSession.sessionId;
      m.meetingCode = activeSession.sessionId;
      m.hostOwnerKey = m.hostOwnerKey || actor.ownerKey;
      m.createdAtMs = Date.now();
      m.isAutoPlaceholder = false;

      await this._persistMeeting(m);
      this.selectRoom(m.roomId || this.currentRoom.id);
      this.activeMeeting = m;
      this.broadcastLiveMeetingStart(m);
      this.renderMeetings();
      this.renderRoomsList();
      if (typeof global.navigateTo === 'function') global.navigateTo('biomeet');
      this.openLiveBioMeetRoom(m.roomId || this.currentRoom.id, m);
    }

    // ==========================================
    // 3. ŞƏXSİ QEYD ARXİVİ (STRICT RECORDER-OWNED PRIVATE VAULT)
    // ==========================================

    getRecordings() {
      return this.vault.listOwned('all', '');
    }

    renderRecordingsArchive(filter = null) {
      if (filter) this.recordingsFilter = filter;
      const container = document.getElementById('recordingsArchiveGrid');
      const countBadge = document.getElementById('recordingsCountBadge');
      if (!container) return;

      this.access.syncGateUI();

      document.querySelectorAll('.rec-filter-btn').forEach((btn) => {
        const isMatch = btn.getAttribute('data-filter') === this.recordingsFilter;
        btn.classList.toggle('bg-teal-500', isMatch);
        btn.classList.toggle('text-slate-950', isMatch);
        btn.classList.toggle('bg-slate-800', !isMatch);
        btn.classList.toggle('text-slate-300', !isMatch);
      });

      if (!this.access.isAuthorized()) {
        if (countBadge) countBadge.innerText = 'Kilidlidir';
        container.innerHTML = `
          <div class="col-span-full p-8 text-center bg-slate-900/75 rounded-3xl border border-amber-500/30 space-y-3">
            <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 text-xl">
              <i class="fa-solid fa-lock"></i>
            </div>
            <h4 class="text-sm font-extrabold text-white">Şəxsi Qeyd Arxivi Qorunur</h4>
            <p class="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
              BioMeet-də <strong>REC (Dərsi Yaz)</strong> funksiyası yalnız <strong>Sədr, Koordinatorlar (Elm & Media) və Müəllimlər</strong> üçün aktivdir; yazılmış dərslər qeydi aparan şəxsin öz şəxsi arxivində saxlanılır.
            </p>
            <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button onclick="openMemberLoginModal()" class="px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold text-xs transition">Üzv Girişi</button>
              <button onclick="openCoordinatorLoginModal('science')" class="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs transition">Koordinator Girişi</button>
              <button onclick="openTeacherLoginModal()" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs transition">Müəllim Girişi</button>
              <button onclick="openPresidentLoginModal()" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition">Sədr Girişi</button>
            </div>
          </div>
        `;
        return;
      }

      const list = this.vault.listOwned(this.recordingsFilter, this.recordingsSearchQuery);
      if (countBadge) countBadge.innerText = `${list.length} Şəxsi Qeyd`;

      if (list.length === 0) {
        const actor = this.access.getCurrentActor();
        container.innerHTML = `
          <div class="col-span-full p-10 text-center bg-slate-900/60 rounded-3xl border border-slate-800 space-y-3">
            <i class="fa-solid fa-photo-film text-slate-500 text-3xl"></i>
            <h4 class="text-sm font-bold text-white">Şəxsi arxivinizdə hələ qeyd yoxdur</h4>
            <p class="text-xs text-slate-400 max-w-md mx-auto">
              <strong>${esc(actor.fullName)}</strong> (${esc(actor.roleLabel)}) olaraq canlı otaqda <strong>Video Dərs Yaz (REC)</strong> və ya <strong>Səsli Yaz</strong> düyməsini basdığınız anda qeydlər yalnız sizin şəxsi arxivinizdə saxlanılacaq.
            </p>
          </div>
        `;
        return;
      }

      container.innerHTML = list.map((rec) => {
        const isAudio = rec.type === 'audio';
        const ext = rec.extension || 'webm';
        return `
          <div class="glass-panel p-5 rounded-3xl border border-slate-800 hover:border-teal-500/40 transition bg-slate-900/70 flex flex-col justify-between space-y-4 shadow-xl group">
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1.5 ${isAudio ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'}">
                  <i class="fa-solid ${isAudio ? 'fa-microphone-lines' : 'fa-video'}"></i>
                  ${isAudio ? 'SƏSLİ QEYD' : 'VİDEO & EKRAN'}
                </span>
                <span class="text-[10px] font-semibold text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 font-mono">${esc(rec.duration || '00:00:00')}</span>
              </div>
              <div class="space-y-1">
                <h4 class="text-sm font-extrabold text-white group-hover:text-teal-300 transition line-clamp-2">${esc(rec.title)}</h4>
                <p class="text-[11px] text-teal-400 font-medium truncate flex items-center gap-1">
                  <i class="fa-solid fa-door-open text-[10px]"></i> ${esc(rec.room)}
                </p>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/80 text-[11px] text-slate-300 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-slate-400">Qeyd Sahibi:</span>
                  <span class="font-bold text-emerald-300 truncate max-w-[160px]">${esc(rec.ownerName || rec.hostName)}</span>
                </div>
                <div class="flex items-center justify-between text-slate-400 text-[10px]">
                  <span>${esc(rec.date)} • ${esc(rec.time || '')}</span>
                  <span class="font-mono text-teal-300">${esc(rec.sizeFormatted || '—')} (.${esc(ext)})</span>
                </div>
              </div>
            </div>
            <div class="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
              <button onclick="BioMeetEngine.playRecording('${esc(rec.id)}')" class="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow-md transition">
                <i class="fa-solid fa-play text-xs"></i> <span>İzlə / Dinlə</span>
              </button>
              <div class="flex items-center gap-1.5">
                <button onclick="BioMeetEngine.downloadRecording('${esc(rec.id)}')" class="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white transition border border-slate-800 text-xs" title="Faylı Yüklə (.${esc(ext)})">
                  <i class="fa-solid fa-download text-teal-400"></i>
                </button>
                <button onclick="BioMeetEngine.deleteRecording('${esc(rec.id)}')" class="p-2 rounded-xl bg-slate-950 hover:bg-rose-950 text-slate-400 hover:text-rose-300 transition border border-slate-800 text-xs" title="Qeydi Sil">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    async playRecording(recId) {
      const result = await this.vault.getOwnedRecordingWithBlob(recId);
      if (!result) return;
      const { meta, blob } = result;

      const modal = document.getElementById('recordingPlayerModal');
      const titleEl = document.getElementById('playerModalTitle');
      const metaEl = document.getElementById('playerModalMeta');
      const videoEl = document.getElementById('playerModalVideo');
      const audioBanner = document.getElementById('playerAudioWaveBanner');
      const downloadBtn = document.getElementById('playerModalDownloadBtn');
      if (!modal || !videoEl) return;

      if (!blob) {
        if (typeof global.showToast === 'function') {
          global.showToast('Bu qeydin media faylı yalnız onu yazan cihazın lokal IndexedDB bazasında saxlanılır.', 'warning');
        }
        return;
      }

      if (this._playerObjectUrl) {
        this.vault.revokeObjectUrl(this._playerObjectUrl);
      }
      this._playerObjectUrl = this.vault.createTrackedObjectUrl(blob);

      if (titleEl) titleEl.innerText = meta.title;
      if (metaEl) metaEl.innerText = `${meta.room} • Sahibi: ${meta.ownerName || meta.hostName} • ${meta.date} (${meta.duration})`;
      videoEl.src = this._playerObjectUrl;
      if (downloadBtn) {
        downloadBtn.href = this._playerObjectUrl;
        downloadBtn.download = meta.filename || `CMSS_${meta.roomId}_${meta.id}.${meta.extension || 'webm'}`;
        downloadBtn.onclick = null;
      }
      if (audioBanner) audioBanner.classList.toggle('hidden', meta.type !== 'audio');

      modal.classList.remove('hidden');
      videoEl.play().catch(() => {});
    }

    closeRecordingPlayer() {
      const modal = document.getElementById('recordingPlayerModal');
      const videoEl = document.getElementById('playerModalVideo');
      if (videoEl) {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      }
      if (this._playerObjectUrl) {
        this.vault.revokeObjectUrl(this._playerObjectUrl);
        this._playerObjectUrl = null;
      }
      if (modal) modal.classList.add('hidden');
    }

    async downloadRecording(recId) {
      const result = await this.vault.getOwnedRecordingWithBlob(recId);
      if (!result) return;
      const { meta, blob } = result;
      if (!blob) {
        if (typeof global.showToast === 'function') {
          global.showToast('Media faylı bu cihazın lokal yaddaşında tapılmadı.', 'warning');
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = meta.filename || `CMSS_${meta.roomId}_${meta.id}.${meta.extension || 'webm'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (typeof global.showToast === 'function') {
        global.showToast(`"${meta.title}" cihazınıza yükləndi!`, 'success');
      }
    }

    async deleteRecording(recId) {
      if (!this.access.requireAuth('Qeydi silmək')) return;
      if (!confirm('Bu şəxsi qeydi arxivinizdən silmək istədiyinizə əminsiniz?')) return;
      const deleted = await this.vault.deleteOwnedRecording(recId);
      if (deleted) {
        this.renderRecordingsArchive();
        if (typeof global.showToast === 'function') global.showToast('Şəxsi qeyd arxivinizdən silindi.', 'info');
      }
    }

    // ==========================================
    // 4. CANLI KAMERA, MİKROFON, EKRAN PAYLAŞIMI VƏ REC (STRICT RBAC)
    // ==========================================

    async startCamera() {
      if (!this.access.requireAuth('Kamera və mikrofonu açmaq')) return;
      try {
        await this.media.startCameraAndMic({ audioOnly: false });
        this._connectActiveRoomSession();
        this.mesh.syncOutgoingTracks();
        this.mesh.broadcastMediaState({
          isAudioMuted: this.media.isAudioMuted,
          isVideoMuted: this.media.isVideoMuted,
          isScreenSharing: this.media.isScreenSharing
        });
        this.updateStatusPill(true);
        this.updateLocalParticipantUI();
        if (typeof global.showToast === 'function') {
          global.showToast('Kamera və mikrofon uğurla aktivləşdirildi!', 'success');
        }
      } catch (err) {
        console.warn('[BioMeet] Media permission error:', err);
        if (typeof global.showToast === 'function') {
          global.showToast('Kamera/mikrofon icazəsi alınmadı. Brauzer icazələrini () yoxlayın.', 'warning');
        }
      }
    }

    stopCamera() {
      this.media.stopAllMedia();
      this.mesh.syncOutgoingTracks();
      this.updateStatusPill(false);
      this.updateRecordingUI(false);
      this.updateLocalParticipantUI();
      this.mesh.broadcastMediaState({ isAudioMuted: true, isVideoMuted: true, isScreenSharing: false });
    }

    async toggleVideo() {
      if (!this.access.requireAuth('Kameranı idarə etmək')) return;
      try {
        const isOn = await this.media.toggleVideo();
        this._connectActiveRoomSession();
        this.mesh.syncOutgoingTracks();
        this._updateMediaButtonsUI();
        this.updateStatusPill(Boolean(this.media.cameraStream || this.media.screenStream));
        this.updateLocalParticipantUI();
        this.mesh.broadcastMediaState({
          isAudioMuted: this.media.isAudioMuted,
          isVideoMuted: this.media.isVideoMuted,
          isScreenSharing: this.media.isScreenSharing
        });
        if (typeof global.showToast === 'function') {
          global.showToast(isOn ? 'Kamera yandırıldı' : 'Kamera söndürüldü', 'info');
        }
      } catch (err) {
        if (typeof global.showToast === 'function') global.showToast('Kamera aktivləşdirilmədi: ' + err.message, 'warning');
      }
    }

    async toggleAudio() {
      if (!this.access.requireAuth('Mikrofonu idarə etmək')) return;
      try {
        const isOn = await this.media.toggleAudio();
        this._connectActiveRoomSession();
        this.mesh.syncOutgoingTracks();
        this._updateMediaButtonsUI();
        this.updateStatusPill(Boolean(this.media.cameraStream || this.media.screenStream));
        this.updateLocalParticipantUI();
        this.mesh.broadcastMediaState({
          isAudioMuted: this.media.isAudioMuted,
          isVideoMuted: this.media.isVideoMuted,
          isScreenSharing: this.media.isScreenSharing
        });
        if (typeof global.showToast === 'function') {
          global.showToast(isOn ? 'Mikrofon aktiv edildi' : 'Mikrofon səssizləşdirildi', 'info');
        }
      } catch (err) {
        if (typeof global.showToast === 'function') global.showToast('Mikrofon aktivləşdirilmədi: ' + err.message, 'warning');
      }
    }

    async toggleScreenShare() {
      if (!this.access.requireAuth('Ekran paylaşmaq')) return;

      if (this.media.isScreenSharing) {
        this.media.stopScreenShare();
        this.mesh.syncOutgoingTracks();
        this._updateMediaButtonsUI();
        this.updateLocalParticipantUI();
        this.mesh.broadcastMediaState({
          isAudioMuted: this.media.isAudioMuted,
          isVideoMuted: this.media.isVideoMuted,
          isScreenSharing: false
        });
        if (typeof global.showToast === 'function') global.showToast('Ekran paylaşımı dayandırıldı (mikrofon aktiv qaldı).', 'info');
        return;
      }

      try {
        await this.media.startScreenShare(() => {
          this.mesh.syncOutgoingTracks();
          this._updateMediaButtonsUI();
          this.updateLocalParticipantUI();
          this.mesh.broadcastMediaState({
            isAudioMuted: this.media.isAudioMuted,
            isVideoMuted: this.media.isVideoMuted,
            isScreenSharing: false
          });
          if (typeof global.showToast === 'function') global.showToast('Ekran paylaşımı tamamlandı.', 'info');
        });

        this._connectActiveRoomSession();
        this.mesh.syncOutgoingTracks();
        this._updateMediaButtonsUI();
        this.updateStatusPill(true);
        this.updateLocalParticipantUI();
        this.mesh.broadcastMediaState({
          isAudioMuted: this.media.isAudioMuted,
          isVideoMuted: this.media.isVideoMuted,
          isScreenSharing: true
        });
        if (typeof global.showToast === 'function') global.showToast('Ekran canlı paylaşılır (mikrofon sinxron işləyir)!', 'success');
      } catch (err) {
        console.warn('[BioMeet] Screen share cancelled/failed:', err);
        if (typeof global.showToast === 'function') global.showToast('Ekran paylaşımı ləğv edildi.', 'warning');
      }
    }

    async startRecording(type = 'video') {
      if (!this.access.requireAuth('Görüşü yazmaq (REC)')) return;
      if (!this.access.canRecordClass()) {
        if (typeof global.showToast === 'function') {
          global.showToast('Dərsi yazmaq (REC) səlahiyyəti yalnız Sədr, Koordinatorlar (Elm & Media) və Müəllimlərə aiddir.', 'error');
        }
        return;
      }
      if (this.media.isRecording) return;

      this.ensureLiveMeetingForRoom(this.currentRoom, type === 'audio' ? 'Səsli Görüş (Audio)' : 'Görüntülü Görüş (Video & Ekran)');
      this._connectActiveRoomSession();

      try {
        await this.media.startClassTabRecording({
          type,
          roomName: this.currentRoom.name,
          onTick: (formatted) => {
            const timerEl = document.getElementById('recordingTimerBadge');
            if (timerEl) timerEl.innerText = formatted;
          },
          onComplete: (result) => this._onRecordingFinished(result)
        });
        this.updateRecordingUI(true);
        const actor = this.access.getCurrentActor();
        if (typeof global.showToast === 'function') {
          global.showToast(
            type === 'audio'
              ? `Səsli dərs qeydi başladı — dayandırıldıqda ${actor.fullName} şəxsi arxivinə və cihazınıza düşəcək.`
              : `Canlı dərs Video + Səs qeydi başladı — dayandırıldıqda ${actor.fullName} şəxsi arxivinə və cihazınıza düşəcək.`,
            'success'
          );
        }
      } catch (err) {
        console.warn('[BioMeet] Recording start cancelled/error:', err);
        if (typeof global.showToast === 'function') {
          global.showToast('Qeyd başladıla bilmədi: ' + (err && err.message ? err.message : 'İcazə ləğv edildi'), 'warning');
        }
      }
    }

    stopRecording() {
      if (!this.access.requireAuth('Qeydi dayandırmaq')) return;
      if (!this.access.canRecordClass()) return;
      if (this.media.stopRecording()) {
        this.updateRecordingUI(false);
      }
    }

    async _onRecordingFinished(result) {
      this.updateRecordingUI(false);
      if (!result || !result.blob || result.blob.size === 0) {
        if (typeof global.showToast === 'function') global.showToast('Boş media qeydi yaranmadı.', 'warning');
        return;
      }

      try {
        const sess = this.links.getOrMintSession(this.currentRoom.id);
        const recMeta = await this.vault.saveOwnedRecording({
          blob: result.blob,
          mimeType: result.mimeType,
          extension: result.extension,
          recordingType: result.type,
          durationSeconds: result.durationSeconds,
          room: this.currentRoom,
          sessionId: sess.sessionId,
          meetingTitle: this.activeMeeting ? this.activeMeeting.title : undefined,
          meetingCode: this.activeMeeting ? this.activeMeeting.meetingCode : sess.sessionId
        });

        this.renderRecordingsArchive();
        this.renderPortalMeetings('member');
        this.renderPortalMeetings('teacher');
        this.renderPortalMeetings('coordinator');
        this.renderPortalMeetings('president');

        const url = this.vault.createTrackedObjectUrl(result.blob);
        const downloadSection = document.getElementById('recordedDownloadSection');
        const downloadBtn = document.getElementById('btnDownloadRecording');
        const previewEl = document.getElementById('recordedPlaybackVideo');
        if (downloadSection) downloadSection.classList.remove('hidden');
        if (previewEl) {
          previewEl.src = url;
          previewEl.load();
        }
        if (downloadBtn) {
          downloadBtn.href = url;
          downloadBtn.download = recMeta.filename;
          const span = downloadBtn.querySelector('span');
          if (span) span.innerText = `Faylı Yüklə (.${recMeta.extension})`;
        }

        // Instant local download to recorder's own device
        try {
          const a = document.createElement('a');
          a.href = url;
          a.download = recMeta.filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        } catch (e) {}

        if (typeof global.showToast === 'function') {
          global.showToast(`Qeyd şəxsi arxivinizdə (${recMeta.ownerName}) qorundu və cihazınıza yükləndi!`, 'success');
        }
      } catch (err) {
        console.error('[BioMeet] Save recording failed:', err);
        if (typeof global.showToast === 'function') {
          global.showToast('Qeyd yaddaşa yazıla bilmədi: ' + err.message, 'error');
        }
      }
    }

    _updateMediaButtonsUI() {
      const btnVid = document.getElementById('btnToggleVideo');
      if (btnVid) {
        btnVid.classList.toggle('bg-rose-600', this.media.isVideoMuted);
        btnVid.classList.toggle('bg-slate-800', !this.media.isVideoMuted);
        btnVid.innerHTML = this.media.isVideoMuted
          ? '<i class="fa-solid fa-video-slash text-white"></i> <span>Kamera</span>'
          : '<i class="fa-solid fa-video text-teal-400"></i> <span>Kamera</span>';
      }
      const btnAud = document.getElementById('btnToggleAudio');
      if (btnAud) {
        btnAud.classList.toggle('bg-rose-600', this.media.isAudioMuted);
        btnAud.classList.toggle('bg-slate-800', !this.media.isAudioMuted);
        btnAud.innerHTML = this.media.isAudioMuted
          ? '<i class="fa-solid fa-microphone-slash text-white"></i> <span>Mikrofon</span>'
          : '<i class="fa-solid fa-microphone text-teal-400"></i> <span>Mikrofon</span>';
      }
      const btnScr = document.getElementById('btnToggleScreen');
      if (btnScr) {
        btnScr.classList.toggle('bg-cyan-600', this.media.isScreenSharing);
        btnScr.classList.toggle('text-white', this.media.isScreenSharing);
      }
    }

    updateRecordingUI(isRec) {
      const badge = document.getElementById('recIndicatorBadge');
      const startVideoBtn = document.getElementById('btnStartRecordVideo');
      const startAudioBtn = document.getElementById('btnStartRecordAudio');
      const stopBtn = document.getElementById('btnStopRecord');
      if (badge) badge.classList.toggle('hidden', !isRec);
      if (startVideoBtn) startVideoBtn.classList.toggle('hidden', isRec);
      if (startAudioBtn) startAudioBtn.classList.toggle('hidden', isRec);
      if (stopBtn) stopBtn.classList.toggle('hidden', !isRec);
    }

    updateStatusPill(isActive) {
      const pill = document.getElementById('biomeetStatusPill');
      if (pill) {
        pill.innerHTML = isActive
          ? '<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span class="text-emerald-300">Canlı Media Aktivdir</span>'
          : '<span class="w-2 h-2 rounded-full bg-slate-500"></span><span class="text-slate-400">Gözləmə Rejimi</span>';
      }
    }

    // ==========================================
    // 5. VAHİD DAXİLİ BIOMEET PRO STUDİYASI (AES-256 E2EE)
    // ==========================================

    returnToLocalStudio(silent = false) {
      const localStudioContainer = document.getElementById('localStudioContainer');
      if (localStudioContainer) localStudioContainer.classList.remove('hidden');
      if (!silent) this.links.syncSessionUI(this.currentRoom.id);
    }

    // ==========================================
    // 6. CANLI SİNXRONİZASİYA, BANNER VƏ SESSION BİTİŞİ
    // ==========================================

    getCurrentHostInfo() {
      const actor = this.access.getCurrentActor();
      return {
        hostName: actor.fullName,
        hostRole: actor.roleLabel,
        hostBadgeColor: actor.badgeColor
      };
    }

    getLocalProfile() {
      const actor = this.access.getCurrentActor();
      return {
        peerId: this.mesh.localPeerId,
        roomId: this.currentRoom.id,
        ownerKey: actor.ownerKey,
        name: actor.fullName,
        role: actor.roleLabel,
        roleBadge: actor.roleBadge,
        badgeColor: actor.badgeColor,
        avatar: actor.avatar,
        isAudioMuted: this.media.isAudioMuted,
        isVideoMuted: this.media.isVideoMuted,
        isScreenSharing: this.media.isScreenSharing
      };
    }

    getActiveLiveMeeting() {
      const live = this.getMeetings().filter((m) => m.status === 'live');
      return live.length > 0 ? live[0] : null;
    }

    checkAndSyncLiveMeetingState() {
      const liveMeeting = this.getActiveLiveMeeting();
      const sig = liveMeeting
        ? `${liveMeeting.id}:${liveMeeting.title}:${liveMeeting.room}:${liveMeeting.attendeesCount}:${this.bannerDismissedMeetingId || ''}`
        : 'none';
      if (sig === this._lastLiveBannerSig) return;
      this._lastLiveBannerSig = sig;

      const banner = document.getElementById('globalLiveMeetingBanner');
      const navDot = document.getElementById('navBioMeetPulseDot');
      const navBadge = document.getElementById('navBioMeetLiveBadge');
      const mobileDot = document.getElementById('mobileBioMeetPulseDot');
      const mobileBadge = document.getElementById('mobileBioMeetLiveBadge');

      if (!this.originalDocTitle && document.title && !document.title.includes('[CANLI DƏRS]')) {
        this.originalDocTitle = document.title;
      }

      if (liveMeeting) {
        this.activeMeeting = liveMeeting;
        if (navDot) navDot.classList.remove('hidden');
        if (navBadge) navBadge.classList.remove('hidden');
        if (mobileDot) mobileDot.classList.remove('hidden');
        if (mobileBadge) mobileBadge.classList.remove('hidden');
        if (banner) {
          if (this.bannerDismissedMeetingId !== liveMeeting.id) banner.classList.remove('hidden');
          const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
          set('liveBannerTitle', liveMeeting.title || 'Canlı Elmi Mühazirə');
          set('liveBannerRoom', liveMeeting.room || 'Ümumi Elmi Mühazirə Zalı');
          set('liveBannerType', liveMeeting.meetingType || 'Canlı Mühazirə');
          set('liveBannerHost', liveMeeting.hostName || 'CMSS Rəhbərliyi');
          set('liveBannerAttendees', `${liveMeeting.attendeesCount || 1} iştirakçı`);
        }
        const dynamicTitle = `[CANLI DƏRS] ${liveMeeting.title} — CarboxMol Scientific Society (CMSS)`;
        if (document.title !== dynamicTitle) document.title = dynamicTitle;
      } else {
        if (navDot) navDot.classList.add('hidden');
        if (navBadge) navBadge.classList.add('hidden');
        if (mobileDot) mobileDot.classList.add('hidden');
        if (mobileBadge) mobileBadge.classList.add('hidden');
        if (banner) banner.classList.add('hidden');
        if (this.originalDocTitle && document.title.includes('[CANLI DƏRS]')) {
          document.title = this.originalDocTitle;
        }
      }
    }

    startLiveSyncHeartbeat() {
      if (this._liveHeartbeat) clearInterval(this._liveHeartbeat);
      this._liveHeartbeat = setInterval(() => {
        if (!document.hidden) this.checkAndSyncLiveMeetingState();
      }, 6000);
    }

    _broadcastCrossClientEvent(type, payload) {
      if (global.SyncEngine) global.SyncEngine.broadcast(type, payload);
      try { localStorage.setItem('wcu_live_meeting_sync_event', JSON.stringify(payload)); } catch (e) {}
      if (
        (type === 'LIVE_MEETING_STARTED' || type === 'LIVE_MEETING_ENDED' || type === 'MEETING_SCHEDULED') &&
        typeof global.publishCloudSyncEvent === 'function'
      ) {
        try {
          global.publishCloudSyncEvent(Object.assign({
            eventId: `evt-bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            action: type
          }, payload));
        } catch (e) {}
      }
      if (global.CMSS && global.CMSS.sync && global.CMSS.sync.hasServerApi()) {
        fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).catch(() => {});
      }
    }

    broadcastLiveMeetingStart(meeting) {
      if (!meeting) return;
      meeting.status = 'live';
      this.activeMeeting = meeting;
      this.bannerDismissedMeetingId = null;
      this._broadcastCrossClientEvent('LIVE_MEETING_STARTED', {
        type: 'LIVE_MEETING_STARTED',
        action: 'LIVE_MEETING_STARTED',
        meeting,
        timestamp: Date.now()
      });
      this.checkAndSyncLiveMeetingState();
    }

    broadcastLiveMeetingEnd(meetingId) {
      const id = meetingId || (this.activeMeeting ? this.activeMeeting.id : null);
      if (!id) return;
      const target = this.getMeetings().find((m) => m.id === id);
      if (target) {
        target.status = 'completed';
        target.endedAt = new Date().toISOString();
        this._persistMeeting(target);
      }
      this.activeMeeting = null;
      this._broadcastCrossClientEvent('LIVE_MEETING_ENDED', {
        type: 'LIVE_MEETING_ENDED',
        action: 'LIVE_MEETING_ENDED',
        meetingId: id,
        timestamp: Date.now()
      });
      this.renderMeetings();
      this.renderRoomsList();
      this.checkAndSyncLiveMeetingState();
    }

    broadcastLiveAttendeeJoin(meetingId) {
      if (!meetingId) return;
      const target = this.getMeetings().find((m) => m.id === meetingId);
      if (target) {
        target.attendeesCount = (target.attendeesCount || 1) + 1;
        this._persistMeeting(target);
      }
      this._broadcastCrossClientEvent('LIVE_MEETING_ATTENDEE_JOINED', {
        type: 'LIVE_MEETING_ATTENDEE_JOINED',
        action: 'LIVE_MEETING_ATTENDEE_JOINED',
        meetingId,
        attendeesCount: target ? target.attendeesCount : 2,
        timestamp: Date.now()
      });
      this.checkAndSyncLiveMeetingState();
    }

    handleLiveSyncEvent(event) {
      if (!event) return;
      const type = event.type || event.action;
      if (type === 'LIVE_MEETING_STARTED') {
        const incoming = event.meeting || (event.payload && event.payload.meeting);
        if (!incoming) return;
        this._persistMeeting(Object.assign({}, incoming, { status: 'live' }));
        if (incoming.roomId && incoming.sessionId) {
          this.links.adoptSession(incoming.roomId, incoming.sessionId, 'live-broadcast');
        }
        this.activeMeeting = incoming;
        this.bannerDismissedMeetingId = null;
        this.renderMeetings();
        this.renderRoomsList();
        this.renderPortalMeetings('member');
        this.renderPortalMeetings('teacher');
        this.renderPortalMeetings('coordinator');
        this.renderPortalMeetings('president');
        this.checkAndSyncLiveMeetingState();
      } else if (type === 'LIVE_MEETING_ENDED') {
        const mId = event.meetingId || (event.payload && event.payload.meetingId);
        const m = this.getMeetings().find((item) => item.id === mId);
        if (m) {
          m.status = 'completed';
          this._persistMeeting(m);
        }
        if (this.activeMeeting && this.activeMeeting.id === mId) this.activeMeeting = null;
        this.renderMeetings();
        this.renderRoomsList();
        this.renderPortalMeetings('member');
        this.renderPortalMeetings('teacher');
        this.renderPortalMeetings('coordinator');
        this.renderPortalMeetings('president');
        this.checkAndSyncLiveMeetingState();
      } else if (type === 'MEETING_SCHEDULED') {
        const incoming = event.meeting || (event.payload && event.payload.meeting);
        if (!incoming) return;
        this._persistMeeting(incoming);
        this.renderMeetings();
        this.renderRoomsList();
        this.renderPortalMeetings('member');
        this.renderPortalMeetings('teacher');
        this.renderPortalMeetings('coordinator');
        this.renderPortalMeetings('president');
      } else if (type === 'LIVE_MEETING_ATTENDEE_JOINED' || type === 'MEETING_SAVED' || type === 'RECORDING_SAVED' || type === 'RECORDING_DELETED') {
        this.renderMeetings();
        this.renderRoomsList();
        this.renderRecordingsArchive();
        this.renderPortalMeetings('member');
        this.renderPortalMeetings('teacher');
        this.renderPortalMeetings('coordinator');
        this.renderPortalMeetings('president');
        this.renderAllPortalMeetingRequests();
        this.checkAndSyncLiveMeetingState();
      }
    }

    ensureLiveMeetingForRoom(room, meetingType = 'Canlı Görüş') {
      const selectedRoom = room || this.currentRoom;
      let live = this.getMeetings().find((m) => m.roomId === selectedRoom.id && m.status === 'live');
      if (!live) {
        if (!this.access.canCreateClassDirectly()) {
          return null;
        }
        const actor = this.access.getCurrentActor();
        const sess = this.links.getOrMintSession(selectedRoom.id);
        live = {
          id: `meet_${Date.now()}`,
          title: `${selectedRoom.name} — Canlı Sessiya`,
          room: selectedRoom.name,
          roomId: selectedRoom.id,
          sessionId: sess.sessionId,
          meetingCode: sess.sessionId,
          hostName: actor.fullName,
          hostRole: actor.roleLabel,
          hostOwnerKey: actor.ownerKey,
          hostBadge: actor.roleBadge,
          hostBadgeColor: actor.badgeColor,
          date: 'İndi Canlı',
          startTime: 'Hazırda',
          durationMinutes: 60,
          status: 'live',
          attendeesCount: 1,
          maxAttendees: 50,
          agenda: 'Canlı səsli/görüntülü görüş, ekran paylaşımı və şəxsi arxiv qeydi.',
          allowStudentMic: true,
          isRecorded: true,
          meetingType,
          createdAtMs: Date.now(),
          isAutoPlaceholder: true
        };
        this._persistMeeting(live);
        this.activeMeeting = live;
        this.broadcastLiveMeetingStart(live);
        this.renderMeetings();
        this.renderRoomsList();
      } else {
        if (live.sessionId) this.links.adoptSession(selectedRoom.id, live.sessionId, 'active-meeting');
        this.activeMeeting = live;
      }
      return live;
    }

    joinActiveLiveMeeting(meetingId) {
      if (!this.access.requireAuth('Canlı görüşə qoşulmaq')) return;
      const meetings = this.getMeetings();
      let m = meetingId ? meetings.find((item) => item.id === meetingId) : this.getActiveLiveMeeting();
      if (!m && meetings.length > 0) m = meetings[0];
      if (!m) {
        if (typeof global.showToast === 'function') global.showToast('Hazırda aktiv canlı görüş tapılmadı.', 'warning');
        return;
      }

      if (m.roomId && m.sessionId) {
        this.links.adoptSession(m.roomId, m.sessionId, 'join-meeting');
      }

      if (typeof global.navigateTo === 'function') global.navigateTo('biomeet');
      if (m.roomId) this.selectRoom(m.roomId);

      this.syncBioMeetStageUI();
      this.broadcastLiveAttendeeJoin(m.id);
      this.openLiveBioMeetRoom(m.roomId || this.currentRoom.id, m);

      setTimeout(() => {
        const confEl = document.getElementById('biomeetEmbeddedIframeContainer') || document.getElementById('biomeetLaunchHeroCard') || document.getElementById('localStudioContainer');
        if (confEl) confEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }

    canEndMeetingForAll() {
      return this.access.canEndMeetingForAll(this.activeMeeting);
    }

    handleEndMeetingClick() {
      if (!this.access.requireAuth('Görüşü idarə etmək')) return;
      if (this.canEndMeetingForAll()) {
        this.endCurrentLiveMeeting();
      } else {
        this.leaveRoomLocally();
      }
    }

    endCurrentLiveMeeting() {
      if (!this.canEndMeetingForAll()) {
        this.leaveRoomLocally();
        return;
      }
      if (!confirm('Canlı görüşü hamı üçün yekunlaşdırmaq və otaq linkini yeniləmək istədiyinizə əminsiniz?')) return;

      const actor = this.access.getCurrentActor();
      const roomId = this.currentRoom.id;

      this.mesh.sendSignal('MEETING_TERMINATED_BY_HOST', {
        roomId,
        hostName: actor.fullName,
        hostRole: actor.roleLabel
      });

      const meetingToClose = this.activeMeeting || this.getActiveLiveMeeting();
      if (meetingToClose) {
        this.broadcastLiveMeetingEnd(meetingToClose.id);
      }

      // Reset room back to its canonical deterministic session code after ending
      this.links.resetToCanonicalSession(roomId);
      this.closeEmbeddedBioMeet(true);
      this.syncBioMeetStageUI();

      this.handleMeetingTerminatedByHost({
        roomId,
        hostName: actor.fullName,
        hostRole: actor.roleLabel,
        isLocalHost: true
      });
    }

    leaveRoomLocally() {
      this.media.stopAllMedia();
      this.mesh.disconnectSession(true);
      this.returnToLocalStudio(true);
      this.updateStatusPill(false);
      this.updateRecordingUI(false);
      this.renderParticipantsGrid();
      if (typeof global.showToast === 'function') global.showToast('Otaqdan çıxdınız.', 'info');
    }

    handleMeetingTerminatedByHost(data) {
      this.media.stopAllMedia();
      this.mesh.disconnectSession(false);
      this.returnToLocalStudio(true);
      this.updateStatusPill(false);
      this.updateRecordingUI(false);
      this.renderParticipantsGrid();
      this.renderRoomsList();
      this.renderMeetings();

      if (!data.isLocalHost) {
        this.showMeetingEndedModal(data.hostName || 'Rəhbərlik', data.hostRole || 'CMSS Rəhbərliyi');
      } else if (typeof global.showToast === 'function') {
        global.showToast('Canlı görüş yekunlaşdırıldı və növbəti sessiya üçün yeni otaq linki yaradıldı.', 'success');
      }
    }

    showMeetingEndedModal(hostName, hostRole) {
      const existing = document.getElementById('biomeetMeetingEndedModal');
      if (existing) existing.remove();
      document.body.insertAdjacentHTML('beforeend', `
        <div id="biomeetMeetingEndedModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div class="relative w-full max-w-md p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-teal-500/40 shadow-2xl text-center space-y-4">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center text-3xl">
              <i class="fa-solid fa-graduation-cap"></i>
            </div>
            <div class="space-y-1.5">
              <h3 class="text-lg font-extrabold text-white">Canlı Görüş Yekunlaşdırıldı</h3>
              <p class="text-xs text-slate-300 leading-relaxed">
                Sessiya <span class="font-bold text-teal-300">${esc(hostName)}</span> (<span class="font-bold text-amber-300">${esc(hostRole)}</span>) tərəfindən yekunlaşdırıldı. Köhnə otaq linki artıq etibarsızdır.
              </p>
            </div>
            <button onclick="document.getElementById('biomeetMeetingEndedModal')?.remove()" class="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 font-extrabold text-xs shadow-lg">
              Anladım
            </button>
          </div>
        </div>
      `);
    }

    dismissLiveBanner() {
      const active = this.getActiveLiveMeeting();
      if (active) this.bannerDismissedMeetingId = active.id;
      const banner = document.getElementById('globalLiveMeetingBanner');
      if (banner) banner.classList.add('hidden');
    }

    // ==========================================
    // 7. İŞTİRAKÇILAR QƏFƏSİ, ÇAT VƏ REAKSİYALAR
    // ==========================================

    announceRoomPresence() {
      if (this.access.isAuthorized()) this.mesh.announcePresence();
    }

    attachRemoteStreamToUI(remotePeerId, stream) {
      let videoEl = document.getElementById('peer_video_' + remotePeerId);
      if (!videoEl) {
        this.renderParticipantsGrid();
        videoEl = document.getElementById('peer_video_' + remotePeerId);
      }
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.play().catch(() => {});
      }
      this.updateRemoteParticipantUI(remotePeerId);
    }

    renderParticipantsGrid() {
      const grid = document.getElementById('biomeetParticipantsGrid');
      const countBadge = document.getElementById('participantCountNum');
      if (!grid) return;

      const peerIds = Object.keys(this.mesh.peers);
      const totalCount = peerIds.length + 1;
      if (countBadge) countBadge.innerText = String(totalCount);

      grid.className = totalCount === 1
        ? 'w-full h-full p-2.5 grid grid-cols-1 gap-3 items-center justify-center min-h-[300px] sm:min-h-[440px]'
        : (totalCount === 2
          ? 'w-full h-full p-2.5 grid grid-cols-1 md:grid-cols-2 gap-3 items-center justify-center min-h-[300px] sm:min-h-[440px]'
          : 'w-full h-full p-2.5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-center justify-center min-h-[300px] sm:min-h-[440px]');

      peerIds.forEach((pId) => {
        const p = this.mesh.peers[pId];
        const prof = p.profile || {};
        let card = document.getElementById('participant_card_' + pId);
        if (!card) {
          card = document.createElement('div');
          card.id = 'participant_card_' + pId;
          card.className = 'relative w-full h-[260px] sm:h-[340px] md:h-[420px] rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center group shadow-xl transition-all';
          grid.appendChild(card);
        }

        const isVideoOff = (p.isVideoMuted && !p.isScreenSharing) || !p.stream;
        card.innerHTML = `
          <video id="peer_video_${esc(pId)}" autoplay playsinline class="w-full h-full ${p.isScreenSharing ? 'object-contain' : 'object-cover'} rounded-2xl ${isVideoOff ? 'hidden' : ''}"></video>
          <div id="peer_avatar_fallback_${esc(pId)}" class="${isVideoOff ? '' : 'hidden'} absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/40 p-4 space-y-3">
            <div class="relative">
              <div class="w-24 h-24 rounded-full bg-indigo-500/20 flex items-center justify-center">
                <img src="${esc(prof.avatar || 'assets/images/cmss_logo.png')}" alt="${esc(prof.name || 'İştirakçı')}" class="w-20 h-20 rounded-full object-cover ring-2 ring-indigo-400 shadow-2xl" />
              </div>
            </div>
            <div class="text-center">
              <h4 class="text-sm font-extrabold text-white">${esc(prof.name || 'İştirakçı')}</h4>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${prof.badgeColor || 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'}">${esc(prof.roleBadge || prof.role || 'Üzv')}</span>
            </div>
          </div>
          <div class="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/85 backdrop-blur border border-slate-800 text-xs font-semibold shadow-md z-20">
            <span id="peer_audio_dot_${esc(pId)}" class="w-2 h-2 rounded-full ${p.isAudioMuted ? 'bg-rose-500' : 'bg-emerald-400 animate-pulse'}"></span>
            <span class="text-white font-medium truncate max-w-[140px]">${esc(prof.name || 'İştirakçı')}</span>
          </div>
          <div id="peer_screenshare_${esc(pId)}" class="${p.isScreenSharing ? '' : 'hidden'} absolute top-12 left-3 px-2.5 py-1 rounded-lg bg-cyan-950/90 border border-cyan-500/80 text-cyan-300 text-[10px] font-bold flex items-center gap-1.5 shadow-lg z-20">
            <i class="fa-solid fa-display text-cyan-400"></i> Ekran Paylaşılır
          </div>
          <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between z-20 pointer-events-none">
            <div class="px-2.5 py-1 rounded-xl bg-slate-950/80 backdrop-blur border border-slate-800 text-[11px] font-bold text-white flex items-center gap-2 shadow">
              <span>${esc(prof.name || 'İştirakçı')}</span>
              <div class="flex items-center gap-1">
                <span id="peer_mic_${esc(pId)}" class="${p.isAudioMuted ? 'text-rose-400' : 'text-teal-400'}"><i class="fa-solid ${p.isAudioMuted ? 'fa-microphone-slash' : 'fa-microphone'}"></i></span>
                <span id="peer_cam_${esc(pId)}" class="${p.isVideoMuted ? 'text-rose-400' : 'text-teal-400'}"><i class="fa-solid ${p.isVideoMuted ? 'fa-video-slash' : 'fa-video'}"></i></span>
              </div>
            </div>
            <button onclick="BioMeetEngine.toggleCardFullscreen('participant_card_${esc(pId)}')" class="pointer-events-auto p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white transition border border-slate-700 text-xs" title="Tam Ekran">
              <i class="fa-solid fa-expand"></i>
            </button>
          </div>
        `;

        if (p.stream) {
          const v = document.getElementById('peer_video_' + pId);
          if (v && v.srcObject !== p.stream) {
            v.srcObject = p.stream;
            v.play().catch(() => {});
          }
        }
      });

      this.updateLocalParticipantUI();
    }

    updateLocalParticipantUI() {
      const prof = this.getLocalProfile();
      const nameEl = document.getElementById('localParticipantDisplayName');
      const roleBadgeEl = document.getElementById('localParticipantRoleBadge');
      const avatarEl = document.getElementById('localParticipantAvatar');
      const fallbackEl = document.getElementById('biomeetLocalAvatarFallback');
      const videoEl = document.getElementById('biomeetVideoPreview');
      const screenBadge = document.getElementById('localScreenShareBadge');
      const micInd = document.getElementById('localMicIndicator');
      const camInd = document.getElementById('localCamIndicator');
      const userLabel = document.getElementById('localUserLabel');
      const endBtn = document.getElementById('btnEndMeetingAction');

      if (nameEl) nameEl.innerText = prof.name + ' (Siz)';
      if (roleBadgeEl) {
        roleBadgeEl.innerText = prof.roleBadge;
        roleBadgeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold border ' + prof.badgeColor;
      }
      if (avatarEl && prof.avatar) avatarEl.src = prof.avatar;
      if (userLabel) userLabel.innerText = prof.name + ' (Siz)';

      const hasVisibleVideo = (this.media.isScreenSharing && Boolean(this.media.screenStream))
        || (!this.media.isVideoMuted && Boolean(this.media.cameraStream && this.media.cameraStream.getVideoTracks().length > 0));
      if (fallbackEl) fallbackEl.classList.toggle('hidden', hasVisibleVideo);
      if (videoEl) videoEl.classList.toggle('hidden', !hasVisibleVideo);
      if (screenBadge) screenBadge.classList.toggle('hidden', !this.media.isScreenSharing);

      if (micInd) {
        micInd.className = this.media.isAudioMuted ? 'text-rose-400' : 'text-teal-400';
        micInd.innerHTML = `<i class="fa-solid ${this.media.isAudioMuted ? 'fa-microphone-slash' : 'fa-microphone'}"></i>`;
      }
      if (camInd) {
        camInd.className = this.media.isVideoMuted ? 'text-rose-400' : 'text-teal-400';
        camInd.innerHTML = `<i class="fa-solid ${this.media.isVideoMuted ? 'fa-video-slash' : 'fa-video'}"></i>`;
      }
      if (endBtn) {
        if (this.canEndMeetingForAll()) {
          endBtn.className = 'px-3.5 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/80 font-bold text-xs flex items-center gap-1.5 transition';
          endBtn.innerHTML = '<i class="fa-solid fa-phone-slash text-rose-400"></i> <span>Dərsi Yekunlaşdır (Hamı üçün)</span>';
        } else {
          endBtn.classList.add('hidden');
        }
      }
    }

    updateRemoteParticipantUI(remotePeerId) {
      const p = this.mesh.peers[remotePeerId];
      if (!p) return;
      const v = document.getElementById('peer_video_' + remotePeerId);
      const fb = document.getElementById('peer_avatar_fallback_' + remotePeerId);
      const screenBadge = document.getElementById('peer_screenshare_' + remotePeerId);
      const micInd = document.getElementById('peer_mic_' + remotePeerId);
      const camInd = document.getElementById('peer_cam_' + remotePeerId);
      const dot = document.getElementById('peer_audio_dot_' + remotePeerId);

      const isVideoOff = (p.isVideoMuted && !p.isScreenSharing) || !p.stream;
      if (v) {
        v.classList.toggle('hidden', Boolean(isVideoOff));
        v.classList.toggle('object-contain', Boolean(p.isScreenSharing));
        v.classList.toggle('object-cover', !p.isScreenSharing);
      }
      if (fb) fb.classList.toggle('hidden', !isVideoOff);
      if (screenBadge) screenBadge.classList.toggle('hidden', !p.isScreenSharing);
      if (micInd) {
        micInd.className = p.isAudioMuted ? 'text-rose-400' : 'text-teal-400';
        micInd.innerHTML = `<i class="fa-solid ${p.isAudioMuted ? 'fa-microphone-slash' : 'fa-microphone'}"></i>`;
      }
      if (camInd) {
        camInd.className = p.isVideoMuted ? 'text-rose-400' : 'text-teal-400';
        camInd.innerHTML = `<i class="fa-solid ${p.isVideoMuted ? 'fa-video-slash' : 'fa-video'}"></i>`;
      }
      if (dot) {
        dot.className = 'w-2 h-2 rounded-full ' + (p.isAudioMuted ? 'bg-rose-500' : 'bg-emerald-400 animate-pulse');
      }
    }

    toggleCardFullscreen(cardId) {
      const el = document.getElementById(cardId);
      if (!el) return;
      if (!document.fullscreenElement) el.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    }

    toggleConferenceMode() {
      // Vahid daxili BioMeet Pro studiyası.
      this.returnToLocalStudio(true);
    }

    toggleChatDrawer() {
      const drawer = document.getElementById('biomeetChatDrawer');
      const dot = document.getElementById('chatUnreadDot');
      if (!drawer) return;
      this.isChatOpen = !this.isChatOpen;
      drawer.classList.toggle('hidden', !this.isChatOpen);
      if (this.isChatOpen && dot) dot.classList.add('hidden');
    }

    handleSendChat(e) {
      if (e) e.preventDefault();
      if (!this.access.requireAuth('Canlı çatda yazmaq')) return;
      const input = document.getElementById('biomeetChatInput');
      if (!input) return;
      const text = input.value.trim();
      if (!text) return;

      const prof = this.getLocalProfile();
      const msg = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fromPeerId: this.mesh.localPeerId,
        roomId: this.currentRoom.id,
        name: prof.name,
        role: prof.roleBadge,
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      this.appendChatMessage(msg);
      this.mesh.sendSignal('CHAT_MESSAGE', { message: msg });
      input.value = '';
    }

    renderChatMessagesForCurrentRoom() {
      const container = document.getElementById('biomeetChatMessagesList');
      if (!container) return;
      container.innerHTML = '';
      const roomMsgs = (this.chatMessages || []).filter((m) => !m.roomId || m.roomId === this.currentRoom.id);
      roomMsgs.forEach((m) => this._renderChatBubble(m, false));
      container.scrollTop = container.scrollHeight;
    }

    appendChatMessage(msg) {
      if (!msg) return;
      this.chatMessages.push(msg);
      if (this.chatMessages.length > 200) this.chatMessages.shift();
      if (!msg.roomId || msg.roomId === this.currentRoom.id) {
        this._renderChatBubble(msg, true);
      }
    }

    _renderChatBubble(msg, autoScroll) {
      const container = document.getElementById('biomeetChatMessagesList');
      const dot = document.getElementById('chatUnreadDot');
      if (!container) return;
      const isMe = msg.fromPeerId === this.mesh.localPeerId;
      container.insertAdjacentHTML('beforeend', `
        <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1">
          <div class="flex items-center gap-1.5 text-[10px] text-slate-400">
            <span class="font-bold ${isMe ? 'text-teal-300' : 'text-indigo-300'}">${esc(msg.name)}</span>
            <span class="px-1.5 py-0.2 rounded bg-slate-900 border border-slate-800">${esc(msg.role || 'Üzv')}</span>
            <span>${esc(msg.time)}</span>
          </div>
          <div class="p-2.5 rounded-2xl max-w-[85%] text-xs leading-relaxed ${isMe ? 'bg-teal-600 text-white rounded-br-none' : 'bg-slate-900 text-slate-200 border border-slate-800 rounded-bl-none shadow'}">
            ${esc(msg.text)}
          </div>
        </div>
      `);
      if (autoScroll) container.scrollTop = container.scrollHeight;
      if (!this.isChatOpen && !isMe && dot) dot.classList.remove('hidden');
    }

    sendReaction(emoji) {
      if (!this.access.requireAuth('Reaksiya göndərmək')) return;
      this.showFloatingReaction(emoji);
      this.mesh.sendSignal('REACTION', { emoji });
    }

    showFloatingReaction(emoji) {
      const container = document.getElementById('biomeetReactionsOverlay');
      if (!container) return;
      const el = document.createElement('div');
      el.innerText = emoji;
      el.className = 'absolute text-3xl select-none pointer-events-none transition-all duration-1000 ease-out transform';
      el.style.left = Math.floor(Math.random() * 80 + 10) + '%';
      el.style.bottom = '10%';
      el.style.opacity = '1';
      el.style.transform = 'translateY(0) scale(1)';
      container.appendChild(el);
      requestAnimationFrame(() => {
        el.style.transform = 'translateY(-220px) scale(1.6)';
        el.style.opacity = '0';
      });
      setTimeout(() => el.remove(), 1100);
    }

    // ==========================================
    // 8. PORTALLAR ÜZRƏ GÖRÜŞ İDARƏETMƏSİ
    // ==========================================

    openScheduleModalFromPortal(portalRole, isInstant = false) {
      this.openScheduleModal(isInstant);
      const roomIdSelect = document.getElementById('schedRoomId');
      const typeSelect = document.getElementById('schedMeetingType');
      const titleInput = document.getElementById('schedTitle');
      if (portalRole === 'member') {
        if (roomIdSelect) roomIdSelect.value = 'bioc-lab';
        if (typeSelect) typeSelect.value = 'Tələbə Elmi Debatı (Journal Club)';
        if (titleInput && isInstant) titleInput.value = 'CMSS Üzvləri Bioinformatika Qrup Görüşü';
      } else if (portalRole === 'teacher') {
        if (roomIdSelect) roomIdSelect.value = 'general-lecture';
        if (typeSelect) typeSelect.value = 'Akademik Mühazirə';
        if (titleInput && isInstant) titleInput.value = 'Bioinformatika və Struktur Biologiyası Dərsi';
      } else if (portalRole === 'coordinator') {
        const actor = this.access.getCurrentActor();
        const isMedia = actor.coordinatorTrack === 'media';
        if (roomIdSelect) roomIdSelect.value = isMedia ? 'general-lecture' : 'bioc-lab';
        if (typeSelect) typeSelect.value = isMedia ? 'Qonaq Alim Seminarı' : 'Praktiki Laboratoriya';
        if (titleInput && isInstant) titleInput.value = isMedia ? 'CMSS Media & Təşkilati Canlı Təlim' : 'CMSS Elmi Təlim və Bioinformatika Dərsi';
      } else if (portalRole === 'president') {
        if (roomIdSelect) roomIdSelect.value = 'general-lecture';
        if (typeSelect) typeSelect.value = 'Akademik Mühazirə';
        if (titleInput && isInstant) titleInput.value = 'CMSS Təsisçisinin Ustad Dərsi və Canlı Seminarı';
      }
      if (titleInput) titleInput.focus();
    }

    renderPortalMeetings(portalRole) {
      const liveMeetings = this.getMeetings().filter((m) => m.status === 'live');

      if (portalRole === 'member' || !portalRole) {
        const container = document.getElementById('memberPortalLiveMeetingsContainer');
        if (container) {
          container.innerHTML = liveMeetings.length === 0
            ? `<div class="col-span-full p-6 text-center bg-slate-950/70 rounded-2xl border border-slate-800 space-y-2"><p class="text-xs text-slate-300 font-bold">Hazırda aktiv canlı görüş yoxdur</p><p class="text-[11px] text-slate-400">Müəllimlər, Koordinatorlar, Sədrlər və ya Admin dərs açdıqda burada dərhal görünəcək. Özünüz yeni dərs yaratmaq üçün icazə tələbi göndərə bilərsiniz.</p></div>`
            : liveMeetings.map((m) => `
                <div class="glass-panel p-5 rounded-2xl border border-teal-500/50 bg-slate-900/90 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40">CANLI</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-teal-300">${esc(m.room)}</span>
                  </div>
                  <h4 class="text-sm font-extrabold text-white line-clamp-1">${esc(m.title)}</h4>
                  <div class="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                    <span class="text-slate-400 text-[11px]">${esc(m.hostName)}</span>
                    <button onclick="BioMeetEngine.joinActiveLiveMeeting('${esc(m.id)}')" class="px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold text-xs">Qoşul</button>
                  </div>
                </div>
              `).join('');
        }
      }

      if (portalRole === 'teacher' || !portalRole) {
        const container = document.getElementById('teacherPortalLiveMeetingsContainer');
        if (container) {
          container.innerHTML = liveMeetings.length === 0
            ? `<div class="col-span-full p-6 text-center bg-slate-950/70 rounded-2xl border border-slate-800 space-y-2"><p class="text-xs text-slate-200 font-bold">Aktiv elmi mühazirə sessiyası yoxdur</p><p class="text-[11px] text-slate-400">Yeni dinamik linklə canlı mühazirə başlada bilərsiniz.</p></div>`
            : liveMeetings.map((m) => `
                <div class="glass-panel p-5 rounded-2xl border border-indigo-500/50 bg-slate-900/90 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40">CANLI</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-indigo-300">${esc(m.room)}</span>
                  </div>
                  <h4 class="text-sm font-extrabold text-white line-clamp-1">${esc(m.title)}</h4>
                  <div class="flex items-center justify-between pt-2 border-t border-slate-800 text-xs gap-2">
                    <button onclick="BioMeetEngine.joinActiveLiveMeeting('${esc(m.id)}')" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs">Qoşul</button>
                    <button onclick="BioMeetEngine.copyMeetingInvite('${esc(m.id)}')" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"><i class="fa-regular fa-copy"></i></button>
                  </div>
                </div>
              `).join('');
        }
      }

      if (portalRole === 'coordinator' || !portalRole) {
        const container = document.getElementById('coordinatorPortalLiveMeetingsContainer');
        if (container) {
          container.innerHTML = BIOMEET_ROOMS.map((room) => {
            const live = liveMeetings.find((m) => m.roomId === room.id);
            return `
              <div class="glass-panel p-4 rounded-2xl border transition space-y-3 ${live ? 'border-teal-500/60 bg-slate-900/90 shadow-xl' : 'border-slate-800 bg-slate-950/70'}">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold ${live ? 'text-teal-300' : 'text-slate-300'} truncate">${esc(room.name)}</span>
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${live ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : 'bg-slate-900 text-slate-500 border-slate-800'}">${live ? 'CANLI' : 'BOŞDUR'}</span>
                </div>
                ${live ? `
                  <p class="font-extrabold text-white text-xs line-clamp-1">${esc(live.title)}</p>
                  <div class="flex items-center justify-between pt-2 border-t border-slate-800 gap-2">
                    <button onclick="BioMeetEngine.joinActiveLiveMeeting('${esc(live.id)}')" class="flex-1 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs">Zala Qoşul</button>
                    <button onclick="BioMeetEngine.copyMeetingInvite('${esc(live.id)}')" class="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs" title="Linki Kopyala"><i class="fa-regular fa-copy"></i></button>
                    <button onclick="BioMeetEngine.selectRoom('${esc(room.id)}'); BioMeetEngine.endCurrentLiveMeeting()" class="p-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/80 text-xs" title="Yekunlaşdır"><i class="fa-solid fa-phone-slash"></i></button>
                  </div>
                ` : `
                  <div class="pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span class="text-[10px] text-slate-500 font-mono">Boş otaq</span>
                    <button onclick="BioMeetEngine.selectRoom('${esc(room.id)}'); BioMeetEngine.openScheduleModalFromPortal('coordinator', true);" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-teal-300 border border-teal-500/30 text-[11px] font-semibold">+ Dərs Aç</button>
                  </div>
                `}
              </div>
            `;
          }).join('');
        }
      }

      if (portalRole === 'president' || !portalRole) {
        const container = document.getElementById('presidentPortalLiveMeetingsContainer');
        if (container) {
          container.innerHTML = BIOMEET_ROOMS.map((room) => {
            const live = liveMeetings.find((m) => m.roomId === room.id);
            return `
              <div class="glass-panel p-4 rounded-2xl border transition space-y-3 ${live ? 'border-amber-500/60 bg-slate-900/90 shadow-xl' : 'border-slate-800 bg-slate-950/70'}">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold ${live ? 'text-amber-300' : 'text-slate-300'} truncate">${esc(room.name)}</span>
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${live ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : 'bg-slate-900 text-slate-500 border-slate-800'}">${live ? 'CANLI' : 'BOŞDUR'}</span>
                </div>
                ${live ? `
                  <p class="font-extrabold text-white text-xs line-clamp-1">${esc(live.title)}</p>
                  <div class="flex items-center justify-between pt-2 border-t border-slate-800 gap-2">
                    <button onclick="BioMeetEngine.joinActiveLiveMeeting('${esc(live.id)}')" class="flex-1 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">Nəzarət Et</button>
                    <button onclick="BioMeetEngine.selectRoom('${esc(room.id)}'); BioMeetEngine.endCurrentLiveMeeting()" class="p-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/80 text-xs" title="Yekunlaşdır"><i class="fa-solid fa-phone-slash"></i></button>
                  </div>
                ` : `
                  <div class="pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span class="text-[10px] text-slate-500 font-mono">Boş otaq</span>
                    <button onclick="BioMeetEngine.selectRoom('${esc(room.id)}'); BioMeetEngine.openScheduleModalFromPortal('president', true);" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/30 text-[11px] font-semibold">+ Başlat</button>
                  </div>
                `}
              </div>
            `;
          }).join('');
        }
      }
    }

    bindEvents() {
      if (this._eventsBound) return;
      this._eventsBound = true;

      const searchInput = document.getElementById('recordingsSearchInput');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          this.recordingsSearchQuery = e.target.value.trim();
          this.renderRecordingsArchive();
        });
      }

      global.addEventListener('hashchange', () => {
        this.applyDeepLinkFromHash(true);
      });

      global.addEventListener('message', (event) => {
        if (event.origin !== global.location.origin) return;
        const data = event.data;
        if (!data || typeof data !== 'object' || !data.type) return;

        if (data.type === 'CMSS_BIOMEET_LEFT') {
          this.closeEmbeddedBioMeet(false);
          this.syncBioMeetStageUI();
          if (typeof global.showToast === 'function') {
            global.showToast('BioMeet Pro görüşündən çıxdınız.', 'info');
          }
        } else if (data.type === 'CMSS_BIOMEET_ENDED_BY_HOST') {
          const meetingToClose = this.activeMeeting || this.getActiveLiveMeeting();
          if (this.canEndMeetingForAll() && meetingToClose) {
            this.broadcastLiveMeetingEnd(meetingToClose.id);
          }
          const actor = this.access.getCurrentActor();
          if (this.canEndMeetingForAll() && this.currentRoom) {
            this.links.mintFreshSession(this.currentRoom.id, `post-end:${actor.ownerKey}`);
          }
          this.closeEmbeddedBioMeet(false);
          this.renderRoomsList();
          this.renderMeetings();
          this.syncBioMeetStageUI();
          if (typeof global.showToast === 'function') {
            global.showToast('Görüş hamı üçün yekunlaşdırıldı və yeni sessiya linki yaradıldı.', 'success');
          }
        } else if (data.type === 'CMSS_BIOMEET_KICKED') {
          const byName = data.byName || 'Moderator';
          const reason = data.reason ? ` Səbəb: ${data.reason}` : '';
          if (typeof global.showToast === 'function') {
            global.showToast(`${byName} tərəfindən görüşdən çıxarıldınız.${reason}`, 'error');
          }
        } else if (data.type === 'CMSS_BIOMEET_REQUEST_AUTH') {
          this.closeEmbeddedBioMeet(false);
          this.access.requireAuth('BioMeet Pro zalına daxil olmaq');
        }
      });

      if (global.CMSS && global.CMSS.bus) {
        global.CMSS.bus.on('auth:changed', () => this.onAuthStateChanged());
      }
    }
  }

  const engine = new BioMeetOrchestrator();
  global.BioMeetEngine = engine;
  global.BIOMEET_ROOMS = BIOMEET_ROOMS;
})(typeof window !== 'undefined' ? window : globalThis);
