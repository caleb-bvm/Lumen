# Actualización — 20 de noviembre de 2026

## Biblias
En Biblia → Importar otra versión se acepta JSON de Lumen de hasta 20 MiB. La interfaz incluye un ejemplo descargable. Requiere version, source, license, books y verses; se verifican libros únicos, referencias, capítulos declarados y versículos duplicados. No convierte PDFs ni descarga traducciones comerciales. Se admite un canon diferente y versiones parciales que declaren solo los libros/capítulos que incluyen. No se verifica la fidelidad textual ni se certifica que una edición esté completa.

Se guardan con un identificador derivado del contenido, disponibles en selección, comparación, búsqueda y proyección offline. Una importación idéntica no duplica la versión. Las importaciones personales están incluidas en los respaldos. Reina-Valera 1960 mantiene su comprobación especial de integridad.

## Respaldos grandes
Configuración → Respaldar biblioteca grande solicita una carpeta en Chrome/Edge de escritorio. Crea una subcarpeta única; escribe cada medio mediante un flujo, conservando su contenido original, y escribe lumen.json al final. No convierte videos a base64. Una operación interrumpida puede dejar una carpeta parcial sin índice; puede retirarse manualmente.

Restaurar desde carpeta valida metadatos y hashes, leyendo archivos secuencialmente, antes de la transacción que importa copias. No sobrescribe cultos existentes. Mantener juntos todos los archivos. El espacio del disco y la cuota del navegador siguen siendo necesarios. El respaldo JSON antiguo conserva su límite; la opción en carpeta es la destinada a bibliotecas grandes.

La prueba de carpeta utilizó un adaptador en memoria con la interfaz de escritura por flujo: verificó exportación, restauración y rechazo de un archivo dañado. No se ejecutó un respaldo de varios GB mediante el selector nativo de Windows.

## Videos
La posición ahora se guarda localmente por archivo; sobrevive al cierre/reapertura de la ventana de salida en el mismo sitio y navegador. Las vistas previas no actualizan esa posición. Mantiene el bucle y pausa al salir del video.

## PowerPoint
Auxiliar 3: vuelve a colocar la presentación arriba después de activarla, solicita primer plano y comprueba que la ventana de PowerPoint cubra el centro del monitor seleccionado. Si otra ventana la tapa, informa del problema en vez de confirmar únicamente IsWindowVisible. El chequeo no verifica los píxeles ni que el archivo tenga contenido visible: una diapositiva negra o efectos pendientes siguen siendo posibles.

Para aplicar: publicar dist en el mismo proyecto Netlify, cerrar el auxiliar anterior y ejecutar el nuevo ZIP del auxiliar. No se ha probado este cambio en PowerPoint físico de Windows. Sigue siendo necesario el ensayo con el archivo, monitor y equipo del usuario; no se declara resuelto su caso concreto.

## Validación
Compilación TypeScript/Vite completada. Nueve pruebas unitarias y cuatro pruebas de navegador pasaron: nueva Biblia offline y proyección, video reanudado después de cerrar/reabrir, Biblia sin llenar programa, control simulado de auxiliar antiguo o ventana invisible. El paquete se preparó sin publicarlo.

APIs de visibilidad: https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-windowfrompoint y https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getancestor.
