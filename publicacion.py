"""Preparación local de las salidas antes de reemplazar la versión publicada."""
import datetime as dt
import os
import shutil
import tempfile
from contextlib import contextmanager
from pathlib import Path


RD = dt.timezone(dt.timedelta(hours=-4))


def hoy_rd():
    return dt.datetime.now(RD).date()


@contextmanager
def archivo_atomico(ruta, **opciones):
    """Un lector nunca ve un archivo truncado si la escritura falla."""
    ruta = Path(ruta)
    with tempfile.NamedTemporaryFile(mode="w", dir=ruta.parent, delete=False, **opciones) as tmp:
        nombre = Path(tmp.name)
        try:
            yield tmp
            tmp.close()
            os.replace(nombre, ruta)
        finally:
            tmp.close()
            nombre.unlink(missing_ok=True)


@contextmanager
def preparar_lote(entradas, salidas):
    """Para los scripts de consola. Generar en una copia y publicar solo al terminar."""
    raiz = Path.cwd()
    with tempfile.TemporaryDirectory(dir=raiz, prefix=".lote-") as carpeta:
        lote = Path(carpeta)
        for ruta in map(Path, entradas):
            if ruta.is_file():
                (lote / ruta).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ruta, lote / ruta)
        try:
            os.chdir(lote)
            yield
        finally:
            os.chdir(raiz)

        rutas = list(map(Path, salidas))
        for ruta in rutas:
            if not (lote / ruta).is_file() or not (lote / ruta).stat().st_size:
                raise ValueError(f"Falta una salida válida: {ruta}")

        # Las sustituciones son atómicas por archivo. Si una falla, revertir las anteriores.
        respaldo = lote / "respaldo"
        cambiados = []
        try:
            for ruta in rutas:
                ruta.parent.mkdir(parents=True, exist_ok=True)
                if ruta.exists():
                    (respaldo / ruta).parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(ruta, respaldo / ruta)
                os.replace(lote / ruta, ruta)
                cambiados.append(ruta)
        except OSError:
            for ruta in reversed(cambiados):
                if (respaldo / ruta).exists():
                    os.replace(respaldo / ruta, ruta)
                else:
                    ruta.unlink()
            raise
