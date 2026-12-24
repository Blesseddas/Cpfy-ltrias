# QHLN · Revisión del proyecto

**Corte de referencia** del 23 de diciembre de 2026. Revisión de [Blesseddas/Cpfy-ltrias](https://github.com/Blesseddas/Cpfy-ltrias/tree/1d9fe65fff2f7a6aa9606bed805523b6198cc9ea) en la rama local `rediseno/experiencia-qhln`. Se incorporó la actualización de `hoy.json` publicada mientras se hacía la revisión. La otra carpeta local de trabajo, con 176 cambios en el momento de la inspección, quedó intacta.

## Segunda revisión · Interfaz, cuadre e informes

El cierre consolidado en [3bbbee3](https://github.com/Blesseddas/Cpfy-ltrias/commit/3bbbee33c9d54712b274b717e8aea6bf887a6349) contiene 21.419 registros activos y 29 resultados para el 23 de diciembre. Se conservaron todos los archivos de datos del robot. Los conteos de la primera revisión más abajo corresponden al corte anterior.

El reloj distingue el cierre de ventas de la hora de sorteo. El pie incorpora controles de movimiento y respeta la reducción de animaciones. La lista presenta los 25 números en cinco columnas y muestra el gasto, el premio y el saldo por fila y acumulados. Si un resultado previo deja incierto el cálculo de una fila, se admite el importe real del comprobante.

En un caso simulado con 25 números y 15 sorteos, RD$60,625 planificados incluyen RD$30,375 pendientes y RD$30,250 liquidados. Con RD$26,140 en premios el saldo parcial es de −RD$4,110. Esa combinación sirve como prueba de regresión. Para certificar un cierre personal hacen falta sus importes y resultados definitivos.

Pasaron 16 pruebas Python y 23 de JavaScript. Se descargaron en Chrome 12 PDF de prueba y se verificó la exportación del cuadre sin conexión. La tabla y el panel coincidieron al registrar la misma selección en un perfil temporal. No se realizaron descargas de cuentas personales ni envíos a GitHub. Las pruebas de escritorio y móvil simulado no sustituyen la comprobación posterior al despliegue.

## Primera revisión · Qué cambió para quien usa la página

| Tarea | Experiencia revisada |
|---|---|
| Encontrar el último resultado | La portada abre con los tres premios reales del corte, el nombre del sorteo y la hora de República Dominicana. Las flechas recorren los demás resultados. |
| Encontrar una quiniela | Búsqueda con o sin tildes, filtro por región, favoritos guardados y cambio de fecha. Se distinguen archivo, datos preliminares y copia local. |
| Revisar estadísticas en el teléfono | Las tablas largas se abren con cuatro filas y se pueden expandir. La cuadrícula permite consultar un número con el ratón o el teclado. |
| Ver los propios datos | El panel inicia con el registro del navegador. El ejemplo tiene entrada y salida visibles, permanece en memoria y no modifica las jugadas. |
| Editar y consultar en dos pestañas | La vista deja de reescribir montos al cambiar parámetros. Se conservan las tarifas y se comprueba si el registro cambió antes de escribir. |
| Volver sin conexión | Tras la carga web inicial, la caché conserva las páginas y los resultados. Las consultas repetidas no generan una copia por cada minuto. |

## Hallazgos con mayor impacto

### 1. Los importes y las confirmaciones requerían controles

Cambiar una vista podía cambiar lo que se había registrado. La herramienta ahora pide actualizar de forma explícita, conserva tarifas y evita liquidar con datos provisionales. Se probó que dos pestañas respetan ediciones y borrados. Un palé o una tripleta antiguos sin desglose suficiente requieren revisión manual. No se inventan importes ni combinaciones.

### 2. Una comparación retrospectiva podía parecer un registro previo

La lista de la semana del 6 de diciembre cambió el día 9. La [revisión del repositorio](https://github.com/Blesseddas/Cpfy-ltrias/commit/6e066d8b85977b56061fe266146d41198cfa903c) produjo una diferencia de 56 a 61 apariciones para los mismos 203 sorteos. La interfaz identifica este caso como retrospectivo. El generador conserva las semanas fijadas aunque cambie el número de sorteos y se detiene si las dos copias discrepan.

En la lista diaria del 23 de diciembre se observaron tres sustituciones entre 25 números al comparar versiones de Git, entre ellas [esta versión del archivo](https://github.com/Blesseddas/Cpfy-ltrias/blob/8e189965762b785288964bd52ab6bf8b2b376513/lista.json). Las nuevas ejecuciones guardan cada cambio en `datos/listas.jsonl`. El registro comienza con la primera ejecución nueva. Se conserva la hora de observación y se distingue la copia heredada de las generadas. Un cambio de lista por sí solo no acredita que los usuarios vieran una u otra versión. Las estadísticas describen el pasado.

### 3. La procedencia de algunas filas necesita revisión

Se leyeron **22.329 filas**. Hay **21.407 registros** en los 29 sorteos activos sin duplicados de fecha y sorteo ni números inválidos en el corte. Los 922 restantes corresponden a LoteDom Día, LoteDom Noche y Real Noche, fuera del catálogo actual de GitHub.

Al separar los nombres por comas y barras verticales y eliminar repeticiones, el total difiere de la columna `Fuentes` en **77 filas**, 75 activas y 2 fuera del catálogo. Hay 66 casos con dos fuentes declaradas frente a tres nombres distintos y 11 con tres frente a dos. Es una diferencia de procedencia. Por sí sola no demuestra que los premios sean incorrectos. La importación nueva distingue fuentes por nombre. Se dejó el CSV histórico intacto.

### 4. Una actualización incompleta podía dejar archivos de distintas versiones

La generación se realiza en un directorio temporal. Se comprueban las salidas y se conserva respaldo por archivo durante la sustitución. Si se produce un error de escritura controlado, se revierten los reemplazos anteriores. Un corte abrupto de alimentación durante la sustitución de varios archivos sigue requiriendo comprobación. Las automatizaciones señalan errores de recolección y reintentos agotados. Un lote válido con advertencias puede guardarse y dejar una alerta visible. El cierre mensual detecta también días enteros sin filas.

## Pruebas realizadas

- Pasaron 16 pruebas de Python y 13 de JavaScript, con casos de rechazo de entradas, reversión de escritura, integridad de semanas, avisos, pausa, cobros, borrado y edición concurrente.
- Dos reconstrucciones en carpetas temporales con el histórico del repositorio mantuvieron los 21.407 registros, las listas, los resultados recientes y las semanas. La segunda incluyó el nuevo archivo de versiones.
- Se comprobó la navegación en Chrome con perfiles temporales y anchos de 320, 390, 768, 1100 y 1460 píxeles. Se probaron la búsqueda, los filtros, favoritos tras recargar, fecha, acceso de mayores de edad, ocho enlaces directos, cuadrícula, tablas móviles y demostración.
- La portada mostró 29 resultados al abrirla como archivo y también tras recargar sin red. Las otras cuatro páginas abrieron sin conexión tras visitar el sitio. Ocho consultas de `hoy.json` dejaron una entrada de caché.
- En el corte de prueba, el histórico consolidado del 23 de diciembre incluye 17 resultados y el archivo de la jornada contiene 29. Los 17 compartidos coinciden. La portada incorpora los 12 adicionales sin modificar las estadísticas históricas.

## Prioridades antes de publicar

1. **Reconciliar la otra carpeta de trabajo.** Revisar si se quieren recuperar los tres sorteos fuera del catálogo y qué cambios locales siguen vigentes. No reemplazar el proyecto entero con el ZIP sobre esa carpeta.
2. **Revisar las 77 filas de fuentes.** Contrastar nombres con las importaciones originales y documentar las correcciones. Publicar la trazabilidad antes de atribuir una verificación a varias fuentes.
3. **Probar la entrega en un entorno web de revisión.** Volver a probar los PDF en el sitio publicado y verificar los recolectores en vivo, y ejecutar los tres flujos de GitHub Actions. La configuración de envío de notificaciones está vacía en `avisos.js`. Solo se probó la lógica local de avisos.
4. **Después de la revisión visual**, comprobar el sitio en un móvil físico y medir tiempo hasta ver resultados, búsquedas sin coincidencias y errores de actualización. No hay un estudio que permita cuantificar una mejora de diez veces.

El rediseño y las pruebas se realizaron localmente. No se publicaron cambios, no se activaron servicios de pago y no se tocaron registros personales.
