import {beforeEach,expect,it} from 'vitest';
import {db,initialize,hashBlob} from '../src/core/db';
import {removeUnusedMedia,renameMedia} from '../src/core/mediaLibrary';
beforeEach(async()=>{await db.delete();await db.open();await initialize();const blob=new Blob(['image']);await db.media.add({id:'photo',name:'Foto',type:'image',mime:'image/png',blob,hash:await hashBlob(blob),size:blob.size,createdAt:1});});
it('renames metadata without changing original bytes and deletes an unused asset',async()=>{const before=await db.media.get('photo');await renameMedia('photo','Bienvenida');expect((await db.media.get('photo'))?.hash).toBe(before?.hash);expect(await removeUnusedMedia('photo')).toBe('Bienvenida');expect(await db.media.count()).toBe(0);});
it('protects service, theme and saved-output references',async()=>{
 const service=(await db.services.get('sunday-service'))!;service.items[0].cues[0].mediaId='photo';await db.services.put(service);await expect(removeUnusedMedia('photo')).rejects.toThrow('Culto');
 delete service.items[0].cues[0].mediaId;await db.services.put(service);await db.themes.update('aurora',{backgroundMediaId:'photo'});await expect(removeUnusedMedia('photo')).rejects.toThrow('fondo');
 await db.themes.update('aurora',{backgroundMediaId:undefined});await db.state.put({id:'live-test',value:{cue:{mediaId:'photo'}}});await expect(removeUnusedMedia('photo')).rejects.toThrow('salida');expect(await db.media.count()).toBe(1);
});
