#!/usr/bin/env python3
"""
Resultados del día para la página (Capafy AI).
Lee EnLotería y escribe hoy.json SOLO si hay cambios (para no llenar el historial).
No toca la base de datos histórica: eso lo sigue haciendo el flujo nocturno.

Uso:
  python resultados_hoy.py
  python resultados_hoy.py 2026-10-25 --archivo pagina.html     (prueba con página guardada)
"""
import json, sys, datetime as dt
from pathlib import Path
import recolectar_enloteria as E

from publicacion import RD, archivo_atomico


def resultados(filas, fecha):
    r, conflictos = {}, set()
    for f, s, p, sg, t in filas:
        if f != fecha:
            continue
        premios = [p, sg, t]
        if s in r and r[s] != premios:
            conflictos.add(s)
        r[s] = premios
    return r, conflictos


def main(a):
    ahora = dt.datetime.now(RD)
    fecha = a[0] if a and not a[0].startswith("--") else ahora.date().isoformat()
    try:
        if dt.date.fromisoformat(fecha).isoformat() != fecha or fecha > ahora.date().isoformat():
            raise ValueError("Fecha inválida o futura")
        html = (Path(a[a.index("--archivo") + 1]).read_text(encoding="utf-8", errors="replace")
                if "--archivo" in a else E.descargar(fecha))
        r, conflictos = resultados(E.parsear(html), fecha)
    except Exception as e:
        print("AVISO:", e); return 1
    if not r and not a:
        # De madrugada el día nuevo está vacío: se termina de completar el anterior (Leidsa, Nacional Noche, Nueva York...)
        fecha = (ahora.date() - dt.timedelta(days=1)).isoformat()
        try:
            r, conflictos = resultados(E.parsear(E.descargar(fecha)), fecha)
        except Exception as e:
            print("AVISO:", e); return 1
    if not r:
        print("Sin resultados válidos para", fecha); return 1
    ruta = Path("hoy.json")
    ant = json.loads(ruta.read_text(encoding="utf-8")) if ruta.exists() else {}
    if ant.get("fecha", "") > fecha:
        print("Se conserva la publicación más reciente:", ant["fecha"]); return 1
    if ant.get("fecha") == fecha:
        conflictos.update(s for s in r if s in ant["r"] and r[s] != ant["r"][s])
    if conflictos:
        print("Cambio sin verificar en:", sorted(conflictos))
        for sorteo in conflictos:
            del r[sorteo]
        if not r:
            return 1
    if ant.get("fecha") == fecha:
        r = {**ant.get("r", {}), **r}   # si la página viene incompleta, no se pierde lo que ya estaba
    if ant.get("fecha") == fecha and ant.get("r") == r:
        print("Sin cambios"); return 1 if conflictos else 0
    with archivo_atomico(ruta, encoding="utf-8") as salida:
        json.dump({"fecha": fecha, "actualizado": ahora.strftime("%H:%M"), "fuente": "EnLotería", "r": r},
                  salida, ensure_ascii=False, separators=(",", ":"))
    print(f"hoy.json actualizado: {len(r)} sorteos de {fecha}")
    return 2 if conflictos else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
