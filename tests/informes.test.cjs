// node --test tests/informes.test.cjs. Documentos sintéticos en memoria, sin navegador ni red.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const {jsPDF} = require("../vendor/jspdf.umd.min.js");
const d = "2026-12-11", rg = {f:"2026-12-01",t:d};

function documento(opciones) {
  const marcas = [];
  function observar(op) {
    const doc = new jsPDF(op);
    const text = doc.text;
    doc.text = function (s,x,y,opts) {
      const w = doc.getTextWidth(s);
      const left=x-(opts.align==="right"?w:opts.align==="center"?w/2:0);
      assert.ok(left>=30 && left+w<=566 && y>12 && y<=823, "Texto fuera de margen: "+s);
      marcas.push({s,page:doc.getCurrentPageInfo().pageNumber});
      return text.call(doc,s,x,y,opts);
    };
    return doc;
  }
  const window={jspdf:{jsPDF:observar}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../informes.js"),"utf8"), {window});
  const api=window.QHLNInformes;
  const doc=opciones.view ? api.vista({d,...opciones}) : api.panel({d,rg,...opciones});
  const n=doc.getNumberOfPages(), datos=Buffer.from(doc.output("arraybuffer")).toString("latin1");
  assert.match(datos,/^%PDF-/);
  assert.doesNotMatch(datos,/\/Subtype\s*\/Image/);
  assert.match(datos,/\/BaseFont\s*\/Helvetica/);
  for(let i=1;i<=n;i++) assert.ok(marcas.some(r=>r.page===i && r.s===i+"   /   "+n));
  return {n,texto:marcas.map(r=>r.s).join("\n")};
}
const nodo=(mapa={},s="")=>({
  textContent:s,
  querySelector:q=>mapa[q]||null,
  querySelectorAll:q=>mapa[q]||[]
});

test("Historial completo sin el límite de la pantalla. Pendientes separados y datos privados excluidos",()=>{
  const filas=Array.from({length:87}, (_,i)=>({d,t:"q",k:"Quiniela "+i,c:11,p:12,n:["00","02"],r:["02","08","99"],e:"ac",otro:"NO EXPORTAR"}));
  filas.push({d,t:"q",k:"Última",e:"pend",c:407});
  const {n,texto}=documento({hist:true,filas,filtros:"Todas"});
  assert.ok(n>1);
  assert.match(texto,/Última/);
  assert.match(texto,/RD\$ 407/);
  assert.match(texto,/RD\$ 87\n/);
  assert.doesNotMatch(texto,/NO EXPORTAR|QHLN|undefined|NaN/);
  assert.equal(texto.match(/Registro detallado/g).length,n);
});
test("Resumen con días vacíos y balance negativo",()=>{
  const c={days:[{d,c:5,p:0},{d,c:0,p:0}],T:{gas:5,pre:0,pen:7},hits:[0,0,0],nq:1,racha:1,
           pq:{Real:{j:1,a:0,p:0,c:5}},pt:{p:{},t:{}}};
  const {texto}=documento({hist:false,c});
  assert.match(texto,/Balance parcial\n-RD\$ 5\n/);
  assert.doesNotMatch(texto,/undefined|NaN|QHLN/);
});
test("Cuadre con los 29 sorteos, ceros de cabecera y acumulados",()=>{
  const filas=Array.from({length:29},(_,i)=>({nombre:"Americanas New York Tarde",estado:"Pendiente",
    resultado:["00","02","99"],monto:i===0?5:null,costo:null,premio:null,neto:null,gastoAc:0,premioAc:0,netoAc:0}));
  const cuadre={filas,numeros:["00","05"],planificado:10,liquidado:0,pendiente:10,premios:0,balance:0,sinMonto:28};
  const {texto,n}=documento({view:"comun",tit:"Lista de números comunes",el:nodo(),cuadre});
  assert.ok(n>=2);
  assert.equal(texto.match(/Americanas\s+New\s+York\s+Tarde/g).length,58);
  assert.match(texto,/00 · 02 · 99/);
  assert.match(texto,/Balance parcial/);
  assert.doesNotMatch(texto,/null|undefined|NaN/);
});
test("Las 2.300 tripletas se exportan sin recortar el contenedor",()=>{
  const combos=Array.from({length:2300},()=>"01-02-03").join(" · ");
  const el=nodo({"#gn .kp":nodo(),"#gn details > div":nodo({},combos)});
  const {texto,n}=documento({view:"comb",tit:"Generador de tripleta",el});
  assert.ok(n>6);
  assert.equal(texto.match(/01-02-03/g).length,2300);
});

test("Carga local compartida con recuperación tras un fallo",async()=>{
  const window={},scripts=[];
  const document={createElement:()=>({remove(){}}),head:{appendChild:s=>scripts.push(s)}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../informes.js"),"utf8"), {window,document});
  const {preparar}=window.QHLNInformes;
  const intento=preparar();
  assert.equal(intento,preparar());
  scripts[0].onerror();
  await assert.rejects(intento);
  const otro=preparar();
  assert.equal(scripts[1].src,"vendor/jspdf.umd.min.js");
  window.jspdf={jsPDF};
  scripts[1].onload();
  assert.equal(await otro,jsPDF);
  assert.equal(await preparar(),jsPDF);
  assert.equal(scripts.length,2);
});
