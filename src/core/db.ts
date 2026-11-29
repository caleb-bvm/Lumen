import { CUSTOM_BIBLE_PREFIX, customBibleSchema, validateCustomBible } from './customBibles';
import { createSHA256 } from 'hash-wasm';
import { mediaLimit, prepareStorage, storageError, storageSize } from './storage';
import { localBibleSchema, RVR1960_KEY, validateRvr1960 } from './localBible';
import Dexie, { type EntityTable } from 'dexie';
import { z } from 'zod';
import { THEMES, songItem, textItem, uid, songSchema, themeSchema, serviceSchema, nextSundayDate, presentationSchema } from './model';
import type { Song, Theme, Service, MediaAsset, Snapshot, PresentationDeck } from './model';

export type LumenDb = Dexie & {
  songs: EntityTable<Song, 'id'>; themes: EntityTable<Theme, 'id'>; services: EntityTable<Service, 'id'>;
  media: EntityTable<MediaAsset, 'id'>; state: EntityTable<{ id: string; value: unknown }, 'id'>;
  presentations: EntityTable<PresentationDeck, 'id'>;
  sync: EntityTable<{ key: string; hash: string }, 'key'>;
};
/** Database used by Lumen 0.5 and earlier. It is never deleted or modified by account mode. */
export const LEGACY_DB = 'lumen-church-v1';
export const WORKSPACE_DB_PATTERN = /^lumen-(church-v1|account-[a-f0-9-]{36}|guest-[a-f0-9-]{36})$/;
export function createDb(name: string): LumenDb {
  const instance = new Dexie(name) as LumenDb;
  instance.version(1).stores({ songs: 'id,title,updatedAt', themes: 'id', services: 'id,updatedAt', media: 'id,hash', state: 'id' });
  instance.version(2).stores({ presentations: 'id,sourceHash,createdAt' });
  instance.version(3).stores({ sync: 'key' });
  return instance;
}
// Live binding: every module reads the workspace chosen at startup (account, guest or legacy).
let db = createDb(LEGACY_DB);
let workspaceName = LEGACY_DB;
export { db, workspaceName };
export function openWorkspace(name: string) {
  if (!WORKSPACE_DB_PATTERN.test(name)) throw new Error('Espacio de trabajo no válido.');
  if (name === workspaceName && db.isOpen()) return db;
  db.close(); db = createDb(name); workspaceName = name; return db;
}

export async function initialize({ samples = true }: { samples?: boolean } = {}) {
  await db.transaction('rw', db.songs, db.themes, db.services, db.state, async () => {
    for (const theme of THEMES) if (!await db.themes.get(theme.id)) await db.themes.add(theme);
    if (await db.state.get('initialized')) return;
    // Accounts start empty: no sample songs or services from anyone else.
    if (!samples) { await db.state.put({ id: 'initialized', value: true }); return; }
    const make = (id: string, title: string, sections: [string, string][], arrangement: number[]): Song => ({
      id, title, artist: 'Lumen · canción de muestra', source: 'Texto original de demostración de Lumen', rights: 'original', updatedAt: Date.now(),
      sections: sections.map(([label, text], i) => ({ id: `${id}-${i}`, label, text })), arrangement: arrangement.map(i => `${id}-${i}`),
    });
    const songs = [
      make('luz-en-el-camino', 'Luz en el camino', [
        ['Verso 1', 'En el silencio de este lugar\ntu luz nos vuelve a encontrar.\nAbrimos juntos el corazón,\ntraemos a ti nuestra canción.'],
        ['Coro', 'Eres la luz en el camino,\nla esperanza al despertar.\nNuestra voz se une contigo,\nhoy venimos a adorar.'],
        ['Verso 2', 'Cada mañana trae tu favor,\ncada paso refleja tu amor.\nEn nuestra mesa hay un lugar,\npara el que busca volver a empezar.'],
        ['Puente', 'Una familia, una oración,\nmuchas historias, una canción.'],
      ], [0, 1, 2, 1, 3, 1]),
      make('una-mesa', 'Una mesa para todos', [
        ['Verso 1', 'Traemos historias de cada rincón,\ncompartimos el pan y la oración.'],
        ['Coro', 'Hay una mesa para todos,\nhay un lugar para empezar.\nCon manos abiertas caminamos,\naprendiendo juntos a amar.'],
        ['Puente', 'Que nuestra fe se vuelva abrazo,\nque nuestro canto sea paz.'],
      ], [0, 1, 2, 1]),
      make('aqui-estamos', 'Aquí estamos', [
        ['Verso 1', 'Dejamos el ruido al entrar,\nqueremos tu voz escuchar.'],
        ['Coro', 'Aquí estamos, con el alma abierta,\naquí estamos, para compartir.\nCada vida es una puerta,\ncada encuentro un nuevo sí.'],
      ], [0, 1, 1]),
    ];
    await db.songs.bulkPut(songs); await db.themes.bulkPut(THEMES);
    const welcome = textItem('Bienvenida', 'Un nuevo día.\nUna misma esperanza.');
    welcome.cues[0].subtitle = 'BIENVENIDOS A CASA';
    const service: Service = { id: 'sunday-service', title: 'Culto de domingo', date: nextSundayDate(), themeId: 'aurora', updatedAt: Date.now(), items: [welcome, songItem(songs[0]), songItem(songs[1]), textItem('Tiempo de oración', 'Juntos en oración.'), songItem(songs[2]), textItem('Despedida', 'Lleva la luz contigo.\nNos vemos pronto.')] };
    await db.services.add(service); await db.state.put({ id: 'initialized', value: true });
  });
}

