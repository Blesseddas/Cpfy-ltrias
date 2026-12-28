#!/usr/bin/env python3
"""
Seguimiento diario de quinielas dominicanas (Capafy AI)

Flujo diario (lo ejecuta el programador de tareas, ver README.md):
  1. Lee los resultados nuevos de la carpeta  nuevos/*.csv
       columnas: Fecha,Sorteo,Primero,Segundo,Tercero,Fuente
  2. Valida (dos dígitos, sorteo conocido, fecha válida).
  3. Une con datos/quinielas.csv sin duplicar. Si dos fuentes difieren,
     el sorteo queda como 'Discrepancia' (sin números) y se anota en
     datos/discrepancias.csv para revisión. Nunca se inventa un resultado.
  4. Recalcula estadísticas y regenera  app.html  (la app, con el historial día por día del calendario)
     y sincroniza las cifras de index.html (la portada).
  5. Escribe  lista.json  (las listas de Herramientas > Lista para mañana), para el aviso «Tu lista de hoy» del teléfono.

Uso:
  python actualizar_loterias.py            # importa + reconstruye
  python actualizar_loterias.py --solo-app # solo reconstruye la app
"""
import glob, json, math, re, sys, os, datetime as dt
import pandas as pd
from scipy import stats
from itertools import combinations
import agente_loteria as A
from pathlib import Path
from publicacion import preparar_lote, hoy_rd

BASE, DISC = "datos/quinielas.csv", "datos/discrepancias.csv"
SUG, SEM = "datos/sugerencias.csv", "datos/semana.json"
SEMS = "datos/semanas.json"   # el Top 10 de cada semana tal como se fijó, para poder ver las semanas anteriores
SCOLS = ["Fecha", "Sorteo", "Numeros", "Origen", "Generado"]
ORD_29 = ["Anguila 8 AM", "Anguila 9 AM", "Anguila 10 AM Mañanero", "Anguila 11 AM", "La Primera Día", "Anguila 12 PM", "La Suerte Día", "Real Día", "Anguila 1 PM", "Loteka Día", "Anguila 2 PM", "Nacional Gana Más", "Americanas Florida Tarde", "Anguila 3 PM", "Americanas New York Tarde", "Anguila 4 PM", "Anguila 5 PM", "La Suerte Tarde", "Anguila 6 PM", "La Primera Noche", "Anguila 7 PM", "Loteka Noche", "Anguila 8 PM", "Nacional Noche", "Leidsa Quiniela", "Anguila 9 PM", "Anguila 10 PM", "Americanas Florida Noche", "Americanas New York Noche"]
SORTEOS = set(ORD_29)   # los 29 sorteos del reporte bancario del 04-12-2026: 10 dominicanas, 15 Anguila y 4 Americanas
COLS = ["Fecha", "Sorteo", "Primero", "Segundo", "Tercero", "Estado", "Fuentes", "Nombres de fuentes"]
MIN_SUG = 10   # sorteos mínimos para dar números; con menos de A.MIN_HIST (120) la quiniela se marca "historial corto"
DIAS_HIST = 400   # días del historial día por día (D.hist) que usa el calendario de la app
# Para lista.json: el orden de hora de los 29 (ORD en plantilla_app.html), el largo de «Únicos mejor puntuados» (NU) y los nombres del menú Lista
ORD = ORD_29
NU = 25
NOMBRES = {"um": "Únicos mejor puntuados", "u": "Solo los que aparecen una vez", "r": "Los que se repiten entre quinielas",
           "t": "Todos los distintos", "ay": "Ganadores de 1ra de ayer y sus volteados", "ay3": "Ganadores de 1ra, 2da y 3ra de ayer"}


def leer(ruta):
    return pd.read_csv(ruta, dtype=str, encoding="utf-8-sig").fillna("")


def validar(n, permitidos=SORTEOS):
    try:
        fecha = dt.date.fromisoformat(n.Fecha)
    except (TypeError, ValueError):
        return False
    return (n.Fecha == fecha.isoformat() and fecha <= hoy_rd() and n.Sorteo in permitidos
            and all(re.fullmatch("[0-9]{2}", x) for x in (n.Primero, n.Segundo, n.Tercero)))


def fuentes_de(texto):
    return {f.strip() for f in re.split(r"[,|]", texto) if f.strip()}


def resultados_validos(base):
    q = base[base.Sorteo.isin(SORTEOS)]
    if q.duplicated(["Fecha", "Sorteo"]).any():
        raise ValueError("Hay resultados repetidos para la misma fecha y sorteo")
    conflicto = q.Estado == "Discrepancia"
    if q.loc[conflicto, ["Primero", "Segundo", "Tercero"]].ne("").any().any():
        raise ValueError("Una discrepancia abierta conserva premios en la base")
    q = q[~conflicto]
    if q.empty or not all(validar(r) for r in q.itertuples()):
        raise ValueError("La base está vacía o contiene fechas o premios inválidos")
    return q.sort_values("Fecha")


