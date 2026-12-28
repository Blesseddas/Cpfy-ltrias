// Controles de consulta. Cambian la vista, nunca la selección ni sus importes.
(() => {
  // El HTML se vuelve a generar cada día. El catálogo de presentación se aplica
  // a los controles que ya comparten la vista y los informes PDF.
  const nombres={um:"QHLN Select 25",u:"QHLN Exclusivo",r:"QHLN Conexión",t:"QHLN Total",ay:"QHLN Premium",ay3:"QHLN Elite"};
  const listas=document.getElementById("ls");
  if(listas){
    for(const opcion of listas.options){
      const titulo=nombres[opcion.value];
      if(titulo)opcion.textContent=titulo;
    }
    const ficha=document.getElementById("lm"), bolas=document.getElementById("ch");
    const presentar=()=>{
      const titulo=nombres[listas.value];
      if(!titulo||!ficha||!bolas)return;
      const cantidad=bolas.childElementCount;
      const fecha=document.getElementById("dyt")?.textContent.match(/\d{2}\/\d{2}(?:\/\d{4})?/)?.[0];
      const mensaje=ficha.textContent;
      const aviso=mensaje.match(/(?:Sin resultado de .+?\.|De \d+ quinielas? no hay registro .+|Todavía no hay resultados .+)/)?.[0];
      const repetidos=ficha.querySelector("details");
      const nombre=document.createElement("b");
      nombre.textContent=titulo;
      const total=cantidad+(cantidad===1?" número disponible":" números disponibles");
      ficha.replaceChildren(nombre,(fecha?" · "+fecha:"")+" · "+total+". Esta lista no predice resultados.");
      if(aviso)ficha.append(" "+aviso);
      if(repetidos)ficha.append(repetidos);
      const caja=document.querySelector("#ayc .astc");
      if(caja){
        const h=caja.querySelector("h3"), inicio=caja.querySelector("p")?.firstChild;
        const nota=caja.querySelector(".mu");
        if(h)h.textContent="Comparación histórica · "+titulo;
        if(inicio?.nodeType===3)inicio.data=inicio.data.replace(/(días con resultados, ).*( salieron )/,"$1los números de esta lista$2");
        if(nota)nota.textContent="Los resultados anteriores no predicen los próximos. Cada número tiene la misma probabilidad en cada posición.";
      }
    };
    if(bolas){
      new MutationObserver(presentar).observe(bolas,{childList:true});
      if(bolas.childElementCount)presentar();
    }
    const advertencia=document.querySelector("#comb .warn");
    if(advertencia)for(const nodo of advertencia.childNodes){
      if(nodo.nodeType===3)nodo.data=nodo.data.replace(/Los números salen de la lista de [^.]+\./,"Los números se toman de "+nombres.um+". El orden de la lista no indica la probabilidad de ganar.");
    }
  }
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

// La aplicación se genera a diario. Montar los controles solo cuando sus
// estilos estén disponibles y conservar la vista básica si falla la descarga.
(() => {
  if (!document.getElementById('comun') || document.getElementById('listaUI')) return;
  const estilo = document.createElement('link');
  estilo.rel = 'stylesheet';
  estilo.href = 'listas.css';
  estilo.onload = () => {
    const modulo = document.createElement('script');
    modulo.src = 'listas.js';
    document.head.append(modulo);
  };
  document.head.append(estilo);
})();

// Presentación de las tablas que la aplicación ya dibujó. Se conservan las
// celdas completas para que los PDF sigan incluyendo todos los detalles.
(() => {
  function observar(id, presentar) {
    const panel = document.getElementById(id);
    if (!panel) return;
    function preparar() {
      const tabla = panel.querySelector("table");
      if (!tabla || tabla.hasAttribute("data-presentada")) return;
      const filas = Array.from(tabla.rows).filter(f => f.querySelector("td"));
      if (!filas.length) return;
      tabla.setAttribute("data-presentada","");
      presentar(tabla,filas);
    }
    new MutationObserver(preparar).observe(panel,{childList:true});
    preparar();
  }
  function crear(tag, clase, texto) {
    const el = document.createElement(tag);
    if (clase) el.className = clase;
    if (texto) el.textContent = texto;
    return el;
  }
  observar("sw7", (tabla, filas) => {
    if (!filas.every(f => f.cells.length === 7)) return;
    const resumen = crear("section","detalle-dias");
    const controles = crear("div","detalle-cabecera");
    const alternar = crear("button");
    alternar.type = "button";
    controles.append(crear("h3","","Resumen diario"),alternar);
    resumen.append(controles);
    const cabecera = crear("div","detalle-linea detalle-rotulos");
    const rotulos = ["Día","Sorteos","Apariciones","Gasto","Premios","Balance","Acumulado"];
    rotulos.forEach(t => cabecera.append(crear("span","",t)));
    cabecera.setAttribute("aria-hidden","true");
    resumen.append(cabecera);
    const detalles = [];
    function estado() {
      alternar.textContent = detalles.every(d => d.open) ? "Cerrar todos" : "Abrir todos";
    }
    for (const fila of filas) {
      const celdas = Array.from(fila.cells);
      const dia = crear("details"), linea = crear("summary","detalle-linea");
      const bolas = Array.from(celdas[2].querySelectorAll(".bola"));
      const desglose = crear("div","detalle-premios");
      celdas.forEach((celda,i) => {
        const valor = i === 2 && bolas.length ? String(bolas.length) : celda.textContent.trim();
        const item = crear("span","detalle-valor",valor);
        if (i) item.prepend(crear("small","detalle-etiqueta",rotulos[i]+" "));
        if (i === 5 || i === 6) {
          if (/^[−-]/.test(valor)) item.classList.add("detalle-negativo");
          else if (/^RD\$[1-9]/.test(valor)) item.classList.add("detalle-positivo");
        }
        linea.append(item);
      });
      const importes = crear("div","detalle-importes");
      for (const i of [1,3,4,6]) importes.append(linea.children[i].cloneNode(true));
      for (const bola of bolas) {
        const item = crear("div");
        item.append(bola.cloneNode(true),crear("span","",bola.nextElementSibling?.textContent.trim()));
        desglose.append(item);
      }
      if (!bolas.length) desglose.append(crear("span","",celdas[2].textContent.trim()));
      dia.append(linea,importes,desglose);
      dia.addEventListener("toggle",estado);
      detalles.push(dia);
      resumen.append(dia);
    }
    alternar.onclick = () => {
      const abrir = detalles.some(d => !d.open);
      detalles.forEach(d => d.open = abrir);
      estado();
    };
    estado();
    tabla.before(resumen);
    tabla.hidden = true;
  });

  const filtros = {nombre:"", recientes:false};
  const normalizar = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
  observar("br", (tabla,filas) => {
    if (!filas.every(f => f.cells.length === 4)) return;
    const barra = crear("div","detalle-filtros"), busqueda = crear("input");
    busqueda.type = "search";
    busqueda.placeholder = "Filtrar por nombre";
    busqueda.setAttribute("aria-label","Filtrar por nombre de quiniela");
    busqueda.value = filtros.nombre;
    const opcion = crear("label"), recientes = crear("input");
    recientes.type = "checkbox";
    recientes.checked = filtros.recientes;
    opcion.append(recientes,"Solo con apariciones recientes");
    const limpiar = crear("button","","Limpiar filtros");
    limpiar.type = "button";
    const aviso = crear("div","detalle-aviso");
    aviso.setAttribute("role","status");
    const aplicar = () => {
      filtros.nombre = busqueda.value;
      filtros.recientes = recientes.checked;
      const texto = normalizar(busqueda.value);
      for (const fila of filas) {
        fila.hidden = !normalizar(fila.cells[0].textContent).includes(texto) ||
          (recientes.checked && !fila.cells[3].querySelector(".chip"));
      }
      limpiar.hidden = !busqueda.value && !recientes.checked;
      const vacia = !filas.some(f => !f.hidden);
      tabla.hidden = vacia;
      aviso.textContent = vacia ? "No hay quinielas con estos filtros." :
        limpiar.hidden ? "" : "El total y el PDF incluyen todas las quinielas.";
    };
    busqueda.addEventListener("input",aplicar);
    recientes.addEventListener("change",aplicar);
    limpiar.onclick = () => {
      busqueda.value = "";
      recientes.checked = false;
      aplicar();
      busqueda.focus();
    };
    barra.append(busqueda,opcion,limpiar);
    tabla.before(barra,aviso);
    aplicar();
  });
})();
