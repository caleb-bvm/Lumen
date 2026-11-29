import { db, backupSchema, importBackup } from './db';
import { RVR1960_KEY, validateRvr1960 } from './localBible';
import { CUSTOM_BIBLE_PREFIX } from './customBibles';
import { prepareStorage } from './storage';
type Folder={getDirectoryHandle(name:string,options?:{create:boolean}):Promise<Folder>;getFileHandle(name:string,options?:{create:boolean}):Promise<{getFile():Promise<File>;createWritable():Promise<WritableStream<Uint8Array>>}>};
const picker=()=>{const fn=(window as unknown as {showDirectoryPicker?:()=>Promise<Folder>}).showDirectoryPicker;if(!fn)throw new Error('Abre Lumen en Chrome o Edge de escritorio para usar respaldos en carpeta.');return fn.call(window);};
async function write(folder:Folder,name:string,blob:Blob){const handle=await folder.getFileHandle(name,{create:true});await blob.stream().pipeTo(await handle.createWritable());}
export async function exportFolderBackup(){
 const parent=await picker();const folder=await parent.getDirectoryHandle(`Lumen-${Date.now()}-${crypto.randomUUID().slice(0,8)}`,{create:true});
 const snapshot=await db.transaction('r',[db.state,db.media,db.songs,db.themes,db.services,db.presentations],async()=>({states:await db.state.toArray(),media:await db.media.toArray(),songs:await db.songs.toArray(),themes:await db.themes.toArray(),services:await db.services.toArray(),presentations:await db.presentations.toArray()}));
 const bible=snapshot.states.find(r=>r.id===RVR1960_KEY);
 const localBibles=bible?[await validateRvr1960(bible.value)]:[];
 const media=[];
 for(const [i,{blob,...asset}] of snapshot.media.entries()){await write(folder,`${i}.media`,blob);media.push({...asset,data:''});}
 // Manifest is written last: an interrupted directory cannot look complete.
 await write(folder,'lumen.json',new Blob([JSON.stringify({format:'lumen-backup',version:1,folderBackup:true,localBibles,customBibles:snapshot.states.filter(r=>r.id.startsWith(CUSTOM_BIBLE_PREFIX)),songs:snapshot.songs,themes:snapshot.themes,services:snapshot.services,presentations:snapshot.presentations,media})],{type:'application/json'}));
}
export async function importFolderBackup(){
 const folder=await picker();const file=await(await folder.getFileHandle('lumen.json')).getFile();if(file.size>64*1024*1024)throw new Error('El índice del respaldo es demasiado grande.');
 const text=await file.text();const raw=JSON.parse(text);if(raw.folderBackup!==true)throw new Error('Selecciona la carpeta de respaldo creada por Lumen.');const data=backupSchema.parse(raw);
 const media:Blob[]=[];for(const [i,asset] of data.media.entries()){const file=await(await folder.getFileHandle(`${i}.media`)).getFile();if(file.size!==asset.size)throw new Error(`El archivo ${asset.name} está incompleto.`);media.push(file.slice(0,file.size,asset.mime));}
 await prepareStorage(media.reduce((n,b)=>n+b.size,0));await importBackup(text,media);
}
