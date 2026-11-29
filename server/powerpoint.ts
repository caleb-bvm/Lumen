import { fromBuffer } from 'yauzl';
import type { Entry } from 'yauzl';
import { SaxesParser } from 'saxes';
import { access, mkdtemp, mkdir, readFile, writeFile, rm, stat, realpath } from 'node:fs/promises';
import { constants } from 'node:fs';
import { execFile } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_PPTX_BYTES = 250 * 1024 * 1024;
export const MAX_SLIDES = 80;
export class PresentationError extends Error {}
const refuse = (message: string): never => { throw new PresentationError(message); };

export async function inspectPowerPoint(data: Buffer) {
  if (data.length > MAX_PPTX_BYTES) refuse('La presentación supera el límite de 250 MB.');
  return new Promise<{ slides: number; warnings: string[] }>((resolve, reject) => {
    fromBuffer(data, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true }, (error, zip) => {
      if (error || !zip) { reject(new PresentationError('El archivo no es un PowerPoint .pptx válido. Si es .ppt o está protegido con contraseña, guárdalo como .pptx sin contraseña.')); return; }
      let total = 0; let entries = 0; let slides = 0; let main = false; let finished = false;
      const names = new Set<string>(); const warnings = new Set<string>();
      const fail = (error: unknown) => { if (finished) return; finished = true; zip.close(); reject(error instanceof PresentationError ? error : new PresentationError('No se pudo leer el archivo. Puede estar dañado o tener una estructura no compatible.')); };
      zip.on('error', fail);
      zip.on('end', () => { if (finished) return; finished = true; if (!main || !slides) reject(new PresentationError('Este archivo no contiene una presentación PowerPoint válida.')); else resolve({ slides, warnings: [...warnings] }); });
      zip.on('entry', (entry: Entry) => {
        void (async () => {
          if (finished) return;
          const name = entry.fileName.toLowerCase(); total += entry.uncompressedSize;
          if (++entries > 6000 || total > 1024 * 1024 * 1024 || entry.uncompressedSize > 250 * 1024 * 1024) refuse('La presentación es demasiado compleja o grande al descomprimirse. Reduce imágenes o divide el archivo.');
          if (names.has(name)) refuse('El archivo tiene entradas duplicadas y no se puede importar con seguridad.'); names.add(name);
          if (entry.generalPurposeBitFlag & 1) refuse('No se admiten presentaciones cifradas o protegidas con contraseña.');
          if (/vbaproject|activex|\.pptm$|\.xlsm$/.test(name) || (name.startsWith('ppt/embeddings/') && !name.endsWith('/') && !name.endsWith('.xlsx'))) refuse('Esta presentación contiene macros, controles u objetos incrustados no compatibles. Guarda una copia sin ellos o exporta las diapositivas como imágenes.');
          if (/^ppt\/slides\/slide\d+\.xml$/.test(name) && ++slides > MAX_SLIDES) refuse('Importa hasta 80 diapositivas por archivo. Divide esta presentación en partes.');
          if (/\.(mp4|wmv|mp3|wav|m4a|avi|mov)$/.test(name)) warnings.add('Los videos y audios incrustados no se reproducen. Añádelos por separado en Multimedia.');
          const xml = /\.(xml|rels)$/.test(name);
          if (xml && entry.uncompressedSize > 5 * 1024 * 1024) refuse('Una diapositiva contiene demasiados elementos. Simplifica el archivo.');
          // Read every entry with size checks; only retain XML. Never extract archive paths.
          const stream = await new Promise<import('node:stream').Readable>((resolve, reject) => zip.openReadStream(entry, (error, stream) => error || !stream ? reject(error) : resolve(stream)));
          const chunks: Buffer[] = []; let size = 0;
          for await (const chunk of stream) { size += chunk.length; if (size > entry.uncompressedSize || size > 40 * 1024 * 1024) { stream.destroy(); refuse('El archivo declara tamaños incorrectos. No se importó.'); } if (xml) chunks.push(chunk); }
          if (xml) {
            const content = Buffer.concat(chunks).toString('utf8');
            const parser = new SaxesParser({ xmlns: true });
            parser.on('doctype', () => refuse('La presentación contiene instrucciones XML no admitidas.'));
            parser.on('opentag', tag => {
              const attrs = Object.fromEntries(Object.values(tag.attributes).map(attr => [attr.local, attr.value]));
              if (tag.local === 'Relationship' && attrs.TargetMode?.toLowerCase() === 'external' && !attrs.Type?.endsWith('/hyperlink')) refuse('Hay imágenes o medios enlazados fuera del archivo. Insértalos dentro del PowerPoint antes de importarlo.');
              if (Object.values(attrs).some(value => /macroenabled|vbaproject|activex/i.test(value))) refuse('No se admiten macros ni controles activos. Guarda una copia .pptx sin ellos.');
              if (name === 'ppt/presentation.xml' && tag.local === 'presentation') main = true;
              if (tag.local === 'timing' || tag.local === 'transition') warnings.add('Las animaciones y transiciones se convierten en diapositivas estáticas.');
              if (tag.local === 'sld' && attrs.show === '0') warnings.add('Las diapositivas ocultas se omiten, como en una presentación normal.');
            });
            parser.write(content).close();
          }
          if (!finished) zip.readEntry();
        })().catch(fail);
      });
      zip.readEntry();
    });
  });
}

