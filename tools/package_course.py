"""Package a clean Git checkout, optionally adding the original course collections."""
import argparse
import hashlib
import io
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

from build_handbook_academic import OUTPUT_NAME, ROOT, render


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def package(target, data=None):
    if target.exists():
        raise FileExistsError(f"请指定新文件名，已有文件 {target}")
    if git("status", "--porcelain", "--untracked-files=no"):
        raise ValueError("请先提交对已跟踪文件的修改，再生成教学包。")
    revision = git("rev-parse", "HEAD").decode().strip()
    snapshot = git("archive", "--format=zip", revision)
    collections = []
    folders = []
    if data is not None:
        for name in ("图像处理", "Cross-section"):
            folder = data / name
            if not folder.is_dir():
                raise ValueError(f"原始数据目录缺失：{folder}")
            if target.is_relative_to(folder):
                raise ValueError("请把 ZIP 放在原始数据目录以外。")
            folders.append(folder)
            for path in sorted(folder.rglob("*")):
                if path.is_file():
                    collections.append(path)
                elif path.is_dir():
                    folders.append(path)

    prefix = "med-ultrasound-lab/"
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        candidate = Path(temp) / "course.zip"
        with zipfile.ZipFile(io.BytesIO(snapshot)) as files, zipfile.ZipFile(
            candidate, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=3
        ) as out:
            out.comment = revision.encode("ascii")
            for name in files.namelist():
                content = files.read(name)
                if name == OUTPUT_NAME and data is not None:
                    content = render(data).encode("utf-8")
                out.writestr(prefix + name, content)
            for path in folders + collections:
                out.write(path, prefix + "data/" + path.relative_to(data).as_posix())
        with zipfile.ZipFile(candidate) as archive:
            bad_file = archive.testzip()
            if bad_file:
                raise ValueError(f"压缩包读取失败：{bad_file}")
        with candidate.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        # A concurrent build must never replace a previous successful release.
        if os.name == "nt":
            candidate.rename(target)
        else:
            target.hardlink_to(candidate)
    print(f"{target.name} | {revision[:8]} | {len(collections)} data files | SHA-256 {digest}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--data", type=Path, help="Directory containing 图像处理 and Cross-section")
    args = parser.parse_args()
    try:
        package(args.output.resolve(), args.data.resolve() if args.data else None)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(2, f"{error}\n")
