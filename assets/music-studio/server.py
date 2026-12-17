"""
音乐壁纸 HTML 工作室 — 本机轻量后端 (Starlette + Uvicorn + 原生 FFmpeg)

核心职责:
1. 本机原生文件选择弹窗 (零拷贝导入 4K 60fps 大视频与无损音乐) + 浏览器拖放上传
2. HTTP Range (206 Partial Content) 流式视频分发，确保 4K 60fps 任意拖拽零卡顿
3. 原视频音轨自动分离 (48kHz WAV)、高精度 Peak+RMS 波形提取、16 帧视频缩略图胶片条
4. 多轨多片段精准 FFmpeg 混音引擎 (Split / Trim / Drag / FadeIn / FadeOut / Volume / Mute / Solo)
5. 双模式导出:
   - 合成 MP4 视频 (-c:v copy 零重编码直出 + 无损循环拼接)
   - Wallpaper Engine 离线 HTML 壁纸工程包 (index.html + project.json + preview.jpg + 无声视频 + 独立循环音频)
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import math
import mimetypes
import os
import re
import shutil
import struct
import subprocess
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import uvicorn
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import (
    FileResponse,
    JSONResponse,
    Response,
    StreamingResponse,
)
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

# =============================================================================
# 路径与工具发现
# =============================================================================

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
CACHE_DIR = BASE_DIR / "workspace_cache"
UPLOAD_DIR = CACHE_DIR / "uploads"
AUDIO_CACHE_DIR = CACHE_DIR / "extracted_audio"
STRETCH_CACHE_DIR = CACHE_DIR / "stretched_audio"
PEAKS_CACHE_DIR = CACHE_DIR / "peaks"
FILMSTRIP_CACHE_DIR = CACHE_DIR / "filmstrips"
EXPORTS_DIR = Path(os.environ.get("STUDIO_EXPORTS_DIR") or (BASE_DIR / "exports"))

for _d in (
    STATIC_DIR,
    CACHE_DIR,
    UPLOAD_DIR,
    AUDIO_CACHE_DIR,
    STRETCH_CACHE_DIR,
    PEAKS_CACHE_DIR,
    FILMSTRIP_CACHE_DIR,
    EXPORTS_DIR,
):
    _d.mkdir(parents=True, exist_ok=True)


def _find_binary(name: str, env_var: str) -> str:
    env_path = os.environ.get(env_var)
    if env_path and Path(env_path).is_file():
        return env_path
    found = shutil.which(name)
    if found:
        return found
    raise RuntimeError(
        f"找不到 {name}，请安装 FFmpeg 并加入系统 PATH，或设置环境变量 {env_var}"
    )


FFMPEG_BIN = _find_binary("ffmpeg", "FFMPEG_BIN")
FFPROBE_BIN = _find_binary("ffprobe", "FFPROBE_BIN")

VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}
AUDIO_EXTS = {".flac", ".wav", ".mp3", ".ogg", ".m4a", ".aac", ".opus", ".wma"}

# 内存中注册的媒体库 (media_id -> metadata dict)
MEDIA_REGISTRY: Dict[str, Dict[str, Any]] = {}
PATH_TO_ID: Dict[str, str] = {}
PICKER_LOCK = threading.Lock()


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "_", name).strip(" .")
    return cleaned or f"export_{int(time.time())}"


def _run_subprocess(cmd: List[str], timeout: Optional[int] = None) -> subprocess.CompletedProcess:
    creationflags = 0
    if os.name == "nt":
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=timeout,
        creationflags=creationflags,
    )


def probe_media(file_path: Path) -> Dict[str, Any]:
    """使用 ffprobe 精确读取音视频流元数据。"""
    cmd = [
        FFPROBE_BIN,
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(file_path),
    ]
    res = _run_subprocess(cmd, timeout=20)
    if res.returncode != 0:
        err = res.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"ffprobe 解析失败: {err}")

    data = json.loads(res.stdout.decode("utf-8", errors="replace"))
    fmt = data.get("format", {})
    streams = data.get("streams", [])

    v_stream = next((s for s in streams if s.get("codec_type") == "video" and s.get("disposition", {}).get("attached_pic", 0) == 0), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    duration = float(fmt.get("duration") or 0.0)
    if duration <= 0 and v_stream and v_stream.get("duration"):
        duration = float(v_stream["duration"])
    if duration <= 0 and a_stream and a_stream.get("duration"):
        duration = float(a_stream["duration"])

    ext = file_path.suffix.lower()
    if v_stream is not None and ext not in AUDIO_EXTS:
        kind = "video"
    elif a_stream is not None:
        kind = "audio"
    else:
        raise RuntimeError(f"文件不含可识别的音视频流: {file_path.name}")

    fps = 0.0
    width = 0
    height = 0
    v_codec = ""
    if v_stream:
        width = int(v_stream.get("width") or 0)
        height = int(v_stream.get("height") or 0)
        v_codec = str(v_stream.get("codec_name") or "")
        rate_str = v_stream.get("avg_frame_rate") or v_stream.get("r_frame_rate") or "0/1"
        if "/" in rate_str:
            num, den = rate_str.split("/", 1)
            try:
                fps = round(float(num) / float(den), 2) if float(den) > 0 else 0.0
            except ValueError:
                fps = 0.0

    sample_rate = int(a_stream.get("sample_rate") or 0) if a_stream else 0
    channels = int(a_stream.get("channels") or 0) if a_stream else 0
    a_codec = str(a_stream.get("codec_name") or "") if a_stream else ""

    return {
        "kind": kind,
        "duration": round(duration, 4),
        "size_bytes": file_path.stat().st_size,
        "width": width,
        "height": height,
        "fps": fps,
        "v_codec": v_codec,
        "has_audio": a_stream is not None,
        "sample_rate": sample_rate,
        "channels": channels,
        "a_codec": a_codec,
    }


def _file_fingerprint(file_path: Path) -> str:
    st = file_path.stat()
    raw = f"{file_path.resolve()}|{st.st_size}|{st.st_mtime_ns}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]


def register_local_file(file_path: Path, display_name: Optional[str] = None, auto_extract_audio: bool = True) -> Dict[str, Any]:
    """注册本机音视频文件（零拷贝）；若为含音轨视频则自动分离出可编辑原音轨。"""
    resolved = file_path.resolve()
    if not resolved.is_file():
        raise FileNotFoundError(f"文件不存在: {resolved}")

    key = str(resolved).lower()
    if key in PATH_TO_ID and PATH_TO_ID[key] in MEDIA_REGISTRY:
        existing = MEDIA_REGISTRY[PATH_TO_ID[key]]
        # 若原文件未变直接复用
        if Path(existing["path"]).is_file() and Path(existing["path"]).stat().st_mtime_ns == resolved.stat().st_mtime_ns:
            return existing

    info = probe_media(resolved)
    media_id = _file_fingerprint(resolved)
    # 避免极少数哈希碰撞
    while media_id in MEDIA_REGISTRY and Path(MEDIA_REGISTRY[media_id]["path"]).resolve() != resolved:
        media_id = uuid.uuid4().hex[:12]

    item: Dict[str, Any] = {
        "id": media_id,
        "name": display_name or resolved.name,
        "path": str(resolved),
        "stream_url": f"/api/media/{media_id}/stream",
        "peaks_url": f"/api/media/{media_id}/peaks",
        "filmstrip_url": f"/api/media/{media_id}/filmstrip" if info["kind"] == "video" else None,
        "extracted_audio": None,
        **info,
    }
    MEDIA_REGISTRY[media_id] = item
    PATH_TO_ID[key] = media_id

    # 若视频含原音轨，自动用 FFmpeg 快速抽取为 48kHz WAV 以便前端 Web Audio 精确切割与画波形
    if auto_extract_audio and info["kind"] == "video" and info["has_audio"]:
        wav_path = AUDIO_CACHE_DIR / f"{media_id}_orig_audio.wav"
        if not wav_path.is_file():
            cmd = [
                FFMPEG_BIN,
                "-y",
                "-v",
                "error",
                "-i",
                str(resolved),
                "-vn",
                "-ac",
                "2",
                "-ar",
                "48000",
                "-c:a",
                "pcm_s16le",
                str(wav_path),
            ]
            res = _run_subprocess(cmd, timeout=120)
            if res.returncode != 0:
                err = res.stderr.decode("utf-8", errors="replace")
                raise RuntimeError(f"抽取原视频音轨失败: {err}")

        orig_audio_item = register_local_file(
            wav_path,
            display_name=f"{resolved.stem} (原视频音轨)",
            auto_extract_audio=False,
        )
        orig_audio_item["is_extracted_video_audio"] = True
        orig_audio_item["parent_video_id"] = media_id
        item["extracted_audio"] = orig_audio_item

    return item


def compute_waveform_peaks(media_id: str, bins: int = 1600) -> Dict[str, Any]:
    """用 FFmpeg 极速计算音频 Peak + RMS 波形包络并缓存为 JSON。"""
    if media_id not in MEDIA_REGISTRY:
        raise KeyError("媒体不存在")

    item = MEDIA_REGISTRY[media_id]
    # 若直接对视频请求波形，自动转发到其抽取的原音轨
    if item["kind"] == "video" and item.get("extracted_audio"):
        media_id = item["extracted_audio"]["id"]
        item = MEDIA_REGISTRY[media_id]

    bins = max(128, min(4000, int(bins)))
    cache_file = PEAKS_CACHE_DIR / f"{media_id}_{bins}.json"
    if cache_file.is_file():
        return json.loads(cache_file.read_text(encoding="utf-8"))

    src_path = Path(item["path"])
    # 解码为 8000Hz 单声道 32-bit float PCM (3 分钟仅 ~5.7 MB，耗时 < 0.2s)
    cmd = [
        FFMPEG_BIN,
        "-v",
        "error",
        "-i",
        str(src_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "8000",
        "-f",
        "f32le",
        "-",
    ]
    res = _run_subprocess(cmd, timeout=60)
    if res.returncode != 0:
        err = res.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"波形解码失败: {err}")

    raw = res.stdout
    total_samples = len(raw) // 4
    if total_samples == 0:
        payload = {"duration": item["duration"], "bins": bins, "peaks": [0.0] * bins, "rms": [0.0] * bins}
        cache_file.write_text(json.dumps(payload), encoding="utf-8")
        return payload

    samples = struct.unpack(f"<{total_samples}f", raw[: total_samples * 4])
    peaks: List[float] = []
    rms_list: List[float] = []
    step = total_samples / bins

    max_peak = 1e-6
    for i in range(bins):
        s0 = int(i * step)
        s1 = max(s0 + 1, int((i + 1) * step))
        seg = samples[s0:s1]
        if not seg:
            peaks.append(0.0)
            rms_list.append(0.0)
            continue
        p = 0.0
        sq = 0.0
        for v in seg:
            av = abs(v)
            if av > p:
                p = av
            sq += v * v
        r = math.sqrt(sq / len(seg))
        if p > max_peak:
            max_peak = p
        peaks.append(p)
        rms_list.append(r)

    # 轻度归一化，保证安静的钢琴曲波形也清晰可见（但保留相对响度差异，封顶不放大纯底噪）
    norm = max(max_peak, 0.15)
    peaks_out = [round(min(1.0, p / norm), 4) for p in peaks]
    rms_out = [round(min(1.0, r / norm), 4) for r in rms_list]

    payload = {
        "duration": item["duration"],
        "bins": bins,
        "peaks": peaks_out,
        "rms": rms_out,
    }
    cache_file.write_text(json.dumps(payload), encoding="utf-8")
    return payload


def build_video_filmstrip(media_id: str, frames: int = 16) -> Path:
    """用 FFmpeg 均匀抽帧拼接水平胶片缩略图精灵 (2560x90 JPEG)。"""
    if media_id not in MEDIA_REGISTRY:
        raise KeyError("媒体不存在")
    item = MEDIA_REGISTRY[media_id]
    if item["kind"] != "video":
        raise ValueError("仅支持视频生成缩略图胶片")

    out_jpg = FILMSTRIP_CACHE_DIR / f"{media_id}_strip{frames}.jpg"
    if out_jpg.is_file():
        return out_jpg

    duration = max(0.5, float(item["duration"]))
    fps_val = frames / duration
    vf = f"fps={fps_val:.6f},scale=160:90:force_original_aspect_ratio=increase,crop=160:90,tile={frames}x1"
    cmd = [
        FFMPEG_BIN,
        "-y",
        "-v",
        "error",
        "-i",
        item["path"],
        "-frames:v",
        "1",
        "-vf",
        vf,
        "-q:v",
        "5",
        str(out_jpg),
    ]
    res = _run_subprocess(cmd, timeout=90)
    if res.returncode != 0 or not out_jpg.is_file():
        # 兜底：若短视频 fps 采样帧数略少，放宽 tile
        cmd_fb = [
            FFMPEG_BIN,
            "-y",
            "-v",
            "error",
            "-i",
            item["path"],
            "-vf",
            f"fps={max(0.25, fps_val):.4f},scale=160:90:force_original_aspect_ratio=increase,crop=160:90,tile={frames}x1:padding=0",
            "-frames:v",
            "1",
            "-q:v",
            "5",
            str(out_jpg),
        ]
        res2 = _run_subprocess(cmd_fb, timeout=90)
        if res2.returncode != 0 or not out_jpg.is_file():
            raise RuntimeError(f"胶片生成失败: {res2.stderr.decode('utf-8', errors='replace')}")
    return out_jpg


# =============================================================================
# 多轨多片段精准 FFmpeg 混音与双模式导出引擎
# =============================================================================

def _collect_active_clips(tracks: List[Dict[str, Any]], target_duration: float) -> List[Dict[str, Any]]:
    """根据 Mute / Solo 规则筛选并裁剪所有在 [0, target_duration] 区间内有效的音频片段。"""
    has_solo = any(bool(t.get("solo")) and not bool(t.get("muted")) for t in tracks)
    active: List[Dict[str, Any]] = []

    for track in tracks:
        if bool(track.get("muted")):
            continue
        if has_solo and not bool(track.get("solo")):
            continue
        track_vol = max(0.0, float(track.get("volume", 1.0)))
        if track_vol <= 0.0001:
            continue

        for clip in track.get("clips", []):
            media_id = clip.get("mediaId")
            if not media_id or media_id not in MEDIA_REGISTRY:
                continue
            media = MEDIA_REGISTRY[media_id]
            if media["kind"] == "video" and media.get("extracted_audio"):
                media = media["extracted_audio"]

            tl_start = float(clip.get("timelineStart", 0.0))
            src_start = max(0.0, float(clip.get("sourceStart", 0.0)))
            dur = max(0.0, float(clip.get("duration", 0.0)))
            clip_vol = max(0.0, float(clip.get("volume", 1.0)))
            fade_in = max(0.0, float(clip.get("fadeIn", 0.0)))
            fade_out = max(0.0, float(clip.get("fadeOut", 0.0)))

            if dur <= 0.01 or clip_vol <= 0.0001:
                continue

            # 处理左侧越界 (tl_start < 0)
            if tl_start < 0:
                cut_left = -tl_start
                if cut_left >= dur:
                    continue
                src_start += cut_left
                dur -= cut_left
                fade_in = max(0.0, fade_in - cut_left)
                tl_start = 0.0

            # 处理右侧越界 (tl_start >= target_duration)
            if tl_start >= target_duration:
                continue
            if tl_start + dur > target_duration:
                dur = target_duration - tl_start

            if dur <= 0.01:
                continue

            # 确保 fade 不超过片段时长
            fade_in = min(fade_in, dur * 0.5)
            fade_out = min(fade_out, dur - fade_in)

            active.append(
                {
                    "path": media["path"],
                    "source_start": round(src_start, 4),
                    "duration": round(dur, 4),
                    "timeline_start": round(tl_start, 4),
                    "gain": round(track_vol * clip_vol, 4),
                    "fade_in": round(fade_in, 4),
                    "fade_out": round(fade_out, 4),
                }
            )

    return active


def stretch_audio_clip_to_duration(
    media_id: str,
    source_start: float,
    source_duration: float,
    target_duration: float,
) -> Dict[str, Any]:
    """用母带级 FFmpeg rubberband 保音高时间拉伸，将音频片段精确对齐到目标时长（如视频整数倍）。"""
    if media_id not in MEDIA_REGISTRY:
        raise ValueError("音频素材不存在")
    item = MEDIA_REGISTRY[media_id]
    if item["kind"] == "video" and item.get("extracted_audio"):
        item = item["extracted_audio"]

    src_start = max(0.0, float(source_start))
    src_dur = max(0.2, float(source_duration))
    tgt_dur = max(0.5, min(3600.0, float(target_duration)))
    tempo = src_dur / tgt_dur
    if tempo < 0.5 or tempo > 2.0:
        raise ValueError(f"拉伸比例 {tempo:.2f}x 超出保真范围 (0.5x ~ 2.0x)，请先选择更接近的视频循环遍数")

    stem = Path(item["name"]).stem
    tag = hashlib.sha1(f"{item['id']}|{src_start:.3f}|{src_dur:.3f}|{tgt_dur:.4f}".encode()).hexdigest()[:8]
    out_flac = STRETCH_CACHE_DIR / f"{_safe_filename(stem)}_fit{tgt_dur:.2f}s_{tag}.flac"

    if not out_flac.is_file():
        af = (
            f"rubberband=tempo={tempo:.8f}:transients=crisp:pitchq=quality,"
            f"apad=whole_dur={tgt_dur:.4f},atrim=0:{tgt_dur:.4f},asetpts=PTS-STARTPTS"
        )
        cmd = [
            FFMPEG_BIN,
            "-y",
            "-v",
            "error",
            "-ss",
            f"{src_start:.4f}",
            "-t",
            f"{src_dur:.4f}",
            "-i",
            item["path"],
            "-af",
            af,
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "flac",
            str(out_flac),
        ]
        res = _run_subprocess(cmd, timeout=180)
        if res.returncode != 0:
            err = res.stderr.decode("utf-8", errors="replace")
            raise RuntimeError(f"音频保音高对齐失败: {err}")

    display_name = f"{stem} [对齐 {tgt_dur:.2f}s]"
    new_item = register_local_file(out_flac, display_name=display_name, auto_extract_audio=False)
    return {
        "ok": True,
        "item": new_item,
        "tempo_ratio": round(tempo, 5),
        "target_duration": round(tgt_dur, 4),
    }


def render_mixed_audio(
    tracks: List[Dict[str, Any]],
    target_duration: float,
    out_audio_path: Path,
    audio_format: str = "wav",
    seamless_tail_sec: float = 0.0,
    fit_from_duration: Optional[float] = None,
) -> Tuple[bool, int]:
    """
    将多轨多片段精确混音渲染为目标音频文件。
    若提供 fit_from_duration 且与 target_duration 存在差异，则先按 fit_from_duration 混音，
    再用母带级 rubberband 保音高精准拉伸到 target_duration（严丝合缝贴合视频整数倍！）。
    返回: (has_audio_content, clip_count)
    """
    mix_dur = float(fit_from_duration) if (fit_from_duration and fit_from_duration > 0.5) else float(target_duration)
    need_stretch = (
        fit_from_duration is not None
        and fit_from_duration > 0.5
        and abs(fit_from_duration - target_duration) >= 0.03
    )
    clips = _collect_active_clips(tracks, mix_dur)
    if not clips:
        return False, 0

    cmd: List[str] = [FFMPEG_BIN, "-y", "-v", "error"]
    for c in clips:
        # 每个片段独立输入级精确 seek，速度更快且完全兼容同一素材被切块成多段，不触发 filter_complex 单源多用冲突
        cmd.extend(
            [
                "-ss",
                f"{c['source_start']:.4f}",
                "-t",
                f"{c['duration']:.4f}",
                "-i",
                c["path"],
            ]
        )

    filter_parts: List[str] = [
        f"anullsrc=r=48000:cl=stereo:d={mix_dur:.4f}[base]"
    ]
    mix_labels: List[str] = ["[base]"]

    for i, c in enumerate(clips):
        chain = [
            f"[{i}:a]asetpts=PTS-STARTPTS",
            "aresample=48000",
            "aformat=channel_layouts=stereo",
        ]
        if c["fade_in"] > 0.005:
            chain.append(f"afade=t=in:st=0:d={c['fade_in']:.4f}:curve=hsin")
        if c["fade_out"] > 0.005:
            fo_st = max(0.0, c["duration"] - c["fade_out"])
            chain.append(f"afade=t=out:st={fo_st:.4f}:d={c['fade_out']:.4f}:curve=hsin")
        if abs(c["gain"] - 1.0) > 0.001:
            chain.append(f"volume={c['gain']:.4f}")
        delay_ms = int(round(c["timeline_start"] * 1000.0))
        if delay_ms > 0:
            chain.append(f"adelay={delay_ms}|{delay_ms}")

        label = f"c{i}"
        filter_parts.append(",".join(chain) + f"[{label}]")
        mix_labels.append(f"[{label}]")

    mix_in = "".join(mix_labels)
    filter_parts.append(
        f"{mix_in}amix=inputs={len(mix_labels)}:duration=first:normalize=0,"
        f"atrim=0:{mix_dur:.4f},asetpts=PTS-STARTPTS,alimiter=limit=0.96[mixed]"
    )

    cur_label = "[mixed]"
    cur_dur = mix_dur

    # 可选：Tail-to-Head 无缝循环尾音叠加处理（先叠尾音再做最终精准拉伸，防止尾音被裁掉）
    if seamless_tail_sec > 0.2 and cur_dur > seamless_tail_sec * 2.5:
        cut = round(cur_dur - seamless_tail_sec, 4)
        fo_main = round(cut - 0.04, 4)
        filter_parts.append(
            f"{cur_label}asplit=2[m_body][m_tail];"
            f"[m_body]atrim=0:{cut:.4f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.025:curve=hsin,afade=t=out:st={fo_main:.4f}:d=0.04:curve=hsin[mb];"
            f"[m_tail]atrim={cut:.4f}:{cur_dur:.4f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.04:curve=hsin,afade=t=out:st=0:d={seamless_tail_sec:.4f}:curve=qsin[mt];"
            f"[mb][mt]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.96[looped]"
        )
        cur_label = "[looped]"
        cur_dur = cut
        if abs(cur_dur - target_duration) >= 0.03 and fit_from_duration is not None:
            need_stretch = True

    if need_stretch:
        tempo = cur_dur / target_duration
        if 0.5 <= tempo <= 2.0:
            filter_parts.append(
                f"{cur_label}rubberband=tempo={tempo:.8f}:transients=crisp:pitchq=quality,"
                f"apad=whole_dur={target_duration:.4f},atrim=0:{target_duration:.4f},asetpts=PTS-STARTPTS[stretched]"
            )
            cur_label = "[stretched]"

    final_label = cur_label
    filter_graph = ";".join(filter_parts)
    script_file: Optional[Path] = None

    try:
        # 兼容所有 FFmpeg 版本 (含移除了 -filter_complex_script 的 FFmpeg 8/master):
        # 常规情况直接传 -filter_complex；极端超长时使用 FFmpeg 8 的 -/filter_complex
        if len(filter_graph) <= 6000:
            cmd.extend(["-filter_complex", filter_graph])
        else:
            script_file = CACHE_DIR / f"filter_{uuid.uuid4().hex[:8]}.txt"
            script_file.write_text(filter_graph, encoding="utf-8")
            cmd.extend(["-/filter_complex", str(script_file)])

        cmd.extend(["-map", final_label, "-ar", "48000", "-ac", "2"])
        fmt = audio_format.lower()
        if fmt == "flac":
            cmd.extend(["-c:a", "flac"])
        elif fmt == "mp3":
            cmd.extend(["-c:a", "libmp3lame", "-b:a", "320k"])
        elif fmt == "ogg":
            cmd.extend(["-c:a", "libvorbis", "-q:a", "7"])
        elif fmt == "aac":
            cmd.extend(["-c:a", "aac", "-b:a", "320k"])
        else:
            cmd.extend(["-c:a", "pcm_s16le"])
        cmd.append(str(out_audio_path))

        res = _run_subprocess(cmd, timeout=300)
        if res.returncode != 0:
            err = res.stderr.decode("utf-8", errors="replace")
            raise RuntimeError(f"FFmpeg 音频混音失败: {err}")
    finally:
        if script_file and script_file.is_file():
            script_file.unlink(missing_ok=True)

    return True, len(clips)


def export_mp4_project(payload: Dict[str, Any]) -> Dict[str, Any]:
    """模式 1：导出合成好的 MP4 视频（视频流零重编码直出 + 无损循环拼接）。"""
    t0 = time.perf_counter()
    video_id = payload.get("videoId")
    if not video_id or video_id not in MEDIA_REGISTRY:
        raise ValueError("请先导入并选择一个视频素材")

    video = MEDIA_REGISTRY[video_id]
    if video["kind"] != "video":
        raise ValueError("所选素材不是视频")

    tracks = payload.get("tracks", [])
    target_duration = float(payload.get("duration") or video["duration"])
    target_duration = max(1.0, min(3600.0, target_duration))
    video_loop = bool(payload.get("videoLoop", True))
    fit_audio = bool(payload.get("fitAudioToDuration", False))
    source_audio_dur = float(payload.get("sourceAudioDuration") or 0.0)
    audio_codec = str(payload.get("audioCodec", "aac")).lower()
    out_name = _safe_filename(str(payload.get("outputName") or f"{Path(video['name']).stem}_music"))
    out_dir = Path(payload.get("outputDir") or EXPORTS_DIR)
    out_dir.mkdir(parents=True, exist_ok=True)

    # 若未开启循环，目标时长不超过视频本身
    v_dur = max(0.1, float(video["duration"]))
    if not video_loop and target_duration > v_dur:
        target_duration = v_dur

    out_mp4 = out_dir / f"{out_name}.mp4"
    temp_audio = CACHE_DIR / f"mix_{uuid.uuid4().hex[:8]}.wav"
    concat_list = CACHE_DIR / f"concat_{uuid.uuid4().hex[:8]}.txt"

    try:
        fit_from = source_audio_dur if (fit_audio and source_audio_dur > 0.5) else None
        has_audio, clip_count = render_mixed_audio(
            tracks,
            target_duration,
            temp_audio,
            audio_format="wav",
            fit_from_duration=fit_from,
        )

        # 构造视频输入（若目标时长接近视频整数倍，精准按整遍拼接不裁最后一帧，保证首尾帧严丝合缝相连！）
        raw_ratio = target_duration / v_dur
        is_exact_multiple = abs(raw_ratio - round(raw_ratio)) < 0.005 and round(raw_ratio) >= 1
        loops_needed = int(round(raw_ratio)) if is_exact_multiple else max(1, int(math.ceil(raw_ratio)))
        cmd: List[str] = [FFMPEG_BIN, "-y", "-v", "error"]
        if loops_needed > 1:
            escaped_path = video["path"].replace("\\", "/").replace("'", "'\\''")
            lines = [f"file '{escaped_path}'" for _ in range(loops_needed)]
            concat_list.write_text("\n".join(lines) + "\n", encoding="utf-8")
            cmd.extend(["-f", "concat", "-safe", "0", "-i", str(concat_list)])
        else:
            cmd.extend(["-i", video["path"]])

        if has_audio:
            cmd.extend(["-i", str(temp_audio), "-map", "0:v:0", "-map", "1:a:0"])
            if audio_codec == "flac":
                cmd.extend(["-c:a", "flac", "-strict", "-2"])
            else:
                cmd.extend(["-c:a", "aac", "-b:a", "320k"])
        else:
            cmd.extend(["-map", "0:v:0", "-an"])

        cmd.extend(["-c:v", "copy"])
        if is_exact_multiple:
            # 整倍数模式：完整保留视频全部帧，音轨长度与视频精确等长，首尾帧无缝循环！
            cmd.append("-shortest")
        else:
            cmd.extend(["-t", f"{target_duration:.4f}"])
        cmd.extend(["-movflags", "+faststart", str(out_mp4)])

        res = _run_subprocess(cmd, timeout=300)
        if res.returncode != 0:
            err = res.stderr.decode("utf-8", errors="replace")
            raise RuntimeError(f"FFmpeg MP4 封装失败: {err}")

        elapsed = round(time.perf_counter() - t0, 2)
        out_info = probe_media(out_mp4)
        return {
            "ok": True,
            "mode": "mp4",
            "output_path": str(out_mp4),
            "output_dir": str(out_dir),
            "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
            "duration": out_info["duration"],
            "video_loops": loops_needed,
            "audio_clips_mixed": clip_count,
            "has_audio": has_audio,
            "elapsed_sec": elapsed,
        }
    finally:
        if temp_audio.is_file():
            temp_audio.unlink(missing_ok=True)
        if concat_list.is_file():
            concat_list.unlink(missing_ok=True)


def export_wallpaper_package(payload: Dict[str, Any]) -> Dict[str, Any]:
    """模式 2：导出完整的 Wallpaper Engine 离线 HTML 壁纸工程包。"""
    t0 = time.perf_counter()
    video_id = payload.get("videoId")
    if not video_id or video_id not in MEDIA_REGISTRY:
        raise ValueError("请先导入并选择一个视频素材")

    video = MEDIA_REGISTRY[video_id]
    if video["kind"] != "video":
        raise ValueError("所选素材不是视频")

    tracks = payload.get("tracks", [])
    target_duration = float(payload.get("duration") or video["duration"])
    target_duration = max(1.0, min(3600.0, target_duration))
    audio_format = str(payload.get("audioFormat", "mp3")).lower()
    if audio_format not in ("mp3", "ogg", "flac", "wav"):
        audio_format = "mp3"
    seamless_tail = max(0.0, min(8.0, float(payload.get("seamlessTailSec", 0.0))))

    title = str(payload.get("title") or Path(video["name"]).stem).strip() or "Music Wallpaper"
    folder_name = _safe_filename(str(payload.get("outputName") or f"{title}_wallpaper"))
    base_out_dir = Path(payload.get("outputDir") or EXPORTS_DIR)
    pkg_dir = base_out_dir / folder_name
    pkg_dir.mkdir(parents=True, exist_ok=True)

    # 1. 无声零重编码拷贝视频 (保持原视频单周期，体积最小!)
    out_video = pkg_dir / "video.mp4"
    cmd_v = [
        FFMPEG_BIN,
        "-y",
        "-v",
        "error",
        "-i",
        video["path"],
        "-map",
        "0:v:0",
        "-an",
        "-c:v",
        "copy",
        "-movflags",
        "+faststart",
        str(out_video),
    ]
    res_v = _run_subprocess(cmd_v, timeout=180)
    if res_v.returncode != 0:
        raise RuntimeError(f"导出无声视频失败: {res_v.stderr.decode('utf-8', errors='replace')}")

    # 2. 自动截取高清封面图 preview.jpg (取第 2 秒或中点)
    out_preview = pkg_dir / "preview.jpg"
    seek_t = min(2.0, float(video["duration"]) * 0.25)
    cmd_p = [
        FFMPEG_BIN,
        "-y",
        "-v",
        "error",
        "-ss",
        f"{seek_t:.2f}",
        "-i",
        video["path"],
        "-frames:v",
        "1",
        "-vf",
        "scale=1280:-2",
        "-q:v",
        "3",
        str(out_preview),
    ]
    _run_subprocess(cmd_p, timeout=30)

    # 3. 渲染独立混音音轨
    fit_audio = bool(payload.get("fitAudioToDuration", False))
    source_audio_dur = float(payload.get("sourceAudioDuration") or 0.0)
    fit_from = source_audio_dur if (fit_audio and source_audio_dur > 0.5) else None
    audio_filename = f"audio.{audio_format}"
    out_audio = pkg_dir / audio_filename
    has_audio, clip_count = render_mixed_audio(
        tracks,
        target_duration,
        out_audio,
        audio_format=audio_format,
        seamless_tail_sec=seamless_tail,
        fit_from_duration=fit_from,
    )
    if not has_audio and out_audio.is_file():
        out_audio.unlink(missing_ok=True)

    # 4. 生成标准 Wallpaper Engine project.json
    project_json = {
        "contentrating": "Everyone",
        "description": f"Created with 音乐壁纸 HTML 工作室 ({video['width']}x{video['height']} {video['fps']}fps)",
        "file": "index.html",
        "general": {
            "properties": {
                "audio_volume": {
                    "index": 0,
                    "order": 100,
                    "text": "音乐音量 (Volume %)",
                    "type": "slider",
                    "value": 80,
                    "min": 0,
                    "max": 100,
                    "editable": True,
                },
                "audio_muted": {
                    "index": 1,
                    "order": 101,
                    "text": "静音 (Mute Audio)",
                    "type": "bool",
                    "value": False,
                },
                "video_fit": {
                    "index": 2,
                    "order": 102,
                    "text": "画面缩放模式",
                    "type": "combo",
                    "value": "cover",
                    "options": [
                        {"label": "铺满屏幕 (Cover)", "value": "cover"},
                        {"label": "完整显示 (Contain)", "value": "contain"},
                    ],
                },
            },
            "supportsaudioprocessing": False,
        },
        "preview": "preview.jpg",
        "tags": ["Music", "Anime", "Relaxing"],
        "title": title,
        "type": "web",
        "version": 1,
    }
    (pkg_dir / "project.json").write_text(
        json.dumps(project_json, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # 5. 生成自包含离线 index.html (零外网依赖，自动循环，支持 WE 省电暂停与属性调节)
    audio_tag = (
        f'<audio id="bgm" src="{audio_filename}" loop autoplay preload="auto"></audio>'
        if has_audio
        else ""
    )
    index_html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title}</title>
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}
    html, body {{
      width: 100%; height: 100%; overflow: hidden;
      background: #000; user-select: none;
    }}
    #bg-video {{
      position: fixed; inset: 0;
      width: 100vw; height: 100vh;
      object-fit: cover;
      background: #000;
    }}
    #unlock-hint {{
      position: fixed; bottom: 24px; right: 24px;
      padding: 10px 16px; border-radius: 999px;
      background: rgba(15, 18, 26, 0.78); color: #e2e8f0;
      font: 13px/1.4 system-ui, -apple-system, sans-serif;
      border: 1px solid rgba(255,255,255,0.16);
      backdrop-filter: blur(8px); cursor: pointer;
      display: none; z-index: 10;
    }}
  </style>
</head>
<body>
  <video id="bg-video" src="video.mp4" autoplay loop muted playsinline preload="auto"></video>
  {audio_tag}
  <button id="unlock-hint">点击启用壁纸音乐</button>
  <script>
    const video = document.getElementById('bg-video');
    const bgm = document.getElementById('bgm');
    const hint = document.getElementById('unlock-hint');
    let targetVol = 0.8;
    let isMuted = false;

    function applyAudio() {{
      if (!bgm) return;
      bgm.muted = isMuted;
      bgm.volume = Math.max(0, Math.min(1, targetVol));
    }}

    function tryPlay() {{
      video.play().catch(() => {{}});
      if (bgm) {{
        applyAudio();
        bgm.play().then(() => {{
          hint.style.display = 'none';
        }}).catch(() => {{
          // 普通浏览器打开时若被自动播放策略拦截，提示点击解锁；Wallpaper Engine 内会自动直接播放
          hint.style.display = 'block';
        }});
      }}
    }}

    hint.addEventListener('click', () => {{
      tryPlay();
    }});

    window.wallpaperPropertyListener = {{
      applyUserProperties: function(props) {{
        if (props.audio_volume) {{
          targetVol = Number(props.audio_volume.value) / 100;
          applyAudio();
        }}
        if (props.audio_muted) {{
          isMuted = Boolean(props.audio_muted.value);
          applyAudio();
        }}
        if (props.video_fit) {{
          video.style.objectFit = props.video_fit.value === 'contain' ? 'contain' : 'cover';
        }}
      }},
      setPaused: function(isPaused) {{
        if (isPaused) {{
          video.pause();
          if (bgm) bgm.pause();
        }} else {{
          tryPlay();
        }}
      }}
    }};

    tryPlay();
  </script>
</body>
</html>
"""
    (pkg_dir / "index.html").write_text(index_html, encoding="utf-8")

    files_summary = []
    total_bytes = 0
    for f in sorted(pkg_dir.iterdir()):
        if f.is_file():
            sz = f.stat().st_size
            total_bytes += sz
            files_summary.append({"name": f.name, "size_mb": round(sz / (1024 * 1024), 2)})

    elapsed = round(time.perf_counter() - t0, 2)
    return {
        "ok": True,
        "mode": "wallpaper",
        "output_dir": str(pkg_dir),
        "project_json": str(pkg_dir / "project.json"),
        "index_html": str(pkg_dir / "index.html"),
        "files": files_summary,
        "total_size_mb": round(total_bytes / (1024 * 1024), 2),
        "audio_clips_mixed": clip_count,
        "has_audio": has_audio,
        "elapsed_sec": elapsed,
    }


