import { expect, test, type Page } from '@playwright/test';
import { pdfFixture } from '../helpers/pdfFixture';

const verse = (page: Page, number: number) => page.locator('.verse').filter({ has: page.locator('.verse-number', { hasText: new RegExp(`^${number}$`) }) });
const bible = (page: Page) => page.getByRole('button', { name: 'Biblia', exact: true }).click();
const project = (page: Page) => page.getByRole('button', { name: 'Proyectar pasaje', exact: true }).click();
const active = (page: Page) => expect(page.locator('.bible-direct')).toHaveClass(/active/);
const inactive = (page: Page) => expect(page.locator('.bible-direct')).not.toHaveClass(/active/);
async function openOutput(page: Page) {
  await page.goto('/');
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click();
  const output = await popup;
  await page.locator('.preview-take').click();
  await expect(output.locator('.stage-text')).not.toBeEmpty();
  await bible(page);
  return output;
}

test('project once, then click verses and search results without leaving the Bible or duplicating moments', async ({ page }) => {
  const output = await openOutput(page);
  const previous = await output.locator('.stage-text').innerText();
  const count = Number(await page.locator('.nav-count').innerText());
  await verse(page, 1).click();
  await expect(output.locator('.stage-text')).toHaveText(previous);
  await project(page); await active(page);
  await expect(page.getByRole('heading', { name: 'Biblia', exact: true })).toBeVisible();
  await expect(output.locator('.stage-subtitle')).toHaveText('Salmos 23:1 · Reina-Valera 1909');
  for (const number of [2, 3, 4]) {
    await verse(page, number).click();
    await expect(output.locator('.stage-subtitle')).toHaveText(`Salmos 23:${number} · Reina-Valera 1909`);
    await expect(verse(page, number)).toHaveAttribute('aria-current', 'true');
  }
  await page.getByLabel('Buscar en la Biblia').fill('Juan 3:16');
  await expect(page.locator('.bible-result')).toHaveCount(1);
  await expect(output.locator('.stage-subtitle')).toContainText('Salmos 23:4');
  await page.locator('.bible-result').click();
  await expect(output.locator('.stage-subtitle')).toHaveText('Juan 3:16 · Reina-Valera 1909');
  await expect(page.getByRole('heading', { name: 'Juan 3', exact: true })).toBeVisible();
  await expect(page.locator('.nav-count')).toHaveText(String(count + 1));
  await page.getByLabel('Capítulo', { exact: true }).selectOption('4');
  await expect(output.locator('.stage-subtitle')).toContainText('Juan 3:16');
  await page.getByLabel('Versión bíblica', { exact: true }).selectOption('vbl');
  await page.getByLabel('Comparar con').selectOption('rv1909');
  await expect(page.locator('.comparison-text').first()).not.toContainText('Abriendo');
  await expect(output.locator('.stage-subtitle')).toContainText('Reina-Valera 1909');
  await verse(page, 1).click();
  await expect(output.locator('.stage-subtitle')).toHaveText('Juan 4:1 · Versión Biblia Libre');
  await expect(page.locator('.nav-count')).toHaveText(String(count + 1));
  await page.screenshot({ path: 'artifacts/lumen-bible-direct.png', fullPage: true });
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await expect(page.locator('.program-select').filter({ hasText: 'Juan 4:1' })).toHaveCount(1);
  await expect(output.locator('.stage-subtitle')).toContainText('Juan 4:1');
});

test('pause, blackout, navigation and output disconnect disarm direct projection', async ({ page }) => {
  const output = await openOutput(page);
  await verse(page, 1).click(); await project(page); await active(page);
  await page.getByRole('button', { name: 'Pausar proyección directa', exact: true }).click(); await inactive(page);
  await verse(page, 2).click();
  await expect(output.locator('.stage-subtitle')).toContainText('Salmos 23:1');
  await project(page); await active(page);
  await page.locator('.black-button').click(); await inactive(page);
  await verse(page, 3).click(); await expect(output.locator('.black-cover')).toBeVisible();
  await project(page); await active(page);
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  const last = await output.locator('.stage-subtitle').innerText();
  await bible(page); await inactive(page); await verse(page, 4).click();
  await expect(output.locator('.stage-subtitle')).toHaveText(last);
  await project(page); await active(page);
  await output.close(); await inactive(page);
  await expect(page.getByRole('button', { name: 'Proyectar pasaje', exact: true })).toBeDisabled();
  await page.reload(); await bible(page); await inactive(page);
});

