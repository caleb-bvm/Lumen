# Biblia con proyección directa

Actualización del 18 de septiembre de 2026.

## Durante el culto

1. Abre **Biblia → Abrir proyección**. Lleva la ventana de salida al proyector.
2. Selecciona el primer versículo o pasaje. Todavía no cambia lo que ve la iglesia.
3. Pulsa **Proyectar pasaje**. Permaneces en Biblia y aparece **Proyección directa activada**.
4. Pulsa otro versículo: aparece en la salida sin volver a pulsar Proyectar. También puedes buscar una referencia y pulsar su resultado.
5. Para detener los cambios por clic, pulsa **Pausar proyección directa**. El último texto queda en pantalla.
6. Para cambiar a una presentación, ve a **Mi culto**, selecciónala y pulsa **Proyectar**. Al regresar a Biblia el envío directo estará apagado hasta que vuelvas a pulsar **Proyectar pasaje**.

## Protecciones

- Buscar o cambiar de libro, capítulo, comparación o versión no proyecta contenido por sí solo.
- En modo directo cada clic envía un versículo de la versión principal, no el texto de comparación.
- Un versículo largo puede tener varias partes: las flechas inferiores avanzan dentro de la lectura, sin saltar al siguiente momento del culto. No se eliminan palabras para hacerlo caber.
- Solo se actualiza un momento de lectura durante esa visita a Biblia. No se llena el programa de un momento por cada clic. Al salir y volver, una nueva lectura puede añadir otro momento.
- Negro, ocultar texto, salir de Biblia, recargar o perder la conexión con la salida desactiva el envío directo. Restaurar la salida no lo reactiva silenciosamente.
- Las operaciones canceladas no envían una respuesta atrasada. Si no se puede guardar o enviar el pasaje, se muestra un error y no se activa el envío directo.
- La biblioteca sigue guardándose en ese navegador. Exporta respaldos regularmente.

## Gemini

Se retiraron de la interfaz tanto **Asistente con Gemini** en Configuración como el buscador opcional en Alabanzas. Continúa **Buscar catálogo gratis**. No se ha eliminado ni revocado ninguna credencial privada guardada anteriormente.

## Presentaciones y efectos originales

Esta actualización no añade reproducción nativa de PowerPoint. Tanto el PDF como la importación local de PPTX generan diapositivas estáticas; no conservan las animaciones ni transiciones originales. El fundido de Lumen no equivale a reproducir los efectos del archivo PowerPoint.

PowerPoint puede exportar un video con animaciones y tiempos preparados. Eso conserva el movimiento como video, pero no el control original por clic de cada diapositiva. [Explicación de Microsoft](https://support.microsoft.com/es-es/powerpoint/turn-your-presentation-into-a-video). El reproductor actual de Lumen es básico (videos en bucle, sin audio): no se presenta como un sustituto completo de PowerPoint ni como una nueva función de esta entrega.

## Publicar

La compilación crea **dist**, pero no actualiza Netlify automáticamente. Sube la carpeta **dist** completa a **Deploys** del proyecto existente, espera la publicación y recarga Lumen fuera del culto. Si aparece el aviso de actualización, aplícalo. No subas la carpeta privada **.local**.

## Verificación de la entrega

- Compilación de producción completada.
- 91 pruebas unitarias y de integración aprobadas, incluida la conversión real de PPTX.
- 41 pruebas de navegador aprobadas: clic directo, búsqueda y versiones, pausa, negro, desconexión, textos largos, cambio a presentación, clics rápidos, fallos de almacenamiento y funciones anteriores.
- Revisión visual de Biblia y Configuración. No se ha publicado automáticamente ni probado con el proyector físico de la iglesia.
