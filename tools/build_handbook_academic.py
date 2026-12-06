"""Build the offline interactive edition. The tracked copy uses synthetic images."""
import base64
import importlib
import io
import re
import sys
from pathlib import Path
from urllib.parse import unquote

import markdown
import numpy as np
from bs4 import BeautifulSoup
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools.build_handbook import BASICS, add_basics

OUTPUT_NAME = "handbook/med-ultrasound-handbook.html"
TEMPLATE_NAME = "handbook-template-academic.html"
LESSONS = [
    ("00_start", "快速开始", "在 CPU 上跑出第一张结果图"),
    ("01_roi", "图像与标注", "叠加掩膜，检查坐标和前景"),
    ("01_texture_svm", "纹理分类", "比较灰度统计与纹理特征"),
    ("03_view_cnn", "切面分类", "训练 CNN，回看分错的样本"),
    ("04_unet", "图像分割", "用 Dice 和 IoU 读懂像素误差"),
    ("05_detection", "目标检测", "逐框区分命中、误检和漏检"),
    ("06_video", "视频处理", "测量端到端速度和检测质量"),
    ("07_project", "结课项目", "用逐图预测解释模型的改判"),
]
PAGES = [(ROOT / "lessons" / folder / "README.md") for folder, _, _ in LESSONS]
IDS = {page: f"ch{i:02d}" for i, page in enumerate(PAGES)}
IDS[ROOT / "README.md"] = "top"
IDS[BASICS] = "basics"
LAB_LINKS = {
    "ch01": (("lab-gray", "灰度与直方图"),),
    "ch03": (("lab-convolution", "卷积核滑动"), ("lab-split", "数据泄漏")),
    "ch04": (("lab-overlap", "Dice 与 IoU"), ("lab-unet", "U-Net 的尺寸变化")),
    "ch07": (("lab-split", "数据泄漏"),),
}


def anchor(text):
    return re.sub(r"[^\w\- ]", "", text.lower()).replace(" ", "-")


def inline_image(path):
    return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def chapter(page):
    """Identical transformation to the original builder -> content unchanged."""
    ident = IDS[page]
    fragment = markdown.markdown(page.read_text(encoding="utf-8-sig"),
                                 extensions=["tables", "fenced_code", "sane_lists"])
    doc = BeautifulSoup(fragment, "html.parser")
    doc.h1.name = "h2"
    for heading in doc.find_all(["h2", "h3", "h4"])[1:]:
        heading["id"] = ident + "-" + anchor(heading.get_text(strip=True))
        heading.name = "h3"
    for img in doc.find_all("img"):
        img["src"] = inline_image(page.parent / img["src"])
        img["loading"] = "lazy"
    for table in doc.find_all("table"):
        table.wrap(doc.new_tag("div", attrs={"class": "table-scroll"}))
    for link in doc.find_all("a", href=True):
        url, _, suffix = link["href"].partition("#")
        if "://" in url:
            continue
        target = (page.parent / unquote(url)).resolve() if url else page
        if target in IDS:
            link["href"] = "#" + IDS[target] + ("-" + unquote(suffix) if suffix else "")
        elif target.suffix == ".py":
            source_id = ident + "-" + target.stem
            if not doc.find(id=source_id):
                disclosure = doc.new_tag("details", id=source_id)
                summary = doc.new_tag("summary")
                summary.string = "查看本章源码 · " + target.name
                disclosure.append(summary)
                pre = doc.new_tag("pre")
                pre.string = target.read_text(encoding="utf-8")
                disclosure.append(pre)
                doc.append(disclosure)
            link["href"] = "#" + source_id
        else:
            raise ValueError(f"Unresolved local link {url} in {page}")
    if ident in LAB_LINKS:
        links = " · ".join(f'<a href="#{target}">{name}</a>' for target, name in LAB_LINKS[ident])
        doc.h2.insert_after(BeautifulSoup(f'<p class="chapter-labs">动手试试　{links}</p>', "html.parser").p)
    return f'<section class="chapter" id="{ident}">{doc}<p class="back"><a href="#top">返回手册目录 ↑</a></p></section>'


def quiz_markup(data=None):
    lesson = importlib.import_module("lessons.01_texture_svm.demo")
    if data is None:
        images, _ = lesson.make_dataset(42)
        pairs = [(198, 18), (77, 143), (195, 24)]
    else:
        pairs = [("S0_0100", "S1_0030"), ("S0_0050", "S1_0054"), ("S0_0005", "S1_0018")]
    questions = []
    for number, pair in enumerate(pairs, 1):
        choices = []
        for letter, key in zip("AB", pair):
            if data is None:
                pixels = np.rint(images[key] * 255).astype(np.uint8)
                name = f"合成样本 [{key}]"
            else:
                name = f"{key}.png"
                with Image.open(data / "图像处理" / key[:2] / name) as image:
                    pixels = np.asarray(image.convert("L"))
            # Compute the answer from the same 8-bit pixels the reader sees.
            array = pixels.astype(float) / 255
            contrast = lesson.glcm_features(array)[0]
            stream = io.BytesIO()
            Image.fromarray(pixels).save(stream, format="PNG")
            encoded = base64.b64encode(stream.getvalue()).decode("ascii")
            choices.append(
                f'<button type="button" data-contrast="{contrast:.6f}" data-sample="{name}">'
                f'<img src="data:image/png;base64,{encoded}" alt="纹理 {letter}" width="160" height="160">'
                f'<b>选 {letter}</b><small>平均灰度 {array.mean():.4f}</small></button>'
            )
        hidden = "" if number == 1 else " hidden"
        questions.append(f'<div class="roi-pair"{hidden}>{"".join(choices)}</div>')
    return "".join(questions)


def render(data=None):
    # Enhanced nav markup (chapter number + title + description); body text untouched.
    nav_items = []
    for i, (_, name, desc) in enumerate(LESSONS):
        nav_items.append(
            f'<a href="#ch{i:02d}"><span class="nav-num">{i:02d}</span>'
            f'<span class="nav-text"><b>{name}</b><small>{desc}</small></span></a>'
        )
    nav = "".join(nav_items)
    chapters = "".join(chapter(page) for page in PAGES)
    template = (Path(__file__).with_name(TEMPLATE_NAME)
                .read_text(encoding="utf-8"))
    roi = importlib.import_module("lessons.01_roi.inspect_roi")
    image, _ = roi.example()
    pixels = base64.b64encode(image.tobytes()).decode("ascii")
    labs = Path(__file__).with_name("interactive-labs.html").read_text(encoding="utf-8")
    return (add_basics(template).replace("{{NAV}}", nav).replace("{{CHAPTERS}}", chapters)
            .replace("{{LABS}}", labs.replace("{{LAB_GRAY}}", pixels))
            .replace("{{LAB_CSS}}", Path(__file__).with_name("interactive-labs.css").read_text(encoding="utf-8"))
            .replace("{{LAB_JS}}", Path(__file__).with_name("interactive-labs.js").read_text(encoding="utf-8"))
            .replace("{{QUIZ}}", quiz_markup(data))
            .replace("{{QUIZ_TARGET}}", "真实影像练习" if data is not None else "复算源码包的读图题")
            .replace("{{SOURCE}}", "随包真实 ROI" if data is not None else "合成纹理 · 随机种子 42"))


def build():
    (ROOT / OUTPUT_NAME).write_text(render(), encoding="utf-8")
    print("built:", ROOT / OUTPUT_NAME)


if __name__ == "__main__":
    build()
