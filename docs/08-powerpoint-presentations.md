# Presentaciones PowerPoint · 0.5.0

**Actualización del 17 de septiembre de 2026:** el enlace público ya puede importar PDF después de publicar el nuevo `dist`. Las restricciones del conversor local descritas aquí se aplican a `.pptx`, no a PDF. Consulta [la guía de PDF para Windows y Mac](11-pdf-presentations-web.md).

## Uso

En **Presentaciones**, importa o arrastra un `.pptx`, revisa su vista previa y pulsa **Añadir presentación al culto**. En **Mi culto**, selecciona el momento, abre la ventana de proyección y usa **Proyectar**, anterior y siguiente. Importar o navegar por la biblioteca no envía diapositivas a la salida. Los atajos globales de salida se suspenden en esa biblioteca.

Los archivos se convierten en imágenes JPEG de hasta 1920 píxeles en su lado mayor. Se mantiene la proporción, sin recortar, oscurecer ni superponer el tema o las letras de Lumen. Una presentación 4:3 tendrá bandas negras en una salida 16:9. Los controles de negro y recuperación de salida siguen disponibles.

## Eliminar una presentación

En **Presentaciones**, selecciona una presentación y pulsa **Eliminar de biblioteca**. También puedes usar Suprimir/Retroceso cuando su tarjeta tiene el foco. Se pide confirmación con el título. **Deshacer eliminación** recupera la última retirada mientras sigas en esta sección; después puedes volver a importar el PowerPoint original.

Para quitarla solamente del programa, en **Mi culto** selecciona la presentación, activa **Preparar** y pulsa **Quitar presentación del culto**. **Deshacer retiro** permite recuperarla. No se permite editar el programa en modo Presentar.

Eliminar de biblioteca no borra las copias ya añadidas a cultos ni cambia la salida actual. Se conservan las imágenes para no romper referencias de cultos, salida guardada o acciones de deshacer. No es una limpieza del espacio en disco y no se toca el archivo PowerPoint original. Para cambiar lo que ve el público, proyecta otro momento o usa Negro.

## Formatos y límites

- `.pptx` sin contraseña, hasta 30 MB, 80 diapositivas y 200 MB declarados al descomprimir. Se limitan también cantidad de entradas y tamaños individuales.
- Imágenes estáticas, sin edición de textos u objetos dentro de Lumen. Para modificar el contenido, edita el original y vuelve a importarlo.
- No se reproducen animaciones, transiciones, audio, video incrustado ni enlaces interactivos. No se exportan notas. Las diapositivas ocultas se omiten.
- No se garantiza equivalencia visual exacta con PowerPoint. Las fuentes no instaladas y algunos efectos pueden variar. Revisa todas las diapositivas antes del culto.
- Se rechazan macros, controles activos, objetos incrustados no admitidos y recursos externos enlazados. Se permiten los libros `.xlsx` incrustados que sirven como datos de gráficos. Inserta las imágenes dentro del archivo en lugar de enlazarlas.
- Un `.ppt` antiguo debe guardarse como `.pptx` desde PowerPoint antes de importarlo.

## Avance automático

Cada momento de tipo presentación puede guardar `autoplay: { seconds, loop }`, con un intervalo entero entre 2 y 600 segundos. Es opcional para conservar la compatibilidad con respaldos anteriores. El estado en marcha y los temporizadores no se persisten. Se guardan los ajustes al pulsar iniciar, y al reanudar se espera un intervalo completo desde la diapositiva actual.

El control solo inicia con una presentación de al menos dos diapositivas ya al aire, salida conectada y bloqueo de controlador obtenido. No utiliza los tiempos del PowerPoint original. El temporizador recorre únicamente las diapositivas del momento seleccionado, repite si se solicita o conserva la última. Cada intervalo siguiente empieza después de actualizar el estado guardado de la salida, sin acumular avances pendientes.

Los comandos manuales de salida cancelan el temporizador antes de enviar cambios: proyectar otro contenido, avanzar manualmente, negro o solo fondo. El avance vive en App y queda ligado al culto y presentación iniciados, no al panel visible. Cambiar de sección, seleccionar otra vista previa o abrir un editor no lo detiene ni reinicia su intervalo. Fuera del panel original se muestra un aviso con el título, cuenta regresiva y botón de pausa. Activar «Repetir al terminar» permite continuar en ciclo; sin esa opción se conserva la última diapositiva al terminar.

Eliminar el momento en curso o perder salida/control detiene el avance; la pérdida de salida se detecta con el heartbeat existente, no instantáneamente. Los errores ajenos a la salida no lo interrumpen; un envío fallido sí. Un temporizador retrasado avanza una sola diapositiva, sin saltos para compensar. Mantener el equipo despierto y las ventanas de Lumen y salida abiertas sigue siendo necesario: el navegador puede suspender pestañas en segundo plano, y cerrar o recargar Lumen detiene el temporizador. No es un proceso autónomo del sistema operativo. La reproducción nativa de PowerPoint usa su propio auxiliar y no este temporizador.

## Verificación de continuidad — 23 de septiembre de 2026

Compilación de producción completada. Las 101 pruebas unitarias pasaron el 22 de septiembre y los 51 recorridos de navegador pasaron el 23 de septiembre. Se comprobó continuidad al cambiar de sección, abrir diálogos, preparar otro momento y volver al panel; pausa desde el aviso global; conservación de ajustes; cancelación por intervención manual, pérdida de salida o eliminación del momento; y recarga sin reinicio automático. La prueba del auxiliar simulado verifica que navegar no envía `hide`, `black` ni `stop` y que sigue su heartbeat. No equivale a una prueba física de PowerPoint/Windows ni garantiza ejecución con pestañas suspendidas o navegador cerrado. `dist` contiene la actualización local; estas pruebas no publican en Netlify.

