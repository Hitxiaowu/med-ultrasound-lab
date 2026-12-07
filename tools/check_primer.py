"""用 Playwright 和本机 Edge 检查两份先导课，维护者可单独安装 playwright。"""
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, book, width):
    academic = book.parent.name == "handbook"
    errors = []
    page = browser.new_page(viewport={"width": width, "height": 820}, offline=True,
                            has_touch=width < 500, reduced_motion="reduce")
    page.set_default_timeout(3500)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(book.as_uri() + ("#all" if academic else ""))
    page.add_style_tag(content="html{scroll-behavior:auto!important}")
    loc = page.locator

    def hit(selector):
        if width < 500:
            loc(selector).tap()
        else:
            loc(selector).click()

    def contains(selector, value):
        actual = loc(selector).inner_text()
        assert value in actual, (selector, value, actual)

    assert not errors, errors
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    assert not page.eval_on_selector_all(".primer", "(els) => els.some(e=>e.scrollWidth>e.clientWidth+1)")
    hit("#echo-double")
    contains("#echo-reading", "4.00")
    loc("#echo-strength").press("ArrowLeft")
    contains("#echo-reading", "4.00 厘米，亮点灰度 201")
    hit("#echo-reset")
    contains("#echo-reading", "2.00")
    hit("#echo-trip")
    contains("#trip-note", "13 微秒")
    hit("#echo-trip")
    contains("#trip-note", "两程")
    hit("#echo-trip")
    assert loc("#trip-note").is_hidden()
    hit("#half")
    contains("#count", "100 / 200")
    hit("#full")
    contains("#count", "200 / 200")
    hit("#rewind")
    hit("#play-lines")
    page.wait_for_function("Number(document.getElementById('lines').value)>40")
    hit("#play-lines")
    hit("#angles button:nth-child(2)")
    contains("#plane-note", "椭圆")
    hit("#angles button:last-child")
    contains("#plane-note", "平行")
    hit("#angles button:nth-child(2)")
    loc("#slice-angle").press("ArrowRight")
    contains("#angle-value", "46°")
    section = loc("#section-view").evaluate("canvas=>canvas.toDataURL()")
    projection = loc("#cylinder").evaluate("canvas=>canvas.toDataURL()")
    loc("#slice-camera").press("End")
    contains("#camera-value", "36°")
    assert loc("#section-view").evaluate("canvas=>canvas.toDataURL()") == section
    assert loc("#cylinder").evaluate("canvas=>canvas.toDataURL()") != projection
    hit("#slice-reset")
    assert loc("#slice-angle").input_value() == loc("#slice-camera").input_value() == "0"
    loc("#inspect").press("ArrowRight")
    contains("#coord", "103 列")
    hit("#home-pixel")
    contains("#coord", "灰度 40")
    hit("#numbers button:nth-child(6)")
    contains("#coord", "103 列")
    hit("#check-pick")
    contains("#pick-note", "目标外")
    hit("#roi-pick")
    contains("#pick-note", "目标内")
    hit("#views button:last-child")
    contains("#pick-note", "白色代表目标")
    hit("#reset-pick")
    hit("#draw-lesson summary")
    canvas = loc("#draw-roi")
    assert loc("#draw-apply").is_disabled()
    canvas.press("Enter")
    contains("#draw-note", "已加 1 个点")
    hit("#draw-undo")
    contains("#draw-note", "已加 0 个点")
    size = canvas.bounding_box()
    for x, y in [(60,80), (100,52), (145,80), (100,108)]:
        point = {"x": size["width"]*x/200, "y": size["height"]*y/160}
        if width < 500:
            canvas.tap(position=point)
        else:
            canvas.click(position=point)
    hit("#draw-apply")
    contains("#draw-note", "重合")
    assert loc("#draw-apply").is_disabled()
    hit("#draw-undo")
    contains("#draw-note", "已加 3 个点")
    hit("#draw-reset")
    contains("#draw-note", "已加 0 个点")
    hit("#draw-lesson summary")
    hit("#right-edge")
    contains("#offset-note", "多画")
    hit("#left-edge")
    contains("#offset-note", "找到了")
    hit("#show-errors")
    hit("#shift button:last-child")
    hit("#right-edge")
    contains("#offset-note", "找到了")
    for first, second in [(1, 5), (5, 1)]:
        hit("#strips button:nth-of-type(3)")
        contains("#repair-note", "重合")
        for n in [first, second]:
            hit(f"#strips button:nth-of-type({n})")
        contains("#repair-note", "0.60")
        hit("#fix")
        contains("#repair-note", "8/9")
        hit("#fix")
        contains("#repair-note", "完全相同")
        hit("#reverse")
    hit("#again")
    hit("#guess-texture button:last-child")
    contains("#texture-note", "三对")
    contains("#loss", "0.25")
    hit("#limits button:first-child")
    hit("#fit")
    contains("#loss", "0.00")
    hit("#classify button:first-child")
    contains("#verdict", "再试一次")
    hit("#classify button:last-child")
    hit("#confusion button:first-of-type")
    contains("#tally-note", "行找对了")
    hit("#confusion button:nth-of-type(2)")
    contains("#tally-note", "50%")
    assert loc("#confusion button").all_inner_texts() == ["0", "1", "0", "1"]
    hit("#retrain")
    assert loc("#exam").is_hidden()
    if academic:
        hit("#themeToggle")
        assert loc("html").get_attribute("data-theme") == "dark"
        for i in range(3):
            hit(".roi-pair:visible button:first-child")
            if i < 2:
                hit("#roi-next")
        contains("#roi-result", "/ 3")
        assert loc("#roi-continue").get_attribute("href") == "#primer-c"
        hit("#roi-next")
        contains("#roi-step", "1 / 3")
        hit("#mask-align")
        contains("#mask-stats", "1.00")
        hit(".quick-start a[href='#case-error']")
        page.wait_for_function("localStorage.getItem('handbook-last-section')==='#case-error'")
        page.goto(book.as_uri()+"?again")
        assert loc("#resume-reading").get_attribute("href") == "#case-error"
    assert not errors, errors
    print(book.name, width, "通过", flush=True)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        edge = pw.chromium.launch(channel="msedge", headless=True)
        for path in [ROOT / "handbook/med-ultrasound-handbook.html", ROOT / "使用手册-简介.html"]:
            for viewport in (1280, 320, 390):
                check(edge, path, viewport)
        edge.close()
