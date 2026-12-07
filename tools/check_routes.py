"""Check both offline handbooks and guard the data-free first experiment in each lesson."""
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import unquote


ROOT = Path(__file__).resolve().parents[1]
ROUTES = ("零基础实验", "真实影像练习", "科研进阶")


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.targets = set()
        self.urls = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        ident = attrs.get("id")
        if ident:
            if ident in self.ids:
                raise ValueError(f"Duplicate ID: {ident}")
            self.ids.add(ident)
        href = attrs.get("href", "")
        if href.startswith("#"):
            self.targets.add(unquote(href[1:]))
        elif href:
            self.urls.add(href)


def check():
    pages = sorted((ROOT / "lessons").glob("*/README.md"))
    books = (ROOT / "使用手册-简介.html", ROOT / "handbook" / "med-ultrasound-handbook.html")
    if len(pages) != 8 or not all(book.is_file() for book in books):
        raise ValueError("Expected eight lessons and two offline handbooks.")
    launcher = (ROOT / "开始实验.cmd").read_bytes()
    if b"\n" in launcher.replace(b"\r\n", b""):
        raise ValueError("开始实验.cmd 需要保留 Windows CRLF 换行。")
    if not (ROOT / ".github/ISSUE_TEMPLATE/course-feedback.yml").is_file():
        raise ValueError("缺少手册反馈表单。")
    required = set()
    for i, page in enumerate(pages):
        text = page.read_text(encoding="utf-8-sig")
        for route in ROUTES:
            if text.count(f"\n## {route}\n") != 1 or f"](#{route})" not in text:
                raise ValueError(f"{page}: missing or duplicate route {route}")
            required.add(f"ch{i:02d}-{route}")
        default, optional = text.split("\n## 真实影像练习\n")
        if "## 零基础实验" not in default or "## 科研进阶" not in optional:
            raise ValueError(f"{page}: check the order of the three routes")
        if re.search(r"practice_real_data\.py|--data\b|--manifest\b|outputs/real/", default):
            raise ValueError(f"{page}: default path requires external data")
        if not re.search(r"python\.exe lessons/[\w/]+\.py", default):
            raise ValueError(f"{page}: missing runnable example")
        if "仅完整包选做" not in optional:
            raise ValueError(f"{page}: mark the real-data section as optional")
    for book in books:
        parser = Links()
        html = book.read_text(encoding="utf-8")
        if re.search(r"\{\{[A-Z_]+\}\}", html):
            raise ValueError(f"{book}: 存在未替换的手册模板变量。")
        parser.feed(html)
        parser.close()
        entry_points = {"a01", "filter-intro", "basics", "primer-b", "case-error", "primer-c", "feedback", "ch00"}
        codes = [f"{prefix}{index:02}" for prefix, n in (("A", 5), ("B", 10), ("C", 15))
                 for index in range(1, n + 1)]
        old = {"A03": "basics", "B01": "primer-b", "B07": "filter-intro",
               "B10": "case-error", "C01": "primer-c"}
        foundation = {old.get(code, code.lower()) for code in codes}
        entry_points.update(foundation)
        if set(re.findall(r'data-unit="([ABC]\d\d)"', html)) != set(codes[1:]):
            raise ValueError(f"{book}: 交互课程目录不完整")
        controls = {"echo-demo", "echo-time", "echo-strength", "echo-view", "echo-reading"}
        controls.update(f"check-{ident}" for ident in foundation)
        controls.update({"projection", "term-search", "spike", "check-a01", "check-primer-b", "check-primer-c", "echo-trip", "sweep", "angles", "inspect", "numbers", "roi-pick", "offset",
                         "slice-angle", "slice-camera", "section-view", "draw-roi", "draw-apply",
                         "strips", "fit", "held", "confusion"})
        if book.parent.name == "handbook":
            entry_points.update({"map", "learning", "all", "roi-quiz", "interactive-labs", "lab-overlap", "tasks"})
            controls.update({"roi-continue", "save-handbook", "resume-reading"})
        repo = "https://github.com/Hitxiaowu/med-ultrasound-lab"
        for suffix in ("/archive/refs/heads/main.zip", "/issues/new?template=course-feedback.yml"):
            if repo + suffix not in parser.urls:
                raise ValueError(f"{book}: 缺少入口 {suffix}")
        missing = (parser.targets | required | controls | entry_points) - parser.ids
        unlinked = (required | entry_points) - parser.targets
        if missing or unlinked:
            raise ValueError(f"{book}: missing={missing}, unlinked={unlinked}")
    print("OK: 30 foundation units, 8 code lessons, 24 route targets per handbook, all internal links resolved.")


if __name__ == "__main__":
    check()
