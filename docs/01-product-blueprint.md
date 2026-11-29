# Lumen Church — Definición del producto

**Estado:** borrador de trabajo v0.1  
**Fecha:** 11 de septiembre de 2026  
**Propósito:** acordar qué producto construiremos antes de escribir código.

## 1. Resumen ejecutivo

Lumen Church será una plataforma de presentación para iglesias que permite preparar un culto y controlar, en tiempo real, el contenido visible para la congregación. El operador trabaja desde una interfaz de control y una ventana independiente muestra únicamente la salida de proyección.

La promesa principal no es “tener muchas funciones”. Es esta:

> Preparar y proyectar un culto completo con rapidez, seguridad y calidad visual, incluso si internet falla.

El producto será local-first: la nube servirá para cuentas, sincronización, respaldo, colaboración e inteligencia artificial, pero la proyección en vivo no dependerá de ella.

## 2. Problema que resuelve

Hoy muchas iglesias combinan archivos, presentaciones, sitios bíblicos, carpetas de videos y letras copiadas manualmente. Esto produce:

- Preparación lenta y repetitiva.
- Errores en letras, referencias y orden del programa.
- Cambios improvisados difíciles durante el culto.
- Diseños visuales inconsistentes.
- Dependencia de internet para encontrar contenido.
- Riesgo de mostrar al público controles, notificaciones o ventanas incorrectas.
- Falta de trazabilidad sobre derechos, fuentes y uso de canciones.

Lumen unifica preparación, biblioteca, Biblia, temas, multimedia y operación en vivo en una sola experiencia.

## 3. Usuarios principales

### Operador de multimedia

Es el usuario primario. Necesita encontrar contenido en segundos, activar una sección con un clic o teclado, ver qué está al aire y recuperarse de cualquier error sin interrumpir el culto.

### Planificador del culto

Prepara previamente el orden, selecciona canciones y textos, deja notas y comprueba que todos los recursos estén listos.

### Administrador de contenido

Mantiene letras, metadatos, temas, logos, imágenes, videos, licencias y versiones bíblicas.

### Administrador de la iglesia

Gestiona miembros, permisos, identidad visual, almacenamiento, integraciones y facturación futura.

### Líder de alabanza o predicador

En versiones posteriores podrá consultar el programa, proponer cambios o controlar una vista remota limitada, sin acceso a configuraciones críticas.

## 4. Principios del producto

1. **El culto no depende de internet.** Todo servicio debe poder descargarse y verificarse antes de comenzar.
2. **La salida es determinista.** La misma señal produce el mismo cuadro; Gemini nunca controla directamente la pantalla.
3. **Una acción para lo frecuente.** Coro, siguiente versículo, negro y limpiar pantalla deben estar a un clic o tecla.
4. **El operador conserva el control.** La IA propone; una persona confirma.
5. **El contenido tiene procedencia.** Letras, Biblias y multimedia conservan fuente, licencia y atribución cuando corresponda.
6. **En vivo se prioriza la seguridad.** Se separan preparación y presentación para evitar ediciones o salidas accidentales.
7. **Degradación elegante.** Si falla Gemini, una API, la sincronización o la nube, permanecen disponibles los controles esenciales.
8. **Diseño sobrio y legible.** La belleza no debe competir con la velocidad ni la claridad.

## 5. Alcance del MVP

El MVP no intenta igualar todo ProPresenter. Debe poder dirigir de principio a fin un culto real con una sola salida de proyección.

### Incluido

- Cuenta, iglesia y roles básicos.
- Biblioteca privada de alabanzas de la iglesia.
- Creación, edición y búsqueda por título, artista, alias y fragmentos autorizados.
- Secciones de canción: intro, verso, pre-coro, coro, puente, instrumental, final y sección personalizada.
- Arreglos reutilizables con distinto orden de secciones.
- División manual de cada sección en una o más diapositivas.
- Asistente opcional de Gemini para normalizar búsquedas, proponer secciones y limpiar formato.
- Programa del culto con canciones, pasajes bíblicos, texto libre, imágenes, videos y separadores/notas.
- Biblia Reina-Valera 1909 incluida para búsqueda y uso offline.
- Adaptador preparado para añadir proveedores y versiones con otras licencias.
- Temas con fondo, tipografía, tamaño, color, alineación, posición, sombra y transición básica.
- Biblioteca multimedia de imágenes y videos compatibles.
- Ventana independiente de proyección.
- Controles de siguiente, anterior, negro, limpiar texto, pausar/reanudar video y salto directo.
- Vista previa y estado inequívoco de “en vivo”.
- Atajos de teclado configurables en una fase de estabilización del MVP.
- Descarga previa del paquete del culto y verificación de recursos.
- Funcionamiento offline del servicio descargado.
- Sincronización posterior de cambios y registro local de eventos de presentación.
- Recuperación de la última diapositiva tras recargar o reabrir la salida.
- Atribución bíblica y metadatos de copyright de canciones.

