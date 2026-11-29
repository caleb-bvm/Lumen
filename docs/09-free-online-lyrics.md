# Catálogo gratuito de alabanzas · 16 de septiembre de 2026

## Uso

1. Abre **Alabanzas → Buscar catálogo gratis**.
2. Escribe el título o artista y pulsa **Buscar catálogo**. No se consulta mientras escribes.
3. Elige una grabación: compara artista, álbum y duración. Las versiones instrumentales o sin letra no se pueden importar.
4. Revisa la letra y pulsa directamente **Revisar y preparar para el culto**. Desde el 22 de septiembre no hay casilla de confirmación ni bloqueo previo. Acceso gratuito al catálogo no concede una licencia: se conserva la fuente y el dato de derechos queda **Sin especificar**, editable y sin bloquear el guardado.
5. Pulsa **Revisar y preparar para el culto**. En el editor puedes corregir texto, marcar [Verso 1], [Coro], [Puente] y ordenar/repetir partes.
6. **Guardar y añadir al culto** conserva la alabanza en la biblioteca y crea un momento listo para proyectar. Todavía no modifica la salida. Pulsa **Proyectar** cuando estés listo.

Si vuelves a importar el mismo registro, se abre la copia ya guardada para revisar tus cambios, sin duplicarla en la biblioteca. Añadir al culto sí crea otro momento si lo solicitas otra vez. Cancelar el editor no guarda la letra.

## Alcance y límites

Se utiliza la API pública de LRCLIB, que actualmente no requiere registro ni clave y no cobra por consulta. Es un catálogo comunitario, no un buscador de toda la web: busca por título, artista o álbum, no por frases dentro de las letras. Devuelve hasta 20 resultados; puede faltar una alabanza o haber versiones diferentes e inexactas. Su disponibilidad no depende de Lumen.

Se respetan las secciones indicadas en la fuente, traduciendo etiquetas comunes en inglés. Se conservan el orden y las repeticiones; la fuente sincronizada LRC solo se usa si no hay letra plana y sus marcas de tiempo no se proyectan. Los tiempos repetidos se expanden en orden. Sin etiquetas, los párrafos se muestran como **Estrofa N · revisar**, sin adivinar cuál es el coro. No se usa IA, no se inventan letras y no se garantiza un arreglo correcto sin revisión. Si todo viene en un único bloque, se conserva así y el editor permite marcar secciones; la paginación existente reparte el contenido en diapositivas.

Si el catálogo falla o no tiene coincidencias, se ofrece un enlace a DuckDuckGo en otra pestaña. Ese enlace no importa letras: puedes pegar manualmente una letra autorizada mediante **Nueva alabanza**. La búsqueda local sigue disponible sin conexión. Las canciones ya guardadas funcionan offline.

Gemini queda aparte, dentro de **Asistente Gemini (opcional, puede tener costo)**. El catálogo nuevo no lo invoca y no requiere su clave. No se borró ni se modificó la clave existente.

## Privacidad y protección

**Actualización para Netlify:** en dominios públicos la consulta se realiza directamente desde el navegador usando la API CORS de LRCLIB, sin `/api/lyrics/status` ni dependencia de la Mac. Se omiten cookies, credenciales y Referer, se identifica Lumen con `X-User-Agent`, se limita la respuesta a 4 MB y se valida el contenido. La consulta y la dirección IP de conexión son visibles para el proveedor. Los límites y la caché son por página; si el proveedor no expone Retry-After al navegador, se espera al menos un minuto ante 429/503. El flujo local descrito abajo se conserva en localhost. [Publicación y límites gratuitos](10-netlify-free.md).

- Solo se transmite a LRCLIB la consulta enviada expresamente por el operador. No se envían biblioteca, notas, medios ni claves.
- Servidor local, origen y Host verificados, sesión CSRF actualizada, consulta de 3–200 caracteres, sin URL de proveedor configurable ni redirecciones remotas.
- Petición identificada como LumenChurch con versión y URL local de la aplicación. No se publica contenido en LRCLIB.
- Una consulta remota simultánea, seis por minuto, caché temporal de hasta diez consultas durante cinco minutos, sin reintentos automáticos. Se respeta la espera solicitada por el proveedor con límite de una hora. Un 503/429 produce un aviso, no una letra vacía ni un falso éxito.
- Límite remoto de 4 MB y tiempos de espera; respuesta validada. Texto renderizado por React, sin HTML remoto ejecutable.
- Los resultados no se escriben en disco hasta guardar desde el editor; solo las canciones importadas entran en la biblioteca y sus respaldos. La caché del catálogo está en memoria y no se almacena en el service worker.
- El origen LRCLIB y su ID se conservan en la procedencia. La confirmación del usuario no verifica ni compra licencias.

## Comprobación real

La primera petición de prueba recibió un 503 del proveedor. Una consulta posterior a través del servidor de Lumen devolvió 20 versiones de «Sublime gracia», 19 con letra disponible. Se inspeccionaron únicamente estado y cantidades; no se guardaron esas letras ni se enviaron al proyector. Los recorridos de importación/proyección usan textos originales de prueba y un navegador aislado.

Referencia técnica: [documentación oficial de LRCLIB](https://lrclib.net/docs).

Verificación: compilación completada, 69 pruebas unitarias y 34 recorridos de navegador aprobados. Incluyen origen/CSRF, límites, esperas del proveedor, cancelación por timeout, caché, etiquetas y orden de letras, LRC con repeticiones, revisión y permisos, importación sin cambiar la salida, proyección posterior y persistencia offline. Se revisó una captura de la interfaz con texto original de prueba. No se borraron canciones del usuario ni se modificó la clave de Gemini.
