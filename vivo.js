// Resultados de hoy para la portada, la herramienta y el dashboard.
// Lee hoy.json: lo escribe el robot de GitHub cada 30 minutos con los resultados de EnLotería de los 29 sorteos
// de QHLN (10 dominicanas, 15 de Anguila y 4 de Americanas).
var QHLNVivo = (function () {
  var rd = function (o) { return new Intl.DateTimeFormat("en-CA", Object.assign({ timeZone: "America/Santo_Domingo" }, o)).format(new Date()) };
  var hoyRD = function () { return rd({ year: "numeric", month: "2-digit", day: "2-digit" }) };
  function delRobot() {
    return fetch("hoy.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null }).catch(function () { return null });
  }
  // Devuelve lo mismo que hoy.json: {fecha, actualizado, fuente, r: {sorteo: [1ra, 2da, 3ra]}}, o null si no hay nada
  function cargar() {
    return delRobot().then(function (H) { return H && H.r ? H : null });
  }
  return { cargar: cargar, hoy: hoyRD };
})();
