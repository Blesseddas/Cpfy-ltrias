const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const A=require("../analisis.js");
const archivo=fs.readFileSync(path.join(__dirname,"../app.html"),"utf8");
const D=JSON.parse(archivo.split("let D=null;try{D=")[1].split("}catch(e){}")[0]);
const orden=JSON.parse(archivo.match(/const ORD=(\[.*?\]);/)[1]);
const pack=A.empaquetar(D,orden), m=A.modelo(pack);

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
