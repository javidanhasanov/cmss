/**
 * CarboxMol Scientific Society (CMSS) — BioMeet Media & Broadcast Recording Compositor
 * Manages:
 *  - Decoupled Camera/Mic stream & Screen Share stream (screen share NEVER drops microphone!)
 *  - AudioContext multi-party mixer (local mic + screen/system audio + all remote peers' voices)
 *  - Zero-freeze 1280x720 Canvas video compositor so toggling Camera <-> Screen Share mid-recording
 *    never freezes, blackens, or interrupts MediaRecorder
 *  - Cross-OS MediaRecorder MIME negotiation (Chrome/Firefox WebM + Safari/iPadOS MP4)
 *  - Clean real-time audio waveform visualizer with automatic RAF teardown
 */
(function (global) {
  'use strict';

  const VIDEO_MIME_CANDIDATES = [
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=h264,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' }
  ];

  const AUDIO_MIME_CANDIDATES = [
    { mime: 'audio/webm;codecs=opus', ext: 'webm' },
    { mime: 'audio/webm', ext: 'webm' },
    { mime: 'audio/mp4', ext: 'mp4' },
    { mime: 'audio/ogg;codecs=opus', ext: 'ogg' }
  ];

  class BioMeetMediaCompositor {
    constructor() {
      /** @type {MediaStream|null} */
      this.cameraStream = null;
      /** @type {MediaStream|null} */
      this.screenStream = null;
      this.isVideoMuted = false;
      this.isAudioMuted = false;
      this.isScreenSharing = false;

      // Multi-party Audio Mixer
      this._mixCtx = null;
      this._mixDest = null;
      /** @type {Map<string, MediaStreamAudioSourceNode>} */
      this._audioSources = new Map();

      // Zero-Freeze Canvas Video Compositor (for recording)
      this._compCanvas = null;
      this._compCtx = null;
      this._compRaf = null;
      this._compTimer = null;
      this._compStream = null;
      this._camVideoEl = null;
      this._screenVideoEl = null;

      // Waveform Visualizer
      this._vizCtx = null;
      this._vizAnalyser = null;
      this._vizRaf = null;

      // MediaRecorder state
      this.mediaRecorder = null;
      this.isRecording = false;
      this.recordingType = 'video';
      this.recordedChunks = [];
      this.recordingSeconds = 0;
      this._recTimer = null;
      this._negotiatedFormat = { mime: 'video/webm', ext: 'webm' };
    }

    /** Negotiate best supported MediaRecorder MIME across Chrome, Firefox, Edge, Safari, iPadOS. */
    negotiateMimeType(type = 'video') {
      const candidates = type === 'audio' ? AUDIO_MIME_CANDIDATES : VIDEO_MIME_CANDIDATES;
      if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
        for (const c of candidates) {
          try {
            if (MediaRecorder.isTypeSupported(c.mime)) return c;
          } catch (e) {}
        }
      }
      return type === 'audio'
        ? { mime: '', ext: 'webm' }
        : { mime: '', ext: 'webm' };
    }

    /**
     * Acquire local Camera + Microphone with graceful progressive fallbacks.
     * Preserves any active Screen Share cleanly.
     */
    async startCameraAndMic({ audioOnly = false } = {}) {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        throw new Error('Bu brauzer kamera/mikrofon API-ni dəstəkləmir (HTTPS tələb olunur).');
      }

      this._stopStreamTracks(this.cameraStream);
      this.cameraStream = null;

      let stream = null;
      if (audioOnly) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false
        });
      } else {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          });
        } catch (errHD) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          } catch (errBoth) {
            try {
              stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              if (typeof global.showToast === 'function') {
                global.showToast('Kamera tapılmadı, yalnız mikrofon aktivləşdirildi.', 'info');
              }
            } catch (errAudio) {
              stream = await navigator.mediaDevices.getUserMedia({ video: true });
              if (typeof global.showToast === 'function') {
                global.showToast('Mikrofon tapılmadı, yalnız kamera aktivləşdirildi.', 'info');
              }
            }
          }
        }
      }

      this.cameraStream = stream;
      this.isVideoMuted = stream.getVideoTracks().length === 0;
      this.isAudioMuted = stream.getAudioTracks().length === 0;

      // Feed camera/mic into audio mixer + visualizer + hidden compositor video element
      this._attachAudioSource('local-mic', stream);
      this._bindHelperVideo('_camVideoEl', stream);
      if (stream.getAudioTracks().length > 0) {
        this.initAudioVisualizer(stream);
      }

      this.syncPreviewElement();
      return stream;
    }

    /** Toggle camera video track without touching microphone or screen share. */
    async toggleVideo() {
      if (!this.cameraStream || this.cameraStream.getVideoTracks().length === 0) {
        await this.startCameraAndMic({ audioOnly: false });
        return !this.isVideoMuted;
      }
      const track = this.cameraStream.getVideoTracks()[0];
      track.enabled = !track.enabled;
      this.isVideoMuted = !track.enabled;
      this.syncPreviewElement();
      return !this.isVideoMuted;
    }

    /** Toggle microphone track without touching camera or screen share. */
    async toggleAudio() {
      if (!this.cameraStream || this.cameraStream.getAudioTracks().length === 0) {
        await this.startCameraAndMic({ audioOnly: true });
        return !this.isAudioMuted;
      }
      const track = this.cameraStream.getAudioTracks()[0];
      track.enabled = !track.enabled;
      this.isAudioMuted = !track.enabled;
      return !this.isAudioMuted;
    }

    /**
     * Start Screen Sharing WITHOUT disrupting existing microphone or camera stream.
     * @param {() => void} onSystemEnded Called when user clicks browser's native "Stop Sharing" button.
     */
    async startScreenShare(onSystemEnded) {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
        throw new Error('Bu cihazda/brauzerdə ekran paylaşımı dəstəklənmir.');
      }

      // Ensure microphone is available if user hasn't opened mic yet (best-effort, non-fatal)
      if (!this.cameraStream) {
        try {
          await this.startCameraAndMic({ audioOnly: true });
        } catch (e) {}
      }

      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always', frameRate: { ideal: 30, max: 30 } },
        audio: true
      });

      this._stopStreamTracks(this.screenStream);
      this.screenStream = screenStream;
      this.isScreenSharing = true;

      this._attachAudioSource('local-screen', screenStream);
      this._bindHelperVideo('_screenVideoEl', screenStream);
      this.syncPreviewElement();

      const videoTrack = screenStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stopScreenShare();
          if (typeof onSystemEnded === 'function') onSystemEnded();
        };
      }

      return screenStream;
    }

    /** Stop Screen Sharing cleanly and immediately restore camera preview without re-prompting. */
    stopScreenShare() {
      this._detachAudioSource('local-screen');
      this._stopStreamTracks(this.screenStream);
      this.screenStream = null;
      this.isScreenSharing = false;
      if (this._screenVideoEl) {
        this._screenVideoEl.srcObject = null;
      }
      this.syncPreviewElement();
    }

    /** Get the authoritative outgoing tracks for WebRTC peer senders (Screen video + Mic audio). */
    getOutgoingTracks() {
      const videoTrack = (this.isScreenSharing && this.screenStream && this.screenStream.getVideoTracks()[0])
        || (this.cameraStream && this.cameraStream.getVideoTracks()[0])
        || null;
      const audioTrack = (this.cameraStream && this.cameraStream.getAudioTracks()[0])
        || (this.screenStream && this.screenStream.getAudioTracks()[0])
        || null;
      return { videoTrack, audioTrack };
    }

    /** Build a combined MediaStream reflecting current outgoing video + audio tracks. */
    getOutgoingStream() {
      const { videoTrack, audioTrack } = this.getOutgoingTracks();
      const tracks = [];
      if (videoTrack) tracks.push(videoTrack);
      if (audioTrack) tracks.push(audioTrack);
      return tracks.length > 0 ? new MediaStream(tracks) : null;
    }

    /** Attach a remote participant's audio stream into the broadcast recording mixer. */
    attachRemotePeerAudio(peerId, stream) {
      if (!peerId || !stream) return;
      this._attachAudioSource(`peer:${peerId}`, stream);
    }

    /** Detach a remote participant's audio stream when they leave. */
    detachRemotePeerAudio(peerId) {
      if (!peerId) return;
      this._detachAudioSource(`peer:${peerId}`);
    }

    _ensureAudioMixer() {
      if (this._mixCtx && this._mixDest) {
        if (this._mixCtx.state === 'suspended') {
          this._mixCtx.resume().catch(() => {});
        }
        return true;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        this._mixCtx = new AudioCtx();
        this._mixDest = this._mixCtx.createMediaStreamDestination();
        if (this._mixCtx.state === 'suspended') {
          this._mixCtx.resume().catch(() => {});
        }
        return true;
      } catch (e) {
        return false;
      }
    }

    _attachAudioSource(key, stream) {
      if (!stream || stream.getAudioTracks().length === 0) return;
      if (!this._ensureAudioMixer()) return;
      this._detachAudioSource(key);
      try {
        const audioOnlyStream = new MediaStream(stream.getAudioTracks());
        const src = this._mixCtx.createMediaStreamSource(audioOnlyStream);
        src.connect(this._mixDest);
        this._audioSources.set(key, src);
      } catch (e) {}
    }

    _detachAudioSource(key) {
      const prev = this._audioSources.get(key);
      if (prev) {
        try { prev.disconnect(); } catch (e) {}
        this._audioSources.delete(key);
      }
    }

    _bindHelperVideo(prop, stream) {
      if (typeof document === 'undefined') return;
      if (!this[prop]) {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.autoplay = true;
        this[prop] = v;
      }
      this[prop].srcObject = stream;
      this[prop].play().catch(() => {});
    }

    syncPreviewElement() {
      if (typeof document === 'undefined') return;
      const preview = document.getElementById('biomeetVideoPreview');
      if (!preview) return;
      const targetStream = (this.isScreenSharing && this.screenStream)
        ? this.screenStream
        : this.cameraStream;
      if (preview.srcObject !== targetStream) {
        preview.srcObject = targetStream || null;
      }
      if (targetStream) {
        preview.classList.toggle('object-contain', this.isScreenSharing);
        preview.classList.toggle('object-cover', !this.isScreenSharing);
        preview.play().catch(() => {});
      }
    }

    /**
     * Build a resilient, zero-freeze 1280x720 Canvas video compositor stream for Video Recording.
     * Seamlessly switches between Screen Share (+ bottom-right Camera PiP), Camera, and CMSS Audio Slate.
     */
    _startVideoCompositor(roomName) {
      this._stopVideoCompositor();
      if (typeof document === 'undefined') return null;

      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d', { alpha: false });
      this._compCanvas = canvas;
      this._compCtx = ctx;

      const drawFrame = () => {
        if (!this._compCtx) return;
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#040a0d';
        ctx.fillRect(0, 0, w, h);

        const screenReady = this.isScreenSharing && this._screenVideoEl && this._screenVideoEl.readyState >= 2 && this._screenVideoEl.videoWidth > 0;
        const camReady = !this.isVideoMuted && this._camVideoEl && this._camVideoEl.readyState >= 2 && this._camVideoEl.videoWidth > 0;

        if (screenReady) {
          this._drawLetterboxed(ctx, this._screenVideoEl, 0, 0, w, h);
          // Optional Picture-in-Picture Camera overlay in bottom-right corner
          if (camReady) {
            const pipW = 240;
            const pipH = 135;
            const px = w - pipW - 20;
            const py = h - pipH - 20;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(px - 3, py - 3, pipW + 6, pipH + 6);
            this._drawCover(ctx, this._camVideoEl, px, py, pipW, pipH);
          }
        } else if (camReady) {
          this._drawCover(ctx, this._camVideoEl, 0, 0, w, h);
        } else {
          // Branded CMSS Studio audio-only slate
          const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 620);
          grad.addColorStop(0, '#0f2933');
          grad.addColorStop(1, '#040a0d');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#2dd4bf';
          ctx.font = 'bold 34px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CarboxMol Scientific Society (CMSS)', w / 2, h / 2 - 18);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 22px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillText(roomName || 'BioMeet Live Studio', w / 2, h / 2 + 24);
        }

        // Subtle live REC watermark pill
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(18, 16, 330, 34);
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(34, 33, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 14px monospace';
        ctx.textAlign = 'left';
        const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        ctx.fillText(`CMSS BioMeet • ${ts}`, 48, 38);
      };

      // Use setInterval at 30fps instead of rAF so recording stays active even when user switches tabs during screen share!
      drawFrame();
      this._compTimer = setInterval(drawFrame, 33);

      try {
        this._compStream = canvas.captureStream(30);
        return this._compStream;
      } catch (e) {
        return null;
      }
    }

    _drawLetterboxed(ctx, video, x, y, w, h) {
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      const scale = Math.min(w / vw, h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }

    _drawCover(ctx, video, x, y, w, h) {
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      const scale = Math.max(w / vw, h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
    }

    _stopVideoCompositor() {
      if (this._compTimer) {
        clearInterval(this._compTimer);
        this._compTimer = null;
      }
      if (this._compRaf) {
        cancelAnimationFrame(this._compRaf);
        this._compRaf = null;
      }
      this._stopStreamTracks(this._compStream);
      this._compStream = null;
      this._compCanvas = null;
      this._compCtx = null;
    }

    /**
     * Start cross-OS MediaRecorder capturing mixed multi-party audio + zero-freeze video/screen.
     * @param {{
     *   type: 'video'|'audio',
     *   roomName: string,
     *   onTick: (formatted: string, seconds: number) => void,
     *   onComplete: (result: { blob: Blob, mimeType: string, extension: string, durationSeconds: number, type: 'video'|'audio' }) => void
     * }} opts
     */
    async startRecording({ type = 'video', roomName = 'BioMeet', onTick, onComplete }) {
      if (this.isRecording) return;
      if (typeof MediaRecorder === 'undefined') {
        throw new Error('Bu brauzer MediaRecorder texnologiyasını dəstəkləmir.');
      }

      this.recordingType = type;

      // Ensure local media is available
      if (type === 'audio') {
        if (!this.cameraStream && !this.screenStream) {
          await this.startCameraAndMic({ audioOnly: true });
        }
      } else {
        if (!this.cameraStream && !this.screenStream) {
          await this.startCameraAndMic({ audioOnly: false });
        }
      }

      // Refresh audio mixer bindings for active streams
      this._ensureAudioMixer();
      if (this.cameraStream) this._attachAudioSource('local-mic', this.cameraStream);
      if (this.screenStream) this._attachAudioSource('local-screen', this.screenStream);

      const tracks = [];
      if (type === 'video') {
        const compStream = this._startVideoCompositor(roomName);
        if (compStream && compStream.getVideoTracks().length > 0) {
          tracks.push(compStream.getVideoTracks()[0]);
        } else {
          const fallbackVideo = this.getOutgoingTracks().videoTrack;
          if (fallbackVideo) tracks.push(fallbackVideo);
        }
      }

      // Prefer mixed multi-party audio track; fall back to direct local audio track
      if (this._mixDest && this._mixDest.stream.getAudioTracks().length > 0 && this._audioSources.size > 0) {
        tracks.push(this._mixDest.stream.getAudioTracks()[0]);
      } else {
        const fallbackAudio = this.getOutgoingTracks().audioTrack;
        if (fallbackAudio) tracks.push(fallbackAudio);
      }

      if (tracks.length === 0) {
        this._stopVideoCompositor();
        throw new Error('Yazmaq üçün aktiv audio və ya video axını tapılmadı.');
      }

      const recordStream = new MediaStream(tracks);
      const format = this.negotiateMimeType(type);
      this._negotiatedFormat = format;
      this.recordedChunks = [];

      const recOptions = {};
      if (format.mime) recOptions.mimeType = format.mime;
      if (type === 'video') recOptions.videoBitsPerSecond = 1_050_000;
      recOptions.audioBitsPerSecond = 64_000;

      let recorder;
      try {
        recorder = new MediaRecorder(recordStream, recOptions);
      } catch (e) {
        recorder = new MediaRecorder(recordStream);
      }

      this.mediaRecorder = recorder;
      this.recordingSeconds = 0;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = this.recordingSeconds;
        this._stopRecTimer();
        this._stopVideoCompositor();
        this.isRecording = false;
        const actualMime = recorder.mimeType || format.mime || (type === 'audio' ? 'audio/webm' : 'video/webm');
        const actualExt = actualMime.includes('mp4') ? 'mp4' : (actualMime.includes('ogg') ? 'ogg' : 'webm');
        const blob = new Blob(this.recordedChunks, { type: actualMime });
        this.recordedChunks = [];
        if (typeof onComplete === 'function') {
          onComplete({
            blob,
            mimeType: actualMime,
            extension: actualExt,
            durationSeconds: elapsed,
            type
          });
        }
      };

      recorder.start(2000);
      this.isRecording = true;

      if (typeof onTick === 'function') onTick('00:00:00', 0);
      this._recTimer = setInterval(() => {
        this.recordingSeconds++;
        const hrs = String(Math.floor(this.recordingSeconds / 3600)).padStart(2, '0');
        const mins = String(Math.floor((this.recordingSeconds % 3600) / 60)).padStart(2, '0');
        const secs = String(this.recordingSeconds % 60).padStart(2, '0');
        if (typeof onTick === 'function') onTick(`${hrs}:${mins}:${secs}`, this.recordingSeconds);
      }, 1000);
    }

    /**
     * Purpose-built Class Tab + Microphone Recorder for BioMeet Pro Live Trainings:
     * Captures the BioMeet Pro Live Class tab (video + all participants' tab audio) AND mixes the
     * host's local microphone via AudioContext — zero webcam conflict & zero background-tab freeze!
     */
    async startClassTabRecording({ type = 'video', roomName = 'BioMeet', onTick, onComplete }) {
      if (this.isRecording) return;
      if (typeof MediaRecorder === 'undefined') {
        throw new Error('Bu brauzer MediaRecorder texnologiyasını dəstəkləmir.');
      }

      this.recordingType = type;
      let displayStream = null;
      let micStream = null;

      if (type === 'video') {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
          throw new Error('Bu cihazda ekran/tab yazma (getDisplayMedia) dəstəklənmir. Zəhmət olmasa kompüter brauzerindən (Chrome, Edge, Brave və ya Firefox) istifadə edin.');
        }
        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            displaySurface: 'browser',
            frameRate: { ideal: 20, max: 24 },
            width: { max: 1920 },
            height: { max: 1080 },
            cursor: 'always'
          },
          audio: true,
          preferCurrentTab: false
        });
      } else {
        // Audio-only: optionally capture tab audio (for everyone's voice), or fall back to microphone only
        if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
          try {
            displayStream = await navigator.mediaDevices.getDisplayMedia({
              video: { displaySurface: 'browser', frameRate: { ideal: 5, max: 10 } },
              audio: true,
              preferCurrentTab: false
            });
          } catch (e) {
            displayStream = null;
          }
        }
      }

      // Best-effort local microphone capture so recorder's own voice is mixed cleanly alongside BioMeet Pro tab audio
      if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false
          });
        } catch (e) {
          micStream = null;
        }
      }

      const tabAudioTracks = displayStream ? displayStream.getAudioTracks() : [];
      const micAudioTracks = micStream ? micStream.getAudioTracks() : [];
      const videoTracks = (type === 'video' && displayStream) ? displayStream.getVideoTracks() : [];

      if (type === 'video' && videoTracks.length === 0) {
        this._stopStreamTracks(displayStream);
        this._stopStreamTracks(micStream);
        throw new Error('Video qeydi üçün BioMeet Pro dərs tabı və ya ekran seçilmədi.');
      }
      if (type === 'audio' && tabAudioTracks.length === 0 && micAudioTracks.length === 0) {
        this._stopStreamTracks(displayStream);
        this._stopStreamTracks(micStream);
        throw new Error('Səsli qeyd üçün mikrofon və ya tab səsi icazəsi verilmədi.');
      }

      // Mix Tab Audio + Local Mic cleanly via AudioContext
      let mixedAudioTrack = null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      let tempMixCtx = null;
      if (AudioCtx && (tabAudioTracks.length > 0 || micAudioTracks.length > 0)) {
        try {
          tempMixCtx = new AudioCtx();
          if (tempMixCtx.state === 'suspended') {
            await tempMixCtx.resume().catch(() => {});
          }
          const dest = tempMixCtx.createMediaStreamDestination();
          if (tabAudioTracks.length > 0) {
            tempMixCtx.createMediaStreamSource(new MediaStream(tabAudioTracks)).connect(dest);
          }
          if (micAudioTracks.length > 0) {
            tempMixCtx.createMediaStreamSource(new MediaStream(micAudioTracks)).connect(dest);
          }
          mixedAudioTrack = dest.stream.getAudioTracks()[0] || null;
        } catch (e) {
          mixedAudioTrack = tabAudioTracks[0] || micAudioTracks[0] || null;
        }
      } else {
        mixedAudioTrack = tabAudioTracks[0] || micAudioTracks[0] || null;
      }

      const finalTracks = [];
      if (type === 'video' && videoTracks[0]) finalTracks.push(videoTracks[0]);
      if (mixedAudioTrack) finalTracks.push(mixedAudioTrack);

      const recordStream = new MediaStream(finalTracks);
      const format = this.negotiateMimeType(type);
      this._negotiatedFormat = format;
      this.recordedChunks = [];

      const recOptions = {};
      if (format.mime) recOptions.mimeType = format.mime;
      if (type === 'video') recOptions.videoBitsPerSecond = 1_050_000;
      recOptions.audioBitsPerSecond = 64_000;

      let recorder;
      try {
        recorder = new MediaRecorder(recordStream, recOptions);
      } catch (e) {
        recorder = new MediaRecorder(recordStream);
      }

      this.mediaRecorder = recorder;
      this.recordingSeconds = 0;

      // Auto-stop cleanly if host clicks the browser's native "Stop sharing" button
      const watchTrack = (displayStream && displayStream.getVideoTracks()[0]) || null;
      if (watchTrack) {
        watchTrack.onended = () => {
          if (this.isRecording) this.stopRecording();
        };
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = this.recordingSeconds;
        this._stopRecTimer();
        this.isRecording = false;
        this._stopStreamTracks(displayStream);
        this._stopStreamTracks(micStream);
        if (tempMixCtx) {
          try { tempMixCtx.close(); } catch (e) {}
        }
        const actualMime = recorder.mimeType || format.mime || (type === 'audio' ? 'audio/webm' : 'video/webm');
        const actualExt = actualMime.includes('mp4') ? 'mp4' : (actualMime.includes('ogg') ? 'ogg' : 'webm');
        const blob = new Blob(this.recordedChunks, { type: actualMime });
        this.recordedChunks = [];
        if (typeof onComplete === 'function') {
          onComplete({
            blob,
            mimeType: actualMime,
            extension: actualExt,
            durationSeconds: elapsed,
            type
          });
        }
      };

      recorder.start(2000);
      this.isRecording = true;

      if (typeof onTick === 'function') onTick('00:00:00', 0);
      this._recTimer = setInterval(() => {
        this.recordingSeconds++;
        const hrs = String(Math.floor(this.recordingSeconds / 3600)).padStart(2, '0');
        const mins = String(Math.floor((this.recordingSeconds % 3600) / 60)).padStart(2, '0');
        const secs = String(this.recordingSeconds % 60).padStart(2, '0');
        if (typeof onTick === 'function') onTick(`${hrs}:${mins}:${secs}`, this.recordingSeconds);
      }, 1000);
    }

    stopRecording() {
      if (!this.isRecording || !this.mediaRecorder) return false;
      try {
        if (this.mediaRecorder.state !== 'inactive') {
          this.mediaRecorder.stop();
        }
      } catch (e) {}
      this.isRecording = false;
      this._stopRecTimer();
      return true;
    }

    _stopRecTimer() {
      if (this._recTimer) {
        clearInterval(this._recTimer);
        this._recTimer = null;
      }
    }

    /** Live audio waveform visualizer with clean shutdown on stop. */
    initAudioVisualizer(stream) {
      this.stopAudioVisualizer();
      if (typeof document === 'undefined' || !stream || stream.getAudioTracks().length === 0) return;
      const canvas = document.getElementById('biomeetAudioCanvas');
      if (!canvas) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this._vizCtx = new AudioCtx();
        const src = this._vizCtx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
        this._vizAnalyser = this._vizCtx.createAnalyser();
        this._vizAnalyser.fftSize = 64;
        src.connect(this._vizAnalyser);

        const bufLen = this._vizAnalyser.frequencyBinCount;
        const data = new Uint8Array(bufLen);
        const ctx = canvas.getContext('2d');

        const draw = () => {
          if (!this._vizAnalyser) return;
          this._vizRaf = requestAnimationFrame(draw);
          if (document.hidden) return;
          this._vizAnalyser.getByteFrequencyData(data);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const barW = (canvas.width / bufLen) * 1.5;
          let x = 0;
          for (let i = 0; i < bufLen; i++) {
            const v = data[i] / 255;
            const barH = v * canvas.height;
            ctx.fillStyle = `rgba(45, 212, 191, ${Math.min(1, v + 0.22)})`;
            ctx.fillRect(x, canvas.height - barH, barW, barH);
            x += barW + 2;
          }
        };
        draw();
      } catch (e) {}
    }

    stopAudioVisualizer() {
      if (this._vizRaf) {
        cancelAnimationFrame(this._vizRaf);
        this._vizRaf = null;
      }
      if (this._vizCtx) {
        try { this._vizCtx.close(); } catch (e) {}
        this._vizCtx = null;
      }
      this._vizAnalyser = null;
    }

    stopAllMedia() {
      if (this.isRecording) this.stopRecording();
      this._stopVideoCompositor();
      this.stopAudioVisualizer();
      this._detachAudioSource('local-mic');
      this._detachAudioSource('local-screen');
      this._stopStreamTracks(this.cameraStream);
      this._stopStreamTracks(this.screenStream);
      this.cameraStream = null;
      this.screenStream = null;
      this.isScreenSharing = false;
      this.isVideoMuted = false;
      this.isAudioMuted = false;
      if (this._camVideoEl) this._camVideoEl.srcObject = null;
      if (this._screenVideoEl) this._screenVideoEl.srcObject = null;
      this.syncPreviewElement();
    }

    _stopStreamTracks(stream) {
      if (!stream) return;
      try {
        stream.getTracks().forEach((t) => {
          try { t.stop(); } catch (e) {}
        });
      } catch (e) {}
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.BioMeetMediaCompositor = BioMeetMediaCompositor;
})(typeof window !== 'undefined' ? window : globalThis);
