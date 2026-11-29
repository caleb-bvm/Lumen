import Dexie from 'dexie';
import { createDb, LEGACY_DB } from './db';
import type { LumenDb } from './db';
import { RVR1960_KEY } from './localBible';
import { CUSTOM_BIBLE_PREFIX } from './customBibles';

export const accountDbName = (userId: string) => {
  if (!/^[a-f0-9-]{36}$/i.test(userId)) throw new Error('Identificador de cuenta no válido.');
  return `lumen-account-${userId.toLowerCase()}`;
};

// ---------- Guest mode: a throw-away database removed when the person leaves ----------
const GUEST_KEY = 'lumen-guest-db';
const ALIVE_PREFIX = 'lumen-guest-alive:';
const STALE_MS = 30000;

/** Same tab (including reloads) keeps its guest space; a new tab or window starts empty. */
export function guestDbName(storage: Storage = sessionStorage) {
  let name = storage.getItem(GUEST_KEY);
  if (!name || !/^lumen-guest-[a-f0-9-]{36}$/.test(name)) { name = `lumen-guest-${crypto.randomUUID()}`; storage.setItem(GUEST_KEY, name); }
  return name;
}
export function startGuestHeartbeat(name: string, storage: Storage = localStorage) {
  const beat = () => { try { storage.setItem(ALIVE_PREFIX + name, String(Date.now())); } catch { /* storage full */ } };
  beat(); const timer = setInterval(beat, 5000);
  return () => clearInterval(timer);
}
/** Deletes guest spaces whose tab was closed (no heartbeat). Never touches accounts or the legacy library. */
export async function cleanupGuests(current: string | null, storage: Storage = localStorage, now = Date.now()) {
  const names = await listDatabases();
  const removed: string[] = [];
  for (const name of names) {
    if (!name.startsWith('lumen-guest-') || name === current) continue;
    const alive = Number(storage.getItem(ALIVE_PREFIX + name) ?? 0);
    if (now - alive < STALE_MS) continue;
    await Dexie.delete(name); storage.removeItem(ALIVE_PREFIX + name); removed.push(name);
  }
  return removed;
}
export async function endGuest(name: string, session: Storage = sessionStorage, local: Storage = localStorage) {
  await Dexie.delete(name);
  local.removeItem(ALIVE_PREFIX + name); session.removeItem(GUEST_KEY); session.removeItem('lumen-mode');
}
async function listDatabases() {
  try { return (await indexedDB.databases()).map(db => db.name ?? '').filter(Boolean); } catch { return []; }
}

// ---------- Library from Lumen 0.5 (before accounts) ----------
export type LegacySummary = { songs: number; services: number; media: number; presentations: number; themes: number };
/** Counts what exists in the old browser library, without creating it if it does not exist. */
export async function legacySummary(): Promise<LegacySummary | null> {
  const names = await listDatabases();
  if (names.length && !names.includes(LEGACY_DB)) return null;
  const legacy = createDb(LEGACY_DB);
  try {
    const summary = { songs: await legacy.songs.count(), services: await legacy.services.count(), media: await legacy.media.count(), presentations: await legacy.presentations.count(), themes: await legacy.themes.count() };
    return summary.songs + summary.services + summary.media + summary.presentations ? summary : null;
  } catch { return null; } finally { legacy.close(); }
}
/**
 * Copies the old library into an account. The original is only read, never modified or deleted.
 * Ids are kept, so copying twice does not duplicate anything.
 */
export async function copyLegacyInto(target: LumenDb, given?: LumenDb) {
  const source = given ?? createDb(LEGACY_DB);
  try {
    const [songs, services, themes, media, presentations, states] = await Promise.all([source.songs.toArray(), source.services.toArray(), source.themes.toArray(), source.media.toArray(), source.presentations.toArray(), source.state.toArray()]);
    const bibles = states.filter(row => row.id === RVR1960_KEY || row.id.startsWith(CUSTOM_BIBLE_PREFIX));
    await target.transaction('rw', [target.songs, target.services, target.themes, target.media, target.presentations, target.state], async () => {
      await target.themes.bulkPut(themes); await target.media.bulkPut(media); await target.presentations.bulkPut(presentations);
      await target.songs.bulkPut(songs); await target.services.bulkPut(services);
      for (const row of bibles) if (!await target.state.get(row.id)) await target.state.add(row);
    });
    return { songs: songs.length, services: services.length, media: media.length, presentations: presentations.length };
  } finally { if (!given) source.close(); }
}
export const legacyDecisionKey = (userId: string) => `lumen-legacy-offer-${userId}`;
