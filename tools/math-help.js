(()=>{
  const {node,f}=Studio;
  // 每项给出起始范围、中文解释和随输入更新的算例。
  const topics=[
    ["比例与百分数","把部分除以总量。下方总共 20 张图。",0,20,5,1,x=>x+" ÷ 20 ＝ "+f(x/20)+" ＝ "+5*x+"%"],
    ["乘积与倒数","固定声速时，频率越高，一个周期走过的距离越短。",1,15,5,.5,x=>"1.54 ÷ "+x+" ＝ "+f(1.54/x,3)+" mm"],
    ["平方与开方","截面离球心越远，留给截圆半径的平方就越少。",0,5,3,.1,x=>"√(25 − "+x+"²) ＝ "+f(Math.sqrt(25-x*x),3)],
    ["幂与位数","每增加一位，编码的组合数就翻一倍。",1,16,8,1,x=>"2 的 "+x+" 次方 ＝ "+2**x+"，最大编码 "+(2**x-1)],
    ["平均数与中位数","只改变第三个数，看看两种代表值会不会一起移动。",0,255,250,1,x=>"[10, 10, "+x+"] 的平均数 "+f((20+x)/3)+"，中位数 10"],
    ["方差与标准差","观察 [0, x] 两个数偏离均值的程度。这里除以总个数。",0,10,4,.1,x=>"均值 "+f(x/2)+"，方差 "+f(x*x/4)+"，标准差 "+f(x/2)],
    ["向量与点积","按位置相乘再相加，卷积和神经元都用到这个动作。",-5,5,3,.1,x=>"[2, "+x+"] · [3, −1] ＝ 6 − ("+x+") ＝ "+f(6-x)],
    ["距离","从原点横走 3 格，再竖走 x 格，直线距离用勾股定理。",0,8,4,.1,x=>"√(3² ＋ "+x+"²) ＝ "+f(Math.hypot(3,x),3)],
    ["直线斜率","输入每增加 1，输出增加斜率这么多。偏置固定为 1。",-4,4,2,.1,x=>"输入从 2 到 3，输出从 "+f(2*x+1)+" 到 "+f(3*x+1)],
    ["指数与概率","把任意分数压缩到 0 和 1 之间。分数为零时两类等可能。",-8,8,0,.1,x=>"1 ÷ (1 ＋ exp(−x)) ＝ "+f(1/(1+Math.exp(-x)),5)],
    ["对数与交叉熵","真类概率越小，负对数给出的惩罚越大。ln 表示自然对数。",.01,1,.5,.01,x=>"−ln("+x+") ＝ "+f(-Math.log(x),4)],
    ["导数与切线","沿横轴挪动很小一步，用高度变化除以步长，估计当前位置的坡度。",-3,7,0,.1,x=>"L＝(x−3)²，右移 0.001 的平均坡度 "+f(2*(x-3)+.001,3)+"，导数 "+f(2*(x-3),3)],
    ["梯度下降","梯度为负就向右走，为正就向左走。起点为 0，梯度为 −6。",.01,1.5,.1,.01,x=>"新位置 0 − "+x+" × (−6) ＝ "+f(6*x)+"，新损失 "+f((6*x-3)**2)],
    ["链式法则","内层把变化放大 2 倍，外层再放大 x 倍，合起来看乘积。",-4,4,3,.1,x=>"总变化率 2 × "+x+" ＝ "+f(2*x)],
    ["集合与交并比","两个区域各有 10 格，拖动改变交集，重叠格子只计一次。",0,10,6,1,x=>"并集 "+(20-x)+"，IoU "+f(x/(20-x),3)+"，Dice "+f(x/10,3)],
    ["矩阵与形状","每个输入和每个输出都连一条线，每个输出另有一个偏置。",1,16,4,1,x=>"2 个输入 → "+x+" 个输出，权重 "+2*x+" 个，偏置 "+x+" 个"]
  ];
  const defaults=[0,1,1,2,1,15,3,1,3,0,5,4,11,6,14,0,5,7,8,10,12,6,15,13,0,15,5,0,14,0];
  const dialog=node("dialog",document.body,null,"math-dialog studio"),top=node("div",dialog,null,"actions");
  node("h3",top,"数学小帮手");node("button",top,"关闭").onclick=()=>dialog.close();
  const menu=node("select",dialog);menu.setAttribute("aria-label","选择数学概念");topics.forEach(([s],i)=>menu.add(new Option(s,i)));
  const text=node("p",dialog),lab=node("label",dialog,"改变 x "),value=node("output",lab),slider=node("input",lab),out=node("div",dialog,null,"readout");
  slider.type="range";out.setAttribute("role","status");
  slider.oninput=()=>{value.textContent=slider.value;out.textContent=topics[menu.selectedIndex][6](+slider.value);};
  menu.onchange=()=>{const [,desc,min,max,x,step]=topics[menu.selectedIndex];text.textContent=desc;Object.assign(slider,{min,max,step,value:x});slider.oninput();};
  syllabus.forEach(({id},i)=>{
    const b=node("button",document.querySelector("#"+id+" .unit-goal"),"数学小帮手");
    b.onclick=()=>{menu.selectedIndex=defaults[i];menu.onchange();dialog.showModal();};
  });
})();
