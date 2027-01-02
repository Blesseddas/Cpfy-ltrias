const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const A=require("../analisis.js");
const archivo=fs.readFileSync(path.join(__dirname,"../app.html"),"utf8");
const D=JSON.parse(archivo.split("let D=null;try{D=")[1].split("}catch(e){}")[0]);
const orden=JSON.parse(archivo.match(/const ORD=(\[.*?\]);/)[1]);
const pack=A.empaquetar(D,orden), m=A.modelo(pack);

test("El PDF de varios períodos conserva el método visible y aplica los descartes de cada semana",()=>{
 const i=m.semanas.findIndex(w=>w.inicio==="2026-12-20");
 assert.ok(i>1);
 for(const base of Object.keys(A.bases)){
   for(const top of [10,20,25]){
     const anterior=m.serie(i-1,base).slice(1,top);
     const visibles=m.serie(i,base).slice(0,top-1);
     const s=m.resumen({i,grupo:"ang",top,base,seleccion:visibles});
     const memoria=new Map([[ [i-1,top,base].join("|"),anterior ],
       [[i-2,top,base==="m"?"mp":"m"].join("|"),[]]]);
     const f=A.filtroSemanal(m,s,memoria);
     memoria.clear();
     s.elegidos.pop();
     assert.equal(f.metodo,A.bases[base]);
     assert.equal(f.filtro,"Solo Anguila");
     assert.equal(f.top,top);
     assert.deepEqual(f.numeros("2026-12-20"),visibles);
     assert.deepEqual(f.numeros("2026-12-26"),visibles);
     assert.deepEqual(f.numeros("2026-12-19"),anterior);
     assert.deepEqual(f.numeros("2026-12-06"),m.serie(i-2,base).slice(0,top));
     assert.deepEqual(f.numeros("2026-12-27"),m.serie(i+1,base).slice(0,top));
     assert.equal(f.numeros("2022-01-01"),null);
   }
 }
});

test("El selector presenta solo los seis métodos con sus nombres de QHLN",()=>{
 assert.deepEqual(A.bases,{m:"Método QHLN Basic",s2:"Método QHLN Pro",mp:"Método QHLN Pro Max",sp:"Método QHLN Elite",t3:"Método QHLN Premium",td:"Método QHLN Ultra"});
 for(const base of ["am","as"])assert.deepEqual(m.serie(m.max,base),[]);
});

test("En todas las semanas el Top 25 extiende los Top 10 y 20 sin reordenar ni duplicar",()=>{
 for(const [i,w] of m.semanas.entries()){
   const orig=D.semh.w[i]?.n||D.sem.numeros;
   const extra=D.semh.w[i]?.extra||D.sem.extra;
   assert.equal(extra.length,30,w.inicio);
   for(const base of Object.keys(A.bases)){
     const opts={i,base,grupo:"ang",monto:5};
     const t=m.resumen({...opts,top:25});
     assert.equal(t.lista.length,25,base+" "+w.inicio);
     assert.equal(new Set(t.lista).size,25);
     assert.ok(t.lista.every(n=>/^\d{2}$/.test(n)));
     if(base==="m")assert.deepEqual(t.lista,orig.concat(extra.match(/../g)));
     for(const top of [10,20])assert.deepEqual(t.lista.slice(0,top),m.resumen({...opts,top}).lista);
     assert.equal(t.tot.gasto,t.tot.sorteos*25*500);
     assert.equal(t.tot.balance,t.filas[6].acumulado);
     assert.equal(t.filas.flatMap(f=>f.hits).reduce((a,h)=>a+h.premio,0),t.tot.premios);
   }
 }
});

test("Elite solo toma los siete días anteriores incluso en una semana cerrada",()=>{
 const uno=n=>n+"0909";
 const r=["99","99","99","99","31","31","05","05","03","31","04","77","77"].map(uno).join("");
 const a=A.modelo({q:["A"],orden:["A"],desde:"2026-12-09",fin:"2026-12-21",r,
  semanas:[["2026-12-20","10203040506070809000","","R"]]});
 assert.deepEqual(a.serie(0,"sp"),["31","05","03","04"]);
});

