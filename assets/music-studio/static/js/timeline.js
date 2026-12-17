/**
 * 剪映 / Premiere Pro 风格专业多轨时间轴组件
 * - HiDPI 时间标尺 & 丝滑 Scrubbing 播放头
 * - 视频缩略图胶片条 + 循环周期虚线幽灵块
 * - 双层真实波形 Canvas (Peak + RMS) + 实时淡入/淡出斜线渲染
 * - 完整交互：选择/拖动/跨轨移动、左右无损裁切、刀片切块、淡入淡出拖拽、智能磁吸、Ctrl+滚轮缩放
 */

const VIDEO_TRACK_H = 66;
const AUDIO_TRACK_H = 82;

export function formatTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(2).padStart(5, "0")}`;
}

export class TimelineController {
  constructor(callbacks) {
    this.cb = callbacks; // { getState, onSeek, onSelectClip, onMutate, onCommitHistory, onSplitAt, onToggleMute, onToggleSolo, onTrackVol, onClearTrack, onDeleteTrack, onZoomChange }

    this.headersEl = document.getElementById("track-headers");
    this.scrollEl = document.getElementById("tl-scroll");
    this.canvasWrapEl = document.getElementById("tl-canvas-wrap");
    this.rulerWrapEl = document.getElementById("ruler-wrap");
    this.rulerCanvas = document.getElementById("ruler-canvas");
    this.tracksEl = document.getElementById("tracks-container");
    this.playheadEl = document.getElementById("playhead");
    this.snapGuideEl = document.getElementById("snap-guide");

    this.waveCache = new Map(); // mediaId -> { peaks, rms, duration }
    this.filmstripUrls = new Map(); // mediaId -> url

    this._drag = null;
    this._razorLine = null;
    this._bindGlobalEvents();
  }

  setWaveform(mediaId, data) {
    this.waveCache.set(mediaId, data);
    this.render();
  }

  setFilmstrip(mediaId, url) {
    this.filmstripUrls.set(mediaId, url);
    this.render();
  }

  _bindGlobalEvents() {
    // 垂直滚动同步：右侧轨道区滚动时带动左侧轨道头
    this.scrollEl.addEventListener("scroll", () => {
      this.headersEl.scrollTop = this.scrollEl.scrollTop;
    });

    // Ctrl + 滚轮缩放时间轴（围绕鼠标指向的时间点）
    this.scrollEl.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const st = this.cb.getState();
          const rect = this.scrollEl.getBoundingClientRect();
          const mouseX = e.clientX - rect.left + this.scrollEl.scrollLeft;
          const anchorTime = mouseX / st.pxPerSec;
          const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
          const nextZoom = Math.max(6, Math.min(180, st.pxPerSec * factor));
          this.cb.onZoomChange(nextZoom);
          this.scrollEl.scrollLeft = Math.max(0, anchorTime * nextZoom - (e.clientX - rect.left));
        }
      },
      { passive: false }
    );

    // 标尺点击 / 拖动 Scrubbing
    const seekFromPointer = (clientX) => {
      const st = this.cb.getState();
      const rect = this.tracksEl.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left);
      let t = x / st.pxPerSec;
      const total = this.cb.getTotalDuration();
      t = Math.max(0, Math.min(total + 5, t));
      this.cb.onSeek(t, true);
    };

    this.rulerWrapEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      seekFromPointer(e.clientX);
      const onMove = (ev) => seekFromPointer(ev.clientX);
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    });

    // 窗口缩放时重绘标尺和波形
    window.addEventListener("resize", () => this.render());
  }

  /**
   * 收集所有可供磁吸对齐的关键时间锚点。
   */
  _getSnapTargets(excludeClipId) {
    const st = this.cb.getState();
    const targets = new Set([0, st.currentTime]);
    const total = this.cb.getTotalDuration();

    if (st.video) {
      const vDur = st.video.duration || 0;
      if (vDur > 0.2) {
        const loops = st.videoLoop ? Math.ceil(total / vDur) + 1 : 1;
        for (let i = 1; i <= loops; i++) {
          targets.add(Number((vDur * i).toFixed(4)));
        }
      }
    }

    for (const track of st.tracks) {
      for (const clip of track.clips) {
        if (clip.id === excludeClipId) continue;
        targets.add(Number(clip.timelineStart.toFixed(4)));
        targets.add(Number((clip.timelineStart + clip.duration).toFixed(4)));
      }
    }
    return [...targets];
  }

  _applySnap(timeSec, excludeClipId) {
    const st = this.cb.getState();
    if (!st.snapEnabled) {
      this._hideSnapGuide();
      return timeSec;
    }
    const tolSec = 8 / st.pxPerSec; // 8px 磁吸半径
    const targets = this._getSnapTargets(excludeClipId);
    let best = timeSec;
    let bestDist = tolSec + 1;
    let snapped = false;

    for (const tgt of targets) {
      const d = Math.abs(timeSec - tgt);
      if (d <= tolSec && d < bestDist) {
        best = tgt;
        bestDist = d;
        snapped = true;
      }
    }
    if (snapped) {
      this._showSnapGuide(best * st.pxPerSec);
    } else {
      this._hideSnapGuide();
    }
    return best;
  }

  _showSnapGuide(xPx) {
    this.snapGuideEl.style.left = `${xPx}px`;
    this.snapGuideEl.classList.remove("hidden");
  }

  _hideSnapGuide() {
    this.snapGuideEl.classList.add("hidden");
  }

  updatePlayhead(timeSec) {
    const st = this.cb.getState();
    const x = Math.max(0, timeSec * st.pxPerSec);
    this.playheadEl.style.transform = `translateX(${x}px)`;

    // 播放中若播放头移出可视区，自动温和翻页跟随
    if (st.isPlaying) {
      const viewLeft = this.scrollEl.scrollLeft;
      const viewW = this.scrollEl.clientWidth;
      if (x > viewLeft + viewW - 40) {
        this.scrollEl.scrollLeft = Math.max(0, x - 80);
      } else if (x < viewLeft) {
        this.scrollEl.scrollLeft = Math.max(0, x - 40);
      }
    }
  }

  render() {
    const st = this.cb.getState();
    const totalDur = Math.max(30, this.cb.getTotalDuration() + 12);
    const minW = this.scrollEl.clientWidth || 800;
    const widthPx = Math.max(minW, Math.ceil(totalDur * st.pxPerSec));

    this.canvasWrapEl.style.width = `${widthPx}px`;
    this._renderRuler(widthPx, totalDur, st.pxPerSec);
    this._renderTrackHeaders(st);
    this._renderTrackLanes(st, widthPx);
    this.updatePlayhead(st.currentTime);
  }

  _renderRuler(widthPx, totalDur, pxPerSec) {
    const canvas = this.rulerCanvas;
    const dpr = window.devicePixelRatio || 1;
    const h = 28;
    // Canvas 最大安全宽度限制（防极端放大爆显存）
    const safeW = Math.min(widthPx, 16000);
    canvas.style.width = `${safeW}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(safeW * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, safeW, h);

    // 根据缩放动态选主/次刻度间隔
    let majorStep = 10;
    let minorDiv = 5;
    if (pxPerSec >= 110) {
      majorStep = 1;
      minorDiv = 4;
    } else if (pxPerSec >= 55) {
      majorStep = 2;
      minorDiv = 4;
    } else if (pxPerSec >= 24) {
      majorStep = 5;
      minorDiv = 5;
    } else if (pxPerSec >= 11) {
      majorStep = 10;
      minorDiv = 5;
    } else {
      majorStep = 15;
      minorDiv = 3;
    }

    const minorStep = majorStep / minorDiv;
    ctx.font = '10px "Cascadia Code", Consolas, monospace';
    ctx.textBaseline = "top";

    const maxSec = safeW / pxPerSec;
    for (let t = 0; t <= maxSec; t = Number((t + minorStep).toFixed(4))) {
      const x = Math.round(t * pxPerSec) + 0.5;
      const isMajor = Math.abs(t / majorStep - Math.round(t / majorStep)) < 0.001;
      ctx.strokeStyle = isMajor ? "#4b5a7a" : "#252e42";
      ctx.beginPath();
      ctx.moveTo(x, isMajor ? 13 : 20);
      ctx.lineTo(x, h);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = "#94a3b8";
        const mins = Math.floor(t / 60);
        const secs = Math.round(t % 60);
        const label = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
        ctx.fillText(label, x + 3, 2);
      }
    }
  }

  _renderTrackHeaders(st) {
    this.headersEl.innerHTML = "";

    // V1 视频轨头
    const vh = document.createElement("div");
    vh.className = "track-header video-header";
    const vInfo = st.video
      ? `${st.video.width}×${st.video.height} · ${st.video.fps}fps`
      : "未导入视频";
    vh.innerHTML = `
      <div class="th-top">
        <span class="th-name" title="${st.video ? st.video.name : ""}">🎬 V1 · 视频画面</span>
        <span class="th-badge">${st.video ? st.video.duration.toFixed(1) + "s" : "--"}</span>
      </div>
      <div class="th-controls">
        <span class="muted-sm">${vInfo}</span>
      </div>
    `;
    this.headersEl.appendChild(vh);

    // 音频轨头 (A1 原视频音轨 + A2.. 配乐轨)
    const hasSolo = st.tracks.some((t) => t.solo && !t.muted);
    for (const track of st.tracks) {
      const isEffectivelyMuted = track.muted || (hasSolo && !track.solo);
      const el = document.createElement("div");
      el.className = `track-header audio-header${isEffectivelyMuted ? " muted" : ""}`;
      el.style.setProperty("--track-color", track.color);

      const top = document.createElement("div");
      top.className = "th-top";
      const nameSpan = document.createElement("span");
      nameSpan.className = "th-name";
      nameSpan.textContent = track.name;
      nameSpan.title = track.name;
      top.appendChild(nameSpan);

      const actionBtn = document.createElement("button");
      actionBtn.className = "th-btn";
      if (track.isOriginalAudio) {
        actionBtn.textContent = "清空";
        actionBtn.title = "一键删除原视频音轨内的全部片段";
        actionBtn.addEventListener("click", () => this.cb.onClearTrack(track.id));
      } else {
        actionBtn.textContent = "✕";
        actionBtn.title = "删除此音乐轨";
        actionBtn.addEventListener("click", () => this.cb.onDeleteTrack(track.id));
      }
      top.appendChild(actionBtn);

      const controls = document.createElement("div");
      controls.className = "th-controls";

      const mBtn = document.createElement("button");
      mBtn.className = `th-btn${track.muted ? " active-mute" : ""}`;
      mBtn.textContent = "M";
      mBtn.title = "静音此轨道";
      mBtn.addEventListener("click", () => this.cb.onToggleMute(track.id));

      const sBtn = document.createElement("button");
      sBtn.className = `th-btn${track.solo ? " active-solo" : ""}`;
      sBtn.textContent = "S";
      sBtn.title = "独奏此轨道（多首配乐盲听 A/B 对比神器）";
      sBtn.addEventListener("click", () => this.cb.onToggleSolo(track.id));

      const volSlider = document.createElement("input");
      volSlider.type = "range";
      volSlider.className = "th-vol";
      volSlider.min = "0";
      volSlider.max = "150";
      volSlider.value = String(Math.round((track.volume ?? 1) * 100));
      volSlider.title = "轨道音量";

      const volVal = document.createElement("span");
      volVal.className = "th-vol-val";
      volVal.textContent = `${Math.round((track.volume ?? 1) * 100)}%`;

      volSlider.addEventListener("input", () => {
        const pct = Number(volSlider.value);
        volVal.textContent = `${pct}%`;
        this.cb.onTrackVol(track.id, pct / 100);
      });

      controls.append(mBtn, sBtn, volSlider, volVal);
      el.append(top, controls);
      this.headersEl.appendChild(el);
    }
  }

  _renderTrackLanes(st, widthPx) {
    this.tracksEl.innerHTML = "";
    const px = st.pxPerSec;

    // 1. V1 视频轨
    const vLane = document.createElement("div");
    vLane.className = "track-lane video-lane";
    vLane.style.width = `${widthPx}px`;

    if (st.video) {
      const vDur = st.video.duration;
      const totalContent = this.cb.getTotalDuration();
      const loops = st.videoLoop ? Math.max(1, Math.ceil(totalContent / vDur)) : 1;
      const stripUrl = this.filmstripUrls.get(st.video.id);

      for (let i = 0; i < loops; i++) {
        const block = document.createElement("div");
        block.className = `video-clip-block${i > 0 ? " loop-ghost" : ""}`;
        block.style.left = `${i * vDur * px}px`;
        block.style.width = `${Math.max(10, vDur * px)}px`;
        if (stripUrl) {
          block.style.backgroundImage = `url("${stripUrl}")`;
        }
        const label = document.createElement("div");
        label.className = "video-clip-label";
        label.textContent =
          i === 0
            ? `${st.video.name} (${vDur.toFixed(1)}s)`
            : `循环第 ${i + 1} 遍 · ${(i * vDur).toFixed(1)}s`;
        block.appendChild(label);
        vLane.appendChild(block);
      }
    }
    this.tracksEl.appendChild(vLane);

    // 2. 音频轨
    const hasSolo = st.tracks.some((t) => t.solo && !t.muted);
    st.tracks.forEach((track, trackIdx) => {
      const lane = document.createElement("div");
      const isEffectivelyMuted = track.muted || (hasSolo && !track.solo);
      lane.className = `track-lane audio-lane${isEffectivelyMuted ? " muted-lane" : ""}${
        st.tool === "razor" ? " razor-mode" : ""
      }`;
      lane.dataset.trackId = track.id;
      lane.dataset.trackIndex = String(trackIdx);
      lane.style.width = `${widthPx}px`;

      // 点击空白处取消选中并跳转播放头
      lane.addEventListener("pointerdown", (e) => {
        if (e.target !== lane) return;
        this.cb.onSelectClip(null);
        const rect = lane.getBoundingClientRect();
        const t = Math.max(0, (e.clientX - rect.left) / st.pxPerSec);
        this.cb.onSeek(t, true);
      });

      for (const clip of track.clips) {
        const clipEl = this._buildClipElement(clip, track, st);
        lane.appendChild(clipEl);
      }

      this.tracksEl.appendChild(lane);
    });
  }

  _buildClipElement(clip, track, st) {
    const px = st.pxPerSec;
    const wPx = Math.max(8, clip.duration * px);
    const leftPx = clip.timelineStart * px;

    const el = document.createElement("div");
    el.className = `audio-clip${st.selectedClipId === clip.id ? " selected" : ""}`;
    el.dataset.clipId = clip.id;
    el.style.left = `${leftPx}px`;
    el.style.width = `${wPx}px`;
    el.style.setProperty("--clip-color", track.color);

    // 波形 + 淡入淡出斜线 Canvas
    const waveCanvas = document.createElement("canvas");
    waveCanvas.className = "clip-wave-canvas";
    el.appendChild(waveCanvas);
    this._drawClipWaveform(waveCanvas, clip, track.color, wPx, AUDIO_TRACK_H - 12);

    // 顶部标题条
    const hdr = document.createElement("div");
    hdr.className = "clip-header";
    hdr.innerHTML = `<span class="clip-title">${clip.name}</span><span class="clip-dur">${clip.duration.toFixed(1)}s</span>`;
    el.appendChild(hdr);

    // 左右裁切把手 & 淡入淡出把手（选择模式下交互）
    const trimL = document.createElement("div");
    trimL.className = "trim-handle left";
    trimL.title = "向右拖动裁切片段开头（无损）";

    const trimR = document.createElement("div");
    trimR.className = "trim-handle right";
    trimR.title = "向左拖动裁切片段结尾（无损）";

    const fadeInPx = Math.max(5, Math.min(wPx * 0.5, (clip.fadeIn || 0) * px));
    const fadeOutPx = Math.max(5, Math.min(wPx * 0.5, (clip.fadeOut || 0) * px));

    const fadeInHandle = document.createElement("div");
    fadeInHandle.className = "fade-handle";
    fadeInHandle.style.left = `${fadeInPx}px`;
    fadeInHandle.title = `淡入 ${(clip.fadeIn || 0).toFixed(1)}s（左右拖动调节）`;

    const fadeOutHandle = document.createElement("div");
    fadeOutHandle.className = "fade-handle";
    fadeOutHandle.style.left = `${Math.max(fadeInPx + 8, wPx - fadeOutPx)}px`;
    fadeOutHandle.title = `淡出 ${(clip.fadeOut || 0).toFixed(1)}s（左右拖动调节）`;

    el.append(trimL, trimR, fadeInHandle, fadeOutHandle);

    // 刀片模式：实时切线预览 + 点击一刀切开
    el.addEventListener("pointermove", (e) => {
      const cur = this.cb.getState();
      if (cur.tool !== "razor") {
        this._clearRazorPreview(el);
        return;
      }
      const rect = el.getBoundingClientRect();
      const relX = Math.max(2, Math.min(rect.width - 2, e.clientX - rect.left));
      let preview = el.querySelector(".razor-preview-line");
      if (!preview) {
        preview = document.createElement("div");
        preview.className = "razor-preview-line";
        el.appendChild(preview);
      }
      preview.style.left = `${relX}px`;
    });

    el.addEventListener("pointerleave", () => this._clearRazorPreview(el));

    // 主体按下：刀片切割 或 选择/拖拽移动
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const cur = this.cb.getState();

      if (cur.tool === "razor") {
        const laneRect = this.tracksEl.getBoundingClientRect();
        let splitTime = (e.clientX - laneRect.left) / cur.pxPerSec;
        splitTime = this._applySnap(splitTime, clip.id);
        this._hideSnapGuide();
        this.cb.onSplitAt(clip.id, splitTime);
        return;
      }

      this.cb.onSelectClip(clip.id);

      // 判定拖拽类型
      if (e.target === trimL) {
        this._startTrim(e, clip, "left");
      } else if (e.target === trimR) {
        this._startTrim(e, clip, "right");
      } else if (e.target === fadeInHandle) {
        this._startFadeDrag(e, clip, "in");
      } else if (e.target === fadeOutHandle) {
        this._startFadeDrag(e, clip, "out");
      } else {
        this._startMoveDrag(e, clip, track.id);
      }
    });

    return el;
  }

  _clearRazorPreview(el) {
    const p = el.querySelector(".razor-preview-line");
    if (p) p.remove();
  }

  _startMoveDrag(e, clip, origTrackId) {
    e.preventDefault();
    const st = this.cb.getState();
    const startX = e.clientX;
    const origStart = clip.timelineStart;
    let moved = false;

    const onMove = (ev) => {
      const cur = this.cb.getState();
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 3 && Math.abs(ev.clientY - e.clientY) < 4) return;
      if (!moved) {
        moved = true;
        this.cb.onSnapshotBeforeEdit();
      }
      let newStart = Math.max(0, origStart + dx / cur.pxPerSec);
      // 同时测试左边缘和右边缘的磁吸
      const snappedStart = this._applySnap(newStart, clip.id);
      if (snappedStart !== newStart) {
        newStart = snappedStart;
      } else {
        const endT = newStart + clip.duration;
        const snappedEnd = this._applySnap(endT, clip.id);
        if (snappedEnd !== endT) {
          newStart = Math.max(0, snappedEnd - clip.duration);
        }
      }

      // 跨轨道检测
      const elUnder = document.elementFromPoint(ev.clientX, ev.clientY);
      const laneUnder = elUnder ? elUnder.closest(".audio-lane") : null;
      const targetTrackId = laneUnder ? laneUnder.dataset.trackId : null;

      this.cb.onMoveClip(clip.id, newStart, targetTrackId || origTrackId);
    };

    const onUp = () => {
      this._hideSnapGuide();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (moved) this.cb.onEditComplete();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  _startTrim(e, clip, side) {
    e.preventDefault();
    const startX = e.clientX;
    const origTlStart = clip.timelineStart;
    const origSrcStart = clip.sourceStart;
    const origDur = clip.duration;
    const maxSrcDur = clip.sourceTotalDuration;
    let changed = false;

    const onMove = (ev) => {
      const cur = this.cb.getState();
      const dt = (ev.clientX - startX) / cur.pxPerSec;
      if (!changed && Math.abs(ev.clientX - startX) < 2) return;
      if (!changed) {
        changed = true;
        this.cb.onSnapshotBeforeEdit();
      }

      if (side === "left") {
        let desiredTlStart = origTlStart + dt;
        desiredTlStart = this._applySnap(desiredTlStart, clip.id);
        const minTlStart = Math.max(0, origTlStart - origSrcStart);
        const maxTlStart = origTlStart + origDur - 0.15;
        const clamped = Math.max(minTlStart, Math.min(maxTlStart, desiredTlStart));
        const delta = clamped - origTlStart;
        this.cb.onTrimClip(clip.id, clamped, origSrcStart + delta, origDur - delta);
      } else {
        let desiredEnd = origTlStart + origDur + dt;
        desiredEnd = this._applySnap(desiredEnd, clip.id);
        const maxDur = Math.max(0.15, maxSrcDur - origSrcStart);
        const newDur = Math.max(0.15, Math.min(maxDur, desiredEnd - origTlStart));
        this.cb.onTrimClip(clip.id, origTlStart, origSrcStart, newDur);
      }
    };

    const onUp = () => {
      this._hideSnapGuide();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (changed) this.cb.onEditComplete();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  _startFadeDrag(e, clip, kind) {
    e.preventDefault();
    const startX = e.clientX;
    const origFade = kind === "in" ? clip.fadeIn || 0 : clip.fadeOut || 0;
    let changed = false;

    const onMove = (ev) => {
      const cur = this.cb.getState();
      const dt = (ev.clientX - startX) / cur.pxPerSec;
      if (!changed && Math.abs(ev.clientX - startX) < 2) return;
      if (!changed) {
        changed = true;
        this.cb.onSnapshotBeforeEdit();
      }
      const maxFade = Math.max(0, clip.duration * 0.5);
      const val =
        kind === "in"
          ? Math.max(0, Math.min(maxFade, origFade + dt))
          : Math.max(0, Math.min(maxFade, origFade - dt));
      this.cb.onFadeClip(clip.id, kind, Number(val.toFixed(2)));
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (changed) this.cb.onEditComplete();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  _drawClipWaveform(canvas, clip, color, widthPx, heightPx) {
    const dpr = window.devicePixelRatio || 1;
    const drawW = Math.min(Math.max(8, Math.round(widthPx)), 8192);
    const drawH = Math.round(heightPx);
    canvas.width = Math.round(drawW * dpr);
    canvas.height = Math.round(drawH * dpr);

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, drawW, drawH);

    // 淡背景着色
    ctx.fillStyle = `${color}16`;
    ctx.fillRect(0, 0, drawW, drawH);

    // 中轴参考线
    const midY = drawH * 0.54;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(drawW, midY);
    ctx.stroke();

    const wave = this.waveCache.get(clip.mediaId);
    if (wave && wave.peaks && wave.peaks.length > 0 && wave.duration > 0) {
      const bins = wave.peaks.length;
      const startRatio = Math.max(0, clip.sourceStart / wave.duration);
      const endRatio = Math.min(1, (clip.sourceStart + clip.duration) / wave.duration);
      const startBin = startRatio * bins;
      const spanBins = Math.max(1, (endRatio - startRatio) * bins);
      const maxAmp = drawH * 0.40 * Math.min(1.3, clip.volume ?? 1);

      const barStep = 2; // 每 2px 一条高密专业波形柱
      for (let x = 0; x < drawW; x += barStep) {
        const b0 = Math.floor(startBin + (x / drawW) * spanBins);
        const b1 = Math.max(b0 + 1, Math.floor(startBin + ((x + barStep) / drawW) * spanBins));
        let p = 0;
        let r = 0;
        for (let b = b0; b < b1 && b < bins; b++) {
          if (wave.peaks[b] > p) p = wave.peaks[b];
          if (wave.rms[b] > r) r = wave.rms[b];
        }
        const ph = Math.max(1, p * maxAmp);
        const rh = Math.max(0.5, r * maxAmp);

        // 外层峰值 (半透明)
        ctx.fillStyle = `${color}66`;
        ctx.fillRect(x, midY - ph, 1.5, ph * 2);

        // 内层 RMS 能量 (高亮)
        ctx.fillStyle = `${color}dd`;
        ctx.fillRect(x, midY - rh, 1.5, rh * 2);
      }
    } else {
      ctx.fillStyle = "rgba(148,163,184,0.4)";
      ctx.font = "11px sans-serif";
      ctx.fillText("波形解析中...", 10, midY + 4);
    }

    // 淡入 / 淡出斜线阴影遮罩
    const fiW = Math.min(drawW * 0.5, ((clip.fadeIn || 0) / Math.max(0.01, clip.duration)) * drawW);
    const foW = Math.min(drawW * 0.5, ((clip.fadeOut || 0) / Math.max(0.01, clip.duration)) * drawW);

    if (fiW > 1) {
      ctx.fillStyle = "rgba(7, 10, 16, 0.58)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(fiW, 0);
      ctx.lineTo(0, drawH);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, drawH);
      ctx.lineTo(fiW, 18);
      ctx.stroke();
    }

    if (foW > 1) {
      ctx.fillStyle = "rgba(7, 10, 16, 0.58)";
      ctx.beginPath();
      ctx.moveTo(drawW, 0);
      ctx.lineTo(drawW - foW, 0);
      ctx.lineTo(drawW, drawH);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(drawW - foW, 18);
      ctx.lineTo(drawW, drawH);
      ctx.stroke();
    }
  }
}
