const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const A=require("../analisis.js"),dir=path.resolve(__dirname,"..");
const app=fs.readFileSync(path.join(dir,"app.html"),"utf8");
const D=JSON.parse(app.split("let D=null;try{D=")[1].split("}catch(e){}")[0]);
const orden=JSON.parse(app.match(/const ORD=(\[.*?\]);/)[1]),pack=A.empaquetar(D,orden),m=A.modelo(pack);
test("El origen alternativo usa solo días anteriores a la semana, incluso si está cerrada",()=>{
 const data={q:["A"],orden:["A"],desde:"2026-12-13",fin:"2026-12-27",
   r:"073302".repeat(5)+"120712".repeat(2)+"991212".repeat(8),
   semanas:["2026-12-20","2026-12-27"].map(d=>[d,"00112233445566778899","10203040506070809098","R"])};
 const modelo=A.modelo(data);
 assert.deepEqual(modelo.serie(0,"sp"),["07","12"]);
 assert.deepEqual(modelo.serie(1,"sp"),["99"]);
 assert.deepEqual(modelo.serie(0,"am"),[]);
 assert.deepEqual(modelo.serie(0,"m"),data.semanas[0].slice(1,3).join("").match(/../g));
});
test("Cambiar de origen y volver al Top 20 de Anguila conserva el archivo y el balance",()=>{
 const i=m.semanas.findIndex(w=>w.inicio==="2026-12-20");
 if(i<0||D.actualizado!=="2026-12-27"||D.total!==21489)return;
 const opt={i,top:20,grupo:"ang",monto:5},original=m.resumen(opt);
 assert.deepEqual(original.tot,{sorteos:90,veces:48,gasto:900000,premios:570000,balance:-330000});
 for(const base of Object.keys(A.bases).filter(b=>b!=="m")){
   const otro=m.resumen({...opt,base});
   assert.notDeepEqual(otro.lista,original.lista,base);
   assert.equal(otro.tot.sorteos,90);
   assert.deepEqual(otro.lista.slice(0,10),m.resumen({...opt,base,top:10}).lista);
 }
 assert.deepEqual(m.resumen(opt),original);
});
test("Fecha y resumen del corte íntegros",()=>{
 assert.equal(m.fin,D.actualizado);
 assert.equal(m.desde,D.desde);
 assert.equal(m.semanas.length,D.semh.w.length+1);
 assert.equal(pack.r.match(/\d{6}/g).length,D.total);
 assert.equal((D.hist.r.length/6)/D.hist.q.length,400);
 const base=fs.readFileSync(path.join(dir,"plantilla_app.html"),"utf8").replace(/\r\n/g,"\n");
 assert.equal(base.split("__DATA__").length,2);
 const gen=app.replace(/\r\n/g,"\n"),[a,b]=base.split("__DATA__");
 assert.ok(gen.startsWith(a)&&gen.endsWith(b));
 for(const x of gen.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(x[1]));
});
test("Las semanas mantienen los 10 números, los sorteos y las apariciones originales",()=>{
 for(const [i,w] of m.semanas.entries()){
   const x=D.semh.w[i],s=m.resumen({i}),t=m.resumen({i,top:20});
   assert.deepEqual(s.lista,x?x.n:D.sem.numeros);
   assert.deepEqual(s.lista,t.lista.slice(0,10));
   assert.equal(new Set(t.lista).size,20);
   assert.ok(t.lista.every(n=>/^\d{2}$/.test(n)));
   assert.equal(s.tot.sorteos,t.tot.sorteos);
   if(x)assert.deepEqual(s.filas.map(f=>f.sorteos),x.qd);
   else assert.equal(s.tot.sorteos,D.sem.n);
   assert.deepEqual(s.filas.flatMap((f,j)=>f.hits.map(h=>[j,h.quiniela,h.pos,h.n])).sort(),
    x?x.a.map(([j,k,p,n])=>[j,D.semh.q[k],p,n]).sort():D.sem.apar.map(([d,...r])=>[(Date.parse(d)-Date.parse(w.inicio))/86400000,...r]).sort());
   assert.equal(t.filas.at(-1).acumulado,t.tot.balance);
   assert.equal(s.tot.gasto*2,t.tot.gasto);
   assert.equal(t.tot.premios,t.filas.flatMap(f=>f.hits).reduce((v,h)=>v+[0,30000,4000,2000][h.pos],0));
 }
});
test("Las 100 búsquedas coinciden con las cuentas y el atraso de todas las quinielas",()=>{
 let sum=0;
 for(let n=0;n<100;n++){
  const numero=String(n).padStart(2,'0'),s=m.buscar({numero,periodo:0});
  for(const f of s.visibles){
   const ref=D.s[f.nombre]||D.nv[f.nombre];assert.equal(f.sorteos,ref.n);
   assert.equal(f.veces,ref.c[n]);
   assert.equal(f.sin??f.sorteos,ref.g[n]);
  }
  assert.equal(s.total,s.veces);
  sum+=s.total;
 }
 assert.equal(sum,D.total*3);
});
test("Selección vacía, montos y grupos",()=>{
 const i=m.max-1;
 assert.equal(m.resumen({i,seleccion:[]}).tot.premios,0);
 assert.equal(m.resumen({i,seleccion:[]}).tot.gasto,0);
 assert.equal(m.resumen({i,monto:-1}).valido,false);
 const g=grupo=>m.resumen({i,grupo,top:20,monto:1.25}).tot;
 for(const k in g("todas"))assert.equal(g("todas")[k],g("ang")[k]+g("sin")[k]);
 assert.ok(m.resumen({i,top:20,monto:1.25}).filas.every(f=>f.gasto===f.sorteos*2500));
});
test("Períodos inclusivos y premios que se repiten en un mismo sorteo",()=>{
 const sim=A.modelo({q:["A"],orden:["A"],desde:"2026-01-01",fin:"2026-01-31",r:"230199"+"------".repeat(28)+"002323"+"720807",semanas:[["2026-01-25","00230102030405060708","09101112131415161718","R"]]});
 const s=sim.buscar({numero:"23",periodo:30}),v=s.visibles[0];
 assert.deepEqual([s.total,s.veces,v.sin,s.desde],[3,2,1,"2026-01-02"]);
 assert.deepEqual(v.ultimo.pos,[2,3]);assert.deepEqual(s.posiciones,[0,1,1]);
 assert.equal(sim.buscar({numero:"00"}).veces,1);
 assert.equal(sim.buscar({numero:"07"}).veces,1);
 assert.equal(sim.buscar({numero:"7"}),null);
 assert.equal(sim.buscar({numero:"23",hasta:"2026-01-28"}).total,1);
 assert.equal(sim.buscar({numero:"23",pos:1}).veces,0);
 assert.equal(sim.buscar({numero:"23",pos:1,solo:true}).visibles.length,0);
 assert.equal(sim.resumen({seleccion:["23"]}).tot.premios,6000);
});
test("La semana indicada y la consulta del 23",()=>{
 const i=m.semanas.findIndex(w=>w.inicio==="2026-12-20");
 if(i<0||D.actualizado!=="2026-12-27"||D.total!==21489)return;
 const s=m.resumen({i}),t=m.resumen({i,top:20});
 assert.deepEqual(s.tot,{sorteos:177,veces:50,gasto:885000,premios:654000,balance:-231000});
 assert.deepEqual(t.tot,{sorteos:177,veces:99,gasto:1770000,premios:1156000,balance:-614000});
 assert.deepEqual(s.filas.map(f=>f.acumulado),[19000,4000,-33000,-72000,-130000,-154000,-231000]);
 const x=m.buscar({numero:"23"});
 assert.deepEqual([x.total,x.veces,x.posiciones,x.con,x.desde],[674,23,[10,5,8],15,"2026-11-28"]);
 assert.equal(x.visibles.find(f=>f.nombre==="Anguila 10 AM Mañanero").historial.filter(h=>h.dia==="2026-12-24").length,2);
});
