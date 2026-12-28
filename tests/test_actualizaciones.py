"""Ejecutar desde la raíz con python -m unittest discover -s tests. Sin red."""
import csv
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pandas as pd

import actualizar_loterias as U
import mensual
import publicacion
import recolectar_enloteria as E
import recolectar_loteriadela1 as L
import resultados_hoy as vivo


DIA = "2025-04-01"
S = "Real Día"
FILA = [DIA, S, "00", "08", "99"]
BASE = FILA + ["Una fuente", "1", "A"]


def escribir(ruta, columnas, filas):
    with open(ruta, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(columnas)
        w.writerows(filas)


class Actualizaciones(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(tmp.name)
        Path("datos").mkdir()
        Path("nuevos").mkdir()
        escribir(U.BASE, U.COLS, [BASE])
        escribir(U.DISC, U.COLS[:5] + ["Confianza", "Evidencia"], [])

    def lote(self, *filas):
        escribir("nuevos/lote.csv", U.COLS[:5] + ["Fuente"], filas)

    def test_catalogo_y_separadores(self):
        self.assertEqual(len(U.SORTEOS), 29)
        self.assertEqual(set(E.MAPA.values()), U.SORTEOS)
        escribir(U.BASE, U.COLS, [FILA + ["Coincide entre fuentes", "3", "A, A | B"]])
        self.lote(FILA + ["B"])
        U.importar()
        self.assertEqual(list(U.leer(U.BASE).iloc[0]), FILA + ["Coincide entre fuentes", "2", "A, B"])

    def test_discrepancia_reimportada_y_cerrada(self):
        contradiccion = FILA[:4] + ["55", "B"]
        for _ in range(2):
            self.lote(contradiccion)
            U.importar()
        self.assertEqual(U.leer(U.BASE).iloc[0].Primero, "")
        self.assertEqual(len(U.leer(U.DISC)), 2)
        self.lote(FILA + ["A"], FILA + ["B"])
        U.importar()
        self.assertEqual(U.leer(U.BASE).iloc[0].Primero, "00")
        self.assertFalse((U.leer(U.DISC).Confianza == "Pendiente").any())
        self.assertEqual(len(list(Path("nuevos/procesados").glob("*.csv"))), 2)

    def test_verificada_protegida(self):
        fila = FILA + ["Resuelta (Alta)", "2", "A | B"]
        escribir(U.BASE, U.COLS, [fila])
        self.lote(FILA[:4] + ["55", "C"])
        self.assertEqual(U.importar(), 0)
        self.assertEqual(list(U.leer(U.BASE).iloc[0]), fila)

    def test_csv_invalido_no_archiva_ni_escribe(self):
        for fila in [FILA + [""], FILA + ["A | B"], FILA[:4] + ["9", "B"],
                     ["20250401"] + FILA[1:] + ["B"], ["2999-01-01"] + FILA[1:] + ["B"]]:
            self.lote(FILA + ["B"], fila)
            with self.assertRaises(ValueError):
                U.main()
            self.assertTrue(Path("nuevos/lote.csv").exists())
            self.assertEqual(list(U.leer(U.BASE).iloc[0]), BASE)

    def test_no_publica_si_falla_generacion(self):
        self.lote(FILA + ["B"])
        with patch.object(U, "reconstruir", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                U.main()
        self.assertEqual(list(U.leer(U.BASE).iloc[0]), BASE)
        self.assertTrue(Path("nuevos/lote.csv").exists())

    def test_reversion_si_falla_segunda_salida(self):
        Path("a").write_text("original")
        original = os.replace

        def reemplazar(src, dest):
            if Path(dest).name == "b":
                raise OSError("disco")
            return original(src, dest)

        with patch("os.replace", side_effect=reemplazar):
            with self.assertRaises(OSError):
                with publicacion.preparar_lote([], ["a", "b"]):
                    Path("a").write_text("nuevo")
                    Path("b").write_text("nuevo")
        self.assertEqual(Path("a").read_text(), "original")
        self.assertFalse(Path("b").exists())

    def test_no_trunca_archivo(self):
        Path("a").write_text("original")
        with self.assertRaises(RuntimeError):
            with publicacion.archivo_atomico("a") as f:
                f.write("parcial")
                raise RuntimeError
        self.assertEqual(Path("a").read_text(), "original")

    def test_en_vivo_no_retrocede_y_conserva_parciales(self):
        with patch.object(E, "descargar", return_value=""), patch.object(E, "parsear") as parsear:
            parsear.return_value = [FILA]
            self.assertEqual(vivo.main([DIA]), 0)
            parsear.return_value = [[DIA, "Loteka Día", "01", "02", "03"]]
            self.assertEqual(vivo.main([DIA]), 0)
            anterior = Path("hoy.json").read_bytes()
            self.assertEqual(len(json.loads(anterior)["r"]), 2)
            for filas in [[FILA[:4] + ["66"]], [FILA, FILA[:4] + ["66"]], [],
                          [["2025-03-31"] + FILA[1:]]]:
                parsear.return_value = filas
                self.assertEqual(vivo.main([filas[0][0] if filas else DIA]), 1)
                self.assertEqual(Path("hoy.json").read_bytes(), anterior)

    def test_en_vivo_separa_conflictos_y_novedades(self):
        with patch.object(E, "descargar", return_value=""), patch.object(E, "parsear") as parsear:
            parsear.return_value = [FILA]
            self.assertEqual(vivo.main([DIA]), 0)
            parsear.return_value = [FILA[:4] + ["66"], [DIA, "Loteka Día", "01", "02", "03"]]
            self.assertEqual(vivo.main([DIA]), 2)
            self.assertEqual(json.loads(Path("hoy.json").read_bytes())["r"],
                             {S: FILA[2:], "Loteka Día": ["01", "02", "03"]})

    def test_segunda_fuente_conserva_versiones(self):
        with self.assertRaises(ValueError):
            L.guardar(pd.DataFrame())
        f = dict(fecha=DIA, loteria_key="real", juego_nombre="Quiniela", sesion="dia",
                 posicion_1="00", posicion_2="08", posicion_3="99")
        with patch.object(L, "hoy_rd", return_value=U.dt.date.fromisoformat(DIA)):
            L.guardar(L.procesar(pd.DataFrame([f, f, dict(f, posicion_3="44")])))
        self.assertEqual(len(U.leer(f"nuevos/{DIA}_loteriadela1.csv")), 2)

    def test_cierre_detecta_dias_vacios_y_discrepancias(self):
        q = pd.DataFrame([BASE, ["2025-04-03", S, "", "", "", "Discrepancia", "2", "A, B"]], columns=U.COLS)
        c = mensual.calidad(q, {S}, "2025-04")
        self.assertEqual(c["dias_incompletos"], {"2025-04-02": 0, "2025-04-03": 0})
        self.assertEqual((c["discrepancias"], c["numeros_invalidos"]), (1, 0))

    def test_portada_sin_conexion(self):
        ruta = Path("index.html")
        ruta.write_text('<script id="portada-base" type="application/json">{}</script>')
        rec = {DIA: {"</script>": FILA[2:]}}
        U.sincronizar_portada(dict(total=1, desde=DIA, actualizado=DIA, aci={"rec": rec}))
        texto = ruta.read_text().split(">", 1)[1].split("</script>")[0]
        self.assertEqual(json.loads(texto), rec)
        self.assertNotIn("<", texto)

    def test_copia_incluye_solo_novedades_validas_del_mismo_corte(self):
        a, b, c = U.ORD_29[:3]
        ruta = Path("index.html")
        ruta.write_text('<script id="portada-base" type="application/json">{}</script>')
        rec = {DIA: {a: ["02", "01", "00"]}}
        datos = dict(total=1, desde=DIA, actualizado=DIA, aci={"rec": rec})
        extra = ["88", "11", "04"]
        for dia, pre in [(DIA, []), ("1998-04-12", []), (DIA, [b])]:
            Path("hoy.json").write_text(json.dumps(dict(fecha=dia, pre=pre,
                r={a: extra, b: extra, c: ["00", 4, "00"], "otro": extra})))
            U.sincronizar_portada(datos)
            copia = json.loads(ruta.read_text().split(">", 1)[1].split("</script>")[0])
            esperado = {a: ["02", "01", "00"]}
            if dia == DIA and not pre:
                esperado[b] = extra
            self.assertEqual(copia[DIA], esperado)
            self.assertEqual(rec[DIA], {a: ["02", "01", "00"]})

    def test_top25_conserva_el_orden_y_los_numeros_archivados(self):
        ranking = [f"{i:02d}" for i in range(100)]
        archivo = ["98", "02", "54", "87", "09", "00", "31", "49", "01", "06"]
        esperado = [x for x in ranking if x not in archivo]
        extra = U.ampliar_top(ranking, archivo)
        self.assertEqual(extra[:20], "".join(esperado[:10]))
        self.assertEqual(extra, "".join(esperado[:15]))
        self.assertEqual(U.ampliar_top(ranking, archivo + esperado[:10]), "".join(esperado[10:15]))
        self.assertEqual(U.ampliar_top(ranking[:3], archivo), "")

    def test_ampliar_catalogo_no_cambia_semanas_y_una_colision_detiene_el_lote(self):
        antigua = dict(inicio="2025-03-23", fijado="2025-03-22", nq="13-hist",
                       numeros=[f"{i:02d}" for i in range(10)])
        semana = dict(antigua, inicio="2025-03-30", fijado="2025-03-29")
        Path(U.SEMS).write_text(json.dumps([antigua, semana]))
        Path(U.SEM).write_text(json.dumps(semana))
        q = U.resultados_validos(U.leer(U.BASE))
        with patch.object(U.A, "puntuar", return_value=pd.DataFrame(index=["21","22","23","24","25"])):
            _, guardada = U.seguimiento(q, [S])
        self.assertEqual(guardada["numeros"], semana["numeros"])
        U.historial_semanas(q, guardada)
        self.assertEqual(json.loads(Path(U.SEMS).read_text()), [antigua, semana])
        with self.assertRaises(ValueError):
            U.historial_semanas(q, dict(semana, numeros=["55"] + semana["numeros"][1:]))
        with self.assertRaises(ValueError):
            U.verificar_semana(dict(semana, numeros=["55"] * 10))

    def test_versiones_diarias_retienen_cambios_sin_repetir_una_ejecucion(self):
        uno = dict(para=DIA, listas={"um":["01","02"]})
        dos = dict(para=DIA, listas={"um":["01","03"]})
        for version in [uno, uno, dos, dos, uno]:
            U.guardar_version(version, "generada")
        filas = Path(U.VERSIONES).read_text(encoding="utf-8").splitlines()
        self.assertEqual([json.loads(f)["lista"] for f in filas], [uno, dos, uno])

    def test_generacion_completa_con_datos_sinteticos(self):
        inicio = U.dt.date(2024, 12, 1)
        filas = [[(inicio + U.dt.timedelta(days=i)).isoformat(), S, f"{i % 90:02d}", "11", "98",
                  "Una fuente", "1", "A"] for i in range(150)]
        escribir(U.BASE, U.COLS, filas)
        Path("plantilla_app.html").write_text("__DATA__")
        Path("index.html").write_text('<script id="portada-base" type="application/json">{}</script>')
        with patch("builtins.print"):
            self.assertEqual(U.main(), 2)  # muestra deliberadamente incompleta y antigua
            with patch("sys.argv", ["mensual.py", "2025-03"]):
                mensual.main()
        datos = json.loads(Path("app.html").read_bytes())
        self.assertEqual(datos["total"], 150)
        self.assertEqual(datos["aci"]["rec"], json.loads(Path("recientes.json").read_bytes()))
        self.assertEqual(datos["actualizado"], json.loads(Path("lista.json").read_bytes())["base"])
        self.assertEqual(len(U.leer("datos/historico/2025-03.csv")), 31)
        self.assertEqual(len(U.leer("datos/historico/metodo.csv")), 1)
