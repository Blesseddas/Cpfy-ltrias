// Reloj del panel. La venta y el sorteo son dos instantes distintos.
(function (w) {
  "use strict";
  function crear({ $, load, rdNow, hm, pad2, clock, fh, dur, SCH, qn, render, hrsUI }) {
    const root = $("cd"), limit = 6;
    let mode = "proximos", expanded = false, date = "", modal = "", lastFocus, previous = "";
    const filters = [["proximos","Próximos"],["todos","Todos"],["pasados","Ya sorteados"]];
    const entries = new Map();
    const pair = unit => '<span class="hr-pair"><span><i>0</i><i>0</i></span><small>'+unit+'</small></span>';
    const sep = '<span class="hr-sep">:</span>';
    root.innerHTML = '<div class="hr-hero"><div class="hr-info"><span id="hr-title"></span><strong id="nxn"></strong><span id="hr-hour"></span><span id="hr-close"></span></div>'+
      '<div id="nxt" role="timer" aria-live="off">'+pair("Horas")+sep+pair("Min")+sep+pair("Seg")+'</div></div>'+
      '<div class="hr-nav"><div role="group" aria-label="Filtrar sorteos de hoy">'+filters.map(([key,name])=>'<button type="button" data-hr="'+key+'">'+name+'</button>').join("")+
      '</div><span id="hr-count" role="status"></span></div><div id="hr-list"></div>'+
      '<p id="hr-empty" hidden></p><button type="button" id="hr-more" aria-controls="hr-list" hidden></button>'+
      '<p class="hr-foot">Hora de República Dominicana. Las cuentas indican cuánto falta para el sorteo. El cierre de ventas depende de tu banca. Los horarios pueden variar en feriados.</p>';
    const digits = root.querySelectorAll("#nxt i"), tabs = root.querySelectorAll("[data-hr]");
    const list = $("hr-list"), more = $("hr-more");
    const set = (el,text) => { if(el.textContent!==text) el.textContent=text; };
    tabs.forEach(b=>b.addEventListener("click",()=>{
      mode=b.dataset.hr; expanded=false; tick();
    }));
    more.addEventListener("click",()=>{
      const before=list.childElementCount;
      expanded=!expanded; tick();
      if(expanded&&list.children[before]) list.children[before].focus();
      else if(!expanded) list.firstElementChild?.focus();
    });

    function rowsFor(o, day, seconds) {
      const offset = Math.max(0,Math.min(120, Math.round(+o.cierre||0)))*60;
      const q=(((o.led||{})[day]||{}).q)||{};
      const mine=new Set(Object.keys(q).map(k=>qn(k,q[k])));
      return SCH.map(([name])=>{
        const custom=(o.hor||{})[name];
        const hour=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(custom)?custom:w.QHLNHoras.hora(name,day);
        const at=hm(hour), left=at-seconds, closing=at-offset;
        const minutes=(closing+86400)%86400;
        const closeHour=pad2(Math.floor(minutes/3600))+":"+pad2(Math.floor(minutes%3600/60));
        const closed=offset>0&&seconds>=closing;
        const sale=!offset?"":closed?"Ventas cerradas":"Cierre "+fh(closeHour)+(closing<0?" del día anterior":"");
        return {name,hour,left,at,sale,done:left<=0,mine:mine.has(name)};
      }).sort((a,b)=>a.at-b.at);
    }
    function showNext(rows,o,n) {
      let next=rows.find(r=>!r.done), tomorrow=!next;
      if(tomorrow){
        const day=new Date(Date.parse(n.date+"T12:00:00Z")+86400000).toISOString().slice(0,10);
        next=rowsFor(o,day,n.sec-86400)[0];
      }
      if(!next)return;
      set($("hr-title"),tomorrow?"Primer sorteo de mañana":"Próximo sorteo");
      set($("nxn"),w.QHLNHoras.rotulo(next.name));
      set($("hr-hour"),(tomorrow?"Mañana":"Hoy")+" a las "+fh(next.hour)+" · RD");
      set($("hr-close"),next.sale);
      $("hr-close").hidden=!next.sale;
      const c=clock(next.left);
      $("nxt").setAttribute("aria-label","Faltan "+c.slice(0,2)+" horas, "+c.slice(3,5)+" minutos y "+c.slice(6)+" segundos");
      c.replace(/:/g,"").split("").forEach((v,i)=>set(digits[i],v));
    }
    function card(name) {
      if(entries.has(name))return entries.get(name);
      const b=document.createElement("button");
      b.type="button";b.className="hr-card";b.setAttribute("aria-haspopup","dialog");
      b.innerHTML='<span class="hr-name"></span><span class="hr-time"></span><span class="hr-counter" role="timer" aria-live="off"></span><span class="hr-status"></span>';
      set(b.children[0],w.QHLNHoras.rotulo(name));
      b.addEventListener("click",()=>{
        modal=name;lastFocus=b;tick();$("pop").hidden=false;$("px").focus();
      });
      entries.set(name,b);return b;
    }
    function updateCards(rows) {
      const selected=rows.filter(r=>mode==="todos"||(mode==="pasados"?r.done:!r.done));
      if(mode==="pasados")selected.sort((a,b)=>b.at-a.at);
      const visible=expanded?selected:selected.slice(0,limit);
      const key=JSON.stringify(visible.map(r=>r.name));
      if(previous!==key){
        const active=list.contains(document.activeElement)?document.activeElement:null;
        list.replaceChildren(...visible.map(r=>card(r.name)));
        if(active) (list.contains(active)?active:root.querySelector('[data-hr="'+mode+'"]')).focus({preventScroll:true});
        previous=key;
      }
      tabs.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.hr===mode)));
      set($("hr-count"),visible.length+" de "+selected.length);
      $("hr-empty").hidden=!!selected.length;
      if(!selected.length)set($("hr-empty"),mode==="pasados"?"Aún no ha llegado la hora del primer sorteo de hoy.":"Ya pasaron los horarios de hoy. Puedes consultar los sorteos anteriores en «Todos».");
      more.hidden=selected.length<=limit;
      more.setAttribute("aria-expanded",String(expanded));
      set(more,expanded?"Mostrar menos":"Mostrar más ("+Math.max(0,selected.length-limit)+")");
      visible.forEach(r=>{
        const b=card(r.name), status=[!r.done&&r.sale,r.mine&&"Jugada registrada"].filter(Boolean).join(" · ");
        b.classList.toggle("hr-done",r.done);
        set(b.children[1],fh(r.hour));
        set(b.children[2],r.done?"Ya sorteó":clock(r.left));
        set(b.children[3],status);b.children[3].hidden=!status;
      });
    }
    function popFill(r){
      set($("pn"),w.QHLNHoras.rotulo(r.name));set($("ph"),"Sorteo a las "+fh(r.hour)+" · RD");
      set($("pt2"),r.done?"Ya sorteó":clock(r.left));
      $("pm").parentNode.hidden=true;
      set($("ps"),[r.done?"Ya pasó la hora programada.":r.sale||"Tiempo hasta el sorteo.",r.mine?"Tienes una jugada registrada hoy.":""].filter(Boolean).join(" "));
    }
    function popClose(){
      modal="";$("pop").hidden=true;
      if(lastFocus?.isConnected)lastFocus.focus();
      else root.querySelector('[data-hr="'+mode+'"]').focus();
    }
    $("pop").addEventListener("keydown",e=>{
      if(e.key==="Tab") {e.preventDefault();$("px").focus();}
    });
    function tickPend(o,n,rows=rowsFor(o,n.date,n.sec)){
      const map=new Map(rows.map(r=>[r.name,r]));
      document.querySelectorAll(".pst[data-q]").forEach(el=>{
        const r=map.get(el.dataset.q);
        if(r)set(el,r.done?"Ya sorteó. Esperando el resultado":"Sortea en "+dur(r.left));
      });
    }
    function tick(){
      const o=load(),n=rdNow(),rows=rowsFor(o,n.date,n.sec);
      const changed=date&&date!==n.date;
      date=n.date;
      if(changed){if(modal)popClose();render?.();hrsUI?.()}
      showNext(rows,o,n);updateCards(rows);tickPend(o,n,rows);
      if(modal)popFill(rows.find(r=>r.name===modal));
    }
    return {tick,popClose,tickPend};
  }
  w.QHLNHorarios={crear};
})(window);
