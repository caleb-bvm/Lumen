import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, initialize } from '../src/core/db';
import { bibleItem, textItem } from '../src/core/model';
import { saveBibleReading } from '../src/core/bibleReading';

const reading = (verse = 1) => bibleItem([{ book: 'PSA', chapter: 23, verse, text: `Texto del versículo ${verse}` }], 'Salmos');
const save = (verse = 1, signal = new AbortController().signal) => saveBibleReading('sunday-service', 'current-reading', reading(verse), signal);
beforeEach(async () => { await db.delete(); await db.open(); await initialize(); });
afterEach(() => vi.restoreAllMocks());

describe('direct Bible reading storage', () => {
  it('adds a single reading and replaces it on every subsequent click', async () => {
    const before = (await db.services.get('sunday-service'))!;
    await save(1); await save(2); await save(3);
    const after = (await db.services.get('sunday-service'))!;
    expect(after.items).toHaveLength(before.items.length + 1);
    expect(after.items.slice(0, -1)).toEqual(before.items);
    expect(after.items.at(-1)).toMatchObject({ id: 'current-reading', title: 'Salmos 23:3' });
    expect(after.items.at(-1)?.cues[0].subtitle).toBe('Salmos 23:3 · Reina-Valera 1909');
  });
  it('reads the latest service and retains notes, planning and unrelated edits', async () => {
    await save();
    const service = (await db.services.get('sunday-service'))!;
    service.items.at(-1)!.notes = 'Nota privada';
    service.items.at(-1)!.presenter = 'Equipo';
    service.items.push(textItem('Anuncio nuevo', 'Mensaje de la comunidad'));
    await db.services.put({ ...service, title: 'Culto actualizado', themeId: 'aurora' });
    await save(2);
    const after = (await db.services.get('sunday-service'))!;
    expect(after.title).toBe('Culto actualizado');
    expect(after.items.find(item => item.id === 'current-reading')).toMatchObject({ notes: 'Nota privada', presenter: 'Equipo', title: 'Salmos 23:2' });
    expect(after.items.at(-1)?.title).toBe('Anuncio nuevo');
  });
  it('does not save a cancelled request, and the latest click wins', async () => {
    const controller = new AbortController(); controller.abort();
    await expect(save(1, controller.signal)).rejects.toThrow();
    await Promise.all([save(2), save(3)]);
    const service = (await db.services.get('sunday-service'))!;
    expect(service.items.filter(item => item.id === 'current-reading')).toHaveLength(1);
    expect(service.items.at(-1)?.title).toBe('Salmos 23:3');
  });
  it('rolls back the entire transaction if cancelled during persistence', async () => {
    await save();
    const before = await db.services.get('sunday-service');
    const controller = new AbortController();
    const original = db.services.put.bind(db.services);
    vi.spyOn(db.services, 'put').mockImplementationOnce(async value => {
      const result = await original(value); controller.abort(); return result;
    });
    await expect(save(2, controller.signal)).rejects.toThrow();
    expect(await db.services.get('sunday-service')).toEqual(before);
  });
  it('never replaces another kind of moment or recreates a deleted service', async () => {
    const before = (await db.services.get('sunday-service'))!;
    await expect(saveBibleReading(before.id, before.items.find(item => item.type !== 'bible')!.id, reading(), new AbortController().signal)).rejects.toThrow('No se puede reemplazar');
    await expect(saveBibleReading(before.id, 'current-reading', textItem('No', 'No'), new AbortController().signal)).rejects.toThrow('pasaje bíblico');
    expect(await db.services.get(before.id)).toEqual(before);
    await db.services.delete(before.id);
    await expect(save()).rejects.toThrow('ya no está disponible');
    expect(await db.services.count()).toBe(0);
  });
  it('does not exceed the service backup limit', async () => {
    const service = (await db.services.get('sunday-service'))!;
    await db.services.put({ ...service, items: Array.from({ length: 500 }, (_, index) => ({ ...textItem('Momento', 'Texto'), id: `moment-${index}` })) });
    await expect(save()).rejects.toThrow();
    expect((await db.services.get(service.id))?.items).toHaveLength(500);
  });
});
