/* QHLN. La portada se puede leer sin cuenta. El contenido privado viene de
   un bucket de Supabase cuyo servidor valida la sesión para cada descarga. */
(() => {
  "use strict";
  const cfg=JSON.parse(document.getElementById('cuenta-config').textContent);
  const pagina=cfg.pagina, privada=!!pagina;
  const $=id=>document.getElementById('qa-'+id);
  const cuerpo=$('acceso'), entrada=$('form'), acceso=$('boton');
  const servicio=cfg.url && cfg.key && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.url);
  const lista=Boolean(servicio && window.isSecureContext && location.protocol!=='file:');
  const retorno=new URL(location.pathname,location.origin==='null'?location.href:location.origin);
  const recordar="qhln:regreso:"+location.pathname;
  const identidad="qhln:cuenta:"+(cfg.url||"local");
  const desconectar=identidad+":salida";
  const zona=privada?(pagina==="app"?"Herramientas":"Mi panel"):"QHLN";
  let cliente=null, vigente=null, marco=null, correo="", registro=false, enCurso=false;
  let version=0,vence=0, ultimo=0, verificando=false, temporizador;
  const motivo="Necesitas una cuenta con correo verificado para entrar en "+zona+".";
  const informar=(t,error=false)=>{$('estado').textContent=t;$('estado').classList.toggle('qa-error',error)};
  function mostrar(paso) {
    for (const e of cuerpo.querySelectorAll('[data-paso]')) e.hidden=e.dataset.paso!==paso;
    if(paso==='espera' || paso==='reintentar'){
      const fallo=paso==='reintentar';
      $('titulo').textContent=fallo?'No se pudo abrir '+zona:zona;
      $('desc').textContent=fallo?'Tu cuenta ya está verificada. Vuelve a intentarlo sin pedir otro correo.':'Comprobando el acceso a tu cuenta…';
      $('codigo').value='';
      informar('');
      return;
    }
    $('titulo').textContent=paso==='perfil'?'Mi cuenta':paso==='codigo'?'Revisa tu correo':registro?'Crear cuenta':'Iniciar sesión';
    $('desc').textContent=paso==='perfil'?'Sesión iniciada en este navegador.':paso==='codigo'?(registro?'Confirma tu correo para completar el registro.':'Completa la verificación para entrar.'):
      privada?motivo:'Usa tu cuenta para entrar a Herramientas y Mi panel.';
    $('con-codigo').hidden=!cfg.codigo;
    $('instrucciones').hidden=!!cfg.codigo;
    $('instrucciones').textContent='Abre el enlace del correo en este mismo navegador y en este equipo. Si no lo ves, revisa la carpeta de spam.';
    $('alternar').textContent=registro?'Ya tengo cuenta. Iniciar sesión':'Crear una cuenta';
    $('enviar').textContent=registro?'Crear cuenta con correo':'Continuar con correo';
    $('google').hidden=!cfg.google;
    $('codigo').value='';
    if(!lista) {
      $('alternar').hidden=true;
      entrada.hidden=true;
      $('google').hidden=true;
      $('separador').hidden=true;
      informar(servicio?'Para verificar tu cuenta, abre QHLN desde su dirección web.':'El registro aún no está habilitado. Mientras tanto, puedes seguir consultando los resultados sin una cuenta.');
    }
    if(!cfg.google)$('separador').hidden=true;
  }
  function ocupado(valor) {
    enCurso=valor;
    for (const e of cuerpo.querySelectorAll('button:not([data-cerrar]),input')) e.disabled=valor;
    cuerpo.setAttribute("aria-busy",String(valor));
  }
  const sesionValida=u=>!!(u && u.role==='authenticated' && !u.is_anonymous && u.email_confirmed_at && u.email && /^[a-f0-9-]{36}$/i.test(u.id));
  function recordarVista(){
    try {
      const h=location.hash;
      if(/^#(?:lista|pdf|historial|resumen|plan|pale|tripleta|aciertos|semana|buscar|h-[a-z-]+|bkS|quiniela=[^#&]{1,140})$/i.test(h)) sessionStorage.setItem(recordar,h);
      else sessionStorage.removeItem(recordar);
    }catch{}
  }
  function volver(){
    try{
      const h=sessionStorage.getItem(recordar);
      sessionStorage.removeItem(recordar);
      if(h && h[0]==='#' && !h.includes('&'))history.replaceState(null,'',location.pathname+h);
    }catch{}
  }
  function cerrarDialogo(){if(!privada && cuerpo.open)cuerpo.close();}
  if(acceso)acceso.onclick=()=>{mostrar(vigente?'perfil':'inicio');cuerpo.showModal();};
  if(acceso) {
    const mostrarCuenta=()=>{if(location.hash==='#cuenta' && !cuerpo.open)acceso.click();};
    window.addEventListener('hashchange',mostrarCuenta);
    cuerpo.addEventListener('close',()=>{if(location.hash==='#cuenta')history.replaceState(null,'',location.pathname+location.search);});
    mostrarCuenta();
  }
  cuerpo.querySelectorAll('[data-cerrar]').forEach(e=>e.onclick=cerrarDialogo);
  if(!privada)cuerpo.addEventListener('click',e=>{if(e.target===cuerpo)cerrarDialogo()});
  $('alternar').onclick=()=>{registro=!registro;informar('');mostrar('inicio');$('correo').focus();};
  $('volver').onclick=()=>{correo="";informar("");mostrar('inicio');$('correo').focus();};
  function quitarMarco() {
    if(marco){ marco.remove(); marco=null; }
    document.documentElement.classList.remove('qa-dentro');
    clearTimeout(temporizador);
    document.title=cfg.titulo;
  }
  function bloquear(mensaje,paso='inicio') {
    version++;vigente=null;vence=0;
    quitarMarco();
    if(acceso){acceso.classList.remove('qa-conectado');acceso.querySelector('span').textContent="Iniciar sesión";acceso.setAttribute("aria-label","Iniciar sesión");}
    $('persona').textContent='';$('correo').value='';correo='';
    if(privada)$('puerta').hidden=false;
    mostrar(paso);
    if(mensaje && lista)informar(mensaje);
  }
  async function salir(){
    bloquear('Sesión cerrada.');
    try{localStorage.setItem(desconectar,String(Date.now()))}catch{}
    const retirar=()=>{try{localStorage.removeItem(identidad);localStorage.removeItem(identidad+'-code-verifier')}catch{}};
    try {
      if(cliente) {
        const {error}=await cliente.auth.signOut({scope:'local'});
        if(error)throw error;
      }
    } catch { informar('Saliste de este navegador. No se pudo confirmar el cierre en el servidor.'); }
    finally {retirar(); cerrarDialogo();}
  }
  $('salir').onclick=salir;
  $('salir-reintento').onclick=salir;
  $('reintentar').onclick=()=>accion(entrar);
  window.addEventListener("storage",e=>{
    if(e.key===desconectar || e.key===null || (e.key===identidad && e.newValue===null))bloquear("La sesión se cerró.");
    else if(e.key===identidad && vigente) revalidar(true);
  });
  // El marco usa un espacio de registro distinto por cuenta. No se transfieren
  // jugadas heredadas ni se almacenan registros de apuestas en Supabase.
  function almacen(uid){
    const prefijo="qhln:usuario:"+uid+":";
    const comunes=new Set(['qhln:edad','qhln:centro','qhln:leidos','qhln:avisados','qhln:favoritos']);
    function llave(k){
      if(vigente?.id!==uid || Date.now()>=vence)throw new Error('Sesión cerrada');
      return comunes.has(k)?k:prefijo+k;
    }
    return Object.freeze({
      getItem(k){return localStorage.getItem(llave(k));},
      setItem(k,v){localStorage.setItem(llave(k),v);},
      removeItem(k){localStorage.removeItem(llave(k));},
      evento(e){return e.key?.startsWith(prefijo)?e.key.slice(prefijo.length):null;}
    });
  }
  function proteger() {
    clearTimeout(temporizador);
    const restante=vence-Date.now();
    if(restante<=0){bloquear("Vuelve a iniciar sesión.");return;}
    temporizador=setTimeout(()=>bloquear("La sesión caducó."),Math.min(restante,2147483647));
  }
  async function usuario() {
    if(!cliente || !navigator.onLine)return null;
    const {data:{session},error}=await cliente.auth.getSession();
    if(error || !session || session.expires_at*1000<=Date.now())return null;
    const {data:{user},error:fallo}=await cliente.auth.getUser(session.access_token);
    if(fallo || !sesionValida(user))return null;
    return {id:user.id,email:user.email,token:session.access_token,vence:session.expires_at*1000};
  }
  async function verificarTexto(html,sha) {
    const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(html));
    if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==sha)throw Error("recurso");
  }
  async function abrirPrivada(u,t){
    if(!/^(app|dashboard)$/.test(pagina)||!/^[a-f0-9]{64}$/.test(cfg.hash))throw Error("página");
    const ruta=cfg.url+'/storage/v1/object/authenticated/qhln-privado/'+pagina+'-'+cfg.hash+'.html';
    const respuesta=await fetch(ruta,{method:'GET',headers:{'apikey':cfg.key,'Authorization':'Bearer '+u.token},cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(!respuesta.ok)throw Error("denegado");
    const html=await respuesta.text();
    await verificarTexto(html,cfg.hash);
    if(version!==t || vigente?.id!==u.id)return;
    if(u.vence<=Date.now() || !navigator.onLine)throw Error("sesión");
    const frame=document.createElement('iframe');
    frame.title=zona+' · QHLN';frame.id="qa-privado";frame.referrerPolicy="no-referrer";
    const registroLocal=almacen(u.id);
    window.QHLNPrivado=Object.freeze({
      registro:registroLocal, salir,
      listo(w){
        if(w!==marco?.contentWindow || version!==t || vigente?.id!==u.id)return;
        $('puerta').hidden=true;
        document.documentElement.classList.add('qa-dentro');
        if(!document.hidden)frame.hidden=false;
        document.title=zona+' · QHLN';
      }
    });
    marco=frame;frame.hidden=true;
    // El HTML solo se interpreta tras verificar la sesión, el permiso de
    // descarga y la huella de la versión elegida por el generador.
    frame.srcdoc=html;
    document.body.append(frame);
    proteger();
  }
  async function entrar(){
    const t=++version;
    let identidadConfirmada=false;
    quitarMarco();
    if(privada){$('puerta').hidden=false;mostrar('espera');}
    try {
      const u=await usuario();
      if(t!==version)return;
      if(!u){bloquear('');return;}
      vigente={id:u.id};vence=u.vence;ultimo=Date.now();
      if(privada){
        identidadConfirmada=true;
        $('desc').textContent="Abriendo "+zona+"…";
        await abrirPrivada(u,t);
      } else {
        acceso.querySelector('span').textContent='Mi cuenta';acceso.setAttribute("aria-label","Mi cuenta");
        acceso.classList.add("qa-conectado");
        $('persona').textContent=u.email;mostrar('perfil');informar("");cerrarDialogo();
      }
    } catch {
      if(t!==version)return;
      if(identidadConfirmada)bloquear('','reintentar');
      else bloquear("No se pudo verificar el acceso. Comprueba la conexión y vuelve a intentarlo.");
    }
  }
  async function revalidar(ocultar=false){
    if(!vigente)return;
    if(marco && ocultar)marco.hidden=true;
    if(verificando)return;
    verificando=true;
    const t=version;
    try {
      const u=await usuario();
      if(t!==version)return;
      if(!u || u.id!==vigente?.id){bloquear('Vuelve a iniciar sesión.');return;}
      ultimo=Date.now();vence=u.vence;
      if(marco){
        proteger();
        if(!document.hidden && $('puerta').hidden)marco.hidden=false;
      }
    }catch{if(t===version)bloquear("Se necesita conexión para verificar tu cuenta.");}
    finally{verificando=false;}
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(marco)marco.hidden=true;}
    else if(vigente)revalidar(true);
  });
  window.addEventListener("pagehide",()=>{if(marco)marco.hidden=true;});
  window.addEventListener("pageshow",e=>{if(e.persisted){bloquear("");if(cliente)entrar();}});
  window.addEventListener("offline",()=>{if(privada)bloquear("Vuelve a conectarte para entrar.")});
  window.addEventListener("online",()=>{if(privada && cliente && !vigente)entrar()});
  window.addEventListener("hashchange",()=>{if(marco)marco.contentWindow.dispatchEvent(new Event("hashchange"));});
  setInterval(()=>{if(vigente && !document.hidden && Date.now()-ultimo>=55000)revalidar();},15000);
  async function accion(fn) {
    if(!cliente || enCurso)return;
    ocupado(true);
    informar('Un momento…');
    try{await fn();}
    catch{informar("No se pudo completar la solicitud. Comprueba tu conexión o intenta de nuevo en unos minutos.",true);}
    finally{ocupado(false);}
  }
  entrada.onsubmit=e=>{
    e.preventDefault();
    if(!entrada.reportValidity())return;
    accion(async()=>{
      recordarVista();correo=$('correo').value.trim();
      const {error}=await cliente.auth.signInWithOtp({email:correo,options:{shouldCreateUser:registro,emailRedirectTo:retorno.href}});
      if(error?.status===429){
        informar("Hay demasiadas solicitudes de correo. Espera un poco antes de pedir otro enlace.",true);return;
      }
      if(error?.code==="email_address_not_authorized"){
        informar("El envío de prueba solo admite correos del equipo de QHLN. El registro público todavía no está disponible.",true);return;
      }
      if(error && !(error.status===422 && !registro && error.code==="otp_disabled"))throw error;
      mostrar('codigo');
      informar(registro?(cfg.codigo?"Escribe el código de confirmación que recibas.":""):"Si todavía no tienes cuenta, vuelve y elige «Crear una cuenta».");
    });
  };
  $('validar').onsubmit=e=>{
    e.preventDefault();
    if(!cfg.codigo)return;
    accion(async()=>{
      const token=$('codigo').value.trim();
      if(!correo || !/^\d{6,10}$/.test(token)){informar('Comprueba el código de tu correo.',true);return;}
      const {error}=await cliente.auth.verifyOtp({type:'email',email:correo,token});
      if(error){informar('El código es incorrecto o caducó. Solicita uno nuevo.',true);return;}
      volver();await entrar();
    });
  };
  $('google').onclick=()=>accion(async()=>{
    if(!cfg.google)return;
    recordarVista();
    const {error}=await cliente.auth.signInWithOAuth({provider:'google',options:{redirectTo:retorno.href}});
    if(error)throw error;
  });
  function obtenerSDK(){
    if(window.supabase?.createClient)return Promise.resolve(window.supabase);
    return new Promise((ok,fallo)=>{
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js";
      script.crossOrigin="anonymous";script.referrerPolicy="no-referrer";
      script.onload=()=>window.supabase?.createClient?ok(window.supabase):fallo(Error());
      script.onerror=fallo;document.head.append(script);
    });
  }
  async function iniciar(){
    mostrar(privada && lista && navigator.onLine?'espera':'inicio');
    if(!lista)return;
    if(!navigator.onLine){informar("Necesitas conexión para entrar.");ocupado(true);window.addEventListener("online",iniciar,{once:true});return;}
    ocupado(true);
    const url=new URL(location.href), codigo=url.searchParams.get("code");
    const problema=url.searchParams.has("error") || /^(#error=|#access_token=)/.test(url.hash);
    if(codigo || problema)history.replaceState(null,"",location.pathname);
    try {
      const sdk=await obtenerSDK();
      cliente=sdk.createClient(cfg.url,cfg.key,{auth:{storageKey:identidad,flowType:"pkce",detectSessionInUrl:false,autoRefreshToken:true,persistSession:true}});
      if(codigo){
        const {error}=await cliente.auth.exchangeCodeForSession(codigo);
        if(error)throw error;
        volver();
      }
      cliente.auth.onAuthStateChange((evento,sesion)=>{
        if(evento==="SIGNED_OUT")bloquear('La sesión se cerró.');
        if(vigente && sesion?.user?.id!==vigente.id)bloquear('La cuenta cambió. Vuelve a entrar.');
        if(evento==="TOKEN_REFRESHED" && vigente)setTimeout(()=>revalidar(),0);
        if(evento==="SIGNED_IN" && !vigente && !enCurso)setTimeout(()=>entrar(),0);
      });
      await entrar();
      if(problema)informar("El acceso se canceló o el enlace ya no es válido.",true);
    }catch{
      bloquear(cliente?"No se pudo iniciar sesión. Abre el enlace en el navegador donde lo solicitaste o pide otro.":"No se pudo conectar con el servicio de cuentas. Revisa tu conexión y recarga la página.");
      if(!privada && codigo)cuerpo.showModal();
    }finally{ocupado(!cliente);}
  }
  iniciar();
})();

