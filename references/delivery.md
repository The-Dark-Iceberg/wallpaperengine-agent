# 构建、下载与验收

## 60 帧与重复帧复核

高帧率任务或怀疑补帧、卡顿时，加 `--frame-hashes` 对指定成片的第一条视频流额外逐帧解码。以下以 12 秒原画竖幅无声片为例，命令中的文件位置和预期规格换成实测目标。`verify` 读取工程清单中的时长，外部下载物先复制到项目内未占用的新路径。若验证合流后多周期视频，需使用匹配总时长的核验副本或独立 ffprobe 检查。

```powershell
node scripts/flow.cjs verify "$P" "04_Preview/selected.mp4" --size 2496x3328 --fps 60 --audio off --frame-hashes
```

`qa.json` 中 `decodedFrames.unique` 为不同画面数，`repeatedAfterPrevious` 列出与上一帧完全相同的零基帧号，`sameFirstAndLast` 表示末帧是否和首帧相同。停顿、静帧或故意保持的动作可有重复，脚本给出提示。全帧哈希不同也可能只有雪花、压缩噪点在变，因此还要关天气逐帧看前蹄、发梢和眼睑，并检查动作源的帧率。`seam` 是缩略画面差值，须结合跨环运动方向、速度与真实播放判断。

自定义双通道工程先读[分层交互网页](interactive.md)。下文的版本号、四文件 ZIP 和 `browser.cjs` 均针对通用模板。

## 构建并找到入口

```powershell
node scripts/flow.cjs check "$P"
node scripts/flow.cjs build "$P"
```

每次构建选择未占用的新版本。下文以 `v001` 为例，按命令实际输出替换。失败时定位报错，未完成文件不得作为交付版。`check` 会检查原图哈希、素材和路径、循环参数、音频与控件，提示放大、裁边、可疑底板等。逐条处置警告，蒙版质量和构图由 Agent 复核。

| 交付路径 | 用途 |
|---|---|
| `04_Preview/v001.html` | 可独立移动、离线调整和本地下载。可发给用户先看 |
| `06_WallpaperEngine/v001/index.html` | 无操作面板的壁纸运行入口。使用 Wallpaper Engine 网页项目方式加载 |
| `06_WallpaperEngine/v001/preview.html` | 同版本操作面板，供调节和导出 |
| `06_WallpaperEngine/v001/project.json`、`poster.jpg` | 项目参数与封面 |
| `04_Preview/v001.zip` | 上述四个文件，解压后保留同一目录。与技能分发包区分 |
| `90_Work/v001.json` | 内部版本清单，含原配置与依赖文件哈希。另有 `90_Work/v001_scripts/` 保存该版动作和特效脚本，素材文件须独立保留 |

**预览与导出。** 用支持 WebGL 2 的桌面 Chrome 或 Edge 打开单文件。H 隐藏面板。调整滑杆、帧率和鼠标视角，再点「导出下载」。进入面板时冻结参数和视角，拖动时间条选择起点，聚焦滑块后用方向键逐帧微调。视频从所选时刻绕回一整轮，PNG 保存当前帧。导出在目标分辨率重绘，不受预览窗口大小限制。刷新页面恢复默认值。如要永久更改默认值，修改项目清单后重建。

4K UHD 通常指 3840 × 2160。3840 × 2176 的原图转成 16∶9 时上下各裁 8 像素，保留原画幅选项可避免裁边。低分辨率源图即使输出到 4K 画布也要告知细节上限。浏览器预览帧率受设备影响。WebCodecs 按时间逐帧编码 H.264，音轨可选 AAC。音量为 0 或取消勾选时无音轨。若硬件不支持编码，测试软件编码或改用 AE 母版转码，并说明实际通过的组合。

## 自动检查

本机有 playwright-core 时可用下面的命令。若不在 Node 模块搜索路径，把 `WALL_PLAYWRIGHT` 设为模块目录。浏览器脚本会执行该项目的网页代码，只用于已审阅的工程。

```powershell
# 先跑单帧，再按需要导出整段。起点必须小于循环时长
node scripts/browser.cjs "$P" v001 --size 3840x2160 --fps 30 --at 0
node scripts/browser.cjs "$P" v001 --size 3840x2160 --fps 60 --at 2.4 --movie
```

- `--settings 90_Work/params.json` 可模拟调节后下载。参数文件例如 `{"wind":110,"character":90,"brightness":95,"parallax":true}`，只写本版实际显示的键。`--silent` 强制关闭音轨。
- 脚本离线加载运行页，模拟宿主回调，关闭天气并在运动滑杆上限拍两个视角。`90_Work/Checks` 下生成 `left.png`、`right.png`、仅底层的 `plate.png`、`settings.png`、指定尺寸的 `still.png` 和 `browser.json`。左右图是固定周期样点，仍需查看实际运动极值和接触层。没有 Playwright 时用本地浏览器做同样检查。
- `--movie` 会点击下载，输出 `04_Preview/v001-时间戳-帧率fps.mp4` 并自动按该版清单执行 `verify`。用户手动导出或外部制作的文件，先放在项目内，用实际路径检查。无声时将 `on` 改为 `off`。

```powershell
node scripts/flow.cjs verify "$P" "04_Preview/selected.mp4" --revision v001 --size 3840x2160 --fps 60 --audio on
# 有 AE 母版时，按母版帧率转预览并自动核验
node scripts/flow.cjs encode "$P" "05_Master/Master.mov" --size 1920x1080 --out "04_Preview/AE_v001.mp4"
```

`encode` 默认用清单帧率。母版帧数或时长不符会停止。要切换帧率，从动作源重新渲染。清单有音轨时用该 WAV 并应用音量，否则保留母版音轨。`--silent` 可禁用声音。脚本不覆盖既有输出。

## 放行标准

1. 实际解码尺寸、平均帧率、总帧数、逐帧时间戳、时长和音轨均符合要求。`90_Work/Checks` 下检查 `qa.json` 与 `frames.png`。`seam` 为首尾缩略灰度帧的平均绝对差，`median` 和 `max` 是段内相邻帧的差值统计。首尾差异异常时复看跨环片段。静止画面也可能有极小差值。若通过音画工作台合成带配乐的循环 MP4，须额外用 `ffprobe` 核验视频总时长为原单周期的严格整数倍、总帧数精确等于 `N × 原帧数` 且音视频流等长。
2. 检查整轮、局部慢放、两次连续循环和声音接缝。用同一参数的静帧对照视频首帧，检查视角、层级、亮度、音画同步和面板残留。静音、重置、取消、再下载以及要求的帧率都需按交付范围实测。通过音画工作台导出的 Wallpaper Engine 离线包须核对 `index.html`、`project.json`、`preview.jpg`、无声 `video.mp4` 与独立循环 `audio.*` 均完整可读。录下实际测过的组合。
3. 对照[美术检查](art.md)执行空景、遮挡和极值检查。AE 与网页分别抽同一时间点。网页调参不会同步修改 AE 工程。不能把网页浏览器自测描述成 Wallpaper Engine 客户端实测。
4. 移到干净目录或离线打开一遍，确认启动不依赖工程盘符。分享前检查标题、封面、素材授权、项目自写代码和个人路径。成品网页会包含可取出的图层数据。若需保护源图层，只分享已获准的视频或图片。
