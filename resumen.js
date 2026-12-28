
// Vista de la lista. Los importes de cada fila se distinguen del saldo acumulado del día.
window.QHLNResumen = function(d) {
  const fmt = v => v==null ? "—" : (v<0?"−":"")+"RD$"+Math.abs(v).toLocaleString("en-US",{maximumFractionDigits:2});
  const color = n => n==null||!n?"":n<0?"baja":"sube";
  const n=d.numeros.length;
  const rotulo=window.QHLNHoras?.rotulo ?? (s=>s);
  const fila=(f,i)=>{
    const indice=i+1, nombre=rotulo(f.nombre);
    const res=f.resultado.map((x,j)=>`<label class="premio-input"><small>${j+1}.º</small><input type="text" inputmode="numeric" maxlength="2" placeholder="––" value="${x}" class="${f.aciertos[j]&&!f.pre&&f.jugada?"coincide":""}" onchange="rs('${f.nombre}',${j},this.value)" aria-label="${j+1}.º premio de ${nombre}"></label>`).join("");
    const sw=`<label class="sw"><input type="checkbox" ${f.jugada?"checked":""} onchange="pj('${f.nombre}',this.checked)" aria-label="Jugué ${nombre}"><span class="tr"><i></i></span><b>${f.jugada?"Jugué":"No jugué"}</b></label>`;
    const mo=`<div class="precio-num"><b>${fmt(f.monto??f.propuesto)}</b><select aria-label="Multiplicador de ${nombre}" onchange="mu('${f.nombre}',this.value)" ${f.manual?"disabled":""}>${Array.from({length:99},(_,j)=>`<option value="${j+1}" ${j+1===f.factor?"selected":""}>×${j+1}</option>`).join("")}</select></div>`;
    const cambio=`<details class="real-num" ${f.jugada&&!f.monto&&!f.propuesto?"open":""}><summary>${f.manual?"Monto manual":"Monto real"}</summary><label>RD$ por número<input type="number" inputmode="decimal" min="0.01" step="0.01" value="${f.manual?f.monto??f.propuesto??"":""}" placeholder="Automático" aria-label="Monto real por número de ${nombre}" onchange="importeReal('${f.nombre}',this)"></label>${f.manual?`<button type="button" onclick="importeReal('${f.nombre}',null)">Usar cálculo</button>`:""}</details>`;
    const importe=(v,total,signo=false)=>`<td><div class="importe-fila"><b class="${signo?color(v):""}">${fmt(v)}</b><small>Acum. <strong class="${signo?color(total):""}">${fmt(total)}</strong></small></div></td>`;
    const estado=f.estado==="Falta monto"&&f.origen?"Depende de "+rotulo(f.origen):f.estado;
    return `<tr data-renglon="${indice}" class="${f.jugada?"":"sin-juego"}">
      <td><div class="fila-nombre"><b>${nombre}</b><small class="${f.jugada&&f.neto==null?"espera":""}">${estado}</small>${sw}</div></td>
      <td><div class="fila-resultados">${res}</div></td>
      <td><div>${mo}${f.jugada?cambio:""}</div></td>
      ${importe(f.costo,f.gastoAc)}${importe(f.premio,f.premioAc)}${importe(f.neto,f.netoAc,true)}
    </tr>`;
  };
  const datos=d.filas.map(fila).join("");
  const notas=[];
  if(d.pendientes) notas.push(fmt(d.pendiente)+" a la espera de resultados completos en "+d.filas.filter(x=>x.monto&&x.neto==null).map(x=>rotulo(x.nombre)).join(", ")+".");
  if(d.sinMonto) notas.push(d.sinMonto+" "+(d.sinMonto===1?"fila sin importe":"filas sin importe")+". Si ya jugaste, introduce el monto real por número o completa el resultado anterior cuando esté confirmado.");
  if(d.excluidas) notas.push("Fuera del cálculo por el tope diario · "+d.excluidas+".");
  const dato=(titulo,cantidad,clase="")=>`<div><span>${titulo}</span><b class="${clase}">${fmt(cantidad)}</b></div>`;
  const nota=notas.length?`<aside class="saldo-aviso"><b>Cuadre pendiente</b> ${notas.join(" ")} <button type="button" onclick="verPendiente()">Ver primera pendiente ↓</button></aside>`:"";
  const titulo=!d.jugadas?"Sin jugadas":d.parcial?"Balance parcial":"Balance del día";
  const seleccion=d.numeros.map(x=>`<span>${x}</span>`).join("");
  return `<div class="balance-top"><div><strong>Detalle del día</strong> <small>${d.confirmadas} de ${d.jugadas} liquidadas</small></div><a href="#cuadre-dia">Ver cuadre ↓</a></div>
    ${nota}
    <table class="tabla-cuentas"><tr><th>Quiniela</th><th>Resultado</th><th>Por número</th><th>Gasto</th><th>Premio</th><th>Balance</th></tr>${datos}</table>
    <section class="cierre-dia" id="cuadre-dia">
      <div class="seleccion-dia"><div class="titulo-dia"><h3>Mi lista</h3><span>${n} número${n===1?"":"s"}</span></div>
        <div class="bolas-lista ${n>30?"larga":""}">${seleccion}</div></div>
      <div class="balance-dia"><div class="titulo-dia"><h3>Cuadre del día</h3><span>${d.fecha.split("-").reverse().join("/")}</span></div>
        <div class="gasto-dia">${dato("Gasto planificado",d.planificado)}${dato("Pendiente",d.pendiente)}</div>
        <div class="neto-dia">${dato("Premios",d.premios,"sube")}${dato("Gasto liquidado",d.liquidado)}</div>
        <div class="saldo-final"><span>${titulo}</span><b>${d.confirmadas?fmt(d.balance):"—"}</b></div>
        <p>${d.confirmadas?"Premios menos gasto liquidado.":"Sin resultados liquidados."} ${d.parcial?"El saldo puede cambiar al completar las filas pendientes.":"Todas las jugadas incluidas están contabilizadas."}</p>
      </div>
    </section>
    <details class="reglas-dia"><summary>Cómo se calcula el balance y el monto siguiente</summary>
      <p>En cada columna se ve el importe de esa quiniela y debajo el acumulado. El gasto planificado incluye los montos conocidos. El balance usa solo jugadas con los tres premios confirmados y monto conocido.</p>
      <p>Un acierto en primer premio restablece el monto inicial de la siguiente jugada antes del multiplicador. Si aún se desconoce, puedes anotar el importe real. Desmarcar «Jugué» excluye esa fila. El monto manual se usa en lugar del multiplicador de esa fila.</p>
      <p>La lista muestra un cálculo para las quinielas seleccionadas. «Actualizar registro» guarda los cambios en Mi panel. Allí pueden existir otras jugadas del mismo día.</p>
    </details>`;
};
