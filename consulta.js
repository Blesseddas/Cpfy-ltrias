// Controles de consulta. Cambian la vista, nunca la selección ni sus importes.
(() => {
  const mapa = document.getElementById("gr");
  if (mapa) {
    const detalle = document.createElement("output");
    detalle.className = "freq-value";
    detalle.setAttribute("aria-live","polite");
    mapa.insertAdjacentElement("afterend",detalle);
    const mostrar = b => {
      if (!b) return;
      mapa.querySelectorAll(".seleccion").forEach(x => { x.classList.remove("seleccion"); x.tabIndex=-1; });
      b.classList.add("seleccion"); b.tabIndex=0;
      detalle.textContent = b.title;
    };
    const preparar = () => {
      mapa.querySelectorAll(".cell").forEach((b,i) => {
        b.setAttribute("role","button"); b.tabIndex=i===0?0:-1;
        b.setAttribute("aria-label",b.title);
      });
      detalle.textContent = "Selecciona un número para ver su frecuencia.";
    };
    preparar();
    new MutationObserver(preparar).observe(mapa,{childList:true});
    mapa.addEventListener("click",e=>mostrar(e.target.closest(".cell")));
    mapa.addEventListener("keydown",e=>{
      const m = {ArrowLeft:-1,ArrowRight:1,ArrowDown:10,ArrowUp:-10}[e.key];
      if (!m) return;
      const c = [...mapa.querySelectorAll(".cell")];
      const b = c[c.indexOf(e.target)+m];
      e.preventDefault();
      if (b) {mostrar(b);b.focus();}
    });
  }
  ["pl","cmt","gq"].forEach(id=>{
    const bloque = document.querySelector("body.plantilla_app #"+id);
    if (!bloque) return;
    const boton = document.createElement('button');
    boton.type="button";
    boton.className="expandir";
    boton.setAttribute("aria-controls",id);
    bloque.insertAdjacentElement('afterend',boton);
    const actualizar = ()=>{
      const n = id === "gq" ? bloque.children.length :
        bloque.querySelectorAll(":scope > table > tbody > tr:has(td)").length;
      const abierto=bloque.classList.contains("extendida");
      boton.hidden=n<=4;
      boton.textContent=abierto ? "Mostrar menos" : "Ver las "+n+" quinielas";
      boton.setAttribute("aria-expanded",String(abierto));
      bloque.classList.toggle("abreviada",!abierto && n>4);
    };
    boton.onclick=()=>{
      bloque.classList.toggle("extendida");actualizar();
      if (!bloque.classList.contains("extendida")) bloque.scrollIntoView({block:'start'});
    };
    new MutationObserver(actualizar).observe(bloque,{childList:true});
    actualizar();
  });
})();
