"""Run the course exercises on the accompanying original image collection."""
import argparse
import csv
import importlib
from pathlib import Path
import subprocess
import sys

import matplotlib
import numpy as np
from PIL import Image

matplotlib.use("Agg")
from matplotlib import pyplot as plt

ROOT = Path(__file__).absolute().parents[1]
SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"}
sys.path.insert(0, str(ROOT))


def find_images(folder):
    if not folder.is_dir():
        raise ValueError(f"未找到图像目录 {folder}，请确认已完整解压，并检查 --data 指向的位置。")
    images = sorted(p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in SUFFIXES)
    if not images:
        raise ValueError(f"在 {folder} 中未读到图片。若能看到图片，请换到较短的解压路径后重试。")
    return images


def pixels(path):
    with Image.open(path) as im:
        return np.array(im.convert("L"))


def evenly_spaced(paths, count):
    positions = np.linspace(0, len(paths) - 1, min(count, len(paths)), dtype=int)
    return [paths[index] for index in positions]


def contact_sheet(rows, target, source):
    records = []
    fig, axes = plt.subplots(len(rows), 4, figsize=(11, 2.7 * len(rows)), squeeze=False,
                             layout="constrained")
    for (title, paths), row in zip(rows, axes):
        for ax in row:
            ax.set_axis_off()
        for number, (ax, image) in enumerate(zip(row, evenly_spaced(paths, 4)), 1):
            array = pixels(image)
            records.append((title, number, image.relative_to(source).as_posix(), *array.shape[::-1]))
            ax.imshow(array, cmap="gray", vmin=0, vmax=255)
            ax.set_title(f"{title} / {number:02d}")
    fig.savefig(target, dpi=130)
    plt.close(fig)
    with target.with_name("samples.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(("row", "column", "path_relative_to_data", "width", "height"))
        writer.writerows(records)


def paired_views(data, out):
    rows = []
    for title, bmp_dir, png_dir in (("Cross", "cross", "cross"),
                                    ("Longitudinal", "longitudinal", "longi")):
        bmps = {p.stem: p for p in (data / bmp_dir).glob("*.bmp")}
        pngs = {p.stem: p for p in (data / png_dir).glob("*.png")}
        common = sorted(bmps.keys() & pngs.keys())
        if not common:
            raise ValueError(f"{title}: 找不到同名 BMP 和 PNG，请核对完整包的数据目录。")
        print(f"{title}: {len(common)} matched filenames")
        rows.extend([(title + " BMP", [bmps[k] for k in common]),
                     (title + " PNG", [pngs[k] for k in common])])
    contact_sheet(rows, out / "pairs.png", data.parent)


def texture(data, out):
    glcm = importlib.import_module("lessons.01_texture_svm.demo").glcm_features
    rows = []
    for label in ("S0", "S1"):
        for path in find_images(data / label):
            image = pixels(path).astype(float) / 255
            contrast_h, _, contrast_v, _ = glcm(image)
            rows.append((label, path.name, image.mean(), contrast_h, contrast_v))
    with (out / "features.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["source_label", "file", "mean_gray", "horizontal_contrast", "vertical_contrast"])
        writer.writerows(rows)
    fig, axes = plt.subplots(1, 2, figsize=(8, 3.8), layout="constrained")
    for ax, index, caption in zip(axes, (2, 3), ("Mean gray", "Horizontal GLCM contrast")):
        ax.boxplot([[row[index] for row in rows if row[0] == label] for label in ("S0", "S1")])
        ax.set_xticks([1, 2], ["S0", "S1"])
        ax.set_title(caption)
    fig.savefig(out / "feature-distributions.png", dpi=140)
    plt.close(fig)
    print(f"Extracted features from {len(rows)} real ROIs.")


def segmentation(data, out, index):
    import torch

    lesson = importlib.import_module("lessons.04_unet.train")
    source = data / "longi" / "longi"
    images = find_images(source / "image")
    if not 1 <= index <= len(images):
        raise ValueError(f"Use --sample from 1 to {len(images)}")
    path = images[index - 1]
    annotation = source / "json" / f"{path.stem}.json"
    array = pixels(path)
    mask = np.asarray(lesson.read_mask(annotation, array.shape[::-1], "longi")) > 0
    fig = plt.figure(figsize=(8, 3.8), layout="constrained")
    for ax, with_mask in zip(fig.subplots(1, 2), (False, True)):
        ax.imshow(array, cmap="gray", vmin=0, vmax=255)
        if with_mask:
            ax.contour(mask, levels=[0.5], colors=["#ffb32c"], linewidths=1.3)
        ax.set_title("Original + Labelme" if with_mask else "Original")
        ax.set_axis_off()
    fig.savefig(out / "annotation.png", dpi=125)
    plt.close(fig)

    # Train and score on the same case solely to check whether the pipeline can fit.
    torch.manual_seed(42)
    torch.set_num_threads(2)
    image, label, _ = lesson.Pairs([(path, annotation, path.stem)], "longi")[0]
    image, label = image[None], label[None]
    model = lesson.SmallUNet()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.003)
    loss_fn = torch.nn.BCEWithLogitsLoss()
    for _ in range(160):
        optimizer.zero_grad()
        scores = model(image)
        probabilities = scores.sigmoid()
        soft = (2 * (probabilities * label).sum() + 1) / (probabilities.sum() + label.sum() + 1)
        loss = loss_fn(scores, label) + 1 - soft
        loss.backward()
        optimizer.step()
    with torch.no_grad():
        pred = model(image)[0, 0].numpy() >= 0
    reference = label[0, 0].numpy().astype(bool)
    dice, iou = lesson.overlap(pred, reference)
    lesson.review(image[0, 0].numpy(), reference, pred, dice, iou, out / "same-case-fit.png",
                  caption="Same-case fit (training example)")
    print(f"{path.name}: Dice={dice:.3f}, IoU={iou:.3f} on this training example.")


def detection(data, out):
    lesson = ROOT / "lessons" / "05_detection" / "detect.py"
    folder = data / "cross" / "cross"
    args = [sys.executable, str(lesson), "--images", str(folder / "val"),
            "--labels", str(folder / "val_label"), "--label", "CCA", "--output", str(out)]
    subprocess.run([*args, "--preview-only"], check=True)
    subprocess.run(args, check=True)


# Match the fallback to the lesson the reader actually selected.
SYNTHETIC = {
    "look": "01_roi/inspect_roi.py",
    "pairs": "01_roi/inspect_roi.py",
    "texture": "01_texture_svm/demo.py",
    "views": "03_view_cnn/train.py",
    "segmentation": "04_unet/train.py",
    "detection": "05_detection/detect.py",
    "video": "06_video/benchmark.py",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("task", choices=tuple(SYNTHETIC))
    parser.add_argument("--data", type=Path, help="Directory containing 图像处理 and Cross-section")
    parser.add_argument("--sample", type=int, default=1, help="1-based image index for segmentation")
    args = parser.parse_args()
    source = args.data
    if source is None:
        source = ROOT / "data" if (ROOT / "data" / "图像处理").is_dir() else ROOT.parent
    data = source / "图像处理"
    out = ROOT / "outputs" / "real" / args.task
    try:
        if not data.is_dir() or (args.task == "look" and not (source / "Cross-section").is_dir()):
            raise ValueError("请完整解压含 data 的教学包，或用 --data 指向原始资料的上级目录。"
                             f"源码包请按本章「零基础实验」准备依赖，再运行以下命令。\n"
                             f'& "{sys.executable}" lessons/{SYNTHETIC[args.task]}')
        out.mkdir(parents=True, exist_ok=True)
        if args.task == "look":
            contact_sheet([("Cross-section collection", find_images(source / "Cross-section")),
                           ("Thyroid ROI - S0", find_images(data / "S0")),
                           ("Thyroid ROI - S1", find_images(data / "S1"))], out / "gallery.png", source)
        elif args.task == "pairs":
            paired_views(data, out)
        elif args.task == "texture":
            texture(data, out)
        elif args.task == "views":
            val = data / "all" / "val"
            contact_sheet([(label, find_images(val / label)) for label in ("cross", "longi")],
                          out / "views.png", source)
        elif args.task == "segmentation":
            segmentation(data, out, args.sample)
        elif args.task == "detection":
            detection(data, out)
        else:
            subprocess.run([sys.executable, str(ROOT / "lessons" / "06_video" / "benchmark.py"),
                            "--video", str(data / "cross" / "cross" / "results" / "video_detection.avi"),
                            "--output", str(out)], check=True)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(2, f"{error}\n")
    print(f"Review files in {out}")


if __name__ == "__main__":
    main()
