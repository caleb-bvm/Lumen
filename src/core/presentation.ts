import { useCallback, useEffect, useRef, useState } from 'react';
import { db, getSnapshot, sessionId as getSessionId, workspaceName } from './db';
import { acceptSnapshot, snapshotSchema, THEMES } from './model';
import type { Snapshot, Cue, Theme } from './model';
import { MicrosoftError, microsoftToken, previewUrl, READ_SCOPES } from './webPowerPoint';
import { loadConfig } from './config';
import { advanceNative, nativeCommand, NativePowerPointError, syncNativeOutput } from './nativePowerPoint';

export const blankCue: Cue = { id: 'blank', label: 'Sin contenido', text: '', subtitle: '', type: 'text' };
export const initialSnapshot = (sessionId: string): Snapshot => ({ protocol: 1, sessionId, sequence: 0, cue: blankCue, theme: THEMES[0], mode: 'black', mediaPlaying: true, updatedAt: Date.now() });
export const channelName = (id: string) => `lumen-output-${id}`;
/** Last projector window opened by this panel (same origin), used to hand it a live mirror stream. */
export const outputWindowRef: { current: Window | null } = { current: null };

export function useController() {
  const [id] = useState(getSessionId);
  const current = useRef(initialSnapshot(id));
  const [snapshot, setSnapshot] = useState(current.current);
  const [connected, setConnected] = useState(false);
  const [ackSequence, setAckSequence] = useState(-1);
  const [hasControl, setHasControl] = useState(false);
  const [error, setError] = useState('');
  const lastSeen = useRef(0); const channel = useRef<BroadcastChannel | null>(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    let disposed = false; let release: (() => void) | undefined;
    const claim = async () => {
      const saved = await getSnapshot(id); if (disposed) return;
      if (saved && snapshotSchema.safeParse(saved).success) { current.current = saved; setSnapshot(saved); }
      setHasControl(true);
      await new Promise<void>(resolve => { release = resolve; if (disposed) resolve(); });
    };
    if (navigator.locks) void navigator.locks.request(`lumen-controller-${id}`, { ifAvailable: true }, async lock => { if (lock) await claim(); else if (!disposed) setError('Ya hay un panel controlando la salida. Cierra el otro panel y recarga este.'); });
    else setError('Este navegador no admite el bloqueo de control. Abre Lumen en Chrome o Edge.');
    return () => { disposed = true; release?.(); };
  }, [id]);

  useEffect(() => {
    const bus = new BroadcastChannel(channelName(id)); channel.current = bus;
    bus.onmessage = event => {
      const data = event.data;
      if (data?.sessionId !== id) return;
      if (data.type === 'READY' || data.type === 'HEARTBEAT' || data.type === 'ACK') {
        lastSeen.current = Date.now(); setConnected(true);
        if (data.type === 'ACK' && Number.isInteger(data.sequence) && data.sequence <= current.current.sequence) setAckSequence(data.sequence);
        if (data.type === 'READY' || (data.type === 'HEARTBEAT' && data.sequence < current.current.sequence)) bus.postMessage({ type: 'SNAPSHOT', snapshot: current.current });
      }
    };
    const timer = setInterval(() => setConnected(Date.now() - lastSeen.current < 3500), 1000);
    return () => { clearInterval(timer); bus.close(); channel.current = null; };
  }, [id]);

  const send = useCallback((patch: Partial<Pick<Snapshot, 'cue' | 'theme' | 'mode' | 'mediaPlaying'>>, signal?: AbortSignal, nativeStep?: { direction: number; cues: Cue[] }) => {
    if (!hasControl || signal?.aborted) return Promise.resolve(false);
    const result = queue.current.then(async () => {
      if (signal?.aborted) return false;
      if (nativeStep && (!current.current.cue.nativePowerPoint || current.current.mode !== 'live')) return false;
      const next = snapshotSchema.parse({ ...current.current, ...patch, sequence: current.current.sequence + 1, updatedAt: Date.now() });
      if (next.mode === 'live' && next.cue.mediaId && !next.cue.nativePowerPoint && !await db.media.get(next.cue.mediaId)) {
        setError('No se encuentra el archivo de esta diapositiva en este navegador. Vuelve a importar el archivo y añádelo al culto antes de proyectarlo.');
        return false;
      }
      if (next.cue.nativePowerPoint && next.mode === 'live' && !connected) throw new NativePowerPointError('Abre la salida de Lumen en el proyector antes de iniciar PowerPoint. Así podrás volver a Biblia o PDF.');
      const web = next.cue.webPowerPoint;
      if (next.mode === 'live' && web?.source === 'onedrive-business' && !web.embedUrl && web.driveId && web.itemId) {
        // Work/school files: Microsoft gives a short-lived address, so it is requested on every projection.
        const { microsoftClientId } = await loadConfig();
        if (!microsoftClientId) throw new MicrosoftError('Falta el ID de aplicación de Microsoft en lumen-config.json.');
        const embedUrl = await previewUrl(await microsoftToken(microsoftClientId, READ_SCOPES), { driveId: web.driveId, itemId: web.itemId });
        next.cue = { ...next.cue, webPowerPoint: { ...web, embedUrl } };
      }
      if (nativeStep) next.cue = await advanceNative(nativeStep.direction, nativeStep.cues);
      else await syncNativeOutput(next, current.current);
      if (signal?.aborted) return false;
      try {
        await db.transaction('rw', db.state, async () => {
          signal?.throwIfAborted();
          await db.state.put({ id: `live-${id}`, value: next });
          signal?.throwIfAborted();
        });
      } catch (error) {
        // Physical PowerPoint may have moved already. Never leave an unrecorded
        // native frame live if browser storage fails after the command succeeds.
        if (next.cue.nativePowerPoint) {
          try { await nativeCommand('black'); }
          catch { throw new NativePowerPointError('Falló el guardado y no se pudo confirmar el negro de PowerPoint. Revisa el proyector y pulsa Esc en PowerPoint antes de continuar.'); }
          throw new NativePowerPointError('No se pudo guardar el estado. PowerPoint quedó en negro por seguridad. Revisa el espacio disponible y vuelve a proyectar.');
        }
        throw error;
      }
      if (signal?.aborted) return false;
      current.current = next; setSnapshot(next); channel.current?.postMessage({ type: 'SNAPSHOT', snapshot: next });
      return true;
    }).catch(error => { if (!signal?.aborted) setError(error instanceof NativePowerPointError || error instanceof MicrosoftError ? error.message : 'No se pudo guardar el estado de salida. Revisa el espacio disponible.'); return false; });
    queue.current = result.then(() => {});
    return result;
  }, [hasControl, id, connected]);

  const openOutput = useCallback(() => {
    const output = window.open(`${location.origin}/?output=${encodeURIComponent(id)}&ws=${encodeURIComponent(workspaceName)}`, `lumen-${id}`, 'popup,width=1280,height=720');
    outputWindowRef.current = output;
    if (!output) { setError('El navegador bloqueó la ventana. Permite ventanas emergentes para Lumen y vuelve a abrirla.'); return; }
    output.focus();
  }, [id]);
  return { snapshot, connected, ackSequence, hasControl, error, setError, send, openOutput, stepNative: (direction: number, cues: Cue[]) => send({}, undefined, { direction, cues }), take: (cue: Cue, theme: Theme, signal?: AbortSignal) => send({ cue, theme, mode: 'live', mediaPlaying: true }, signal) };
}

