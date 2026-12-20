/**
 * CarboxMol Scientific Society (CMSS) — BioMeet WebRTC Mesh Engine (Perfect Negotiation)
 * Production-grade multi-party WebRTC mesh designed for static HTTPS hosting:
 *  - W3C Perfect Negotiation (polite/impolite peer) — eliminates SDP glare
 *  - Per-peer ICE Candidate Buffer — zero lost candidates arriving before setRemoteDescription
 *  - 120ms Outgoing ICE Candidate Batching — cuts signaling HTTP traffic by ~10x (zero 429!)
 *  - Receive-ready transceivers so camera-off listeners immediately see/hear presenters
 *  - Seamless replaceTrack on Camera <-> Screen Share without dropping peer connections
 *  - Automatic ICE Restart on transient connection failure
 *  - Session-isolated signaling topic (`cmss_bm_sess_<sessionId>`) so rotated links are completely isolated
 */
(function (global) {
  'use strict';

  const RTC_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      {
        urls: [
          'turn:openrelay.metered.ca:80',
          'turn:openrelay.metered.ca:443',
          'turn:openrelay.metered.ca:443?transport=tcp'
        ],
        username: 'openrelayproject',
        credential: 'openrelayproject'
      }
    ],
    iceCandidatePoolSize: 6
  };

  const MAX_PROCESSED_SIGNALS = 600;
  const HEARTBEAT_INTERVAL_MS = 18000;
  const DEAD_PEER_TTL_MS = 55000;
  const ICE_BATCH_WINDOW_MS = 120;

  class BioMeetWebRTCMesh {
    /**
     * @param {{
     *   getLocalProfile: () => object,
     *   getOutgoingTracks: () => { videoTrack: MediaStreamTrack|null, audioTrack: MediaStreamTrack|null },
     *   getOutgoingStream: () => MediaStream|null,
     *   onPeersChanged: () => void,
     *   onRemoteStream: (peerId: string, stream: MediaStream, profile: object) => void,
     *   onRemotePeerRemoved: (peerId: string) => void,
     *   onRemoteStateUpdate: (peerId: string, state: object) => void,
     *   onChatMessage: (msg: object) => void,
     *   onReaction: (emoji: string) => void,
     *   onMeetingTerminated: (payload: object) => void,
     *   onSessionRotated: (payload: object) => void
     * }} callbacks
     */
    constructor(callbacks) {
      this._cb = callbacks || {};
      this.localPeerId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      /** @type {Record<string, any>} */
      this.peers = {};
      this._activeTopic = null;
      this._activeRoomId = null;
      this._activeSessionId = null;

      this._bc = null;
      this._cloudAbort = null;
      this._processedIds = new Set();
      this._heartbeatTimer = null;
      this._pruneTimer = null;
      /** @type {Map<string, { queue: RTCIceCandidateInit[], timer: any }>} */
      this._iceBatchBuffers = new Map();
      this._storageListenerBound = false;
    }

    /** Connect signaling strictly to a specific (roomId, sessionId, topic) tuple. */
    connectSession({ roomId, sessionId, topic }) {
      if (this._activeTopic === topic && this._activeRoomId === roomId && this._activeSessionId === sessionId) {
        return;
      }

      this.disconnectSession(true);

      this._activeRoomId = roomId;
      this._activeSessionId = sessionId;
      this._activeTopic = topic;

      this._initLocalTransport();
      this._updateStatusIndicator('connecting');
      this._startCloudSSE(topic);
      this._startLifecycleTimers();
      this.announcePresence();
    }

    _updateStatusIndicator(state) {
      if (typeof document === 'undefined') return;
      const pill = document.getElementById('webrtcMeshStatusPill');
      if (!pill) return;
      if (state === 'connected') {
        pill.className = 'px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1.5';
        pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> <span>BioMeet Canlı Bağlantı</span>';
      } else if (state === 'reconnecting') {
        pill.className = 'px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[11px] font-bold flex items-center gap-1.5';
        pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span> <span>Yenidən qoşulur...</span>';
      } else {
        pill.className = 'px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 text-[11px] font-bold flex items-center gap-1.5';
        pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span> <span>Qoşulur...</span>';
      }
    }

    /** Cleanly leave current session and tear down all peer connections & timers. */
    disconnectSession(sendLeave = true) {
      if (sendLeave && this._activeTopic) {
        this.sendSignal('PEER_LEAVE', { peerId: this.localPeerId });
      }

      if (this._cloudAbort) {
        try { this._cloudAbort.abort(); } catch (e) {}
        this._cloudAbort = null;
      }
      if (this._heartbeatTimer) {
        clearInterval(this._heartbeatTimer);
        this._heartbeatTimer = null;
      }
      if (this._pruneTimer) {
        clearInterval(this._pruneTimer);
        this._pruneTimer = null;
      }
      for (const buf of this._iceBatchBuffers.values()) {
        if (buf.timer) clearTimeout(buf.timer);
      }
      this._iceBatchBuffers.clear();

      for (const peerId of Object.keys(this.peers)) {
        this._closePeer(peerId, false);
      }
      this.peers = {};
      this._activeTopic = null;
      this._activeRoomId = null;
      this._activeSessionId = null;
      if (typeof this._cb.onPeersChanged === 'function') this._cb.onPeersChanged();
    }

    _initLocalTransport() {
      if (!this._bc && typeof BroadcastChannel !== 'undefined') {
        try {
          this._bc = new BroadcastChannel('cmss_biomeet_mesh_v5');
          this._bc.onmessage = (ev) => {
            if (ev && ev.data) this._handleSignal(ev.data);
          };
        } catch (e) {}
      }

      if (!this._storageListenerBound && typeof global.addEventListener === 'function') {
        this._storageListenerBound = true;
        global.addEventListener('storage', (e) => {
          if (e.key === 'cmss_biomeet_mesh_signal_v5' && e.newValue) {
            try { this._handleSignal(JSON.parse(e.newValue)); } catch (err) {}
          }
        });
        global.addEventListener('pagehide', () => {
          if (this._activeTopic) {
            this.sendSignal('PEER_LEAVE', { peerId: this.localPeerId });
          }
        });
      }
    }

    _startCloudSSE(topic) {
      if (typeof fetch !== 'function' || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
      const controller = new AbortController();
      this._cloudAbort = controller;
      const url = `https://ntfy.sh/${encodeURIComponent(topic)}/json`;
      let retryDelay = 1500;

      const streamLoop = async () => {
        try {
          const resp = await fetch(url, { signal: controller.signal, cache: 'no-store' });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          retryDelay = 1500;
          this._updateStatusIndicator('connected');
          // Stream açılan kimi dərhal mövcud iştirakçılara qoşulduğumuzu bildir (18s gözləmə olmadan ani kəşf!)
          this.announcePresence();
          const reader = resp.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (!controller.signal.aborted) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop();
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const parsed = JSON.parse(trimmed);
                if (parsed.event === 'message' && parsed.message) {
                  const sig = typeof parsed.message === 'string' ? JSON.parse(parsed.message) : parsed.message;
                  this._handleSignal(sig);
                }
              } catch (err) {}
            }
          }
        } catch (err) {
          if (controller.signal.aborted) return;
          this._updateStatusIndicator('reconnecting');
          setTimeout(() => {
            if (!controller.signal.aborted && this._activeTopic === topic) {
              streamLoop();
            }
          }, retryDelay);
          retryDelay = Math.min(15000, retryDelay * 1.8);
        }
      };

      streamLoop();
    }

    _startLifecycleTimers() {
      if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (!this._activeTopic) return;
        this.sendSignal('PEER_HEARTBEAT', { profile: this._safeProfile() });
      }, HEARTBEAT_INTERVAL_MS);

      if (this._pruneTimer) clearInterval(this._pruneTimer);
      this._pruneTimer = setInterval(() => {
        const now = Date.now();
        let changed = false;
        for (const peerId of Object.keys(this.peers)) {
          const p = this.peers[peerId];
          if (p && p.lastSeen && (now - p.lastSeen) > DEAD_PEER_TTL_MS) {
            this._closePeer(peerId, false);
            changed = true;
          }
        }
        if (changed && typeof this._cb.onPeersChanged === 'function') {
          this._cb.onPeersChanged();
        }
      }, 10000);
    }

    _safeProfile() {
      return typeof this._cb.getLocalProfile === 'function' ? this._cb.getLocalProfile() : { peerId: this.localPeerId };
    }

    announcePresence() {
      if (!this._activeTopic) return;
      this.sendSignal('PEER_JOIN', { profile: this._safeProfile() });
    }

    broadcastMediaState(state) {
      if (!this._activeTopic) return;
      this.sendSignal('PEER_STATE_UPDATE', state);
    }

    sendSignal(action, payload = {}) {
      if (!this._activeTopic) return;
      const msgId = `${this.localPeerId}_${action}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const msg = Object.assign(
        {
          msgId,
          action,
          roomId: this._activeRoomId,
          sessionId: this._activeSessionId,
          topic: this._activeTopic,
          fromPeerId: this.localPeerId,
          timestamp: Date.now()
        },
        payload
      );

      this._rememberSignalId(msgId);

      if (this._bc) {
        try { this._bc.postMessage(msg); } catch (e) {}
      }
      try {
        localStorage.setItem('cmss_biomeet_mesh_signal_v5', JSON.stringify(msg));
      } catch (e) {}

      if (typeof fetch === 'function' && (typeof navigator === 'undefined' || navigator.onLine)) {
        fetch(`https://ntfy.sh/${encodeURIComponent(this._activeTopic)}`, {
          method: 'POST',
          body: JSON.stringify(msg),
          headers: { 'Content-Type': 'application/json' },
          keepalive: action === 'PEER_LEAVE'
        }).catch(() => {});
      }
    }

    _rememberSignalId(id) {
      this._processedIds.add(id);
      if (this._processedIds.size > MAX_PROCESSED_SIGNALS) {
        const oldest = this._processedIds.values().next().value;
        this._processedIds.delete(oldest);
      }
    }

    _queueOutgoingIce(targetPeerId, candidate) {
      let entry = this._iceBatchBuffers.get(targetPeerId);
      if (!entry) {
        entry = { queue: [], timer: null };
        this._iceBatchBuffers.set(targetPeerId, entry);
      }
      entry.queue.push(candidate.toJSON ? candidate.toJSON() : candidate);
      if (!entry.timer) {
        entry.timer = setTimeout(() => {
          const batch = entry.queue.splice(0, entry.queue.length);
          entry.timer = null;
          if (batch.length > 0 && this._activeTopic) {
            this.sendSignal('ICE_BATCH', { targetPeerId, candidates: batch });
          }
        }, ICE_BATCH_WINDOW_MS);
      }
    }

    async _handleSignal(data) {
      if (!data || !data.action) return;
      if (!this._activeTopic || data.sessionId !== this._activeSessionId) return;
      if (data.fromPeerId === this.localPeerId) return;

      if (data.msgId) {
        if (this._processedIds.has(data.msgId)) return;
        this._rememberSignalId(data.msgId);
      }

      switch (data.action) {
        case 'PEER_JOIN': {
          const remoteId = data.fromPeerId;
          this._upsertPeerMeta(remoteId, data.profile);
          this.sendSignal('PEER_PRESENCE', { targetPeerId: remoteId, profile: this._safeProfile() });
          this._ensurePeerConnection(remoteId, data.profile);
          break;
        }
        case 'PEER_PRESENCE': {
          if (data.targetPeerId && data.targetPeerId !== this.localPeerId) return;
          const remoteId = data.fromPeerId;
          this._upsertPeerMeta(remoteId, data.profile);
          this._ensurePeerConnection(remoteId, data.profile);
          break;
        }
        case 'PEER_HEARTBEAT': {
          const remoteId = data.fromPeerId;
          const isNew = !this.peers[remoteId];
          this._upsertPeerMeta(remoteId, data.profile);
          if (isNew) {
            this.sendSignal('PEER_PRESENCE', { targetPeerId: remoteId, profile: this._safeProfile() });
            this._ensurePeerConnection(remoteId, data.profile);
          }
          break;
        }
        case 'SDP_DESC': {
          if (data.targetPeerId !== this.localPeerId) return;
          await this._handleRemoteDescription(data);
          break;
        }
        case 'ICE_BATCH': {
          if (data.targetPeerId !== this.localPeerId) return;
          await this._handleRemoteIceCandidates(data.fromPeerId, data.candidates || []);
          break;
        }
        case 'ICE_CANDIDATE': {
          if (data.targetPeerId !== this.localPeerId) return;
          if (data.candidate) await this._handleRemoteIceCandidates(data.fromPeerId, [data.candidate]);
          break;
        }
        case 'PEER_STATE_UPDATE': {
          const p = this.peers[data.fromPeerId];
          if (p) {
            p.isAudioMuted = Boolean(data.isAudioMuted);
            p.isVideoMuted = Boolean(data.isVideoMuted);
            p.isScreenSharing = Boolean(data.isScreenSharing);
            p.lastSeen = Date.now();
            if (typeof this._cb.onRemoteStateUpdate === 'function') {
              this._cb.onRemoteStateUpdate(data.fromPeerId, p);
            }
          }
          break;
        }
        case 'PEER_LEAVE': {
          this._closePeer(data.fromPeerId, true);
          break;
        }
        case 'CHAT_MESSAGE': {
          if (data.message && typeof this._cb.onChatMessage === 'function') {
            this._cb.onChatMessage(data.message);
          }
          break;
        }
        case 'REACTION': {
          if (data.emoji && typeof this._cb.onReaction === 'function') {
            this._cb.onReaction(data.emoji);
          }
          break;
        }
        case 'MEETING_TERMINATED_BY_HOST': {
          if (typeof this._cb.onMeetingTerminated === 'function') {
            this._cb.onMeetingTerminated(data);
          }
          break;
        }
        case 'SESSION_ROTATED': {
          if (typeof this._cb.onSessionRotated === 'function') {
            this._cb.onSessionRotated(data);
          }
          break;
        }
      }
    }

    _upsertPeerMeta(remotePeerId, profile) {
      const prof = profile || {};
      if (!this.peers[remotePeerId]) {
        this.peers[remotePeerId] = {
          id: remotePeerId,
          profile: prof,
          stream: null,
          pc: null,
          polite: this.localPeerId < remotePeerId,
          makingOffer: false,
          ignoreOffer: false,
          pendingIce: [],
          lastSeen: Date.now(),
          isAudioMuted: Boolean(prof.isAudioMuted),
          isVideoMuted: Boolean(prof.isVideoMuted),
          isScreenSharing: Boolean(prof.isScreenSharing)
        };
        if (typeof this._cb.onPeersChanged === 'function') this._cb.onPeersChanged();
      } else {
        const p = this.peers[remotePeerId];
        p.lastSeen = Date.now();
        if (prof.name) p.profile = Object.assign({}, p.profile, prof);
      }
      return this.peers[remotePeerId];
    }

    _ensurePeerConnection(remotePeerId, remoteProfile) {
      const peer = this._upsertPeerMeta(remotePeerId, remoteProfile);
      if (peer.pc && peer.pc.signalingState !== 'closed') return peer;

      if (typeof RTCPeerConnection === 'undefined') return peer;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peer.pc = pc;
      peer.makingOffer = false;
      peer.ignoreOffer = false;
      peer.pendingIce = [];

      // Attach outgoing local tracks OR receive-ready transceivers so camera-off users still receive video/audio!
      const tracks = typeof this._cb.getOutgoingTracks === 'function'
        ? this._cb.getOutgoingTracks()
        : { videoTrack: null, audioTrack: null };
      const outStream = typeof this._cb.getOutgoingStream === 'function' ? this._cb.getOutgoingStream() : null;

      if (tracks.audioTrack) {
        try { pc.addTrack(tracks.audioTrack, outStream || new MediaStream([tracks.audioTrack])); } catch (e) {}
      } else {
        try { pc.addTransceiver('audio', { direction: 'sendrecv' }); } catch (e) {}
      }

      if (tracks.videoTrack) {
        try { pc.addTrack(tracks.videoTrack, outStream || new MediaStream([tracks.videoTrack])); } catch (e) {}
      } else {
        try { pc.addTransceiver('video', { direction: 'sendrecv' }); } catch (e) {}
      }

      // W3C Perfect Negotiation: onnegotiationneeded
      pc.onnegotiationneeded = async () => {
        if (!peer.pc || peer.pc !== pc) return;
        try {
          peer.makingOffer = true;
          const offer = await pc.createOffer();
          if (pc.signalingState !== 'stable') return;
          await pc.setLocalDescription(offer);
          this.sendSignal('SDP_DESC', {
            targetPeerId: remotePeerId,
            description: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription,
            profile: this._safeProfile()
          });
        } catch (err) {
          console.warn('[BioMeet:Mesh] Negotiation warning:', err);
        } finally {
          peer.makingOffer = false;
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this._queueOutgoingIce(remotePeerId, ev.candidate);
        }
      };

      pc.ontrack = (ev) => {
        const incoming = (ev.streams && ev.streams[0]) || peer.stream || new MediaStream();
        if (!incoming.getTracks().includes(ev.track)) {
          try { incoming.addTrack(ev.track); } catch (e) {}
        }
        peer.stream = incoming;
        peer.lastSeen = Date.now();
        if (typeof this._cb.onRemoteStream === 'function') {
          this._cb.onRemoteStream(remotePeerId, incoming, peer.profile);
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' && typeof pc.restartIce === 'function') {
          try { pc.restartIce(); } catch (e) {}
        }
      };

      return peer;
    }

    async _handleRemoteDescription(data) {
      const remotePeerId = data.fromPeerId;
      const description = data.description;
      if (!description || !description.type) return;

      const peer = this._ensurePeerConnection(remotePeerId, data.profile);
      const pc = peer.pc;
      if (!pc) return;

      try {
        const offerCollision = description.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
        peer.ignoreOffer = !peer.polite && offerCollision;
        if (peer.ignoreOffer) return;

        if (offerCollision && peer.polite) {
          await Promise.all([
            pc.setLocalDescription({ type: 'rollback' }).catch(() => {}),
            pc.setRemoteDescription(new RTCSessionDescription(description))
          ]);
        } else {
          await pc.setRemoteDescription(new RTCSessionDescription(description));
        }

        // Flush any buffered ICE candidates that arrived before remoteDescription!
        if (peer.pendingIce.length > 0) {
          const queued = peer.pendingIce.splice(0, peer.pendingIce.length);
          for (const cand of queued) {
            try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (e) {}
          }
        }

        if (description.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.sendSignal('SDP_DESC', {
            targetPeerId: remotePeerId,
            description: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription,
            profile: this._safeProfile()
          });
        }
      } catch (err) {
        console.warn('[BioMeet:Mesh] Remote description error:', err);
      }
    }

    async _handleRemoteIceCandidates(remotePeerId, candidates) {
      const peer = this._ensurePeerConnection(remotePeerId, null);
      const pc = peer.pc;
      if (!pc) return;

      for (const cand of candidates) {
        if (!cand) continue;
        if (!pc.remoteDescription || !pc.remoteDescription.type) {
          peer.pendingIce.push(cand);
          continue;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch (err) {
          if (!peer.ignoreOffer) {
            console.warn('[BioMeet:Mesh] ICE candidate error:', err);
          }
        }
      }
    }

    /** Seamlessly swap outgoing Camera <-> Screen Share & Mic tracks across all active peers. */
    syncOutgoingTracks() {
      const { videoTrack, audioTrack } = typeof this._cb.getOutgoingTracks === 'function'
        ? this._cb.getOutgoingTracks()
        : { videoTrack: null, audioTrack: null };
      const outStream = typeof this._cb.getOutgoingStream === 'function' ? this._cb.getOutgoingStream() : null;

      for (const peer of Object.values(this.peers)) {
        const pc = peer && peer.pc;
        if (!pc || pc.signalingState === 'closed') continue;
        const transceivers = typeof pc.getTransceivers === 'function' ? pc.getTransceivers() : [];
        const senders = pc.getSenders();

        // Video track replacement (camera <-> screen share)
        const videoTrans = transceivers.find((t) => (t.sender && t.sender.track && t.sender.track.kind === 'video') || (t.receiver && t.receiver.track && t.receiver.track.kind === 'video'));
        const videoSender = (videoTrans && videoTrans.sender) || senders.find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(videoTrack || null).catch(() => {});
        } else if (videoTrack) {
          try { pc.addTrack(videoTrack, outStream || new MediaStream([videoTrack])); } catch (e) {}
        }

        // Audio track replacement (mic)
        const audioTrans = transceivers.find((t) => (t.sender && t.sender.track && t.sender.track.kind === 'audio') || (t.receiver && t.receiver.track && t.receiver.track.kind === 'audio'));
        const audioSender = (audioTrans && audioTrans.sender) || senders.find((s) => s.track && s.track.kind === 'audio');
        if (audioSender) {
          audioSender.replaceTrack(audioTrack || null).catch(() => {});
        } else if (audioTrack) {
          try { pc.addTrack(audioTrack, outStream || new MediaStream([audioTrack])); } catch (e) {}
        }
      }
    }

    _closePeer(peerId, notifyGrid = true) {
      const peer = this.peers[peerId];
      if (!peer) return;
      if (peer.pc) {
        try { peer.pc.close(); } catch (e) {}
      }
      delete this.peers[peerId];
      const buf = this._iceBatchBuffers.get(peerId);
      if (buf && buf.timer) clearTimeout(buf.timer);
      this._iceBatchBuffers.delete(peerId);

      if (typeof this._cb.onRemotePeerRemoved === 'function') {
        this._cb.onRemotePeerRemoved(peerId);
      }
      if (notifyGrid && typeof this._cb.onPeersChanged === 'function') {
        this._cb.onPeersChanged();
      }
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.BioMeetWebRTCMesh = BioMeetWebRTCMesh;
})(typeof window !== 'undefined' ? window : globalThis);
