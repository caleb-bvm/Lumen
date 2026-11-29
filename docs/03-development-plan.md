# Lumen Church — Plan completo de desarrollo

**Estado:** plan base v0.1  
**Fecha:** 11 de septiembre de 2026

## 1. Estrategia

El desarrollo seguirá el orden de riesgo, no el orden más vistoso. La proyección multi-ventana, el almacenamiento offline y la recuperación se validarán antes de invertir meses en bibliotecas y editores.

Cada etapa termina con una demostración utilizable y criterios de salida. Si un criterio falla, se corrige la base antes de ampliar alcance.

## 2. Etapas y entregables

### Etapa 0 — Definición y decisiones

**Resultado:** visión, MVP, arquitectura, riesgos y restricciones legales acordados.

Trabajo:

- Validar modelo comercial preliminar.
- Identificar iglesia, operador y equipo del primer piloto.
- Levantar un culto real de ejemplo y sus medios.
- Confirmar sistemas operativos y navegadores objetivo.
- Inventariar licencias CCLI/SongSelect y versiones bíblicas deseadas.
- Acordar métricas y qué significa “listo para un culto”.
- Diseñar wireframes de los tres flujos críticos.

Criterio de salida:

- No quedan decisiones de negocio que alteren el alcance del spike o del MVP.

### Etapa 1 — Spike de riesgos técnicos

**Duración orientativa:** 1 semana.

**Resultado:** prototipo desechable que prueba o descarta la estrategia PWA.

Trabajo:

- Controlador y ventana de salida.
- Selección/movimiento guiado a pantalla secundaria.
- Protocolo con secuencia, ACK, heartbeat y snapshot.
- Reproducción offline de una imagen, un video y texto.
- Descarga a OPFS y manifiesto con hashes.
- Recuperación después de recargas y corte de internet.
- Ensayo en el hardware real del piloto.

Criterios de salida:

- Funciona dos horas en modo avión.
- El cambio de cue cumple el objetivo de latencia.
- La salida recupera el último snapshot.
- Los fallos nunca se muestran al público.
- Existe un camino documentado cuando popup o permiso de pantalla se rechaza.

Decisión al terminar:

- **Aprobado:** continuar con PWA como primer cliente.
- **Condicional:** PWA para desarrollo, Tauri obligatorio antes del piloto.
- **Rechazado:** construir desde el inicio el shell Tauri alrededor del cliente web.

### Etapa 2 — UX, diseño y prototipo navegable

**Duración orientativa:** 1–2 semanas.

**Resultado:** interfaz validada antes de implementar datos completos.

Trabajo:

- Mapa de navegación.
- Wireframes del constructor, editor de canción y modo en vivo.
- Sistema visual: color, tipografía, espacio, elevación, iconos y movimiento.
- Estados offline, sincronizando, incompleto, live, clear, black y desconectado.
- Cuatro temas iniciales de proyección.
- Prototipo navegable con teclado.
- Prueba rápida con el operador del piloto.

Criterios de salida:

- El operador completa sin ayuda: crear culto, añadir canción y Biblia, abrir salida, pasar cues y poner negro.
- Preview y Live no se confunden.
- Acciones de emergencia permanecen visibles.

### Etapa 3 — Fundamentos del producto

**Duración orientativa:** 2 semanas.

**Resultado:** aplicación instalable con cuenta, iglesia, datos locales y sincronización básica.

Trabajo:

- Monorepo, ambientes y despliegue continuo.
- Autenticación y membresías.
- RLS y almacenamiento privado.
- Modelo de datos base y migraciones.
- IndexedDB/OPFS y repositorios de dominio.
- Outbox idempotente y estado de sincronización.
- Shell PWA y actualizaciones seguras.
- Telemetría sin contenido sensible.

Criterios de salida:

- Dos iglesias de prueba no pueden acceder a datos entre sí.
- Crear/editar offline sincroniza al reconectar.
- Una actualización de la app no elimina el contenido local preparado.

### Etapa 4 — Alabanzas y temas

**Duración orientativa:** 2–3 semanas.

**Resultado:** biblioteca completa de canciones y render visual reutilizable.

Trabajo:

- CRUD de canción y metadatos de derechos.
- Secciones, diapositivas y arreglos.
- Búsqueda textual, alias, tildes y errores tipográficos.
- Detección de duplicados.
- Editor de temas basado en tokens.
- Motor de layout de texto con márgenes seguros.
- Copyright configurable en la salida.
- Historial simple de cambios.

Criterios de salida:

- Una canción puede tener dos arreglos sin duplicar la letra.
- El tema produce la misma salida en preview y proyector.
- El sistema advierte cuando el texto desborda o pierde contraste.
- No se puede guardar contenido sin procedencia declarada.

### Etapa 5 — Constructor y motor en vivo

**Duración orientativa:** 2–3 semanas.

**Resultado:** primer recorrido completo de preparación a presentación.

Trabajo:

