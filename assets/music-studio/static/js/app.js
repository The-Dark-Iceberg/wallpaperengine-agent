import { AudioEngine } from "./audioEngine.js";
import { TimelineController, formatTime } from "./timeline.js";

const TRACK_COLORS = ["#a78bfa", "#34d399", "#f472b6", "#38bdf8", "#fb923c", "#c084fc"];

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

// =============================================================================
// 全局工程状态
// =============================================================================
const state = {
  mediaMap: new Map(),     // mediaId -> media metadata
  video: null,             // 当前主视频 metadata
  tracks: [
    {
      id: "track_orig",
      name: "🔊 A1 · 原视频音轨",
      isOriginalAudio: true,
      color: "#f59e0b",
      muted: false,
      solo: false,
      volume: 1.0,
      clips: [],
    },
    {
      id: "track_bgm_1",
      name: "🎵 A2 · 配乐轨道 1",
      isOriginalAudio: false,
      color: "#a78bfa",
      muted: false,
      solo: false,
      volume: 1.0,
      clips: [],
    },
  ],
  selectedClipId: null,
  currentTime: 0,
  isPlaying: false,
  loopPreview: true,
  videoLoop: true,
  snapEnabled: true,
  tool: "select",          // "select" | "razor"
  pxPerSec: 18,
  defaultExportsDir: "",
  lastExportPath: "",
  exportMode: "mp4",
  undoStack: [],
  redoStack: [],
};

const audioEngine = new AudioEngine();
let rafId = null;
let colorIdx = 1;

// DOM 引用
const videoEl = document.getElementById("preview-video");
const placeholderEl = document.getElementById("monitor-placeholder");
const loopBadgeEl = document.getElementById("video-loop-badge");
const tcCurrentEl = document.getElementById("tc-current");
const tcTotalEl = document.getElementById("tc-total");
const btnPlayEl = document.getElementById("btn-play");
const statusPillEl = document.getElementById("status-pill");
const vuLEl = document.getElementById("vu-l");
const vuREl = document.getElementById("vu-r");
const mediaListEl = document.getElementById("media-list");
const mediaCountEl = document.getElementById("media-count");
const zoomSliderEl = document.getElementById("zoom-slider");

