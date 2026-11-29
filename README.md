# Lumen Church

Plataforma local-first para preparar y controlar el contenido proyectado durante cultos y eventos de iglesia.

## Estado actual

**Versión 0.7 · cuentas y PowerPoint para la Web.** Actualización del 29 de noviembre de 2026.

- Al abrir Lumen se entra con **correo y contraseña** (correo confirmado por mensaje, contraseña de 8 caracteres o más, recuperación por correo) o **como invitado** (no se guarda nada). Cada correo tiene su propio espacio; varias personas con la misma cuenta ven los mismos cultos y alabanzas desde distintos equipos. Las claves de Supabase van en `dist/lumen-config.json`.
- **PowerPoint para la Web** se puede insertar con sus animaciones y transiciones (las que la versión web admite). Los botones de Lumen no pueden avanzarla: se controla dentro del visor o se refleja desde el panel. Ver `docs/21-powerpoint-web-analisis.md`.
- Importar PDF y PPTX como imágenes sigue disponible como alternativa sin Internet.

Guía paso a paso: [`docs/GUIA-LUMEN-0.7.md`](docs/GUIA-LUMEN-0.7.md). Pruebas y limitaciones: [`docs/PRUEBAS-Y-LIMITACIONES-0.7.md`](docs/PRUEBAS-Y-LIMITACIONES-0.7.md).

## Abrir en esta Mac

Haz doble clic en **Abrir Lumen.command**. Lumen se abre en `http://127.0.0.1:4173/`. Conserva abierta la ventana de inicio durante el uso.

Usa siempre la misma dirección y el mismo perfil del navegador: la biblioteca local pertenece a ese origen. No cambies entre `localhost` y `127.0.0.1` para acceder a tus datos.

Visual Studio Code ya tiene tareas para desarrollar, compilar y ejecutar pruebas. El iniciador detecta Node.js instalado o utiliza el runtime ya disponible en esta computadora; no cambia configuraciones de NeuroAlzia.

## Funciona en esta versión

- Cuatro apariencias de interfaz (Bosque, Azul noche, Ciruela y Luz de día), con programa, diapositivas, vista previa y salida en vivo.
- Crear y editar alabanzas, reconocer encabezados `[Verso 1]`, `[Coro]`, `[Puente]`, y guardar un arreglo con secciones repetidas.
- Buscar por título, autor y fragmentos de la biblioteca local.
- Buscar alabanzas por título o artista en el catálogo gratuito, seleccionar un resultado y preparar sus secciones antes de proyectarlo.
- Crear y duplicar cultos; añadir, ordenar, retirar y restaurar el último momento retirado.
- Planificación con responsables, notas privadas, duraciones estimadas y programa imprimible para el equipo.
- Estudio con seis diseños editables y tres composiciones: portada, editorial y rótulo inferior.
- Identidad de la iglesia y controles de tipografía, margen seguro, posición y panel de contraste.
- Tres Biblias instaladas: RV1909 y VBL (66 libros cada una), y SBLM (81 libros, borrador en revisión); referencias, búsqueda textual y comparación entre versiones.
- Seleccionar varios versículos, añadirlos al programa y proyectarlos. En Biblia, proyectar una vez activa el envío directo con cada clic en otro versículo; permanecer en Biblia no añade un momento nuevo por cada clic.
- Importar PowerPoint `.pptx` en esta Mac, revisar miniaturas y añadir sus diapositivas al culto. Conversión local a imágenes estáticas, con avance, retroceso y respaldo incluido.
- Importar PDF directamente desde el enlace publicado, en navegadores de Windows y Mac, sin conversor local ni subir el archivo a internet. Incluye miniaturas, avance automático y respaldo.
- Conectar un auxiliar local de Windows para importar PPTX y controlar PowerPoint de escritorio: animaciones por clic, diapositivas, negro y regreso desde Biblia. El archivo original permanece en Windows; no se convierte a PDF para reproducirlo. Ensayo físico pendiente.
- Subir imágenes y videos de hasta 100 MB por archivo a IndexedDB, con verificación SHA-256.
- Veinticuatro temas de proyección, doce con movimiento y seis nuevos formales; filtros Todos/Formales/En movimiento, imágenes y videos propios detrás de las letras, velocidad, pausa, copias personales, tipografía, alineación, contraste, color y fundido.
- Salida independiente, negro, ocultar texto, anterior/siguiente y teclado.
- Comunicación local con secuencia, confirmación, heartbeat, recuperación y bloqueo de un único controlador.
- Exportar copias de seguridad con archivos; importar sin sobrescribir el trabajo existente.
- Service worker con copia local de app, fuentes y Biblia; actualizaciones solicitadas fuera del modo Presentar.

