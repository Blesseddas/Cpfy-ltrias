// Lectura nativa. Una única actualización por cuadro cuando cambia el avance.
(()=>{
  "use strict";
  const root=document.documentElement, reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const base=document.querySelector(".constellation svg g"), portada=document.querySelector(".hero");
  const track=document.createElement("div");
  track.className="q-recorrido";
  track.setAttribute("aria-hidden","true");
  track.innerHTML='<div></div>';
  document.body.append(track);
  const bar=track.firstElementChild;
  let orbita,punto,largo,raf=0;
  if(base){
    const el=(tag,props)=>{
      const n=document.createElementNS("http://www.w3.org/2000/svg",tag);
      Object.entries(props).forEach(([k,v])=>n.setAttribute(k,v));base.append(n);return n;
    };
    orbita=el("path",{d:"M 11 188 A 329 121 0 1 1 669 188 A 329 121 0 1 1 11 188",stroke:"#ffd65b","stroke-width":2.5,"stroke-linecap":"round",fill:"none",pathLength:1,"stroke-dasharray":"1 1"});
    punto=el("circle",{r:6,fill:"#ffe89d",stroke:"#b37e19","stroke-width":1});
    largo=orbita.getTotalLength();
  }
  const clamp=n=>Math.max(0,Math.min(1,n));
  function pintar(){
    raf=0;
    const limite=root.scrollHeight-innerHeight, y=scrollY;
    track.hidden=limite<=1||y<=1;
    bar.style.transform="scaleX("+clamp(y/Math.max(1,limite))+")";
    if(!orbita)return;
    const r=portada.getBoundingClientRect();
    if(r.bottom<=0)return;
    const p=clamp(y/Math.max(1,r.height*.9)), avance=.09+.91*(1-(1-p)**3);
    orbita.style.strokeDashoffset=1-avance;
    const pt=orbita.getPointAtLength(largo*avance);
    punto.setAttribute("transform","translate("+pt.x+" "+pt.y+")");
  }
  function pedir(){if(!raf&&!reduce.matches)raf=requestAnimationFrame(pintar)}
  let observer;
  const objetivos="main .utilities,main .faq,.interior main > h2,.interior main > section,.interior main > details,.qfoot,.hero .story";
  function activar(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    observer?.disconnect();
    track.hidden=reduce.matches;
    for(const n of [orbita,punto])if(n)n.style.display=reduce.matches?"none":"";
    if(reduce.matches)return;
    if("IntersectionObserver" in window){
      observer=new IntersectionObserver(items=>items.forEach(e=>{
        if(!e.isIntersecting)return;
        observer.unobserve(e.target);
        e.target.classList.add("q-entrada");
      }),{rootMargin:"0px 0px -3%"});
      document.querySelectorAll(objetivos).forEach(el=>observer.observe(el));
    }
    pintar();
  }
  reduce.addEventListener?.("change",activar);
  addEventListener("scroll",pedir,{passive:true});
  addEventListener("resize",pedir,{passive:true});
  addEventListener("pageshow",pedir);
  if("ResizeObserver" in window)new ResizeObserver(pedir).observe(document.body);
  activar();
})();
