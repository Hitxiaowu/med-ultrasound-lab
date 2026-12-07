"""用 Edge 测试分课导航、路线、答题和学习记录。"""
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

BOOK = Path(__file__).resolve().parents[1] / "handbook/med-ultrasound-handbook.html"


def check(browser, width, downloads):
    page = browser.new_page(viewport={"width": width, "height": 860}, offline=True,
                            has_touch=width <= 768, reduced_motion="reduce")
    page.set_default_timeout(3500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    get = page.locator

    def hit(selector):
        if width <= 768:
            get(selector).tap()
        else:
            get(selector).click()

    def fit():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url

    def open_at(anchor):
        page.goto(BOOK.as_uri() + "#" + anchor)
        page.wait_for_function("id=>document.getElementById(id).getClientRects().length>0", arg=anchor)
        fit()

    page.goto(BOOK.as_uri())
    page.add_style_tag(content="html { scroll-behavior:auto !important }")
    assert get("#stages .map-row").count() == 6
    fit()
    for index, (target, count) in enumerate([("a01", 44), ("primer-b", 14), ("a01", 19), ("lab-split", 9)], 1):
        hit(f"#paths button:nth-child({index})")
        assert get("#start-route").get_attribute("href") == "#" + target
        assert f"/ {count} 课" in get("#route-progress").inner_text()
        fit()
    hit("#paths button:first-child")
    hit("#start-route")
    get("#a01").wait_for()
    assert not get("#basics").is_visible()
    hit("#separate-disks")
    assert "已经分开" in get("#projection-reading").inner_text()
    hit("#projection-mode button:last-child")
    assert "后层" in get("#projection-reading").inner_text()
    hit("#modality button:nth-child(2)")
    assert "断层" in get("#modality-reading").inner_text()
    hit("#rail-word" if width >= 1300 else "#a01 .unit-goal button[data-term]")
    get("#term-search").fill("ROI")
    assert "感兴趣区域" in get("#definitions").inner_text()
    page.keyboard.press("Escape")
    get("#terms").wait_for(state="hidden")
    hit("#favorite")
    hit("#complete-unit")
    hit("#next-unit")
    get("#a02").wait_for()
    hit("#prev-unit")
    get("#a01").wait_for()
    for anchor, correct in [("a01", 2), ("primer-b", 1), ("primer-c", 2)]:
        open_at(anchor)
        panel = "#check-" + anchor
        hit(f"{panel} .ops button:nth-child({3 - correct})")
        assert "再选一次" in get(panel).inner_text()
        hit(f"{panel} .ops button:nth-child({correct})")
        hit(panel + " .advance")
        hit(panel + " .ops button:nth-child(2)")
        assert "答对了" in get(panel).inner_text()
        hit(panel + " .advance")
        fit()
    open_at("filter-intro")
    assert "70.0" in get("#filter-reading").inner_text()
    hit("#method button:nth-child(2)")
    assert "第 5 个数是 50" in get("#filter-reading").inner_text()
    get("#spike").press("End")
    page.reload()
    assert get("#spike").input_value() == "255"
    open_at("learning")
    assert "收藏 1 课" in get("#learning-summary").inner_text()
    assert get("#practice-scores").inner_text().count("50%") == 3
    assert get("#practice-scores").inner_text().count("2 / 2") == 3
    if width in (390, 1280):
        with page.expect_download() as event:
            hit("#export-record")
        backup = downloads / "progress.json"
        event.value.save_as(backup)
        with page.expect_navigation():
            hit("#clear-record")
        assert "收藏 0 课" in get("#learning-summary").inner_text()
        get("#record-file").set_input_files({"name": "bad.json", "mimeType": "application/json",
                                              "buffer": b'{"version":99}'})
        get("#record-message").get_by_text("文件格式有误", exact=False).wait_for()
        with page.expect_navigation():
            get("#record-file").set_input_files(backup)
        assert "收藏 1 课" in get("#learning-summary").inner_text()
    open_at("ch04-3--用四个格子理解两个指标")
    open_at("lab-convolution")
    assert not get("#lab-overlap").is_visible()
    hit("#read-full")
    get("#basics").wait_for()
    assert get("#ch07").is_visible()
    hit("#read-full")
    get("#basics").wait_for(state="hidden")
    assert get("#lab-convolution").is_visible()
    page.goto(BOOK.as_uri()+"?reopen")
    assert get("#resume-reading").get_attribute("href") == "#lab-convolution"
    assert not errors, errors
    page.close()
    print(width, "通过", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw, TemporaryDirectory() as directory:
        edge = pw.chromium.launch(channel="msedge")
        for viewport in [1280, 390, 320, 430, 768, 1024, 1440, 1920]:
            check(edge, viewport, Path(directory))
        edge.close()
