"""Train a compact U-Net and inspect binary segmentation errors on CPU."""
import argparse
import copy
import csv
import json
from pathlib import Path

import matplotlib
import numpy as np
import torch
from PIL import Image, ImageDraw
from torch import nn
from torch.utils.data import DataLoader, Dataset

matplotlib.use("Agg")
from matplotlib import pyplot as plt
from matplotlib.patches import Patch

SIZE = 64
SPLITS = ("train", "val", "test")


def synthetic(seed):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[:SIZE, :SIZE]
    rows = {split: [] for split in SPLITS}
    for group in range(48):
        split = "train" if group < 32 else "val" if group < 40 else "test"
        cx, cy = rng.uniform(20, 44, 2)
        rx, ry = rng.uniform(8, 16, 2)
        contrast = rng.uniform(27, 75)
        for frame in range(2):
            mask = ((x - cx - frame) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
            intensity = 145 - 0.6 * y - contrast * mask + rng.normal(0, 17, mask.shape)
            image = np.clip(intensity, 0, 255).astype("uint8")
            rows[split].append((image, mask, f"group{group:02d}-{frame}"))
    return rows


def manifest_rows(path):
    rows = {split: [] for split in SPLITS}
    group_splits, image_paths = {}, set()
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        fields = ("image", "mask", "group", "split")
        if not set(fields) <= set(reader.fieldnames or []):
            raise ValueError("CSV needs image,mask,group,split")
        for row in reader:
            image, mask, group, split = [(row[k] or "").strip() for k in fields]
            if not all((image, mask, group)) or split not in SPLITS:
                raise ValueError(f"Row {reader.line_num}: invalid image, mask, group or split")
            source, annotation = [(path.parent / name).resolve() for name in (image, mask)]
            if not source.is_file() or not annotation.is_file():
                raise ValueError(f"Row {reader.line_num}: missing image or annotation")
            if source == annotation or source in image_paths:
                raise ValueError(f"Row {reader.line_num}: repeated image or image used as annotation")
            if group_splits.setdefault(group, split) != split:
                raise ValueError(f"Row {reader.line_num}: group crosses splits")
            image_paths.add(source)
            rows[split].append((source, annotation, image))
    if not all(rows.values()):
        raise ValueError("Each of train, val and test needs examples")
    return rows


def read_mask(path, size, target):
    if path.suffix.lower() == ".json":
        if not target:
            raise ValueError("Labelme JSON requires --polygon-label")
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        if (data.get("imageWidth"), data.get("imageHeight")) != size:
            raise ValueError(f"{path.name}: JSON and image dimensions differ")
        mask = Image.new("L", size)
        shapes = [s for s in data.get("shapes", []) if s.get("label") == target]
        if not shapes:
            raise ValueError(f"{path.name}: no matching polygon label {target}")
        pen = ImageDraw.Draw(mask)
        for shape in shapes:
            pts = np.asarray(shape.get("points", []), dtype=float)
            if (shape.get("shape_type", "polygon") != "polygon" or pts.ndim != 2
                    or pts.shape[1] != 2 or len(pts) < 3 or not np.isfinite(pts).all()):
                raise ValueError(f"{path.name}: invalid polygon")
            pen.polygon([tuple(p) for p in pts], fill=255)
        return mask
    with Image.open(path) as mask:
        if mask.size != size or mask.mode not in ("1", "L") or getattr(mask, "n_frames", 1) != 1:
            raise ValueError(f"{path.name}: expected a matching single-channel binary mask")
        a = np.asarray(mask)
        values = set(np.unique(a).tolist())
        if not (values <= {0, 1} or values <= {0, 255}):
            raise ValueError(f"{path.name}: mask must use 0/1 or 0/255")
        return Image.fromarray((a > 0).astype("uint8") * 255)


class Pairs(Dataset):
    def __init__(self, rows, target):
        self.rows, self.target = rows, target

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        image, mask, name = self.rows[index]
        if isinstance(image, Path):
            with Image.open(image) as source:
                if source.mode not in ("L", "RGB", "RGBA") or getattr(source, "n_frames", 1) != 1:
                    raise ValueError(f"{name}: expected a single 8-bit image")
                annotation = read_mask(mask, source.size, self.target)
                mask = np.asarray(annotation.resize((SIZE, SIZE), Image.Resampling.NEAREST)) > 0
                if annotation.getbbox() and not mask.any():
                    raise ValueError(f"{name}: foreground disappeared at training resolution")
                image = np.asarray(source.convert("L").resize((SIZE, SIZE), Image.Resampling.BILINEAR))
        return (torch.from_numpy(image.astype("float32") / 255)[None],
                torch.from_numpy(mask.astype("float32"))[None], name)


def block(inputs, outputs):
    return nn.Sequential(nn.Conv2d(inputs, outputs, 3, padding=1), nn.ReLU(),
                         nn.Conv2d(outputs, outputs, 3, padding=1), nn.ReLU())


class SmallUNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc1, self.enc2 = block(1, 8), block(8, 16)
        self.pool = nn.MaxPool2d(2)
        self.middle = block(16, 32)
        self.up2, self.up1 = nn.ConvTranspose2d(32, 16, 2, 2), nn.ConvTranspose2d(16, 8, 2, 2)
        self.dec2, self.dec1 = block(32, 16), block(16, 8)
        self.head = nn.Conv2d(8, 1, 1)

    def forward(self, image):
        first = self.enc1(image)
        second = self.enc2(self.pool(first))
        low = self.middle(self.pool(second))
        mid = self.dec2(torch.cat((second, self.up2(low)), dim=1))
        high = self.dec1(torch.cat((first, self.up1(mid)), dim=1))
        return self.head(high)


def overlap(predicted, truth):
    intersection = int((predicted & truth).sum())
    area = int(predicted.sum() + truth.sum())
    if area == 0:
        return 1.0, 1.0
    return 2 * intersection / area, intersection / (area - intersection)


def review(image, truth, pred, dice, iou, output, *, caption="Lowest test Dice"):
    fig, axes = plt.subplots(1, 4, figsize=(11, 3.4), layout="constrained")
    overlay = np.repeat(image[:, :, None], 3, axis=2)
    colors = [("#56cb97", [0.34, 0.80, 0.59], pred & truth, "Overlap"),
              ("#ff9854", [1, 0.60, 0.33], pred & ~truth, "Extra"),
              ("#719dff", [0.44, 0.62, 1], ~pred & truth, "Missed")]
    for _, rgb, region, _ in colors:
        overlay[region] = 0.35 * overlay[region] + 0.65 * np.asarray(rgb)
    for ax, pixels, title in zip(axes, (image, truth, pred, overlay),
                                 ("Input", "Reference", "Prediction", "Pixel errors")):
        ax.imshow(pixels, cmap="gray", vmin=0, vmax=1)
        ax.set_title(title)
        ax.set_axis_off()
    fig.suptitle(f"{caption}   |   Dice {dice:.3f}   IoU {iou:.3f}")
    axes[-1].legend(handles=[Patch(color=c, label=t) for c, _, _, t in colors],
                    loc="upper center", bbox_to_anchor=(0.5, 0), ncol=3, fontsize=7)
    fig.savefig(output, dpi=150)
    plt.close(fig)


@torch.no_grad()
def evaluate(net, loader, output=None):
    net.eval()
    rows, worst = [], None
    for images, masks, names in loader:
        predicted = (net(images) >= 0).numpy()[:, 0]
        for image, mask, pred, name in zip(images.numpy()[:, 0], masks.numpy()[:, 0], predicted, names):
            truth = mask.astype(bool)
            dice, iou = overlap(pred, truth)
            rows.append((name, dice, iou))
            if output is not None and (worst is None or dice < worst[3]):
                worst = (image, truth, pred, dice, iou)
    if output is not None:
        output.mkdir(parents=True, exist_ok=True)
        with (output / "metrics.csv").open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(["sample", "dice", "iou"])
            writer.writerows(rows)
        review(*worst, output / "review.png")
    return np.mean([pair[1:] for pair in rows], axis=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--polygon-label")
    parser.add_argument("--epochs", type=int, default=14)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", type=Path, default=Path("outputs/unet"))
    args = parser.parse_args()
    if args.epochs < 1 or args.seed < 0:
        parser.error("epochs must be positive and seed nonnegative")
    torch.manual_seed(args.seed)
    torch.set_num_threads(2)
    try:
        rows = manifest_rows(args.manifest) if args.manifest else synthetic(args.seed)
        loaders = {k: DataLoader(Pairs(v, args.polygon_label), batch_size=8, shuffle=k == "train")
                   for k, v in rows.items()}
        print(" ".join(f"{k}={len(v)}" for k, v in rows.items()))
        net = SmallUNet()
        optimizer = torch.optim.Adam(net.parameters(), lr=0.003)
        bce = nn.BCEWithLogitsLoss()
        best = -1
        for epoch in range(1, args.epochs + 1):
            net.train()
            for images, masks, _ in loaders["train"]:
                optimizer.zero_grad()
                logits = net(images)
                prob = logits.sigmoid().flatten(1)
                targets = masks.flatten(1)
                soft = (2 * (prob * targets).sum(1) + 1) / (prob.sum(1) + targets.sum(1) + 1)
                loss = bce(logits, masks) + 1 - soft.mean()
                loss.backward()
                optimizer.step()
            dice, _ = evaluate(net, loaders["val"])
            print(f"Epoch {epoch:02d}: validation Dice {dice:.4f}")
            if dice > best:
                best, best_epoch = dice, epoch
                weights = copy.deepcopy(net.state_dict())
        net.load_state_dict(weights)
        dice, iou = evaluate(net, loaders["test"], args.output)
        print(f"Selected epoch {best_epoch}; test mean Dice {dice:.4f}, IoU {iou:.4f}")
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
