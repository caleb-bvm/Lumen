# Reina-Valera 1960 integrada como Biblia local

La integración está implementada y compilada. El sitio publicado necesita recibir la nueva carpeta `dist` antes de que aparezca el importador.

## Uso en Windows o Mac

1. Actualiza el mismo sitio de Netlify con la nueva carpeta `dist` (o usa la compilación local).
2. Recarga Lumen y pulsa **Actualizar ahora** si aparece, fuera de una proyección en curso.
3. Abre **Biblia → Importar Reina-Valera 1960**.
4. Selecciona `rvr1960-lumen.json` de la entrega. Se importa una sola vez en cada navegador y equipo.
5. Al terminar queda seleccionada **RVR1960 · Reina-Valera 1960**. Busca, selecciona y pulsa **Proyectar pasaje**; también puedes añadirlo al culto.

Incluye los 66 libros y 31,104 versículos preparados a partir del PDF del usuario. La versión se guarda en IndexedDB y funciona sin conexión después de preparar la aplicación. Permite comparar con las versiones instaladas y se conserva al recargar. La Biblia importada se incluye en las copias de seguridad; restaurar una copia antigua no la elimina y restaurar una copia nueva no sobrescribe una instalación existente.

## Integridad y almacenamiento

El importador verifica estructura y SHA-256 del JSON canónico contra la entrega comprobada. Rechaza un PDF, ZIP, JSON incompleto o texto modificado antes de escribir en la biblioteca. El límite del archivo es 8 MB. Los datos de RVR1960 permanecen en el navegador; el texto completo no está incluido en `public` ni en `dist`.

La página de créditos conserva el aviso de procedencia del PDF. Los títulos internos y trazabilidad de la conversión permanecen en el paquete de preparación; los versículos que utiliza el selector corresponden a su archivo principal.

## Verificación realizada

- Compilación TypeScript y Vite completada.
- 15 pruebas unitarias aprobadas: importación íntegra, lectura persistente, rechazo de archivos alterados, respaldo/restauración, compatibilidad con respaldos anteriores y lecturas bíblicas.
- 4 recorridos de navegador aprobados: RVR1960 completa (importar, comparar, buscar, proyectar, recargar sin red y volver a proyectar), importación inválida, proyección directa existente y botón Presentar.
- Revisión visual de Biblia y salida real de la aplicación en el navegador de pruebas.
- Diseño comprobado a 390 px de ancho sin desbordamiento horizontal.

Las pruebas utilizaron un perfil aislado. No instalaron datos en el navegador del usuario de Windows ni publicaron la actualización en Netlify. La comprobación automatizada del navegador se ejecutó en esta Mac; queda el ensayo físico con el proyector en Windows.

## Entregables

- `dist`: aplicación compilada actualizada.
- `output/Lumen-actualizacion-RVR1960.zip`: esa misma carpeta preparada para subir al sitio existente.
- `output/rvr1960/rvr1960-lumen.json`: archivo personal que se importa desde Biblia.
- `artifacts/lumen-rvr1960-integrada.png` y `artifacts/lumen-rvr1960-proyeccion.png`: capturas del recorrido comprobado.
