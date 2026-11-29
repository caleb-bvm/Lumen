# Primera entrega funcional — Lumen Church 0.1.0

Fecha de trabajo: 11 de septiembre de 2026.

## Resultado

Se construyó la primera aplicación real sobre React, TypeScript y Vite, con IndexedDB/Dexie, un service worker y dos ventanas conectadas mediante BroadcastChannel. El usuario puede preparar y operar contenido sin depender de llamadas a la nube.

La definición y arquitectura previas siguen siendo el objetivo del producto completo. Este documento registra el estado efectivamente implementado para no confundir el roadmap con funcionalidades ya disponibles.

## Funcionalidad comprobada

- Crear una canción, añadir un coro repetido, guardarla y convertir el arreglo en cues únicos.
- Añadirla al culto, recargar y conservar los cambios.
- Elegir un tema y mantener la elección tras recargar.
- Buscar Juan 3:16, seleccionar el versículo y añadir el texto correcto al programa.
- Abrir una salida independiente y recibir confirmación del contenido.
- Mantener la salida mientras cambia la selección de vista previa.
- Negro, solo fondo y restauración del texto.
- Cambiar de diapositiva sin internet.
- Recargar controlador y salida sin internet y recuperar la cue activa.
- Buscar en la Biblia sin internet después de recargar.
- Subir una imagen, recargar, conservarla y añadirla al culto.
- Reproducir y pausar un video generado para la prueba; recuperar el recurso y el estado pausado sin internet.
- Bloquear un segundo controlador para evitar órdenes simultáneas.
- Conservar el modo de salida mientras se escribe en un diálogo.
- Mostrar el diseño dentro del ancho de 1440, 1024, 768 y 390 píxeles.
- Exportar/importar una biblioteca de textos, cultos y temas como copias independientes.
- Rechazar copias inválidas y detectar archivos ausentes en la revisión previa.

## Verificación

- Compilación TypeScript estricta y build de producción.
- 16 pruebas de lógica/datos/almacenamiento.
- 7 recorridos completos de navegador con Brave sobre Chromium, en perfil aislado.
- Revisión visual de capturas de escritorio y pantalla compacta.
- Datos bíblicos: 66 libros, 31,102 versículos, identificadores únicos y contenido de la fuente preservado.

Las pruebas offline simulan la desconexión de red del navegador. No sustituyen un ensayo físico con proyector, hardware de iglesia, suspensión del equipo o dos horas continuas de uso.

## Decisiones de implementación de esta entrega

1. Se aprovecha el Node.js disponible en el equipo y se incluyen tareas de Visual Studio Code. NeuroAlzia se consultó como referencia de herramientas, sin modificarlo ni copiar sus credenciales.
2. Los medios se guardan como Blob en IndexedDB con límite de 100 MB por archivo. OPFS queda para una iteración posterior.
3. La proyección conserva snapshots validados con número de secuencia. La cola persiste antes de transmitir. Los comandos obsoletos y de otras sesiones se rechazan.
4. Web Locks impide dos controladores simultáneos. El segundo panel informa el conflicto.
5. La Biblia completa, las fuentes y los archivos de la aplicación se precargan con el service worker. Los archivos de medios permanecen en el almacenamiento local.
6. El estado de preparación offline se invalida cuando cambia el culto o el tema. La falta de permiso de almacenamiento persistente se muestra como advertencia.
7. Los datos de la biblioteca no dependen de un perfil de demostración temporal: permanecen en el navegador del usuario hasta que los exporte, borre o el navegador los elimine.
8. Se mantuvieron deshabilitadas y claramente identificadas las funciones que requieren credenciales o implementación adicional.

## Próximo trabajo

1. Congelar revisiones completas de un culto para que la presentación use una copia inmutable.
2. Ajuste de texto dependiente de tamaño/tipografía, con detección de desbordamiento.
3. Arreglos múltiples con nombre por canción, historial y restauración.
4. Prueba física del proyector, reconexión HDMI y ensayo continuo.
5. Backend de Lumen, autenticación y aislamiento por iglesia.
6. Sincronización idempotente, conflictos y respaldos de nube.
7. Proxy seguro de Gemini con límite de gasto y pruebas de evaluación.
8. Contratos de versiones bíblicas adicionales e integración oficial de canciones.

## Uso

Abrir `Abrir Lumen.command` en esta Mac, o usar las tareas de Visual Studio Code. La versión local está configurada en `http://127.0.0.1:4173/`. Mantener la misma dirección y perfil de navegador para acceder a la misma biblioteca.
