"""Build the offline Chinese handbook from the same Markdown files as GitHub.

Maintainer dependencies: python -m pip install Markdown beautifulsoup4
"""
import base64
import re
import struct
from pathlib import Path
from urllib.parse import unquote

import markdown
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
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
    # 从例题本身读取像素，保证示意色块与表中数字相同。
    for row in doc.select_one("table").select("tbody tr"):
        cell = row.find_all("td")[1]
        strip = doc.new_tag("span", attrs={"class": "pixel-strip", "aria-hidden": "true"})
        for value in cell.get_text(strip=True).split("、"):
            gray = int(value)
            strip.append(doc.new_tag("span", style=f"background:rgb({gray},{gray},{gray})"))
        cell.append(strip)
    # 主线保留声波、像素和纹理，其他主题可按需展开。
    for heading in doc.find_all("h3"):
        details = doc.new_tag("details", id=heading["id"])
        heading.insert_before(details)
        while heading.next_sibling is not None and heading.next_sibling.name != "h3":
            details.append(heading.next_sibling.extract())
        heading.name = "summary"
        del heading["id"]
        details.insert(0, heading.extract())

    def asset(suffix):
        return Path(__file__).with_name("echo-demo." + suffix).read_text(encoding="utf-8")

    introduction = str(doc).replace("<!-- echo-demo -->", asset("html"))
    return (template.replace("{{BASICS}}", introduction)
            .replace("{{FEEDBACK}}", Path(__file__).with_name("feedback.html").read_text(encoding="utf-8"))
            .replace("{{ECHO_CSS}}", asset("css"))
            .replace("{{ECHO_JS}}", asset("js")))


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
