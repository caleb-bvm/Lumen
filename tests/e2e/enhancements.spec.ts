import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.getByRole('heading', { name: 'Culto de domingo', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Abrir proyección', exact: true })).toBeEnabled(); });

test('three offline Bibles, edition comparison and accurate version in projection', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(async () => (await Promise.all(['rv1909', 'vbl', 'sblm'].map(id => caches.match(`/bible/${id}.json`, { ignoreSearch: true })))).every(Boolean))).toBeTruthy();
  await context.setOffline(true); await page.reload();
  await page.getByRole('button', { name: 'Biblia', exact: true }).click();
  await page.getByRole('combobox', { name: 'Versión bíblica', exact: true }).selectOption('vbl');
  await expect(page.getByRole('heading', { name: 'Salmos 23', exact: true })).toBeVisible();
  await page.getByLabel('Comparar con').selectOption('rv1909');
  await expect(page.locator('.comparison-text').first()).toContainText(/Jehová/i);
  await page.screenshot({ path: 'artifacts/lumen-bible-comparison.png', fullPage: true });
  await page.getByLabel('Versión bíblica', { exact: true }).selectOption('sblm');
  await expect(page.locator('.bible-edition-note')).toContainText('Borrador');
  await page.locator('.bible-books').getByRole('button', { name: 'Tobías', exact: false }).click();
  await expect(page.getByRole('heading', { name: 'Tobías 1', exact: true })).toBeVisible();
  await page.getByLabel('Versión bíblica', { exact: true }).selectOption('vbl');
  await expect(page.getByRole('heading', { name: 'Libro no incluido', exact: true })).toBeVisible();
  await page.getByLabel('Buscar en la Biblia').fill('Juan 3:16');
  await expect(page.locator('.bible-result')).toHaveCount(1); await page.locator('.bible-result').click();
  await page.getByRole('button', { name: 'Añadir al culto', exact: true }).click();
  await expect(page.locator('.large-preview .stage-subtitle')).toContainText('Versión Biblia Libre');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); await expect(output.locator('.stage-subtitle')).toContainText('Versión Biblia Libre');
});

test('custom image background survives backup import, reload and offline output', async ({ page, context }) => {
  test.setTimeout(90000);
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await page.getByLabel('Subir fondo personalizado', { exact: true }).setInputFiles('public/icon-512.png');
  await expect(page.getByLabel('Imagen o video de fondo')).not.toHaveValue('');
  await expect(page.locator('.theme-card.selected .custom-background')).toBeVisible();
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  const downloadPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar copia', exact: true }).click();
  const download = await downloadPromise; const data = JSON.parse(await readFile((await download.path())!, 'utf8'));
  expect(data.themes.find((t: {id:string}) => t.id === 'aurora').backgroundMediaId).toBe(data.media[0].id);
  await page.locator('input[type=file]:not([multiple])').setInputFiles({ name: 'respaldo.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await expect(page.locator('.toast')).toContainText('importada');
  await page.reload(); await page.getByRole('button', { name: 'Administrar cultos' }).click();
  await page.getByRole('dialog').getByRole('button').filter({ hasText: 'Culto de domingo · importado' }).click();
  await expect(page.locator('.large-preview .custom-background')).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); await expect(output.locator('.custom-background')).toBeVisible();
  await expect(output.locator('.stage-text')).not.toBeEmpty();
  await context.setOffline(true); await output.reload(); await expect(output.locator('.custom-background')).toBeVisible();
});

test('animated backgrounds pause independently and app palettes never change output', async ({ page }) => {
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await expect(page.locator('.theme-card')).toHaveCount(24);
  await page.locator('.theme-card').filter({ hasText: 'Nebulosa' }).click();
  await expect(page.locator('.theme-card.selected .stage-background')).toHaveCSS('animation-name', 'lumen-drift');
  await page.screenshot({ path: 'artifacts/lumen-motion-backgrounds.png', fullPage: true });
  await page.getByRole('button', { name: /Mi culto/ }).click();
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); await expect(output.locator('.stage-background')).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await page.getByRole('button', { name: 'Pausar movimiento en salida', exact: true }).click();
  await expect(output.locator('.stage-background')).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Reanudar movimiento en salida', exact: true }).click();
  await expect(output.locator('.stage-background')).toHaveCSS('animation-play-state', 'running');
  const background = await output.locator('.stage-background').evaluate(el => getComputedStyle(el).backgroundImage);
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  for (const [id, name] of [['navy', 'Azul noche'], ['plum', 'Ciruela'], ['light', 'Luz de día']]) {
    await page.getByRole('button', { name: new RegExp(name) }).click(); await expect(page.locator('.app-shell')).toHaveAttribute('data-appearance', id);
    expect(await output.locator('.stage-background').evaluate(el => getComputedStyle(el).backgroundImage)).toBe(background);
  }
  await page.screenshot({ path: 'artifacts/lumen-appearance-light.png', fullPage: true });
  await page.reload(); await expect(page.locator('.app-shell')).toHaveAttribute('data-appearance', 'light');
  await page.screenshot({ path: 'artifacts/lumen-studio-light.png', fullPage: true });
  await output.emulateMedia({ reducedMotion: 'reduce' });
  await expect(output.locator('.stage-background')).toHaveCSS('animation-name', 'none');
});

