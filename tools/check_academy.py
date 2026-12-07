"""离线验证基础课、实验任务、训练和报告，不采集学习者数据。"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / "handbook/med-ultrasound-handbook.html"


def verify(page, directory):
    errors = []
    page.set_default_timeout(6000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BOOK.as_uri() + "#all")
    page.add_style_tag(content="html{scroll-behavior:auto!important}")
    find = page.locator
    assert find(".studio[data-ready]").count() == 29, errors
    assert find(".knowledge-check").count() == 30
    for width in (320, 390, 430, 768, 1024, 1280, 1440, 1920):
        page.set_viewport_size(dict(width=width, height=860))
        assert page.evaluate("""document.documentElement.scrollWidth<=innerWidth &&
            [...document.querySelectorAll('[data-unit]')].every(s=>s.scrollWidth<=s.clientWidth+1)"""), width
    page.set_viewport_size(dict(width=1280, height=860))
    assert page.evaluate("""()=>{
      const original={a01:[1,1],"primer-b":[0,1],"primer-c":[1,1]};
      for(const {id,questions} of syllabus){
        const box=document.getElementById("check-"+id);
        const expected=original[id]||questions.map(q=>q[2]);
        if(expected.length!==2)return false;
        for(const i of expected){
          const ops=box.querySelectorAll(".ops button");
          ops[1-i].click();
          if(!box.innerText.includes("再选一次"))return false;
          ops[i].click();
          if(!box.innerText.includes("答对了"))return false;
          box.querySelector(".advance").click();
        }
      }
      const record=JSON.parse(localStorage.getItem("ultrasound-study-v1"));
      return Object.keys(record.answers).length===60&&Object.values(record.answers).every(x=>!x.first&&x.passed);
    }""")
    find("#a02 .unit-goal button").last.click()
    assert find(".math-dialog option").count() == 16
    for i in range(16):
        find(".math-dialog select").select_option(str(i))
        find(".math-dialog input").press("End")
        assert "NaN" not in find(".math-dialog .readout").inner_text()
    page.keyboard.press("Escape")
    print("30 课、60 题、16 个数学算例、8 种宽度通过", flush=True)

    def unit(name):
        return find(f'[data-unit="{name}"]')

    def press(name, label):
        unit(name).get_by_role("button", name=label, exact=True).click()

    def setval(name, key, value):
        unit(name).locator(f'[data-key="{key}"]').evaluate(
            """(e,v)=>{e.value=v;e.dispatchEvent(new Event("input"));}""", value)
        page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")

    def read(name):
        return unit(name).locator(".readout").first.inner_text()

    def save(name, label):
        with page.expect_download() as event:
            press(name, label)
        path = directory / event.value.suggested_filename
        event.value.save_as(path)
        assert path.stat().st_size > 40
        return path

    assert "0.308 mm" in read("A02")
    press("A02", "同阻抗")
    assert "0.0000%" in read("A02")
    press("A03", "下一列")
    assert "第 101 列" in read("A03")
    press("A04", "过中心")
    area = read("A04")
    assert "最大截面" in area
    setval("A04", "cam", 90)
    assert read("A04") == area
    for key, value in [("depth", 8), ("focus", 5), ("tgc", 24)]:
        setval("A05", key, value)
    assert "任务通过" in read("A05"), read("A05")
    assert json.loads(save("A05", "保存扫查记录").read_text("utf-8"))["通过"]
    setval("B01", "size", 1)
    setval("B01", "row", 5)
    assert "第 5 行" in read("B01")
    setval("B02", "bits", 5)
    assert "65536" in read("B02")
    setval("B03", "size", 5)
    setval("B03", "method", 2)
    assert "512 × 410" in read("B03")
    setval("B04", "gamma", .5)
    assert "64 → 128" in read("B04")
    for name, key in [("B05", "eq"), ("B06", "seed"), ("B07", "op"), ("B08", "smooth")]:
        before = read(name)
        setval(name, key, 0 if name == "B07" else 1)
        assert before != read(name), name
    setval("B09", "stride", 2)
    assert "100 × 80" in read("B09")
    setval("B10", "cut", 80)
    canvas = unit("B10").locator("canvas").nth(1)
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    for x, y in [(59, 54), (145, 108)]:
        page.mouse.move(box["x"] + box["width"] * (x+.5)/200, box["y"] + box["height"] * (y+.5)/160)
        if x == 59:
            page.mouse.down()
    page.mouse.up()
    assert "手画 · 命中 3633" in read("B10"), read("B10")
    press("B10", "撤销")
    assert "手画 · 命中 0" in read("B10")
    press("B10", "重做")
    press("B10", "保存方案甲")
    press("B10", "前移滤波")
    press("B10", "保存方案乙")
    assert "任务通过" in unit("B10").inner_text()
    assert save("B10", "导出结果 PNG").read_bytes().startswith(b"\x89PNG")
    assert len(json.loads(save("B10", "导出参数 JSON").read_text("utf-8"))["对照"]) == 2
    assert "data:image/png" in save("B10", "离线报告").read_text("utf-8")
    print("成像、数字图像、两个实验任务与下载通过", flush=True)

    press("C01", "我猜粗")
    assert "已分 1" in read("C01")
    press("C02", "增加样本")
    assert "共 13 张" in read("C02")
    for i in range(5):
        setval("C03", "method", i)
        assert "/ 20" in read("C03")
    assert "5.00" in read("C04") and "0.69315" in read("C05")
    press("C06", "走一步")
    assert "0.6000" in read("C06") and "5.7600" in read("C06")
    assert "→ 0.0000" in read("C07")
    for _ in range(4):
        press("C09", "推导下一步")
    assert "12.0000000" in read("C09")
    for name in ["C08", "C10", "C11", "C12"]:
        setval(name, "epochs", 4)
        press(name, "连续训练")
        unit(name).get_by_text("第 4 轮 · 累计更新", exact=False).wait_for()
        assert "后台线程" in read(name), read(name)
        if name == "C11":
            kernel = read(name).split("核权重 ")[1].splitlines()[0]
            setval(name, "time", 0)
            assert kernel != read(name).split("核权重 ")[1].splitlines()[0]
        press(name, "揭晓测试集")
        assert "测试准确率" in read(name)
        press(name, "重置训练")
        assert "累计更新 0 次" in read(name)
    # 对完整的反向传播做数值检验，包括卷积核、偏置与池化梯度。
    errors_grad = page.evaluate("""()=>{
      const data=Studio.datasets(42,1);
      return [false,true].map(cnn=>{
        const cfg={cnn,layers:2,width:4,seed:123,batch:1,lr:.01};
        const m=Studio.engine(cfg,data),old=m.save();
        m.epoch();
        const loss=(j,h)=>{
          const tmp=structuredClone(old);
          tmp.params[j]+=h;
          return Studio.engine(cfg,data,tmp).evaluate(data).loss;
        };
        return Math.max(...m.save().params.map((v,j)=>
          Math.abs((old.params[j]-v)/cfg.lr-(loss(j,1e-5)-loss(j,-1e-5))/2e-5)));
      });
    }""")
    assert max(errors_grad) < 1e-6, errors_grad
    page.evaluate("window.Worker=undefined")
    press("C11", "训练一轮")
    unit("C11").get_by_text("第 1 轮 · 累计更新 9 次", exact=False).wait_for()
    assert "页面分轮计算" in read("C11")
    press("C13", "全部判阴")
    assert "准确率 0.950" in read("C13") and "召回率 0.000" in read("C13")
    setval("C14", "nms", 1)
    assert "保留 3 框" not in read("C14")
    press("B10", "将暗区带到综合项目")
    unit("C15").get_by_text("B10 处理结果", exact=False).wait_for()
    press("C15", "训练并比较验证集")
    assert "验证阶段" in read("C15")
    press("C15", "冻结并揭晓测试集")
    assert "测试阶段" in read("C15")
    report = json.loads(save("C15", "导出项目 JSON").read_text("utf-8"))
    ids = report["训练编号"] + report["验证编号"] + [r["id"] for r in report["逐张预测"]]
    assert len(set(ids)) == len(ids) == 120
    assert len(report["模型"]) == 4
    for i, model in enumerate(report["模型"]):
        assert model["correct"] == sum(r["labels"][i] == r["y"] for r in report["逐张预测"])
    unit("C15").locator("textarea").fill("<script>测试</script>")
    html = save("C15", "导出离线报告").read_text("utf-8")
    assert "<script>" not in html and "data:image/png" in html
    assert not errors, errors
    print("人工智能课程、后台训练、留出测试及项目报告通过", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw, TemporaryDirectory() as tmp:
        browser = pw.chromium.launch(channel="msedge")
        verify(browser.new_page(offline=True, reduced_motion="reduce"), Path(tmp))
        browser.close()
