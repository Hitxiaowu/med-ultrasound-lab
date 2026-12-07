(() => {
  const byId = id => document.getElementById(id);
  function group(id, callback) {
    const choices = [...byId(id).querySelectorAll("button")];
    function select(index) {
      choices.forEach((button, i) => button.setAttribute("aria-pressed", i === index));
      callback(index);
    }
    choices.forEach((button,i) => button.onclick = () => select(i));
    select(0);
    return select;
  }

  // 圆片位于不同深度，投影保留横向位置和相互遮叠关系。
  const distance = byId("disk-distance");
  let layer = 0;
  function project() {
    const shift = Number(distance.value) * 1.4;
    const ctx = byId("projection").getContext("2d");
    ctx.fillStyle = "#0b2333";
    ctx.fillRect(0,0,760,344);
    ctx.textAlign = "center";
    ctx.font = 'bold 30px "Microsoft YaHei",sans-serif';
    ctx.fillStyle = "#d4e8ea";
    ctx.fillText("侧面位置",190,48);
    ctx.fillText(["正面投影","前层","后层"][layer],570,48);
    ctx.fillStyle = "#335263";
    ctx.fillRect(378,20,2,302);
    ctx.font = '25px "Microsoft YaHei",sans-serif';
    ctx.textAlign = "left";
    for (let i=0;i<2;i++) {
      const x = i ? 125 + shift : 125;
      const y = i ? 248 : 136;
      ctx.fillStyle = "#77969d";
      ctx.fillText(i ? "后" : "前",22,y+8);
      ctx.fillRect(61,y,282,2);
      ctx.fillStyle = i ? "#ffca73" : "#4be4cd";
      ctx.fillRect(x-54,y-8,108,16);
      if (layer && layer !== i+1) continue;
      ctx.beginPath();
      ctx.arc(x+362,190,54,0,Math.PI*2);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 4;
      ctx.globalAlpha = .43;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    }
    byId("distance-output").value = distance.value+" 格";
    byId("projection-reading").textContent = layer ? "现在只显示"+(layer===1?"前层的青色":"后层的金色")+"圆片。切换另一层，比较它们的位置。" :
      shift === 0 ? "正面只看见一个轮廓。试着把后层的圆片移开。" :
      shift < 108 ? "两枚圆片还有一部分重叠。再向右移动后层圆片。" : "两个轮廓已经分开。深度没变，只改了它们的横向距离。";
  }
  const setLayer = group("projection-mode", i => { layer = i; project(); });
  distance.oninput = project;
  byId("separate-disks").onclick = () => { distance.value=90; setLayer(0); };
  byId("reset-disks").onclick = () => { distance.value=0; setLayer(0); };
  group("modality", i => {
    byId("modality-reading").textContent = [
      "X 线摄影记录穿过身体的射线。沿同一路径的结构会叠在一张图里，就像刚才重叠的圆片。",
      "CT（计算机断层成像）从多个方向测量 X 射线的衰减，再用计算机重建一层层图像。",
      "MRI（磁共振成像）在磁场中用射频脉冲激发氢核，接收信号并重建图像。采集方式不同，同一处的明暗也可能不同。",
      "超声探头发出声波并接收回声。回声多久回来，能帮助估计反射位置的深度。下一课可以亲手试。"
    ][i];
  });

  const spike = byId("spike");
  let method = 0;
  function filter() {
    const values = [46,52,49,51,+spike.value,48,50,54,50];
    byId("spike-value").value = spike.value;
    byId("noise-grid").replaceChildren(...values.map(value => {
      const cell = document.createElement("span");
      cell.style.background = "rgb("+[value,value,value]+")";
      cell.style.color = value > 116 ? "black" : "white";
      cell.textContent = value;
      return cell;
    }));
    const ordered = [...values].sort((a,b)=>a-b);
    byId("filter-reading").textContent = method ?
      "排序后为 "+ordered.join("、")+"。第 5 个数是 "+ordered[4]+"。" :
      "九格之和为 "+(400+values[4])+"，除以 9，中心格变为 "+((400+values[4])/9).toFixed(1)+"。";
  }
  const setMethod = group("method", i => {
    if (i===2) { spike.value=230; setMethod(0); return; }
    method=i;
    filter();
  });
  spike.oninput = filter;

  const lexicon = [
    ["投影","Projection","沿观察方向把多处信息合到同一平面，前后两个目标可能重叠。","a01"],
    ["切面","Section","在三维物体中取一层。同一根圆柱的横切和纵切形状不同。","basics"],
    ["回声","Echo","声波遇到边界或微小结构后，返回探头的部分。","basics"],
    ["灰度","Grayscale","这里用 0 到 255 表示亮度，数值越大越亮。","primer-b"],
    ["像素","Pixel","构成数字图像的小格子。用行、列定位，用数字记录亮度。","primer-b"],
    ["感兴趣区域","ROI","图中希望单独观察或统计的范围，例如暗椭圆。","primer-b"],
    ["掩膜","Mask","和图像对齐的标记图。本例用 1 标出目标，用 0 标出背景。","primer-b"],
    ["中值","Median","按大小排序后位于中间的数。九个数的中值是第 5 个。","filter-intro"],
    ["重叠系数","Dice","重合格数的两倍除以两边的格数之和。","case-error"],
    ["交并比","IoU","两边都选中的格数除以至少一边选中的格数。","case-error"],
    ["特征","Feature","用来描述样本的信息，例如相邻像素的明暗变化。","primer-c"],
    ["标签","Label","给样本的参考答案，例如细颗粒。","primer-c"],
    ["阈值","Threshold","把两类判断分开的数，本课达到阈值就预测为细颗粒。","primer-c"],
    ["训练集","Training set","用于选择或调整模型参数的样本。","primer-c"],
    ["测试集","Test set","留到规则固定以后才用来评价的样本。","primer-c"],
    ["损失","Loss","衡量预测偏差的数。本课用猜错的比例。","primer-c"],
    ["混淆矩阵","Confusion matrix","按真实类别和预测类别交叉计数的表。这里行是真实，列是预测。","ch00"],
    ["虚拟环境","Virtual environment","给本课程单独放置 Python 解释器和依赖的目录。","ch00"],
    ["卷积神经网络","CNN","通过一组可学习的小窗口逐层提取图像特征的网络。","ch03"],
    ["数据泄漏","Data leakage","训练或选模型时用到了本应留给评估的信息，可能让成绩偏高。","ch03"]
  ];
  for(const {id,term,en,definition} of syllabus){
    if(!lexicon.some(t=>t[0]===term)) lexicon.push([term,en,definition,id]);
  }
  const dialog = byId("terms");
  const search = byId("term-search");
  function lookup() {
    const box = byId("definitions");
    box.replaceChildren();
    for (const [term,en,definition,id] of lexicon) {
      if (!(term+en).toLowerCase().includes(search.value.trim().toLowerCase())) continue;
      const entry = document.createElement("p");
      entry.innerHTML = '<a href="#'+id+'">'+term+' · '+en+'</a><br>'+definition;
      entry.querySelector("a").onclick = () => dialog.close();
      box.append(entry);
    }
    if (!box.children.length) box.textContent = "没有找到相关词条，试试更短的关键词。";
  }
  // 只在正文首次出现时提示查词，避免改变代码、标题和原有链接。
  for (const section of document.querySelectorAll("main > section.chapter")) {
    const seen=new Set();
    for (const paragraph of section.querySelectorAll(":scope > p")) {
      const walker=document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      const nodes=[];
      while (walker.nextNode()) {
        if (!walker.currentNode.parentElement.closest("a,code,button")) nodes.push(walker.currentNode);
      }
      for (const node of nodes) {
        const match=lexicon.find(([term])=>!seen.has(term) && node.data.includes(term));
        if (!match) continue;
        const word=match[0];
        const start=node.data.indexOf(word);
        const button=document.createElement("button");
        button.className="inline-term";
        button.dataset.term=word;
        button.textContent=word;
        button.setAttribute("aria-label","查询术语 "+word);
        const rest=node.splitText(start);
        rest.deleteData(0,word.length);
        rest.before(button);
        seen.add(word);
        if (seen.size===3) break;
      }
      if (seen.size===3) break;
    }
  }
  search.oninput = lookup;
  search.onkeydown = event => {
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
    }
  };
  byId("close-terms").onclick = () => dialog.close();
  document.addEventListener("click", event => {
    const trigger=event.target.closest("[data-term],#open-terms");
    if (!trigger) return;
    search.value = trigger.dataset.term || "";
    lookup();
    dialog.showModal();
    search.focus();
    search.select();
  });
})();


