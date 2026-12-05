(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const put = (id, value) => { byId(id).textContent = value; };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const signed = (value) => value > 0 ? "+" + value : String(value);
  const percent = (part, total) => (100 * part / total).toFixed(1) + "%";

  function grayLab() {
    const source = byId("gray-source");
    const result = byId("gray-result");
    const chart = byId("gray-hist");
    const pixels = Uint8Array.from(atob(source.dataset.pixels), value => value.charCodeAt(0));
    const brightness = byId("gray-bright");
    const contrast = byId("gray-contrast");

    function paint(canvas, data) {
      const context = canvas.getContext("2d");
      const image = context.createImageData(canvas.width, canvas.height);
      data.forEach((value, index) => {
        const start = index * 4;
        image.data.set([value, value, value, 255], start);
      });
      context.putImageData(image, 0, 0);
    }

    function stats(data) {
      const bins = new Uint32Array(16);
      let sum = 0;
      let black = 0;
      let white = 0;
      for (const value of data) {
        bins[Math.floor(value / 16)] += 1;
        sum += value;
        black += Number(value === 0);
        white += Number(value === 255);
      }
      return { bins, mean: (sum / data.length).toFixed(1), black, white };
    }

    const original = stats(pixels);
    paint(source, pixels);

    function update() {
      const offset = Number(brightness.value);
      const scale = Number(contrast.value) / 100;
      const adjusted = pixels.map(value => clamp(Math.round((value - 128) * scale + 128 + offset), 0, 255));
      const current = stats(adjusted);
      const context = chart.getContext("2d");
      const max = Math.max(...original.bins, ...current.bins);
      const step = chart.width / original.bins.length;
      put("gray-bright-value", signed(offset));
      put("gray-contrast-value", scale.toFixed(2) + "×");
      paint(result, adjusted);
      context.clearRect(0, 0, chart.width, chart.height);
      [original.bins, current.bins].forEach((bins, series) => {
        context.fillStyle = series === 0 ? "#91a1b6" : "#377ad5";
        bins.forEach((count, index) => {
          const height = (chart.height - 4) * count / max;
          context.fillRect(index * step + series * step * .45 + 2, chart.height - height, step * .42, height);
        });
      });
      put("gray-stats", "平均灰度 " + original.mean + " → " + current.mean +
        " ｜到达黑端 " + current.black + " 像素（" + percent(current.black, pixels.length) +
        "）｜到达白端 " + current.white + " 像素（" + percent(current.white, pixels.length) + "）");
    }

    brightness.addEventListener("input", update);
    contrast.addEventListener("input", update);
    byId("gray-reset").addEventListener("click", () => {
      brightness.value = brightness.defaultValue;
      contrast.value = contrast.defaultValue;
      update();
    });
    update();
  }

  function matrix(id, rows, cols, label) {
    const table = document.createElement("table");
    table.className = "lab-matrix";
    table.setAttribute("aria-label", label);
    const body = table.createTBody();
    const cells = Array.from({ length: rows }, () => {
      const row = body.insertRow();
      return Array.from({ length: cols }, () => row.insertCell());
    });
    byId(id).append(table);
    return cells;
  }

  function convolutionLab() {
    const image = [
      [2, 2, 2, 2, 7, 7, 7],
      [2, 2, 2, 2, 7, 7, 7],
      [2, 2, 2, 2, 7, 7, 7],
      [2, 2, 2, 8, 7, 7, 7],
      [2, 2, 2, 2, 7, 7, 7],
      [2, 2, 2, 2, 7, 7, 7],
      [2, 2, 2, 2, 7, 7, 7],
    ];
    const kernels = {
      edge: { weights: [-1, 0, 1, -2, 0, 2, -1, 0, 1], divisor: 1 },
      mean: { weights: Array(9).fill(1), divisor: 9 },
      identity: { weights: [0, 0, 0, 0, 1, 0, 0, 0, 0], divisor: 1 },
    };
    const step = byId("conv-step");
    const choice = byId("conv-kernel");
    const previous = byId("conv-prev");
    const next = byId("conv-next");
    const playback = byId("conv-play");
    const input = matrix("conv-image", 7, 7, "输入像素");
    const weights = matrix("conv-weights", 3, 3, "卷积核权重");
    const features = matrix("conv-map", 5, 5, "输出特征图");
    let timer = null;

    input.forEach((row, y) => row.forEach((cell, x) => {
      const value = image[y][x];
      cell.textContent = value;
      cell.className = "pixel";
      cell.style.setProperty("--pixel", "hsl(0 0% " + (value * 10) + "%)");
      cell.style.setProperty("--pixel-text", value >= 5 ? "#111" : "#fff");
    }));

    function patchAt(index) {
      const row = Math.floor(index / 5);
      const col = index % 5;
      return image.slice(row, row + 3).flatMap(values => values.slice(col, col + 3));
    }

    function update() {
      const index = Number(step.value);
      const row = Math.floor(index / 5);
      const col = index % 5;
      const kernel = kernels[choice.value];
      const score = values => values.reduce((sum, value, i) => sum + value * kernel.weights[i], 0);
      const format = value => Number.isInteger(value) ? String(value) : value.toFixed(1);
      input.forEach((line, y) => line.forEach((cell, x) => {
        cell.classList.toggle("in-window", y >= row && y < row + 3 && x >= col && x < col + 3);
      }));
      weights.flat().forEach((cell, i) => {
        cell.textContent = kernel.divisor === 9 ? "1/9" : kernel.weights[i];
      });
      features.flat().forEach((cell, i) => {
        cell.textContent = i <= index ? format(score(patchAt(i)) / kernel.divisor) : "·";
        cell.classList.toggle("current", i === index);
      });
      const patch = patchAt(index);
      const expression = patch.map((value, i) => value + "×" + (kernel.weights[i] < 0 ? "(" + kernel.weights[i] + ")" : kernel.weights[i])).join(" + ");
      const sum = score(patch);
      const arithmetic = kernel.divisor === 1 ? expression + " = " + sum :
        "(" + expression + ") ÷ 9 = " + sum + "/9 ≈ " + format(sum / 9);
      put("conv-step-value", (index + 1) + " / 25");
      put("conv-equation", "输出第 " + (row + 1) + " 行、第 " + (col + 1) + " 列的计算为 " + arithmetic);
      previous.disabled = index === 0;
      next.disabled = index === 24;
    }

    function pause() {
      clearInterval(timer);
      timer = null;
      playback.setAttribute("aria-pressed", "false");
      playback.textContent = "播放";
    }

    function move(delta) {
      step.value = clamp(Number(step.value) + delta, 0, 24);
      update();
    }

    step.addEventListener("input", () => { pause(); update(); });
    choice.addEventListener("change", () => { pause(); update(); });
    previous.addEventListener("click", () => { pause(); move(-1); });
    next.addEventListener("click", () => { pause(); move(1); });
    playback.addEventListener("click", () => {
      if (timer !== null) {
        pause();
        return;
      }
      if (Number(step.value) === 24) {
        step.value = 0;
        update();
      }
      playback.setAttribute("aria-pressed", "true");
      playback.textContent = "暂停";
      timer = setInterval(() => {
        move(1);
        if (Number(step.value) === 24) pause();
      }, 620);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pause();
    });
    update();
  }

  function overlapLab() {
    const xInput = byId("mask-x");
    const yInput = byId("mask-y");
    const mode = byId("mask-mode");
    const reference = byId("mask-reference");
    const map = byId("mask-map");
    const align = byId("mask-align");
    const cols = 14;
    const rows = 10;
    const cellSize = 20;
    const palette = { hit: "#3b9273", missed: "#477dcc", extra: "#c4692e", background: "#19263a" };
    let drag = null;

    function inside(col, row, x, y, width, height) {
      return ((col + .5 - x) / width) ** 2 + ((row + .5 - y) / height) ** 2 <= 1;
    }

    function cell(context, col, row, color) {
      context.fillStyle = color;
      context.fillRect(col * cellSize, row * cellSize, cellSize - 1, cellSize - 1);
    }

    function update() {
      const x = Number(xInput.value);
      const y = Number(yInput.value);
      const empty = mode.value === "empty";
      const hasPrediction = mode.value === "same" || mode.value === "large";
      const rx = mode.value === "large" ? 4 : 3;
      const ry = mode.value === "large" ? 3 : 2;
      const truthContext = reference.getContext("2d");
      const mapContext = map.getContext("2d");
      const counts = { hit: 0, missed: 0, extra: 0, background: 0 };
      truthContext.clearRect(0, 0, reference.width, reference.height);
      mapContext.clearRect(0, 0, map.width, map.height);
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const truth = !empty && inside(col, row, 7, 5, 3, 2);
          const prediction = hasPrediction && inside(col, row, 7 + x, 5 + y, rx, ry);
          const kind = truth ? (prediction ? "hit" : "missed") : (prediction ? "extra" : "background");
          counts[kind] += 1;
          cell(truthContext, col, row, truth ? "#adbed4" : palette.background);
          cell(mapContext, col, row, palette[kind]);
        }
      }
      const { hit, missed, extra } = counts;
      const union = hit + missed + extra;
      const area = union + hit;
      const dice = area ? 2 * hit / area : 1;
      const iou = union ? hit / union : 1;
      put("mask-x-value", signed(x));
      put("mask-y-value", signed(y));
      put("mask-hit", hit);
      put("mask-missed", missed);
      put("mask-extra", extra);
      put("mask-stats", area ?
        "Dice = " + (2 * hit) + " ÷ " + area + " = " + dice.toFixed(3) +
        " ｜ IoU = " + hit + " ÷ " + union + " = " + iou.toFixed(3) :
        "两边都为空。按本课约定，Dice = 1，IoU = 1。");
      xInput.disabled = yInput.disabled = align.disabled = !hasPrediction;
    }

    xInput.addEventListener("input", update);
    yInput.addEventListener("input", update);
    mode.addEventListener("change", update);
    align.addEventListener("click", () => {
      xInput.value = yInput.value = 0;
      update();
    });

    map.addEventListener("pointerdown", (event) => {
      if (xInput.disabled || drag || event.button !== 0) return;
      const bounds = map.getBoundingClientRect();
      const col = Math.floor((event.clientX - bounds.left) * cols / bounds.width);
      const row = Math.floor((event.clientY - bounds.top) * rows / bounds.height);
      const large = mode.value === "large";
      if (!inside(col, row, 7 + Number(xInput.value), 5 + Number(yInput.value), large ? 4 : 3, large ? 3 : 2)) return;
      drag = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
        offsetX: Number(xInput.value), offsetY: Number(yInput.value) };
      map.setPointerCapture(event.pointerId);
      map.dataset.dragging = "";
    });

    map.addEventListener("pointermove", (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      const bounds = map.getBoundingClientRect();
      xInput.value = drag.offsetX + Math.round((event.clientX - drag.startX) * cols / bounds.width);
      yInput.value = drag.offsetY + Math.round((event.clientY - drag.startY) * rows / bounds.height);
      update();
    });

    map.addEventListener("lostpointercapture", () => {
      drag = null;
      delete map.dataset.dragging;
    });
    update();
  }

  function unetLab() {
    const stages = [
      { name: "编码 1", channels: 8, size: 64, detail: "输入 1×64×64。第一组卷积保持空间尺寸，得到 8 个通道。保留这份特征供后续解码使用。" },
      { name: "编码 2", channels: 16, size: 32, detail: "对编码 1 做 2×2 最大池化，高和宽减半。卷积把通道数从 8 提到 16。" },
      { name: "瓶颈", channels: 32, size: 16, detail: "再次做 2×2 最大池化。得到 16×16 的空间网格，再用卷积输出 32 个通道。" },
      { name: "解码 2", channels: 16, size: 32, source: 1, detail: "转置卷积把瓶颈特征变为 16×32×32。拼接后，解码卷积块输出 16 个通道。" },
      { name: "解码 1", channels: 8, size: 64, source: 0, detail: "转置卷积把解码 2 的特征变为 8×64×64。拼接后，解码卷积块输出 8 个通道。" },
      { name: "输出层", channels: 1, size: 64, detail: "1×1 卷积把每个位置的 8 个通道合成一个前景分数。训练脚本在评估时将分数转为概率，再用 0.5 生成二值掩膜。" },
    ];
    const timeline = byId("unet-step");
    const skip = byId("unet-skip");
    const previous = byId("unet-prev");
    const next = byId("unet-next");
    const shape = (channels, size) => channels + " × " + size + " × " + size;
    const buttons = stages.map((stage, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const thumbnail = document.createElement("span");
      const dimensions = document.createElement("span");
      button.type = "button";
      thumbnail.className = "tensor-size";
      thumbnail.setAttribute("aria-hidden", "true");
      thumbnail.style.setProperty("--tensor-side", stage.size / 2 + "px");
      dimensions.textContent = shape(stage.channels, stage.size);
      button.append(thumbnail, stage.name, dimensions);
      button.addEventListener("click", () => { timeline.value = index; update(); });
      item.append(button);
      byId("unet-graph").append(item);
      return button;
    });

    function update() {
      const index = Number(timeline.value);
      const stage = stages[index];
      const hasSource = stage.source !== undefined;
      buttons.forEach((button, i) => {
        if (i === index) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
        button.parentElement.toggleAttribute("data-source", skip.checked && hasSource && stage.source === i);
      });
      put("unet-step-value", (index + 1) + " / " + stages.length);
      put("unet-shape", stage.name + " · 输出 " + shape(stage.channels, stage.size));
      put("unet-detail", stage.detail);
      const branch = byId("unet-branch");
      branch.hidden = !hasSource;
      if (hasSource) {
        const source = stages[stage.source];
        branch.textContent = skip.checked ?
          "虚线标出" + source.name + "。拼接输入为 " + stage.channels + " + " + source.channels +
          " 个通道，得到 " + shape(stage.channels + source.channels, stage.size) + "。" :
          "当前展示拼接前的上采样分支，尺寸为 " + shape(stage.channels, stage.size) + "。";
      }
      previous.disabled = index === 0;
      next.disabled = index === stages.length - 1;
    }

    timeline.addEventListener("input", update);
    skip.addEventListener("change", update);
    previous.addEventListener("click", () => { timeline.stepDown(); update(); });
    next.addEventListener("click", () => { timeline.stepUp(); update(); });
    update();
  }

  function splitLab() {
    const seed = byId("split-seed");
    const method = byId("split-method");
    const inspected = byId("split-frame");
    const grid = byId("split-grid");
    // A fixed balanced cohort. Fingerprint order and assigned class are unrelated by design.
    const patients = [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1].map((label, id) => ({ id, label }));
    const frames = patients.flatMap(patient => [-.09, -.03, .03, .09].map((noise, index) => ({
      patient: patient.id,
      label: patient.label,
      tag: "P" + String(patient.id + 1).padStart(2, "0") + " · 帧 " + (index + 1),
      index,
      feature: patient.id + noise,
      id: patient.id * 4 + index,
    })));
    let active;

    function shuffled(items, random) {
      const output = items.slice();
      for (let i = output.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [output[i], output[j]] = [output[j], output[i]];
      }
      return output;
    }

    function evaluate(grouped, value) {
      let state = value;
      const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      const candidates = grouped ? patients : frames;
      const holdout = new Set([0, 1].flatMap(label =>
        shuffled(candidates.filter(item => item.label === label), random)
          .slice(0, grouped ? 2 : 8)
          .map(item => item.id)
      ));
      const test = item => holdout.has(grouped ? item.patient : item.id);
      const train = frames.filter(item => !test(item));
      const queries = frames.filter(test);
      const seenPatients = new Set(train.map(frame => frame.patient));
      const pairs = queries.map(query => {
        let nearest = train[0];
        for (const candidate of train) {
          if (Math.abs(query.feature - candidate.feature) < Math.abs(query.feature - nearest.feature)) {
            nearest = candidate;
          }
        }
        return { query, nearest, seen: seenPatients.has(query.patient) };
      });
      return {
        correct: pairs.filter(({ query, nearest }) => query.label === nearest.label).length,
        seen: pairs.filter(pair => pair.seen).length,
        testIds: new Set(queries.map(query => query.id)),
        sharedPatients: new Set(pairs.filter(pair => pair.seen).map(pair => pair.query.patient)),
        pairs,
      };
    }

    function trace() {
      const { query, nearest, seen } = active.pairs[inspected.selectedIndex];
      for (const badge of grid.querySelectorAll("[data-frame-id]")) {
        badge.classList.toggle("lab-selected", Number(badge.dataset.frameId) === query.id ||
          Number(badge.dataset.frameId) === nearest.id);
      }
      put("split-story", query.tag + "（类别 " + query.label + "，纹理编号 " + query.feature.toFixed(2) +
        "）匹配到 " + nearest.tag + "（类别 " + nearest.label + "，纹理编号 " + nearest.feature.toFixed(2) +
        "），" + (seen ? "来自同一患者" : "来自其他患者") +
        "，预测" + (query.label === nearest.label ? "正确。" : "错误。"));
    }

    function update() {
      const value = Number(seed.value);
      const frameResult = evaluate(false, value);
      const patientResult = evaluate(true, value);
      const choosePatient = method.value === "patient";
      active = choosePatient ? patientResult : frameResult;
      put("split-seed-value", value);
      [["frame", frameResult], ["patient", patientResult]].forEach(([key, result]) => {
        const total = result.pairs.length;
        put("split-" + key + "-accuracy", result.correct + "/" + total + " · " + percent(result.correct, total));
        put("split-" + key + "-seen", result.seen + "/" + total);
        byId("split-" + key + "-row").setAttribute("aria-current", String(result === active));
      });
      const current = inspected.value;
      inspected.replaceChildren(...active.pairs.map(({ query }) => new Option(query.tag, String(query.id))));
      if (active.testIds.has(Number(current)) && current !== "") inspected.value = current;
      grid.replaceChildren(...patients.map(patient => {
        const row = document.createElement("div");
        const label = document.createElement("span");
        row.className = "lab-patient";
        row.toggleAttribute("data-seen", active.sharedPatients.has(patient.id));
        label.textContent = "P" + String(patient.id + 1).padStart(2, "0") + " · 类 " + patient.label;
        row.append(label);
        frames.filter(frame => frame.patient === patient.id).forEach(frame => {
          const badge = document.createElement("span");
          const isTest = active.testIds.has(frame.id);
          badge.className = isTest ? "lab-frame lab-test" : "lab-frame";
          badge.dataset.frameId = frame.id;
          badge.textContent = (isTest ? "测" : "训") + (frame.index + 1);
          badge.title = frame.tag + (isTest ? " · 测试" : " · 训练");
          row.append(badge);
        });
        return row;
      }));
      trace();
    }

    seed.addEventListener("input", update);
    method.addEventListener("change", update);
    inspected.addEventListener("change", trace);
    update();
  }

  grayLab();
  convolutionLab();
  overlapLab();
  unetLab();
  splitLab();
})();
