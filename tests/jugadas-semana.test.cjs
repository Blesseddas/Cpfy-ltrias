// Solo el modelo de la aplicación y datos de prueba. No se abre el registro personal.
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../analisis.js");
const d="2026-12-20", k=(q,f=d)=>[d,f,q].join("|");
const orden=["Anguila 8 AM","Anguila 9 AM","Real Día"];
const [a,b,c]=orden;
const modelo=A.modelo({q:orden,orden,desde:d,fin:"2027-01-02",
 r:"990904040412200000".repeat(14),
 semanas:[d,"2026-12-27"].map(i=>[i,"04092023343536405058","65707883859095969798","R"])});
function vista(marcas={},cambios={},opts={}){
 const s=modelo.resumen({i:0,monto:5,grupo:"ang",...cambios});
 return A.aplicarJugadas(s,{marcas,multiplicador:2,
  quinielas:g=>orden.filter(q=>A.incluye(q,g)),
  resultado:(f,q)=>q===a?["99","09","04"]:["04","04","12"],...opts});
}
test("La primera marca sustituye la simulación y la última la restaura",()=>{
 const m={}, sim=vista();
 assert.equal(sim.jugadas,false);
 assert.equal(sim.tot.sorteos,14);
 m[k(a)]=1;
 const s=vista(m);
 assert.equal(s.jugadas,true);
 assert.deepEqual(s.tot,{sorteos:1,gasto:5000,premios:6000,balance:1000,veces:2,pendientes:0});
 assert.equal(s.filas[6].acumulado,1000);
 assert.equal(s.filas[1].sorteos,0);
 assert.equal(vista(m,{i:1}).jugadas,false);
 assert.equal(vista(m,{grupo:"rd"}).jugadas,false);
 delete m[k(a)];
 assert.deepEqual(vista(m).tot,sim.tot);
});

test("La vista histórica respeta los días sin resultados y las semanas ya cubiertas",()=>{
 const cfg={historial:true},semana=Object.fromEntries(modelo.resumen({i:0}).filas.map(f=>[k(a,f.dia),1]));
 assert.equal(vista(semana,{},cfg).jugadas,true);
 assert.equal(vista(semana,{},cfg).tablero.ocultaDias,false);
 assert.equal(vista({[k(a)]:1},{i:1},cfg).tablero.ocultaDias,false);
 const parcial=A.modelo({q:[a],orden:[a],desde:d,fin:"2026-12-26",r:"040904"+"------".repeat(5)+"010203",
  semanas:[[d,"04092023343536405058","","R"]]}).resumen({i:0});
 const h=A.aplicarJugadas(parcial,{historial:true,marcas:{[k(a)]:1},multiplicador:2,
   quinielas:()=>[a],resultado:()=>["04","09","04"]});
 assert.deepEqual(h.filas.map(f=>f.sorteos),[1,0,0,0,0,0,1]);
 assert.equal(h.tot.sorteos,2);
 assert.equal(h.tablero.tot.sorteos,1);
 assert.equal(Object.keys(h.tablero.celdas).length,1);
});
test("El multiplicador pasa de un día al siguiente, respeta cada posición y se reinicia por la primera",()=>{
 const lunes="2026-12-21",martes="2026-12-22";
 const s=vista({[k(a)]:1,[k(b,lunes)]:1,[k(a,martes)]:1},{top:20});
 assert.deepEqual(s.filas.slice(0,3).map(f=>f.gasto),[10000,20000,10000]);
 assert.deepEqual(s.filas[1].hits.map(h=>[h.n,h.pos,h.premio]),[["04",1,60000],["04",2,8000]]);
 assert.equal(s.tot.balance,40000);
 assert.equal(s.tot.balance,s.filas[6].acumulado);
 assert.deepEqual(s.tot,s.tablero.tot);
 assert.deepEqual(s.filas,s.tablero.filas);
 assert.equal(s.tablero.siguiente,1000);
});
test("Resultado pendiente o incompleto no liquida ni adelanta la progresión",()=>{
 const marcas={[k(a)]:1,[k(b)]:1};
 for(const r of [null,["99","01",""],["99","01"]]){
  const s=vista(marcas,{},{resultado:(_,q)=>q===a?r:["04","00","02"]});
  assert.equal(s.jugadas,true);
  assert.equal(s.tot.pendientes,2);
  assert.equal(s.tot.gasto,0);
  assert.equal(s.tot.premios,0);
  assert.equal(s.tablero.celdas[k(b)].amt,null);
 }
 const parcial=vista(marcas,{},{resultado:(_,q)=>q===b?null:["21","30","31"]});
 assert.deepEqual(parcial.tot,{sorteos:2,gasto:5000,premios:0,balance:-5000,veces:0,pendientes:1});
});
test("La selección, las tarifas y los centavos se comparten entre total, detalle y casillas",()=>{
 const s=vista({[k(a)]:1,[k(b)]:1,[k(c)]:1},{seleccion:["04"],monto:0.15},
              {tarifas:{[a]:[60,8,6],[b]:[75,10,7]}});
 assert.equal(s.tot.sorteos,2);
 assert.equal(s.tot.gasto,45);
 assert.equal(s.tot.premios,2640);
 assert.equal(s.filas[0].hits.reduce((v,h)=>v+h.premio,0),s.tot.premios);
 assert.equal(s.tablero.celdas[k(b)].p,2550);
 assert.equal(s.tablero.celdas[k(a)].p,90);
});