// =============================================================================
// 通用工具与提示
// =============================================================================
function toast(msg, type = "info") {
  const wrap = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s";
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

function setStatus(text) {
  statusPillEl.textContent = text;
}

function getAudibleAudioDuration() {
  const hasSolo = state.tracks.some((t) => t.solo && !t.muted);
  let maxEnd = 0;
  for (const track of state.tracks) {
    if (track.muted) continue;
    if (hasSolo && !track.solo) continue;
    for (const c of track.clips) {
      const end = (c.timelineStart || 0) + (c.duration || 0);
      if (end > maxEnd) maxEnd = end;
    }
  }
  return Number(maxEnd.toFixed(3));
}

function getTotalDuration() {
  let maxEnd = state.video ? state.video.duration : 0;
  for (const track of state.tracks) {
    for (const c of track.clips) {
      const end = (c.timelineStart || 0) + (c.duration || 0);
      if (end > maxEnd) maxEnd = end;
    }
  }
  return Math.max(10, Number(maxEnd.toFixed(3)));
}

function findClipAndTrack(clipId) {
  for (const track of state.tracks) {
    const clip = track.clips.find((c) => c.id === clipId);
    if (clip) return { clip, track };
  }
  return null;
}

// =============================================================================
// 撤销 / 重做历史栈
// =============================================================================
function pushUndoSnapshot() {
  const snap = JSON.stringify(state.tracks);
  state.undoStack.push(snap);
  if (state.undoStack.length > 50) state.undoStack.shift();
  state.redoStack = [];
  updateUndoButtons();
}

function undo() {
  if (state.undoStack.length === 0) return;
  state.redoStack.push(JSON.stringify(state.tracks));
  state.tracks = JSON.parse(state.undoStack.pop());
  if (state.selectedClipId && !findClipAndTrack(state.selectedClipId)) {
    state.selectedClipId = null;
  }
  afterTimelineMutated(true);
  updateUndoButtons();
  toast("已撤销");
}

function redo() {
  if (state.redoStack.length === 0) return;
  state.undoStack.push(JSON.stringify(state.tracks));
  state.tracks = JSON.parse(state.redoStack.pop());
  if (state.selectedClipId && !findClipAndTrack(state.selectedClipId)) {
    state.selectedClipId = null;
  }
  afterTimelineMutated(true);
  updateUndoButtons();
  toast("已重做");
}

function updateUndoButtons() {
  document.getElementById("btn-undo").disabled = state.undoStack.length === 0;
  document.getElementById("btn-redo").disabled = state.redoStack.length === 0;
}

// =============================================================================
// 时间轴控制器实例化
// =============================================================================
const timeline = new TimelineController({
  getState: () => state,
  getTotalDuration,
  onSeek: (t, fromUser) => seekTo(t, fromUser),
  onSelectClip: (clipId) => selectClip(clipId),
  onSnapshotBeforeEdit: () => pushUndoSnapshot(),
  onMoveClip: (clipId, newStart, targetTrackId) => {
    const found = findClipAndTrack(clipId);
    if (!found) return;
    found.clip.timelineStart = Number(Math.max(0, newStart).toFixed(3));
    if (targetTrackId && targetTrackId !== found.track.id) {
      const destTrack = state.tracks.find((t) => t.id === targetTrackId);
      if (destTrack) {
        found.track.clips = found.track.clips.filter((c) => c.id !== clipId);
        destTrack.clips.push(found.clip);
      }
    }
    timeline.render();
    renderInspector();
    updateTimecodeUI();
  },
  onTrimClip: (clipId, tlStart, srcStart, dur) => {
    const found = findClipAndTrack(clipId);
    if (!found) return;
    found.clip.timelineStart = Number(Math.max(0, tlStart).toFixed(3));
    found.clip.sourceStart = Number(Math.max(0, srcStart).toFixed(3));
    found.clip.duration = Number(Math.max(0.1, dur).toFixed(3));
    found.clip.fadeIn = Math.min(found.clip.fadeIn || 0, found.clip.duration * 0.5);
    found.clip.fadeOut = Math.min(found.clip.fadeOut || 0, found.clip.duration * 0.5);
    timeline.render();
    renderInspector();
    updateTimecodeUI();
  },
  onFadeClip: (clipId, kind, val) => {
    const found = findClipAndTrack(clipId);
    if (!found) return;
    if (kind === "in") found.clip.fadeIn = val;
    else found.clip.fadeOut = val;
    timeline.render();
    renderInspector();
  },
  onEditComplete: () => {
    if (state.isPlaying) {
      restartPlaybackAtCurrentTime();
    }
  },
  onSplitAt: (clipId, splitTime) => splitClipAtTime(clipId, splitTime),
  onToggleMute: (trackId) => {
    const t = state.tracks.find((x) => x.id === trackId);
    if (!t) return;
    t.muted = !t.muted;
    audioEngine.updateTrackMix(state.tracks);
    timeline.render();
  },
  onToggleSolo: (trackId) => {
    const t = state.tracks.find((x) => x.id === trackId);
    if (!t) return;
    t.solo = !t.solo;
    audioEngine.updateTrackMix(state.tracks);
    timeline.render();
  },
  onTrackVol: (trackId, vol) => {
    const t = state.tracks.find((x) => x.id === trackId);
    if (!t) return;
    t.volume = vol;
    audioEngine.updateTrackMix(state.tracks);
  },
  onClearTrack: (trackId) => {
    const t = state.tracks.find((x) => x.id === trackId);
    if (!t || t.clips.length === 0) return;
    pushUndoSnapshot();
    t.clips = [];
    if (state.selectedClipId && !findClipAndTrack(state.selectedClipId)) {
      state.selectedClipId = null;
    }
    afterTimelineMutated(true);
    toast(`已清空「${t.name}」`);
  },
  onDeleteTrack: (trackId) => {
    if (state.tracks.length <= 2) {
      // 保留至少一条原音轨 + 一条配乐轨，清空即可
      const t = state.tracks.find((x) => x.id === trackId);
      if (t) {
        pushUndoSnapshot();
        t.clips = [];
        afterTimelineMutated(true);
      }
      return;
    }
    pushUndoSnapshot();
    state.tracks = state.tracks.filter((x) => x.id !== trackId);
    if (state.selectedClipId && !findClipAndTrack(state.selectedClipId)) {
      state.selectedClipId = null;
    }
    afterTimelineMutated(true);
  },
  onZoomChange: (val) => setZoom(val),
});

function afterTimelineMutated(resyncAudio = false) {
  timeline.render();
  renderInspector();
  updateTimecodeUI();
  if (resyncAudio && state.isPlaying) {
    restartPlaybackAtCurrentTime();
  }
}

// =============================================================================
// 核心剪辑操作：切块 Split / 删除 / 复制 / 新建轨
// =============================================================================
function splitClipAtTime(clipId, splitTime) {
  const found = findClipAndTrack(clipId);
  if (!found) return false;
  const { clip, track } = found;
  const rel = splitTime - clip.timelineStart;
  if (rel <= 0.12 || rel >= clip.duration - 0.12) {
    toast("切割点距离片段边缘过近", "err");
    return false;
  }

  pushUndoSnapshot();

  const leftDur = Number(rel.toFixed(3));
  const rightDur = Number((clip.duration - rel).toFixed(3));

  const rightClip = {
    id: uid("clip"),
    mediaId: clip.mediaId,
    name: clip.name,
    timelineStart: Number((clip.timelineStart + leftDur).toFixed(3)),
    sourceStart: Number((clip.sourceStart + leftDur).toFixed(3)),
    duration: rightDur,
    sourceTotalDuration: clip.sourceTotalDuration,
    volume: clip.volume,
    fadeIn: 0,
    fadeOut: Math.min(clip.fadeOut || 0, rightDur * 0.5),
  };

  clip.duration = leftDur;
  clip.fadeIn = Math.min(clip.fadeIn || 0, leftDur * 0.5);
  clip.fadeOut = 0;

  track.clips.push(rightClip);
  state.selectedClipId = rightClip.id;
  afterTimelineMutated(true);
  toast(`已在 ${formatTime(splitTime)} 处切开片段`, "ok");
  return true;
}

function splitAtPlayhead() {
  const t = state.currentTime;
  if (state.selectedClipId) {
    const found = findClipAndTrack(state.selectedClipId);
    if (
      found &&
      t > found.clip.timelineStart + 0.12 &&
      t < found.clip.timelineStart + found.clip.duration - 0.12
    ) {
      splitClipAtTime(found.clip.id, t);
      return;
    }
  }

  // 未选中或播放头不在选中片段内：切开播放头穿过的全部未静音轨道片段
  const targets = [];
  for (const track of state.tracks) {
    if (track.muted) continue;
    for (const clip of track.clips) {
      if (t > clip.timelineStart + 0.12 && t < clip.timelineStart + clip.duration - 0.12) {
        targets.push({ clip, track });
      }
    }
  }
  if (targets.length === 0) {
    toast("播放头当前未穿过任何可切割的音频片段", "err");
    return;
  }

  pushUndoSnapshot();
  for (const { clip, track } of targets) {
    const leftDur = Number((t - clip.timelineStart).toFixed(3));
    const rightDur = Number((clip.duration - leftDur).toFixed(3));
    const rightClip = {
      id: uid("clip"),
      mediaId: clip.mediaId,
      name: clip.name,
      timelineStart: Number((clip.timelineStart + leftDur).toFixed(3)),
      sourceStart: Number((clip.sourceStart + leftDur).toFixed(3)),
      duration: rightDur,
      sourceTotalDuration: clip.sourceTotalDuration,
      volume: clip.volume,
      fadeIn: 0,
      fadeOut: Math.min(clip.fadeOut || 0, rightDur * 0.5),
    };
    clip.duration = leftDur;
    clip.fadeIn = Math.min(clip.fadeIn || 0, leftDur * 0.5);
    clip.fadeOut = 0;
    track.clips.push(rightClip);
  }
  afterTimelineMutated(true);
  toast(`已在 ${formatTime(t)} 处切开 ${targets.length} 个片段`, "ok");
}

function deleteSelectedClip() {
  if (!state.selectedClipId) {
    toast("请先点击选中一个音频片段");
    return;
  }
  const found = findClipAndTrack(state.selectedClipId);
  if (!found) return;
  pushUndoSnapshot();
  found.track.clips = found.track.clips.filter((c) => c.id !== state.selectedClipId);
  state.selectedClipId = null;
  afterTimelineMutated(true);
  toast("已删除音频片段");
}

function duplicateSelectedClip() {
  if (!state.selectedClipId) return;
  const found = findClipAndTrack(state.selectedClipId);
  if (!found) return;
  pushUndoSnapshot();
  const c = found.clip;
  const copy = {
    ...c,
    id: uid("clip"),
    timelineStart: Number((c.timelineStart + c.duration).toFixed(3)),
  };
  found.track.clips.push(copy);
  state.selectedClipId = copy.id;
  afterTimelineMutated(true);
  toast("已复制片段到紧邻位置", "ok");
}

function addMusicTrack(customName = null) {
  const num = state.tracks.filter((t) => !t.isOriginalAudio).length + 1;
  const color = TRACK_COLORS[colorIdx % TRACK_COLORS.length];
  colorIdx++;
  const track = {
    id: uid("track"),
    name: customName || `🎵 A${state.tracks.length + 1} · 配乐轨道 ${num}`,
    isOriginalAudio: false,
    color,
    muted: false,
    solo: false,
    volume: 1.0,
    clips: [],
  };
  state.tracks.push(track);
  timeline.render();
  return track;
}

// =============================================================================
// 媒体导入与波形 / 胶片异步预加载
// =============================================================================
function registerMediaItem(item, autoPlace = true) {
  state.mediaMap.set(item.id, item);
  if (item.extracted_audio) {
    state.mediaMap.set(item.extracted_audio.id, item.extracted_audio);
  }

  if (item.kind === "video") {
    loadVideoIntoProject(item);
  } else if (item.kind === "audio") {
    fetchWaveformAsync(item.id);
    if (autoPlace) {
      placeAudioOnTimeline(item);
    }
  }
  renderMediaList();
}

function loadVideoIntoProject(videoItem) {
  state.video = videoItem;
  videoEl.src = videoItem.stream_url;
  videoEl.classList.add("loaded");
  placeholderEl.classList.add("hidden");
  videoEl.currentTime = 0;

  // 异步拉取 16 帧缩略图胶片条
  if (videoItem.filmstrip_url) {
    const img = new Image();
    img.onload = () => timeline.setFilmstrip(videoItem.id, videoItem.filmstrip_url);
    img.src = videoItem.filmstrip_url;
  }

  // 自动将分离出的原视频音轨放到 A1 原视频音轨
  const origTrack = state.tracks.find((t) => t.isOriginalAudio);
  if (origTrack) {
    origTrack.clips = [];
    if (videoItem.extracted_audio) {
      const a = videoItem.extracted_audio;
      origTrack.clips.push({
        id: uid("clip"),
        mediaId: a.id,
        name: a.name,
        timelineStart: 0,
        sourceStart: 0,
        duration: a.duration,
        sourceTotalDuration: a.duration,
        volume: 1.0,
        fadeIn: 0,
        fadeOut: 0,
      });
      fetchWaveformAsync(a.id);
    }
  }

  fitZoomToTimeline();
  afterTimelineMutated(true);
  setStatus(`已载入视频：${videoItem.name} (${videoItem.width}×${videoItem.height} ${videoItem.fps}fps · ${videoItem.duration.toFixed(1)}s)`);
}

function placeAudioOnTimeline(audioItem, targetTrack = null) {
  pushUndoSnapshot();
  let track = targetTrack;
  if (!track) {
    // 找一条空的非原音轨，否则新建一条音乐轨（方便多首钢琴曲各自成轨用 Solo 盲听对比！）
    track = state.tracks.find((t) => !t.isOriginalAudio && t.clips.length === 0);
    if (!track) {
      const shortName = audioItem.name.replace(/\.[^.]+$/, "");
      track = addMusicTrack(`🎵 A${state.tracks.length + 1} · ${shortName}`);
    } else {
      const shortName = audioItem.name.replace(/\.[^.]+$/, "");
      track.name = `🎵 A${state.tracks.indexOf(track) + 1} · ${shortName}`;
    }
  }

  const startAt = track.clips.reduce((acc, c) => Math.max(acc, c.timelineStart + c.duration), 0);
  const clip = {
    id: uid("clip"),
    mediaId: audioItem.id,
    name: audioItem.name,
    timelineStart: Number(startAt.toFixed(3)),
    sourceStart: 0,
    duration: audioItem.duration,
    sourceTotalDuration: audioItem.duration,
    volume: 1.0,
    fadeIn: 0,
    fadeOut: 0,
  };
  track.clips.push(clip);
  state.selectedClipId = clip.id;
  fitZoomToTimeline();
  afterTimelineMutated(true);
}

async function fetchWaveformAsync(mediaId) {
  try {
    const resp = await fetch(`/api/media/${mediaId}/peaks?bins=1600`);
    if (!resp.ok) return;
    const data = await resp.json();
    timeline.setWaveform(mediaId, data);
  } catch (e) {
    console.warn("Waveform fetch failed:", e);
  }
}

async function pickNativeFiles(mode) {
  setStatus(mode === "video" ? "等待选择视频文件..." : "等待选择音乐文件...");
  try {
    const resp = await fetch("/api/pick-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || "导入失败");
    }
    if (!data.items || data.items.length === 0) {
      setStatus("已取消选择");
      return;
    }
    for (const item of data.items) {
      registerMediaItem(item, true);
    }
    toast(`成功导入 ${data.items.length} 个素材`, "ok");
  } catch (err) {
    toast(err.message, "err");
    setStatus("导入出错");
  }
}

async function importByPaths(paths) {
  if (!paths.length) return;
  setStatus("正在零拷贝解析路径并提取原音轨...");
  try {
    const resp = await fetch("/api/import/path", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) throw new Error(data.error || "路径导入失败");
    for (const item of data.items) {
      registerMediaItem(item, true);
    }
    toast(`成功导入 ${data.items.length} 个本地文件`, "ok");
  } catch (err) {
    toast(err.message, "err");
  }
}

async function uploadDroppedFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  setStatus(`正在上传并解析 ${files.length} 个文件...`);
  const form = new FormData();
  for (const f of files) form.append("files", f);
  try {
    const resp = await fetch("/api/import/upload", { method: "POST", body: form });
    const data = await resp.json();
    if (!resp.ok || !data.ok) throw new Error(data.error || "上传失败");
    for (const item of data.items) {
      registerMediaItem(item, true);
    }
    toast(`成功导入 ${data.items.length} 个拖放文件`, "ok");
  } catch (err) {
    toast(err.message, "err");
  }
}

