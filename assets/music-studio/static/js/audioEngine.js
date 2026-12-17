/**
 * Web Audio API 多轨多片段精准实时混音引擎
 * - 缓存解码 AudioBuffer，任意切块 100 段也零重复解码
 * - 播放中实时热切换 Mute / Solo / 轨道音量，毫秒级无卡顿 A/B 盲听对比
 * - 精确还原每个片段的 sourceStart、duration、volume、fadeIn、fadeOut
 * - 输出左右双声道实时 VU 电平
 */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.splitter = null;
    this.analyserL = null;
    this.analyserR = null;
    this.bufL = null;
    this.bufR = null;

    this.buffers = new Map();      // mediaId -> AudioBuffer
    this.pending = new Map();      // mediaId -> Promise<AudioBuffer>
    this.activeSources = [];       // AudioBufferSourceNode[]
    this.trackGains = new Map();   // trackId -> GainNode
    this.masterVolume = 1.0;

    this.isPlaying = false;
    this.playStartCtxTime = 0;
    this.playStartTimelineTime = 0;
    this._smoothL = 0;
    this._smoothR = 0;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ sampleRate: 48000 });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      // 轻度防削波保护
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -1.5;
      this.compressor.knee.value = 3;
      this.compressor.ratio.value = 12;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.08;

      this.splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 512;
      this.analyserR.fftSize = 512;
      this.bufL = new Float32Array(this.analyserL.fftSize);
      this.bufR = new Float32Array(this.analyserR.fftSize);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this.compressor.connect(this.splitter);
      this.splitter.connect(this.analyserL, 0);
      this.splitter.connect(this.analyserR, 1);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(2.0, Number(vol) || 0));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.015);
    }
  }

  async ensureBuffer(mediaId, streamUrl) {
    if (this.buffers.has(mediaId)) {
      return this.buffers.get(mediaId);
    }
    if (this.pending.has(mediaId)) {
      return this.pending.get(mediaId);
    }
    this._ensureContext();
    const p = (async () => {
      const resp = await fetch(streamUrl);
      if (!resp.ok) throw new Error(`音频加载失败 (${resp.status})`);
      const arr = await resp.arrayBuffer();
      const audioBuf = await this.ctx.decodeAudioData(arr);
      this.buffers.set(mediaId, audioBuf);
      this.pending.delete(mediaId);
      return audioBuf;
    })().catch((err) => {
      this.pending.delete(mediaId);
      throw err;
    });
    this.pending.set(mediaId, p);
    return p;
  }

  hasBuffer(mediaId) {
    return this.buffers.has(mediaId);
  }

  /**
   * 播放中途实时更新各轨道 Mute / Solo / Volume，零停顿切歌盲听。
   */
  updateTrackMix(tracks) {
    if (!this.ctx) return;
    const hasSolo = tracks.some((t) => t.solo && !t.muted);
    const now = this.ctx.currentTime;
    for (const track of tracks) {
      const node = this.trackGains.get(track.id);
      if (!node) continue;
      const audible = !track.muted && (!hasSolo || track.solo);
      const target = audible ? Math.max(0, Number(track.volume ?? 1)) : 0;
      node.gain.setTargetAtTime(target, now, 0.012);
    }
  }

  /**
   * 从 timelinePos 秒精确开始调度所有轨道的全部音频片段。
   */
  async start(timelinePos, tracks, mediaMap) {
    this.stop();
    this._ensureContext();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    // 确保所有用到的音频 buffer 已解码
    const needed = new Set();
    for (const track of tracks) {
      for (const clip of track.clips) {
        if (clip.mediaId && mediaMap.has(clip.mediaId)) {
          needed.add(clip.mediaId);
        }
      }
    }
    await Promise.all(
      [...needed].map((id) => {
        const m = mediaMap.get(id);
        return this.ensureBuffer(id, m.stream_url).catch((e) => {
          console.warn("Buffer decode failed:", id, e);
          return null;
        });
      })
    );

    const now = this.ctx.currentTime + 0.025; // 25ms 调度前瞻，消除起播抖动
    this.playStartCtxTime = now;
    this.playStartTimelineTime = timelinePos;
    this.isPlaying = true;

    const hasSolo = tracks.some((t) => t.solo && !t.muted);

    for (const track of tracks) {
      const tGain = this.ctx.createGain();
      const audible = !track.muted && (!hasSolo || track.solo);
      tGain.gain.setValueAtTime(audible ? Math.max(0, Number(track.volume ?? 1)) : 0, now);
      tGain.connect(this.masterGain);
      this.trackGains.set(track.id, tGain);

      for (const clip of track.clips) {
        const buf = this.buffers.get(clip.mediaId);
        if (!buf) continue;

        const clipStart = Number(clip.timelineStart) || 0;
        const clipDur = Number(clip.duration) || 0;
        const clipEnd = clipStart + clipDur;
        if (clipDur <= 0.01 || clipEnd <= timelinePos) continue;

        const clipVol = Math.max(0, Number(clip.volume ?? 1));
        const fadeIn = Math.min(Math.max(0, Number(clip.fadeIn) || 0), clipDur * 0.5);
        const fadeOut = Math.min(Math.max(0, Number(clip.fadeOut) || 0), clipDur - fadeIn);

        let when = now;
        let offsetInClip = 0;
        let playDur = clipDur;

        if (timelinePos > clipStart) {
          offsetInClip = timelinePos - clipStart;
          playDur = clipEnd - timelinePos;
          when = now;
        } else {
          when = now + (clipStart - timelinePos);
        }

        const srcOffset = Math.max(0, (Number(clip.sourceStart) || 0) + offsetInClip);
        const maxAvail = Math.max(0, buf.duration - srcOffset);
        playDur = Math.min(playDur, maxAvail);
        if (playDur <= 0.01) continue;

        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const cGain = this.ctx.createGain();
        this._applyClipEnvelope(cGain.gain, when, offsetInClip, clipDur, playDur, clipVol, fadeIn, fadeOut);

        src.connect(cGain);
        cGain.connect(tGain);

        try {
          src.start(when, srcOffset, playDur);
          this.activeSources.push(src);
        } catch (err) {
          console.warn("Source start failed:", err);
        }
      }
    }
  }

  _applyClipEnvelope(gainParam, when, offsetInClip, clipDur, playDur, vol, fadeIn, fadeOut) {
    const fadeOutStartInClip = clipDur - fadeOut;
    const endTime = when + playDur;

    // 计算起播瞬间的精确增益
    let initGain = vol;
    if (fadeIn > 0.005 && offsetInClip < fadeIn) {
      initGain = vol * (offsetInClip / fadeIn);
    } else if (fadeOut > 0.005 && offsetInClip > fadeOutStartInClip) {
      const remain = Math.max(0, clipDur - offsetInClip);
      initGain = vol * (remain / fadeOut);
    }
    gainParam.setValueAtTime(Math.max(0.0001, initGain), when);

    // 淡入剩余段
    if (fadeIn > 0.005 && offsetInClip < fadeIn) {
      const fiEnd = when + (fadeIn - offsetInClip);
      gainParam.linearRampToValueAtTime(Math.max(0.0001, vol), Math.min(fiEnd, endTime));
    }

    // 淡出段
    if (fadeOut > 0.005) {
      if (offsetInClip < fadeOutStartInClip) {
        const foStart = when + (fadeOutStartInClip - offsetInClip);
        if (foStart < endTime) {
          gainParam.setValueAtTime(Math.max(0.0001, vol), foStart);
          gainParam.linearRampToValueAtTime(0.0001, endTime);
        }
      } else {
        gainParam.linearRampToValueAtTime(0.0001, endTime);
      }
    }
  }

  getCurrentTimelineTime() {
    if (!this.isPlaying || !this.ctx) {
      return this.playStartTimelineTime;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.playStartCtxTime);
    return this.playStartTimelineTime + elapsed;
  }

  stop() {
    this.isPlaying = false;
    for (const s of this.activeSources) {
      try {
        s.stop();
        s.disconnect();
      } catch (_) {}
    }
    this.activeSources = [];
    for (const g of this.trackGains.values()) {
      try {
        g.disconnect();
      } catch (_) {}
    }
    this.trackGains.clear();
  }

  getLevels() {
    if (!this.isPlaying || !this.analyserL || !this.analyserR) {
      this._smoothL *= 0.8;
      this._smoothR *= 0.8;
      return { l: this._smoothL, r: this._smoothR };
    }
    this.analyserL.getFloatTimeDomainData(this.bufL);
    this.analyserR.getFloatTimeDomainData(this.bufR);

    const calc = (arr) => {
      let sq = 0;
      let peak = 0;
      for (let i = 0; i < arr.length; i++) {
        const v = Math.abs(arr[i]);
        sq += v * v;
        if (v > peak) peak = v;
      }
      const rms = Math.sqrt(sq / arr.length);
      // 映射到视觉友好的 0..1 电平曲线
      const combined = rms * 0.7 + peak * 0.3;
      if (combined <= 1e-5) return 0;
      const db = 20 * Math.log10(combined);
      return Math.max(0, Math.min(1, (db + 54) / 54));
    };

    const rawL = calc(this.bufL);
    const rawR = calc(this.bufR);
    this._smoothL = rawL > this._smoothL ? rawL : this._smoothL * 0.86 + rawL * 0.14;
    this._smoothR = rawR > this._smoothR ? rawR : this._smoothR * 0.86 + rawR * 0.14;
    return { l: this._smoothL, r: this._smoothR };
  }
}
