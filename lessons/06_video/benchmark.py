"""Measure a CPU detector on video, including input and output costs."""
import argparse
import csv
import sys
from pathlib import Path
from statistics import median
from time import perf_counter

import cv2
import numpy as np
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure

# Reuse the chapter 05 detector and the same one-to-one box matching rule.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "05_detection"))
from detect import detect, match

STAGES = ("read_ms", "preprocess_ms", "detect_ms", "draw_ms", "write_ms")
MODES = {"full": 1.0, "half": 0.5}


def video_writer(path, fps, size):
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), fps, size)
    if not writer.isOpened():
        raise ValueError(f"Cannot create MJPEG video: {path}")
    return writer


def make_clip(path):
    width, height = 256, 192
    yy, xx = np.mgrid[:height, :width]
    rng = np.random.default_rng(42)
    targets = []
    writer = video_writer(path, 24.0, (width, height))
    try:
        for frame in range(96):
            image = 150 - 0.16 * yy + rng.normal(0, 10, (height, width))
            boxes = []
            if frame % 32 < 28:
                cx, cy = int(77 + 27 * np.sin(frame / 11)), int(91 + 16 * np.cos(frame / 13))
                ellipse = ((xx - cx) / 14) ** 2 + ((yy - cy) / 10) ** 2 <= 1
                image[ellipse] -= 48
                boxes.append((cx - 14, cy - 10, cx + 15, cy + 11))
            if frame % 24 < 16:
                cx, cy = 177 + frame % 13, 72 + frame % 17
                small = ((xx - cx) / 6) ** 2 + ((yy - cy) / 4) ** 2 <= 1
                image[small] -= 32
                boxes.append((cx - 6, cy - 4, cx + 7, cy + 5))
            if frame % 20 < 6:
                image[132:140, 143:153] -= 54
            gray = np.clip(image, 0, 255).astype("uint8")
            writer.write(cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR))
            targets.append(boxes)
    finally:
        writer.release()
    return targets


def prepare(frame, scale):
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    if scale == 1:
        return gray
    h, w = gray.shape
    return cv2.resize(gray, (max(1, round(w * scale)), max(1, round(h * scale))),
                      interpolation=cv2.INTER_AREA)


def infer(gray, original_size):
    h, w = gray.shape
    ow, oh = original_size
    # Area thresholds use squared pixels; Gaussian radii use linear pixels.
    scale = ((w / ow) * (h / oh)) ** 0.5
    found = detect(gray, 20, max(1, round(40 * scale ** 2)), spatial_scale=scale)
    return [(score, (x1 * ow / w, y1 * oh / h, x2 * ow / w, y2 * oh / h))
            for score, (x1, y1, x2, y2) in found]


def run_pass(source, destination, mode, trial, frame_limit, targets):
    scale = MODES[mode]
    start = perf_counter()
    capture = cv2.VideoCapture(str(source))
    writer = None
    records, all_boxes = [], []
    try:
        if not capture.isOpened():
            raise ValueError(f"Cannot open video: {source}")
        fps = capture.get(cv2.CAP_PROP_FPS)
        if not np.isfinite(fps) or fps <= 0:
            raise ValueError("Source video must provide a positive frame rate.")
        while not frame_limit or len(records) < frame_limit:
            t0 = perf_counter()
            ok, frame = capture.read()
            t1 = perf_counter()
            if not ok:
                break
            height, width = frame.shape[:2]
            if writer is None:
                size = (width, height)
                # MJPEG codecs commonly truncate odd dimensions. Pad just the output.
                out_size = (width + width % 2, height + height % 2)
                writer = video_writer(destination, fps, out_size)
            elif (width, height) != size:
                raise ValueError("Frame dimensions changed within the video.")
            before_prep = perf_counter()
            gray = prepare(frame, scale)
            t2 = perf_counter()
            boxes = infer(gray, size)
            t3 = perf_counter()
            for _, (x1, y1, x2, y2) in boxes:
                cv2.rectangle(frame, (int(x1), int(y1)), (int(np.ceil(x2)) - 1, int(np.ceil(y2)) - 1),
                              (78, 223, 120), 1)
            if width % 2 or height % 2:
                frame = cv2.copyMakeBorder(frame, 0, height % 2, 0, width % 2, cv2.BORDER_CONSTANT)
            t4 = perf_counter()
            writer.write(frame)
            t5 = perf_counter()
            times = (t1 - t0, t2 - before_prep, t3 - t2, t4 - t3, t5 - t4)
            records.append((mode, trial, len(records), len(boxes), *(v * 1000 for v in times)))
            if targets is not None:
                all_boxes.append(boxes)
    finally:
        capture.release()
        if writer is not None:
            writer.release()
    elapsed = perf_counter() - start
    if not records:
        raise ValueError("Video produced no decodable frames.")
    counts = ["", "", ""]
    if targets is not None:
        expected = min(frame_limit or len(targets), len(targets))
        if len(records) != expected:
            raise ValueError("Incomplete synthetic clip.")
        tp = fp = fn = 0
        for reference, predicted in zip(targets, all_boxes):
            hits, missed = match(reference, predicted, 0.5)
            matched = sum(index is not None for _, index in hits)
            tp += matched
            fp += len(predicted) - matched
            fn += len(missed)
        counts = [tp, fp, fn]
    return records, (mode, trial, len(records), elapsed, len(records) / elapsed, *counts)


