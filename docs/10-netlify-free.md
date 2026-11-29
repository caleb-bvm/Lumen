# Publicar la búsqueda gratuita en Netlify

## Qué cambia

La versión anterior publicada no tenía `/api/lyrics/status`: devolvía 404, aunque la portada respondía correctamente. La carpeta `dist` solo contiene archivos estáticos; el antiguo buscador dependía de un servidor en la Mac.

La versión actual consulta LRCLIB directamente desde el navegador al abrir un dominio público, utilizando su API habilitada para navegadores. No requiere Netlify Functions, Gemini, claves privadas, Nginx, ngrok ni mantener una computadora encendida. Es compatible con subir únicamente `dist`, como antes. Un Nginx que sirva esos mismos archivos también puede mostrar la página, pero Netlify no necesita que instales otro servidor.

En localhost se conserva el servicio local cuando está disponible. Si se está sirviendo solo `dist` y no existe la API, se usa la consulta directa. No se repite una búsqueda remota al recibir un error del proveedor. La caché y los límites de cortesía del modo directo son por página del navegador, no límites globales de una cuenta.

## Actualizar el mismo sitio

1. Entra a tu cuenta en [Netlify](https://app.netlify.com/).
2. Antes de publicar, comprueba en **Usage & billing → Plan details** que tu plan sea **Free ($0)**. No contrates Personal, Pro, complementos o créditos. No se ha comprobado el plan de tu cuenta desde este proyecto.
3. Abre el proyecto que publica **lumen-church-283052.netlify.app**.
4. Entra en **Deploys** y busca abajo el área para arrastrar la carpeta actualizada.
5. En Finder abre **Documentos → ChatGPT → Lumen Church**. Arrastra solamente la carpeta **dist** a esa área.
6. Espera a que la publicación termine. No crees otro proyecto: actualizar el mismo conserva el enlace y el origen de los datos guardados en cada navegador.
7. Abre el sitio, recarga y pulsa **Actualizar ahora** si Lumen lo ofrece. Hazlo fuera de una proyección en vivo. Si sigue apareciendo la versión antigua, cierra todas las pestañas de ese sitio y vuelve a abrirlo. No borres los datos del navegador para actualizar: podrías perder tu biblioteca.
8. Ve a **Alabanzas → Buscar catálogo gratis** y prueba **Por siempre te alabaré**. En la versión publicada aparece el texto «Conexión directa: no necesitas encender la Mac ni instalar un iniciador».

Carpeta que se debe subir:

```text
/Users/lorgioemanuelperezfunes/Documents/ChatGPT/Lumen Church/dist
```

**No subas la carpeta completa del proyecto**, `.local`, `.env`, respaldos de biblioteca, `node_modules` ni documentos privados. La clave de Gemini y las bibliotecas personales no se incluyen en `dist`.

Para reconstruirla después de otros cambios:

```bash
cd "/Users/lorgioemanuelperezfunes/Documents/ChatGPT/Lumen Church"
sh scripts/lumen.sh build
```

## Costos y límites

Se eligió la consulta directa para no consumir cómputo de funciones de Netlify. El catálogo LRCLIB actualmente es gratuito y no solicita clave; su disponibilidad y catálogo dependen de terceros. La API admite `X-User-Agent` y solicitudes desde el navegador; no se usa un proxy que eluda sus controles.

Según la documentación de Netlify consultada el 16 de septiembre de 2026, el plan Free basado en créditos cuesta $0, tiene un límite fijo de 300 créditos al mes y no tiene recarga automática. Al agotar el límite el servicio puede pausarse. Los despliegues de producción y el tráfico sí consumen créditos. No hay garantía de alojamiento ilimitado ni permanente; los planes antiguos pueden tener otras condiciones. No se compró nada ni se cambió la facturación.

## Funciones que todavía son locales

Esta adaptación es para buscar e importar letras. No convierte toda la aplicación en un servicio compartido:

- Cada navegador conserva su propia biblioteca. Los demás no reciben automáticamente tus canciones o presentaciones; usa exportar/importar respaldo para trasladarlas.
- La conversión estática de nuevos PowerPoint sigue necesitando la versión de Mac con sus herramientas instaladas. Para PPTX con efectos se añadió un auxiliar de Windows que usa PowerPoint de escritorio; requiere instalación y ensayo en esa computadora. [Guía de Windows](13-windows-powerpoint.md).
- Desde la actualización del 17 de septiembre, los **PDF sí se importan directamente en el navegador**, incluso en Netlify sin servidor local. Cada página se convierte en una diapositiva. [Publicar y usar esta actualización](11-pdf-presentations-web.md).
- La interfaz de Gemini fue retirada en la actualización del 18 de septiembre. Se conserva la búsqueda gratuita; no se publica ninguna clave.
- La salida de proyección se abre en otra ventana del mismo navegador/equipo. Compartir la URL no crea un control remoto de otro proyector.

## Validación

Se sirvió exclusivamente `dist` en un servidor estático sin API. La búsqueda real de «Por siempre te alabaré» devolvió siete registros, incluidas versiones de Planetshakers. No se guardaron ni proyectaron esas letras durante la comprobación. Las pruebas automatizadas usan letras originales de prueba para importar, revisar, guardar y conservar las diapositivas tras recargar.

La publicación en la cuenta del usuario requiere iniciar sesión o subir manualmente la carpeta. Preparar `dist` no significa que el sitio público ya esté actualizado.

Compilación completada y 75 pruebas unitarias aprobadas. Los 36 recorridos de navegador pasaron con el servidor de pruebas activo, incluidos un origen público simulado sin API y una carpeta estática en localhost. La primera ejecución no pudo conectar porque el servidor de pruebas no estaba encendido; se añadió arranque automático a la configuración de pruebas. El sitio público seguía sirviendo la versión anterior al terminar la verificación. Netlify mostró su pantalla de acceso; no se inició sesión, publicó ni alteró el plan de la cuenta.

## Fuentes

- [Actualizar una publicación manual de Netlify](https://docs.netlify.com/deploy/create-deploys/).
- [Plan Free y límites](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/).
- [Cómo se consumen los créditos](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/).
- [API del catálogo](https://lrclib.net/docs).
