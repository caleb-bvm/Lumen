import { test, expect } from '@playwright/test';

const fixture = { id: 123, trackName: 'Luz de prueba', artistName: 'Lumen · original de prueba', albumName: 'Ensayo local', duration: 120, instrumental: false, plainLyrics: '[Verse 1]\nCaminamos en comunidad.\nCompartimos nuestra voz.\n\n[Chorus]\nCantamos juntos aquí.\n\n[Verse 2]\nUn encuentro para todos.\n\n[Chorus]\nCantamos juntos aquí.' };
test('a public static deployment searches and imports directly without any local API', async ({ page, context, request }) => {
  let localCalls = 0, providerCalls = 0;
  // Serve the built static page under a public-style origin. No application APIs.
  await context.route('https://lumen-published.test/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/api/')) { localCalls++; await route.fulfill({ status: 404, body: 'Not found' }); return; }
    await route.fulfill({ response: await request.get(`http://127.0.0.1:4173${path}`) });
  });
  await context.route('https://lrclib.net/api/search?**', async route => {
    providerCalls++;
    expect(route.request().headers()['x-user-agent']).toContain('LumenChurch/');
    expect(route.request().headers()['authorization']).toBeUndefined();
    expect(route.request().headers()['cookie']).toBeUndefined();
    expect(new URL(route.request().url()).searchParams.get('q')).toBe('Luz de prueba');
    await route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: [fixture] });
  });
  await page.goto('https://lumen-published.test/');
  await page.getByRole('button', { name: 'Alabanzas', exact: true }).click();
  await page.getByRole('button', { name: 'Buscar catálogo gratis' }).click();
  await expect(page.locator('.online-body')).toContainText('no necesitas encender la Mac');
  await page.getByLabel('Título o artista en internet').fill('Luz de prueba');
  await page.getByRole('button', { name: 'Buscar catálogo', exact: true }).click();
  await expect(page.locator('.online-result')).toHaveCount(1);
  await page.locator('.online-result').click();
  await page.getByRole('button', { name: 'Revisar y preparar para el culto' }).click();
  await page.getByRole('button', { name: 'Guardar en biblioteca' }).click();
  await expect(page.locator('.song-title').filter({hasText:'Luz de prueba'})).toBeVisible();
  await page.reload();
  await expect(page.locator('.program-select').filter({hasText:'Luz de prueba'})).toHaveCount(0);
  await page.getByRole('button',{name:'Alabanzas',exact:true}).click();
  await expect(page.locator('.song-title').filter({hasText:'Luz de prueba'})).toBeVisible();
  expect(localCalls).toBe(0); expect(providerCalls).toBe(1);
  // Let PWA pre-caching finish before disposing the request fixture used by routes.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.unrouteAll({ behavior: 'wait' });
});

