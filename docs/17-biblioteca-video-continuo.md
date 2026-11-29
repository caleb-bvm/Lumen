# Biblioteca y reanudación — 18 noviembre 2026

Guardar una alabanza importada de internet ahora solo la guarda en Alabanzas. El botón Al culto continúa siendo la acción explícita para programarla. Proyectar directamente desde Biblia conserva la última lectura separada en el almacenamiento del equipo y no agrega momentos al programa; Añadir al culto sigue disponible.

La ventana de proyección guarda la posición de cada video por mediaId en sessionStorage. Al volver al archivo dentro de esa ventana, restaura su posición, conserva el bucle y silencia las vistas previas. No se promete conservar esa posición tras cerrar todas las ventanas o cambiar de navegador. No se retiraron elementos de cultos existentes.

Verificación: compilación completada y cinco pruebas de navegador pasaron: retorno de video, Biblia sin nuevas entradas, alabanza importada solo en biblioteca, intercambio PowerPoint/Biblia con auxiliar simulado, rechazo de auxiliar antiguo o ventana no visible.

PowerPoint físico en Windows continúa pendiente. Se revisó el flujo: el navegador muestra negro intencionadamente mientras PowerPoint nativo debe cubrir esa ventana en el monitor elegido. El auxiliar restaura, sitúa y activa su ventana y exige confirmación de visibilidad. Las pruebas simuladas no identifican por sí mismas la causa del fallo en el equipo del usuario. Se solicitó el aviso del auxiliar/Lumen y confirmar si el archivo se proyecta con efectos o como PDF. No se modificó el auxiliar ni se declara resuelto ese fallo.

Entrega: output/Lumen-biblioteca-video-continuo-20261118.zip. No publicada en Netlify.