export const sessionId = () => {
  let value = localStorage.getItem('lumen-session'); if (!value) { value = uid(); localStorage.setItem('lumen-session', value); } return value;
};
export const getSnapshot = async (session: string) => (await db.state.get(`live-${session}`))?.value as Snapshot | undefined;
export async function hashBlob(blob: Blob, progress?: (fraction: number) => void) {
  const hash = await createSHA256();
  const chunkSize = 4 * 1024 * 1024;
  for (let offset = 0; offset < blob.size; offset += chunkSize) {
    hash.update(new Uint8Array(await blob.slice(offset, offset + chunkSize).arrayBuffer()));
    progress?.(Math.min(1, (offset + chunkSize) / blob.size));
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return hash.digest('hex');
}

export async function addMedia(file: File, progress?: (fraction: number) => void) {
  const mime = file.type;
  if (!['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(mime)) throw new Error('Usa imágenes JPG, PNG o WebP, o videos MP4/WebM.');
  if (!file.size) throw new Error('El archivo está vacío.');
  if (file.size > mediaLimit(mime)) throw new Error(`Este archivo supera el límite de ${storageSize(mediaLimit(mime))}.`);
  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      const media = mime.startsWith('image/') ? new Image() : document.createElement('video');
      const timeout = window.setTimeout(() => reject(new Error('No se pudo leer el archivo. Prueba un formato compatible.')), 60000);
      const finish = (error = false) => { clearTimeout(timeout); error ? reject(new Error('Este navegador no puede reproducir el archivo.')) : resolve(); };
      media.addEventListener(mime.startsWith('image/') ? 'load' : 'loadedmetadata', () => finish(), { once: true });
      media.addEventListener('error', () => finish(true), { once: true }); media.src = url;
    });
  } finally { URL.revokeObjectURL(url); }
  const hash = await hashBlob(file, progress); const existing = await db.media.where('hash').equals(hash).first(); if (existing) return existing;
  const asset: MediaAsset = { id: uid(), name: file.name, type: mime.startsWith('image/') ? 'image' : 'video', mime, blob: file, hash, size: file.size, createdAt: Date.now() };
  await prepareStorage(file.size);
  try { await db.media.add(asset); } catch (error) { throw new Error(storageError(error)); }
  return asset;
}

export async function preflight(service: Service) {
  const errors: string[] = [];
  if (!service.items.length) errors.push('El culto no tiene contenido.');
  const theme = await db.themes.get(service.themeId);
  if (!theme) errors.push('Falta el tema de proyección.');
  const references = service.items.flatMap(i => i.cues.flatMap(c => c.mediaId ? [c.mediaId] : []));
  if (theme?.backgroundMediaId) references.push(theme.backgroundMediaId);
  for (const id of new Set(references)) {
    const media = await db.media.get(id);
    if (!media) errors.push('Falta un archivo multimedia.');
    else if (await hashBlob(media.blob) !== media.hash) errors.push(`El archivo ${media.name} no pasó la verificación.`);
  }
  return errors;
}