Los tres cantos incluidos son textos originales de demostración de Lumen. No contienen letras comerciales importadas.

**Reina-Valera 1960 integrada mediante importación local.** En **Biblia → Importar Reina-Valera 1960**, selecciona `rvr1960-lumen.json` una vez en cada navegador. Queda disponible para búsqueda, comparación, selección y proyección, con 66 libros, 1,189 capítulos y 31,104 versículos. Funciona sin conexión y se incluye en los respaldos. El importador verifica el archivo antes de guardarlo. La nueva carpeta `dist` está compilada y probada; el enlace público aún necesita actualizarse. [Instalación y pruebas](docs/14-rvr1960-local.md).

## Cómo probar

1. En **Mi culto**, selecciona una canción y una diapositiva.
2. En modo **Preparar**, la selección cambia solamente la vista previa. Usa **Proyectar** o Enter para enviarla.
3. Abre **Proyección**, mueve la nueva ventana a la segunda pantalla y activa pantalla completa.
4. Pulsa **Presentar** para enviar la diapositiva seleccionada. En ese modo, un clic en otra diapositiva la envía directamente. Seleccionar un momento de la agenda prepara su vista previa; pulsa **Presentar** o **Proyectar** para enviarlo.
5. Usa flechas para avanzar, **B** para negro y **C** para ocultar texto. Estos atajos se suspenden durante la escritura y los diálogos.
6. Ejecuta **Preparar sin conexión**, espera la instalación de la copia local y prueba la presentación desconectando internet.
7. Exporta regularmente una copia desde **Configuración**.

## Buscar alabanzas gratis y prepararlas

La búsqueda ya funciona al publicar solo **dist** en Netlify: en un dominio público se conecta directamente al catálogo, sin servidor de la Mac, claves API ni funciones de pago. [Pasos para actualizar el mismo sitio y mantener el plan gratuito](docs/10-netlify-free.md).

En **Alabanzas → Buscar catálogo gratis**, escribe el título o artista, elige una grabación y revisa sus secciones. Pulsa directamente **Revisar y preparar para el culto → Guardar y añadir al culto**. Después pulsa **Proyectar**. No hay casilla de confirmación previa ni requiere Gemini o una clave API. La procedencia se conserva; no se atribuye una licencia automáticamente a las letras importadas.

El catálogo LRCLIB puede no tener todas las alabanzas; no busca por frases dentro de las letras. Si la fuente no marca coros y versos, los párrafos quedan como estrofas para revisar en el editor. Las letras ya guardadas funcionan sin internet. [Alcance, privacidad y límites](docs/09-free-online-lyrics.md).

## Leer versículos con un solo clic

1. En **Biblia**, abre la proyección.
2. Selecciona el primer versículo y pulsa **Proyectar pasaje**.
3. Sin salir de Biblia, pulsa otro versículo: se envía directamente. También puedes buscar otra referencia y pulsar un resultado.
4. **Pausar proyección directa** permite seleccionar sin cambiar la salida. Cambiar de libro, capítulo o versión no envía nada hasta pulsar un versículo.
5. Vuelve a **Mi culto**, selecciona tu presentación y pulsa **Proyectar**. Al regresar a Biblia debes activar de nuevo **Proyectar pasaje**.

