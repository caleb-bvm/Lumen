# PowerPoint con efectos en Windows

Entrega del 21 de septiembre de 2026. Implementación preparada para instalar y ensayar; no se ha probado la reproducción física en Windows/PowerPoint desde esta Mac.

## Corrección del 22 de septiembre: auxiliar 2

Se recibió un reporte de importación/conexión correcta, pero sin presentación visible ni animaciones en el proyector. No se dispone todavía de captura del error ni de acceso a esa Windows, por lo que la causa del equipo no está confirmada.

El código anterior marcaba la salida como visible tras enviar órdenes sin verificar la ventana real y devolvía el foco al navegador inmediatamente. Esta revisión restaura una ventana minimizada, activa el SlideShowWindow, lo coloca delante en el monitor elegido y comprueba visibilidad/monitor antes de confirmar. También activa la presentación antes de un paso de animación. No reintenta un avance automáticamente. No puede certificar desde una captura lógica que todos los efectos se hayan dibujado: requiere ensayo físico.

El cliente rechaza auxiliares anteriores e informa de respuestas con ventana oculta o monitor incorrecto. Los errores de Windows incluyen la fase, por ejemplo `PPTX-INICIAR`, `PPTX-MOSTRAR` o `PPTX-ANIMACION`, sin mostrar rutas personales ni el código de sesión.

Para actualizar: publicar `dist`, descargar el ZIP nuevo, cerrar el auxiliar anterior, extraer en otra carpeta y abrir el nuevo iniciador. Conectar con su nuevo código. Los PPTX de la caché y las bibliotecas existentes se conservan; no borrar datos del navegador. Pedir captura del aviso y del auxiliar (sin código) si persiste. Windows puede enfocar PowerPoint al recibir órdenes; usar los botones del panel de Lumen para controlar el culto.

Referencia: [activación de la ventana de presentación](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slideshowwindow.activate).

Validación de esta corrección: compilación y ZIP correctos, 101 pruebas unitarias, 47 recorridos de navegador y 48 comprobaciones de funciones del auxiliar aprobados. Se cubren conexión antigua, respuesta sin ventana visible, activación antes de la diapositiva, restauración, monitor incorrecto y reanudación sin reiniciar pasos. Windows/COM/Win32 se simulan; aún falta confirmar el fallo y la corrección en el equipo del usuario. También se retiró la casilla previa de las alabanzas y se verificó el flujo directo hasta guardar/proyectar, sin atribuir automáticamente derechos de uso.

## Qué cambia

PDF continúa funcionando directamente en el navegador, sin auxiliar. Para PPTX, Lumen ahora puede enviar órdenes a un auxiliar de la misma computadora Windows: **PowerPoint de escritorio reproduce el archivo original** en el proyector. Las miniaturas son estáticas y solo sirven para seleccionar; no sustituyen los efectos en la salida.

La página puede seguir alojada en Netlify. El auxiliar se ejecuta únicamente en la computadora Windows conectada al proyector. No requiere la Mac encendida, un servidor remoto, una API de pago ni enviar el PPTX a internet. Requiere tu instalación funcional de PowerPoint y no incluye una licencia de Microsoft.

## Actualizar la web

1. Exporta una copia de tu biblioteca desde Configuración, como precaución.
2. Sube la carpeta actualizada **dist** a **Deploys** del proyecto existente `lumen-church-283052` en Netlify. No subas el proyecto completo ni crees otro sitio. [Guía de publicación](10-netlify-free.md).
3. Espera a que finalice la publicación. Recarga Lumen fuera del culto y acepta **Actualizar ahora** si aparece. No borres los datos del navegador.
4. En **Presentaciones** debe aparecer **PowerPoint con efectos · Windows** y, dentro de **Preparar Windows por primera vez**, la descarga del auxiliar.

Compilar el proyecto genera `dist/downloads/Lumen-PowerPoint-Windows.zip`. Contiene únicamente el iniciador, el auxiliar y `LEEME.txt`; no contiene claves ni bibliotecas de usuario.

## Primera instalación en Windows

