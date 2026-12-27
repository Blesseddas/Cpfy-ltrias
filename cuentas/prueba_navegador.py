"""Pruebas de navegador para dos compilaciones aisladas. Ninguna usa una cuenta real."""
import json,os,sys,threading,tempfile,functools,re
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from construir import build
from urllib.parse import urlsplit
# El navegador temporal recibe este doble de las funciones del cliente.
# Los documentos privados se entregan exclusivamente por la ruta de pruebas.
CLIENTE="""(()=>{
 const perfil=(id)=>({role:'authenticated',email:'usuario@example.com',id,is_anonymous:false,email_confirmed_at:'2026-12-24T12:00:00Z'});
 const token=()=>sessionStorage.getItem('test-cuenta');
 let cambio;
 const uid='88888888-1111-4111-8111-111111111111';
 window.supabase={createClient:()=>({auth:{
   onAuthStateChange(fn){cambio=fn},
   async getSession(){return {data:{session:token()?{access_token:token(),expires_at:Date.now()/1000+(token()==='caducado'?-100:3600)}:null}}},
   async getUser(t){return {data:{user:t==='falso'?null:t==='anon'?{...perfil(uid),is_anonymous:true}:t==='no-confirmado'?{...perfil(uid),email_confirmed_at:null}:perfil(t==='otro'?'88888888-1111-4111-8111-222222222222':uid)}}},
   async signInWithOtp(o){window.crear=o.options.shouldCreateUser;return {}},
   async exchangeCodeForSession(code){if(code!=='prueba')return {error:1};sessionStorage.setItem('test-cuenta','uno');return {}},
   async verifyOtp({token}){if(token!=='000001')return {error:1};sessionStorage.setItem('test-cuenta','uno');return {}},
   async signInWithOAuth(o){window.proveedor=o.provider;return {error:1}},
   async signOut(){sessionStorage.removeItem('test-cuenta');cambio('SIGNED_OUT',null);return {}}
 }})};
})();"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
class PruebasHTTP(ThreadingHTTPServer):
 # El navegador abre varias conexiones al volver a la portada tras la prueba sin red.
 request_queue_size=64
def run(chrome,path):
 root=Path(path)
 demo,none=build(root/'cierre',config={'url':'','key':'','google':False})
 config={'url':'https://qhlnprueba.supabase.co','key':'sb_publishable_fixture0000000000','google':True}
 pub,priv=build(root/'listo',config=config)
 codigo,_=build(root/'otp',config={**config,'codigo':True})
 (pub/'con-codigo.html').write_bytes((codigo/'app.html').read_bytes())
 host=PruebasHTTP(('127.0.0.1',0),functools.partial(Quiet,directory=str(pub)))
 threading.Thread(target=host.serve_forever,daemon=True).start()
 url='http://127.0.0.1:%s/'%host.server_port
 errores=[]; peticiones=[]
 cuenta=chrome.new_context(timezone_id="America/Santo_Domingo",locale="es-DO",reduced_motion="reduce",viewport={"width":1260,"height":870},service_workers="block")
 cuenta.add_init_script(CLIENTE)
 def peticion(route):
  raw=route.request.url
  if raw.startswith(url) or raw.startswith('file:'):return route.continue_()
  if raw.startswith('https://qhlnprueba.supabase.co/storage/v1/object/authenticated/qhln-privado/'):
   cors={'Access-Control-Allow-Origin':url.rstrip('/'),'Access-Control-Allow-Headers':'authorization,apikey','Access-Control-Allow-Methods':'GET,OPTIONS','Cache-Control':'no-store'}
   if route.request.method=='OPTIONS':return route.fulfill(status=204,headers=cors)
   nombre=urlsplit(raw).path.split('/')[-1]; token=route.request.headers.get("authorization")
   peticiones.append((nombre,token))
   if token=='Bearer intermitente' and sum(t==token for _,t in peticiones)==1:
    return route.fulfill(status=400,body='Object not found',headers=cors)
   if token not in ['Bearer uno','Bearer otro','Bearer alterado','Bearer intermitente']:return route.fulfill(status=403,body='denegado',headers=cors)
   datos=(priv/nombre).read_bytes()
   if token=='Bearer alterado': datos+=b'x'
   return route.fulfill(status=200,body=datos,content_type='text/html',headers=cors)
  if "loteriadela1.com" in raw:return route.fulfill(json={"sorteos":[]},headers={"access-control-allow-origin":"*"})
  return route.abort()
 cuenta.route("**/*",peticion)
 page=cuenta.new_page()
 page.set_default_timeout(25000)
 page.on("pageerror",lambda e: (print('JS',str(e)[:160]),errores.append(str(e))))
 def abrir(p):
  page.goto(url+p,wait_until='domcontentloaded',timeout=60000)
  page.wait_for_timeout(200)
 def guardado(t):
  page.evaluate("t=>{ if(t)sessionStorage.setItem('test-cuenta',t);else sessionStorage.removeItem('test-cuenta') }",t)
 def comprobar_bloqueo():
  assert page.locator('#qa-acceso').is_visible()
  assert page.locator('iframe,#vDash,#rg-plan,#ov').count()==0
 for n in ('app.html','dashboard.html'):
  page.goto((demo/n).as_uri());comprobar_bloqueo()
  assert page.locator('#qa-form').is_hidden()
 print("Cierre sin proveedor correcto",flush=True)
 abrir("app.html#lista");comprobar_bloqueo()
 page.evaluate("""()=>{localStorage.setItem('qhln:demo-perfil','google');localStorage.setItem('qhln:v1','{"led":{},"marca":"previo"}')}""")
 for key in ('','falso','caducado','anon','no-confirmado','revocado','alterado'):
  guardado(key);abrir("dashboard.html?caso="+key+"#historial")
  if key in ('revocado','alterado'):
   page.wait_for_selector('#qa-reintentar')
   assert page.locator('#qa-form').is_hidden()
  else:
   assert page.locator('#qa-form').is_visible()
   assert page.locator('#qa-reintentar').is_hidden()
  comprobar_bloqueo()
 assert len(peticiones)==2,peticiones
 print("Sesiones rechazadas y contenido manipulado bloqueado",flush=True)
 guardado('intermitente');abrir('dashboard.html#historial')
 page.wait_for_selector('#qa-reintentar')
 comprobar_bloqueo()
 assert page.locator('#qa-form').is_hidden()
 page.click('#qa-reintentar')
 page.wait_for_selector('#qa-privado',state='visible')
 assert page.url.endswith('#historial') and page.evaluate('window.crear===undefined')
 assert len(peticiones)==4 and peticiones[-1]==peticiones[-2]
 print("Recuperación del archivo sin volver a pedir el correo",flush=True)
 # El servicio de prueba usa un enlace, sin campo de código.
 guardado('')
 abrir('app.html#lista')
 page.click('#qa-alternar')
 page.fill('#qa-correo','prueba@example.com')
 page.click('#qa-enviar')
 assert page.evaluate('window.crear===true')
 assert page.locator('#qa-codigo').is_hidden()
 assert page.locator('#qa-instrucciones').is_visible()
 abrir('app.html?code=prueba')
 page.wait_for_selector('#qa-privado',state='visible')
 assert page.url.endswith('app.html#lista')
 print("Retorno del enlace, limpieza de URL y destino conservados",flush=True)
 guardado('');abrir('con-codigo.html#lista')
 for w in [320,375,451,730,731,800,940,1140,1280]:
  page.set_viewport_size({'width':w,'height':820})
  assert page.evaluate('document.body.scrollWidth <= innerWidth+1'),w
 page.click('#qa-google')
 assert page.evaluate('window.proveedor')=='google'
 page.click('#qa-alternar')
 page.fill('#qa-correo','prueba@example.com');page.click('#qa-enviar')
 assert page.evaluate('window.crear===true')
 page.fill('#qa-codigo','111111');page.click('#qa-validar');comprobar_bloqueo()
 page.fill('#qa-codigo','000001');page.click('#qa-validar')
 page.wait_for_selector('#qa-privado',state='visible')
 f=page.frame_locator('#qa-privado')
 f.locator('#ov').wait_for(state='visible')
 assert page.url.endswith('#lista')
 print("Flujo de registro y puerta de edad conservados",flush=True)
 # El perfil de automatización emula una cuenta que ya había verificado su edad.
 page.evaluate("localStorage.setItem('qhln:edad',String(Date.now()))")
 abrir('app.html#lista')
 f.locator('#rg-lista').wait_for(state='visible')
 assert page.evaluate('window.QHLNPrivado.registro.getItem("qhln:v1")') not in ['{"led":{},"marca":"previo"}']
 abrir('dashboard.html#historial')
 f.locator('#vHist').wait_for(state='visible')
 page.evaluate("""()=>window.QHLNPrivado.registro.setItem('qhln:v1',JSON.stringify({marca:'cuenta1',led:{}}))""")
 f.locator('#qa-boton').click();comprobar_bloqueo()
 guardado('otro');abrir('dashboard.html')
 f.locator('#vDash').wait_for(state='visible')
 assert 'cuenta1' not in (page.evaluate('window.QHLNPrivado.registro.getItem("qhln:v1")') or '')
 assert 'previo' in page.evaluate('localStorage.getItem("qhln:v1")')
 print('Usuarios separados y registro anterior intacto',flush=True)
 cuenta.set_offline(True)
 page.wait_for_selector('#qa-acceso',state='visible');comprobar_bloqueo()
 cuenta.set_offline(False)
 page.wait_for_function('navigator.onLine')
 guardado('');abrir('index.html')
 page.click('.qc-ia')
 page.fill('#qc-texto','qué salió en Anguila 10 PM el 24/12/2026')
 page.press('#qc-texto','Enter')
 assert '70' in page.inner_text('#qc-log')
 page.click('#qc-cerrar')
 page.click('#qa-boton')
 assert page.locator('#qa-acceso').is_visible()
 assert not errores,errores
 print('Cierre sin red, portada, soporte y regreso al acceso correctos',flush=True)
 cuenta.close()
 host.shutdown()
if __name__=='__main__':
 with tempfile.TemporaryDirectory(prefix='qa-cuentas-') as tmp, sync_playwright() as p:
  b=p.chromium.launch(channel="chrome",headless=True,args=['--disable-sync','--disable-background-networking'])
  try:run(b,tmp)
  finally:b.close()
