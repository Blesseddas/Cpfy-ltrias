/* Herramientas de análisis de QHLN. Solo resultados completos de la base histórica. */
(function(root) {
"use strict";
const rotulo = root.QHLNHoras?.rotulo ?? (s=>s);
const pad = n=>String(n).padStart(2,"0");
const meses="ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
const dias="Dom Lun Mar Mié Jue Vie Sáb".split(" ");
const diaMs=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10);
const add=(d,n)=>iso(Date.parse(d)+n*diaMs);
const fecha=(d,year=false)=>d ? (+d.slice(-2))+" "+meses[+d.slice(5,7)-1]+(year?" "+d.slice(0,4):"") : "—";
const corta=d=>d.slice(8)+"/"+d.slice(5,7)+"/"+d.slice(0,4);
function periodo(a,z) {
  return (a.slice(0,7)===z.slice(0,7)?+a.slice(8):fecha(a,a.slice(0,4)!==z.slice(0,4)))+" – "+fecha(z,true);
}
const semana=d=>Math.floor(((Date.parse(d)-Date.parse(d.slice(0,4)+"-01-01"))/diaMs+
  new Date(d.slice(0,4)+"-01-01").getUTCDay())/7)+1;
const esc=x=>String(x).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const limpio=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
const formato=new Intl.NumberFormat("es-DO",{maximumFractionDigits:2});
const num=n=>formato.format(n);
const dinero=(c,signo=false)=>(c<0?"−":signo&&c>0?"+":"")+"RD$"+num(Math.abs(c)/100);
const tipo=n=>n>0?"qa-mas":n<0?"qa-menos":"";
const numero=n=>/^\d{2}$/.test(n);
const centavos=v=>Number.isFinite(+v)&&+v>0&&+v<=1e7 ? Math.round(+v*100) : 0;
const tops=[10,20,25];
const bases={m:"Método QHLN Basic",s2:"Método QHLN Pro",mp:"Método QHLN Pro Max",sp:"Método QHLN Elite",t3:"Método QHLN Premium",td:"Método QHLN Ultra"};
const grupos={todas:"Todas las quinielas",ang:"Solo Anguila",sin:"Sin Anguila",rd:"República Dominicana",us:"Estados Unidos"};
function incluye(nombre,f) {
  const a=nombre.startsWith("Anguila"),u=nombre.startsWith("Americanas");
  return f==="ang"?a:f==="sin"?!a:f==="rd"?!a&&!u:f==="us"?u:true;
}
function empaquetar(D,orden){
  const h=D.hist, pre=h.pre||"", sem=D.sem;
  const semanas=(D.semh?.w||[]).map(w=>[w.i,w.n.join(""),w.extra||"",w.t]);
  if(sem) semanas.push([sem.inicio,sem.numeros.join(""),sem.extra||"","R"]);
  return {q:h.q,orden,desde:add(h.d0,-pre.length/(h.q.length*6)),fin:D.actualizado,r:pre+h.r,semanas};
}

// El tablero y el resumen comparten el mismo cálculo en centavos. Una casilla
// marcada sin resultado definitivo detiene la progresión hasta poder liquidarla.
function aplicarJugadas(s,{marcas,multiplicador,quinielas,resultado,tarifas={},historial=false}) {
  const celdas={}, usadas=new Set();
  const tot={sorteos:0,veces:0,gasto:0,premios:0,balance:0,pendientes:0};
  let importe=s.valor;
  const filas=s.filas.map(({dia,nombre,futuros})=>{
    const f={dia,nombre,futuros,hits:[],sorteos:0,veces:0,gasto:0,premios:0,pendientes:0};
    for(const q of quinielas(s.grupo,dia)) {
      const clave=[s.w.inicio,dia,q].join("|");
      if(!marcas[clave]) continue;
      usadas.add(q);
      f.sorteos++;
      const r=resultado(dia,q);
      if(importe===null||!Array.isArray(r)||r.length!==3||!r.every(numero)) {
        celdas[clave]={st:"pen",amt:importe};
        f.pendientes++;
        importe=null;
        continue;
      }
      const pagos=tarifas[q]||[60,8,4], aciertos=[];
      let premio=0;
      r.forEach((n,j)=>{
        if(!s.elegidos.includes(n))return;
        const pago=Math.round(importe*pagos[j]);
        aciertos.push(j+1);
        premio+=pago;
        f.hits.push({quiniela:q,n,pos:j+1,premio:pago});
      });
      const primera=aciertos.includes(1), gasto=importe*s.elegidos.length;
      celdas[clave]={st:primera?"gan":"per",amt:importe,c:gasto,p:premio,r,hit:aciertos.map(j=>j+"º").join(" ")};
      f.gasto+=gasto;
      f.premios+=premio;
      importe=primera?s.valor:importe*multiplicador;
    }
    f.veces=f.hits.length;
    f.balance=f.premios-f.gasto;
    for(const k in tot)tot[k]+=f[k];
    f.acumulado=tot.balance;
    return f;
  });
  // Las marcas de un día no deben ocultar otras fechas con resultados al volver
  // a una semana cerrada. Se conservan las dos cuentas sin mezclar importes.
  const ocultaDias=tot.sorteos>0 && s.filas.some((f,j)=>f.sorteos>0 && !filas[j].sorteos);
  const tablero={filas,tot,celdas,siguiente:importe,multiplicador,ocultaDias};
  if(!tot.sorteos || (historial && ocultaDias))return {...s,tablero,jugadas:false};
  return {...s,tablero,jugadas:true,filas,tot,nq:usadas.size};
}

function modelo(datos) {
  const {q,orden,desde,fin,r,semanas}=datos;
  const idx=orden.map(k=>q.indexOf(k));
  const ncol=q.length*6,nDias=r.length/ncol;
  if(idx.includes(-1)||!Number.isInteger(nDias)||!nDias||add(desde,nDias-1)!==fin) throw new Error("Corte incompleto");
  // Generar el índice solo al entrar en una herramienta. No consultar resultados en vivo.
  const fechas=Array.from({length:nDias},(_,i)=>add(desde,i));
  const diasConDatos=fechas.map((d,i)=>{
    const filas=[];
    idx.forEach((j,k)=>{
      const pos=i*ncol+j*6, s=r.slice(pos,pos+6);
      if(/^\d{6}$/.test(s)) filas.push([k,s.slice(0,2),s.slice(2,4),s.slice(4)]);
    });
    return filas;
  });
  const ind=d=>(Date.parse(d)-Date.parse(desde))/diaMs;
  const sorteos=d=>diasConDatos[ind(d)]||[];
  const semanasUI=semanas.map(([inicio,top,extra,t])=>{
    const f=add(inicio,6), nums=(top+extra).match(/\d\d/g)||[];
    return {inicio,fin:f,fecha:add(inicio,-1),tipo:t,numeros:[...new Set(nums)],nombre:"Semana "+semana(inicio)+" · "+periodo(inicio,f)};
  });
  const max=semanasUI.length-1;
  function serie(i,base="m") {
    const w=semanasUI[i];
    if(!w) return [];
    if(base==="m") return w.numeros;
    if(!Object.hasOwn(bases,base))return [];
    const b=ind(w.inicio)-1;
    const ventana={sp:7,s2:14,mp:30,t3:91}[base];
    const a=ventana?b-ventana+1:0;
    const freq=new Map();
    for(let j=Math.max(a,0);j<=b;++j) for(const [,n] of diasConDatos[j]||[]) freq.set(n,(freq.get(n)||0)+1);
    return [...freq.keys()].sort((x,y)=>freq.get(y)-freq.get(x)||x.localeCompare(y)).slice(0,25);
  }
  function resumen({i=max,top=10,base="m",monto=5,grupo="todas",seleccion,tarifas={}}={}) {
    const w=semanasUI[i];
    if(!w) return null;
    const lista=serie(i,base).slice(0,tops.includes(top)?top:10), elegidos=lista.filter(n=>!seleccion||seleccion.includes(n));
    const valor=centavos(monto), valido=valor>0, qs=orden.map(k=>incluye(k,grupo));
    const tot={sorteos:0,veces:0,gasto:0,premios:0,balance:0};
    const filas=dias.map((nombre,j)=>{
      const dia=add(w.inicio,j), futuros=dia>fin;
      const filas=sorteos(dia).filter(([id])=>qs[id]);
      const hits=[];
      for(const [k,...trio] of filas) trio.forEach((n,pos)=>{
        if(elegidos.includes(n)) hits.push({quiniela:orden[k],n,pos:pos+1,premio:Math.round(valor*(tarifas[orden[k]]||[60,8,4])[pos])});
      });
      const gasto=filas.length*elegidos.length*valor, premios=hits.reduce((v,h)=>v+h.premio,0);
      const campos={sorteos:filas.length,veces:hits.length,gasto,premios,balance:premios-gasto};
      for (const k in campos) tot[k]+=campos[k];
      return {...campos,dia,nombre,hits,futuros,acumulado:tot.balance};
    });
    return {i,top,base,grupo,valor,valido,lista,elegidos,filas,tot,w,nq:qs.filter(Boolean).length};
  }

  function buscar({numero:n,hasta=fin,periodo=30,grupo="todas",pos=0,consulta="",ordenar="reciente",solo=false}){
    if(!numero(n)) return null;
    hasta=hasta>fin?fin:hasta;
    const z=ind(hasta), de=periodo?Math.max(0,z-periodo+1):0, texto=limpio(consulta);
    const filas=orden.map((nombre,k)=>({nombre,k,veces:0,sorteos:0,sin:null,ultimo:null,pos:[0,0,0],historial:[],dias:0}))
      .filter(f=>incluye(f.nombre,grupo)&&limpio(f.nombre).includes(texto));
    const map=new Map(filas.map(f=>[f.k,f]));
    for(let t=z;t>=0;--t) for (const fila of diasConDatos[t]||[]) {
      const f=map.get(fila[0]); if(!f) continue;
      const p=[];
      for(let j=1;j<=3;++j) if((!pos||j===pos)&&fila[j]===n) {
        f.veces++;p.push(j);
        if(t>=de) { f.pos[j-1]++; f.historial.push({dia:fechas[t],pos:j}); }
      }
      if(p.length) {
        if(!f.ultimo){f.ultimo={dia:fechas[t],pos:p}; f.sin=f.sorteos;}
        if(t>=de) f.dias++;
      }
      f.sorteos++;
    }
    const recientes=(a,b)=>(b.ultimo?.dia||"").localeCompare(a.ultimo?.dia||"")||b.k-a.k;
    const ordenes={reciente:recientes,frecuencia:(a,b)=>b.historial.length-a.historial.length||recientes(a,b),
      total:(a,b)=>b.veces-a.veces||recientes(a,b),demora:(a,b)=>(b.sin??-1)-(a.sin??-1)||a.k-b.k,
      horario:(a,b)=>a.k-b.k};
    const con=filas.filter(f=>f.historial.length>0);
    const visibles=(solo?con:filas).slice().sort(ordenes[ordenar]||recientes);
    const suma=fn=>filas.reduce((t,f)=>t+fn(f),0);
    const ultima=filas.filter(f=>f.ultimo).sort(recientes)[0];
    return {n,desde:fechas[de]||desde,hasta,periodo,grupo,pos,consulta,solo,visibles,cuantas:filas.length,con:con.length,
      total:suma(f=>f.veces),veces:suma(f=>f.historial.length),sorteos:suma(f=>f.sorteos),posiciones:[0,1,2].map(j=>suma(f=>f.pos[j])),
      ultima,primerDia:desde};
  }
  const resultado=(dia,nombre)=>sorteos(dia).find(([k])=>orden[k]===nombre)?.slice(1)||null;
  return {orden,desde,fin,semanas:semanasUI,max,resumen,buscar,serie,resultado};
}

// Capturar el filtro antes de cargar el generador PDF. Un mes puede abarcar
// varias listas, pero todas deben proceder del mismo método y tamaño de Top.
function filtroSemanal(modelo,actual,memoria=new Map()){
  const {i,base,top,grupo,w,elegidos}=actual;
  const listas=new Map([[i,elegidos.slice()]]), guardadas=new Map(memoria);
  function numeros(dia){
    const j=modelo.semanas.findIndex(x=>x.inicio<=dia && dia<=x.fin);
    if(j<0)return null;
    if(!listas.has(j)){
      const seleccion=guardadas.get([j,top,base].join("|"));
      const lista=modelo.serie(j,base).slice(0,top);
      listas.set(j,seleccion?lista.filter(n=>seleccion.includes(n)):lista);
    }
    return listas.get(j);
  }
  const metodo=bases[base], filtro=grupos[grupo];
  const slug=(metodo+"-top-"+top+"-"+filtro).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-");
  return {metodo,top,grupo,filtro,slug,numeros,resultado:modelo.resultado,
    inicio:w.inicio,fin:w.fin,desde:modelo.semanas[0].inicio,hasta:modelo.fin,
    etiqueta:metodo+" · Top "+top+" · "+filtro};
}

const trazos={
 atras:"M15 5l-7 7 7 7",adelante:"M9 5l7 7-7 7",abajo:"M5 9l7 7 7-7",reset:"M3 10a9 9 0 1 1 1.8 7M3 4v6h6",
 lista:"M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 9h18M9 9v12M9 15h12",
 buscar:"M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5 21 21",
 fecha:"M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4M17 3v4M3 10h18M8 15h2M14 15h2",
 reloj:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2",
 billetera:"M19 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8h-1M20 12h-4a2 2 0 0 0 0 4h4",
 premio:"M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v2q0 4 4 4M17 5h4v2q0 4-4 4M12 14v6M8 21h8",
 grafico:"M4 19V5M4 19h17M8 15l4-5 4 2 5-7M17 5h4v4",
 numero:"M10 3 6 21M18 3l-4 18M4 9h17M3 15h17",
 capas:"M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
 cerrar:"M5 5l14 14M5 19 19 5",filtro:"M3 7h6M13 7h8M3 17h10M17 17h4M9 4v6h4V4zM13 14v6h4v-6z",
 expandir:"M6 9l6-6 6 6M6 15l6 6 6-6",descargar:"M12 3v11m-5-5 5 5 5-5M4 15v5h16v-5"
};
const icon=(k,s=18)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${trazos[k]}"/></svg>`;
const option=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
const opciones=o=>Object.entries(o).map(([v,t])=>option(v,t)).join("");
const btn=(act,content,label,cl="",attrs="")=>`<button type="button" class="${cl}" data-qa="${act}"${label?' aria-label="'+esc(label)+'"':""} ${attrs}>${content}</button>`;
const select=(id,label,opts)=>`<label class="qa-field"><span>${label}</span><span class="qa-picker"><select id="${id}">${opciones(opts)}</select>${icon("abajo",15)}</span></label>`;
const kpi=(icono,titulo,dato,nota,color="")=>{
  const largo=typeof dato==="string" && dato.includes("RD$") && dato.length>=12;
  return `<div class="qa-kpi${largo?" qa-largo":""}"><span class="qa-topic">${icon(icono,17)} ${titulo}</span><strong class="${color}">${dato}</strong><span class="qa-note">${nota}</span></div>`;
};
const pastilla=p=>`<span class="qa-puesto qa-p${p}">${p}.º</span>`;
const estado=(texto,limpiar="")=>`<div class="qa-empty">${icon("buscar",26)}<span>${texto}</span>${limpiar}</div>`;
const flecha=`<span class="qa-arrow">${icon("abajo",16)}</span>`;
function acordeon(root) {
  const abiertos=new Set();
  function actualizar(){
    const botones=[...root.querySelectorAll("[data-fila]")];
    botones.forEach(b=>{
      const id=b.dataset.fila,visible=abiertos.has(id);
      b.setAttribute("aria-expanded",String(visible));
      b.nextElementSibling.hidden=!visible;
    });
    const todos=root.querySelector('[data-qa="abrir"]');
    if(todos) todos.innerHTML=icon("expandir",15)+(botones.length&&botones.every(b=>abiertos.has(b.dataset.fila))?"Cerrar todos":"Abrir todos");
  }
  root.addEventListener("click",e=>{
    const fila=e.target.closest("[data-fila]");
    if(fila) {
      const k=fila.dataset.fila;
      if(abiertos.has(k)) abiertos.delete(k); else abiertos.add(k);
      actualizar();
    } else if(e.target.closest('[data-qa="abrir"]')) {
      const ids=[...root.querySelectorAll("[data-fila]")].map(b=>b.dataset.fila);
      if(ids.every(k=>abiertos.has(k))) abiertos.clear(); else ids.forEach(k=>abiertos.add(k));
      actualizar();
    }
  });
  return {actualizar,borrar:()=>abiertos.clear()};
}

function detalleDia(f,s) {
  const detalle=[1,2,3].map(p=>{
    const grupo=f.hits.filter(h=>h.pos===p);
    return `<div class="qa-prizes"><h4>${pastilla(p)} ${["Primer","Segundo","Tercer"][p-1]} premio <small>${grupo.length}</small></h4>
    ${grupo.map(h=>`<div class="qa-hit">${btn("ver-"+h.n,h.n,"Buscar el número "+h.n,"qa-mini")}<span>${esc(rotulo(h.quiniela))}</span><b>${s.valido?dinero(h.premio):"—"}</b></div>`).join("")||'<span class="qa-note">Sin apariciones</span>'}</div>`;
  }).join("");
  if(f.pendientes===f.sorteos)return '<p class="qa-note">Pendiente de resultados confirmados.</p>';
  return `<div class="qa-mobile-sums">${[["Gasto",f.gasto],["Premios",f.premios],["Acumulado",f.acumulado]].map(([t,v])=>`<span>${t}<b>${s.valido?dinero(v):"—"}</b></span>`).join("")}</div>`+
   (f.pendientes?'<p class="qa-note">Quedan jugadas pendientes de liquidar.</p>':"")+
   (f.hits.length?`<div class="qa-groups">${detalle}</div>`:`<p class="qa-note">${s.elegidos.length?"Ningún número seleccionado salió este día.":"Selecciona al menos un número."}</p>`);
}
function tablaSemanal(s) {
  const peak=Math.max(1,...s.filas.map(f=>f.veces));
  const montos=(f,activo)=>{
    const cell=(x,cl="",signo=false)=>`<span class="${cl}">${activo&&s.valido&&f.sorteos!==f.pendientes?dinero(x,signo):"—"}</span>`;
    return cell(f.gasto,"qa-wide")+cell(f.premios,"qa-wide")+cell(f.balance,"qa-balance "+tipo(f.balance),true)+cell(f.acumulado,"qa-wide qa-acum "+tipo(f.acumulado),true);
  };
  const rows=s.filas.map(f=>{
    const activo=f.sorteos>0;
    const estadoDia=f.futuros?"Pendiente":s.jugadas?"Sin jugadas":"Sin datos";
    const cifras=`<span class="qa-first">${f.nombre} ${fecha(f.dia)}<small class="qa-small">${activo?f.sorteos+(f.sorteos===1?" sorteo":" sorteos"):estadoDia}</small></span>
      <span class="qa-wide">${activo?f.sorteos:"—"}</span>
      <span class="qa-meter"><b>${activo?f.veces:"—"}</b><i class="qa-wide"><i style="width:${100*f.veces/peak}%"></i></i></span>
      ${montos(f,activo)}${activo?flecha:"<span></span>"}`;
    const id="qa-day-"+f.dia;
    return activo?`<div class="qa-entry">${btn("",cifras,null,"qa-row qa-days",'data-fila="'+id+'" aria-expanded="false" aria-controls="'+id+'"')}<div class="qa-sub" id="${id}" hidden>${detalleDia(f,s)}</div></div>`:
      `<div class="qa-entry"><div class="qa-row qa-days qa-pending">${cifras}<small class="qa-status">${estadoDia}</small></div></div>`;
  }).join("");
  const t=s.tot;
  return `<div class="qa-row qa-days qa-hd"><span>Día</span><span class="qa-wide">Sorteos</span><span>Apariciones</span><span class="qa-wide">Gasto</span><span class="qa-wide">Premios</span><span>Balance</span><span class="qa-wide">Acumulado</span><span></span></div>
    ${rows}<div class="qa-row qa-days qa-total"><span>Total</span><span class="qa-wide">${t.sorteos}</span><span>${t.veces}</span>${montos({...t,acumulado:t.balance},t.sorteos>0)}<span></span></div>`;
}
function montarSemana(root,modelo,cfg={}) {
  if(modelo.max<0) { root.innerHTML=estado("Aún no hay semanas con historial suficiente.");return; }
  const $=sel=>root.querySelector(sel);
  const importe=$("#sm"), ab=acordeon(root);
  const memoria=new Map(), {max,semanas}=modelo;
  let i=cfg.inicial??max, top=10, seleccionActual, soloMarcadas=false;
  const origenPorSemana=new Map();
  root.classList.add("qa");
  root.innerHTML=`<div class="qa-heading"><div class="qa-title"><h2>Top de la semana</h2><div class="qa-seg" role="group" aria-label="Cantidad de números">${tops.map(n=>btn("top"+n,"Top "+n,"", "",'aria-pressed="'+(top===n)+'"')).join("")}</div></div>
    <div class="qa-weeknav">${btn("prev",icon("atras"),"Semana anterior","qa-square")}
    <span class="qa-picker qa-week">${icon("fecha")}<select id="swk" aria-label="Elegir semana">${semanas.map((w,j)=>option(w.inicio,w.nombre+(j===max?" · actual":""))).reverse().join("")}</select>${icon("abajo",15)}</span>
    ${btn("next",icon("adelante"),"Semana siguiente","qa-square")}</div></div>
    <div class="qa-hero qa-weekly"><div class="qa-selection"><div class="qa-between"><h3>Tu selección <span class="qa-count" aria-live="polite"></span></h3>${btn("reset",icon("reset",16)+"Restablecer","Restablecer selección","qa-ghost")}</div>
       <div class="qa-numbers" role="group" aria-label="Números incluidos en la simulación"></div>
       <div class="qa-tip">Toca un número para quitarlo o volver a incluirlo.</div></div>
       <div class="qa-controls"><label class="qa-field" for="sm"><span>Monto por número</span><span class="qa-cash"><span>RD$</span><span class="qa-place"></span></span></label>${select("qa-group","Quinielas",grupos)}
       ${select("sb","Métodos aprobados de QHLN",bases)}</div></div>
    <div class="qa-summary" aria-live="polite" aria-atomic="true"></div>
    <section class="qa-card"><div class="qa-tabletop"><div><h3>Resumen diario</h3><p>Abre un día para ver los números, las quinielas y los premios.</p></div>
      <span class="qa-between" style="flex-wrap:wrap;justify-content:flex-end;row-gap:4px">
        ${btn("vista-semana","Ver mis jugadas","","qa-link","hidden")}${btn("abrir","Abrir todos","","qa-link")}
      </span></div>
    <div class="qa-daily"></div></section><p class="qa-foot"></p>`;
  const monto=importe||document.createElement("input");
  if(!importe) {monto.id="sm";monto.type="number";monto.defaultValue="5";}
  monto.min="0.01";monto.step="0.01";monto.max="10000000";monto.inputMode="decimal";
  $(".qa-place").replaceWith(monto);
  const sw=$("#swk"),sb=$("#sb"),grupo=$("#qa-group");
  if(Object.hasOwn(grupos,cfg.grupo))grupo.value=cfg.grupo;
  const metodo=j=>origenPorSemana.get(j)||"m";
  const clave=j=>[j,top,metodo(j)].join("|");
  if(cfg.incluir) memoria.set(clave(max),cfg.incluir.slice());
  function leer(j) {
    return modelo.resumen({i:j,top,base:metodo(j),monto:monto.value,grupo:grupo.value,seleccion:memoria.get(clave(j)),tarifas:cfg.tarifas});
  }
  function render(motivo) {
    const base=leer(i);
    const anterior=i<max;
    if(seleccionActual?.i!==i || seleccionActual?.grupo!==base.grupo)soloMarcadas=false;
    const s=cfg.tablero?aplicarJugadas(base,{...cfg.tablero(),historial:anterior&&!soloMarcadas}):base;
    const vista=$('[data-qa="vista-semana"]');
    vista.hidden=!anterior||!s.tablero?.ocultaDias;
    if(vista.hidden)soloMarcadas=false;
    vista.textContent=s.jugadas?"Ver semana completa":"Ver mis jugadas";
    const {lista,elegidos,w,tot:t}=s;
    seleccionActual=s;sw.value=w.inicio;sb.value=s.base;
    $('[data-qa="prev"]').disabled=i===0;$('[data-qa="next"]').disabled=i===max;
    for(const n of tops) $('[data-qa="top'+n+'"]').setAttribute("aria-pressed",String(top===n));
    $(".qa-count").textContent=elegidos.length+" de "+lista.length;
    const bolas=$(".qa-numbers");
    bolas.dataset.top=String(top);
    if(bolas.dataset.lista!==lista.join("")){
      bolas.dataset.lista=lista.join("");
      bolas.innerHTML=lista.map(n=>btn("num"+n,n,"Número "+n,"qa-ball")).join("")||'<span class="qa-tip">Sin datos para este origen.</span>';
    }
    bolas.querySelectorAll("button").forEach((b,j)=>{
      b.style.setProperty("--turno",j);
      b.setAttribute("aria-pressed",String(elegidos.includes(b.textContent)));
    });
    bolas.setAttribute("aria-label",s.jugadas?"Números incluidos en las jugadas":"Números incluidos en la simulación");
    const calculable=s.valido&&t.sorteos>(t.pendientes||0);
    monto.setAttribute("aria-invalid",String(!s.valido));
    const aviso=!s.valido?"Escribe un monto positivo de hasta RD$10,000,000.":!lista.length?"No hay historial para ese período. Elige otro método.":!elegidos.length?"Selecciona al menos un número.":lista.length<top?"Solo hay "+lista.length+" números distintos para este origen.":"";
    $(".qa-summary").innerHTML=(aviso?`<div class="qa-msg" role="status">${aviso}</div>`:"")+`<div class="qa-stats">
      ${kpi("lista","Sorteos",num(t.sorteos),s.nq+(s.nq===1?" quiniela incluida":" quinielas incluidas"))}
      ${kpi("billetera",s.jugadas?"Gasto":"Gasto simulado",calculable?dinero(t.gasto):"—",elegidos.length+(elegidos.length===1?" número":" números")+(s.jugadas&&s.tablero.multiplicador>1?" · inicial ":" × ")+(s.valido?dinero(s.valor):"—"))}
      ${kpi("premio",s.jugadas?"Premios":"Premios simulados",calculable?dinero(t.premios):"—",t.veces+(t.veces===1?" aparición":" apariciones"))}
      ${kpi("grafico",s.jugadas?"Balance":"Balance simulado",calculable?dinero(t.balance,true):"—",t.pendientes?t.pendientes+(t.pendientes===1?" pendiente":" pendientes"):i===max?"Semana en curso":"Semana cerrada",tipo(t.balance))}
    </div>`;
    $(".qa-daily").innerHTML=tablaSemanal(s);
    const fuente=bases[s.base]+"."+(s.base==="m"?
      (w.tipo==="R"?" Top 10 archivado.":" Top 10 reconstruido.")+
      (top>10?" Los números adicionales se reconstruyeron con el historial previo.":""):"");
    $(".qa-foot").textContent=fuente+" Fecha de referencia "+corta(w.fecha)+". "+(s.jugadas
      ?"Solo se suman las jugadas marcadas con resultados confirmados. Se aplica el multiplicador ×"+s.tablero.multiplicador+" del tablero."
      :s.tablero?.ocultaDias?"Simulación con todos los resultados confirmados, sin multiplicador. Tus jugadas se conservan en el tablero."
      :"Simulación con resultados confirmados. No se registran jugadas al cambiar la selección ni se predicen resultados.");
    ab.actualizar();cfg.cambio?.(s,motivo);
  }
  const cambiar=j=>{i=Math.min(max,Math.max(0,j));ab.borrar();render("semana");};
  sw.onchange=()=>cambiar(semanas.findIndex(w=>w.inicio===sw.value));
  sb.onchange=()=>{origenPorSemana.set(i,sb.value);ab.borrar();render("base");};
  grupo.onchange=()=>{ab.borrar();render("grupo");};
  monto.oninput=()=>render("monto");
  root.addEventListener("click",e=>{
    const b=e.target.closest("[data-qa]"),accion=b?.dataset.qa;
    if(!accion||accion==="abrir")return;
    if(accion==="vista-semana"){soloMarcadas=!soloMarcadas;ab.borrar();render(accion);return;}
    if(accion==="prev"||accion==="next") {
      cambiar(i+(accion==="prev"?-1:1));if(b.disabled)sw.focus();return;
    }
    if(accion.startsWith("ver-")){cfg.abrirNumero?.(accion.slice(4));return;}
    if(tops.some(n=>accion==="top"+n)) {top=+accion.slice(3);ab.borrar();}
    if(accion==="reset") memoria.delete(clave(i));
    if(accion.startsWith("num")) {
      const n=accion.slice(3),arr=seleccionActual.elegidos;
      memoria.set(clave(i),arr.includes(n)?arr.filter(k=>k!==n):arr.concat(n));
    }
    render(accion);
  });
  const api={render,actual:()=>seleccionActual,filtroPDF:()=>filtroSemanal(modelo,seleccionActual,memoria)};
  render("inicio");
  return api;
}

const ordenes={reciente:"Más recientes",frecuencia:"Más apariciones en el período",total:"Más apariciones históricas",demora:"Más sorteos sin salir",horario:"Horario de sorteo"};
const plazos={7:"Últimos 7 días",30:"Últimos 30 días",90:"Últimos 90 días",365:"Últimos 365 días",0:"Todo el historial"};
function resumenBusqueda(s) {
  const ult=s.ultima, fechaUlt=ult?fecha(ult.ultimo.dia,true):"Sin registro";
  const leyenda=ult?esc(rotulo(ult.nombre))+" · "+ult.ultimo.pos.map(j=>j+".º").join(" y "):"Sin apariciones en el historial";
  return `<div class="qa-stats qa-found">
    ${kpi("numero","Total histórico",num(s.total),num(s.sorteos)+" sorteos consultados")}
    ${kpi("fecha","En el período",num(s.veces),periodo(s.desde,s.hasta))}
    ${kpi("capas","Quinielas con salidas",s.con+'<small> de '+s.cuantas+'</small>',"En el período")}
    ${kpi("reloj","Última aparición",fechaUlt,leyenda)}
  </div>`;
}
function filaBusqueda(f,s) {
  const id="qa-find-"+f.k;
  const ultima=f.ultimo?`<span>${fecha(f.ultimo.dia,f.ultimo.dia.slice(0,4)!==s.hasta.slice(0,4))}</span> ${f.ultimo.pos.map(pastilla).join(" ")}`:"—";
  const gap=f.sin==null?"—":f.sin===0?"Último sorteo":num(f.sin);
  const cifras=`<span class="qa-first">${esc(rotulo(f.nombre))}<small class="qa-small">${num(f.veces)} históricas</small></span>
    <span class="qa-wide">${num(f.veces)}</span>
    <span><b class="qa-hits${f.historial.length?"":" qa-zero"}">${num(f.historial.length)}</b></span>
    <span class="qa-wide qa-pos">${f.pos.map((x,j)=>`<span class="${x?"qa-c"+(j+1):""}">${x||"–"}</span>`).join("")}</span>
    <span class="qa-last">${ultima}</span>
    <span class="qa-wide">${gap}</span>${flecha}`;
  const resumen=`<div class="qa-facts"><span>${num(f.veces)} apariciones en ${num(f.sorteos)} sorteos</span> <span>${f.sin==null?"Sin apariciones":f.sin===0?"Salió en el último sorteo":num(f.sin)+(f.sin===1?" sorteo":" sorteos")+" sin salir"}</span></div>`;
  const historico=f.historial.length?`<div class="qa-dates">${f.historial.map(h=>`<span>${fecha(h.dia,true)} ${pastilla(h.pos)}</span>`).join("")}</div>`:'<p class="qa-note">No salió en el período seleccionado.</p>';
  return `<div class="qa-entry">${btn("",cifras,null,"qa-row qa-searchrow",'data-fila="'+id+'" aria-controls="'+id+'" aria-expanded="false"')}
    <div class="qa-sub" id="${id}" hidden>${resumen}<h4>${f.historial.length} ${f.historial.length===1?"aparición":"apariciones"} · ${periodo(s.desde,s.hasta)}</h4>${historico}</div></div>`;
}
function montarBusqueda(root,modelo,cfg={}) {
  const $=sel=>root.querySelector(sel),ab=acordeon(root);
  let seleccionado=0,corte=cfg.hasta||modelo.fin,resultado;
  root.classList.add("qa");
  root.innerHTML=`<div class="qa-heading"><h2>Buscar un número</h2>${btn("limpiar",icon("reset",16)+"Limpiar filtros","","qa-link")}</div>
    <div class="qa-hero qa-find">
      <div class="qa-changer"><label for="bq">Número del 00 al 99</label><div>${btn("menos",icon("atras",19),"Número anterior","qa-step")}
        <input id="bq" type="text" inputmode="numeric" pattern="[0-9]{2}" maxlength="2" autocomplete="off" placeholder="00" value="${numero(cfg.n)?cfg.n:""}">
        ${btn("mas",icon("adelante",19),"Número siguiente","qa-step")}</div></div>
      <div class="qa-query">${select("qa-range","Período",plazos)}${select("qa-lottery","Quinielas",grupos)}
      <div class="qa-field"><span>Posición</span><div class="qa-switch" role="group" aria-label="Posición del premio">${["Todas","1.º","2.º","3.º"].map((p,i)=>btn("p"+i,p,i?p+" premio":"Todas las posiciones","","aria-pressed="+(i===0))).join("")}</div></div>
      <div class="qa-rangehint"></div></div></div>
    <div class="qa-foundstats" aria-live="polite" aria-atomic="true"></div>
    <section class="qa-card qa-results">
      <div class="qa-tabletop"><div><h3>Por quiniela</h3><p class="qa-matches"></p></div>
        <div class="qa-tools"><span class="qa-name">${icon("buscar",17)}<input type="search" id="qa-q" autocomplete="off" placeholder="Filtrar por nombre" aria-label="Filtrar por nombre de quiniela"></span>
        <span class="qa-picker"><select id="qa-sort" aria-label="Ordenar quinielas">${opciones(ordenes)}</select>${icon("abajo",15)}</span></div>
      </div>
      <div class="qa-filterline"><label><input id="qa-only" type="checkbox"> Solo con apariciones en el período</label><span class="qa-legend"></span></div>
      <div class="qa-foundlist"></div></section>
    <p class="qa-foot">Una aparición corresponde a una posición. Si un número sale dos veces en el mismo sorteo, se cuentan ambas. El historial muestra lo ocurrido y no predice el próximo resultado.</p>`;
  const input=$("#bq"),plazo=$("#qa-range"),grupo=$("#qa-lottery"),consulta=$("#qa-q"),orden=$("#qa-sort"),solo=$("#qa-only");
  plazo.value="30";
  function render(reset=true) {
    if(reset)ab.borrar();
    $(".qa-switch").querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===seleccionado)));
    const s=resultado=modelo.buscar({numero:input.value,hasta:corte,periodo:+plazo.value,grupo:grupo.value,pos:seleccionado,consulta:consulta.value,ordenar:orden.value,solo:solo.checked});
    $(".qa-results").hidden=!s;
    if(!s){
      $(".qa-foundstats").innerHTML=estado("Escribe dos cifras del 00 al 99. Para el 7, escribe 07.");
      $(".qa-rangehint").textContent="";$(".qa-foundlist").innerHTML="";
      cfg.cambio?.(null);return;
    }
    $(".qa-rangehint").textContent="Del "+corta(s.desde)+" al "+corta(s.hasta)+" · Historial desde el "+corta(s.primerDia);
    $(".qa-foundstats").innerHTML=resumenBusqueda(s);
    $(".qa-matches").textContent=`${s.visibles.length} de ${s.cuantas} quinielas · Abre una fila para ver las fechas.`;
    $(".qa-legend").innerHTML=`<span>En el período</span> ${s.posiciones.map((c,i)=>`<b>${pastilla(i+1)} ${num(c)}</b>`).join("")}`;
    $(".qa-foundlist").innerHTML=!s.visibles.length?estado("Ninguna quiniela coincide con los filtros.",btn("limpiar","Ver todas","","qa-link")):
    `<div class="qa-row qa-searchrow qa-hd"><span>Quiniela</span><span class="qa-wide">Histórico</span><span>${s.periodo?s.periodo+" días":"Período"}</span>
      <span class="qa-pos qa-wide"><span>1.º</span><span>2.º</span><span>3.º</span></span><span>Última vez</span><span class="qa-wide">Sorteos sin salir</span><span></span></div>`+
      s.visibles.map(f=>filaBusqueda(f,s)).join("");
    ab.actualizar();cfg.cambio?.(s);
  }
  function limpiar(){
    plazo.value="30";grupo.value="todas";seleccionado=0;consulta.value="";orden.value="reciente";solo.checked=false;
  }
  input.oninput=()=>{input.value=input.value.replace(/\D/g,"").slice(0,2);render();};
  input.onfocus=()=>input.select();
  function completar(){if(/^\d$/.test(input.value)){input.value=pad(input.value);render();}}
  input.onblur=completar;
  input.onkeydown=e=>{if(e.key==="Enter"){completar();input.select();}};
  consulta.oninput=()=>render();
  [plazo,grupo,solo].forEach(el=>el.onchange=()=>render());
  orden.onchange=()=>render(false);
  root.addEventListener("click",e=>{
    const accion=e.target.closest("[data-qa]")?.dataset.qa;
    if(!accion) return;
    if(accion==="limpiar") limpiar();
    else if(accion==="mas"||accion==="menos") input.value=pad((Number(input.value)+(accion==="mas"?1:99))%100);
    else if(/^p[0-3]$/.test(accion)) seleccionado=+accion.slice(1);
    else return;
    render();
  });
  render();
  return {actual:()=>resultado,fecha:d=>{if(d!==corte){corte=d;render();}},ver:(n,d=modelo.fin)=>{limpiar();input.value=n;corte=d;render();}};
}

const api={empaquetar,modelo,aplicarJugadas,filtroSemanal,montarSemana,montarBusqueda,periodo,bases,grupos,icon,incluye};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
else root.QHLNAnalisis=Object.freeze(api);
})(globalThis);
