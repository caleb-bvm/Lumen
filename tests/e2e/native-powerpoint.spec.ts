import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// These tests verify the web/native protocol with a simulated companion. They
// deliberately do NOT claim to render PowerPoint, test COM, or validate Windows monitors.
async function companion(page: Page) {
  const bytes = await readFile('tests/fixtures/master-slides.pptx');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const state = { protocol: 1, helperRevision: 2, monitorId: 'projector', computerId: 'b'.repeat(32), monitors: [{ id: 'projector', label: 'Pantalla 2 · Proyector', primary: false }], visible: false, black: false, deckId: '', slide: 0, click: 0, clickCount: 2 };
  const actions: string[] = []; let calls = 0; let fail = ''; let jpeg = '';
  await page.route('http://127.0.0.1:47631/**', async route => {
    const req = route.request(); const path = new URL(req.url()).pathname;
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Private-Network': 'true' };
    if (req.method() === 'OPTIONS') { await route.fulfill({ status: 200, headers }); return; }
    calls++;
    expect(req.headers()['x-lumen-token']).toBe('a'.repeat(64));
    expect(req.headers()['x-lumen-client']).toMatch(/^[a-f0-9-]{36}$/);
    expect(req.headers()['x-lumen-request']).toMatch(/^[a-f0-9-]{36}$/);
    expect(req.headers()['cookie']).toBeUndefined();
    if (path === '/import') {
      expect(req.postDataBuffer()).toEqual(bytes);
      await route.fulfill({ headers, json: { nativePowerPoint: { deckId: hash, computerId: state.computerId }, warnings: ['Original guardado en el auxiliar.'], slides: [{ number: 1, data: jpeg }, { number: 3, data: jpeg }] } }); return;
    }
    if (path === '/command') {
      const command = req.postDataJSON(); actions.push(command.action);
      if (fail === command.action) { await route.fulfill({ status: 400, headers, json: { error: 'PowerPoint ocupado. Revisa Windows.' } }); return; }
      if (command.action === 'show') {
        expect(command.monitor).toBe('projector'); expect(command.deckId).toBe(hash);
        if (state.slide !== command.slide) state.click = 0;
        state.visible = true; state.black = false; state.deckId = hash; state.slide = command.slide;
        if (fail === 'invisible') state.visible = false;
      }
      if (command.action === 'next') { if (state.click < 2) state.click++; else if (state.slide === 1) { state.slide = 3; state.click = 0; } }
      if (command.action === 'previous') { if (state.click > 0) state.click--; else if (state.slide === 3) { state.slide = 1; state.click = 0; } }
      if (command.action === 'black') state.black = true;
      if (command.action === 'hide') state.visible = false;
      if (command.action === 'stop') { state.visible = false; state.deckId = ''; state.slide = 0; state.click = 0; }
    }
    if (path === '/disconnect') { state.visible = false; state.deckId = ''; state.slide = 0; }
    await route.fulfill({ headers, json: state });
  });
  await page.goto('/');
  jpeg = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180; const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#143454'; ctx.fillRect(0, 0, 320, 180); return canvas.toDataURL('image/jpeg').split(',')[1]; });
  return { state, actions, calls: () => calls, fail: (action: string) => { fail = action; } };
}
async function connect(page: Page) {
  await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await page.getByLabel('Código del auxiliar de Windows').fill('a'.repeat(64));
  await page.getByRole('button', { name: 'Conectar PowerPoint', exact: true }).click();
  await expect(page.getByText('Auxiliar conectado', { exact: true })).toBeVisible();
  await page.getByLabel('Pantalla para PowerPoint', { exact: true }).selectOption('projector');
}
async function imported(page: Page) {
  await connect(page);
  await page.getByLabel('Archivo PowerPoint', { exact: true }).setInputFiles('tests/fixtures/master-slides.pptx');
  await expect(page.locator('.presentation-thumbnails > button')).toHaveCount(2);
  await expect(page.locator('.native-badge')).toContainText('PowerPoint nativo');
  await page.getByRole('button', { name: 'Añadir presentación al culto', exact: true }).click();
}
async function output(page: Page) {
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click();
  const result = await popup; await expect(page.locator('.output-state')).toContainText('Salida conectada');
  // The READY/heartbeat handshake is observable in the transport's output badge.
  await expect(result.getByTestId('output-stage')).toBeVisible();
  return result;
}

