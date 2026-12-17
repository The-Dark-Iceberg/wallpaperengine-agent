# 工具接入和调用

## 外部工具来源与安装（GitHub 仓库清单）

本技能只包含工作流说明、脚本与模板，不含商业软件或外部 MCP 服务。**按实际路线选装即可**（详细中英双语配置与 JSON 示例见根目录 [README.md](../README.md) / [README.zh-CN.md](../README.zh-CN.md)）：

| 路线 | 开源工具 / 包名 | GitHub 仓库 / 官方下载 | 安装与接入要点 |
|---|---|---|---|
| **基础环境（必装）** | Node.js / FFmpeg / Python | <https://nodejs.org/> · <https://github.com/BtbN/FFmpeg-Builds/releases> · <https://www.python.org/downloads/> | Node.js 22.2+（用 AE MCP 需 24+）；Windows 建议装带 `rubberband` 滤镜的完整版 FFmpeg；Python 3.10+ + Pillow |
| **PS 自动化（可选）** | `adobe-mcp-photoshop` | <https://github.com/zachshallbetter/adobe-mcp> (`packages/photoshop`) | 需 Photoshop 2023+、Node.js 18+。宿主直连：`npx -y adobe-mcp-photoshop`（配 `PHOTOSHOP_ALLOWED_DIRS`）；用包内 `scripts/adobe.cjs` 桥接时，在单独目录执行 `npm install adobe-mcp-photoshop @modelcontextprotocol/sdk` 并设 `WALL_PS_MCP` |
| **AE 自动化（可选）** | `@kumoproductions/mcp-aftereffects` | <https://github.com/kumoproductions/mcp-aftereffects> | 需 After Effects 2024–2026+、Node.js 24+，且**务必在 AE 首选项 → 脚本和表达式中勾选「允许脚本写入文件和访问网络」**。宿主直连：`npx -y @kumoproductions/mcp-aftereffects`（跑自定义 JSX 需设 `AE_MCP_ENABLE_EVAL=1`）；用 `scripts/adobe.cjs` 桥接时，在单独目录安装 `@kumoproductions/mcp-aftereffects` 与 `@modelcontextprotocol/sdk` 并设 `WALL_AE_MCP` |
| **Live2D 眨眼 / 绑定（可选）** | **PSD2Live** | <https://github.com/tsunehimatoi/psd2live>（官方示例：<https://github.com/tsunehimatoi/psd2live-examples>） | 从 Releases 下载运行，点右上角齿轮 → **设置 → MCP** 开启本地 Streamable HTTP 服务（默认 `http://127.0.0.1:23871/mcp`）并直接复制宿主配置；仅支持 Stdio 的宿主使用其仓库/发行包自带的 `tools/mcp_proxy.py` |
| **本地 AI 纯音乐（可选）** | **ACE Music V1 Flash**（`acemusic`） | <https://github.com/ACE-Music/ACE-Music-V1-Flash> | 官方一体化桌面端 + `acemusic` CLI；无配乐需求或已有现成音乐可跳过 |
| **离线网页导出封装（已内置）** | `mp4-muxer` (MIT) | <https://github.com/Vanilagy/mp4-muxer> | 已随包内置 `assets/web/mp4-muxer.js` 与许可证，无需单独下载 |
| **静态原图生成（可选前置）** | **ComfyUI** | <https://github.com/Comfy-Org/ComfyUI> | 任意现成图片都可直接用于本工作流；如需本地生图可搭配 ComfyUI 使用 |

## 环境

`node scripts/flow.cjs doctor` 检查命令版本、可选模块、工具路径与上述仓库地址。`optional.psd2liveRuntime`、`optional.psd2liveProxy` 与 `optionalLive2D` 仅表示检测到本地配置或路径，仍需确认 Adobe 实例、PSD2Live 当前模型、浏览器上下文及实际编码能力。按任务选依赖，打开已内联的 HTML 只需要兼容浏览器。

