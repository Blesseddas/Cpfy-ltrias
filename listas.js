/* Presentación de la lista común. Se conservan los controles que usa QHLN
   para el calendario, el registro, los cálculos y la exportación de PDF. */
(function () {
'use strict';
const porId = id => document.getElementById(id);
const tarjeta = porId('ls')?.closest('.card');
if (!tarjeta || porId('listaUI') || !porId('cap') || !porId('ch') ||
    !porId('lq') || !porId('ln') || !porId('ayc') ||
    typeof window.cm !== 'function' || typeof window.defSel !== 'function') return;

function montar() {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute;visibility:hidden">
<defs>
 <symbol id="qli-arrow" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></symbol>
 <symbol id="qli-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
 <symbol id="qli-phone" viewBox="0 0 24 24"><rect x="5.75" y="2" width="12.5" height="20" rx="2.5"/><path d="M11 18.6h2"/></symbol>
 <symbol id="qli-pc" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-4 0h8"/></symbol>
 <symbol id="qli-select" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></symbol>
 <symbol id="qli-gem" viewBox="0 0 24 24"><path d="m2 9 4-5h12l4 5-10 12L2 9Zm0 0h20M10 4 8 9l4 12 4-12-2-5"/></symbol>
 <symbol id="qli-join" viewBox="0 0 24 24"><path d="m9 15 6-6m-3-2 2-2a4.3 4.3 0 1 1 6 6l-3.5 3.5a4.3 4.3 0 0 1-6 .1m3-5.2a4.3 4.3 0 0 0-6 .1L4 13a4.3 4.3 0 0 0 6 6l2-2"/></symbol>
 <symbol id="qli-stack" viewBox="0 0 24 24"><path d="m2 7 10-5 10 5-10 5-10-5Zm0 5 10 5 10-5M2 17l10 5 10-5"/></symbol>
 <symbol id="qli-crown" viewBox="0 0 24 24"><path d="m3 6 5 5 4-7 4 7 5-5-2 11H5L3 6Zm3 14h12"/></symbol>
 <symbol id="qli-star" viewBox="0 0 24 24"><path d="m12 2.6 2.91 5.96 6.59.96-4.76 4.64 1.13 6.55L12 17.6l-5.87 3.11 1.13-6.55L2.5 9.52l6.59-.96L12 2.6Z"/></symbol>
 <symbol id="qli-copy" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="12" height="13" rx="2.7"/><path d="M5.3 16A2.6 2.6 0 0 1 3 13V5.3a2.7 2.7 0 0 1 2.7-2.7h7.6A2.8 2.8 0 0 1 16 5"/></symbol>
 <symbol id="qli-check" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7 5.4-5.4"/></symbol>
 <symbol id="qli-reset" viewBox="0 0 24 24"><path d="M4 10a8.5 8.5 0 1 1 1.4 7.1M4 4v6h6"/></symbol>
 <symbol id="qli-filter" viewBox="0 0 24 24"><path d="M3 7h5m5 0h8M3 17h10m5 0h3"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></symbol>
 <symbol id="qli-repeat" viewBox="0 0 24 24"><path d="M3 11V9a3 3 0 0 1 3-3h14m-3-3 3 3-3 3M21 13v2a3 3 0 0 1-3 3H4m3-3-3 3 3 3"/></symbol>
 <symbol id="qli-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
 <symbol id="qli-plus" viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></symbol>
</defs>
</svg>
<div id="listaUI">
<div class="layout">
  <aside class="panel" id="ql-settings" aria-label="Configurar la selección">
   <div class="wideLists"><h2>Listas</h2><div class="listChoices" id="choices" role="group" aria-label="Elegir lista"></div></div>
   <div class="fields">
    <div class="compactList">
     <label for="ls">Lista</label>
     <div class="selectWrap"><span data-control="ls"></span><svg aria-hidden="true"><use href="#qli-down"/></svg></div>
    </div>
    <div class="groups">
     <label for="lq">Quinielas</label>
     <div class="selectWrap"><span data-control="lq"></span><svg aria-hidden="true"><use href="#qli-down"/></svg></div>
    </div>
    <div id="ql-cantidad" class="stepField">
     <label for="ln">Cuántos usar</label>
     <div class="step">
      <button type="button" id="minus" aria-label="Usar un número menos"><svg aria-hidden="true"><use href="#qli-minus"/></svg></button>
      <span data-control="ln"></span>
      <button type="button" id="plus" aria-label="Usar un número más"><svg aria-hidden="true"><use href="#qli-plus"/></svg></button>
     </div>
    </div>
   </div>
  </aside>
  <section class="stage" aria-label="Selección de números">
   <div class="board">
    <svg class="traces" viewBox="0 0 760 555" preserveAspectRatio="none" aria-hidden="true">
     <defs>
      <linearGradient id="qltrace1" x1=".07" y1=".8" x2=".97" y2=".1"><stop stop-color="#76bdff" stop-opacity=".08"/><stop offset=".47" stop-color="#9ac2f9" stop-opacity=".35"/><stop offset=".9" stop-color="#ffe8a0" stop-opacity=".25"/></linearGradient>
      <linearGradient id="qltrace2" x1="0" x2="1"><stop stop-color="#a2c7ff" stop-opacity=".16"/><stop offset=".48" stop-color="#a2c7ff" stop-opacity=".03"/><stop offset="1" stop-color="#a2c7ff" stop-opacity=".22"/></linearGradient>
     </defs>
     <g fill="none" stroke-width="1">
      <path d="M-100 385C-12 93 554-40 731 6S737 284 569 353" stroke="url(#qltrace1)"/>
      <path d="M-91 430C-72 95 691-76 761 48s-55 218-107 262" stroke="url(#qltrace2)" stroke-dasharray="1.5 6"/>
      <path d="M-111 463C-46 195 441-20 816 11M-55 502C456 608 778 200 823 73" stroke="url(#qltrace2)"/>
      <path d="M-58 463C167 632 704 343 827 125" stroke="url(#qltrace2)" stroke-dasharray="2 6"/>
      <path d="M120 537C511 506 699 379 806 147M180 119Q282 70 405 40" stroke="url(#qltrace1)" opacity=".58"/>
     </g>
    </svg>
    <i class="glint star1" aria-hidden="true"></i><i class="glint star2" aria-hidden="true"></i><i class="glint star3" aria-hidden="true"></i>
    <div class="boardhead">
     <div class="names">
      <div class="titleface face"><h2 id="listName" aria-live="polite">QHLN Select 25</h2><svg aria-hidden="true"><use href="#qli-down"/></svg><select id="quick" aria-label="Cambiar de lista"></select></div>
      <p id="groupTitle"></p>
     </div>
     <div class="boardTools">
      <button class="choose" id="pickAll" type="button">Quitar todos</button>
      <button id="reset" type="button" aria-label="Restablecer selección" title="Restablecer selección"><svg aria-hidden="true"><use href="#qli-reset"/></svg></button>
     </div>
    </div>
    <div class="well">
     <div id="ql-bolas" class="bolero" role="group" aria-label="Elegir y quitar números" aria-describedby="tip"></div>
    </div>
    <div class="status">
     <div class="selected"><svg aria-hidden="true"><use href="#qli-check"/></svg><span id="counter" role="status"></span></div>
     <button class="choose" id="pickSmall" type="button">Quitar todos</button>
    </div>
    <button id="copy" class="copy" type="button"><svg aria-hidden="true"><use href="#qli-copy"/></svg><span>Copiar números</span></button>
   </div>
   <div id="manual" hidden><label for="manualText">Selecciona y copia los números</label><textarea id="manualText" rows="3" readonly></textarea></div>
   <p id="tip">Toca un número para quitarlo o volver a elegirlo.</p>
  </section>
 </div>
 <div class="extras">
  <details id="dup"><summary><svg aria-hidden="true"><use href="#qli-repeat"/></svg>Ver números repetidos<svg aria-hidden="true"><use href="#qli-down"/></svg></summary><div class="extraText" id="repeats"></div></details>
  <details id="draws"><summary><svg aria-hidden="true"><use href="#qli-stack"/></svg>Quinielas incluidas<svg aria-hidden="true"><use href="#qli-down"/></svg></summary><div class="extraText" id="ql-incluidas"></div></details>
 </div>
 <p class="notice" id="warning" hidden></p>
 <p class="notice" id="ql-hist" hidden>Las listas de días anteriores se recalculan con el historial y pueden diferir de la versión consultada ese día.</p>
 <div id="ql-toast" role="status" hidden></div>
</div>
<div id="ql-info"></div>
`;
  const contenido = plantilla.content;
  const filtros = [porId('ls'),porId('lq'),porId('ln')];
  for (const control of filtros) {
    control.removeAttribute('onchange');
    control.removeAttribute('oninput');
    contenido.querySelector('[data-control="'+control.id+'"]').replaceWith(control);
  }
  const comun = porId('comun');
  comun.querySelector('h2').hidden = true;
  comun.querySelector('.nota-historica').hidden = true;
  tarjeta.before(contenido);
  tarjeta.after(porId('ayc'));
  // La tarjeta anterior sigue recibiendo el resumen y los avisos originales.
  tarjeta.hidden = true;
  tarjeta.setAttribute('aria-hidden','true');
  document.querySelector('.qhead .qside').insertAdjacentHTML('afterbegin', '<button id="ql-vista" type="button" aria-pressed="false" title="Alternar entre la vista móvil y la de escritorio"><svg aria-hidden="true"><use href="#qli-phone"/></svg><span>Vista móvil</span></button>');
  porId('calw').insertAdjacentHTML('beforebegin', '<button id="ql-por" type="button">Por quiniela</button><button id="ql-filtros" type="button" aria-expanded="false" aria-controls="ql-settings"><svg aria-hidden="true"><use href="#qli-filter"/></svg><span>Filtros</span></button>');
  porId('dy').insertAdjacentHTML('beforebegin', '<button type="button" id="ql-anterior" aria-label="Día anterior"><svg aria-hidden="true"><use href="#qli-arrow"/></svg></button>');
  porId('dy').insertAdjacentHTML('afterend', '<button type="button" id="ql-siguiente" aria-label="Día siguiente"><svg aria-hidden="true"><use href="#qli-arrow"/></svg></button>');
}
/* Vista de la lista común. La selección y los importes pertenecen a plantilla_app.html. */
function crearTableroQHLN() {
  const root = $('listaUI'), grid = $('ql-bolas'), lista = $('ls'), grupo = $('lq'), cantidad = $('ln');
  const filtros = $('ql-filtros'), vista = $('ql-vista'), movil = matchMedia('(max-width:864px)');
  const iconos = {um:'select', u:'gem', r:'join', t:'stack', ay:'crown', ay3:'star'};
  const etiquetas = {todas:'', ang:'Solo Anguila', sang:'Sin Anguila', A:'Grupo A', B:'Grupo B'};
  const cabecera = document.querySelector('main .hd'), aviso = document.querySelector('main .warn.av');
  const barra = document.querySelector('main .bar'), titulo = cabecera.querySelector('h1');
  const tituloInicial = titulo.textContent;
  const herramienta = sel2.querySelector('option[value="__comun__"]');
  const nombreLargo = herramienta.textContent;
  function nombreHerramienta() {
    herramienta.textContent = !porId('comun').hidden && root.classList.contains('compact')
      ? 'Números comunes' : nombreLargo;
  }
  let reducido = false, ultimaClave = '', numeros = [], timer, revision = 0;

  function mensaje(texto) {
    const e = $('ql-toast');
    e.textContent = texto;
    e.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { e.hidden = true; }, 2100);
  }
  function desplegar(abierto) {
    $('ql-settings').classList.toggle('expanded', abierto);
    filtros.setAttribute('aria-expanded', String(abierto));
    filtros.querySelector('span').textContent = abierto ? 'Listo' : 'Filtros';
  }
  function situarCantidad() {
    const fijo = root.classList.contains('compact') && (numeros.length > NU || lista.value === 'ay');
    const campos = root.querySelector('.fields'), control = $('ql-cantidad');
    campos.classList.toggle('sinCantidad', fijo);
    const destino = fijo ? grid.parentElement : campos;
    if (control.parentElement !== destino) {
      if (fijo) grid.before(control);
      else campos.append(control);
    }
  }
  function formato() {
    const compacto = movil.matches || reducido;
    $('main').classList.toggle('lista-compacta', compacto);
    root.classList.toggle('compact', compacto);
    nombreHerramienta();
    situarCantidad();
    vista.setAttribute('aria-pressed', String(reducido));
    vista.querySelector('use').setAttribute('href', reducido ? '#qli-pc' : '#qli-phone');
    vista.querySelector('span').textContent = reducido ? 'Vista de escritorio' : 'Vista móvil';
    desplegar(false);
  }
  function activar(activa) {
    if (document.body.classList.contains('lista-activa') === activa) return;
    document.body.classList.toggle('lista-activa', activa);
    nombreHerramienta();
    // Mismos avisos y estado de actualización en todos los modos.
    if (activa) {
      titulo.textContent = 'Lista de números comunes';
      $('ql-info').append(cabecera.querySelector('.chips'), aviso);
    } else {
      titulo.textContent = tituloInicial;
      cabecera.append($('ql-info').querySelector('.chips'));
      barra.before(aviso);
      desplegar(false);
      $('ql-toast').hidden = true;
    }
  }
  vista.onclick = () => {
    reducido = !reducido;
    formato();
    window.scrollTo({top:0,behavior:'instant'});
  };
  movil.addEventListener('change', () => { reducido = false; formato(); });
  filtros.onclick = () => desplegar(filtros.getAttribute('aria-expanded') !== 'true');
  $('ql-por').onclick = () => { tbq.click(); sel.focus({preventScroll:true}); };
  $('ql-anterior').onclick = () => calPick(dAdd(DATE(), -1));
  $('ql-siguiente').onclick = () => calPick(dAdd(DATE(), 1));
  $('main').addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('calp').hidden && !e.defaultPrevented &&
        !$('comun').hidden && filtros.getAttribute('aria-expanded') === 'true') {
      desplegar(false);
      filtros.focus();
    }
  });
  function cambiar(v) {
    if (v === lista.value) return;
    lista.value = v;
    cambiarFiltroLista();
  }
  for (const op of lista.options) {
    const boton = document.createElement('button'), svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use = document.createElementNS(svg.namespaceURI, 'use'), total = document.createElement('span');
    boton.type = 'button';
    boton.dataset.key = op.value;
    svg.setAttribute('aria-hidden','true');
    use.setAttribute('href','#qli-' + iconos[op.value]);
    svg.append(use);
    total.className = 'badge';
    total.title = 'Números disponibles';
    boton.append(svg, op.textContent, total);
    boton.onclick = () => cambiar(op.value);
    $('choices').append(boton);
    $('quick').add(new Option(op.textContent, op.value));
  }
  $('quick').onchange = e => cambiar(e.target.value);
  function ajustar(n) {
    if (!numeros.length) return;
    cantidad.value = Math.max(1, Math.min(numeros.length, Math.round(+n || 1)));
    setLs();
  }
  cantidad.onchange = () => ajustar(cantidad.value);
  cantidad.onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('minus').onclick = () => ajustar(+cantidad.value - 1);
  $('plus').onclick = () => ajustar(+cantidad.value + 1);
  $('reset').onclick = () => { setLs(); grid.scrollTop = 0; mensaje('Selección restablecida'); };
  $('pickAll').onclick = $('pickSmall').onclick = () => {
    elegirLista(SEL.length === numeros.length ? [] : numeros);
  };
  grid.onclick = e => {
    const b = e.target.closest('button[data-n]');
    if (b) tg(b.dataset.n);
  };
  grid.onkeydown = e => {
    const b = e.target.closest('button[data-n]');
    if (!b) return;
    const i = numeros.indexOf(b.dataset.n);
    const delta = {ArrowRight:1,ArrowLeft:-1,ArrowUp:-5,ArrowDown:5,Home:-i,End:numeros.length-1-i}[e.key];
    if (delta !== undefined) { e.preventDefault(); grid.children[i+delta]?.focus(); }
  };
  $('copy').onclick = async () => {
    const texto = numeros.filter(n => SEL.includes(n)).join(', ');
    if (!texto) return;
    const id = revision;
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      if (id !== revision) return;
      const campo = $('manualText');
      $('manual').hidden = false;
      campo.value = texto;
      campo.focus();
      campo.select();
      mensaje('Copia la selección desde el recuadro.');
      return;
    }
    if (id === revision) mensaje(SEL.length === 1 ? 'Número copiado' : SEL.length + ' números copiados');
  };
  function dibujarBolas() {
    const frag = document.createDocumentFragment();
    numeros.forEach((n, i) => {
      const b = document.createElement('button'), bola = document.createElement('span');
      b.type = 'button';
      b.dataset.n = n;
      b.setAttribute('aria-label','Número ' + n);
      bola.className = 'ql-bola';
      bola.textContent = n;
      bola.style.setProperty('--delay', Math.min(24,i)*13 + 'ms');
      b.append(bola);
      frag.append(b);
    });
    if (!numeros.length) {
      const vacio = document.createElement('p');
      vacio.className = 'empty';
      vacio.setAttribute('role','status');
      vacio.textContent = 'Sin resultados para este grupo. Elige otra fecha o cambia las quinielas.';
      frag.append(vacio);
    }
    grid.replaceChildren(frag);
    grid.scrollTop = 0;
  }
  function pintar(d, L, serie) {
    revision++;
    const v = lista.value, q = grupo.value, keys = QKS(), clave = d + '/' + LKEY();
    // Una corrección en la fuente no debe hacer invisibles números ya elegidos.
    const guardados = SEL.filter(n => !serie.includes(n));
    const actuales = serie.concat(guardados);
    if (ultimaClave !== clave || actuales.join() !== numeros.join()) {
      numeros = actuales;
      dibujarBolas();
      if (ultimaClave !== clave) $('draws').open = $('dup').open = false;
      ultimaClave = clave;
    }
    $('manual').hidden = true;
    $('quick').value = v;
    $('listName').textContent = lista.selectedOptions[0].textContent;
    $('groupTitle').textContent = (etiquetas[q] ? etiquetas[q]+' · ' : '') + keys.length + ' quinielas';
    $('ql-anterior').disabled = d <= CAL0;
    $('ql-siguiente').disabled = d >= HOY;
    for (const b of $('choices').children) {
      const k = b.dataset.key, n = listOf(d,k).length;
      b.setAttribute('aria-pressed',String(v === k));
      b.querySelector('.badge').textContent = n;
      b.setAttribute('aria-label',b.childNodes[1].textContent + ', ' + n + ' números');
    }
    situarCantidad();
    if (numeros.length) cantidad.value = Math.min(numeros.length, Math.max(1, Math.round(+cantidad.value || NU)));
    cantidad.max = Math.max(1,numeros.length);
    cantidad.disabled = !numeros.length;
    $('minus').disabled = !numeros.length || +cantidad.value <= 1;
    $('plus').disabled = !numeros.length || +cantidad.value >= numeros.length;
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed',String(SEL.includes(b.dataset.n)));
    const n = SEL.length;
    $('counter').textContent = n + ' de ' + numeros.length + (n === 1 ? ' elegido' : ' elegidos');
    for (const b of [$('pickAll'),$('pickSmall')]) {
      b.textContent = n && n === numeros.length ? 'Quitar todos' : 'Elegir todos';
      b.disabled = !numeros.length;
    }
    $('reset').disabled = !numeros.length;
    $('copy').disabled = !n;
    $('copy').querySelector('span').textContent = !n ? 'Elige un número' : n === 1 ? 'Copiar 1 número' : 'Copiar '+n+' números';
    const especiales = v === 'ay' || v === 'ay3';
    const rep = Object.entries(L.ap).filter(([,x]) => x>1).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]));
    $('dup').hidden = especiales || !rep.length;
    $('repeats').textContent = rep.map(([n,x])=>n+' × '+x).join(' · ');
    const grupos = q === 'A' || q === 'B';
    $('ql-incluidas').textContent = QHLNHoras.orden(keys,d).map(k => k + (grupos?' '+qhor(QHM(k,d)):'')).join(' · ') +
      (grupos ? '. Los sorteos de este grupo tienen horarios distintos.' : '');
    $('ql-hist').hidden = d === HOY;
    const notas = [];
    if (!especiales && L.falta.length) notas.push('Faltan registros de '+L.falta.join(', ')+'. Para esas quinielas se usan los datos disponibles más recientes.');
    if (especiales) {
      const aviso = porId('lm').textContent.match(/Sin resultado de [^.]+\.|Todavía no hay resultados [^.]+\./)?.[0];
      if (aviso) notas.push(aviso);
    }
    if (guardados.length) notas.push('Se conservan números que elegiste antes y que ya no figuran en esta lista ('+guardados.join(', ')+').');
    $('warning').textContent = notas.join(' ');
    $('warning').hidden = !notas.length;
  }
  formato();
  return {activar, pintar};
}

// El tablero y el cuadre comparten la selección de la aplicación. El límite
// solo afecta a la selección inicial, nunca recorta la lista disponible.
function limiteInicial(serie, cantidad) {
  return serie.slice(0,Math.max(1,Math.round(+cantidad || 25)));
}

const borradores = new Map();
const clave = d => d + '/' + LKEY();
const seleccionOriginal = window.defSel;
const actualizarOriginal = window.cm;

function elegirLista(numeros) {
  pick();
  const d = DATE();
  SEL = numeros.slice().sort();
  SELD[d] = SEL;
  SELL[d] = LKEY();
  cm();
}
function cambiarFiltroLista() {
  pick();
  const anterior = borradores.get(clave(DATE()));
  porId('ln').value = anterior?.n || NU;
  elegirLista(anterior?.numeros || defSel(DATE()));
}

montar();
const tablero = crearTableroQHLN();
const comun = porId('comun'), lista = porId('ls'), cantidad = porId('ln');
let fechaActual = DATE();
lista.onchange = porId('lq').onchange = cambiarFiltroLista;
window.defSel = function (d) {
  const serie = seleccionOriginal(d);
  return lista.value === 'ay' ? limiteInicial(serie, cantidad.value) : serie;
};
function mostrar() {
  const d = DATE();
  tablero.activar(!comun.hidden);
  if (!comun.hidden) {
    porId('dyt').textContent = new Intl.DateTimeFormat('es-DO',
      {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
  }
  tablero.pintar(d, lsFor(d), listOf(d,lista.value));
  borradores.set(clave(d), {n:+cantidad.value, numeros:SEL.slice()});
}
window.cm = function () {
  const d = DATE();
  if (d !== fechaActual) {
    fechaActual = d;
    const borrador = borradores.get(clave(d));
    cantidad.value = borrador?.n || NU;
    if (borrador) {
      SELD[d] = borrador.numeros.slice();
      SELL[d] = LKEY();
    }
  }
  actualizarOriginal();
  mostrar();
};
new MutationObserver(() => tablero.activar(!comun.hidden)).observe(comun,{attributes:true,attributeFilter:['hidden']});
// La versión anterior de Premium preseleccionaba la serie completa. Limitar
// solo ese borrador automático de hoy, manteniendo las jugadas confirmadas.
const disponible = listOf(DATE(),lista.value);
if (lista.value === 'ay' && DATE() === HOY && !isReg('lista') && disponible.length > NU &&
    SEL.length === disponible.length && disponible.every(n => SEL.includes(n)) && +cantidad.value !== SEL.length) {
  cantidad.value = NU;
  setLs();
} else {
  mostrar();
}
if (!comun.hidden && location.hash === '#lista' && scrollY < 420) {
  requestAnimationFrame(() => window.scrollTo({top:0,behavior:'instant'}));
}
})();
