'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const raiz = 'https://pruebas.invalid/Cpfy-ltrias/';
const leer = nombre => fs.readFileSync(path.join(__dirname, '..', nombre), 'utf8').replace(/\r\n/g,'\n');

function entorno() {
  const ctx = vm.createContext({
    URL, Date, Intl, AbortController, setTimeout, clearTimeout,
    registration: {scope: raiz}, addEventListener() {}, importScripts() {}
  });
  ctx.self = ctx;
  for (const archivo of ['horas.js','vivo.js','sw.js']) {
    vm.runInContext(leer(archivo), ctx, {filename: archivo});
  }
  return ctx;
}

test('La caché comparte las consultas por fecha y excluye otras aplicaciones', () => {
  const {clave} = entorno();
  assert.equal(clave(raiz + 'hoy.json?t=1'), raiz + 'hoy.json');
  assert.equal(clave(raiz + 'hoy.json?t=8#otro'), raiz + 'hoy.json');
  assert.equal(clave('https://pruebas.invalid/vecino/hoy.json'), null);
  assert.equal(clave('https://otro.invalid/Cpfy-ltrias/hoy.json'), null);
});

test('Calendario sin duplicados y hora dominicana ajustada en los sorteos de Florida', () => {
  const {QHLNHoras: h} = entorno();
  assert.equal(new Set(h.SCH.map(r=>r[0])).size, h.SCH.length);
  assert.equal(h.hora('Americanas Florida Tarde','2026-07-15'), '13:30');
  assert.equal(h.hora('Americanas Florida Tarde','2026-01-15'), '14:30');
});

test('Solo se avisa con resultado confirmado, sin duplicados y fuera de la pausa', () => {
  const {QHLNAvisosSW: sw} = entorno();
  const n = {d:'2026-12-23',m:1000}, prefs = {resultados:true};
  const r = {'Real Día':['05','03','02']};
  const avisar = (e, resultados=r, vistos=[]) => sw.armar({prefs,...e},new Set(vistos),n,resultados,null);
  const avisos = avisar({});
  assert.equal(avisos.length,1);
  assert.equal(avisar({},r,[avisos[0].k]).length,0);
  assert.equal(avisar({pausa:Date.now()+60000}).length,0);
  assert.equal(avisar({},{...r,pre:{'Real Día':1}}).length,0);
});

test('El aviso calcula el importe con la tarifa registrada, incluso si hay ceros iniciales', () => {
  const {premio} = entorno().QHLNAvisosSW;
  assert.equal(premio([{m:2,n:['05'],pg:[70,9,2]}],['05','03','02']).p,140);
  assert.equal(premio([{m:2,n:['05']}],['05','03','02']).p,120);
});

test('Se conservan los ceros y se excluyen fechas imposibles y datos mal formados', async () => {
  const ctx = entorno(), v = ctx.QHLNVivo;
  const h = {fecha:v.hoy(),r:{'Real Día':['00','09','10'],'La Primera Día':['02',13,'55'],'Anguila 3 PM':['01'],otro:['04','05','06']}};
  ctx.fetch = async ruta => ({ok:true,headers:{get:()=> '1'},json:async()=>ruta.startsWith('hoy.json')?h:{sorteos:[null,{}]}});
  const datos = await v.cargar();
  assert.deepEqual(Object.keys(datos.r), ['Real Día']);
  assert.equal(datos.r['Real Día'].join('-'),'00-09-10');
  assert.equal(datos.offline,true);
  h.fecha = '2025-02-30';
  assert.equal(await v.cargar(), null);
});

test('Dos contradicciones descartan el aporte secundario y una novedad queda preliminar', () => {
  const v = entorno().QHLNVivo, fecha = v.hoy();
  const uno = ['01','02','03'], dos = ['06','07','08'];
  const h = {fecha, r:{a:uno,b:uno}};
  const unir = r => v.unir(h,{[fecha]:r},fecha,'13:00');
  assert.equal(unir({a:dos,b:dos,c:uno}).r.c, undefined);
  assert.equal(unir({a:dos,c:dos}).pre.join(), 'c');
  assert.equal(unir({a:dos,c:dos}).r.a, uno);
});