Los textos largos conservan todas sus partes; usa las flechas inferiores para leerlas. Negro, pérdida de conexión de la salida o salir de Biblia desactivan el envío directo. [Guía de esta actualización](docs/12-bible-direct.md).

## Integración anterior de Gemini

El panel de configuración y el buscador opcional de Gemini se retiraron de la interfaz. La aplicación no comprueba su conexión ni le envía búsquedas. Se mantiene el catálogo gratuito.

El código del antiguo servidor local se conserva con sus pruebas de seguridad. No se ha leído, borrado ni revocado una clave que pudiera existir en el archivo privado `.local/gemini.json`; ese archivo nunca debe publicarse ni compartirse. La [documentación anterior](docs/07-gemini-search.md) describe la integración histórica, no el flujo actual.

## Presentar desde el enlace publicado (Windows y Mac)

Guarda tu PowerPoint como **PDF**, con una diapositiva por página. En Lumen abre **Presentaciones → Importar PDF**, revisa las páginas y pulsa **Añadir presentación al culto → Proyectar**. También admite arrastrar el PDF dentro del recuadro. No requiere Adobe, Gemini, un servidor local ni una API de conversión. Los límites son **30 MB y 80 páginas**, con imágenes estáticas. [Guía de uso y actualización de Netlify](docs/11-pdf-presentations-web.md).

Se procesa en el navegador y se guarda en la biblioteca de ese navegador. Exporta una copia para compartirla con otro equipo. La aplicación debe estar actualizada para que aparezca **Importar PDF**; preparar `dist` no publica por sí solo la nueva versión.

## PowerPoint con efectos en Windows

**Actualización del 22 de septiembre:** requiere el auxiliar **2**, incluido en el ZIP nuevo. Cierra el auxiliar anterior, extrae la nueva descarga en otra carpeta y conecta con el nuevo código. Conserva los originales y la biblioteca; no necesitas borrar ni reinstalar sus datos. Se activa la ventana de presentación y se verifica que no esté oculta/minimizada ni en otro monitor antes de confirmar la salida. Todavía debe comprobarse la corrección en la Windows afectada.

En **Presentaciones → Preparar Windows por primera vez**, descarga el auxiliar y extrae el ZIP. Abre **Iniciar Lumen PowerPoint.cmd**, copia su código en Lumen, pulsa **Conectar PowerPoint** y elige la pantalla del proyector. Usa Windows con PowerPoint de escritorio y Edge o Chrome; permite el acceso local para Lumen si lo solicita.

Abre también la salida de Lumen en la pantalla del proyector. Importa el archivo con **Importar PPTX con efectos**, añádelo al culto y pulsa **Proyectar**. Las flechas recorren las animaciones y después las diapositivas. Tras proyectar un versículo, selecciona el PPTX en **Mi culto** y pulsa **Reanudar PowerPoint** para volver al mismo paso.

Esta integración usa PowerPoint real, no una reproducción dentro de HTML. No tiene un servicio de conversión de pago; requiere tu PowerPoint instalado y funcionando. Los cambios de diapositiva son manuales, aunque las animaciones automáticas dentro de cada diapositiva se conservan. Los PDF mantienen su avance automático independiente.

Guarda los originales aparte: los respaldos de Lumen llevan las miniaturas y referencias, **no el PPTX nativo**. En otra Windows importa de nuevo el original. [Instalación, límites y ensayo obligatorio](docs/13-windows-powerpoint.md). Preparar la carpeta `dist` no publica automáticamente la actualización.

## Conversión estática de PowerPoint (Mac local)