// =============================================================================
// 音画同步播放引擎 (Web Audio 主时钟 + 4K GPU 视频跟随循环)
// =============================================================================
function syncVideoElementToTime(t, forceSeek = false) {
  if (!state.video || !videoEl.src) {
    loopBadgeEl.classList.add("hidden");
    return;
  }
  const vDur = Math.max(0.1, state.video.duration);
  let targetVTime = t;
  let loopNum = 1;

  if (state.videoLoop) {
    loopNum = Math.floor(t / vDur) + 1;
    targetVTime = t % vDur;
    if (loopNum > 1) {
      loopBadgeEl.textContent = `画面循环 · 第 ${loopNum} 遍 (${targetVTime.toFixed(1)}s)`;
      loopBadgeEl.classList.remove("hidden");
    } else {
      loopBadgeEl.classList.add("hidden");
    }
  } else {
    loopBadgeEl.classList.add("hidden");
    if (t >= vDur) {
      targetVTime = Math.max(0, vDur - 0.03);
      if (!videoEl.paused) videoEl.pause();
    }
  }

  if (forceSeek || Math.abs(videoEl.currentTime - targetVTime) > 0.22) {
    try {
      videoEl.currentTime = targetVTime;
    } catch (_) {}
  }

  if (state.isPlaying && (state.videoLoop || t < vDur)) {
    if (videoEl.paused) {
      videoEl.play().catch(() => {});
    }
  }
}