test('a static localhost upload falls back to the browser API instead of asking for an initiator', async ({ page }) => {
  await page.route('**/api/lyrics/status', route => route.fulfill({ status: 404, contentType: 'text/html', body: '<html>Not found</html>' }));
  await page.route('https://lrclib.net/api/search?**', route => route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: [fixture] }));
  await page.goto('/'); await page.getByRole('button', { name: 'Alabanzas', exact: true }).click();
  await page.getByRole('button', { name: 'Buscar catálogo gratis' }).click();
  await page.getByLabel('Título o artista en internet').fill('Luz de prueba');
  await page.getByRole('button', { name: 'Buscar catálogo', exact: true }).click();
  await expect(page.locator('.online-result')).toHaveCount(1); await expect(page.locator('.online-error')).toHaveCount(0);
});
test('free search selects, structures, reviews, saves and projects without Gemini or automatic output', async ({ page, context }) => {
  let searches = 0, gemini = 0;
  page.on('request', request => { if (request.url().includes('/api/gemini/')) gemini++; });
  await page.route('**/api/lyrics/status', route => route.fulfill({ json: { csrf: 'test-csrf' } }));
  await page.route('**/api/lyrics/search', route => { searches++; expect(route.request().postDataJSON()).toEqual({ query: 'Luz de prueba' }); expect(route.request().headers()['x-lumen-csrf']).toBe('test-csrf'); return route.fulfill({ json: { tracks: [fixture, { ...fixture, id: 456, instrumental: true, plainLyrics: null }] } }); });
  await page.goto('/');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); const before = await output.locator('.stage-text').innerText();
  await page.getByRole('button', { name: 'Alabanzas', exact: true }).click();
  await page.getByRole('button', { name: 'Buscar catálogo gratis' }).click();
  await page.getByLabel('Título o artista en internet').fill('Luz de prueba'); expect(searches).toBe(0);
  await page.getByRole('button', { name: 'Buscar catálogo', exact: true }).click();
  await expect(page.locator('.online-result')).toHaveCount(2);
  await expect(page.locator('.online-result').nth(1)).toBeDisabled();
  await page.locator('.online-result').first().click();
  await expect(page.locator('.online-sections article')).toHaveCount(4);
  await expect(page.locator('.online-sections')).toContainText('Coro');
  await expect(page.getByRole('button', { name: 'Revisar y preparar para el culto' })).toBeEnabled();
  await expect(page.locator('.online-review input[type=checkbox]')).toHaveCount(0);
  await expect(output.locator('.stage-text')).toHaveText(before);
 
  await page.screenshot({ path: 'artifacts/lumen-free-lyrics.png', fullPage: true });
  await page.getByRole('button', { name: 'Revisar y preparar para el culto' }).click();
  await expect(page.getByRole('dialog')).toContainText('Revisar alabanza importada');
  await expect(page.getByRole('dialog').getByRole('combobox', { name: /^Derechos/ })).toHaveValue('unspecified');
  await expect(page.locator('.lyrics-editor')).toHaveValue(/\[Verso 1\][\s\S]*\[Coro\][\s\S]*\[Verso 2\][\s\S]*\[Coro\]/);
  await page.getByRole('button', { name: 'Guardar en biblioteca' }).click();
  await expect(page.locator('.cue-heading')).toContainText('Luz de prueba');
  await expect(page.locator('.cue-grid .cue-card')).toHaveCount(4);
  await expect(output.locator('.stage-text')).toHaveText(before);
  await page.locator('.preview-take').click();
  await expect(output.locator('.stage-text')).toHaveText('Caminamos en comunidad.\nCompartimos nuestra voz.');
  await page.getByRole('button', { name: 'Diapositiva siguiente', exact: true }).click();
  await expect(output.locator('.stage-text')).toHaveText('Cantamos juntos aquí.');
  expect(gemini).toBe(0); expect(searches).toBe(1);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true); await page.reload();
  await page.locator('.program-select').filter({ hasText: 'Luz de prueba' }).click();
  await expect(page.locator('.cue-grid .cue-card')).toHaveCount(4);
});

test('unmarked lyrics require review, cancellation saves nothing and no result or failure has a free fallback', async ({ page }) => {
  let mode = 'plain';
  await page.route('**/api/lyrics/status', route => route.fulfill({ json: { csrf: 'test' } }));
  await page.route('**/api/lyrics/search', route => route.fulfill({ status: mode === 'error' ? 429 : 200, json: mode === 'error' ? { error: 'El catálogo está ocupado.' } : { tracks: mode === 'empty' ? [] : [{ ...fixture, plainLyrics: 'Texto de muestra.\n\nRespuesta de muestra.' }] } }));
  await page.goto('/'); await page.getByRole('button', { name: 'Alabanzas', exact: true }).click();
  await page.getByRole('button', { name: 'Buscar catálogo gratis' }).click();
  await page.getByLabel('Título o artista en internet').fill('Título de prueba');
  await page.getByRole('button', { name: 'Buscar catálogo', exact: true }).click(); await page.locator('.online-result').click();
  await expect(page.locator('.online-notice')).toContainText('sin adivinar');
  await page.getByRole('button', { name: 'Revisar y preparar para el culto' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('.song-table-row')).toHaveCount(3);
  mode = 'empty'; await page.getByRole('button', { name: 'Buscar catálogo', exact: true }).click();
  await expect(page.locator('.online-review')).toHaveCount(0); await expect(page.locator('.online-body [role=status]')).toContainText('No hay coincidencias');
  await expect(page.getByRole('link', { name: 'Buscar en la web en otra pestaña' })).toHaveAttribute('href', /https:\/\/duckduckgo.com\//);
  mode = 'error'; await page.getByRole('button', { name: 'Buscar catálogo', exact: true }).click();
  await expect(page.locator('.online-body [role=alert]')).toContainText('ocupado');
  await expect(page.locator('.song-table-row')).toHaveCount(3);
  for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 900 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
});

test('real local lyrics gateway rejects invalid searches before contacting the provider', async ({ request }) => {
  const status = await request.get('/api/lyrics/status'); expect(status.ok()).toBe(true);
  const session = await status.json();
  const response = await request.post('/api/lyrics/search', { headers: { Origin: 'http://127.0.0.1:4173', 'X-Lumen-CSRF': session.csrf }, data: { query: 'a' } });
  expect(response.status()).toBe(400);
});
