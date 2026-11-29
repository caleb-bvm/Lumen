import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { THEMES } from '../../src/core/model';

async function prepare(page: Page) {
  const image = await readFile('public/icon-192.png');
  const backup = { format: 'lumen-backup', version: 1, songs: [], themes: [THEMES[0]], media: [{ id: 'timer-image', name: 'Test image', type: 'image', mime: 'image/png', data: image.toString('base64'), hash: createHash('sha256').update(image).digest('hex'), size: image.length, createdAt: 1, presentationSlide: true }], services: [{ id: 'timer-service', title: 'Prueba de reloj', date: '2026-09-14', themeId: THEMES[0].id, updatedAt: 1, items: [{ id: 'timer-deck', title: 'Anuncios automáticos', type: 'presentation', cues: [1, 2].map(index => ({ id: `timer-${index}`, label: `Prueba ${index}`, type: 'image', mediaId: 'timer-image', originalSlide: true, text: '', subtitle: '' })) }, { id: 'next-moment', title: 'No avanzar aquí', type: 'text', cues: [{ id: 'next-text', label: 'Otro momento', type: 'text', text: 'No avanzar aquí', subtitle: '' }] }] }] };
  await page.goto('/'); await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.locator('input[accept="application/json,.json"]').setInputFiles({ name: 'timer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.locator('.toast')).toContainText('Copia importada');
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await page.getByRole('button', { name: 'Administrar cultos' }).click();
  await page.locator('.service-picker button').filter({ hasText: 'Prueba de reloj' }).click();
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await expect(page.getByRole('button', { name: 'Iniciar avance automático', exact: true })).toBeDisabled();
  await page.locator('.preview-take').click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 1');
  await expect(page.getByRole('button', { name: 'Iniciar avance automático', exact: true })).toBeEnabled();
  await page.getByLabel('Cambiar cada (segundos)').fill('2');
  return output;
}
const start = (page: Page) => page.getByRole('button', { name: 'Iniciar avance automático', exact: true }).click();
const settled = (page: Page) => expect(page.getByRole('button', { name: 'Iniciar avance automático', exact: true })).toBeVisible();

test('timed advance stops at the end, loops only when selected and pauses manually', async ({ page }) => {
  const output = await prepare(page);
  await start(page);
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 1');
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 2', { timeout: 5000 });
  await expect(page.locator('.autoplay-status')).toContainText('Presentación terminada', { timeout: 5000 });
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 2');
  await page.getByLabel('Repetir al terminar').check(); await start(page);
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 1', { timeout: 5000 });
  await page.getByRole('button', { name: 'Pausar automático', exact: true }).click(); await settled(page);
  await page.waitForTimeout(2400); await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 1');
  await page.locator('.presentation-autoplay').screenshot({ path: 'artifacts/lumen-autoplay.png' });
});

test('manual navigation, blackout and losing output cancel the timer', async ({ page }) => {
  const output = await prepare(page);
  await start(page); await page.getByRole('button', { name: 'Diapositiva siguiente', exact: true }).click(); await settled(page);
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 2');
  await start(page); await page.locator('.black-button').click(); await settled(page);
  await page.waitForTimeout(2400); await expect(output.locator('.black-cover')).toBeVisible();
  await page.locator('.black-button').click();
  await page.getByLabel('Cambiar cada (segundos)').fill('10'); await start(page); await output.close();
  await expect(page.locator('.autoplay-status')).toContainText('Automático detenido', { timeout: 7000 });
});

test('autoplay continues through other sections and dialogs, retaining its running state on return', async ({ page }) => {
  const output = await prepare(page);
  await page.getByLabel('Repetir al terminar').check(); await start(page);
  for (const section of ['Presentaciones', 'Biblia', 'Alabanzas']) {
    await page.getByRole('button', { name: section, exact: true }).click();
    await expect(page.getByRole('region', { name: 'Presentación automática en curso' })).toContainText('Sigue proyectándose');
    const before = await output.locator('.stage-media').getAttribute('alt');
    await expect(output.locator('.stage-media')).not.toHaveAttribute('alt', before!, { timeout: 5000 });
    if (section === 'Presentaciones') await page.locator('.autoplay-banner').screenshot({ path: 'artifacts/lumen-autoplay-background.png' });
  }
  await page.getByRole('button', { name: 'Ayuda y atajos', exact: true }).click();
  const beforeDialog = await output.locator('.stage-media').getAttribute('alt');
  await expect(output.locator('.stage-media')).not.toHaveAttribute('alt', beforeDialog!, { timeout: 5000 });
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await expect(page.locator('.autoplay-heading')).toContainText('EN MARCHA');
  await expect(page.getByLabel('Cambiar cada (segundos)')).toHaveValue('2');
  await expect(page.getByLabel('Repetir al terminar')).toBeChecked();
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByRole('button', { name: 'Pausar automático', exact: true }).click();
  await expect(page.locator('.autoplay-banner')).toHaveCount(0);
  const paused = await output.locator('.stage-media').getAttribute('alt');
  await page.waitForTimeout(2400); await expect(output.locator('.stage-media')).toHaveAttribute('alt', paused!);
});

test('preparing another moment does not interrupt or hijack preview, projecting it stops autoplay', async ({ page }) => {
  const output = await prepare(page);
  await page.getByLabel('Repetir al terminar').check(); await start(page);
  await page.getByRole('button', { name: 'Preparar', exact: true }).click();
  await page.locator('.program-select').filter({ hasText: 'No avanzar aquí' }).click();
  await expect(page.locator('.autoplay-banner')).toContainText('Anuncios automáticos');
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 2', { timeout: 5000 });
  await expect(page.locator('.cue-heading h2')).toHaveText('No avanzar aquí');
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 1', { timeout: 5000 });
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.locator('.preview-take').click();
  await expect(output.locator('.stage')).toContainText('No avanzar aquí');
  await expect(page.locator('.autoplay-banner')).toHaveCount(0);
  await page.waitForTimeout(2400); await expect(output.locator('.stage')).toContainText('No avanzar aquí');
  await page.locator('.program-select').filter({ hasText: 'Anuncios automáticos' }).click();
  await settled(page);
});

test('settings survive reload and backup but automatic playback never restarts on its own', async ({ page }) => {
  await prepare(page);
  await page.getByLabel('Cambiar cada (segundos)').fill('1'); await expect(page.getByRole('button', { name: 'Iniciar avance automático', exact: true })).toBeDisabled();
  await page.getByLabel('Cambiar cada (segundos)').fill('19'); await page.getByLabel('Repetir al terminar').check(); await start(page);
  await expect(page.getByRole('button', { name: 'Pausar automático', exact: true })).toBeVisible();
  await page.reload(); await settled(page);
  await expect(page.getByLabel('Cambiar cada (segundos)')).toHaveValue('19'); await expect(page.getByLabel('Repetir al terminar')).toBeChecked();
  for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 1000 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); }
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  const downloaded = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar copia', exact: true }).click(); const download = await downloaded;
  const path = await download.path(); const backup = JSON.parse(await readFile(path!, 'utf8'));
  const service = backup.services.find((service: { title: string }) => service.title.startsWith('Prueba de reloj'));
  expect(service.items[0].autoplay).toEqual({ seconds: 19, loop: true });
});

test('removing the running presentation cancels its timer without changing the visible slide', async ({ page }) => {
  const output = await prepare(page);
  await page.getByLabel('Cambiar cada (segundos)').fill('10');
  await page.getByLabel('Repetir al terminar').check(); await start(page);
  await page.getByRole('button', { name: 'Preparar', exact: true }).click();
  await page.getByRole('button', { name: 'Quitar presentación del culto', exact: true }).click();
  await expect(page.locator('.autoplay-banner')).toHaveCount(0);
  await expect(page.locator('.program-select').filter({ hasText: 'Anuncios automáticos' })).toHaveCount(0);
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Prueba 1');
  await page.getByRole('button', { name: /Deshacer retiro/ }).click();
  await settled(page); // Restoring the moment must not resume the old timer.
  await expect(page.locator('.autoplay-heading')).toContainText('MANUAL');
});