const runtime = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies');
async function executable(paths: string[]) { for (const path of paths) { try { await access(path, constants.X_OK); return path; } catch { /* Try next installed location. */ } } return ''; }
export async function converterTools() {
  const soffice = await executable([process.env.LUMEN_SOFFICE ?? '', '/Applications/LibreOffice.app/Contents/MacOS/soffice', join(runtime, 'native/libreoffice-headless/libreoffice/LibreOfficeDev.app/Contents/MacOS/soffice')]);
  const pdfinfo = await executable([process.env.LUMEN_PDFINFO ?? '', '/opt/homebrew/bin/pdfinfo', join(runtime, 'native/poppler/bin/pdfinfo')]);
  const pdftoppm = await executable([process.env.LUMEN_PDFTOPPM ?? '', '/opt/homebrew/bin/pdftoppm', join(runtime, 'native/poppler/bin/pdftoppm')]);
  const sandbox = process.platform === 'darwin' ? await executable(['/usr/bin/sandbox-exec']) : '';
  return { soffice, pdfinfo, pdftoppm, sandbox, available: !!(soffice && pdfinfo && pdftoppm && sandbox) };
}

export async function convertPowerPoint(data: Buffer, signal: AbortSignal) {
  const inspection = await inspectPowerPoint(data);
  signal.throwIfAborted();
  const tools = await converterTools();
  if (!tools.available) refuse('Este equipo no tiene el conversor local preparado. Esta versión requiere macOS, LibreOffice y Poppler.');
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'lumen-pptx-')));
  try {
    const profile = join(directory, 'profile'); await mkdir(join(profile, 'user'), { recursive: true });
    await writeFile(join(profile, 'user/registrymodifications.xcu'), '<?xml version="1.0"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item></oor:items>');
    await writeFile(join(directory, 'input.pptx'), data, { mode: 0o600 });
    // No network; protect the user's home, except fonts and the installed converter runtime.
    // Converted files and the isolated office profile may only be written to this job directory.
    const quote = (path: string) => JSON.stringify(path);
    const sandbox = `(version 1)(allow default)(deny network*)(deny file-write* (require-not (subpath ${quote(directory)})))(deny file-read-data (require-all (subpath ${quote(homedir())}) (require-not (subpath ${quote(runtime)})) (require-not (subpath ${quote(join(homedir(), 'Library/Fonts'))})) (require-not (subpath ${quote(directory)}))))`;
    const run = (file: string, args: string[]) => new Promise<string>((resolve, reject) => {
      execFile(tools.sandbox, ['-p', sandbox, file, ...args], { cwd: directory, env: { ...process.env, TMPDIR: directory }, signal, timeout: 90000, maxBuffer: 1024 * 1024 }, (error, stdout) => error ? reject(new PresentationError(signal.aborted ? 'Importación cancelada.' : 'El conversor no pudo terminar. Prueba a guardar otra copia .pptx con PowerPoint; revisa también las fuentes y los elementos incrustados.', { cause: error })) : resolve(stdout));
    });
    await run(tools.soffice, [`-env:UserInstallation=${pathToFileURL(profile).href}`, '--headless', '--norestore', '--nodefault', '--nofirststartwizard', '--convert-to', 'pdf:impress_pdf_Export:{"ExportNotesPages":{"type":"boolean","value":"false"},"ExportHiddenSlides":{"type":"boolean","value":"false"}}', '--outdir', directory, join(directory, 'input.pptx')]);
    const pdf = join(directory, 'input.pdf');
    if ((await stat(pdf).catch(() => null))?.size === undefined) refuse('No se pudo convertir este PowerPoint. Guarda una nueva copia .pptx e inténtalo otra vez.');
    const info = await run(tools.pdfinfo, [pdf]);
    const count = Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
    if (!Number.isInteger(count) || count < 1 || count > MAX_SLIDES) refuse('El resultado no tiene entre 1 y 80 diapositivas visibles.');
    const slides: { data: string; number: number }[] = []; let total = 0;
    for (let number = 1; number <= count; number++) {
      signal.throwIfAborted();
      const prefix = join(directory, `slide-${number}`);
      await run(tools.pdftoppm, ['-f', String(number), '-l', String(number), '-singlefile', '-scale-to', '1920', '-jpeg', '-jpegopt', 'quality=94', pdf, prefix]);
      const bytes = await readFile(`${prefix}.jpg`); total += bytes.length;
      if (bytes.length > 8 * 1024 * 1024 || total > 250 * 1024 * 1024) refuse('Las diapositivas convertidas ocupan demasiado espacio. Divide la presentación.');
      slides.push({ number, data: bytes.toString('base64') });
    }
    return { slides, warnings: [...inspection.warnings, 'Revisa las diapositivas antes del culto: las fuentes no instaladas y algunos efectos pueden verse distintos a PowerPoint.'] };
  } finally { await rm(directory, { recursive: true, force: true }); }
}
