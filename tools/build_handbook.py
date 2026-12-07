"""Build the offline Chinese handbook from the same Markdown files as GitHub.

Maintainer dependencies: python -m pip install Markdown beautifulsoup4
"""
import base64
import re
import importlib
import sys
import struct
from pathlib import Path
from urllib.parse import unquote

import markdown
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
BASICS = ROOT / "docs/imaging-basics.md"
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


def anchor(text):
    return re.sub(r"[^\w\- ]", "", text.lower()).replace(" ", "-")


def inline_image(path):
    data = path.read_bytes()
    if data[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR":
        raise ValueError(f"Expected a PNG image: {path}")
    width, height = struct.unpack(">II", data[16:24])
    return "data:image/png;base64," + base64.b64encode(data).decode("ascii"), width, height


def chapter(page):
    ident = IDS[page]
    fragment = markdown.markdown(page.read_text(encoding="utf-8-sig"),
                                 extensions=["tables", "fenced_code", "sane_lists"])
    doc = BeautifulSoup(fragment, "html.parser")
    doc.h1.name = "h2"
    for heading in doc.find_all(["h2", "h3", "h4"])[1:]:
        heading["id"] = ident + "-" + anchor(heading.get_text(strip=True))
        heading.name = "h3"
    for img in doc.find_all("img"):
        img["src"], img["width"], img["height"] = inline_image(page.parent / img["src"])
        img["loading"] = "lazy"
        img["decoding"] = "async"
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
    return f'<section class="chapter" id="{ident}">{doc}<p class="back"><a href="#top">返回手册目录 ↑</a></p></section>'


def add_basics(template):
    """将同一份入门讲义和回声演示嵌入两版离线手册。"""
    doc = BeautifulSoup(chapter(BASICS), "html.parser")
    doc.select_one("p.back").decompose()
    # 由明确的列标题定位灰度序列，避免其他表格或列顺序影响色条。
    header = doc.find("th", string="灰度从左到右")
    if header is None:
        raise ValueError("入门讲义中缺少灰度例题")
    column = len(header.find_previous_siblings("th"))
    for row in header.find_parent("table").select("tbody tr"):
        cell = row.find_all("td")[column]
        values = [int(v) for v in re.findall(r"\d+", cell.get_text())]
        if len(values) != 4 or not all(0 <= v <= 255 for v in values):
            raise ValueError("灰度例题需要四个有效像素")
        strip = doc.new_tag("span", attrs={"class": "pixel-strip", "aria-hidden": "true"})
        for gray in values:
            strip.append(doc.new_tag("span", style=f"background:rgb({gray},{gray},{gray})"))
        cell.append(strip)

    # 将主线分成独立的导航目标，只折叠延伸阅读。
    section = doc.section
    for heading in list(doc.find_all("h3")):
        title = heading.get_text()
        if title.startswith(("B ·", "找错 ·", "C ·")):
            ident = {"B": "primer-b", "找错": "case-error", "C": "primer-c"}[title.split()[0]]
            new = doc.new_tag("section", id=ident, attrs={"class": "chapter primer-section"})
            section.insert_after(new)
            for node in [heading, *heading.next_siblings]:
                new.append(node.extract())
            heading.name = "h2"
            section = new
        elif title.startswith(("回声为什么", "X 线", "看懂原图", "原理来源")):
            details = doc.new_tag("details", id=heading["id"])
            heading.insert_before(details)
            while heading.next_sibling is not None and heading.next_sibling.name != "h3":
                details.append(heading.next_sibling.extract())
            heading.name = "summary"
            del heading["id"]
            details.insert(0, heading.extract())

    def asset(name):
        return Path(__file__).with_name(name).read_text(encoding="utf-8")

    units = BeautifulSoup(asset("learning-units.html"), "html.parser")
    doc.section.insert_before(units.select_one("#a01"))
    doc.select_one("#primer-b").insert_after(units.select_one("#filter-intro"))
    doc.append(units.select_one("#terms"))
    # 三节示范课共用目标、演示、推演、迁移练习和后续学习入口。
    demos = [
        ("a01", "解释一张投影为什么可能把两个物体叠在一起。", "投影", "basics", "回声怎样确定深度"),
        ("primer-b", "从行列号找到一个像素，分清原图的亮度和掩膜里的 1。", "像素", "filter-intro", "用相邻像素处理一个亮点"),
        ("primer-c", "用训练图选出规则，再把一张新图的误判记入正确的格子。", "特征", "ch00", "从两张测试图到五十张"),
    ]
    for ident, goal, term, target, link in demos:
        section = doc.find(id=ident)
        title = section.h2
        if ident != "a01":
            title.string = title.get_text().replace("B ·", "B01 ·").replace("C ·", "C01 ·")
        intro = f'<div class="unit-goal"><b>本课目标</b> {goal} <button data-term="{term}">{term}是什么意思？</button></div>'
        title.insert_after(BeautifulSoup(intro, "html.parser"))
        practice = BeautifulSoup(f'<div class="knowledge-check" id="check-{ident}"></div>', "html.parser")
        onward = section.select_one(".pathway")
        if onward:
            onward.insert_before(practice)
        else:
            section.append(practice)
            section.append(BeautifulSoup(f'<p class="pathway"><a href="#{target}">{link} →</a></p>', "html.parser"))

    introduction = str(doc).replace("<!-- echo-demo -->", asset("echo-demo.html"))
    pieces = re.split(r"<!-- ([a-z-]+) -->", asset("primer.html"))
    for key, fragment in zip(pieces[1::2], pieces[2::2]):
        marker = f"<!-- {key} -->"
        if introduction.count(marker) != 1:
            raise ValueError(f"先导练习位置缺失或重复 {marker}")
        introduction = introduction.replace(marker, fragment.strip())

    # 两版共用第 01 章的原始像素与掩膜，独立运行时不需要联网读取图片。
    image, mask = importlib.import_module("lessons.01_roi.inspect_roi").example()
    def encode(array):
        return base64.b64encode(array.tobytes()).decode("ascii")

    lesson = importlib.import_module("lessons.01_texture_svm.demo")
    samples, labels = lesson.make_dataset(42)

    def grains(indices):
        cards = []
        for index in indices:
            pixels = (samples[index] * 255).round().astype("uint8")
            feature = lesson.glcm_features(pixels / 255)[0]
            cards.append(f'<div data-class="{labels[index]}" data-value="{feature:.2f}">'
                         f'<canvas width="64" height="64" data-gray="{encode(pixels)}" '
                         f'aria-label="合成纹理样本 {index}"></canvas>'
                         f'<b>{feature:.2f}</b><span></span><span></span></div>')
        return "".join(cards)

    academic = "{{LABS}}" in template
    introduction = (introduction.replace("{{STUDY}}", grains([103, 101, 4, 2]))
                    .replace("{{HELD}}", grains([1, 107]))
                    .replace("{{EXTRA_QUIZ}}", '<a href="#roi-quiz">再练三道纹理题 →</a>' if academic else "")
                    .replace("{{EXTRA_OVERLAP}}", '<a href="#lab-overlap">加练 · 拖动两块区域</a>' if academic else ""))
    script = (asset("primer.js").replace("{{PIXELS}}", encode(image))
              .replace("{{MASK}}", encode(mask)))
    return (template.replace("{{BASICS}}", introduction)
            .replace("{{LEARNING_HOME}}", asset("learning-home.html"))
            .replace("{{LEARNING_JS}}", asset("learning.js") + (asset("course.js") if academic else ""))
            .replace("{{LEARNING_CSS}}", asset("learning.css"))
            .replace("{{FEEDBACK}}", asset("feedback.html"))
            .replace("{{ECHO_CSS}}", asset("echo-demo.css") + asset("primer.css"))
            .replace("{{ECHO_JS}}", asset("echo-demo.js") + script))


def build():
    nav = "".join(f'<a href="#ch{i:02d}"><span>{i:02d}</span>{name}</a>'
                  for i, (_, name, _) in enumerate(LESSONS))
    chapters = "".join(chapter(page) for page in PAGES)
    template = Path(__file__).with_name("handbook-template.html").read_text(encoding="utf-8")
    preview, width, height = inline_image(ROOT / "docs/unet-preview.png")
    result = (add_basics(template).replace("{{NAV}}", nav).replace("{{CHAPTERS}}", chapters)
              .replace("{{PREVIEW}}", preview)
              .replace("{{PREVIEW_WIDTH}}", str(width)).replace("{{PREVIEW_HEIGHT}}", str(height)))
    (ROOT / "使用手册-简介.html").write_text(result, encoding="utf-8")


if __name__ == "__main__":
    build()
