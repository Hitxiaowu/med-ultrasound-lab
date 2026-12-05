"""Inspect KITTI-style boxes and evaluate a dark-region detector on CPU."""
import argparse
import csv
from pathlib import Path

import matplotlib
import numpy as np
from PIL import Image
from scipy import ndimage

matplotlib.use("Agg")
from matplotlib import pyplot as plt
from matplotlib.patches import Rectangle


def examples(seed):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[:112, :144]
    for index in range(24):
        image = 150 - yy * 0.26 + rng.normal(0, 12, yy.shape)
        boxes = []
        for obj in range(index % 3):
            cx, cy = rng.integers(28, 52) + 58 * obj, rng.integers(30, 82)
            rx, ry = rng.integers(8, 15), rng.integers(7, 13)
            inside = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
            image[inside] -= rng.uniform(22, 73)
            y, x = np.nonzero(inside)
            boxes.append((x.min(), y.min(), x.max() + 1, y.max() + 1))
        if index % 4 == 1:
            # A rectangular dark artifact is deliberately outside the target class.
            image[12:20, 64:76] -= 58
        yield f"case-{index:02d}", np.clip(image, 0, 255).astype("uint8"), boxes


def read_boxes(annotation, size, label):
    width, height = size
    boxes = []
    for number, line in enumerate(annotation.read_text(encoding="utf-8-sig").splitlines(), 1):
        if not line.strip():
            continue
        fields = line.split()
        if len(fields) < 8:
            raise ValueError(f"{annotation.name}, line {number}: expected at least 8 fields")
        if fields[0] != label:
            continue
        x1, y1, x2, y2 = map(float, fields[4:8])
        if not (0 <= x1 < x2 <= width and 0 <= y1 < y2 <= height):
            raise ValueError(f"{annotation.name}, line {number}: invalid or out-of-bounds box")
        boxes.append((x1, y1, x2, y2))
    return boxes


def local_examples(images, labels, label):
    paths = sorted(p for p in images.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"})
    if not paths:
        raise ValueError("Image directory contains no supported images.")
    if len({p.stem.casefold() for p in paths}) != len(paths):
        raise ValueError("Image stems must be unique for pairing with TXT annotations.")
    for path in paths:
        with Image.open(path) as im:
            if im.mode not in {"L", "RGB", "RGBA"} or getattr(im, "n_frames", 1) != 1:
                raise ValueError(f"{path.name}: expected a single 8-bit image")
            boxes = read_boxes(labels / (path.stem + ".txt"), im.size, label)
            yield path.name, np.asarray(im.convert("L")), boxes


def detect(image, contrast, min_area, *, spatial_scale=1.0):
    gray = image.astype("float32")
    response = ndimage.gaussian_filter(gray, 12 * spatial_scale) - ndimage.gaussian_filter(gray, 1.4 * spatial_scale)
    regions, _ = ndimage.label(response >= contrast)
    proposals = []
    for number, region in enumerate(ndimage.find_objects(regions), 1):
        ys, xs = region
        pixels = regions[region] == number
        if pixels.sum() >= min_area:
            score = float(response[region][pixels].mean())
            proposals.append((score, (xs.start, ys.start, xs.stop, ys.stop)))
    return sorted(proposals, key=lambda item: item[0], reverse=True)


def iou(a, b):
    width = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    height = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    common = width * height
    areas = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1])
    return common / (areas - common)


def match(boxes, predictions, threshold):
    remaining = set(range(len(boxes)))
    hits = []
    for _, box in predictions:
        candidates = [(iou(box, boxes[j]), j) for j in sorted(remaining)]
        best = max(candidates, key=lambda item: item[0], default=(0, None))
        if best[0] >= threshold:
            hits.append(best)
            remaining.remove(best[1])
        else:
            hits.append((best[0], None))
    return hits, sorted(remaining)


def draw(ax, image, boxes, title):
    h, w = image.shape
    ax.imshow(image, cmap="gray", vmin=0, vmax=255, extent=(0, w, h, 0))
    for (x1, y1, x2, y2), color in boxes:
        ax.add_patch(Rectangle((x1, y1), x2 - x1, y2 - y1, fill=False, edgecolor=color, lw=1.8))
    ax.set_title(title, fontsize=10)
    ax.set_axis_off()


