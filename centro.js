// Centro común de ayuda y avisos de la portada, Herramientas y Mi panel.
(() => {
  "use strict";
  const cabecera=document.querySelector(".qhead .qside");
  if (!cabecera || !window.QHLNBandeja || !window.QHLNSoporte || !window.QHLNHoras) return;
  const H=window.QHLNHoras, IA=window.QHLNSoporte, bandeja=window.QHLNBandeja(H,IA);
  const claves={opciones:"qhln:centro",leidos:"qhln:leidos",avisados:"qhln:avisados",favoritos:"qhln:favoritos"};
  const memoria=new Map();
  function obtener(k,defecto) {
    try { return JSON.parse(localStorage.getItem(k)) ?? defecto; }
    catch { return memoria.get(k) ?? defecto; }
  }
  function guardar(k,valor) {
    memoria.set(k,valor);
    try { localStorage.setItem(k,JSON.stringify(valor));return true; }
    catch { return false; }
  }
  function lista(k) { const v=obtener(k,[]);return Array.isArray(v)?v:[]; }
  const descanso=()=>Number(obtener("qhln:v1",{}).pausa)>Date.now();
  const local=location.protocol==="file:";
  const disponible=()=>!local && window.isSecureContext && "Notification" in window && "serviceWorker" in navigator && "ServiceWorkerRegistration" in window && "showNotification" in ServiceWorkerRegistration.prototype;
  const permiso=()=>disponible()?Notification.permission:"incompatible";
  const solo=()=>obtener(claves.opciones,{}).solo===true;
  const activo=()=>permiso()==="granted" && obtener(claves.opciones,{}).activo===true;
  const opciones=cambios=>guardar(claves.opciones,{...obtener(claves.opciones,{}),...cambios});
  const visibles=filas=>bandeja.filtrar(filas,solo(),lista(claves.favoritos),descanso());
  const base=document.getElementById("portada-base");
  bandeja.cargar(base?JSON.parse(base.textContent):window.QHLNCorte);
  let sinRed=local || !navigator.onLine, anterior=null, vista="", aviso="", ocupado=false, cargado=false, temporizador;
  const trazos={
    ia:'M10 3c.8 5.1 2.9 7.2 8 8-5.1.8-7.2 2.9-8 8-.8-5.1-2.9-7.2-8-8 5.1-.8 7.2-2.9 8-8ZM19 2v5m-2.5-2.5h5M19 16v6m-3-3h6',
    campana:'M18.5 10a6.5 6.5 0 0 0-13 0c0 6-2.5 5.6-2.5 7a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1c0-1.4-2.5-1-2.5-7ZM10 21q2 2 4 0M12 2v1',
    cerrar:'m6 6 12 12M6 18 18 6', siguiente:'m9 5 7 7-7 7', enviar:'M12 20V4m-7 7 7-7 7 7',
    borrar:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    fecha:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',
    balance:'M4 20V9m7 11V4m7 16v-7', pdf:'M13 3H5v18h14V9l-6-6Zm0 0v6h6m-7 2v6m-3-3 3 3 3-3',
    privado:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    estrella:'m12 3 3 6 6.5 1-4.8 4.5 1.2 6.5-5.9-3.2L6.1 21l1.2-6.5L2.5 10 9 9z',
    listo:'m4 12 5 5L20 6', abrir:'M7 17 17 7M7 7h10v10'
  };
  const ico=(k,t=20)=>'<svg width="'+t+'" height="'+t+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+trazos[k]+'"/></svg>';
  function nodo(tag,clase,texto) {
    const e=document.createElement(tag);
    if(clase) e.className=clase;
    if(texto!=null) e.textContent=texto;
    return e;
  }
  const acciones=nodo("div","qc-acciones");
  acciones.innerHTML='<button type="button" class="qc-campana" aria-label="Notificaciones" title="Notificaciones" aria-haspopup="dialog" aria-controls="qc-centro">'+ico("campana",21)+'<b hidden></b></button>'+
    '<button type="button" class="qc-ia" aria-label="Abrir asistente de soporte IA" title="Asistente de soporte IA" aria-haspopup="dialog" aria-controls="qc-centro">'+ico("ia",18)+'<span>Soporte <strong>IA</strong></span></button>';
  cabecera.insertBefore(acciones,cabecera.querySelector(".qage"));
  const [campana,asistente]=acciones.querySelectorAll("button");
  const contador=campana.querySelector("b");
  const panel=nodo("dialog","qc");
  panel.id="qc-centro";
  panel.setAttribute("aria-label","Centro de ayuda de QHLN");
  // Solo se interpolan iconos propios. Las preguntas, fechas y resultados usan textContent.
  panel.innerHTML='<div class="qc-marco"><header class="qc-barra">'+
    '<div class="qc-vistas"><button type="button" data-vista="chat">'+ico("ia",18)+'Soporte IA</button><button type="button" data-vista="avisos">'+ico("campana",17)+'Avisos</button></div>'+
    '<button class="qc-icono" type="button" id="qc-borrar" title="Borrar conversación" aria-label="Borrar conversación" hidden>'+ico("borrar",18)+'</button>'+
    '<button class="qc-icono" type="button" id="qc-cerrar" aria-label="Cerrar" title="Cerrar" autofocus>'+ico("cerrar",22)+'</button></header>'+
    '<section id="qc-chat" aria-label="Conversación"><div class="qc-scroll" id="qc-scroll">'+
    '<div id="qc-inicio"><div class="qc-bienvenida"><div class="qc-sello">'+ico("ia",26)+'</div><span>ASISTENTE QHLN</span>'+
    '<h2>¿En qué te ayudo?</h2><p>Consulta un sorteo o pregúntame cómo usar tus herramientas.</p></div>'+
    '<h3>Preguntas frecuentes</h3><div id="qc-sugeridas"></div></div>'+
    '<div id="qc-log" role="log" aria-label="Mensajes" aria-live="polite" aria-relevant="additions"></div></div>'+
    '<div class="qc-compositor"><div id="qc-atajos" hidden></div><form id="qc-form" autocomplete="off">'+
    '<input id="qc-texto" type="text" inputmode="text" autocomplete="off" autocapitalize="sentences" maxlength="260" placeholder="Escribe tu pregunta…" aria-label="Pregunta para el asistente" enterkeyhint="send">'+
    '<button type="submit" aria-label="Enviar pregunta" disabled>'+ico("enviar",21)+'</button></form>'+
    '<div class="qc-pie">'+ico("privado",13)+'IA local · No compartas datos personales</div></div></section>'+
    '<section id="qc-avisos" hidden aria-label="Notificaciones"><div class="qc-config"><div><h2>Avisos del dispositivo</h2><p id="qc-estado" role="status"></p><button id="qc-prueba" type="button" hidden>Probar aviso</button></div>'+
    '<button id="qc-switch" type="button" role="switch" aria-label="Avisos del dispositivo" aria-describedby="qc-estado" aria-checked="false"><span></span></button></div>'+
    '<div class="qc-opciones"><div><button id="qc-todos" type="button">Todos</button><button id="qc-fav" type="button">'+ico("estrella",15)+'Favoritos</button></div>'+
    '<button type="button" id="qc-leer">'+ico("listo",15)+'Marcar leídos</button></div>'+
    '<div id="qc-feed" class="qc-scroll" aria-label="Resultados confirmados"></div><div class="qc-pie" id="qc-nota"></div></section></div>';
  document.body.append(panel);
  const $=id=>panel.querySelector("#qc-"+id);
  const tabs=[...panel.querySelectorAll("[data-vista]")];
  const toast=nodo("button","qc-toast");
  toast.type="button";toast.hidden=true;
  toast.setAttribute("aria-live","polite");
  document.body.append(toast);
  function esconder() { clearTimeout(temporizador);toast.hidden=true; }
  function mostrar(v) {
    if(cabecera.closest("[inert]"))return;
    esconder();
    if(vista!==v)aviso="";
    vista=v;
    for(const b of tabs)b.setAttribute("aria-pressed",String(b.dataset.vista===v));
    $("chat").hidden=v!=="chat"; $("avisos").hidden=v!=="avisos";
    $("borrar").hidden=v!=="chat" || !$("log").children.length;
    if(v==="avisos")pintar();
    if(!panel.open)panel.showModal();
    if(v==="chat" && !matchMedia("(pointer: coarse)").matches)$("texto").focus({preventScroll:true});
  }
  tabs.forEach(b=>b.onclick=()=>mostrar(b.dataset.vista));
  campana.onclick=toast.onclick=()=>mostrar("avisos");
  asistente.onclick=()=>mostrar("chat");
  $("cerrar").onclick=()=>panel.close();
  panel.addEventListener("close",()=>{vista="";});
  panel.addEventListener("click",e=>{if(e.target===panel)panel.close();});
  panel.addEventListener("keydown",e=>e.stopPropagation());
  document.addEventListener("click",e=>{if(e.target.closest("[data-qhln-avisos]"))mostrar("avisos");});
  const encabezado=cabecera.closest(".qhead");
  new MutationObserver(()=>{if(encabezado.inert){esconder();panel.close();}}).observe(encabezado,{attributes:true,attributeFilter:["inert"]});
  function fecha(f) {
    const d=new Date(f+"T12:00:00Z");
    return (f===H.hoy()?"Hoy · ":"")+d.toLocaleDateString("es-DO",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  }
  function fila(x) {
    const linea=nodo("div","qc-resultado"), izq=nodo("div","qc-dato");
    izq.append(nodo("b","",H.rotulo(x.q)));
    const [hh,mm]=x.hora.split(":");
    const reloj=(+hh%12||12)+":"+mm+(+hh<12?" a. m.":" p. m.")+" RD";
    if(x.r) {
      izq.append(nodo("span",x.pre?"qc-pre":"",reloj+(x.pre?" · Preliminar":"")));
      linea.append(izq);
      const nums=nodo("div","qc-premios");
      x.r.forEach((n,i)=>{const bola=nodo("span","",n);bola.setAttribute("aria-label",["Primera","Segunda","Tercera"][i]+" "+n);nums.append(bola);});
      linea.append(nums);
    } else linea.append(izq,nodo("b","qc-hora",reloj));
    return linea;
  }
  function enlace([label,href]) {
    const a=nodo("a","qc-enlace",label);
    a.href=href; a.insertAdjacentHTML("beforeend",ico("abrir",15));
    a.onclick=e=>{if(href==="#avisos"){e.preventDefault();mostrar("avisos");}else panel.close();};
    return a;
  }
  function sugerir(contenedor,titulo,pregunta,icono) {
    const b=nodo("button",""); b.type="button";
    if(icono)b.innerHTML=ico(icono,18);
    b.append(nodo("span","",titulo));
    if(icono)b.insertAdjacentHTML("beforeend",ico("siguiente",15));
    b.onclick=()=>consultar(pregunta);
    contenedor.append(b);
  }
  for (const [texto,icono] of [["¿Cuáles son los últimos resultados?","fecha"],["¿Por qué dice «sin datos»?","campana"],["¿Cómo funciona el cuadre?","balance"],["¿Cómo descargo el PDF del mes?","pdf"]]) sugerir($("sugeridas"),texto,texto,icono);
  function consultar(raw) {
    const pregunta=raw.trim().slice(0,260);
    if(!pregunta)return;
    const r=IA.responder(pregunta,{hoy:H.hoy(),horas:H,filas:bandeja.filas(),anterior,pausa:descanso(),offline:sinRed});
    anterior=r.contexto;
    $("inicio").hidden=true; $("borrar").hidden=false;
    const yo=nodo("p","qc-yo",pregunta), respuesta=nodo("div","qc-respuesta");
    const autor=nodo("b","qc-autor"); autor.innerHTML=ico("ia",15)+"QHLN IA";
    respuesta.append(autor,nodo("p","",H.rotulo(r.texto)));
    if(r.lista.length) {
      const grupo=nodo("div","qc-grupo");
      r.lista.slice(0,3).forEach(x=>grupo.append(fila(x)));
      if(r.lista.length>3) {
        const resto=nodo("details","");resto.append(nodo("summary","","Ver "+(r.lista.length-3)+" más"));
        r.lista.slice(3).forEach(x=>resto.append(fila(x)));
        grupo.append(resto);
      }
      respuesta.append(grupo);
    }
    if(r.enlace)respuesta.append(enlace(r.enlace));
    const log=$("log");
    while(log.children.length>=40) {log.firstChild.remove();log.firstChild.remove();}
    log.append(yo,respuesta);
    $("texto").value=""; $("form").querySelector("button").disabled=true;
    const atajos=$("atajos");atajos.replaceChildren();atajos.hidden=false;
    if(anterior && anterior.fecha!==H.hoy())sugerir(atajos,"¿Y hoy?","¿Y hoy?");
    else if(anterior)sugerir(atajos,"¿Y ayer?","¿Y ayer?");
    else sugerir(atajos,"Resultados","Últimos resultados");
    sugerir(atajos,"Lista de 25","¿Por qué veo solo 25 números en la lista?");
    sugerir(atajos,"Avisos","¿Cómo activo los avisos?");
    if(!matchMedia("(pointer: coarse)").matches)$("texto").focus({preventScroll:true});
    $("scroll").scrollTop+=yo.getBoundingClientRect().top-$("scroll").getBoundingClientRect().top-12;
  }
  $("form").onsubmit=e=>{e.preventDefault();consultar($("texto").value);};
  $("texto").oninput=()=>{$("form").querySelector("button").disabled=!$("texto").value.trim();};
  function limpiar() {
    anterior=null; $("log").replaceChildren();$("texto").value="";$("texto").oninput();
    $("inicio").hidden=false; $("borrar").hidden=true;$("atajos").hidden=true;
    $("scroll").scrollTop=0;
  }
  $("borrar").onclick=()=>{limpiar();$("texto").focus();};
  function estado() {
    const p=permiso(), pausa=descanso(), habilitado=activo() && !pausa;
    const sw=$("switch");
    sw.setAttribute("aria-checked",String(habilitado));
    $("prueba").hidden=!habilitado;
    sw.disabled=pausa || ocupado || p==="incompatible" || p==="denied";
    $("estado").textContent=pausa?"Silenciados durante tu descanso.":ocupado?"Comprobando el permiso…":
      p==="incompatible"?(local?"La campana funciona aquí. Para avisos del dispositivo, abre la web.":"Este navegador permite consultar la campana dentro de QHLN."):
      p==="denied"?"Permiso bloqueado. Puedes cambiarlo en los ajustes del sitio.":aviso ||
      (habilitado?"Activos mientras usas QHLN. Solo resultados confirmados.":"Actívalos para recibir nuevos resultados mientras usas QHLN.");
  }
  function pintar() {
    const pausa=descanso(), fav=solo(), entradas=visibles(bandeja.ultimas());
    const leidos=new Set(obtener(claves.leidos,null)===null?entradas.map(x=>x.clave):lista(claves.leidos));
    const sinLeer=entradas.filter(x=>!leidos.has(x.clave)).length;
    contador.hidden=!sinLeer; contador.textContent=sinLeer>9?"9+":String(sinLeer);
    campana.setAttribute("aria-label","Notificaciones"+(sinLeer?", "+sinLeer+" sin leer":""));
    if(vista!=="avisos")return;
    estado();
    $("todos").setAttribute("aria-pressed",String(!fav));
    $("fav").setAttribute("aria-pressed",String(fav));
    $("leer").disabled=!sinLeer;
    $("nota").textContent=pausa?"Descanso activo":(sinRed?"Copia guardada":"Resultados confirmados")+" · Hora de RD";
    const feed=$("feed"), top=feed.scrollTop, antes=document.activeElement?.dataset.entrada;
    feed.replaceChildren();
    if(!entradas.length) {
      const vacio=nodo("div","qc-vacio");
      vacio.innerHTML=ico(fav?"estrella":"campana",29);
      vacio.append(nodo("b","",pausa?"Estás en descanso":fav?"Sin avisos de favoritos":"Sin resultados confirmados"));
      if(fav&&!pausa) {
        vacio.append(nodo("p","","Usa la estrella de cada sorteo en Resultados. Aquí verás sus últimos premios."),enlace(["Elegir favoritos","index.html#t-hoy"]));
      }
      feed.append(vacio);
    }
    let dia="";
    for(const x of entradas) {
      if(x.fecha!==dia) {dia=x.fecha;feed.append(nodo("h3","",fecha(dia)));}
      const b=nodo("button","qc-item");
      b.dataset.entrada=x.clave; b.type="button";
      const nuevo=!leidos.has(x.clave);
      b.classList.toggle("qc-nuevo",nuevo);b.setAttribute("aria-pressed",String(!nuevo));
      b.setAttribute("aria-label",H.rotulo(x.q)+" "+x.r.join(", ")+(nuevo?". Marcar leído":". Marcar sin leer"));
      b.append(fila(x));
      b.onclick=()=>{const l=new Set(lista(claves.leidos));if(nuevo)l.add(x.clave);else l.delete(x.clave);guardar(claves.leidos,[...l].slice(-180));pintar();};
      feed.append(b);
      if(antes===x.clave)b.focus({preventScroll:true});
    }
    feed.scrollTop=top;
  }
  $("leer").onclick=()=>{
    const l=new Set(lista(claves.leidos));
    visibles(bandeja.ultimas()).forEach(x=>l.add(x.clave));
    guardar(claves.leidos,[...l].slice(-180)); pintar();
  };
  function filtro(valor) {
    aviso=opciones({solo:valor})?"":"La preferencia solo durará esta visita.";
    $("feed").scrollTop=0; pintar();
  }
  $("fav").onclick=()=>filtro(true);$("todos").onclick=()=>filtro(false);
  async function registro() {
    const sw=navigator.serviceWorker;
    let timer;
    try {
      return await Promise.race([
        (async()=>{if(!await sw.getRegistration())await sw.register("./sw.js");return sw.ready;})(),
        new Promise((_,fallo)=>{timer=setTimeout(()=>fallo(Error("Esperando al navegador")),8000);})
      ]);
    } finally { clearTimeout(timer); }
  }
  $("switch").onclick=async()=>{
    if(ocupado || descanso() || !disponible())return;
    aviso="";
    if(activo()){opciones({activo:false});estado();return;}
    ocupado=true;estado();
    try {
      const p=permiso()==="granted"?"granted":await Notification.requestPermission();
      if(p==="granted") {
        const reg=await registro();
        if(!reg.showNotification)throw Error("Avisos no disponibles");
        if(!descanso() && !opciones({activo:true}))aviso="El navegador no permite guardar este ajuste.";
      } else aviso="Permiso pendiente. Puedes seguir usando la campana.";
    } catch { aviso="No se pudo activar en este navegador. Puedes usar la campana."; }
    finally {ocupado=false;estado();}
  };
  $("prueba").onclick=async()=>{
    if(!activo() || descanso())return;
    $("prueba").disabled=true;
    try {
      const reg=await registro();
      if(!activo() || descanso())return;
      await reg.showNotification("QHLN · Prueba de avisos",{body:"Recibirás resultados confirmados mientras usas QHLN.",tag:"qhln-prueba",icon:"icono-192.png",lang:"es-DO",data:{url:"index.html#notificaciones"}});
      aviso="Aviso de prueba enviado al navegador.";
    } catch { aviso="No se pudo mostrar. Revisa los permisos del dispositivo."; }
    finally { $("prueba").disabled=false;estado(); }
  };
  async function notificar(filas) {
    if(!activo() || !filas.length || descanso() || sinRed)return;
    const tarea=async()=>{
      const reg=await registro();
      if(!activo() || descanso() || sinRed)return;
      const avisados=new Set(lista(claves.avisados));
      const nuevas=visibles(filas).filter(x=>!avisados.has(x.clave));
      if(!nuevas.length)return;
      const x=nuevas[0], varios=nuevas.length>1;
      await reg.showNotification(varios?nuevas.length+" nuevos resultados · QHLN":H.rotulo(x.q)+" · QHLN",{
        body:varios?"Abre la campana para consultar los premios confirmados.":x.r.join("  ·  ")+"  —  Resultado confirmado",
        tag:"qhln-resultado-"+x.clave,icon:"icono-192.png",lang:"es-DO",data:{url:"index.html#notificaciones"}
      });
      nuevas.forEach(n=>avisados.add(n.clave));
      guardar(claves.avisados,[...avisados].slice(-120));
    };
    try { if(navigator.locks)await navigator.locks.request("qhln-avisos",tarea);else await tarea(); }
    catch {aviso="El dispositivo no pudo mostrar el aviso. Los resultados siguen en la campana.";estado();}
  }
  function inicializarLeidos() {
    if(obtener(claves.leidos,null)===null && bandeja.ultimas().length)guardar(claves.leidos,bandeja.ultimas().map(x=>x.clave));
  }
  function recibido(j) {
    sinRed=local || !j || !!j.offline || !navigator.onLine;
    const altas=visibles(bandeja.actualizar(j));
    if(!cargado){inicializarLeidos();cargado=true;}
    pintar();
    if(!altas.length || sinRed)return;
    if(!panel.open && !document.hidden && !cabecera.closest("[inert]")) {
      esconder();
      toast.textContent=altas.length===1?H.rotulo(altas[0].q)+" · "+altas[0].r.join("  "):altas.length+" resultados nuevos";
      toast.insertAdjacentHTML("afterbegin",ico("campana",19));toast.hidden=false;
      temporizador=setTimeout(esconder,6500);
    }
    notificar(altas);
  }
  window.addEventListener("qhln:resultados",e=>recibido(e.detail));
  window.addEventListener("qhln:recientes",e=>{bandeja.cargar(e.detail);pintar();});
  window.addEventListener("qhln:preferencias",()=>{if(descanso()){esconder();limpiar();}pintar();});
  window.addEventListener("qhln:borrado",()=>{limpiar();esconder();pintar();});
  window.addEventListener("storage",e=>{
    if(!e.key || e.key==="qhln:v1" || Object.values(claves).includes(e.key)){
      if(descanso()||!e.key){esconder();limpiar();}
      pintar();
    }
  });
  window.addEventListener("offline",()=>{sinRed=true;pintar();});
  function alEnlace() {
    if(location.hash==="#notificaciones")mostrar("avisos");
    if(location.hash==="#soporte")mostrar("chat");
  }
  window.addEventListener("hashchange",alEnlace);
  inicializarLeidos();pintar();alEnlace();
})();
