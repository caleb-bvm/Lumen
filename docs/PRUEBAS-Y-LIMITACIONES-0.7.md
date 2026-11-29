# Lumen 0.7 · Qué se probó, qué no y limitaciones

Fecha: 29 de noviembre de 2026. Escrito sin adornos.

## Punto de partida

El repositorio recibido contenía la **versión 0.5** (package.json «0.5.0»). **No incluía** `src/core/cloud.ts`, `src/components/AuthGate.tsx` ni `docs/supabase.sql`, que el encargo describía como parte de la 0.6. Por eso las cuentas se construyeron desde cero sobre la 0.5, con esos mismos nombres de archivo. Si existe una 0.6 con otro diseño, no se usó.

## Lo que se probó automáticamente

### Pruebas unitarias (`pnpm test`, Vitest)

`tests/accounts.test.ts` (16 pruebas) y `tests/web-powerpoint.test.ts` (6 pruebas), todas aprobadas:

- `lumen-config.json`: sin datos no activa cuentas; rechaza claves secretas (`service_role`, `sb_secret_`), direcciones sin https y un ID de Microsoft mal formado.
- El código fuente (`src/`) no contiene direcciones ni claves de un proyecto de Supabase; el `lumen-config.json` publicado va vacío.
- Validación del correo y de la contraseña (mínimo 8, confirmación igual).
- Lectura de los enlaces de confirmación, recuperación y enlaces caducados.
- Sincronización con una nube simulada en memoria: dos equipos con la misma cuenta ven las mismas alabanzas y cultos, incluidos cambios y borrados; otra cuenta queda vacía; un cambio local pendiente no se pierde; los archivos viajan con verificación SHA-256; los que superan el límite quedan solo en el equipo; se rechazan datos de la nube con formato inválido.
- Una cuenta nueva empieza sin alabanzas ni cultos de muestra.
- Copiar la biblioteca anterior a una cuenta no modifica el original y no duplica si se repite.
- Modo invitado: su base se borra al salir; las bases de invitado abandonadas se limpian; la biblioteca anterior nunca se toca.
- PowerPoint para la Web: lectura del código «Insertar», solo direcciones https de Microsoft, creación del momento del culto, búsqueda en OneDrive, enlace `embed` y vista `preview` con respuestas simuladas de Microsoft Graph.

Resultado del conjunto completo: 129 pruebas aprobadas, 1 omitida y **2 fallos que ya existían antes de estos cambios** (se comprobó en la versión recibida):
- `tests/local-bible.test.ts`: necesita el archivo `output/rvr1960/rvr1960-lumen.json`, que no está en el repositorio.
- `tests/gemini.test.ts`: espera permisos de archivo de macOS/Linux (`0600`); en Windows no se pueden comprobar así.

### Pruebas en navegador (Playwright + Chrome)

`tests/e2e/accounts.spec.ts` (3 pruebas, aprobadas) con un **Supabase simulado** dentro de la prueba:

- La pantalla inicial pide correo y contraseña u ofrece entrar como invitado.
- Crear cuenta: rechaza contraseñas cortas en español; después pide revisar el correo.
- Entrar sin haber confirmado el correo: lo impide y explica por qué. Contraseña incorrecta: lo indica.
- Tras confirmar: entra, la cuenta empieza vacía con «Culto de hoy» y se sube a la nube.
- La contraseña no queda guardada en `localStorage` ni en `sessionStorage`.
- **Segundo equipo con el mismo correo:** ve el mismo culto (no crea otro).
- **Otro correo:** espacio propio, sin datos del primero ni canciones de muestra.
- Una pestaña nueva vuelve a pedir la contraseña.
- Recuperar contraseña envía la petición a Supabase.
- Invitado: al pulsar «Salir y borrar» su base de datos desaparece y no se envía nada a la nube.

Batería completa de navegador (Chrome 64 bits en Windows): **54 aprobadas, 9 fallidas, 2 omitidas**.
Las 9 fallidas **fallan igual en la versión 0.5 recibida** (se ejecutó la misma batería sobre el commit original, en este mismo equipo, con el mismo resultado): `bible-direct` (2), `enhancements`, `local-bible` (2, necesitan la RVR1960 local), `online-lyrics` (catálogo en línea), `presentations` (2, necesitan el convertidor local de PPTX) y `workflows` (video). No se corrigieron porque no forman parte de este encargo.
Durante el trabajo, 7 pruebas antiguas se rompieron por un error del nuevo panel de PowerPoint (cerraba la ventana del proyector al abrirse); se corrigió y volvieron a pasar.
Las pruebas antiguas entran ahora como invitado (`tests/e2e/fixtures.ts`), porque Lumen abre en la pantalla de acceso.

### Revisión manual en el navegador

