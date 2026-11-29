# Fotos pesadas y videos con sonido — 18 de noviembre de 2026

La versión pública inspeccionada al comenzar todavía mostraba un máximo de 100 MB y videos sin audio. La actualización local amplía videos a 2 GiB, imágenes a 250 MiB y presentaciones a 250 MiB. Debe publicarse en el mismo proyecto Netlify; preparar el ZIP no actualiza el enlace.

## Cambios

- El video de contenido tiene sonido en la ventana de salida. Las vistas previas y los fondos siguen silenciados para evitar duplicación de audio.
- Si el navegador bloquea el inicio con audio, aparece «Activar sonido y reproducir» en la salida. Los fallos de reproducción también se muestran explícitamente.
- Al salir del video o desmontar el reproductor, se pausa el elemento anterior. La vista previa de selección no reproduce por su cuenta.
- La salida revisa el estado guardado cada segundo y puede recuperarse si se pierde un mensaje de proyección.
- Los errores de cuota del navegador se explican en español, con más precisión en las cifras y el margen necesario para guardar.

## Material de prueba

PNG real de 6000 × 6000 píxeles (36 megapíxeles), 108,040,844 bytes. Video MP4 real con imagen 1920 × 1080, H.264 y sonido AAC de 440 Hz, 1,940,663,492 bytes (aproximadamente 1.81 GiB). El peso proviene del contenido codificado, sin relleno añadido. Se generaron como material de prueba, no son archivos del usuario.

El intento con un video de 2,045,857,631 bytes fue rechazado por el espacio disponible para el sitio. No se afirma que cualquier equipo pueda guardar 2 GiB: hace falta cuota suficiente para el video, la biblioteca y un margen de guardado. El navegador de pruebas fue Brave en macOS, con un perfil normal aislado. Esto no verifica los altavoces, HDMI, controladores o proyector físicos de Windows.

## Comprobaciones automatizadas

La prueba optativa `tests/e2e/heavy-audio.spec.ts` verifica importación, foto decodificada a resolución completa, reproducción de más de 600 fotogramas, señal de audio mediante Web Audio, pausa/reanudación, negro, tres cambios entre imagen y video, detención del elemento anterior, recarga sin internet y cierre/reapertura de la salida. También simula bloqueo de reproducción automática y pérdida de mensajes.

Los archivos grandes de prueba permanecen fuera de `public` y `dist`. Para ejecutar esa prueba se configura LUMEN_HEAVY_FIXTURES; los medios no se distribuyen con Lumen. La prueba mide señal de audio digital; no se ha escuchado el sistema de sonido de la iglesia.

## Uso en el culto

Publicar la nueva carpeta dist, cerrar las ventanas anteriores y actualizar Lumen. Importar los archivos con anticipación en la computadora y navegador que se usarán. Abrir la salida en el proyector; si aparece el botón de activación de sonido, pulsarlo antes del culto y comprobar el volumen por los altavoces del equipo. Ensayar los archivos concretos que se usarán, incluidos sus cambios, sin conexión.

Las copias JSON mantienen el límite documentado de 180 MiB de medios acumulados. Conservar los originales por separado para bibliotecas grandes.

Política de audio del navegador: https://developer.chrome.com/blog/autoplay

## Resultado final

Compilación completada. 19 pruebas unitarias y seis casos de navegador pasaron, incluido el caso completo del video de 1,940,663,492 bytes en 57 segundos. El ensayo final incluye pausa del elemento anterior tras cambiar a foto. La ejecución anterior falló al registrar artefactos y dejó un perfil temporal; se retiró ese perfil y la prueba final terminó correctamente. Paquete verificado: `output/Lumen-actualizacion-video-audio-20261118.zip`. No se publicó en Netlify.
