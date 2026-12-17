"""Read-only checks for PS exports and optional source-space crop/field data."""
import argparse
import json
from pathlib import Path
import sys

try:
    from PIL import Image, ImageChops
except ImportError:
    sys.exit("缺少 Pillow，请在所选 Python 环境中安装 Pillow。")


def require(test, message):
    if not test:
        raise ValueError(message)


def local(root, name):
    require(isinstance(name, str) and name and not Path(name).is_absolute(),
            "需要项目内相对路径")
    target = (root / name).resolve(strict=True)
    require(root in target.parents and target.is_file(), "路径越界或不是文件")
    return target


def read_bitmap(root, name):
    with Image.open(local(root, name)) as im:
        return im.convert("RGBA")


def encloses(outer, inner, pad=0):
    a, b, c, d = outer
    return (a - pad <= inner[0] and b - pad <= inner[1]
            and c + pad >= inner[2] and d + pad >= inner[3])


def same_visible(im, cut):
    # Ignore RGB payload under fully transparent pixels, but check every visible pixel.
    diff = ImageChops.difference(im, cut)
    if diff.getchannel("A").getbbox():
        return False
    mask = im.getchannel("A").point([0] + [255] * 255)
    return not Image.composite(diff.convert("RGB"), Image.new("RGB", cut.size), mask).getbbox()


def check_layer(root, layer, row):
    source = read_bitmap(root, layer["file"])
    box = source.getchannel("A").getbbox()
    require(box, "图层完全透明")
    x, y = layer.get("x", 0), layer.get("y", 0)
    require(all(isinstance(v, (int, float)) for v in (x, y)), "x、y 应为数值")
    bounds = [box[0]+x, box[1]+y, box[2]+x, box[3]+y]
    row["bounds"] = bounds
    row["size"] = list(source.size)
    expected_size = source.size
    if "crop" in layer:
        crop = layer["crop"]
        a, b, w, h = [crop[k] for k in ("left", "top", "width", "height")]
        require(all(type(v) is int for v in (a, b, w, h)) and w > 0 and h > 0,
                "裁片位置和尺寸应为整数，尺寸须为正")
        require(encloses((a, b, a+w, b+h), bounds), "裁片未包含全部可见像素，检查串层或裁片过期")
        require(float(a-x).is_integer() and float(b-y).is_integer(), "无损裁片比对需要整数像素偏移")
        left, top = int(a-x), int(b-y)
        expected_size = (w, h)
        cut = read_bitmap(root, crop["file"])
        require(cut.size == expected_size, "裁片宽高与清单不符")
        require(same_visible(source.crop((left, top, left+w, top+h)), cut),
                "裁片可见像素与原层不符，检查版本、位置或额外处理")
        row["crop"] = [a, b, w, h]
    if "field" in layer:
        with Image.open(local(root, layer["field"])) as field:
            require(field.size == expected_size, "位移图与采样图尺寸不符")
            field.load()
            row["field"] = list(field.size)


def audit(root, prior, margin):
    plan = json.loads(local(root, "wallpaper.json").read_text(encoding="utf-8-sig"))
    layers = plan["layers"]
    require(isinstance(layers, list) and layers, "清单中没有分层")
    report = {"canvas": [plan["width"], plan["height"]], "layers": {}, "errors": [], "review": []}
    if prior is not None:
        require(prior["canvas"] == report["canvas"], "参考报告画幅不一致")
        require(not prior["errors"], "请使用无错误且已目视确认的参考报告")
    previous = prior["layers"] if prior is not None else {}
    for layer in layers:
        key = layer["id"]
        require(isinstance(key, str) and key and key not in report["layers"], "图层 ID 为空或重复")
        row = report["layers"][key] = {}
        try:
            check_layer(root, layer, row)
            if prior is not None:
                if key not in previous:
                    report["review"].append(f"{key} 新增图层")
                elif not encloses(previous[key]["bounds"], row["bounds"], margin):
                    report["review"].append(f"{key} 可见像素越出参考范围，检查是否误带其他图层")
        except (ValueError, KeyError, TypeError, OSError, Image.DecompressionBombError) as exc:
            report["errors"].append(f"{key} {exc}")
    for key in sorted(set(previous) - set(report["layers"])):
        report["review"].append(f"{key} 参考图层已移除")
    return report


def main():
    parser = argparse.ArgumentParser(description="核对分层可见边界、无损裁片和同尺寸位移图。默认只输出 JSON。")
    parser.add_argument("project", type=Path)
    parser.add_argument("--baseline", type=Path, help="上次人工认可的检查报告")
    parser.add_argument("--margin", type=int, default=0, help="参考边界可外扩的像素数")
    parser.add_argument("--out", type=Path, help="写入新报告，不覆盖旧文件")
    args = parser.parse_args()
    try:
        require(args.margin >= 0, "margin 不可为负")
        previous = json.loads(args.baseline.read_text(encoding="utf-8-sig")) if args.baseline else None
        data = audit(args.project.resolve(strict=True), previous, args.margin)
        text = json.dumps(data, ensure_ascii=False, indent=2)
        if args.out:
            with args.out.open("x", encoding="utf-8") as out:
                out.write(text + "\n")
        print(text)
        return 1 if data["errors"] else 0
    except (ValueError, KeyError, TypeError, OSError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
