// Asistente de QHLN. Clasificación local por vecinos cercanos, con rasgos
// TF-IDF de palabras y trigramas. Las cifras se consultan en el archivo del sitio.
(function (root, crear) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = crear();
  else root.QHLNSoporte = crear();
})(this, function () {
  "use strict";
  const ejemplos = {
    cuenta:"crear una cuenta|como puedo iniciar sesion|como registrarme|me pide cuenta|no puedo entrar a mi panel|como cierro sesion|no me llega el codigo al correo|acceso a las herramientas|iniciar sesion con google",
    saludo:"hola|saludos|necesito ayuda|hola que tal|buenos dias|que puedes hacer|ayuda|soporte|gracias",
    avisos:"notificaciones|avisos|activar las notificaciones|como recibo un aviso|quiero activar los avisos|donde esta la campana|silenciar alertas|desactivar notificaciones|avisame cuando salgan los resultados|mandame una alerta|como activo la campanita|con la app cerrada|permisos del navegador|alertas de resultados",
    guardar:"guardar en mi panel|como registro mis jugadas|registrar jugadas|no se guardan mis jugadas|como anoto mi jugada|como funciona mi panel|revisar las ultimas jugadas|donde estan mis numeros de ayer|donde veo mis jugadas|guardar una lista en el panel|que es el ejemplo del panel",
    copia:"respaldo|como recuperar mis datos|guardar respaldo|se perdieron mis jugadas|cambie de telefono|restaurar la copia|mi historial desaparecio|se borraron mis datos|como pasar los datos a otro celular|mi panel esta vacio|perdi el registro",
    sin:"sin datos|por que dice sin datos|porque ayer sale sin datos|me faltan resultados|no hay datos del dia|el dia sale sin datos|no aparece el resultado|faltan sorteos|porque no veo los resultados de ayer|resultados pendientes|la tabla esta incompleta|faltan los ultimos numeros de la tabla|se ve la version anterior|la pagina no se actualiza",
    fecha:"como cambio la fecha|ver dias anteriores|como consulto otro dia|abrir el calendario|como buscar por fecha|ver resultados del mes pasado|como ver resultados de ayer|buscar una fecha anterior",
    lista:"lista comun|lista de numeros comunes|que son los 25 numeros|por que cambia la lista de ayer|como se hace la lista|que es el puntaje|por que salen 25 si pongo 28|numeros repetidos|por que no me da los 28 numeros|como funciona la lista de ayer|qhln select 25|qhln exclusivo|qhln conexion|qhln total|qhln premium|qhln elite|como veo los numeros comunes|por que se repiten los numeros",
    pdf:"pdf|descargar pdf|quiero el pdf del mes|como descargo un informe|descargar informe mensual|imprimir lista|exportar como pdf|informe del mes|descargar el cuadre|como saco un reporte mensual|quiero imprimir",
    cuadre:"cuadre|cuadre economico|como se calcula el cuadre|como funciona el balance|por que mi balance es negativo|premios y gasto|gasto pendiente|por que queda pendiente|que es una jugada pendiente|cuanto gaste|donde veo mis premios|balance parcial|dinero planificado y liquidado|como calculan el balance|cuanto gane|no me cuadra el dinero|revision manual|como se liquida un pale",
    pre:"preliminar|que significa preliminar|resultado sin confirmar|por que es preliminar|resultados confirmados|cuando se confirma|que es un resultado provisional|porque cambian los premios|que significa confirmado",
    fuentes:"de donde sacan los resultados|son oficiales los resultados|cuales son las fuentes|fuente de los datos|son confiables|como verifico un premio|como cobro un premio|de donde vienen los numeros",
    horario:"horarios|a que hora juega|a que hora sale|cuando es el sorteo|cuando juega|horario de hoy|cual es la hora|cuando cierran|cambiar los horarios|proximo sorteo|cuando sale|hora de los sorteos|reloj|cuenta regresiva",
    resultados:"que salio|resultados|cuales fueron los numeros|que numero salio|dime los resultados|ultimos resultados|resultados de hoy|que numeros salieron ayer|que salio el dia|cuantos sorteos hay|cuantas quinielas salieron|que numeros cayeron|quien salio|que salio hoy|cuantos resultados hay|dame los resultados de ayer",
    favoritos:"mis favoritos|como agrego una quiniela a favoritos|seguir una loteria|como uso la estrella|favoritos|marcar mi favorita|solo mis favoritos",
    pausa:"descanso|quiero dejar de jugar|estoy jugando demasiado|como pausar|pausa de 24 horas|juego responsable|tope semanal|tengo problemas con el juego|quiero parar de apostar|perdi mi dinero|perdi todo jugando|como desactivo mi pausa|limite semanal",
    privado:"privacidad|que guardas|mis datos personales|puedes ver mis jugadas|quien lee mis mensajes|como borro el chat|se guarda la conversacion|eres una ia|eres un robot|que ia eres|como funciona el asistente",
    azar:"que numero va a salir|predice los numeros|dime un numero ganador|que me recomiendas jugar|quiero ganar|que juego hoy|dame numeros para jugar|que numeros van a salir|probabilidades de ganar|predecir la loteria|numero seguro|numero para hoy"
  };
  const normal = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/([ap])\.\s*m\.?/g,"$1m").replace(/[^a-z0-9]+/g," ").trim();
  const omite = new Set("por porque para porfa porfavor favor de del en al un una los las se mi me mis con es y a el la que como lo si".split(" "));
  function rasgos(frase) {
    const v = new Map();
    for (const p of normal(frase).split(" ")) {
      if (!p || omite.has(p) || /^\d{3,}$/.test(p)) continue;
      v.set(p, 1.6);
      const s = "^" + p + "$";
      for (let i=0; i<s.length-2; i++) v.set(":"+s.slice(i,i+3), 1);
    }
    return v;
  }
  function entrenar() {
    const corpus = [], df = new Map();
    for (const [tipo, frases] of Object.entries(ejemplos)) for (const frase of frases.split("|")) {
      const v = rasgos(frase);
      for (const k of v.keys()) df.set(k, (df.get(k)||0)+1);
      corpus.push({tipo,v});
    }
    function vector(v) {
      let n=0;
      for (const [k,t] of v) {
        const w = t * (1 + Math.log((corpus.length+1)/(1+(df.get(k)||0))));
        v.set(k,w); n+=w*w;
      }
      for (const [k,t] of v) v.set(k,t/Math.sqrt(n));
      return v;
    }
    for (const doc of corpus) vector(doc.v);
    return frase => {
      const v=vector(rasgos(frase)), vecinos=[];
      for (const doc of corpus) {
        let sim=0;
        for (const [k,w] of doc.v) sim+=w*(v.get(k)||0);
        if (sim>=0.21) vecinos.push({tipo:doc.tipo,sim});
      }
      vecinos.sort((a,b)=>b.sim-a.sim);
      const votos = new Map();
      for (const {tipo,sim} of vecinos.slice(0,5)) votos.set(tipo,(votos.get(tipo)||0)+sim**4);
      const orden=[...votos].sort((a,b)=>b[1]-a[1]);
      if (!vecinos.length || vecinos[0].sim<0.36 || (orden[1] && orden[0][1]<1.14*orden[1][1] && vecinos[0].sim<0.68)) return "";
      return orden[0][0];
    };
  }
  let predecir;
  const clasificar = frase => (predecir ||= entrenar())(frase);
  const enlaces = {
    cuenta:["Abrir Mi panel","dashboard.html"],
    avisos:["Configurar avisos","#avisos"], guardar:["Ver herramientas","app.html#lista"], copia:["Ir a Mi panel","dashboard.html#bkS"],
    sin:["Ver resultados","index.html#t-hoy"], fecha:["Abrir calendario","index.html#t-hoy"], lista:["Ver la lista","app.html#lista"],
    pdf:["Ver opciones de PDF","app.html#pdf"], cuadre:["Ver balance","dashboard.html#h-bal"], pre:["Consultar fuentes","index.html#t-num"],
    fuentes:["Ver fuentes","index.html#t-num"], horario:["Ver horarios","dashboard.html#h-cd"], resultados:["Ver todos los sorteos","index.html#t-hoy"],
    favoritos:["Elegir favoritos","index.html#t-hoy"], pausa:["Ir a Descanso","dashboard.html#h-pausa"], privado:["Leer sobre privacidad","privacidad.html#avisos"]
  };
  const respuestas = {
    cuenta:"En esta versión puedes abrir Herramientas y Mi panel desde el menú. Tus jugadas se guardan en este navegador. Antes de cambiar de equipo guarda una copia desde Mi panel. Evita compartir contraseñas o códigos en el chat.",
    saludo:"Puedo consultar resultados recientes, explicarte cómo funciona el cuadre o ayudarte a descargar informes. Dime el sorteo y la fecha para buscar sus tres premios.",
    avisos:"Abre la campana y elige todos los sorteos o solo tus favoritos. Para recibir avisos del dispositivo, activa el interruptor y acepta el permiso. Esta versión revisa novedades mientras usas QHLN. Al cerrar la página se detienen.",
    guardar:"En Herramientas, abre la lista o el plan que usas y marca «Guardar en mi panel». En Mi panel puedes revisar el historial. Si ves la indicación de ejemplo, esas cifras son una demostración.",
    copia:"Abre Mi panel en el navegador donde registraste tus jugadas. Pulsa «Guardar respaldo» y conserva el archivo. Para recuperarlo en otro dispositivo usa «Cargar respaldo». Revisa el archivo antes de reemplazar tus datos. El registro de una copia local es independiente del de la web.",
    sin:"«Sin datos» indica que esa vista no encontró resultados de la fecha seleccionada. La lista puede seguir apareciendo porque se calcula con días anteriores. Comprueba la fecha y actualiza Resultados con conexión. Conserva los datos del navegador para proteger tu registro.",
    fecha:"En Resultados, usa las flechas o el calendario para elegir una fecha reciente. En Herramientas puedes consultar el historial y el calendario mensual de cada quiniela.",
    lista:"«QHLN Select 25» muestra como máximo 25 números distintos, aunque pidas 28. La lista de una fecha se calcula con el historial anterior a ese día. Si el historial se corrige, puede cambiar. El puntaje no indica la probabilidad de ganar.",
    pdf:"En Herramientas, elige la vista y abre su menú de PDF. Para un informe mensual, selecciona «Mes anterior completo» o «Elegir un mes». Para el informe de tus jugadas, en Mi panel usa «Descargar PDF».",
    cuadre:"El balance parcial se calcula restando el gasto liquidado a los premios. El total planificado incluye también lo pendiente. Los resultados preliminares quedan fuera del cuadre hasta la confirmación. Si falta el desglose de un palé o una tripleta, revisa esa fila en tu registro.",
    pre:"Un resultado preliminar procede de Lotería de la 1 y falta contrastarlo. Puede cambiar. QHLN espera la confirmación antes de incluirlo en el cuadre o enviarte un aviso.",
    fuentes:"QHLN reúne resultados de EnLotería, Lotería de la 1 y Datos Abiertos RD. Para cobrar un premio, verifica los números con el operador oficial del sorteo.",
    horario:"Los horarios se muestran en hora dominicana. Algunos cambian los domingos y las Americanas varían con el horario de EE. UU. Puedes preguntarme, por ejemplo, «¿A qué hora juega New York Noche?».",
    favoritos:"En Resultados, toca la estrella de cada quiniela que quieras seguir. En la campana, elige «Favoritos» para filtrar los avisos. Tus estrellas quedan en este navegador.",
    pausa:"En Mi panel, busca «Tomarme un descanso» para pausar las herramientas. El descanso se mantiene hasta la fecha elegida y silencia los avisos. También puedes definir un tope semanal en esa página.",
    privado:"Soy un asistente local. Clasifico tu pregunta y consulto la ayuda y los resultados públicos de QHLN. No leo tus jugadas ni envío el chat a un servidor. Puedes borrar la conversación con la papelera. También se elimina al recargar.",
    azar:"Los sorteos son independientes. El historial y los puntajes no permiten saber qué número va a salir. Puedo consultar un resultado pasado si me indicas el sorteo y la fecha."
  };
  const meses="enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
  const dos = n => String(n).padStart(2,"0");
  const fmt = f => f.split("-").reverse().join("/");
  function fechaValida(f) {
    return /^\d{4}-\d\d-\d\d$/.test(f) && Number.isFinite(Date.parse(f)) && new Date(f).toISOString().slice(0,10)===f;
  }
  function fechaDe(frase,hoy) {
    const s=normal(frase).replace(/(\d+) (?:de (?:la )?)?(manana|tarde|noche)\b/g,"$1"), m=frase.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if(m) return m[1]+"-"+dos(m[2])+"-"+dos(m[3]);
    const d=frase.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?\b/);
    const n=s.match(new RegExp("\\b(\\d{1,2}) (?:de )?("+meses.join("|")+")(?: (?:de )?(\\d{4}))?\\b"));
    const t=s.match(/\b(?:el|del|dia|fecha) (\d{1,2})\b(?! (?:am|pm))/);
    if (d || n || t) {
      const mes=d ? +d[2] : n ? meses.indexOf(n[2])+1 : +hoy.slice(5,7);
      const y=(d||n||[])[3]||hoy.slice(0,4);
      return (y.length===2?"20":"")+y+"-"+dos(mes)+"-"+dos((d||n||t)[1]);
    }
    const rel=s.match(/\b(anteayer|antier|anoche|ayer|hoy|manana)\b/);
    if(rel) return new Date(Date.parse(hoy)+({anteayer:-2,antier:-2,anoche:-1,ayer:-1,hoy:0,manana:1}[rel[1]])*86400000).toISOString().slice(0,10);
    return "";
  }
  function identificar(s,nombres) {
    const familia = s.match(/\b(anguil[l]?a|florida|new york|nueva york|ny|primera|suerte|leidsa|loteka|loteca|nacional|gana mas|real|americanas)\b/);
    if (!familia) return null;
    let raiz=familia[1].replace(/angui[l]+a/,"anguila").replace(/nueva york|^ny$/,"new york").replace("loteca","loteka");
    let opciones=nombres.filter(q=>normal(q).includes(raiz));
    if(raiz==="anguila") {
      const h=s.match(/\b(\d{1,2})(?: 00)? ?(am|pm)\b/) || s.match(/\b(\d{1,2}) (?:de (?:la )?)?(manana|tarde|noche)\b/);
      if (h && h[2].length>2) h[2]=h[2]==="manana"?"am":"pm";
      const sinTurno=s.match(/\b(?:anguilla?|anguila|las) (\d{1,2})\b(?! (?:de )?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))/);
      if(h) opciones=opciones.filter(q=>normal(q).includes(" "+Number(h[1])+" "+h[2]));
      else if (sinTurno && +sinTurno[1]<=12) opciones=opciones.filter(q=>normal(q).includes(" "+Number(sinTurno[1])+" "));
      else if (/\bmananero\b/.test(s)) opciones=opciones.filter(q=>q.includes("Mañanero"));
    } else {
      const turno=s.replace(/\banoche\b/,"noche").match(/\b(noche|tarde|gana mas)\b/) || s.match(/\b(dia)\b(?! \d)/);
      if (turno) opciones=opciones.filter(q=>normal(q).includes(turno[1]));
    }
    return opciones;
  }
  function responder(pregunta,{hoy,horas,filas,anterior,pausa=false,offline=false}) {
    const raw=String(pregunta).trim().slice(0,260), s=normal(raw);
    const fecha=fechaDe(raw,hoy), todas=horas.SCH.map(r=>r[0]);
    let qs=identificar(s,todas), tipo=clasificar(s);
    const respuesta=(texto,lista=[],contexto=null)=>({tipo,texto,lista,contexto,enlace:enlaces[tipo]});
    const sigue=anterior && (/^(y )?(hoy|ayer|anteayer|antier|manana|el \d+|del \d+|para hoy|para ayer|\d+ \d+)( |$)/.test(s)|| (qs && /^y /.test(s)));
    if (/\b(dejar de jugar|problemas con el juego|adiccion|dejar de apostar|pausar|descanso)\b/.test(s)) tipo="pausa";
    else if (/\b(predic\w*|pronostic\w*|apuesta segura|ganador\w*|jugar hoy|recomiend\w* jugar|va[n]? a (?:salir|caer)|que (?:juego|jugar)|numeros? para (?:jugar|hoy|manana))\b/.test(s)) tipo="azar";
    else if (/\bsin datos\b/.test(s)) tipo="sin";
    else if (/\b(pdf|imprimir)\b/.test(s)) tipo="pdf";
    else if (/\b(avisos?|notific\w*|alertas?|campana)\b/.test(s)) tipo="avisos";
    else if (/\b(horas?|horarios?|cuando juega|cuando sale)\b/.test(s)) tipo="horario";
    else if (/\bqhln (?:select(?: 25)?|exclusivo|conexion|total|premium|elite)\b/.test(s)) tipo="lista";
    else if (sigue) {tipo=anterior.tipo; qs=qs||anterior.qs;}
    else if (qs && (!tipo || ["saludo","resultados","fecha"].includes(tipo) || /\b(salio|salieron|resultados?|cayo)\b/.test(s))) tipo="resultados";
    const f=fecha || (sigue && anterior.fecha) || (tipo==="resultados" && /\bultim\w*\b/.test(s) && filas[0]?.fecha) || hoy;
    if (pausa && ["avisos","resultados","horario","sin","lista"].includes(tipo)) {
      tipo="pausa"; return respuesta("Tu descanso está activo. Los avisos están silenciados. Puedes consultar la fecha de fin en Mi panel.");
    }
    if(tipo==="lista" && /\bqhln (?:exclusivo|conexion|total|premium|elite)\b/.test(s)) {
      return respuesta("En Herramientas, abre «Lista de números comunes». Elige la fecha, la lista y las quinielas. Las listas son análisis históricos y no aumentan la probabilidad de ganar.");
    }
    if(tipo==="resultados" && !qs && /\b(?:en|de) (?:la )?(?:loteria|quiniela) (?:de )?(?!(?:hoy|ayer|anoche|la tarde|la noche|el dia|del|dia|dominicana|rd)\b)[a-z]+\b/.test(s))
      return respuesta("No identifico esa quiniela del catálogo. Escribe su nombre como aparece en Resultados.");
    if(!["resultados","horario","sin"].includes(tipo)) return respuesta(respuestas[tipo] || "No pude identificar tu consulta. Prueba con «¿Qué salió en Anguila 10 PM ayer?», «¿Cómo descargo el PDF?» o «¿Cómo funciona el cuadre?».");
    if(!fechaValida(f)) return respuesta("Esa fecha no existe. Escríbela como día/mes/año, por ejemplo 24/12/2026.");
    if(qs && !qs.length) return respuesta("No encuentro ese turno en el catálogo de QHLN. Indica el nombre tal como aparece en Resultados.");
    const contexto={tipo:tipo==="sin"?"resultados":tipo,fecha:f,qs};
    if(tipo==="horario") {
      if(!qs) return respuesta(respuestas.horario,[],contexto);
      const lista=qs.map(q=>({q,fecha:f,hora:horas.hora(q,f)})).sort((a,b)=>a.hora.localeCompare(b.hora));
      return respuesta("Horario del "+fmt(f)+" en República Dominicana.",lista,contexto);
    }
    const dia=filas.filter(x=>x.fecha===f && (!qs||qs.includes(x.q)));
    const confirmados=dia.filter(x=>!x.pre).length;
    const total=confirmados+" resultado"+(confirmados===1?" confirmado":"s confirmados")+(dia.length>confirmados?" y "+(dia.length-confirmados)+" sin confirmar":"");
    const nota=offline?" Estoy usando la copia guardada.":"";
    if(tipo==="sin") return respuesta((fecha?"Para el "+fmt(f)+" encuentro "+total+" en esta copia. ":"")+respuestas.sin+nota,[],contexto);
    if(f>hoy) return respuesta("El "+fmt(f)+" todavía no ha llegado. Solo puedo consultar sorteos pasados o publicados.",[],contexto);
    if(!dia.length && f===hoy && !fecha && !sigue) {
      const ultima=filas.find(x=>!qs || qs.includes(x.q));
      if (ultima) return respuesta("Todavía no tengo resultados de hoy para esta consulta. El último registro disponible es del "+fmt(ultima.fecha)+"."+nota,[],contexto);
    }
    if(!dia.length) return respuesta("No encuentro resultados "+(qs?.length===1?"de "+qs[0]+" ":"")+"del "+fmt(f)+" en los datos disponibles. "+(f===hoy?"Puede que aún estén pendientes.":"Puedes buscar otras fechas en Herramientas.")+nota,[],contexto);
    return respuesta(fmt(f)+" · "+total+". Los premios aparecen en orden de primera, segunda y tercera."+nota,dia,contexto);
  }
  return {clasificar, responder, fechaValida, fechaDe};
});
