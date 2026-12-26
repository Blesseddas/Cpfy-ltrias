"""Genera un sitio público por lista de archivos y dos documentos privados.
Nunca dar al servidor público la raíz de desarrollo ni la carpeta privada.
"""
import argparse
from base64 import b64decode
import hashlib
import json
import os
from pathlib import Path
import re
import shutil

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
PUBLIC=[
 "index.html","terminos.html","privacidad.html","fuentes.css","qhln.css","pie.css","pie.js",
 "interior.css","portada.css","portada.js","horas.js","vivo.js","centro.css","centro.js",
 "soporte.js","bandeja.js","favicon.svg","icono-180.png","icono-192.png","icono-512.png",
 "og.png","maquina.webp","bolas.webp","manifest.webmanifest","fuentes/geomini-var.woff2",
 "fuentes/bungee-400.woff2","fuentes/anton-400.woff2","vendor/jspdf.umd.min.js",
 "vendor/jspdf.LICENSE.txt","hoy.json","recientes.json","datos/quinielas.csv","sw.js"
]
EXTRAS=["app.html","dashboard.html"]
ONLY_PRIVATE=["consulta.js","horarios.js","cuadre.js","resumen.js","informes.js","avisos.js","corte-local.js","cuadre.css","horarios.css"]
def read(p):
    return p.read_text(encoding="utf-8")
def put(p,s):
    p.parent.mkdir(exist_ok=True,parents=True)
    p.write_bytes(s.encode("utf-8"))
def once(txt,before,after):
    if txt.count(before)!=1:
        raise ValueError("Revisar el punto de integración "+before[:70])
    return txt.replace(before,after)
def script(js):
    return "<script>"+js.replace("</script","<\\/script")+"</script>"
def key_ok(k):
    if re.fullmatch(r"sb_publishable_[a-zA-Z0-9_-]{12,}",k):
        return True
    try:
        # Solo para rechazar por accidente una clave privada antigua en la compilación.
        x=k.split(".")
        return len(x)==3 and json.loads(b64decode(x[1]+"==",altchars=b"-_"))["role"]=="anon"
    except Exception:return False