def aplicar_correcciones():
    """Aplica correcciones.csv (resultados verificados con una tercera fuente). Es repetible: no cambia nada si ya están aplicadas."""
    if not os.path.exists("correcciones.csv"):
        return 0
    base, disc, cor = leer(BASE), leer(DISC), leer("correcciones.csv")
    if cor.duplicated(["Fecha", "Sorteo"]).any():
        raise ValueError("Correcciones duplicadas")
    n = 0
    for r in cor.itertuples():
        if not (validar(r, SORTEOS | {"Real Noche", "LoteDom Día"}) and r.Confianza.startswith("Resuelta")
                and fuentes_de(r.Fuentes) and r.Evidencia.strip()):
            raise ValueError(f"Corrección inválida: {r.Fecha}, {r.Sorteo}")
        m = (base.Fecha == r.Fecha) & (base.Sorteo == r.Sorteo)
        fila = [r.Fecha, r.Sorteo, r.Primero, r.Segundo, r.Tercero, r.Confianza, str(len(fuentes_de(r.Fuentes))), r.Fuentes]
        if m.any() and list(base[m].iloc[0][COLS]) == fila:
            continue
        base = base[~m].reset_index(drop=True)
        base.loc[len(base)] = fila
        d = (disc.Fecha == r.Fecha) & (disc.Sorteo == r.Sorteo)
        disc.loc[d & (disc.Confianza == "Pendiente"), "Confianza"] = "Cerrada por verificación"
        disc.loc[len(disc)] = [r.Fecha, r.Sorteo, r.Primero, r.Segundo, r.Tercero, r.Confianza.split("(")[-1].strip(")"), r.Evidencia]
        n += 1
    if n:
        base.sort_values(["Fecha", "Sorteo"])[COLS].to_csv(BASE, index=False, encoding="utf-8-sig")
        disc.drop_duplicates().sort_values(["Fecha", "Sorteo"]).to_csv(DISC, index=False, encoding="utf-8-sig")
    print(f"{n} correcciones aplicadas.")
    return n


def entradas_csv():
    return sorted(glob.glob("nuevos/*.csv") + glob.glob("historial_*.csv"))


def archivar(archivos):
    carpeta = Path("nuevos/procesados")
    carpeta.mkdir(parents=True, exist_ok=True)
    for origen in map(Path, archivos):
        destino = carpeta / f"{hoy_rd()}_{origen.name}"
        i = 1
        while destino.exists() and destino.read_bytes() != origen.read_bytes():
            i += 1
            destino = carpeta / f"{hoy_rd()}_{origen.stem}_{i}.csv"
        os.replace(origen, destino)


def importar(mover=True):
    # También toma los historial_*.csv que se subieron a la carpeta principal por error; al final se guardan en nuevos/procesados
    archivos = entradas_csv()
    if not archivos:
        print("Sin archivos nuevos."); return 0
    base, disc = leer(BASE), leer(DISC)
    lotes = []
    for archivo in archivos:
        lote = leer(archivo)
        if lote.empty or not set(COLS[:5] + ["Fuente"]).issubset(lote.columns):
            raise ValueError(f"CSV vacío o incompleto: {archivo}")
        lote["Fuente"] = lote.Fuente.str.strip()
        for i, r in enumerate(lote.itertuples(), 2):
            if not validar(r) or fuentes_de(r.Fuente) != {r.Fuente}:
                raise ValueError(f"{archivo}, fila {i}: resultado o fuente inválidos")
        lotes.append(lote)
    nuevos = pd.concat(lotes, ignore_index=True)
    cambios = 0
    for (f, s), g in nuevos.groupby(["Fecha", "Sorteo"]):
        previo = base[(base.Fecha == f) & (base.Sorteo == s)]
        if len(previo) and previo.iloc[0].Estado.startswith("Resuelta"):
            continue  # resuelta con verificación externa: protegida, ninguna fuente posterior la pisa
        obs = [(r.Primero, r.Segundo, r.Tercero, r.Fuente) for r in g.itertuples()]
        if len(previo) and previo.iloc[0].Primero:
            p = previo.iloc[0]
            if not fuentes_de(p["Nombres de fuentes"]):
                raise ValueError(f"Falta la fuente del resultado anterior: {f}, {s}")
            for nf in fuentes_de(p["Nombres de fuentes"]):
                obs.append((p.Primero, p.Segundo, p.Tercero, nf))
        tripletas = {o[:3] for o in obs}
        fuentes = sorted({o[3] for o in obs})
        abierta = len(previo) and previo.iloc[0].Estado == "Discrepancia"
        if len(tripletas) == 1 and (not abierta or len(fuentes) >= 2):
            p, sg, t = next(iter(tripletas))
            estado = "Coincide entre fuentes" if len(fuentes) > 1 else "Una fuente"
            if abierta:
                pendientes = (disc.Fecha == f) & (disc.Sorteo == s) & (disc.Confianza == "Pendiente")
                disc.loc[pendientes, "Confianza"] = "Cerrada por coincidencia"
        else:
            p = sg = t = ""; estado = "Discrepancia"
            if abierta:
                fuentes = sorted(set(fuentes) | fuentes_de(previo.iloc[0]["Nombres de fuentes"]))
            for o in sorted(set(obs)):
                disc.loc[len(disc)] = [f, s, *o[:3], "Pendiente", f"Fuente {o[3]}: sin resolver"]
        fila = [f, s, p, sg, t, estado, str(len(fuentes)), ", ".join(fuentes)]
        if len(previo) == 1 and list(previo.iloc[0][COLS]) == fila:
            continue
        base = base[~((base.Fecha == f) & (base.Sorteo == s))].reset_index(drop=True)
        base.loc[len(base)] = fila
        cambios += 1
    base.sort_values(["Fecha", "Sorteo"])[COLS].to_csv(BASE, index=False, encoding="utf-8-sig")
    disc.drop_duplicates().to_csv(DISC, index=False, encoding="utf-8-sig")
    if mover:
        archivar(archivos)
    print(f"{cambios} sorteos actualizados.")
    return cambios


