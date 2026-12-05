"""Inspect a single grayscale image and its binary region of interest."""
import argparse
from pathlib import Path

import matplotlib
import numpy as np
from PIL import Image

matplotlib.use("Agg")
from matplotlib import pyplot as plt


def example(radius=43):
    rng = np.random.default_rng(42)
    y, x = np.ogrid[:160, :200]
    roi = ((x - 102) / radius) ** 2 + ((y - 81) / 27) ** 2 <= 1
    intensity = 127 - 42 * roi - 0.23 * y + rng.normal(0, 17, roi.shape)
    return np.clip(intensity, 0, 255).astype(np.uint8), roi


def read_pair(image_path, mask_path):
    with Image.open(image_path) as source:
        if source.mode not in ("L", "RGB", "RGBA") or getattr(source, "n_frames", 1) != 1:
            raise ValueError("Use a single 8-bit grayscale or RGB image.")
        image = np.asarray(source.convert("L"))
    with Image.open(mask_path) as source:
        if source.mode not in ("1", "L") or getattr(source, "n_frames", 1) != 1:
            raise ValueError("Use a single binary or 8-bit grayscale mask.")
        mask = np.asarray(source)
    if mask.shape != image.shape:
        raise ValueError(f"Image {image.shape} and mask {mask.shape} must have identical sizes.")
    values = np.unique(mask)
    if values.tolist() not in ([0, 1], [0, 255]):
        raise ValueError("Mask must contain background and foreground, encoded as 0/1 or 0/255.")
    return image, mask > 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--image", type=Path)
    parser.add_argument("--mask", type=Path)
    parser.add_argument("--radius", type=int, help="Horizontal radius of the synthetic ellipse (1 to 97)")
    parser.add_argument("--output", type=Path, default=Path("outputs/roi.png"))
    args = parser.parse_args()
    if bool(args.image) != bool(args.mask):
        parser.error("Supply --image and --mask together.")
    if args.radius is not None and (args.image or not 1 <= args.radius <= 97):
        parser.error("--radius requires synthetic data and an integer from 1 to 97.")
    try:
        image, roi = read_pair(args.image, args.mask) if args.image else example(args.radius or 43)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    print(f"Shape (height, width): {image.shape}; gray range: {image.min()}..{image.max()}")
    print(f"ROI: {roi.sum()} pixels ({roi.mean():.1%}); mean gray: {image[roi].mean():.1f}")
    fig, axes = plt.subplots(1, 3, figsize=(9, 3), layout="constrained")
    for axis, data, title in zip(axes, (image, roi, image), ("Input", "Binary mask", "Overlay")):
        axis.imshow(data, cmap="gray", vmin=0, vmax=1 if data.dtype == bool else 255)
        axis.set_title(title)
        axis.set_axis_off()
    axes[2].contour(roi, levels=[0.5], colors=["#ffb43b"], linewidths=1.3)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(args.output, dpi=150)
    plt.close(fig)
    print(f"Saved {args.output}")


if __name__ == "__main__":
    main()
