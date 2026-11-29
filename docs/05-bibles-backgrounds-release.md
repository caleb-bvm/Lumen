# Lumen Church 0.2 — Biblias, apariencia y fondos

## Ampliación del catálogo · 15 de septiembre de 2026

El catálogo incluye ahora 24 temas. Se añaden seis formales: Azul y oro, Marfil ceremonial, Borgoña clásico, Grafito editorial, Esmeralda solemne y Lino natural. Los fondos claros incluyen texto oscuro. Las composiciones dejan el centro libre para la lectura.

También se añaden seis animados: Seda azul, Halo dorado, Horizonte sereno, Velos de luz, Cristal nocturno y Ámbar en calma. Usan movimiento suave con duraciones iniciales de 55 a 75 segundos, ajustables. Son diseños nativos de la aplicación, no videos descargados: funcionan sin internet ni archivos adicionales.

En **Temas**, usa **Todos**, **Formales** o **En movimiento**. Solo se anima la miniatura elegida; seleccionar prepara el estilo sin cambiar la salida. Usa **Aplicar estilo a la salida actual** para enviarlo conservando el texto. Siguen disponibles pausa/reanudación, preferencia de movimiento reducido, carga de imágenes/videos propios y respaldo. Los estilos no se superponen a las diapositivas originales de PowerPoint.

Los nuevos temas se añaden automáticamente al abrir la versión actualizada, sin sobrescribir los temas personalizados ni cambiar el tema seleccionado del culto. La colección es un campo opcional, compatible con respaldos antiguos.

Verificación de esta ampliación: compilación completada y 59 pruebas unitarias aprobadas. Los 31 recorridos de navegador quedaron aprobados tras ajustar dos esperas/selectores del nuevo ensayo y repetir los seis recorridos de fondos. Se comprobó selección sin alterar la salida, fondos distintos, texto oscuro sobre marfil, animación real, pausa, movimiento reducido, recarga offline y conservación del tema elegido. Se revisaron capturas de proyección. Vite mantiene el aviso no bloqueante de tamaño del paquete principal.

## Uso de lo nuevo

1. **Biblia → Versión bíblica:** RV1909, Versión Biblia Libre (VBL) y Santa Biblia libre para el mundo (SBLM). Las tres están instaladas, no son enlaces a un lector externo. Elige **Comparar con** para ver otra edición junto al pasaje. Se proyecta únicamente la principal. **Todo el capítulo** selecciona o limpia el capítulo completo.
2. **Configuración → Apariencia de la aplicación:** Bosque, Azul noche, Ciruela o Luz de día. La elección se conserva en ese navegador; no altera la proyección.
3. **Temas:** doce diseños, seis nuevos con movimiento: Nebulosa, Rayos de luz, Mareas, Luz dorada, Cielo estrellado y Amanecer rosa. Selecciona uno; personaliza movimiento, velocidad y contraste. Las miniaturas no seleccionadas permanecen pausadas para ahorrar recursos.
4. **Temas → Subir mi fondo:** elige JPG, PNG, WebP, MP4 o WebM, hasta 100 MB. También puedes usar **Multimedia → Usar como fondo**. Las letras permanecen encima. Las imágenes llenan la pantalla (recorte en los bordes); los videos se reproducen en bucle sin audio. Selecciona **Diseño de Lumen** para quitar el archivo del tema, sin eliminarlo de la biblioteca.
5. Los cambios de estilo se preparan sin alterar la salida. **Aplicar estilo a la salida actual** conserva la diapositiva y su estado (texto, solo fondo o negro). También se aplican al proyectar la próxima diapositiva. **Pausar movimiento en salida** pausa las animaciones y los videos; no modifica las letras.
6. La pantalla negra pausa las animaciones. La preferencia de movimiento reducido del sistema desactiva las animaciones CSS; los videos pueden pausarse manualmente.
7. El texto se ajusta automáticamente dentro del área segura sin descartar palabras. La paginación continúa evitando diapositivas demasiado largas. Revisa siempre la lectura a distancia en el proyector real.

## Biblias y procedencia

- RV1909: 66 libros / 31,102 versículos, dominio público, ortografía histórica.
- VBL: 66 libros / 31,102 versículos, CC BY-SA 4.0. © 2018–2020 Jonathan Gallagher y Shelly Barrios de Avila; colaboradores Gustavo Sanabria y Rebekah Põldaas. La conversión del texto se distribuye bajo la misma licencia, sin modificar las palabras.
- SBLM: 81 libros / 38,058 versículos, dominio público, **borrador en revisión**. Incluye los libros deuterocanónicos/apócrifos contenidos en la fuente. No se confunde con una edición final de 66 libros.

Fuentes: eBible.org. `public/bible/licencias.html` reúne créditos, avisos, enlaces y alcance. Cada edición adicional tiene un archivo de procedencia con SHA-256 del texto original. `scripts/import-extra-bibles.mjs` reproduce la conversión de los archivos VPL oficiales descargados. No se incorporaron traducciones comerciales sin permiso verificado.

## Conservación y compatibilidad

- No cambia el nombre de la base de datos ni el origen local: permanece `http://127.0.0.1:4173/`.
- Se añaden los temas nuevos sin sobrescribir cambios a los existentes.
- Los respaldos incluyen imágenes y videos usados como fondo. Al importar se remapean las referencias, creando copias independientes; no se altera el culto original ni la salida activa.
- La revisión offline ahora comprueba las tres Biblias y los archivos de fondo del culto.
- Los temas y respaldos antiguos siguen siendo compatibles: los campos nuevos son opcionales.
- La apariencia de la interfaz y última versión consultada son preferencias locales del navegador, no forman parte de los respaldos de contenido.

## Actualizar

Abre Lumen en el mismo navegador y perfil. Si aparece **Actualizar ahora**, úsalo fuera de una proyección en vivo. Después ejecuta **Preparar sin conexión**. La instalación inicial de la biblioteca necesita aproximadamente 18 MB para los textos, más los archivos de la aplicación y tus medios. No borres los datos del sitio para actualizar.

## Alcance

Esta entrega amplía la aplicación local. No agrega cuentas, nube, autenticación, una licencia comercial de canciones ni Gemini. La prueba física del proyector y un ensayo prolongado siguen siendo necesarios antes del uso habitual en un culto.

## Verificación final — 12 de septiembre de 2026

- Compilación estricta de TypeScript y producción con service worker completadas.
- 22 pruebas de lógica, integridad bíblica, migración, compatibilidad y almacenamiento aprobadas.
- 12 recorridos de navegador aprobados en Brave/Chromium con perfil aislado.
- Comprobados: las tres Biblias sin red, comparación, referencia y versión en la salida; textos largos sin recorte; imagen de fondo incluida en respaldo y restaurada como copia; imagen y video de fondo después de recargar sin red; pausa, reanudación y movimiento reducido; independencia de la apariencia del panel; bibliotecas adaptadas a 1440, 768 y 390 px.
- Revisión visual de las capturas de fondos, comparación bíblica y apariencia clara. Las capturas de prueba están en `artifacts/`.

Estas comprobaciones usan desconexión simulada del navegador. No equivalen a un ensayo físico con el proyector.