| 工作 | 工具和依赖 | 使用前查什么 |
|---|---|---|
| 通用建项、核验与打包 | Node.js 22.2+（使用 AE MCP 建议 24+）、FFmpeg、ffprobe，通用 ZIP 用 Python 3 标准库 | 先执行 `doctor`，有清单时先 `check`。WebGL 专用工程另查专用脚本 |
| PS 抠图、画补、分层导出 | Photoshop、PS MCP（`adobe-mcp-photoshop`）和 JSX。若本机另有 `ps-agent` 技能可按需参考 | 当前文档完整路径、是否保存、画布尺寸、可见顶层组、修改后是否刷新素材 |
| 分层和图集检查 | Python 3.10+、Pillow。案例图集与配乐分析另用 NumPy，WebP 编码要求 Pillow 支持 WebP | `python -c "from PIL import features; print(features.check('webp'))"`。案例蒙版和预览脚本另用 `sharp`、`pngjs`，按需使用 |
| 眼部参数与动作 | 开源工具 **PSD2Live**（内置 MCP 或其 `tools/mcp_proxy.py`） | `workspace_overview` 获取实际工作区和活动模型。不要将其他角色或官方 Cubism 工程当成本项目 |
| AE 绑定、粒子与母版 | After Effects、AE MCP（`@kumoproductions/mcp-aftereffects`）、JSX，按需用渲染队列或 aerender | AE 已开启“允许脚本写入文件和访问网络”，检查当前工程、未保存状态、队列、实际合成 ID、模板名、空闲磁盘 |
| 实时网页、导出和自动化 | Chrome 或 Edge、WebGL 2、WebCodecs、随包的 mp4-muxer 及其许可证。自动化可选 playwright-core 或 CDP 加 ws | 浏览器能否分配目标画布、导出并解码。自定义 CDP 脚本需核对本机浏览器、ws 路径、隔离配置目录和空闲端口 |
| 配乐与合流 | 选用 ACE Music CLI、双轨 ABC。精修可用 FFmpeg rubberband 和 ebur128。音画工作台用 Python 3.10+ 及 `assets/music-studio/requirements.txt` | `ffmpeg -hide_banner -filters` 检查滤镜。无配乐任务可跳过整行。已提供曲目可直接试听或合流 |
| 宿主验收 | Wallpaper Engine 客户端 | 浏览器模拟只覆盖脚本逻辑。另记实机导入、属性变更、暂停恢复和资源占用 |

优先直接使用 AI 宿主已经配置好的 `photoshop`、`aftereffects`、`psd2live` MCP。若要使用包内命令行桥接器 `scripts/adobe.cjs`，它默认先读取 `WALL_PS_MCP` / `WALL_AE_MCP`，未设置时再从技能目录向上两层（或 `WALL_TOOLS`）查找 `ps-agent/adobe-mcp-photoshop` 与 `ae-agent/mcp/mcp-aftereffects`。按本机情况配置以下环境变量即可：