# =============================================================================
# Windows 原生文件对话框 (零拷贝选择大文件)
# =============================================================================

def _pick_files_native(mode: str) -> List[str]:
    import tkinter as tk
    from tkinter import filedialog

    with PICKER_LOCK:
        root = tk.Tk()
        root.withdraw()
        try:
            root.attributes("-topmost", True)
        except Exception:
            pass
        try:
            if mode == "video":
                init_dir = str(Path.home() / "Downloads")
                p = filedialog.askopenfilename(
                    parent=root,
                    title="选择动态壁纸视频 (零拷贝直读)",
                    initialdir=init_dir if Path(init_dir).is_dir() else str(BASE_DIR),
                    filetypes=[
                        ("视频文件", "*.mp4 *.mov *.mkv *.webm *.avi *.m4v"),
                        ("所有文件", "*.*"),
                    ],
                )
                return [p] if p else []
            elif mode == "audio":
                env_music = os.environ.get("STUDIO_DEFAULT_MUSIC_DIR")
                home_music = Path.home() / "Music"
                if env_music and Path(env_music).is_dir():
                    init_dir = env_music
                elif home_music.is_dir():
                    init_dir = str(home_music)
                else:
                    init_dir = str(BASE_DIR)
                ps = filedialog.askopenfilenames(
                    parent=root,
                    title="选择一个或多个音乐/音效文件 (支持多选)",
                    initialdir=init_dir,
                    filetypes=[
                        ("音频文件", "*.flac *.wav *.mp3 *.ogg *.m4a *.aac *.opus"),
                        ("所有文件", "*.*"),
                    ],
                )
                return list(ps) if ps else []
            elif mode == "folder":
                d = filedialog.askdirectory(
                    parent=root,
                    title="选择导出目录",
                    initialdir=str(EXPORTS_DIR),
                )
                return [d] if d else []
            return []
        finally:
            root.destroy()


