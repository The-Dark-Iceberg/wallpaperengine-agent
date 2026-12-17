# wallpaperengine-agent

**English** | **[简体中文](./README.zh-CN.md)**

Turn a single static illustration and one natural-language prompt into a seamless looping dynamic wallpaper — complete with Photoshop layer splitting & hidden-background repainting, After Effects / PSD2Live rigging & eye blinking, live WebGL 2 tuning & 4K export HTML, local AI soundtrack composition (ACE Music), and a local multi-track audio/video mixing studio.

> **Important Note**: This skill package contains only workflow documentation, automation scripts, WebGL templates, and the local HTML audio/video studio source code. It does **not** bundle Adobe commercial software, external MCP servers, or AI model weights. **You do not need to install every tool** — pick only the modules your scene uses, and let your AI agent pull what is needed.

---

## Showcase & Downloads (`Releases`)

Both demo wallpapers featured in the YouTube walkthrough were produced with this workflow and are available for free download under [**Releases (`v1.0.0`)**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest):

| Preview | Download (GitHub Releases) | Details |
|---|---|---|
| <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/kimi-rain.jpg?raw=true" width="320" alt="Kimi in the Rain"/> | [**Kimi — Rainy Street (4K 60fps + Music)**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Kimi_Street_3840x2176_60fps_music.mp4) | `3840×2176` · 60 fps · 96 s (`3×32 s` seamless loop) · H.264 + AAC 320 kbps · `1.12 GB` |
| <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/claude-alps.jpg?raw=true" width="220" alt="Claude Crossing the Alps"/> | [**Claude — Crossing the Alps (60fps + PSD2Live + Music)**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Claude_Alps_2496x3328_60fps_music.mp4) | `2496×3328` · 60 fps · 36 s (`3×12 s` seamless loop) · Live2D blinking · H.264 + AAC 320 kbps · `408 MB` |

