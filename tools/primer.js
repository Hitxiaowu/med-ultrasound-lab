(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const say = (id, text) => { el(id).textContent = text; };
  const click = (id, fn) => el(id).addEventListener("click", fn);
  function choose(id, index) {
    el(id).querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === index));
  }
  function buttons(id, fn) {
    el(id).querySelectorAll("button").forEach((b, i) => b.onclick = () => fn(i));
  }
  const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const gray = decode("{{PIXELS}}"), mask = decode("{{MASK}}");
  const W = 200, H = 160;
  const at = (x, y) => y * W + x;
  function bitmap(canvas, values) {
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(canvas.width, canvas.height);
    values.forEach((v, i) => img.data.set([v, v, v, 255], 4 * i));
    ctx.putImageData(img, 0, 0);
  }
  const source = document.createElement("canvas");
  source.width = W;
  source.height = H;
  bitmap(source, gray);
  function base(id) {
    const ctx = el(id).getContext("2d");
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0);
    return ctx;
  }

  // 每一列都取自原样本。空白区用斜线区别于灰度为零的像素。
  let timer;
  function stop() {
    clearInterval(timer);
    timer = null;
    say("play-lines", "逐列扫描");
  }
  function scan(n) {
    el("lines").value = n;
    say("count", n + " / 200");
    const ctx = base("sweep");
    ctx.fillStyle = "#102534";
    ctx.fillRect(n, 0, W - n, H);
    ctx.strokeStyle = "#1c3848";
    ctx.beginPath();
    for (let i = n; i < W + H; i += 10) {
      ctx.moveTo(i, 0);
      ctx.lineTo(Math.max(n, i-H), Math.min(H, i-n));
    }
    ctx.stroke();
    ctx.fillStyle = "#55f2db";
    ctx.fillRect(n-1, 0, 1, H);
    if (n === W) stop();
    if (!timer || n === 100 || n === 146) say("scan-note", n < 60 ? "还没扫到椭圆。试着向右拖动。" :
      n < 146 ? "暗区延伸到青线，右边还有多少暂时看不出。" :
      n < W ? "椭圆两侧都已出现。继续看右边的背景。" : "200 列拼成了完整切面。上下看深度，左右看扫描位置。");
  }
  el("lines").oninput = e => { stop(); scan(+e.target.value); };
  click("play-lines", () => {
    if (timer) { stop(); scan(+el("lines").value); return; }
    if (+el("lines").value === W) scan(1);
    say("play-lines", "暂停");
    say("scan-note", "沿青线向下看，每一列都有不同深度的亮暗变化。");
    timer = setInterval(() => scan(+el("lines").value + 1), 30);
  });
  for (const [id, n] of [["half",100],["full",200],["rewind",40]]) click(id, () => { stop(); scan(n); });
  scan(40);

  // 圆柱长轴为 x，半长和半径固定。两个画面使用相同的绘图比例。
  const halfLength = 76, radius = 30;
  const toRadians = degrees => degrees * Math.PI / 180;
  function path(ctx, points, stroke, fill) {
    ctx.beginPath();
    points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function updateSlice() {
    const angle = +el("slice-angle").value, turn = +el("slice-camera").value;
    const theta = toRadians(angle);
    const along = Math.sin(theta), across = Math.cos(theta);
    const yaw = toRadians(29 + turn);
    const project = ([x,y,z]) => {
      const depth = x * Math.sin(yaw) + y * Math.cos(yaw);
      return [200 + 2 * (x * Math.cos(yaw) - y * Math.sin(yaw)), 110 + 2 * (.42 * depth - .86 * z)];
    };
    const inPlane = (u,v) => [u * along, u * across, v];
    const profile = [];
    const extent = Math.min(radius / Math.max(across, 1e-8), halfLength / Math.max(along, 1e-8));
    // 截面中的 u 同时受圆柱半径与两端限制。
    for (let i = 0; i <= 64; i++) {
      const u = extent * (2 * i / 64 - 1);
      profile.push([u, Math.sqrt(Math.max(0, radius ** 2 - (u * across) ** 2))]);
    }
    const outline = profile.concat(profile.slice().reverse().map(([u,v]) => [u,-v]));
    const main = el("cylinder").getContext("2d");
    const face = el("section-view").getContext("2d");
    for (const ctx of [main, face]) {
      ctx.clearRect(0,0,400,220);
      ctx.lineWidth = 2;
    }
    const ring = x => Array.from({length:65}, (_,i) => {
      const t = 2 * Math.PI * i / 64;
      return project([x, radius * Math.cos(t), radius * Math.sin(t)]);
    });
    path(main, ring(-halfLength), "#57768d", "#1a3447");
    path(main, ring(halfLength), "#819fb6", "#263f52");
    for (let i = 0; i < 12; i++) {
      const t = 2 * Math.PI * i / 12;
      const y = radius * Math.cos(t), z = radius * Math.sin(t);
      path(main, [[-halfLength,y,z],[halfLength,y,z]].map(project), "#57768d");
    }
    const margin = extent + 6;
    path(main, [[-margin,-38],[margin,-38],[margin,38],[-margin,38]]
      .map(([u,v]) => project(inPlane(u,v))), "#438d89", "#68e1c32d");
    path(main, outline.map(([u,v]) => project(inPlane(u,v))), "#73e9d1", "#48daba40");
    main.lineWidth = 6;
    path(main, [-20,20].map(u => project(inPlane(u,44))), "#ffca76");
    face.setLineDash([5,5]);
    path(face, [[18,110],[382,110]], "#365366");
    path(face, [[200,25],[200,195]], "#365366");
    face.setLineDash([]);
    path(face, outline.map(([u,v]) => [200 + 2*u,110 - 2*v]), "#73e9d1", "#24544f");

    say("angle-value", angle + "°");
    say("camera-value", turn + "°");
    choose("angles", [0,45,90].indexOf(angle));
    say("plane-note", angle === 0 ? "横切时切面垂直于长轴，截出一个圆。" :
      angle === 90 ? "纵切经过长轴，轮廓的上下两边是平行的管壁。" :
      extent * along >= halfLength - .01 ? "切面已经碰到圆柱两端。上下轮廓逐渐接近平行。" :
      "斜切穿过管子更长的一段，轮廓是横向拉长的椭圆。");
  }
  buttons("angles", i => {
    el("slice-angle").value = [0,45,90][i];
    updateSlice();
  });
  el("slice-angle").oninput = updateSlice;
  el("slice-camera").oninput = updateSlice;
  click("slice-reset", () => {
    el("slice-angle").value = 0;
    el("slice-camera").value = 0;
    updateSlice();
  });
  updateSlice();

  // 屏幕坐标换算成原数组的行列，放大显示不改变取值。
  function picker(id, render) {
    const canvas = el(id);
    let x, y;
    function set(a, b, check = false) {
      x = Math.max(0, Math.min(W-1, a));
      y = Math.max(0, Math.min(H-1, b));
      const ctx = base(id);
      render(ctx, x, y, check);
      ctx.strokeStyle = "#051826";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x-7,y+.5); ctx.lineTo(x+8,y+.5);
      ctx.moveTo(x+.5,y-7); ctx.lineTo(x+.5,y+8);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
    canvas.onclick = e => {
      const r = canvas.getBoundingClientRect();
      set(Math.floor(W*(e.clientX-r.left)/r.width), Math.floor(H*(e.clientY-r.top)/r.height), true);
    };
    canvas.onkeydown = e => {
      const dir = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1], Enter:[0,0]}[e.key];
      if (!dir) return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      set(x+step*dir[0], y+step*dir[1], e.key === "Enter");
    };
    return {set, refresh: check => set(x,y,check), right: () => set(x+1,y)};
  }
  const pos = (x,y) => "第 " + y + " 行、第 " + x + " 列";
  for (let i=0; i<9; i++) el("numbers").append(document.createElement("button"));
  const pixel = picker("inspect", (_,x,y) => {
    const x0 = Math.max(0, Math.min(W-3,x-1)), y0 = Math.max(0, Math.min(H-3,y-1));
    [...el("numbers").children].forEach((b,i) => {
      const a=x0+i%3, c=y0+Math.floor(i/3), v=gray[at(a,c)];
      b.textContent = v;
      b.style.background = "rgb("+[v,v,v]+")";
      b.style.color = v > 116 ? "#000" : "#fff";
      b.setAttribute("aria-label",pos(a,c)+"，灰度 "+v);
      b.setAttribute("aria-pressed",x===a && y===c);
      b.onclick = () => pixel.set(a,c);
    });
    say("coord", pos(x,y)+"，灰度 "+gray[at(x,y)]+"。"+(x===103 && y===81 ? "向右只增加列号，行号没变。" : "点数字移动，或选中图后按方向键。"));
  });
  click("home-pixel", () => pixel.set(102,81));
  click("right-pixel", pixel.right);
  pixel.set(102,81);

  const edge = i => mask[i] && (!mask[i-1] || !mask[i+1] || !mask[i-W] || !mask[i+W]);
  let view=0;
  const pick = picker("roi-pick", (ctx,x,y,check) => {
    choose("views",view);
    if (view===2) { ctx.fillStyle="#000"; ctx.fillRect(0,0,W,H); }
    ctx.fillStyle = view===2 ? "#fff" : "#ffcd5b";
    if (view) mask.forEach((v,i) => {
      if (view===2 ? v : edge(i)) ctx.fillRect(i%W, Math.floor(i/W), 1, 1);
    });
    const v=mask[at(x,y)];
    say("pick-note", pos(x,y)+"。"+(check || view ? (v ? "点在目标内，掩膜值为 1。" : "点在目标外，掩膜值为 0。试试中间的暗区。") : "先选一点，再打开金色轮廓。")+
      (view===2 ? "白色代表目标，和原图亮度无关。" : ""));
  });
  buttons("views", i => { view=i; pick.refresh(false); });
  click("check-pick", () => { view=1; pick.refresh(true); });
  function resetPick() { view=0; pick.set(32,35); }
  click("reset-pick", resetPick);
  resetPick();

  // 像素中心落在多边形内时写 1，和同一张图的参考掩膜逐格比较。
  const vertices = [];
  let annotation;
  function rasterizeOutline() {
    const result = new Uint8Array(W*H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let inside = false;
        for (let i = 0, last = vertices.length - 1; i < vertices.length; last = i++) {
          const [x1,y1] = vertices[last], [x2,y2] = vertices[i];
          if ((y1 > y + .5) === (y2 > y + .5)) continue;
          const cross = x1 + (x2 - x1) * (y + .5 - y1) / (y2 - y1);
          if (x + .5 < cross) inside = !inside;
        }
        result[at(x,y)] = Number(inside);
      }
    }
    return result;
  }

  const drawing = picker("draw-roi", (ctx,x,y,check) => {
    if (check && !annotation && vertices.length < 40 &&
        !vertices.some(([a,b]) => a === x && b === y)) vertices.push([x,y]);
    el("draw-apply").disabled = !!annotation || vertices.length < 3;
    el("draw-undo").disabled = vertices.length === 0;
    if (annotation) {
      const counts = [0,0,0,0];
      annotation.forEach((value,i) => {
        const type = 2*mask[i]+value;
        counts[type]++;
        if (!type) return;
        ctx.fillStyle = ["","#ff962f","#55a5ff","#39d79c"][type];
        ctx.fillRect(i%W, Math.floor(i/W), 1, 1);
      });
      say("draw-note", "蓝色漏圈 "+counts[2]+" 格，橙色多圈 "+counts[1]+" 格，绿色重合 "+counts[3]+" 格。撤销上一点可继续修改。");
      return;
    }
    if (vertices.length) {
      ctx.lineWidth = 1.1;
      path(ctx, vertices, "#ffce68");
      ctx.fillStyle = "#ffce68";
      vertices.forEach(([a,b]) => ctx.fillRect(a-1,b-1,3,3));
    }
    say("draw-note", pos(x,y)+"，已加 "+vertices.length+" 个点。"+
      (vertices.length < 3 ? "至少需要三个点。" : vertices.length === 40 ? "可以闭合核对，或撤销后修改。" : "可以继续描边，也可以闭合核对。"));
  });
  click("draw-apply", () => {
    const result = rasterizeOutline();
    if (!result.some(Boolean)) {
      say("draw-note", "这些点没有围出区域。撤销后换个位置加点。");
      return;
    }
    annotation = result;
    drawing.refresh(false);
  });
  click("draw-undo", () => {
    annotation = undefined;
    vertices.pop();
    drawing.refresh(false);
  });
  click("draw-reset", () => {
    annotation = undefined;
    vertices.length = 0;
    drawing.set(59,81);
  });
  drawing.set(59,81);

  let dx, reveal;
  const compare = picker("offset", (ctx,x,y,check) => {
    choose("shift", dx>0 ? 0 : 1);
    const kind = i => 2*mask[i]+(mask[i-dx] || 0);
    mask.forEach((v,i) => {
      const k = kind(i);
      if (!k) return;
      const color = reveal ? ["","#ff962f","#55a5ff","#39d79c"][k] :
        edge(i) ? "#ffd465" : edge(i-dx) ? "#72edff" : "";
      if (color) { ctx.fillStyle=color; ctx.fillRect(i%W,Math.floor(i/W),1,1); }
    });
    say("key", reveal ? "蓝色漏画，绿色重合，橙色多画。" : "金线是参考，青线是预测。哪一边在金线内、青线外？");
    say("show-errors", reveal ? "只看轮廓" : "看误差叠图");
    const reason = ["这里两边都没画。靠近椭圆边缘再试。","这里仅预测涂了，是多画。看看对侧。","找到了！这里参考为 1、预测为 0。预测向"+(dx>0?"右":"左")+"偏，漏掉了"+(dx>0?"左":"右")+"边。","两边都画了这里。往边缘再走几格。"];
    say("offset-note", check ? reason[kind(at(x,y))] : pos(x,y)+"。请点漏画处，或选择一侧边缘。");
  });
  function shift(i) { dx=i ? -16 : 16; reveal=false; compare.set(102,81); }
  buttons("shift", shift);
  click("left-edge", () => compare.set(dx>0 ? 65 : 51,81,true));
  click("right-edge", () => compare.set(dx>0 ? 153 : 139,81,true));
  click("show-errors", () => { reveal=!reveal; compare.refresh(false); });
  shift(0);

  // 五格题先要求辨认两种错误，随后才显示指标和修正动作。
  let reversed, stage;
  function repair(reverse) {
    reversed=reverse;
    stage=0;
    el("strips").replaceChildren();
    el("fix").hidden=true;
    say("repair-note","先点列号，找出漏画的一格。");
    for (const label of ["参考","预测","列号"]) {
      const name=document.createElement("b");
      name.textContent=label;
      el("strips").append(name);
      for (let i=0;i<5;i++) {
        const cell=document.createElement(label==="列号"?"button":"span");
        const on = i !== ((label==="参考") !== reversed ? 4 : 0);
        cell.textContent=label==="列号" ? i+1 : on ? "有" : "无";
        if (on && label!=="列号") cell.className="painted";
        if (label==="列号") cell.onclick=() => checkCell(i);
        el("strips").append(cell);
      }
    }
  }
  function checkCell(i) {
    if (stage>=2) return;
    const miss=reversed ? 4 : 0, extra=4-miss;
    if (i!==(stage ? extra : miss)) {
      say("repair-note", (i===miss ? "这里漏画了。" : i===extra ? "这里是多画。" : "这一列两行都有，属于重合。")+
        (stage ? "找参考无、预测有的一列。" : "找参考有、预测无的一列。"));
      return;
    }
    stage++;
    el("strips").children[13+i].className=stage===1?"miss":"extra";
    say("repair-note",stage===1 ? "对，这里只在参考里有。再点多画的那一列。" :
      "重合 3 格，漏 1 格，多 1 格。Dice（重叠系数）= 2×3 ÷ (4+4) = 0.75。IoU（交并比）= 3 ÷ 5 = 0.60。只补漏格，能满分吗？");
    el("fix").hidden=stage!==2;
    say("fix","只补漏画");
  }
  click("fix", () => {
    const cell=el("strips").children[7+(stage===2 ? (reversed?4:0) : (reversed?0:4))];
    cell.textContent=stage===2?"有":"无";
    cell.classList.toggle("painted",stage===2);
    el("strips").children[stage===2 ? (reversed?17:13) : (reversed?13:17)].className="";
    stage++;
    say("repair-note",stage===3 ? "仍多画 1 格！重合 4 格，预测占 5 格。Dice = 8/9 ≈ 0.89，IoU = 4/5 = 0.80。" :
      "现在两行完全相同，Dice = 8/8 = 1，IoU = 4/4 = 1。换个方向再找一次。");
    say("fix","去掉多画");
    el("fix").hidden=stage===4;
  });
  click("reverse", () => repair(!reversed));
  click("again", () => repair(false));
  repair(false);
  buttons("guess-texture", i => {
    choose("guess-texture",i);
    say("texture-note",i ? "对。B 的三对邻居都相差 80，A 只有中间一对不同。" : "A 的前两格相同，后两格也相同。再逐对看看 B。");
  });

  // 用独立的两张留出图测试。选阈值的函数只读训练集。
  const names=["细","粗"], limits=[1,2,3];
  function samples(id) {
    return [...el(id).children].map(card => {
      const [canvas,, actual, guess]=card.children;
      bitmap(canvas, decode(canvas.dataset.gray));
      return {value:+card.dataset.value,label:+card.dataset.class,actual,guess};
    });
  }
  const study=samples("study"), held=samples("held");
  const predict=(s,t) => s.value>=t ? 0 : 1;
  const mistakes=t => study.filter(s => predict(s,t)!==s.label).length;
  let threshold;
  function update(t) {
    choose("limits",limits.indexOf(t));
    threshold=t;
    study.forEach(s => {
      const p=predict(s,t);
      s.actual.textContent="标签"+names[s.label];
      s.guess.textContent="猜"+names[p]+(p===s.label?" ✓":" ×");
      s.guess.classList.toggle("incorrect",p!==s.label);
    });
    const count=mistakes(t);
    say("loss","阈值 "+t.toFixed(2)+"，错 "+count+" 张。损失 = "+count+" ÷ 4 = "+(count/4).toFixed(2)+"。");
  }
  function resetTrain() {
    update(3);
    say("fit-note","先试一个阈值，再让电脑比较三个候选值。它能把哪张图改对？");
    el("limits").querySelectorAll("button").forEach(b => b.disabled=false);
    el("fit").disabled=false;
    el("test-first").hidden=false;
    el("exam").hidden=true;
    el("tally").hidden=true;
    held.forEach((s,i) => { s.actual.textContent="测试 "+(i+1); s.guess.textContent="待判断"; });
    choose("classify",-1);
    el("classify").querySelectorAll("button").forEach(b => b.disabled=false);
    say("verdict","");
    say("tally-note","");
    el("confusion").querySelectorAll("button").forEach(b => { b.textContent="0"; b.disabled=false; });
  }
  buttons("limits", i => update(limits[i]));
  click("fit", () => {
    const old=threshold;
    const best=limits.reduce((a,b) => mistakes(a)<=mistakes(b) ? a : b);
    update(best);
    say("fit-note","三个候选值分别错 "+limits.map(mistakes).join("、")+" 张。"+(old===best ? "你已经选到了损失最低的值。" :
      "阈值从 "+old.toFixed(2)+" 调到 "+best.toFixed(2)+"，"+study.filter(s=>predict(s,old)!==predict(s,best)).map(s=>s.value.toFixed(2)+" 从猜"+names[predict(s,old)]+"改成猜"+names[predict(s,best)]).join("，")+"。")+"规则已固定。向下做测试，看看它还能全对吗？");
    el("limits").querySelectorAll("button").forEach(b => b.disabled=true);
    el("fit").disabled=true;
    el("test-first").hidden=true;
    el("exam").hidden=false;
    say("question","阈值固定在 "+best.toFixed(2)+"。第 1 张的特征是 "+held[0].value.toFixed(2)+"，按规则电脑会猜什么？");
  });
  click("retrain", resetTrain);
  buttons("classify", i => {
    choose("classify",i);
    if (i!==predict(held[0],threshold)) {
      say("verdict","比较图下的数和阈值。只有达到阈值才猜细，再试一次。");
      return;
    }
    held.forEach(s => {
      s.actual.textContent="标签"+names[s.label];
      s.guess.textContent="猜"+names[predict(s,threshold)]+(s.label===predict(s,threshold)?" ✓":" ×");
    });
    el("classify").querySelectorAll("button").forEach(b => b.disabled=true);
    say("verdict","你算对了规则。第 1 张实际是细，模型却猜粗。单看水平对比度，细类和粗类的取值可能重叠。第 2 张猜粗，答对了。");
    el("tally").hidden=false;
  });
  buttons("confusion", i => {
    const index=s=>2*s.label+predict(s,threshold);
    if (i!==index(held[0])) {
      say("tally-note", i>=2 ? "先看标签。第 1 张是真细，请选第一行。" : "行找对了。电脑预测粗，要找预测粗那一列。");
      return;
    }
    el("confusion").querySelectorAll("button").forEach((b,j) => {
      b.textContent=held.filter(s=>index(s)===j).length;
      b.disabled=true;
    });
    say("tally-note","放对了！右上角记下这张错图。第 2 张真粗、猜粗，自动记入右下角。答对 1/2 = 50%。只有两张，不能据此推断实际表现。");
  });
  resetTrain();
})();
