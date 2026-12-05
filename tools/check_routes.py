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


def check():
    pages = sorted((ROOT / "lessons").glob("*/README.md"))
    books = (ROOT / "使用手册-简介.html", ROOT / "handbook" / "med-ultrasound-handbook.html")
    if len(pages) != 8 or not all(book.is_file() for book in books):
        raise ValueError("Expected eight lessons and two offline handbooks.")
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
        parser.feed(book.read_text(encoding="utf-8"))
        parser.close()
        missing = (parser.targets | required) - parser.ids
        unlinked = required - parser.targets
        if missing or unlinked:
            raise ValueError(f"{book}: missing={missing}, unlinked={unlinked}")
    print("OK: 8 lessons, 24 route targets per handbook, all internal links resolved.")


if __name__ == "__main__":
    check()
