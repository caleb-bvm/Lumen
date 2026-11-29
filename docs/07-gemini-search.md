# Entrega 0.4 · Identificar alabanzas en internet

> Documento histórico. Desde el 18 de septiembre de 2026, Gemini ya no aparece en la interfaz. Continúa la búsqueda gratuita de alabanzas. La retirada del panel no borra ni revoca credenciales privadas anteriores. Consulta [la actualización actual](12-bible-direct.md).

## Clave guardada al volver a entrar · 15 de septiembre de 2026

Configuración muestra **Clave guardada en este equipo** y oculta el formulario cuando el servidor ya tiene la clave. No es necesario pegarla de nuevo al abrir Lumen. **Cambiar clave** abre un formulario vacío para reemplazarla; **Cancelar cambio** conserva la anterior. **Desconectar Gemini** pide confirmación antes de retirar la clave.

Un servidor sin conexión se muestra como **No se pudo comprobar la conexión**, no como una clave perdida. Abre el iniciador de Lumen y pulsa **Volver a comprobar**. Guardar y buscar obtienen un token de sesión actualizado, para soportar el reinicio del servidor mientras la página sigue abierta; no se repiten automáticamente búsquedas de pago.

La comprobación local encontró una clave ya guardada y reconocida por el servidor. No se cambió ni se mostró su contenido. Guardada no significa validada por Google: esa comprobación requiere una búsqueda autorizada por el usuario.

## Corrección de compatibilidad de claves

Se corrigió el rechazo local de claves que contienen puntos (incluido el formato `AQ.…`). El formulario admite hasta 2048 caracteres para evitar el recorte anterior a 200. La validación comprueba longitud y caracteres seguros para la cabecera; la autenticidad la verifica Google al buscar. Los errores de clave, modelo y consentimiento ahora se explican por separado sin incluir datos secretos.

Si una clave antigua quedó recortada y Google la rechaza, usa **Cambiar clave** para copiarla completa una sola vez. Si aparece guardada y funciona, no la reemplaces. Guardar no realiza una consulta ni comprueba permisos o facturación.

La corrección añade pruebas con una clave ficticia larga que contiene puntos, comprueba que se conserva y transmite completa al proveedor simulado y verifica mensajes específicos sin exposición de secretos. Se mantienen las comprobaciones de origen, consentimiento, permisos y cuotas.

Durante esta actualización fue necesario recuperar dependencias marcadas como `dataless` por macOS. Se reinstalaron las versiones exactas de `pnpm-lock.yaml`, sin scripts de instalación ni actualización de versiones. La instalación anterior se conserva en `node_modules-cloud-backup-20260914/`, excluida del repositorio. No se modificaron la biblioteca ni la configuración privada de Gemini.

## Alcance implementado

La búsqueda local sigue intacta. En Alabanzas hay un panel optativo para identificar una canción por nombre o frase mediante Gemini con la herramienta Google Search. La respuesta, enlaces y sugerencias de búsqueda se muestran al operador que hizo la consulta. No se importan letras, no se crea contenido en la biblioteca y no se modifica la salida en vivo.

Configuración permite introducir una clave propia, elegir modelo y desconectar. Guardar la clave no valida una cuenta ni realiza llamadas de pago. El primer intento de búsqueda es la comprobación real de permisos, modelo, cuota y disponibilidad regional del proyecto de Google.

## Arquitectura y seguridad

