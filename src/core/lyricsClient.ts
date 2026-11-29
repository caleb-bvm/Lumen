import { onlineTrackSchema } from './onlineLyrics';
import type { OnlineTrack } from './onlineLyrics';

export const hasLocalServices = (hostname: string) => ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(hostname);

// Public deployments use LRCLIB's supported browser API, not a paid proxy or a Mac.
// Limits are courtesy limits per page, not account-wide security controls.
export function createLyricsClient({ fetcher = fetch, now = Date.now }: { fetcher?: typeof fetch; now?: () => number } = {}) {
  const cache = new Map<string, { tracks: OnlineTrack[]; expires: number }>();
  let requests: number[] = [], busy = false, blockedUntil = 0;
  async function direct(query: string, signal: AbortSignal): Promise<OnlineTrack[]> {
    signal.throwIfAborted();
    const key = query.toLocaleLowerCase(); const cached = cache.get(key);
    if (cached && cached.expires > now()) return cached.tracks;
    if (blockedUntil > now()) throw new Error('El catálogo pide esperar. Inténtalo de nuevo en unos minutos.');
    requests = requests.filter(time => now() - time < 60000);
    if (busy || requests.length >= 6) throw new Error('Espera un minuto antes de consultar otra vez el catálogo.');
    busy = true; requests.push(now());
    try {
      const url = new URL('https://lrclib.net/api/search'); url.searchParams.set('q', query);
      const response = await fetcher(url, {
        signal, mode: 'cors', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json', 'X-User-Agent': 'LumenChurch/0.5.0 (https://lumen-church-283052.netlify.app/)' },
      });
      if (response.status === 429 || response.status === 503) {
        // Retry-After is only readable when the provider exposes it through CORS.
        const retry = response.headers.get('retry-after');
        const seconds = retry ? (/^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry) - now()) / 1000) : 60;
        blockedUntil = now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : 60) * 1000;
        await response.body?.cancel(); throw new Error('El catálogo está ocupado. Espera unos minutos y vuelve a intentarlo.');
      }
      if (!response.ok || !response.body) { await response.body?.cancel(); throw new Error('El catálogo no está disponible ahora. Tu biblioteca guardada sigue funcionando.'); }
      const reader = response.body.getReader(), decoder = new TextDecoder(); let body = '', size = 0;
      try {
        while (true) {
          signal.throwIfAborted(); const { value, done } = await reader.read(); if (done) break;
          size += value.byteLength;
          if (size > 4 * 1024 * 1024) throw new Error('El catálogo envió demasiados datos. Busca un título más específico.');
          body += decoder.decode(value, { stream: true });
        }
        body += decoder.decode();
      } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
      let raw: unknown;
      try { raw = JSON.parse(body); } catch { throw new Error('No se pudo leer la respuesta del catálogo. Inténtalo más tarde.'); }
      if (!Array.isArray(raw) || raw.length > 100) throw new Error('La respuesta del catálogo no es válida.');
      const seen = new Set<number>();
      const tracks = raw.flatMap(row => {
        const parsed = onlineTrackSchema.safeParse(row);
        if (!parsed.success || seen.has(parsed.data.id)) return [];
        seen.add(parsed.data.id); return [parsed.data];
      }).slice(0, 20);
      if (raw.length && !tracks.length) throw new Error('El formato del catálogo cambió. Puedes usar Nueva alabanza para pegar una letra autorizada.');
      signal.throwIfAborted();
      if (cache.size >= 10) cache.delete(cache.keys().next().value!);
      cache.set(key, { tracks, expires: now() + 5 * 60000 }); return tracks;
    } finally { busy = false; }
  }
  return async (query: string, signal: AbortSignal, hostname: string): Promise<OnlineTrack[]> => {
    const input = query.trim();
    if (input.length < 3 || input.length > 200 || /[\u0000-\u001f\u007f]/.test(input)) throw new Error('Escribe un título o artista de entre 3 y 200 caracteres.');
    signal.throwIfAborted();
    if (hasLocalServices(hostname)) {
      // Also support dist served by a plain static server on localhost.
      let csrf: string | undefined;
      try {
        const response = await fetcher('/api/lyrics/status', { cache: 'no-store', signal });
        const session = await response.json().catch(() => null);
        if (response.ok && typeof session?.csrf === 'string') csrf = session.csrf;
      } catch (error) { if (signal.aborted) throw error; }
      signal.throwIfAborted();
      if (csrf) {
        const response = await fetcher('/api/lyrics/search', { method: 'POST', cache: 'no-store', signal, headers: { 'Content-Type': 'application/json', 'X-Lumen-CSRF': csrf }, body: JSON.stringify({ query: input }) });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error ?? 'El catálogo no está disponible ahora.');
        const parsed = onlineTrackSchema.array().max(20).safeParse(data?.tracks);
        if (!parsed.success) throw new Error('La respuesta no se pudo leer. Inténtalo más tarde.');
        return parsed.data;
      }
    }
    return direct(input, signal);
  };
}

export const searchLyrics = createLyricsClient();
