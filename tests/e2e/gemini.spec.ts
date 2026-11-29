import { expect, test } from '@playwright/test';

// Gemini's UI was retired in favor of the free catalog. The legacy local gateway
// still has isolated security/credential tests in tests/gemini.test.ts.
test('settings and songs no longer display Gemini or contact its gateway', async ({ page }) => {
  const calls: string[] = [];
  await page.route('**/api/gemini/**', async route => { calls.push(route.request().url()); await route.abort(); });
  await page.goto('/');
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tu trabajo, en este equipo' })).toBeVisible();
  await expect(page.locator('.gemini-settings')).toHaveCount(0);
  await expect(page.getByText('Asistente con Gemini', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/La conexión de Gemini necesita/)).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/lumen-settings-without-gemini.png', fullPage: true });
  await page.getByRole('button', { name: 'Alabanzas', exact: true }).click();
  await expect(page.locator('.optional-gemini, .gemini-search')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Buscar catálogo gratis', exact: true })).toBeVisible();
  await expect(page.locator('.song-table-row')).toHaveCount(3);
  expect(calls).toEqual([]);
});
