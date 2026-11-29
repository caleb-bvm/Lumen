import type { Cue, Service, ServiceItem } from './model';
import { uid } from './model';

export const DESIGNS: { id: string; name: string; purpose: string; layout: NonNullable<Cue['layout']>; overline: string; title: string; body: string }[] = [
  { id: 'welcome', name: 'Bienvenida', purpose: 'Recibe a tu comunidad', layout: 'cover', overline: 'BIENVENIDOS A CASA', title: 'Hay un lugar para ti.', body: 'Qué alegría compartir este día juntos.' },
  { id: 'message', name: 'Mensaje de hoy', purpose: 'Presenta la predicación', layout: 'editorial', overline: 'EL MENSAJE DE HOY', title: 'Una fe que se vive.', body: 'Nombre del predicador' },
  { id: 'speaker', name: 'Presentar a alguien', purpose: 'Rótulo en la parte inferior', layout: 'lower-third', overline: 'HOY NOS ACOMPAÑA', title: 'Nombre del invitado', body: 'Ministerio o función' },
  { id: 'event', name: 'Próximo encuentro', purpose: 'Anuncia lo que viene', layout: 'editorial', overline: 'AGENDA DE LA COMUNIDAD', title: 'Nos volvemos a encontrar.', body: 'Fecha · Hora · Lugar' },
  { id: 'prayer', name: 'Tiempo de oración', purpose: 'Un momento para compartir', layout: 'cover', overline: 'JUNTOS EN ORACIÓN', title: 'No caminas solo.', body: 'Acompañémonos en fe y esperanza.' },
  { id: 'closing', name: 'Despedida', purpose: 'Cierra con un mensaje', layout: 'cover', overline: 'GRACIAS POR ESTAR AQUÍ', title: 'Lleva la luz contigo.', body: 'Nos vemos en nuestro próximo encuentro.' },
];
export function designItem(design: typeof DESIGNS[number], title: string, body: string, overline: string, church: string): ServiceItem {
  return { id: uid(), title: title.trim().slice(0, 200), type: 'text', cues: [{ id: uid(), label: design.name, text: [title.trim(), body.trim()].filter(Boolean).join('\n'), subtitle: church, overline, layout: design.layout, type: 'text' }] };
}
export function schedule(service: Service) {
  let elapsed = 0; let unknown = false;
  const base = service.startTime ? Number(service.startTime.slice(0, 2)) * 60 + Number(service.startTime.slice(3)) : null;
  const rows = service.items.map(item => {
    const minutes = base === null || unknown ? null : base + elapsed;
    const time = minutes === null ? '—' : `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}${minutes >= 1440 ? ` (+${Math.floor(minutes / 1440)} día)` : ''}`;
    if (item.durationMinutes) elapsed += item.durationMinutes; else unknown = true;
    return { item, time };
  });
  return { rows, total: elapsed, incomplete: unknown };
}
