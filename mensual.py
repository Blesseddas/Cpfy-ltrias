"""Cierre mensual de QHLN: guarda su propia base de datos.

Corre el día 1 de cada mes (mensual.yml) y hace tres cosas, sin tocar el robot diario:
1. Copia del mes anterior: datos/historico/AAAA-MM.csv (solo los 29 sorteos de QHLN).
2. Revisión de calidad: datos/calidad.json (días incompletos, repetidos, números inválidos).
3. Bitácora del método: datos/historico/metodo.csv, una fila por mes con la prueba hacia atrás
   (cuántas veces acertó el método frente al azar). Es el historial propio de QHLN sobre sí mismo.
"""
import json
import sys
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

import agente_loteria as A
from publicacion import hoy_rd, preparar_lote

BASE = Path("datos/quinielas.csv")
HIST = Path("datos/historico")
ORD_29 = None   # el listado de los 29 sorteos sale de actualizar_loterias.SORTEOS


def leer():
    q = pd.read_csv(BASE, dtype=str, keep_default_na=False, encoding="utf-8-sig")
    return q


def sorteos_validos(q):
    if ORD_29:
        return set(ORD_29)
    import actualizar_loterias as U   # mismo listado que usa el robot diario
    return set(U.SORTEOS)


def mes_anterior(hoy=None):
    hoy = hoy or hoy_rd()
    ult = hoy.replace(day=1) - timedelta(days=1)
    return ult.strftime("%Y-%m")


def copia_mes(q, mes, validos):
    HIST.mkdir(parents=True, exist_ok=True)
    m = q[q.Fecha.str.startswith(mes) & q.Sorteo.isin(validos)].sort_values(["Fecha", "Sorteo"])
    if m.empty:
        raise ValueError(f"Sin resultados para el cierre de {mes}")
    m.to_csv(HIST / f"{mes}.csv", index=False, encoding="utf-8")
    return len(m)


def calidad(q, validos, mes):
    q = q[q.Sorteo.isin(validos)]
    fin = q.Fecha.max()
    ini = max(q.Fecha.min(), (pd.Timestamp(fin) - pd.Timedelta(days=89)).strftime("%Y-%m-%d"))
    r = q[q.Fecha >= ini]
    dias = pd.date_range(ini, fin).strftime("%Y-%m-%d")
    premios = r[["Primero", "Segundo", "Tercero"]].apply(lambda c: c.str.fullmatch("[0-9]{2}")).all(axis=1)
    abiertas = r.Estado == "Discrepancia"
    por_dia = r[premios & ~abiertas].groupby("Fecha").Sorteo.nunique().reindex(dias, fill_value=0)
    esperado = len(validos)
    incompletos = {d: int(n) for d, n in por_dia.items() if n < esperado and d < hoy_rd().isoformat()}
    dup = int(r.duplicated(["Fecha", "Sorteo"]).sum())
    malos = int((~premios & ~abiertas).sum())
    out = dict(mes=mes, hasta=fin, sorteos_por_dia=esperado, dias_revisados=int(len(por_dia)),
               dias_incompletos=incompletos, repetidos=dup, numeros_invalidos=malos,
               discrepancias=int(abiertas.sum()), total_sorteos=int(len(q)))
    Path("datos/calidad.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return out


def bitacora(q, validos, mes):
    q = q[q.Sorteo.isin(validos) & (q.Primero != "") & (q.Tercero != "")].sort_values("Fecha")
    res, esp, n = A.backtest(q)
    fila = pd.DataFrame([dict(mes=mes, sorteos_en_base=len(q), pruebas=int(n),
                              modelo=round(float(res["modelo"]), 4), azar=round(float(res["azar"]), 4),
                              esperado=round(float(esp), 4))])
    f = HIST / "metodo.csv"
    if f.exists():
        prev = pd.read_csv(f, dtype={"mes": str})
        prev = prev[prev.mes != mes]
        fila = pd.concat([prev, fila])
    fila.to_csv(f, index=False)
    return fila.iloc[-1].to_dict()


def main():
    mes = sys.argv[1] if len(sys.argv) > 1 else mes_anterior()
    q = leer()
    validos = sorteos_validos(q)
    if date.fromisoformat(mes + "-01").strftime("%Y-%m") != mes:
        raise ValueError("Se esperaba AAAA-MM")
    from actualizar_loterias import resultados_validos
    resultados_validos(q)
    metodo = HIST / "metodo.csv"
    with preparar_lote([metodo], [HIST / f"{mes}.csv", "datos/calidad.json", metodo]):
        n = copia_mes(q, mes, validos)
        c = calidad(q, validos, mes)
        b = bitacora(q, validos, mes)
    print(f"Cierre {mes}: {n} filas guardadas; {len(c['dias_incompletos'])} días incompletos; "
          f"repetidos {c['repetidos']}; inválidos {c['numeros_invalidos']}.")
    print(f"Método {b['modelo']} vs azar {b['azar']} en {b['pruebas']} pruebas.")


if __name__ == "__main__":
    main()
