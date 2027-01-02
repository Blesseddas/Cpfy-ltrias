/* Informes A4 locales. Recibe la selección visible y devuelve el documento sin descargarlo. */
(function (root) {
  "use strict";
  const tinta = "#112B48", azul = "#22476B", oro = "#F5C151", gris = "#475F76";
  const claro = "#EDF3F8", papel = "#FFFFFF", linea = "#D3DEE8", verde = "#086A56";
  const rotulo = root.QHLNHoras?.rotulo ?? String;
  const limpiar = x => rotulo(String(x ?? "")).replace(/\s+/g, " ").trim();
  const fecha = d => /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("/") : limpiar(d);
  const fmt = new Intl.NumberFormat("es-DO", {maximumFractionDigits: 2});
  const importe = n => n == null || n === "" || !Number.isFinite(+n) ? "—" : fmt.format(+n);
  const dinero = n => importe(n) === "—" ? "—" : (n<0?"-":"")+"RD$ "+importe(Math.abs(n));
  const numeros = ns => ns?.length ? ns.map(n => n || "—").join(" · ") : "—";
  const texto = el => limpiar(el?.textContent);
  const todos = (el, sel) => Array.from(el.querySelectorAll(sel));
  const opcion = (el, sel) => texto(el.querySelector(sel)?.selectedOptions?.[0]);
  const seleccion = el => todos(el, ".fb").filter(e => e.style.opacity === "1").map(texto);

  function documento(titulo, periodo, privado = false, filtro = '') {
    const doc = new root.jspdf.jsPDF({unit:"pt", format:"a4", compress:true, putOnlyUsedFonts:true});
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const m = 32, ancho = W - 2*m, fin = H - 49;
    let y;
    doc.setProperties({title:titulo, subject:[periodo,filtro].filter(Boolean).join(" / "), author:"", creator:privado ? "Registro" : "QHLN"});
    function caja(x, top, w, h, color) {
      doc.setFillColor(color);
      doc.rect(x, top, w, h, "F");
    }
    function fuente(tam, negrita) {
      doc.setFont("helvetica", negrita ? "bold" : "normal");
      doc.setFontSize(tam);
    }
    function poner(s, x, base, tam = 10, color = tinta, negrita = false, align = "left") {
      fuente(tam, negrita);
      doc.setTextColor(color);
      doc.text(rotulo(String(s)), x, base, {align});
    }
    function partir(s, w, tam, negrita) {
      fuente(tam, negrita);
      return String(s ?? "—").split("\n").flatMap(l => doc.splitTextToSize(limpiar(l) || "—", w - 2));
    }
    function pagina() {
      if (y !== undefined) doc.addPage();
      caja(0, 0, W, 78, tinta);
      caja(m, 19, 4, 39, oro);
      poner(privado ? "REGISTRO PERSONAL" : "QHLN    /    QUE HABLEN LOS NÚMEROS", m+13, 27, 8.5, oro, true);
      poner(titulo, m+13, 52, 20, papel, true);
      poner(periodo, W-m, 27, 9, papel, true, "right");
      poner("PESOS DOMINICANOS   /   RD$", W-m, 52, 8, papel, false, "right");
      y = 96;
    }
    pagina();
    function espacio(h) { if (y+h>fin) pagina(); }
    function nota(s) {
      if (!s) return;
      const ls = partir(s, ancho, 9.5);
      espacio(ls.length*13 + 7);
      ls.forEach(l => { poner(l,m,y+10,9.5,gris); y+=13; });
      y+=7;
    }
    function tituloBloque(s) {
      caja(m,y+3,4,12,oro);
      poner(s,m+11,y+14,12,tinta,true);
      y+=23;
    }
    function indicadores(items) {
      if (!items.length) return;
      const w = (ancho-7*(items.length-1))/items.length;
      const tarjetas = items.map(([k,v]) => {
        const etiqueta = partir(k,w-18,8.5,true);
        let tam=14;
        fuente(tam,true);
        while (doc.getTextWidth(String(v))>w-20 && tam>10) fuente(--tam,true);
        return {etiqueta,tam,valor:partir(v,w-18,tam,true)};
      });
      const n = Math.max(...tarjetas.map(t=>t.etiqueta.length));
      const h = 20 + 11*n + 17*Math.max(...tarjetas.map(t=>t.valor.length));
      espacio(h+9);
      tarjetas.forEach(({etiqueta,valor,tam},i)=>{
        const x=m+i*(w+7), foco=i===items.length-1;
        caja(x,y,w,h,foco?tinta:claro);
        etiqueta.forEach((s,j)=>poner(s,x+9,y+15+11*j,8.5,foco?oro:gris,true));
        valor.forEach((s,j)=>poner(s,x+9,y+21+11*n+17*j,tam,foco?papel:tinta,true));
      });
      y+=h+9;
    }
    function bolas(ns) {
      if (!ns.length) return nota("Sin números seleccionados.");
      const n=ns.length>17&&ns.length<=20?10:17, filas=Math.ceil(ns.length/n);
      espacio(filas*30+7);
      ns.forEach((s,i)=>{
        const x=m+13+i%n*ancho/n, cy=y+13+Math.floor(i/n)*30;
        doc.setFillColor(azul);
        doc.circle(x,cy,11.5,"F");
        poner(s,x,cy+3.5,10,papel,true,"center");
      });
      y+=filas*30+7;
    }

    // Anchos relativos. Un peso negativo alinea las cifras a la derecha.
    // La altura depende del contenido y se repiten las cabeceras en cada salto.
    function tabla(tit, cab, pesos, filas) {
      if (!filas.length) return;
      const total=pesos.reduce((s,p)=>s+Math.abs(p),0);
      const anchos=pesos.map(p=>ancho*Math.abs(p)/total);
      const alto = lineas => 9 + 11*Math.max(...lineas.map(a=>a.length));
      const envolver = (fila, head) => pesos.map((_,i)=>fila[i]===""?[]:partir(fila[i], anchos[i]-11, head?8.5:9, head||i===0));
      const headers=envolver(cab,true), hh=alto(headers);
      function lineaFila(celdas, h, fondo, head=false) {
        caja(m,y,ancho,h,fondo);
        let x=m;
        celdas.forEach((ls,i)=>{
          const der=pesos[i]<0, px=der ? x+anchos[i]-5 : x+5;
          ls.forEach((s,j)=>poner(s,px,y+12+11*j,head?8.5:9,head?papel:tinta,head||i===0,der?"right":"left"));
          x+=anchos[i];
        });
        y+=h;
      }
      function inicio(cont) {
        tituloBloque(tit+(cont?"   /   continuación":""));
        lineaFila(headers,hh,azul,true);
      }
      filas.forEach((fila,i)=>{
        let partes=envolver(fila,false);
        if (!i) {
          espacio(23+hh+alto(partes));
          inicio(false);
        } else if (y+alto(partes)>fin) {
          pagina(); inicio(true);
        }
        // Solo para una fila mayor que una página completa, separar entre líneas.
        while (y+alto(partes)>fin) {
          const n=Math.max(1,Math.floor((fin-y-9)/11));
          lineaFila(partes.map(ls=>ls.slice(0,n)),9+11*n,claro);
          partes=partes.map(ls=>ls.slice(n));
          pagina(); inicio(true);
        }
        lineaFila(partes,alto(partes),i%2?claro:papel);
      });
      caja(m,y,ancho,.6,linea);
      y+=13;
    }
    function evolucion(dias) {
      if (!dias?.length) return;
      espacio(138);
      tituloBloque("Balance acumulado del período");
      const serie=[0];
      dias.forEach(t=>serie.push(serie.at(-1)+t.p-t.c));
      const max=Math.max(...serie), min=Math.min(...serie);
      const px=i=>m+ancho*i/dias.length, py=v=>y+69-57*(v-min)/(max-min||1);
      caja(m,y,ancho,81,claro);
      caja(m,py(0),ancho,.7,gris);
      doc.setDrawColor(verde);
      doc.setLineWidth(1.6);
      for (let i=1;i<serie.length;i++) doc.line(px(i-1),py(serie[i-1]),px(i),py(serie[i]));
      poner(fecha(dias[0].d),m,y+94,8,gris);
      poner("Último saldo del período   "+dinero(serie.at(-1)),W/2,y+94,9,tinta,true,"center");
      poner(fecha(dias.at(-1).d),W-m,y+94,8,gris,false,"right");
      y+=110;
    }
    function terminar() {
      const n=doc.getNumberOfPages();
      for(let i=1;i<=n;i++) {
        doc.setPage(i);
        caja(m,H-36,ancho,.65,linea);
        poner(filtro|| (privado?"Registro personal   /   Importes según las jugadas registradas":
          "QHLN    /    +18    ·    Juega con responsabilidad. El historial no predice resultados."),m,H-20,8.3,gris);
        poner(i+"   /   "+n,W-m,H-20,9,tinta,true,"right");
      }
      return doc;
    }
    return {tabla,nota,indicadores,bolas,evolucion,terminar};
  }

  function lista(p,el,a) {
    p.nota([opcion(el,"#ls"),opcion(el,"#lq"),a.numeros.length+" números seleccionados"].filter(Boolean).join("   /   "));
    p.bolas(a.numeros);
    const parcial=a.sinMonto>0 || a.pendiente>0 || a.excluidas>0;
    p.indicadores([["Planificado",dinero(a.planificado)],["Gasto confirmado",dinero(a.liquidado)],
      ["Premios confirmados",dinero(a.premios)],[parcial?"Balance parcial":"Balance liquidado",dinero(a.confirmadas===0?null:a.balance)]]);
    p.nota("Pendiente de resultado con importe conocido   "+dinero(a.pendiente)+
      (a.sinMonto?"   /   Sin monto definido   "+a.sinMonto:"")+
      (a.excluidas?"   /   Excluidas   "+a.excluidas:"")+
      ". El balance solo incluye gastos y premios confirmados. El guion indica un dato aún no disponible.");
    p.tabla("Cuadre por quiniela",["Quiniela","Estado","Resultado","Monto por número","Gasto","Premio","Neto"],
      [23,16,14,-12,-11,-12,-12],a.filas.map(r=>[r.nombre,r.estado,numeros(r.resultado),
        importe(r.monto),importe(r.neto==null?null:r.costo),importe(r.premio),importe(r.neto)]));
    if (a.filas.length) {
      p.tabla("Acumulados en orden de sorteo",["Quiniela","Gasto acumulado","Premios acumulados","Neto acumulado"],
        [34,-22,-22,-22], a.filas.map(r=>[r.nombre,importe(r.gastoAc),importe(r.premioAc),importe(r.netoAc)]));
    } else p.nota("No hay quinielas para esta selección.");
    p.nota("Aumentar el monto tras una pérdida eleva el gasto y no cambia la probabilidad de acertar.");
  }

  function vista({view,el,tit,d,cuadre,datos}) {
    const periodo=view==="sem" ? opcion(el,"#swk") : fecha(cuadre?.fecha||d);
    const info=datos||el.qhlnDatos;
    const filtro=view==="sem"?[opcion(el,"#sb"),"Top "+info.top,opcion(el,"#qa-group"),info.jugadas?"Mis jugadas":"Simulación"].join("   /   "):"";
    const p=documento(tit,periodo,false,filtro);
    const q=sel=>el.querySelector(sel), valor=sel=>q(sel)?.value;
    function kpis(sel, etiquetas) {
      const valores=todos(el,sel+" .kp > div > b").map(texto);
      if(valores.length) p.indicadores(etiquetas.map((k,i)=>[k,valores[i]||"—"]));
    }
    const filas = cont => todos(cont,"tr").slice(1).map(r=>Array.from(r.cells));
    if (view==="comun") lista(p,el,cuadre);
    if (view==="plan") {
      p.nota("Monto por número   "+dinero(valor("#mo"))+"     /     Números por quiniela   "+valor("#cn")+
        "     /     Tope diario   "+(+valor("#tp")?dinero(valor("#tp")):"Sin tope"));
      kpis("#pl",["Gasto previsto","Premios","Balance liquidado","Pérdida media teórica"]);
      p.nota("El acumulado incluye solo las quinielas activas dentro del tope. Las posiciones entre paréntesis indican coincidencias. Los premios por número son los pagos configurados para cada posición.");
      p.tabla("Detalle del plan",["Quiniela","Números","Pago 1.º / 2.º / 3.º","Costo","Acumulado"],
        [23,23,26,-12,-16],filas(q("#pl")).map(r=>{
          if (r.length<6) return [texto(r[1]),texto(r[2]),"—","—","—"];
          const n=r[2].cloneNode(true);
          todos(n,"small").forEach(s=>s.textContent=" ("+texto(s)+")");
          return [texto(r[1]),texto(n),texto(r[3]),texto(r[4]),texto(r[5])];
        }));
    }
    if (view==="bus") {
      const s=info;
      if (!s) throw new Error("Selecciona un número.");
      p.nota("Número "+s.n+"   /   "+fecha(s.desde)+" a "+fecha(s.hasta)+"   /   "+
        opcion(el,"#qa-lottery")+"   /   "+(s.pos?s.pos+".º premio":"Todas las posiciones")+
        (s.consulta?"   /   Filtro "+s.consulta:"")+(s.solo?"   /   Solo con apariciones":""));
      p.indicadores([["Total histórico",String(s.total)],["En el período",String(s.veces)],["Con apariciones",s.con+" de "+s.cuantas],
        ["Última aparición",s.ultima?fecha(s.ultima.ultimo.dia):"—"]]);
      p.nota("Historial desde "+fecha(s.primerDia)+". Cada posición se cuenta por separado. El filtro de período se aplica a las tres columnas de premios y al detalle de fechas.");
      p.tabla("Resumen por quiniela",["Quiniela","Histórico","1.º","2.º","3.º","Última vez","Sin salir"],
        [31,-13,-7,-7,-7,22,-12],s.visibles.map(f=>[f.nombre,String(f.veces),...f.pos.map(String),
          f.ultimo?fecha(f.ultimo.dia):"—",String(f.sin??"—")]));
      p.tabla("Apariciones en el período",["Quiniela","Fecha","Premio"],[55,25,-20],
        s.visibles.flatMap(f=>f.historial.map(h=>[f.nombre,fecha(h.dia),h.pos+".º"])));
      if(!s.visibles.length) p.nota("Sin quinielas para estos filtros.");
      p.nota("Los resultados anteriores no predicen el próximo sorteo.");
    }
    if (view==="sem") {
      const s=info, t=s.tot;
      const mon=c=>s.valido?dinero(c/100):"—";
      const liquidado=t.sorteos>(t.pendientes||0);
      const total=c=>liquidado?mon(c):"—";
      p.nota(filtro);
      p.nota(s.elegidos.length+" números seleccionados   /   "+mon(s.valor)+" por número"+(s.jugadas?"   /   Multiplicador ×"+s.tablero.multiplicador:"   /   Importe fijo"));
      p.bolas(s.elegidos);
      p.nota(texto(q(".qa-foot")));
      p.indicadores([["Sorteos",String(t.sorteos)],[s.jugadas?"Gasto":"Gasto simulado",total(t.gasto)],[s.jugadas?"Premios":"Premios simulados",total(t.premios)],[s.jugadas?"Balance":"Balance simulado",total(t.balance)]]);
      p.tabla(s.jugadas?"Resumen diario":"Simulación diaria",["Día","Sorteos","Salidas","Gasto","Premios","Balance","Acumulado"],
        [13,-10,-10,-15,-16,-17,-19],s.filas.map(f=>[f.nombre+" "+f.dia.slice(8),...(!f.sorteos?
          ["—","—","—","—","—","—"]:f.pendientes===f.sorteos?[String(f.sorteos),"—","—","—","—","—"]:[String(f.sorteos),String(f.veces),mon(f.gasto),mon(f.premios),mon(f.balance),mon(f.acumulado)])]));
      p.tabla("Apariciones de la selección   /   "+t.veces,["Fecha","Número","Quiniela","Posición",s.jugadas?"Premio":"Premio simulado"],[18,12,33,13,-24],
        s.filas.flatMap(f=>f.hits.map(h=>[fecha(f.dia),h.n,h.quiniela,h.pos+".º",mon(h.premio)])));
    }
    if (view==="sem" && q("#swg .swc")) {
      p.nota("Tablero de marcas separado del resumen   /   "+opcion(el,"#sf")+"   /   Multiplicador   "+opcion(el,"#swm"));
      const k=todos(el,"#swg .kp > div > b").map(texto);
      if (k.length) p.indicadores([["Marcadas",k[1]],["Costo",k[2]],["Premios",k[3]],["Balance",k[4]]]);
      const jugadas=todos(el,"#swg .swc").flatMap(c=>todos(c,".swk.jug").map(b=>{
        const lab=b.getAttribute("aria-label");
        return [texto(c.querySelector("h3")),lab.split(",")[0],lab.split(": ").slice(1).join(": ")];
      }));
      if (jugadas.length) p.tabla("Mi jugada de la semana",["Día","Quiniela","Detalle"],[18,32,50],jugadas);
      todos(el,"#swg .swt").forEach(t=>p.tabla(texto(t.querySelector("h3")),
        ["Quiniela","Resultado","Monto","Costo","Acumulado","Premio","Neto"],
        [23,17,-12,-12,-13,-12,-11],filas(t).map(r=>r.map(texto))));
    }
    if (view==="comb" || view==="pale" || view==="tripleta") {
      p.bolas(seleccion(el));
      if (!q("#gn .kp")) p.nota(texto(q("#gn")));
      else {
        kpis("#gn",["Con coincidencias","Costo total","Premios","Balance liquidado"]);
        p.nota("Los premios y el balance corresponden a quinielas marcadas con resultado. El costo total también incluye las pendientes.");
        const pagos=todos(el,".kp label").filter(l=>!l.hidden && l.querySelector("input"));
        p.nota("Pagos por RD$1   /   "+pagos.map(l=>texto(l)+"   "+importe(l.querySelector("input").value)).join("    ·    "));
        const jugadas=todos(el,"#gq .pi.on").map(r=>[texto(r.querySelector(".ck span")),importe(r.querySelector(".pm").value)]);
        if (jugadas.length) p.tabla("Quinielas marcadas",["Quiniela","Monto por combinación"],[62,-38],jugadas);
        else p.nota("No hay quinielas marcadas.");
        const grupos=todos(el,"#gn .hr").map(r=>[
          texto(r.querySelector(".nm b")),
          todos(r,".bw").map(b=>texto(b.querySelector(".bola"))+" ("+texto(b.querySelector("small"))+")").join(" · "),
          [texto(r.querySelector(".nm small")),todos(r,".ot .chip").map(texto).join(" ")].filter(Boolean).join("\n"),
          Array.from(r.querySelector(".pz").childNodes).map(texto).filter(Boolean).join("\n")
        ]);
        if(grupos.length) p.tabla("Combinaciones con aciertos",["Quiniela","Números y posición","Detalle","Premio"],[24,22,36,-18],grupos);
        else p.nota("Sin combinaciones acertadas en esta fecha.");
        const lista=texto(q("#gn details > div")).split(" · ").filter(Boolean), lotes=[];
        for(let i=0;i<lista.length;i+=8) lotes.push(Array.from({length:8},(_,j)=>lista[i+j]||""));
        p.tabla("Combinaciones generadas   /   "+lista.length,Array.from({length:8},(_,i)=>String(i+1)),Array(8).fill(1),lotes);
      }
    }
    return p.terminar();
  }

  function panel({hist,d,rg,filas=[],c,filtros}) {
    const p=documento(hist?"Historial de jugadas":"Resumen de jugadas",fecha(d),true);
    const periodo=rg?.f && rg.f.slice(0,4)!=="0000" ? fecha(rg.f)+" al "+fecha(rg.t) : "Todo el historial";
    p.nota([periodo,hist&&filtros].filter(Boolean).join("   /   "));
    const saldo=(gasto,premios,pen)=>{
      p.indicadores([["Gasto liquidado",dinero(gasto)],["Premios",dinero(premios)],
        ["Pendiente",dinero(pen)],[pen||c?.T?.faltan?"Balance parcial":"Balance liquidado",dinero(premios-gasto)]]);
      p.nota("Los importes pendientes quedan fuera del gasto liquidado y del balance.");
    };
    if (hist) {
      let coste=0,premio=0,pendiente=0;
      const data=filas.map(r=>{
        const abierto=r.e==="pend";
        const espera=r.t==="q" && abierto ? r.c : r.pend;
        pendiente+=espera||0;
        if(!abierto){coste+=r.c; premio+=r.p;}
        const tipo={q:"Quiniela",p:"Palé",t:"Tripleta"}[r.t];
        const estado=abierto?"Pendiente":r.e==="ac"?"Acierto":"Sin acierto";
        const detalle=[r.k,r.kk?r.kk+" combinaciones":"",r.m?dinero(r.m)+" por número":""].filter(Boolean).join("\n");
        return [fecha(r.d)+"\n"+tipo,detalle,numeros(r.n),numeros(r.r),
          abierto?"—":importe(r.c),abierto?"—":importe(r.p),abierto?"—":importe(r.p-r.c),
          estado+(espera?"\n"+importe(espera)+" en juego":"")];
      });
      saldo(coste,premio,pendiente);
      if (!filas.length) p.nota("No hay jugadas para los filtros elegidos.");
      else {
        p.nota(filas.length+" jugadas   /   "+filas.filter(r=>r.e==="ac").length+" con acierto. El guion indica un dato no registrado o pendiente.");
        p.tabla("Registro detallado",["Fecha y tipo","Quiniela","Jugados","Resultado","Gasto","Premio","Neto","Estado"],
          [12,19,13,12,-10,-10,-10,14],data);
      }
    } else {
      saldo(c.T.gas,c.T.pre,c.T.pen);
      if(c.T.faltan)p.nota("Hay "+c.T.faltan+" jugadas sin importe. Revisa el registro de la lista antes de cerrar el período.");
      p.evolucion(c.days);
      p.indicadores([["Quinielas con resultado",c.nq],["Aciertos en 1.ª",c.hits[0]],
        ["Aciertos en 2.ª",c.hits[1]],["Aciertos en 3.ª",c.hits[2]]]);
      p.nota("Racha actual sin acierto   "+c.racha+"   /   Recuperado   "+
        (c.T.gas?Math.round(c.T.pre*100/c.T.gas)+" %":"Sin gasto liquidado"));
      const tabla=Object.entries(c.pq).map(([k,r])=>[k,r.j,r.a,importe(r.c),importe(r.p),importe(r.p-r.c)]);
      if (tabla.length) p.tabla("Detalle por quiniela",["Quiniela","Jugadas","Aciertos","Gasto","Premios","Neto"],[31,-11,-11,-15,-16,-16],tabla);
      const juegos=["p","t"].filter(k=>c.pt[k].c||c.pt[k].p).map(k=>{
        const r=c.pt[k];
        return [k==="p"?"Palé":"Tripleta",importe(r.c),importe(r.p),importe(r.p-r.c)];
      });
      p.tabla("Combinaciones",["Tipo","Gasto","Premios","Neto"],[28,-24,-24,-24],juegos);
    }
    return p.terminar();
  }

  let motor;
  function preparar() {
    if (root.jspdf?.jsPDF) return Promise.resolve(root.jspdf.jsPDF);
    if (!motor) motor=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="vendor/jspdf.umd.min.js";
      function fallo() {
        script.remove();
        motor=null;
        reject(new Error("No se pudo cargar el generador local de PDF."));
      }
      script.onerror=fallo;
      script.onload=()=>root.jspdf?.jsPDF ? resolve(root.jspdf.jsPDF) : fallo();
      document.head.appendChild(script);
    });
    return motor;
  }
  root.QHLNInformes=Object.freeze({preparar,vista,panel});
})(window);
