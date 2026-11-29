import { beforeEach, describe, expect, it } from 'vitest';
import { db, exportBackup, importBackup, initialize, preflight } from '../src/core/db';

beforeEach(async () => { await db.delete(); await db.open(); await initialize(); });
describe('local persistence and backups', () => {
  it('initializes once without overwriting existing content', async () => { await db.services.update('sunday-service', { title: 'Mi culto personalizado' }); await initialize(); expect((await db.services.get('sunday-service'))?.title).toBe('Mi culto personalizado'); expect(await db.songs.count()).toBe(3); });
  it('round trips a backup as copies and leaves existing records untouched', async () => { const data = await exportBackup(); await db.services.update('sunday-service', { title: 'Mi versión actual' }); await importBackup(data); expect(await db.songs.count()).toBe(6); expect(await db.services.count()).toBe(2); expect((await db.services.get('sunday-service'))?.title).toBe('Mi versión actual'); });
  it('rejects malformed backups atomically', async () => { await expect(importBackup('{"format":"other"}')).rejects.toThrow(); expect(await db.services.count()).toBe(1); });
  it('preflight catches missing media before presentation', async () => { const service = (await db.services.get('sunday-service'))!; service.items[0].cues[0].mediaId = 'missing'; const errors = await preflight(service); expect(errors).toContain('Falta un archivo multimedia.'); });
  it('preflight rejects empty services', async () => { const service = (await db.services.get('sunday-service'))!; expect(await preflight({ ...service, items: [] })).toContain('El culto no tiene contenido.'); });
});
