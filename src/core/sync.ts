import { z } from 'zod';
import { hashBlob } from './db';
import type { LumenDb } from './db';
import { presentationSchema, serviceSchema, songSchema, themeSchema } from './model';

/**
 * Two-way synchronisation between a local workspace (IndexedDB) and the account's cloud copy.
 * - The cloud keeps one row per record (soft-deleted rows propagate deletions to other computers).
 * - A local fingerprint per record tells whether it changed since the last successful sync.
 * - Conflicts: a local change that has not been sent yet wins; otherwise the newest cloud row wins.
 */
export const COLLECTIONS = ['songs', 'services', 'themes', 'presentations', 'media'] as const;
export type Collection = typeof COLLECTIONS[number];
export type RemoteRow = { collection: Collection; record_id: string; data: unknown; deleted: boolean; updated_at: string };
export type OutgoingRow = Omit<RemoteRow, 'updated_at'>;
export interface RemoteStore {
  /** Rows changed after `since` (ISO date), oldest first. `null` = everything. */
  pull(since: string | null): Promise<RemoteRow[]>;
  push(rows: OutgoingRow[]): Promise<RemoteRow[]>;
  uploadBlob(hash: string, blob: Blob): Promise<void>;
  downloadBlob(hash: string, mime: string): Promise<Blob>;
}
export type SyncReport = { pushed: number; pulled: number; deleted: number; localOnly: string[]; skipped: number; failed: number };

