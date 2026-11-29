# PowerPoint para la Web dentro de Lumen: qué se puede y qué no

Este análisis se hizo **antes** de escribir el código, con documentación oficial de Microsoft (enlaces al final). Lo que no está documentado por Microsoft se marca como **no verificado**.

## Resumen corto

| Pregunta | Respuesta |
| --- | --- |
| ¿Puede una página web controlar el PowerPoint de escritorio? | **No**, sin un programa instalado. Lumen ya no lo promete en esta vía. |
| ¿Se puede reproducir la presentación original (sin convertirla) en el sitio? | **Sí**, insertando el visor de PowerPoint para la Web en un marco (iframe). |
| ¿Se ven las animaciones y transiciones? | **Las que PowerPoint para la Web admite.** Microsoft indica que la versión web tiene menos efectos que la de escritorio; algunos efectos y transiciones de escritorio (por ejemplo Morph/Transformación o efectos 3D) pueden no reproducirse o verse como un corte simple. |
| ¿Puede Lumen avanzar diapositivas o animaciones con sus botones y flechas? | **No.** Microsoft no documenta ninguna API (JavaScript ni postMessage) para controlar el visor insertado desde la página que lo contiene. El navegador impide que Lumen pulse teclas dentro de un marco de otro dominio. |
| ¿Se puede sincronizar la ventana del proyector? | **No directamente.** Dos marcos de PowerPoint (panel y proyector) son dos reproductores independientes. La alternativa es mostrar el visor solo en el proyector, o reflejar (transmitir en vivo) el visor del panel al proyector. |
| ¿Funciona sin descargar nada? | **Sí.** Todo ocurre en el navegador. |

## Las dos formas de conectar una presentación

### A. Pegar el código «Insertar» de PowerPoint para la Web (sin permisos)

1. La persona abre su presentación en PowerPoint para la Web (OneDrive personal).
2. **Archivo → Compartir → Insertar esta presentación** y copia el código.
3. Lo pega en Lumen. Lumen solo acepta direcciones de Microsoft (onedrive.live.com, 1drv.ms, sharepoint.com, officeapps.live.com, office.com).

- No requiere iniciar sesión con Microsoft ni conceder permisos a Lumen.
- Microsoft explica que el código de inserción solo se obtiene en PowerPoint para la Web y que los cambios del archivo se reflejan automáticamente.
- **Lo que se pierde:** el enlace de inserción permite que cualquiera que lo tenga vea la presentación.

### B. Iniciar sesión con Microsoft y elegir el archivo (MSAL + Microsoft Graph)

- Inicio de sesión con MSAL.js en ventana emergente, aplicación de una sola página, sin secreto de cliente.
- Para listar y buscar archivos de PowerPoint propios: permiso delegado **Files.Read** (el mínimo de lectura de Graph).
- **Cuenta personal (OneDrive personal):** la acción `preview` de Graph **no está disponible** para cuentas personales. La única vía documentada para insertar es crear un enlace de tipo `embed` con `createLink`, que requiere **Files.ReadWrite**. Lumen lo pide **solo** si la persona elige esa opción, y antes explica que ese enlace lo puede ver cualquiera que lo tenga.
- **Cuenta de trabajo o escuela (OneDrive para la empresa / SharePoint):** Lumen usa la acción `preview` con **Files.Read**, que devuelve una dirección temporal («de corta duración») para insertar. Lumen la vuelve a pedir cada vez que proyecta. Los enlaces `embed` no existen para cuentas de trabajo. **No verificado:** Microsoft no documenta si el visor de `preview` reproduce animaciones como el modo presentación.
- No se usa el selector de archivos oficial v8 de OneDrive porque, según su documentación, necesita permisos más amplios (Files.Read.All, Sites.Read.All y permisos de SharePoint). Lumen usa una lista propia con Files.Read.

## Cómo se proyecta y quién la controla

1. **Controlar en el proyector (recomendado, funciona en cualquier navegador moderno).** El visor se muestra en la ventana de salida de Lumen. Se hace clic una vez dentro de esa ventana y se avanza con clic, flechas o un control de presentación (los controles USB envían las mismas teclas a la ventana activa). **Se pierde:** los botones y flechas del panel de Lumen no mueven la presentación, y el panel no ve en qué diapositiva va.
2. **Reflejar desde el panel (experimental, Chrome y Edge de escritorio).** El visor se muestra en el panel; Lumen pide permiso al navegador para **capturar esta pestaña**, recorta la zona del visor y la muestra en vivo en el proyector. El proyector queda sincronizado con lo que ve el operador. **Se pierde:** es una imagen en vivo de la pantalla (no un archivo de video guardado), su nitidez depende del tamaño del visor en el panel, puede haber un pequeño retraso y el audio de la presentación no se transmite. Requiere aprobar el permiso de captura cada vez.

## Lo que no se puede hacer (y no se intentará)

- Controlar PowerPoint de escritorio sin un programa local.
- Avanzar animaciones con los botones de Lumen dentro del visor de Microsoft.
- Leer el número de diapositiva actual del visor.
- Ver notas del orador o la Vista del moderador: Microsoft indica que la Vista del moderador requiere PowerPoint de escritorio.
- Usar la presentación sin Internet: el visor se carga desde Microsoft.

## Alternativa que se conserva

Importar PDF o PPTX como imágenes sigue igual: funciona sin conexión y se controla con los botones de Lumen, pero **pierde** animaciones y transiciones.

## Fuentes oficiales consultadas

- Graph `driveItem: preview`: https://learn.microsoft.com/en-us/graph/api/driveitem-preview
- Graph `driveItem: createLink`: https://learn.microsoft.com/en-us/graph/api/driveitem-createlink
- Selector de archivos de OneDrive: https://learn.microsoft.com/en-us/onedrive/developer/controls/file-pickers/
- Registro de una aplicación de una sola página: https://learn.microsoft.com/en-us/entra/identity-platform/scenario-spa-app-registration
- Registrar una aplicación: https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app
- Complementos de PowerPoint (las API solo funcionan dentro de PowerPoint): https://learn.microsoft.com/en-us/office/dev/add-ins/powerpoint/powerpoint-add-ins
- Insertar una presentación en una página web: https://support.microsoft.com/en-us/topic/19668a1d-2299-4af3-91e1-ae57af723a60
- Animaciones disponibles en PowerPoint para la Web: https://support.microsoft.com/en-us/powerpoint/animation-effects-available-in-powerpoint-for-the-web
- Comportamiento de funciones en PowerPoint para la Web: https://support.microsoft.com/en-us/powerpoint/how-certain-features-behave-in-web-based-powerpoint
