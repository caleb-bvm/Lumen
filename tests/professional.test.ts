import { beforeEach, describe, expect, it } from 'vitest';
import { db, initialize, exportBackup, importBackup } from '../src/core/db';
import { DESIGNS, designItem, schedule } from '../src/core/planning';
import { itemSchema, serviceSchema, themeSchema, THEMES } from '../src/core/model';
import type { Service } from '../src/core/model';

const items = DESIGNS.slice(0, 2).map(d => designItem(d, d.title, d.body, d.overline, 'Iglesia de prueba'));
const service: Service = { id: 'test', title: 'Culto', date: '2026-09-13', items, themeId: 'aurora', updatedAt: 1, startTime: '23:55' };
describe('professional composition and planning', () => {
  it('provides six valid editable designs with unique cue identifiers', () => {
    const designs = DESIGNS.map(d => designItem(d, d.title, d.body, d.overline, 'Mi iglesia'));
    expect(designs).toHaveLength(6); expect(designs.every(i => itemSchema.safeParse(i).success)).toBe(true);
    expect(new Set(designs.map(i => i.cues[0].id)).size).toBe(6);
    expect(designs[2].cues[0].layout).toBe('lower-third');
  });
  it('preserves authored text and names without interpreting HTML', () => {
    const item = designItem(DESIGNS[0], '  <mi título>  ', 'Texto & contenido', 'ENCABEZADO', 'Iglesia');
    expect(item.cues[0].text).toBe('<mi título>\nTexto & contenido'); expect(item.cues[0].subtitle).toBe('Iglesia');
  });
  it('calculates midnight rollover and duration without inventing timings', () => {
    const plan = schedule({ ...service, items: items.map(i => ({ ...i, durationMinutes: 10 })) });
    expect(plan.rows.map(r => r.time)).toEqual(['23:55', '00:05 (+1 día)']); expect(plan.total).toBe(20); expect(plan.incomplete).toBe(false);
    const incomplete = schedule(service); expect(incomplete.rows[1].time).toBe('—'); expect(incomplete.incomplete).toBe(true);
    expect(schedule({ ...service, startTime: undefined }).rows.every(r => r.time === '—')).toBe(true);
  });
  it('validates timing and typography limits while accepting older data', () => {
    expect(serviceSchema.safeParse({ ...service, startTime: '25:90' }).success).toBe(false);
    expect(itemSchema.safeParse({ ...items[0], durationMinutes: 0 }).success).toBe(false);
    expect(itemSchema.safeParse({ ...items[0], durationMinutes: 1.5 }).success).toBe(false);
    expect(themeSchema.safeParse({ ...THEMES[0], safeMargin: 40 }).success).toBe(false);
    expect(themeSchema.safeParse(THEMES[0]).success).toBe(true);
  });
});
describe('professional settings backups', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await initialize(); });
  it('retains layouts, private notes, timings and typography in independent backup copies', async () => {
    const original = (await db.services.get('sunday-service'))!;
    await db.services.put({ ...original, startTime: '10:00', items: [{ ...items[0], durationMinutes: 15, presenter: 'Equipo', notes: 'Nota privada' }] });
    await db.themes.update('aurora', { weight: '700', safeMargin: 15, textPanel: 'soft' });
    await importBackup(await exportBackup());
    const copy = (await db.services.toArray()).find(s => s.id !== original.id)!;
    expect(copy.startTime).toBe('10:00'); expect(copy.items[0].notes).toBe('Nota privada'); expect(copy.items[0].cues[0].layout).toBe('cover');
    expect((await db.themes.get(copy.themeId))?.weight).toBe('700');
    expect(JSON.stringify(copy.items[0].cues)).not.toContain('Nota privada');
  });
});
