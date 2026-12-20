/**
 * CarboxMol Scientific Society (CMSS) — BioMeet Private Recorder Vault
 * Enforces strict recorder-owned recording storage:
 *  - Only the authenticated Member, Teacher, or President who pressed Record owns the recording.
 *  - Recordings are stored durably in local IndexedDB (binary Blob) + owner-tagged metadata.
 *  - Playback, download, and deletion strictly verify ownerKey === currentActor.ownerKey.
 *  - Automatically revokes ObjectURLs to prevent memory leaks after playback.
 */
(function (global) {
  'use strict';

  const AZ_MONTHS = [
    'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun',
    'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'
  ];

  function formatSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDuration(totalSec) {
    const s = Math.max(0, Math.floor(totalSec || 0));
    const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
    const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const secs = String(s % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  }

  class BioMeetRecordingVault {
    /**
     * @param {import('./access-controller').BioMeetAccessController} accessController
     */
    constructor(accessController) {
      this._access = accessController;
      this._activeObjectUrls = new Set();
    }

    _getAllRawRecordings() {
      if (typeof global.getClubData === 'function') {
        const data = global.getClubData();
        return Array.isArray(data.recordings) ? data.recordings : [];
      }
      return [];
    }

    /**
     * Return ONLY recordings strictly owned by the currently authenticated recorder.
     * Guests receive an empty array.
     * @param {'all'|'video'|'audio'} [typeFilter]
     * @param {string} [searchQuery]
     */
    listOwned(typeFilter = 'all', searchQuery = '') {
      if (!this._access.isAuthorized()) return [];

      let list = this._getAllRawRecordings().filter((rec) => this._access.canAccessRecording(rec));

      if (typeFilter && typeFilter !== 'all') {
        list = list.filter((rec) => rec.type === typeFilter);
      }

      const q = String(searchQuery || '').trim().toLowerCase();
      if (q) {
        list = list.filter((rec) =>
          String(rec.title || '').toLowerCase().includes(q) ||
          String(rec.room || '').toLowerCase().includes(q) ||
          String(rec.ownerName || rec.hostName || '').toLowerCase().includes(q) ||
          String(rec.sessionId || rec.meetingCode || '').toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      return list;
    }

    /**
     * Save a completed recording Blob strictly under the authenticated recorder's ownership.
     * @param {{
     *   blob: Blob,
     *   mimeType: string,
     *   extension: string,
     *   recordingType: 'video'|'audio',
     *   durationSeconds: number,
     *   room: { id: string, name: string, badge: string, code: string },
     *   sessionId: string,
     *   meetingTitle?: string,
     *   meetingCode?: string
     * }} params
     */
    async saveOwnedRecording(params) {
      const actor = this._access.getCurrentActor();
      if (!actor.authenticated || !actor.ownerKey || (typeof this._access.canRecordClass === 'function' && !this._access.canRecordClass())) {
        throw new Error('Yalnız Sədr, Koordinatorlar (Elm & Media) və Müəllimlər dərs qeydi saxlaya bilər.');
      }

      const now = new Date();
      const dateStr = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}`;
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const isAudio = params.recordingType === 'audio';
      const ext = params.extension || (String(params.mimeType || '').includes('mp4') ? 'mp4' : 'webm');
      const recId = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const filename = `CMSS_${params.room.id}_${params.sessionId || dateStr}_${recId}.${ext}`;

      const recMeta = {
        id: recId,
        title: params.meetingTitle || `${params.room.name} — ${isAudio ? 'Səsli Qeyd' : 'Video & Ekran Qeydi'}`,
        room: params.room.name,
        roomId: params.room.id,
        sessionId: params.sessionId || '',
        meetingCode: params.meetingCode || params.sessionId || params.room.code,
        ownerKey: actor.ownerKey,
        ownerRole: actor.role,
        ownerUsername: actor.username,
        ownerName: actor.fullName,
        hostName: actor.fullName,
        hostRole: actor.roleLabel,
        type: params.recordingType,
        mimeType: params.mimeType || (isAudio ? 'audio/webm' : 'video/webm'),
        extension: ext,
        filename,
        durationSeconds: Math.max(0, Math.floor(params.durationSeconds || 0)),
        duration: formatDuration(params.durationSeconds),
        sizeBytes: params.blob ? params.blob.size : 0,
        sizeFormatted: formatSize(params.blob ? params.blob.size : 0),
        date: `${now.getDate()} ${AZ_MONTHS[now.getMonth()]} ${now.getFullYear()}`,
        time: timeStr,
        timestamp: Date.now(),
        tags: [params.room.badge || 'BioMeet', isAudio ? 'Səsli Qeyd' : 'Video & Ekran', actor.roleLabel],
        summary: `${actor.fullName} (${actor.roleLabel}) tərəfindən yalnız öz şəxsi arxivində saxlanılan canlı sessiya qeydi.`
      };

      if (global.ClubDatabase && typeof global.ClubDatabase.saveRecording === 'function') {
        await global.ClubDatabase.saveRecording(recMeta, params.blob);
      } else if (typeof global.getClubData === 'function' && typeof global.saveClubData === 'function') {
        const clubData = global.getClubData();
        clubData.recordings = clubData.recordings || [];
        clubData.recordings.unshift(recMeta);
        global.saveClubData(clubData);
      }

      return recMeta;
    }

    /**
     * Retrieve a recording metadata + Blob ONLY if owned by the currently authenticated user.
     * @param {string} recId
     */
    async getOwnedRecordingWithBlob(recId) {
      if (!this._access.requireAuth('Qeydlərə giriş')) return null;

      const rec = this._getAllRawRecordings().find((r) => r && r.id === recId);
      if (!rec) return null;

      if (!this._access.canAccessRecording(rec)) {
        if (typeof global.showToast === 'function') {
          global.showToast('Bu qeyd yalnız onu yazan şəxsin (Sədr / Müəllim / Üzv) şəxsi arxivinə məxsusdur.', 'error');
        }
        return null;
      }

      let blob = null;
      if (global.ClubDatabase && typeof global.ClubDatabase.getRecordingBlob === 'function') {
        blob = await global.ClubDatabase.getRecordingBlob(recId);
      }
      return { meta: rec, blob };
    }

    /**
     * Delete a recording ONLY if owned by the currently authenticated recorder.
     * @param {string} recId
     */
    async deleteOwnedRecording(recId) {
      if (!this._access.requireAuth('Qeydin silinməsi')) return false;

      const rec = this._getAllRawRecordings().find((r) => r && r.id === recId);
      if (!rec) return false;

      if (!this._access.canAccessRecording(rec)) {
        if (typeof global.showToast === 'function') {
          global.showToast('Yalnız öz yazdığınız qeydləri silə bilərsiniz.', 'error');
        }
        return false;
      }

      if (global.ClubDatabase && typeof global.ClubDatabase.deleteRecording === 'function') {
        await global.ClubDatabase.deleteRecording(recId);
      } else if (typeof global.getClubData === 'function' && typeof global.saveClubData === 'function') {
        const data = global.getClubData();
        data.recordings = (data.recordings || []).filter((r) => r.id !== recId);
        global.saveClubData(data);
      }
      return true;
    }

    createTrackedObjectUrl(blob) {
      const url = URL.createObjectURL(blob);
      this._activeObjectUrls.add(url);
      return url;
    }

    revokeObjectUrl(url) {
      if (!url) return;
      try { URL.revokeObjectURL(url); } catch (e) {}
      this._activeObjectUrls.delete(url);
    }

    revokeAllObjectUrls() {
      for (const url of this._activeObjectUrls) {
        try { URL.revokeObjectURL(url); } catch (e) {}
      }
      this._activeObjectUrls.clear();
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.BioMeetRecordingVault = BioMeetRecordingVault;
})(typeof window !== 'undefined' ? window : globalThis);
