const test=require("node:test"), assert=require("node:assert/strict");
const {calcular}=require("../cuadre.js");
const numeros=Array.from({length:25},(_,i)=>String(i).padStart(2,"0"));
const fila=(nombre,extra={})=>({nombre,jugada:true,factor:1,pagos:[60,8,4],resultado:["55","56","57"],...extra});
const lista=(entradas,cambios={})=>calcular({fecha:"2026-12-23",numeros,entradas,inicial:5,...cambios});
function ejemplo(){
  const factores=[3,3,3,3,2,3,3,3,3,3,3,3,3,3,3];
  const aciertos={3:["00","64","65"],4:["00","33","01"],5:["37","02","60"],7:["66","03","76"],9:["06","72","74"]};
  return factores.map((factor,i)=>fila(String(i+8),{factor,pre:i===9,...(aciertos[i]?{resultado:aciertos[i]}:{})}));
}
test("Caso parcial con 25 números, 15 sorteos y una fuente preliminar",()=>{
 const es=ejemplo(),d=lista(es);
 assert.deepEqual([d.planificado,d.liquidado,d.pendiente,d.premios,d.balance,d.sinMonto],[60625,30250,30375,26140,-4110,5]);
 assert.equal(d.parcial,true);
 assert.equal(d.filas.at(-1).netoAc,-4110);
 assert.equal(d.filas[10].origen,"17");
 es[9].pre=false;
 const cierre=lista(es);
 assert.equal(cierre.confirmadas,15);assert.equal(cierre.parcial,false);
 assert.equal(cierre.filas[10].monto,15);
});
test("Cada fila acumula costo, premio y neto sin contar dos veces los premios",()=>{
 const d=lista([fila("A",{resultado:["00","80","02"]}),fila("B"),fila("C",{resultado:["33","22","55"]})]);
 assert.deepEqual(d.filas.map(r=>[r.gastoAc,r.premioAc,r.netoAc]),[[125,320,195],[250,320,70],[375,360,-15]]);
 assert.equal(d.balance,d.premios-d.liquidado);
});
test("Un monto ingresado reanuda la secuencia y conserva el pendiente previo",()=>{
 const d=lista([fila("A",{resultado:["","",""]}),fila("B",{real:10,resultado:["00","44","88"]}),fila("C",{factor:2})]);
 assert.equal(d.filas[1].premio,600);assert.equal(d.filas[2].monto,10);
 assert.equal(d.pendiente,125);assert.equal(d.liquidado,500);assert.equal(d.balance,100);assert.ok(d.parcial);
});
test("Reinicio tras una primera confirmada sin valor conocido y control de tope",()=>{
 const d=lista([fila("A",{pre:true}),fila("B",{resultado:["00","11","15"]}),fila("C",{factor:3}),fila("D",{jugada:false}),fila("E",{factor:3})],{tope:500});
 assert.equal(d.filas[1].premio,null);assert.equal(d.filas[2].monto,15);
 assert.equal(d.jugadas,4);assert.equal(d.sinMonto,1);assert.equal(d.excluidas,1);
 assert.equal(d.planificado,500);assert.equal(d.balance,-375);assert.ok(d.parcial);
});
test("No liquida datos incompletos, respeta tarifas y frena los desbordamientos",()=>{
 const d=lista([fila("A",{resultado:["00","38",""],factor:3}),fila("B",{real:5,resultado:["00","38","03"],pagos:[75,8,0]})]);
 assert.equal(d.filas[0].premio,null);assert.equal(d.filas[1].premio,375);
 const g=lista(Array.from({length:29},(_,i)=>fila(i,{factor:99})));
 assert.ok(g.sinMonto>0);assert.ok(Number.isSafeInteger(g.planificado));
});
