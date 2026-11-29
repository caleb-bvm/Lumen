import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

// Tiny ZIP packager for three known text files; no filesystem paths from requests.
// CRLF and UTF-8 BOM let Windows PowerShell 5.1 read accents correctly.
export async function nativeWindowsPackage() {
  const files = ['Iniciar Lumen PowerPoint.cmd', 'Lumen-PowerPoint.ps1', 'LEEME.txt'];
  const parts: Buffer[] = []; const directory: Buffer[] = []; let offset = 0;
  for (const name of files) {
    const source = await readFile(fileURLToPath(new URL(`../windows-helper/${name}`, import.meta.url)), 'utf8');
    const data = Buffer.from((name.endsWith('.ps1') ? '\ufeff' : '') + source.replace(/\r?\n/g, '\r\n'));
    const path = Buffer.from(name); let crc = 0xffffffff;
    for (const byte of data) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); } crc = (crc ^ 0xffffffff) >>> 0;
    const header = Buffer.alloc(30); header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt32LE(crc, 14); header.writeUInt32LE(data.length, 18); header.writeUInt32LE(data.length, 22); header.writeUInt16LE(path.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(path.length, 28); central.writeUInt32LE(offset, 42);
    // Valid deterministic DOS date (1980-01-01), accepted by Windows Explorer.
    header.writeUInt16LE(33, 12); central.writeUInt16LE(33, 14);
    parts.push(header, path, data); directory.push(central, path); offset += header.length + path.length + data.length;
  }
  const table = Buffer.concat(directory); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(table.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, table, end]);
}
export function nativeWindowsAssets(): Plugin {
  return {
    name: 'lumen-native-windows-package',
    async generateBundle() { this.emitFile({ type: 'asset', fileName: 'downloads/Lumen-PowerPoint-Windows.zip', source: await nativeWindowsPackage() }); },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/downloads/Lumen-PowerPoint-Windows.zip') return next();
        if (req.method !== 'GET') { res.statusCode = 405; res.end(); return; }
        void nativeWindowsPackage().then(data => { res.setHeader('Content-Type', 'application/zip'); res.setHeader('Content-Disposition', 'attachment; filename="Lumen-PowerPoint-Windows.zip"'); res.end(data); }).catch(next);
      });
    },
  };
}