# =============================================================================
# HTTP Range (206 Partial Content) 流式传输
# =============================================================================

def stream_file_with_range(request: Request, file_path: Path) -> Response:
    if not file_path.is_file():
        return JSONResponse({"error": "文件不存在"}, status_code=404)

    file_size = file_path.stat().st_size
    content_type, _ = mimetypes.guess_type(str(file_path))
    if not content_type:
        ext = file_path.suffix.lower()
        content_type = {
            ".flac": "audio/flac",
            ".mp4": "video/mp4",
            ".webm": "video/webm",
            ".mkv": "video/x-matroska",
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
            ".ogg": "audio/ogg",
        }.get(ext, "application/octet-stream")

    range_header = request.headers.get("range")
    chunk_size = 1024 * 1024  # 1 MB

    if not range_header:
        def full_iter():
            with open(file_path, "rb") as f:
                while True:
                    chunk = f.read(chunk_size)
                    if not chunk:
                        break
                    yield chunk

        return StreamingResponse(
            full_iter(),
            media_type=content_type,
            headers={
                "Accept-Ranges": "bytes",
                "Content-Length": str(file_size),
                "Cache-Control": "no-cache",
            },
        )

    m = re.match(r"bytes=(\d*)-(\d*)", range_header.strip())
    if not m:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{file_size}"})

    start_s, end_s = m.group(1), m.group(2)
    if start_s == "" and end_s == "":
        return Response(status_code=416, headers={"Content-Range": f"bytes */{file_size}"})

    if start_s == "":
        length = int(end_s)
        start = max(0, file_size - length)
        end = file_size - 1
    else:
        start = int(start_s)
        end = int(end_s) if end_s else file_size - 1
        end = min(end, file_size - 1)

    if start > end or start >= file_size:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{file_size}"})

    content_length = end - start + 1

    def range_iter():
        with open(file_path, "rb") as f:
            f.seek(start)
            remaining = content_length
            while remaining > 0:
                data = f.read(min(chunk_size, remaining))
                if not data:
                    break
                remaining -= len(data)
                yield data

    return StreamingResponse(
        range_iter(),
        status_code=206,
        media_type=content_type,
        headers={
            "Accept-Ranges": "bytes",
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Content-Length": str(content_length),
            "Cache-Control": "no-cache",
        },
    )