| 变量 | 值 |
|---|---|
| `WALL_PS_MCP` | 推荐，指向本地安装了 `adobe-mcp-photoshop` 与 `@modelcontextprotocol/sdk` 的目录（其下含 `node_modules`） |
| `WALL_AE_MCP` | 推荐，指向本地安装了 `@kumoproductions/mcp-aftereffects` 与 `@modelcontextprotocol/sdk` 的目录（其下含 `node_modules`） |
| `WALL_TOOLS` | 可选，若将 `ps-agent/adobe-mcp-photoshop` 与 `ae-agent/mcp/mcp-aftereffects` 放在同一工具根目录下，可只设此变量 |
| `AE_MCP_EXE` | 可选，`AfterFX.exe` 完整路径。未设置时由 `@kumoproductions/mcp-aftereffects` 自动发现标准安装目录 |
| `WALL_PSD2LIVE_PROXY`、`WALL_PSD2LIVE_DIR` | 可选，指向本机 PSD2Live 的 `tools/mcp_proxy.py` 与程序目录（供 `doctor` 检测） |
| `WALL_PLAYWRIGHT`、`WALL_BROWSER` | 可选，指向 `playwright-core` 模块目录和浏览器可执行文件 |
| `WALL_PYTHON` | 系统中 Python 的命令名不同才需要指定（如 `python3`） |
| `FFMPEG_BIN`、`FFPROBE_BIN` | 可选，FFmpeg / ffprobe 未加入系统 PATH 时指定给 `assets/music-studio/` |
| `STUDIO_PORT`、`STUDIO_EXPORTS_DIR`、`STUDIO_DEFAULT_MUSIC_DIR` | 可选，本地音画工作台的监听端口、默认导出目录与音乐弹窗初始目录 |
| `ACEMUSIC_BIN` | 可选，`acemusic` CLI 未加入 PATH 时指定可执行路径 |

本机没有 playwright-core 且允许安装依赖时，建项后可在项目目录隔离安装浏览器测试库。已有模块可直接复用。脚本依次使用环境变量、项目模块、Node 默认搜索路径。

```powershell
npm install --prefix "$P/90_Work/scripts" --ignore-scripts --no-audit --no-fund --no-save playwright-core@1.66.0
```

PS 和 AE 的服务与商业软件独立安装。用户机器已有 `skills/ps-agent/SKILL.md` 和 `skills/ae-agent/SKILL.md` 时先读对应工具约定。AE 按镜头另读其路由中的分层视差、工程或审片说明。不要把那台机器的绝对路径、脚本权限和项目 ID 写进模板。

## 先查看接口

```powershell
node scripts/adobe.cjs ps list
node scripts/adobe.cjs ps schema export_image
node scripts/adobe.cjs ae schema ae_render_frame
node scripts/adobe.cjs ps inspect "$P"
node scripts/adobe.cjs ae inspect "$P"
```

宿主已经接入工具时，可直接调用 Photoshop 的 `get_document_info`、`list_layers`、`export_image`、`execute_photoshop_code`，以及 After Effects 的 `ae_project_info`、`ae_comp_info`、`ae_layer_info`、`ae_render_frame` 和 `ae_do`。用工具当前的 schema 校对参数。桥接器启动本地 stdio 客户端，按任务作用域传 PS 可访问项目目录。使用 AE 模板或自写 JSX 时，桥接器只给当前 MCP 子进程启用 eval.run，不修改全局配置。宿主安全策略若禁用该能力，使用允许的专用工具。

通用调用 `node scripts/adobe.cjs ps call "$P" 工具名 90_Work/args.json`，参数文件是发给该工具的纯 JSON，路径相对于项目。AE 调用把 ps 换成 ae。不要把命令行中的用户原话插进 JSX。写入命令后检查返回值与磁盘文件，遇到错误停止该阶段。

## PS 生产顺序

```powershell
node scripts/adobe.cjs ps start "$P"
node scripts/adobe.cjs ps preview "$P"
# 完成原画分析、静态天气清理和拆件路径后
node scripts/adobe.cjs ps split "$P"
# 执行 Agent 根据这张图编写并检查的补绘 JSX
node scripts/adobe.cjs ps jsx "$P" 90_Work/scripts/repaint.jsx
node scripts/adobe.cjs ps preview "$P"
node scripts/adobe.cjs ps export "$P"
```

