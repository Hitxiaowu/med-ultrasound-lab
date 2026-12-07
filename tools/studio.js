const Studio=(()=>{
  const modules={}, live=[], W=200,H=160,N=W*H;
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const raw=decode("{{PIXELS}}"),ref=decode("{{MASK}}");
  const clip=(x,a=0,b=255)=>Math.min(b,Math.max(a,x)), f=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):"未定义";
  const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function node(tag,parent,text,cls){
    const e=document.createElement(tag);if(cls)e.className=cls;
    if(text!=null)e.textContent=text;parent.append(e);return e;
  }
  function paint(c,fn){
    const g=c.getContext("2d"),w=c.width,h=c.height,p=g.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const v=fn(i%w,Math.floor(i/w),i),k=4*i;
      if(typeof v==="number")p.data[k]=p.data[k+1]=p.data[k+2]=v;
      else {p.data[k]=v[0];p.data[k+1]=v[1];p.data[k+2]=v[2];}
      p.data[k+3]=255;
    }
    g.putImageData(p,0,0);
  }
  function plot(c,series,lo=0,hi=1){
    const g=c.getContext("2d"),w=c.width,h=c.height;
    g.clearRect(0,0,w,h);g.lineWidth=1;
    for(let y=0;y<=4;y++){g.fillStyle="#345263";g.fillRect(0,y*(h-1)/4,w,1);}
    series.forEach((a,k)=>{
      g.strokeStyle=["#6be9d0","#ffc078","#ed91c7","#fff"][k%4];g.lineWidth=2.5;g.beginPath();
      if(a.length===1){g.fillStyle=g.strokeStyle;g.fillRect(0,h-4-(h-6)*clip((a[0]-lo)/(hi-lo||1),0,1),5,5);}
      a.forEach((v,i)=>g.lineTo(i*(w-1)/Math.max(1,a.length-1),h-2-(h-4)*clip((v-lo)/(hi-lo||1),0,1)));g.stroke();
    });
  }
  function pointer(c,cb){
    c.classList.add("pick");
    const go=e=>{const r=c.getBoundingClientRect();cb(clip(Math.floor((e.clientX-r.left)*c.width/r.width),0,c.width-1),clip(Math.floor((e.clientY-r.top)*c.height/r.height),0,c.height-1),e.type);};
    c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);go(e);};
    c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))go(e);};
    c.onpointerup=e=>{go(e);c.releasePointerCapture(e.pointerId);};
  }
  function download(name,body,type="application/json"){
    const a=document.createElement("a");a.download=name;a.href=URL.createObjectURL(new Blob([body],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  function setup(root){
    const id=root.dataset.unit,v={},inputs={},defaults={};
    const add=(tag,text,cls)=>node(tag,root,text,cls);
    add("h3","动手试试 · "+syllabus.find(x=>x.code===id).name.slice(4));
    let group,timer,frame;
    const api={root,id,v,inputs,add,draw(){},change(){},stop(){clearInterval(timer);timer=null;},play(fn,delay=130){api.stop();timer=setInterval(fn,delay);},
      refresh(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>api.draw());},
      set(k,val){const e=inputs[k];e.value=val;v[k]=+e.value;if(e.nextSibling)e.nextSibling.textContent=e.value;},
      reset(){api.stop();for(const k in defaults)api.set(k,defaults[k]);api.draw();},
      controls(spec){
        const box=add("div",null,"controls");
        for(const [k,title,min,max,init,step=1] of spec){
          const lab=node("label",box,title),select=Array.isArray(min),e=node(select?"select":"input",lab);
          inputs[k]=e;e.dataset.key=k;e.setAttribute("aria-label",title);
          if(select)min.forEach((s,i)=>e.add(new Option(s,i)));
          else {e.type="range";e.min=min;e.max=max;e.step=step;node("output",lab);}
          api.set(k,defaults[k]=select?max||0:init);
          e.oninput=()=>{api.set(k,e.value);api.change(k);api.refresh();};
        }
        group=null;
      },
      buttons(map){
        const box=add("div",null,"actions");
        for(const [label,fn] of Object.entries(map)){const b=node("button",box,label);b.onclick=()=>{fn(b);api.draw();};}
        group=null;return box;
      },
      pane(title,w=400,h=240,newRow=false){
        if(!group||newRow)group=add("div",null,"panes");
        const fig=node("figure",group);node("figcaption",fig,title);
        const c=node("canvas",fig);c.width=w;c.height=h;c.setAttribute("aria-label",title);return c;
      },
      note:s=>add("p",s,"small"),out(){const r=add("div","","readout");r.setAttribute("role","status");return s=>r.textContent=s;}
    };
    modules[id](api);api.draw();live.push(api);root.dataset.ready="1";
  }
  function activate(){
    live.forEach(a=>{if(a.root.closest("[hidden]")){a.stop();a.leave?.();}});
    document.querySelectorAll(".studio[data-unit]:not([data-ready])").forEach(root=>{if(!root.closest("[hidden]"))setup(root);});
  }
  document.addEventListener("DOMContentLoaded",activate);
  return {modules,activate,raw,ref,W,H,N,node,paint,plot,pointer,clip,f,rng,download};
})();