# =============================================================================
# Starlette 路由处理
# =============================================================================

async def ep_index(request: Request) -> Response:
    return FileResponse(
        STATIC_DIR / "index.html",
        headers={"Cache-Control": "no-store"},
    )


async def ep_health(request: Request) -> JSONResponse:
    env_music = os.environ.get("STUDIO_DEFAULT_MUSIC_DIR")
    quick_music_dir = Path(env_music) if env_music else (Path.home() / "Music")
    quick_downloads_dir = Path.home() / "Downloads"
    return JSONResponse(
        {
            "ok": True,
            "ffmpeg": FFMPEG_BIN,
            "ffprobe": FFPROBE_BIN,
            "exports_dir": str(EXPORTS_DIR),
            "quick_dirs": {
                "music": str(quick_music_dir) if quick_music_dir.is_dir() else None,
                "downloads": str(quick_downloads_dir) if quick_downloads_dir.is_dir() else None,
            },
        }
    )


async def ep_list_media(request: Request) -> JSONResponse:
    return JSONResponse({"items": list(MEDIA_REGISTRY.values())})


async def ep_pick_file(request: Request) -> JSONResponse:
    body = await request.json()
    mode = str(body.get("mode", "audio"))
    try:
        paths = await asyncio.to_thread(_pick_files_native, mode)
        if mode == "folder":
            return JSONResponse({"ok": True, "folder": paths[0] if paths else ""})
        imported = []
        for p in paths:
            item = await asyncio.to_thread(register_local_file, Path(p))
            imported.append(item)
        return JSONResponse({"ok": True, "items": imported})
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


