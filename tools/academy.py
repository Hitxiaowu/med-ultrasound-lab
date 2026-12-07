"""将课程目录、练习和离线实验组装到两版手册。"""
import json
import re
from html import escape
from bs4 import BeautifulSoup

ALIASES = dict(A03="basics", B01="primer-b", B07="filter-intro", B10="case-error", C01="primer-c")


def assemble(doc, template, asset, academic):
    rows = []
    for line in asset("syllabus.txt").splitlines():
        if re.match(r"^[ABC]\d\d\|", line):
            code, title, term, en, ask, explain, math, action, snippet = line.split("|")
            ident = ALIASES.get(code, code.lower())
            rows.append(dict(code=code, id=ident, name=code+" "+title, term=term, en=en,
                             goal=ask, tip=action, definition=explain, questions=[]))
            section = doc.find(id=ident)
            if not section:
                section = doc.new_tag("section", id=ident, attrs={"class": "chapter primer-section"})
                section.append(doc.new_tag("h2"))
            doc.find(id="terms").insert_before(section.extract())
            section.h2.string = f"{code} · {title}"
            for extra in section.select(".unit-goal, .pathway, .knowledge-check"):
                extra.decompose()
            intro = f'<div class="unit-goal"><b>本课目标</b> {action} <button data-term="{term}">{term}是什么意思？</button></div><p><strong>{ask}</strong> {explain}</p>'
            bridge = {
                "A03": "先用一束回声确定深度，再用 200 列灰度拼出暗区。下一组课将继续用这幅 160 × 200 的图。",
                "B01": "沿用 A03 的暗区样本。先找一个像素，再看覆盖 3633 格的参考掩膜。小矩阵只改自己的副本。",
                "B10": "上半节先在固定偏移的模拟预测里找错，下半节工作台会根据你的参数重新分割。两种结果分开计分。",
                "C01": "现在换任务。刚才是一张图里逐格找暗区，这里换成多张纹理图，每张只有一个粗细标签。两组纹理练习的大小和特征不同。",
                "C10": "从这里开始用 120 张合成小图做真实参数更新。每张图有 64 个输入和一个粗细标签。",
                "C15": "先在 B10 点「将暗区带到综合项目」，或直接使用原图。暗区分割有轮廓答案，纹理分类另用带粗细标签的独立样本。"
            }
            if code in bridge:
                intro += f'<p>{bridge[code]}</p>'
            section.h2.insert_after(BeautifulSoup(intro, "html.parser"))
            panel = "" if code == "A01" else f'<div class="studio" data-unit="{code}"></div>'
            source = ('<p><a href="https://www.ncbi.nlm.nih.gov/books/NBK570593/">延伸阅读 · 超声物理与仪器（英文）</a></p>'
                      if code in ("A02", "A03", "A05") else "")
            after = f"""{panel}<details class="worked"><summary>算一遍 · 公式和数字例子</summary>
            <p>{math}</p><details><summary>用 Python 复算</summary><pre><code>{escape(snippet)}</code></pre></details></details>
            {source}<div class="knowledge-check" id="check-{ident}"></div>"""
            section.append(BeautifulSoup(after, "html.parser"))
        elif line:
            prompt, right, wrong, why, hint = line.split("|")
            index = sum(map(ord, prompt)) % 2
            rows[-1]["questions"].append([prompt+"？", [wrong, right] if index else [right, wrong], index, why, hint])
    assert len(rows) == 30 and sum(len(row["questions"]) for row in rows) == 54
    links = []
    for row, nxt in zip(rows, rows[1:]+[dict(id="ch00", name="00 首次运行")]):
        ident, code = row["id"], row["code"]
        name = row["name"][4:]
        label = f'<span class="nav-num">{code}</span><span class="nav-text"><b>{name}</b></span>' if academic else row["name"]
        links.append(f'<a href="#{ident}">{label}</a>')
        doc.find(id=ident).append(BeautifulSoup(f'<p class="pathway"><a href="#{nxt["id"]}">下一课 · {nxt["name"]} →</a></p>', "html.parser"))
    template = re.sub(r'<a href="#a01">.*?<a href="#primer-c">.*?</a>', "\n".join(links), template, count=1, flags=re.S)
    return template, "const syllabus="+json.dumps(rows, ensure_ascii=False)+";\n"
