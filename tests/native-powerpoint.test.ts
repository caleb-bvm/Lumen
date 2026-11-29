import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initialSnapshot } from '../src/core/presentation';
import { THEMES } from '../src/core/model';

const code = 'a'.repeat(64), computerId = 'b'.repeat(32), deckId = 'c'.repeat(64);
const baseStatus = { protocol: 1, helperRevision: 2, monitorId: 'projector', computerId, monitors: [{ id: 'projector', label: 'Proyector', primary: false }], visible: false, deckId: '', slide: 0, click: 0, clickCount: 0 };
const cue = { id: 'native-cue', type: 'image' as const, label: 'Diapositiva 1', text: '', subtitle: '', nativePowerPoint: { computerId, deckId, slide: 1 } };
let bridge: typeof import('../src/core/nativePowerPoint');
let fetcher: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers();
  const store = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => store.get(key), setItem: (key: string, value: string) => store.set(key, value) });
  fetcher = vi.fn(async () => new Response(JSON.stringify(baseStatus), { status: 200 })); vi.stubGlobal('fetch', fetcher);
  bridge = await import('../src/core/nativePowerPoint');
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });
it('requires explicit pairing, never sends credentials in URLs and targets only loopback', async () => {
  await expect(bridge.connectNative('not-a-code')).rejects.toThrow('64'); expect(fetcher).not.toHaveBeenCalled();
  await bridge.connectNative(code);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('http://127.0.0.1:47631/connect'); expect(url).not.toContain(code);
  expect(options.credentials).toBe('omit'); expect(options.method).toBe('POST');
  expect(options.headers).toMatchObject({ 'X-Lumen-Token': code, 'Content-Type': 'application/json' });
  expect(bridge.savedNativeCode()).toBe(code);
});
it('requires the right computer and a selected monitor before native playback', async () => {
  await bridge.connectNative(code);
  const before = initialSnapshot('test'); const next = { ...before, cue, mode: 'live' as const };
  await expect(bridge.syncNativeOutput(next, before)).rejects.toThrow('Selecciona la pantalla');
  bridge.selectNativeMonitor('projector');
  await expect(bridge.syncNativeOutput({ ...next, cue: { ...cue, nativePowerPoint: { ...cue.nativePowerPoint, computerId: 'f'.repeat(32) } } }, before)).rejects.toThrow('otra instalación');
  expect(fetcher).toHaveBeenCalledTimes(1);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ ...baseStatus, visible: true, deckId, slide: 1 })));
  await bridge.syncNativeOutput(next, before);
  const options = fetcher.mock.calls.at(-1)![1] as RequestInit;
  expect(JSON.parse(options.body as string)).toEqual({ action: 'show', deckId, slide: 1, monitor: 'projector' });
});
it('normal content never contacts the helper and confirmed disconnect permits returning to Bible', async () => {
  const initial = initialSnapshot('test'); await bridge.syncNativeOutput(initial, initial); expect(fetcher).not.toHaveBeenCalled();
  await bridge.connectNative(code); await bridge.disconnectNative();
  expect(bridge.savedNativeCode()).toBe(''); const count = fetcher.mock.calls.length;
  await bridge.syncNativeOutput(initial, { ...initial, cue }); expect(fetcher).toHaveBeenCalledTimes(count);
});
it('rejects a failed command without retrying or silently hiding uncertainty', async () => {
  await bridge.connectNative(code); bridge.selectNativeMonitor('projector');
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: 'PowerPoint ocupado' }), { status: 400 }));
  await expect(bridge.nativeCommand('next')).rejects.toThrow('ocupado');
  expect(bridge.getNativeState().ready).toBe(false);
  await vi.advanceTimersByTimeAsync(20000); expect(fetcher).toHaveBeenCalledTimes(2);
  await expect(bridge.nativeCommand('next')).rejects.toThrow(); expect(fetcher).toHaveBeenCalledTimes(2);
});
it('serializes commands, maps physical slide numbers and refuses another deck', async () => {
  await bridge.connectNative(code);
  fetcher.mockImplementation(async () => new Response(JSON.stringify({ ...baseStatus, visible: true, deckId, slide: 3, click: 1, clickCount: 2 })));
  const third = { ...cue, id: 'third', nativePowerPoint: { ...cue.nativePowerPoint, slide: 3 } };
  expect(await bridge.advanceNative(1, [cue, third])).toEqual(third);
  await expect(bridge.advanceNative(1, [cue])).rejects.toThrow('no coincide');
  expect(bridge.getNativeState().ready).toBe(false);
  expect(JSON.parse((fetcher.mock.calls.at(-1)![1] as RequestInit).body as string).action).toBe('black');
  await bridge.connectNative(code);
  fetcher.mockImplementation(async () => new Response(JSON.stringify(baseStatus)));
  const first = bridge.nativeCommand('hide'); const second = bridge.nativeCommand('black');
  await Promise.all([first, second]);
  const actions = fetcher.mock.calls.slice(-2).map(call => JSON.parse((call[1] as RequestInit).body as string).action);
  expect(actions).toEqual(['hide', 'black']);
  const ids = fetcher.mock.calls.map(call => (call[1] as RequestInit).headers as Record<string, string>).map(headers => headers['X-Lumen-Request']);
  expect(new Set(ids).size).toBe(ids.length);
});
it('does not change PPTX into static output when helper communication fails', async () => {
  await bridge.connectNative(code);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ ...baseStatus, visible: true, deckId, slide: 1 })));
  await bridge.nativeCommand('show', { deckId, slide: 1, monitor: 'projector' });
  fetcher.mockRejectedValueOnce(new TypeError('Network failed'));
  const previous = { ...initialSnapshot('test'), cue, theme: THEMES[0], mode: 'live' as const };
  await expect(bridge.syncNativeOutput(initialSnapshot('test'), previous)).rejects.toThrow('No se pudo confirmar');
  expect(bridge.getNativeState().error).toContain('Esc');
});
it('checks native file types and upload size locally', async () => {
  await bridge.connectNative(code);
  await expect(bridge.importNativePowerPoint(new File(['not a presentation'], 'Bad.pdf'))).rejects.toThrow('.pptx');
  await expect(bridge.importNativePowerPoint(new File([], 'Empty.pptx'))).rejects.toThrow('.pptx');
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('requires an updated helper and never reports a hidden or misplaced slideshow as successfully shown', async () => {
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ ...baseStatus, helperRevision: 1 })));
  await expect(bridge.connectNative(code)).rejects.toThrow('Actualiza el auxiliar');
  expect(bridge.getNativeState().ready).toBe(false);
  await bridge.connectNative(code);
  await expect(bridge.nativeCommand('show', { deckId, slide: 1, monitor: 'projector' })).rejects.toThrow('no confirmó');
  expect(bridge.getNativeState().ready).toBe(false);
  await bridge.connectNative(code);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ ...baseStatus, visible: true, deckId, slide: 1, monitorId: 'other-monitor' })));
  await expect(bridge.nativeCommand('show', { deckId, slide: 1, monitor: 'projector' })).rejects.toThrow('no confirmó');
});
