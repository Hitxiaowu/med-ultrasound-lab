"""Read-only preflight for the CPU course. Optional packages never block chapter 00."""
import importlib
from importlib.util import find_spec
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]


def main():
    print("Python", sys.version.split()[0], sys.executable)
    if sys.version_info[:2] != (3, 11):
        print("[提示] 课程在 Python 3.11 上验收。遇到依赖问题时先核对版本。")
    if Path.cwd().resolve() != ROOT:
        print("[提示] 请在包含 requirements.txt 的项目根目录打开 PowerShell。")
    if os.name == "nt" and len(str(ROOT / "outputs/project/synthetic-42/report.html")) >= 248:
        print(r"[提示] 当前路径较长。若解压或打开文件失败，请换到 C:\course 并重建环境。")
    missing = []
    for name, module in (("numpy", "numpy"), ("scipy", "scipy"), ("scikit-learn", "sklearn"),
                         ("matplotlib", "matplotlib"), ("Pillow", "PIL")):
        try:
            package = importlib.import_module(module)
        except Exception as exc:
            missing.append(name)
            print(f"[缺失或无法导入] {name} | {exc}")
        else:
            print(f"[OK] {name} {package.__version__}")
    for module, chapters in (("torch", "03、04"), ("cv2", "06")):
        state = "已找到" if find_spec(module) else "未找到，可在该章安装"
        print(f"[选装] 第 {chapters} 章 {module} | {state}")
    data = ROOT / "data"
    if all((data / d).is_dir() for d in ("图像处理", "Cross-section")):
        print("[选做] 找到两处随包影像目录，具体文件由各章练习检查。")
    else:
        print("[选做] 未找到完整影像目录。请选择「零基础实验」，跳过「真实影像练习」。")
    if missing:
        print("请在项目根目录用同一解释器安装基础依赖，然后再运行自检。")
        print(f'& "{sys.executable}" -m pip install -r requirements.txt')
        return 1
    print("[OK] 可以开始第 00 章。基础路线为 00 -> 01 -> 02 -> 07。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
