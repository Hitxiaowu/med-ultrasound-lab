(()=>{
  const {modules,raw,W,H,N,node,paint,plot,pointer,clip,f,rng}=Studio;
  const array=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const pixel=(src,x,y,w=W,h=H)=>src[clip(y,0,h-1)*w+clip(x,0,w-1)];
  function noise(src,kind,level,seed){
    const rand=rng(seed),gauss=()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(6.283185*rand());
    return src.map(v=>{
      if(!level)return v;
      let x=v;
      if(!kind)x+=gauss()*level;
      if(kind===1&&rand()<level/300)x=rand()<.5?0:255;
      if(kind===2){
        const unit=(level/10)**2,lambda=v/unit;
        if(lambda>60)x=unit*(lambda+Math.sqrt(lambda)*gauss());
        else {let p=1,k=0;do{k++;p*=rand();}while(p>Math.exp(-lambda));x=(k-1)*unit;}
      }
      if(kind===3)x*=1+gauss()*level/100;
      return clip(Math.round(x));
    });
  }
  function filter(src,kind,r=1,s=1){
    const result=new Uint8ClampedArray(N),patch=[],weights=[];
    for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)weights.push(Math.exp(-(x*x+y*y)/(2*s*s)));
    for(let i=0;i<N;i++){
      let sum=0,total=0,k=0;
      for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
        const p=pixel(src,i%W+x,Math.floor(i/W)+y);
        let weight=kind>=2?weights[k]:1;
        if(kind===3)weight*=Math.exp(-((p-src[i])**2)/1250);
        patch[k++]=p;sum+=weight*p;total+=weight;
      }
      result[i]=kind===1?patch.sort((x,y)=>x-y)[k>>1]:kind===4?2*src[i]-sum/total:sum/total;
    }
    return result;
  }
  function metrics(x,y){
    let u=0,v=0,s=0,t=0,c=0,m=0;
    for(let i=0;i<x.length;i++){u+=x[i];v+=y[i];s+=x[i]**2;t+=y[i]**2;c+=x[i]*y[i];m+=(x[i]-y[i])**2;}
    const n=x.length;u/=n;v/=n;m/=n;
    const score=(2*u*v+6.5025)*(2*(c/n-u*v)+58.5225)/((u*u+v*v+6.5025)*(s/n-u*u+t/n-v*v+58.5225));
    return "MSE "+f(m)+" · PSNR "+(m?f(10*Math.log10(65025/m)):"∞")+" dB · 全图 SSIM "+f(score,4);
  }
  const noises=["高斯","椒盐","泊松","乘性散斑"],filters=["均值","中值","高斯","双边","锐化"];
  Object.assign(Studio,{noise,filter,metrics,noises,filters,array});
  modules.B01=a=>{
    const {v}=a,values=array(25,i=>raw[W*(74+Math.floor(i/5))+90+i%5]);
    a.controls([["size","矩阵",["3 × 3","5 × 5"]],["zoom","放大倍数",2,16,8],["row","行",1,3,2],["col","列",1,3,2],["gray","灰度",0,255,values[6]]]);
    const box=a.add("div",null,"grid"),c=a.pane("放大图 · 点选任意像素",5,5),out=a.out();
    const index=()=>5*(v.row-1)+v.col-1;
    a.change=k=>{const n=3+2*v.size;for(const p of ["row","col"]){a.inputs[p].max=n;a.set(p,Math.min(v[p],n));}
      if(k==="gray")values[index()]=v.gray;else a.set("gray",values[index()]);};
    function pick(x,y){a.set("col",x+1);a.set("row",y+1);a.change();a.draw();}
    pointer(c,pick);
    a.draw=()=>{const n=3+2*v.size;c.width=c.height=n;c.style.width=Math.min(100,v.zoom*6.25)+"%";
      box.style.gridTemplateColumns="repeat("+n+",1fr)";box.replaceChildren();
      paint(c,(x,y)=>{const p=values[y*5+x],b=node("button",box,p);b.onclick=()=>pick(x,y);b.setAttribute("aria-pressed",y*5+x===index());return p;});
      out("第 "+v.row+" 行，第 "+v.col+" 列 · 灰度 "+v.gray+" · 从零开始的索引 "+((v.row-1)*n+v.col-1));};
  };
  modules.B02=a=>{
    const {v}=a,bits=[1,2,4,8,12,16];
    a.controls([["bits","位深",bits.map(x=>x+" 位"),4],["value","原始编码",0,4095,1024],["r","红",0,255,195],["g","绿",0,255,105],["b","蓝",0,255,55]]);
    const c=a.pane("量化渐变、选中灰度和 RGB 彩色",512,180),out=a.out();
    a.change=k=>{if(k==="bits"){const e=a.inputs.value,t=v.value/e.max;e.max=2**bits[v.bits]-1;a.set("value",Math.round(t*e.max));}};
    a.draw=()=>{const m=2**bits[v.bits]-1,g=Math.round(255*v.value/m);
      paint(c,(x,y)=>y<90?Math.round(x/511*m)*255/m:x<256?g:[v.r,v.g,v.b]);
      out((m+1)+" 级 · 原始 "+v.value+" / "+m+" → 屏幕灰度 "+g+" · 红绿蓝 ("+[v.r,v.g,v.b]+")");};
  };
  modules.B03=a=>{
    const {v}=a;
    a.controls([["size","横向采样",["16","32","64","128","256","512"],1],["method","重建",["最近邻","双线性","双三次"]],["field","视野宽 mm",20,200,80]]);
    const c=a.pane("原始 200 × 160",W,H),d=a.pane("重建到相同显示网格",W,H),out=a.out();
    paint(c,(_,__,i)=>raw[i]);
    function weight(t){t=Math.abs(t);return t<1?1-2.5*t*t+1.5*t**3:2-4*t+2.5*t*t-.5*t**3;}
    a.draw=()=>{
      const w=16<<v.size,h=Math.round(w*.8),src=array(w*h,i=>raw[Math.floor(i/w*H/h)*W+Math.floor(i%w*W/w)]);
      paint(d,(x,y)=>{x*=w/W;y*=h/H;
        if(!v.method)return pixel(src,Math.round(x),Math.round(y),w,h);
        const l=Math.floor(x),t=Math.floor(y);let s=0;
        const k=v.method===1?x=>1-Math.abs(x):weight;
        for(let j=1-v.method;j<=v.method;j++)for(let i=1-v.method;i<=v.method;i++)s+=pixel(src,l+i,t+j,w,h)*k(x-l-i)*k(y-t-j);
        return s;});
      out(w+" × "+h+" · 横向间距 "+f(v.field/w,4)+" mm · 超过原图尺寸后没有新增采集信息。");
    };
  };
  modules.B04=a=>{
    const {v}=a;
    a.controls([["offset","亮度",-128,128,0],["scale","对比度",0,3,1,.05],["gamma","伽马",.1,3,1,.05],["inv","方向",["正常","反相"]],["x","输入灰度",0,255,64]]);
    const c=a.pane("处理结果",W,H),d=a.pane("输入 → 输出 · 橙线为原样",256,256);
    a.buttons({"恢复默认":a.reset});const out=a.out();pointer(d,x=>{a.set("x",x);a.draw();});
    a.draw=()=>{const lut=array(256,x=>{const p=255*(clip((x-128)*v.scale+128+v.offset)/255)**v.gamma;return v.inv?255-p:p;});
      paint(c,(x,y,i)=>lut[raw[i]]);plot(d,[lut,array(256,i=>i)],0,255);
      const g=d.getContext("2d");g.fillStyle="white";g.fillRect(v.x-3,252-lut[v.x],7,7);out(v.x+" → "+Math.round(lut[v.x]));};
  };
  modules.B05=a=>{
    const {v}=a;
    a.controls([["sample","示例",["暗区","低对比","双峰"]],["size","窗口边长",10,160,90],["x","中心列",0,199,100],["y","中心行",0,159,80],["eq","映射",["原图","按窗口均衡"]],["bin","查看灰度组",0,63,20]]);
    const c=a.pane("点选窗口 · 橙色为选中组",W,H),d=a.pane("窗口直方图 · 点柱子反查",256,160),out=a.out();
    pointer(c,(x,y)=>{a.set("x",x);a.set("y",y);a.refresh();});pointer(d,x=>{a.set("bin",x>>2);a.refresh();});
    a.draw=()=>{
      const l=clip(v.x-(v.size>>1),0,W-v.size),t=clip(v.y-(v.size>>1),0,H-v.size),hist=new Uint32Array(256),bins=new Uint32Array(64);
      const src=raw.map((p,i)=>v.sample===1?80+p*.3:v.sample===2?(i%W<100?20:145)+p*.3:p);
      const each=fn=>{for(let j=t;j<t+v.size;j++)for(let i=l;i<l+v.size;i++)fn(j*W+i);};
      each(i=>hist[src[i]]++);let n=0;const lut=array(256,i=>v.eq?Math.round(255*(n+=hist[i])/v.size**2):i);
      each(i=>bins[lut[src[i]]>>2]++);const max=Math.max(...bins);
      paint(c,(x,y,i)=>{const p=lut[src[i]];return (p>>2)===v.bin&&x>=l&&x<l+v.size&&y>=t&&y<t+v.size?[255,161,68]:p;});
      const g=c.getContext("2d");g.strokeStyle="#69ffe1";g.strokeRect(l,t,v.size,v.size);
      paint(d,(x,y)=>y>=160-158*bins[x>>2]/max?(x>>2===v.bin?[255,161,68]:[91,221,200]):[16,40,54]);
      out("灰度 "+v.bin*4+"–"+(v.bin*4+3)+" · "+bins[v.bin]+" / "+v.size**2+" 格 · 最高柱 "+max+" 格");
    };
  };
  modules.B06=modules.B07=a=>{
    const {v}=a,isFilter=a.id==="B07";
    a.controls([["kind","噪声",noises,1],["level","强度",0,50,15],["seed","种子",1,99,42]]);
    if(isFilter)a.controls([["op","滤波",filters,1],["radius","窗口半径",1,3,1],["sigma","空间标准差",.3,3,1,.1]]);
    const c=a.pane("无新增噪声的参考图",W,H),d=a.pane("带噪图",W,H),e=isFilter?a.pane("处理后",W,H):null;
    paint(c,(_,__,i)=>raw[i]);a.note("泊松模型在预期计数大于 60 时用正态分布近似。SSIM 采用整幅图的均值和方差。空间标准差用于高斯、双边和锐化。");
    const out=a.out();a.draw=()=>{const x=noise(raw,v.kind,v.level,v.seed);paint(d,(_,__,i)=>x[i]);let text="带噪 · "+metrics(raw,x);
      if(e){const y=filter(x,v.op,v.radius,v.sigma);paint(e,(_,__,i)=>y[i]);text+="\n处理 · "+metrics(raw,y);}out(text);};
  };
  modules.B08=a=>{
    const {v}=a;
    a.controls([["op","算子",["水平差分","Sobel 梯度","拉普拉斯"],1],["smooth","先平滑",["关闭","高斯"]],["cut","阈值",0,255,65]]);
    const c=a.pane("变化强度",W,H),d=a.pane("超过阈值的边缘",W,H),out=a.out();
    a.draw=()=>{const x=v.smooth?filter(raw,2):raw,res=new Uint8ClampedArray(N);let count=0;
      paint(c,(u,w,i)=>{const p=(dx,dy)=>pixel(x,u+dx,w+dy);
        let s=p(1,0)-p(-1,0),t=p(0,1)-p(0,-1);
        const h=p(1,1)-p(-1,-1),k=p(1,-1)-p(-1,1);
        res[i]=[Math.abs(p(1,0)-x[i]),Math.hypot(2*s+h+k,2*t+h-k),Math.abs(4*x[i]-p(1,0)-p(-1,0)-p(0,1)-p(0,-1))][v.op];return res[i];});
      paint(d,(_,__,i)=>{if(res[i]>=v.cut){count++;return 255;}return 0;});out("标记 "+count+" 格，占 "+f(100*count/N)+"%");};
  };
  modules.B09=a=>{
    const {v}=a;
    a.controls([["kernel","预设",["原样","均值","锐化","水平梯度"]],["stride","步幅",1,4,1],["pad","补零层数",0,1,1],["pos","输出位置",0,N-1,16100]]);
    const box=a.add("div",null,"grid");box.style.gridTemplateColumns="repeat(3,1fr)";
    const fields=array(9,i=>{const e=node("input",box);e.type="number";e.step="any";e.setAttribute("aria-label","权重 "+(i+1));e.oninput=a.refresh;return e;});
    const preset=()=>fields.forEach((e,i)=>e.value=[[0,0,0,0,1,0,0,0,0],Array(9).fill(1/9),[0,-1,0,-1,5,-1,0,-1,0],[-1,0,1,-2,0,2,-1,0,1]][v.kernel][i]);preset();
    a.change=k=>{if(k==="kernel")preset();};
    const c=a.pane("输入 · 橙框是当前窗口",W,H),d=a.pane("输出 · 显示时截断到 0–255",W,H);
    const step=()=>{a.set("pos",(v.pos+1)%(+a.inputs.pos.max+1));a.draw();};
    a.buttons({"下一格":step,"播放":()=>a.play(step,160),"暂停":a.stop,"回到起点":()=>{a.stop();a.set("pos",0);}});
    const out=a.out();
    a.draw=()=>{const size=n=>Math.floor((n+2*v.pad-3)/v.stride)+1,w=d.width=size(W),h=d.height=size(H);
      a.inputs.pos.max=w*h-1;a.set("pos",Math.min(w*h-1,v.pos));
      const weights=fields.map(e=>+e.value);let value,terms=[];paint(c,(_,__,i)=>raw[i]);
      paint(d,(x,y,i)=>{let s=0;const l=x*v.stride-v.pad,t=y*v.stride-v.pad;
        for(let j=0;j<9;j++){const X=l+j%3,Y=t+Math.floor(j/3),p=X>=0&&X<W&&Y>=0&&Y<H?raw[Y*W+X]:0;s+=p*weights[j];if(i===v.pos)terms.push(p+"×"+(+f(weights[j],3)));}
        if(i===v.pos){value=s;const g=c.getContext("2d");g.strokeStyle="orange";g.strokeRect(l,t,3,3);}return s;});
      out(w+" × "+h+" · 第 "+(v.pos+1)+" 格\n"+terms.join(" ＋ ")+" ≈ "+f(value));};
  };
})();
