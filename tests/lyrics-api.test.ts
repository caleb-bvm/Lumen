import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createServer, get } from 'node:http';
import type { Server } from 'node:http';
import { createLyricsMiddleware } from '../server/lyrics';

let server: Server, origin: string, csrf: string, time: number, fetcher: ReturnType<typeof vi.fn>;
const fixture = { id: 123, trackName: 'Ejemplo', artistName: 'Lumen', instrumental: false, plainLyrics: '[Verso 1]\nTexto de prueba.' };
const post = (body: unknown = { query: 'Ejemplo' }, headers = {}) => fetch(`${origin}/api/lyrics/search`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Lumen-CSRF': csrf, ...headers }, body: JSON.stringify(body) });
beforeEach(async () => {
  time = 100000; fetcher = vi.fn(async () => new Response(JSON.stringify([fixture])));
  const middleware = createLyricsMiddleware({ fetcher: fetcher as typeof fetch, now: () => time, timeoutMs: 500 });
  server = createServer((req, res) => { void middleware(req, res, () => { res.writeHead(404); res.end(); }); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  csrf = (await (await fetch(`${origin}/api/lyrics/status`)).json()).csrf;
});
afterEach(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); });
it('sends only explicit queries to the fixed free provider, identifies itself and caches repeated searches', async () => {
  expect(fetcher).not.toHaveBeenCalled();
  const response = await post(); expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({ tracks: [fixture] });
  const [url, request] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
  expect(url.origin).toBe('https://lrclib.net'); expect(url.searchParams.get('q')).toBe('Ejemplo');
  expect(request.headers).toEqual({ Accept: 'application/json', 'User-Agent': expect.stringContaining('LumenChurch/') });
  expect(request.redirect).toBe('error');
  await post(); expect(fetcher).toHaveBeenCalledTimes(1);
});
it('rejects foreign origins, missing CSRF, unsupported content and invalid input without a remote call', async () => {
  expect((await post(undefined, { Origin: 'https://evil.test' })).status).toBe(403);
  expect((await post(undefined, { 'X-Lumen-CSRF': '' })).status).toBe(403);
  expect((await post(undefined, { 'Content-Type': 'text/plain' })).status).toBe(415);
  expect((await post({ query: 'a' })).status).toBe(400);
  expect((await post({ query: 'Ejemplo', key: 'must-not-send' })).status).toBe(400);
  const rebinding = await new Promise<number | undefined>((resolve, reject) => get(`${origin}/api/lyrics/status`, { headers: { Host: 'evil.test:4173' } }, r => { r.resume(); resolve(r.statusCode); }).on('error', reject));
  expect(rebinding).toBe(403); expect(fetcher).not.toHaveBeenCalled();
});
it('honors provider cooldowns and never retries automatically', async () => {
  fetcher.mockResolvedValueOnce(new Response('private provider error', { status: 503, headers: { 'Retry-After': '120' } }));
  const response = await post(); expect(response.status).toBe(429); expect(await response.text()).not.toContain('private provider error');
  time += 61000; expect((await post()).status).toBe(429); expect(fetcher).toHaveBeenCalledTimes(1);
  time += 60000; expect((await post()).status).toBe(200); expect(fetcher).toHaveBeenCalledTimes(2);
});
it('limits queries, validates data and rejects oversized remote responses', async () => {
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify([{ ...fixture, unknownSecret: 'discard' }, { invalid: true }])));
  const response = await post(); expect(await response.json()).toEqual({ tracks: [fixture] });
  fetcher.mockResolvedValueOnce(new Response('x'.repeat(4 * 1024 * 1024 + 1)));
  expect((await post({ query: 'Too large' })).status).toBe(502);
  for (let i = 0; i < 4; i++) expect((await post({ query: `Song ${i}` })).status).toBe(200);
  expect((await post({ query: 'Song last' })).status).toBe(429);
});
it('cancels slow requests and releases the gateway', async () => {
  fetcher.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('sensitive error')))));
  const response = await post(); expect(response.status).toBe(502); expect(await response.text()).toContain('demasiado');
  expect((await post()).status).toBe(200);
});
