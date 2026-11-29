# Lumen Church 0.3 — Diseño y coordinación

## Opciones nuevas

- **Diseños:** seis propuestas editables para bienvenida, predicación, invitado, próximo encuentro, oración y despedida. Puedes cambiar el encabezado, mensaje y texto complementario, y elegir portada centrada, composición editorial a la izquierda o rótulo inferior. La vista previa no envía contenido al proyector; el botón añade una diapositiva al programa. Completa nombres, fechas y lugares de ejemplo antes de usarla.
- **Temas → Texto y composición:** peso de letra, posición vertical, margen seguro, interlineado, espacio entre letras y panel de contraste. La muestra responde a cada ajuste. El botón de aplicar a la salida conserva la diapositiva actual; los cambios también se aplican al proyectar la siguiente. El ajuste automático reduce el tamaño para evitar recortes. Las composiciones editorial e inferior fijan su ubicación para conservar el diseño.
- **Planificación:** nombre del culto, fecha, hora de inicio, responsable, duración prevista y notas privadas de cada momento. Guarda los datos generales y cada momento por separado. Si falta una duración, los horarios posteriores quedan sin determinar. Los tiempos son estimaciones; no constituyen un reloj de ejecución en vivo. En modo Presentar no se pueden editar estos datos.
- **Imprimir programa:** abre el diálogo de impresión del navegador con el programa guardado, responsables y notas privadas. La impresión es para el equipo, no para repartir a la congregación. Guarda los formularios antes de imprimir.
- **Configuración → El espacio de tu iglesia:** personaliza el nombre del panel, los nuevos diseños y el encabezado del programa impreso. No modifica diseños anteriores. Esta preferencia pertenece a ese navegador y no está incluida en el respaldo de contenido.
- **Deshacer retiro:** restaura el último momento retirado del culto con sus diapositivas y notas, durante la sesión actual y antes de retirar otro. No se permite restaurar durante el modo Presentar. No es un historial completo.
- **Accesos rápidos:** el panel Mi culto da acceso al estudio de diseños y a la planificación.

## Protección del trabajo existente

Se conserva la base de datos y la misma dirección local. Las composiciones, ajustes y notas nuevas son campos opcionales: los respaldos existentes siguen siendo válidos. Los respaldos nuevos conservan los ajustes tipográficos, layouts, responsables, tiempos y notas. Las importaciones siguen creando copias independientes.

Las notas y responsables pertenecen a los momentos del programa, no a las diapositivas enviadas al proyector. Los textos de un diseño sí se proyectan, incluido el nombre de la iglesia que tenía al crearlo. No escribas información privada en los campos públicos del diseño.

## Actualizar y utilizar

Fuera de una proyección activa, recarga Lumen y acepta **Actualizar ahora** si aparece. Usa el mismo navegador y perfil. No borres los datos del sitio. Ejecuta **Preparar sin conexión** antes del culto y prueba la salida en el proyector real.

Esta entrega no conecta cuentas, nube o Gemini, ni agrega servicios de pago. No sustituye el ensayo físico con el equipo de la iglesia.

## Verificación — 13 de septiembre de 2026

- Compilación de producción y generación de copia offline completadas.
- 27 pruebas de lógica, datos, horarios, compatibilidad y respaldos aprobadas.
- 17 recorridos de navegador aprobados con Brave/Chromium y perfiles aislados: diseño personalizado y salida tras recargar sin red; identidad local; guardado y privacidad de notas; bloqueo de planificación al presentar; hoja de impresión; tipografía y ajuste de texto; restauración del último retiro; nuevas pantallas en 1440, 768 y 390 píxeles; regresiones de Biblia, multimedia y proyección.
- Capturas revisadas de estudio de diseños, planificación y panel de operación. Los archivos están en `artifacts/`.

Las pruebas de impresión comprueban la presentación para imprimir, no una impresora física. Las de desconexión simulan la falta de red del navegador.
