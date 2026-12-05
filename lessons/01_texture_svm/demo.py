"""Compare gray-level statistics and texture features on synthetic images."""

import argparse
from pathlib import Path

import matplotlib
import numpy as np
from scipy.ndimage import gaussian_filter
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

matplotlib.use("Agg")
from matplotlib import pyplot as plt


CLASS_NAMES = ("Fine grain", "Coarse grain")
LEVELS = 16


def make_dataset(seed):
    rng = np.random.default_rng(seed)
    depth, lateral = np.meshgrid(
        np.linspace(0, 1, 64), np.linspace(-1, 1, 64), indexing="ij"
    )
    images, labels = [], []

    for label, sigma_range in enumerate(((0.55, 1.55), (1.10, 2.45))):
        for _ in range(100):
            raw_grain = rng.normal(size=depth.shape)
            grain = gaussian_filter(raw_grain, rng.uniform(*sigma_range))
            grain = (grain - grain.mean()) / grain.std()
            brightness = rng.uniform(0.38, 0.62)
            contrast = rng.uniform(0.10, 0.22)
            gradient = rng.uniform(0.04, 0.21) * depth
            shading = 0.09 * (lateral - rng.uniform(-0.36, 0.36)) ** 2
            image = np.clip(brightness + contrast * grain - gradient - shading, 0, 1)
            images.append(image)
            labels.append(label)

    return np.asarray(images), np.asarray(labels)


def glcm_features(image):
    quantized = np.minimum((image * LEVELS).astype(int), LEVELS - 1)
    horizontal_pairs = (quantized[:, :-1], quantized[:, 1:])
    vertical_pairs = (quantized[:-1, :], quantized[1:, :])
    squared_distance = (np.arange(LEVELS)[:, None] - np.arange(LEVELS)[None, :]) ** 2
    features = []

    for first, second in (horizontal_pairs, vertical_pairs):
        pair_ids = LEVELS * first + second
        counts = np.bincount(pair_ids.ravel(), minlength=LEVELS**2)
        probability = counts.reshape(LEVELS, LEVELS) / pair_ids.size
        contrast = np.sum(probability * squared_distance)
        homogeneity = np.sum(probability / (1 + squared_distance))
        features.extend([contrast, homogeneity])

    return features


def save_report(output, images, labels, held_out, results):
    fig, axes = plt.subplots(2, 3, figsize=(11, 6.4), layout="constrained")
    fig.patch.set_facecolor("#f5f8fb")
    fig.suptitle("Can an SVM tell two synthetic textures apart?", fontsize=19, color="#172d40")

    for label, row in enumerate(axes):
        examples = held_out[labels[held_out] == label][:2]
        for column, index in enumerate(examples):
            row[column].imshow(images[index], cmap="gray", vmin=0, vmax=1)
            row[column].set_title(CLASS_NAMES[label] + f" / {column + 1}", fontsize=10)
            row[column].set_axis_off()

        name, score, matrix = results[label]
        chart = row[2]
        scale_max = matrix.sum(axis=1).max()
        chart.imshow(matrix, cmap="Blues", vmin=0, vmax=scale_max)
        chart.set_title(f"{name}  |  Accuracy {score:.1%}", fontsize=10)
        chart.set_xticks([0, 1], ["Fine", "Coarse"])
        chart.set_yticks([0, 1], ["Fine", "Coarse"])
        chart.set_xlabel("Predicted")
        chart.set_ylabel("Actual")
        for y, x in np.ndindex(matrix.shape):
            color = "white" if matrix[y, x] > scale_max * 0.60 else "#172d40"
            chart.text(x, y, matrix[y, x], ha="center", va="center", color=color, fontsize=14)

    output.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(output, dpi=150, facecolor=fig.get_facecolor())
    plt.close(fig)


def feature_sets(images):
    gray = np.column_stack((images.mean(axis=(1, 2)), images.std(axis=(1, 2))))
    texture = np.asarray([glcm_features(image) for image in images])
    return gray, np.column_stack((gray, texture))


def classifier():
    return make_pipeline(StandardScaler(), SVC(kernel="rbf"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", type=Path, default=Path("outputs/texture_svm.png"))
    args = parser.parse_args()

    images, labels = make_dataset(args.seed)
    gray, with_texture = feature_sets(images)
    train, test = train_test_split(
        np.arange(len(labels)), test_size=0.25, stratify=labels, random_state=args.seed
    )

    print(f"Synthetic dataset: {len(train)} train, {len(test)} test")
    results = []
    for name, features in (("Gray statistics", gray), ("Gray + GLCM", with_texture)):
        model = classifier()
        model.fit(features[train], labels[train])
        prediction = model.predict(features[test])
        accuracy = accuracy_score(labels[test], prediction)
        matrix = confusion_matrix(labels[test], prediction, labels=[0, 1])
        results.append((name, accuracy, matrix))
        print(f"{name}: accuracy={accuracy:.1%}")
        print(matrix)

    save_report(args.output, images, labels, test, results)
    print(f"Saved {args.output}")


if __name__ == "__main__":
    main()
