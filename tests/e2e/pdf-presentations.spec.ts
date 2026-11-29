import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { pdfFixture } from '../helpers/pdfFixture';

const file = (pages = 3, name = 'Anuncios.pdf', options = {}) => ({ name, mimeType: 'application/pdf', buffer: pdfFixture(pages, options) });
const library = (page: Page) => page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
const importPDF = (page: Page, pages = 3, name = 'Anuncios.pdf', options = {}) => page.getByLabel('Archivo PDF', { exact: true }).setInputFiles(file(pages, name, options));
const libraryCount = (page: Page, count: number) => expect(page.locator('.presentation-list > button')).toHaveCount(count);

test('static public PDF import preserves live output, projects/navigates/autoplays and backs up without an API', async ({ page, context, request }) => {
  const localCalls: string[] = []; const remote: string[] = []; const writes: string[] = [];
  await context.route('https://lumen-pdf.test/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/api/')) { localCalls.push(path); await route.fulfill({ status: 404, body: 'No API' }); return; }
    await route.fulfill({ response: await request.get(`http://127.0.0.1:4173${path}`) });
  });
  context.on('request', request => {
    if (request.url().startsWith('http') && new URL(request.url()).hostname !== 'lumen-pdf.test') remote.push(request.url());
    if (request.method() !== 'GET') writes.push(request.url());
  });
  await page.goto('https://lumen-pdf.test/');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); const originalText = await output.locator('.stage-text').innerText();
  await library(page); await expect(page.getByRole('button', { name: 'Importar PDF', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Importar PowerPoint', exact: true })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await importPDF(page, 3, 'Anuncios.pdf', { activeContent: true });
  await expect(page.locator('.presentation-thumbnails > button')).toHaveCount(3);
  await expect(page.locator('.presentation-review h2')).toHaveText('Anuncios');
  await expect(output.locator('.stage-text')).toHaveText(originalText);
  const dimensions = await page.locator('.presentation-preview img').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(dimensions).toEqual([1920, 1080]);
  // Check actual rendered pixels, not only the presence of an <img> element.
  const pixel = await page.locator('.presentation-preview img').evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!; ctx.drawImage(img, 0, 0); return Array.from(ctx.getImageData(10, 10, 1, 1).data);
  });
  expect(pixel[0]).toBeLessThan(30); expect(pixel[2]).toBeGreaterThan(65); expect(pixel[3]).toBe(255);
  await page.screenshot({ path: 'artifacts/lumen-pdf-web.png', fullPage: true });
  await importPDF(page, 3, 'Anuncios.pdf', { activeContent: true });
  await expect(page.locator('.presentation-progress')).toContainText('ya está en tu biblioteca'); await libraryCount(page, 1);
  await page.getByRole('button', { name: 'Siguiente en vista previa' }).click();
  await expect(page.locator('.presentation-controls')).toContainText('2 / 3'); await expect(output.locator('.stage-text')).toHaveText(originalText);
  await page.getByRole('button', { name: 'Añadir presentación al culto' }).click(); await page.locator('.preview-take').click();
  await expect(output.locator('.stage-original-slide .stage-media')).toHaveAttribute('alt', 'Diapositiva 1 de 3');
  await expect(output.locator('.stage-media')).toHaveCSS('object-fit', 'contain');
  await page.getByRole('button', { name: 'Diapositiva siguiente', exact: true }).click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 2 de 3');
  await page.getByRole('button', { name: 'Diapositiva anterior', exact: true }).click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 1 de 3');
  await page.getByLabel('Cambiar cada (segundos)').fill('2');
  await page.getByRole('button', { name: 'Iniciar avance automático', exact: true }).click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 2 de 3', { timeout: 6000 });
  await page.getByRole('button', { name: 'Pausar automático', exact: true }).click();
  expect(localCalls).toEqual([]);
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  const downloaded = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar copia', exact: true }).click();
  const backup = await downloaded; const text = await readFile((await backup.path())!, 'utf8');
  const data = JSON.parse(text); expect(data.presentations).toHaveLength(1); expect(data.presentations[0].slides).toHaveLength(3);
  const slides = data.media.filter((asset: { presentationSlide?: boolean }) => asset.presentationSlide); expect(slides).toHaveLength(3);
  await page.locator('input[accept="application/json,.json"]').setInputFiles({ name: 'respaldo.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('.toast')).toContainText('Copia importada');
  await page.reload(); await library(page); await libraryCount(page, 2);
  // Settings and PDF import work on a static origin without checking a local server.
  expect(localCalls).toEqual([]); expect(remote).toEqual([]); expect(writes).toEqual([]);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.unrouteAll({ behavior: 'wait' });
});

test('cached PDF reader imports new portrait pages offline with no local converter', async ({ page, context }) => {
  await page.route('**/api/presentations/**', route => route.fulfill({ status: 404, body: 'No local converter' }));
  await page.goto('/'); await library(page);
  await expect(page.getByRole('button', { name: 'Importar PDF', exact: true })).toBeEnabled();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // Import for the first time only after disconnecting; reader, worker and fonts must be cached.
  await context.setOffline(true); await page.reload(); await library(page);
  await importPDF(page, 2, 'Vertical.pdf', { portrait: true });
  await expect(page.locator('.presentation-thumbnails > button')).toHaveCount(2);
  expect(await page.locator('.presentation-preview img').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1080, 1920]);
  await page.reload(); await library(page); await libraryCount(page, 1); await expect(page.locator('.presentation-preview img')).toBeVisible();
});

