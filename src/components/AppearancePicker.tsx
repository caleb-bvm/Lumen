import { Check, Palette } from 'lucide-react';
export const APPEARANCES = [
  { id: 'forest', name: 'Bosque', description: 'El clásico de Lumen', colors: ['#171c13', '#3a5028', '#c6f28c'] },
  { id: 'navy', name: 'Azul noche', description: 'Calma y concentración', colors: ['#0d1421', '#233850', '#8cccf2'] },
  { id: 'plum', name: 'Ciruela', description: 'Un espacio cálido', colors: ['#1b1424', '#493252', '#e4b7f0'] },
  { id: 'light', name: 'Luz de día', description: 'Claro y legible', colors: ['#f3f5f0', '#dce7d5', '#386d2b'] },
];
export function AppearancePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <section className="appearance-picker"><div className="section-heading"><div><span className="eyebrow">TU MESA DE TRABAJO</span><h3>Apariencia de la aplicación</h3></div><Palette size={22} /></div><p className="muted">Elige cómo quieres ver Lumen. Esto no cambia los colores del proyector.</p><div className="appearance-grid">{APPEARANCES.map(a => <button key={a.id} className={`appearance-card ${value === a.id ? 'selected' : ''}`} aria-pressed={value === a.id} onClick={() => onChange(a.id)}><span className="appearance-swatches">{a.colors.map(color => <i key={color} style={{ background: color }} />)}</span><strong>{a.name}{value === a.id && <Check size={16} />}</strong><small>{a.description}</small></button>)}</div></section>;
}