def seguimiento(q, sorteos):
    """Guarda los números sugeridos ANTES de cada sorteo y los compara con lo que salió.
    Origen 'Registrado' = guardado antes del sorteo. 'Retrospectivo' = lo que el método habría dado
    usando solo datos anteriores a ese día (se reconstruye una sola vez, los últimos DIAS_HIST días)."""
    ult = dt.date.fromisoformat(q.Fecha.max()); manana = ult + dt.timedelta(days=1)
    reg = leer(SUG) if os.path.exists(SUG) else pd.DataFrame(columns=SCOLS)
    nuevas = []
    # Días con resultado pero sin sugerencia guardada (una quiniela que se sumó después, o un día perdido): se reconstruyen
    # solo con los sorteos anteriores a ese día. Comprobado el 23/12/2026: la misma cuenta da los 377 registrados del 10 al 22/12.
    hay, d0 = set(zip(reg.Fecha, reg.Sorteo)), (ult - dt.timedelta(days=DIAS_HIST - 1)).isoformat()
    for s_ in sorteos:
        g = q[q.Sorteo == s_]; v = g[["Primero", "Segundo", "Tercero"]].values; fs = g.Fecha.values
        for f in sorted(set(fs)):
            if f < d0 or (f, s_) in hay:
                continue
            h = v[fs < f]
            if len(h) >= MIN_SUG:
                nuevas.append([f, s_, " ".join(A.puntuar(h).head(5).index), "Retrospectivo", ult.isoformat()])
    # Los de mañana se recalculan en cada corrida hasta que llegue el día, así incluyen todos los sorteos de hoy
    # (antes quedaban fijos con la primera corrida y a veces les faltaba el último sorteo de la noche).
    reg = reg[reg.Fecha != manana.isoformat()].reset_index(drop=True)
    for s_ in sorteos:
        h = q[q.Sorteo == s_][["Primero", "Segundo", "Tercero"]].values
        nuevas.append([manana.isoformat(), s_, " ".join(A.puntuar(h).head(5).index), "Registrado", ult.isoformat()])
    if nuevas:
        reg = pd.concat([reg, pd.DataFrame(nuevas, columns=SCOLS)], ignore_index=True)
        reg.sort_values(["Fecha", "Sorteo"]).to_csv(SUG, index=False, encoding="utf-8-sig")
    reg = reg[reg.Sorteo.isin(SORTEOS)]   # lo viejo de LoteDom y Real Noche queda en el archivo, pero no entra en la página
    res = {(r.Fecha, r.Sorteo): (r.Primero, r.Segundo, r.Tercero) for r in q.itertuples()}
    filas, tot = [], {}
    for r in reg.itertuples():
        if (r.Fecha, r.Sorteo) not in res:
            continue
        nums, rr = r.Numeros.split(), list(res[(r.Fecha, r.Sorteo)])
        h = [int(x in nums) for x in rr]
        filas.append([r.Fecha, r.Sorteo, nums, rr, h, r.Origen])
        t = tot.setdefault(r.Origen, {"n": 0, "h": [0, 0, 0]})
        t["n"] += 1
        t["h"] = [a + b for a, b in zip(t["h"], h)]
    fechas = sorted({f[0] for f in filas})[-30:]
    aci = {"dias": [f for f in filas if f[0] in fechas], "tot": tot}
    d0 = (ult - dt.timedelta(days=31)).isoformat()   # 31 días: la herramienta deja consultar hasta "30 días antes"
    sug, rec = {}, {}
    for r in reg[reg.Fecha >= d0].itertuples():
        sug.setdefault(r.Fecha, {})[r.Sorteo] = r.Numeros.split()
    for (f, s_), v in res.items():   # resultados de los 29 sorteos, también las que aún no tienen estadísticas
        if f >= d0:
            rec.setdefault(f, {})[s_] = list(v)
    aci.update(sug=sug, rec=rec)
    # Diez números fijos para toda la semana, de domingo a sábado. Se fijan con los datos hasta el sábado
    # anterior, así ninguna jugada de la semana influye en los números de esa misma semana.
    domingo = manana - dt.timedelta(days=(manana.weekday() + 1) % 7)
    # El sábado, con los primeros sorteos del día, "manana" ya es domingo: la semana nueva no se fija hasta que
    # el sábado termine (hora de Santo Domingo). Mientras tanto se sigue mostrando la semana actual.
    if domingo > hoy_rd():
        domingo -= dt.timedelta(days=7)
    sem = json.loads(Path(SEM).read_text(encoding="utf-8")) if os.path.exists(SEM) else {}
    if sem.get("inicio", "") > domingo.isoformat():   # ya se había fijado: no se vuelve atrás
        domingo = dt.date.fromisoformat(sem["inicio"])
    mismo = bool(sem) and sem.get("inicio") == domingo.isoformat()
    # Una ampliacion del catalogo no modifica una lista ya fijada.
    registro = semanas_guardadas().get(domingo.isoformat())
    if mismo:
        verificar_semana(sem)
        if registro and registro["numeros"] != sem["numeros"]:
            raise ValueError("La semana actual no coincide con el archivo. Revisar ambas copias.")
    elif registro:
        sem = registro
        Path(SEM).write_text(json.dumps(sem), encoding="utf-8")
    else:
        fijado = (domingo - dt.timedelta(days=1)).isoformat()
        qq = q[q.Fecha <= fijado]
        pt = pd.concat([A.puntuar(qq[qq.Sorteo == s_][["Primero", "Segundo", "Tercero"]].values)["puntaje"] for s_ in sorteos], axis=1)
        sem = {"inicio": domingo.isoformat(), "fijado": fijado,
               "numeros": list(pt.mean(axis=1).sort_values(ascending=False).head(10).index), "nq": f"{len(sorteos)}-hist"}
        Path(SEM).write_text(json.dumps(sem), encoding="utf-8")
    fin = (dt.date.fromisoformat(sem["inicio"]) + dt.timedelta(days=6)).isoformat()
    w = q[(q.Fecha > sem["fijado"]) & (q.Fecha <= fin) & (q.Sorteo.isin(SORTEOS))]   # la semana se sigue en los 29 sorteos
    apar = [[r.Fecha, r.Sorteo, j + 1, n] for r in w.itertuples()
            for j, n in enumerate((r.Primero, r.Segundo, r.Tercero)) if n in sem["numeros"]]
    return aci, dict(sem, fin=fin, n=len(w), apar=apar)


