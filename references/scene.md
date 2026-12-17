# wallpaper.json 与运动接口

由 Agent 修改建项生成的清单。使用 UTF-8、项目内相对路径和正斜线。保留 `version`、`source`、`sha256`、`width`、`height`。图层顺序为从远到近，显示 ID 与 PS 顶层名称完全一致，使用英文字母开头，可带数字、下划线和短横线。输入图片须先统一方向和色彩空间。推荐 sRGB，透明素材保留直通 Alpha，网页上传纹理时执行预乘。

## 拆件示例

下面是示意图的 `layers` 字段，坐标是假设值。执行 Agent 需实际查看当前图像、取点并自产蒙版，不能直接套用。示例里身体使用灰度文件，前发使用含内孔的贝塞尔路径，两者可择一使用。

```json
{
  "layers": [
    {"id":"Plate","file":"02_Artwork/v001/Plate.png"},
    {"id":"Body","file":"02_Artwork/v001/Body.png","mask":"90_Work/body.png","depth":5},
    {
      "id":"Lock","file":"02_Artwork/v001/Lock.png","depth":5,
      "outlines":[
        [[210,82],[244,90,235,84,274,124],[321,230],[245,191,267,202,226,165]],
        [[246,132],[258,145],[250,146]]
      ],
      "feather":0.4,"pivot":[224,91],"tip":[315,225],
      "motion":{"control":"character","cycles":5,"phase":0.4,"wind":true,"angle":2.5,"bendX":12,"bendY":-3}
    }
  ]
}
```

1. 修改清单后用 `ps split`。第一层必须是 Plate。其余每个待拆件用 `mask` 或 `outlines`。灰度 PNG 为全画布、不透明、8 位，以首通道白色表示保留，黑色表示隐藏。路径首环是闭合外轮廓，其余环扣除，每环至少三个点。直线点写 `[x,y]`，曲线点写 `[x,y,左柄X,左柄Y,右柄X,右柄Y]`，均为绝对像素。`feather` 为额外羽化像素，边缘已经做过透明度时通常省略。
2. 拆件成功后在清单顶层设置 `"psd":"Split.psd"`。不经自动拆件时默认读取 `Artwork.psd`。按[美术检查](art.md)补绘并保存工作稿，执行 `ps export`，再用 `flow.cjs check`。实际 PNG 尚未落盘时检查会失败。
3. 全画布 PNG 的 `x,y` 均为零。单独手工裁片时填裁片左上角在源图中的坐标。宽高由脚本读图。`pivot`、`tip` 用原画布坐标，不能直接抄裁片内部坐标。`opacity` 为 0 到 1，`add:true` 用加法混合。`depth` 是指针视差最大位移像素，默认 0。贴合件保持同深度，最底层覆盖整幅画布。仅网页支持鼠标视差。

## 动作和控件

- `motion` 的 `cycles` 是整个循环里的正整数次数，`phase` 是弧度。`x,y` 为平移幅度像素，`angle` 为旋转度数，`bendX,bendY` 是沿锚点到末端逐渐生效的弯曲幅度像素。有弯曲时提供不同的 `pivot` 和 `tip`。锁根时谨慎添加平移。
- `control` 引用 `controls` 中的百分比滑块。`wind:true` 额外乘风力，避免与 `control:"wind"` 重复相乘。默认有 `wind`、`character`、`brightness` 及布尔类型的 `parallax`。`--rain` 增加 `rain`。不适用的内置控件在打包时隐藏。自定义控件用小写英文字母开头，后接小写字母、数字、下划线。滑块用整数。
- 单独调手臂时在 `controls` 中添加 `"arm":{"type":"slider","text":"手臂幅度","min":0,"max":140,"value":100}`，选中相应图层令 `motion.control` 等于 `arm`。如需总开关，在项目 `90_Work/scripts/rig.js` 的 gain 计算后增加 `if(m.control==="arm")gain*=settings.character/100;`。自定义代码独占风力或人物开关时可在清单顶层写 `customWind:true` 或 `customCharacter:true` 以保留控件。
- `wpPose(layer,t,d,settings)` 返回 `[dx,dy,旋转角,bendX,bendY]`。使用 ES3 语法，t 和 d 为秒。网页逐帧计算，AE 建项时在约 15 至 25 次每秒的采样率下烘焙位置、旋转及位移贴图强度。快速手势改为每帧采样。两端都只把 ID、几何和上列标准动作字段视为公共约定。父子联动需按 ID 手工编写，不能假定模板有自动骨架。
- `90_Work/scripts/effects.js` 的 `effects(g,t,d,W,H,options,poses)` 接收 Canvas 2D 上下文、当前秒、周期秒、原图宽高、设置和每个 ID 的姿态。已变换到原图坐标。此层画在所有 PNG 上方。需要背后雨、遮挡或碰撞时按图追加遮罩或分渲染通道。AE 通过三张循环雨图和 Offset 制作，浏览器按种子绘制粒子。两端雨滴位置和弯曲算法有差异。AE 专属效果不会直接进入网页，需要另行实现或按用户要求交付视频。

## 接手扩展清单

若已有 `crop`、`field`、`rig` 或 `animation.project`，先查项目自带的构建脚本。阿尔卑斯案例用 `crop.file` 对应 AE 裁片，`field` 对应局部位移图，`rig` 记录自定义关节或柔性参数。通用模板只理解本节约定的字段。用[分层检查](tools.md#分层检查)核对裁片，用[交互网页流程](interactive.md)确定需要重建的下游资源。

## 尺寸和声音

`seconds` 使用正整数，`fps` 可取 24、25、30、50、60。`sizes` 例如 `[[3840,2160],[3840,2176]]`，第一项为默认画幅，宽高均取偶数。默认横屏 UHD，竖屏则交换宽高。默认适配会居中裁切，检查超宽、方图和竖屏。`poster` 可指向自选封面，不填时取原图缩略图。

音频可选。使用自制或获准使用的无缝素材，设 `"audio":"02_Artwork/loop.wav"`，并在 `controls` 中加入 `"volume":{"type":"slider","text":"音量","min":0,"max":100,"value":35}`。输入为 48 kHz 双声道 PCM16 WAV，样本数每声道等于 `48000 × seconds`。先拼交叉淡化和调整循环点，再按整周期取样。不要随意截断歌曲。确认网页静音、启音、恢复播放与输出音轨均符合设置。
