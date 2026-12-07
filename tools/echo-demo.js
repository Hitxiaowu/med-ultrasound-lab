(() => {
  const demo = document.getElementById("echo-demo");
  const canvas = document.getElementById("echo-view");
  const context = canvas.getContext("2d");
  if (!context) return;
  const time = document.getElementById("echo-time");
  const strength = document.getElementById("echo-strength");
  const reading = document.getElementById("echo-reading");

  // 固定背景让读者能单独观察回声位置和亮度，颗粒仅作示意。
  const field = document.createElement("canvas");
  field.width = 160;
  field.height = 144;
  const background = field.getContext("2d");
  const image = background.createImageData(field.width, field.height);
  let seed = 42;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const level = 4 + (seed >>> 28);
    image.data.set([level, level + 4, level + 7, 255], i);
  }
  background.putImageData(image, 0, 0);
  context.scale(2, 2);
  context.font = '13px "Microsoft YaHei", sans-serif';
  context.textBaseline = "middle";
  function draw(depth, gray) {
    context.clearRect(0, 0, 360, 224);
    context.drawImage(field, 49, 38, 256, 168);
    context.fillStyle = "#d4e4ec";
    context.textAlign = "center";
    context.fillText("探头", 177, 13);
    context.fillRect(128, 26, 98, 7);
    context.fillStyle = "#65dac9";
    context.fillRect(128, 33, 98, 3);
    context.textAlign = "right";
    context.fillStyle = "#b8ccdb";
    context.fillText("厘米", 39, 15);
    for (let cm = 0; cm <= 6; cm++) {
      const y = 38 + cm * 28;
      context.fillText(cm, 34, y);
      context.fillRect(40, y, 9, 1);
    }
    // 纵轴每厘米占 28 个绘图单位，亮点中心的灰度与读数一致。
    const y = 38 + depth * 28;
    context.fillStyle = "#67d9ca";
    for (let z = 41; z < y - 9; z += 6) context.fillRect(176, z, 1, 3);
    context.fillRect(49, y, 105, 1);
    context.fillRect(200, y, 105, 1);
    context.textAlign = "left";
    context.fillText(depth.toFixed(2), 310, y);
    const glow = context.createRadialGradient(177, y, 3, 177, y, 14);
    glow.addColorStop(0, "rgb(" + gray + " " + gray + " " + gray + ")");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(162, y - 15, 30, 30);
  }

  // 分步展示发射与接收，箭头分开放置以便辨认往返方向。
  const trip = document.getElementById("echo-trip");
  const note = document.getElementById("trip-note");
  let phase = 0;
  function update(reset = true) {
    if (reset) phase = 0;
    note.hidden = !phase;
    trip.textContent = ["分步看往返", "看回声返回", "回到读数"][phase];
    // 1,540 米/秒相当于每微秒 0.154 厘米，往返路程除以二。
    const depth = 0.154 * Number(time.value) / 2;
    const gray = Math.round(255 * Number(strength.value) / 100);
    document.getElementById("echo-delay").value = time.value + " 微秒";
    document.getElementById("echo-level").value = strength.value + "%";
    time.setAttribute("aria-valuetext", time.value + " 微秒");
    strength.setAttribute("aria-valuetext", strength.value + "%");
    reading.textContent = "深度约 " + depth.toFixed(2) + " 厘米，亮点灰度 " + gray + " / 255。";
    draw(depth, gray);
    if (phase) {
      const y = 38 + depth * 28;
      const x = phase === 1 ? 161 : 193;
      const end = phase === 1 ? y : 38;
      const tail = phase === 1 ? 38 : y;
      const delta = phase === 1 ? -7 : 7;
      context.beginPath();
      context.moveTo(x, tail);
      context.lineTo(x, end);
      context.lineTo(x-4, end+delta);
      context.moveTo(x, end);
      context.lineTo(x+4, end+delta);
      context.strokeStyle = "#ffca76";
      context.lineWidth = 2;
      context.stroke();
      note.textContent = phase === 1 ?
        "① 探头发出声波。到达反射点用时 " + time.value/2 + " 微秒。" :
        "② 一部分声波沿原路返回，又用 " + time.value/2 + " 微秒。探头计到的 " + time.value + " 微秒包含两程。";
    }
  }
  trip.addEventListener("click", () => { phase = (phase + 1) % 3; update(false); });
  time.addEventListener("input", update);
  strength.addEventListener("input", update);
  document.getElementById("echo-double").addEventListener("click", () => {
    time.value = 52;
    update();
  });
  document.getElementById("echo-reset").addEventListener("click", () => {
    time.value = time.defaultValue;
    strength.value = strength.defaultValue;
    update();
  });
  update();
  demo.hidden = false;
})();