def verificar_semana(fila):
    nums = fila["numeros"]
    dia = dt.date.fromisoformat(fila["inicio"])
    if (dia.weekday() != 6 or dt.date.fromisoformat(fila["fijado"]) != dia - dt.timedelta(days=1)
            or not isinstance(nums, list) or len(nums) != 10
            or not all(isinstance(n, str) and re.fullmatch("[0-9]{2}", n) for n in nums)
            or len(set(nums)) != 10):
        raise ValueError("Semana registrada incorrecta. Revisar antes de continuar.")


def semanas_guardadas():
    out = {}
    if Path(SEMS).is_file():
        for fila in json.loads(Path(SEMS).read_text(encoding="utf-8")):
            verificar_semana(fila)
            if fila["inicio"] in out:
                raise ValueError("Semana duplicada en el archivo")
            out[fila["inicio"]] = fila
    return out


def ranking_semanal(q, inicio):
    """Solo sorteos anteriores al domingo. No consulta los resultados que se evaluarán."""
    anterior = q[q.Fecha < inicio]
    columnas = [A.puntuar(g[["Primero", "Segundo", "Tercero"]].values)["puntaje"]
                for _, g in anterior.groupby("Sorteo") if len(g) >= MIN_SUG]
    if not columnas:
        return []
    return list(pd.concat(columnas, axis=1).mean(axis=1).sort_values(ascending=False).index)


