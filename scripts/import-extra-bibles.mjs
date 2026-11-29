import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Deterministic source conversion; no editing, paraphrasing or modernizing Scripture.
const [vblArchive, blmArchive] = process.argv.slice(2);
if (!vblArchive || !blmArchive) throw new Error('Provide the downloaded spavbl and spablm VPL archives.');
const base = JSON.parse(readFileSync('public/bible/rv1909.json', 'utf8'));
const names = Object.fromEntries(base.books.map(b => [b.id, b.name]));
Object.assign(names, { TOB: 'Tobías', JDT: 'Judit', ESG: 'Ester (griego)', WIS: 'Sabiduría', SIR: 'Eclesiástico', BAR: 'Baruc', '1MA': '1 Macabeos', '2MA': '2 Macabeos', '1ES': '1 Esdras', PRM: 'Oración de Manasés', PSX: 'Salmo 151', '3MA': '3 Macabeos', '4ES': '4 Esdras', '4MA': '4 Macabeos', DNG: 'Daniel (griego)' });
const aliases = { SOL: 'SNG', EZE: 'EZK', JOE: 'JOL', MAR: 'MRK', JOH: 'JHN', PHI: 'PHP', JAM: 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN' };
for (const [archive, code, id, version, license] of [
  [vblArchive, 'spavbl', 'vbl', 'VBL', 'CC BY-SA 4.0 · © 2018–2020 Jonathan Gallagher y Shelly Barrios de Avila'],
  [blmArchive, 'spablm', 'sblm', 'SBLM', 'Dominio público · David Williams y Michael Paul Johnson'],
]) {
  const raw = execFileSync('unzip', ['-p', archive, `${code}_vpl.txt`], { maxBuffer: 24000000 }).toString('utf8');
  const verses = raw.split(/\r?\n/).filter(Boolean).map(line => {
    const m = line.match(/^([A-Z0-9]{3}) (\d+):(\d+) (.*)$/u);
    if (!m) throw new Error(`Unexpected source record: ${line.slice(0, 60)}`);
    return { book: aliases[m[1]] ?? m[1], chapter: Number(m[2]), verse: Number(m[3]), text: m[4] };
  });
  const ids = [...new Set(verses.map(v => v.book))];
  if (ids.length !== (id === 'vbl' ? 66 : 81) || verses.length < 30000 || new Set(verses.map(v => `${v.book}.${v.chapter}.${v.verse}`)).size !== verses.length) throw new Error('Unexpected source coverage or duplicate verse.');
  const books = ids.map(id => { if (!names[id]) throw new Error(`Unknown book ${id}`); return { id, name: names[id], chapters: Math.max(...verses.filter(v => v.book === id).map(v => v.chapter)) }; });
  const source = `https://ebible.org/Scriptures/${code}_vpl.zip`;
  writeFileSync(`public/bible/${id}.json`, JSON.stringify({ version, source, license, books, verses }));
  writeFileSync(`public/bible/${id}-provenance.json`, JSON.stringify({ version, source, license, licenseUrl: `https://ebible.org/${code}/copyright.htm`, retrieved: '2026-09-11', sourceSha256: createHash('sha256').update(raw).digest('hex'), books: books.length, verses: verses.length, modifications: 'Conversión de formato VPL a JSON. Texto sin modificaciones. Se preservan todos los libros y registros del archivo fuente; no incluye notas de estudio.', notice: id === 'sblm' ? 'Borrador en revisión. Incluye libros deuterocanónicos/apócrifos.' : 'La edición JSON del texto bíblico se redistribuye bajo CC BY-SA 4.0. https://creativecommons.org/licenses/by-sa/4.0/' }, null, 2));
  writeFileSync(`public/bible/${id}-license.html`, execFileSync('unzip', ['-p', archive, `${code}_about.htm`]));
  console.log(`${version}: ${books.length} books, ${verses.length} verses, ${raw.length} source characters.`);
}