- `start` 从输入副本生成 `01_Photoshop/Artwork.psd`，锁定源图参考，建立 Plate。选择工具和路径时以像素为单位，临时首选项在 finally 中还原。
- `split` 可选。按清单的 `outlines` 或 `mask` 从同一张清理过的 Plate 创建图层蒙版，另存 `Split.psd`，并生成 `Repaint_area` 联合选区通道。运行前保存 Artwork。拆完将清单的 `psd` 写为 `Split.psd`。此时底层仍有人物，必须执行补绘。无路径时直接在 Artwork 手工建组。
- `repaint.jsx` 由执行 Agent 针对本图生成。自写脚本可读取 `WP.root`（带末尾斜线）、`WP.plan`。只操作核对过路径的工作稿。优先做分组克隆和路径绘制，工具参数查 `help`。不要自动保存未知改动。
- `preview` 对本项目打开的 Artwork.psd 或 Split.psd做合并副本，将 PNG 放在 `90_Work/Checks`。直连 MCP 可用 `export_image({outputFile:绝对路径,format:"png"})`。中文路径若返回“用户取消操作”，先查目标是否已存在和可写，再用副本的 PNGSaveOptions 或已授权目录内的英文临时路径。每次导出后实际看图。
- `export` 读取已保存的工作稿。清单 ID 与同名顶层组或图层一一对应。每次在副本单独显示一组，输出原画布大小的透明 PNG。所有 `file` 先改成 `02_Artwork/v001/图层ID.png`，包括 Plate。写入已有文件会停下，升级版本路径后重跑。跨组剪贴或混合模式先整理为自包含组，避免分组导出时失去参照。裁剪件按清单的 x、y 手动导出，不能混用全画布导出。

## 分层检查

在技能目录下执行。`$P` 为工程目录。首轮可直接输出到终端，文件报告使用新路径。脚本需要 Python 3.10+ 和 Pillow，读取 `wallpaper.json`，不调用 Adobe，也不改原图。

```powershell
python scripts/check_layers.py "$P"
python scripts/check_layers.py "$P" --out "$P/90_Work/Checks/layers-v01.json"
# 参考报告须来自已目视确认的同画幅版本。容差按实际绘制需要选择
python scripts/check_layers.py "$P" --baseline "$P/90_Work/Checks/layers-v01.json" --margin 4 --out "$P/90_Work/Checks/layers-v02.json"
```

- `bounds` 是 Alpha 大于零的外接矩形，按原图的左、上、右、下坐标记录，右和下为开区间。小件突然覆盖半个画布，先排查背景串层或孤立像素。参考报告可发现同步放大了裁片的错误。
- 兼容可选扩展 `crop = {file,left,top,width,height}` 与 `field` 路径。假设裁片是从源层按整数位置裁出的无损图，位移图与采样图同尺寸。检查裁切遗漏、实际宽高、可见 RGB 与 Alpha 差异，忽略全透明区域的 RGB。缩放、调色、故意截断或另用低分辨率位移图时，应在这些加工之前核验或改用对应检查。
- 退出码 0 表示结构检查通过，仍须阅读 `review` 中的新增、移除和越界提示。1 表示图层错误，2 表示清单、参数或文件读写错误。`--out` 拒绝覆盖。边界未变也可能有重复像素，仍需检查每个问题层的单独显示与极值帧。

## AE 生产顺序

```powershell
node scripts/adobe.cjs ae inspect "$P"
node scripts/adobe.cjs ae start "$P"
node scripts/adobe.cjs ae frame "$P" Wallpaper_Master 0,0.5,1
# 有镜头特效时再执行已审阅的自写 JSX
node scripts/adobe.cjs ae jsx "$P" 90_Work/scripts/shot.jsx
node scripts/adobe.cjs ae render "$P" "高品质"
```

