# Archivos grandes y proyección — 8 de noviembre de 2026

Se ampliaron los límites por archivo: videos MP4/WebM hasta 2 GiB, imágenes JPG/PNG/WebP hasta 250 MiB y presentaciones PDF/PPTX hasta 250 MiB. Se mantienen las 80 diapositivas por presentación y el límite de 8 MiB por diapositiva convertida; el conjunto convertido puede ocupar hasta 250 MiB. Los límites se muestran como GB/MB en la interfaz.

La capacidad total sigue dependiendo del espacio que el navegador permita usar en esa computadora. Multimedia y Presentaciones muestran una estimación. Al guardar se solicita almacenamiento persistente (el navegador puede denegarlo sin impedir la importación) y se comprueba la cuota disponible. No es almacenamiento en Netlify ni sincronización entre computadoras.

La comprobación SHA-256 procesa bloques de 4 MiB con hash-wasm 4.12.0, cediendo tiempo al navegador entre bloques. Mantiene el mismo hash de los archivos anteriores. La carga múltiple muestra progreso y evita iniciar otra importación mientras está ocupada. Si falta el archivo de una diapositiva al proyectar, se informa al operador y se conserva la salida anterior.

## Actualizar

Descomprimir `output/Lumen-actualizacion-archivos-grandes-20261108.zip` y subir su carpeta `dist` a Deploys del proyecto Netlify existente. Esta entrega no publica automáticamente el sitio. Actualizar también las ventanas de Lumen tras publicar.

Para PowerPoint con efectos, descargar de la aplicación actualizada el nuevo auxiliar de Windows, cerrar el auxiliar anterior, extraer el ZIP nuevo, ejecutar `Iniciar Lumen PowerPoint.cmd` y reconectar. El auxiliar previo sigue limitado a 30 MB. Sus miniaturas no prueban por sí mismas la salida nativa de PowerPoint.

## Comprobaciones

- Compilación TypeScript/Vite completada.
- 107 pruebas unitarias pasaron; una conversión opcional con el renderizador instalado se omitió.
- Ocho pruebas de navegador pasaron: cinco de Biblia directa, Presentar desde Mi culto, archivos grandes y PDF sobre un origen estático sin API.
- Se importaron una imagen y un video decodificables con relleno hasta más de 110 MiB: guardado, incorporación al culto, Proyectar, imagen decodificada/píxeles y avance real del video en una ventana separada, además de recarga de la salida.
- Un PDF de dos páginas con relleno hasta más de 35 MiB se convirtió y proyectó usando Presentar, navegación y recarga sin conexión.
- El límite de 2 GiB está implementado; no se ensayó un video de duración real de 2 GiB ni un proyector físico en Windows. PowerPoint nativo requiere ese ensayo en el equipo de destino.
- La exportación JSON existente admite hasta 180 MiB acumulados de medios para evitar construir cadenas gigantes y bloquear el navegador; importar respaldos conserva su límite de 250 MiB. Para bibliotecas mayores se muestra un aviso antes de exportar. Conservar los archivos originales: todavía falta un formato de respaldo por partes para bibliotecas de varios GB.

Referencias técnicas: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate y https://github.com/Daninet/hash-wasm.
