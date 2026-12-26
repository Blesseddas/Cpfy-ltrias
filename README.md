# QHLN · Quinielas de República Dominicana

Sitio estático con un catálogo de 29 sorteos de República Dominicana, Anguila y Estados Unidos. Permite buscar resultados, consultar estadísticas y llevar un registro personal en el navegador. Los datos históricos describen lo que ocurrió. No garantizan premios.

## Acceso con cuenta en pruebas

La versión de prueba mantiene los resultados abiertos y pide una cuenta con correo confirmado para entrar a Herramientas y Mi panel. El alta y la entrada funcionan mediante un enlace de Supabase. El registro personal permanece en el navegador y se separa por cuenta. La campana y el asistente local están disponibles desde Resultados.

Para probar el control de acceso, sigue [la configuración de cuentas](cuentas/README.md) y sirve únicamente el directorio `publico` que genera el constructor. Las fuentes de este repositorio son públicas. Las pruebas con usuarios simulados se ejecutan con `python -B cuentas/prueba_navegador.py`. Antes de activar Pages con cuentas, verifica el registro por correo con un usuario externo al equipo, la entrada en las dos secciones y el cierre de sesión.

## Abrir la versión de desarrollo sin control de acceso

Con los archivos juntos, abre [index.html](index.html) para consultar la copia incluida. La etiqueta «Copia local» indica que la vista no está recibiendo actualizaciones en directo. Usa la fecha visible para identificar el corte.

