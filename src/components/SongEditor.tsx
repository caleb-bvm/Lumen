import { useState } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { Modal } from './Modal';
import { parseSections, songSchema, uid } from '../core/model';
import type { Song } from '../core/model';
import { db } from '../core/db';

export function SongEditor({ song, imported = false, onClose, onSaved }: { song?: Song; imported?: boolean; onClose: () => void; onSaved: (song: Song) => void }) {
  const [title, setTitle] = useState(song?.title ?? ''); const [artist, setArtist] = useState(song?.artist ?? '');
  const [source, setSource] = useState(song?.source ?? ''); const [rights, setRights] = useState<Song['rights']>(song?.rights ?? 'original');
  const [lyrics, setLyrics] = useState(song?.sections.map(s => `[${s.label}]\n${s.text}`).join('\n\n') ?? '[Verso 1]\n\n[Coro]\n');
  const parsed = parseSections(lyrics);
  const [order, setOrder] = useState<number[]>(song ? song.arrangement.map(id => song.sections.findIndex(s => s.id === id)) : []);
  const sequence = order.length ? order : parsed.map((_, i) => i);
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const save = async () => {
    const draft = { id: song?.id ?? uid(), title: title.trim(), artist: artist.trim(), source: source.trim(), rights, sections: parsed, arrangement: sequence.map(i => parsed[i]?.id ?? ''), updatedAt: Date.now() };
    const result = songSchema.safeParse(draft);
    if (!result.success) { setError('Completa el título, la procedencia, al menos una sección y un arreglo válido.'); return; }
    setSaving(true);
    try { await db.songs.put(result.data); onSaved(result.data); } catch { setError('No se pudo guardar. Revisa el espacio disponible.'); } finally { setSaving(false); }
  };
  return <Modal title={imported ? 'Revisar alabanza importada' : song ? 'Editar alabanza' : 'Nueva alabanza'} onClose={onClose} wide>
    <div className="editor-grid"><div>
      <label>Título<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Nombre de la alabanza" autoFocus maxLength={200} /></label>
      <label>Artista / autor<input value={artist} onChange={e => setArtist(e.target.value)} placeholder="Autor o ministerio" maxLength={200} /></label>
      <div className="split"><label>Derechos<select value={rights} onChange={e => setRights(e.target.value as Song['rights'])}><option value="unspecified">Sin especificar</option><option value="original">Contenido original</option><option value="public-domain">Dominio público</option><option value="licensed">Con licencia / permiso</option></select></label><label>Procedencia<input value={source} onChange={e => setSource(e.target.value)} placeholder="Autor, licencia o fuente" maxLength={500} /></label></div>
      <label>Letra y secciones<textarea className="lyrics-editor" value={lyrics} onChange={e => { setLyrics(e.target.value); setOrder([]); }} placeholder={'[Verso 1]\nEscribe aquí…\n\n[Coro]\nEscribe aquí…'} /></label>
      <p className="muted small">Usa [Verso 1], [Coro] o [Puente]. Lumen separa las partes y distribuye el texto en diapositivas.</p>
    </div><div className="arrangement-editor"><span className="eyebrow">TU ARREGLO</span><h3>El orden de tu canción</h3><p className="muted small">Toca una sección para añadirla al final. Puedes repetir el coro cuantas veces quieras.</p>
      <div className="section-picks">{parsed.map((s, i) => <button className="chip" key={s.id} onClick={() => setOrder([...sequence, i])}><Plus size={12} />{s.label}</button>)}</div>
      <div className="sequence-list">{sequence.map((n, i) => <div key={i}><span className="sequence-number">{String(i + 1).padStart(2, '0')}</span><span>{parsed[n]?.label ?? 'Sección eliminada'}</span><button className="icon-button" disabled={sequence.length <= 1} aria-label={`Quitar parte ${i + 1}`} onClick={() => setOrder(sequence.filter((_, j) => j !== i))}><X size={13} /></button></div>)}</div>
    </div></div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="modal-footer"><button className="button" onClick={onClose}>Cancelar</button><button className="button primary" onClick={() => void save()} disabled={saving}><Save size={16} />{saving ? 'Guardando…' : imported ? 'Guardar en biblioteca' : 'Guardar alabanza'}</button></div>
  </Modal>;
}
