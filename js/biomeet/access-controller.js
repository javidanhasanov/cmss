/**
 * CarboxMol Scientific Society (CMSS) — BioMeet Access Controller (RBAC)
 * Enforces strict authenticated role gating across all live meeting controls,
 * media/screen-share actions, room link rotation, and recorder-owned recording vaults.
 *
 * Authorized Roles:
 *  - president (CMSS Sədri)
 *  - teacher   (Müəllim / Akademik Mentor)
 *  - member    (Təsdiqlənmiş CMSS Üzvü)
 * Guests / unauthenticated visitors are blocked from operating studio controls or accessing recordings.
 */
(function (global) {
  'use strict';

  const ALLOWED_ROLES = Object.freeze({
    PRESIDENT: 'president',
    CHAIR: 'chair',
    COORDINATOR: 'coordinator',
    TEACHER: 'teacher',
    MEMBER: 'member',
    GUEST: 'guest'
  });

  function normHandle(val) {
    return String(val || '').toLowerCase().replace(/^@/, '').trim();
  }

  const PASSPORT_STORAGE_KEY = 'cmss_biomeet_actor_passport_v1';
  const PASSPORT_SALT = 'CARBOXMOL_BIOINFO_SECURE_SALT_2026_RED_BLUE_TEAM';

  function signPassportPayload(payload) {
    let hash = 0;
    const strToHash = String(payload || '') + PASSPORT_SALT;
    for (let i = 0; i < strToHash.length; i++) {
      hash = ((hash << 5) - hash) + strToHash.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36) + '_' + Math.abs(hash ^ 0x5a5a5a5a).toString(36);
  }

  class BioMeetAccessController {
    /**
     * Resolve the authoritative authenticated identity from verified CMSS sessions.
     * @returns {{
     *   authenticated: boolean,
     *   role: 'president'|'teacher'|'member'|'guest',
     *   ownerKey: string|null,
     *   username: string,
     *   fullName: string,
     *   roleLabel: string,
     *   roleBadge: string,
     *   badgeColor: string,
     *   avatar: string
     * }}
     */
    getCurrentActor() {
      // 1. Exclusive Admin / Founder (highest system authority)
      if ((typeof global.isAdminLoggedIn === 'function' && global.isAdminLoggedIn()) ||
          (typeof global.isPresidentLoggedIn === 'function' && global.isPresidentLoggedIn())) {
        return {
          authenticated: true,
          role: ALLOWED_ROLES.PRESIDENT,
          ownerKey: 'president:suleyman',
          username: 'suleimanhajizadeh',
          fullName: 'Süleyman Hacızadə',
          roleLabel: 'Təsisçi, Koordinator və Sistem İdarəçisi',
          roleBadge: 'Sistem İdarəçisi',
          badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          avatar: 'assets/images/president.jpg'
        };
      }

      // 1b. Appointed Chair (Sədrlər Paneli)
      if (typeof global.isChairLoggedIn === 'function' && global.isChairLoggedIn()) {
        const ch = typeof global.getActiveChair === 'function' ? global.getActiveChair() : null;
        const uname = normHandle((ch && (ch.username || ch.email || ch.id)) || 'chair');
        return {
          authenticated: true,
          role: ALLOWED_ROLES.CHAIR,
          ownerKey: `chair:${uname}`,
          username: uname,
          fullName: (ch && ch.fullName) || 'CMSS Sədri',
          roleLabel: (ch && ch.roleTitle) || 'Sədr',
          roleBadge: 'Sədr',
          badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
          avatar: (ch && ch.photo) || 'assets/images/cmss_logo.png'
        };
      }

      // 2. Official CMSS Coordinator (3-Coordinator Collective Council)
      if (typeof global.isCoordinatorLoggedIn === 'function' && global.isCoordinatorLoggedIn()) {
        const coord = typeof global.getActiveCoordinator === 'function' ? global.getActiveCoordinator() : null;
        const uname = normHandle((coord && (coord.username || coord.email || coord.id)) || 'coordinator');
        const tr = (coord && coord.track) || 'science';
        const isMedia = tr === 'media';
        const isOps = tr === 'operations';
        return {
          authenticated: true,
          role: ALLOWED_ROLES.COORDINATOR,
          coordinatorTrack: tr,
          ownerKey: `coordinator:${uname}`,
          username: uname,
          fullName: (coord && coord.fullName) || 'CMSS Koordinatoru',
          roleLabel: (coord && coord.roleLabel) || (isOps ? 'Təsisçi və Sistem Koordinatoru' : (isMedia ? 'Media Koordinatoru' : 'Elm Koordinatoru')),
          roleBadge: isOps ? 'Sistem Koordinatoru' : (isMedia ? 'Media Koordinatoru' : 'Elm Koordinatoru'),
          badgeColor: isOps
            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
            : (isMedia ? 'bg-purple-500/20 text-purple-300 border-purple-500/40' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'),
          avatar: (coord && coord.photo) || 'assets/images/cmss_logo.png'
        };
      }

      // 3. Academic Teacher / Mentor
      if (typeof global.isTeacherLoggedIn === 'function' && global.isTeacherLoggedIn()) {
        const teacher = typeof global.getActiveTeacher === 'function' ? global.getActiveTeacher() : null;
        const uname = normHandle((teacher && (teacher.username || teacher.email || teacher.id)) || 'teacher');
        const fullName = (teacher && teacher.fullName) || 'Akademik Mentor';
        const avatar = (teacher && teacher.photo)
          ? teacher.photo
          : 'assets/images/cmss_logo.png';
        return {
          authenticated: true,
          role: ALLOWED_ROLES.TEACHER,
          ownerKey: `teacher:${uname}`,
          username: uname,
          fullName,
          roleLabel: 'Müəllim / Mentor',
          roleBadge: 'Müəllim',
          badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
          avatar
        };
      }

      // 4. Verified Active Member
      const member = typeof global.getActiveMember === 'function' ? global.getActiveMember() : null;
      if (member && (member.username || member.email || member.id)) {
        let sessionValid = true;
        if (global.ClubSecurity && typeof global.ClubSecurity.verifySessionToken === 'function') {
          try {
            sessionValid = Boolean(global.ClubSecurity.verifySessionToken('member'));
          } catch (e) {
            sessionValid = true;
          }
        }
        if (sessionValid) {
          const uname = normHandle(member.username || member.email || member.id);
          return {
            authenticated: true,
            role: ALLOWED_ROLES.MEMBER,
            ownerKey: `member:${uname}`,
            username: uname,
            fullName: member.fullName || uname,
            roleLabel: 'CMSS Üzvü',
            roleBadge: 'Üzv',
            badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
            avatar: member.photo || 'assets/images/cmss_logo.png'
          };
        }
      }

      // 5. Unauthenticated Guest (Read-only, zero media/recording/room control)
      return {
        authenticated: false,
        role: ALLOWED_ROLES.GUEST,
        ownerKey: null,
        username: '',
        fullName: 'Qonaq',
        roleLabel: 'Daxil olunmayıb',
        roleBadge: 'Qonaq',
        badgeColor: 'bg-slate-800 text-slate-400 border-slate-700',
        avatar: 'assets/images/cmss_logo.png'
      };
    }

    isAuthorized() {
      return this.getCurrentActor().authenticated;
    }

    /**
     * Write or revoke a signed CMSS identity passport in localStorage so
     * biomeet_yeni_versiya.html (same-origin iframe or new tab) automatically
     * receives and verifies the user's locked identity.
     */
    syncActorPassport() {
      const actor = this.getCurrentActor();
      if (!actor.authenticated || !actor.ownerKey) {
        this._cachedPassport = null;
        try {
          localStorage.removeItem(PASSPORT_STORAGE_KEY);
          sessionStorage.removeItem(PASSPORT_STORAGE_KEY);
        } catch (e) {}
        return null;
      }
      const now = Date.now();
      if (
        this._cachedPassport &&
        this._cachedPassport.actor &&
        this._cachedPassport.actor.ownerKey === actor.ownerKey &&
        this._cachedPassport.actor.role === actor.role &&
        this._cachedPassport.actor.username === actor.username &&
        this._cachedPassport.actor.fullName === actor.fullName &&
        (this._cachedPassport.expiresAt - now) > (6 * 60 * 60 * 1000)
      ) {
        return this._cachedPassport;
      }
      const issuedAt = now;
      const expiresAt = issuedAt + (12 * 60 * 60 * 1000);
      const safeActor = {
        authenticated: true,
        role: actor.role,
        ownerKey: actor.ownerKey,
        username: actor.username,
        fullName: actor.fullName,
        roleLabel: actor.roleLabel,
        roleBadge: actor.roleBadge,
        avatar: actor.avatar || 'assets/images/cmss_logo.png'
      };
      const payload = `${safeActor.role}:${safeActor.ownerKey}:${safeActor.username}:${safeActor.fullName}:${issuedAt}:${expiresAt}`;
      const passport = {
        actor: safeActor,
        issuedAt,
        expiresAt,
        sig: signPassportPayload(payload)
      };
      this._cachedPassport = passport;
      try {
        localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(passport));
      } catch (e) {}
      return passport;
    }

    isModeratorRole() {
      const actor = this.getCurrentActor();
      return actor.authenticated && (
        actor.role === ALLOWED_ROLES.PRESIDENT ||
        actor.role === ALLOWED_ROLES.CHAIR ||
        actor.role === ALLOWED_ROLES.COORDINATOR ||
        actor.role === ALLOWED_ROLES.TEACHER
      );
    }

    /**
     * Assert that the current user is an authenticated Member, Teacher, Coordinator, Chair, or Admin.
     * Shows an actionable login prompt if not authorized.
     * @param {string} [actionName]
     * @returns {boolean}
     */
    requireAuth(actionName = 'BioMeet funksiyaları') {
      const actor = this.getCurrentActor();
      if (actor.authenticated) return true;

      if (typeof global.showToast === 'function') {
        global.showToast(
          `${actionName} yalnız sistemə daxil olmuş CMSS Üzvü, Müəllim, Koordinator, Sədr və ya Sistem İdarəçisi tərəfindən idarə edilə bilər.`,
          'warning'
        );
      }
      this.syncGateUI();
      const gate = typeof document !== 'undefined' ? document.getElementById('biomeetAuthGateBanner') : null;
      if (gate) {
        gate.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }

    /**
     * Strict Recorder-Only Ownership Check:
     * Only the authenticated person (member, teacher, or president) who pressed Record
     * can view, play, download, or delete that recording.
     * @param {object} recordingMeta
     * @returns {boolean}
     */
    canAccessRecording(recordingMeta) {
      if (!recordingMeta) return false;
      const actor = this.getCurrentActor();
      if (!actor.authenticated || !actor.ownerKey) return false;

      if (recordingMeta.ownerKey) {
        return recordingMeta.ownerKey === actor.ownerKey;
      }

      // Backward compatibility for legacy recordings that only stored ownerUsername + ownerRole
      if (recordingMeta.ownerUsername && recordingMeta.ownerRole) {
        return (
          normHandle(recordingMeta.ownerUsername) === actor.username &&
          recordingMeta.ownerRole === actor.role
        );
      }

      // Recordings without explicit owner metadata belong strictly to President audit legacy
      return actor.role === ALLOWED_ROLES.PRESIDENT;
    }

    /**
     * System Administrator, Chairs, Coordinators, and Teachers can open/schedule classes directly.
     * Regular Members MUST submit a permission request first.
     */
    canCreateClassDirectly() {
      const actor = this.getCurrentActor();
      return actor.authenticated && (
        actor.role === ALLOWED_ROLES.PRESIDENT ||
        actor.role === ALLOWED_ROLES.CHAIR ||
        actor.role === ALLOWED_ROLES.COORDINATOR ||
        actor.role === ALLOWED_ROLES.TEACHER
      );
    }

    /**
     * Strict Class Recording Permission (REC):
     * ONLY System Administrator, Chairs, Coordinators, and Teachers
     * can record live BioMeet trainings/classes. Regular Members & Guests cannot record.
     */
    canRecordClass() {
      return this.canCreateClassDirectly();
    }

    /**
     * System Administrator, Chair, Coordinator, Teacher, or the creator of the active live session can terminate it for all.
     * @param {object|null} [activeMeeting]
     */
    canEndMeetingForAll(activeMeeting = null) {
      const actor = this.getCurrentActor();
      if (!actor.authenticated) return false;
      if (
        actor.role === ALLOWED_ROLES.PRESIDENT ||
        actor.role === ALLOWED_ROLES.CHAIR ||
        actor.role === ALLOWED_ROLES.COORDINATOR ||
        actor.role === ALLOWED_ROLES.TEACHER
      ) {
        return true;
      }
      if (activeMeeting && activeMeeting.hostOwnerKey && activeMeeting.hostOwnerKey === actor.ownerKey) {
        return true;
      }
      return false;
    }

    /**
     * Synchronize the BioMeet Auth Gate banner, role identity pill, and studio lock overlay.
     */
    syncGateUI() {
      this.syncActorPassport();
      if (typeof document === 'undefined') return;
      const actor = this.getCurrentActor();

      const gateBanner = document.getElementById('biomeetAuthGateBanner');
      const studioLockOverlay = document.getElementById('biomeetStudioAuthOverlay');
      const actorBadge = document.getElementById('biomeetAuthenticatedActorPill');
      const vaultOwnerBadge = document.getElementById('biomeetVaultOwnerBadge');

      if (gateBanner) {
        gateBanner.classList.toggle('hidden', actor.authenticated);
      }
      if (studioLockOverlay) {
        studioLockOverlay.classList.toggle('hidden', actor.authenticated);
      }
      if (actorBadge) {
        if (actor.authenticated) {
          actorBadge.classList.remove('hidden');
          actorBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400"></span><span>${actor.roleBadge} • ${actor.fullName}</span>`;
        } else {
          actorBadge.classList.add('hidden');
        }
      }
      if (vaultOwnerBadge) {
        vaultOwnerBadge.innerText = actor.authenticated
          ? `Şəxsi Arxiv: ${actor.fullName} (${actor.roleLabel})`
          : 'Yalnız daxil olmuş qeyd müəllifinə açıqdır';
      }

      // Disable/enable interactive studio controls for guests
      const guardedControlIds = [
        'btnToggleVideo',
        'btnToggleAudio',
        'btnToggleScreen',
        'btnStartRecordVideo',
        'btnStartRecordAudio',
        'btnStopRecord',
        'btnRotateRoomLink',
        'btnBioMeetStartNow',
        'btnBioMeetSchedule',
        'btnBioMeetCopyRoomLink'
      ];
      for (const id of guardedControlIds) {
        const btn = document.getElementById(id);
        if (!btn) continue;
        btn.classList.toggle('opacity-50', !actor.authenticated);
        btn.setAttribute('aria-disabled', actor.authenticated ? 'false' : 'true');
      }

      // Role-aware class creation buttons: Members request permission; President/Teacher/Coordinator open directly
      const canDirect = this.canCreateClassDirectly();
      const startNowBtn = document.getElementById('btnBioMeetStartNow');
      const schedBtn = document.getElementById('btnBioMeetSchedule');
      if (startNowBtn) {
        if (actor.authenticated && !canDirect) {
          startNowBtn.classList.add('hidden');
        } else {
          startNowBtn.classList.remove('hidden');
        }
      }
      if (schedBtn) {
        if (actor.authenticated && !canDirect) {
          schedBtn.innerHTML = '<i class="fa-solid fa-hand text-xs"></i> <span>Dərs Yaratmaq Üçün İcazə İstə</span>';
        } else {
          schedBtn.innerHTML = '<i class="fa-solid fa-calendar-plus text-xs"></i> <span>Dərs / Təlim Rezervasiya Et</span>';
        }
      }
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.BioMeetRoles = ALLOWED_ROLES;
  global.CMSS.BioMeetAccessController = BioMeetAccessController;
})(typeof window !== 'undefined' ? window : globalThis);
