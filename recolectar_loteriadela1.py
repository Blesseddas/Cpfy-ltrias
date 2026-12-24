#!/usr/bin/env python3
"""
Segunda fuente: datos abiertos de Lotería de la 1 (CSV, licencia CC BY 4.0).
Atribución: https://loteriadela1.com/datos-abiertos

Configuración ÚNICA (una sola vez): copia el enlace del botón de descarga del CSV
en https://loteriadela1.com/datos-abiertos y guárdalo en GitHub como
variable de repositorio  L1_CSV_URL  (Settings > Secrets and variables > Actions > Variables).

Uso:
  L1_CSV_URL=https://... python recolectar_loteriadela1.py        # últimos 7 días
  python recolectar_loteriadela1.py --archivo datos.csv [--dias N] # archivo local
Escribe nuevos/AAAA-MM-DD_loteriadela1.csv. No escribe nada si falla.
"""
import sys, os, io, re, csv, datetime as dt, urllib.request
import pandas as pd
from publicacion import archivo_atomico, hoy_rd

MAPA = {  # (loteria_key, juego_nombre, sesion) -> sorteo canónico
    ("la-primera", "Quiniela", "dia"): "La Primera Día", ("la-primera", "Quiniela", "noche"): "La Primera Noche",
    ("la-suerte", "Quiniela", "dia"): "La Suerte Día", ("la-suerte", "Quiniela", "noche"): "La Suerte Tarde",  # provisional
    ("leidsa", "Quiniela", "noche"): "Leidsa Quiniela", ("leidsa", "Quiniela", "dia"): "Leidsa Quiniela",
    ("loteka", "Quiniela", "dia"): "Loteka Día", ("loteka", "Quiniela", "noche"): "Loteka Noche",
    ("nacional", "Gana Más", "dia"): "Nacional Gana Más", ("nacional", "Quiniela", "noche"): "Nacional Noche",
    ("real", "Quiniela", "dia"): "Real Día",
}


def procesar(df, dias=7):
    df = df.dropna(subset=["posicion_1", "posicion_2", "posicion_3"]).copy()
    df["sorteo"] = [MAPA.get(k) or nombre_extra(*k) for k in zip(df.loteria_key, df.juego_nombre, df.sesion)]
    df = df[df.sorteo.notna()]
    desde = (hoy_rd() - dt.timedelta(days=dias)).isoformat()
    # Anguila y Americanas (sorteos nuevos en la base): además de los últimos días, se rellena cualquier hueco de los últimos 200 días
    # (así, si el robot falla unos días, no quedan sorteos sin resultado). Lo ya guardado en la base no se vuelve a escribir.
    tengo = set()
    if os.path.exists("datos/quinielas.csv"):
        b = pd.read_csv("datos/quinielas.csv", dtype=str, encoding="utf-8-sig").fillna("")
        tengo = set(zip(b.Fecha[b.Primero != ""], b.Sorteo[b.Primero != ""]))
    lejos = (hoy_rd() - dt.timedelta(days=200)).isoformat()
    nuevo = df.loteria_key.isin(["anguila", "americanas"]) & (df.fecha >= lejos) & ~pd.Series([(f, s) in tengo for f, s in zip(df.fecha, df.sorteo)], index=df.index)
    df = df[((df.fecha >= desde) | nuevo) & (df.fecha <= hoy_rd().isoformat())]
    # Leidsa: los domingos el sorteo es el de las 3:55 pm ('dia'); el 'noche' del domingo es ambiguo
    dom = pd.to_datetime(df.fecha).dt.day_of_week == 6
    quitar = (df.loteria_key == "leidsa") & ((dom & (df.sesion == "noche")) | (~dom & (df.sesion == "dia")))
    df = df[~quitar]
    for c in ["posicion_1", "posicion_2", "posicion_3"]:
        df = df[df[c].str.fullmatch(r"[0-9]{2}")]
    return df.drop_duplicates(["fecha", "sorteo", "posicion_1", "posicion_2", "posicion_3"])


# Anguila (15 quinielas, de 8 AM a 10 PM) y Americanas (4): entran como sorteos normales, igual que las dominicanas.
EXTRA_AM = {("Florida Día", "dia"): "Americanas Florida Tarde", ("Florida Noche", "noche"): "Americanas Florida Noche",
            ("New York Tarde", "dia"): "Americanas New York Tarde", ("New York Noche", "noche"): "Americanas New York Noche"}


def nombre_extra(k, j, ses):
    if k == "americanas":
        return EXTRA_AM.get((j, ses))
    m = re.fullmatch(r"Quiniela (\d{1,2}):00 (AM|PM)", j) if k == "anguila" else None
    if not m:
        return None
    return f"Anguila {int(m.group(1))} {m.group(2)}" + (" Mañanero" if (m.group(1), m.group(2)) == ("10", "AM") else "")


