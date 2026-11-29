import {test,expect} from '@playwright/test';
test('organizes media, keeps valid files from a mixed upload and protects used files',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Multimedia',exact:true}).click();
 await page.locator('input[type=file][multiple]').evaluate(async element=>{
  const transfer=new DataTransfer();transfer.items.add(new File(['invalid'],'Notas.txt',{type:'text/plain'}));
  for(const [name,color] of [['Bienvenida.png','#456347'],['Avisos.png','#c4a76c']]){const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d')!;ctx.fillStyle=color;ctx.fillRect(0,0,640,360);ctx.fillStyle='white';ctx.font='32px sans-serif';ctx.fillText(name,30,180);const blob=await new Promise<Blob>(resolve=>c.toBlob(b=>resolve(b!)));transfer.items.add(new File([blob],name,{type:'image/png'}));}
  (element as HTMLInputElement).files=transfer.files;element.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await expect(page.locator('.managed-media')).toHaveCount(2);await expect(page.getByRole('alert')).toContainText('Notas.txt');await page.getByRole('button',{name:'Cerrar aviso',exact:true}).click();
 await page.getByRole('button',{name:'Renombrar Avisos.png'}).click();await page.getByLabel('Nombre del archivo',{exact:true}).fill('Anuncio de domingo');await page.getByRole('button',{name:'Guardar nombre',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByLabel('Buscar archivos',{exact:true}).fill('domingo');await expect(page.locator('.managed-media')).toHaveCount(1);await page.getByRole('button',{name:'Añadir Anuncio de domingo',exact:true}).click();
 await page.getByRole('button',{name:'Multimedia',exact:true}).click();await page.getByRole('button',{name:'Eliminar Anuncio de domingo',exact:true}).click();await page.getByRole('button',{name:'Eliminar archivo',exact:true}).click();await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Culto');await page.getByRole('button',{name:'Cancelar',exact:true}).click();
 await page.getByLabel('Tipo de archivo').selectOption('video');await expect(page.getByText('No encontramos ese archivo',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Mostrar todos',exact:true}).click();
 await page.getByLabel('Ordenar archivos').selectOption('name');await expect(page.locator('.managed-media').first()).toContainText('Anuncio');
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'artifacts/lumen-biblioteca-profesional.png',fullPage:true});
 for(const width of [768,390]){await page.setViewportSize({width,height:900});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'artifacts/lumen-biblioteca-movil.png',fullPage:true});
 await page.getByRole('button',{name:'Eliminar Bienvenida.png',exact:true}).click();await page.getByRole('button',{name:'Eliminar archivo',exact:true}).click();await expect(page.locator('.managed-media')).toHaveCount(1);await page.reload();await page.getByRole('button',{name:'Multimedia',exact:true}).click();await expect(page.locator('.managed-media')).toHaveCount(1);
 await page.setViewportSize({width:1440,height:1000});await page.getByRole('button',{name:'Mi culto',exact:true}).click();await expect(page.getByRole('region',{name:'Preparación del culto'})).toBeVisible();await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'artifacts/lumen-panel-profesional.png',fullPage:true});
});
