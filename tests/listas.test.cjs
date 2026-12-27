// Los códigos guardados en el dispositivo siguen siendo los de las listas originales.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const leer=n=>fs.readFileSync(path.join(__dirname,"..",n),"utf8");
const nombres={um:"QHLN Select 25",u:"QHLN Exclusivo",r:"QHLN Conexión",t:"QHLN Total",ay:"QHLN Premium",ay3:"QHLN Elite"};

test("Las listas muestran sus nombres nuevos y mantienen sus códigos al cambiar de vista",()=>{
 const options=Object.keys(nombres).map(value=>({value,textContent:"Nombre anterior"}));
 const document={getElementById:id=>id==="ls"?{options}:null,querySelector:()=>null};
 vm.runInNewContext(leer("consulta.js"),{document});
 assert.deepEqual(options.map(o=>[o.value,o.textContent]),Object.entries(nombres));
 for(const f of ["plantilla_app.html","app.html"]){
   const html=leer(f);
   assert.ok(html.includes('src="consulta.js"'));
   const select=html.match(/<select id="ls"[^>]*>([\s\S]*?)<\/select>/)[1];
   const codigos=Array.from(select.matchAll(/<option value="([^"]+)">/g),m=>m[1]);
   assert.deepEqual(codigos,Object.keys(nombres));
 }
});

test("Los avisos conservan la lista elegida incluso con una copia anterior del catálogo",()=>{
 const self={registration:{scope:"https://example.invalid/"},addEventListener(){}};
 vm.runInNewContext(leer("sw.js"),{self,URL});
 const datos=JSON.parse(leer("lista.json"));
 const prefs={lista:{activo:true,hora:"07:00"}};
 for(const [l,nombre] of Object.entries(nombres)){
  const LJ={...datos,listas:{[l]:["02","16"]},nombres:{[l]:"Nombre anterior"}};
  const [nota]=self.QHLNAvisosSW.armar({lista:{l,n:2},prefs},new Set(),{d:LJ.para,m:420},{},LJ);
  assert.equal(nota.t,"Tu lista de hoy · "+nombre);
  assert.equal(nota.o.body,"02 · 16");
 }
});

test("El asistente reconoce los nombres de las listas y respeta las pausas",()=>{
 const soporte=require("../soporte.js");
 const horas=vm.runInNewContext(leer("horas.js")+"\nQHLNHoras");
 const ctx={hoy:"2026-12-27",horas,filas:[]};
 for(const nombre of Object.values(nombres)){
  assert.equal(soporte.responder("¿Cómo encuentro "+nombre+"?",ctx).tipo,"lista");
  assert.equal(soporte.responder(nombre,{...ctx,pausa:true}).tipo,"pausa");
 }
});
