import { useState } from 'react';
import { Pause, Play, Timer } from 'lucide-react';
import { autoplaySchema } from '../core/model';
import type { ServiceItem } from '../core/model';
import type { PresentationAutoplayController } from '../core/usePresentationAutoplay';
import './autoplay.css';

type Props = { serviceId: string; item: ServiceItem; hasControl: boolean; controller: PresentationAutoplayController };
export function PresentationAutoplay({ serviceId, item, hasControl, controller }: Props) {
  const [seconds, setSeconds] = useState(String(item.autoplay?.seconds ?? 8));
  const [loop, setLoop] = useState(item.autoplay?.loop ?? false);
  const { run, saving, remaining, notice } = controller;
  const running = run?.serviceId === serviceId && run.itemId === item.id;
  const displayedSeconds = running ? String(run.settings.seconds) : seconds;
  const displayedLoop = running ? run.settings.loop : loop;
  const valid = autoplaySchema.safeParse({ seconds: Number(seconds), loop }).success;
  const eligible = controller.canStart(item);
  const message = notice?.serviceId === serviceId && notice.itemId === item.id ? notice.message : '';
  return <section className="presentation-autoplay" aria-label="Avance automático">
    <div className="autoplay-heading"><Timer size={18} /><strong>Avance automático</strong><span className={running ? 'autoplay-running' : ''}>{running ? 'EN MARCHA' : 'MANUAL'}</span></div>
    <div className="autoplay-fields"><label>Cambiar cada (segundos)<input type="number" min="2" max="600" step="1" value={displayedSeconds} disabled={running || saving || !hasControl} onChange={event => setSeconds(event.target.value)} /></label><label className="autoplay-loop"><input type="checkbox" checked={displayedLoop} disabled={running || saving || !hasControl} onChange={event => setLoop(event.target.checked)} />Repetir al terminar</label></div>
    <div className="autoplay-actions">{running ? <button className="button primary" onClick={() => controller.pause()}><Pause size={15} />Pausar automático</button> : <button className="button primary" disabled={!valid || !eligible || saving} onClick={() => void controller.start(serviceId, item.id, { seconds: Number(seconds), loop })}><Play size={15} />{saving ? 'Guardando…' : 'Iniciar avance automático'}</button>}<span className="autoplay-status" role="status">{running ? `Próximo cambio en ${remaining} s` : message}</span></div>
    {!valid && <p role="alert">Elige un número entero entre 2 y 600 segundos.</p>}
    <p className="autoplay-hint">{!eligible ? 'Abre la proyección y proyecta una diapositiva de esta presentación para iniciar. Se necesitan al menos dos diapositivas.' : 'Empieza desde la diapositiva que está al aire. El tiempo y la repetición se guardan al iniciar.'} Puedes cambiar de sección o preparar otro contenido sin interrumpirla. Activa Repetir al terminar para continuar en ciclo. Al pausar, deja la diapositiva en pantalla. Mantén Lumen y la salida abiertos, y el equipo despierto.</p>
  </section>;
}
