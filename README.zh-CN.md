# wallpaperengine-agent（动态壁纸全流程 Agent 技能 · 分享版）

**[English](./README.md)** | **简体中文**

把一张静态插画和一句自然语言动效要求，制作成可循环播放、可在线调参、可导出 4K 视频与 Wallpaper Engine 网页项目的动态壁纸工作流技能包。

> **重要说明**：本压缩包只包含工作流说明、自动化脚本、WebGL 模板与本地音画工作台源码，**不包含** Adobe 商业软件、外部 MCP 服务或 AI 音乐模型权重。**你不需要把所有工具装齐才能用**——请根据自己的需求按路线选装即可。

---

## 成品展示与一键下载（GitHub Releases）

视频中展示的两张带原创纯音乐的 60fps 动态壁纸与完整 Skill 压缩包，均已打包上传至 [**Releases (`v1.0.0`)**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest) 供免费下载：

| 预览 | 一键下载（GitHub Releases） | 规格说明 |
|---|---|---|
| <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/kimi-rain.jpg?raw=true" width="320" alt="Kimi 雨街接雨"/> | [**Kimi · 雨街（4K 60fps 含原创纯音乐）**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Kimi_Street_3840x2176_60fps_music.mp4) | `3840×2176` · 60 fps · 96 秒（`3×32s` 无缝循环）· H.264 + AAC 320k · `1.12 GB` |
| <img src="https://github.com/The-Dark-Iceberg/wallpaperengine-agent/blob/main/docs/previews/claude-alps.jpg?raw=true" width="220" alt="Claude 翻越阿尔卑斯"/> | [**Claude · 翻越阿尔卑斯（60fps 含眨眼与配乐）**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/Claude_Alps_2496x3328_60fps_music.mp4) | `2496×3328` · 60 fps · 36 秒（`3×12s` 无缝循环）· PSD2Live 眨眼 · H.264 + AAC 320k · `408 MB` |

