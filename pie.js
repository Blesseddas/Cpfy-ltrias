// Pie común. Las bolitas son decorativas y no representan ningún sorteo.
(() => {
 const pie=document.querySelector(".pie-q");
 if(!pie)return;
 const links=(obj)=>Object.entries(obj).map(([url,label])=>'<a href="'+url+'">'+label+'</a>').join("");
 if(location.hash==="#t-num"&&document.querySelector("#t-num"))document.querySelector("#t-num").open=true;
 window.addEventListener("hashchange",()=>{if(location.hash==="#t-num"&&document.querySelector("#t-num"))document.querySelector("#t-num").open=true});
 const catalogo=(window.QHLNHoras?.SCH||[]).map(([q])=>'<a href="app.html#quiniela='+encodeURIComponent(q)+'">'+q+'</a>').join("");
 pie.innerHTML=`<div class="pie-in">
   <div class="pie-grupo"><div class="urna">
      <div class="urna-fondo" aria-hidden="true"><div class="urna-halo"></div>
      <svg viewBox="440 0 500 784" class="urna-svg">
        <defs><radialGradient id="metal-q" cx=".34" cy=".24" r=".8"><stop stop-color="#fffef4"/><stop offset=".19" stop-color="#fff2ad"/><stop offset=".49" stop-color="#f6b637"/><stop offset=".8" stop-color="#9f4908"/><stop offset=".94" stop-color="#e6a435"/><stop offset="1" stop-color="#ffe287"/></radialGradient></defs>
        <image href="maquina.webp" width="1338" height="784"/>
        <g id="metal-bolas"></g>
      </svg></div>
      <button type="button" class="urna-switch" aria-pressed="true"><i></i><span>Pausar</span></button>
   </div>
   <div class="pie-marca"><a class="pie-firma" href="index.html"><b>Q</b> QHLN</a>
    <h2>Que hablen<br>los <em>números.</em></h2>
    <p>Resultados, estadísticas y tu registro personal en un solo lugar.</p>
   </div>
   <nav aria-label="Consultas"><h3>Explorar</h3>${links({"index.html#sorteos":"Resultados","app.html":"Estadísticas","app.html#lista":"Mi lista y cuadre","dashboard.html":"Mi panel","dashboard.html#historial":"Historial"})}</nav>
   <nav aria-label="Herramientas"><h3>Herramientas</h3>${links({"app.html#plan":"Plan del día","app.html#pale":"Palé","app.html#tripleta":"Tripleta","app.html#semana":"Top semanal","app.html#buscar":"Buscar número"})}</nav>
   <nav aria-label="Acerca de QHLN"><h3>Ayuda</h3>${links({"index.html#t-how":"Cómo funciona","index.html#t-faq":"Preguntas frecuentes","index.html#t-num":"Fuentes","privacidad.html":"Privacidad","terminos.html":"Términos"})}</nav>
   </div>
   <details class="pie-todas"><summary>Ver los ${QHLNHoras.SCH.length} sorteos</summary><div>${catalogo}</div></details>
   <div class="pie-fin"><b>18+</b><span>Los sorteos son aleatorios. El historial no predice resultados. QHLN no vende jugadas ni garantiza premios. Verifica los pagos con tu banca.</span>
   <button type="button" class="pie-top">Volver arriba ↑</button></div>
 </div>`;
 const reducir=matchMedia("(prefers-reduced-motion:reduce)");
 pie.querySelector(".pie-top").onclick=()=>{scrollTo({top:0,behavior:reducir.matches?"instant":"smooth"});document.querySelector("header a")?.focus({preventScroll:true})};
 const contenedor=pie.querySelector("#metal-bolas"),interruptor=pie.querySelector(".urna-switch");
 const bolas=Array.from({length:23},(_,i)=>{
   const el=document.createElementNS("http://www.w3.org/2000/svg","circle");
   el.setAttribute("r","20");el.setAttribute("fill","url(#metal-q)");contenedor.appendChild(el);
   return {x:569+47*(i%6),y:258+82*Math.floor(i/6)+(i%2)*23,vx:Math.sin(i*14.9)*152,vy:Math.cos(i*17.3)*176,el};
 });
 let activa=!reducir.matches,visible=false,id=0,anterior=0;
 function actualizar(dt){
   for(const p of bolas){
     p.vy+=540*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
     if(p.y>=558){p.vy=-410-Math.random()*240;p.vx+=(686-p.x)*.7}
     if(p.y<233)p.vy=Math.abs(p.vy)*.68;
     if(p.x<560||p.x>812)p.vx=(p.x<560?1:-1)*Math.min(220,Math.abs(p.vx)*.94);
     p.y=Math.max(233,Math.min(558,p.y));p.x=Math.max(560,Math.min(812,p.x));
   }
   for(let i=0;i<bolas.length;i++)for(let j=0;j<i;j++){
     const a=bolas[i],b=bolas[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.sqrt(dx*dx+dy*dy);
     if(!d||d>40)continue;
     const x=dx/d,y=dy/d,v=Math.min(0,(a.vx-b.vx)*x+(a.vy-b.vy)*y)*.91;
     a.vx-=v*x;a.vy-=v*y;b.vx+=v*x;b.vy+=v*y;
     const z=(40-d)/2;a.x+=x*z;a.y+=y*z;b.x-=x*z;b.y-=y*z;
   }
   for(const p of bolas){p.el.setAttribute("cx",p.x.toFixed(1));p.el.setAttribute("cy",p.y.toFixed(1))}
 }
 function paso(t){
   if(t-anterior>=32){
     const dt=anterior?Math.min((t-anterior)/1000,.04):0;
     actualizar(dt/2);actualizar(dt/2);anterior=t;
   }
   id=requestAnimationFrame(paso);
 }
 function iniciar(){
   cancelAnimationFrame(id);anterior=0;
   if(activa&&visible&&!document.hidden)id=requestAnimationFrame(paso);
   interruptor.setAttribute("aria-pressed",String(activa));
   interruptor.querySelector("span").textContent=activa?"Pausar":"Animar";
   interruptor.setAttribute("aria-label",activa?"Pausar la máquina":"Animar la máquina");
 }
 for(let i=0;i<43;i++)actualizar(.016);
 interruptor.onclick=()=>{activa=!activa;iniciar()};
 reducir.addEventListener("change",()=>{activa=!reducir.matches;iniciar()});
 document.addEventListener("visibilitychange",iniciar);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;iniciar()}).observe(contenedor.ownerSVGElement);
 iniciar();
 const premios=document.querySelector("#prizes");
 if(premios){
   let clave="";
   const entrada=()=>{
     if(clave===premios.textContent||reducir.matches)return;
     clave=premios.textContent;
     premios.querySelectorAll(".orb").forEach((el,i)=>el.animate([
       {translate:"0 -12px",opacity:.32},{translate:"0 3px",opacity:1,offset:.68},{translate:"0 0",opacity:1}
     ],{duration:495,delay:i*75,easing:"cubic-bezier(.18,.67,.27,1)"}));
   };
   new MutationObserver(entrada).observe(premios,{childList:true,subtree:true});
   entrada();
 }
})();