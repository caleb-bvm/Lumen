# Lumen Church — Arquitectura técnica propuesta

**Estado:** decisión recomendada v0.1  
**Fecha:** 11 de septiembre de 2026

## 1. Decisión arquitectónica

Construir Lumen como una aplicación web instalable y local-first, con un backend multi-tenant en la nube. La preparación podrá sincronizarse entre dispositivos, pero la reproducción en vivo se ejecutará completamente desde el dispositivo del operador.

La aplicación React será el núcleo compartido. Primero se distribuirá como PWA para validar el producto; antes de prometer soporte de producción amplio, se evaluará empaquetar ese mismo núcleo en Tauri para obtener control nativo más predecible de ventanas, almacenamiento y actualizaciones.

### Por qué no una web tradicional

Una aplicación web que consulta el servidor en cada cambio fallaría exactamente cuando más importa. Además, el navegador no garantiza control uniforme de monitores: la Window Management API permite consultar y elegir pantallas, pero sigue siendo experimental y no está disponible de forma general en todos los navegadores. El MVP soportará Chrome/Edge de escritorio, ofrecerá apertura guiada de la salida y siempre tendrá un flujo manual de “abrir, mover y poner en pantalla completa”. [Estado de compatibilidad en MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window_Management_API) y [especificación W3C](https://www.w3.org/TR/window-management/).

## 2. Límites del sistema

### En el dispositivo del operador

- Interfaz de preparación y modo en vivo.
- Copia local de contenido estructurado.
- Recursos descargados del servicio.
- Motor de presentación.
- Ventana de salida.
- Canal local de comandos y confirmaciones.
- Cola de cambios pendiente de sincronización.
- Comprobación de integridad y espacio.

### En la nube

- Identidad, iglesias y permisos.
- Base de datos principal y respaldo.
- Almacenamiento original de medios.
- Sincronización entre dispositivos.
- Funciones seguras para Gemini y proveedores bíblicos.
- Procesamiento de miniaturas y, posteriormente, transcodificación.
- Auditoría, métricas y alertas.

### Fuera del camino crítico en vivo

- Gemini.
- API.Bible u otro proveedor.
- Sincronización cloud.
- Analítica.
- Generación de miniaturas.
- Correo y facturación.

## 3. Vista de componentes

```mermaid
flowchart LR
  subgraph Device[Dispositivo del operador]
    UI[Control / Live UI]
    Local[(IndexedDB + OPFS)]
    SW[Service Worker]
    Bus[Canal local + protocolo de sesión]
    Output[Ventana de proyección]
    Sync[Motor de sincronización]
    UI --> Local
    SW --> Local
    UI --> Bus --> Output
    Local --> Output
    Local --> Sync
  end

  subgraph Cloud[Nube]
    Auth[Autenticación]
    DB[(PostgreSQL)]
    Media[Object Storage]
    API[Funciones seguras]
    AI[Gemini]
    Bible[Proveedores bíblicos]
    API --> AI
    API --> Bible
    API --> DB
  end

  Sync <--> DB
  Sync <--> Media
  UI --> Auth
  UI --> API
```

## 4. Flujo crítico

### Preparación

1. El usuario edita contra la copia local para obtener respuesta inmediata.
2. Cada mutación se agrega a una cola persistente con identificador idempotente.
3. El sincronizador envía cambios cuando hay conexión.
4. El servidor valida permisos, aplica la mutación y devuelve la revisión aceptada.
5. Conflictos simples se resuelven por campo; cambios incompatibles se presentan al usuario.

### Preparar para offline

1. Se crea una revisión congelada del culto.
2. Se calcula un manifiesto con canciones, pasajes, temas, fuentes y medios.
3. Se descarga cada dependencia y se comprueba su hash.
4. Se estima el espacio disponible y se solicita almacenamiento persistente al navegador.
5. Se ejecuta una reproducción de prueba silenciosa de imágenes, fuentes y primeros cuadros de video.
6. El culto recibe estado **Listo offline** solo si todo lo crítico está verificado.

IndexedDB, Cache API y OPFS están sujetos a cuotas y políticas de expulsión del navegador. Por eso no basta con “tener un service worker”: Lumen debe medir almacenamiento, pedir persistencia, advertir sobre presión de espacio y verificar nuevamente antes de presentar. [Cuotas de almacenamiento](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) y [OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system).

### Presentación

1. El controlador carga exclusivamente la revisión congelada y local.
2. Una acción crea un comando con número de secuencia creciente.
3. La salida ignora comandos antiguos o duplicados, renderiza el nuevo estado y confirma recepción.
4. El controlador actualiza “Live” solo después de la confirmación, con un timeout visual si no llega.
5. Un heartbeat detecta desconexión; la salida conserva el último cuadro correcto.
6. Al recargar, la salida solicita el snapshot completo más reciente y no reconstruye estado desde comandos parciales.

### Después del culto

1. Eventos, cambios y estadísticas se conservan en la cola local.
2. La sincronización se reanuda cuando vuelve internet.
3. Los registros de uso de canciones pueden exportarse; un envío a CCLI necesitará integración autorizada.

## 5. Protocolo controlador–salida

La comunicación primaria en el mismo navegador será `BroadcastChannel`; si la ventana fue abierta por el controlador, `postMessage` servirá como ruta alternativa. No se usará WebSocket para el caso local porque introduciría dependencia innecesaria de red.

Cada mensaje tendrá:

- `protocolVersion`.
- `sessionId`.
- `commandId`.
- `sequence` monotónica.
- `sentAt`.
- `type`.
- `payload` validado.
- `snapshotRevision`.

Mensajes mínimos:

- `HELLO` / `READY`.
- `SET_SNAPSHOT`.
- `TAKE_CUE`.
- `SET_MODE` (`live`, `clear`, `black`).
- `MEDIA_CONTROL`.
- `ACK`.
- `HEARTBEAT`.
- `REQUEST_SNAPSHOT`.

La salida será un renderer puro: recibe un snapshot validado, resuelve recursos locales y dibuja. No contiene lógica de edición, búsqueda, nube ni IA.

## 6. Persistencia local

### Cache API

- Shell de la aplicación.
- Rutas esenciales.
- Iconos y fuentes propias.
- Página de recuperación offline.

### IndexedDB mediante Dexie

- Iglesias y usuario activo mínimos.
- Canciones, secciones y arreglos.
- Cultos, elementos, cues y revisiones congeladas.
- Temas y metadatos de medios.
- Texto bíblico incluido y pasajes autorizados en caché.
- Cola de salida, cursor de sincronización y conflictos.
- Última sesión y estado de proyección.

### OPFS

- Imágenes y videos descargados.
- Miniaturas locales.
- Fuentes permitidas.
- Manifiestos y archivos de integridad.

No se considerará el navegador como respaldo. La nube conserva el origen de datos sincronizados y el usuario podrá exportar su biblioteca.

## 7. Sincronización

### Reglas

- Identificadores UUID generados en el cliente.
- Mutaciones idempotentes.
- `organization_id` en todo registro perteneciente a una iglesia.
- `revision`, `updated_at`, `updated_by` y borrado lógico.
- Cursor incremental por organización/dispositivo.
- Reintentos con backoff y jitter.
- Sincronización de binarios separada de metadatos.
- Hash de contenido para deduplicación y validación.

### Conflictos

- Preferencias personales: gana la última versión.
- Etiquetas y colecciones: combinación cuando sea segura.
- Canciones, arreglos y cultos: crear conflicto visible si dos personas editaron la misma revisión.
- Revisión congelada de un culto: nunca cambia durante una presentación; se crea una nueva revisión.

El MVP no usará edición colaborativa carácter por carácter. Esa función requeriría CRDT u otra capa que no aporta suficiente valor en la primera versión.

## 8. Modelo de datos conceptual

### Organización e identidad

- `organizations`: iglesia, zona horaria, idioma y configuración.
- `profiles`: datos mínimos del usuario.
- `memberships`: relación usuario–iglesia y rol.
- `invitations`: invitaciones con vencimiento.

### Alabanzas

- `songs`: metadatos canónicos, procedencia y estado de derechos.
- `song_aliases`: títulos o términos alternativos.
- `song_sections`: tipo, etiqueta, orden canónico y texto.
- `song_slides`: división visual dentro de una sección.
- `song_arrangements`: variantes guardadas.
- `arrangement_items`: referencias ordenadas a secciones.
- `song_embeddings`: vector, modelo, campos de origen y versión.

### Cultos y cues

- `services`: fecha, nombre, estado y tema predeterminado.
- `service_items`: bloques ordenados y configuración específica.
- `service_revisions`: snapshot congelado y manifiesto.
- `cues`: unidades proyectables derivadas.
- `live_sessions`: sesión activa, dispositivo y revisión.
- `live_events`: activaciones y cambios de modo para recuperación/auditoría.

### Biblia

- `bible_versions`: proveedor, identificador, licencia y políticas.
- `bible_books`: canon y nombres/alias localizados.
- `bible_verses`: solo versiones autorizadas para almacenamiento completo.
- `bible_cache_entries`: pasajes permitidos con fecha de expiración/renovación.

### Presentación y multimedia

- `themes`: nombre, tokens y propiedad.
- `theme_revisions`: historial publicado.
- `media_assets`: metadatos, hash, derechos y estado de procesamiento.
- `media_variants`: original, miniatura y variantes compatibles.

### Operación

- `sync_devices`: dispositivo, cursor y última actividad.
- `audit_logs`: actor, acción, objetivo y resumen seguro.
- `ai_requests`: tipo, modelo, estado, costo estimado y resultado no sensible.
- `usage_events`: eventos que pueden alimentar reportes de licencias.

## 9. Políticas de contenido bíblico

Cada versión bíblica tendrá una política procesable, no solo una nota legal:

- `license_type`.
- `commercial_use_allowed`.
- `full_local_copy_allowed`.
- `passage_cache_allowed`.
- `cache_max_age_days`.
- `comparison_allowed`.
- `export_allowed`.
- `modification_allowed`.
- `attribution_template`.
- `provider_tracking_required`.

El adaptador aplica esas reglas al descargar, mostrar, comparar, exportar y limpiar caché. Esto evita que una futura versión protegida herede por accidente el comportamiento permisivo de RV1909.

## 10. Integración con Gemini

### Diseño

- Toda llamada pasa por una función de servidor; la clave jamás llega al navegador.
- Una interfaz `AIProvider` desacopla el producto del modelo y endpoint concretos.
- El modelo se configura por entorno y se registra en cada resultado.
- La respuesta usa esquema JSON estricto y se valida nuevamente en el servidor.
- Se aplican timeout, límite de tokens, cuota por iglesia, rate limit y circuit breaker.
- Las sugerencias incluyen confianza y nunca se guardan o proyectan automáticamente.
- Se omiten datos personales y se minimiza el contenido enviado.

La Interactions API de Gemini está disponible de forma general y Google la recomienda para proyectos nuevos; aun así, Lumen no acoplará el dominio a esa interfaz para poder migrar. [Documentación oficial](https://ai.google.dev/gemini-api/docs/interactions-overview).

### Modelos iniciales

- Modelo rápido estable configurable para intención, clasificación y estructura.
- `gemini-embedding-2`, con dimensión reducida validada por pruebas, para búsqueda semántica.
- Modelo más costoso solo como fallback para consultas excepcionalmente ambiguas.

Los nombres cambian y tienen calendarios de retiro, de modo que ningún identificador se repartirá por el código. Se mantendrá una matriz de evaluación antes de cambiar el modelo predeterminado. [Modelos vigentes](https://ai.google.dev/gemini-api/docs/models) y [retiros](https://ai.google.dev/gemini-api/docs/deprecations).

### Flujo de búsqueda

Entrada de ejemplo: “la canción que dice tu fidelidad sigue persiguiéndome”.

Salida esperada del modelo:

- Idioma detectado.
- Consulta normalizada.
- Tipo de intención.
- Posibles título/artista, marcados como hipótesis.
- Términos alternativos.
- Referencias a los candidatos de Lumen si se proporcionaron.
- Nivel de confianza.

El servidor busca nuevamente en la base autorizada. Un nombre sugerido por el modelo no se presenta como confirmado si no existe evidencia.

### Contenido protegido

Procesar letras protegidas mediante un tercero puede exceder el permiso que una iglesia tiene para proyectarlas. Por defecto:

- La detección de secciones se hace localmente a partir de etiquetas y saltos.
- Solo título, artista, identificadores, alias y fragmentos permitidos se usan en búsquedas remotas.
- El envío de texto completo a Gemini se habilita para contenido original/dominio público o cuando la organización confirme que posee derechos suficientes.
- Lumen no usará resultados de Google Search para extraer o conservar letras.

En producción se usará cuota pagada: las condiciones de Gemini indican que el contenido del servicio no pagado puede utilizarse para mejorar productos, mientras que en servicios pagados los prompts y respuestas no se usan con ese fin. La iglesia deberá aceptar una política clara antes de activar IA sobre su contenido. [Condiciones adicionales de Gemini](https://ai.google.dev/gemini-api/terms).

### Operación y costo

- Presupuesto mensual por organización.
- Caché de normalizaciones no sensibles.
- Debounce en búsqueda; no llamar a Gemini por cada tecla.
- Métricas de latencia, tokens, error y aceptación de sugerencia.
- Respuesta local inmediata mientras la mejora semántica llega después.
- Desactivación automática si se supera cuota; nunca afecta la búsqueda básica.

Las cuotas son por proyecto y pueden producir errores 429, por lo que los reintentos y la degradación son obligatorios. [Límites oficiales](https://ai.google.dev/gemini-api/docs/rate-limits).

## 11. Proveedores bíblicos

### MVP: texto local de dominio público

RV1909 se importa durante el proceso de construcción desde una fuente verificable, se normaliza sin alterar el contenido y se acompaña de procedencia y hash. Así funcionan búsqueda, navegación y proyección sin red.

### Fase siguiente: API.Bible

Ventajas:

- Catálogo amplio bajo una API uniforme.
- Endpoints de libros, capítulos, versículos, pasajes y búsqueda.
- Metadatos de copyright/licencia.

Condiciones que afectan el diseño:

- Plan gratuito estrictamente no comercial.
- Plan comercial si Lumen monetiza.
- Licencia por versión y uso.
- Atribución visible.
- FUMS/view tracking para aplicaciones web cuando corresponda.
- Refresco de caché como mínimo cada 30 días según sus términos actuales.
- Prohibición de modificar contenido protegido.

Por eso API.Bible no será la única fuente ni estará conectada directamente desde el cliente. [Planes oficiales](https://docs.api.bible/quick-start/create-your-account/) y [preguntas de licencia](https://docs.api.bible/common-questions/).

### Alternativas

- Importar versiones de dominio público/open access con evidencia de licencia.
- Acuerdos directos con publicadores para versiones específicas.
- Permitir que una iglesia conecte su propia licencia/proveedor, sin que Lumen sublicencie el contenido.

Ninguna versión se añadirá porque “está disponible en internet”.

## 12. Stack recomendado

| Capa | Elección inicial | Motivo |
|---|---|---|
| Cliente | React + TypeScript + Vite | Aplicación altamente interactiva, rápida y sin necesidad de renderizado SEO complejo. |
| UI | CSS variables + Tailwind + Radix primitives | Sistema visual propio con componentes accesibles. |
| Animación | Motion | Transiciones controladas del panel y salida. |
| Estado | Zustand + máquina de estados explícita para Live | Estado local simple y operación crítica verificable. |
| Datos remotos | TanStack Query | Caché y mutaciones de nube separadas del estado de presentación. |
| Persistencia local | Dexie/IndexedDB + OPFS | Datos estructurados y archivos disponibles offline. |
| PWA | Service worker con Workbox | Shell instalable, precache y estrategias de recuperación. |
| Backend inicial | Supabase | PostgreSQL, Auth, RLS, Storage y funciones con menor tiempo de construcción. |
| Base de datos | PostgreSQL + `pg_trgm` + `pgvector` | Búsqueda textual, tolerancia a errores y semántica en una base madura. |
| Funciones seguras | Supabase Edge Functions o servicio Node aislado | Claves, cuotas e integraciones fuera del cliente. |
| IA | Gemini tras `AIProvider` | Búsqueda e interpretación asistida, nunca dependencia central. |
| Pruebas | Vitest + Playwright + Storybook + axe | Lógica, multi-ventana, regresión visual y accesibilidad. |
| Observabilidad | Sentry + eventos técnicos propios | Errores, rendimiento y diagnóstico sin registrar letras. |
| Escritorio futuro | Tauri | Reutiliza el frontend y puede mejorar control de ventanas/archivos. |

### Decisiones evitadas por ahora

- Next.js: Lumen es una aplicación cliente local-first, no un sitio de contenido; su complejidad de servidor no aporta suficiente valor inicial.
- Microservicios: innecesarios antes de tener carga y equipos separados.
- CRDT: pospuesto hasta validar edición concurrente real.
- Kubernetes: no corresponde a la etapa del producto.
- Una base vectorial separada: PostgreSQL basta para el volumen inicial.

## 13. Seguridad

### Identidad y autorización

- Roles iniciales: owner, admin, editor, operator y viewer.
- RLS en PostgreSQL por `organization_id`.
- Verificación de rol también en funciones de servidor.
- Invitaciones con expiración y revocación.
- MFA opcional en beta y recomendado para administradores.
- Sesiones revocables y lista de dispositivos.

### Secretos y red

- Claves de Gemini, Biblia y storage solo en servidor.
- HTTPS y cabeceras de seguridad estrictas.
- CSP que limite scripts, frames y orígenes multimedia.
- URLs firmadas de corta duración para archivos privados.
- Validación de tipo real, tamaño y extensión de subidas.
- Rate limiting por usuario, organización e IP.

### Datos y privacidad

- Cifrado en tránsito y en reposo provisto por la plataforma.
- Backups probados, no solo configurados.
- Exportación y eliminación de datos de la iglesia.
- Logs sin letras completas, tokens, pasajes innecesarios ni información sensible.
- Consentimiento y política de retención para funciones de IA.
- Auditoría de cambios de permisos, integraciones y contenido.

### Salida de proyección

- URL de sesión con token efímero, de solo lectura y alcance mínimo.
- Ningún control administrativo en la ventana de salida.
- Mensajes recibidos validados por esquema, sesión y secuencia.
- Protección contra HTML/script inyectado: todo texto se renderiza como texto, nunca como HTML arbitrario.

## 14. Fiabilidad y pruebas

### Pruebas obligatorias antes del piloto

- Preparar online y ejecutar dos horas en modo avión.
- Desconectar/reconectar internet durante presentación.
- Recargar controlador y salida en distintos órdenes.
- Cerrar accidentalmente la salida y restaurarla.
- Dormir/despertar el equipo.
- Desconectar y reconectar HDMI.
- Usar video, imagen, Biblia y canción en el mismo programa.
- Ejecutar 500 cambios de cue sin fuga de memoria visible.
- Probar poco espacio local y archivo corrupto.
- Probar permiso de popup/pantalla denegado.
- Verificar atajos con foco en distintos controles.
- Confirmar que ningún error técnico aparece en la salida pública.

### Objetivos técnicos iniciales

- Actualización local p95 menor de 150 ms.
- Transiciones a 60 fps en hardware del piloto.
- Reapertura de snapshot menor de 5 s.
- Cero dependencias cloud en el camino de `TAKE_CUE`.
- Integridad por hash de todos los medios del paquete.
- Prueba de humo después de cada despliegue.

## 15. Riesgos principales

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Control desigual de pantallas en navegadores | Alto | Navegador soportado, flujo manual fiable y spike temprano; evaluar Tauri antes de v1. |
| Expulsión/cuota de almacenamiento web | Alto | Persistencia, medición, manifiesto, verificación y shell nativo si el piloto lo exige. |
| Licencias de letras/Biblias | Alto | Proveedores autorizados, motor de políticas y procedencia obligatoria. |
| Sincronización compleja | Alto | Revisiones inmutables, outbox idempotente y sin colaboración carácter por carácter. |
| Videos/códecs variables | Alto | Formatos limitados, preflight y transcodificación posterior. |
| Alucinaciones de IA | Medio | Recuperación sobre datos reales, JSON validado, confianza y aprobación humana. |
| Costo/cuota de IA | Medio | Debounce, caché, presupuestos y fallback local. |
| Sobrecargar el MVP | Alto | Criterio estricto: una salida, un culto real, una Biblia offline y flujos esenciales. |

## 16. Decisiones de arquitectura que debe validar un spike

Antes de construir módulos completos se realizará un prototipo desechable que demuestre:

1. Apertura de una salida 1080p en el equipo real.
2. Comunicación de baja latencia y recuperación entre dos ventanas.
3. Reproducción de video local desde OPFS sin internet.
4. Descarga, hash y verificación de un paquete de servicio.
5. Restauración después de recargar ambas ventanas.
6. Comportamiento con Chrome/Edge, popup bloqueado y permiso de pantalla negado.
7. Presión de almacenamiento y solicitud de persistencia.

Si este spike falla los criterios, se adelanta Tauri. No se seguirá acumulando funcionalidad sobre una base de proyección poco fiable.

