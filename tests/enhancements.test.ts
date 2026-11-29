import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bibleItem, themeSchema, THEMES } from '../src/core/model';
import type { BibleData } from '../src/core/model';
import { db, initialize, preflight, exportBackup, importBackup } from '../src/core/db';

describe('installed translations', () => {
  for (const [id, books, verses] of [['vbl', 66, 31102], ['sblm', 81, 38058]] as const) {
    it(`${id} retains every book and unique reference from the source`, () => {
      const data = JSON.parse(readFileSync(`public/bible/${id}.json`, 'utf8')) as BibleData;
      expect(data.books).toHaveLength(books); expect(data.verses).toHaveLength(verses);
      expect(new Set(data.verses.map(v => `${v.book}.${v.chapter}.${v.verse}`)).size).toBe(verses);
      expect(data.books.every(b => data.verses.some(v => v.book === b.id))).toBe(true);
      const passage = data.verses.filter(v => v.book === 'JHN' && v.chapter === 3 && v.verse === 16);
      const item = bibleItem(passage, 'Juan', data.version);
      expect(item.cues[0].subtitle).toContain(data.version);
      expect(item.cues.map(c => c.text).join(' ').replace(/\s+/g, ' ')).toBe(passage[0].text.replace(/\s+/g, ' '));
    });
  }
  it('does not imply omitted verses are included in a disjoint selection', () => {
    const item = bibleItem([1, 3].map(verse => ({ book: 'PSA', chapter: 23, verse, text: 'Texto' })), 'Salmos', 'VBL');
    expect(item.title).toBe('Salmos 23:1, 23:3'); expect(() => bibleItem([], 'Salmos')).toThrow();
  });
});
describe('background compatibility and upgrade safety', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await initialize(); });
  it('upgrades twelve themes to twenty-four without overwriting personal changes or the selected service', async () => {
    expect(THEMES).toHaveLength(24); expect(THEMES.every(t => themeSchema.safeParse(t).success)).toBe(true);
    expect(new Set(THEMES.map(t => t.id)).size).toBe(24);
    await db.themes.bulkDelete(THEMES.slice(12).map(t => t.id));
    await db.themes.update('aurora', { name: 'Mi Aurora', motion: 'flow' });
    const service = await db.services.get('sunday-service');
    await initialize(); await initialize();
    expect(await db.themes.count()).toBe(24);
    expect((await db.themes.get('aurora'))?.name).toBe('Mi Aurora');
    expect(await db.services.get('sunday-service')).toEqual(service);
  });
  it('includes six formal and six new ambient designs that survive backups', async () => {
    expect(THEMES.filter(t => t.collection === 'formal')).toHaveLength(6);
    expect(THEMES.filter(t => t.collection === 'ambient')).toHaveLength(6);
    expect(THEMES.filter(t => t.collection === 'ambient').every(t => t.motion !== 'none' && t.motionSpeed! >= 55)).toBe(true);
    const backup = await exportBackup(); await importBackup(backup);
    for (const theme of THEMES.slice(12)) {
      const copies = await db.themes.filter(t => t.name === theme.name).toArray();
      expect(copies).toHaveLength(2);
      expect(copies[1]).toMatchObject({ background: theme.background, collection: theme.collection, motion: theme.motion, color: theme.color });
    }
  });
  it('checks custom backgrounds in offline preflight and refuses incomplete backups', async () => {
    await db.themes.update('aurora', { backgroundMediaId: 'missing-background', backgroundMediaType: 'image' });
    expect(await preflight((await db.services.get('sunday-service'))!)).toContain('Falta un archivo multimedia.');
    await expect(importBackup(await exportBackup())).rejects.toThrow('Falta un fondo'); expect(await db.services.count()).toBe(1);
  });
  it('accepts old themes and rejects invalid animation parameters', () => {
    expect(themeSchema.safeParse(THEMES[0]).success).toBe(true);
    expect(themeSchema.safeParse({ ...THEMES[0], motionSpeed: -1 }).success).toBe(false);
  });
});
