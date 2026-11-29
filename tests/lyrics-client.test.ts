import { expect, it, vi } from 'vitest';
import { createLyricsClient, hasLocalServices } from '../src/core/lyricsClient';

const track = { id: 123, trackName: 'Título de prueba', artistName: 'Lumen', instrumental: false, plainLyrics: '[Coro]\nTexto original de prueba.' };
const signal = () => new AbortController().signal;

it('detects local services without mistaking public domains or LAN hosts for the local Mac', () => {
  expect(hasLocalServices('127.0.0.1')).toBe(true); expect(hasLocalServices('localhost')).toBe(true);
  expect(hasLocalServices('[::1]')).toBe(true);
  for (const host of ['lumen-church-283052.netlify.app', 'localhost.evil.test', '192.168.1.10']) expect(hasLocalServices(host)).toBe(false);
});
it('searches directly from a published page without local API, Gemini, credentials or cookies', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify([track])));
  const search = createLyricsClient({ fetcher: fetcher as typeof fetch });
  expect(await search('  Título de prueba  ', signal(), 'lumen-church-283052.netlify.app')).toEqual([track]);
  expect(fetcher).toHaveBeenCalledOnce();
  const [url, options] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
  expect(url.origin).toBe('https://lrclib.net'); expect(url.pathname).toBe('/api/search');
  expect(url.searchParams.get('q')).toBe('Título de prueba');
  expect(options).toMatchObject({ credentials: 'omit', mode: 'cors', redirect: 'error', referrerPolicy: 'no-referrer' });
  expect(options.headers).toEqual({ Accept: 'application/json', 'X-User-Agent': expect.stringContaining('LumenChurch/') });
  await search('Título de prueba', signal(), 'lumen-church-283052.netlify.app'); expect(fetcher).toHaveBeenCalledOnce();
});
it('supports plain dist on localhost but never repeats an upstream search after a local failure', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('<html>Not found</html>', { status: 404 })).mockResolvedValueOnce(new Response(JSON.stringify([track])));
  const search = createLyricsClient({ fetcher });
  expect(await search('Prueba', signal(), 'localhost')).toEqual([track]); expect(fetcher).toHaveBeenCalledTimes(2);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ csrf: 'local-token' }))).mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Catálogo ocupado' }), { status: 429 }));
  await expect(search('Otra prueba', signal(), 'localhost')).rejects.toThrow('Catálogo ocupado');
  expect(fetcher).toHaveBeenCalledTimes(4);
});
it('honors Retry-After and handles provider 503 without retries or invented results', async () => {
  let now = 100000;
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 503, headers: { 'Retry-After': '120' } })).mockResolvedValue(new Response(JSON.stringify([track])));
  const search = createLyricsClient({ fetcher, now: () => now });
  await expect(search('Prueba', signal(), 'example.test')).rejects.toThrow('ocupado');
  now += 61000; await expect(search('Prueba', signal(), 'example.test')).rejects.toThrow('esperar'); expect(fetcher).toHaveBeenCalledOnce();
  now += 60000; expect(await search('Prueba', signal(), 'example.test')).toEqual([track]);
});
it('bounds responses, rejects invalid input and filters invalid/duplicate records', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify([track, track, { id: 'bad' }]))).mockResolvedValueOnce(new Response('x'.repeat(4 * 1024 * 1024 + 1)));
  const search = createLyricsClient({ fetcher });
  await expect(search('ab', signal(), 'example.test')).rejects.toThrow('3 y 200'); expect(fetcher).not.toHaveBeenCalled();
  expect(await search('Prueba', signal(), 'example.test')).toEqual([track]);
  await expect(search('Otra prueba', signal(), 'example.test')).rejects.toThrow('demasiados datos');
});
it('has per-page courtesy limits and stops immediately when cancelled', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify([track])));
  const search = createLyricsClient({ fetcher: fetcher as typeof fetch });
  const controller = new AbortController(); controller.abort();
  await expect(search('Prueba', controller.signal, 'example.test')).rejects.toThrow(); expect(fetcher).not.toHaveBeenCalled();
  for (let i = 0; i < 6; i++) await search(`Prueba ${i}`, signal(), 'example.test');
  await expect(search('La séptima', signal(), 'example.test')).rejects.toThrow('un minuto'); expect(fetcher).toHaveBeenCalledTimes(6);
});
