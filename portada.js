/* QHLN · La página es utilizable desde el archivo local, sin red ni cuenta. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const horas = window.QHLNHoras;
  const sorteos = horas.SCH.map(row => row[0]);
  const archivo = Object.create(null);
  const local = location.protocol === 'file:';
  const clave = 'qhln:favoritos';
  const normal = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const dia = (f, salto) => new Date(Date.parse(f + 'T12:00:00Z') + salto * 86400000).toISOString().slice(0, 10);
  const fecha = (f, estilo = 'short') => new Date(f + 'T12:00:00Z').toLocaleDateString('es-DO', {
    day: 'numeric', month: estilo, year: 'numeric', timeZone: 'UTC'
  });
  const fechaOK = f => /^\d{4}-\d\d-\d\d$/.test(f) && Number.isFinite(Date.parse(f)) && dia(f,0) === f && f <= horas.hoy();
  function hora(q, f) {
    const [hh, mm] = horas.hora(q,f).split(':');
    return (+hh % 12 || 12) + ':' + mm + (+hh < 12 ? ' a. m.' : ' p. m.');
  }
  function aceptar(f, data) {
    if (!fechaOK(f) || !data) return;
    for (const q of sorteos) {
      const r = data[q];
      if (Array.isArray(r) && r.length === 3 && r.every(n => /^\d{2}$/.test(n))) {
        (archivo[f] ||= Object.create(null))[q] = r.map(String);
      }
    }
  }
  const base = JSON.parse($('portada-base').textContent);
  Object.entries(base).forEach(([f,d])=>aceptar(f,d));
  function favoritos() {
    try {
      const list = JSON.parse(localStorage.getItem(clave) || '[]');
      return new Set(Array.isArray(list) ? list.filter(q => sorteos.includes(q)) : []);
    } catch { return new Set(); }
  }
  let fav = favoritos(), filtro = 'all', consulta = '', visible = 9;
  let rango = '', elegido = false, manual = false, destacado, leyendo = false, remoto, fallo = false;
  const region = q => q.startsWith('Anguila') ? 'ai' : q.startsWith('Americanas') ? 'us' : 'rd';
  const marcas = [
    ['Anguila','A','#157874'],['Americanas New York','NY','#3348a6'],['Americanas Florida','FL','#ce5324'],
    ['Nacional','N','#c22a45'],['Real','R','#48278f'],['Leidsa','L','#cf333d'],
    ['Loteka','LK','#2447ae'],['La Suerte','S','#107457'],['La Primera','1','#2158ab']
  ];
  const orden = f => [...sorteos].sort((a,b) => horas.min(b,f)-horas.min(a,f) || a.localeCompare(b,'es'));
  // Los preliminares se ven solo mientras los comunique la fuente.
  // Al perder esa marca nunca deben quedar como premios confirmados.
  function incorporar(nuevo) {
    const confirmados = Object.entries(nuevo.r).filter(([q])=>!nuevo.pre?.includes(q));
    aceptar(nuevo.fecha, Object.fromEntries(confirmados));
  }
  const resultados = f => remoto?.fecha === f ? {...remoto.r, ...archivo[f]} : archivo[f] || {};
  const completar = f => {
    const datos = resultados(f);
    return orden(f).filter(q=>datos[q]);
  };
  const provisional = q => remoto?.fecha === rango && remoto.pre?.includes(q) && !archivo[rango]?.[q];
  function destacar() {
    const lista = completar(rango);
    if (!manual || !lista.includes(destacado)) destacado = lista[0];
    const result = resultados(rango)[destacado];
    $('feature-meta').textContent = !result ? 'Sin resultados' : provisional(destacado) ? 'Resultado preliminar' :
      destacado === lista[0] ? 'Último resultado disponible' : 'Resultado del sorteo';
    $('featured').textContent = destacado || 'Pendiente de resultados';
    $('featured').href = destacado ? 'app.html#quiniela=' + encodeURIComponent(destacado) : '#sorteos';
    $('stamp').textContent = fecha(rango) + (destacado ? ' · ' + hora(destacado,rango) + ' RD' : '');
    $('prizes').querySelectorAll('b').forEach((b,j)=>{ b.textContent = result?.[j] || '–'; });
    $('older').disabled = $('newer').disabled = lista.length < 2;
  }
  function desplazar(delta) {
    const lista = completar(rango);
    if (!lista.length) return;
    manual = true;
    destacado = lista[(lista.indexOf(destacado)+delta+lista.length)%lista.length];
    destacar();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('prizes').querySelectorAll('.orb b').forEach((b,j)=>b.animate([
        {opacity:.3,transform:'translateY(-3px)'},{opacity:1,transform:'none'}
      ],{duration:185,delay:j*35}));
    }
  }
  $('older').onclick = () => desplazar(1);
  $('newer').onclick = () => desplazar(-1);
  function crear(q) {
    const card = $('card').content.cloneNode(true), get = x => card.querySelector(x);
    const r = resultados(rango)[q], [_,id,color] = marcas.find(a=>q.startsWith(a[0])) || ['',q[0],'#263354'];
    get('.seal').textContent = id;
    get('.seal').style.setProperty('--seal',color);
    get('h3').textContent = q;
    get('.meta').textContent = hora(q,rango) + ' RD';
    if (provisional(q) || !r) {
      const info = document.createElement('i');
      info.textContent = r ? 'Preliminar' : rango===horas.hoy() ? 'Pendiente' : 'Sin datos';
      get('.meta').append(info);
    }
    const star = get('.fav');
    star.dataset.name = q;
    star.setAttribute('aria-label','Favorito · '+q);
    star.setAttribute('aria-pressed',String(fav.has(q)));
    star.title = fav.has(q) ? 'Quitar de favoritos' : 'Añadir a favoritos';
    ['Primero','Segundo','Tercero'].forEach((pos,j)=>{
      const cell = document.createElement('div'), n = document.createElement('b');
      n.textContent = r?.[j] || '–';
      if (!r) cell.className='empty-num';
      if (r && consulta === r[j]) n.className = 'match';
      cell.append(n,pos);
      get('.numbers').append(cell);
    });
    const link = get('a');
    link.href = 'app.html#quiniela=' + encodeURIComponent(q);
    link.setAttribute('aria-label','Ver estadísticas de '+q);
    return card;
  }
  function dibujar() {
    const datos = resultados(rango);
    const lista = [...completar(rango), ...orden(rango).reverse().filter(q=>!datos[q])].filter(q=>{
      if (filtro === 'fav' ? !fav.has(q) : filtro !== 'all' && region(q)!==filtro) return false;
      return !consulta || normal(q).includes(consulta) || datos[q]?.some(n=>n===consulta);
    });
    const anterior = document.activeElement?.dataset?.name;
    $('grid').replaceChildren(...lista.slice(0,visible).map(crear));
    $('how-many').textContent = lista.length+' sorteos encontrados';
    $('more').hidden = lista.length <= visible;
    $('more').textContent = 'Ver más sorteos (' + Math.max(0,lista.length-visible) + ')';
    $('empty').hidden = lista.length !== 0;
    if (!lista.length) {
      const vacio = filtro==='fav' && fav.size===0;
      $('empty').querySelector('h3').textContent = vacio ? 'Aún no tienes favoritos' : 'Sin coincidencias';
      $('empty').querySelector('p').textContent = vacio ? 'Marca la estrella de un sorteo para guardarlo aquí.' : 'Prueba otro nombre, una fecha distinta o un número de dos cifras.';
    }
    if (anterior) {
      const btn = [...$('grid').querySelectorAll('.fav')].find(b => b.dataset.name === anterior);
      (btn || document.querySelector('[data-kind="fav"]')).focus({preventScroll:true});
    }
  }
  function pintar() {
    const fechas = Object.keys(archivo);
    if (remoto && !archivo[remoto.fecha]) fechas.push(remoto.fecha);
    fechas.sort();
    const fin = fechas.at(-1);
    const hoy = horas.hoy();
    if (!elegido) rango = fin || hoy;
    const picker = $('calendar');
    picker.min = fechas[0] || hoy; picker.max = hoy; picker.value = rango;
    $('prev-day').disabled = rango<=picker.min;
    $('next-day').disabled = rango>=hoy;
    $('today').textContent = (hoy===rango?'Hoy · ':'') + fecha(rango);
    const n = completar(rango).length;
    const marca = remoto?.fecha === rango && /^\d\d:\d\d$/.test(remoto.actualizado) ? ' · '+remoto.actualizado+' RD' : '';
    $('source').textContent = n+' de '+sorteos.length+' publicados' + marca +
      (local || fallo ? ' · Copia local' : rango<hoy ? ' · Archivo' : '');
    const aviso = $('notice');
    aviso.hidden = true;
    if (!n || fallo) {
      aviso.textContent = !n ? 'Aún no hay resultados disponibles para esta fecha.' :
        'No se pudo actualizar. Estás viendo los últimos datos guardados.';
      aviso.hidden=false;
    }
    destacar(); dibujar();
  }
  function cambiar(f) {
    if (!fechaOK(f) || f<$('calendar').min) return;
    rango=f; elegido=true; manual=false; destacado=null; visible=9; pintar();
  }
  $('calendar').onchange = e => cambiar(e.target.value);
  $('prev-day').onclick = () => cambiar(dia(rango,-1));
  $('next-day').onclick = () => cambiar(dia(rango,1));
  $('grid').onclick = e => {
    const btn = e.target.closest('.fav');
    if (!btn) return;
    const q=btn.dataset.name;
    if (fav.has(q)) fav.delete(q); else fav.add(q);
    try { localStorage.setItem(clave, JSON.stringify([...fav])); }
    catch { $('notice').textContent='Tus favoritos solo durarán durante esta visita.'; $('notice').hidden=false; }
    dibujar();
  };
  window.addEventListener('storage',e=>{ if (!e.key || e.key===clave) {fav=favoritos(); dibujar();} });
  $('more').onclick = ()=>{
    const inicio = visible;
    visible += 9; dibujar();
    $('grid').children[inicio]?.querySelector('button')?.focus({preventScroll:true});
  };
  document.querySelectorAll('[data-kind]').forEach(btn => btn.onclick=()=>{
    filtro=btn.dataset.kind;
    document.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed',String(b===btn)));
    visible=9; dibujar();
  });
  $('look').oninput = e => {consulta=normal(e.target.value);visible=9;dibujar();};
  $('empty').querySelector('button').onclick = ()=>{
    $('look').value=consulta='';
    document.querySelector('[data-kind="all"]').click();
  };
  document.addEventListener('keydown',e=>{
    if (e.key==='/' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.matches('input,textarea,select')){
      e.preventDefault(); $('look').focus();
    }
  });
  async function actualizar() {
    if (leyendo) return;
    leyendo=true; $('refresh').disabled=true;
    try {
      const nuevo=await QHLNVivo.cargar();
      if (!nuevo || !fechaOK(nuevo.fecha)) throw Error('Sin datos actuales');
      incorporar(nuevo); remoto=nuevo; fallo=Boolean(nuevo.offline);
    } catch { fallo=true; }
    finally { leyendo=false; $('refresh').disabled=false; pintar(); }
  }
  $('coverage').textContent = sorteos.length+' sorteos';
  $('refresh').onclick=()=>{elegido=false;manual=false;actualizar();};
  $('refresh').hidden=local;
  pintar();
  if (local) return;
  fetch('recientes.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(rec=>{
    for(const [f,d] of Object.entries(rec)) aceptar(f,d);
    if(remoto) incorporar(remoto);
    pintar();
  }).catch(()=>{});
  actualizar();
  setInterval(()=>{if (!document.hidden) actualizar()},120000);
  window.addEventListener('online',actualizar);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