## Datos y respaldo

La base local pasa a versión 2 conservando las tablas existentes. La biblioteca de presentaciones guarda metadatos y referencias a imágenes verificadas con SHA-256. El archivo PowerPoint original no se guarda en la base: consérvalo por separado. La importación se guarda en una transacción; un fallo o cancelación antes de completar el guardado no deja una presentación parcial.

La misma presentación se reconoce por el hash del archivo para evitar convertirla de nuevo. Las copias de seguridad incluyen las presentaciones y sus imágenes, restauran las referencias y no sobrescriben contenido existente. Se siguen admitiendo las copias anteriores que no contienen presentaciones. Las diapositivas importadas no aparecen mezcladas con los archivos de la sección Multimedia.

Los datos pertenecen al navegador y al origen usado para abrir Lumen. Usa siempre `http://127.0.0.1:4173/` y el mismo perfil. Exporta copias regularmente; borrar los datos del navegador elimina la biblioteca local.

## Conversor local

El servidor expone `/api/presentations/status` y `/api/presentations/convert` solo para conexiones locales. La conversión requiere origen coincidente y un token por instancia. Solo se admite un trabajo simultáneo y existe un límite global de tres minutos, además de límites por proceso. Se puede cancelar desde la interfaz.

Esta entrega utiliza LibreOffice para generar un PDF temporal y Poppler para rasterizarlo. El trabajo usa un directorio temporal único que se elimina al terminar, un perfil de oficina independiente con macros desactivadas y `sandbox-exec` en macOS. Se bloquean la red y las escrituras fuera de ese directorio. También se restringen las lecturas de la carpeta personal, excepto el runtime, las fuentes y el propio directorio temporal. Esto reduce exposición, pero no es una garantía absoluta contra archivos maliciosos o vulnerabilidades de terceros: importa archivos de confianza y mantén actualizado el conversor.

La aplicación busca LibreOffice en `/Applications/LibreOffice.app`, Poppler en `/opt/homebrew/bin` y, como alternativa, las herramientas incluidas en el runtime local de esta Mac. Para otra instalación se pueden configurar `LUMEN_SOFFICE`, `LUMEN_PDFINFO` y `LUMEN_PDFTOPPM`. La política de aislamiento sigue aplicándose; rutas personalizadas dentro de carpetas protegidas podrían no funcionar. No hay instalación automática ni conversor Windows/Linux en esta versión. Un despliegue de solo archivos estáticos no habilita nuevas conversiones.

Las presentaciones ya guardadas pueden revisarse y proyectarse sin internet ni conversor. La importación nueva necesita el servidor local disponible, pero no conexión a internet ni una clave de Gemini.

## Verificación

Revisión del 15 de septiembre de 2026: compilación completada, 58 pruebas unitarias y 30 pruebas de navegador aprobadas. Incluye eliminación seleccionada, confirmación/cancelación, teclado, deshacer, persistencia tras recargar, retirada del culto y conservación de la salida e imágenes. También se comprueba la clave de Gemini tras reiniciar el servidor, el estado guardado tras recargar, recuperación de conexión y renovación del token sin duplicar búsquedas. Las pruebas usan bibliotecas aisladas: no se eliminaron presentaciones del usuario ni se enviaron consultas a Google.

Pruebas unitarias cubren estructura del archivo, límites, macros, recursos externos, XML, origen/token, concurrencia, cancelación, metadatos y respaldo compatible con versiones anteriores. La conversión nativa usa dos archivos públicos del conjunto de pruebas de LibreOffice, de 13 y 1 diapositivas. Se inspeccionan imágenes renderizadas y el recorrido en navegador comprueba importación, vista previa aislada, proyección, anterior/siguiente, negro, respaldo y persistencia offline.

Verificación del 14 de septiembre de 2026, con avance automático: compilación completada, 56 pruebas unitarias aprobadas (incluida la conversión nativa y la migración de datos de versión 1) y 28 pruebas de navegador aprobadas. Las nuevas pruebas verifican intervalo, fin de presentación, repetición, pausa, intervención manual, negro, cambio de sección, desconexión, guardado de ajustes y recarga sin reinicio automático. Vite conserva una advertencia no bloqueante por el tamaño del archivo JavaScript principal; dividirlo en módulos de carga diferida queda como optimización pendiente.

Para ejecutar también la prueba nativa:

```sh
LUMEN_TEST_CONVERSION=1 pnpm test
```

Las pruebas de navegador necesitan la compilación actual corriendo en `4173` y las herramientas nativas instaladas. Se utiliza un perfil de navegador aislado. No se ha ensayado todavía con un archivo del usuario, Microsoft PowerPoint abierto ni el proyector físico de la iglesia.

## Referencias

- [Parámetros de exportación PDF de LibreOffice](https://help.libreoffice.org/latest/en-US/text/shared/guide/pdf_params.html).
- [Configuración de seguridad de LibreOffice](https://github.com/LibreOffice/core/blob/master/officecfg/registry/schema/org/openoffice/Office/Common.xcs).
- [Lectura ZIP con yauzl](https://github.com/thejoshwolfe/yauzl) y [análisis XML con saxes](https://github.com/lddubeau/saxes).
- Origen y hashes de archivos de prueba en `tests/fixtures/README.md`.
