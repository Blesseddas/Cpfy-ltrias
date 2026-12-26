"""Carga por servidor. Los dos archivos privados nunca se copian a Pages."""
from pathlib import Path
import hashlib
import os
import re
import json
import argparse
import urllib.request as http
from urllib.error import HTTPError
from construir import public_config

class NoRedirect(http.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def publicar(destino):
    cfg=public_config()
    secreto=os.environ.get("QHLN_SUPABASE_SECRET_KEY","")
    if not cfg["url"] or not re.fullmatch(r"sb_secret_[a-zA-Z0-9_-]{12,}",secreto):
        raise ValueError("Falta la configuración del servidor. Se cancela la publicación.")
    op=http.build_opener(NoRedirect)
    base=cfg["url"]+"/storage/v1"
    def llamada(path,datos=None,headers=None,timeout=30):
        req=http.Request(base+path,headers={"apikey":secreto,**(headers or {})},data=datos)
        with op.open(req,timeout=timeout) as response:
            return response.read()
    bucket=json.loads(llamada('/bucket/qhln-privado'))
    if bucket.get("public") is not False:raise ValueError("El bucket debe ser privado")
    for vista in ('app','dashboard'):
        matches=list((destino/'privado').glob(vista+'-*.html'))
        if len(matches)!=1:raise ValueError("Compilación ambigua")
        f=matches[0]
        b=f.read_bytes()
        huella=hashlib.sha256(b).hexdigest()
        if f.name!=vista+'-'+huella+'.html' or huella not in (destino/'publico'/(vista+'.html')).read_text(encoding="utf8"):
            raise ValueError("La compilación y la página pública no coinciden")
        # El objeto es inmutable. Una segunda ejecución reutiliza el mismo
        # objeto tras comprobar que su contenido es idéntico.
        try:
            llamada('/object/qhln-privado/'+f.name,b,{'Content-Type':'text/html','Cache-Control':'max-age=0','x-upsert':'false'})
        except HTTPError as e:
            if e.code not in (400,409):raise
        remote=llamada('/object/authenticated/qhln-privado/'+f.name)
        if remote!=b:raise ValueError("No se pudo verificar la carga privada")
        for path in ('/object/public/qhln-privado/','/object/authenticated/qhln-privado/'):
            req=http.Request(base+path+f.name,headers={"apikey":cfg["key"]})
            try:
                with op.open(req,timeout=20) as respuesta:
                    raise RuntimeError("Descarga sin cuenta aceptada. Se cancela la publicación.")
            except HTTPError as e:
                if e.code not in (400,401,403,404):raise
        print('Archivo privado comprobado',vista)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('destino',type=Path)
    publicar(parser.parse_args().destino)