def ampliar_top(ranking, originales):
    """Extiende hasta 25 sin alterar el orden de los primeros 20 números."""
    restantes = max(0, 25 - len(originales))
    return "".join([n for n in ranking if n not in originales][:restantes])


def historial_semanas(q, sem):
    """Top 10 de cada semana anterior, para recorrerlas en la página. Las que el robot fijó a tiempo salen como
    registradas (t="R"); las de antes se reconstruyen con los datos hasta el sábado previo (t="X", retrospectivo).
    Empiezan cuando alguna quiniela llega a A.MIN_HIST sorteos: antes no hay datos suficientes para fijar los 10."""
    verificar_semana(sem)
    regs = semanas_guardadas()
    if sem["inicio"] not in regs:
        regs[sem["inicio"]] = {k: sem.get(k) for k in ("inicio", "fijado", "numeros", "nq")}
        Path(SEMS).write_text(json.dumps(list(regs.values())), encoding="utf-8")
    elif regs[sem["inicio"]]["numeros"] != sem["numeros"]:
        raise ValueError("Dos listas distintas para la misma semana")
    sem["extra"] = ampliar_top(ranking_semanal(q, sem["inicio"]), sem["numeros"])
    qn = sorted(SORTEOS)
    listos = [g.Fecha.iloc[A.MIN_HIST - 1] for _, g in q.groupby("Sorteo") if len(g) >= A.MIN_HIST]
    if not listos:
        return dict(q=qn, w=[])
    d = dt.date.fromisoformat(min(listos)) + dt.timedelta(days=1)
    d += dt.timedelta(days=(6 - d.weekday()) % 7)   # primer domingo con datos suficientes hasta el sábado anterior
    out = []
    while d.isoformat() < sem["inicio"]:
        fijado, fin = (d - dt.timedelta(days=1)).isoformat(), (d + dt.timedelta(days=6)).isoformat()
        ranking = ranking_semanal(q, d.isoformat())
        if d.isoformat() in regs:
            nums, t = regs[d.isoformat()]["numeros"], "R"
        else:
            nums, t = ranking[:10], "X"
        w = q[(q.Fecha > fijado) & (q.Fecha <= fin)]
        qd = [int((w.Fecha == (d + dt.timedelta(days=i)).isoformat()).sum()) for i in range(7)]
        a = [[(dt.date.fromisoformat(r.Fecha) - d).days, qn.index(r.Sorteo), j + 1, n] for r in w.itertuples()
             for j, n in enumerate((r.Primero, r.Segundo, r.Tercero)) if n in nums]
        out.append(dict(i=d.isoformat(), t=t, n=nums, qd=qd, a=a, extra=ampliar_top(ranking, nums)))
        d += dt.timedelta(days=7)
    return dict(q=qn, w=out)


def historial_dias(q):
    """Historial día por día para el calendario: los últimos DIAS_HIST días hasta el último con resultados, en texto corto.
    Por cada día (desde d0) y cada quiniela (en el orden de q): r = 1ra+2da+3ra en 6 dígitos ("------" si no hubo resultado),
    t = los 5 números que el método sugería ese día en 10 dígitos ("----------" si no hay); si hay los dos, gana el registrado."""
    qn, ult = sorted(SORTEOS), dt.date.fromisoformat(q.Fecha.max())
    dias = [(ult - dt.timedelta(days=i)).isoformat() for i in range(DIAS_HIST - 1, -1, -1)]
    res = {(r.Fecha, r.Sorteo): r.Primero + r.Segundo + r.Tercero for r in q[q.Fecha >= dias[0]].itertuples()}
    reg, sg = leer(SUG) if os.path.exists(SUG) else pd.DataFrame(columns=SCOLS), {}   # seguimiento() ya lo guardó al día
    for r in reg[reg.Fecha >= dias[0]].itertuples():   # el registrado (guardado antes del sorteo) pisa al retrospectivo
        if r.Origen == "Registrado" or (r.Fecha, r.Sorteo) not in sg:
            sg[(r.Fecha, r.Sorteo)] = "".join(r.Numeros.split())
    pr = reg[reg.Origen == "Registrado"].groupby("Sorteo").Fecha.min()   # rg: desde qué día se guardan antes del sorteo
    ok = lambda x, n: x if re.fullmatch(r"[0-9]{%d}" % n, x or "") else "-" * n   # incompleto o raro: como si no hubiera
    # Solo premios antiguos para el buscador. El calendario conserva sus 400 días.
    inicio = dt.date.fromisoformat(q.Fecha.min())
    antes = {(r.Fecha, r.Sorteo): r.Primero + r.Segundo + r.Tercero
             for r in q[q.Fecha < dias[0]].itertuples()}
    prefijo = "".join(antes.get(((inicio + dt.timedelta(days=i)).isoformat(), s), "------")
                      for i in range((dt.date.fromisoformat(dias[0]) - inicio).days) for s in qn)
    return dict(q=qn, d0=dias[0], pre=prefijo, rg=[pr.get(s, "") for s in qn], r="".join(ok(res.get((f, s)), 6) for f in dias for s in qn),
                t="".join(ok(sg.get((f, s)), 10) for f in dias for s in qn))