const CURSOR = '__cursor';
/** Re-read a small window to tolerate rows committed with a slightly older server time. */
const OVERLAP_MS = 2 * 60 * 1000;
const mediaSchema = z.object({ id: z.string().min(1).max(120), name: z.string().max(300), type: z.enum(['image', 'video']), mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']), hash: z.string().regex(/^[a-f0-9]{64}$/), size: z.number().int().nonnegative(), createdAt: z.number(), presentationSlide: z.boolean().optional() });
const schemas: Record<Collection, z.ZodTypeAny> = { songs: songSchema, services: serviceSchema, themes: themeSchema, presentations: presentationSchema, media: mediaSchema };

const table = (db: LumenDb, collection: Collection) => db[collection] as unknown as { toArray(): Promise<Record<string, unknown>[]>; get(id: string): Promise<Record<string, unknown> | undefined>; put(value: unknown): Promise<unknown>; delete(id: string): Promise<void> };
const keyOf = (collection: Collection, id: string) => `${collection}:${id}`;

/** Cloud copy of a record: media rows carry metadata only; the file goes to storage by its SHA-256. */
export function serializable(collection: Collection, record: Record<string, unknown>) {
  if (collection !== 'media') return record;
  const { blob: _blob, ...metadata } = record; void _blob; return metadata;
}
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).filter(k => (value as Record<string, unknown>)[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}
export async function fingerprint(collection: Collection, record: Record<string, unknown>) {
  const bytes = new TextEncoder().encode(stableStringify(serializable(collection, record)));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function syncOnce(db: LumenDb, remote: RemoteStore, { maxBlobBytes = 50 * 1024 * 1024 } = {}): Promise<SyncReport> {
  const report: SyncReport = { pushed: 0, pulled: 0, deleted: 0, localOnly: [], skipped: 0, failed: 0 };
  // 1. Receive what other computers changed.
  const cursor = (await db.sync.get(CURSOR))?.hash ?? null;
  const rows = await remote.pull(cursor ? new Date(Date.parse(cursor) - OVERLAP_MS).toISOString() : null);
  rows.sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
  let nextCursor = cursor; let blocked = false;
  for (const row of rows) {
    if (!COLLECTIONS.includes(row.collection)) continue;
    const ok = await applyRemote(db, remote, row, report);
    if (!ok) blocked = true;
    if (!blocked && (!nextCursor || Date.parse(row.updated_at) > Date.parse(nextCursor))) nextCursor = row.updated_at;
  }
  if (nextCursor && nextCursor !== cursor) await db.sync.put({ key: CURSOR, hash: nextCursor });

  // 2. Send local changes (new, edited and deleted records).
  const meta = new Map((await db.sync.toArray()).filter(m => !m.key.startsWith('__')).map(m => [m.key, m.hash]));
  const outgoing: { row: OutgoingRow; hash: string | null }[] = [];
  const present = new Set<string>();
  for (const collection of COLLECTIONS) {
    for (const record of await table(db, collection).toArray()) {
      const id = String(record.id); const key = keyOf(collection, id); present.add(key);
      const hash = await fingerprint(collection, record);
      if (meta.get(key) === hash) continue;
      if (collection === 'media') {
        const blob = record.blob as Blob;
        if (blob.size > maxBlobBytes) { report.localOnly.push(String(record.name)); continue; }
        try { await remote.uploadBlob(String(record.hash), blob); } catch { report.failed++; continue; }
      }
      outgoing.push({ row: { collection, record_id: id, data: serializable(collection, record), deleted: false }, hash });
    }
  }
  for (const key of meta.keys()) {
    if (present.has(key)) continue;
    const [collection, ...rest] = key.split(':');
    if (!COLLECTIONS.includes(collection as Collection)) continue;
    outgoing.push({ row: { collection: collection as Collection, record_id: rest.join(':'), data: null, deleted: true }, hash: null });
  }
  for (let i = 0; i < outgoing.length; i += 50) {
    const batch = outgoing.slice(i, i + 50);
    await remote.push(batch.map(entry => entry.row));
    await db.sync.bulkPut(batch.filter(e => e.hash).map(e => ({ key: keyOf(e.row.collection, e.row.record_id), hash: e.hash! })));
    await db.sync.bulkDelete(batch.filter(e => !e.hash).map(e => keyOf(e.row.collection, e.row.record_id)));
    report.pushed += batch.length;
  }
  return report;
}

async function applyRemote(db: LumenDb, remote: RemoteStore, row: RemoteRow, report: SyncReport) {
  const key = keyOf(row.collection, row.record_id);
  const meta = await db.sync.get(key);
  const store = table(db, row.collection);
  const local = await store.get(row.record_id);
  const localHash = local ? await fingerprint(row.collection, local) : null;
  // A local edit that was not sent yet wins; it is uploaded right after.
  const localPending = !!local && (!meta || meta.hash !== localHash);
  if (row.deleted) {
    if (localPending && meta) return true;
    if (local && !localPending) { await store.delete(row.record_id); report.deleted++; }
    if (meta) await db.sync.delete(key);
    return true;
  }
  const parsed = schemas[row.collection].safeParse(row.data);
  if (!parsed.success || String((parsed.data as { id: unknown }).id) !== row.record_id) { report.skipped++; return true; }
  const data = parsed.data as Record<string, unknown>;
  const remoteHash = await fingerprint(row.collection, data);
  if (local && localHash === remoteHash) { await db.sync.put({ key, hash: remoteHash }); return true; }
  if (localPending) return true;
  // Deleted here but not sent yet: keep it deleted unless another computer edited it afterwards.
  if (!local && meta && meta.hash === remoteHash) return true;
  let record = data;
  if (row.collection === 'media') {
    try {
      const blob = await remote.downloadBlob(String(data.hash), String(data.mime));
      if (blob.size !== data.size || await hashBlob(blob) !== data.hash) throw new Error('integrity');
      record = { ...data, blob };
    } catch { report.failed++; return false; }
  }
  await store.put(record);
  await db.sync.put({ key, hash: remoteHash });
  report.pulled++;
  return true;
}

/** Keeps a workspace synchronised: on start, on local changes (debounced), periodically and when back online. */
export function startSync(db: LumenDb, remote: RemoteStore, options: { maxBlobBytes: number; onStatus: (status: SyncStatus) => void; intervalMs?: number }) {
  let running: Promise<void> | null = null; let again = false; let stopped = false; let timer: ReturnType<typeof setTimeout> | undefined;
  const run = (): Promise<void> => {
    if (stopped) return Promise.resolve();
    if (running) { again = true; return running; }
    running = once(); return running;
  };
  const once = async () => {
    options.onStatus({ state: 'syncing' });
    try {
      const report = await syncOnce(db, remote, options);
      options.onStatus({ state: report.failed ? 'error' : 'ok', at: Date.now(), report, message: report.failed ? 'Algunos archivos no se pudieron sincronizar; se reintentará.' : undefined });
    } catch (error) {
      options.onStatus({ state: navigator.onLine === false ? 'offline' : 'error', at: Date.now(), message: navigator.onLine === false ? 'Sin conexión: los cambios se guardan en este equipo y se enviarán al volver la red.' : cloudMessage(error) });
    } finally {
      running = null;
      if (again && !stopped) { again = false; void run(); }
    }
  };
  const schedule = (delay = 1500) => { clearTimeout(timer); timer = setTimeout(() => void run(), delay); };
  const handlers = COLLECTIONS.map(name => {
    const hook = () => { schedule(); };
    db[name].hook('creating', hook); db[name].hook('updating', hook); db[name].hook('deleting', hook);
    return () => { db[name].hook('creating').unsubscribe(hook); db[name].hook('updating').unsubscribe(hook); db[name].hook('deleting').unsubscribe(hook); };
  });
  const interval = setInterval(() => void run(), options.intervalMs ?? 20000);
  const online = () => void run();
  const visible = () => { if (document.visibilityState === 'visible') void run(); };
  window.addEventListener('online', online); document.addEventListener('visibilitychange', visible);
  void run();
  return { syncNow: run, stop: () => { stopped = true; clearTimeout(timer); clearInterval(interval); handlers.forEach(off => off()); window.removeEventListener('online', online); document.removeEventListener('visibilitychange', visible); } };
}
export type SyncStatus = { state: 'syncing' | 'ok' | 'error' | 'offline'; at?: number; report?: SyncReport; message?: string };

export function cloudMessage(error: unknown) {
  const text = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error ?? '');
  if (/relation .*does not exist|lumen_records/i.test(text)) return 'La base de datos de la cuenta no está preparada. Ejecuta docs/supabase.sql en Supabase.';
  if (/JWT|token|401|403|permission|row-level/i.test(text)) return 'La sesión no tiene permiso para guardar. Cierra sesión y vuelve a entrar.';
  if (/fetch|network|Failed to fetch/i.test(text)) return 'No se pudo conectar con la nube; se reintentará.';
  return 'No se pudo sincronizar; se reintentará.';
}