async def ep_import_path(request: Request) -> JSONResponse:
    body = await request.json()
    paths = body.get("paths") or ([] if not body.get("path") else [body["path"]])
    if not paths:
        return JSONResponse({"ok": False, "error": "未提供路径"}, status_code=400)
    try:
        imported = []
        for p in paths:
            item = await asyncio.to_thread(register_local_file, Path(p))
            imported.append(item)
        return JSONResponse({"ok": True, "items": imported})
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


async def ep_import_upload(request: Request) -> JSONResponse:
    try:
        form = await request.form()
        files = form.getlist("files")
        if not files and "file" in form:
            files = [form["file"]]
        if not files:
            return JSONResponse({"ok": False, "error": "未收到文件"}, status_code=400)

        imported = []
        for up in files:
            orig_name = getattr(up, "filename", None) or f"upload_{uuid.uuid4().hex[:6]}"
            safe_name = f"{uuid.uuid4().hex[:8]}_{_safe_filename(orig_name)}"
            dst = UPLOAD_DIR / safe_name
            with open(dst, "wb") as f:
                while True:
                    chunk = await up.read(1024 * 1024)
                    if not chunk:
                        break
                    f.write(chunk)
            item = await asyncio.to_thread(register_local_file, dst, orig_name)
            imported.append(item)
        return JSONResponse({"ok": True, "items": imported})
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


