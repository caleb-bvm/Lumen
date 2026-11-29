import { beforeEach, expect, it } from 'vitest';
import { db, initialize, exportBackup, importBackup } from '../src/core/db';
import { importCustomBible, loadBible } from '../src/core/bibles';
import { validateCustomBible } from '../src/core/customBibles';
const data={version:'Versión de prueba',source:'Prueba',license:'Texto original de prueba',books:[{id:'GEN',name:'Génesis',chapters:1}],verses:[{book:'GEN',chapter:1,verse:1,text:'Texto de prueba.'}]};
beforeEach(async()=>{await db.delete();await db.open();await initialize();});
it('imports, deduplicates and restores a new Bible without touching installed texts',async()=>{
 const file=new File([JSON.stringify(data)],'biblia.json');const imported=await importCustomBible(file);await importCustomBible(file);
 expect((await loadBible(imported.id)).verses[0].text).toBe('Texto de prueba.');expect(await db.state.where('id').startsWith('custom-bible-').count()).toBe(1);
 const backup=await exportBackup();await db.state.delete(imported.id);await importBackup(backup);expect((await loadBible(imported.id)).version).toBe(data.version);
});
it('rejects duplicate verses, missing chapters and malformed files before saving',async()=>{
 expect(()=>validateCustomBible({...data,verses:[...data.verses,...data.verses]})).toThrow();
 expect(()=>validateCustomBible({...data,books:[{...data.books[0],chapters:2}]})).toThrow();
 await expect(importCustomBible(new File(['broken'],'bad.json'))).rejects.toThrow();expect(await db.state.where('id').startsWith('custom-bible-').count()).toBe(0);
});