// 两道题分别检查刚学的概念和换例后的判断。重试保留第一次选择。
(() => {
  const questions = {
    "a01": [
      ["两枚圆片正好一前一后，投影只见一个轮廓。能确定只有一枚吗？",
       ["能确定","还要看不同层面"],1,"投影可能把前后两枚圆片合在一起。","先恢复重叠，轮流点「只看前层」和「只看后层」。"],
      ["换成三枚完全重叠的圆片，只有最后一枚向右移开。正面有几个不同的圆形轮廓？",
       ["一个","两个","三个"],1,"前两枚仍在同一位置，合成一个轮廓，第三枚另占一个位置。","先把前两枚当作刚才的重叠例子，再数移出去的那一枚。"]
    ],
    "primer-b": [
      ["十字从第 81 行、第 102 列向下移一格，停在哪里？",
       ["82 行，102 列","81 行，103 列"],0,"向下时行号加一，列号不动。","先找上方的像素表，沿同一列向下看。"],
      ["新图中某格灰度是 180，参考掩膜同一格是 0。它属于目标吗？",
       ["属于","不属于"],1,"掩膜 0 标记背景。180 只说明这格在原图里比较亮。","核对目标归属时，看黑白掩膜中这一格的值。"]
    ],
    "primer-c": [
      ["电脑用四张图选好阈值。第五张本来用来测试，现在又拿它改了阈值。怎样评价新规则？",
       ["直接报第五张的成绩","另找没用过的图"],1,"第五张参与了选规则，需要新的留出样本。","哪张图的答案已经影响了阈值？"],
      ["换一张真粗的图，水平对比度 2.4。阈值为 2，达到就猜细。错例记在哪一格？",
       ["真细、猜粗","真粗、猜细","真粗、猜粗"],1,"2.4 达到阈值，电脑猜细。真粗这一行、猜细这一列交叉处就是左下角。","先用 2.4 和 2 比较决定预测列，再按给出的真粗找行。"]
    ]
  };
  for(const {id,questions:items} of syllabus) if(items.length) questions[id]=items;
  for (const [id, items] of Object.entries(questions)) {
    const panel=document.getElementById("check-"+id);
    panel.classList.add("primer");
    panel.innerHTML='<h3>独立练习</h3><p class="prompt"></p><div class="ops"></div><p role="status"></p><button class="advance" hidden></button>';
    const answers=panel.querySelector(".ops");
    const note=panel.querySelector('[role="status"]');
    const next=panel.querySelector(".advance");
    let index=0;
    function show() {
      const [prompt, choices, expected, why, hint]=items[index];
      panel.querySelector(".prompt").textContent=(index+1)+" / 2　"+prompt;
      note.textContent="";
      next.hidden=true;
      answers.replaceChildren();
      choices.forEach((label,i)=>{
        const button=document.createElement("button");
        button.textContent=label;
        button.onclick=()=>{
          const correct=i===expected;
          panel.dispatchEvent(new CustomEvent("course-answer",{bubbles:true,detail:{id,index,correct}}));
          note.textContent=correct ? "答对了。"+why : hint+" 再选一次。";
          if (!correct) return;
          for (const item of answers.children) item.disabled=true;
          button.setAttribute("aria-pressed","true");
          next.textContent=index ? "重新练习" : "换个例子 →";
          next.hidden=false;
        };
        answers.append(button);
      });
    }
    next.onclick=()=>{index=1-index;show();answers.firstChild.focus();};
    show();
  }
})();