- Cultos y bloques ordenables.
- Generación determinista de cues.
- Revisión congelada para presentar.
- Modo en vivo con selección y activación separadas.
- Atajos y acciones black/clear.
- ACK, heartbeat, reconexión y restauración.
- Historial de activaciones.
- Protección contra edición accidental en vivo.

Criterios de salida:

- Se ejecuta un programa completo de canciones y texto.
- Los comandos duplicados o fuera de orden no afectan la salida.
- Cerrar y reabrir la salida no obliga a reiniciar el culto.
- La presentación no realiza llamadas a la nube.

### Etapa 6 — Biblia, multimedia y paquete offline

**Duración orientativa:** 2–3 semanas.

**Resultado:** culto real con Biblia, imágenes, video y verificación previa.

Trabajo:

- Importar y validar RV1909 con procedencia.
- Índice local de referencias, palabras y frases.
- Selección y paginación de pasajes.
- Subida privada de medios y miniaturas.
- Soporte inicial de imágenes y MP4/H.264.
- Manifiesto, descarga, hash y preflight.
- Solicitud de persistencia y gestión de espacio.
- Panel “Listo offline”.

Criterios de salida:

- Buscar, proyectar y avanzar versículos funciona en modo avión.
- Cada medio crítico aparece verificado antes de iniciar.
- Un medio ausente o incompatible bloquea el estado “Listo” y explica cómo corregirlo.

### Etapa 7 — Gemini y búsqueda híbrida

**Duración orientativa:** 1–2 semanas.

**Resultado:** IA útil, medible y completamente opcional.

Trabajo:

- Proxy seguro, cuotas, timeouts y auditoría.
- Esquemas de salida para intención y candidatos.
- Embeddings de metadatos/contenido autorizado.
- Fusión y ranking de búsqueda textual/semántica.
- Sugerencias de organización para contenido permitido.
- Consentimiento de organización y controles de privacidad.
- Evaluación con consultas reales y conjunto de respuestas esperadas.

Criterios de salida:

- La consulta imprecisa mejora resultados mediblemente frente a búsqueda básica.
- Una respuesta inventada nunca crea/importa contenido.
- Desactivar Gemini no elimina ninguna función esencial.
- No se registra texto completo de letras en logs.

### Etapa 8 — Hardening y piloto

**Duración orientativa:** 2–3 semanas.

**Resultado:** versión candidata para un culto real supervisado.

Trabajo:

- Pruebas end-to-end y regresión visual.
- Accesibilidad y operación por teclado.
- Pruebas de estrés, memoria y videos.
- Backups y restauración.
- Revisión de permisos/RLS y subida de archivos.
- Runbook de fallos y recuperación.
- Capacitación corta del operador.
- Dos ensayos completos y luego piloto en vivo con alternativa de respaldo.

Criterios de salida:

- Dos ensayos consecutivos sin fallo crítico.
- Backup de presentación convencional disponible en el primer piloto.
- Los hallazgos del piloto se clasifican y corrigen antes de ampliar usuarios.

### Etapa 9 — Beta cerrada

**Resultado:** uso repetible en varias iglesias seleccionadas.

Trabajo:

- Onboarding y migración/importación básica.
- Soporte, diagnóstico y canal de feedback.
- Métricas de fiabilidad y activación.
- Licencias y términos definitivos.
- Evaluación de Tauri con evidencia de pilotos.
- Priorización de versiones bíblicas e integración de canciones.

## 3. Estimación global

Para una persona con experiencia trabajando a tiempo completo, el MVP piloto representa aproximadamente **14–20 semanas**, sin contar negociación de licencias ni demoras externas. Un pequeño equipo puede paralelizar UX, backend y pruebas, pero el motor en vivo y el modelo offline deben conservar una sola dirección técnica.

La cifra es una estimación de planificación, no una fecha prometida. Después del spike y los wireframes se recalcula con tareas pequeñas y evidencia del hardware.

## 4. Priorización

### Must — necesarios para el piloto

- Operación local y salida independiente.
- Canciones, secciones, arreglos y cues.
- Culto ordenado y revisión congelada.
- Biblia RV1909 offline.
- Imagen/video compatible.
- Temas básicos.
- Preview/Live, black y clear.
- Paquete offline y preflight.
- Recuperación de sesión.
- Seguridad multi-tenant.

### Should — completar durante estabilización

- Atajos configurables.
- Búsqueda semántica/Gemini.
- Historial de cambios.
- Reporte exportable de canciones.
- Mejoras de accesibilidad.
- Duplicación de cultos y plantillas simples.

### Could — después del piloto

- Segunda versión bíblica.
- Control móvil.
- Colaboración.
- Importadores.
- Tauri si no se convirtió antes en requisito.
- Varias salidas y pantalla de escenario.

## 5. Backlog inicial ordenado

