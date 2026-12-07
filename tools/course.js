(() => {
  "use strict";
  const el=id=>document.getElementById(id);
  const main=el("top");
  const ids=syllabus.map(row=>row.id);
  const stages=[
    ["认识医学影像",ids.slice(0,5)],
    ["理解数字图像",ids.slice(5,10)],
    ["学会图像处理",[...ids.slice(10,15),"lab-gray","lab-convolution","roi-quiz"]],
    ["理解人工智能",[...ids.slice(15),"lab-split","lab-overlap","lab-unet"]],
    ["运行代码与实验",["ch00","ch01","ch02","ch03","ch04","ch05","ch06"]],
    ["完成独立项目",["ch07"]]
  ];
  const names={
    "lab-gray":"灰度与直方图",
    "lab-convolution":"卷积核滑动", "roi-quiz":"读图挑战", "primer-c":"C01 从例子中学习",
    "lab-split":"数据泄漏", "lab-overlap":"分割评分", "lab-unet":"U-Net 尺寸变化",
    ch00:"00 首次运行",ch01:"01 核对标注",ch02:"02 纹理分类",ch03:"03 切面分类",
    ch04:"04 图像分割",ch05:"05 目标检测",ch06:"06 视频分析",ch07:"07 对照报告"
  };
  // 宽屏随课提示，移动端仍可从课前工具栏查询全部术语。
  const guide={
    a01:["分清投影和分层观察。","把两枚圆片错开，再分别查看前层、后层。","投影","basics"],
    basics:["用回声时间解释深度。","固定幅度，把往返时间从 26 调到 52 微秒。","回声","a01"],
    "primer-b":["由行列号找到像素。","向右移动一格，观察哪个编号变化。","像素","case-error"],
    "case-error":["区分漏画和多画。","预测改向左偏，去哪一边找漏画？","掩膜","primer-b"],
    "filter-intro":["比较两种平滑方法。","把中心值调到 255，再比较中值和均值。","中值","lab-convolution"],
    "lab-gray":["解释直方图的变化。","增大亮度，观察最右侧一组计数。","灰度","primer-b"],
    "lab-convolution":["看懂局部像素怎样产生输出。","选均值平滑，再前进一步。","中值","filter-intro"],
    "roi-quiz":["比较两幅图的明暗跳变。","沿着一行读，比较相邻格子。","灰度","primer-c"],
    "primer-c":["用新样本检验学到的规则。","先记下训练损失，再打开两张测试图。","阈值","ch00"],
    "lab-split":["理解相邻图像泄漏。","改变划分方法，看哪些组跨越了两边。","数据泄漏","ch03"],
    "lab-overlap":["判断区域重合程度。","让两个中心对齐，再改变区域大小。","Dice","case-error"],
    "lab-unet":["追踪网络中的图像尺寸。","对比拼接前后的通道数。","CNN","ch04"],
    ch00:["看懂第一张成绩单。","找出真细、猜粗的那一格。","混淆矩阵","primer-c"],
    ch01:["复算前景占比。","检查轮廓和原图是否对齐。","ROI","primer-b"],
    ch02:["比较两套特征。","哪一种误判减少得更多？","特征","roi-quiz"],
    ch03:["从测试结果追查一张错图。","核对参考类别和模型预测。","CNN","lab-split"],
    ch04:["理解分割指标。","查分数最低的一行，再核对叠图。","Dice","lab-overlap"],
    ch05:["理解检测框的匹配规则。","同一个偏移为什么会增加两种错误？","IoU","case-error"],
    ch06:["同时比较速度和检测质量。","确认两种设置处理了相同数量的帧。","阈值","ch05"],
    ch07:["解释加入纹理后的改判。","从报告中找一张由对变错的图。","测试集","ch02"]
  };
  syllabus.forEach(({id,name,goal,tip,term},i)=>{
    names[id]=name;
    guide[id]=[goal,tip,term,ids[i-1]||ids[1]];
  });
  const all=stages.flatMap(([,ids])=>ids);
  const routes=[
    ["从成像原理开始，完成四个浏览器阶段后，再安装 Python 跑实验。",all],
    ["从像素与标注学起，重点练习图像处理、分类和分割。",
      ["primer-b","b05","b06","filter-intro","case-error","primer-c","c13","c14","c15","ch00","ch01","ch02","ch04","ch07"]],
    ["从成像和切面入手，重点练习按患者划分数据和解释像素误差。",
      ["a01","a02","basics","a04","primer-b","b09","case-error","primer-c","c10","c11","c13","c14","c15","ch00","ch01","ch02","ch03","ch04","ch07"]],
    ["先核对数据划分与评价方法，再运行两套模型，完成可复算的对照报告。",
      ["lab-split","lab-overlap","c12","c13","c15","ch00","ch01","ch02","ch07"]]
  ];
  const practiceIds=ids;
  const params=["echo-time","echo-strength","slice-angle","slice-camera","disk-distance","spike"];
  const storageKey="ultrasound-study-v1";
  const empty=()=>({version:1, route:0, done:[], saved:[], last:"", answers:{}, sliders:{}});
  function validate(record) {
    if (!record || record.version!==1 || !Number.isInteger(record.route) || !routes[record.route]) throw Error();
    const clean=empty();
    clean.route=record.route;
    for (const field of ["done","saved"]) {
      if (!Array.isArray(record[field]) || !record[field].every(id=>all.includes(id))) throw Error();
      clean[field]=[...new Set(record[field])];
    }
    if (record.last!=="" && !all.includes(record.last)) throw Error();
    clean.last=record.last;
    for (const field of ["answers","sliders"]) {
      if (!record[field] || typeof record[field]!=="object" || Array.isArray(record[field])) throw Error();
    }
    for (const [key,answer] of Object.entries(record.answers)) {
      if (!practiceIds.some(id=>key===id+"-0" || key===id+"-1") ||
          typeof answer.first!=="boolean" || typeof answer.passed!=="boolean" ||
          (answer.first && !answer.passed)) throw Error();
      clean.answers[key]={first:answer.first,passed:answer.passed};
    }
    for (const [id,value] of Object.entries(record.sliders)) {
      if (!params.includes(id) || !Number.isInteger(value) || value<+el(id).min || value>+el(id).max) throw Error();
      clean.sliders[id]=value;
    }
    return clean;
  }

  let state=empty();
  try {
    const previous=localStorage.getItem(storageKey);
    if (previous) state=validate(JSON.parse(previous));
    else {
      const legacy=(localStorage.getItem("handbook-last-section")||"").slice(1);
      if (all.includes(legacy)) state.last=legacy;
    }
  } catch { el("storage-note").hidden=false; }
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(state));
      if (state.last) localStorage.setItem("handbook-last-section","#"+state.last);
      else localStorage.removeItem("handbook-last-section");
    } catch { el("storage-note").hidden=false; }
  }
  function restoreValues() {
    for (const id of params) {
      const control=el(id);
      control.value=state.sliders[id] ?? control.defaultValue;
      control.dispatchEvent(new Event("input"));
    }
  }
  restoreValues();
  function rememberValues() {
    for (const id of params) state.sliders[id]=+el(id).value;
    save();
  }
  params.forEach(id=>el(id).addEventListener("change",rememberValues));
  for (const id of ["echo-double","echo-reset","slice-reset","angles","reset-disks","separate-disks","method"]) {
    el(id).addEventListener("click",rememberValues);
  }
  main.addEventListener("course-answer",({detail})=>{
    const key=detail.id+"-"+detail.index;
    const answer=state.answers[key] ?? {first:detail.correct,passed:false};
    answer.passed ||= detail.correct;
    state.answers[key]=answer;
    save();
  });

  function unitLink(id) {
    const link=document.createElement("a");
    link.href="#"+id;
    link.textContent=(state.done.includes(id)?"✓ ":"")+names[id];
    if (state.done.includes(id)) link.className="finished";
    return link;
  }
  function renderMap() {
    const [hint,order]=routes[state.route];
    const finished=order.filter(id=>state.done.includes(id)).length;
    el("route-progress").textContent="已完成 "+finished+" / "+order.length+" 课";
    el("route-hint").textContent=hint;
    [...el("paths").children].forEach((button,i)=>button.setAttribute("aria-pressed",i===state.route));
    const start=order.find(id=>!state.done.includes(id));
    el("start-route").href="#"+(start || order[0]);
    el("start-route").textContent=!start ? "从头复习 →" : finished ? "继续路线 →" : "开始第一课 →";
    const resume=el("resume-reading");
    resume.hidden=!state.last;
    if (state.last) {
      resume.href="#"+state.last;
      resume.textContent="上次学到 · "+names[state.last];
    }
    const list=el("stages");
    list.replaceChildren();
    stages.forEach(([title,ids],i)=>{
      const included=ids.filter(id=>order.includes(id));
      const more=ids.filter(id=>!order.includes(id));
      const row=document.createElement("div");
      row.className="map-row";
      row.innerHTML='<span class="stage-index">0'+(i+1)+'</span><b>'+title+'</b>';
      const links=document.createElement("div");
      links.className="unit-links";
      included.forEach(id=>links.append(unitLink(id)));
      if (more.length) {
        const details=document.createElement("details");
        details.innerHTML="<summary>选修 "+more.length+" 课</summary>";
        more.forEach(id=>details.append(unitLink(id)));
        links.append(details);
      }
      const status=document.createElement("small");
      if (included.length) {
        const count=included.filter(id=>state.done.includes(id)).length;
        status.textContent=count===included.length?"已完成":included.includes(start)?"下一步":count+" / "+included.length;
      } else status.textContent="可跳过";
      row.classList.toggle("current-stage",included.includes(start));
      row.append(links,status);
      list.append(row);
    });
  }
  [...el("paths").children].forEach((button,i)=>button.onclick=()=>{
    state.route=i;
    save();
    renderMap();
  });
  function renderLearning() {
    el("learning-summary").textContent="全部课程已完成 "+state.done.length+" / "+all.length+" 课，收藏 "+state.saved.length+" 课。";
    const list=el("learning-items");
    list.replaceChildren();
    for (const [label,ids] of [["最近学习",state.last?[state.last]:[]],["我的收藏",state.saved],["已完成",state.done]]) {
      if (!ids.length) continue;
      const heading=document.createElement("h3");
      heading.textContent=label;
      const links=document.createElement("div");
      links.className="unit-links";
      ids.forEach(id=>links.append(unitLink(id)));
      list.append(heading,links);
    }
    const scores=el("practice-scores");
    scores.replaceChildren();
    practiceIds.forEach(id=>{
      const answers=[0,1].map(i=>state.answers[id+"-"+i]).filter(Boolean);
      const passed=answers.filter(a=>a.passed).length;
      const rate=answers.length ? Math.round(100*answers.filter(a=>a.first).length/answers.length)+"%" : "待作答";
      const row=document.createElement("p");
      const link=unitLink(id);
      link.href="#check-"+id;
      row.append(link,"　首次答对率 "+rate+" · 已掌握 "+passed+" / 2");
      scores.append(row);
    });
  }

  el("export-record").onclick=()=>{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
    link.download="超声课程学习记录.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  };
  function replaceRecord(record) {
    state=record;
    save();
    restoreValues();
    // 清掉内存中的答题界面，避免新旧记录混在一起。
    if (el("storage-note").hidden) location.reload();
    else { renderMap(); renderLearning(); }
  }
  el("import-record").onclick=()=>el("record-file").click();
  el("record-file").onchange=async event=>{
    const file=event.target.files[0];
    event.target.value="";
    if (!file) return;
    try {
      if (file.size>65536) throw Error();
      const imported=validate(JSON.parse(await file.text()));
      if (confirm("用文件中的学习记录替换本机记录？")) replaceRecord(imported);
    } catch {
      el("record-message").textContent="文件格式有误。请选择本课程导出的 JSON 学习记录。";
    }
  };
  el("clear-record").onclick=()=>{
    if (confirm("清空进度、收藏、练习记录和已保存的滑块数值？")) replaceRecord(empty());
  };

  const footer=el("lesson-footer");
  el("unit-end").append(footer);
  const sections=[...main.querySelectorAll(":scope > section")];
  const labs=[...el("interactive-labs").querySelectorAll("article.lab")];
  let current="", full=false;
  let switchTarget="";
  function updateTools() {
    const [goal,tip,term,related]=guide[current];
    el("rail-goal").textContent=goal;
    el("rail-tip").textContent=tip;
    el("rail-word").dataset.term=term;
    el("rail-word").textContent="查术语 · "+term;
    el("rail-link").href="#"+related;
    el("rail-link").textContent="关联课 · "+names[related];
    const sequence=routes[state.route][1];
    const order=sequence.includes(current)?sequence:all;
    const index=order.indexOf(current);
    el("unit-progress").textContent=(order===all && state.route!==0?"全部课程":"本路线")+"　"+(index+1)+" / "+order.length;
    const done=state.done.includes(current), saved=state.saved.includes(current);
    el("favorite").textContent=saved?"★ 已收藏":"☆ 收藏";
    el("favorite").setAttribute("aria-pressed",saved);
    el("complete-unit").textContent=done?"✓ 已完成 · 撤销":"标记完成";
    el("complete-unit").setAttribute("aria-pressed",done);
    const prev=order[index-1], next=order[index+1];
    el("prev-unit").href="#"+(prev||"map");
    el("prev-unit").textContent=prev?"← "+names[prev]:"← 学习地图";
    el("next-unit").href="#"+(next||"learning");
    el("next-unit").textContent=next?names[next]+" →":"查看学习记录 →";
  }
  for (const [button,field] of [["favorite","saved"],["complete-unit","done"]]) {
    el(button).onclick=()=>{
      if (!current) return;
      if (state[field].includes(current)) state[field]=state[field].filter(id=>id!==current);
      else state[field].push(current);
      save();
      updateTools();
      renderMap();
    };
  }

  function navigate() {
    let hash;
    try {hash=decodeURIComponent(location.hash.slice(1));} catch {hash="top";}
    if (hash==="all") full=true;
    if (["","top","map","learning"].includes(hash)) full=false;
    const target=el(hash);
    const section=target?.closest("main > section");
    const lab=target?.closest("article.lab");
    const home=!full && !section;
    current=lab?.id || (all.includes(section?.id)?section.id:"");
    document.body.classList.toggle("home-mode",home);
    document.body.classList.toggle("reading-all",full);
    el("course-home").hidden=!home && !full;
    sections.forEach(item=>{
      item.hidden=full ? item.id==="learning" : item!==section;
    });
    labs.forEach(item=>item.hidden=!full && !!lab && item!==lab);
    Studio.activate();
    el("lesson-tools").hidden=home || section?.id==="learning";
    footer.hidden=!current || full;
    el("guide-rail").hidden=footer.hidden;
    el("read-full").textContent=full?"按课阅读":"完整阅读";
    el("read-full").href=full?"#"+(current || state.last || "a01"):"#all";
    if (current) {
      state.last=current;
      save();
      updateTools();
    } else el("unit-progress").textContent="";
    el("favorite").hidden=!current || full;
    el("unit-progress").hidden=full;


    if (section?.id==="learning") renderLearning();
    renderMap();
    for (const link of document.querySelectorAll(".sidebar nav a")) {
      const active=link.hash==="#"+(section?.id||"top");
      link.classList.toggle("active",active);
      if (active) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    }
    const activeLink=document.querySelector(".sidebar nav a.active");
    if(activeLink){
      const sidebar=activeLink.closest(".sidebar");
      sidebar.scrollTop=activeLink.offsetTop-sidebar.clientHeight/3;
    }
    if (target && section) {
      for (let node=target; node && node!==section; node=node.parentElement) {
        if (node.tagName==="DETAILS") node.open=true;
      }
    }
    document.body.classList.toggle("has-unit", !!current && !full);
    let destination=null;
    if (switchTarget) destination=el(switchTarget);
    else if (hash==="map") destination=el("map");
    else if (section && target!==section && !lab) destination=target;
    else if (full && target && section) destination=target;
    switchTarget="";
    const heading=(section||el("course-home")).querySelector("h1,h2");
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    if (destination) destination.scrollIntoView({behavior:"instant",block:"start"});
    else window.scrollTo({top:0,behavior:"instant"});
  }
  el("read-full").onclick=event=>{
    if (!full) {
      switchTarget=current;
      return;
    }
    full=false;
    if (event.currentTarget.hash===location.hash) {
      event.preventDefault();
      navigate();
    }
  };
  // 直接加载旧链接时，浏览器的默认锚点滚动可能盖住课前工具栏。
  window.addEventListener("load",()=>{
    if (current && location.hash==="#"+current && !full) window.scrollTo({top:0,behavior:"instant"});
  });
  window.addEventListener("hashchange", navigate);
  navigate();
})();

