import { beforeEach, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { db, exportBackup, importBackup, initialize } from '../src/core/db';
import { importRvr1960, loadBible } from '../src/core/bibles';
import { RVR1960_KEY } from '../src/core/localBible';

const text = readFileSync('output/rvr1960/rvr1960-lumen.json', 'utf8');
const file = (body = text) => new File([body], 'rvr1960-lumen.json', { type: 'application/json' });
beforeEach(async () => { await db.delete(); await db.open(); await initialize(); });

it('imports the verified text and reads it locally after reopening the database', async () => {
  await importRvr1960(file()); await db.close(); await db.open();
  const bible = await loadBible('rvr1960');
  expect(bible.books).toHaveLength(66); expect(bible.verses).toHaveLength(31104);
  expect(bible.verses.find(v => v.book === 'JHN' && v.chapter === 3 && v.verse === 16)?.text).toContain('de tal manera amó Dios al mundo');
});
it('rejects altered text and incomplete files without changing the installed Bible', async () => {
  await importRvr1960(file());
  const altered = JSON.parse(text); altered.verses[0].text = 'Texto alterado';
  await expect(importRvr1960(file(JSON.stringify(altered)))).rejects.toThrow('no coincide');
  await expect(importRvr1960(file('{}'))).rejects.toThrow('preparado para Lumen');
  await expect(importRvr1960(file('%PDF-1.7'))).rejects.toThrow('JSON válido');
  expect((await loadBible('rvr1960')).verses[0].text).toBe('En el principio creó Dios los cielos y la tierra.');
});
it('includes the imported Bible in backups and restores it with the existing library intact', async () => {
  await importRvr1960(file()); const backup = await exportBackup();
  await db.state.delete(RVR1960_KEY);
  await db.services.update('sunday-service', { title: 'Mi culto actual' });
  await importBackup(backup);
  expect((await loadBible('rvr1960')).version).toBe('RVR1960');
  expect((await db.services.get('sunday-service'))?.title).toBe('Mi culto actual');
});
it('validates imported backup text before writing any records and still accepts old backups', async () => {
  await importRvr1960(file()); const altered = JSON.parse(await exportBackup());
  altered.localBibles[0].verses[0].text = 'Texto alterado';
  const count = await db.services.count();
  await expect(importBackup(JSON.stringify(altered))).rejects.toThrow('no coincide');
  expect(await db.services.count()).toBe(count);
  delete altered.localBibles;
  await importBackup(JSON.stringify(altered));
  expect(await db.services.count()).toBe(count + 1);
  expect((await loadBible('rvr1960')).verses[0].text).toContain('En el principio');
});