1. Documentar equipo y culto real del piloto.
2. Definir criterios medibles del spike.
3. Diseñar protocolo controlador–salida.
4. Probar ventana secundaria y fullscreen en el hardware real.
5. Probar video desde almacenamiento local en modo avión.
6. Probar manifiesto, hash, persistencia y recuperación.
7. Tomar la decisión PWA/Tauri.
8. Crear mapa de información y wireframes.
9. Validar el flujo con el operador.
10. Congelar entidades y contratos del dominio.
11. Implementar identidad, tenant y RLS.
12. Implementar almacenamiento local y outbox.
13. Construir canciones/arreglos.
14. Construir renderer y temas.
15. Construir cultos/cues.
16. Integrar el protocolo real de presentación.
17. Integrar Biblia y medios.
18. Construir paquete offline y preflight.
19. Añadir Gemini detrás de feature flag.
20. Ejecutar hardening y piloto.

## 6. Estrategia de pruebas

### Pirámide

- Unitarias: paginación de texto, orden de secciones, reducer Live, licencias y sincronización.
- Integración: IndexedDB/OPFS, outbox, RLS, storage y funciones de servidor.
- End-to-end: preparar, descargar, desconectar, presentar, recuperar y sincronizar.
- Visuales: temas, resoluciones, fuentes y textos largos.
- Hardware: monitor extendido, HDMI, suspensión, poca memoria y poco espacio.

### Matriz mínima

- Windows + Chrome.
- Windows + Edge.
- macOS + Chrome si macOS forma parte del piloto.
- Pantalla 1080p conectada antes y después de abrir Lumen.
- Internet estable, lento, intermitente y ausente.
- Cuenta owner y operator.
- Biblioteca pequeña y biblioteca con miles de canciones.

### Conjunto de evaluación de IA

- Títulos exactos.
- Títulos con errores.
- Ausencia de tildes.
- Línea recordada de forma inexacta.
- Confusión entre versiones de una canción.
- Consulta sin canción existente.
- Intento explícito de obtener letra completa.
- Consulta bíblica disfrazada de búsqueda de canción.

Cada caso conserva resultado esperado y mide precision@5, tasa de “sin resultado” correcta, latencia y costo.

## 7. Definition of Done

Una función está terminada solo si:

- Cumple criterios de aceptación.
- Tiene estados de carga, vacío, error, offline y permisos cuando correspondan.
- Funciona con teclado y foco visible.
- Tiene pruebas proporcionales al riesgo.
- No filtra datos entre iglesias.
- No introduce llamadas cloud en el camino crítico en vivo.
- Registra errores sin contenido sensible.
- Incluye migración/compatibilidad de datos si cambia el esquema.
- Tiene texto de interfaz en español consistente.
- Se verificó visualmente en las resoluciones objetivo.
- La documentación operativa fue actualizada.

## 8. Despliegue y versiones

- Ambientes separados: local, preview, staging y producción.
- Migraciones revisadas y reversibles.
- Feature flags para Gemini, proveedores bíblicos y funciones experimentales.
- Despliegues graduales en beta.
- La aplicación no fuerza una actualización mientras un culto está en modo Live.
- El service worker anuncia una versión nueva y permite instalarla después.
- Cada revisión congelada registra versión de renderer y protocolo.
- Compatibilidad hacia atrás al menos durante la ventana de una versión activa.

## 9. Operación del piloto

### Antes

- Preparar el culto con 24 horas de anticipación.
- Descargar y verificar paquete.
- Reiniciar y ensayar en modo avión.
- Confirmar pantalla extendida, resolución y audio.
- Conservar presentación convencional de respaldo.

### Durante

- No desplegar actualizaciones.
- Mantener visible estado de salida y almacenamiento.
- Registrar incidentes con un marcador rápido, no distraer al operador con formularios.

### Después

- Sincronizar.
- Revisar eventos e incidentes.
- Entrevista de 15 minutos con el operador.
- Priorizar fallos de fiabilidad por encima de nuevas funciones.

## 10. Puertas de decisión futuras

### Añadir Tauri

Se vuelve obligatorio si las pruebas muestran cualquiera de estos patrones:

- Expulsión o pérdida de recursos preparados.
- Control de salida demasiado dependiente de permisos/popup.
- Reproducción de video inconsistente.
- Necesidad inmediata de varias salidas o integración con hardware.

### Integrar SongSelect/CCLI

Solo después de obtener acceso contractual/técnico oficial, definir credenciales por iglesia, atribución, almacenamiento permitido y reporting. Hasta entonces habrá importación manual con procedencia.

### Añadir versiones bíblicas modernas

Solo después de decidir modelo comercial y aceptar licencia, atribución, caché, tracking, exportación y comparación para cada versión.

### Abrir beta multi-iglesia

Solo después de pruebas de aislamiento, restauración de backups, límites de almacenamiento, soporte y telemetría de fiabilidad.

## 11. Próximo entregable recomendado

El siguiente entregable no es una pantalla terminada. Es un **paquete de validación del piloto** con:

- Perfil del operador.
- Equipo y conexión reales.
- Programa de culto representativo.
- Diez canciones de prueba con situación de derechos.
- Un pasaje bíblico.
- Cinco imágenes y dos videos reales.
- Wireframes de constructor, Live y salida.
- Guion y criterios del spike.

Con ese paquete se puede iniciar la primera semana técnica sin inventar condiciones irreales.

