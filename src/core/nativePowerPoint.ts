import { z } from 'zod';
import { useSyncExternalStore } from 'react';
import { nativeDeckSchema } from './model';
import type { Cue, NativeDeck, Snapshot } from './model';

// Fixed loopback address: no user-provided URL or remote file path is executed.
export const NATIVE_URL = 'http://127.0.0.1:47631';
const statusSchema = z.object({
  protocol: z.literal(1), computerId: z.string().regex(/^[a-f0-9]{32}$/),
  helperRevision: z.number().int().nonnegative().default(1), monitorId: z.string().default(''),
  monitors: z.array(z.object({ id: z.string().max(100), label: z.string().max(200), primary: z.boolean() })).min(1).max(32),
  visible: z.boolean(), black: z.boolean().default(false), deckId: z.string(), slide: z.number().int().nonnegative(), click: z.number().int(), clickCount: z.number().int().nonnegative(),
});
export type NativeStatus = z.infer<typeof statusSchema>;
type State = { ready: boolean; busy: boolean; error: string; status?: NativeStatus; monitor: string };
let state: State = { ready: false, busy: false, error: '', monitor: '' };
const listeners = new Set<() => void>();
const emit = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
export const getNativeState = () => state;
export const useNativePowerPoint = () => useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, getNativeState);
const stored = (name: string) => { try { return sessionStorage.getItem(name) ?? ''; } catch { return ''; } };
const remember = (name: string, value: string) => { try { sessionStorage.setItem(name, value); } catch { /* pairing still works for this session */ } };
export const savedNativeCode = () => stored('lumen-native-code');
let token = ''; let client = ''; let timer: ReturnType<typeof setInterval> | undefined;
let pending = 0; let queue: Promise<unknown> = Promise.resolve(); let safeInactive = false;
export class NativePowerPointError extends Error {}

