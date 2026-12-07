(()=>{
  const {modules,W,H,N,raw,ref,clip,node,paint,pointer,noise,filter,metrics,noises,filters,f,download}=Studio;
  function otsu(hist){
    let total=0,sum=0,n=0,best=-1,t=0;
    hist.forEach((count,i)=>total+=i*count);
    hist.forEach((count,i)=>{sum+=count*i;n+=count;
      if(n&&n<N){const score=n*(N-n)*(sum/n-(total-sum)/(N-n))**2;if(score>best){best=score;t=i;}}});
    return t;
  }
  function morph(src,op){
    function run(s,dilate){
      return s.map((_,i)=>{const x=i%W,y=Math.floor(i/W);
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const p=x+dx<0||x+dx>=W||y+dy<0||y+dy>=H?0:s[i+dy*W+dx];
          if(p===dilate)return dilate;
        }return 1-dilate;});
    }
    if(!op)return src;
    const first=run(src,op===2||op===4?1:0);return op<3?first:run(first,op===3?1:0);
  }
  function score(mask,truth){
    let tp=0,fp=0,fn=0;
    mask.forEach((p,i)=>{if(p&&truth[i])tp++;else if(p)fp++;else if(truth[i])fn++;});
    const union=tp+fp+fn;
    return {tp,fp,fn,dice:union?2*tp/(union+tp):1,iou:union?tp/union:1};
  }
  const fmt=r=>"命中 "+r.tp+" · 漏选 "+r.fn+" · 多选 "+r.fp+" · Dice "+f(r.dice,3)+" · IoU "+f(r.iou,3);
  function exportHTML(name,text,canvases){
    const safe=text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    download(name+".html",'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+name+'</title><body style="max-width:850px;margin:auto;padding:5%;color:#173c47;font:16px/1.7 sans-serif"><h1>'+name+'</h1><p>医学超声图像实验室 v0.16 · 合成样本，仅供教学</p>'+canvases.map(c=>'<figure><figcaption>'+c.getAttribute("aria-label")+'</figcaption><img style="width:100%;max-width:460px" src="'+c.toDataURL()+'"></figure>').join("")+'<pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+safe+'</pre></body></html>',"text/html;charset=utf-8");
  }
  Object.assign(Studio,{score,exportHTML});
  modules.B10=a=>{
    const {v}=a;
    a.note("任务二 · 用同一合成样本和随机种子比较两条流程，画出暗区（手画 Dice 至少 0.5），尝试让自动 Dice 达到 0.75。青色为命中，橙色为漏选，粉色为多选。");
    a.controls([["sample","样本",["课程暗区","圆形","双目标"]],["contrast","对比度",.3,1.5,1,.1],["seed","随机种子",1,99,42],["kind","噪声",noises,1],["level","扰动强度",0,50,8],["op","滤波器",filters,1],["gain","亮度",-80,80,0]]);
    let steps=[0,1,2],enabled=[true,true,true],hand=new Uint8Array(N),undo=[],redo=[],poly=[],start,base,previous,report,slots=[],clean,processed,truth,mask;
    const past=[],future=[];
    const snapshot=()=>({steps:[...steps],enabled:[...enabled]});
    const saveFlow=()=>{past.push(snapshot());future.length=0;};
    function moveFlow(from,to){if(from.length){to.push(snapshot());({steps,enabled}=from.pop());renderSteps();}}
    const labels=["加噪","滤波","调亮"],list=a.add("div",null,"log");
    function renderSteps(){
      list.replaceChildren();steps.forEach((key,i)=>{
        const b=node("button",list,(i+1)+" "+labels[key]+(enabled[key]?" ✓":" 已跳过"));b.setAttribute("aria-pressed",enabled[key]);
        b.onclick=()=>{saveFlow();enabled[key]=!enabled[key];renderSteps();a.draw();};
        const move=node("button",list,"↑");move.disabled=!i;move.setAttribute("aria-label","前移"+labels[key]);
        move.onclick=()=>{saveFlow();[steps[i-1],steps[i]]=[key,steps[i-1]];renderSteps();a.draw();};
      });
    }
    renderSteps();
    a.buttons({"撤销步骤调整":()=>moveFlow(past,future),"重做步骤调整":()=>moveFlow(future,past)});
    a.controls([["mode","自动分割",["大津法","手动阈值"]],["cut","前景灰度上限",0,255,80],["morph","形态学",["无","腐蚀","膨胀","开运算","闭运算"]],["tool","手动绘制",["椭圆","矩形","多边形","画笔","橡皮擦"]],["brush","笔半径",1,16,5],["zoom","放大倍数",1,4,1],["wipe","原图占比 %",0,100,45],["view","误差对照",["自动与参考","手画与参考","自动与手画","参考掩膜","自动掩膜"]]]);
    const c=a.pane("原图 ← 分隔线 → 处理后",W,H),d=a.pane("在此绘制 · 放大后可滚动",W,H),e=a.pane("对照结果",W,H),hist=a.pane("灰度直方图 · 青线为阈值",256,120,true);
    a.note("拖动画椭圆或矩形。多边形逐点点击，最后点闭合。点步骤名可停用，箭头可换序。修改样本会清空当前绘制和对照。");
    const remember=()=>{undo.push(hand.slice());if(undo.length>30)undo.shift();redo=[];};
    function fill(fn){for(let i=0;i<N;i++)if(fn(i%W,Math.floor(i/W)))hand[i]=1;}
    function close(){
      if(poly.length<3)return;
      remember();fill((x,y)=>{let inside=false;
        poly.forEach(([u,w],i)=>{const [p,q]=poly[(i+1)%poly.length];if((w>y)!==(q>y)&&x<(p-u)*(y-w)/(q-w)+u)inside=!inside;});return inside;});poly=[];
    }
    pointer(d,(x,y,type)=>{
      if(v.tool===2){if(type==="pointerdown"){poly.push([x,y]);overlay();}return;}
      if(type==="pointerdown"){remember();start=previous=[x,y];base=hand.slice();}
      if(!start)return;
      const [sx,sy]=start;
      if(v.tool<2){
        hand.set(base);fill((u,w)=>v.tool?(u-sx)*(u-x)<=0&&(w-sy)*(w-y)<=0:((2*u-sx-x)/(Math.abs(x-sx)||1))**2+((2*w-sy-y)/(Math.abs(y-sy)||1))**2<=1);
      }else{
        const [px,py]=previous,n=Math.ceil(Math.hypot(x-px,y-py))||1;
        for(let j=1;j<=n;j++){
          const u=Math.round(px+(x-px)*j/n),w=Math.round(py+(y-py)*j/n);
          for(let r=Math.max(0,w-v.brush);r<=Math.min(H-1,w+v.brush);r++)for(let l=Math.max(0,u-v.brush);l<=Math.min(W-1,u+v.brush);l++)
            if((r-w)**2+(l-u)**2<=v.brush**2)hand[r*W+l]=v.tool===3?1:0;
        }previous=[x,y];
      }
      overlay();if(type==="pointerup"){start=null;a.draw();}
    });
    a.buttons({"闭合多边形":close,"撤销":()=>{if(poly.length)poly.pop();else if(undo.length){redo.push(hand);hand=undo.pop();}},"重做":()=>{if(redo.length){undo.push(hand);hand=redo.pop();}},"清空绘制":()=>{remember();hand.fill(0);poly=[];}});
    const out=a.out(),comparison=a.add("p",null,"readout");
    function store(i){slots[i]=structuredClone(report);}
    function restore(i){if(!slots[i])return;const s=slots[i];for(const k in s.params)a.set(k,s.params[k]);steps=s.steps.slice();enabled=s.enabled.slice();renderSteps();}
    a.buttons({"保存方案甲":()=>store(0),"保存方案乙":()=>store(1),"套用甲":()=>restore(0),"套用乙":()=>restore(1)});
    const data=()=>JSON.stringify({版本:"0.16",当前:report,步骤编号:labels,对照:slots,手画像素:Array.from(hand.keys()).filter(i=>hand[i])},null,2);
    a.buttons({"导出结果 PNG":()=>e.toBlob(b=>download("分割对照.png",b,"image/png")),"导出参数 JSON":()=>download("处理记录.json",data()),"离线报告":()=>exportHTML("图像处理实验",outText+"\n"+comparison.textContent+"\n"+data(),[c,d,e,hist]),"将暗区带到综合项目":()=>{Studio.caseData={pixels:Array.from(processed),mask:Array.from(hand.some(Boolean)?hand:mask),report};location.hash="c15";Studio.reloadProject?.();}});
    let outText="";
    a.change=k=>{if(k==="cut")a.set("mode",1);if(k==="sample"){hand.fill(0);undo=[];redo=[];slots=[];}if(k==="tool"||k==="sample")poly=[];};
    function overlay(){
      d.style.width=v.zoom*100+"%";paint(d,(_,__,i)=>hand[i]?[35,170+processed[i]*.3,157]:processed[i]);
      const g=d.getContext("2d");g.fillStyle="#ffca77";g.strokeStyle="#ffca77";g.beginPath();poly.forEach(([x,y])=>{g.lineTo(x,y);g.fillRect(x-1,y-1,3,3);});g.stroke();
    }
    a.draw=()=>{
      const t=performance.now(),bins=new Uint32Array(256);
      truth=v.sample?ref.map((_,i)=>{const x=i%W-100,y=Math.floor(i/W)-80;return +(v.sample===1?x*x+y*y<1400:(Math.abs(x)-44)**2+y*y<650);}):ref;
      clean=raw.map((p,i)=>clip(128+v.contrast*((v.sample?145+(p-120)*.32-92*truth[i]:p)-128)));
      processed=clean;
      for(const k of steps)if(enabled[k])processed=k===0?noise(processed,v.kind,v.level,v.seed):k===1?filter(processed,v.op):processed.map(p=>clip(p+v.gain));
      processed.forEach(p=>bins[p]++);const threshold=v.mode?v.cut:otsu(bins);
      mask=morph(processed.map(p=>+(p<=threshold)),v.morph);
      const max=Math.max(...bins);
      paint(hist,(x,y)=>x===threshold?[91,232,206]:y>=120-118*bins[x]/max?195:25);
      paint(c,(x,y,i)=>x===v.wipe*2?[255,178,80]:x<v.wipe*2?clean[i]:processed[i]);overlay();
      const pred=v.view===1?hand:mask,target=v.view===2?hand:truth;
      paint(e,(_,__,i)=>v.view>=3?(v.view===3?truth:mask)[i]*255:pred[i]?target[i]?[43,185,164]:[237,103,155]:target[i]?[254,178,77]:processed[i]*.6);
      const auto=score(mask,truth),manual=score(hand,truth),quality=metrics(clean,processed);
      report={params:{...v},steps:[...steps],enabled:[...enabled],threshold,auto,manual,quality,ms:+f(performance.now()-t)};
      outText="阈值 "+threshold+" · "+report.ms+" ms（毫秒）\n"+quality+"\n自动 · "+fmt(auto)+"\n手画 · "+fmt(manual)+(v.view===2?"\n自动对手画 · "+fmt(score(mask,hand)):"");
      out(outText);
      const valid=slots[0]&&slots[1]&&["sample","seed","contrast","kind","level"].every(k=>slots[0].params[k]===slots[1].params[k]);
      const order=s=>s.steps.filter(k=>s.enabled[k]).join(",");
      const different=valid&&order(slots[0])!==order(slots[1])&&slots.every(s=>s.enabled[0]&&s.enabled[1]&&s.params.level>0);
      comparison.textContent=[0,1].map(i=>{const s=slots[i];return "甲乙"[i]+" · "+(s?s.steps.filter(k=>s.enabled[k]).map(k=>labels[k]).join(" → ")+" · "+fmt(s.auto):"尚未保存");}).join("\n")+"\n"+(!valid?"请在相同样本、对比度、噪声和种子下保存两套方案。":!different?"试着把滤波移到加噪之前。":manual.dice>=.5&&Math.max(...slots.map(s=>s.auto.dice))>=.75?"任务通过。":"继续圈画目标或调整分割。");
    };
  };
})();