test('invalid PDFs, too many pages and web PPTX show actionable errors without library changes', async ({ page }) => {
  await page.route('**/api/presentations/status', route => route.fulfill({ status: 404, body: 'No API' }));
  await page.goto('/'); await library(page);
  await page.getByLabel('Archivo PDF', { exact: true }).setInputFiles({ name: 'Renamed.pdf', mimeType: 'application/pdf', buffer: Buffer.from('Not a PDF') });
  await expect(page.getByRole('alert')).toContainText('no es un PDF válido');
  await page.getByLabel('Archivo PDF', { exact: true }).setInputFiles({ name: 'Broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 invalid data') });
  await expect(page.getByRole('alert')).toContainText('No se pudo leer');
  await importPDF(page, 81); await expect(page.getByRole('alert')).toContainText('80 páginas');
  await page.getByLabel('Archivo PowerPoint').setInputFiles({ name: 'Anuncios.pptx', mimeType: 'application/octet-stream', buffer: Buffer.from('PPTX') });
  await expect(page.getByRole('alert')).toContainText('guarda una copia como PDF');
  await libraryCount(page, 0);
  await importPDF(page, 1); await libraryCount(page, 1); await expect(page.getByRole('alert')).toHaveCount(0);
  for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 1000 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
});

test('cancel during rendering and immediately retry does not save a partial or stale deck', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function(callback, type, quality) { original.call(this, blob => setTimeout(() => callback(blob), 350), type, quality); };
  });
  await page.goto('/'); await library(page); await importPDF(page, 80, 'Cancelada.pdf');
  await expect(page.locator('.presentation-progress')).toContainText('Preparando diapositiva');
  await page.getByRole('button', { name: 'Cancelar importación', exact: true }).click();
  await expect(page.locator('.presentation-progress')).toContainText('Importación cancelada'); await libraryCount(page, 0);
  await importPDF(page, 2, 'Nueva.pdf'); await expect(page.locator('.presentation-thumbnails > button')).toHaveCount(2);
  await libraryCount(page, 1); await expect(page.locator('.presentation-review h2')).toHaveText('Nueva');
  await importPDF(page, 80, 'Al salir.pdf'); await expect(page.locator('.presentation-progress')).toContainText('Preparando diapositiva');
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click(); await library(page); await libraryCount(page, 1);
  await page.reload(); await library(page); await libraryCount(page, 1);
});

test('dragging a PDF imports it, while a drop outside the target never opens the file or leaves Lumen', async ({ page }) => {
  await page.goto('/'); await library(page);
  const transfer = await page.evaluateHandle(bytes => { const data = new DataTransfer(); data.items.add(new File([new Uint8Array(bytes)], 'Arrastrada.pdf', { type: 'application/pdf' })); return data; }, Array.from(pdfFixture(2)));
  const before = page.url(); await page.locator('h1').dispatchEvent('drop', { dataTransfer: transfer });
  await expect(page.getByRole('alert')).toContainText('dentro del recuadro'); expect(page.url()).toBe(before);
  await page.locator('.presentation-drop').dispatchEvent('dragover', { dataTransfer: transfer });
  await expect(page.locator('.presentation-drop')).toHaveClass(/dragging/);
  await page.locator('.presentation-drop').dispatchEvent('drop', { dataTransfer: transfer });
  await expect(page.locator('.presentation-thumbnails > button')).toHaveCount(2); await expect(page.locator('.presentation-drop')).not.toHaveClass(/dragging/);
  await transfer.dispose();
});
