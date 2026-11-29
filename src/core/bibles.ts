import { CUSTOM_BIBLE_PREFIX, validateCustomBible } from './customBibles';
import { prepareStorage } from './storage';
import type { BibleData } from './model';
import { db } from './db';
import { RVR1960_KEY, validateRvr1960 } from './localBible';

export const BIBLES = [
  { id: 'rvr1960', storage: 'local', name: 'Reina-Valera 1960', short: 'RVR1960', notice: '66 libros · Importación personal en este navegador', source: '/bible/licencias.html#rvr1960-local', credit: 'Reina-Valera 1960 · Archivo personal importado' },
  { id: 'rv1909', storage: 'bundled', name: 'Reina-Valera 1909', short: 'RV1909', notice: '66 libros · Ortografía histórica · Dominio público', source: '/bible/licencias.html#rv1909', credit: 'Dominio público · eBible.org' },
  { id: 'vbl', storage: 'bundled', name: 'Versión Biblia Libre', short: 'VBL', notice: '66 libros · Español contemporáneo · CC BY-SA 4.0', source: '/bible/licencias.html#vbl', credit: '© 2018–2020 Jonathan Gallagher y Shelly Barrios de Avila · CC BY-SA 4.0 · eBible.org' },
  { id: 'sblm', storage: 'bundled', name: 'Santa Biblia libre para el mundo', short: 'SBLM · borrador', notice: 'Borrador en revisión · 81 libros, incluidos deuterocanónicos/apócrifos · Dominio público', source: '/bible/licencias.html#sblm', credit: 'David Williams y Michael Paul Johnson · Dominio público · eBible.org' },
];
const promises = new Map<string, Promise<BibleData>>();
export function loadBible(id = 'rv1909') {
  if (id.startsWith(CUSTOM_BIBLE_PREFIX)) return db.state.get(id).then(row => { if (!row) throw new Error('No se encuentra esta versión en el equipo.'); return validateCustomBible(row.value); });
  if (id === 'rvr1960') return db.state.get(RVR1960_KEY).then(row => {
    if (!row) throw new Error('Importa tu archivo rvr1960-lumen.json para usar esta versión.');
    return validateRvr1960(row.value);
  });
  if (!BIBLES.some(b => b.id === id)) return Promise.reject(new Error('Versión desconocida.'));
  if (!promises.has(id)) promises.set(id, fetch(`/bible/${id}.json`).then(r => {
    if (!r.ok) throw new Error('No se pudo abrir esta Biblia. Actualiza Lumen y prepara la copia sin conexión.');
    return r.json() as Promise<BibleData>;
  }).catch(e => { promises.delete(id); throw e; }));
  return promises.get(id)!;
}


export async function importRvr1960(file: File) {
  if (!file.size || file.size > 8 * 1024 * 1024) throw new Error('Selecciona el archivo JSON de Reina-Valera 1960, de hasta 8 MB.');
  let value: unknown;
  try { value = JSON.parse(await file.text()); }
  catch { throw new Error('El archivo no es un JSON válido. Selecciona rvr1960-lumen.json, no el PDF ni el ZIP.'); }
  const data = await validateRvr1960(value);
  await db.state.put({ id: RVR1960_KEY, value: data });
  return data;
}

export async function importCustomBible(file:File){
 if(!file.size||file.size>20*1024*1024)throw new Error('Selecciona una Biblia JSON de hasta 20 MB.');
 let raw:unknown;try{raw=JSON.parse(await file.text());}catch{throw new Error('Selecciona un archivo JSON de Biblia; no un PDF.');}
 const data=validateCustomBible(raw);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
 const id=CUSTOM_BIBLE_PREFIX+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 await prepareStorage(file.size);await db.state.put({id,value:data});return {id,data};
}