test('native bridge is opt-in, package downloads and PDF remains available without Windows', async ({ page }) => {
  const helper = await companion(page);
  await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Importar PDF', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Importar PPTX con efectos', exact: true })).toBeDisabled();
  expect(helper.calls()).toBe(0);
  await page.getByText('Preparar Windows por primera vez', { exact: true }).click();
  const download = page.waitForEvent('download'); await page.getByRole('link', { name: 'Descargar auxiliar para Windows' }).click();
  const file = await download; expect(file.suggestedFilename()).toBe('Lumen-PowerPoint-Windows.zip');
  const bytes = await readFile((await file.path())!); expect(bytes.subarray(0, 2).toString()).toBe('PK');
  await page.getByLabel('Código del auxiliar de Windows').fill('bad'); await page.getByRole('button', { name: 'Conectar PowerPoint', exact: true }).click();
  await expect(page.locator('.native-powerpoint [role=alert]')).toContainText('64 caracteres'); expect(helper.calls()).toBe(0);
  for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 1000 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
});

test('mock companion preserves native steps, hidden-slide numbers, blackout and switching to Bible', async ({ page }) => {
  const helper = await companion(page); await imported(page);
  expect(helper.actions).toEqual([]); await expect(page.getByRole('region', { name: 'Avance automático' })).toHaveCount(0);
  const projected = await output(page); await page.locator('.preview-take').click();
  await expect.poll(() => helper.state.visible).toBe(true);
  await expect(projected.locator('.black-cover')).toBeVisible(); // No misleading static substitute.
  await expect(projected.locator('.stage-media')).toHaveCount(0);
  const next = page.getByRole('button', { name: 'Diapositiva siguiente', exact: true });
  await next.click(); await expect.poll(() => helper.state.click).toBe(1); expect(helper.state.slide).toBe(1);
  await next.click(); await expect.poll(() => helper.state.click).toBe(2);
  await next.click(); await expect.poll(() => helper.state.slide).toBe(3);
  await expect(page.locator('.native-live [role=status]')).toContainText('Diapositiva 3');
  await next.click(); await next.click(); await next.click(); expect(helper.state.slide).toBe(3);
  await page.locator('.black-button').click(); await expect.poll(() => helper.state.black).toBe(true); await expect(next).toBeDisabled();
  await page.locator('.black-button').click(); await expect.poll(() => helper.state.black).toBe(false);
  await page.getByRole('button', { name: 'Biblia', exact: true }).click();
  await page.locator('.verse').first().click(); await page.getByRole('button', { name: 'Proyectar pasaje', exact: true }).click();
  await expect.poll(() => helper.state.visible).toBe(false);
  await expect(projected.locator('.stage-subtitle')).toContainText('Salmos 23:1');
  await page.locator('.verse').nth(1).click(); await expect(projected.locator('.stage-subtitle')).toContainText('Salmos 23:2');
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await page.locator('.program-select').filter({ hasText: 'master-slides' }).click();
  await page.getByRole('button', { name: 'Reanudar PowerPoint', exact: true }).click(); await expect.poll(() => helper.state.visible).toBe(true);
  expect(helper.state.slide).toBe(3); expect(helper.state.click).toBe(2);
  await expect(projected.locator('.black-cover')).toBeVisible();
  await page.getByRole('button', { name: 'Detener PowerPoint', exact: true }).click();
  await expect.poll(() => helper.state.visible).toBe(false); await expect(page.locator('.black-button')).toHaveClass(/active/);
  expect(helper.actions).toContain('hide'); expect(helper.actions).toContain('stop');
  await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await page.screenshot({ path: 'artifacts/lumen-native-powerpoint.png', fullPage: true });
});

test('mock helper failure holds the output and requires explicit reconnection without repeat commands', async ({ page }) => {
  const helper = await companion(page); await imported(page); const projected = await output(page);
  await page.locator('.preview-take').click(); await expect.poll(() => helper.state.visible).toBe(true);
  helper.fail('hide');
  await page.getByRole('button', { name: 'Biblia', exact: true }).click(); await page.locator('.verse').first().click();
  await page.getByRole('button', { name: 'Proyectar pasaje', exact: true }).click();
  await expect(page.locator('.bible-page [role=alert]')).toContainText('No se pudo enviar');
  expect(helper.state.visible).toBe(true); await expect(projected.locator('.stage-subtitle')).toHaveCount(0);
  expect(helper.actions.filter(action => action === 'hide')).toHaveLength(1);
  await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Importar PPTX con efectos', exact: true })).toBeDisabled();
  helper.fail(''); await page.getByRole('button', { name: 'Conectar PowerPoint', exact: true }).click();
  await expect(page.getByText('Auxiliar conectado', { exact: true })).toBeVisible();
  expect(helper.actions.filter(action => action === 'hide')).toHaveLength(1);
});