async function startPlayback() {
  const total = getTotalDuration();
  if (state.currentTime >= total - 0.05) {
    state.currentTime = 0;
  }
  state.isPlaying = true;
  btnPlayEl.textContent = "⏸";

  await audioEngine.start(state.currentTime, state.tracks, state.mediaMap);
  syncVideoElementToTime(state.currentTime, true);
  if (state.video) {
    videoEl.play().catch(() => {});
  }
  startAnimationLoop();
}

function pausePlayback() {
  if (state.isPlaying) {
    state.currentTime = audioEngine.getCurrentTimelineTime();
  }
  state.isPlaying = false;
  btnPlayEl.textContent = "▶";
  audioEngine.stop();
  if (!videoEl.paused) videoEl.pause();
  cancelAnimationLoop();
  vuLEl.style.height = "0%";
  vuREl.style.height = "0%";
  timeline.updatePlayhead(state.currentTime);
  updateTimecodeUI();
}

async function restartPlaybackAtCurrentTime() {
  if (!state.isPlaying) return;
  state.currentTime = audioEngine.getCurrentTimelineTime();
  await audioEngine.start(state.currentTime, state.tracks, state.mediaMap);
  syncVideoElementToTime(state.currentTime, true);
}

function togglePlay() {
  if (state.isPlaying) pausePlayback();
  else startPlayback();
}

function seekTo(timeSec, fromUser = false) {
  const total = getTotalDuration();
  state.currentTime = Math.max(0, Math.min(total, Number(timeSec) || 0));
  timeline.updatePlayhead(state.currentTime);
  updateTimecodeUI();
  syncVideoElementToTime(state.currentTime, true);

  if (state.isPlaying && fromUser) {
    audioEngine.start(state.currentTime, state.tracks, state.mediaMap);
  }
}

