// Ejecutar con node --test tests/registro.test.cjs. Sin red, perfiles ni datos de usuario.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const fuente=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const panel=fuente("dashboard.html"),app=fuente("plantilla_app.html");
function bloque(s,a,b){
 const ini=s.indexOf(a),fin=s.indexOf(b,ini+1);
 assert.ok(ini>=0&&fin>ini,a);
 return s.slice(ini,fin);
}
const k="Real Día",d="2026-12-23",r=["12","23","34"];
function motor(){
 const x={};
 vm.runInNewContext('var PGD=[60,8,4];'+bloque(panel,"function qn(","function qkeys(")+bloque(panel,"function pendientes(","function resolvePend("),x);
 return x;
}
function muestra(){
 const entrada={e:"pend",m:5,n:["12","23"],pg:[70,9,3],c:10};
 return {led:{[d]:{q:{[k]:entrada}}}};
}
test("Scripts válidos y escritura del registro separada del dibujo",()=>{
 for(const src of [app,panel])for(const m of src.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 assert.doesNotMatch(app,/if\(regDef\(/);
 assert.match(app,/if\(registrando==="plan"\)ledQ/);
});
test("Conserva tarifas personalizadas y acepta el formato antiguo",()=>{
 const x=motor(),o=muestra(),q=o.led[d].q;
 q[k+"|plan"]={...q[k],pg:undefined};
 const p=x.pendientes(o);
 assert.equal(x.liquidar(o,p,{fecha:d,r:{[k]:r},pre:[k]},{}).ch,0);
 assert.equal(x.liquidar(o,p,null,{[d]:{[k]:r}}).ch,2);
 assert.equal(q[k].p,395);
 assert.equal(q[k+"|plan"].p,340);
 assert.equal(x.liquidar(o,p,null,{[d]:{[k]:r}}).ch,0);
});
test("Una edición o un borrado simultáneo se conservan",()=>{
 const x=motor(),o=muestra(),p=x.pendientes(o),rec={[d]:{[k]:r}};
 o.led[d].q[k].m=8;
 assert.equal(x.liquidar(o,p,null,rec).ch,0);
 assert.equal(o.led[d].q[k].e,"pend");
 delete o.led[d];
 assert.equal(x.liquidar(o,p,null,rec).ch,0);
 assert.equal(Object.keys(o.led).length,0);
});
test("Palés y tripletas pendientes solo se liquidan al confirmarse y una vez",()=>{
 const x=motor(),a={n:[...r,"99"],p:0,c:0,pend:12,abiertas:{[k]:2}};
 const p={...a,k:6,tarifas:{"0,1":1000,"0,2":1000,"1,2":100}};
 const t={...a,k:4,pend:8,tarifas:{t3:20000,t2:100},abiertas:{[k]:2}};
 const o={led:{[d]:{p,t}}},pend=x.pendientes(o);
 assert.equal(x.liquidar(o,pend,{fecha:d,r:{[k]:r},pre:[k]},{}).ch,0);
 assert.equal(x.liquidar(o,pend,null,{[d]:{[k]:r}}).ch,2);
 assert.deepEqual([p.c,p.p,p.pend,t.c,t.p,t.pend],[12,4200,0,8,40600,0]);
 assert.equal(x.pendientes(o).length,0);
 assert.equal(x.premioCombinado("t",t,["12","23","23"]),200);
});
test("Borrar descarta las jugadas antiguas, mantiene la pausa e invalida otras pestañas",()=>{
 const pausa=Date.now()+100000,key="qhln:v1",m=new Map([[key,JSON.stringify({pausa,led:muestra().led})],["capafy:v2","anterior"],["capafy:"+d,"anterior"]]);
 const x={KEY:key,localStorage:{getItem:s=>m.get(s)||null,setItem:(s,v)=>m.set(s,v),removeItem:s=>m.delete(s)},rdNow:()=>({date:d}),load:()=>JSON.parse(m.get(key))};
 vm.runInNewContext(bloque(app,"const QK=",'window.addEventListener("storage"')+bloque(panel,"function borrarRegistro(",'$("clry").addEventListener('),x);
 assert.equal(x.vigente(),true);
 x.borrarRegistro();
 assert.deepEqual(x.load(),{pausa,led:{}});
 assert.equal(m.has("capafy:v2"),false);assert.equal(m.has("capafy:"+d),false);
 assert.equal(x.vigente(),false);
});
test("Los importes y pagos se restauran para el día elegido",()=>{
 const valores={mo:"10",cn:"5",tp:"450",b0:"11",tc:"300",sm:"8",q1:"950"};
 const els=Object.fromEntries(Object.entries(valores).map(([i,value])=>[i,{value,defaultValue:"0"}]));
 let dia={};
 const x={MD:()=>dia,ORD:[k],PG:{[k]:[70,9,0]},ON:{[k]:false},$:i=>els[i],initPg:()=>{}};
 vm.runInNewContext(bloque(app,"const importes=","function vincularRegistro("),x);
 x.guardarImportes();const copia=JSON.parse(JSON.stringify(dia));dia={};
 x.cargarImportes();assert.equal(els.mo.value,"0");assert.equal(x.PG[k][0],60);
 dia=copia;x.cargarImportes();Object.keys(valores).forEach(i=>assert.equal(els[i].value,valores[i]));
 assert.deepEqual(x.PG[k],[70,9,0]);assert.equal(x.ON[k],false);
});
test("Editar un solo premio no confirma el resto de un resultado provisional",()=>{
 const x={RS:{[d]:{[k]:["12","",""]}},resOf:()=>r,PRE:()=>true};
 vm.runInNewContext(bloque(app,"function resultadoParaPago(","function QL("),x);
 assert.equal(x.resultadoParaPago(d,k).join(""),"");
 x.RS[d][k]=r;assert.equal(x.resultadoParaPago(d,k).join(""),"122334");
});