- `server/gemini.ts`: adaptador REST de Generate Content. Solo se llama al dominio oficial de Google, con la clave en una cabecera, nunca en la URL.
- `server/plugin.ts`: rutas locales en Vite dev y preview; el iniciador existente arranca el servidor necesario. No es un servidor público ni un backend SaaS.
- Solo conexiones loopback, Host local, Origin exacto y token CSRF para mutaciones. JSON obligatorio, consulta de 3–300 caracteres y lista cerrada de modelos.
- Clave en `.local/gemini.json` (archivo 0600, directorio 0700), excluida del repositorio, del acceso a archivos de Vite y del paquete `dist`. No se guarda en IndexedDB, localStorage ni respaldos de Lumen. No hay cifrado en reposo; se debe proteger la cuenta del equipo y excluir `.local` al compartir manualmente el proyecto.
- Sin reutilización de claves de NeuroAlzia. No se buscan ni leen credenciales de otros proyectos.
- Solo se transmite la consulta explícita con instrucciones fijas de identificación. No se transmite biblioteca, notas, medios, claves de otros servicios ni información de proyección.
- La respuesta es texto de React, sin ejecución de HTML. Solo el widget de sugerencias de Google se muestra en un iframe de origen opaco, sin scripts, formularios, acceso al documento principal o navegación de la aplicación. Sus enlaces pueden abrirse aparte.
- Las fuentes se aceptan únicamente como enlaces HTTPS sin credenciales. No se descargan páginas, no hay rastreo de clics ni scraping. Las respuestas permanecen en memoria mientras el panel está abierto; no se cachean ni se guardan.
- Si no hay consultas de búsqueda y fuentes en los metadatos de Google, la interfaz avisa que no hay verificación web. Las respuestas bloqueadas o vacías se convierten en un aviso, no en una falsa identificación.
- Límite de 3 intentos/minuto por proceso y contador diario persistente de 20 intentos, con reinicio UTC. El despliegue soportado usa una sola instancia local. No se deben ejecutar dos servidores a la vez para una misma carpeta: el bloqueo de operaciones es por proceso, no distribuido.
- Los intentos fallidos cuentan, la reserva de cuota precede a la llamada y no hay reintentos automáticos. Timeout de 35 segundos y cancelación desde la interfaz. Cancelar no garantiza que Google deje de facturar una llamada ya recibida.
- El límite local no es un tope monetario: una consulta puede usar varias búsquedas. El administrador debe revisar precios y configurar las cuotas del proyecto en Google.
- Errores de cuota, autorización, modelo, conexión y tiempo de espera no exponen respuestas internas ni secretos. La biblioteca y la proyección no dependen de esta ruta.
- El service worker no cachea las rutas API ni las usa como navegación offline.

## Verificación

- Compilación de producción con TypeScript y copia offline completada.
- 38 pruebas unitarias: incluye once del servidor para opt-in, clave privada, claves largas con puntos, errores específicos por campo, CSRF/origen/Host, validación, grounding, límite diario tras reinicio, errores sin secretos, timeout y respuestas no verificadas.
- 22 pruebas de navegador: incluye cinco nuevas para configuración, consulta explícita, fuentes, aislamiento del widget, continuidad de la salida y biblioteca sin conexión, aviso de resultado no verificado y conexión real navegador-servidor con una clave inválida que se rechaza antes de guardar o contactar a Google.
- Pruebas de API con servidor temporal y proveedor simulado; pruebas de interfaz con rutas locales simuladas. No se enviaron consultas a Google ni se guardaron claves reales durante las pruebas.
- Estado de aquella entrega: servidor sin configurar. En la revisión del 15 de septiembre sí reconoce una clave guardada.

**Pendiente de validación externa:** una búsqueda real con una clave del usuario. No se ha comprobado que el proyecto de Google tenga facturación, cuotas o acceso al modelo habilitados. Tampoco se ha probado el widget real de una respuesta de Google: su contenedor aislado se verificó con datos de prueba.

## Referencias oficiales

- [Grounding con Google Search y Generate Content](https://ai.google.dev/gemini-api/docs/generate-content/google-search)
- [Modelos disponibles](https://ai.google.dev/gemini-api/docs/models)
- [Gestión de claves de Gemini](https://ai.google.dev/gemini-api/docs/api-key)
- [Precios](https://ai.google.dev/gemini-api/docs/pricing)
- [Condiciones y tratamiento de datos](https://ai.google.dev/gemini-api/terms)

Las condiciones de Google varían entre servicios gratuitos y de pago y contemplan retención para grounding. No se debe introducir información personal ni confidencial. El uso de la búsqueda no otorga derechos para copiar o proyectar letras encontradas.