function startAnimationLoop() {
  cancelAnimationLoop();
  const tick = () => {
    if (!state.isPlaying) return;
    const total = getTotalDuration();
    let t = audioEngine.getCurrentTimelineTime();

    if (t >= total) {
      if (state.loopPreview) {
        state.currentTime = 0;
        audioEngine.start(0, state.tracks, state.mediaMap);
        syncVideoElementToTime(0, true);
        t = 0;
      } else {
        state.currentTime = total;
        pausePlayback();
        return;
      }
    } else {
      state.currentTime = t;
      syncVideoElementToTime(t, false);
    }

    timeline.updatePlayhead(t);
    updateTimecodeUI();

    const lv = audioEngine.getLevels();
    vuLEl.style.height = `${Math.round(lv.l * 100)}%`;
    vuREl.style.height = `${Math.round(lv.r * 100)}%`;

    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

function cancelAnimationLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function updateTimecodeUI() {
  tcCurrentEl.textContent = formatTime(state.currentTime);
  tcTotalEl.textContent = formatTime(getTotalDuration());
}

// =============================================================================
// 左侧素材库 & 片段检视器 UI
// =============================================================================
function renderMediaList() {
  const items = [...state.mediaMap.values()];
  mediaCountEl.textContent = String(items.length);
  if (items.length === 0) {
    mediaListEl.innerHTML = `<div class="empty-hint">暂无素材，导入视频后将自动分离原视频音轨</div>`;
    return;
  }

  mediaListEl.innerHTML = "";
  for (const item of items) {
    const card = document.createElement("div");
    card.className = "media-card";

    const tagClass = item.kind === "video" ? "video" : item.is_extracted_video_audio ? "orig" : "audio";
    const tagText = item.kind === "video" ? "视频" : item.is_extracted_video_audio ? "原音" : "音乐";
    const metaText =
      item.kind === "video"
        ? `${item.width}×${item.height} · ${item.fps}fps · ${item.duration.toFixed(1)}s`
        : `${item.sample_rate ? Math.round(item.sample_rate / 1000) + "kHz · " : ""}${item.duration.toFixed(2)}s`;

    const info = document.createElement("div");
    info.className = "media-card-info";
    info.innerHTML = `
      <div class="media-card-title" title="${item.path}"><span class="media-tag ${tagClass}">${tagText}</span>${item.name}</div>
      <div class="media-card-meta">${metaText}</div>
    `;

    const btn = document.createElement("button");
    btn.className = "btn btn-sm btn-ghost";
    btn.textContent = item.kind === "video" ? "设为画面" : "+ 入轨";
    btn.addEventListener("click", () => {
      if (item.kind === "video") loadVideoIntoProject(item);
      else placeAudioOnTimeline(item);
    });

    card.append(info, btn);
    mediaListEl.appendChild(card);
  }
}

function switchSideTab(tabName) {
  document.querySelectorAll(".panel-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-body").forEach((el) => {
    el.classList.toggle("active", el.id === `tab-${tabName}`);
  });
}

function selectClip(clipId) {
  state.selectedClipId = clipId;
  timeline.render();
  renderInspector();
  if (clipId) switchSideTab("inspector");
}

function renderInspector() {
  const emptyEl = document.getElementById("inspector-empty");
  const formEl = document.getElementById("inspector-form");
  if (!state.selectedClipId) {
    emptyEl.classList.remove("hidden");
    formEl.classList.add("hidden");
    return;
  }
  const found = findClipAndTrack(state.selectedClipId);
  if (!found) {
    emptyEl.classList.remove("hidden");
    formEl.classList.add("hidden");
    return;
  }

  emptyEl.classList.add("hidden");
  formEl.classList.remove("hidden");
  const { clip, track } = found;

  document.getElementById("insp-name").textContent = clip.name;
  document.getElementById("insp-track").textContent = `轨道：${track.name}`;
  const pct = Math.round((clip.volume ?? 1) * 100);
  document.getElementById("insp-vol").value = String(pct);
  document.getElementById("insp-vol-val").textContent = `${pct}%`;
  document.getElementById("insp-fadein").value = String(Number(clip.fadeIn || 0).toFixed(2));
  document.getElementById("insp-fadeout").value = String(Number(clip.fadeOut || 0).toFixed(2));
  document.getElementById("insp-start").value = String(Number(clip.timelineStart || 0).toFixed(2));
  document.getElementById("insp-dur").value = String(Number(clip.duration || 0).toFixed(2));
  document.getElementById("insp-source-info").textContent = `源片段区间: ${clip.sourceStart.toFixed(2)}s → ${(
    clip.sourceStart + clip.duration
  ).toFixed(2)}s (源总长 ${clip.sourceTotalDuration.toFixed(2)}s)`;

  // 若已导入视频，展示「保音高对齐视频整倍」快捷工具
  const fitBox = document.getElementById("insp-fit-box");
  const fitSel = document.getElementById("insp-fit-select");
  const fitDesc = document.getElementById("insp-fit-desc");
  if (state.video && state.video.duration > 1 && !track.isOriginalAudio) {
    const vDur = state.video.duration;
    const nearestN = Math.max(1, Math.round(clip.duration / vDur));
    fitSel.innerHTML = "";
    const candidates = new Set([1, 2, 3, 4, nearestN, nearestN + 1]);
    [...candidates]
      .filter((n) => n >= 1 && n <= 12)
      .sort((a, b) => a - b)
      .forEach((n) => {
        const tgt = Number((vDur * n).toFixed(2));
        const ratio = clip.duration / tgt;
        if (ratio >= 0.5 && ratio <= 2.0) {
          const opt = document.createElement("option");
          opt.value = String(tgt);
          const pctDiff = Math.round((1 / ratio - 1) * 1000) / 10;
          const sign = pctDiff >= 0 ? "+" : "";
          opt.textContent = `${n} 遍视频 = ${tgt.toFixed(2)}s (时长 ${sign}${pctDiff}%)`;
          if (n === nearestN) opt.selected = true;
          fitSel.appendChild(opt);
        }
      });

    if (fitSel.options.length > 0) {
      const nearestTgt = vDur * nearestN;
      const diff = Math.abs(clip.duration - nearestTgt);
      fitDesc.textContent =
        diff < 0.05
          ? `✅ 当前片段 (${clip.duration.toFixed(2)}s) 已严丝合缝对齐 ${nearestN} 遍视频 (${nearestTgt.toFixed(2)}s)`
          : `当前 ${clip.duration.toFixed(2)}s，距 ${nearestN} 遍视频 (${nearestTgt.toFixed(2)}s) 差 ${diff.toFixed(2)}s，可保音高无缝贴合：`;
      fitBox.classList.remove("hidden");
    } else {
      fitBox.classList.add("hidden");
    }
  } else {
    fitBox.classList.add("hidden");
  }
}

async function fitSelectedClipToVideoMultiple() {
  if (!state.selectedClipId) return;
  const found = findClipAndTrack(state.selectedClipId);
  if (!found) return;
  const targetDur = Number(document.getElementById("insp-fit-select").value);
  if (!targetDur || targetDur <= 0) return;

  const btn = document.getElementById("btn-insp-fit");
  btn.disabled = true;
  btn.textContent = "处理中...";
  try {
    const resp = await fetch("/api/audio/fit-duration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaId: found.clip.mediaId,
        sourceStart: found.clip.sourceStart,
        duration: found.clip.duration,
        targetDuration: targetDur,
      }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) throw new Error(data.error || "对齐失败");

    const newMedia = data.item;
    state.mediaMap.set(newMedia.id, newMedia);
    fetchWaveformAsync(newMedia.id);

    pushUndoSnapshot();
    found.clip.mediaId = newMedia.id;
    found.clip.name = newMedia.name;
    found.clip.sourceStart = 0;
    found.clip.duration = newMedia.duration;
    found.clip.sourceTotalDuration = newMedia.duration;

    renderMediaList();
    fitZoomToTimeline();
    afterTimelineMutated(true);
    toast(`已保音高对齐至精确 ${newMedia.duration.toFixed(2)}s (速率 ${data.tempo_ratio}×)`, "ok");
  } catch (err) {
    toast(err.message, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "一键对齐";
  }
}

function setTool(tool) {
  state.tool = tool;
  document.getElementById("tool-select").classList.toggle("active", tool === "select");
  document.getElementById("tool-razor").classList.toggle("active", tool === "razor");
  timeline.render();
}

function setZoom(pxPerSec) {
  state.pxPerSec = Math.max(6, Math.min(180, Number(pxPerSec) || 18));
  zoomSliderEl.value = String(Math.round(state.pxPerSec));
  timeline.render();
}

function fitZoomToTimeline() {
  const scrollW = Math.max(600, document.getElementById("tl-scroll").clientWidth - 40);
  const total = Math.max(20, getTotalDuration());
  setZoom(Math.max(8, Math.min(60, scrollW / total)));
}

// =============================================================================
// 导出弹窗控制 (MP4 & Wallpaper Engine 双模式)
// =============================================================================
function openExportModal(mode) {
  if (!state.video) {
    toast("请先导入一个视频素材再导出", "err");
    return;
  }
  state.exportMode = mode;
  document.querySelectorAll(".export-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.exportMode === mode);
  });
  document.getElementById("exp-panel-mp4").classList.toggle("hidden", mode !== "mp4");
  document.getElementById("exp-panel-we").classList.toggle("hidden", mode !== "wallpaper");

  const stem = state.video.name.replace(/\.[^.]+$/, "");
  document.getElementById("exp-name").value = mode === "mp4" ? `${stem}_music` : `${stem}_wallpaper`;
  document.getElementById("exp-we-title").value = `${stem} · 音乐动态壁纸`;
  document.getElementById("exp-dir").value = state.defaultExportsDir;

  populateExportDurationOptions();
  syncExportDurationField();
  document.getElementById("exp-result").classList.add("hidden");
  document.getElementById("btn-open-exp-dir").classList.add("hidden");
  document.getElementById("modal-export").classList.remove("hidden");
}

function populateExportDurationOptions() {
  const sel = document.getElementById("exp-dur-mode");
  sel.innerHTML = "";
  const vDur = state.video ? state.video.duration : 32;
  const audioDur = getAudibleAudioDuration() || getTotalDuration();
  const nearestN = Math.max(1, Math.round(audioDur / vDur));

  const addOpt = (val, text) => {
    const o = document.createElement("option");
    o.value = val;
    o.textContent = text;
    sel.appendChild(o);
  };

  addOpt(
    `vmult:${nearestN}`,
    `🎬 视频整倍推荐：${nearestN} 遍 = ${(vDur * nearestN).toFixed(2)}s（首尾帧无缝相连）`
  );
  const mults = new Set([1, 2, 3, 4, nearestN + 1]);
  mults.delete(nearestN);
  [...mults]
    .filter((n) => n >= 1 && n <= 12)
    .sort((a, b) => a - b)
    .forEach((n) => {
      addOpt(`vmult:${n}`, `视频 ${n} 遍 = ${(vDur * n).toFixed(2)}s`);
    });
  addOpt("timeline", `仅按当前音频总长 (${audioDur.toFixed(2)}s，不锁视频整倍)`);
  addOpt("custom", "自定义秒数");
  sel.value = `vmult:${nearestN}`;
}

function syncExportDurationField() {
  const durMode = document.getElementById("exp-dur-mode").value;
  const durInput = document.getElementById("exp-duration");
  const vDur = state.video ? state.video.duration : 32;
  const audioDur = getAudibleAudioDuration() || getTotalDuration();

  if (durMode.startsWith("vmult:")) {
    const n = Number(durMode.split(":")[1]) || 1;
    durInput.value = (vDur * n).toFixed(2);
    durInput.readOnly = true;
  } else if (durMode === "timeline") {
    durInput.value = audioDur.toFixed(2);
    durInput.readOnly = true;
  } else {
    durInput.readOnly = false;
  }
  updateExportSyncBanner();
}

function updateExportSyncBanner() {
  const banner = document.getElementById("exp-sync-banner");
  const textEl = document.getElementById("exp-sync-text");
  const fitWrap = document.getElementById("exp-fit-wrap");
  const fitChk = document.getElementById("exp-fit-audio");

  const targetDur = Number(document.getElementById("exp-duration").value) || 0;
  const vDur = state.video ? state.video.duration : 0;
  const audioDur = getAudibleAudioDuration();

  if (!vDur || !audioDur || targetDur <= 0) {
    banner.classList.add("hidden");
    return;
  }

  const ratioToVideo = targetDur / vDur;
  const isVideoMult = Math.abs(ratioToVideo - Math.round(ratioToVideo)) < 0.005;
  const multN = Math.round(ratioToVideo);
  const diffAudio = Math.abs(targetDur - audioDur);
  const tempoRatio = audioDur / targetDur;

  banner.classList.remove("hidden", "ok", "warn");
  if (isVideoMult && diffAudio < 0.05) {
    banner.classList.add("ok");
    textEl.textContent = `✅ 音画完美对齐：有效音频 (${audioDur.toFixed(2)}s) 与 ${multN} 遍视频 (${targetDur.toFixed(2)}s) 严丝合缝，首尾帧与音乐同时无缝循环！`;
    fitWrap.classList.add("hidden");
    fitChk.checked = false;
  } else if (isVideoMult) {
    banner.classList.add("warn");
    const canStretch = tempoRatio >= 0.75 && tempoRatio <= 1.35;
    const pct = Math.abs((1 - tempoRatio) * 100).toFixed(1);
    textEl.textContent =
      `⚠ 画面已锁定 ${multN} 遍整周期 (${targetDur.toFixed(2)}s，保证首尾帧相连)，但当前音频为 ${audioDur.toFixed(2)}s（差 ${diffAudio.toFixed(2)}s / 约 ${pct}%）。` +
      (canStretch ? "" : "（差值较大，建议回到时间轴切块/复制或换更接近的视频遍数）");
    fitWrap.classList.toggle("hidden", !canStretch);
    fitChk.checked = canStretch;
  } else {
    banner.classList.add("warn");
    textEl.textContent = `⚠ 注意：${targetDur.toFixed(2)}s 不是原视频 (${vDur.toFixed(2)}s) 的整数倍，导出 MP4 循环播放时画面会在结尾跳回第 1 帧。建议选上方「视频整倍」。`;
    fitWrap.classList.add("hidden");
    fitChk.checked = false;
  }
}

async function runExport() {
  const btn = document.getElementById("btn-run-export");
  const resBox = document.getElementById("exp-result");
  const openBtn = document.getElementById("btn-open-exp-dir");

  btn.disabled = true;
  btn.textContent = "⏳ FFmpeg 正在极速导出...";
  resBox.classList.add("hidden");
  openBtn.classList.add("hidden");

  const duration = Math.max(1, Number(document.getElementById("exp-duration").value) || getTotalDuration());
  const outputName = document.getElementById("exp-name").value.trim();
  const outputDir = document.getElementById("exp-dir").value.trim() || state.defaultExportsDir;
  const fitAudio =
    !document.getElementById("exp-fit-wrap").classList.contains("hidden") &&
    document.getElementById("exp-fit-audio").checked;
  const sourceAudioDuration = getAudibleAudioDuration();

  const basePayload = {
    videoId: state.video.id,
    tracks: state.tracks,
    duration,
    fitAudioToDuration: fitAudio,
    sourceAudioDuration,
    outputName,
    outputDir,
  };

  try {
    let url = "/api/export/mp4";
    let payload = basePayload;
    if (state.exportMode === "mp4") {
      payload = {
        ...basePayload,
        videoLoop: document.getElementById("exp-mp4-loop").checked,
        audioCodec: document.getElementById("exp-mp4-acodec").value,
      };
    } else {
      url = "/api/export/wallpaper";
      payload = {
        ...basePayload,
        title: document.getElementById("exp-we-title").value.trim(),
        audioFormat: document.getElementById("exp-we-aformat").value,
        seamlessTailSec: Number(document.getElementById("exp-we-tail").value) || 0,
      };
    }

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) throw new Error(data.error || "导出失败");

    resBox.className = "exp-result ok";
    if (data.mode === "mp4") {
      state.lastExportPath = data.output_path;
      resBox.innerHTML =
        `✅ <strong>MP4 导出成功</strong>（耗时 ${data.elapsed_sec}s · 原画质零重编码直出）<br/>` +
        `路径：${data.output_path}<br/>` +
        `体积：${data.size_mb} MB ｜ 时长：${data.duration.toFixed(2)}s ｜ 视频循环：${data.video_loops} 遍 ｜ 混音片段：${data.audio_clips_mixed} 个`;
    } else {
      state.lastExportPath = data.output_dir;
      const listStr = data.files.map((f) => `${f.name} (${f.size_mb} MB)`).join(" · ");
      resBox.innerHTML =
        `✅ <strong>Wallpaper Engine 壁纸包导出成功</strong>（耗时 ${data.elapsed_sec}s）<br/>` +
        `工程目录：${data.output_dir}<br/>` +
        `包含文件：${listStr}<br/>` +
        `使用方法：在 Wallpaper Engine 中点击「打开壁纸 → 从文件打开 → 选中 <b>project.json</b>」`;
    }
    resBox.classList.remove("hidden");
    openBtn.classList.remove("hidden");
    toast("导出完成！", "ok");
  } catch (err) {
    resBox.className = "exp-result err";
    resBox.textContent = `❌ 导出失败：${err.message}`;
    resBox.classList.remove("hidden");
    toast(err.message, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "🚀 开始导出";
  }
}

// =============================================================================
// 事件绑定与初始化
// =============================================================================
function bindUIEvents() {
  // 顶部导入与导出
  document.getElementById("btn-import-video").addEventListener("click", () => pickNativeFiles("video"));
  document.getElementById("btn-import-audio").addEventListener("click", () => pickNativeFiles("audio"));
  document.getElementById("btn-export-mp4").addEventListener("click", () => openExportModal("mp4"));
  document.getElementById("btn-export-we").addEventListener("click", () => openExportModal("wallpaper"));
  document.getElementById("btn-shortcuts").addEventListener("click", () => {
    document.getElementById("modal-shortcuts").classList.remove("hidden");
  });

  // 路径导入弹窗
  document.getElementById("btn-path-modal").addEventListener("click", () => {
    document.getElementById("modal-path").classList.remove("hidden");
  });
  document.getElementById("btn-confirm-paths").addEventListener("click", async () => {
    const raw = document.getElementById("input-paths").value;
    const paths = raw
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
    document.getElementById("modal-path").classList.add("hidden");
    await importByPaths(paths);
  });

  // 通用弹窗关闭
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.add("hidden");
    });
  });

  // 侧边页签
  document.querySelectorAll(".panel-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchSideTab(btn.dataset.tab));
  });

  // 拖放文件上传
  const dropZone = document.getElementById("drop-zone");
  ["dragenter", "dragover"].forEach((ev) => {
    dropZone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropZone.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    dropZone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
    });
  });
  dropZone.addEventListener("drop", (e) => {
    if (e.dataTransfer?.files?.length) {
      uploadDroppedFiles(e.dataTransfer.files);
    }
  });

  // 片段属性检视器绑定
  const inspVol = document.getElementById("insp-vol");
  inspVol.addEventListener("input", () => {
    const found = findClipAndTrack(state.selectedClipId);
    if (!found) return;
    const pct = Number(inspVol.value);
    document.getElementById("insp-vol-val").textContent = `${pct}%`;
    found.clip.volume = pct / 100;
    timeline.render();
  });
  inspVol.addEventListener("change", () => {
    if (state.isPlaying) restartPlaybackAtCurrentTime();
  });

  const bindInspNum = (id, applyFn) => {
    document.getElementById(id).addEventListener("change", (e) => {
      const found = findClipAndTrack(state.selectedClipId);
      if (!found) return;
      pushUndoSnapshot();
      applyFn(found.clip, Number(e.target.value));
      afterTimelineMutated(true);
    });
  };
  bindInspNum("insp-fadein", (c, v) => {
    c.fadeIn = Math.max(0, Math.min(c.duration * 0.5, v || 0));
  });
  bindInspNum("insp-fadeout", (c, v) => {
    c.fadeOut = Math.max(0, Math.min(c.duration * 0.5, v || 0));
  });
  bindInspNum("insp-start", (c, v) => {
    c.timelineStart = Math.max(0, v || 0);
  });
  bindInspNum("insp-dur", (c, v) => {
    const maxD = Math.max(0.1, c.sourceTotalDuration - c.sourceStart);
    c.duration = Math.max(0.1, Math.min(maxD, v || 0.1));
  });

  document.getElementById("btn-insp-split").addEventListener("click", () => splitAtPlayhead());
  document.getElementById("btn-insp-dup").addEventListener("click", () => duplicateSelectedClip());
  document.getElementById("btn-insp-del").addEventListener("click", () => deleteSelectedClip());
  document.getElementById("btn-insp-fit").addEventListener("click", fitSelectedClipToVideoMultiple);

  // 传输与监视器控制
  btnPlayEl.addEventListener("click", togglePlay);
  document.getElementById("btn-to-start").addEventListener("click", () => seekTo(0, true));
  document.getElementById("btn-test-seam").addEventListener("click", () => {
    const total = getTotalDuration();
    state.loopPreview = true;
    document.getElementById("chk-loop-preview").checked = true;
    seekTo(Math.max(0, total - 5.0), true);
    if (!state.isPlaying) startPlayback();
    toast("已跳至末尾前 5 秒开启循环试听接缝");
  });
  document.getElementById("chk-loop-preview").addEventListener("change", (e) => {
    state.loopPreview = e.target.checked;
  });
  document.getElementById("chk-video-loop").addEventListener("change", (e) => {
    state.videoLoop = e.target.checked;
    timeline.render();
    syncVideoElementToTime(state.currentTime, true);
  });
  document.getElementById("master-vol").addEventListener("input", (e) => {
    const pct = Number(e.target.value);
    document.getElementById("master-vol-val").textContent = `${pct}%`;
    audioEngine.setMasterVolume(pct / 100);
  });
  document.getElementById("btn-fullscreen").addEventListener("click", () => {
    const stage = document.getElementById("monitor-stage");
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen?.();
  });

  // 时间轴工具栏
  document.getElementById("tool-select").addEventListener("click", () => setTool("select"));
  document.getElementById("tool-razor").addEventListener("click", () => setTool("razor"));
  document.getElementById("btn-split-playhead").addEventListener("click", splitAtPlayhead);
  document.getElementById("btn-delete-clip").addEventListener("click", deleteSelectedClip);
  document.getElementById("btn-undo").addEventListener("click", undo);
  document.getElementById("btn-redo").addEventListener("click", redo);
  document.getElementById("chk-snap").addEventListener("change", (e) => {
    state.snapEnabled = e.target.checked;
  });
  document.getElementById("btn-add-track").addEventListener("click", () => addMusicTrack());

  zoomSliderEl.addEventListener("input", (e) => setZoom(e.target.value));
  document.getElementById("btn-zoom-in").addEventListener("click", () => setZoom(state.pxPerSec * 1.25));
  document.getElementById("btn-zoom-out").addEventListener("click", () => setZoom(state.pxPerSec / 1.25));
  document.getElementById("btn-zoom-fit").addEventListener("click", fitZoomToTimeline);

  // 导出弹窗切换与触发
  document.querySelectorAll(".export-tab").forEach((btn) => {
    btn.addEventListener("click", () => openExportModal(btn.dataset.exportMode));
  });
  document.getElementById("exp-dur-mode").addEventListener("change", syncExportDurationField);
  document.getElementById("exp-duration").addEventListener("input", updateExportSyncBanner);
  document.getElementById("btn-pick-exp-dir").addEventListener("click", async () => {
    const resp = await fetch("/api/pick-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "folder" }),
    });
    const data = await resp.json();
    if (data.ok && data.folder) {
      document.getElementById("exp-dir").value = data.folder;
    }
  });
  document.getElementById("btn-run-export").addEventListener("click", runExport);
  document.getElementById("btn-open-exp-dir").addEventListener("click", async () => {
    await fetch("/api/open-folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: state.lastExportPath || state.defaultExportsDir }),
    });
  });

  // 全局键盘快捷键
  window.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;

    if (e.code === "Space") {
      e.preventDefault();
      togglePlay();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      splitAtPlayhead();
    } else if (!e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === "v") setTool("select");
      else if (k === "c") setTool("razor");
      else if (k === "s") splitAtPlayhead();
      else if (k === "n") {
        state.snapEnabled = !state.snapEnabled;
        document.getElementById("chk-snap").checked = state.snapEnabled;
        toast(state.snapEnabled ? "磁吸对齐：开" : "磁吸对齐：关");
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelectedClip();
      } else if (e.key === "Home") {
        e.preventDefault();
        seekTo(0, true);
      }
    }
  });
}

async function init() {
  bindUIEvents();
  try {
    const resp = await fetch("/api/health");
    const info = await resp.json();
    state.defaultExportsDir = info.exports_dir || "";
    setStatus("就绪 · 4K 硬解预览 + 本机原生 FFmpeg 零重编码引擎在线");
  } catch (e) {
    setStatus("⚠ 无法连接本地后端服务");
  }
  timeline.render();
  updateTimecodeUI();
}

init();