- **Skill Package (One-Click ZIP)**: [**`wallpaperengine-agent-share.zip`**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip) (`~155 KB`, unzip directly into your AI agent's skills directory).
- **Or clone directly**:
  ```bash
  git clone https://github.com/The-Dark-Iceberg/wallpaperengine-agent.git ~/.agents/skills/wallpaperengine-agent
  ```

> **Artwork & Audio Notice**: Both demo wallpapers use locally generated AI fan-art illustrations (ComfyUI + Krea 2) and original locally generated AI instrumental soundtracks (ACE Music V1 Flash). Shared freely for personal desktop / Wallpaper Engine use (non-commercial).

---

## 1. Pick Your Route (Install Only What You Need)

| Workflow Route | Base Requirements | Optional Open-Source Tools (GitHub / npm) |
|---|---|---|
| **1. Pure Web Template / Existing Layered PNGs / 4K Verification** | Node.js 22.2+, FFmpeg/ffprobe, Python 3.10+ & Pillow, Chrome/Edge | None |
| **2. Photoshop Layer Splitting & Background Repainting** | Base + Adobe Photoshop (2023+) | Photoshop MCP (`adobe-mcp-photoshop`) |
| **3. After Effects Joint Motion, Bend Maps & Master Render** | Base + Adobe After Effects (2024–2026+) | After Effects MCP (`@kumoproductions/mcp-aftereffects`, Node.js 24+ recommended) |
| **4. Live2D Eye Blinking / Parameter Rigging** | Base | **PSD2Live** (built-in local MCP) |
| **5. Local AI Looping Soundtrack + Multi-Track Audio/Video Studio** | Base + `assets/music-studio/requirements.txt` | **ACE Music V1 Flash** (skip if you already have music) |
| **0. Static Artwork Generation (Optional Upstream)** | Any existing image works | Optional local **ComfyUI** (e.g. Krea 2 / Anima / MOSS) |

---

## 2. How to Install & Use This Skill

1. **Install the skill** into your AI agent's skills folder so that the path ends with `wallpaperengine-agent/SKILL.md`:
   - **Claude Code / Codex / Cursor / Antigravity / skill-aware agents**: Unzip [`wallpaperengine-agent-share.zip`](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip) (or `git clone` this repo) into `~/.agents/skills/wallpaperengine-agent/` or your project's `.agents/skills/wallpaperengine-agent/`, reload, and invoke `$wallpaperengine-agent`.
   - **Any general AI agent**: Ask the agent to read `SKILL.md` directly and run scripts with the `wallpaperengine-agent/` folder as its working directory.
2. **Minimal starter prompt** (works in English or Chinese):
   > Use `$wallpaperengine-agent`. The static image is in `<folder_path>` (`<image_name>`). Make hair tips and clothing sway gently in the breeze while keeping the background architecture and lights still. Build a seamless looping dynamic wallpaper and give me a local HTML preview page that lets me tune sliders and export a 4K video.
3. **Human-in-the-loop review**: Open the generated local HTML preview, inspect the loop, and if anything looks off (background ghosting, hair seams, joint clipping), screenshot that region and send it back to your agent to refine.

---

## 3. External Tools & Open-Source GitHub Links

> Huge thanks to all the open-source authors below! If any of these tools help you build your wallpaper, please drop their repositories a ⭐ Star!

### 0. Base Runtime Environment

- **Node.js** (22.2+, or **24+** if using AE MCP): <https://nodejs.org/>
- **FFmpeg / ffprobe**: <https://ffmpeg.org/>
  - Windows full build with `rubberband` filter (recommended for pitch-preserving loop alignment): <https://github.com/BtbN/FFmpeg-Builds/releases>
- **Python 3.10+**: <https://www.python.org/downloads/>
  ```powershell
  # Layer checks & atlas processing (numpy optional)
  pip install pillow numpy
  # Local multi-track audio/video studio (assets/music-studio/)
  pip install -r assets/music-studio/requirements.txt
  ```
- **Desktop Browser**: Chrome or Edge with WebGL 2 & WebCodecs support. For automated browser export regression testing, `playwright-core` can be installed isolated per project (see `references/tools.md`).
- **Static Artwork (Optional)**: Bring any favorite image you already have, or generate one locally with **ComfyUI** (<https://github.com/Comfy-Org/ComfyUI>).

---

### 1. Photoshop MCP (`adobe-mcp-photoshop`) — Optional

- **GitHub**: <https://github.com/zachshallbetter/adobe-mcp> (`packages/photoshop`)
- **npm**: `adobe-mcp-photoshop`
- **Requirements**: Adobe Photoshop 2023+ (Windows / macOS), Node.js 18+

#### Option A: Connect directly to your AI client's MCP (Recommended)
- Claude Code:
  ```bash
  claude mcp add photoshop -- npx -y adobe-mcp-photoshop
  ```
- Generic `mcpServers` JSON (Claude Desktop / Cursor / Codex / Antigravity, etc.):
  ```json
  {
    "mcpServers": {
      "photoshop": {
        "command": "npx",
        "args": ["-y", "adobe-mcp-photoshop"],
        "env": {
          "PHOTOSHOP_ALLOWED_DIRS": "D:/YourProjects",
          "PHOTOSHOP_SCRIPT_TIMEOUT_MS": "800000"
        }
      }
    }
  }
  ```
  > Tip: `PHOTOSHOP_ALLOWED_DIRS` grants file access outside your home directory (use `;` on Windows, `:` on macOS). On macOS, approve Automation permissions on first run.

#### Option B: Use with the bundled CLI bridge (`scripts/adobe.cjs`)
```powershell
mkdir D:\mcp-tools\ps-mcp
cd D:\mcp-tools\ps-mcp
npm init -y
npm install adobe-mcp-photoshop @modelcontextprotocol/sdk
$env:WALL_PS_MCP = "D:\mcp-tools\ps-mcp"
```

---

### 2. After Effects MCP (`@kumoproductions/mcp-aftereffects`) — Optional

- **GitHub**: <https://github.com/kumoproductions/mcp-aftereffects>
- **npm**: `@kumoproductions/mcp-aftereffects`
- **Requirements**: Adobe After Effects 2024–2026+ (Windows / macOS), **Node.js 24+**
- **Required AE Setting**:
  - Open After Effects → **Preferences → Scripting & Expressions → check "Allow Scripts to Write Files and Access Network"**, otherwise all commands will time out.

#### Option A: Connect directly to your AI client's MCP (Recommended)
- Claude Code:
  ```bash
  claude mcp add aftereffects -- npx -y @kumoproductions/mcp-aftereffects
  ```
- Generic `mcpServers` JSON:
  ```json
  {
    "mcpServers": {
      "aftereffects": {
        "command": "npx",
        "args": ["-y", "@kumoproductions/mcp-aftereffects"],
        "env": {
          "AE_MCP_ENABLE_EVAL": "1"
        }
      }
    }
  }
  ```
  > Tips:
  > - `AE_MCP_ENABLE_EVAL=1` enables custom ExtendScript via `ae_do` (off by default; only enable in trusted environments).
  > - If AE is installed in a non-default folder, also set `"AE_MCP_EXE": "<full path to AfterFX.exe>"`.
  > - For multi-instance AE (`AfterFX.exe -m`), run `npx @kumoproductions/mcp-aftereffects install-agent` once.

#### Option B: Use with the bundled CLI bridge (`scripts/adobe.cjs`)
```powershell
mkdir D:\mcp-tools\ae-mcp
cd D:\mcp-tools\ae-mcp
npm init -y
npm install @kumoproductions/mcp-aftereffects @modelcontextprotocol/sdk
$env:WALL_AE_MCP = "D:\mcp-tools\ae-mcp"
# Optional if AE is installed in a custom directory:
# $env:AE_MCP_EXE = "C:\Program Files\Adobe\Adobe After Effects 2026\Support Files\AfterFX.exe"
```

---

### 3. Live2D / PSD2Live (Automated Rigging & Built-in MCP) — Optional

Only needed for Live2D eye blinking or parameter rigging; regular hair/cloth/arm animation can be done directly in AE or WebGL mesh templates.

- **GitHub**: <https://github.com/tsunehimatoi/psd2live>
- **Releases**: <https://github.com/tsunehimatoi/psd2live/releases>
- **Official Examples**: <https://github.com/tsunehimatoi/psd2live-examples>
- **Quick Setup**:
  1. Download and launch PSD2Live from the Releases page.
  2. Click the top-right gear icon → **Settings → MCP**, and enable the local Streamable HTTP server (default `http://127.0.0.1:23871/mcp`).
  3. Copy the one-click MCP config for your AI client from the settings panel.
  4. For Stdio-only hosts, use PSD2Live's bundled `tools/mcp_proxy.py` (reads `~/.psd2live/mcp-runtime.json`, or override via `PSD2LIVE_MCP_ENDPOINT` and `PSD2LIVE_MCP_TOKEN`).
  5. Optional: set `$env:WALL_PSD2LIVE_PROXY` to `mcp_proxy.py` so `doctor` auto-detects it.

---

### 4. Local AI Soundtrack (`ACE Music V1 Flash`) — Optional

Only needed if you want to generate royalty-free, watermark-free looping instrumentals locally; skip if you already have audio or want a silent wallpaper.

- **GitHub**: <https://github.com/ACE-Music/ACE-Music-V1-Flash>
- **Notes**: All-in-one desktop app + `acemusic` CLI + local HTTP service + official `acemusic` Skill. Supports dual-track ABC notation to lock repeating motifs (`A → A' → B → A`). Runs on 8 GB+ GPUs (~9–13 GB weights; point models & outputs to a data drive with plenty of free space).
- **Env Var**: Set `$env:ACEMUSIC_BIN` if `acemusic` is not in `PATH`.

---

### 5. Bundled Tools Inside This Package (No Extra Download)

- **`assets/music-studio/`**: Local multi-track audio/video mixing & preview studio (HTML5 + Canvas waveform + Web Audio + Starlette/Uvicorn + native FFmpeg stream copy). Supports 4K 60fps wallpaper playback, multi-track A/B solo auditioning, clip splitting/fading, pitch-preserving integer-multiple loop alignment, lossless `-c:v copy` MP4 muxing, and one-click Wallpaper Engine offline HTML package export. Run `python assets/music-studio/server.py` (or double-click `启动工作室.bat` on Windows) and visit `http://127.0.0.1:18765`.
- **`assets/web/mp4-muxer.js`**: v5.2.2 by Vanilagy (<https://github.com/Vanilagy/mp4-muxer>, MIT License — see `assets/web/mp4-muxer.LICENSE.txt`), used with WebCodecs for local MP4 export inside offline HTML pages.

---

## 4. One-Click Environment Check (`doctor`)

Run inside the `wallpaperengine-agent/` folder:

```powershell
node scripts/flow.cjs doctor
```

It prints JSON showing your `node`, `ffmpeg`, `ffprobe`, `python`, Python modules, `rubberband` filter, PS/AE bridge status, optional PSD2Live / `acemusic` / `playwright-core` probes, and upstream GitHub repo links.

---

## 5. Environment Variables Quick Reference

| Variable | Purpose |
|---|---|
| `WALL_PS_MCP` | Local folder containing `adobe-mcp-photoshop` + `@modelcontextprotocol/sdk` (for `scripts/adobe.cjs`) |
| `WALL_AE_MCP` | Local folder containing `@kumoproductions/mcp-aftereffects` + `@modelcontextprotocol/sdk` (for `scripts/adobe.cjs`) |
| `WALL_TOOLS` | Optional shared root containing `ps-agent/adobe-mcp-photoshop` and `ae-agent/mcp/mcp-aftereffects` |
| `AE_MCP_EXE` | Optional full path to `AfterFX.exe` when AE is installed in a non-default location |
| `WALL_PSD2LIVE_PROXY` / `WALL_PSD2LIVE_DIR` | Optional path to PSD2Live's `tools/mcp_proxy.py` and app directory |
| `ACEMUSIC_BIN` | Optional full path to the `acemusic` executable |
| `WALL_PLAYWRIGHT` / `WALL_BROWSER` | Optional path to `playwright-core` module directory and Chrome/Edge executable |
| `WALL_PYTHON` | Optional Python command override (e.g. `python3`) |
| `FFMPEG_BIN` / `FFPROBE_BIN` | Optional FFmpeg/ffprobe binary paths for `assets/music-studio/` |
| `STUDIO_PORT` / `STUDIO_EXPORTS_DIR` / `STUDIO_DEFAULT_MUSIC_DIR` | Optional port, default export folder, and music picker directory for `assets/music-studio/` |

---

## 6. Repository Structure

```text
wallpaperengine-agent/
├── README.md                 # English guide, Release downloads & full GitHub tool links
├── README.zh-CN.md           # Full Chinese guide (完整中文使用与外部工具安装指南)
├── LICENSE                   # MIT License
├── SKILL.md                  # AI Agent skill entry point & core workflow
├── agents/openai.yaml        # Skill metadata & default prompt
├── references/
│   ├── tools.md              # Tool setup, GitHub sources, MCP/CLI bridge & troubleshooting
│   ├── art.md                # Layer breakdown, PS repainting, joint fixes & PSD2Live blinking
│   ├── scene.md              # wallpaper.json schema & motion/control contract
│   ├── interactive.md        # Multi-joint WebGL 2 interactive HTML & video review guide
│   ├── music.md              # AI soundtrack, dual-track ABC, seamless looping & studio guide
│   ├── delivery.md           # Build, 60fps per-frame hash verification & delivery criteria
│   └── handoff.md            # Sharing, multi-agent handoff, audit & production lessons
├── scripts/                  # flow.cjs / adobe.cjs / browser.cjs / check_layers.py / ...
└── assets/
    ├── adobe/                # PS / AE ExtendScript templates
    ├── web/                  # Offline interactive HTML / WebGL / WebCodecs templates & mp4-muxer
    └── music-studio/         # Local multi-track audio/video studio & Wallpaper Engine exporter
```

> Note: `SKILL.md` and `references/*.md` are currently authored in Chinese (modern multimodal/coding AI agents read them seamlessly regardless of your prompt language — just talk to your agent in English or Chinese!).

---

## License

This repository's scripts, templates, and documentation are released under the [MIT License](./LICENSE). Third-party library `assets/web/mp4-muxer.js` is MIT-licensed (see `assets/web/mp4-muxer.LICENSE.txt`).
