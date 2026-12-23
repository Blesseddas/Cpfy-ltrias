// QHLN como app: siempre pide primero la versión nueva a internet y guarda una copia.
// Sin señal, muestra la última copia guardada. Así nunca se ven resultados viejos teniendo conexión.
const CACHE = "qhln-v5";
const BASE = ["./", "index.html", "app.html", "dashboard.html", "terminos.html", "privacidad.html", "fuentes.css", "vivo.js", "avisos.js", "fuentes/geomini-var.woff2", "fuentes/bungee-400.woff2", "fuentes/anton-400.woff2", "favicon.svg", "icono-180.png", "icono-192.png", "icono-512.png", "maquina.webp", "bolas.webp"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).catch(() => {}));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // fuentes y librerías externas: directo a internet
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});

// ===== Avisos en el teléfono =====
// El servidor (Cloudflare) manda un aviso vacío que solo despierta este código. Aquí se lee la copia que deja la página
// en IndexedDB (preferencias, jugadas de hoy y ayer, lista elegida), se piden los resultados del día y se arma el texto.
// Las jugadas y los montos nunca salen del teléfono.
try { importScripts("vivo.js"); } catch (e) {}
self.QHLNAvisosSW = (() => {
  // Los 29 sorteos: nombre, hora del sorteo y hora del domingo si cambia (las mismas de SCH en dashboard.html)
  const SCH = [["Anguila 8 AM", "08:00", ""], ["Anguila 9 AM", "09:00", ""], ["Anguila 10 AM Mañanero", "10:00", ""], ["Anguila 11 AM", "11:00", ""], ["La Primera Día", "12:00", ""], ["Anguila 12 PM", "12:00", ""], ["La Suerte Día", "12:30", ""], ["Real Día", "12:55", ""], ["Anguila 1 PM", "13:00", ""], ["Loteka Día", "13:30", ""], ["Anguila 2 PM", "14:00", ""], ["Nacional Gana Más", "14:30", ""], ["Americanas Florida Tarde", "14:30", ""], ["Anguila 3 PM", "15:00", ""], ["Americanas New York Tarde", "15:30", ""], ["Anguila 4 PM", "16:00", ""], ["Anguila 5 PM", "17:00", ""], ["La Suerte Tarde", "18:00", ""], ["Anguila 6 PM", "18:00", ""], ["La Primera Noche", "19:00", ""], ["Anguila 7 PM", "19:00", ""], ["Loteka Noche", "19:55", ""], ["Anguila 8 PM", "20:00", ""], ["Nacional Noche", "21:00", "17:55"], ["Leidsa Quiniela", "20:55", "15:55"], ["Anguila 9 PM", "21:00", ""], ["Anguila 10 PM", "22:00", ""], ["Americanas Florida Noche", "22:30", ""], ["Americanas New York Noche", "23:30", ""]];
  const ORD = SCH.map(r => r[0]), PGD = [60, 8, 4], POS = ["1ra", "2da", "3ra"];
  const NOM = { um: "Únicos mejor puntuados", u: "Solo los que aparecen una vez", r: "Los que se repiten entre quinielas", t: "Todos los distintos", ay: "Ganadores de 1ra de ayer y sus volteados", ay3: "Ganadores de 1ra, 2da y 3ra de ayer" };
  const ICONO = "icono-192.png", T = { ahora: () => Date.now(), espera: 8000 };
  // Hora de República Dominicana: UTC-4 fijo, sin horario de verano
  const rd = ms => { const t = new Date(ms - 4 * 36e5); return { d: t.toISOString().slice(0, 10), m: t.getUTCHours() * 60 + t.getUTCMinutes(), dom: t.getUTCDay() === 0 }; };
  const ayer = d => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
  const hm = h => { const a = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(h || ""); return a ? +a[1] * 60 + +a[2] : -1; };
  const ok3 = r => Array.isArray(r) && r.length >= 3 && r.slice(0, 3).every(x => /^\d{2}$/.test(x));
  const RD = n => "RD$" + Math.round(n).toLocaleString("es-DO");
  const yLista = a => a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a[a.length - 1] : a[0];
  const abs = u => new URL(u, self.registration.scope).href;

  // IndexedDB "qhln-avisos": store "datos" (clave "estado", la copia que escribe la página) y store "vistos" (avisos ya mostrados)
  function db() {
    return new Promise((ok, no) => {
      const q = indexedDB.open("qhln-avisos", 1);
      q.onupgradeneeded = () => { const b = q.result; ["datos", "vistos"].forEach(s => { if (!b.objectStoreNames.contains(s)) b.createObjectStore(s); }); };
      q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
    });
  }
  function tx(st, modo, fn) {
    return db().then(b => new Promise((ok, no) => {
      const t = b.transaction(st, modo), r = fn(t.objectStore(st));
      t.oncomplete = () => { b.close(); ok(r && r.result); };
      t.onerror = t.onabort = () => { b.close(); no(t.error); };
    }));
  }
  const leerEstado = () => tx("datos", "readonly", s => s.get("estado")).catch(() => null);
  const leerVistos = () => tx("vistos", "readonly", s => s.getAllKeys()).then(ks => new Set(ks || [])).catch(() => new Set());
  // Guarda lo mostrado y borra lo de días viejos (se conservan hoy y ayer)
  function marcar(keys, d) {
    const a = ayer(d);
    return tx("vistos", "readwrite", s => {
      keys.forEach(k => s.put(d, k));
      const q = s.getAllKeys(); q.onsuccess = () => (q.result || []).forEach(k => { const f = String(k).split("|")[1]; if (f !== d && f !== a) s.delete(k); });
    }).catch(() => {});
  }

  // Pide JSON con tiempo máximo; si falla, null
  function traer(u) {
    const ac = typeof AbortController === "function" ? new AbortController() : null, to = setTimeout(() => ac && ac.abort(), T.espera);
    return fetch(u, { cache: "no-store", signal: ac ? ac.signal : undefined }).then(r => r.ok ? r.json() : null).catch(() => null).then(j => { clearTimeout(to); return j; });
  }
  // Resultados de hoy: /hoy del servicio de avisos + QHLNVivo (hoy.json y loteriadela1). Si no coinciden, manda /hoy.
  function resultados(url, d) {
    const w = url ? traer(url.replace(/\/+$/, "") + "/hoy?t=" + T.ahora()) : Promise.resolve(null);
    const v = self.QHLNVivo ? Promise.race([self.QHLNVivo.cargar().catch(() => null), new Promise(ok => setTimeout(() => ok(null), T.espera))]) : Promise.resolve(null);
    return Promise.all([w, v]).then(([W, V]) => juntar(W, V, d));
  }
  function juntar(W, V, d) {
    const r = {}, pre = {};
    [V, W].forEach(x => { if (x && x.fecha === d && x.r) Object.keys(x.r).forEach(k => { if (ORD.includes(k) && ok3(x.r[k])) { r[k] = x.r[k].slice(0, 3); if ((x.pre || []).includes(k)) pre[k] = 1; else delete pre[k]; } }); });
    Object.defineProperty(r, "pre", { value: pre }); // sorteos que EnLotería todavía no confirma
    return r;
  }

  // Hora del sorteo de hoy de una quiniela, con los horarios que el usuario ajustó en su dashboard
  function horaDe(E, q, dom) {
    const s = SCH.find(r => r[0] === q) || ["", "", ""], c = (E.prefs && E.prefs.cierre) || {};
    const v = dom ? [(E.horasDom || {})[q], (c.horasDom || {})[q], s[2], s[1]] : [(E.horas || {})[q], (c.horas || {})[q], s[1]];
    return v.find(h => hm(h) >= 0) || "";
  }
  // Jugadas de hoy registradas para esa quiniela (una por herramienta: "Real Día", "Real Día|plan"...)
  function jugadas(led, d, q) {
    const x = (led || {})[d] || {}, m = x.q || {};
    return Object.keys(m).filter(k => { const e = m[k]; return e && (e.q || k.split("|")[0]) === q && Array.isArray(e.n) && e.n.length && +e.m > 0; }).map(k => m[k]);
  }
  // Premio con los pagos 60/8/4 por posición, igual que la herramienta (jug) y el dashboard (resolvePend)
  function premio(js, r) {
    let c = 0, p = 0; const h = [0, 0, 0];
    js.forEach(e => { c += +e.c || e.m * e.n.length; r.slice(0, 3).forEach((x, i) => { if (e.n.includes(x)) { p += e.m * PGD[i]; h[i] = 1; } }); });
    return { c, p, h };
  }
  const nota = (t, body, tag, url, extra) => ({ k: tag, t, o: Object.assign({ body, tag, icon: ICONO, lang: "es-DO", data: { url } }, extra || {}) });
  const quiereLista = (E, V, n) => !!(E && E.prefs && E.prefs.lista && E.prefs.lista.activo && !V.has("l|" + n.d) && hm(E.prefs.lista.hora) >= 0 && n.m >= hm(E.prefs.lista.hora));

  // Decide qué avisos mostrar. E: copia de la página; V: claves ya vistas; n: hora RD; R: resultados de hoy; LJ: lista.json
  function armar(E, V, n, R, LJ) {
    const out = [], P = (E && E.prefs) || {};
    if (P.resultados || P.jugadas) ORD.forEach(q => {
      const r = R && R[q], k = "r|" + n.d + "|" + q;
      if (!ok3(r) || V.has(k)) return;
      const js = P.jugadas ? jugadas(E.led, n.d, q) : [];
      if (!P.resultados && !js.length) return; // solo "Mis jugadas": avisa solo donde hay jugada
      let body;
      if (js.length) { const z = premio(js, r); body = z.p > 0 ? "Tu jugada: acierto en " + yLista(POS.filter((x, i) => z.h[i])) + ", ganas " + RD(z.p) + " (jugaste " + RD(z.c) + ")." : "Tu jugada: sin acierto (jugaste " + RD(z.c) + ")."; }
      else { const h = horaDe(E, q, n.dom); body = (h ? "Sorteo de las " + h + ". " : "") + "Confírmalo en tu banca."; }
      if (R.pre && R.pre[q]) body += " Resultado preliminar.";
      out.push(nota(q + ": " + r.slice(0, 3).join(" · "), body, k, "app.html#lista"));
    });
    const C = P.cierre || {}, min = Math.round(+C.minutos);
    if (C.activo && min >= 1 && min <= 120) ORD.filter(q => (C.quinielas || []).includes(q)).forEach(q => {
      const h = horaDe(E, q, n.dom), s = hm(h), k = "c|" + n.d + "|" + q;
      if (s < 0 || V.has(k)) return;
      const at = s - min, falta = s - n.m;
      if (n.m < at || n.m >= at + 6 || falta < 1) return; // la hora del aviso cayó en los últimos 6 minutos y el sorteo no ha pasado
      out.push(nota(q + ": sorteo a las " + h, (falta === 1 ? "Falta 1 minuto" : "Faltan " + falta + " minutos") + ". Juega solo lo que puedas perder. +18", k, "dashboard.html"));
    });
    if (quiereLista(E, V, n) && LJ && LJ.para === n.d && LJ.listas) {
      const l = E.lista && LJ.listas[E.lista.l] ? E.lista.l : "um", a = (LJ.listas[l] || []).filter(x => /^\d{2}$/.test(x));
      const c = l === "ay" ? a : a.slice(0, Math.max(1, Math.round(+(E.lista && E.lista.n)) || 25));
      if (c.length) out.push(nota("Tu lista de hoy · " + ((LJ.nombres || {})[l] || NOM[l] || "Lista"), c.join(" · "), "l|" + n.d, "app.html#lista"));
    }
    return out;
  }
  // Aviso discreto cuando no hay nada nuevo (los navegadores exigen mostrar algo en cada aviso)
  const generico = d => nota("QHLN: hay novedades.", "Toca para ver.", "g|" + d, "app.html#lista", { silent: true });

  // Un aviso a la vez, para que dos avisos seguidos no muestren lo mismo
  let cola = Promise.resolve();
  function alPush() {
    const p = cola.then(async () => {
      const n = rd(T.ahora()), [E, V] = await Promise.all([leerEstado(), leerVistos()]);
      let out = [];
      if (E && E.prefs) {
        const [R, LJ] = await Promise.all([E.prefs.resultados || E.prefs.jugadas ? resultados(E.url, n.d) : {}, quiereLista(E, V, n) ? traer(abs("lista.json?t=" + T.ahora())) : null]);
        out = armar(E, V, n, R, LJ);
      }
      if (!out.length) out.push(generico(n.d));
      await Promise.all(out.map(a => self.registration.showNotification(a.t, a.o)));
      await marcar(out.filter(a => !a.k.startsWith("g|")).map(a => a.k), n.d);
      return out;
    }).catch(() => { const g = generico(rd(T.ahora()).d); return self.registration.showNotification(g.t, g.o).then(() => [g]); });
    cola = p.catch(() => {});
    return p;
  }

  // Al tocar el aviso: enfoca la pestaña de esa página si ya está abierta; si no, la abre
  function abrir(u) {
    const url = abs(u || "app.html#lista"), sin = url.split("#")[0];
    return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
      const c = cs.find(x => x.url.split("#")[0] === sin);
      if (!c) return self.clients.openWindow(url);
      return c.focus().then(w => (c.url !== url && c.navigate ? c.navigate(url).catch(() => w) : w));
    });
  }

  // Si el navegador cambia la suscripción, se renueva con las mismas preferencias
  function renovar(viejo, nuevo) {
    return leerEstado().then(E => {
      if (!E || !E.url || !E.prefs) return;
      const url = E.url.replace(/\/+$/, ""), post = (p, b) => fetch(url + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
      const llave = () => traer(url + "/clave").then(j => { if (!j || !j.clave) throw 0; const s = atob(j.clave.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, c => c.charCodeAt(0)); });
      const s = nuevo ? Promise.resolve(nuevo) : (viejo && viejo.options && viejo.options.applicationServerKey ? Promise.resolve(viejo.options.applicationServerKey) : llave()).then(k => self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }));
      return s.then(sub => { const j = sub.toJSON(); return post("/suscribir", { sub: { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } }, prefs: E.prefs }).then(() => { if (viejo && viejo.endpoint !== j.endpoint) return post("/baja", { endpoint: viejo.endpoint }); }); });
    }).catch(() => {});
  }

  return { SCH, T, rd, hm, juntar, horaDe, jugadas, premio, armar, generico, quiereLista, resultados, alPush, abrir, renovar, leerEstado, leerVistos, marcar };
})();

self.addEventListener("push", e => e.waitUntil(self.QHLNAvisosSW.alPush()));
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.QHLNAvisosSW.abrir(e.notification.data && e.notification.data.url)); });
self.addEventListener("pushsubscriptionchange", e => e.waitUntil(self.QHLNAvisosSW.renovar(e.oldSubscription, e.newSubscription)));
