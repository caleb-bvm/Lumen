import { db } from './db';
export async function removeUnusedMedia(id:string){
 return db.transaction('rw',[db.media,db.services,db.themes,db.presentations,db.state],async()=>{
  const asset=await db.media.get(id);if(!asset)throw new Error('Este archivo ya no está en la biblioteca.');
  const services=await db.services.toArray();const used=services.filter(s=>s.items.some(i=>i.cues.some(c=>c.mediaId===id)));
  if(used.length)throw new Error(`Este archivo se usa en: ${used.map(s=>s.title).slice(0,3).join(', ')}. Retíralo de esos cultos antes de eliminarlo.`);
  if((await db.themes.toArray()).some(t=>t.backgroundMediaId===id))throw new Error('Este archivo es el fondo de un tema. Cambia ese fondo antes de eliminarlo.');
  if((await db.presentations.toArray()).some(p=>p.slides.some(s=>s.mediaId===id)))throw new Error('Este archivo pertenece a una presentación guardada.');
  const states=await db.state.where('id').startsWith('live-').toArray();
  if(states.some(row=>{const value=row.value as {cue?:{mediaId?:string};theme?:{backgroundMediaId?:string}}|undefined;return value?.cue?.mediaId===id||value?.theme?.backgroundMediaId===id;}))throw new Error('Este archivo está en una salida guardada. Proyecta otro contenido antes de eliminarlo.');
  await db.media.delete(id);return asset.name;
 });
}
export async function renameMedia(id:string,name:string){
 const value=name.trim();if(!value||value.length>200)throw new Error('Escribe un nombre de entre 1 y 200 caracteres.');
 if(!await db.media.update(id,{name:value}))throw new Error('No se encuentra el archivo.');
}
