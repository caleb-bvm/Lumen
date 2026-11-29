# Presentaciones PDF desde el enlace de Lumen

Actualización del 17 de septiembre de 2026. Añade importación PDF al sitio estático. No requiere Netlify Functions, Adobe, Gemini, un conversor externo ni mantener la Mac encendida.

## Uso después de publicar

1. Guarda o exporta tu PowerPoint como **PDF**, con **una diapositiva por página**. Conserva también el original `.pptx`. Cambiar la extensión del nombre no convierte un archivo.
2. Abre el mismo enlace de Lumen en un navegador de escritorio actualizado, preferiblemente Chrome o Edge en Windows.
3. En **Presentaciones**, pulsa **Importar PDF** y selecciona el archivo. También puedes arrastrarlo dentro del recuadro indicado.
4. Espera a que termine. Cada página se guarda como una diapositiva. Revisa miniaturas, texto e imágenes.
5. Pulsa **Añadir presentación al culto**. En **Mi culto**, abre la proyección y pulsa **Proyectar**.
6. Usa anterior/siguiente o configura el **Avance automático**. Para mostrar una cita bíblica u otro momento, selecciónalo y proyéctalo; vuelve a seleccionar la presentación para retomarla.
7. Exporta una copia desde **Configuración → Exportar copia** para respaldar el contenido o trasladarlo a otra computadora.

La importación y la vista previa no cambian la salida en vivo. Eliminar de biblioteca conserva las copias en los cultos y sus imágenes; funciona igual que con PowerPoint.

## Actualizar Netlify

La carpeta `dist` reconstruida contiene todo el lector PDF, sus fuentes, decodificadores y licencias. No se carga desde un CDN.

1. Antes de actualizar, exporta un respaldo de tu biblioteca y termina cualquier proyección en curso.
2. En Netlify, abre el **proyecto existente** `lumen-church-283052` y entra en **Deploys**.
3. Sube de nuevo **toda la carpeta `dist`** de `Documentos/ChatGPT/Lumen Church`. No subas la carpeta completa del proyecto ni `.local`.
4. Espera a que Netlify indique que terminó la publicación.
5. Abre el enlace habitual. Recarga y pulsa **Actualizar ahora** si aparece. Si todavía ves la versión anterior, cierra las pestañas de Lumen y vuelve a abrir el enlace. **No borres los datos del navegador**.
6. Comprueba que en **Presentaciones** aparece el botón **Importar PDF**. Ese es el indicador de esta actualización.

Preparar `dist` no publica automáticamente la actualización. No se ha cambiado la facturación ni comprado ningún servicio. Se mantienen los límites del alojamiento Netlify y del almacenamiento del navegador.

## Compatibilidad y límites

- PDF de **hasta 30 MB y 80 páginas**. No se aceptan archivos que requieran contraseña ni formularios XFA.
- Se conservan proporciones y orientación. Imágenes JPEG de hasta 1920 píxeles por lado; una página vertical o 4:3 se muestra completa con bandas cuando corresponde.
- Cada página es una imagen estática: no hay edición del texto, enlaces interactivos, animaciones, audio ni video incrustado. No se ejecuta la capa de scripts del PDF.
- Límite de dos minutos para procesar un documento y de 60 MB de imágenes generadas. Es posible cancelar o salir de la sección sin guardar páginas parciales.
- Las imágenes de más de 32 millones de píxeles pueden omitirse por el límite de memoria del lector. Los documentos complejos o con fuentes dañadas pueden fallar o verse diferentes: revisa antes del culto.
- El archivo se lee en memoria y las imágenes se guardan en el navegador, no en Netlify. Ninguna API recibe el PDF. Lumen no conserva el PDF original.
- Los datos **no se sincronizan entre equipos**. Los respaldos incluyen las diapositivas y siguen siendo compatibles con las bibliotecas anteriores.
- Tras instalarse por completo la copia offline, se pueden importar y proyectar PDFs sin internet. La primera carga/actualización de la aplicación sí necesita conexión. El navegador puede borrar almacenamiento si falta espacio o el usuario elimina datos.
- Importar `.pptx` directamente **sigue requiriendo el conversor local de Mac**. En el enlace público aparece la alternativa PDF; no se promete que Netlify convierta PowerPoint.

## Implementación y verificación

Se utiliza PDF.js 6.3.289 de Mozilla, carga diferida y un worker del mismo sitio. Se distribuyen los recursos y avisos de licencia necesarios. No se incluye el ejecutor QuickJS del visor de PDF, no se crea un visor HTML con enlaces ni se abre contenido activo. Esto reduce exposición, pero no garantiza protección absoluta contra vulnerabilidades de terceros; usa archivos de confianza y mantén el navegador actualizado.

Las imágenes pasan por la misma verificación y transacción de biblioteca que los PowerPoint. Se comprueba tipo, cabecera JPEG, dimensiones, tamaño total, hash y cancelación antes de confirmar el guardado. No se cambia el formato de los respaldos ni se migran o borran datos existentes.

Las pruebas usan PDFs originales generados en memoria, archivos PowerPoint del conjunto previo y perfiles de navegador aislados. Cubren un origen público sin API, contenido renderizado, tamaños horizontal/vertical, navegación, proyección, automático, deduplicación, respaldo, persistencia, importación offline, errores, cancelación con reintento inmediato y archivos arrastrados fuera del recuadro. No se ha probado con el archivo del usuario ni con el proyector físico de la iglesia.

Resultado final: compilación TypeScript/Vite/PWA completada, **85 pruebas unitarias y 41 recorridos de navegador aprobados**, incluida la conversión nativa previa de PowerPoint. Las pruebas se ejecutaron en Brave/Chromium en esta Mac, no en una máquina Windows física ni en Safari. La primera ejecución de pruebas de servicios locales necesitó permisos para escuchar en localhost; tras concederlos pasó completa. Se inspeccionó también la captura de la biblioteca con las páginas renderizadas. Persisten avisos no bloqueantes sobre el tamaño de los módulos JavaScript; el lector PDF se carga como módulo separado.

La actualización quedó preparada en `dist`; no se publicó automáticamente en la cuenta de Netlify.

Fuentes técnicas: [PDF.js de Mozilla](https://github.com/mozilla/pdf.js/releases/tag/v6.3.289), [ejemplos de integración](https://mozilla.github.io/pdf.js/examples/) y [documentación de la API](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib.html).