async function request(path: string, body?: unknown, file?: File, timeoutMs = 10000): Promise<unknown> {
  if (!token) throw new NativePowerPointError('Conecta el auxiliar de PowerPoint en Presentaciones antes de proyectar este PPTX.');
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${NATIVE_URL}${path}`, {
      method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', signal: controller.signal,
      headers: { 'Content-Type': file ? 'application/octet-stream' : 'application/json', 'X-Lumen-Token': token, 'X-Lumen-Client': client, 'X-Lumen-Request': crypto.randomUUID() },
      body: file ?? JSON.stringify(body ?? {}),
    });
    const raw = await response.json().catch(() => null);
    if (!response.ok) throw new NativePowerPointError(typeof raw?.error === 'string' ? raw.error.slice(0, 500) : 'El auxiliar rechazó la operación. Revisa su ventana en Windows.');
    return raw;
  } catch (error) {
    if (error instanceof NativePowerPointError) throw error;
    throw new NativePowerPointError('No se pudo confirmar la operación con PowerPoint. Revisa el auxiliar y el permiso de red local del navegador. No se repitió la orden. Si sigue visible, pulsa Esc en PowerPoint antes de continuar.');
  } finally { clearTimeout(timeout); }
}
function update(raw: unknown) { const status = statusSchema.parse(raw); safeInactive = !status.visible; emit({ status, ready: true, error: '' }); return status; }
async function exclusive<T>(work: () => Promise<T>): Promise<T> {
  pending++; emit({ busy: true });
  const result = queue.then(work).catch(error => {
    const message = error instanceof Error ? error.message : 'No se pudo controlar PowerPoint.';
    safeInactive = false; emit({ ready: false, error: message }); throw new NativePowerPointError(message);
  }).finally(() => { pending--; emit({ busy: pending > 0 }); });
  queue = result.catch(() => {});
  return result;
}
export async function connectNative(code: string) {
  if (!/^[a-f0-9]{64}$/i.test(code.trim())) throw new NativePowerPointError('Copia el código completo que muestra el auxiliar de Windows (64 caracteres).');
  token = code.trim().toLowerCase(); client = stored('lumen-native-client') || crypto.randomUUID();
  remember('lumen-native-client', client);
  await exclusive(async () => {
    const status = update(await request('/connect'));
    if (status.helperRevision < 2) throw new NativePowerPointError('Actualiza el auxiliar de Windows: descarga el ZIP nuevo de esta página, extrae todo en otra carpeta, cierra el auxiliar anterior y abre el nuevo. Después pega su nuevo código.');
    remember('lumen-native-code', token);
  });
  emit({ monitor: stored('lumen-native-monitor') });
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    if (pending || !state.ready) return;
    // Status never advances slides or restarts a stopped show.
    void exclusive(async () => { update(await request('/status')); }).catch(() => {});
  }, 2000);
}
export function selectNativeMonitor(id: string) { emit({ monitor: id }); remember('lumen-native-monitor', id); }
export async function disconnectNative() {
  await exclusive(async () => { update(await request('/disconnect')); });
  clearInterval(timer); token = ''; remember('lumen-native-code', ''); emit({ ready: false, status: undefined, error: '', monitor: '' });
}
export async function nativeCommand(action: 'show' | 'hide' | 'black' | 'next' | 'previous' | 'stop' | 'check', data: Record<string, unknown> = {}) {
  if (!state.ready) throw new NativePowerPointError(state.error || 'Conecta PowerPoint en Presentaciones.');
  return exclusive(async () => {
    if (!state.ready) throw new NativePowerPointError('Vuelve a conectar el auxiliar antes de enviar otra orden.');
    const status = update(await request('/command', { action, ...data }));
    if (action === 'show' && (!status.visible || status.black || status.deckId !== data.deckId || status.slide !== data.slide || status.monitorId !== data.monitor)) {
      throw new NativePowerPointError('PowerPoint no confirmó la diapositiva visible en el proyector elegido. Revisa la ventana del auxiliar y la pantalla seleccionada; no se repitió la orden.');
    }
    if ((action === 'hide' || action === 'stop') && status.visible) throw new NativePowerPointError('PowerPoint sigue visible: no se confirmó el cambio de salida. Revisa Windows antes de continuar.');
    return status;
  });
}
function requireDeck(deck: NativeDeck) {
  if (!state.ready) throw new NativePowerPointError('Conecta el auxiliar de PowerPoint en Presentaciones.');
  if (state.status?.computerId !== deck.computerId) throw new NativePowerPointError('Este PPTX pertenece a otra instalación del auxiliar. Vuelve a importar el archivo original en esta Windows y añádelo al culto.');
  if (!state.status.monitors.some(monitor => monitor.id === state.monitor)) throw new NativePowerPointError('Selecciona la pantalla del proyector en Presentaciones → PowerPoint con efectos.');
}
export async function syncNativeOutput(next: Snapshot, previous: Snapshot) {
  const native = next.cue.nativePowerPoint;
  if (native) {
    requireDeck(native);
    if (next.mode !== 'live') { await nativeCommand('black'); return; }
    await nativeCommand('show', { deckId: native.deckId, slide: native.slide, monitor: state.monitor });
  } else if ((previous.cue.nativePowerPoint && !safeInactive) || state.status?.visible) {
    // Native window covers a black browser stage. Hide it before sending Bible/text.
    // A failed command holds the old snapshot instead of falsely claiming success.
    await nativeCommand('hide');
  }
}
export async function checkNativePresentation(deck: NativeDeck) { requireDeck(deck); await nativeCommand('check', { deckId: deck.deckId }); }
export async function advanceNative(direction: number, cues: Cue[]) {
  const status = await nativeCommand(direction > 0 ? 'next' : 'previous');
  const cue = cues.find(cue => cue.nativePowerPoint?.deckId === status.deckId && cue.nativePowerPoint?.slide === status.slide);
  if (!cue) {
    const message = 'La diapositiva de PowerPoint no coincide con este culto. Revisa el proyector, reconecta y vuelve a importar la presentación.';
    try { await nativeCommand('black'); }
    catch { throw new NativePowerPointError(`${message} No se confirmó el negro: pulsa Esc en PowerPoint.`); }
    safeInactive = false; emit({ ready: false, error: message });
    throw new NativePowerPointError(message);
  }
  return cue;
}
const importedSchema = z.object({ nativePowerPoint: nativeDeckSchema, slides: z.array(z.object({ number: z.number().int().min(1).max(80), data: z.string().max(12 * 1024 * 1024) })).min(1).max(80), warnings: z.array(z.string().max(500)).max(20) });
export async function importNativePowerPoint(file: File) {
  if (!state.ready) throw new NativePowerPointError('Conecta primero el auxiliar de Windows.');
  if (!/\.pptx$/i.test(file.name) || !file.size || file.size > 250 * 1024 * 1024) throw new NativePowerPointError('Selecciona un .pptx de hasta 250 MB.');
  if (state.status?.visible) throw new NativePowerPointError('Vuelve a un texto o PDF antes de importar otro PowerPoint.');
  return exclusive(async () => importedSchema.parse(await request('/import', undefined, file, 120000)));
}
