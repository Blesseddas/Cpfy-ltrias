// Estado de los resultados públicos. No contiene jugadas, preferencias ni importes.
(function (root, crear) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports=crear;
  else root.QHLNBandeja=crear;
})(this, function crearBandeja(horas, soporte) {
  "use strict";
  const archivo=new Map(), recientes=new Set();
  let pendientes=new Map(), listo=false;
  function incorporar(fecha, numeros, pre=[], vivo=false) {
    const altas=[];
    if (!soporte.fechaValida(fecha) || fecha>horas.hoy() || !numeros || !Array.isArray(pre)) return altas;
    for (const [q] of horas.SCH) {
      const r=numeros[q];
      if(!Array.isArray(r) || r.length!==3 || !r.every(n=>typeof n==="string" && /^\d{2}$/.test(n))) continue;
      const k=fecha+"|"+q, clave=k+"|"+r.join("-");
      const item={q,fecha,r,clave,hora:horas.hora(q,fecha),pre:pre.includes(q)};
      if (item.pre) {
        if (!archivo.has(k)) pendientes.set(k,item);
      } else {
        pendientes.delete(k);
        if (!vivo && recientes.has(k)) continue;
        if (vivo) recientes.add(k);
        if (archivo.get(k)?.clave!==clave) altas.push(item);
        archivo.set(k,item);
      }
    }
    return altas;
  }
  function cargar(datos) {
    for (const [f,d] of Object.entries(datos || {})) incorporar(f,d);
  }
  function actualizar(j) {
    pendientes.clear();
    if (!j) return [];
    const altas=incorporar(j.fecha,j.r,j.pre||[],!j.offline);
    // La primera lectura con conexión es la referencia, no genera una oleada de avisos.
    const nuevas=listo && !j.offline ? altas.filter(x=>x.fecha===horas.hoy()) : [];
    if (!j.offline && soporte.fechaValida(j.fecha) && j.fecha<=horas.hoy()) listo=true;
    return nuevas;
  }
  function filas() {
    return [...archivo.values(),...pendientes.values()].sort((a,b)=>
      b.fecha.localeCompare(a.fecha) || b.hora.localeCompare(a.hora) || a.q.localeCompare(b.q));
  }
  function ultimas() {
    const confirmadas=filas().filter(x=>!x.pre);
    const fechas=[...new Set(confirmadas.map(x=>x.fecha))].slice(0,2);
    return confirmadas.filter(x=>fechas.includes(x.fecha));
  }
  function filtrar(lista,solo,favoritos,pausa) {
    return pausa?[]:lista.filter(x=>!x.pre && (!solo || favoritos.includes(x.q)));
  }
  return {cargar,actualizar,filas,ultimas,filtrar};
});
