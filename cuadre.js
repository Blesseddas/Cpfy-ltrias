// Un único cálculo para la tabla, el resumen y el documento de la lista.
(function (root) {
  "use strict";
  const valido = n => Number.isFinite(n) && n > 0 && Number.isSafeInteger(Math.round(n * 100));
  const dinero = x => Math.round(x * 100) / 100;
  function calcular({fecha,numeros,entradas,inicial,tope=0}) {
    const n = numeros.length;
    const dia = {fecha,numeros:numeros.slice(),filas:[],planificado:0,liquidado:0,pendiente:0,
      premios:0,balance:0,sinMonto:0,confirmadas:0,pendientes:0,excluidas:0,jugadas:0};
    let base = inicial, causa = "";
    for (const e of entradas) {
      const factor = Number.isInteger(e.factor) && e.factor>=1 && e.factor<=99 ? e.factor : 1;
      const manual = valido(e.real);
      const monto = manual ? dinero(e.real) : valido(base) ? dinero(base * factor) : null;
      const costo = monto ? dinero(monto * n) : null;
      const num = e.resultado.map(x=> typeof x==="string" && /^[0-9]{2}$/.test(x) ? x : "");
      const completa = !e.pre && num.length===3 && num.every(Boolean);
      const aciertos = num.map(x=>Number(Boolean(x) && numeros.includes(x)));
      const f = {nombre:e.nombre,resultado:num,estado:"",factor,manual,base,monto:null,costo:null,premio:null,neto:null,
        aciertos,pre:!!e.pre,jugada:e.jugada,origen:causa};
      if (!e.jugada) f.estado="No jugada";
      else {
        dia.jugadas++;
        const pago = completa && monto ? dinero(monto * aciertos.reduce((s,h,i)=>s+h*e.pagos[i],0)) : 0;
        const fuera = !valido(costo) || !valido(dia.planificado+costo) ||
          !Number.isSafeInteger(Math.round((dia.premios+pago)*100));
        if (fuera) {
          f.estado = !monto ? "Falta monto" : "Revisar monto";
          dia.sinMonto++;
          // Un primer premio confirmado restablece la base aunque se ignore el importe de esa fila.
          if (completa && aciertos[0] && !monto) { base=inicial; causa=""; }
          else { base=null; causa=causa || e.nombre; }
        } else if (tope>0 && dinero(dia.planificado+costo)>tope) {
          f.estado="Supera el tope";
          dia.excluidas++;
          f.propuesto=monto;
        } else {
          f.monto=monto; f.costo=costo;
          dia.planificado=dinero(dia.planificado+costo);
          if (completa) {
            f.premio=pago; f.neto=dinero(pago-costo); f.estado=pago>0?"Con premio":"Sin premio";
            dia.liquidado=dinero(dia.liquidado+costo);
            dia.premios=dinero(dia.premios+pago);
            dia.confirmadas++;
            base=aciertos[0]?inicial:monto; causa="";
          } else {
            f.estado=e.pre?"Preliminar":"Sin resultado";
            dia.pendientes++;
            base=null; causa=e.nombre;
          }
        }
      }
      dia.pendiente=dinero(dia.planificado-dia.liquidado);
      dia.balance=dinero(dia.premios-dia.liquidado);
      Object.assign(f,{gastoAc:dia.planificado,liquidadoAc:dia.liquidado,premioAc:dia.premios,netoAc:dia.balance});
      dia.filas.push(f);
    }
    dia.parcial=!!(dia.pendientes||dia.sinMonto||dia.excluidas);
    dia.siguiente=base;
    return dia;
  }
  if(typeof module!=="undefined" && module.exports) module.exports={calcular};
  else root.QHLNCuadre={calcular};
})(globalThis);
