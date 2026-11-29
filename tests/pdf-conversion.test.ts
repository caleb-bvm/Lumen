import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ getDocument: vi.fn(), GlobalWorkerOptions: { workerSrc: '' } }));
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => mock);
import { convertPDF } from '../src/core/pdfPresentation';

const file = () => new File(['%PDF-1.7 fixture'], 'Prueba.pdf');
const image = () => new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' });
let pdf: { numPages: number; isPureXfa: boolean; getPage: ReturnType<typeof vi.fn> };
let task: { promise: Promise<unknown>; destroy: ReturnType<typeof vi.fn> };
let page: { getViewport: ReturnType<typeof vi.fn>; render: ReturnType<typeof vi.fn>; cleanup: ReturnType<typeof vi.fn> };
beforeEach(() => {
  mock.getDocument.mockReset();
  vi.stubGlobal('location', { origin: 'https://lumen-pdf.test' });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, toBlob: (callback: BlobCallback) => callback(image()) }) });
  page = { getViewport: vi.fn(() => ({ width: 640, height: 360 })), render: vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() })), cleanup: vi.fn() };
  pdf = { numPages: 2, isPureXfa: false, getPage: vi.fn(async () => page) };
  task = { promise: Promise.resolve(pdf), destroy: vi.fn(async () => {}) }; mock.getDocument.mockReturnValue(task);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('renders bytes in page order with only bundled assets, no scripting viewer and bounded canvases', async () => {
  const progress = vi.fn(); const result = await convertPDF(file(), new AbortController().signal, progress);
  expect(result.images).toHaveLength(2); expect(progress.mock.calls).toEqual([[1, 2], [2, 2]]);
  expect(pdf.getPage.mock.calls).toEqual([[1], [2]]);
  const params = mock.getDocument.mock.calls[0][0];
  expect(params.data).toBeInstanceOf(Uint8Array); expect(params.url).toBeUndefined(); expect(params.enableXfa).toBe(false);
  expect(params.standardFontDataUrl).toBe('https://lumen-pdf.test/pdf-assets/standard_fonts/');
  expect(params.wasmUrl).toBe('https://lumen-pdf.test/pdf-assets/wasm/');
  expect(page.cleanup).toHaveBeenCalledTimes(2); expect(task.destroy).toHaveBeenCalledOnce();
});
it('rejects header spoofing without opening a document and translates password failures', async () => {
  await expect(convertPDF(new File(['PK zipped'], 'Renamed.pdf'), new AbortController().signal, vi.fn())).rejects.toThrow('no es un PDF válido');
  expect(mock.getDocument).not.toHaveBeenCalled();
  task.promise = Promise.reject(Object.assign(new Error('secret'), { name: 'PasswordException' }));
  await expect(convertPDF(file(), new AbortController().signal, vi.fn())).rejects.toThrow('protegido con contraseña');
  expect(task.destroy).toHaveBeenCalledOnce();
});
it('rejects too many pages, forms, invalid dimensions and render failures without partial output', async () => {
  pdf.numPages = 81;
  await expect(convertPDF(file(), new AbortController().signal, vi.fn())).rejects.toThrow('80 páginas');
  expect(pdf.getPage).not.toHaveBeenCalled();
  pdf.numPages = 2; pdf.isPureXfa = true;
  await expect(convertPDF(file(), new AbortController().signal, vi.fn())).rejects.toThrow('formulario');
  pdf.isPureXfa = false; page.getViewport.mockReturnValueOnce({ width: 0, height: 1 });
  await expect(convertPDF(file(), new AbortController().signal, vi.fn())).rejects.toThrow('dimensiones');
  page.render.mockImplementationOnce(() => ({ promise: Promise.reject(new Error('internal details')), cancel: vi.fn() }));
  await expect(convertPDF(file(), new AbortController().signal, vi.fn())).rejects.toThrow('No se pudo leer');
});
it('cancels before parsing or between pages and destroys the worker', async () => {
  const controller = new AbortController(); controller.abort();
  await expect(convertPDF(file(), controller.signal, vi.fn())).rejects.toThrow(); expect(mock.getDocument).not.toHaveBeenCalled();
  const next = new AbortController();
  await expect(convertPDF(file(), next.signal, () => next.abort())).rejects.toThrow('cancelada');
  expect(task.destroy).toHaveBeenCalledOnce(); expect(page.render).not.toHaveBeenCalled();
});
it('times out a stalled parser and destroys it instead of leaving an import busy forever', async () => {
  vi.useFakeTimers(); task.promise = new Promise(() => {});
  const pending = expect(convertPDF(file(), new AbortController().signal, vi.fn())).rejects.toThrow('tardó demasiado');
  await vi.advanceTimersByTimeAsync(120001); await pending; expect(task.destroy).toHaveBeenCalledOnce();
});
