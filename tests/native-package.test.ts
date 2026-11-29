import { expect, it } from 'vitest';
import { fromBuffer } from 'yauzl';
import { readFile } from 'node:fs/promises';
import { nativeWindowsPackage } from '../server/nativeWindowsAssets';

it('packages only the three helper files with Windows-compatible dates, CRLF and PowerShell BOM', async () => {
  const bytes = await nativeWindowsPackage();
  expect(bytes.readUInt16LE(12)).toBe(33);
  const entries = await new Promise<Map<string, Buffer>>((resolve, reject) => {
    fromBuffer(bytes, { lazyEntries: true }, (error, zip) => {
      if (error || !zip) { reject(error); return; }
      const entries = new Map<string, Buffer>();
      zip.on('error', reject);
      zip.on('end', () => resolve(entries));
      zip.on('entry', entry => {
        zip.openReadStream(entry, (error, stream) => {
          if (error || !stream) { reject(error); return; }
          const chunks: Buffer[] = [];
          stream.on('error', reject);
          stream.on('data', chunk => chunks.push(chunk));
          stream.on('end', () => { entries.set(entry.fileName, Buffer.concat(chunks)); zip.readEntry(); });
        });
      });
      zip.readEntry();
    });
  });
  expect([...entries.keys()]).toEqual(['Iniciar Lumen PowerPoint.cmd', 'Lumen-PowerPoint.ps1', 'LEEME.txt']);
  for (const [name, data] of entries) {
    const source = await readFile(new URL(`../windows-helper/${name}`, import.meta.url), 'utf8');
    expect(data.toString('utf8')).toBe((name.endsWith('.ps1') ? '\ufeff' : '') + source.replace(/\r?\n/g, '\r\n'));
  }
});