test('changing sections keeps the native companion active without hide, black or stop commands', async ({ page }) => {
  const helper = await companion(page); await imported(page); await output(page);
  await page.locator('.preview-take').click(); await expect.poll(() => helper.state.visible).toBe(true);
  await expect(page.locator('.transport-live')).toContainText('EN VIVO');
  const actions = [...helper.actions]; const calls = helper.calls();
  for (const section of ['Biblia', 'Alabanzas', 'Presentaciones', 'Mi culto']) {
    await page.getByRole('button', { name: section, exact: true }).click();
    expect(helper.state.visible).toBe(true); expect(helper.state.black).toBe(false);
    expect(helper.actions).toEqual(actions);
  }
  await expect.poll(helper.calls, { timeout: 6000 }).toBeGreaterThan(calls);
  expect(helper.actions).toEqual(actions); // Heartbeat survives page navigation.
  await expect(page.locator('.native-live')).toContainText('PowerPoint');
});

test('storage failure after native advance blacks PowerPoint without repeating the advance', async ({ page }) => {
  const helper = await companion(page); await imported(page); await output(page);
  await page.locator('.preview-take').click(); await expect.poll(() => helper.state.visible).toBe(true);
  // Inject only after the first projection has committed, not while its
  // physical show command is returning and IndexedDB is still pending.
  await expect(page.locator('.transport-live')).toContainText('EN VIVO');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (this.name === 'state' && typeof value?.id === 'string' && value.id.startsWith('live-')) {
        throw new DOMException('Simulated full storage', 'QuotaExceededError');
      }
      return put.call(this, value, ...args);
    };
  });
  await page.getByRole('button', { name: 'Diapositiva siguiente', exact: true }).click();
  await expect.poll(() => helper.state.black).toBe(true);
  expect(helper.state.click).toBe(1);
  expect(helper.actions.filter(action => action === 'next')).toHaveLength(1);
  await expect(page.getByText(/PowerPoint quedó en negro por seguridad/)).toBeVisible();
});

test('an old helper requests an update and an invisible show never reports a new live cue', async ({ page }) => {
  const helper = await companion(page); helper.state.helperRevision = 1;
  await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await page.getByLabel('Código del auxiliar de Windows').fill('a'.repeat(64));
  await page.getByRole('button', { name: 'Conectar PowerPoint', exact: true }).click();
  await expect(page.locator('.native-powerpoint [role=alert]')).toContainText('Actualiza el auxiliar');
  await expect(page.getByRole('button', { name: 'Importar PPTX con efectos', exact: true })).toBeDisabled();
  helper.state.helperRevision = 2; await imported(page); await output(page);
  helper.fail('invisible'); await page.locator('.preview-take').click();
  await expect(page.getByText(/PowerPoint no confirmó la diapositiva visible/).first()).toBeVisible();
  await expect(page.locator('.transport-live')).toContainText('SALIDA EN NEGRO');
  expect(helper.actions.filter(action => action === 'show')).toHaveLength(1);
});

test('native metadata survives reload and backup without copying pairing secrets or claiming portable PPTX', async ({ page }) => {
  const helper = await companion(page); await imported(page);
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar copia', exact: true }).click();
  const file = await download; const text = await readFile((await file.path())!, 'utf8'); const backup = JSON.parse(text);
  expect(text).not.toContain('a'.repeat(64));
  expect(backup.presentations[0].nativePowerPoint.computerId).toBe(helper.state.computerId);
  expect(backup.presentations[0].slides.map((slide: { number: number }) => slide.number)).toEqual([1, 3]);
  const count = helper.calls(); await page.reload();
  await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await expect(page.locator('.native-badge')).toContainText('PowerPoint nativo');
  await expect(page.getByLabel('Código del auxiliar de Windows')).toHaveValue('a'.repeat(64));
  expect(helper.calls()).toBe(count); // No auto-connect and no automatic native restart.
  helper.state.computerId = 'd'.repeat(32);
  await page.getByRole('button', { name: 'Conectar PowerPoint', exact: true }).click();
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await page.locator('.program-select').filter({ hasText: 'master-slides' }).click(); await outputFromStudio(page);
  await page.locator('.preview-take').click();
  await expect(page.getByText(/Este PPTX pertenece a otra instalación/)).toBeVisible(); expect(helper.actions).toEqual([]);
});

async function outputFromStudio(page: Page) { const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); await popup; await expect(page.locator('.output-state')).toContainText('Salida conectada'); }
