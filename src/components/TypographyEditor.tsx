import { SlidersHorizontal } from 'lucide-react';
import type { Theme } from '../core/model';
import { Stage } from './Stage';

export function TypographyEditor({ theme, onSave }: { theme: Theme; onSave: (patch: Partial<Theme>) => Promise<void> }) {
  return <section className="typography-editor"><div className="section-heading"><div><span className="eyebrow">DIRECCIÓN DE ARTE</span><h3>Texto y composición</h3></div><SlidersHorizontal size={22} /></div><div className="typography-layout"><div className="typography-fields">
    <label>Familia tipográfica<select value={theme.font} onChange={e => void onSave({ font: e.target.value as Theme['font'] })}><option value="sans">DM Sans · Contemporánea</option><option value="serif">Georgia · Editorial</option></select></label>
    <label>Peso de letra<select value={theme.weight ?? '500'} onChange={e => void onSave({ weight: e.target.value as Theme['weight'] })}><option value="400">Regular</option><option value="500">Medio</option><option value="700">Negrita</option></select></label>
    <label>Posición vertical<select value={theme.verticalAlign ?? 'center'} onChange={e => void onSave({ verticalAlign: e.target.value as Theme['verticalAlign'] })}><option value="top">Arriba</option><option value="center">Centro</option><option value="bottom">Abajo</option></select></label>
    <label>Protección detrás del texto<select value={theme.textPanel ?? 'none'} onChange={e => void onSave({ textPanel: e.target.value as Theme['textPanel'] })}><option value="none">Sin panel</option><option value="soft">Panel translúcido</option><option value="solid">Panel oscuro</option></select></label>
    <label>Margen seguro · {theme.safeMargin ?? 10}%<input type="range" min="5" max="18" value={theme.safeMargin ?? 10} onChange={e => void onSave({ safeMargin: Number(e.target.value) })} /></label>
    <label>Interlineado · {(theme.lineHeight ?? 1.38).toFixed(2)}<input type="range" min="1.05" max="1.8" step="0.05" value={theme.lineHeight ?? 1.38} onChange={e => void onSave({ lineHeight: Number(e.target.value) })} /></label>
    <label>Espacio entre letras · {(theme.letterSpacing ?? -0.015).toFixed(3)}<input type="range" min="-0.03" max="0.15" step="0.005" value={theme.letterSpacing ?? -0.015} onChange={e => void onSave({ letterSpacing: Number(e.target.value) })} /></label>
    <button className="button" onClick={() => void onSave({ verticalAlign: 'center', safeMargin: 10, weight: '500', lineHeight: 1.38, letterSpacing: -0.015, textPanel: 'none' })}>Restablecer composición</button>
    </div><div className="typography-preview"><Stage cue={{ id: 'type-preview', type: 'text', label: 'Tipografía', text: 'Cada palabra importa.\nCada persona también.', subtitle: 'VISTA PREVIA DE TU ESTILO' }} theme={theme} /><p>El ajuste automático protege el texto. Si eliges letras grandes o márgenes amplios, Lumen reduce el tamaño lo necesario.</p></div></div></section>;
}