export function useOutput(id: string) {
  const [snapshot, setSnapshot] = useState(initialSnapshot(id)); const current = useRef<Snapshot | null>(null);
  useEffect(() => {
    let disposed = false; const bus = new BroadcastChannel(channelName(id));
    const apply = (candidate: unknown) => {
      const accepted = acceptSnapshot(current.current, candidate, id);
      if (accepted) { current.current = accepted; setSnapshot(accepted); }
      if (current.current) bus.postMessage({ type: 'ACK', sessionId: id, sequence: current.current.sequence });
    };
    bus.onmessage = e => { if (e.data?.type === 'SNAPSHOT') apply(e.data.snapshot); };
    let reading = false;
    const recoverSaved = async () => {
      if (reading || disposed) return;
      reading = true;
      try { const saved = await getSnapshot(id); if (!disposed && saved) apply(saved); }
      catch { /* Retry on the next heartbeat after a transient storage failure. */ }
      finally { reading = false; }
    };
    void recoverSaved();
    bus.postMessage({ type: 'READY', sessionId: id });
    const timer = setInterval(() => {
      bus.postMessage({ type: 'HEARTBEAT', sessionId: id, sequence: current.current?.sequence ?? -1 });
      void recoverSaved();
    }, 1000);
    return () => { disposed = true; clearInterval(timer); bus.close(); };
  }, [id]);
  return snapshot;
}