def review(path, example, preview):
    name, image, boxes, predictions, hits, misses = example
    fig, axes = plt.subplots(1, 2, figsize=(8, 3.8), layout="constrained")
    fig.suptitle(name)
    reference = [(box, "#7ed6ff") for box in boxes]
    if preview:
        draw(axes[0], image, [], "Input")
        draw(axes[1], image, reference, "Reference boxes")
    else:
        extra = [(box, "#61db93" if hit[1] is not None else "#ff9a58")
                 for (_, box), hit in zip(predictions, hits)]
        extra.extend((boxes[j], "#7ed6ff") for j in misses)
        draw(axes[0], image, reference, "Reference")
        draw(axes[1], image, extra, "Matched (green) / Extra (orange) / Missed (blue)")
    fig.savefig(path, dpi=150)
    plt.close(fig)


def ratio(numerator, denominator):
    return f"{numerator / denominator:.3f}" if denominator else "N/A"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", type=Path)
    parser.add_argument("--labels", type=Path)
    parser.add_argument("--label", default="CCA")
    parser.add_argument("--contrast", type=float, default=20)
    parser.add_argument("--min-area", type=int, default=40)
    parser.add_argument("--iou", type=float, default=0.5)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--preview-only", action="store_true")
    parser.add_argument("--sample", help="Exact image name to show in the figure")
    parser.add_argument("--output", type=Path, default=Path("outputs/boxes"))
    args = parser.parse_args()
    if bool(args.images) != bool(args.labels):
        parser.error("Supply --images and --labels together.")
    if not (args.min_area > 0 and 0 < args.iou <= 1 and 0 < args.contrast <= 255 and args.seed >= 0):
        parser.error("Check contrast (0,255], min-area > 0, IoU (0,1] and seed >= 0.")
    data = local_examples(args.images, args.labels, args.label) if args.images else examples(args.seed)
    rows, details = [], []
    chosen, priority = None, None
    try:
        for name, image, boxes in data:
            predicted = [] if args.preview_only else detect(image, args.contrast, args.min_area)
            hits, misses = match(boxes, predicted, args.iou)
            tp = sum(j is not None for _, j in hits)
            fp, fn = len(predicted) - tp, len(misses)
            rows.append((name, len(boxes), tp, fp, fn))
            for (score, box), (overlap, j) in zip(predicted, hits):
                details.append((name, "TP" if j is not None else "FP", *box, score, overlap))
            for j in misses:
                details.append((name, "FN", *boxes[j], "", ""))
            rank = (len(boxes),) if args.preview_only else (sum(n > 0 for n in (tp, fp, fn)), fp + fn, tp)
            if (not args.sample or args.sample == name) and (chosen is None or rank > priority):
                chosen, priority = (name, image, boxes, predicted, hits, misses), rank
        if chosen is None:
            raise ValueError(f"No image matches --sample {args.sample!r}")
        args.output.mkdir(parents=True, exist_ok=True)
        if args.preview_only:
            review(args.output / "reference.png", chosen, True)
            print(f"Inspected {len(rows)} images; {sum(r[1] for r in rows)} selected reference boxes.")
            return
        review(args.output / "review.png", chosen, False)
        for filename, header, records in [
            ("counts.csv", ["image", "reference", "TP", "FP", "FN"], rows),
            ("boxes.csv", ["image", "status", "x1", "y1", "x2", "y2", "contrast_score", "best_available_iou"], details),
        ]:
            with (args.output / filename).open("w", encoding="utf-8-sig", newline="") as stream:
                writer = csv.writer(stream)
                writer.writerow(header)
                writer.writerows(records)
        tp, fp, fn = (sum(row[i] for row in rows) for i in (2, 3, 4))
        print(f"{len(rows)} images; TP={tp}, FP={fp}, FN={fn}")
        print(f"Precision={ratio(tp, tp + fp)}, recall={ratio(tp, tp + fn)}; review: {chosen[0]}")
    except (ValueError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
