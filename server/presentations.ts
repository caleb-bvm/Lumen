import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { convertPowerPoint, converterTools, MAX_PPTX_BYTES, MAX_SLIDES, PresentationError } from './powerpoint';

export function createPresentationsMiddleware(options: { convert?: typeof convertPowerPoint; status?: typeof converterTools } = {}) {
  const csrf = randomBytes(32).toString('hex'); let busy = false;
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/presentations/')) { next(); return; }
    const reply = (status: number, data: unknown) => { if (!res.destroyed) { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); } };
    const host = req.headers.host ?? '';
    if (!/^(127\.0\.0\.1|localhost):\d{1,5}$/.test(host) || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') || (req.headers.origin && req.headers.origin !== `http://${host}`) || req.headers['sec-fetch-site'] === 'cross-site') { reply(403, { error: 'La importación solo está disponible desde Lumen en este equipo.' }); return; }
    const route = req.url.split('?')[0];
    try {
      if (req.method === 'GET' && route === '/api/presentations/status') { const tools = await (options.status ?? converterTools)(); reply(200, { available: tools.available, csrf, maxBytes: MAX_PPTX_BYTES, maxSlides: MAX_SLIDES }); return; }
      if (req.method !== 'POST' || route !== '/api/presentations/convert') { reply(404, { error: 'Opción no disponible.' }); return; }
      if (req.headers.origin !== `http://${host}` || req.headers['x-lumen-csrf'] !== csrf) { reply(403, { error: 'Recarga Lumen antes de volver a importar.' }); return; }
      if (req.headers['content-type'] !== 'application/octet-stream' || req.headers['x-lumen-format'] !== 'pptx') { reply(415, { error: 'Selecciona un archivo .pptx. Guarda los archivos .ppt antiguos como .pptx en PowerPoint.' }); return; }
      if (Number(req.headers['content-length']) > MAX_PPTX_BYTES) { reply(413, { error: 'El archivo supera 250 MB.' }); return; }
      if (busy) { reply(409, { error: 'Hay otra presentación convirtiéndose. Espera a que termine.' }); return; }
      busy = true;
      const controller = new AbortController(); let received = false;
      const timer = setTimeout(() => { controller.abort(); if (!received) req.destroy(); }, 180000);
      const cancel = () => { if (!res.writableEnded) controller.abort(); }; res.on('close', cancel);
      try {
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > MAX_PPTX_BYTES) throw new PresentationError('El archivo supera 250 MB.'); chunks.push(chunk); }
        received = true; controller.signal.throwIfAborted();
        const result = await (options.convert ?? convertPowerPoint)(Buffer.concat(chunks), controller.signal);
        reply(200, result);
      } finally { clearTimeout(timer); res.off('close', cancel); busy = false; }
    } catch (error) { reply(422, { error: error instanceof PresentationError ? error.message : 'No se pudo importar la presentación. Comprueba que sea un .pptx válido sin contraseña.' }); }
  };
}
