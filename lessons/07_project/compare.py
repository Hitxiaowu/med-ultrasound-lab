"""Compare two feature sets on the same five held-out folds."""
import argparse
import base64
import csv
from html import escape
import importlib
import io
import os
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from sklearn.model_selection import StratifiedKFold

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
lesson = importlib.import_module("lessons.01_texture_svm.demo")


def windows_path(path):
    """Allow the report and its parent directories to exceed legacy Win32 limits."""
    if os.name != "nt":
        return path
    name = os.path.abspath(path)
    if name.startswith("\\\\?\\"):
        return Path(name)
    if name.startswith("\\\\"):
        return Path("\\\\?\\UNC\\" + name[2:])
    return Path("\\\\?\\" + name)


def load_rois(data):
    images, labels, names, duplicates = [], [], [], []
    seen = {}
    for label in (0, 1):
        folder = data / "图像处理" / f"S{label}"
        paths = sorted(folder.glob("*.png"))
        if len(paths) != 100:
            raise ValueError(f"{folder} 应有 100 张 PNG，找到 {len(paths)} 张。请检查完整包和 --data。"
                             "源码包请去掉 --data data，保留其余参数运行合成实验。")
        for path in paths:
            with Image.open(path) as image:
                if image.size != (64, 64):
                    raise ValueError(f"{path.name} 应为 64 × 64 像素。")
                pixels = np.asarray(image.convert("L"))
            key = pixels.tobytes()
            if key in seen:
                first = seen[key]
                if labels[first] != label:
                    raise ValueError(f"{names[first]} 和 {path.name} 像素相同、标签冲突，请复核来源。")
                duplicates.append((names[first], path.name))
                continue
            seen[key] = len(names)
            names.append(path.name)
            images.append(pixels)
            labels.append(label)
    return np.asarray(images) / 255, np.asarray(labels), names, duplicates


def evaluate(images, labels, seed):
    if min(np.bincount(labels, minlength=2)) < 5:
        raise ValueError("去重后每组至少需要 5 张图，才能分成五折。")
    features = lesson.feature_sets(images)
    folds = np.zeros(len(labels), dtype=int)
    predictions = np.empty((2, len(labels)), dtype=int)
    splitter = StratifiedKFold(n_splits=5, shuffle=True, random_state=seed)
    for fold, (train, test) in enumerate(splitter.split(images, labels), 1):
        folds[test] = fold
        for index, values in enumerate(features):
            model = lesson.classifier()
            model.fit(values[train], labels[train])
            predictions[index, test] = model.predict(values[test])
    return folds, predictions


def thumbnail(array):
    stream = io.BytesIO()
    Image.fromarray(np.rint(array * 255).astype("uint8")).save(stream, format="PNG")
    return "data:image/png;base64," + base64.b64encode(stream.getvalue()).decode("ascii")


def write_report(out, images, labels, names, duplicates, folds, predictions, seed, real):
    classes = ("S0", "S1") if real else ("细颗粒", "粗颗粒")
    source = "随包 ROI · 按来源目录分类" if real else "合成纹理 · 数据种子 42"
    boundary = ("S0 和 S1 是资料目录标签。缺少患者与序列编号，同一患者的不同图可能跨折。"
                "这些分数仅描述本批图像的目录标签预测，无法据此判断新患者的诊断表现。" if real else
                "类别来自生成程序。这里测的是模型对两种合成颗粒的区分能力。")
    before, after = predictions
    right_a, right_b = before == labels, after == labels
    total = len(labels)
    summary = []
    for title, correct in (("仅灰度统计", right_a), ("灰度统计 + 纹理", right_b)):
        summary.append(f'<div><b>{title}</b><strong>{correct.mean():.1%}</strong>'
                       f'<progress max="{total}" value="{correct.sum()}"></progress>'
                       f'<p>答对 {correct.sum()} / {total} 张</p></div>')
    cases = []
    for title, mask in (("由错变对", ~right_a & right_b), ("由对变错", right_a & ~right_b),
                        ("两次都错", ~right_a & ~right_b), ("两次都对", right_a & right_b)):
        indices = np.flatnonzero(mask)
        example = ""
        if len(indices):
            i = indices[0]
            example = (f'<img src="{thumbnail(images[i])}" alt="{title}样本">'
                       f'<p>{escape(names[i])} · 第 {folds[i]} 折<br>参考标签 {classes[labels[i]]}<br>'
                       f'灰度预测 {classes[before[i]]} → 加入纹理后 {classes[after[i]]}</p>')
        cases.append(f"<div><b>{title} · {len(indices)} 张</b>{example}</div>")
    audit = "、".join(f"保留 {escape(a)}，排除 {escape(b)}" for a, b in duplicates)
    if not audit:
        audit = "灰度像素逐张核对，未发现完全相同的图像。" if real else "每张图由程序独立生成。"
    with (out / "predictions.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(("image", "fold", "reference", "gray", "gray_glcm"))
        for name, fold, y, a, b in zip(names, folds, labels, before, after):
            writer.writerow((name, fold, classes[y], classes[a], classes[b]))
    template = Path(__file__).with_name("report.html").read_text("utf-8")
    page = template.format(source=source, seed=seed, count=total + len(duplicates), total=total,
                           audit=audit, summary="".join(summary), cases="".join(cases),
                           delta=(right_b.mean() - right_a.mean()) * 100, boundary=boundary)
    (out / "report.html").write_text(page, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, help="完整教学包的 data 文件夹")
    parser.add_argument("--seed", type=int, default=42, help="只改变五折划分")
    args = parser.parse_args()
    real = args.data is not None
    out = ROOT / "outputs" / "project" / f"{'real' if real else 'synthetic'}-{args.seed}"
    try:
        if real:
            images, labels, names, duplicates = load_rois(windows_path(args.data))
        else:
            images, labels = lesson.make_dataset(42)
            names = [f"synthetic-{i:03d}" for i in range(len(images))]
            duplicates = []
        folds, predictions = evaluate(images, labels, args.seed)
        target = windows_path(out)
        target.mkdir(parents=True, exist_ok=True)
        write_report(target, images, labels, names, duplicates, folds, predictions, args.seed, real)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f"{len(labels)} images | gray / gray + GLCM: {(predictions == labels).sum(axis=1)}")
    print(out / "report.html")


if __name__ == "__main__":
    main()
