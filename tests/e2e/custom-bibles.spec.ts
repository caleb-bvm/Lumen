import {test,expect} from '@playwright/test';
test('new edition imports, searches, projects and survives offline reload',async({page,context})=>{
 await page.goto('/');const popup=page.waitForEvent('popup');await page.getByRole('button',{name:'Abrir proyección',exact:true}).click();const output=await popup;
 await page.getByRole('button',{name:'Biblia',exact:true}).click();
 const data={version:'Biblia de ensayo',source:'Ensayo local',license:'Texto original de prueba',books:[{id:'GEN',name:'Génesis',chapters:1}],verses:[{book:'GEN',chapter:1,verse:1,text:'Texto original para comprobar la nueva edición.'}]};
 await page.getByLabel('Archivo de nueva versión').setInputFiles({name:'ensayo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await expect(page.getByLabel('Versión bíblica')).toHaveValue(/^custom-bible-/);
 await page.getByLabel('Buscar en la Biblia').fill('Génesis 1:1');await page.locator('.bible-result').click();await page.getByRole('button',{name:'Proyectar pasaje',exact:true}).click();await expect(output.locator('.stage-text')).toContainText(data.verses[0].text);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await context.setOffline(true);await page.reload();await page.getByRole('button',{name:'Biblia',exact:true}).click();await expect(page.getByLabel('Versión bíblica')).toHaveValue(/^custom-bible-/);await page.getByLabel('Buscar en la Biblia').fill('Génesis 1:1');await expect(page.locator('.bible-result')).toContainText(data.verses[0].text);
});