test('formal and ambient collections preview safely, project offline and preserve settings', async ({ page, context }) => {
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click();
  const originalText = await output.locator('.stage-text').innerText();
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  const filters = page.getByRole('group', { name: 'Filtrar fondos' });
  await filters.getByRole('button', { name: /Formales/ }).click();
  await expect(page.locator('.theme-card')).toHaveCount(6);
  const backgrounds = new Set<string>();
  for (const name of ['Azul y oro', 'Marfil ceremonial', 'Borgoña clásico', 'Grafito editorial', 'Esmeralda solemne', 'Lino natural']) {
    await page.locator('.theme-card').filter({ hasText: name }).click();
    await expect(page.locator('.theme-card.selected')).toContainText(name);
    const preview = page.locator('.theme-card.selected .stage-background');
    await expect(preview).toHaveCSS('animation-name', 'none');
    backgrounds.add(await preview.evaluate(el => getComputedStyle(el).backgroundImage));
  }
  expect(backgrounds.size).toBe(6);
  await expect(output.locator('.stage-background')).toHaveClass(/bg-aurora/);
  await page.locator('.theme-card').filter({ hasText: 'Marfil ceremonial' }).click();
  await expect(page.locator('.theme-card.selected')).toContainText('Marfil ceremonial');
  await page.getByRole('button', { name: 'Aplicar estilo a la salida actual', exact: true }).click();
  await expect(output.locator('.stage-background')).toHaveClass(/bg-ivory/);
  await expect(output.locator('.stage-text')).toHaveCSS('color', 'rgb(48, 41, 31)');
  await output.screenshot({ path: 'artifacts/lumen-formal-ivory.png' });
  await filters.scrollIntoViewIfNeeded(); await page.screenshot({ path: 'artifacts/lumen-formal-gallery.png' });
  await filters.getByRole('button', { name: /En movimiento/ }).click();
  await expect(page.locator('.theme-card')).toHaveCount(12);
  for (const [name, css, animation] of [['Seda azul', 'silk', 'flow'], ['Halo dorado', 'halo', 'breathe'], ['Horizonte sereno', 'horizon', 'drift'], ['Velos de luz', 'ribbons', 'flow'], ['Cristal nocturno', 'prism', 'drift'], ['Ámbar en calma', 'glow', 'breathe']]) {
    await page.locator('.theme-card').filter({ hasText: name }).click();
    await expect(page.locator('.theme-card.selected')).toContainText(name);
    await page.getByRole('button', { name: 'Aplicar estilo a la salida actual', exact: true }).click();
    await expect(output.locator('.stage-background')).toHaveClass(new RegExp(`bg-${css}`));
    await expect(output.locator('.stage-background')).toHaveCSS('animation-name', `lumen-${animation}`);
    await expect(output.locator('.stage-text')).toHaveText(originalText);
    await output.screenshot({ path: `artifacts/lumen-motion-${css}.png` });
  }
  const transform = await output.locator('.stage-background').evaluate(el => getComputedStyle(el).transform);
  await expect.poll(() => output.locator('.stage-background').evaluate(el => getComputedStyle(el).transform)).not.toBe(transform);
  await page.getByRole('button', { name: 'Pausar movimiento en salida', exact: true }).click();
  await expect(output.locator('.stage-background')).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Reanudar movimiento en salida', exact: true }).click();
  await expect(output.locator('.stage-background')).toHaveCSS('animation-play-state', 'running');
  await output.emulateMedia({ reducedMotion: 'reduce' });
  await expect(output.locator('.stage-background')).toHaveCSS('animation-name', 'none');
  await output.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true); await page.reload();
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await expect(page.locator('.theme-card.selected')).toContainText('Ámbar en calma');
  await expect(page.getByRole('combobox', { name: 'Movimiento', exact: true })).toHaveValue('breathe');
  await output.reload(); await expect(output.locator('.stage-background')).toHaveClass(/bg-glow/);
});

test('long projection text fits without dropping words even at maximum font size', async ({ page }) => {
  await page.getByRole('button', { name: 'Añadir un momento', exact: true }).click();
  await page.getByRole('button', { name: /Texto y anuncio/ }).click();
  await page.getByLabel('Nombre del momento').fill('Texto largo');
  await page.getByLabel('Texto en pantalla').fill('Un mensaje de esperanza para nuestra comunidad\nCada palabra permanece visible en la proyección\nAcompañamos a quienes necesitan una mano amiga\nNos reunimos para compartir juntos nuestra fe');
  await page.getByRole('button', { name: 'Guardar momento' }).click();
  await page.locator('#font-size').fill('8');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); await expect(output.locator('.stage-text')).toContainText('nuestra fe');
  await expect.poll(() => output.locator('.stage-content').evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBeTruthy();
});

test('new libraries fit compact and desktop screens', async ({ page }) => {
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ['Temas', 'Configuración', 'Biblia']) {
      await page.getByRole('button', { name, exact: true }).click();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    }
  }
});