const mediaExportSchema = z.object({ id: z.string(), name: z.string().max(300), type: z.enum(['image', 'video']), mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']), data: z.string(), hash: z.string(), size: z.number().nonnegative(), createdAt: z.number(), presentationSlide: z.boolean().optional() });
export const backupSchema = z.object({ customBibles: z.array(z.object({id:z.string().regex(/^custom-bible-[a-f0-9]{64}$/),value:customBibleSchema})).max(100).optional().default([]), localBibles: z.array(localBibleSchema).max(1).optional().default([]), format: z.literal('lumen-backup'), version: z.literal(1), songs: z.array(songSchema).max(10000), themes: z.array(themeSchema).min(1), services: z.array(serviceSchema).max(1000), media: z.array(mediaExportSchema).max(1000), presentations: z.array(presentationSchema).max(1000).optional().default([]) });
export async function exportBackup() {
  const importedBible = await db.state.get(RVR1960_KEY);
  const localBibles = importedBible ? [await validateRvr1960(importedBible.value)] : [];
  const media = await db.media.toArray();
  if (media.reduce((total, asset) => total + asset.size, 0) > 180 * 1024 * 1024) throw new Error('La biblioteca es demasiado grande para una copia JSON (máximo 180 MB de medios). Tus archivos siguen guardados en Lumen; conserva también los originales en una carpeta del equipo.');
  const encoded = await Promise.all(media.map(async ({ blob, ...metadata }) => ({ ...metadata, data: await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve((reader.result as string).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(blob); }) })));
  return JSON.stringify({ customBibles: await db.state.where('id').startsWith(CUSTOM_BIBLE_PREFIX).toArray(), localBibles, format: 'lumen-backup', version: 1, songs: await db.songs.toArray(), themes: await db.themes.toArray(), services: await db.services.toArray(), media: encoded, presentations: await db.presentations.toArray() });
}
export async function importBackup(text: string, externalMedia?: Blob[]) {
  const data = backupSchema.parse(JSON.parse(text));
  const localBibles = await Promise.all(data.localBibles.map(validateRvr1960));
  const customBibles = data.customBibles.map(row => ({id:row.id,value:validateCustomBible(row.value)}));
  const media: MediaAsset[] = [];
  for (const [index, { data: encoded, ...asset }] of data.media.entries()) {
    const blob = externalMedia ? externalMedia[index] : new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], { type: asset.mime });
    if (!blob) throw new Error('Falta un archivo del respaldo.');
    if (blob.size !== asset.size || blob.size > mediaLimit(asset.mime) || await hashBlob(blob) !== asset.hash) throw new Error(`El archivo ${asset.name} no es íntegro.`);
    media.push({ ...asset, blob });
  }
  const mediaIds = new Set([...media.map(m => m.id), ...await db.media.toCollection().primaryKeys()]);
  const themeIds = new Set([...data.themes.map(t => t.id), ...await db.themes.toCollection().primaryKeys()]);
  if (data.themes.some(t => t.backgroundMediaId && !mediaIds.has(t.backgroundMediaId))) throw new Error('Falta un fondo personalizado en la copia.');
  if (data.presentations.some(deck => deck.slides.some(slide => !mediaIds.has(slide.mediaId)))) throw new Error('Faltan diapositivas de una presentación en la copia.');
  if (data.services.some(s => !themeIds.has(s.themeId) || s.items.some(i => i.cues.some(c => c.mediaId && !mediaIds.has(c.mediaId))))) throw new Error('La copia contiene referencias a temas o archivos ausentes.');
  // Import as independent copies so existing work and the running presentation cannot be overwritten.
  const mapping = new Map<string, string>();
  [...data.songs, ...data.themes, ...data.services, ...media, ...data.presentations].forEach(x => mapping.set(x.id, uid()));
  await db.transaction('rw', [db.songs, db.themes, db.services, db.media, db.presentations, db.state], async () => {
    if (localBibles.length && !await db.state.get(RVR1960_KEY)) await db.state.add({ id: RVR1960_KEY, value: localBibles[0] });
    for (const row of customBibles) if (!await db.state.get(row.id)) await db.state.add(row);
    await db.songs.bulkAdd(data.songs.map(s => ({ ...s, id: mapping.get(s.id)! })));
    await db.themes.bulkAdd(data.themes.map(t => ({ ...t, id: mapping.get(t.id)!, backgroundMediaId: t.backgroundMediaId ? mapping.get(t.backgroundMediaId) ?? t.backgroundMediaId : undefined })));
    await db.media.bulkAdd(media.map(m => ({ ...m, id: mapping.get(m.id)! })));
    await db.presentations.bulkAdd(data.presentations.map(deck => ({ ...deck, id: mapping.get(deck.id)!, slides: deck.slides.map(slide => ({ ...slide, mediaId: mapping.get(slide.mediaId) ?? slide.mediaId })) })));
    await db.services.bulkAdd(data.services.map(s => ({ ...s, id: mapping.get(s.id)!, title: `${s.title} · importado`, themeId: mapping.get(s.themeId) ?? s.themeId, items: s.items.map(i => ({ ...i, id: uid(), songId: i.songId ? mapping.get(i.songId) : undefined, cues: i.cues.map(c => ({ ...c, id: uid(), mediaId: c.mediaId ? mapping.get(c.mediaId) ?? c.mediaId : undefined })) })) })));
  });
}
