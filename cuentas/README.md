# Acceso a Herramientas y Mi panel

La versión de desarrollo y la carpeta servida a visitantes deben permanecer separadas. Publicar la raíz del proyecto expone las páginas originales aunque se añada un formulario de entrada. GitHub conserva además el historial del repositorio público. El control cubre la versión servida por QHLN y las nuevas descargas privadas. Las copias ya descargadas no se pueden retirar a distancia.

## Funcionamiento

La portada conserva Resultados, Avisos y Soporte IA. Las rutas de Herramientas y Mi panel entregan inicialmente el acceso. El cliente de Supabase usa PKCE y solicita la identidad al servidor. El servidor de Storage comprueba la sesión, el correo confirmado y los permisos al descargar cada vista. Solo acepta la operación de descarga autenticada. Una página servida con otros bytes se rechaza. Si falta la configuración, la versión generada queda cerrada.

El registro sigue en el navegador y usa un identificador separado por cuenta. No se cargan jugadas en Supabase ni se asignan datos antiguos automáticamente al primero que inicia sesión. La cuenta no cifra el almacenamiento del dispositivo. Los favoritos y permisos de notificaciones permanecen asociados al navegador. Antes de la transición hay que conservar los respaldos personales disponibles desde Mi panel. La restauración manual reemplaza los registros locales de la cuenta activa.

## Configuración

1. En el proyecto de Supabase dedicado a QHLN, habilitar el correo y su confirmación. Desactivar las sesiones anónimas. Por defecto se usa el enlace de acceso. Debe abrirse en el mismo navegador y dispositivo. Si se activan plantillas con `{{ .Token }}` tanto en registro como en inicio, usar `QHLN_CORREO_CODIGO=1`. El remitente de prueba solo entrega mensajes a miembros del proyecto. Configurar [un remitente SMTP propio](https://supabase.com/docs/guides/auth/auth-smtp) y verificar el envío a una cuenta externa antes de abrir el registro al público.
2. Agregar en Auth las URL exactas de retorno de la portada y las dos páginas. Para GitHub Pages son `https://blesseddas.github.io/Cpfy-ltrias/`, `https://blesseddas.github.io/Cpfy-ltrias/index.html`, `https://blesseddas.github.io/Cpfy-ltrias/app.html` y `https://blesseddas.github.io/Cpfy-ltrias/dashboard.html`. En pruebas, añadir temporalmente los equivalentes del origen local utilizado y retirarlos al terminar.
3. Aplicar la migración `001_acceso.sql` una sola vez. No exponer el esquema privado en la API. Confirmar en Storage que el bucket es privado y que los usuarios sin cuenta, las sesiones anónimas y las cuentas sin confirmar no pueden descargar, listar, firmar ni escribir archivos.
4. Configurar la URL del proyecto en `QHLN_SUPABASE_URL` y la clave publicable en `QHLN_SUPABASE_PUBLISHABLE_KEY`. Habilitar `QHLN_GOOGLE=1` únicamente después de configurar Google en Supabase y probar su retorno. La clave `QHLN_SUPABASE_SECRET_KEY` se usa solo en el paso de carga del servidor. No debe aparecer en el navegador, en el repositorio ni en el chat.
5. Con Python 3.12, ejecutar `python -B cuentas/construir.py DESTINO` desde la raíz del proyecto. DESTINO debe ser una carpeta vacía fuera del repositorio. Cargar las vistas con `python -B cuentas/subir_privados.py DESTINO`. Mantener privada la carpeta `privado` y servir solo `publico`. La prueba de navegador con Chrome y Playwright se ejecuta mediante `python -B cuentas/prueba_navegador.py`. Simula la identidad y la descarga privada.
6. Antes de cambiar la web pública, comprobar en un origen de prueba el registro real, la recepción del correo, la confirmación, los enlaces directos, la entrada a ambas vistas, un segundo perfil, el cierre de sesión y la vuelta atrás. Verificar que una sesión cerrada pierde acceso en el servidor. La prueba simulada no sustituye esta comprobación.
7. Solo tras la verificación, configurar Pages para publicar mediante GitHub Actions y activar `publicar.pages.yml` como flujo de trabajo en `.github/workflows/`. La versión debe partir del último corte del repositorio. El flujo conserva el resto de automatizaciones y construye de nuevo tras sus ejecuciones. No activar el despliegue desde la raíz de una rama. Comprobar que Pages solo entrega las páginas de acceso y que no sirve las vistas originales.

Si falla una comprobación real, conservar la publicación anterior y corregir el problema en la versión de prueba.

