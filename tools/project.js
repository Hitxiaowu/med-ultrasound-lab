(()=>{
  const {modules,array,f,rng,clip,paint,point,pointer,raw,ref,W,H,score,engine,svm,features,threshold,datasets,split,node,download,exportHTML}=Studio;
  modules.C13=a=>{
    const {v}=a,rand=rng(23);
    const values=array(100,i=>rand()*.69+(i<5?.3:0));
    a.controls([["mode","计数方式",["95 阴 / 5 阳","手填四格"]],["cut","判阳阈值",0,1,.5,.01],["tp","真阳 TP",0,100,4],["fn","漏报 FN",0,100,1],["fp","误报 FP",0,100,6],["tn","真阴 TN",0,100,89]]);
    const c=a.pane("混淆矩阵 · 真值按行，预测按列",360,230),d=a.pane("ROC 曲线 · 横轴误报率，纵轴召回率",240,240);
    a.buttons({"全部判阴":()=>{a.set("mode",0);a.set("cut",1);},"恢复":a.reset});
    a.controls([["patient","分组单位",["同一患者的帧打散","按患者分组"],1],["aug","增强时机",["划分前生成后打散","仅训练集增强"],1],["norm","标准化统计",["全部样本","仅训练集"],1],["test","选择阈值",["测试集","验证集"],1],["device","设备来源",["相同","不同"]]]);
    const out=a.out();
    function count(t){let tp=0,fp=0;values.forEach((p,i)=>{if(p>=t)i<5?tp++:fp++;});return [tp,5-tp,fp,95-fp];}
    a.change=k=>{if(["tp","fn","fp","tn"].includes(k))a.set("mode",1);if(k==="cut")a.set("mode",0);};
    a.draw=()=>{
      const [tp,fn,fp,tn]=v.mode?[v.tp,v.fn,v.fp,v.tn]:count(v.cut);
      const h=c.getContext("2d");h.clearRect(0,0,360,230);h.font="18px sans-serif";h.fillStyle="white";
      ["预测阳","预测阴","实际阳","实际阴"].forEach((s,i)=>h.fillText(s,[110,240,12,12][i],[31,31,95,175][i]));
      [tp,fn,fp,tn].forEach((n,i)=>{const x=88+130*(i%2),y=48+80*(i>>1);h.fillStyle=[0,3].includes(i)?"#176961":"#804836";h.fillRect(x,y,121,73);h.fillStyle="white";h.fillText(["TP","FN","FP","TN"][i]+"  "+n,x+25,y+43);});
      const g=d.getContext("2d");g.clearRect(0,0,240,240);g.lineWidth=2;g.strokeStyle="#65e4ca";g.beginPath();g.moveTo(1,239);let area=0,last=0,y0=0;
      if(!v.mode)for(const t of [...new Set(values)].sort((a,b)=>b-a)){
        const [p,,q]=count(t),x=q/95,y=p/5;area+=(x-last)*(y+y0)/2;g.lineTo(1+238*x,239-238*y);last=x;y0=y;
      }
      g.stroke();if(fp+tn&&tp+fn)point(d,1+238*fp/(fp+tn),239-238*tp/(tp+fn),1,5);
      const issues=["患者重叠风险","增强副本跨组风险","标准化泄漏","用测试集选阈值"].filter((_,i)=>![v.patient,v.aug,v.norm,v.test][i]);
      out("准确率 "+f((tp+tn)/(tp+tn+fp+fn),3)+" · 精确率 "+f(tp/(tp+fp),3)+" · 召回率 "+f(tp/(tp+fn),3)+" · 特异度 "+f(tn/(tn+fp),3)+" · F1 "+f(2*tp/(2*tp+fp+fn),3)+"\n"+(v.mode?"单个矩阵只能提供一个工作点，无法推断整条曲线和 AUC。":"曲线下面积 AUC "+f(area,4))+"\n独立检查 · "+(issues.join("，")||"上述四项未见泄漏设置")+(v.device?"。设备改变还需检查分布偏移。":"。同设备成绩不代表跨设备表现。"));
    };
  };
  modules.C14=a=>{
    const {v}=a;
    a.controls([["shift","主框水平偏移",-70,70,10],["conf","最低置信度",0,1,.5,.01],["nms","去重复框",["关闭","开启"]],["iou","抑制阈值",0,1,.45,.05],["match","匹配阈值",.1,1,.5,.05],["cut","像素概率阈值",.1,.9,.55,.05],["skip","跳跃连接",["关闭","开启"],1]]);
    const c=a.pane("分类 · 是否存在暗区",W,H),d=a.pane("检测 · 青框参考，橙框预测",W,H),e=a.pane("分割 · 选中区域叠加",W,H);
    const enc=a.pane("编码降采样 50 × 40",50,40,true),dec=a.pane("解码与浅层融合 200 × 160",W,H);
    const out=a.out();
    let l=W,t=H,r=0,b=0;
    ref.forEach((p,i)=>{if(p){const x=i%W,y=i/W|0;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}});
    const w=r-l+1,h=b-t+1,truth=[l,t],iou=(x,y)=>{const s=Math.max(0,w-Math.abs(x[0]-y[0]))*Math.max(0,h-Math.abs(x[1]-y[1]));return s/(2*w*h-s);};
    const small=new Float32Array(2000),idx=i=>Math.floor(i/800)*50+Math.floor(i%200/4);
    raw.forEach((p,i)=>small[idx(i)]+=p/16);
    a.note("手工候选框与灰度规则用于演示评价。下方用两次平均降采样、最近邻放大和浅层加权演示 U-Net 的信息路径。这里没有训练分割网络。");
    a.draw=()=>{
      const boxes=[[l+v.shift,t,.94],[l+v.shift+6,t-2,.83],[l-24,t+26,.59]].filter(x=>x[2]>=v.conf),keep=[];
      boxes.forEach(x=>{if(!v.nms||!keep.some(y=>iou(x,y)>v.iou))keep.push(x);});
      paint(c,(_,__,i)=>raw[i]);paint(d,(_,__,i)=>raw[i]);
      const g=d.getContext("2d");for(const x of [truth,...keep]){g.strokeStyle=x===truth?"#6bffe8":"#ffb562";g.strokeRect(x[0],x[1],w,h);if(x!==truth){g.fillStyle="white";g.fillText(x[2],x[0],x[1]+10);}}
      const map=raw.map((p,i)=>v.skip?.4*p+.6*small[idx(i)]:small[idx(i)]);
      paint(enc,(_,__,i)=>small[i]);paint(dec,(_,__,i)=>map[i]);
      const mask=map.map(p=>+(1/(1+Math.exp((p-95)/14))>=v.cut)),s=score(mask,ref);
      paint(e,(_,__,i)=>mask[i]?[48,190,145]:raw[i]);const hit=+keep.some(x=>iou(x,truth)>=v.match);
      out("分类规则 · 选中超过 500 格则报有暗区 → "+(s.tp+s.fp>500?"有":"无")+"\n检测 · 保留 "+keep.length+" 框，命中 "+hit+"，多报 "+(keep.length-hit)+"，漏报 "+(1-hit)+" · 各框 IoU "+(keep.map(x=>f(iou(x,truth))).join("，")||"无")+"\n分割 · Dice "+f(s.dice,3)+"，IoU "+f(s.iou,3)+" · 200×160 → 100×80 → 50×40 → 200×160");
    };
  };
  modules.C15=a=>{
    const {v}=a;
    a.note("独立任务 · 用 8 × 8 合成纹理判断粗细。先在验证集比较，冻结方案后揭晓测试集。B10 带来的暗区只作额外观察，未标注粗细，单独列出。");
    a.controls([["seed","数据种子",1,999,42],["count","样本数",60,240,120,10],["prep","预处理",["原始","每图中心化","轻度平滑"]],["epochs","神经网络轮数",1,60,15],["lr","学习率",.01,.3,.08,.01],["compare","对照阈值法",["特征 SVM","多层网络 MLP","小型卷积网络 CNN"],2]]);
    const extra=a.pane("额外观察 · 课程原始暗区",8,8),sample=a.pane("选中的验证或测试样本",8,8),graph=a.pane("准确率 · 阈值 / SVM / MLP / CNN",300,160);
    const status=a.add("p","","readout"),summary=a.add("div","","log"),mistakes=a.add("div","","log");
    let models=[],train,valid,test,chosen,stage="准备",result=[],history=[],external,source,trainingCfg;
    const notes=a.add("textarea");notes.placeholder="我观察到的改判、可能的原因与下一步验证";notes.setAttribute("aria-label","实验解释");
    const prep=x=>{
      const mean=features(x)[0];return x.map((p,i)=>!v.prep?p:v.prep===1?p-mean+.5:(2*p+x[i%8?i-1:i]+x[i%8<7?i+1:i])/4);
    };
    function prepare(){
      stage="准备";result=[];models=[];summary.replaceChildren();mistakes.replaceChildren();
      [train,valid,test]=split(datasets(v.seed,v.count).map(r=>({...r,x:prep(r.x)})));chosen=valid[0];
      graph.getContext("2d").clearRect(0,0,300,160);
      const data=Studio.caseData||{pixels:raw,mask:ref};let sx=0,sy=0,n=0;
      data.mask.forEach((p,i)=>{if(p){sx+=i%200;sy+=Math.floor(i/200);n++;}});
      const x=clip(Math.round(sx/(n||1))-4,0,192),y=clip(Math.round(sy/(n||1))-4,0,152);
      source=(Studio.caseData?"B10 处理结果":"课程原图")+" · 掩膜质心附近 8 × 8，起点 ("+x+", "+y+")";
      external=n?prep(array(64,i=>data.pixels[(y+Math.floor(i/8))*200+x+i%8]/255)):null;
      extra.previousSibling.textContent=external?source:"掩膜为空，未提取额外样本";
      paint(extra,(_,__,i)=>external?external[i]*255:0);
    }
    Studio.reloadProject=()=>{prepare();a.draw();};
    function fit(){
      if(stage!=="准备")return;
      trainingCfg={...v};const axis=r=>features(r.x)[2];
      function timed(name,build){const start=performance.now(),m=build();models.push({name,...m,ms:+f(performance.now()-start,3)});}
      timed("纹理阈值",()=>{const cut=threshold(train,axis);return {size:1,predict:x=>+(features(x)[2]>=cut),cut};});
      timed("特征 SVM",()=>{
        const rows=train.map(r=>({...r,x:features(r.x)})),means=array(3,j=>rows.reduce((s,r)=>s+r.x[j],0)/rows.length);
        const std=means.map((u,j)=>Math.sqrt(rows.reduce((s,r)=>s+(r.x[j]-u)**2,0)/rows.length)||1);
        const scale=x=>x.map((p,i)=>(p-means[i])/std[i]);
        const m=svm(rows.map(r=>({...r,x:scale(r.x)})));return {size:4,predict:x=>+(m.score(scale(features(x)))>=0)};
      });
      for(const cnn of [false,true])timed(cnn?"小型 CNN":"多层网络 MLP",()=>{
        const m=engine({cnn,width:8,layers:1,seed:v.seed,lr:v.lr,batch:8,optimizer:1},train);
        for(let i=0;i<v.epochs;i++)m.epoch();return {size:m.save().params.length,predict:x=>+(m.forward(x).p>=.5)};
      });
      evaluate(false);
    }
    function evaluate(held){
      if(!models.length)return;
      stage=held?"测试":"验证";const rows=held?test:valid;
      result=rows.map(r=>({id:r.id,y:r.y,labels:models.map(m=>m.predict(r.x))}));
      models.forEach((m,j)=>{m.correct=result.filter(r=>r.labels[j]===r.y).length;m.extra=external?m.predict(external):null;});
      chosen=rows[0];display();
      if(held)history.push({配置:trainingCfg,测试编号:result.map(r=>r.id),正确数:models.map(m=>m.correct),逐张:result});
    }
    function display(){
      if(!result.length)return;
      const g=graph.getContext("2d");g.clearRect(0,0,300,160);g.font="15px sans-serif";
      summary.textContent=models.map((m,i)=>{
        const acc=m.correct/result.length;
        g.fillStyle=["#83d9d4","#f0bd74","#b5b7ff","#4ebaa9"][i];g.fillRect(12+74*i,150-120*acc,52,120*acc);g.fillText(f(100*acc,0)+"%",20+74*i,144-120*acc);
        return m.name+" · "+m.correct+"/"+result.length+" · "+m.size+" 参数 · 拟合 "+m.ms+" ms · 额外样本 "+("粗细"[m.extra]||"无");
      }).join("\n");
      mistakes.replaceChildren();const changes=[0,0,0,0];
      for(const r of result){
        const index=2*+(r.labels[0]===r.y)+ +(r.labels[1+v.compare]===r.y);
        changes[index]++;
        const b=node("button",mistakes,"#"+r.id+" "+["都错","纠正","新错","都对"][index]);b.onclick=()=>{chosen=[...valid,...test].find(s=>s.id===r.id);a.draw();};
      }
      summary.append("\n对照阈值法 · 纠正 "+changes[1]+"，新错 "+changes[2]+"，都错 "+changes[0]+"，都对 "+changes[3]);
    }
    const data=()=>JSON.stringify({任务:"合成纹理粗细",阶段:stage,参数:v,预处理:["原始","每图中心化","轻度平滑"][v.prep],训练编号:train.map(r=>r.id),验证编号:valid.map(r=>r.id),模型:models,逐张预测:result,额外样本:source,处理:Studio.caseData?.report,历史:history,解释:notes.value},null,2);
    const buttons=a.buttons({"训练并比较验证集":fit,"冻结并揭晓测试集":()=>{if(stage==="验证")evaluate(true);},"新一轮实验":()=>{a.set("seed",v.seed%999+1);prepare();},"导出项目 JSON":()=>download("项目记录.json",data()),"导出离线报告":()=>exportHTML("合成纹理对照报告",status.textContent+"\n"+summary.textContent+"\n"+data(),[extra,sample,graph])});
    a.note("报告按阈值、支持向量机、多层感知机、卷积网络的顺序记录预测。0 为粗纹，1 为细纹。计时受设备与浏览器影响。更换种子生成新的教学数据。");
    a.change=k=>{if(k==="compare")display();else prepare();};
    a.draw=()=>{
      paint(sample,(_,__,i)=>chosen.x[i]*255);
      const line=result.find(r=>r.id===chosen.id);
      status.textContent=stage+"阶段 · 训练 "+train.length+" / 验证 "+valid.length+" / 测试 "+test.length+" · 已完成 "+history.length+" 次测试\n样本 #"+chosen.id+" 真值 "+"粗细"[chosen.y]+(line?" · 四种预测 "+line.labels.map(i=>"粗细"[i]).join("、"):"")+(stage==="测试"?"\n当前测试已揭晓。如需调参，请用新的独立数据评价。":"");
      buttons.children[0].disabled=stage!=="准备";buttons.children[1].disabled=stage!=="验证";
      buttons.children[3].disabled=buttons.children[4].disabled=!models.length;
      for(const k in a.inputs)a.inputs[k].disabled=stage==="测试"&&k!=="compare";
    };
    prepare();
  };
})();
