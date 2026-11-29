import { useEffect, useRef, useState } from 'react';
import { Globe2, Search, X } from 'lucide-react';
import { onlineSongDraft, prepareLyrics, trackSource } from '../core/onlineLyrics';
import { searchLyrics, hasLocalServices } from '../core/lyricsClient';
import type { OnlineTrack } from '../core/onlineLyrics';
import type { Song, Section } from '../core/model';
import './online-lyrics.css';

export function OnlineLyrics({ initialQuery, onPrepare }: { initialQuery: string; onPrepare: (song: Song) => void }) {
  const [query, setQuery] = useState(initialQuery), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [tracks, setTracks] = useState<OnlineTrack[]>([]), [searched, setSearched] = useState(false), [submitted, setSubmitted] = useState('');
  const [selected, setSelected] = useState<{ track: OnlineTrack; sections: Section[]; inferred: boolean }>();
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); request.current = null; }, []);
  async function search() {
    if (busy || query.trim().length < 3) return;
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setError(''); setTracks([]); setSelected(undefined); setSearched(false); setSubmitted(query.trim());
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const tracks = await searchLyrics(query, controller.signal, window.location.hostname);
      if (!controller.signal.aborted) { setTracks(tracks); setSearched(true); }
    } catch (error) {
      if (request.current === controller) setError(controller.signal.aborted ? 'Consulta cancelada o demasiado lenta. Puedes intentarlo de nuevo.' : error instanceof TypeError ? 'No se pudo conectar con el catálogo. Revisa internet o prueba más tarde; tu biblioteca guardada sigue disponible.' : (error as Error).message);
    } finally { clearTimeout(timer); if (request.current === controller) { setBusy(false); request.current = null; } }
  }
  function close() { request.current?.abort(); request.current = null; setBusy(false); setOpen(false); setTracks([]); setSelected(undefined); setSearched(false); setError(''); }
  return <section className="online-lyrics" aria-label="Catálogo gratuito de alabanzas">
    <div className="online-heading"><Globe2 size={24} /><div><span className="eyebrow">CATÁLOGO GRATUITO · SIN CLAVE API</span><h3>Busca, prepara y proyecta</h3><p>Encuentra una versión y prepara sus secciones dentro de Lumen.</p></div><button className="button" onClick={() => { if (open) close(); else { setQuery(initialQuery); setOpen(true); } }}>{open ? <><X size={16} />Cerrar catálogo</> : <><Search size={16} />Buscar catálogo gratis</>}</button></div>
    {open && <div className="online-body">
      <form onSubmit={event => { event.preventDefault(); void search(); }}><label>Título o artista en internet<input value={query} onChange={event => setQuery(event.target.value)} minLength={3} maxLength={200} required disabled={busy} placeholder="Nombre de la alabanza y, si lo sabes, su artista" /></label><div className="online-actions"><button className="button primary" disabled={busy || query.trim().length < 3}><Search size={16} />{busy ? 'Buscando…' : 'Buscar catálogo'}</button>{busy && <button type="button" className="button" onClick={() => { request.current?.abort(); }}>Cancelar búsqueda</button>}</div></form>
      <p className="muted small">Al buscar se envía solo este título/artista a LRCLIB, un catálogo comunitario gratuito. No busca frases dentro de la letra ni garantiza todas las canciones. No se envían tu biblioteca ni tu clave de Gemini. {!hasLocalServices(window.location.hostname) && 'Conexión directa: no necesitas encender la Mac ni instalar un iniciador. '}<a href="https://lrclib.net/docs" target="_blank" rel="noreferrer">Sobre el catálogo</a></p>
      {error && <p role="alert" className="online-error">{error}</p>}
      {(error || searched && !tracks.length) && submitted && <p className="muted small"><a href={`https://duckduckgo.com/?q=${encodeURIComponent(`${submitted} alabanza letra`)}`} target="_blank" rel="noreferrer">Buscar en la web en otra pestaña</a>. Esta alternativa no importa letras automáticamente; puedes usar Nueva alabanza para pegar una letra autorizada.</p>}
      {searched && <p role="status">{tracks.length ? `${tracks.length} resultados para «${submitted}». Revisa artista y grabación antes de elegir.` : 'No hay coincidencias. Prueba solo el título, otro artista o usa Nueva alabanza para pegar una letra que tengas permiso de utilizar.'}</p>}
      <div className="online-results">{tracks.map(track => {
        const available = !track.instrumental && !!(track.plainLyrics?.trim() || track.syncedLyrics?.trim());
        return <button key={track.id} className={`online-result ${selected?.track.id === track.id ? 'selected' : ''}`} disabled={!available || busy} aria-pressed={selected?.track.id === track.id} onClick={() => { setError(''); try { setSelected({ track, ...prepareLyrics(track) }); } catch (error) { setSelected(undefined); setError((error as Error).message); } }}><strong>{track.trackName}</strong><span>{track.artistName || 'Artista no indicado'}</span><small>{track.albumName || 'Álbum no indicado'}{track.duration ? ` · ${Math.floor(track.duration / 60)}:${String(Math.floor(track.duration % 60)).padStart(2, '0')}` : ''}</small><span className="online-select">{available ? selected?.track.id === track.id ? 'Seleccionada' : 'Elegir esta versión' : track.instrumental ? 'Instrumental · sin letra' : 'Letra no disponible'}</span></button>;
      })}</div>
      {selected && <section className="online-review" aria-label="Revisión de letra encontrada"><h3>{selected.track.trackName}</h3><p>{selected.track.artistName} · <a href={trackSource(selected.track.id)} target="_blank" rel="noreferrer">Fuente: LRCLIB</a></p><p className="online-notice">{selected.inferred ? 'La fuente no identifica versos ni coros: se separó por bloques, sin adivinar. En el editor puedes marcar [Verso 1], [Coro] y [Puente].' : 'Se conservaron las secciones indicadas por la fuente y su orden. Revisa la letra y las repeticiones antes de proyectar.'}</p><div className="online-sections">{selected.sections.map(section => <article key={section.id}><strong>{section.label}</strong><p>{section.text}</p></article>)}</div><button className="button primary" onClick={() => onPrepare(onlineSongDraft(selected.track, selected.sections))}>Revisar y preparar para el culto</button><p className="muted small">Se abrirá el editor. No se guarda ni cambia la proyección hasta que tú lo decidas.</p></section>}
    </div>}
  </section>;
}
