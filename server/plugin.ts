import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { createGeminiMiddleware } from './gemini';
import { createPresentationsMiddleware } from './presentations';
import { createLyricsMiddleware } from './lyrics';

export function geminiPlugin(): Plugin {
  let root = process.cwd();
  return {
    name: 'lumen-local-gemini',
    configResolved(config) { root = config.root; },
    configureServer(server) { server.middlewares.use(createGeminiMiddleware({ privateDir: resolve(root, '.local') })); server.middlewares.use(createPresentationsMiddleware()); server.middlewares.use(createLyricsMiddleware()); },
    configurePreviewServer(server) { server.middlewares.use(createGeminiMiddleware({ privateDir: resolve(root, '.local') })); server.middlewares.use(createPresentationsMiddleware()); server.middlewares.use(createLyricsMiddleware()); },
  };
}
