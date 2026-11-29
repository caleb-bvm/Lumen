import { useEffect, useRef, useState } from 'react';
import { autoplaySchema } from './model';
import type { AutoplaySettings, Cue, Service, ServiceItem, Snapshot } from './model';
import { nextPresentationCue } from './autoplay';
import { db } from './db';

type Run = { serviceId: string; itemId: string; settings: AutoplaySettings };
type Props = {
  services: Service[]; snapshot: Snapshot; connected: boolean; hasControl: boolean;
  stopRef: { current: () => void };
  onAdvance: (cue: Cue, run: Run, signal: AbortSignal) => Promise<boolean>;
};
const canRun = (props: Props, item?: ServiceItem) => props.hasControl && props.connected && props.snapshot.mode === 'live'
  && item?.type === 'presentation' && item.cues.length > 1 && !item.cues.some(cue => cue.nativePowerPoint)
  && item.cues.some(cue => cue.id === props.snapshot.cue.id);
const findItem = (props: Props, run: Run) => props.services.find(service => service.id === run.serviceId)?.items.find(item => item.id === run.itemId);

// Owned by App, not by the currently visible page or preview selection.
export function usePresentationAutoplay(props: Props) {
  const [run, setRun] = useState<Run>();
  const [saving, setSaving] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [notice, setNotice] = useState<{ serviceId: string; itemId: string; message: string }>();
  const latest = useRef(props); latest.current = props;
  const active = useRef<Run | undefined>(undefined);
  const generation = useRef(0);
  const pending = useRef<AbortController | undefined>(undefined);
  const mounted = useRef(true);
  const pause = (message = 'Avance automático pausado.') => {
    generation.current++; pending.current?.abort();
    const previous = active.current; active.current = undefined;
    setRun(undefined); setRemaining(0);
    if (previous) setNotice({ ...previous, message });
  };
  const pauseRef = useRef(pause); pauseRef.current = pause;
  useEffect(() => {
    mounted.current = true;
    const stop = () => pauseRef.current(); props.stopRef.current = stop;
    return () => {
      mounted.current = false; active.current = undefined; generation.current++; pending.current?.abort();
      if (props.stopRef.current === stop) props.stopRef.current = () => {};
    };
  }, [props.stopRef]);
  const item = run ? findItem(props, run) : undefined;
  const eligible = !!run && canRun(props, item);
  useEffect(() => {
    if (run && !eligible) pauseRef.current('Automático detenido: revisa la salida y vuelve a iniciarlo.');
  }, [run, eligible]);
  useEffect(() => {
    if (!run || !eligible) return;
    const due = Date.now() + run.settings.seconds * 1000;
    setRemaining(run.settings.seconds);
    const countdown = setInterval(() => setRemaining(Math.max(0, Math.ceil((due - Date.now()) / 1000))), 250);
    const timer = setTimeout(async () => {
      if (active.current !== run) return;
      const current = latest.current;
      const currentItem = findItem(current, run);
      if (!currentItem || !canRun(current, currentItem)) { pauseRef.current(); return; }
      const next = nextPresentationCue(currentItem, current.snapshot.cue.id, run.settings.loop);
      if (!next) { pauseRef.current('Presentación terminada. Se conserva la última diapositiva.'); return; }
      const request = new AbortController(); pending.current = request;
      try {
        const sent = await current.onAdvance(next, run, request.signal);
        if (!sent && !request.signal.aborted && active.current === run) pauseRef.current('Automático detenido: no se pudo enviar la diapositiva.');
      } catch {
        if (!request.signal.aborted && active.current === run) pauseRef.current('Automático detenido: no se pudo enviar la diapositiva.');
      }
      // A late browser timer advances once, never skips slides to catch up.
      // The next interval starts when the output snapshot changes.
    }, run.settings.seconds * 1000);
    return () => { clearTimeout(timer); clearInterval(countdown); };
  }, [run, eligible, props.snapshot.sequence]);

  async function start(serviceId: string, itemId: string, settings: AutoplaySettings) {
    const parsed = autoplaySchema.safeParse(settings);
    const proposed = { serviceId, itemId, settings };
    if (!parsed.success || saving || !canRun(latest.current, findItem(latest.current, proposed))) return;
    pause();
    const attempt = ++generation.current; setSaving(true); setNotice(undefined);
    try {
      await db.transaction('rw', db.services, async () => {
        const service = await db.services.get(serviceId);
        if (!service || !service.items.some(item => item.id === itemId)) throw new Error('Presentación no disponible');
        await db.services.put({ ...service, updatedAt: Date.now(), items: service.items.map(item => item.id === itemId ? { ...item, autoplay: parsed.data } : item) });
      });
      if (!mounted.current || attempt !== generation.current || !canRun(latest.current, findItem(latest.current, proposed))) return;
      active.current = proposed; setRun(proposed);
    } catch {
      if (mounted.current && attempt === generation.current) setNotice({ serviceId, itemId, message: 'No se pudo guardar el tiempo. Inténtalo de nuevo.' });
    } finally { if (mounted.current) setSaving(false); }
  }
  return { run, item, remaining, notice, saving, start, pause, canStart: (item: ServiceItem) => !!canRun(props, item) };
}
export type PresentationAutoplayController = ReturnType<typeof usePresentationAutoplay>;
