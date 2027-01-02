// node --test tests/descarga-semanal.test.cjs
// Prueba local del generador que usa el menú, con el histórico incrustado en la aplicación.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const A=require("../analisis.js"),{jsPDF}=require("../vendor/jspdf.umd.min.js");
const app=fs.readFileSync(path.join(__dirname,"../app.html"),"utf8");
const ORD=JSON.parse(app.match(/const ORD=(\[.*?\]);/)[1]);
const D=JSON.parse(app.split("let D=null;try{D=")[1].split("}catch(e){}")[0]);
const m=A.modelo(A.empaquetar(D,ORD));
const i=m.semanas.findIndex(w=>w.inicio==="2026-12-20");
const code=app.slice(app.indexOf("function infFiltro("),app.indexOf("async function qhlnInforme("));
function generador(estado,fecha="2027-01-01"){
 const texto=[];
 function observar(op){
   const doc=new jsPDF(op),escribir=doc.text;
   doc.text=function(t,x,y,...resto){
     assert.ok(x>=0&&y>=0&&x<=doc.internal.pageSize.getWidth()&&y<=doc.internal.pageSize.getHeight(),String(t));
     texto.push([doc.internal.getCurrentPageInfo().pageNumber,String(t)]);
     return escribir.call(doc,t,x,y,...resto);
   };
   return doc;
 }
 const ctx={MODE:"t",sel2:{value:"__sem__"},semanaQ:{filtroPDF:()=>A.filtroSemanal(m,estado)},
   QHLNAnalisis:A,ORD,ORDX:ORD,EXQ:[],HOY:fecha,PRE:()=>false,resultadoSemanal:m.resultado,
   window:{jspdf:{jsPDF:observar}},D,HIS:null,rotuloQ:String,fLarga:String,
   pad:n=>String(n).padStart(2,"0"),DATE:()=>fecha};
 const fechas=["const dU=","const DSEM="].map(p=>app.slice(app.indexOf(p)).split("\n")[0]).join("\n");
 vm.runInNewContext(fechas+"\n"+code,ctx);
 const filtro=ctx.infFiltro();
 function crear(o){
   const doc=ctx.infArma(o,filtro);
   assert.ok(doc?.pdf);
   const paginas=doc.pdf.getNumberOfPages();
   for(let j=1;j<=paginas;j++)assert.ok(texto.some(([k,t])=>k===j&&t.includes(filtro.sem.etiqueta)),"Falta el filtro en página "+j);
   return {paginas,slug:doc.slug,texto:texto.map(r=>r[1])};
 }
 return {crear,filtro,periodo:o=>ctx.infPeriodo(o,filtro)};
}
test("Los seis métodos identifican cada página del PDF y usan las fechas y números elegidos",()=>{
 for(const [j,base] of Object.keys(A.bases).entries()){
   const top=[10,20,25][j%3],grupo=["ang","us","sin","rd","todas","ang"][j];
   const seleccion=m.serie(i,base).slice(1,top);
   const s=m.resumen({i,base,grupo,top,seleccion});
   const r=generador(s);
   const o={tipo:"semana",fecha:"2027-01-01"};
   const z=r.periodo(o);
   assert.equal(z.a,"2026-12-20");assert.equal(z.b,"2026-12-26");
   assert.equal(z.days.flatMap(d=>d.rs).length,s.tot.sorteos);
   assert.ok(z.days.every(d=>d.rs.every(([q])=>A.incluye(q,grupo))));
   const pdf=r.crear(o);
   assert.equal(pdf.slug,"semana-2026-12-20");
   assert.ok(pdf.texto.includes((top-1)+" números  ·  Corte 19/12/2026"));
   for(const pos of [1,2,3]){
      const h=s.filas.flatMap(f=>f.hits).filter(a=>a.pos===pos).length;
      assert.ok(pdf.texto.includes(h+" de "+s.tot.sorteos+" jugadas posibles"));
   }
 }
});
test("Diciembre aplica Elite incluso en semanas sin visitar y solo incorpora las fechas del mes",()=>{
 const s=m.resumen({i,base:"sp",grupo:"ang",top:25});
 const r=generador(s),o={tipo:"mes",mes:"2026-12"};
 const z=r.periodo(o);
 assert.equal(z.a,"2026-12-01");assert.equal(z.b,"2026-12-31");
 assert.equal(z.days.length,30);assert.equal(z.days.flatMap(d=>d.rs).length,450);
 const doc=r.crear(o);
 assert.equal(doc.slug,"2026-12");
 const cuenta=[0,0,0];
 for(const [j,w] of m.semanas.entries()){
   if(w.fin<z.a||w.inicio>z.b)continue;
   const semana=m.resumen({i:j,base:"sp",grupo:"ang",top:25});
   for(const f of semana.filas)if(f.dia>=z.a&&f.dia<=z.b){
     for(const h of f.hits)cuenta[h.pos-1]++;
   }
 }
 assert.deepEqual(cuenta,[123,118,93]);
 for(const n of cuenta)assert.ok(doc.texto.includes(n+" de 450 jugadas posibles"));
 assert.ok(doc.texto.includes("01/12/2026 al 05/12/2026"));
 assert.ok(doc.texto.includes("27/12/2026 al 31/12/2026"));
});
