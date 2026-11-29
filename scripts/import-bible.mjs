import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Source conversion only: verse text is preserved exactly, including historical orthography.
const archive = process.argv[2];
if (!archive) throw new Error('Usage: node scripts/import-bible.mjs /path/to/spaRV1909_vpl.zip');
const text = execFileSync('unzip', ['-p', archive, 'spaRV1909_vpl.txt'], { maxBuffer: 16 * 1024 * 1024 }).toString('utf8');
const names = ['Génesis','Éxodo','Levítico','Números','Deuteronomio','Josué','Jueces','Rut','1 Samuel','2 Samuel','1 Reyes','2 Reyes','1 Crónicas','2 Crónicas','Esdras','Nehemías','Ester','Job','Salmos','Proverbios','Eclesiastés','Cantares','Isaías','Jeremías','Lamentaciones','Ezequiel','Daniel','Oseas','Joel','Amós','Abdías','Jonás','Miqueas','Nahúm','Habacuc','Sofonías','Hageo','Zacarías','Malaquías','Mateo','Marcos','Lucas','Juan','Hechos','Romanos','1 Corintios','2 Corintios','Gálatas','Efesios','Filipenses','Colosenses','1 Tesalonicenses','2 Tesalonicenses','1 Timoteo','2 Timoteo','Tito','Filemón','Hebreos','Santiago','1 Pedro','2 Pedro','1 Juan','2 Juan','3 Juan','Judas','Apocalipsis'];
const canonicalCodes = { SOL: 'SNG', EZE: 'EZK', JOE: 'JOL', MAR: 'MRK', JOH: 'JHN', PHI: 'PHP', JAM: 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN' };
const verses = text.split(/\r?\n/).filter(Boolean).map(line => {
  const match = line.match(/^([A-Z0-9]{3}) (\d+):(\d+) (.*)$/u);
  if (!match) throw new Error('Unexpected source line: ' + line.slice(0, 80));
  return { book: canonicalCodes[match[1]] ?? match[1], chapter: Number(match[2]), verse: Number(match[3]), text: match[4] };
});
const ids = [...new Set(verses.map(v => v.book))];
if (ids.length !== 66 || verses.length < 31000 || verses.length > 31200) throw new Error('Unexpected Bible size.');
const verseIds = new Set(verses.map(v => `${v.book}.${v.chapter}.${v.verse}`));
if (verseIds.size !== verses.length) throw new Error('Duplicate verse.');
const books = ids.map((id, i) => ({ id, name: names[i], chapters: Math.max(...verses.filter(v => v.book === id).map(v => v.chapter)) }));
const source = 'https://ebible.org/Scriptures/spaRV1909_vpl.zip';
writeFileSync('public/bible/rv1909.json', JSON.stringify({ version: 'RV1909', source, license: 'Public domain', books, verses }));
writeFileSync('public/bible/provenance.json', JSON.stringify({ version: 'Reina-Valera 1909', source, license: 'Dominio público', licenseUrl: 'https://ebible.org/details.php?id=spaRV1909', retrieved: '2026-09-11', sourceSha256: createHash('sha256').update(text).digest('hex'), books: books.length, verses: verses.length, modifications: 'Sin cambios al texto. Conversión de VPL a JSON.' }, null, 2));
console.log(`Imported ${books.length} books and ${verses.length} verses.`);