// 把第 01 章的合成样本按扇形排布，首页只做示意。
(() => {
  const canvas=document.getElementById("home-scan");
  const context=canvas.getContext("2d");
  const source=atob(document.getElementById("gray-source").dataset.pixels);
  const frame=context.createImageData(canvas.width,canvas.height);
  for (let y=0;y<480;y++) {
    for (let x=0;x<800;x++) {
      const dx=x-400, dy=y+44;
      const angle=Math.atan2(dx,dy), radius=Math.hypot(dx,dy);
      if (Math.abs(angle)>.85 || radius<85 || radius>=478) continue;
      const column=Math.floor((angle+.85)*200/1.7);
      const row=Math.floor((radius-85)*160/393);
      const value=Math.max(0,(source.charCodeAt(row*200+column)-39)*1.55);
      const i=(y*800+x)*4;
      frame.data[i]=value*.87;
      frame.data[i+1]=value*1.04;
      frame.data[i+2]=value*1.09;
      frame.data[i+3]=255;
    }
  }
  context.putImageData(frame,0,0);
  context.strokeStyle="#65e2d6";
  context.lineWidth=2;
  context.setLineDash([5,8]);
  context.beginPath();
  context.moveTo(400,38);
  context.lineTo(400,437);
  context.stroke();
  context.setLineDash([]);
  for (const x of [328,494]) {
    context.beginPath();
    context.moveTo(x-11,248);
    context.lineTo(x+11,248);
    context.moveTo(x,237);
    context.lineTo(x,259);
    context.stroke();
  }
})();
