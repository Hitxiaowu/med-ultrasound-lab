(()=>{
  const {modules,raw,ref,paint,pointer,clip,f,download}=Studio;
  const line=(g,x,y,X,Y,color="#77ebd1")=>{g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();};
  modules.A02=a=>{
    const {v}=a;let t=0;
    a.controls([["freq","频率 MHz",1,12,5],["amp","振幅（相对）",1,10,6],["speed","声速 m/s",1200,1800,1540,10],["density","密度 kg/m³",800,1200,1000,10],["z","另一侧阻抗 MRayl",0,8,1.6,.0001],["angle","入射角 °",0,80,0]]);
    const c=a.pane("纵波 · 白点为介质质点，黄点为跟踪点",500,200),b=a.pane("界面 · 青色入射，橙色反射，白色透射",500,200);
    const tick=()=>{t+=.07;a.draw();};
    a.buttons({"播放慢动作":()=>a.play(tick,45),"暂停":a.stop,"同阻抗":()=>a.set("z",v.density*v.speed/1e6),"空气间隙":()=>a.set("z",0),"恢复":()=>{t=0;a.reset();}});
    a.note("质点只在原位附近往返。下方曲线表示位移。透射侧声速固定为 1450 m/s，空气间隙按钮用阻抗趋近 0 的极限说明反射。斜入射时只示意方向。");
    const out=a.out();
    a.draw=()=>{
      const g=c.getContext("2d"),h=b.getContext("2d"),l=v.speed/v.freq/1000,z=v.speed*v.density/1e6;
      const wave=x=>v.amp*Math.sin(2*Math.PI*(x/(360*l)-v.freq*t/12));
      g.clearRect(0,0,500,200);h.clearRect(0,0,500,200);
      for(let x=5;x<500;x+=10)for(let y=18;y<100;y+=14){g.fillStyle=x===245?"#ffc375":"#bdede9";g.fillRect(x+wave(x)*.55,y,4,4);}
      for(let x=0;x<500;x++)line(g,x,149+4*wave(x),x+1,149+4*wave(x+1));
      const i=v.angle*Math.PI/180,r=Math.asin(1450/v.speed*Math.sin(i));
      h.lineWidth=3;line(h,0,100,500,100,"#8295a8");line(h,250,0,250,200,"#577385");
      line(h,250-98*Math.tan(i),2,250,100);line(h,250,100,250+98*Math.tan(i),2,"#ffba70");
      if(isFinite(r)&&v.z)line(h,250,100,250+98*Math.tan(r),198,"white");
      out("波长 "+f(l,3)+" mm · 本侧声阻抗 "+f(z,3)+" MRayl（兆瑞利）\n"+(v.angle?(isFinite(r)&&v.z?"折射角 "+f(r*180/Math.PI)+"°":"此简化模型无传播透射线"):"垂直入射强度反射率 "+f(100*((v.z-z)/(v.z+z))**2,4)+"%"));
    };
  };
  modules.A03=a=>{
    const {v}=a;
    a.controls([["x","扫描列",1,200,100],["y","深度行",1,160,80],["gain","信号倍数",.2,2,1,.1]]);
    const scene=a.pane("① 教学结构 · 点选位置",200,160),sig=a.pane("② 单列回声 · 横向为幅度，向下时间增加",200,160),image=a.pane("③ 逐列成像 · 点选反查",200,160);
    for(const c of [scene,sig,image])pointer(c,(x,y)=>{a.stop();if(c!==sig)a.set("x",x+1);a.set("y",y+1);a.draw();});
    function step(){a.set("x",v.x+1);if(v.x===200)a.stop();a.draw();}
    a.buttons({"播放":()=>{if(v.x===200)a.set("x",1);a.play(step,36);},"暂停":a.stop,"下一列":step,"从头扫描":()=>{a.stop();a.set("x",1);}});
    a.note("从教学样本灰度反推示意回声包络，每行相隔 0.5 mm，忽略波束形成与压缩。");
    const out=a.out();
    a.draw=()=>{
      const x=v.x-1,y=v.y-1,h=sig.getContext("2d"),p=i=>clip(raw[i]*v.gain);
      paint(scene,(_,__,i)=>ref[i]?39:148);paint(image,(j,_,i)=>j<=x?p(i):[14,36,48]);
      h.clearRect(0,0,200,160);
      for(let i=1;i<160;i++)line(h,p((i-1)*200+x)*.76,i-1,p(i*200+x)*.76,i);
      for(const c of [scene,sig,image]){const g=c.getContext("2d");line(g,0,y,200,y,"#ffbf78");if(c!==sig)line(g,x,0,x,160);}
      out("第 "+v.x+" 列 · 深度 "+y/2+" mm · 往返 "+f(y/1.54)+" μs（微秒） · 显示灰度 "+Math.round(p(y*200+x)));
    };
  };
  modules.A04=a=>{
    const {v}=a;
    a.controls([["shape","立体结构",["球","椭球","圆柱","弯管","两个球"]],["angle","旋转 °",-90,90,0],["tilt","倾斜 °",-90,90,0],["offset","偏移",-65,65,16],["depth","取景中心深度",-50,50,0],["cam","观察方向 °",-180,180,35],["elev","俯仰 °",-85,85,22]]);
    const c=a.pane("三维视图 · 拖动转动相机",320,280),d=a.pane("同一平面 · 几何截面",180,180),e=a.pane("同一截面 · 合成纹理",180,180);
    pointer(c,(x,y)=>{a.set("cam",x/320*360-180);a.set("elev",y/280*170-85);a.refresh();});
    a.buttons({"过中心":()=>{a.set("offset",0);a.set("depth",0);},"横切":()=>a.set("tilt",90),"纵切":()=>a.set("tilt",0),"重置":a.reset});
    const out=a.out(),rad=x=>x*Math.PI/180;
    const inside=(x,y,z)=>[x*x+y*y+z*z<=1600,(x/49)**2+(y/30)**2+(z/21)**2<=1,x*x+z*z<=625&&Math.abs(y)<=55,(Math.hypot(x,y)-37)**2+z*z<=121,(Math.abs(x)-27)**2+y*y+z*z<=441][v.shape];
    a.draw=()=>{
      const [r,t,p,q]=[v.angle,v.tilt,v.cam,v.elev].map(rad),{cos:C,sin:S}=Math,g=c.getContext("2d");
      const plane=(u,w)=>{w+=v.depth;const z=S(t)*w+C(t)*v.offset;return [C(r)*u-S(r)*z,C(t)*w-S(t)*v.offset,S(r)*u+C(r)*z];};
      const project=(x,y,z)=>[160+1.42*(x*C(p)-z*S(p)),140+1.42*(y*C(q)-(x*S(p)+z*C(p))*S(q))];
      g.clearRect(0,0,320,280);g.fillStyle="#7ccac78c";
      for(let x=-60;x<=60;x+=3)for(let y=-60;y<=60;y+=3)for(let z=-60;z<=60;z+=3)
        if(inside(x,y,z)&&(!inside(x+3,y,z)||!inside(x,y+3,z)||!inside(x,y,z+3)||!inside(x-3,y,z)||!inside(x,y-3,z)||!inside(x,y,z-3)))g.fillRect(...project(x,y,z),2,2);
      let count=0;const mask=new Uint8Array(180*180);
      g.fillStyle="#ffbb77";
      paint(d,(x,y,i)=>{const pt=plane(x-90,y-90);if(!inside(...pt))return 22;
        mask[i]=1;count++;if(!(x%2||y%2))g.fillRect(...project(...pt),2,2);return 210;});
      paint(e,(x,y,i)=>(mask[i]?48:129)+(raw[y%160*200+x]-100)*.52);
      for(let k=-70;k<=70;k+=14)for(const j of [0,1])line(g,...project(...plane(...(j?[k,-70]:[-70,k]))),...project(...plane(...(j?[k,70]:[70,k]))),"#ffcc8060");
      out("视野内截面 "+count+" 格 · "+(!count?"未切到目标，试着减小偏移。":v.shape===0&&count>=5025?"已找到球的最大截面。":"橙色点与右侧亮区来自同一组空间坐标。"));
    };
  };
  modules.A05=a=>{
    const {v}=a;
    a.controls([["depth","显示深度 cm",3,12,5,.5],["freq","频率 MHz",2,12,5],["gain","全图增益 dB",-20,30,8],["tgc","远场补偿 dB",0,60,8],["focus","焦点 cm",1,10,2,.5],["range","动态范围 dB",20,90,55],["effect","后方效果",["普通","声影","增强"]],["speckle","散斑强度",0,2,1,.1]]);
    const c=a.pane("固定靶体 · 橙线标焦深，目标中心在 5 cm",200,160);
    let report;
    a.buttons({"恢复":a.reset,"保存扫查记录":()=>download("虚拟扫查.json",JSON.stringify(report,null,2))});
    a.note("任务一 · 看全 4–6 cm 的目标，焦点误差不超过 0.5 cm，让深部背景的平均灰度落在 75–165。仅为合成练习，参数不能用于临床。");
    const out=a.out();
    a.draw=()=>{
      let total=0,n=0;
      paint(c,(x,y,i)=>{
        const d=y*v.depth/160,r=Math.hypot((x-100)/33,d-5),blur=(.03+Math.abs(d-v.focus)*.06)*5/v.freq;
        const target=clip((1+blur-r)/(2*blur),0,1);
        const value=clip((1+(-22+v.gain-v.freq*d+v.tgc*d/v.depth-18*target+(raw[i]-110)*v.speckle/8+(d>6&&Math.abs(x-100)<33?[0,-22,14][v.effect]:0))/v.range)*255);
        if(d>=5.5&&d<6&&x<45){total+=value;n++;}return value;
      });
      line(c.getContext("2d"),0,160*v.focus/v.depth,22,160*v.focus/v.depth,"#ffc675");
      const mean=total/n,checks=[v.depth>6,Math.abs(v.focus-5)<=.5,mean>=75&&mean<=165];
      report={参数:{...v},深部灰度:n?mean:null,通过:checks.every(Boolean)};
      out(["完整显示","焦点","深部亮度 "+(n?f(mean,1):"超出视野")].map((s,i)=>(checks[i]?"✓ ":"待调整 ")+s).join(" · ")+(report.通过?"\n任务通过，可保存记录。":""));
    };
  };
})();