def reconstruir():
    q = resultados_validos(leer(BASE))
    res, esp, n = A.backtest(q)
    out, nv = {}, {}
    for s, g in q.groupby("Sorteo"):
        h = g[["Primero", "Segundo", "Tercero"]].values
        sc = A.puntuar(h)
        c = pd.Series(h.ravel()).value_counts().reindex(A.NUMS, fill_value=0)
        datos = dict(n=len(g), c=[int(x) for x in c], g=[int(sc.loc[k, "sorteos_sin_salir"]) for k in A.NUMS],
                     p=round(stats.chisquare(c.values).pvalue, 3))
        if len(g) < MIN_SUG:   # recién creada: se muestran sus datos, pero todavía sin números
            nv[s] = dict(datos, desde=g.Fecha.min(), falta=MIN_SUG - len(g))
            continue
        out[s] = dict(datos, top=list(sc.head(5).index))
        if len(g) < A.MIN_HIST:   # pocos sorteos: la página lo avisa como "historial corto"
            out[s].update(corto=True, desde=g.Fecha.min())
    aci, sem = seguimiento(q, list(out))
    semh = historial_semanas(q, sem)
    q["dow"] = pd.to_datetime(q.Fecha).dt.day_of_week
    allc = pd.concat([q[c] for c in ["Primero", "Segundo", "Tercero"]]).value_counts().reindex(A.NUMS, fill_value=0)
    pc = pd.Series([tuple(sorted(c)) for r in q[["Primero", "Segundo", "Tercero"]].values
                    for c in combinations(r, 2)]).value_counts()
    todas = [tuple(sorted(c)) for c in combinations(A.NUMS, 2)]
    dp = [round(stats.chisquare(pd.concat([q[q.dow == d][c] for c in ["Primero", "Segundo", "Tercero"]])
          .value_counts().reindex(A.NUMS, fill_value=0).values).pvalue, 2) for d in range(7)]
    D = dict(s=out, mod=round(float(res["modelo"]), 3), azar=round(float(res["azar"]), 3), esp=esp, nb=n,
             pall=round(stats.chisquare(allc.values).pvalue, 3),
             pair_p=round(stats.chisquare(pc.reindex(todas, fill_value=0).values).pvalue, 3),
             pair_top=[(a + "-" + b, int(v)) for (a, b), v in pc.head(3).items()],
             pair_exp=round(len(q) * 3 / (100 * 99 / 2), 1), dow=dp, total=len(q),
             desde=q.Fecha.min(), actualizado=q.Fecha.max(), aci=aci, sem=sem, semh=semh, nv=nv, hist=historial_dias(q))
    plantilla = Path("plantilla_app.html").read_bytes().decode("utf-8")
    if plantilla.count("__DATA__") != 1:
        raise ValueError("Se esperaba un marcador __DATA__ en la plantilla")
    html = plantilla.replace("__DATA__", json.dumps(D, separators=(",", ":"), allow_nan=False))
    Path("recientes.json").write_text(json.dumps(aci["rec"], separators=(",", ":")), encoding="utf-8")
    Path("app.html").write_bytes(html.encode("utf-8"))  # Conservar los saltos de la plantilla en Windows y Linux.
    sincronizar_portada(D)
    escribir_lista(D)
    print(f"App regenerada: {len(q)} sorteos hasta {D['actualizado']}.")


