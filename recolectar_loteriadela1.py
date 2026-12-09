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
    desde = (dt.date.today() - dt.timedelta(days=dias)).isoformat()
    # Anguila y Americanas (sorteos nuevos en la base): además de los últimos días, se rellena cualquier hueco de los últimos 200 días
    # (así, si el robot falla unos días, no quedan sorteos sin resultado). Lo ya guardado en la base no se vuelve a escribir.
    tengo = set()
    if os.path.exists("datos/quinielas.csv"):
        b = pd.read_csv("datos/quinielas.csv", dtype=str, encoding="utf-8-sig").fillna("")
        tengo = set(zip(b.Fecha[b.Primero != ""], b.Sorteo[b.Primero != ""]))
    lejos = (dt.date.today() - dt.timedelta(days=200)).isoformat()
    nuevo = df.loteria_key.isin(["anguila", "americanas"]) & (df.fecha >= lejos) & ~pd.Series([(f, s) in tengo for f, s in zip(df.fecha, df.sorteo)], index=df.index)
    df = df[(df.fecha >= desde) | nuevo]
    # Leidsa: los domingos el sorteo es el de las 3:55 pm ('dia'); el 'noche' del domingo es ambiguo
    dom = pd.to_datetime(df.fecha).dt.dayofweek == 6
    quitar = (df.loteria_key == "leidsa") & ((dom & (df.sesion == "noche")) | (~dom & (df.sesion == "dia")))
    df = df[~quitar]
    for c in ["posicion_1", "posicion_2", "posicion_3"]:
        df = df[df[c].str.fullmatch(r"\d{2}")]
    return df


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
    os.makedirs("nuevos", exist_ok=True)
    for fecha, g in df.groupby("fecha"):
        ruta = f"nuevos/{fecha}_loteriadela1.csv"
        with open(ruta, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh); w.writerow(["Fecha", "Sorteo", "Primero", "Segundo", "Tercero", "Fuente"])
            for r in g.drop_duplicates(["sorteo"]).itertuples():
                w.writerow([fecha, r.sorteo, r.posicion_1, r.posicion_2, r.posicion_3, "Lotería de la 1"])
    print(f"{df.fecha.nunique()} fechas, {len(df)} sorteos")


if __name__ == "__main__":
    a = sys.argv[1:]
    dias = int(a[a.index("--dias") + 1]) if "--dias" in a else 7
    try:
        if "--archivo" in a:
            raw = open(a[a.index("--archivo") + 1], encoding="utf-8").read()
        else:
            url = os.environ["L1_CSV_URL"]
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (CapafyBot)"})
            raw = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
        todo = pd.read_csv(io.StringIO(raw), dtype=str)
        res = procesar(todo, dias)
        try:   # diagnóstico visible en GitHub: qué trae la fuente (sirve para saber si Anguila y Americanas vienen completas)
            os.makedirs("datos", exist_ok=True)
            ks = todo.loteria_key.value_counts().to_dict() if "loteria_key" in todo else {}
            nn = res[res.loteria_key.isin(["anguila", "americanas"])]
            open("datos/estado_fuente.txt", "w", encoding="utf-8").write("\n".join([
                dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), f"filas: {len(todo)}",
                f"fechas: {todo.fecha.min()} a {todo.fecha.max()}", f"loterias: {ks}",
                f"Anguila y Americanas a escribir: {len(nn)}"]) + "\n")
        except Exception as e:
            print("Aviso diagnóstico:", e)
        guardar(res)
    except KeyError:
        print("Falta la variable L1_CSV_URL (ver instrucciones al inicio del archivo)."); sys.exit(1)
    except Exception as e:
        print("ERROR:", e); sys.exit(1)