Para eliminarlo, selecciona la presentación en **Presentaciones → Eliminar de biblioteca** y confirma; puedes deshacer mientras sigas en esa sección. Para retirarlo solo del programa, usa **Mi culto → selecciona la presentación → Preparar → Quitar presentación del culto**. Estas acciones no cambian la salida actual ni borran el archivo original. Se conservan las imágenes que pueden necesitar los cultos y la salida; no es una limpieza de espacio.

1. Guarda o descarga la presentación en formato **Presentación de PowerPoint (.pptx)**. Los `.ppt` antiguos deben guardarse como `.pptx` desde PowerPoint.
2. Abre **Presentaciones → Importar PowerPoint** y selecciona el archivo, o arrástralo al área indicada.
3. Espera la conversión y revisa las miniaturas con **Anterior / Siguiente**. Esta vista no cambia la proyección en vivo.
4. Pulsa **Añadir presentación al culto**. En **Mi culto**, abre la proyección y pulsa **Proyectar**.
5. Usa los botones de diapositiva anterior/siguiente o las flechas **← →** desde **Mi culto**. Los atajos de salida se suspenden al revisar la biblioteca de Presentaciones.
6. Exporta una copia de seguridad: incluye también las diapositivas importadas.

Límites: **30 MB y 80 diapositivas por archivo**. Se guardan imágenes estáticas, no un PowerPoint editable. No se reproducen animaciones, transiciones, audio ni video incrustado. No se proyectan notas y se omiten las diapositivas ocultas. Las fuentes ausentes y ciertos efectos pueden cambiar respecto a PowerPoint, por lo que debes revisar el resultado antes del culto. Conserva tu archivo original por separado.

La conversión funciona localmente en esta Mac con LibreOffice y Poppler ya disponibles, sin enviar el archivo a internet. Requiere mantener el iniciador de Lumen abierto. Las diapositivas guardadas pueden proyectarse sin internet ni conversor; no vuelven a convertirse al recargar. En otra computadora debe prepararse el conversor antes de importar archivos nuevos. Esta entrega implementa ese conversor únicamente para macOS. Consulta [compatibilidad y detalles de la entrega](docs/08-powerpoint-presentations.md).

### Avance automático de diapositivas estáticas (PDF / conversión Mac)

En **Mi culto**, selecciona una presentación y abre la ventana de proyección. Proyecta la diapositiva desde la que quieres empezar. En **Avance automático**, elige **Cambiar cada (segundos)** y pulsa **Iniciar avance automático**. Por ejemplo, `10` cambia de diapositiva cada diez segundos. Se admiten números enteros entre 2 y 600 segundos.

Activa **Repetir al terminar** para volver a la primera diapositiva en bucle. Sin repetición, se detiene en la última diapositiva, sin pasar al siguiente momento del culto. **Pausar automático** conserva lo que está en pantalla. Al volver a iniciarlo, comienza un intervalo completo desde la diapositiva que está al aire.

El tiempo y la repetición se guardan al iniciar para ese momento del culto y se incluyen en su respaldo. Puedes ir a **Biblia, Alabanzas, Presentaciones u otra sección**, abrir un editor o seleccionar otro momento para prepararlo: el avance continúa con la presentación que está al aire. Fuera de su panel verás un aviso **Sigue proyectándose** con un botón para pausarla.

Se detiene al proyectar otro contenido, navegar manualmente en la salida, poner negro/solo fondo, quitar del culto la presentación en curso o perder la conexión/control de la salida. No se reinicia solo al abrir o recargar Lumen. Mantén abiertas las ventanas de Lumen y proyección y el equipo despierto: cerrar el navegador o suspender el equipo interrumpe el funcionamiento; las pestañas en segundo plano pueden sufrir retrasos. Un temporizador retrasado avanza una sola diapositiva, sin saltar varias para compensar. PowerPoint nativo conserva su funcionamiento separado mediante el auxiliar de Windows.

## Desarrollo

