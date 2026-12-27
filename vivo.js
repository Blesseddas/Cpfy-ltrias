// Resultados del día casi al instante, para la portada, la herramienta y el dashboard.
// Junta dos cosas: hoy.json (lo escribe el robot de GitHub con EnLotería; GitHub lo corre pocas veces al día) y los datos
// abiertos de loteriadela1.com (licencia CC BY 4.0), que el navegador lee directo y traen cada sorteo pocos minutos después.
// Si las dos traen un sorteo, manda hoy.json. Lo que solo trae loteriadela1 sale en "pre" (preliminar): esa fuente
// dio datos equivocados 9 días de agosto y septiembre de 2026. Si hoy contradice a hoy.json en 2 sorteos o más, no se usa.
var QHLNVivo = (function () {
  var MAPA = { // loteria.key|sesion -> quiniela; las mismas reglas que recolectar_loteriadela1.py
    "la-primera|dia": "La Primera Día", "la-primera|noche": "La Primera Noche",
    "la-suerte|dia": "La Suerte Día", "la-suerte|noche": "La Suerte Tarde",
    "loteka|dia": "Loteka Día", "loteka|noche": "Loteka Noche",
    "nacional|noche": "Nacional Noche", "real|dia": "Real Día"
  };
  var AMER = { "Florida Día|dia": "Americanas Florida Tarde", "Florida Noche|noche": "Americanas Florida Noche",
    "New York Tarde|dia": "Americanas New York Tarde", "New York Noche|noche": "Americanas New York Noche" };
  var rd = function (o) { return new Intl.DateTimeFormat("en-CA", Object.assign({ timeZone: "America/Santo_Domingo" }, o)).format(new Date()) };
  var hoyRD = function () { return rd({ year: "numeric", month: "2-digit", day: "2-digit" }) };
  var horaRD = function () { return rd({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) };
  var ayerDe = function (f) { var t = new Date(f + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10) };
  function quiniela(s, domingo) {
    var k = s.loteria && s.loteria.key, j = (s.juego && s.juego.nombre) || "", ses = s.sesion;
    if (k === "anguila") { var m = /^Quiniela (\d{1,2}):00 (AM|PM)$/.exec(j); return m ? "Anguila " + (+m[1]) + " " + m[2] + (+m[1] === 10 && m[2] === "AM" ? " Mañanero" : "") : null }
    if (k === "americanas") return AMER[j + "|" + ses] || null;
    if (k === "nacional" && /^Gana M/.test(j)) return ses === "dia" ? "Nacional Gana Más" : null;
    if (j !== "Quiniela") return null;
    // Leidsa: el domingo vale el sorteo de las 3:55 pm ("dia"); los demás días, el de la noche
    if (k === "leidsa") return (domingo ? ses === "dia" : ses === "noche") ? "Leidsa Quiniela" : null;
    return MAPA[k + "|" + ses] || null;
  }
  // Pide JSON con tiempo máximo, para que una fuente lenta no detenga a la otra; si falla, null
  function traer(u) {
    var ac = typeof AbortController === "function" ? new AbortController() : null, to = setTimeout(function () { if (ac) ac.abort() }, 8000);
    return fetch(u, { cache: "no-store", signal: ac ? ac.signal : undefined }).then(function (r) { if (!r.ok) return null;
      return r.json().then(function(j){
        if (j && r.headers && r.headers.get("X-QHLN-Offline")==="1") j.offline = true;
        return j;
      }) })
      .catch(function () { return null }).then(function (j) { clearTimeout(to); return j });
  }
  // {fecha: {quiniela: [1ra, 2da, 3ra]}} desde el día pedido
  function deLaUno(desde) {
    return traer("https://loteriadela1.com/datos/sorteos.json?desde=" + desde + "&t=" + Date.now()).then(function (j) {
      var o = {};
      (j && Array.isArray(j.sorteos) ? j.sorteos : []).forEach(function (s) {
        if (!s || !Array.isArray(s.numeros)) return;
        var f = String(s.fecha || ""); if (!fechaValida(f)) return;
        var q = quiniela(s, new Date(f + "T12:00:00Z").getUTCDay() === 0), x = (s.numeros || []).slice(0, 3);
        if (q && QHLNHoras.SCH.some(function (row) { return row[0] === q }) && x.length === 3 && x.every(function (v) { return typeof v === "string" && /^\d{2}$/.test(v) })) (o[f] = o[f] || {})[q] = x;
      });
      return o;
    });
  }
  // Une las dos fuentes para un día. Devuelve null si ninguna tiene nada de ese día
  function fechaValida(f) {
    if (typeof f !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f) || f > hoyRD()) return false;
    var t = Date.parse(f + "T12:00:00Z");
    return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === f;
  }
  function validar(H) {
    if (!H || !fechaValida(H.fecha) || !H.r) return null;
    var r = {};
    QHLNHoras.SCH.forEach(function(s) {
      var valores = H.r[s[0]];
      if (Array.isArray(valores) && valores.length === 3 &&
          valores.every(function(x){ return typeof x === "string" && /^\d{2}$/.test(x); })) r[s[0]] = valores;
    });
    return Object.keys(r).length ? Object.assign({},H,{r:r}) : null;
  }
  function unir(H, L, f, hora) {
    var base = H && H.fecha === f && H.r ? H.r : {}, l = L[f] || {}, r = {}, pre = [], malas = 0;
    Object.keys(l).forEach(function (k) { if (base[k] && base[k].join() !== l[k].join()) malas++ });
    if (malas < 2) Object.keys(l).forEach(function (k) { if (!base[k]) { r[k] = l[k]; pre.push(k) } });
    var conf = Object.keys(base); conf.forEach(function (k) { r[k] = base[k] });
    if (!Object.keys(r).length) return null;
    var fr = (H && H.fuente) || "EnLotería";
    return { offline: !!(H && H.offline && H.fecha === f && !pre.length), fecha: f, actualizado: pre.length ? hora : H.actualizado, fuente: !pre.length ? fr : conf.length ? fr + " y loteriadela1.com" : "loteriadela1.com", r: r, pre: pre };
  }
  // Devuelve {fecha, actualizado, fuente, r: {sorteo: [1ra, 2da, 3ra]}, pre: [sorteos sin confirmar]}: hoy si ya salió algo;
  // si no, ayer completo. null si no se pudo leer nada
  function cargar() {
    if (typeof location !== "undefined" && location.protocol === "file:" && window.QHLNCorte) {
      const fechas=Object.keys(window.QHLNCorte).filter(fechaValida).sort();
      const fecha=fechas[fechas.length-1];
      return Promise.resolve(validar({fecha:fecha, r:window.QHLNCorte[fecha],pre:[],offline:true,fuente:"Copia local"}));
    }
    var f = hoyRD(), a = ayerDe(f);
    return Promise.all([traer("hoy.json?t=" + Date.now()), deLaUno(a)]).then(function (x) {
      x[0] = validar(x[0]);
      return unir(x[0], x[1], f, horaRD()) || unir(x[0], x[1], a, horaRD()) || (x[0] && x[0].r ? Object.assign({ pre: [] }, x[0]) : null);
    });
  }
  // Una sola petición para la pantalla, el asistente y la campana.
  function conAviso() {
    return cargar().then(function(j) {
      if (typeof window !== "undefined" && typeof window.CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("qhln:resultados", {detail:j}));
      }
      return j;
    });
  }
  return { cargar: conAviso, hoy: hoyRD, unir: unir };
})();
