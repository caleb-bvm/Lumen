import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, extname } from 'node:path';
import type { Plugin } from 'vite';

// Ship Mozilla's fonts/decoders with the static site, including their licenses.
// A fixed allowlist is also used in dev; no user-controlled filesystem paths.
export function pdfAssetsPlugin(): Plugin {
  const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
  const assets = async () => {
    const files = new Map<string, string>([['pdf-assets/LICENSE', join(root, 'LICENSE')]]);
    for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
      for (const file of await readdir(join(root, folder), { withFileTypes: true })) {
        if (file.isFile() && file.name !== 'quickjs-eval.wasm') files.set(`pdf-assets/${folder}/${file.name}`, join(root, folder, file.name));
      }
    }
    return files;
  };
  return {
    name: 'lumen-pdf-assets',
    async generateBundle() {
      for (const [fileName, path] of await assets()) this.emitFile({ type: 'asset', fileName, source: await readFile(path) });
    },
    async configureServer(server) {
      const files = await assets();
      server.middlewares.use((req, res, next) => {
        const path = files.get((req.url ?? '').split('?')[0].replace(/^\//, ''));
        if (!path) { next(); return; }
        if (!['GET', 'HEAD'].includes(req.method ?? '')) { res.statusCode = 405; res.end(); return; }
        void readFile(path).then(bytes => {
          const mime: Record<string, string> = { '.wasm': 'application/wasm', '.js': 'text/javascript', '.ttf': 'font/ttf' };
          res.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache'); res.end(req.method === 'HEAD' ? undefined : bytes);
        }).catch(next);
      });
    },
  };
}
