<div align="center">

# ✨ wallpaperengine-agent

**给 AI Agent 一张静态插画和一句话，全自动制作 4K 60fps 无缝循环动态壁纸**

[![English](https://img.shields.io/badge/Lang-English-2563EB?style=for-the-badge)](./README.md)
[![简体中文](https://img.shields.io/badge/语言-简体中文-E11D48?style=for-the-badge)](./README.zh-CN.md)
[![Release](https://img.shields.io/github/v/release/The-Dark-Iceberg/wallpaperengine-agent?style=for-the-badge&color=10B981)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](./LICENSE)

<p>
  <a href="#showcase">🎬 成品下载</a> •
  <a href="#credits">💖 开源致谢</a> •
  <a href="#pipeline">🧭 全流程</a> •
  <a href="#quick-start">⚡ 快速开始</a> •
  <a href="#tools">🛠️ 工具配置</a>
</p>

</div>

---

> [!TIP]
> **完全不需要把所有工具装齐才能用！** 本仓库仅包含 Agent 技能文档（`SKILL.md`）、自动化脚本、WebGL 模板与本地多轨音画工作台源码，不含 Adobe 商业软件或模型权重。按你的场景选配即可，所需开源仓库与 MCP 链接全部写在包内，直接交给你的 Agent 按需拉取。

---

<a id="showcase"></a>
## 🎬 成品展示与一键下载

视频中展示的两张 60fps 带原创纯音乐动态壁纸，连同完整 Skill 压缩包，均已免费发布在 [**Releases (`v1.0.0`)**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest)：

<div align="center">

| 🌧️ 成品 01 · Kimi 雨街接雨 | 🏔️ 成品 02 · Claude 翻越阿尔卑斯 |
| :---: | :---: |
| <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/kimi-rain.jpg?raw=true" width="420" alt="Kimi 雨街接雨"/> | <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/claude-alps.jpg?raw=true" width="235" alt="Claude 翻越阿尔卑斯"/> |
| **`3840 × 2176` · 60 fps · 96 秒（`3×32s` 无缝循环）**<br/>原创 AI 钢琴纯音乐 · H.264 + AAC 320k · `1.12 GB` | **`2496 × 3328` · 60 fps · 36 秒（`3×12s` 无缝循环）**<br/>+ PSD2Live 眨眼 · 原创 AI 交响配乐 · `408 MB` |
| [![下载 Kimi 4K](https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD_Kimi_4K_%E9%9F%B3%E4%B9%90%E5%A3%81%E7%BA%B8_%C2%B7_1.12_GB-0EA5E9?style=for-the-badge&logo=github)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Kimi_Street_3840x2176_60fps_music.mp4) | [![下载 Claude 60fps](https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD_Claude_%E9%9F%B3%E4%B9%90%E5%A3%81%E7%BA%B8_%C2%B7_408_MB-F97316?style=for-the-badge&logo=github)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Claude_Alps_2496x3328_60fps_music.mp4) |

<br/>

[![下载 Skill 压缩包](https://img.shields.io/badge/%E4%B8%80%E9%94%AE%E4%B8%8B%E8%BD%BD_Skill_%E5%8E%8B%E7%BC%A9%E5%8C%85_%C2%B7_wallpaperengine--agent--share.zip-7C3AED?style=for-the-badge&logo=github)](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip)

</div>

> [!NOTE]
> **素材与版权说明**：两份演示壁纸的原画由本机 ComfyUI + Krea 2 生成（AI 拟人二创），配乐由本机 ACE Music V1 Flash 生成（无水印原创纯音乐），仅供个人桌面 / Wallpaper Engine 免费交流使用（非商用）。

---

<a id="credits"></a>
## 💖 特别致谢开源项目

> **衷心感谢每一位开源作者的辛勤付出！** 这套 AI Agent 全自动动态壁纸流程能够跑通，离不开下面这些优秀开源项目的支撑。如果这套工具链帮到了你，**请顺手点进去给各位开源大佬点一个 ⭐ Star！**

| 开源项目 | 作者 / 组织 | Star 数 | 在本流程中的作用 |
| :--- | :--- | :---: | :--- |
| [**adobe-mcp** (`packages/photoshop`)](https://github.com/zachshallbetter/adobe-mcp) | `@zachshallbetter` | [![Stars](https://img.shields.io/github/stars/zachshallbetter/adobe-mcp?style=flat-square&color=f59e0b)](https://github.com/zachshallbetter/adobe-mcp) | 通过 MCP 驱动 Photoshop 自动拆层、清静态天气与无痕补绘背景 |
| [**mcp-aftereffects**](https://github.com/kumoproductions/mcp-aftereffects) | `@kumoproductions` | [![Stars](https://img.shields.io/github/stars/kumoproductions/mcp-aftereffects?style=flat-square&color=f59e0b)](https://github.com/kumoproductions/mcp-aftereffects) | 通过 MCP 驱动 After Effects 完成关节动效、弯曲贴图、粒子与母版渲染 |
| [**PSD2Live**](https://github.com/tsunehimatoi/psd2live) & [官方示例](https://github.com/tsunehimatoi/psd2live-examples) | `@tsunehimatoi` | [![Stars](https://img.shields.io/github/stars/tsunehimatoi/psd2live?style=flat-square&color=f59e0b)](https://github.com/tsunehimatoi/psd2live) | 开源自动化 Live2D 绑定与内置 MCP，实现自然细腻的眨眼与参数联动 |
| [**ACE Music V1 Flash**](https://github.com/ACE-Music/ACE-Music-V1-Flash) | `@ACE-Music` | [![Stars](https://img.shields.io/github/stars/ACE-Music/ACE-Music-V1-Flash?style=flat-square&color=f59e0b)](https://github.com/ACE-Music/ACE-Music-V1-Flash) | 本地离线生成 48 kHz 无水印原创纯音乐，支持双轨 ABC 锁定循环动机 |
| [**mp4-muxer**](https://github.com/Vanilagy/mp4-muxer) *（MIT，已内置）* | `@Vanilagy` | [![Stars](https://img.shields.io/github/stars/Vanilagy/mp4-muxer?style=flat-square&color=f59e0b)](https://github.com/Vanilagy/mp4-muxer) | 配合浏览器 WebCodecs，在离线 HTML 预览页内直接封装导出 4K MP4 |
| [**FFmpeg-Builds**](https://github.com/BtbN/FFmpeg-Builds/releases) | `@BtbN` & FFmpeg Team | [![Stars](https://img.shields.io/github/stars/BtbN/FFmpeg-Builds?style=flat-square&color=f59e0b)](https://github.com/BtbN/FFmpeg-Builds) | 提供含 `rubberband` 滤镜的完整版 FFmpeg，用于保音高循环对齐与无损合流 |
| [**ComfyUI**](https://github.com/Comfy-Org/ComfyUI) *（可选前置）* | `@Comfy-Org` | [![Stars](https://img.shields.io/github/stars/Comfy-Org/ComfyUI?style=flat-square&color=f59e0b)](https://github.com/Comfy-Org/ComfyUI) | 视频 Step 1 中本地生成静态壁纸原图的可选工具（用任意现成原图也完全一样） |

---

<a id="pipeline"></a>
## 🧭 工作流一览

```mermaid
flowchart LR
    A["🖼️ 1. 静态原图<br/>现成图片或 ComfyUI"] --> B["✂️ 2. Photoshop MCP<br/>自动拆层与背景补绘"]
    B --> C["🎞️ 3. AE 与 PSD2Live<br/>关节动效、天气与眨眼"]
    C --> D["🌐 4. 本地 WebGL HTML<br/>实时调参、截图审查与导出"]
    D --> E["🎵 5. ACE Music + 音画工作台<br/>定制配乐与无损合流"]
    E --> F["✨ 最终成品<br/>4K 60fps MP4 / WE 壁纸包"]
```

人从头到尾只需要**提需求 → 在本地 HTML 里检查预览 → 把不满意的地方截图发回给 Agent 微调**。一般微调一轮就能得到干净无残影的 60fps 循环动态壁纸。

---

<a id="quick-start"></a>
## ⚡ 快速开始

### 1. 安装 Skill
- **方式 A（推荐）**：下载 [**`wallpaperengine-agent-share.zip`**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip)，解压到你的 AI 客户端技能目录，保持路径为 `wallpaperengine-agent/SKILL.md`（例如 `~/.agents/skills/wallpaperengine-agent/`）。
- **方式 B（Git Clone）**：
  ```bash
  git clone https://github.com/The-Dark-Iceberg/wallpaperengine-agent.git ~/.agents/skills/wallpaperengine-agent
  ```
- **不支持技能注册的客户端**：直接让 Agent 读取 `SKILL.md`，并将 `wallpaperengine-agent/` 设为工作目录执行脚本。

### 2. 一键环境体检
```powershell
node scripts/flow.cjs doctor
```

### 3. 给 Agent 的启动示例
> 使用 `$wallpaperengine-agent`。原图放在 `<文件夹路径>/<图片名>`。让发梢和衣摆随微风轻摆，背景建筑和灯光保持不动，做循环动态壁纸，给我能调节并导出 4K 视频的本地 HTML。

---

<a id="tools"></a>
## 🛠️ 按需选装工具清单

| 使用路线 | 必装基础环境 | 额外按需安装 |
| :--- | :--- | :--- |
| **1. 纯网页模板 / 已有分层 PNG / 4K 验收** | Node.js 22.2+、FFmpeg/ffprobe、Python 3.10+ + Pillow、Chrome/Edge | 无需任何外部 MCP |
| **2. PS 自动拆层、补绘空景、导出分层 PNG** | 上述基础 + Adobe Photoshop (2023+) | `adobe-mcp-photoshop` |
| **3. AE 关节动效、弯曲贴图与母版渲染** | 上述基础 + Adobe After Effects (2024–2026+) | `@kumoproductions/mcp-aftereffects`（Node 24+） |
| **4. Live2D 眨眼 / 参数联动** | 上述基础 | **PSD2Live**（自带本地 MCP） |
| **5. 本地 AI 原创配乐 + 多轨音画工作台** | 上述基础 + `assets/music-studio/requirements.txt` | **ACE Music V1 Flash** |

### 基础运行环境
- **Node.js**（22.2+；使用 AE MCP 需 **24+**）：<https://nodejs.org/>
- **FFmpeg / ffprobe**：<https://ffmpeg.org/>（Windows 推荐带 `rubberband` 的 BtbN Full Build：<https://github.com/BtbN/FFmpeg-Builds/releases>）
- **Python 3.10+**：<https://www.python.org/downloads/>
  ```powershell
  pip install pillow numpy
  pip install -r assets/music-studio/requirements.txt
  ```

<details>
<summary><b>🎨 1. Photoshop MCP（<code>adobe-mcp-photoshop</code>）— 点击展开配置</b></summary>

- **仓库**：<https://github.com/zachshallbetter/adobe-mcp>（`packages/photoshop`）
- **要求**：Adobe Photoshop 2023+（Windows / macOS）、Node.js 18+

**宿主直连 MCP（推荐）**：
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
> 提示：多目录 Windows 用 `;` 分隔，macOS 用 `:` 分隔；macOS 首次调用需在「隐私与安全性 → 自动化」放行。

**配合包内桥接器（`scripts/adobe.cjs`）**：
```powershell
mkdir D:\mcp-tools\ps-mcp; cd D:\mcp-tools\ps-mcp
npm init -y
npm install adobe-mcp-photoshop @modelcontextprotocol/sdk
$env:WALL_PS_MCP = "D:\mcp-tools\ps-mcp"
```
</details>

<details>
<summary><b>🎞️ 2. After Effects MCP（<code>@kumoproductions/mcp-aftereffects</code>）— 点击展开配置</b></summary>

- **仓库**：<https://github.com/kumoproductions/mcp-aftereffects>
- **要求**：Adobe After Effects 2024–2026+（Windows / macOS）、**Node.js 24+**
- **必开设置**：AE → **首选项 → 脚本和表达式 → 勾选「允许脚本写入文件和访问网络」**。

**宿主直连 MCP（推荐）**：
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
> 若 AE 在非默认路径，补充 `"AE_MCP_EXE"`；多实例（`AfterFX.exe -m`）先执行一次 `npx @kumoproductions/mcp-aftereffects install-agent`。

**配合包内桥接器（`scripts/adobe.cjs`）**：
```powershell
mkdir D:\mcp-tools\ae-mcp; cd D:\mcp-tools\ae-mcp
npm init -y
npm install @kumoproductions/mcp-aftereffects @modelcontextprotocol/sdk
$env:WALL_AE_MCP = "D:\mcp-tools\ae-mcp"
```
</details>

<details>
<summary><b>👁️ 3. PSD2Live（Live2D 眨眼与内置 MCP）— 点击展开配置</b></summary>

- **仓库**：<https://github.com/tsunehimatoi/psd2live> · [Releases](https://github.com/tsunehimatoi/psd2live/releases) · [官方示例](https://github.com/tsunehimatoi/psd2live-examples)
1. 从 Releases 下载并启动 PSD2Live。
2. 右上角齿轮 → **设置 → MCP**，开启本地 Streamable HTTP 服务（默认 `http://127.0.0.1:23871/mcp`），可一键复制宿主配置。
3. 仅支持 Stdio 的宿主可使用发行包自带的 `tools/mcp_proxy.py`（自动读取 `~/.psd2live/mcp-runtime.json`，也支持 `PSD2LIVE_MCP_ENDPOINT` 与 `PSD2LIVE_MCP_TOKEN`）。
4. 可选：设置 `$env:WALL_PSD2LIVE_PROXY` 以便 `flow.cjs doctor` 自动识别。
</details>

<details>
<summary><b>🎵 4. ACE Music V1 Flash 与包内多轨音画工作台 — 点击展开配置</b></summary>

- **ACE Music 仓库**：<https://github.com/ACE-Music/ACE-Music-V1-Flash>（8 GB+ 显存可跑，模型权重约 9–13 GB，建议将模型与音频目录设在数据盘；若未加入 PATH 可设 `$env:ACEMUSIC_BIN`）。
- **包内自带 `assets/music-studio/`**：本地多轨音画剪辑与预览工作室（HTML5 + Canvas 波形 + Web Audio + Starlette/Uvicorn + 原生 FFmpeg `-c:v copy` 无损合流 & Wallpaper Engine 离线包导出）：
  ```powershell
  pip install -r assets/music-studio/requirements.txt
  python assets/music-studio/server.py
  # Windows 可直接双击 assets/music-studio/启动工作室.bat -> http://127.0.0.1:18765
  ```
</details>

<details>
<summary><b>⚙️ 常用环境变量与目录结构 — 点击展开</b></summary>

| 环境变量 | 说明 |
| :--- | :--- |
| `WALL_PS_MCP` / `WALL_AE_MCP` | 本地安装了 PS / AE MCP 与 `@modelcontextprotocol/sdk` 的目录（供 `scripts/adobe.cjs` 使用） |
| `WALL_TOOLS` | 可选统一工具根目录（含 `ps-agent/adobe-mcp-photoshop` 与 `ae-agent/mcp/mcp-aftereffects`） |
| `AE_MCP_EXE` | 可选，`AfterFX.exe` 完整路径 |
| `WALL_PSD2LIVE_PROXY` / `WALL_PSD2LIVE_DIR` | 可选，PSD2Live 的 `tools/mcp_proxy.py` 与程序目录 |
| `ACEMUSIC_BIN` | 可选，`acemusic` 可执行文件路径 |
| `WALL_PLAYWRIGHT` / `WALL_BROWSER` | 可选，`playwright-core` 目录与 Chrome/Edge 路径 |
| `WALL_PYTHON` / `FFMPEG_BIN` / `FFPROBE_BIN` | 可选，自定义 Python / FFmpeg 路径 |
| `STUDIO_PORT` / `STUDIO_EXPORTS_DIR` / `STUDIO_DEFAULT_MUSIC_DIR` | 可选，本地音画工作台端口与默认目录 |

```text
wallpaperengine-agent/
├── README.md                 # 英文主页、成品下载与开源致谢
├── README.zh-CN.md           # 本中文使用与工具配置指南
├── LICENSE                   # MIT 开源协议
├── SKILL.md                  # Agent 技能主入口与核心工作流
├── agents/openai.yaml        # 技能元信息与默认启动语
├── references/               # tools / art / scene / interactive / music / delivery / handoff
├── scripts/                  # flow.cjs / adobe.cjs / browser.cjs / check_layers.py / maps.cjs
└── assets/
    ├── adobe/                # PS / AE ExtendScript 模板
    ├── web/                  # 离线交互式 HTML / WebGL / WebCodecs 模板与 mp4-muxer (MIT)
    └── music-studio/         # 本地多轨音画剪辑与 Wallpaper Engine 打包工作台
```
</details>

---

## 📄 开源协议

本仓库中的工作流文档、脚本与模板采用 [MIT License](./LICENSE) 开源。内置第三方库 [`mp4-muxer`](https://github.com/Vanilagy/mp4-muxer) 遵循 MIT 协议（见 [`assets/web/mp4-muxer.LICENSE.txt`](./assets/web/mp4-muxer.LICENSE.txt)）。
