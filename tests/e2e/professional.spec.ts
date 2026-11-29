import { expect, test } from '@playwright/test';
test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.getByRole('heading', { name: 'Culto de domingo', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Abrir proyección', exact: true })).toBeEnabled(); });

test('church identity, editable layouts and safe projection survive reload', async ({ page, context }) => {
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByLabel('Nombre de tu iglesia').fill('Comunidad Luz');
  await page.getByRole('button', { name: 'Guardar identidad' }).click(); await expect(page.locator('.workspace-pill')).toContainText('Comunidad Luz');
  await page.getByRole('button', { name: 'Diseños', exact: true }).click();
  await expect(page.locator('.design-card')).toHaveCount(6);
  await expect(page.locator('.toast')).not.toBeVisible();
  await page.screenshot({ path: 'artifacts/lumen-design-studio.png', fullPage: true });
  await page.locator('.design-card').filter({ hasText: 'Presentar a alguien' }).click();
  await page.getByLabel('Mensaje principal').fill('María López');
  await page.getByLabel('Texto complementario').fill('Equipo de enseñanza');
  await page.getByRole('combobox', { name: 'Composición', exact: true }).selectOption('lower-third');
  await expect(page.locator('.design-composer-preview')).toContainText('María López');
  await page.getByRole('button', { name: 'Añadir diseño al culto' }).click();
  await expect(page.locator('.large-preview .stage-subtitle')).toContainText('Comunidad Luz');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await context.setOffline(true);
  await page.reload(); await expect(page.locator('.workspace-pill')).toContainText('Comunidad Luz');
  await page.locator('.program-select').filter({ hasText: 'María López' }).click();
  const pop = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await pop;
  await page.locator('.preview-take').click();
  await expect(output.locator('.layout-lower-third')).toBeVisible(); await expect(output.locator('.stage-text')).toContainText('María López');
  await expect(output.locator('.stage-subtitle')).toHaveText('Comunidad Luz');
});

test('planner saves private notes and estimated times, locks live and prints saved program', async ({ page }) => {
  await page.getByRole('button', { name: 'Planificación', exact: true }).click();
  await page.getByLabel('Hora de inicio').fill('09:00'); await page.getByRole('button', { name: 'Guardar datos', exact: true }).click();
  const first = page.locator('.planner-moment').first(); await first.getByLabel('Responsable').fill('Equipo de bienvenida');
  await first.getByLabel('Duración (minutos)').fill('10'); await first.getByLabel('Notas privadas').fill('Señal privada para el equipo');
  await first.getByRole('button', { name: 'Guardar momento', exact: true }).click();
  await expect(first.locator('.planner-save')).toContainText('Cambios guardados');
  await expect(page.locator('.planner-moment').nth(1).locator('.planner-time')).toContainText('09:10');
  await page.reload(); await page.getByRole('button', { name: 'Planificación', exact: true }).click();
  await expect(page.locator('.planner-moment').first().getByLabel('Notas privadas')).toHaveValue('Señal privada para el equipo');
  await page.screenshot({ path: 'artifacts/lumen-service-planner.png', fullPage: true });
  await page.emulateMedia({ media: 'print' }); await expect(page.locator('.sidebar')).not.toBeVisible();
  await expect(page.locator('.planner-print-heading')).toBeVisible(); await expect(page.locator('.planner-print-only').first()).toContainText('Señal privada');
  await page.emulateMedia({ media: 'screen' }); await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await page.locator('.program-select').filter({ hasText: 'Bienvenida' }).first().click();
  const pop = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await pop;
  await page.locator('.preview-take').click(); await expect(output.locator('.stage-text')).toContainText('Un nuevo día');
  await expect(output.locator('body')).not.toContainText('Señal privada');
  await page.getByRole('button', { name: 'Planificación', exact: true }).click();
  await expect(page.locator('.planner-moment').first().getByLabel('Notas privadas')).toBeDisabled();
});

test('advanced typography persists and applies without changing the active slide', async ({ page }) => {
  const pop = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await pop; await page.locator('.preview-take').click();
  const text = await output.locator('.stage-text').innerText();
  await page.getByRole('button', { name: 'Temas', exact: true }).click();
  await page.getByLabel('Peso de letra').selectOption('700');
  await expect(page.locator('.typography-preview .stage-text')).toHaveCSS('font-weight', '700');
  await page.getByLabel('Protección detrás del texto').selectOption('solid');
  await expect(page.locator('.typography-preview .text-panel-solid')).toBeVisible();
  await page.getByLabel(/Margen seguro/).fill('18');
  await page.getByRole('button', { name: 'Aplicar estilo a la salida actual' }).click();
  await expect(output.locator('.stage-text')).toHaveCSS('font-weight', '700'); await expect(output.locator('.stage-text')).toHaveText(text);
  await expect(output.locator('.text-panel-solid')).toBeVisible();
  await expect.poll(() => output.locator('.stage-content').evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBeTruthy();
  await page.reload(); await page.getByRole('button', { name: 'Temas', exact: true }).click(); await expect(page.getByLabel('Peso de letra')).toHaveValue('700');
});

test('undo restores removed moments and preserves their content', async ({ page }) => {
  const before = await page.locator('.program-row').count();
  const name = await page.locator('.cue-heading h2').innerText();
  await page.getByRole('button', { name: 'Quitar del culto', exact: true }).click(); await expect(page.locator('.program-row')).toHaveCount(before - 1);
  await page.getByRole('button', { name: /Deshacer retiro/ }).click(); await expect(page.locator('.program-row')).toHaveCount(before);
  await expect(page.locator('.cue-heading h2')).toHaveText(name); await page.reload(); await expect(page.locator('.program-row')).toHaveCount(before);
});

test('professional pages remain usable on desktop and compact displays', async ({ page }) => {
  for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 900 }); for (const name of ['Diseños', 'Planificación', 'Temas', 'Configuración']) { await page.getByRole('button', { name, exact: true }).click(); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); } }
});
