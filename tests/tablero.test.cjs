// Datos sintéticos, sin red ni registros del navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const leer = n => fs.readFileSync(path.join(__dirname, '..', n), 'utf8').replace(/\r\n/g, '\n');
const vista = leer('listas.js');
const serie = Array.from({length:42}, (_,i) => String((i*7)%100).padStart(2,'0'));

test('Premium arranca con 25 de 42, admite más y conserva el orden y los ceros',()=>{
  const funcion = vista.match(/function limiteInicial\([^]*?\n}/)[0];
  const limite = vm.runInNewContext('('+funcion+')');
  for(const n of [undefined,25,26,42,50]){
    assert.deepEqual(limite(serie,n),serie.slice(0,n||25));
  }
  for(const n of [0,1,17,25]){
    assert.deepEqual(limite(serie.slice(0,n),25),serie.slice(0,n));
  }
  assert.equal(serie.length,42);
  assert.equal(serie[0],'00');
});

test('Las dos páginas mantienen sus controles y cargan el tablero por separado',()=>{
  new vm.Script(vista);
  for(const html of [leer('plantilla_app.html'),leer('app.html')]) {
    for(const id of ['ls','lq','ln','ch','calp','calPdf','cmt','rg-lista']) {
      assert.equal(html.split('id="'+id+'"').length,2,id);
    }
    assert.ok(html.includes('src="consulta.js"'));
  }
  for(const ruta of ['listas.css','listas.js']) {
    assert.ok(leer('consulta.js').includes(ruta));
    assert.ok(leer(ruta).length > 0);
  }
});

test('Al cambiar de lista se mantienen las ediciones sin modificar el catálogo',()=>{
  const cuerpo=vista.slice(vista.indexOf('const borradores ='),vista.indexOf('\nmontar();'));
  const x = {window:{cm(){},defSel(){}}, NU:25, claveActual:'ay', SELD:{}, SELL:{}, SEL:[],
    campo:{value:35}, pick(){}, DATE:()=> '2026-12-27', LKEY:()=>x.claveActual,
    porId:()=>x.campo, defSel:()=>serie.slice(0,+x.campo.value),
    cm(){x.recuerda(x.LKEY(),{n:x.campo.value,numeros:[...x.SEL]})}};
  vm.runInNewContext(cuerpo+'\nthis.recuerda=(l,o)=>borradores.set(clave(DATE()),o);',x);
  x.cambiarFiltroLista();
  assert.equal(x.SEL.length,25);
  x.campo.value=28;x.elegirLista(serie.slice(0,28));
  x.claveActual='t';x.cambiarFiltroLista();assert.equal(x.SEL.length,25);
  x.claveActual='ay';x.cambiarFiltroLista();assert.equal(x.SEL.length,28);
  assert.equal(x.campo.value,28);
  assert.equal(serie.length,42);
});