- Pantalla de acceso sin claves configuradas, modo invitado, sección PowerPoint para la Web en Presentaciones, añadir un código de inserción al culto, proyectarlo y ver el panel del operador.
- La ventana de proyección carga el visor de Microsoft dentro de Lumen (con una dirección ficticia Microsoft responde «This item won't load right now», lo que confirma que permite insertarlo desde este sitio).

## Lo que NO se pudo probar (necesita tu proyecto de Supabase o tu cuenta de Microsoft)

1. **Envío real de correos** de confirmación y de recuperación, y que el enlace del correo vuelva a Lumen (depende de Site URL, Redirect URLs y SMTP de tu proyecto).
2. **Que Supabase rechace entrar sin confirmar** con tu configuración real («Confirm email» activado) y la longitud mínima de 8 en el servidor.
3. **El SQL `docs/supabase.sql`** no se ejecutó contra un Postgres de Supabase real: ni las políticas RLS, ni el «bucket» de archivos, ni la función de correo confirmado.
4. **Sincronización real** entre dos computadoras a través de Supabase (solo con la nube simulada) y subida/descarga real de imágenes y videos al Storage.
5. **Inicio de sesión con Microsoft (MSAL)**, la ventana emergente, el consentimiento de permisos y las llamadas reales a Microsoft Graph (`search`, `createLink`, `preview`).
6. **Una presentación real** insertada: que se vean sus animaciones y transiciones, cómo responde a clic, flechas y control remoto, y si la vista `preview` de cuentas de trabajo reproduce animaciones (Microsoft no lo documenta).
7. **Reflejar desde el panel** (captura de la pestaña recortada y envío al proyector): requiere aprobar un permiso del navegador a mano; no se pudo automatizar.
8. Netlify real con tu dominio.

## Limitaciones conocidas

### Cuentas
- La contraseña se pide en cada pestaña nueva; dentro de la misma pestaña, recargar no la vuelve a pedir (la sesión vive en `sessionStorage` hasta cerrar la pestaña). Lumen nunca guarda la contraseña.
- Para entrar con cuenta hace falta Internet. Si la red se cae durante el culto, Lumen sigue funcionando con la copia local y envía los cambios al volver.
- Conflictos: si dos personas editan la misma alabanza o culto a la vez, gana el último cambio enviado (no se mezclan).
- Cada computadora guarda una copia local de la cuenta para funcionar sin red. «Cerrar sesión» la conserva; «Cerrar sesión y borrar de este equipo» la elimina (úsalo en computadoras compartidas).
- Archivos mayores que `maxCloudFileMB` (50 MB por defecto, el límite del plan gratuito) se quedan solo en el equipo donde se importaron; el menú de la cuenta los lista.
- Las Biblias importadas (RVR1960 y personalizadas) y las preferencias de apariencia no se sincronizan: se guardan por equipo.
- El servidor de correo incluido en Supabase solo envía a miembros de tu equipo; hay que configurar SMTP propio (ver la guía).
- Si en Supabase se desactiva «Confirm email», Supabase confirma solo y Lumen no puede distinguirlo; Lumen avisa al registrarse, pero la protección real es ese ajuste.
- Invitado: si se cierra la pestaña sin pulsar «Salir y borrar», los datos se borran la próxima vez que se abre Lumen en ese navegador (un navegador no permite borrar con seguridad al cerrarse).
- Algunas preferencias pequeñas (nombre de la iglesia, apariencia) siguen en `localStorage` del navegador, también en modo invitado.

### PowerPoint para la Web
- **No** se puede controlar PowerPoint de escritorio desde el sitio.
- **No** se puede avanzar la presentación ni sus animaciones con los botones o flechas de Lumen, ni saber en qué diapositiva va: Microsoft no ofrece API para el visor insertado.
- Solo se ven las animaciones y transiciones que PowerPoint para la Web admite; algunas de escritorio (por ejemplo Transformación/Morph o efectos 3D) pueden no verse o verse como un corte.
- Modo «Controlar en el proyector»: hay que hacer clic en la ventana del proyector para darle el foco.
- Modo «Reflejar desde aquí»: solo Chrome/Edge de escritorio; es una imagen en vivo de la pantalla (no un video guardado), su nitidez depende del tamaño del visor en el panel, puede tener un pequeño retraso y no transmite audio.
- Necesita Internet. Sin Internet, usar Importar PDF/PPTX como imágenes (sin animaciones).
- Cuenta personal: Microsoft solo permite insertar mediante un enlace que cualquiera con la dirección puede ver; crearlo desde Lumen requiere el permiso Files.ReadWrite (se explica antes de pedirlo). La alternativa sin permisos es pegar el código «Insertar».
- Cuenta de trabajo o escuela: la dirección de `preview` es temporal y se pide de nuevo al proyectar; requiere seguir conectado a Microsoft en esa pestaña. Las políticas de la organización pueden impedir aprobar la aplicación.

### Otros
- La carpeta `dist` sigue incluyendo `downloads/` con el auxiliar opcional de PowerPoint para Windows de versiones anteriores. La nueva vía de PowerPoint para la Web no lo necesita.