def public_config():
    url=os.environ.get("QHLN_SUPABASE_URL","").strip().rstrip("/")
    key=os.environ.get("QHLN_SUPABASE_PUBLISHABLE_KEY","").strip()
    if (url or key) and not (re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co",url) and key_ok(key)):
        raise ValueError("Falta la URL o la clave PUBLICABLE válida de Supabase")
    return dict(url=url,key=key,google=bool(url and os.environ.get("QHLN_GOOGLE")=="1"),
                codigo=bool(url and os.environ.get("QHLN_CORREO_CODIGO")=="1"))

def button(signed):
    name="Cerrar sesión" if signed else "Iniciar sesión"
    shape="M10 4H4v16h6m6-13 5 5-5 5m4-5H9" if signed else "M16 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0"
    return f'<button type="button" id="qa-boton" aria-label="{name}" title="{name}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{shape}"/></svg><span>{name}</span></button>'

def card(priv,enabled):
    s=read(HERE/"acceso.html")
    if priv:
        extra='<a class="qa-sin" href="index.html">Volver a Resultados</a>' if enabled else '<a class="qa-principal qa-publico" href="index.html">Ver resultados</a>'
        return '<section id="qa-acceso" aria-labelledby="qa-titulo">'+s.replace("{{cerrar}}","").replace("{{publico}}",extra)+'</section>'
    return '<dialog id="qa-acceso" aria-labelledby="qa-titulo">'+s.replace("{{cerrar}}",'<button type="button" data-cerrar aria-label="Cerrar">×</button>').replace("{{publico}}",'<button class="qa-link" type="button" data-cerrar>Seguir en Resultados</button>')+'</dialog>'

def auth(cfg):
    meta=json.dumps(cfg,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
    return '<script id="cuenta-config" type="application/json">'+meta+'</script>'+script(read(HERE/"sesion.js"))

def private_page(p):
    # Los datos y la lógica de cada vista solo viajan en el objeto privado.
    html=read(ROOT/p)
    html=once(html,'<head>','<head><base target="_top"><meta name="referrer" content="no-referrer">')
    html=once(html,'</head>','<style>'+read(HERE/'estilo.css')+'</style></head>')
    html=once(html,'<span class="qage">',button(True)+'<span class="qage">')
    for name in ONLY_PRIVATE:
        if name.endswith(".js"):
            tag='<script src="'+name+'"></script>'
            if tag in html:
                js=read(ROOT/name)
                if '</script' in js.lower():raise ValueError(name)
                html=once(html,tag,script(js))
        else:
            tag='<link rel="stylesheet" href="'+name+'">'
            if tag in html:html=once(html,tag,"<style>"+read(ROOT/name)+"</style>")
    # Ni el usuario anterior del equipo ni el registro clásico se importan a ciegas.
    html=html.replace('localStorage.', 'window.parent.QHLNPrivado.registro.')
    html=html.replace('location.hash','window.parent.location.hash').replace('location.reload()', 'window.parent.location.reload()')
    html=html.replace('if(e.key===REV','if(window.parent.QHLNPrivado.registro.evento(e)===REV')
    html=html.replace('if(e.key===QK','if(window.parent.QHLNPrivado.registro.evento(e)===QK')
    html=html.replace('<script src="centro.js"></script>',script(read(ROOT/'centro.js').replace('localStorage.', 'window.parent.QHLNPrivado.registro.').replace('location.hash','window.parent.location.hash')))
    close=script("""document.getElementById('qa-boton').onclick=()=>window.parent.QHLNPrivado.salir();
window.parent.QHLNPrivado.listo(window);""")
    return once(html,'</body>',close+'</body>')

def build(out,config=None):
    cfg=public_config() if config is None else config
    out=Path(out).resolve()
    if out==ROOT or ROOT in out.parents:raise ValueError("Usa una carpeta fuera del árbol de desarrollo")
    if out.exists() and any(out.iterdir()):raise ValueError("El destino de compilación debe estar vacío")
    pub=out/"publico";priv=out/"privado"
    pub.mkdir(parents=True);priv.mkdir()
    style='<style>'+read(HERE/'estilo.css')+'</style>'
    sw=read(ROOT/"sw.js")
    for f in PUBLIC:
        if f not in ["index.html","sw.js","privacidad.html"]:
            (pub/f).parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/f,pub/f)
    home=read(ROOT/'index.html')
    header=re.search(r'<header class="qhead">.*?</header>',home,re.S)[0]
    title=re.search(r'<title>(.*?)</title>',home)[1]
    home=once(home,"</head>",'<meta name="referrer" content="no-referrer">'+style+"</head>")
    home=once(home,'<span class="qage">',button(False)+'<span class="qage">')
    home=once(home,"</body>",card(False,bool(cfg["url"]))+auth(dict(cfg,pagina="",hash="",titulo=title))+"</body>")
    put(pub/"index.html",home)
    privacidad=read(ROOT/"privacidad.html")
    privacidad=once(privacidad,'<h1>Privacidad</h1>','''<h1>Privacidad</h1>
<h2 id="cuenta">Tu cuenta de QHLN</h2>
<p>Los resultados son públicos. Herramientas y Mi panel requieren una cuenta con correo verificado. Cuando el registro está activo, Supabase gestiona la sesión y el acceso. Si eliges Google, ese proveedor también interviene en la identificación.</p>
<p>El registro personal se guarda por cuenta en este navegador. Registrarte no sincroniza las jugadas ni los importes con otros dispositivos. Los registros anteriores permanecen separados. Usa un respaldo propio para recuperarlos. En equipos compartidos, cierra sesión y protege tu perfil del navegador. Los archivos locales y los PDF descargados permanecen en el dispositivo.</p>''')
    privacidad=privacidad.replace("Actualizada el 25 de diciembre de 2026","Actualizada el 26 de diciembre de 2026")
    put(pub/"privacidad.html",privacidad)
    put(pub/"index.html",home.replace("Los favoritos y los registros del panel quedan en este navegador. No necesitas una cuenta.","Los favoritos quedan en este navegador. Para abrir Herramientas y Mi panel necesitas una cuenta verificada."))
    for name,label in (("app","Herramientas"),("dashboard","Mi panel")):
        s=private_page(name+".html")
        digest=hashlib.sha256(s.encode("utf8")).hexdigest()
        put(priv/(name+"-"+digest+".html"),s)
        t=label+" · Cuenta QHLN"
        header_p=header.replace(' aria-current="page"','').replace('href="'+name+'.html"','href="'+name+'.html" aria-current="page"')
        html='''<!doctype html><html lang="es-DO"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<link rel="icon" href="favicon.svg"><link rel="stylesheet" href="fuentes.css"><link rel="stylesheet" href="qhln.css">
<title>'''+t+'</title>'+style+'</head><body class="qa-pagina"><div id="qa-puerta">'+header_p+'<main id="main" class="qa-centro">'+card(True,bool(cfg['url']))+'</main></div>'+auth(dict(cfg,pagina=name,hash=digest,titulo=t))+script('if ("serviceWorker" in navigator && location.protocol!=="file:") navigator.serviceWorker.register("./sw.js").catch(()=>{});')+'</body></html>'
        put(pub/(name+".html"),html)
    # El trabajador solo conserva recursos públicos. Ni las rutas de cuenta
    # ni las respuestas autenticadas tienen copia para acceso sin conexión.
    base=['./']+[p for p in PUBLIC if p not in ["sw.js","hoy.json","recientes.json","datos/quinielas.csv","vendor/jspdf.LICENSE.txt","og.png"]]
    sw=re.sub(r'const CACHE = PREFIX .*?const archivos = ', 'const CACHE = PREFIX + "cuentas-1";\nconst BASE = '+json.dumps(base)+';\nconst DATOS = ["hoy.json","recientes.json"];\nconst archivos = ',sw,flags=re.S)
    sw=once(sw,'  if (req.method !== "GET" || !key) return;', '''  if (req.method !== "GET" || !key || req.headers.has("authorization") || req.headers.has("apikey")) return;
  if (new URL(req.url).searchParams.has("code")) return;''')
    sw=once(sw,'  await cache.addAll(BASE.map(s=>new Request(new URL(s,self.registration.scope),{cache:"reload"})));','  await Promise.allSettled(BASE.map(s=>cache.add(new Request(new URL(s,self.registration.scope),{cache:"reload"}))));')
    put(pub/"sw.js",sw)
    assert {p.relative_to(pub).as_posix() for p in pub.rglob('*') if p.is_file()}==set(PUBLIC+EXTRAS)
    assert not any((pub/p).exists() for p in ONLY_PRIVATE+['plantilla_app.html','lista.json'])
    for p in [pub/n for n in EXTRAS]:
        assert all(tag not in read(p) for tag in ['let D=null','id="vDash"','id="rg-plan"','qhln:demo-perfil','example.com'])
    print("Acceso configurado" if cfg["url"] else "Acceso cerrado hasta configurar Supabase")
    return pub,priv
if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument('destino',type=Path)
    build(ap.parse_args().destino)

