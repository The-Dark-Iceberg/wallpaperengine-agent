<div align="center">

# ✨ wallpaperengine-agent

**Turn a single static illustration into a 4K 60fps seamless looping dynamic wallpaper with AI Agents**

[![English](https://img.shields.io/badge/Lang-English-2563EB?style=for-the-badge)](./README.md)
[![简体中文](https://img.shields.io/badge/语言-简体中文-E11D48?style=for-the-badge)](./README.zh-CN.md)
[![Release](https://img.shields.io/github/v/release/The-Dark-Iceberg/wallpaperengine-agent?style=for-the-badge&color=10B981)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](./LICENSE)

<p>
  <a href="#showcase">🎬 Demo Wallpapers</a> •
  <a href="#credits">💖 Open-Source Credits</a> •
  <a href="#pipeline">🧭 Pipeline</a> •
  <a href="#quick-start">⚡ Quick Start</a> •
  <a href="#tools">🛠️ Tool Setup</a>
</p>

</div>

---

> [!TIP]
> **You don't need to install everything!** This repository contains only the AI Agent skill (`SKILL.md`), workflow guides, automation scripts, WebGL templates, and local HTML multi-track studio source code. Pick only the tools your scene needs — all open-source MCP & tool links are bundled inside so your agent can guide or install on demand.

---

<a id="showcase"></a>
## 🎬 Showcase & Downloads

Both 60fps music-backed dynamic wallpapers featured in the YouTube walkthrough were created end-to-end with this skill and are available for **free download** in [**Releases (`v1.0.0`)**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest):

<div align="center">

| 🌧️ Demo 01 · Kimi — Rainy Street | 🏔️ Demo 02 · Claude — Crossing the Alps |
| :---: | :---: |
| <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/kimi-rain.jpg?raw=true" width="420" alt="Kimi in the Rain"/> | <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/claude-alps.jpg?raw=true" width="235" alt="Claude Crossing the Alps"/> |
| **`3840 × 2176` · 60 fps · 96 s (`3×32 s` loop)**<br/>Original AI Piano Soundtrack · H.264 + AAC 320k · `1.12 GB` | **`2496 × 3328` · 60 fps · 36 s (`3×12 s` loop)**<br/>+ PSD2Live Blinking · Original AI Orchestra · `408 MB` |
| [![Download Kimi 4K](https://img.shields.io/badge/Download_MP4_%C2%B7_1.12_GB-0EA5E9?style=for-the-badge&logo=github)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Kimi_Street_3840x2176_60fps_music.mp4) | [![Download Claude 60fps](https://img.shields.io/badge/Download_MP4_%C2%B7_408_MB-F97316?style=for-the-badge&logo=github)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Claude_Alps_2496x3328_60fps_music.mp4) |

<br/>

[![Download Skill ZIP](https://img.shields.io/badge/Download_Skill_ZIP_%C2%B7_wallpaperengine--agent--share.zip-7C3AED?style=for-the-badge&logo=github)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip)

</div>

> [!NOTE]
> **Artwork & Audio Notice**: Both demo wallpapers use locally generated AI fan-art illustrations (ComfyUI + Krea 2) and locally generated original instrumental soundtracks (ACE Music V1 Flash). Shared freely for personal desktop / Wallpaper Engine use (non-commercial).

---

<a id="credits"></a>
## 💖 Acknowledgements & Open-Source Credits

> **Huge thanks to every open-source author behind the ecosystem!** This end-to-end AI dynamic wallpaper pipeline stands on the shoulders of these amazing open-source projects. If this workflow helps you create your own wallpaper, **please click through and drop their repositories a ⭐ Star**!

| Open-Source Project | Author / Org | Stars | Role in This Workflow |
| :--- | :--- | :---: | :--- |
| [**adobe-mcp** (`packages/photoshop`)](https://github.com/zachshallbetter/adobe-mcp) | `@zachshallbetter` | [![Stars](https://img.shields.io/github/stars/zachshallbetter/adobe-mcp?style=flat-square&color=f59e0b)](https://github.com/zachshallbetter/adobe-mcp) | Drives Photoshop via MCP to split moving layers, clean static weather, and repaint hidden backgrounds |
| [**mcp-aftereffects**](https://github.com/kumoproductions/mcp-aftereffects) | `@kumoproductions` | [![Stars](https://img.shields.io/github/stars/kumoproductions/mcp-aftereffects?style=flat-square&color=f59e0b)](https://github.com/kumoproductions/mcp-aftereffects) | Drives After Effects via MCP for joint rigging, bend maps, particles, frame checks & master rendering |
| [**PSD2Live**](https://github.com/tsunehimatoi/psd2live) & [Examples](https://github.com/tsunehimatoi/psd2live-examples) | `@tsunehimatoi` | [![Stars](https://img.shields.io/github/stars/tsunehimatoi/psd2live?style=flat-square&color=f59e0b)](https://github.com/tsunehimatoi/psd2live) | Automated Live2D rigging & built-in MCP server for smooth eye blinking & parameter animation |
| [**ACE Music V1 Flash**](https://github.com/ACE-Music/ACE-Music-V1-Flash) | `@ACE-Music` | [![Stars](https://img.shields.io/github/stars/ACE-Music/ACE-Music-V1-Flash?style=flat-square&color=f59e0b)](https://github.com/ACE-Music/ACE-Music-V1-Flash) | Local, watermark-free AI soundtrack generation with dual-track ABC motif control |
| [**mp4-muxer**](https://github.com/Vanilagy/mp4-muxer) *(MIT, bundled)* | `@Vanilagy` | [![Stars](https://img.shields.io/github/stars/Vanilagy/mp4-muxer?style=flat-square&color=f59e0b)](https://github.com/Vanilagy/mp4-muxer) | Fast in-browser MP4 muxing paired with WebCodecs for offline 4K HTML video export |
| [**FFmpeg-Builds**](https://github.com/BtbN/FFmpeg-Builds/releases) | `@BtbN` & FFmpeg Team | [![Stars](https://img.shields.io/github/stars/BtbN/FFmpeg-Builds?style=flat-square&color=f59e0b)](https://github.com/BtbN/FFmpeg-Builds) | Full FFmpeg builds with `rubberband` filter for pitch-preserving loop alignment & zero-reencode muxing |
| [**ComfyUI**](https://github.com/Comfy-Org/ComfyUI) *(Optional)* | `@Comfy-Org` | [![Stars](https://img.shields.io/github/stars/Comfy-Org/ComfyUI?style=flat-square&color=f59e0b)](https://github.com/Comfy-Org/ComfyUI) | Optional local image generation used in Step 1 (any existing static illustration works identically) |

---

<a id="pipeline"></a>
## 🧭 How the Pipeline Works

```mermaid
flowchart LR
    A["🖼️ 1. Static Art<br/>Any image or ComfyUI"] --> B["✂️ 2. Photoshop MCP<br/>Split layers & repaint bg"]
    B --> C["🎞️ 3. AE & PSD2Live<br/>Joint motion, weather & blinks"]
    C --> D["🌐 4. Local WebGL HTML<br/>Live tune, screenshot & 4K export"]
    D --> E["🎵 5. ACE Music + Studio<br/>Looping OST & lossless mux"]
    E --> F["✨ Final Wallpaper<br/>4K 60fps MP4 / WE Package"]
```

You only need to **set the brief → inspect the local HTML preview → screenshot anything you want tweaked and send it back to your agent**. Usually one round of refinement gets a clean, ghost-free 60fps loop.

---

<a id="quick-start"></a>
## ⚡ Quick Start

### 1. Install the Skill
- **Option A — Download ZIP (Recommended)**: Download [**`wallpaperengine-agent-share.zip`**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip) and extract it to your agent's skills folder so the path ends with `wallpaperengine-agent/SKILL.md` (e.g. `~/.agents/skills/wallpaperengine-agent/`).
- **Option B — Git Clone**:
  ```bash
  git clone https://github.com/The-Dark-Iceberg/wallpaperengine-agent.git ~/.agents/skills/wallpaperengine-agent
  ```
- **Other AI Agents**: Simply point your agent to read `SKILL.md` and run commands from the `wallpaperengine-agent/` directory.

### 2. Run One-Click Environment Check
```powershell
node scripts/flow.cjs doctor
```

### 3. Prompt Your Agent
> Use `$wallpaperengine-agent`. My static image is at `<folder_path>/<image.png>`. Gently sway the hair tips and clothing in the breeze while keeping the background architecture and lights still. Build a seamless looping dynamic wallpaper and give me a local HTML preview page to tune sliders and export a 4K video.

---

<a id="tools"></a>
## 🛠️ Tool Setup (Pick Only What You Need)

| Route | Base Requirements | Optional External Tool |
| :--- | :--- | :--- |
| **1. Web Template / Existing Layered PNGs / 4K QA** | Node.js 22.2+, FFmpeg/ffprobe, Python 3.10+ & Pillow, Chrome/Edge | None |
| **2. Photoshop Layer Splitting & Background Repaint** | Base + Adobe Photoshop (2023+) | `adobe-mcp-photoshop` |
| **3. After Effects Joint Motion & Master Render** | Base + Adobe After Effects (2024–2026+) | `@kumoproductions/mcp-aftereffects` (Node 24+) |
| **4. Live2D Eye Blinking / Parameter Rigging** | Base | **PSD2Live** (built-in MCP) |
| **5. Local AI Looping OST + Multi-Track Studio** | Base + `assets/music-studio/requirements.txt` | **ACE Music V1 Flash** |

### Base Runtime
- **Node.js** (22.2+, or **24+** for AE MCP): <https://nodejs.org/>
- **FFmpeg / ffprobe**: <https://ffmpeg.org/> (Windows full build with `rubberband`: <https://github.com/BtbN/FFmpeg-Builds/releases>)
- **Python 3.10+**: <https://www.python.org/downloads/>
  ```powershell
  pip install pillow numpy
  pip install -r assets/music-studio/requirements.txt
  ```

<details>
<summary><b>🎨 1. Photoshop MCP (<code>adobe-mcp-photoshop</code>) — Click to expand setup</b></summary>

- **Repo**: <https://github.com/zachshallbetter/adobe-mcp> (`packages/photoshop`)
- **Requirements**: Adobe Photoshop 2023+ (Windows / macOS), Node.js 18+

**Direct MCP Config (Recommended)**:
```bash
# Claude Code
claude mcp add photoshop -- npx -y adobe-mcp-photoshop
```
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
> Use `;` to separate multiple directories on Windows, `:` on macOS. On macOS, grant Automation permission on first call.

**Bundled CLI Bridge (`scripts/adobe.cjs`)**:
```powershell
mkdir D:\mcp-tools\ps-mcp; cd D:\mcp-tools\ps-mcp
npm init -y
npm install adobe-mcp-photoshop @modelcontextprotocol/sdk
$env:WALL_PS_MCP = "D:\mcp-tools\ps-mcp"
```
</details>

<details>
<summary><b>🎞️ 2. After Effects MCP (<code>@kumoproductions/mcp-aftereffects</code>) — Click to expand setup</b></summary>

- **Repo**: <https://github.com/kumoproductions/mcp-aftereffects>
- **Requirements**: Adobe After Effects 2024–2026+ (Windows / macOS), **Node.js 24+**
- **Required AE Setting**: In After Effects, go to **Preferences → Scripting & Expressions → enable "Allow Scripts to Write Files and Access Network"**.

**Direct MCP Config (Recommended)**:
```bash
# Claude Code
claude mcp add aftereffects -- npx -y @kumoproductions/mcp-aftereffects
```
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
> Set `"AE_MCP_EXE"` if AE is installed in a custom location. For multi-instance AE (`AfterFX.exe -m`), run `npx @kumoproductions/mcp-aftereffects install-agent` once.

**Bundled CLI Bridge (`scripts/adobe.cjs`)**:
```powershell
mkdir D:\mcp-tools\ae-mcp; cd D:\mcp-tools\ae-mcp
npm init -y
npm install @kumoproductions/mcp-aftereffects @modelcontextprotocol/sdk
$env:WALL_AE_MCP = "D:\mcp-tools\ae-mcp"
```
</details>

<details>
<summary><b>👁️ 3. PSD2Live (Live2D Blinking & Built-in MCP) — Click to expand setup</b></summary>

- **Repo**: <https://github.com/tsunehimatoi/psd2live> · [Releases](https://github.com/tsunehimatoi/psd2live/releases) · [Examples](https://github.com/tsunehimatoi/psd2live-examples)
1. Download and launch PSD2Live from Releases.
2. Open top-right gear → **Settings → MCP** → enable the local Streamable HTTP endpoint (`http://127.0.0.1:23871/mcp`) and copy the client config.
3. For Stdio-only clients, use PSD2Live's bundled `tools/mcp_proxy.py` (reads `~/.psd2live/mcp-runtime.json`, or override via `PSD2LIVE_MCP_ENDPOINT` & `PSD2LIVE_MCP_TOKEN`).
4. Optional: set `$env:WALL_PSD2LIVE_PROXY` for `flow.cjs doctor` auto-detection.
</details>

<details>
<summary><b>🎵 4. ACE Music V1 Flash & Bundled Local Multi-Track Studio — Click to expand setup</b></summary>

- **ACE Music Repo**: <https://github.com/ACE-Music/ACE-Music-V1-Flash> (8 GB+ GPU, ~9–13 GB weights; point models & audio directories to a spacious data drive; set `$env:ACEMUSIC_BIN` if not in `PATH`).
- **Bundled `assets/music-studio/`**: Local multi-track audio/video mixing & preview workbench (HTML5 + Canvas waveform + Web Audio + Starlette/Uvicorn + native FFmpeg `-c:v copy` lossless muxing & Wallpaper Engine offline HTML export):
  ```powershell
  pip install -r assets/music-studio/requirements.txt
  python assets/music-studio/server.py
  # Or double-click assets/music-studio/启动工作室.bat on Windows -> http://127.0.0.1:18765
  ```
</details>

<details>
<summary><b>⚙️ Environment Variables & Repository Structure — Click to expand</b></summary>

| Variable | Description |
| :--- | :--- |
| `WALL_PS_MCP` / `WALL_AE_MCP` | Local install dirs for `adobe-mcp-photoshop` / `@kumoproductions/mcp-aftereffects` + `@modelcontextprotocol/sdk` |
| `WALL_TOOLS` | Optional shared root containing `ps-agent/adobe-mcp-photoshop` & `ae-agent/mcp/mcp-aftereffects` |
| `AE_MCP_EXE` | Optional full path to `AfterFX.exe` |
| `WALL_PSD2LIVE_PROXY` / `WALL_PSD2LIVE_DIR` | Optional path to PSD2Live `tools/mcp_proxy.py` & app folder |
| `ACEMUSIC_BIN` | Optional path to `acemusic` executable |
| `WALL_PLAYWRIGHT` / `WALL_BROWSER` | Optional `playwright-core` module path & Chrome/Edge executable |
| `WALL_PYTHON` / `FFMPEG_BIN` / `FFPROBE_BIN` | Optional custom Python / FFmpeg binary paths |
| `STUDIO_PORT` / `STUDIO_EXPORTS_DIR` / `STUDIO_DEFAULT_MUSIC_DIR` | Optional port & directories for `assets/music-studio/` |

```text
wallpaperengine-agent/
├── README.md                 # English guide, Showcase & Open-Source Credits
├── README.zh-CN.md           # Full Chinese guide (完整中文说明)
├── LICENSE                   # MIT License
├── SKILL.md                  # AI Agent skill entry point & core workflow
├── agents/openai.yaml        # Skill metadata & default prompt
├── references/               # tools / art / scene / interactive / music / delivery / handoff
├── scripts/                  # flow.cjs / adobe.cjs / browser.cjs / check_layers.py / maps.cjs
└── assets/
    ├── adobe/                # PS / AE ExtendScript templates
    ├── web/                  # Offline WebGL / WebCodecs HTML templates & mp4-muxer (MIT)
    └── music-studio/         # Local multi-track audio/video studio & WE package exporter
```

> Note: `SKILL.md` and `references/*.md` are authored in Chinese — modern AI coding/multimodal agents read them natively regardless of whether you prompt in English or Chinese.
</details>

---

## 📄 License

Scripts, templates, and documentation in this repository are released under the [MIT License](./LICENSE). Bundled library [`mp4-muxer`](https://github.com/Vanilagy/mp4-muxer) is licensed under MIT (see [`assets/web/mp4-muxer.LICENSE.txt`](./assets/web/mp4-muxer.LICENSE.txt)).