- `start` 只在已启动的空白、未修改、无排队项目时使用。自动载入资产、弯曲贴图、可选三层循环雨与立体声。创建 `03_AfterEffects/Scene.aep`。已有工程改为 inspect、定向 JSX 和抽帧。使用实际返回的合成 ID 或唯一名称，不复用旧合成编号。
- `ae_do` 的调用形态为 `{operation:"eval.run",args:{code:jsx},timeoutMs:800000}`。用服务的撤销组能力，按 `ADBE Effect Parade` 等 matchName 访问属性。新增效果后重新取引用。`ae_render_frame` 用 `{compNameOrId:实际ID,times:[秒数],outPath:绝对PNG路径}`。抽帧时间在 [0,T)。
- 保存工程、确认队列空和模板存在后再渲染。`render` 使用指定的本机 QuickTime 模板，默认中文“高品质”，输出 `05_Master/Master.mov`。以 ffprobe 核对实际编码、尺寸、时间和音轨。超长渲染用本机 aerender 或原生渲染队列。超时先查队列与输出是否在增长，避免重复开工。
- 遇到 NO_INSTANCE 先核对 AE 已普通启动且已进入工作区。`-m` 多实例须按本机 MCP 配置驻留代理。若 DIALOG_OPEN，给 `ae_do` 传 `{"operation":"instance.dialogs","args":{}}` 读取弹窗。仅处理确认无风险的提示，不盲点恢复、重置首选项或丢弃更改。不要强杀进程。
- **Adobe 缓存盘与系统盘保护**：AE 磁盘缓存（默认位于临时目录且上限 20 GB+）、Adobe 公共媒体缓存与 Photoshop 暂存盘在 4K 动效预览时极易瞬间占满系统盘。正式长周期渲染前建议确认用户已将 AE 磁盘缓存、媒体缓存及 PS 暂存盘设到空间充裕的高速盘；修改 Adobe 配置文件或目录联接前必须先确认对应 Adobe 进程已保存并完全退出。

### 自定义工程名与帧率

`adobe.cjs ps export` 当前只接受 `Artwork.psd` 或 `Split.psd`，`ae render` 模板核对 `Scene.aep`。已有自命名工程时，先 inspect，再审阅并按实际路径写专用 JSX，保留文件名、未保存状态、队列和输出存在性检查。不能简单把清单改回模板文件名。使用 `ae jsx` 时 `WP.module` 是脚本路径参数，输出模板应另行选择本机已存在的模板。

## 可选 Live2D 与 PSD2Live

长发、衣摆、手腕等可直接用分层 AE 或网页网格。已有模型、需要参数联动或用户明确指定时再使用 Live2D。推荐使用开源工具 **PSD2Live**（<https://github.com/tsunehimatoi/psd2live>，官方示例见 <https://github.com/tsunehimatoi/psd2live-examples>），操作本次项目的独立副本，不要打开其他角色的默认工程。

从 PSD2Live 标题栏右上角齿轮 → **设置 → MCP** 开启本地服务（默认 Streamable HTTP 端点 `http://127.0.0.1:23871/mcp`），可直接复制对应宿主配置；仅支持 Stdio 的宿主可使用 PSD2Live 仓库/发行包自带的 `tools/mcp_proxy.py`（自动读取 `~/.psd2live/mcp-runtime.json`，或通过 `PSD2LIVE_MCP_ENDPOINT` 与 `PSD2LIVE_MCP_TOKEN` 指定）。接入后先用 `workspace_overview` 查看实例与活动模型，保存模型副本，按当前接口用 `motion_put` 等写入实际动作，回读并保留曲线与渲染帧。结构/几何修改前先用 `workspace_preview_edits` 预检几何，确认安全后 `workspace_apply_edits`，用 `view_render_model`、`view_render_poses` 检查极值。导出透明序列合入 AE，或为网页单独接入有授权的模型运行时。这里的静态 PNG 模板不会解析模型、自动拟合角色或部署到 VTube Studio。

## 可选配乐与多轨音画工作台

需要生成原创循环纯音乐，或对已有动态壁纸视频的原音轨进行多段切块、删减、混入新配乐并双模式导出时，见 [音乐与多轨工作台](music.md)。工作台源码位于包内 `assets/music-studio/`，使用本机原生 FFmpeg 零重编码封装视频（`-c:v copy`）并支持一键导出 Wallpaper Engine 独立网页包。
