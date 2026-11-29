import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, get } from 'node:http';
import type { Server } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGeminiMiddleware, normalizeGeminiResponse } from '../server/gemini';
import { DEFAULT_GEMINI_MODEL } from '../src/core/gemini';

const fakeKey = 'test-key-not-a-real-credential-1234567890';
const groundedResponse = { candidates: [{ finishReason: 'STOP', content: { parts: [{ thought: true, text: 'private reasoning' }, { text: 'La obra probable es una alabanza de ejemplo. Comprueba el intérprete en la fuente.' }] }, groundingMetadata: { webSearchQueries: ['alabanza ejemplo'], groundingChunks: [{ web: { uri: 'https://example.org/song', title: 'Fuente de ejemplo' } }, { web: { uri: 'javascript:alert(1)', title: 'Unsafe' } }], searchEntryPoint: { renderedContent: '<a href="https://www.google.com/search?q=example" target="_blank">Buscar en Google</a>' } } }] };
describe('Gemini local gateway', () => {
  let server: Server;
  let privateDir: string;
  let origin: string;
  let csrf: string;
  let time: number;
  let fetcher: ReturnType<typeof vi.fn>;
  const post = (path: string, input: unknown, extraHeaders = {}) => fetch(`${origin}/api/gemini/${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Lumen-CSRF': csrf, ...extraHeaders }, body: JSON.stringify(input) });
  const configure = () => post('config', { key: fakeKey, model: DEFAULT_GEMINI_MODEL, consent: true });
  beforeEach(async () => {
    privateDir = await mkdtemp(join(tmpdir(), 'lumen-gemini-test-'));
    time = Date.UTC(2026, 8, 13, 10);
    fetcher = vi.fn().mockImplementation(async () => new Response(JSON.stringify(groundedResponse)));
    const middleware = createGeminiMiddleware({ privateDir, fetcher: fetcher as typeof fetch, now: () => time, timeoutMs: 40 });
    server = createServer((req, res) => { void middleware(req, res, () => { res.writeHead(404); res.end(); }); });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    csrf = (await (await fetch(`${origin}/api/gemini/status`)).json()).csrf;
  });
  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(privateDir, { recursive: true, force: true });
  });
  it('starts disconnected and never contacts Google without a key', async () => {
    expect((await post('search', { query: 'Una alabanza', consent: true })).status).toBe(412);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('keeps credentials after a server restart without exposing or re-entering the key', async () => {
    await configure();
    const previousCsrf = csrf;
    server.removeAllListeners('request');
    const restarted = createGeminiMiddleware({ privateDir, fetcher: fetcher as typeof fetch, now: () => time });
    server.on('request', (req, res) => { void restarted(req, res, () => res.end()); });
    const status = await (await fetch(`${origin}/api/gemini/status`)).json();
    expect(status).toMatchObject({ configured: true, model: DEFAULT_GEMINI_MODEL });
    expect(JSON.stringify(status)).not.toContain(fakeKey);
    expect(status.csrf).not.toBe(previousCsrf); csrf = status.csrf;
    expect(fetcher).not.toHaveBeenCalled();
    expect((await post('search', { query: 'Prueba con proveedor simulado', consent: true })).status).toBe(200);
    expect(JSON.parse(await readFile(join(privateDir, 'gemini.json'), 'utf8')).key).toBe(fakeKey);
  });
  it('accepts long dotted auth keys without truncation, leakage or contacting Google on save', async () => {
    const key = 'AQ.' + 'fake-test-only_'.repeat(30) + '.end';
    const response = await post('config', { key: `  ${key}  `, model: DEFAULT_GEMINI_MODEL, consent: true });
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain(key);
    expect(JSON.parse(await readFile(join(privateDir, 'gemini.json'), 'utf8')).key).toBe(key);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await post('search', { query: 'Prueba con proveedor simulado', consent: true })).status).toBe(200);
    expect(fetcher.mock.calls[0][1].headers['x-goog-api-key']).toBe(key);
  });
  it('explains each invalid field without returning secrets or replacing saved settings', async () => {
    await configure();
    const cases = [
      [{ key: 'short' }, 'incompleta'],
      [{ key: 'AQ.' + 'x'.repeat(2050) }, 'demasiado largo'],
      [{ key: 'AQ.invalid key with spaces' }, 'espacios internos'],
      [{ key: 'AQ.invalid\r\nheader-injection' }, 'espacios internos'],
      [{ model: 'unsupported' }, 'Selecciona un modelo'],
      [{ consent: false }, 'casilla de autorización'],
    ] as const;
    for (const [patch, expected] of cases) {
      const response = await post('config', { key: fakeKey, model: DEFAULT_GEMINI_MODEL, consent: true, ...patch });
      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain(expected); expect(JSON.stringify(data)).not.toContain(fakeKey);
    }
    expect(JSON.parse(await readFile(join(privateDir, 'gemini.json'), 'utf8')).key).toBe(fakeKey);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('stores keys privately, returns no secrets and disconnects without deleting usage', async () => {
    const response = await configure();
    expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).not.toContain(fakeKey);
    expect((await stat(join(privateDir, 'gemini.json'))).mode & 0o777).toBe(0o600);
    expect((await stat(privateDir)).mode & 0o777).toBe(0o700);
    await post('search', { query: 'Una alabanza', consent: true });
    const disconnected = await (await post('disconnect', {})).json();
    expect(disconnected).toMatchObject({ configured: false, used: 1 });
    expect(await readFile(join(privateDir, 'gemini.json'), 'utf8')).toBe('null');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects other origins, missing CSRF, DNS rebinding and non-JSON requests', async () => {
    const input = { key: fakeKey, model: DEFAULT_GEMINI_MODEL, consent: true };
    expect((await post('config', input, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await post('config', input, { 'X-Lumen-CSRF': '' })).status).toBe(403);
    expect((await post('config', input, { Origin: '' })).status).toBe(403);
    expect((await post('config', input, { 'Content-Type': 'text/plain' })).status).toBe(415);
    const rebindingStatus = await new Promise<number | undefined>((resolve, reject) => { get(`${origin}/api/gemini/status`, { headers: { Host: 'evil.example:4173' } }, response => { response.resume(); resolve(response.statusCode); }).on('error', reject); });
    expect(rebindingStatus).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('requires explicit consent, limits inputs and allows only supported models', async () => {
    expect((await post('config', { key: fakeKey, model: 'untrusted/model', consent: true })).status).toBe(400);
    expect((await post('config', { key: fakeKey, model: DEFAULT_GEMINI_MODEL, consent: false })).status).toBe(400);
    await configure();
    expect((await post('search', { query: 'Una alabanza' })).status).toBe(400);
    expect((await post('search', { query: 'a'.repeat(301), consent: true })).status).toBe(400);
    expect((await post('search', { query: 'Una alabanza', consent: true, library: 'private' })).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('sends only the explicit query, grounds with Google Search and hides thought parts', async () => {
    await configure();
    const result = await (await post('search', { query: '  Una alabanza  ', consent: true })).json();
    expect(result.grounded).toBe(true); expect(result.sources).toHaveLength(1);
    expect(result.answer).not.toContain('private reasoning');
    const [url, request] = fetcher.mock.calls[0];
    expect(url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent`);
    expect(request.headers['x-goog-api-key']).toBe(fakeKey);
    expect(JSON.parse(request.body).contents).toEqual([{ role: 'user', parts: [{ text: 'Una alabanza' }] }]);
    expect(JSON.parse(request.body).tools).toEqual([{ google_search: {} }]);
    expect(JSON.stringify(result)).not.toContain(fakeKey);
  });
  it('rate limits even failures and persists the daily counter across middleware restarts', async () => {
    await configure();
    for (let count = 0; count < 3; count++) expect((await post('search', { query: 'Una alabanza', consent: true })).status).toBe(200);
    expect((await post('search', { query: 'Una alabanza', consent: true })).status).toBe(429);
    for (let count = 3; count < 20; count++) { time += 61000; expect((await post('search', { query: 'Otra alabanza', consent: true })).status).toBe(200); }
    time += 61000;
    expect((await post('search', { query: 'Otra alabanza', consent: true })).status).toBe(429);
    server.removeAllListeners('request');
    const restarted = createGeminiMiddleware({ privateDir, fetcher: fetcher as typeof fetch, now: () => time });
    server.on('request', (req, res) => { void restarted(req, res, () => res.end()); });
    csrf = (await (await fetch(`${origin}/api/gemini/status`)).json()).csrf;
    expect((await post('search', { query: 'Otra alabanza', consent: true })).status).toBe(429);
    time += 86400000;
    expect((await post('search', { query: 'Otro día', consent: true })).status).toBe(200);
  });
  it('does not expose upstream errors, retry automatically, or claim success for unavailable APIs', async () => {
    await configure(); fetcher.mockImplementation(async () => new Response(fakeKey, { status: 403 }));
    const response = await post('search', { query: 'Una alabanza', consent: true });
    expect(response.status).toBe(502); expect(await response.text()).not.toContain(fakeKey);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect((await (await fetch(`${origin}/api/gemini/status`)).json()).used).toBe(1);
  });
  it('times out and releases the lock', async () => {
    await configure();
    fetcher.mockImplementation((_url, options) => new Promise((_resolve, reject) => { options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }); }));
    const response = await post('search', { query: 'Una alabanza', consent: true });
    expect(response.status).toBe(502); expect(await response.text()).toContain('demasiado');
    expect((await configure()).status).toBe(200);
  });
  it('labels ungrounded answers honestly and rejects blocked or malformed responses', () => {
    expect(normalizeGeminiResponse({ candidates: [{ content: { parts: [{ text: 'No se pudo verificar.' }] } }] }, DEFAULT_GEMINI_MODEL).grounded).toBe(false);
    expect(() => normalizeGeminiResponse({ candidates: [{ finishReason: 'SAFETY' }] }, DEFAULT_GEMINI_MODEL)).toThrow();
    expect(() => normalizeGeminiResponse({}, DEFAULT_GEMINI_MODEL)).toThrow();
  });
});
