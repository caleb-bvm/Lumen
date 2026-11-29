import { expect, test } from '@playwright/test';
import { pdfFixture } from '../helpers/pdfFixture';

test('imports files above former limits and projects real image, video and PDF from Mi culto', async ({ page, context }) => {
  test.setTimeout(180000);
  await page.goto('/');
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Abrir proyección', exact: true }).click();
  const output = await popup;
  for (const kind of ['image', 'video']) {
    await page.getByRole('button', { name: 'Multimedia', exact: true }).click();
    await page.locator('input[type=file][multiple]').evaluate(async (element, kind) => {
      const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180;
      const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, 320, 180);
      let blob: Blob;
      if (kind === 'image') blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!)));
      else {
        const stream = canvas.captureStream(10); const recorder = new MediaRecorder(stream, {mimeType: 'video/webm;codecs=vp8'});
        const parts: Blob[] = [];
        const done = new Promise<Blob>(resolve => { recorder.ondataavailable = event => parts.push(event.data); recorder.onstop = () => resolve(new Blob(parts, {type:'video/webm'})); });
        recorder.start();
        for (let i = 0; i < 15; i++) { ctx.fillStyle = i % 2 ? '#ff0000' : '#00ff00'; ctx.fillRect(0,0,320,180); await new Promise(r => setTimeout(r,100)); }
        recorder.stop(); blob = await done; stream.getTracks().forEach(track => track.stop());
      }
      // Real decodable media padded to exercise the entire >100 MB storage path.
      const file = new File([blob, new Uint8Array(110 * 1024 * 1024)], kind === 'image' ? 'Grande.png' : 'Grande.webm', {type:blob.type});
      const transfer = new DataTransfer(); transfer.items.add(file);
      (element as HTMLInputElement).files = transfer.files; element.dispatchEvent(new Event('change', {bubbles:true}));
    }, kind);
    const name = kind === 'image' ? 'Grande.png' : 'Grande.webm';
    await expect(page.getByRole('button', {name:`Añadir ${name}`, exact:true})).toBeVisible({timeout:60000});
    await page.getByRole('button', {name:`Añadir ${name}`, exact:true}).click();
    await page.locator('.preview-take').click();
    const media = output.locator(kind === 'image' ? 'img.stage-media' : 'video.stage-media');
    await expect(media).toBeVisible();
    if (kind === 'image') {
      await expect.poll(() => media.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(320);
      const pixel = await media.evaluate(async (img: HTMLImageElement) => { await img.decode(); const c=document.createElement('canvas');c.width=320;c.height=180;const cx=c.getContext('2d')!;cx.drawImage(img,0,0);return [...cx.getImageData(100,100,1,1).data]; });
      expect(pixel[0]).toBeGreaterThan(240); expect(pixel[1]).toBeLessThan(10); expect(pixel[3]).toBe(255);
    } else await expect.poll(() => media.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0);
    await output.reload(); await expect(media).toBeVisible();
  }
  await page.getByRole('button', {name:'Presentaciones',exact:true}).click();
  await page.getByLabel('Archivo PDF', {exact:true}).setInputFiles({name:'Grande.pdf',mimeType:'application/pdf',buffer:Buffer.concat([pdfFixture(2),Buffer.alloc(35*1024*1024,32)])});
  await expect(page.locator('.presentation-thumbnails > button')).toHaveCount(2,{timeout:60000});
  await page.getByRole('button', {name:'Añadir presentación al culto'}).click();
  await page.getByRole('button', {name:'Presentar',exact:true}).click();
  await expect(output.locator('.stage-original-slide img')).toHaveAttribute('alt','Diapositiva 1 de 2');
  await page.getByRole('button',{name:'Diapositiva siguiente',exact:true}).click();
  await expect(output.locator('.stage-original-slide img')).toHaveAttribute('alt','Diapositiva 2 de 2');
  await page.evaluate(async () => {await navigator.serviceWorker.ready;});
  await context.setOffline(true); await output.reload();
  await expect(output.locator('.stage-original-slide img')).toHaveAttribute('alt','Diapositiva 2 de 2');
  await output.screenshot({path:'artifacts/lumen-proyeccion-archivos-grandes.png'});
});