def listas_dia(D, d):
    """Las 6 listas de Herramientas > Lista para el día d, con las mismas cuentas y el mismo orden que la página
    (SC, LS, BS2, TOPS/lsFor, ayerL y ayer3L de plantilla_app.html). Las sumas van a mano, de izquierda a derecha
    (no sum() ni pandas), para dar los mismos decimales que JavaScript; los empates quedan en el orden de Object.keys."""
    dos = lambda x: re.fullmatch(r"[0-9]{2}", str(x))
    def suma(a):
        t = 0
        for x in a: t += x
        return t
    def de(a):   # desviación típica de muestra, como sd() de la página
        m, t = suma(a) / len(a), 0
        for x in a: t += (x - m) * (x - m)
        return math.sqrt(t / (len(a) - 1)) or 1
    def jk(o):   # orden de Object.keys: primero las claves tipo índice ("10".."99") de menor a mayor, luego las demás ("00".."09") en orden de llegada
        i = [k for k in o if k.isdigit() and str(int(k)) == k]
        return sorted(i, key=int) + [k for k in o if k not in i]
    S = D["s"]; ks = [k for k in ORD if k in S]
    SC, AP, BS, BS2 = {}, {}, {}, {}
    for k in ks:
        c, g = S[k]["c"], S[k]["g"]; mc, mg, a, b = suma(c) / len(c), suma(g) / len(g), de(c), de(g)
        SC[k] = [0.6 * (x - mc) / a + 0.4 * (y - mg) / b for x, y in zip(c, g)]
        for n in S[k]["top"]:
            AP[n] = AP.get(n, 0) + 1; BS[n] = max(BS.get(n, -99), SC[k][int(n)])
    for k in ks:
        for i, v in enumerate(SC[k]):
            if f"{i:02d}" not in AP: BS2[f"{i:02d}"] = max(BS2.get(f"{i:02d}", -99), v)
    t = sorted(jk(AP), key=lambda n: -BS[n])
    L = dict(u=[n for n in t if AP[n] == 1], r=sorted([n for n in t if AP[n] > 1], key=lambda n: (-AP[n], -BS[n])), t=t)
    L["um"] = (L["u"] + sorted(jk(BS2), key=lambda n: -BS2[n]))[:NU]
    # Si el top guardado para el día d no es el actual en alguna quiniela, la página ordena por puesto en el top, veces y número (lsFor)
    x = D["aci"].get("sug", {}).get(d, {})
    T = {k: x[k] if k in x else S[k]["top"] for k in ks}
    if any(T[k] != S[k]["top"] for k in ks):
        ap, rk = {}, {}
        for k in ks:
            for i, n in enumerate(T[k]): ap[n] = ap.get(n, 0) + 1; rk[n] = min(rk.get(n, 9), i)
        t = sorted(ap, key=lambda n: (rk[n], -ap[n], n))
        L = dict(u=[n for n in t if ap[n] == 1], r=sorted([n for n in t if ap[n] > 1], key=lambda n: (-ap[n], rk[n], n)), t=t)
        L["um"] = (L["u"] + L["r"])[:NU]
    # «De ayer»: resultados del día antes de d en la base histórica (D.aci.rec), sin repetir; los de 1ra con su volteado (12 → 21)
    ay = D["aci"].get("rec", {}).get((dt.date.fromisoformat(d) - dt.timedelta(days=1)).isoformat(), {})
    L["ay"], L["ay3"] = [], []
    for k in ORD:
        r = ay.get(k)
        if r and dos(r[0]):
            L["ay"] += [n for n in dict.fromkeys((r[0], r[0][::-1])) if n not in L["ay"]]
        if r and all(dos(n) for n in r):
            L["ay3"] += [n for n in dict.fromkeys(r) if n not in L["ay3"]]
    PM = {f"{i:02d}": suma([SC[k][i] for k in SC]) / len(SC) if SC else 0 for i in range(100)}   # puntaje promedio en todas las quinielas
    L["ay3"].sort(key=lambda n: -PM[n])
    return {k: L[k] for k in NOMBRES}


VERSIONES = "datos/listas.jsonl"


def guardar_version(lista, origen):
    """Conservar cambios de la lista diaria sin atribuirle una fecha de publicacion."""
    archivo = Path(VERSIONES)
    if archivo.exists():
        with archivo.open(encoding="utf-8") as f:
            ultima = None
            for linea in f:
                ultima = linea
        if ultima:
            if not ultima.endswith("\n"):
                raise ValueError("Revisar el final del archivo de listas antes de continuar")
            if json.loads(ultima)["lista"] == lista:
                return
    fila = dict(observada_utc=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
                origen=origen, lista=lista)
    with archivo.open("a", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(fila, ensure_ascii=False, separators=(",", ":")) + "\n")