Requiere Node.js 22.13 o posterior y pnpm. Las dependencias están fijadas en `pnpm-lock.yaml`.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm test
pnpm preview
```

En esta computadora también puedes usar las tareas de VS Code o:

```sh
sh scripts/lumen.sh dev
sh scripts/lumen.sh build
sh scripts/lumen.sh test
sh scripts/lumen.sh preview
```

La copia offline se verifica en la versión compilada (`4173`), no en el servidor de desarrollo (`5173`).

### Pruebas del navegador

Con la versión compilada corriendo en `4173`:

```sh
LUMEN_BROWSER_PATH='/Applications/Brave Browser.app/Contents/MacOS/Brave Browser' pnpm test:e2e
```

En otras computadoras, instala Chromium con Playwright y omite `LUMEN_BROWSER_PATH`. Las pruebas utilizan un perfil aislado, no las pestañas ni datos personales del usuario.

## Límites actuales

- Es una versión local de validación; todavía no es el MVP SaaS multi-iglesia completo.
- No hay inicio de sesión, backend multi-iglesia ni sincronización entre computadoras. La búsqueda gratuita no garantiza encontrar todas las canciones.
- Solo una salida y un controlador activo por perfil. La colocación en el proyector es manual.
- Los archivos se almacenan en IndexedDB en esta entrega; la migración a OPFS para medios grandes está pendiente.
- Videos MP4/WebM compatibles con el navegador, en bucle, sin audio. No incluye códecs/transcodificación ni preservación exacta del punto de reproducción al recargar.
- El navegador puede denegar almacenamiento persistente. Lumen lo avisa; no garantiza almacenamiento indefinido si se borran datos o falta espacio.
- El estado de cada cue proyectada se conserva, pero el programa completo no implementa todavía revisiones inmutables/versionadas.
- El texto se pagina y ajusta automáticamente al área segura; revisa la legibilidad a distancia en el proyector real.
- No se ha realizado todavía una prueba física con el proyector de la iglesia ni un ensayo continuo de dos horas.

## Fuentes bíblicas

RV1909 de [eBible.org](https://ebible.org/details.php?id=spaRV1909), identificada como dominio público. Se conserva la ortografía original. El proceso de importación está en `scripts/import-bible.mjs`; `public/bible/provenance.json` registra origen, hash, fecha y conteos.

Las dos ediciones adicionales provienen de eBible.org. VBL se distribuye bajo CC BY-SA 4.0; SBLM es de dominio público y está marcada como borrador. Créditos y avisos completos en `public/bible/licencias.html` y detalles en [la entrega 0.2](docs/05-bibles-backgrounds-release.md).

## Documentación

1. [Definición del producto](docs/01-product-blueprint.md)
2. [Arquitectura técnica](docs/02-technical-architecture.md)
3. [Plan completo de desarrollo](docs/03-development-plan.md)
4. [Primera entrega local y verificación](docs/04-local-release.md)
5. [Biblias, apariencia y fondos — entrega 0.2](docs/05-bibles-backgrounds-release.md)
6. [Diseño y coordinación — entrega 0.3](docs/06-professional-workspace.md)
7. [Gemini, seguridad y activación — histórica, interfaz retirada](docs/07-gemini-search.md)
8. [Presentaciones PowerPoint — entrega 0.5](docs/08-powerpoint-presentations.md)
9. [Presentaciones PDF desde la web](docs/11-pdf-presentations-web.md)
10. [Biblia con proyección directa](docs/12-bible-direct.md)
11. [PowerPoint con efectos en Windows](docs/13-windows-powerpoint.md)

## Decisión central

La nube apoyará cuentas, sincronización, respaldo e IA. La presentación en vivo funcionará desde una copia local verificada y no dependerá de internet.

## Próximo paso

Publicar la actualización en el mismo Netlify e instalar y ensayar el auxiliar en la Windows de la iglesia. Después, completar las revisiones inmutables del programa y añadir backend y autenticación multi-iglesia. La fiabilidad local seguirá siendo requisito antes de abrir una beta multi-iglesia.
