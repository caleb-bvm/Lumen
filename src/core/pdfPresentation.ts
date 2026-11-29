import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';
import workerURL from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { MAX_PRESENTATION_SLIDES, MAX_PRESENTATION_IMAGE_BYTES, MAX_SLIDE_BYTES, validatePresentationFile } from './presentations';
import { hasPDFHeader, pdfPageSize } from './pdfLimits';

GlobalWorkerOptions.workerSrc = workerURL;
class PDFImportError extends Error {}

export async function convertPDF(file: File, signal: AbortSignal, progress: (page: number, count: number) => void) {
  validatePresentationFile(file);
  if (!/\.pdf$/i.test(file.name)) throw new PDFImportError('Selecciona un archivo PDF.');
  signal.throwIfAborted();
  let loading: PDFDocumentLoadingTask | undefined;
  let rendering: RenderTask | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let destroyed: Promise<void> | undefined;
  let rejectStop: (reason: unknown) => void = () => {};
  let stopped: Error | undefined;
  const stopPromise = new Promise<never>((_, reject) => { rejectStop = reject; });
  const destroy = () => { if (loading && !destroyed) destroyed = loading.destroy().catch(() => {}); return destroyed; };
  const stop = (reason: Error) => { stopped = reason; rendering?.cancel(); void destroy(); rejectStop(reason); };
  const abort = () => stop(new DOMException('Importación cancelada.', 'AbortError'));
  const check = () => { signal.throwIfAborted(); if (stopped) throw stopped; };
  signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => stop(new PDFImportError('El PDF tardó demasiado en procesarse. Divide la presentación o reduce sus imágenes e inténtalo otra vez.')), 120000);
  try {
    return await Promise.race([stopPromise, (async () => {
      const bytes = new Uint8Array(await file.arrayBuffer()); check();
      if (!hasPDFHeader(bytes)) throw new PDFImportError('El archivo no es un PDF válido. Exporta una nueva copia como PDF; cambiar el nombre no convierte el archivo.');
      // Only bytes supplied by the user, never a document URL. All supporting
      // resources are shipped with Lumen. No viewer, scripting or link layer.
      const assets = new URL(`${import.meta.env.BASE_URL}pdf-assets/`, location.origin).href;
      loading = getDocument({
        data: bytes, enableXfa: false, stopAtErrors: true,
        cMapUrl: `${assets}cmaps/`, cMapPacked: true,
        standardFontDataUrl: `${assets}standard_fonts/`,
        wasmUrl: `${assets}wasm/`, iccUrl: `${assets}iccs/`,
        useSystemFonts: false, canvasMaxAreaInBytes: 16 * 1024 * 1024,
        maxImageSize: 32 * 1024 * 1024,
      });
      const pdf = await loading.promise; check();
      if (pdf.numPages < 1 || pdf.numPages > MAX_PRESENTATION_SLIDES) throw new PDFImportError('Importa hasta 80 páginas por PDF. Divide esta presentación en partes.');
      if (pdf.isPureXfa) throw new PDFImportError('Este PDF es un formulario no compatible. Exporta una copia de páginas estáticas.');
      const images: Blob[] = []; let total = 0;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        check(); progress(pageNumber, pdf.numPages);
        const page = await pdf.getPage(pageNumber); check();
        const original = page.getViewport({ scale: 1 });
        let size: ReturnType<typeof pdfPageSize>;
        try { size = pdfPageSize(original.width, original.height); } catch (error) { throw new PDFImportError((error as Error).message); }
        canvas = document.createElement('canvas'); canvas.width = size.width; canvas.height = size.height;
        rendering = page.render({ canvas, viewport: page.getViewport({ scale: size.scale }), background: '#ffffff', intent: 'display' });
        await rendering.promise; rendering = undefined; check();
        const blob = await new Promise<Blob>((resolve, reject) => canvas!.toBlob(value => value ? resolve(value) : reject(new PDFImportError('No se pudo preparar una página. Comprueba la memoria disponible y vuelve a intentarlo.')), 'image/jpeg', 0.94));
        check(); total += blob.size;
        if (blob.size > MAX_SLIDE_BYTES || total > MAX_PRESENTATION_IMAGE_BYTES) throw new PDFImportError('Las diapositivas ocupan demasiado espacio. Divide el PDF en partes.');
        images.push(blob);
        canvas.width = canvas.height = 0; canvas = undefined; page.cleanup();
        // Yield between pages so that cancel, navigation and live output respond.
        await new Promise<void>(resolve => setTimeout(resolve, 0));
      }
      check();
      return { images, warnings: ['Cada página del PDF es una diapositiva estática. Revisa textos, fuentes e imágenes antes de proyectar; las imágenes excepcionalmente grandes pueden omitirse.'] };
    })()]);
  } catch (error) {
    if (signal.aborted || stopped) throw stopped ?? error;
    if (error instanceof PDFImportError) throw error;
    if (error instanceof Error && error.name === 'PasswordException') throw new PDFImportError('El PDF está protegido con contraseña. Guarda una copia sin contraseña para importarla.');
    throw new PDFImportError('No se pudo leer este PDF. Puede estar dañado o usar contenido no compatible. Exporta una nueva copia y vuelve a intentarlo.');
  } finally {
    clearTimeout(timer); signal.removeEventListener('abort', abort);
    rendering?.cancel(); await destroy();
    if (canvas) canvas.width = canvas.height = 0;
  }
}