1. Abre una presentación en PowerPoint y comprueba que funciona con **F5**. Necesitas PowerPoint de escritorio; PowerPoint del navegador no sirve como motor de este auxiliar.
2. Desde Lumen, descarga **Auxiliar para Windows** y usa **Extraer todo** sobre el ZIP. No ejecutes el iniciador dentro del archivo comprimido.
3. En la carpeta extraída, abre **Iniciar Lumen PowerPoint.cmd**. No necesita administrador ni instalar Node.js. Mantén su ventana abierta.
4. Copia el código completo de 64 caracteres que muestra. En Lumen → Presentaciones, pégalo en **Código del auxiliar de Windows** y pulsa **Conectar PowerPoint**. El código cambia al reiniciar el auxiliar; no es una clave API y no debes compartirlo.
5. Usa Edge o Chrome. Si aparece una petición de acceso a la red local, permítela solo para tu sitio Lumen. No desactives antivirus ni protecciones generales. Si una política del equipo bloquea scripts, consulta al administrador.
6. Conecta el proyector y pulsa **Windows + P → Extender**. En Lumen selecciona su pantalla en **Pantalla para PowerPoint**. Evita la pantalla principal, donde están tus controles.
7. Abre también **Proyección** de Lumen, mueve esa ventana al mismo proyector y ponla en pantalla completa. Esa ventana mostrará los versículos y PDF cuando PowerPoint se oculte.
8. Pulsa **Importar PPTX con efectos**, selecciona el original `.pptx`, espera las miniaturas, revisa y pulsa **Añadir presentación al culto → Proyectar**.

## Durante el culto

- **Flecha siguiente:** ejecuta el siguiente paso de animación; al agotar los pasos, pasa a la siguiente diapositiva visible. La última permanece en pantalla sin pasar a otro momento del culto.
- **Flecha anterior:** retrocede por pasos de animación y después por diapositivas.
- **Proyectar:** envía la miniatura seleccionada. Cambiar a otra diapositiva reinicia sus pasos. Volver a la misma diapositiva abierta reanuda su estado.
- **Biblia → Proyectar pasaje:** pausa/oculta PowerPoint y muestra el texto desde la salida de Lumen. Los siguientes clics en versículos siguen el modo de proyección directa habitual.
- **Mi culto → seleccionar PPTX → Reanudar PowerPoint:** vuelve a la diapositiva y paso conservados por PowerPoint.
- **Negro:** pone PowerPoint en negro. En un PPTX nativo, **Ocultar texto** también equivale a negro; no se pueden separar texto y fondo del original.
- **Detener PowerPoint:** termina la presentación del auxiliar; no cierra otras presentaciones del usuario.

Los cambios entre diapositivas son manuales. Los tiempos automáticos de cambio de diapositiva del PPTX no se aplican en esta entrega; las animaciones automáticas dentro de la diapositiva siguen a cargo de PowerPoint. El temporizador de Lumen sigue disponible para PDF y presentaciones estáticas, no para PPTX nativo.

Mantén el panel de Lumen visible y el equipo despierto. Si desaparece el contacto durante 15 segundos, el auxiliar intenta poner PowerPoint en negro. Una orden fallida no se reintenta automáticamente. Comprueba el proyector, pulsa Esc en PowerPoint si hace falta y reconecta. Un bloqueo de PowerPoint o un diálogo pendiente requiere atención en Windows; el navegador no puede garantizar que el programa haya respondido.

## Archivos y límites

- Hasta **30 MB y 80 diapositivas**; se omiten diapositivas ocultas.
- Solo `.pptx` estándar. Se rechazan macros, ActiveX, objetos OLE y relaciones externas, incluidos hipervínculos. Prepara una copia sin esos elementos e incrusta los medios que necesites.
- Fuentes, códecs, efectos nuevos, audio/video y animaciones disparadas al pulsar objetos dependen de PowerPoint y deben ensayarse. No se garantiza compatibilidad perfecta con todas las presentaciones.
- Las copias originales se guardan en `%LOCALAPPDATA%\LumenChurch\PowerPoint\presentaciones`, identificadas por su hash. No se modifica el archivo que seleccionaste.
- El respaldo JSON de Lumen **no lleva el PPTX nativo**; incluye miniaturas y referencias. Conserva tus originales aparte. Para otra Windows, importa de nuevo el PPTX y añádelo al culto.
- Eliminar una presentación de la biblioteca no borra la copia del auxiliar ni interrumpe una proyección. Las miniaturas de un respaldo no permiten reproducir los efectos sin el original.

