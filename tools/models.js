(()=>{
  const {modules,array,rng,f,plot,paint,clip,node,pointer}=Studio;
  const sigmoid=x=>1/(1+Math.exp(-x));
  function datasets(seed=42,count=12){
    const rand=rng(seed);
    return array(count,i=>{
      const y=i%2,n=rand()*.5+.12,patch=array(16,()=>rand()-.5),offset=rand()*.3+.35;
      const x=array(64,j=>clip(offset+n*(y?rand()-.5:patch[Math.floor(j/16)*4+Math.floor(j%8/2)])+.14*(rand()-.5),0,1));
      return {id:i+1,y,x};
    });
  }
  function features(x){
    const mean=x.reduce((a,b)=>a+b,0)/64;
    return [mean,Math.sqrt(x.reduce((s,p)=>s+(p-mean)**2,0)/64),x.reduce((s,p,i)=>s+(i%8?Math.abs(p-x[i-1]):0),0)/56];
  }
  function split(rows){return [0,1,2].map(k=>rows.filter((r,i)=>Math.min(2,Math.max(0,Math.floor(i%10/2)-2))===k));}
  function threshold(rows,axis){
    const sorted=rows.map(axis).sort((a,b)=>a-b);
    let cut=0,best=Infinity;
    const candidates=[sorted[0]-1,...sorted.slice(1).map((p,i)=>(p+sorted[i])/2),sorted.at(-1)+1];
    for(const t of candidates){const wrong=rows.filter(r=>+(axis(r)>=t)!==r.y).length;if(wrong<best){best=wrong;cut=t;}}
    return cut;
  }
  function svm(rows){
    const w=rows[0].x.map(()=>0);let b=0;
    const score=x=>x.reduce((s,z,i)=>s+z*w[i],b);
    for(let t=0;t<100;t++)for(const {x,y} of rows){
      const sign=2*y-1,active=score(x)*sign<1,step=.09/(1+t*.04);
      for(let i=0;i<w.length;i++)w[i]+=step*((active?sign*x[i]:0)-.01*w[i]);
      if(active)b+=step*sign;
    }
    return {w,b,score};
  }
  Object.assign(Studio,{features,datasets,split,threshold,svm,sigmoid});
  modules.C01=modules.C02=a=>{
    const intro=a.id==="C01",{v}=a;let rows=datasets(),selected=rows[0],answers={};
    if(intro){
      a.controls([["branch","人工智能",["手写规则","机器学习","神经网络","深度学习"]],["task","学习方式",["监督学习","无监督学习","强化学习"]]]);
    }else a.controls([["order","排序依据",["编号","均值","标准差","纹理差"]]]);
    const guide=a.add("p",null,"small"),tiles=a.add("div",null,"tiles"),c=a.pane("选中的 8 × 8 纹理",8,8),h=a.pane("灰度分布 · 16 组",256,128);
    let index=0,answer=false,serial=12;
    if(intro)a.buttons({"我猜粗":()=>answers[selected.id]=0,"我猜细":()=>answers[selected.id]=1,"核对标签":()=>answer=!answer,"重新分组":()=>{answers={};answer=false;}});
    else a.buttons({"改标签":()=>selected.y=1-selected.y,"增加样本":()=>{selected=datasets(100+serial,2)[serial%2];selected.id=++serial;rows.push(selected);},"移除选中":()=>{if(rows.length>1){rows=rows.filter(r=>r!==selected);selected=rows[0];}},"恢复":()=>{rows=datasets();serial=12;selected=rows[0];}});
    const out=a.out();pointer(c,(x,y)=>{index=y*8+x;a.draw();});
    a.draw=()=>{
      guide.textContent=intro?["人工智能 → 按人写的规则判断","人工智能 → 机器学习 → 从样本定参数","人工智能 → 机器学习 → 神经网络","人工智能 → 机器学习 → 神经网络 → 深度学习"][v.branch]+"。"+["用粗细标签训练分类器。","不看标签，按相似性分组。","智能体试动作，根据奖励调整策略。"][v.task]:"点一张图查看统计量。纹理差为水平相邻两格的平均绝对差，所有亮度按 0–1 计算。";
      tiles.replaceChildren();
      const key=r=>v.order?features(r.x)[v.order-1]:r.id;
      rows.slice().sort((a,b)=>key(a)-key(b)).forEach(r=>{
        const b=node("button",tiles);b.setAttribute("aria-pressed",r===selected);
        const t=node("canvas",b);t.width=t.height=8;paint(t,(_,__,i)=>255*r.x[i]);
        b.append("#"+r.id+" "+(intro?("粗细"[answers[r.id]]||"？")+(answer?" / "+"粗细"[r.y]:""):"粗细"[r.y]));
        b.onclick=()=>{selected=r;a.draw();};
      });
      const x=selected.x,bins=Array(16).fill(0);x.forEach(p=>bins[Math.min(15,Math.floor(p*16))]++);
      paint(c,(_,__,i)=>x[i]*255);const max=Math.max(...bins);paint(h,(u,w)=>w>=128-125*bins[u>>4]/max?[86,209,199]:24);
      const [m,s,d]=features(x);
      out("#"+selected.id+" · 均值 "+f(m,3)+" · 标准差 "+f(s,3)+" · 纹理差 "+f(d,3)+"\n第 "+(1+Math.floor(index/8))+" 行第 "+(1+index%8)+" 列 · 灰度 "+Math.round(x[index]*255)+(intro?"\n已分 "+Object.keys(answers).length+" / 12"+(answer?"，答对 "+rows.filter(r=>answers[r.id]===r.y).length+" 张，斜线后为参考。":""):"\n共 "+rows.length+" 张，细纹 "+rows.filter(r=>r.y).length+" 张"));
    };
  };
  const point=(c,x,y,label,r=4)=>{
    const g=c.getContext("2d");g.fillStyle=label?"#ffb463":"#68ebd4";g.strokeStyle="#102733";g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();
  };
  Studio.point=point;
  modules.C03=a=>{
    const {v}=a;
    a.controls([["method","分类器",["手动阈值","学习阈值","K 近邻","决策树","线性 SVM"]],["cut","横向阈值",0,1,.5,.01],["k","邻居数",1,9,3,2],["label","新增点",["青色","橙色"]]]);
    const c=a.pane("点空白处添加，拖动已有点 · 横轴亮度，纵轴纹理",200,200);
    const original=()=>datasets(36,20).map(r=>({x:[features(r.x)[0]+(r.y-.5)*.22,clip(features(r.x)[2]*3,0,1)],y:r.y}));
    let rows=original(),current;
    pointer(c,(x,y,type)=>{
      const p=[x/200,1-y/200];if(type==="pointerdown"){
        current=rows.find(r=>Math.hypot(r.x[0]-p[0],r.x[1]-p[1])<.04);
        if(!current){current={x:p,y:v.label};rows.push(current);}
      }
      if(current)current.x=p;a.refresh();
    });
    a.buttons({"撤回添加":()=>{if(rows.length>20)rows.pop();},"恢复点集":()=>rows=original()});
    const out=a.out();
    function tree(data,depth=0){
      const pos=data.filter(r=>r.y).length;
      if(depth===2||!pos||pos===data.length)return ()=>+(pos*2>=data.length);
      let best=Infinity,branch;
      for(const k of [0,1])for(const r of data){
        const left=p=>p[k]<r.x[k],l=data.filter(s=>left(s.x)),h=data.filter(s=>!left(s.x));
        if(!l.length||!h.length)continue;
        const loss=[l,h].reduce((s,d)=>{const n=d.filter(s=>s.y).length;return s+n*(1-n/d.length);},0);
        if(loss<best){best=loss;branch=[left,l,h];}
      }
      if(!branch)return ()=>+(pos*2>=data.length);
      const [left,l,h]=branch,A=tree(l,depth+1),B=tree(h,depth+1);return p=>left(p)?A(p):B(p);
    }
    a.draw=()=>{
      const cut=v.method===1?threshold(rows,r=>r.x[0]):v.cut;
      let classify=p=>+(p[0]>=cut);
      if(v.method===2)classify=p=>+(rows.map(r=>[(r.x[0]-p[0])**2+(r.x[1]-p[1])**2,r.y]).sort((a,b)=>a[0]-b[0]).slice(0,v.k).filter(r=>r[1]).length>v.k/2);
      if(v.method===3)classify=tree(rows);
      if(v.method===4){const model=svm(rows);classify=p=>+(model.score(p)>=0);}
      const g=c.getContext("2d");
      for(let y=0;y<200;y+=3)for(let x=0;x<200;x+=3){g.fillStyle=classify([x/200,1-y/200])?"#704736":"#125466";g.fillRect(x,y,3,3);}
      rows.forEach(r=>point(c,r.x[0]*200,(1-r.x[1])*200,r.y,3));
      out((v.method<2?"阈值 "+f(cut,3)+" · ":"")+"训练点命中 "+rows.filter(r=>classify(r.x)===r.y).length+" / "+rows.length+"，这里尚未用新样本检验。");
    };
  };
  modules.C04=a=>{
    const {v}=a;
    a.controls([["w","斜率",-4,4,2,.1],["b","偏置",-5,5,-1,.1],["x","输入",-4,4,3,.1],["kind","输出",["直线","Sigmoid 概率"]]]);
    const c=a.pane("横轴 −4 到 4 · 橙色为零线",400,220),out=a.out();
    a.draw=()=>{const z=x=>v.w*x+v.b,y=x=>v.kind?sigmoid(z(x)):z(x),lo=v.kind?0:-21,hi=v.kind?1:21;
      plot(c,[array(401,i=>y(i/50-4)),[0,0]],lo,hi);point(c,(v.x+4)*50,218-216*(y(v.x)-lo)/(hi-lo),1,5);
      out("分数 "+f(z(v.x))+" · 输出 "+f(y(v.x),4)+" · 纵轴 "+lo+" 到 "+hi);};
  };
  modules.C05=a=>{
    const {v}=a;
    a.controls([["kind","损失",["MAE 绝对误差","MSE 平方误差","BCE 二元交叉熵","CE 三类交叉熵","软 Dice 损失"],2],["target","目标",["0","1"],1],["p","预测 p",.001,.999,.5,.001]]);
    const c=a.pane("横轴为预测 p · 橙点为当前损失",400,200),out=a.out();
    a.draw=()=>{const y=v.target,loss=p=>[Math.abs(y-p),(y-p)**2,-Math.log(y?p:1-p),-Math.log(y?p:(1-p)/2),1-(y?p:1-p)][v.kind];
      const hi=v.kind===2||v.kind===3?8:1;
      plot(c,[array(401,i=>loss(clip(i/400,.001,.999)))],0,hi);point(c,v.p*400,198-196*loss(v.p)/hi,1,5);
      out("损失 "+f(loss(v.p),5)+" · 纵轴 0 到 "+hi+"\n"+["按单个样本计算。","按单个样本计算。","p 为类别 1 的概率。","三类概率依次为 (1−p)/2、p、(1−p)/2，目标选择第 0 或第 1 类。","两格预测 [p,1−p]，目标 [y,1−y]，损失为 1 减软重叠系数。"][v.kind]);};
  };
  modules.C06=a=>{
    const {v}=a;
    a.controls([["start","初始权重",-4,7,0,.1],["lr","学习率",.01,1.4,.1,.01],["shape","曲面",["二次","双谷"]],["batch","批次",["全量","小批量"]],["steps","迭代上限",1,150,40],["angle","曲面视角 °",-90,90,30]]);
    const c=a.pane("损失与实际轨迹 · 横轴 −5 到 11",400,220),d=a.pane("旋转曲面 L(w)＋u² · 轨迹在 u＝0",400,220);
    let path=[0],rand=rng(42),reason="";
    const loss=x=>v.shape?((x-3)**2-4)**2/16:(x-3)**2,grad=x=>v.shape?(x-3)*((x-3)**2-4)/4:2*(x-3);
    const reset=()=>{a.stop();path=[v.start];rand=rng(42);reason="";};
    a.change=k=>{if(k!=="angle")reset();};
    const step=()=>{const x=path.at(-1);if(path.length>v.steps||reason){a.stop();return;}
      const w=x-v.lr*(grad(x)+(v.batch?(rand()-.5)*3:0));if(Math.abs(w)>100){reason="步长过大，已停止。";a.stop();}else path.push(w);a.draw();};
    a.buttons({"走一步":step,"连续下降":()=>a.play(step,140),"暂停":a.stop,"回到起点":reset});
    const out=a.out();
    a.draw=()=>{
      const x=path.at(-1),hi=v.shape?60:64;
      plot(c,[array(401,i=>loss(i/25-5))],0,hi);
      path.forEach(w=>point(c,(w+5)*25,218-216*loss(w)/hi,1,4));
      const g=d.getContext("2d"),t=v.angle*Math.PI/180;g.clearRect(0,0,400,220);
      function project(w,u){return [200+19*((w-3)*Math.cos(t)-u*Math.sin(t)),170+5*((w-3)*Math.sin(t)+u*Math.cos(t))-2.2*(loss(w)+u*u)];}
      for(let u=-4;u<=4;u+=.5){g.strokeStyle="#56c4bd";g.beginPath();for(let w=-5;w<=11;w+=.1)g.lineTo(...project(w,u));g.stroke();}
      path.forEach(w=>point(d,...project(w,0),1,4));
      out("第 "+(path.length-1)+" 步 · w＝"+f(x,4)+" · L＝"+f(loss(x),4)+" · 全量导数 "+f(grad(x),4)+"\n"+(v.shape?"双谷 L＝[(w−3)²−4]²/16。":"二次 L＝(w−3)²。")+(v.batch?"小批量用固定种子的随机线性项扰动梯度。":"")+reason);
    };
  };
  modules.C07=a=>{
    const {v}=a;
    for(const k of ["x","w"])a.controls(array(3,i=>[k+i,(k==="x"?"输入":"权重")+(i+1),-4,4,k==="x"?i+1:1-i,.1]));
    a.controls([["b","偏置",-4,4,1,.1],["act","激活",["线性","ReLU","Sigmoid","tanh"],1]]);
    const c=a.pane("三个输入 → 加权求和 → 激活",440,180),out=a.out();
    a.draw=()=>{const parts=array(3,i=>v["x"+i]*v["w"+i]),s=parts.reduce((x,y)=>x+y,v.b),y=[s,Math.max(0,s),sigmoid(s),Math.tanh(s)][v.act];
      const g=c.getContext("2d");g.clearRect(0,0,440,180);g.font="17px sans-serif";g.fillStyle="white";
      parts.forEach((p,i)=>{g.strokeStyle=p<0?"#ffb764":"#6de4cf";g.lineWidth=Math.abs(v["w"+i])*2+.3;g.beginPath();g.moveTo(122,30+i*60);g.lineTo(220,90);g.stroke();g.fillText(v["x"+i]+" × "+v["w"+i],12,36+i*60);});
      g.fillText(f(s)+"  →  "+f(y,3),230,96);out(parts.map(p=>f(p)).join(" ＋ ")+" ＋ "+v.b+" ＝ "+f(s)+" → "+f(y,4));};
  };
  modules.C09=a=>{
    const {v}=a;
    a.controls([["x","输入",-4,4,2,.1],["w","第一层权重",-4,4,1,.1],["v","第二层权重",-4,4,3,.1],["y","目标",-8,8,5,.1],["eps","差分步长",.001,.1,.01,.001]]);
    let step=0;a.change=()=>step=0;
    a.buttons({"推导下一步":()=>step=Math.min(4,step+1),"重新推导":()=>step=0});
    const out=a.out();a.draw=()=>{const h=v.x*v.w,p=h*v.v,dl=2*(p-v.y),dw=dl*v.v*v.x,loss=w=>(v.x*w*v.v-v.y)**2,fd=(loss(v.w+v.eps)-loss(v.w-v.eps))/(2*v.eps);
      out(["① 前向 · h＝"+f(h)+"，预测 "+f(p)+"，损失 "+f(loss(v.w)),"② 输出梯度 2(预测−目标)＝"+f(dl),"③ 传回 h 的梯度 "+f(dl*v.v)+"，第二层权重梯度 "+f(dl*h),"④ 第一层权重梯度 "+f(dl*v.v)+" × "+v.x+" ＝ "+f(dw),"⑤ 左右损失之差 ÷ 两倍步长＝"+f(fd,7)+"，绝对误差 "+Math.abs(fd-dw).toExponential(2)].slice(0,step+1).join("\n"));};
  };
})();