test("La semana 52 del ejemplo usa el importe y la lista de cada tamaño",()=>{
 const i=m.semanas.findIndex(w=>w.inicio==="2026-12-20");
 if(i<0||m.fin<"2026-12-26")return;
 const opciones={i,base:"mp",monto:5,grupo:"ang"};
 const an=m.resumen({...opciones,top:20}),s=m.resumen({...opciones,top:25});
 assert.equal(an.tot.gasto,900000);
 assert.deepEqual(s.lista.slice(20),["27","37","47","51","54"]);
 assert.deepEqual(s.tot,{sorteos:90,veces:72,gasto:1125000,premios:978000,balance:-147000});
 const parcial=m.resumen({...opciones,top:25,seleccion:s.lista.slice(0,24)});
 assert.equal(parcial.elegidos.length,24);
 assert.equal(parcial.tot.gasto,90*24*500);
});

function tableroAnguila(marcas){
 const quinielas=()=>orden.filter(q=>A.incluye(q,"ang"));
 const resultado=(dia,q)=>{
   const j=(Date.parse(dia)-Date.parse(pack.desde))/86400000;
   const p=6*(j*pack.q.length+pack.q.indexOf(q));
   return pack.r.slice(p,p+6).match(/../g);
 };
 return {marcas,quinielas,resultado,multiplicador:2};
}

test("Semana 49: las marcas del domingo se conservan sin ocultar seis días de Anguila",()=>{
 const inicio="2026-11-29",i=m.semanas.findIndex(w=>w.inicio===inicio);
 if(i<0||m.fin<"2026-12-05")return;
 const opciones=tableroAnguila({});
 for(const q of opciones.quinielas())opciones.marcas[[inicio,inicio,q].join("|")]=1;
 Object.freeze(opciones.marcas);
 const base=m.resumen({i,top:25,base:"m",grupo:"ang",monto:5});
 const h=A.aplicarJugadas(base,{...opciones,historial:true});
 assert.equal(h.jugadas,false);
 assert.equal(h.tablero.ocultaDias,true);
 assert.deepEqual(h.filas.map(f=>f.sorteos),[15,15,15,15,15,15,15]);
 assert.deepEqual(h.filas.map(f=>f.veces),[11,13,14,14,14,10,5]);
 assert.deepEqual(h.tot,{sorteos:105,veces:81,gasto:1312500,premios:1180000,balance:-132500});
 const j=A.aplicarJugadas(base,opciones);
 assert.equal(j.jugadas,true);
 assert.deepEqual(j.tablero,h.tablero);
 assert.deepEqual(j.filas.map(f=>f.sorteos),[15,0,0,0,0,0,0]);
 assert.deepEqual(j.tot,{sorteos:15,veces:11,gasto:975000,premios:1470000,balance:495000,pendientes:0});
});

test("Elite: las 210 marcas de las semanas 48 y 50 no alteran la semana 49",t=>{
 const i=m.semanas.findIndex(w=>w.inicio==="2026-11-29");
 if(i<1 || m.fin<"2026-12-12")return t.skip("El corte no contiene las tres semanas");
 const semana=j=>m.resumen({i:j,top:25,base:"sp",grupo:"ang",monto:5});
 const base=semana(i), propias={}, externas={}, {quinielas}=tableroAnguila({});
 for(const j of [i-1,i,i+1]){
   const s=semana(j);
   const marcas=j===i?propias:externas;
   for(const f of j===i?s.filas.slice(0,1):s.filas){
     for(const q of quinielas())marcas[[s.w.inicio,f.dia,q].join("|")]=1;
   }
 }
 assert.equal(Object.keys(externas).length,210);
 assert.equal(Object.keys(propias).length,15);
 assert.deepEqual(base.filas.map(f=>f.veces),[7,9,9,9,11,14,14]);
 assert.deepEqual(base.tot,{sorteos:105,veces:73,gasto:1312500,premios:1034000,balance:-278500});
 for(const historial of [true,false]){
   const calcular=marcas=>A.aplicarJugadas(base,{...tableroAnguila(marcas),historial});
   const referencia=calcular(propias);
   assert.equal(referencia.tablero.tot.sorteos,15);
   assert.equal(referencia.tablero.tot.balance,359500);
   assert.equal(referencia.tablero.filas[6].acumulado,359500);
   assert.equal(referencia.tablero.celdas["2026-11-29|2026-11-29|Anguila 8 AM"].amt,500);
   assert.deepEqual(calcular({...externas,...propias}),referencia);
   assert.deepEqual(calcular(externas),calcular({}));
 }
});
