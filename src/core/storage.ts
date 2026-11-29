export const MB = 1024 * 1024;
export const MAX_VIDEO_BYTES = 2 * 1024 * MB;
export const MAX_IMAGE_BYTES = 250 * MB;
export const MAX_PRESENTATION_FILE_BYTES = 250 * MB;
export const mediaLimit = (mime: string) => mime.startsWith('video/') ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
export const storageSize = (bytes: number) => bytes >= 1024 * MB ? `${(bytes / (1024 * MB)).toFixed(2)} GB` : `${Math.round(bytes / MB)} MB`;

export async function storageEstimate() {
  try { return await navigator.storage?.estimate(); } catch { return undefined; }
}
export async function prepareStorage(bytes: number) {
  // Persistence is best effort; refusing it must not prevent an import.
  try { await navigator.storage?.persist?.(); } catch { /* Optional browser capability. */ }
  const estimate = await storageEstimate();
  if (estimate?.quota !== undefined && estimate.usage !== undefined && bytes + 10 * MB > estimate.quota - estimate.usage) {
    throw new Error(`No hay espacio suficiente en este navegador. Quedan aproximadamente ${storageSize(Math.max(0, estimate.quota - estimate.usage))}; el archivo necesita ${storageSize(bytes)} más un margen de guardado. Libera espacio en el equipo y vuelve a intentarlo.`);
  }
}
export const storageError = (error: unknown) => !!error && typeof error === 'object' && /quota|disk.*full/i.test(`${'name' in error ? error.name : ''} ${'message' in error ? error.message : ''}`)
  ? 'El navegador no pudo guardar el archivo por falta de espacio. Libera espacio en el equipo y vuelve a intentarlo.'
  : error instanceof Error ? error.message : 'No se pudo guardar el archivo.';