### Fuera del MVP

- Catálogo global de letras comerciales.
- Importación directa desde SongSelect/CCLI sin acuerdo oficial.
- Generación de letras completas con IA.
- Varias salidas simultáneas, pantalla de escenario o confidence monitor.
- NDI, SDI, captura de cámara, lower thirds para streaming u OBS.
- PowerPoint, Keynote o importadores complejos.
- Edición colaborativa simultánea avanzada.
- Control remoto móvil completo.
- Audio multipista, MIDI, DMX o automatización de luces.
- Marketplace de temas.
- Aplicaciones nativas para todas las plataformas.

## 6. Módulos funcionales

### 6.1 Alabanzas

Una alabanza es el contenido canónico; un arreglo es una secuencia reutilizable de sus secciones; una instancia dentro de un culto puede modificar ese arreglo sin alterar el original.

Funciones:

- Crear o importar texto proporcionado legalmente por la iglesia.
- Registrar título, título alternativo, artista, autores, año, CCLI u otro identificador, editorial, fuente y estado de derechos.
- Detectar duplicados por título, autores e identificadores.
- Separar la letra en secciones y diapositivas.
- Reordenar mediante arrastrar y soltar, además de acciones accesibles por teclado.
- Guardar varios arreglos: “domingo”, “acústico”, “jóvenes”, etc.
- Previsualizar el resultado con el tema elegido.
- Buscar tolerando errores tipográficos, tildes, alias y coincidencia semántica.
- Registrar cuándo se proyectó una canción para generar reportes; el envío automático a un tercero solo llegará con una integración autorizada.

