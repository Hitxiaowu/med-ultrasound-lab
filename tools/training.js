(()=>{
  const {modules,datasets,features,split,paint,plot,point,pointer,array,rng,clip,f}=Studio;
  // 同一个训练函数既能在页面中运行，也能在后台线程独立运行。
  function engine(cfg,rows,state){
    let seed=state?.seed??cfg.seed;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
    const layers=cfg.cnn?[18,1]:[rows[0].x.length,...Array(cfg.layers).fill(cfg.width),1];
    let size=cfg.cnn?20:0;
    const offsets=layers.slice(1).map((n,i)=>{const k=size;size+=n*(layers[i]+1);return k;});
    const params=state?.params??arr(size,i=>(random()-.5)*(cfg.cnn?1.3:2));
    const velocity=state?.velocity??Array(size).fill(0),grads=Array(size).fill(0);
    let updates=state?.updates||0;
    function forward(x,training=false){
      const conv=[],pool=[],acts=[],masks=[];
      if(cfg.cnn){
        for(let k=0;k<2;k++){
          for(let i=0;i<36;i++){
            const start=Math.floor(i/6)*8+i%6;
            let z=params[k*10+9];
            for(let j=0;j<9;j++)z+=params[k*10+j]*x[start+Math.floor(j/3)*8+j%3];
            conv.push(z);
          }
          for(let i=0;i<9;i++){
            const pos=k*36+Math.floor(i/3)*12+i%3*2;
            let sum=0;for(const q of [0,1,6,7])sum+=Math.max(0,conv[pos+q]);
            pool.push(sum/4);
          }
        }
      }
      acts.push(cfg.cnn?pool:x);
      let logit;
      for(let l=0;l<offsets.length;l++){
        const prev=acts[l],n=prev.length,mask=[],last=l===offsets.length-1;
        acts.push(arr(layers[l+1],i=>{
          const base=offsets[l]+i*(n+1);
          let z=params[base+n];for(let j=0;j<n;j++)z+=params[base+j]*prev[j];
          if(last){logit=z;return 1/(1+Math.exp(-z));}
          const scale=training&&cfg.drop?(random()<cfg.drop?0:1/(1-cfg.drop)):1;
          mask.push(scale);return Math.tanh(z)*scale;
        }));masks.push(mask);
      }
      return {p:acts.at(-1)[0],conv,pool,acts,masks,logit};
    }
    function backward(x,y){
      const {p,conv,acts,masks}=forward(x,true);
      let delta=[p-y];
      for(let l=offsets.length-1;l>=0;l--){
        const prev=acts[l],n=prev.length,dx=Array(n).fill(0);
        for(let i=0;i<delta.length;i++){
          const base=offsets[l]+i*(n+1);
          grads[base+n]+=delta[i];
          for(let j=0;j<n;j++){grads[base+j]+=delta[i]*prev[j];dx[j]+=delta[i]*params[base+j];}
        }
        if(l)for(let j=0;j<n;j++){const s=masks[l-1][j];dx[j]*=s?s*(1-(prev[j]/s)**2):0;}
        delta=dx;
      }
      if(cfg.cnn)for(let k=0;k<2;k++)for(let i=0;i<36;i++){
        if(conv[36*k+i]<=0)continue;
        const row=Math.floor(i/6),col=i%6,d=delta[k*9+Math.floor(row/2)*3+Math.floor(col/2)]/4;
        grads[k*10+9]+=d;
        for(let j=0;j<9;j++)grads[k*10+j]+=d*x[(row+Math.floor(j/3))*8+col+j%3];
      }
    }
    function epoch(){
      const order=rows.slice();
      for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
      for(let i=0;i<order.length;i+=cfg.batch){
        grads.fill(0);const batch=order.slice(i,i+cfg.batch);
        for(let {x,y} of batch){
          if(cfg.augment&&random()<.5)x=x.map((_,i)=>x[i-i%8+7-i%8]);
          backward(x,y);
        }
        for(let j=0;j<size;j++){
          velocity[j]=(cfg.optimizer ? .85 : 0)*velocity[j]+grads[j]/batch.length+(cfg.decay||0)*params[j];
          params[j]-=cfg.lr*velocity[j];
        }
        updates++;
      }
    }
    const evaluate=data=>{
      let correct=0,loss=0;
      for(const r of data){const {logit:z,p}=forward(r.x);correct+=+(+(p>=.5)===r.y);loss+=Math.max(z,0)-r.y*z+Math.log1p(Math.exp(-Math.abs(z)));}
      return {acc:correct/data.length,loss:loss/data.length};
    };
    return {forward,epoch,evaluate,save:()=>({params:params.slice(),velocity:velocity.slice(),updates,seed})};
  }
  Studio.engine=engine;
  function advance({cfg,train,valid,state}){
    const m=engine(cfg,train,state);m.epoch();return {state:m.save(),tr:m.evaluate(train),va:m.evaluate(valid)};
  }
  function cloud(kind){
    const rand=rng(19);
    return array(180,i=>{
      let x=rand()*2-1,y=rand()*2-1,l=i%2,t=rand()*Math.PI;
      if(!kind)l=+(x+y>0);
      if(kind===1)l=+(x*y>0);
      if(kind===2)l=+(x*x+y*y<.55);
      if(kind===3){x=.65*Math.cos(t)*(l?1:-1)+(l?.3:-.3);y=(.68*Math.sin(t)-.22)*(l?-1:1);}
      if(kind===4){const r=rand();x=r*Math.cos(6*r+l*Math.PI);y=r*Math.sin(6*r+l*Math.PI);}
      return {x:[x,y],y:l};
    });
  }
  for(const id of ["C08","C10","C11","C12"])modules[id]=a=>{
    const {v}=a,plane=id==="C08",cnn=id==="C11",over=id==="C12";
    if(plane)a.controls([["shape","点集",["直线","异或","同心圆","双月","螺旋"],1]]);
    if(!cnn)a.controls([["layers","隐藏层数",0,3,plane?2:1],["width","每层单元",2,20,8]]);
    a.controls([["lr","学习率",.005,.6,cnn?.1:.05,.005],["batch","批大小",1,32,8],["optimizer","优化器",["SGD 随机梯度","动量法"],1],["epochs","追加轮数",1,150,30]]);
    if(over)a.controls([["count","训练样本",8,72,24],["wrong","错标 %",0,50,15],["decay","权重衰减",0,.05,0,.001],["drop","随机失活",0,.6,0,.05],["augment","训练增强",["关闭","水平翻转"]],["early","早停",["关闭","连续 6 轮未改善"]]]);
    if(cnn)a.controls([["time","参数快照",["初始","中途","当前"],2],["kernel","通道",["核一","核二"]],["sample","训练样本序号",1,72,1]]);
    const loss=a.pane("交叉熵损失 · 青色训练，橙色验证",360,180),acc=a.pane("准确率 · 纵轴 0–1",360,180);
    let boundary,diagram,img,kernel,conv,relu,pool;
    if(plane){boundary=a.pane("决策边界 · 点选查看神经元响应",220,220,true);diagram=a.pane("隐藏单元 · 颜色表示正负，大小表示强弱",340,260);}
    if(cnn){img=a.pane("输入 · 橙框为感受野",80,80,true);kernel=a.pane("卷积核 · 青正橙负",3,3);conv=a.pane("卷积结果",6,6);relu=a.pane("ReLU 激活",6,6);pool=a.pane("平均池化 · 点击格子",3,3);}
    let worker,active=false,timer,cfg,train,valid,test,state,history,best,remaining,selected=[.3,.5],cell=4,testResult="",mode="",message="",token=0,previous="";
    const stop=()=>{token++;active=false;clearTimeout(timer);worker?.terminate();worker=null;};
    a.leave=stop;
    function reset(){
      stop();cfg={seed:42,cnn,...v};message="";testResult="";mode="";
      [train,valid,test]=split(plane?cloud(v.shape):datasets(42,120));
      if(over){
        const rand=rng(123);train=train.slice(0,v.count).map(r=>({...r,y:rand()<v.wrong/100?1-r.y:r.y}));
      }
      const m=engine(cfg,train);state=m.save();history=[{state,tr:m.evaluate(train),va:m.evaluate(valid)}];best=0;
    }
    a.change=k=>{if(!["epochs","time","sample","kernel"].includes(k)){if(over&&history.length>1)previous="上次运行 · 第 "+(history.length-1)+" 轮，最佳验证损失 "+f(history[best].va.loss,4);reset();}};
    function run(n){
      if(active||history.length>=501)return;
      if(testResult){message="测试集已揭晓。重置可重做演示，同一批测试图不能再当作全新的证据。";return;}
      remaining=n;active=true;message="";const ticket=++token;
      function done(data){
        if(ticket!==token)return;
        state=data.state;history.push(data);remaining--;
        if(data.va.loss<history[best].va.loss)best=history.length-1;
        if(v.early&&history.length-1-best>=6){
          state=history[best].state;message="已早停，恢复到第 "+best+" 轮。";stop();
        }else if(!remaining||history.length>=501){stop();if(history.length>=501)message="已达 500 轮，请重置。";}
        else timer=setTimeout(next,12);
        a.refresh();
      }
      function fallback(){worker?.terminate();worker=null;mode="页面分轮计算";next();}
      function next(){
        if(ticket!==token)return;
        const packet={cfg,train,valid,state};
        if(worker)worker.postMessage(packet);else timer=setTimeout(()=>{if(ticket===token)done(advance(packet));},5);
      }
      try{
        const url=URL.createObjectURL(new Blob([engine.toString(),";",advance.toString(),";onmessage=e=>postMessage(advance(e.data))"],{type:"text/javascript"}));
        try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
        mode="后台线程";worker.onmessage=e=>done(e.data);worker.onerror=e=>{e.preventDefault();if(ticket===token)fallback();};next();
      }catch{fallback();}
    }
    const actions=a.buttons({"训练一轮":()=>run(1),"连续训练":()=>run(v.epochs),"暂停":stop,"重置训练":reset,"揭晓测试集":()=>{stop();const result=engine(cfg,train,state).evaluate(test);testResult="测试准确率 "+f(100*result.acc,1)+"% · 损失 "+f(result.loss,4);}});
    loss.parentNode.parentNode.before(actions);
    a.note("训练和验证使用分开的样本。改变结构或训练参数会重新初始化。测试前先定方案。"+(plane?"点集用于展示非线性边界。":cnn?"卷积核与分类头一起更新。":"输入为 64 个灰度值，隐藏层使用 tanh（双曲正切）。"));
    const out=a.out();
    if(cnn)pointer(pool,(x,y)=>{cell=y*3+x;a.draw();});
    if(plane)pointer(boundary,(x,y)=>{selected=[x/110-1,1-y/110];a.refresh();});
    a.draw=()=>{
      actions.children[0].disabled=actions.children[1].disabled=active||!!testResult||history.length>=501;
      actions.children[2].disabled=!active;
      actions.children[4].disabled=active||history.length<2;
      const last=history.at(-1),hi=Math.max(1,...history.map(r=>Math.max(r.tr.loss,r.va.loss)));
      plot(loss,[history.map(r=>r.tr.loss),history.map(r=>r.va.loss)],0,hi);plot(acc,[history.map(r=>r.tr.acc),history.map(r=>r.va.acc)]);
      let info="训练 / 验证 / 测试 "+[train.length,valid.length,test.length].join(" / ")+" · "+state.params.length+" 个参数 · "+mode+"\n第 "+(history.length-1)+" 轮 · 累计更新 "+last.state.updates+" 次 · 损失纵轴 0–"+f(hi)+"\n训练损失 "+f(last.tr.loss,4)+"，验证损失 "+f(last.va.loss,4)+" · 验证准确率 "+f(100*last.va.acc,1)+"% · 最佳验证损失在第 "+best+" 轮";
      if(plane){
        const m=engine(cfg,train,state),g=boundary.getContext("2d");
        for(let i=0;i<220;i+=5)for(let j=0;j<220;j+=5){const p=m.forward([i/110-1,1-j/110]).p;g.fillStyle="rgb("+Math.round(22+p*106)+",70,"+Math.round(102-p*65)+")";g.fillRect(i,j,5,5);}
        for(const r of train)point(boundary,110+110*r.x[0],110-110*r.x[1],r.y,2);
        const res=m.forward(selected),ctx=diagram.getContext("2d");ctx.clearRect(0,0,340,260);
        const xy=(l,i)=>[20+300*l/(res.acts.length-1),260*(i+.5)/res.acts[l].length];
        res.acts.forEach((layer,l)=>layer.forEach((z,i)=>{
          if(l){ctx.strokeStyle="#79aec148";ctx.beginPath();res.acts[l-1].forEach((_,j)=>{ctx.moveTo(...xy(l-1,j));ctx.lineTo(...xy(l,i));});ctx.stroke();}
          point(diagram,...xy(l,i),z<0,2+Math.min(5,Math.abs(z)*5));
        }));info+="\n选中坐标 "+selected.map(x=>f(x)).join(", ")+" · 橙类概率 "+f(res.p,4);
      }
      if(cnn){
        const idx=[0,Math.floor((history.length-1)/2),history.length-1][v.time],snap=history[idx].state,x=train[v.sample-1].x,res=engine(cfg,train,snap).forward(x),k=v.kernel;
        paint(img,(u,w)=>255*x[(w/10|0)*8+(u/10|0)]);
        const g=img.getContext("2d");g.strokeStyle="#ffbe67";g.lineWidth=2;g.strokeRect(20*(cell%3)+1,20*Math.floor(cell/3)+1,38,38);
        paint(kernel,(_,__,i)=>{const z=snap.params[10*k+i];return z<0?[255*-z,130*-z,30]:[25,235*z,200*z];});
        paint(conv,(_,__,i)=>128+res.conv[36*k+i]*65);paint(relu,(_,__,i)=>Math.max(0,res.conv[36*k+i])*130);paint(pool,(_,__,i)=>res.pool[9*k+i]*130);
        info+="\n第 "+idx+" 轮 · 核权重 "+snap.params.slice(10*k,10*k+9).map(x=>f(x,3)).join("，")+"\n18 维池化向量 · 选中值 "+f(res.pool[9*k+cell],4)+" · 分类分数 "+f(res.logit,4)+" · 细纹概率 "+f(res.p,4)+" · 真值 "+"粗细"[train[v.sample-1].y];
      }
      out([info,previous,message,testResult].filter(Boolean).join("\n"));a.root.dataset.running=String(active);
    };
    reset();
  };
})();