async def ep_media_stream(request: Request) -> Response:
    media_id = request.path_params["media_id"]
    if media_id not in MEDIA_REGISTRY:
        return JSONResponse({"error": "媒体不存在"}, status_code=404)
    return stream_file_with_range(request, Path(MEDIA_REGISTRY[media_id]["path"]))


async def ep_media_peaks(request: Request) -> JSONResponse:
    media_id = request.path_params["media_id"]
    bins = int(request.query_params.get("bins", "1600"))
    try:
        data = await asyncio.to_thread(compute_waveform_peaks, media_id, bins)
        return JSONResponse(data)
    except Exception as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)


async def ep_media_filmstrip(request: Request) -> Response:
    media_id = request.path_params["media_id"]
    try:
        jpg = await asyncio.to_thread(build_video_filmstrip, media_id, 16)
        return FileResponse(jpg, media_type="image/jpeg")
    except Exception as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)


async def ep_audio_fit_duration(request: Request) -> JSONResponse:
    body = await request.json()
    try:
        res = await asyncio.to_thread(
            stretch_audio_clip_to_duration,
            str(body.get("mediaId") or ""),
            float(body.get("sourceStart") or 0.0),
            float(body.get("duration") or 0.0),
            float(body.get("targetDuration") or 0.0),
        )
        return JSONResponse(res)
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


