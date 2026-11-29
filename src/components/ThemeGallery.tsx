import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { Theme } from '../core/model';
import { blankCue } from '../core/presentation';
import { Stage } from './Stage';

const filters = [['all', 'Todos'], ['formal', 'Formales'], ['motion', 'En movimiento']] as const;
export function ThemeGallery({ themes, selectedId, onSelect }: { themes: Theme[]; selectedId: string; onSelect: (id: string) => Promise<void> }) {
  const [filter, setFilter] = useState<(typeof filters)[number][0]>('all');
  const matches = (theme: Theme, category: typeof filter) => category === 'all' || (category === 'formal' ? theme.collection === 'formal' : !!theme.motion && theme.motion !== 'none' || theme.backgroundMediaType === 'video');
  const visible = themes.filter(theme => matches(theme, filter));
  return <section aria-label="Galería de fondos">
    <div className="theme-collection-heading"><div><span className="eyebrow">ELIGE EL AMBIENTE</span><h3>Fondos para cada ocasión</h3><p className="muted">Seleccionar prepara el estilo. Pulsa «Aplicar estilo a la salida actual» cuando quieras mostrarlo.</p></div><div className="theme-filters" role="group" aria-label="Filtrar fondos">{filters.map(([id, name]) => <button key={id} className="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}<span>{themes.filter(theme => matches(theme, id)).length}</span></button>)}</div></div>
    <div className="themes-grid">{visible.map(theme => {
      const selected = selectedId === theme.id;
      const moving = !!theme.motion && theme.motion !== 'none' || theme.backgroundMediaType === 'video';
      return <button key={theme.id} className={`theme-card ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={() => void onSelect(theme.id)}>
        <Stage cue={{ ...blankCue, text: 'Que tu luz\nnos encuentre.', subtitle: 'LUMEN CHURCH' }} theme={theme} playing={selected} />
        <div className="theme-card-info"><div><strong>{theme.name}</strong><span>{moving ? 'En movimiento · Vista previa al elegir' : theme.collection === 'formal' ? 'Formal · Sin movimiento' : theme.font === 'serif' ? 'Elegante · Serif' : 'Minimalista · Sans'}</span></div>{selected ? <span className="theme-selected"><Check size={14} />Elegido</span> : <span>Elegir<ArrowRight size={15} /></span>}</div>
      </button>;
    })}</div>
    {!visible.length && <p className="muted">No hay fondos en esta categoría.</p>}
  </section>;
}