def escribir_lista(D):
    """lista.json: las listas para el día siguiente al último con resultados ("para"), así sw.js arma «Tu lista de hoy» sin abrir la app."""
    base = D["actualizado"]; para = (dt.date.fromisoformat(base) + dt.timedelta(days=1)).isoformat()
    lista = dict(para=para, base=base, listas=listas_dia(D, para), nombres=NOMBRES)
    if Path("lista.json").exists():
        previa = json.loads(Path("lista.json").read_text(encoding="utf-8-sig"))
        guardar_version(previa, "previa")
    guardar_version(lista, "generada")
    Path("lista.json").write_text(json.dumps(lista, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Lista del {para} guardada en lista.json.")


def sincronizar_portada(D):
    """Actualiza en index.html las cifras marcadas con data-q="..." (total, redondo, desde, hasta) desde los datos."""
    import re
    if not os.path.exists("index.html"):
        return
    f = lambda x: x[8:10] + "/" + x[5:7] + "/" + x[0:4]
    vals = {"total": f"{D['total']:,}", "redondo": f"{round(D['total'], -2):,}", "desde": f(D["desde"]), "hasta": f(D["actualizado"])}
    h = Path("index.html").read_text(encoding="utf-8")
    for k, v in vals.items():
        h = re.sub(r'(data-q="%s"[^>]*>)[^<]*(<)' % k, lambda m: m.group(1) + v + m.group(2), h)
    # Completar la copia local con el corte de la misma fecha, sin reescribir
    # resultados del archivo ni introducir nuevos valores en las estadisticas.
    copia = {f: dict(v) for f, v in D["aci"]["rec"].items()}
    hoy = Path("hoy.json")
    if hoy.is_file():
        try:
            corte = json.loads(hoy.read_text(encoding="utf-8-sig"))
        except (ValueError, OSError):
            corte = {}
        if (isinstance(corte, dict) and corte.get("fecha") == D["actualizado"]
                and isinstance(corte.get("r"), dict) and not corte.get("pre")):
            for sorteo, numeros in corte["r"].items():
                if (sorteo in SORTEOS and isinstance(numeros, list) and len(numeros) == 3
                        and all(isinstance(n, str) and re.fullmatch("[0-9]{2}", n) for n in numeros)):
                    copia.setdefault(corte["fecha"], {}).setdefault(sorteo, numeros)
    recientes = json.dumps(copia, separators=(",", ":")).replace("<", r"\u003c")
    Path("corte-local.js").write_text("window.QHLNCorte=" + recientes + ";\n", encoding="utf-8")
    h = re.sub(r'(<script id="portada-base" type="application/json">).*?(</script>)',
               lambda m: m[1] + recientes + m[2], h, flags=re.S)
    Path("index.html").write_text(h, encoding="utf-8")
    print("Portada sincronizada:", vals)


def alarmas(base, hoy):
    """Fallos que la fecha más reciente no deja ver: una quiniela parada, una fuente caída o muchas contradicciones.
    base: datos/quinielas.csv. Devuelve la lista de avisos (vacía si todo está bien)."""
    b = base[base.Sorteo.isin(SORTEOS)]; con = b[b.Primero != ""]; out = []
    dia = lambda n: (hoy - dt.timedelta(days=n)).isoformat()
    ult = con.groupby("Sorteo").Fecha.max()
    for s in ORD_29:
        if ult.get(s, "") < dia(3):
            out.append(f"{s}: sin resultados nuevos desde {ult.get(s, 'nunca')}")
    rec = con[(con.Fecha >= dia(4)) & (con.Fecha < hoy.isoformat())]
    for f in ("EnLotería", "Lotería de la 1"):
        if not rec["Nombres de fuentes"].str.contains(f, regex=False).any():
            out.append(f"La fuente {f} no ha traído nada en los últimos 4 días")
    n = int(((b.Estado == "Discrepancia") & (b.Fecha >= dia(7))).sum())
    if n:
        out.append(f"Discrepancias pendientes en los últimos 7 días: {n}")
    return out

def main(solo_app=False):
    archivos = [] if solo_app else entradas_csv()
    salidas = [BASE, DISC, SUG, SEM, SEMS, VERSIONES, "app.html", "recientes.json", "lista.json"]
    if Path("index.html").exists():
        salidas.extend(["index.html", "corte-local.js"])
    entradas = [BASE, DISC, SUG, SEM, SEMS, VERSIONES, "lista.json", "index.html", "plantilla_app.html", "correcciones.csv", "hoy.json"]
    with preparar_lote(entradas + archivos, salidas):
        aplicar_correcciones()
        if archivos:
            importar(mover=False)
        reconstruir()
        base = leer(BASE)
        hoy = hoy_rd()
        ult = dt.date.fromisoformat(resultados_validos(base).Fecha.max())
        avisos = alarmas(base, hoy)
        atraso = (hoy - ult).days
        if atraso > 2:
            avisos.append(f"Los datos llevan {atraso} días sin actualizarse (último: {ult}).")
    if archivos:
        archivar(archivos)
    if avisos:
        print("ALERTA:\n- " + "\n- ".join(avisos))
        return 2  # lote completo, pero requiere revisión
    return 0


if __name__ == "__main__":
    sys.exit(main("--solo-app" in sys.argv))