Regla legal: Lumen no ofrecerá una biblioteca pública de letras protegidas ni reconstruirá letras a partir de la memoria del modelo. CCLI presenta SongSelect como una fuente oficial de letras para iglesias con licencia y admite integraciones de terceros, pero una integración de Lumen deberá negociarse y usar una interfaz autorizada; no se hará scraping. [Fuente oficial de SongSelect](https://ccli.com/global/about/songselect).

### 6.2 Biblia

Funciones:

- Navegar por libro, capítulo y versículo.
- Interpretar referencias como `Juan 3:16`, `Jn 3 16-18` o `salmo veintitrés`.
- Buscar palabras o frases en una versión.
- Seleccionar rangos continuos o versículos individuales.
- Crear una diapositiva o varias según reglas de longitud.
- Cambiar al versículo anterior o siguiente durante la presentación.
- Comparar versiones cuando la licencia permita ese uso.
- Mostrar nombre/abreviatura de la versión y atribución correspondiente.

El MVP incluirá Reina-Valera 1909, que eBible.org identifica como dominio público, y guardará el texto localmente para uso sin conexión. [Ficha oficial de RV1909](https://ebible.org/details.php?id=spaRV1909).

Para versiones modernas se implementará un adaptador de proveedores. API.Bible ofrece un catálogo unificado, pero exige revisar la licencia de cada versión, atribuir el contenido, implementar sus requisitos de uso y refrescar el contenido cacheado al menos cada 30 días; el uso comercial requiere un plan compatible. [Documentación](https://docs.api.bible/quick-start/working-with-bibles/) y [condiciones vigentes](https://api.bible/terms-and-conditions).

### 6.3 Programa del culto

Un programa contiene bloques ordenados. Cada bloque se expande en cues o señales proyectables.

Tipos iniciales:

- Alabanza.
- Pasaje bíblico.
- Texto libre.
- Imagen.
- Video.
- Título/separador no proyectable.

Funciones:

- Crear desde cero o duplicar un servicio anterior.
- Reordenar bloques y cues.
- Aplicar un tema general y excepciones por elemento.
- Marcar un elemento como preparado, con advertencia o incompleto.
- Descargar un “paquete offline” con todo lo necesario.
- Ejecutar una revisión previa de fuentes, medios, licencias y espacio local.
- Congelar una revisión para presentar, conservando los cambios posteriores como borrador.

### 6.4 Proyección en vivo

La proyección tiene cuatro estados explícitos:

- **Live:** muestra la cue activa.
- **Clear:** mantiene fondo/medio pero oculta texto.
- **Black:** muestra negro inmediato.
- **Disconnected:** el controlador perdió contacto; la salida conserva el último cuadro válido y muestra la alerta solo al operador.

El operador siempre verá:

- Qué está al aire.
- Qué está seleccionado como siguiente.
- Estado de conexión con la salida.
- Estado online/offline.
- Estado de descarga de cada recurso.
- Un botón de emergencia para negro.

### 6.5 Temas y diseño visual

Un tema define tokens y reglas, no una imagen final fija:

- Fondo de color, degradado, imagen o video.
- Superposición para contraste.
- Familia, peso, tamaño, interlineado y tracking.
- Caja de texto, ancho máximo, posición y márgenes seguros.
- Color, sombra y contorno.
- Alineación y transformación.
- Transición de entrada/salida y duración.
- Estilo de referencia y copyright.

El MVP entregará cuatro temas curados: Minimal, Dark, Modern y Youth. El editor usará controles limitados y coherentes; un editor visual totalmente libre queda para después porque aumenta mucho la complejidad y permite diseños frágiles.

### 6.6 Biblioteca multimedia

- Subir, etiquetar, buscar, previsualizar, archivar y reutilizar recursos.
- Conservar nombre original, tipo MIME, dimensiones, duración, tamaño, hash, propietario y derechos declarados.
- Generar miniaturas.
- Validar formatos antes del culto.
- Descargar solo los medios usados por el servicio.
- Evitar duplicados por hash.

Inicialmente se soportarán imágenes JPEG/PNG/WebP y videos MP4/H.264 sin prometer reproducción universal de cualquier códec. El sistema advertirá cuando un archivo no sea compatible; la transcodificación automática será posterior.

### 6.7 Asistente Lumen con Gemini

Casos de uso admitidos:

- Convertir una consulta imprecisa en intención, posibles títulos, artistas y términos alternativos.
- Reordenar resultados de la biblioteca autorizada.
- Proponer la estructura de una letra proporcionada por el usuario.
- Limpiar espacios, mayúsculas y signos sin cambiar palabras silenciosamente.
- Sugerir referencias bíblicas relacionadas, mostrando que son sugerencias.
- Detectar posibles duplicados o metadatos incompletos.

Casos no admitidos:

- Pedir o mostrar la letra completa de una canción que no está en la biblioteca autorizada.
- Importar una letra desde resultados web no licenciados.
- Sustituir una búsqueda verificable con una respuesta inventada.
- Activar la salida de proyección sin confirmación humana.
- Bloquear una operación esencial cuando no haya internet o cuota.

## 7. Búsqueda inteligente de alabanzas

La búsqueda será híbrida y seguirá este orden:

1. Normalización local: minúsculas, tildes, puntuación, variantes y errores comunes.
2. Búsqueda textual local por título, alias, artista, autores y fragmentos que la iglesia está autorizada a conservar.
3. Búsqueda semántica sobre embeddings de esos mismos datos autorizados cuando esté disponible.
4. Gemini, solo si la consulta es ambigua y hay conexión, devuelve una estructura con intención, entidades, consultas alternativas y candidatos probables.
5. Lumen cruza esa respuesta con la biblioteca real y muestra resultados con una explicación de coincidencia.
6. Si no existe el contenido, ofrece crear/importar desde una fuente autorizada; no rellena la letra.

Gemini soporta salidas ajustadas a un esquema JSON y embeddings multilingües, apropiados para este flujo. La integración quedará detrás de un proveedor intercambiable y el identificador del modelo será configuración, no lógica de negocio. [Salidas estructuradas](https://ai.google.dev/gemini-api/docs/structured-output) y [embeddings](https://ai.google.dev/gemini-api/docs/embeddings).

## 8. Experiencia y estructura de pantallas

### Navegación principal

- Inicio.
- Cultos.
- Alabanzas.
- Biblia.
- Multimedia.
- Temas.
- Equipo.
- Configuración.

### Constructor de culto

- Columna izquierda: programa ordenado.
- Área central: editor o biblioteca contextual.
- Panel derecho: vista previa y propiedades.
- Barra superior: nombre, fecha, estado de guardado y botón “Preparar para offline”.
- Barra inferior: errores, advertencias y tamaño del paquete.

### Modo en vivo

- Izquierda: orden del culto y estado de cada bloque.
- Centro: cuadrícula grande de cues/secciones activables.
- Derecha: “Preview” y “Live” claramente diferenciados.
- Barra inferior persistente: anterior, siguiente, clear, black, estado del proyector y reloj.

En modo en vivo se reducen animaciones del panel, se agrandan objetivos de clic y se bloquean acciones destructivas. Las animaciones de la salida pueden continuar según el tema.

### Ventana de proyección

- Sin navegación ni controles visibles.
- Relación adaptable, con área segura 16:9 como referencia.
- Cursor oculto tras inactividad.
- Pantalla completa bajo acción explícita del usuario.
- Mensajes de error nunca visibles para la congregación.

### Lenguaje visual

- Modo oscuro como experiencia principal del operador.
- Jerarquía basada en contraste, espacio y tamaño; pocos bordes.
- Acento luminoso propio de Lumen, reservado para estado activo.
- Tipografía de interfaz altamente legible; tipografías de proyección configurables.
- Microanimaciones de 120–220 ms en el panel, desactivables por accesibilidad.
- Navegación completa por teclado, foco visible y contraste WCAG AA.

## 9. Funciones futuras priorizadas

### Próxima versión

- Varias versiones bíblicas con licencias verificadas.
- Historial y comparación de revisiones.
- Plantillas de cultos recurrentes.
- Control remoto de solo presentación.
- Colaboración básica y comentarios.
- Integración oficial con un proveedor de canciones.
- Exportación de reportes CCLI.

### Producto avanzado

- Varias salidas y pantalla de escenario.
- Sincronización entre dispositivos en red local.
- Tauri u otro shell de escritorio para control nativo de ventanas y mayor fiabilidad.
- NDI/SDI/OBS y lower thirds.
- Integraciones con planificación, calendarios y almacenamiento.
- MIDI, Stream Deck y automatizaciones.
- Marketplace de temas y contenido autorizado.
- Aplicación móvil de control limitada.

## 10. Métricas de éxito

- Un culto completo puede ejecutarse en modo avión después de la preparación.
- Latencia local p95 desde clic/tecla hasta actualización de salida menor de 150 ms.
- Recuperación de la salida y última cue en menos de 5 segundos después de una recarga controlada.
- Cero llamadas externas necesarias durante el modo en vivo.
- Al menos 95 % de búsquedas de contenido existente resueltas en los primeros cinco resultados.
- Cero importaciones automáticas de letras sin fuente/licencia declarada.
- Cero errores críticos en una prueba continua de presentación de dos horas.
- Un operador nuevo puede preparar y proyectar un servicio guiado sin capacitación técnica extensa.

## 11. Supuestos iniciales que debemos validar

- El producto podrá convertirse en SaaS multi-iglesia, aunque el piloto comience con una iglesia.
- El idioma inicial será español y la región inicial será Latinoamérica.
- El entorno soportado del MVP será computadora de escritorio con Chrome o Edge reciente, una pantalla de operador y una salida HDMI/proyector.
- La salida objetivo inicial será 1080p; 4K se probará, pero no será promesa del primer corte.
- Las iglesias aportarán letras y medios que tengan derecho a usar.
- La primera Biblia incluida será RV1909; las versiones modernas requerirán decisiones comerciales y legales separadas.
- Gemini será una mejora online opcional y usará un proyecto con facturación en producción.

## 12. Decisiones que aún requieren al fundador

1. ¿Lumen será gratuito para iglesias, de pago o freemium? Esto cambia licencias bíblicas, infraestructura y modelo de soporte.
2. ¿El primer piloto será en Windows, macOS o ambos?
3. ¿Qué versiones bíblicas son imprescindibles además de RV1909?
4. ¿La iglesia piloto ya posee licencia CCLI/SongSelect y qué uso necesita reportar?
5. ¿Cuál es el equipo real del piloto: navegador, sistema operativo, resolución, proyector y conexión?