- **Skill 完整压缩包**：[**`wallpaperengine-agent-share.zip`**](https://github.com/The-Dark-Iceberg/wallpaperengine-agent/releases/latest/download/wallpaperengine-agent-share.zip)（约 `155 KB`，解压到 Agent 技能目录即用）
- **或者直接 `git clone`**：
  ```bash
  git clone https://github.com/The-Dark-Iceberg/wallpaperengine-agent.git ~/.agents/skills/wallpaperengine-agent
  ```

> **素材与版权说明**：两份演示壁纸的原画由本机 ComfyUI + Krea 2 生成（AI 拟人二创），配乐由本机 ACE Music V1 Flash 本地生成的原创无水印纯音乐，仅供个人桌面 / Wallpaper Engine 免费交流使用（非商用）。

---

## 一、先选路线：你需要装哪些工具？

| 使用场景 | 必装基础环境 | 额外按需安装（均来自 GitHub / npm） |
|---|---|---|
| **1. 纯网页模板 / 已有分层 PNG / 4K 验收** | Node.js 22.2+、FFmpeg/ffprobe、Python 3.10+ + Pillow、Chrome/Edge | 无需任何外部 MCP |
| **2. PS 自动拆层、补绘空景、导出分层 PNG** | 上述基础 + Adobe Photoshop (2023+) | Photoshop MCP（`adobe-mcp-photoshop`） |
| **3. AE 关节动效、弯曲贴图、粒子与母版渲染** | 上述基础 + Adobe After Effects (2024–2026+) | After Effects MCP（`@kumoproductions/mcp-aftereffects`，建议 Node.js 24+） |
| **4. Live2D 眨眼 / 参数联动** | 上述基础 | 开源工具 **PSD2Live**（自带本地 MCP） |
| **5. 本地 AI 生成原创循环纯音乐 + 多轨音画合流** | 上述基础 + `assets/music-studio/requirements.txt` | **ACE Music V1 Flash**（已有现成音频可不装） |
| **0. 静态原图准备（可选前置）** | 任意现成图片都可直接开始 | 可选本地 **ComfyUI**（Krea 2 / Anima / MOSS 等） |

---

## 二、怎么安装这个 Skill（给 AI 客户端用）

1. 将本压缩包解压到你的 Agent 技能目录（或直接 `git clone` 本仓库），保持目录结构为 `wallpaperengine-agent/SKILL.md`：
   - **Claude Code / Codex / Cursor / Antigravity 等支持技能发现的客户端**：放到对应技能目录（如 `~/.agents/skills/wallpaperengine-agent/` 或项目的 `.agents/skills/wallpaperengine-agent/`），重载后直接调用 `$wallpaperengine-agent`。
   - **其他通用 Agent / 不支持技能注册的客户端**：让 Agent 直接读取解压目录里的 `SKILL.md`，并将该目录作为工作目录执行脚本。
2. 给 Agent 的最小启动示例：
   > 使用 `$wallpaperengine-agent`。原图见附件。让发梢和衣摆随微风轻摆，背景建筑和灯光保持不动，做循环动态壁纸，给我能调节并导出 4K 视频的 HTML。

---

## 三、外部工具与 GitHub 仓库下载清单

> 再次感谢以下全部开源项目的作者！如果这些工具帮到了你，记得去他们的 GitHub 仓库点一个 ⭐ Star！

### 0. 基础运行环境（建议先装）

- **Node.js**：22.2+（若使用 AE MCP，官方要求 **Node.js 24+**）— <https://nodejs.org/>
- **FFmpeg / ffprobe**：<https://ffmpeg.org/>（加入系统 `PATH`；需要保音高拉伸循环音乐时，推荐下载带 `rubberband` 滤镜的完整版构建，如 Windows 下的 **BtbN FFmpeg-Builds**：<https://github.com/BtbN/FFmpeg-Builds/releases>）
- **Python 3.10+**：<https://www.python.org/downloads/>
  ```powershell
  # 图层检查与图集处理（可选 numpy）
  pip install pillow numpy
  # 如果要启动包内自带的多轨音画剪辑工作台（assets/music-studio/）
  pip install -r assets/music-studio/requirements.txt
  ```
- **桌面浏览器**：Chrome 或 Edge（需支持 WebGL 2 与 WebCodecs）。如需自动化截图/导出回归测试，可按需隔离安装 `playwright-core`（见 `references/tools.md`）。
- **静态原图（可选）**：可直接用你喜欢的任何现成静态图；如果像视频里一样在本地生图，可使用 **ComfyUI**（<https://github.com/Comfy-Org/ComfyUI>）。

---

### 1. Photoshop MCP（`adobe-mcp-photoshop`）— 可选

- **GitHub 仓库**：<https://github.com/zachshallbetter/adobe-mcp>（子目录 `packages/photoshop`）
- **npm 包名**：`adobe-mcp-photoshop`
- **环境要求**：Adobe Photoshop 2023+（Windows / macOS）、Node.js 18+

#### 方式 A：直接接入你的 AI 宿主 MCP（推荐）
- Claude Code：
  ```bash
  claude mcp add photoshop -- npx -y adobe-mcp-photoshop
  ```
- 通用 `mcpServers` JSON（Claude Desktop / Cursor / Codex / Antigravity 等）：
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
  > 提示：`PHOTOSHOP_ALLOWED_DIRS` 用于允许读写非用户主目录下的工程文件（Windows 用 `;` 分隔，macOS 用 `:` 分隔）；macOS 首次调用需在「系统设置 → 隐私与安全性 → 自动化」放行。

#### 方式 B：配合本技能的命令行桥接器 `scripts/adobe.cjs`
如果你想使用本技能内置的 `node scripts/adobe.cjs ps ...` 模板命令，在任意目录本地安装一次即可：
```powershell
mkdir D:\mcp-tools\ps-mcp
cd D:\mcp-tools\ps-mcp
npm init -y
npm install adobe-mcp-photoshop @modelcontextprotocol/sdk
```
然后设置环境变量指向该目录：
```powershell
$env:WALL_PS_MCP = "D:\mcp-tools\ps-mcp"
```

---

### 2. After Effects MCP（`@kumoproductions/mcp-aftereffects`）— 可选

- **GitHub 仓库**：<https://github.com/kumoproductions/mcp-aftereffects>
- **npm 包名**：`@kumoproductions/mcp-aftereffects`
- **环境要求**：Adobe After Effects 2024–2026+（Windows / macOS）、**Node.js 24+**
- **必须先在 AE 中打开的设置**：
  - 打开 After Effects → **首选项 → 脚本和表达式 → 勾选「允许脚本写入文件和访问网络」**（`Preferences → Scripting & Expressions → Allow Scripts to Write Files and Access Network`），否则所有操作都会超时失败。

#### 方式 A：直接接入你的 AI 宿主 MCP（推荐）
- Claude Code：
  ```bash
  claude mcp add aftereffects -- npx -y @kumoproductions/mcp-aftereffects
  ```
- 通用 `mcpServers` JSON：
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
  > 提示：
  > - `AE_MCP_ENABLE_EVAL=1` 允许通过 `ae_do` 执行自定义 ExtendScript（默认关闭，仅在信任环境下开启；不需要自定义 JSX 时可不配）。
  > - 若 AE 安装在非默认路径，额外添加 `"AE_MCP_EXE": "你的 AfterFX.exe 完整路径"`。
  > - 若需要同时开多个 AE 实例（`AfterFX.exe -m`），先运行一次 `npx @kumoproductions/mcp-aftereffects install-agent` 安装常驻代理脚本。

#### 方式 B：配合本技能的命令行桥接器 `scripts/adobe.cjs`
```powershell
mkdir D:\mcp-tools\ae-mcp
cd D:\mcp-tools\ae-mcp
npm init -y
npm install @kumoproductions/mcp-aftereffects @modelcontextprotocol/sdk
```
然后设置环境变量（桥接器只会在当前子进程按需开启 `AE_MCP_ENABLE_EVAL=1`，不修改全局配置）：
```powershell
$env:WALL_AE_MCP = "D:\mcp-tools\ae-mcp"
# 如果 AE 不在默认安装目录，可一并设置：
# $env:AE_MCP_EXE = "C:\Program Files\Adobe\Adobe After Effects 2026\Support Files\AfterFX.exe"
```

---

### 3. Live2D / PSD2Live（开源自动化 Live2D 绑定与内置 MCP）— 可选

仅在需要 Live2D 眨眼过渡、参数联动或已有 Live2D 模型时才需要；普通发丝、衣摆、手臂动效直接用 AE 或网页网格即可。

- **GitHub 主仓库**：<https://github.com/tsunehimatoi/psd2live>
- **官方示例仓库**：<https://github.com/tsunehimatoi/psd2live-examples>
- **怎么安装与接入 MCP**：
  1. 到 [Releases 页面](https://github.com/tsunehimatoi/psd2live/releases) 下载对应系统的版本（如 Windows 免安装便携版）并启动。
  2. 点击 PSD2Live 标题栏右上角齿轮 → **设置 → MCP**，确认开启本地 MCP 服务（默认监听 **Streamable HTTP** 端点 `http://127.0.0.1:23871/mcp`，面板内可直接查看/复制访问令牌）。
  3. 设置面板支持一键复制给 **Claude Code / Codex / 通用 `mcpServers` JSON** 的配置，也提供「复制安装提示词」让 Agent 自动配置。
  4. 如果你的宿主只支持 **Stdio** 而不支持 Streamable HTTP，可使用 PSD2Live 仓库/发行包自带的 Python 代理脚本 `tools/mcp_proxy.py`（零外部依赖，Windows 下会自动从 `~/.psd2live/mcp-runtime.json` 读取端口与令牌，也支持 `PSD2LIVE_MCP_ENDPOINT` 与 `PSD2LIVE_MCP_TOKEN` 环境变量）。
  5. 可选：设置 `$env:WALL_PSD2LIVE_PROXY` 指向你的 `mcp_proxy.py` 路径，让体检命令自动识别。

---

### 4. 本地 AI 配乐（ACE Music V1 Flash）— 可选

仅在需要本地离线生成原创无水印纯音乐时安装；不需要配乐或已有现成音乐可直接跳过。

- **GitHub 仓库**：<https://github.com/ACE-Music/ACE-Music-V1-Flash>
- **说明**：官方提供桌面端 + `acemusic` CLI + 本地 HTTP 服务 + 官方 `acemusic` Skill 一体化分发包，支持用双轨 ABC 乐谱控制主旋律与重复曲式（8 GB+ 显存可跑，模型权重约 9–13 GB，首次向导建议把模型与音频目录设到空间充裕的数据盘）。
- **环境变量**：若 `acemusic` 未加入系统 `PATH`，可设置 `$env:ACEMUSIC_BIN`。

---

### 5. 内置在技能包里的工具（无需额外下载）

- **`assets/music-studio/`**：本地多轨音画剪辑与预览工作室（HTML5 + Canvas 波形 + Web Audio + Starlette/Uvicorn + 本机原生 FFmpeg 无损封装），支持 4K 60fps 壁纸视频与多首候选配乐盲听对比、切块混音、视频整数倍对齐、直出 MP4 与一键导出 Wallpaper Engine 离线 HTML 包。装完 `pip install -r assets/music-studio/requirements.txt` 后，运行 `python assets/music-studio/server.py`（Windows 可直接双击 `启动工作室.bat`）访问 `http://127.0.0.1:18765`。
- **`assets/web/mp4-muxer.js`**：v5.2.2（上游仓库：<https://github.com/Vanilagy/mp4-muxer>，MIT 许可，见同目录 `mp4-muxer.LICENSE.txt`），用于在离线 HTML 页面内配合 WebCodecs 本地导出 MP4。

---

## 四、一键环境体检

在解压后的 `wallpaperengine-agent` 目录中运行：

```powershell
node scripts/flow.cjs doctor
```

它会以 JSON 输出当前机器的 `node`、`ffmpeg`、`ffprobe`、`python`、Python 依赖模块、`rubberband` 滤镜、PS/AE 桥接可用状态以及 PSD2Live / `acemusic` / `playwright-core` 的可选探测结果。按你实际走的路线补齐对应工具即可。

---

## 五、常用环境变量速查

| 环境变量 | 说明 |
|---|---|
| `WALL_PS_MCP` | 本地安装了 `adobe-mcp-photoshop` 与 `@modelcontextprotocol/sdk` 的目录（供 `scripts/adobe.cjs` 桥接使用） |
| `WALL_AE_MCP` | 本地安装了 `@kumoproductions/mcp-aftereffects` 与 `@modelcontextprotocol/sdk` 的目录（供 `scripts/adobe.cjs` 桥接使用） |
| `WALL_TOOLS` | 可选，若你按 `ps-agent/adobe-mcp-photoshop` 和 `ae-agent/mcp/mcp-aftereffects` 结构统一存放工具，可只设此根目录 |
| `AE_MCP_EXE` | 可选，After Effects 安装在非默认位置时指定 `AfterFX.exe` 完整路径 |
| `WALL_PSD2LIVE_PROXY` | 可选，指向 PSD2Live 的 `tools/mcp_proxy.py` 路径 |
| `WALL_PSD2LIVE_DIR` | 可选，指向本机 PSD2Live 程序目录 |
| `ACEMUSIC_BIN` | 可选，`acemusic` 可执行文件完整路径 |
| `WALL_PLAYWRIGHT` / `WALL_BROWSER` | 可选，`playwright-core` 模块目录与 Chrome/Edge 可执行文件路径 |
| `WALL_PYTHON` | 可选，系统中 Python 命令名不是 `python` 时指定（如 `python3`） |
| `FFMPEG_BIN` / `FFPROBE_BIN` | 可选，FFmpeg 未加入 `PATH` 时指定给 `assets/music-studio/` |
| `STUDIO_PORT` / `STUDIO_EXPORTS_DIR` / `STUDIO_DEFAULT_MUSIC_DIR` | 可选，音画工作台的监听端口、默认导出目录与音乐弹窗目录 |

---

## 六、目录结构

```text
wallpaperengine-agent/
├── README.md                 # 英文说明、成品下载与全部 GitHub 工具链接
├── README.zh-CN.md           # 本中文使用与外部工具安装指南
├── LICENSE                   # MIT 开源协议
├── SKILL.md                  # Agent 技能主入口与核心工作流
├── agents/openai.yaml        # 技能元信息与默认启动语
├── references/
│   ├── tools.md              # 工具接入、GitHub 来源、MCP/桥接调用与排查
│   ├── art.md                # 原画拆解、PS 补绘、关节/毛发返修与 PSD2Live 眨眼规范
│   ├── scene.md              # wallpaper.json 清单与运动/控件接口协议
│   ├── interactive.md        # 多关节 WebGL 2 分层网页与视频审片并存指南
│   ├── music.md              # AI 配乐、双轨 ABC、无缝循环对齐与多轨工作台指南
│   ├── delivery.md           # 打包构建、60 帧逐帧哈希验收与交付标准
│   └── handoff.md            # 分享、多人接力、续作审计与实战经验
├── scripts/                  # flow.cjs / adobe.cjs / browser.cjs / check_layers.py 等自动化脚本
└── assets/
    ├── adobe/                # PS / AE ExtendScript 模板
    ├── web/                  # 离线交互式 HTML / WebGL / WebCodecs 导出模板与 mp4-muxer
    └── music-studio/         # 本地多轨音画剪辑与 Wallpaper Engine 打包工作台
```
