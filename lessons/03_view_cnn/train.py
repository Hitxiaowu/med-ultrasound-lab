"""Train and inspect a small CPU CNN on grouped grayscale images."""
import argparse
import copy
import csv
from pathlib import Path

import matplotlib
import numpy as np
import torch
from PIL import Image, ImageOps
from torch import nn
from torch.utils.data import DataLoader, Dataset

matplotlib.use("Agg")
from matplotlib import pyplot as plt

SIZE = 48
CLASSES = ("cross", "longi")
SPLITS = ("train", "val", "test")


def synthetic(seed):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[:SIZE, :SIZE]
    examples = {split: [] for split in SPLITS}
    for group in range(60):
        split = "train" if group < 40 else "val" if group < 50 else "test"
        shift = rng.uniform(-3, 3, 2)
        brightness = rng.uniform(100, 155)
        for label in range(2):
            for frame in range(3):
                x, y = (xx - 24 - shift[0], yy - 24 - shift[1])
                angle = rng.uniform(-0.5, 0.5)
                u = x * np.cos(angle) + y * np.sin(angle)
                v = -x * np.sin(angle) + y * np.cos(angle)
                rx = rng.uniform(8, 13) if label == 0 else rng.uniform(11, 18)
                ry = rng.uniform(7, 12) if label == 0 else rng.uniform(4, 8)
                inside = (u / rx) ** 2 + (v / ry) ** 2 < 1
                pixel = brightness - 0.5 * yy - rng.uniform(40, 90) * inside
                image = np.clip(pixel + rng.normal(0, 18, xx.shape), 0, 255).astype(np.uint8)
                examples[split].append((image, label, f"g{group:02d}-{CLASSES[label]}-{frame}"))
    return examples


def load_manifest(path):
    examples = {split: [] for split in SPLITS}
    group_split, paths = {}, set()
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not {"path", "label", "group", "split"} <= set(reader.fieldnames or []):
            raise ValueError("CSV needs path,label,group,split")
        for row in reader:
            name, label, group, split = [(row[key] or "").strip() for key in ("path", "label", "group", "split")]
            if not name or label not in CLASSES or not group or split not in SPLITS:
                raise ValueError(f"Row {reader.line_num}: check path, label, group and split")
            source = (path.parent / name).resolve()
            if not source.is_file():
                raise ValueError(f"Row {reader.line_num}: missing image {name}")
            if source in paths:
                raise ValueError(f"Row {reader.line_num}: duplicate image path")
            if group_split.setdefault(group, split) != split:
                raise ValueError(f"Row {reader.line_num}: group {group} crosses splits")
            paths.add(source)
            examples[split].append((source, CLASSES.index(label), name))
    for split, rows in examples.items():
        if {row[1] for row in rows} != {0, 1}:
            raise ValueError(f"{split}: both cross and longi examples are required")
    return examples


class Views(Dataset):
    def __init__(self, rows):
        self.rows = rows

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        source, label, _ = self.rows[index]
        if isinstance(source, Path):
            with Image.open(source) as image:
                if image.mode not in ("L", "RGB", "RGBA") or getattr(image, "n_frames", 1) != 1:
                    raise ValueError(f"Expected a single 8-bit image: {source}")
                # Padding preserves aspect ratio, which matters for an orientation task.
                gray = image.convert("L")
                fitted = ImageOps.pad(gray, (SIZE, SIZE), method=Image.Resampling.BILINEAR)
                pixels = np.asarray(fitted)
        else:
            pixels = source
        return torch.from_numpy(pixels.astype(np.float32) / 255).unsqueeze(0), label


def model():
    return nn.Sequential(
        nn.Conv2d(1, 8, 5, padding=2), nn.ReLU(), nn.MaxPool2d(2),
        nn.Conv2d(8, 16, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        nn.AdaptiveAvgPool2d((4, 4)), nn.Flatten(), nn.Linear(16 * 4 * 4, 2),
    )


@torch.no_grad()
def predict(net, loader):
    net.eval()
    return torch.cat([net(images).argmax(dim=1) for images, _ in loader]).numpy()


def report(dataset, predicted, output):
    output.mkdir(parents=True, exist_ok=True)
    truth = np.array([label for _, label, _ in dataset.rows])
    matrix = np.zeros((2, 2), dtype=int)
    np.add.at(matrix, (truth, predicted), 1)
    with (output / "predictions.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["sample", "actual", "predicted"])
        for (_, label, name), guess in zip(dataset.rows, predicted):
            writer.writerow([name, CLASSES[label], CLASSES[guess]])
    fig, axes = plt.subplots(1, 3, figsize=(9, 3.3), layout="constrained")
    ax = axes[0]
    ax.imshow(matrix, cmap="Blues", vmin=0)
    ax.set(xticks=[0, 1], yticks=[0, 1], xticklabels=CLASSES, yticklabels=CLASSES,
           xlabel="Predicted", ylabel="Actual", title="Test confusion matrix")
    for (y, x), count in np.ndenumerate(matrix):
        ax.text(x, y, str(count), ha="center", va="center",
                color="white" if count > matrix.max() * 0.6 else "black")
    for label, ax in enumerate(axes[1:]):
        indices = np.flatnonzero(truth == label)
        errors = indices[predicted[indices] != label]
        index = errors[0] if len(errors) else indices[0]
        ax.imshow(dataset[index][0][0], cmap="gray", vmin=0, vmax=1)
        ax.set_title(f"Actual: {CLASSES[label]}\nPredicted: {CLASSES[predicted[index]]}")
        ax.set_axis_off()
    fig.savefig(output / "review.png", dpi=150)
    plt.close(fig)
    print(f"Test: {matrix.trace()}/{matrix.sum()} correct\n{matrix}\nSaved: {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", type=Path, default=Path("outputs/view_cnn"))
    args = parser.parse_args()
    if args.epochs < 1 or args.seed < 0:
        parser.error("epochs must be positive and seed nonnegative")
    torch.manual_seed(args.seed)
    torch.set_num_threads(2)
    try:
        rows = load_manifest(args.manifest) if args.manifest else synthetic(args.seed)
        datasets = {k: Views(v) for k, v in rows.items()}
        loaders = {k: DataLoader(v, batch_size=24, shuffle=k == "train") for k, v in datasets.items()}
        print(", ".join(f"{k}={len(v)}" for k, v in datasets.items()))
        net = model()
        optimizer = torch.optim.Adam(net.parameters(), lr=0.003)
        loss_fn = nn.CrossEntropyLoss()
        best_count = -1
        val_labels = np.asarray([label for _, label, _ in rows["val"]])
        for epoch in range(1, args.epochs + 1):
            net.train()
            for images, labels in loaders["train"]:
                optimizer.zero_grad()
                loss = loss_fn(net(images), labels)
                loss.backward()
                optimizer.step()
            correct = int((predict(net, loaders["val"]) == val_labels).sum())
            if correct > best_count:
                best_count = correct
                best_epoch = epoch
                weights = copy.deepcopy(net.state_dict())
            print(f"Epoch {epoch:02d}: validation {correct}/{len(val_labels)}")
        net.load_state_dict(weights)
        print(f"Selected epoch {best_epoch}")
        report(datasets["test"], predict(net, loaders["test"]), args.output)
    except (ValueError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
