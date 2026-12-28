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
  // La escena solo mueve la presentación. Las cifras y el nombre se actualizan juntos.
  function prepararEscena() {
    const hero = document.querySelector('.hero');
    const escenario = hero.querySelector('.showcase');
    const premios = $('prizes');
    const bolas = [...premios.querySelectorAll('.orb')];
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    const puntero = matchMedia('(hover: hover) and (pointer: fine)');
    let pausada = false, enPantalla = true, cuadro = 0, inicio, animaciones = [];
    const activa = () => !pausada && !reducir.matches && enPantalla && !document.hidden;

    // Las estelas siguen las dos elipses del fondo, detrás del texto y de los premios.
    const cielo = escenario.querySelector('.constellation');
    escenario.querySelector('.feature').prepend(cielo);
    const rutas = cielo.querySelectorAll('.constellation ellipse');
    ['ambar', 'azul'].forEach((tono, i) => {
      const ruta = rutas[i];
      if (!ruta) return;
      const grupo = document.createElementNS(ruta.namespaceURI, 'g');
      grupo.setAttribute('class','estela ' + tono);
      for (const [largo, ancho, alfa] of [[88,1,.18],[49,1.1,.4],[19,1.6,.9],[3,5,.22],[1,3,1]]) {
        const trazo = ruta.cloneNode(false);
        trazo.setAttribute('pathLength', '1000');
        trazo.setAttribute('stroke-dasharray', largo + ' ' + (1000-largo));
        trazo.setAttribute('stroke-width', ancho);
        trazo.setAttribute('opacity', alfa);
        trazo.style.setProperty('--cola', largo);
        grupo.append(trazo);
      }
      ruta.parentNode.append(grupo);
    });

    const pausa = document.createElement('button');
    pausa.type = 'button';
    pausa.className = 'pausa-escena';
    escenario.append(pausa);
    function cancelar() {
      animaciones.forEach(a=>a.cancel());
      animaciones = [];
    }
    function centrar() {
      cancelAnimationFrame(cuadro);
      escenario.style.removeProperty('--mirada-x');
      escenario.style.removeProperty('--mirada-y');
    }
    function estado() {
      pausa.hidden = reducir.matches;
      pausa.title = pausada ? 'Reanudar animación' : 'Pausar animación';
      pausa.setAttribute('aria-label', pausa.title);
      hero.classList.toggle('quieta', pausada);
      hero.classList.toggle('fuera', !enPantalla || document.hidden);
      if (!activa()) { cancelar(); centrar(); }
    }
    pausa.onclick = () => { pausada = !pausada; estado(); };
    reducir.addEventListener?.('change', estado);
    document.addEventListener('visibilitychange', estado);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entrada]) => {
        enPantalla = entrada.isIntersecting;
        estado();
      }).observe(hero);
    }
    estado();

    // Una única lectura por cuadro al mover el ratón. Sin bucle de JS en reposo.
    hero.addEventListener('pointermove', e => {
      if (!activa() || !puntero.matches || e.pointerType === 'touch') return;
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        escenario.style.setProperty('--mirada-x', (e.clientX-r.left)/r.width*2-1);
        escenario.style.setProperty('--mirada-y', (e.clientY-r.top)/r.height*2-1);
      });
    }, {passive:true});
    hero.addEventListener('pointerleave', centrar);
    escenario.addEventListener('keydown', e => {
      if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      desplazar(e.key === 'ArrowLeft' ? 1 : -1);
    });
    premios.addEventListener('pointerdown', e => {
      inicio = e.isPrimary && e.pointerType === 'touch' ? e : null;
    });
    premios.addEventListener('pointercancel', () => { inicio = null; });
    premios.addEventListener('pointerup', e => {
      if (!inicio || e.pointerId !== inicio.pointerId) return;
      const dx = e.clientX-inicio.clientX, dy = e.clientY-inicio.clientY;
      inicio = null;
      if (Math.abs(dx) > 38 && Math.abs(dx) > 1.5*Math.abs(dy)) desplazar(dx < 0 ? -1 : 1);
    });

    // El disco blanco gira sobre la esfera mientras la luz superior se queda en su sitio.
    let anterior, abriendo;
    function mover(el, frames, duration, delay = 0) {
      animaciones.push(el.animate(frames, {duration, delay, fill:'backwards', easing:'linear'}));
    }
    return (clave, sentido, disponible) => {
      if (clave === anterior) return;
      const entrada = anterior === undefined;
      anterior = clave;
      // Si llega la consulta en vivo durante la entrada, actualiza la tinta sin reiniciar el giro.
      if (abriendo?.playState === 'running' && !sentido && disponible) return;
      cancelar();
      premios.classList.toggle('sin-premios', !disponible);
      if (!disponible || !activa() || !premios.animate) return;
      const lado = sentido || 1;
      const duracion = entrada ? 910 : 540;
      bolas.forEach((bola, i) => {
        const orden = lado === 1 ? i : 2-i;
        const delay = entrada ? 65 + orden*115 : orden*42;
        const salto = entrada ? 1 : .55;
        const pose = (offset, x, y, escala, opacity, easing='ease-out') => ({
          offset, opacity, easing,
          transform:'translate3d(' + x*lado*salto + '%, ' + y*salto + '%, 0) scale(' + escala + ')'
        });
        mover(bola, [
          pose(0, 40, 18, entrada ? .46 : .84, entrada ? 0 : .42, 'cubic-bezier(.2,.72,.23,1)'),
          pose(.36, 4, -10, 1.025, 1, 'cubic-bezier(.45,0,.72,.43)'),
          pose(.57, -1.6, 2, .99, 1),
          pose(.74, .6, -2, 1, 1, 'ease-in-out'),
          pose(1, 0, 0, 1, 1)
        ], duracion, delay);
        const giro = (offset, x, grados, angulo) => ({
          offset, easing:'cubic-bezier(.21,.68,.32,1)',
          transform:'translateX(' + x*lado + '%) rotateY(' + grados*lado + 'deg) rotateZ(' + angulo*lado + 'deg)'
        });
        mover(bola.querySelector('b'), [
          giro(0, entrada ? 81 : 63, entrada ? 80 : 63, entrada ? 72 : 31),
          giro(.62,-5,-4,-6), giro(.84,1,1,1.5), giro(1,0,0,0)
        ], duracion*.89, delay);
      });
      if (entrada) abriendo = animaciones.at(-1);
      mover(escenario.querySelector('.rotator>div'), [
        {opacity:.05, transform:'translateX(' + lado*14 + 'px)', easing:'ease-out'},
        {opacity:1, transform:'none'}
      ], entrada ? 490 : 315, entrada ? 420 : 0);
    };
  }
  const presentar = prepararEscena();
  function destacar(sentido = 0) {
    const lista = completar(rango);
    if (!manual || !lista.includes(destacado)) destacado = lista[0];
    const result = resultados(rango)[destacado];
    $('feature-meta').textContent = !result ? 'Sin resultados' : provisional(destacado) ? 'Resultado preliminar' :
      destacado === lista[0] ? 'Último resultado disponible' : 'Resultado del sorteo';
    $('featured').textContent = (destacado && horas.rotulo(destacado)) || 'Pendiente de resultados';
    $('featured').href = destacado ? 'app.html#quiniela=' + encodeURIComponent(destacado) : '#sorteos';
    $('stamp').textContent = fecha(rango) + (destacado ? ' · ' + hora(destacado,rango) + ' RD' : '');
    $('prizes').querySelectorAll('b').forEach((b,j)=>{
      const valor = result?.[j] || '–';
      if (b.textContent !== valor) b.textContent = valor;
    });
    presentar([rango, destacado, ...(result || [])].join('|'), sentido, !!result);
    $('older').disabled = $('newer').disabled = lista.length < 2;
  }
  function desplazar(delta) {
    const lista = completar(rango);
    if (lista.length < 2) return;
    manual = true;
    destacado = lista[(lista.indexOf(destacado)+delta+lista.length)%lista.length];
    destacar(-delta);
  }
  $('older').onclick = () => desplazar(1);
  $('newer').onclick = () => desplazar(-1);
  function crear(q) {
    const card = $('card').content.cloneNode(true), get = x => card.querySelector(x);
    const r = resultados(rango)[q], [_,id,color] = marcas.find(a=>q.startsWith(a[0])) || ['',q[0],'#263354'];
    get('.seal').textContent = id;
    get('.seal').style.setProperty('--seal',color);
    get('h3').textContent = horas.rotulo(q);
    get('.meta').textContent = hora(q,rango) + ' RD';
    if (provisional(q) || !r) {
      const info = document.createElement('i');
      info.textContent = r ? 'Preliminar' : rango===horas.hoy() ? 'Pendiente' : 'Sin datos';
      get('.meta').append(info);
    }
    const star = get('.fav');
    star.dataset.name = q;
    star.setAttribute('aria-label','Favorito · '+horas.rotulo(q));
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
    link.setAttribute('aria-label','Ver estadísticas de '+horas.rotulo(q));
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
    window.dispatchEvent(new Event('qhln:preferencias'));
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
    window.dispatchEvent(new CustomEvent('qhln:recientes',{detail:rec}));
    if(remoto) incorporar(remoto);
    pintar();
  }).catch(()=>{});
  actualizar();
  setInterval(()=>{if (!document.hidden) actualizar()},120000);
  window.addEventListener('online',actualizar);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