## Seguridad y alcance técnico

El auxiliar escucha solo en `127.0.0.1:47631`. Acepta el origen HTTPS exacto de este Netlify y los orígenes locales de desarrollo, con código aleatorio por ejecución, identificador de pestaña y una sola sesión de control. No acepta rutas arbitrarias ni órdenes de consola desde la web. El código se recuerda en sessionStorage de la pestaña, nunca en respaldos ni parámetros URL. No se conecta automáticamente al recargar.

Antes de abrir un PPTX valida su estructura ZIP/XML, tamaño, rutas, contenido activo y referencias externas. Abre una copia de solo lectura con macros desactivadas para esa apertura y restaura la configuración anterior. No ejecuta `Application.Quit()` ni cierra documentos ajenos. El iniciador modifica la política de ejecución solo para su proceso, no de manera permanente.

Las órdenes se serializan, llevan identificador único y no se reintentan silenciosamente. Un fallo al ocultar PowerPoint impide afirmar que ya se proyectó un versículo. Un fallo de almacenamiento tras avanzar solicita negro y muestra el error. Se necesita conexión con la salida de Lumen antes de iniciar una presentación nativa.

## Validación y ensayo pendiente

Se comprueban automáticamente el cliente web, esquema de respaldo, seguridad HTTP/ZIP/XML y pasos de animación con una superficie COM simulada. Las pruebas del navegador usan un auxiliar simulado: **no prueban las transiciones reales ni la colocación de ventanas de Windows**.

Resultado final en esta Mac: compilación correcta, **100 pruebas unitarias**, **46 recorridos de navegador** y **37 comprobaciones del auxiliar** aprobados. El ZIP pasó la verificación de integridad, lista de archivos, finales de línea y codificación para Windows. El auxiliar se analizó y sus funciones se ejercitaron con PowerShell 7.4.6 temporal; esto no sustituye ejecutarlo en Windows PowerShell 5.1 ni comprobar COM. Una prueba nueva de fallo de guardado inicialmente inyectaba el error antes de terminar la primera proyección; se corrigió su espera y la suite completa pasó de nuevo.

Antes del primer culto, probar en la Windows de la iglesia:

1. Importar un PDF y comprobar su avance automático.
2. Importar un PPTX con fundido y otra transición; comparar con PowerPoint.
3. Probar tres animaciones por clic y una automática.
4. Comprobar el audio/video incrustado si se utilizará, incluyendo pausa al cambiar a Biblia.
5. Confirmar que la ventana ocupa solo el proyector, con el operador en la pantalla principal.
6. Probar Negro, Biblia → PPTX → PDF y Reanudar PowerPoint en el mismo paso.
7. Llegar a la última diapositiva y confirmar que no aparece el escritorio.
8. Detener/reiniciar el auxiliar, reconectar y reimportar el original.
9. Cerrar el panel y comprobar la reacción de seguridad; volver a proyectar explícitamente.
10. Realizar el ensayo completo del culto y mantener PDF como alternativa estática.

Comprobación de funciones sin COM (desde la raíz del proyecto, con PowerShell disponible): `pwsh -NoProfile -File tests/native-helper.ps1`. El paquete incluye además `Lumen-PowerPoint.ps1 -SelfTest`, que comprueba solo lo básico y no reemplaza el ensayo.

## Referencias técnicas

- [PowerPoint: índice del paso de animación](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slideshowview.getclickindex).
- [PowerPoint: reproducir un paso por clic](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slideshowview.gotoclick).
- [PowerPoint: iniciar la presentación](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slideshowsettings.run).