Para revisar las pantallas originales en tu equipo, abre una terminal en esta carpeta y ejecuta lo siguiente con Python 3.12.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Entra en [la portada local](http://127.0.0.1:8080/). Con HTTP local o HTTPS el navegador puede actualizar datos y guardar páginas para consultar después sin conexión. La primera visita necesita el sitio disponible. Detén el servidor con Ctrl+C. El almacenamiento es independiente por navegador y dirección. Cambiar de archivo local a servidor no traslada el registro.

- **Resultados** muestra la fecha del sorteo, los tres premios, un calendario, filtros y favoritos. Pulsa / para buscar por nombre o número.
- **Herramientas** abre [estadísticas](app.html) y permite consultar [lista](app.html#lista), [plan](app.html#plan), [palé](app.html#pale), [tripleta](app.html#tripleta), [semana](app.html#semana), [aciertos](app.html#aciertos), [búsqueda](app.html#buscar) y [PDF](app.html#pdf). Acceso para mayores de 18 años.
- **Mi panel** abre [el registro](dashboard.html). «Ver demostración» usa ejemplos en memoria. Salir de la demostración vuelve a los registros del dispositivo. Guarda cada cambio de importes de forma explícita. Una jugada antigua sin detalle suficiente puede permanecer pendiente.

## Consultar y revisar el cuadre

En **Herramientas → Lista**, cada fila distingue las cifras de esa quiniela y los acumulados. El balance resta el gasto liquidado de los premios confirmados. El gasto planificado incluye los importes conocidos a la espera de resultado. Cuando faltan montos o resultados, se indica «Balance parcial». Una fila sin importe puede completarse con el monto real por número. Se conserva la alerta de gasto alto.

El botón **Ver primera pendiente** lleva a la causa que falta revisar. Los resultados preliminares se excluyen de la liquidación. Guarda los cambios de la lista con **Actualizar registro** antes de comparar con Mi panel. Selecciona el mismo período y comprueba las demás herramientas incluidas en el panel.

**Descargar PDF → Cuadre del día en PDF** genera la tabla con importes y acumulados. Los informes por día, siete días o mes son estadísticos. La pantalla de historial usa los filtros elegidos al exportar. Los PDF se generan en el navegador. El archivo local `corte-local.js` mantiene disponibles los datos de consulta del último lote.

## Cómo se actualiza

| Archivo | Función |
|---|---|
| `horas.js` | Horarios locales y variaciones por domingo y horario de verano en Estados Unidos. |
| `hoy.json`, `vivo.js` | Resultados recientes y complemento preliminar de la segunda fuente. Un dato preliminar no debe cerrar una jugada. |
| `datos/quinielas.csv` | Histórico consolidado. La clave de cada fila es fecha y sorteo. |
| `actualizar_loterias.py`, `publicacion.py` | Validan entradas, preparan archivos temporales y reemplazan los archivos de destino al terminar. |
| `plantilla_app.html` | Fuente de la pantalla de estadísticas. El generador inserta los datos en `__DATA__` para producir `app.html`. |
| `index.html`, `portada.js`, `portada.css` | Portada y copia de consulta. El generador mantiene las cifras y el bloque `portada-base`. |
| `recientes.json`, `lista.json` | Archivo reciente y última lista calculada. El corte diario puede adelantarse al histórico. |
| `datos/listas.jsonl` | Versiones observadas a partir de la primera ejecución nueva. La hora UTC registra cuándo se observó la versión, sin acreditar su publicación. |
| `datos/semana.json`, `datos/semanas.json` | Semana activa y archivo de semanas fijadas. Un conflicto entre copias detiene el lote. |
| `centro.js`, `centro.css`, `bandeja.js` | Campana de confirmados y soporte en las tres pantallas. Las preferencias y los identificadores de lectura son locales. |
| `soporte.js` | Clasificador local de consultas en español (vecinos cercanos y TF-IDF), respuestas revisables y consulta de sorteos recientes. El chat solo vive en memoria. |
| `sw.js`, `avisos.js` | Caché y avisos opcionales del dispositivo. El servicio de envío con la página cerrada está sin configurar. |

### Pruebas y mantenimiento

Instala las dependencias de Python en un entorno aislado. Se recomienda Node.js 22 para las pruebas del navegador simulado. Desde la raíz del repositorio se ejecutan sin consultar las fuentes externas.

```sh
python -m pip install pandas numpy scipy
python -m unittest discover -s tests
node --test tests/registro.test.cjs tests/portada.test.cjs tests/cuadre.test.cjs tests/informes.test.cjs
```

Para regenerar los archivos derivados sin importar nuevos CSV, ejecuta `python actualizar_loterias.py --solo-app` en una copia de trabajo. Este proceso también aplica las correcciones configuradas y puede escribir el seguimiento. Para importar datos de `nuevos/`, usa `python actualizar_loterias.py`. Examina los cambios y los avisos antes de publicar. El código 2 indica que el lote terminó con incidencias que revisar. Un fallo de generación impide su publicación normal.

### Automatizaciones previstas en GitHub

- `hoy.yml` intenta renovar el archivo diario a los minutos 13 y 43 de las horas programadas, desde las 08:13 hasta la 01:43 siguiente, hora dominicana.
- `diario.yml` tiene horarios de 23:30, 03:30 y 07:30 en República Dominicana. Ejecuta pruebas, consulta EnLotería y Lotería de la 1 y reconstruye la aplicación. Para el CSV de la segunda fuente se configura la variable de repositorio `L1_CSV_URL` con la dirección del [archivo de datos abiertos](https://loteriadela1.com/datos-abiertos).
- `mensual.yml` programa el cierre para el día 1 a las 05:15 en República Dominicana. Genera la copia del mes, los indicadores de calidad y la bitácora.

Los horarios son objetivos de ejecución. Revisa el resultado de cada flujo en Actions. La campana funciona dentro de QHLN. Al autorizar los avisos del dispositivo se notifican nuevas confirmaciones durante el uso. La primera lectura sirve de referencia. En modo local se utiliza el corte incluido. El envío con la página cerrada requiere un servicio adicional. Los PDF usan la biblioteca local jsPDF 4.2.1 de la carpeta vendor, con su licencia MIT.

Datos procedentes de EnLotería, [Lotería de la 1](https://loteriadela1.com/datos-abiertos) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) y Datos Abiertos RD, según los archivos del proyecto. Verifica cualquier resultado con el operador correspondiente. Consulta [la revisión y los pendientes](REVISION.md).
