const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const leer=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const soporte=require("../soporte.js");
const crear=require("../bandeja.js");
const horas=vm.runInNewContext(leer("horas.js")+"\nQHLNHoras");
const hoy="2026-12-25",ayer="2026-12-24";
horas.hoy=()=>hoy;
const sorteo="Anguila 10 PM";
const premios=["70","08","04"];
const archivo={[ayer]:{[sorteo]:premios,"Anguila 10 AM Mañanero":["07","00","89"],"Americanas New York Noche":["65","90","07"]}};
function preparar(){
 const b=crear(horas,soporte);
 b.cargar(archivo);
 return b;
}
const consultar=(s,extra={})=>soporte.responder(s,{hoy,horas,filas:preparar().filas(),...extra});

test("El asistente distingue preguntas frecuentes en español y tolera errores",()=>{
 for(const [s,tipo] of [
  ["¿Cómo funciona el cuadre?","cuadre"],["notificasiones","avisos"],["¿Por qué se repiten los números?","lista"],
  ["El día 24 dice sin datos ¿por qué?","sin"],["¿Cómo descargo el PDF del mes?","pdf"],["recuperar mis jugadas","copia"],
  ["¿Qué significa preliminar?","pre"],["¿Cómo activo la campanita?","avisos"],["qué son los 25 números","lista"],
  ["¿Dónde guardo mi respaldo?","copia"],["qué número va a salir en la Nacional","azar"],["quiero dejar de jugar","pausa"]
 ])assert.equal(consultar(s).tipo,tipo,s);
 assert.match(consultar("¿De qué color es el cielo?").texto,/No pude/);
});
test("Responde con el archivo de la fecha elegida, conserva los ceros y el turno en el seguimiento",()=>{
 const x=consultar("¿Qué salió en Anguila 10 PM el 24/12?");
 assert.equal(x.lista.length,1);
 assert.deepEqual(x.lista[0].r,premios);
 const y=consultar("¿Y hoy?",{anterior:x.contexto});
 assert.equal(y.lista.length,0);
 assert.equal(y.contexto.fecha,hoy);
 assert.match(y.texto,/Anguila 10 PM/);
 const z=consultar("¿Y ayer?",{anterior:y.contexto});
 assert.deepEqual(z.lista[0].r,premios);
 assert.equal(consultar("¿Qué salió en Anguila a las 10 de la noche el 24 de diciembre?").lista[0].q,sorteo);
 assert.equal(consultar("Qué salió anoche en NY").lista[0].q,"Americanas New York Noche");
 assert.match(consultar("El día 24 dice sin datos, por qué").texto,/3 resultados confirmados/);
});
test("No inventa resultados para fechas imposibles, turnos desconocidos ni sorteos futuros",()=>{
 assert.match(consultar("resultados Anguila 10 PM 31/02/2026").texto,/fecha no existe/);
 assert.match(consultar("resultados de Anguila 10 pm el 26/12").texto,/todavía no/);
 assert.match(consultar("resultados de Anguila 4 AM el 24/12").texto,/turno/);
 assert.match(consultar("qué salió en la lotería de España").texto,/No identifico/);
 assert.equal(soporte.fechaDe("ayer","2027-01-01"),"2026-12-31");
 assert.equal(soporte.fechaDe("el 20 de octubre de 2025",hoy),"2025-10-20");
});
test("Usa la tabla de horarios de RD también para los sorteos de EE. UU.",()=>{
 assert.equal(consultar("¿A qué hora juega New York Noche?").lista[0].hora,"23:30");
 assert.equal(consultar("¿A qué hora sale New York Noche el 15/07?").lista[0].hora,"22:30");
 assert.equal(consultar("a qué hora juega la nacional noche el 27/12").lista[0].hora,"18:00");
});
test("Las sugerencias del chat respetan el descanso, el modo local y los estados preliminares",()=>{
 assert.equal(consultar("Qué salió en Anguila ayer",{pausa:true}).tipo,"pausa");
 assert.match(consultar("Últimos resultados",{offline:true}).texto,/copia guardada/);
 const b=preparar();
 b.actualizar({fecha:hoy,r:{[sorteo]:premios},pre:[sorteo]});
 const r=consultar("Qué salió en Anguila 10 PM hoy",{filas:b.filas()});
 assert.equal(r.lista[0].pre,true);
 assert.match(r.texto,/sin confirmar/);
});
test("La primera carga, los resultados provisionales, las repeticiones y la copia local no notifican",()=>{
 const b=preparar();
 const h={fecha:hoy,r:{[sorteo]:premios},pre:[sorteo]};
 assert.equal(b.actualizar({fecha:ayer,r:archivo[ayer]}).length,0);
 assert.equal(b.actualizar(h).length,0);
 assert.equal(b.ultimas().some(x=>x.fecha===hoy),false);
 assert.equal(b.actualizar({...h,pre:[]}).length,1);
 assert.equal(b.actualizar({...h,pre:[]}).length,0);
 assert.equal(b.actualizar({...h,pre:[],offline:true,r:{"Real Día":premios}}).length,0);
 const b2=preparar();
 assert.equal(b2.actualizar({...h,pre:[]}).length,0);
});
test("Las correcciones confirmadas prevalecen y los preliminares retirados desaparecen",()=>{
 const b=preparar(), nuevo=["01","02","03"];
 b.actualizar({fecha:ayer,r:{[sorteo]:nuevo,"Real Día":premios},pre:["Real Día"]});
 b.cargar(archivo);
 assert.deepEqual(b.ultimas().find(x=>x.q===sorteo).r,nuevo);
 assert.equal(b.filas().length,4);
 b.actualizar(null);
 assert.equal(b.filas().length,3);
 b.actualizar({fecha:ayer,r:{[sorteo]:premios},pre:[sorteo]});
 assert.deepEqual(b.ultimas().find(x=>x.q===sorteo).r,nuevo);
});
test("La bandeja descarta fechas, quinielas y premios inválidos y permite filtrar por favoritos",()=>{
 const b=preparar();
 b.cargar({"2026-12-26":archivo[ayer],"2026-11-31":archivo[ayer],[hoy]:{"Real Día":["1","02","03"],desconocido:premios}});
 const filas=b.ultimas();
 assert.equal(filas.length,3);
 assert.equal(b.filtrar(filas,true,[sorteo],false).length,1);
 assert.equal(b.filtrar(filas,true,[],false).length,0);
 assert.equal(b.filtrar(filas,false,[],true).length,0);
});
test("Las tres vistas declaran el mismo centro, el caché incluye sus archivos y la plantilla coincide",()=>{
 const app=leer("app.html"),[a,b]=leer("plantilla_app.html").split("__DATA__");
 assert(app.startsWith(a)&&app.endsWith(b));
 for (const p of ["centro.css","centro.js","bandeja.js","soporte.js"]) {
  for(const archivo of ["index.html","app.html","dashboard.html","sw.js"])assert(leer(archivo).includes('"'+p+'"'),archivo+" "+p);
 }
});