def guardar(df):
    if df.empty:
        raise ValueError("Lotería de la 1 no produjo resultados válidos")
    for fecha in df.fecha.unique():
        if dt.date.fromisoformat(fecha).isoformat() != fecha or fecha > hoy_rd().isoformat():
            raise ValueError("Fecha inválida o futura")
    os.makedirs("nuevos", exist_ok=True)
    for fecha, g in df.groupby("fecha"):
        ruta = f"nuevos/{fecha}_loteriadela1.csv"
        with archivo_atomico(ruta, newline="", encoding="utf-8") as fh:
            w = csv.writer(fh); w.writerow(["Fecha", "Sorteo", "Primero", "Segundo", "Tercero", "Fuente"])
            for r in g.itertuples():
                w.writerow([fecha, r.sorteo, r.posicion_1, r.posicion_2, r.posicion_3, "Lotería de la 1"])
    print(f"{df.fecha.nunique()} fechas, {len(df)} sorteos")


def desde_json(dias):
    """Plan B si el CSV no baja: el mismo JSON que lee el navegador en vivo.js (datos abiertos de loteriadela1.com)."""
    import json
    f = (hoy_rd() - dt.timedelta(days=dias)).isoformat()
    req = urllib.request.Request("https://loteriadela1.com/datos/sorteos.json?desde=" + f, headers={"User-Agent": "Mozilla/5.0 (CapafyBot)"})
    j = json.loads(urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace"))
    filas = []
    for s_ in j.get("sorteos", []):
        n = (s_.get("numeros") or []) + [None] * 3
        filas.append(dict(fecha=s_.get("fecha"), loteria_key=(s_.get("loteria") or {}).get("key"),
                          juego_nombre=(s_.get("juego") or {}).get("nombre"), sesion=s_.get("sesion"),
                          posicion_1=n[0], posicion_2=n[1], posicion_3=n[2]))
    return pd.DataFrame(filas, dtype=str)


def diagnostico(lineas):
    try:   # visible en GitHub (datos/estado_fuente.txt): qué pasó con la fuente en esta corrida
        os.makedirs("datos", exist_ok=True)
        open("datos/estado_fuente.txt", "w", encoding="utf-8").write("\n".join([dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")] + lineas) + "\n")
    except Exception as e:
        print("Aviso diagnóstico:", e)


if __name__ == "__main__":
    a = sys.argv[1:]
    dias = int(a[a.index("--dias") + 1]) if "--dias" in a else 7
    todo, fuente, errores = None, "", []
    if "--archivo" in a:
        todo = pd.read_csv(a[a.index("--archivo") + 1], dtype=str); fuente = "archivo"
    else:
        try:
            url = os.environ.get("L1_CSV_URL", "")
            if not url:
                raise RuntimeError("falta la variable L1_CSV_URL")
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (CapafyBot)"})
            todo = pd.read_csv(io.StringIO(urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")), dtype=str); fuente = "CSV"
        except Exception as e:
            errores.append(f"CSV: {e!r}")
        if todo is None or "loteria_key" not in todo:
            try:
                todo = desde_json(200); fuente = "JSON"
            except Exception as e:
                errores.append(f"JSON: {e!r}"); todo = None
    # CSV bajados a mano de loteriadela1.com/datos-abiertos y subidos a la carpeta fuente_manual de GitHub: se leen siempre
    import glob
    for ruta in sorted(glob.glob("fuente_manual/*.csv")):
        try:
            m = pd.read_csv(ruta, dtype=str)
            if "loteria_key" in m:
                todo = m if todo is None else pd.concat([todo, m], ignore_index=True)
                fuente = (fuente + " + " if fuente else "") + "manual " + os.path.basename(ruta)
        except Exception as e:
            errores.append(f"manual {ruta}: {e!r}")
    if todo is None or not len(todo):
        diagnostico(["fuente: NINGUNA"] + errores)
        print("No se pudo leer Lotería de la 1:", errores); sys.exit(1)
    try:
        res = procesar(todo, dias)
        ks = todo.loteria_key.value_counts().to_dict() if "loteria_key" in todo else {}
        nn = res[res.loteria_key.isin(["anguila", "americanas"])]
        diagnostico([f"fuente: {fuente}"] + errores + [f"filas: {len(todo)}", f"fechas: {todo.fecha.min()} a {todo.fecha.max()}",
                    f"loterias: {ks}", f"Anguila y Americanas a escribir: {len(nn)}"])
        guardar(res)
    except Exception as e:
        diagnostico([f"fuente: {fuente}", f"ERROR al procesar: {e!r}"] + errores)
        print("ERROR:", e); sys.exit(1)
