import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createServer, get } from 'node:http';
import type { Server } from 'node:http';
import { createPresentationsMiddleware } from '../server/presentations';
import { PresentationError } from '../server/powerpoint';

let server: Server; let origin: string; let csrf: string; let convert: ReturnType<typeof vi.fn>;
const post = (headers = {}, body = Buffer.from('test fixture')) => fetch(`${origin}/api/presentations/convert`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/octet-stream', 'X-Lumen-Format': 'pptx', 'X-Lumen-CSRF': csrf, ...headers }, body });
beforeEach(async () => {
  convert = vi.fn(async () => ({ slides: [{ number: 1, data: 'fixture' }], warnings: [] }));
  const middleware = createPresentationsMiddleware({ convert, status: async () => ({ available: true, soffice: '', pdftoppm: '', pdfinfo: '', sandbox: '' }) });
  server = createServer((req, res) => { void middleware(req, res, () => { res.writeHead(404); res.end(); }); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const response = await fetch(`${origin}/api/presentations/status`); expect(response.headers.get('cache-control')).toBe('no-store'); csrf = (await response.json()).csrf;
});
afterEach(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); });
it('requires the local origin, CSRF, correct format and content type', async () => {
  expect((await post({ Origin: 'https://evil.test' })).status).toBe(403);
  expect((await post({ 'X-Lumen-CSRF': '' })).status).toBe(403);
  expect((await post({ 'X-Lumen-Format': 'pptm' })).status).toBe(415);
  expect((await post({ 'Content-Type': 'text/plain' })).status).toBe(415);
  const rebinding = await new Promise<number | undefined>((resolve, reject) => get(`${origin}/api/presentations/status`, { headers: { Host: 'evil.test:4173' } }, response => { response.resume(); resolve(response.statusCode); }).on('error', reject));
  expect(rebinding).toBe(403); expect(convert).not.toHaveBeenCalled();
});
it('passes only uploaded bytes to the converter and never caches converted documents', async () => {
  const response = await post(); expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('no-store');
  expect(convert.mock.calls[0][0]).toEqual(Buffer.from('test fixture'));
});
it('serializes jobs and unlocks after converter failure', async () => {
  let release!: () => void;
  convert.mockImplementation(async () => { await new Promise<void>(resolve => { release = resolve; }); throw new PresentationError('Archivo no compatible.'); });
  const first = post(); await vi.waitFor(() => expect(convert).toHaveBeenCalledTimes(1));
  expect((await post()).status).toBe(409); release(); expect((await first).status).toBe(422);
  convert.mockResolvedValue({ slides: [], warnings: [] }); expect((await post()).status).toBe(200);
});
it('aborts conversion when the operator cancels and hides internal errors', async () => {
  let aborted = false;
  convert.mockImplementation(async (_bytes, signal) => new Promise((_resolve, reject) => { signal.addEventListener('abort', () => { aborted = true; reject(new Error('internal private information')); }, { once: true }); }));
  const controller = new AbortController();
  const request = fetch(`${origin}/api/presentations/convert`, { method: 'POST', signal: controller.signal, headers: { Origin: origin, 'Content-Type': 'application/octet-stream', 'X-Lumen-Format': 'pptx', 'X-Lumen-CSRF': csrf }, body: 'fixture' }).catch(() => null);
  await vi.waitFor(() => expect(convert).toHaveBeenCalledOnce()); controller.abort(); await request;
  await vi.waitFor(() => expect(aborted).toBe(true));
  convert.mockRejectedValue(new Error('internal private information'));
  const response = await post(); expect(await response.text()).not.toContain('internal private information');
});