test('long verses keep every word and footer navigation stays within the current reading', async ({ page, request }) => {
  const data = await (await request.get('/bible/rv1909.json')).json();
  const longest = data.verses.reduce((longest: { text: string }, verse: { text: string }) => verse.text.length > longest.text.length ? verse : longest);
  const book = data.books.find((book: { id: string }) => book.id === longest.book);
  const output = await openOutput(page);
  await page.getByLabel('Buscar en la Biblia').fill(`${book.name} ${longest.chapter}:${longest.verse}`);
  await page.locator('.bible-result').click(); await project(page); await active(page);
  const texts: string[] = [await output.locator('.stage-text').innerText()];
  await expect(page.getByRole('button', { name: 'Diapositiva anterior', exact: true })).toBeDisabled();
  const next = page.getByRole('button', { name: 'Diapositiva siguiente', exact: true });
  for (let index = 0; index < 15 && await next.isEnabled(); index++) {
    const previous = texts.at(-1)!; await next.click();
    await expect(output.locator('.stage-text')).not.toHaveText(previous);
    texts.push(await output.locator('.stage-text').innerText());
  }
  expect(texts.length).toBeGreaterThan(1);
  expect(texts.join(' ').replace(/\s+/g, ' ').trim()).toBe(longest.text.replace(/\s+/g, ' ').trim());
  await expect(next).toBeDisabled(); await active(page);
  const final = texts.at(-1)!; await page.locator('h1').click(); await page.keyboard.press('ArrowRight');
  await expect(output.locator('.stage-text')).toHaveText(final);
});

test('Bible to presentation switching is explicit and returning to Bible does not replace the slides', async ({ page }) => {
  await page.goto('/'); await page.getByRole('button', { name: 'Presentaciones', exact: true }).click();
  await page.getByLabel('Archivo PDF', { exact: true }).setInputFiles({ name: 'Anuncios.pdf', mimeType: 'application/pdf', buffer: pdfFixture(2) });
  await page.getByRole('button', { name: 'Añadir presentación al culto', exact: true }).click();
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click(); const output = await popup;
  await page.locator('.preview-take').click(); await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 1 de 2');
  await bible(page); await verse(page, 1).click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 1 de 2');
  await project(page); await active(page); await verse(page, 2).click();
  await expect(output.locator('.stage-subtitle')).toContainText('Salmos 23:2');
  await page.getByRole('button', { name: 'Mi culto', exact: true }).click();
  await page.locator('.program-select').filter({ hasText: 'Anuncios' }).click();
  await expect(output.locator('.stage-subtitle')).toContainText('Salmos 23:2');
  await page.locator('.preview-take').click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 1 de 2');
  await bible(page); await inactive(page); await verse(page, 3).click();
  await expect(output.locator('.stage-media')).toHaveAttribute('alt', 'Diapositiva 1 de 2');
});

test('rapid clicks keep the last verse and a storage failure never arms live projection', async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'state' && (window as unknown as { failOutputWrites?: boolean }).failOutputWrites) throw new DOMException('No space', 'QuotaExceededError');
      return original.apply(this, args);
    };
  });
  const output = await openOutput(page); const previous = await output.locator('.stage-text').innerText();
  await page.evaluate(() => { (window as unknown as { failOutputWrites: boolean }).failOutputWrites = true; });
  await verse(page, 1).click(); await project(page);
  await expect(page.locator('.bible-page [role=alert]')).toContainText('No se pudo enviar'); await inactive(page);
  await expect(output.locator('.stage-text')).toHaveText(previous);
  await page.evaluate(() => { (window as unknown as { failOutputWrites: boolean }).failOutputWrites = false; });
  await project(page); await active(page);
  await page.locator('.verses').evaluate(element => {
    const verses = element.querySelectorAll<HTMLButtonElement>('.verse');
    verses[1].click(); verses[2].click(); verses[3].click(); verses[4].click();
  });
  await expect(output.locator('.stage-subtitle')).toHaveText('Salmos 23:5 · Reina-Valera 1909');
  await expect(verse(page, 5)).toHaveAttribute('aria-current', 'true');
  await active(page);
});