def write_csv(path, header, rows):
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.writer(f)
        writer.writerow(header)
        writer.writerows(rows)


def plot(path, frames, runs):
    fig = Figure(figsize=(9, 3.8), layout="constrained")
    FigureCanvasAgg(fig)
    ax, times = fig.subplots(1, 2)
    modes = list(MODES)
    bottom = np.zeros(len(modes))
    for i, stage in enumerate(STAGES):
        avg = [np.mean([row[4 + i] for row in frames if row[0] == mode]) for mode in modes]
        ax.bar(modes, avg, bottom=bottom, label=stage[:-3])
        bottom += avg
    ax.set(ylabel="Mean time per frame (ms)", title="Where does frame time go?")
    ax.legend(fontsize=8)
    values = [median(r[3] for r in runs if r[0] == m) for m in modes]
    bars = times.bar(modes, values, color=["#336a83", "#34816f"])
    times.bar_label(bars, fmt="%.3f", padding=2)
    times.set(ylabel="Seconds, median across trials", title="Complete video pass")
    times.set_ylim(0, max(values) * 1.18)
    fig.savefig(path, dpi=145)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video", type=Path)
    parser.add_argument("--output", type=Path, default=Path("outputs/video"))
    parser.add_argument("--limit", type=int, default=0, help="Maximum frames per pass; 0 means all")
    parser.add_argument("--repeats", type=int, default=2)
    args = parser.parse_args()
    if args.limit < 0 or args.repeats < 1:
        parser.error("Use a nonnegative limit and at least one repeat.")
    try:
        out = args.output
        out.mkdir(parents=True, exist_ok=True)
        source = args.video if args.video else out / "synthetic.avi"
        artifacts = ["full.avi", "half.avi", "frames.csv", "runs.csv", "comparison.png"]
        if args.video and source.resolve() in {(out / name).resolve() for name in artifacts}:
            raise ValueError("Input collides with an output file; choose a different output directory.")
        targets = None if args.video else make_clip(source)
        # Use the first frame for an untimed detector warm-up at both resolutions.
        cap = cv2.VideoCapture(str(source))
        try:
            ok, initial = cap.read()
            if not ok:
                raise ValueError(f"Cannot decode first frame: {source}")
        finally:
            cap.release()
        for scale in MODES.values():
            infer(prepare(initial, scale), initial.shape[1::-1])
        frames, runs = [], []
        for trial in range(1, args.repeats + 1):
            modes = list(MODES) if trial % 2 else list(reversed(MODES))
            for mode in modes:
                rows, summary = run_pass(source, out / f"{mode}.avi", mode, trial, args.limit, targets)
                if runs and len(rows) != runs[0][2]:
                    raise ValueError("Passes decoded different numbers of frames.")
                frames.extend(rows)
                runs.append(summary)
        write_csv(out / "frames.csv", ["mode", "trial", "frame", "boxes", *STAGES], frames)
        write_csv(out / "runs.csv", ["mode", "trial", "frames", "wall_s", "processing_fps", "TP", "FP", "FN"], runs)
        plot(out / "comparison.png", frames, runs)
        for mode in MODES:
            matching = [r for r in runs if r[0] == mode]
            print(mode, "frames", matching[0][2], "median seconds", round(median(r[3] for r in matching), 4),
                  "TP/FP/FN", matching[0][5:])
    except (ValueError, OSError, cv2.error) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