async def ep_export_mp4(request: Request) -> JSONResponse:
    body = await request.json()
    try:
        result = await asyncio.to_thread(export_mp4_project, body)
        return JSONResponse(result)
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


async def ep_export_wallpaper(request: Request) -> JSONResponse:
    body = await request.json()
    try:
        result = await asyncio.to_thread(export_wallpaper_package, body)
        return JSONResponse(result)
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


async def ep_open_folder(request: Request) -> JSONResponse:
    body = await request.json()
    target = Path(str(body.get("path") or EXPORTS_DIR))
    try:
        if os.name == "nt":
            if target.is_file():
                subprocess.Popen(["explorer.exe", f"/select,{target}"])
            elif target.is_dir():
                subprocess.Popen(["explorer.exe", str(target)])
            else:
                return JSONResponse({"ok": False, "error": "路径不存在"}, status_code=404)
        return JSONResponse({"ok": True})
    except Exception as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


routes = [
    Route("/", ep_index),
    Route("/api/health", ep_health),
    Route("/api/media", ep_list_media),
    Route("/api/pick-file", ep_pick_file, methods=["POST"]),
    Route("/api/import/path", ep_import_path, methods=["POST"]),
    Route("/api/import/upload", ep_import_upload, methods=["POST"]),
    Route("/api/media/{media_id}/stream", ep_media_stream),
    Route("/api/media/{media_id}/peaks", ep_media_peaks),
    Route("/api/media/{media_id}/filmstrip", ep_media_filmstrip),
    Route("/api/audio/fit-duration", ep_audio_fit_duration, methods=["POST"]),
    Route("/api/export/mp4", ep_export_mp4, methods=["POST"]),
    Route("/api/export/wallpaper", ep_export_wallpaper, methods=["POST"]),
    Route("/api/open-folder", ep_open_folder, methods=["POST"]),
    Mount("/static", app=StaticFiles(directory=str(STATIC_DIR)), name="static"),
]

app = Starlette(debug=False, routes=routes)


def main() -> None:
    port = int(os.environ.get("STUDIO_PORT", "18765"))
    host = os.environ.get("STUDIO_HOST", "127.0.0.1")
    print(f"==========================================")
    print(f"  音乐壁纸 HTML 工作室 已启动")
    print(f"  访问地址: http://{host}:{port}")
    print(f"  FFmpeg : {FFMPEG_BIN}")
    print(f"  导出目录: {EXPORTS_DIR}")
    print(f"==========================================")
    uvicorn.run(app, host=host, port=port, log_level="warning")


if __name__ == "__main__":
    main()
