// Horas de los 29 sorteos, en hora de República Dominicana. Es la ÚNICA tabla: la usan la portada, la herramienta,
// el dashboard y los avisos (avisos.js y sw.js). Si una lotería cambia de hora, se cambia solo aquí.
// Revisadas el 23/12/2026 con EnLotería, la página oficial de La Suerte y la Lotería de Florida.
// Nacional Noche sale entre 8:50 y 9:00 pm según la fuente: se usa la más temprana para no dar tiempo de más.
var QHLNHoras = (function () {
  // nombre, hora de lunes a sábado, hora del domingo si cambia. Las Americanas van en hora de Nueva York y Florida ("ET")
  var SCH = [["Anguila 8 AM", "08:00", ""], ["Anguila 9 AM", "09:00", ""], ["Anguila 10 AM Mañanero", "10:00", ""], ["Anguila 11 AM", "11:00", ""],
    ["La Primera Día", "12:00", ""], ["Anguila 12 PM", "12:00", ""], ["La Suerte Día", "12:30", ""], ["Real Día", "12:55", ""], ["Anguila 1 PM", "13:00", ""],
    ["Loteka Día", "13:30", ""], ["Anguila 2 PM", "14:00", ""], ["Nacional Gana Más", "14:30", ""], ["Americanas Florida Tarde", "13:30", "", "ET"],
    ["Anguila 3 PM", "15:00", ""], ["Americanas New York Tarde", "14:30", "", "ET"], ["Anguila 4 PM", "16:00", ""], ["Anguila 5 PM", "17:00", ""],
    ["La Suerte Tarde", "18:00", "21:00"], ["Anguila 6 PM", "18:00", ""], ["La Primera Noche", "19:00", ""], ["Anguila 7 PM", "19:00", ""],
    ["Loteka Noche", "19:55", ""], ["Anguila 8 PM", "20:00", ""], ["Nacional Noche", "20:50", "18:00"], ["Leidsa Quiniela", "20:55", "15:55"],
    ["Anguila 9 PM", "21:00", ""], ["Anguila 10 PM", "22:00", ""], ["Americanas Florida Noche", "21:45", "", "ET"], ["Americanas New York Noche", "22:30", "", "ET"]];
  var POR = {}; SCH.forEach(function (r, i) { POR[r[0]] = { r: r, i: i } });
  var p2 = function (n) { return (n < 10 ? "0" : "") + n };
  function diaSem(f) { return new Date(f + "T12:00:00Z").getUTCDay() }
  // Domingo número n del mes (1 a 12), como AAAA-MM-DD
  function domingoN(a, mes, n) { var w = new Date(Date.UTC(a, mes - 1, 1)).getUTCDay(); return a + "-" + p2(mes) + "-" + p2(1 + (7 - w) % 7 + 7 * (n - 1)) }
  // Horario de verano en Estados Unidos: del segundo domingo de marzo al primer domingo de noviembre.
  // En esos meses Nueva York y Florida tienen la misma hora que RD; el resto del año, una hora menos.
  function verano(f) { var a = +f.slice(0, 4); return f >= domingoN(a, 3, 2) && f < domingoN(a, 11, 1) }
  function hoy() { return new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 10) }
  // Hora "HH:MM" de una quiniela en una fecha (sin fecha: hoy). "" si no existe
  function hora(k, f) {
    var x = POR[k]; if (!x) return ""; f = f || hoy();
    var r = x.r, h = diaSem(f) === 0 && r[2] ? r[2] : r[1];
    return r[3] === "ET" && !verano(f) ? p2(+h.slice(0, 2) + 1) + h.slice(2) : h;
  }
  function min(k, f) { var h = hora(k, f); return h ? +h.slice(0, 2) * 60 + +h.slice(3) : 0 }
  // Las quinielas en el orden en que sortean ese día. Antes del 27/12/2026 los domingos se calcularon con el orden de
  // lunes a sábado: esos días se dejan igual para no cambiar los montos de jugadas ya registradas.
  function orden(ks, f) {
    f = f || hoy(); var g = f < "2026-12-27" ? "2026-12-26" : f;
    return ks.slice().sort(function (a, b) { return min(a, g) - min(b, g) || (POR[a] ? POR[a].i : 99) - (POR[b] ? POR[b].i : 99) });
  }
  // La clave original identifica resultados, preferencias y jugadas archivadas.
  // Acortar únicamente el nombre que se muestra en pantalla y en los informes.
  function rotulo(texto) {
    return String(texto).replace(/Anguila 10 AM Mañanero/g, "Anguila 10 AM");
  }
  return { SCH: SCH, rotulo: rotulo, hora: hora, min: min, orden: orden, verano: verano, hoy: hoy };
})();
