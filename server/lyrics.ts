import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { onlineTrackSchema } from '../src/core/onlineLyrics';
import type { OnlineTrack } from '../src/core/onlineLyrics';

class LyricsError extends Error { constructor(message: string, public status = 502) { super(message); } }
export function createLyricsMiddleware(options: { fetcher?: typeof fetch; now?: () => number; timeoutMs?: number } = {}) {
  const fetcher = options.fetcher ?? fetch, now = options.now ?? Date.now;
  const csrf = randomBytes(32).toString('hex');
  const cache = new Map<string, { expires: number; tracks: OnlineTrack[] }>();
  let requests: number[] = [], busy = false, blockedUntil = 0;
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/lyrics/')) { next(); return; }
    const reply = (status: number, data: unknown) => { if (!res.destroyed) { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); } };
    const host = req.headers.host ?? '';
    if (!/^(127\.0\.0\.1|localhost):\d{1,5}$/.test(host) || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') || (req.headers.origin && req.headers.origin !== `http://${host}`) || req.headers['sec-fetch-site'] === 'cross-site') { reply(403, { error: 'Abre la búsqueda desde Lumen en este equipo.' }); return; }
    const route = req.url.split('?')[0];
    if (req.method === 'GET' && route === '/api/lyrics/status') { reply(200, { csrf }); return; }
    if (req.method !== 'POST' || route !== '/api/lyrics/search') { reply(404, { error: 'Opción no disponible.' }); return; }
    if (req.headers.origin !== `http://${host}` || req.headers['x-lumen-csrf'] !== csrf) { reply(403, { error: 'La sesión cambió. Vuelve a pulsar Buscar catálogo.' }); return; }
    if (!req.headers['content-type']?.startsWith('application/json')) { reply(415, { error: 'Solicitud no válida.' }); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
    const cancel = () => { if (!res.writableEnded) controller.abort(); }; res.on('close', cancel);
    let acquired = false;
    try {
      const body: Buffer[] = []; let bytes = 0;
      for await (const chunk of req) { bytes += chunk.length; if (bytes > 4096) throw new LyricsError('La búsqueda es demasiado larga.', 413); body.push(chunk); }
      const input = z.object({ query: z.string().trim().min(3).max(200) }).strict().safeParse(JSON.parse(Buffer.concat(body).toString('utf8')));
      if (!input.success) throw new LyricsError('Escribe un título o artista de entre 3 y 200 caracteres.', 400);
      const key = input.data.query.toLocaleLowerCase(); const stored = cache.get(key);
      if (stored && stored.expires > now()) { reply(200, { tracks: stored.tracks }); return; }
      if (blockedUntil > now()) throw new LyricsError('El catálogo pide esperar. Inténtalo de nuevo en unos minutos.', 429);
      requests = requests.filter(time => now() - time < 60000);
      if (busy || requests.length >= 6) throw new LyricsError('Espera un minuto antes de consultar otra vez el catálogo.', 429);
      busy = true; acquired = true; requests.push(now());
      const url = new URL('https://lrclib.net/api/search'); url.searchParams.set('q', input.data.query);
      const response = await fetcher(url, { signal: controller.signal, redirect: 'error', headers: { Accept: 'application/json', 'User-Agent': 'LumenChurch/0.5.0 (local desktop app; http://127.0.0.1:4173/)' } });
      if (response.status === 429 || response.status === 503) {
        const seconds = Number(response.headers.get('retry-after'));
        blockedUntil = now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : 60) * 1000;
        await response.body?.cancel(); throw new LyricsError('El catálogo está ocupado. Espera unos minutos y vuelve a intentarlo.', 429);
      }
      if (!response.ok || !response.body) { await response.body?.cancel(); throw new LyricsError('No se pudo consultar el catálogo. Tu biblioteca local sigue disponible.'); }
      const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
      try { while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 4 * 1024 * 1024) throw new LyricsError('El catálogo envió demasiados datos. Busca un título más específico.'); chunks.push(value); } }
      finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
      const raw: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!Array.isArray(raw) || raw.length > 100) throw new LyricsError('La respuesta del catálogo no es válida.');
      const tracks = raw.flatMap(row => { const parsed = onlineTrackSchema.safeParse(row); return parsed.success ? [parsed.data] : []; }).slice(0, 20);
      if (raw.length && !tracks.length) throw new LyricsError('El formato del catálogo cambió. Puedes usar Nueva alabanza para pegar una letra autorizada.');
      if (cache.size >= 10) cache.delete(cache.keys().next().value!);
      cache.set(key, { tracks, expires: now() + 5 * 60000 }); reply(200, { tracks });
    } catch (error) { reply(error instanceof LyricsError ? error.status : error instanceof SyntaxError ? 400 : 502, { error: error instanceof LyricsError ? error.message : controller.signal.aborted ? 'La consulta tardó demasiado o fue cancelada. Inténtalo de nuevo.' : 'No se pudo consultar el catálogo. Revisa la conexión; tu biblioteca sigue disponible.' }); }
    finally { clearTimeout(timer); res.off('close', cancel); if (acquired) busy = false; }
  };
}
