import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.getByRole('heading', { name: 'Culto de domingo', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Abrir proyección', exact: true })).toBeEnabled(); });

test('song creation, repeated arrangement, service persistence and theme selection', async ({ page }) => {
  await page.getByRole('button', { name: 'Alabanzas', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva alabanza' }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('Título', { exact: true }).fill('Nuestra canción de prueba');
  await editor.getByLabel('Artista / autor').fill('Iglesia piloto');
  await editor.getByLabel('Procedencia').fill('Original del equipo');
  await editor.getByLabel('Letra y secciones').fill('[Verso 1]\nPrimera línea de nuestra canción\nSegunda línea\n\n[Coro]\nCantamos juntos\nCompartimos la luz');
  await editor.getByRole('button', { name: 'Coro', exact: true }).click();
  await editor.getByRole('button', { name: 'Guardar alabanza' }).click();
  await expect(editor).not.toBeVisible();
  const row = page.locator('.song-table-row').filter({ hasText: 'Nuestra canción de prueba' });
  await expect(row).toContainText('3 partes');
  await row.getByRole('button', { name: 'Al culto' }).click();
  await expect(page.locator('.cue-card')).toHaveCount(3);
  await page.reload();
  await page.locator('.program-select').filter({ hasText: 'Nuestra canción de prueba' }).click();
  await expect(page.locator('.cue-card')).toHaveCount(3);
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await page.locator('.theme-card').filter({ hasText: 'Medianoche' }).click();
  await expect(page.locator('.theme-card.selected')).toContainText('Medianoche');
  await page.reload();
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await expect(page.locator('.theme-card.selected')).toContainText('Medianoche');
});

test('Bible reference search and projecting exact selected passage into service', async ({ page }) => {
  await page.getByRole('button', { name: 'Biblia', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Salmos 23', exact: true })).toBeVisible();
  await page.getByLabel('Buscar en la Biblia').fill('Juan 3:16');
  await expect(page.locator('.bible-result')).toHaveCount(1);
  await page.locator('.bible-result').click();
  await expect(page.getByRole('heading', { name: 'Juan 3', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Añadir al culto', exact: true }).click();
  await expect(page.locator('.cue-heading h2')).toHaveText('Juan 3:16');
  await expect(page.locator('.large-preview')).toContainText('Porque de tal manera amó Dios al mundo');
});

test('separate output, preview isolation, blackout, clear and recovery offline', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(async () => page.evaluate(async () => !!(await caches.match('/bible/rv1909.json', { ignoreSearch: true })))).toBeTruthy();
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click();
  const output = await popupPromise; await output.waitForLoadState();
  await expect(page.locator('.output-state')).toContainText('Salida conectada');
  await page.locator('.program-select').filter({ hasText: 'Luz en el camino' }).click();
  await page.locator('.cue-card').nth(1).click();
  await expect(output.locator('.stage-text')).toContainText('Eres la luz en el camino');
  await page.getByRole('button', { name: 'Preparar', exact: true }).click();
  await page.locator('.cue-card').nth(0).click();
  await expect(output.locator('.stage-text')).toContainText('Eres la luz en el camino');
  await page.locator('.output-controls').getByRole('button', { name: /Negro/ }).click();
  await expect(output.locator('.black-cover')).toBeVisible();
  await page.locator('.output-controls').getByRole('button', { name: /Solo fondo/ }).click();
  await expect(output.locator('.stage-text')).toHaveCount(0);
  await page.locator('.output-controls').getByRole('button', { name: /Solo fondo/ }).click();
  await expect(output.locator('.stage-text')).toContainText('Eres la luz en el camino');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Diapositiva siguiente', exact: true }).click();
  await expect(output.locator('.stage-text')).toContainText('Cada mañana trae tu favor');
  await output.reload();
  await expect(output.locator('.stage-text')).toContainText('Cada mañana trae tu favor');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Culto de domingo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Biblia', exact: true }).click();
  await page.getByLabel('Buscar en la Biblia').fill('Juan 3:16');
  await expect(page.locator('.bible-result')).toHaveCount(1);
  await expect(output.locator('.stage-text')).toContainText('Cada mañana trae tu favor');
});

test('media upload survives reload and can be added to service', async ({ page }) => {
  await page.getByRole('button', { name: 'Multimedia', exact: true }).click();
  await page.locator('input[type=file][multiple]').setInputFiles('public/icon-512.png');
  await expect(page.locator('.media-card')).toHaveCount(1);
  await page.reload();
  await page.getByRole('button', { name: 'Multimedia', exact: true }).click();
  await expect(page.locator('.media-card img')).toBeVisible();
  await page.getByRole('button', { name: 'Añadir icon-512.png', exact: true }).click();
  await expect(page.locator('.large-preview img')).toBeVisible();
});

test('protects a single live controller and dialog keyboard editing', async ({ page, context }) => {
  const second = await context.newPage(); await second.goto('/');
  await expect(second.getByRole('alert')).toContainText('Ya hay un panel controlando');
  await expect(second.getByRole('button', { name: 'Abrir proyección', exact: true })).toBeDisabled();
  await second.close();
  await page.getByRole('button', { name: 'Añadir un momento', exact: true }).click();
  await page.getByRole('button', { name: /Texto y anuncio/ }).click();
  await page.getByLabel('Nombre del momento').fill('Bienvenida de prueba');
  await page.getByLabel('Texto en pantalla').fill('Texto con b y c sin cambiar salida.');
  await page.getByRole('button', { name: 'Guardar momento' }).click();
  await expect(page.locator('.cue-heading h2')).toHaveText('Bienvenida de prueba');
  await expect(page.locator('.transport-live')).toContainText('SALIDA EN NEGRO');
});

test('desktop and compact layouts remain inside the viewport', async ({ page }) => {
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(page.locator('.large-preview .stage-content')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'artifacts/lumen-desktop.png', fullPage: true });
  for (const width of [1440, 1024, 768, 390]) { await page.setViewportSize({ width, height: 900 }); await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); }
  await page.screenshot({ path: 'artifacts/lumen-compact.png', fullPage: true });
});

test('video playback, pause and recovery from local storage', async ({ page, context }) => {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180;
    const ctx = canvas.getContext('2d')!; const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' }); const chunks: BlobPart[] = [];
    const done = new Promise<string>(resolve => { recorder.ondataavailable = e => chunks.push(e.data); recorder.onstop = () => { const reader = new FileReader(); reader.onload = () => resolve((reader.result as string).split(',')[1]); reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' })); stream.getTracks().forEach(t => t.stop()); }; });
    recorder.start(); let n = 0;
    await new Promise<void>(resolve => { const timer = setInterval(() => { ctx.fillStyle = n++ % 2 ? '#41693a' : '#2a493d'; ctx.fillRect(0, 0, 320, 180); if (n > 10) { clearInterval(timer); resolve(); } }, 100); });
    recorder.stop(); return done;
  });
  await page.getByRole('button', { name: 'Multimedia', exact: true }).click();
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'Prueba de video.webm', mimeType: 'video/webm', buffer: Buffer.from(base64, 'base64') });
  await expect(page.locator('.media-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Añadir Prueba de video.webm' }).click();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click();
  await expect(output.locator('video')).toBeVisible();
  await expect.poll(() => output.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pausar video', exact: true }).click();
  await expect.poll(() => output.locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBeTruthy();
  await context.setOffline(true); await output.reload();
  await expect(output.locator('video')).toBeVisible();
  await expect.poll(() => output.locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBeTruthy();
  await page.getByRole('button', { name: 'Multimedia', exact: true }).click();
  await page.getByRole('button', { name: 'Usar como fondo', exact: true }).click();
  await page.getByRole('button', { name: /Mi culto/ }).click();
  await page.locator('.program-select').filter({ hasText: 'Luz en el camino' }).click();
  await page.locator('.preview-take').click();
  await expect(output.locator('video.custom-background')).toBeVisible();
  await expect(output.locator('.stage-text')).toContainText('En el silencio');
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await expect.poll(() => output.locator('video.custom-background').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pausar movimiento en salida', exact: true }).click();
  await expect.poll(() => output.locator('video.custom-background').evaluate((v: HTMLVideoElement) => v.paused)).toBeTruthy();
  await output.reload(); await expect(output.locator('video.custom-background')).toBeVisible();
  await expect.poll(() => output.locator('video.custom-background').evaluate((v: HTMLVideoElement) => v.paused)).toBeTruthy();
});


test('Presentar sends the selected Bible passage and restores content from background only', async ({ page }) => {
  await page.getByRole('button', { name: 'Biblia', exact: true }).click();
  await page.getByLabel('Buscar en la Biblia').fill('Juan 3:16');
  await expect(page.locator('.bible-result')).toHaveCount(1);
  await page.locator('.bible-result').click();
  await page.getByRole('button', { name: 'Añadir al culto', exact: true }).click();
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click();
  const output = await popup;
  await expect(page.locator('.output-state')).toContainText('Salida conectada');
  await page.getByRole('button', { name: 'Presentar', exact: true }).click();
  await expect(output.locator('.stage-text')).toContainText('Porque de tal manera amó Dios al mundo');
  await page.locator('.output-controls').getByRole('button', { name: /Solo fondo/ }).click();
  await expect(output.locator('.stage-text')).toHaveCount(0);
  await page.getByRole('button', { name: 'Presentar', exact: true }).click();
  await expect(output.locator('.stage-text')).toContainText('Porque de tal manera amó Dios al mundo');
});
