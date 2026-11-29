import { beforeEach, expect, it, vi } from 'vitest';
import { db, initialize, hashBlob } from '../src/core/db';
import { exportFolderBackup, importFolderBackup } from '../src/core/folderBackup';
class Folder {
 files=new Map<string,Blob>(); children=new Map<string,Folder>();
 async getDirectoryHandle(name:string){const f=new Folder();this.children.set(name,f);return f;}
 async getFileHandle(name:string,opts?:{create:boolean}){if(!opts?.create&&!this.files.has(name))throw new Error('Missing file');return {getFile:async()=>new File([this.files.get(name)!],name),createWritable:async()=>{const chunks:Uint8Array[]=[];return new WritableStream<Uint8Array>({write:c=>{chunks.push(c);},close:()=>{this.files.set(name,new Blob(chunks));}});}};}
}
beforeEach(async()=>{await db.delete();await db.open();await initialize();vi.stubGlobal('navigator',{});});
it('streams a complete folder backup, restores independent copies, rejects damaged media atomically',async()=>{
 const blob=new Blob(['real-media']);await db.media.add({id:'sample',name:'Sample',type:'video',mime:'video/mp4',blob,size:blob.size,hash:await hashBlob(blob),createdAt:1});
 const root=new Folder();vi.stubGlobal('window',{showDirectoryPicker:async()=>root});await exportFolderBackup();
 const folder=[...root.children.values()][0];expect(folder.files.get('0.media')?.size).toBe(blob.size);expect(folder.files.has('lumen.json')).toBe(true);
 vi.stubGlobal('window',{showDirectoryPicker:async()=>folder});await importFolderBackup();expect(await db.media.count()).toBe(2);expect(await db.services.count()).toBe(2);
 folder.files.set('0.media',new Blob(['bad!-media']));await expect(importFolderBackup()).rejects.toThrow();expect(await db.services.count()).toBe(2);
});
