// Avisos en el teléfono (notificaciones push) para el dashboard y las herramientas.
// Dirección del servicio de avisos (el Cloudflare Worker de avisos-worker/worker.js), sin "/" al final.
// Vacía hasta que el dueño lo cree: mientras tanto, la tarjeta del dashboard dice que los avisos llegan pronto y no muestra botones.
const QHLN_AVISOS_URL = "";
// Al servidor solo van la suscripción del navegador y las preferencias. Las jugadas y los montos se copian solo a
// IndexedDB, en este mismo teléfono, para que sw.js arme el texto de cada aviso.
var QHLNAvisos = (function () {
  const K = "qhln:avisos";
  // Los 29 sorteos: nombre, hora del sorteo y hora del domingo si cambia (las mismas de SCH en dashboard.html)
  const SCH = [["Anguila 8 AM", "08:00", ""], ["Anguila 9 AM", "09:00", ""], ["Anguila 10 AM Mañanero", "10:00", ""], ["Anguila 11 AM", "11:00", ""], ["La Primera Día", "12:00", ""], ["Anguila 12 PM", "12:00", ""], ["La Suerte Día", "12:30", ""], ["Real Día", "12:55", ""], ["Anguila 1 PM", "13:00", ""], ["Loteka Día", "13:30", ""], ["Anguila 2 PM", "14:00", ""], ["Nacional Gana Más", "14:30", ""], ["Americanas Florida Tarde", "14:30", ""], ["Anguila 3 PM", "15:00", ""], ["Americanas New York Tarde", "15:30", ""], ["Anguila 4 PM", "16:00", ""], ["Anguila 5 PM", "17:00", ""], ["La Suerte Tarde", "18:00", ""], ["Anguila 6 PM", "18:00", ""], ["La Primera Noche", "19:00", ""], ["Anguila 7 PM", "19:00", ""], ["Loteka Noche", "19:55", ""], ["Anguila 8 PM", "20:00", ""], ["Nacional Noche", "21:00", "17:55"], ["Leidsa Quiniela", "20:55", "15:55"], ["Anguila 9 PM", "21:00", ""], ["Anguila 10 PM", "22:00", ""], ["Americanas Florida Noche", "22:30", ""], ["Americanas New York Noche", "23:30", ""]];
  const ORD = SCH.map(r => r[0]);
  const M = {
    pronto: "Pronto podrás recibir avisos en este teléfono, aunque QHLN esté cerrada: los resultados al salir cada quiniela, si acertaste con tus jugadas, un recordatorio antes del cierre de los sorteos que elijas y tu lista del día. Todavía no están disponibles.",
    ios: "En iPhone primero instala QHLN: botón Compartir &gt; Agregar a pantalla de inicio, y abre la app desde ese ícono (iOS 16.4 o más nuevo).",
    nosop: "Este navegador no puede recibir avisos. Prueba con Chrome, Edge, Firefox o Samsung Internet actualizados.",
    bloq: "Este navegador tiene bloqueados los avisos de QHLN. Para activarlos, permite las notificaciones de esta página en los ajustes del navegador y vuelve a intentarlo.",
    noperm: "No diste permiso para los avisos. Si cambias de idea, toca otra vez el botón.",
    red: "No se pudo conectar con el servicio de avisos. Revisa tu conexión e inténtalo de nuevo.",
    sub: "Este navegador no pudo crear la suscripción de avisos. Inténtalo más tarde o prueba con otro navegador.",
    ok: "Listo: los avisos quedaron activados en este teléfono. Si cambias algo arriba, se guarda solo.",
    off: "Avisos desactivados. Ya no te llegarán avisos en este teléfono.",
    prueba: "Te mandamos un aviso de prueba. Si no lo ves, revisa que el teléfono permita las notificaciones de este navegador.",
    pruebaErr: "No se pudo mostrar el aviso de prueba en este navegador."
  };
  const $ = i => document.getElementById(i);
  const url = () => String(QHLN_AVISOS_URL || "").trim().replace(/\/+$/, "");
  const jl = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const okH = h => /^([01]\d|2[0-3]):[0-5]\d$/.test(h || "");
  // Fecha de República Dominicana (UTC-4 fijo), k días atrás
  const hoyRD = k => new Date(Date.now() - 4 * 36e5 - (k || 0) * 864e5).toISOString().slice(0, 10);
  const swOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  // Quinielas que jugó en los últimos 30 días (según su registro de jugadas): las marcadas por defecto en "Antes del cierre"
  // (o: el registro "qhln:v1" ya leído, para no leerlo varias veces)
  function jugadas30(o) {
    const led = (o || jl("qhln:v1") || {}).led || {}, d0 = hoyRD(29), d1 = hoyRD(), s = {};
    Object.keys(led).forEach(d => { if (d < d0 || d > d1) return; const q = (led[d] || {}).q || {}; Object.keys(q).forEach(k => { s[(q[k] && q[k].q) || k.split("|")[0]] = 1; }); });
    return ORD.filter(q => s[q]);
  }
  // Preferencias guardadas en "qhln:avisos" o las de fábrica
  function prefs(o) {
    const g = jl(K) || {}, c = g.cierre || {}, l = g.lista || {}, m = Math.round(+c.minutos);
    return {
      resultados: g.resultados === undefined ? true : !!g.resultados,
      jugadas: g.jugadas === undefined ? true : !!g.jugadas,
      cierre: { activo: !!c.activo, minutos: m >= 1 && m <= 120 ? m : 15, quinielas: Array.isArray(c.quinielas) ? ORD.filter(q => c.quinielas.includes(q)) : jugadas30(o) },
      lista: { activo: !!l.activo, hora: okH(l.hora) ? l.hora : "11:00" },
      enviado: typeof g.enviado === "string" ? g.enviado : ""
    };
  }
  function guardar(p) { try { localStorage.setItem(K, JSON.stringify(p)); } catch (e) {} }
  // Firma de las últimas preferencias que aceptó el servidor ("" si no hay)
  const enviado = () => { const g = jl(K) || {}; return typeof g.enviado === "string" ? g.enviado : ""; };
  function marcarEnviado(f) { const g = jl(K) || {}; g.enviado = f; guardar(g); }
  // Horario de cada quiniela con los ajustes del dashboard (o.hor). Igual que su cuenta regresiva: el ajuste vale todos los días
  function horas(o) {
    const hor = (o || jl("qhln:v1") || {}).hor || {}, h = {}, d = {};
    SCH.forEach(r => { const u = okH(hor[r[0]]) ? hor[r[0]] : ""; h[r[0]] = u || r[1]; d[r[0]] = u || r[2] || r[1]; });
    return { h, d };
  }
  // Lo único que va al servidor: qué avisos pidió y, para "Antes del cierre", sus quinielas, minutos y horas
  function envio(p, hr) {
    const de = m => { const o = {}; p.cierre.quinielas.forEach(q => { o[q] = m[q]; }); return o; };
    return { resultados: p.resultados, jugadas: p.jugadas, cierre: { activo: p.cierre.activo, minutos: p.cierre.minutos, quinielas: p.cierre.quinielas.slice(), horas: de(hr.h), horasDom: de(hr.d) }, lista: { activo: p.lista.activo, hora: p.lista.hora } };
  }
  // La copia para sw.js: preferencias, jugadas de hoy y ayer, la lista elegida en Herramientas > Lista y los horarios
  function estado() {
    const o = jl("qhln:v1") || {}, c = jl("capafy:v2") || {}, led = {}, hr = horas(o), n = Math.round(+c.n);
    [hoyRD(), hoyRD(1)].forEach(d => { if (o.led && o.led[d]) led[d] = o.led[d]; });
    return { prefs: envio(prefs(o), hr), led, lista: { l: typeof c.l === "string" && c.l ? c.l : "um", n: c.n === undefined ? 25 : n >= 1 ? Math.min(100, n) : 1 }, horas: hr.h, horasDom: hr.d, url: url() };
  }

  // IndexedDB "qhln-avisos" (la misma base que lee sw.js)
  function idb(st, fn) {
    return new Promise((ok, no) => {
      const q = indexedDB.open("qhln-avisos", 1);
      q.onupgradeneeded = () => { const b = q.result; ["datos", "vistos"].forEach(s => { if (!b.objectStoreNames.contains(s)) b.createObjectStore(s); }); };
      q.onerror = () => no(q.error);
      q.onsuccess = () => { const b = q.result, t = b.transaction(st, "readwrite"); fn(t.objectStore(st)); t.oncomplete = () => { b.close(); ok(); }; t.onerror = t.onabort = () => { b.close(); no(t.error); }; };
    });
  }
  function traer(u) {
    const ac = window.AbortController ? new AbortController() : null, t = setTimeout(() => ac && ac.abort(), 10000);
    return fetch(u, { cache: "no-store", signal: ac ? ac.signal : undefined }).then(r => { clearTimeout(t); if (!r.ok) throw new Error("http " + r.status); return r.json(); }, e => { clearTimeout(t); throw e; });
  }
  function post(p, b) { return fetch(url() + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(r => { if (!r.ok) throw new Error("http " + r.status); return r.json().catch(() => ({})); }); }
  const limpia = s => { const j = s.toJSON(); return { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } }; };
  const firma = P => { const s = JSON.stringify(P); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36) + "." + s.length; };
  function suscripcion() { return swOk() ? navigator.serviceWorker.getRegistration().then(r => r && r.pushManager ? r.pushManager.getSubscription() : null).catch(() => null) : Promise.resolve(null); }
  // Cada página registra sw.js al cargar; si todavía no está, se registra aquí
  function reg() {
    return navigator.serviceWorker.getRegistration().then(r => r || navigator.serviceWorker.register("sw.js"))
      .then(() => Promise.race([navigator.serviceWorker.ready, new Promise((ok, no) => setTimeout(() => no(new Error("sw")), 15000))]));
  }
  function permiso() {
    if (Notification.permission !== "default") return Promise.resolve(Notification.permission);
    return new Promise(ok => { const p = Notification.requestPermission(ok); if (p && p.then) p.then(ok); });
  }
  // Clave pública VAPID (base64url, punto P-256 sin comprimir de 65 bytes)
  function llave(c) {
    if (!/^[A-Za-z0-9_-]{86,88}$/.test(c || "")) return null;
    try { const s = atob(c.replace(/-/g, "+").replace(/_/g, "/")), k = Uint8Array.from(s, x => x.charCodeAt(0)); return k.length === 65 && k[0] === 4 ? k : null; } catch (e) { return null; }
  }
  const misma = (s, k) => { const a = s.options && s.options.applicationServerKey; if (!a) return true; const b = new Uint8Array(a); return b.length === k.length && b.every((x, i) => x === k[i]); };

  // Copia para sw.js en IndexedDB. Se llama al cargar, después de cada guardado y cuando otra pestaña cambia los datos.
  // Varias llamadas seguidas se juntan en una sola escritura. Si cambiaron las preferencias o las horas, las reenvía al servidor.
  let PE = null, TE = 0;
  function espejo() {
    if (!url() || !window.indexedDB) return Promise.resolve(null);
    if (PE) return PE;
    return PE = new Promise(ok => setTimeout(ok, 0)).then(() => {
      PE = null; const E = estado();
      return idb("datos", s => s.put(E, "estado")).then(() => { reenviar(E.prefs); return E; });
    }).catch(() => null);
  }
  function reenviar(P) {
    if (firma(P) === enviado()) return;
    clearTimeout(TE);
    TE = setTimeout(() => {
      const f = firma(P); if (f === enviado()) return;
      suscripcion().then(s => s && post("/suscribir", { sub: limpia(s), prefs: P }).then(() => marcarEnviado(f))).catch(() => {});
    }, 2000);
  }
  // Al activar, los resultados que ya salieron hoy no se avisan (para no recibir de golpe una tanda de avisos viejos)
  function marcarHoy() {
    const d = hoyRD(), v = window.QHLNVivo ? QHLNVivo.cargar().catch(() => null) : null;
    return Promise.all([traer(url() + "/hoy").catch(() => null), v]).then(a => {
      const qs = {}; a.forEach(j => { if (j && j.fecha === d && j.r) Object.keys(j.r).forEach(q => { if (ORD.includes(q)) qs[q] = 1; }); });
      return Object.keys(qs).length ? idb("vistos", s => Object.keys(qs).forEach(q => s.put(d, "r|" + d + "|" + q))) : null;
    }).catch(() => {});
  }

  // ===== Tarjeta "Avisos en tu teléfono" del dashboard =====
  const msg = t => { const m = $("avMsg"); if (m) m.textContent = t; };
  const caja = (id, t, s) => `<div class="avo"><input type="checkbox" id="${id}"><label for="${id}"><b>${t}</b><span>${s}</span></label></div>`;
  function tarjeta() {
    const el = $("av"); if (!el) return;
    if (!url()) { el.innerHTML = `<p class="note avp">${M.pronto}</p>`; return; }
    const intro = `<p class="note avp">Te avisamos en este teléfono aunque QHLN esté cerrada: resultados, tus jugadas, el cierre de los sorteos y tu lista del día. Tus jugadas y montos no salen del teléfono. <a href="privacidad.html#avisos">Qué se guarda y cómo quitarlo</a>.</p>`;
    if (ios() && (!("PushManager" in window) || !navigator.standalone)) { el.innerHTML = intro + `<p class="note"><b>${M.ios}</b></p>`; return; }
    if (!swOk()) { el.innerHTML = intro + `<p class="note"><b>${M.nosop}</b></p>`; return; }
    el.innerHTML = intro + `<p class="avs" id="avE" role="status"></p>
<fieldset class="avf"><legend class="sr">Qué quieres que te avise</legend>
${caja("avR", "Resultados al salir", "Los tres números de cada quiniela cuando salen.")}
${caja("avJ", "Mis jugadas", "Si acertaste o no con lo que registraste hoy en las herramientas. Si marcas solo esta, te avisamos solo de las quinielas que jugaste.")}
${caja("avC", "Antes del cierre", "Un recordatorio antes del sorteo de las quinielas que marques.")}
<fieldset class="avx" id="avCx"><legend class="sr">Opciones de «Antes del cierre»</legend><div class="avn"><label for="avM">Minutos antes del sorteo</label><input id="avM" type="number" min="1" max="120" step="1" inputmode="numeric"></div>
<fieldset class="avq"><legend>Quinielas</legend><div class="avg">${ORD.map(q => `<label><input type="checkbox" name="avq" value="${q}">${q}</label>`).join("")}</div></fieldset></fieldset>
${caja("avL", "Lista del día", "Los números de la lista que elegiste en Herramientas &gt; Lista.")}
<fieldset class="avx" id="avLx"><legend class="sr">Opciones de «Lista del día»</legend><div class="avn"><label for="avH">Hora del aviso</label><input id="avH" type="time"></div></fieldset>
</fieldset>
<div class="tools"><button class="btn" id="avOn" type="button">Activar avisos</button><button class="btn ghost" id="avOff" type="button" hidden>Desactivar avisos</button><button class="btn ghost" id="avT" type="button">Probar aviso</button></div>
<p class="note" id="avMsg" role="status"></p>
<p class="note" style="color:var(--mu)">Los resultados salen de fuentes públicas y pueden tardar o traer errores: confírmalos en tu banca. Cada número tiene 1 % por posición en cada sorteo, salga o no en el aviso. Solo para mayores de 18 años.</p>`;
    pintar(); ui();
    el.addEventListener("change", cambio);
    $("avOn").addEventListener("click", activar); $("avOff").addEventListener("click", desactivar); $("avT").addEventListener("click", probar);
  }
  const qbox = () => [].slice.call(document.querySelectorAll('#av input[name="avq"]'));
  function pintar() {
    if (!$("avR")) return;
    const p = prefs(), a = document.activeElement;
    $("avR").checked = p.resultados; $("avJ").checked = p.jugadas; $("avC").checked = p.cierre.activo; $("avL").checked = p.lista.activo;
    if (a !== $("avM")) $("avM").value = p.cierre.minutos;
    if (a !== $("avH")) $("avH").value = p.lista.hora;
    qbox().forEach(b => { b.checked = p.cierre.quinielas.includes(b.value); });
    $("avCx").disabled = !p.cierre.activo; $("avLx").disabled = !p.lista.activo;
  }
  function cambio() {
    const p = prefs(), m = Math.round(+$("avM").value), malo = !(m >= 1 && m <= 120);
    p.resultados = $("avR").checked; p.jugadas = $("avJ").checked;
    p.cierre = { activo: $("avC").checked, minutos: malo ? p.cierre.minutos : m, quinielas: qbox().filter(b => b.checked).map(b => b.value) };
    p.lista = { activo: $("avL").checked, hora: okH($("avH").value) ? $("avH").value : p.lista.hora };
    guardar(p); $("avM").value = p.cierre.minutos; $("avH").value = p.lista.hora; pintar(); espejo();
    suscripcion().then(s => msg((malo ? "Los minutos van de 1 a 120; se quedan en " + p.cierre.minutos + ". " : "") + (s ? "Cambio guardado. Tus avisos se actualizan en unos segundos." : "Cambio guardado. Para recibir avisos, toca «Activar avisos».")));
  }
  // Estado de este teléfono: con suscripción y permiso, los avisos están activados.
  // foco: el botón que se tocó tenía el foco; se pasa al botón que queda visible (Activar o Desactivar)
  function ui(foco) {
    return suscripcion().then(s => {
      if (!$("avE")) return;
      const on = !!s && Notification.permission === "granted", f = document.activeElement;
      $("avOn").hidden = on; $("avOff").hidden = !on;
      $("avE").className = "avs" + (on ? " on" : "");
      $("avE").textContent = on ? "Avisos activados en este teléfono." : Notification.permission === "denied" ? "Avisos bloqueados en este navegador." : "Avisos desactivados en este teléfono.";
      if (foco || (f && f.hidden)) (on ? $("avOff") : $("avOn")).focus();
    });
  }
  function activar() {
    const b = $("avOn"), foco = document.activeElement === b; b.disabled = true; msg("Activando…");
    permiso().then(p => {
      if (p !== "granted") throw { m: p === "denied" ? M.bloq : M.noperm };
      return Promise.all([reg(), traer(url() + "/clave").catch(() => { throw { m: M.red }; })]);
    }).then(([r, j]) => {
      const k = llave(j && j.clave); if (!k) throw { m: M.red };
      return r.pushManager.getSubscription().then(s => s && !misma(s, k) ? s.unsubscribe().then(() => null) : s)
        .then(s => s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k })).catch(() => { throw { m: M.sub }; });
    }).then(s => {
      guardar(prefs()); // deja fijas las preferencias que se ven en pantalla
      return espejo().then(E => { const P = (E || estado()).prefs; return post("/suscribir", { sub: limpia(s), prefs: P }).catch(() => { throw { m: M.red }; }).then(() => { marcarEnviado(firma(P)); return marcarHoy(); }); });
    }).then(() => msg(M.ok), e => msg((e && e.m) || M.red)).then(() => { b.disabled = false; return ui(foco); });
  }
  function desactivar() {
    const b = $("avOff"), foco = document.activeElement === b; b.disabled = true; msg("Desactivando…");
    suscripcion().then(s => s && post("/baja", { endpoint: s.endpoint }).catch(() => {}).then(() => s.unsubscribe()))
      .then(() => { marcarEnviado(""); msg(M.off); }, () => msg(M.red)).then(() => { b.disabled = false; return ui(foco); });
  }
  function probar() {
    permiso().then(p => { if (p !== "granted") throw { m: p === "denied" ? M.bloq : M.noperm }; return reg(); })
      .then(r => r.showNotification("QHLN: aviso de prueba", { body: "Así te van a llegar los avisos en este teléfono. +18", tag: "prueba", icon: "icono-192.png", lang: "es-DO", data: { url: "dashboard.html" } }))
      .then(() => msg(M.prueba), e => msg((e && e.m) || M.pruebaErr));
  }

  function init() {
    tarjeta(); espejo();
    addEventListener("storage", e => { if (e.key && !/^(qhln:v1|capafy:v2|qhln:avisos)$/.test(e.key)) return; espejo(); pintar(); if ($("avE")) ui(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  return { espejo, prefs, estado, activar, desactivar, probar };
})();
