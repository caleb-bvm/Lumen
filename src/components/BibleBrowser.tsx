import { CUSTOM_BIBLE_PREFIX, validateCustomBible } from '../core/customBibles';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Search, Plus, ArrowRight, ArrowLeft, Check, Monitor, Pause, Radio } from 'lucide-react';
import { bibleItem, normalize, uid } from '../core/model';
import type { BibleData, BibleVerse, ServiceItem, Snapshot } from '../core/model';
import { BIBLES, loadBible, importRvr1960, importCustomBible } from '../core/bibles';
import './bible-direct.css';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../core/db';
import { RVR1960_KEY } from '../core/localBible';
export { loadBible } from '../core/bibles';


type Props = {
  onAdd: (item: ServiceItem) => void;
  onProject: (item: ServiceItem, readingId: string, signal: AbortSignal) => Promise<void>;
  hasControl: boolean; connected: boolean; onOpenOutput: () => void;
  pauseToken: number; snapshot: Snapshot;
};
export function BibleBrowser({ onAdd, onProject, hasControl, connected, onOpenOutput, pauseToken, snapshot }: Props) {
  const localInstalled = (useLiveQuery(() => db.state.where('id').equals(RVR1960_KEY).count(), []) ?? 0) > 0;
  const customRows = useLiveQuery(() => db.state.where('id').startsWith(CUSTOM_BIBLE_PREFIX).toArray(), []) ?? [];
  const editions = [...BIBLES, ...customRows.flatMap(row => { try { const data=validateCustomBible(row.value); return [{id:row.id,storage:'custom',name:data.version,short:data.version,notice:`${data.books.length} libros · Importación personal`,source:'',credit:data.license}]; } catch { return []; } })];
  const customInput=useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const [bible, setBible] = useState<BibleData>(); const [error, setError] = useState('');
  const [book, setBook] = useState('PSA'); const [chapter, setChapter] = useState(23);
  const [query, setQuery] = useState(''); const [selection, setSelection] = useState<number[]>([]);
  const [version, setVersion] = useState(() => { const saved = localStorage.getItem('lumen-bible-version'); return (saved?.startsWith(CUSTOM_BIBLE_PREFIX) || BIBLES.some(b => b.id === saved)) ? saved! : 'rv1909'; });
  const [compare, setCompare] = useState(''); const [other, setOther] = useState<BibleData>();
  const [readingId] = useState(uid);
  const [direct, setDirect] = useState(false); const directRef = useRef(false);
  const [pending, setPending] = useState(false); const request = useRef<AbortController | null>(null);
  const info = editions.find(b => b.id === version) ?? {name:version,short:version,notice:'',source:'',credit:''};
  const edition = `${info.name}${version === 'sblm' ? ' (borrador)' : ''}`;
  const canProject = hasControl && connected;
  const pause = () => { request.current?.abort(); request.current = null; directRef.current = false; setDirect(false); setPending(false); };
  useEffect(() => () => { request.current?.abort(); }, []);
  useEffect(() => { pause(); }, [pauseToken]);
  useEffect(() => { if (!hasControl || !connected) pause(); }, [hasControl, connected]);
  useEffect(() => { let active = true; setBible(undefined); setError(''); localStorage.setItem('lumen-bible-version', version); if (version === 'rvr1960' && !localInstalled) return () => { active = false; }; void loadBible(version).then(data => { if (active) setBible(data); }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [version, localInstalled]);
  useEffect(() => { let active = true; setOther(undefined); if (compare) void loadBible(compare).then(data => { if (active) setOther(data); }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [compare]);
  const importLocal = async (file?: File) => {
    if (!file) return;
    pause(); setImporting(true); setImportError(''); setImportNotice('');
    try {
      const data = await importRvr1960(file);
      setVersion('rvr1960'); setCompare(''); setSelection([]); setQuery(''); setBible(data);
      setImportNotice('Reina-Valera 1960 instalada: 66 libros y 31,104 versículos. Ya puedes buscar y proyectar.');
    } catch (error) { setImportError(error instanceof Error ? error.message : 'No se pudo guardar la Biblia. Comprueba el espacio disponible.'); }
    finally { setImporting(false); if (importInput.current) importInput.current.value = ''; }
  };
  const comparison = useMemo(() => new Map(other?.verses.filter(v => v.book === book && v.chapter === chapter).map(v => [v.verse, v.text])), [other, book, chapter]);
  useEffect(() => { if (bible && !bible.books.some(entry => entry.id === book)) { setBook(bible.books[0].id); setChapter(1); } }, [bible, book]);
  const currentBook = bible?.books.find(b => b.id === book);
  const chapterVerses = useMemo(() => bible?.verses.filter(v => v.book === book && v.chapter === chapter) ?? [], [bible, book, chapter]);
  const results = useMemo(() => {
    if (!bible || query.trim().length < 2) return [];
    const q = normalize(query);
    const ref = q.match(/^(.+?)\s+(\d+)(?:\s*[: ]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?$/);
    if (ref) {
      const selectedBook = bible.books.find(b => normalize(b.name) === ref[1] || normalize(b.id) === ref[1]) ?? bible.books.find(b => normalize(b.name).startsWith(ref[1]));
      if (selectedBook) return bible.verses.filter(v => v.book === selectedBook.id && v.chapter === Number(ref[2]) && (!ref[3] || (v.verse >= Number(ref[3]) && v.verse <= Number(ref[4] ?? ref[3]))));
    }
    return bible.verses.filter(v => normalize(v.text).includes(q)).slice(0, 80);
  }, [bible, query]);
  const makeItem = () => bibleItem(chapterVerses.filter(v => selection.includes(v.verse)), currentBook!.name, edition);
  const navigate = (direction: number) => { if (!bible || !currentBook) return; let next = chapter + direction; if (next < 1 || next > currentBook.chapters) { const index = bible.books.findIndex(b => b.id === book) + direction; const target = bible.books[index]; if (!target) return; setBook(target.id); next = direction > 0 ? 1 : target.chapters; } setChapter(next); setSelection([]); };
  const project = async (item: ServiceItem) => {
    if (!canProject) return;
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setPending(true); setError('');
    try {
      await onProject(item, readingId, controller.signal);
      if (!controller.signal.aborted) { directRef.current = true; setDirect(true); }
    } catch (error) {
      if (!controller.signal.aborted) {
        directRef.current = false; setDirect(false);
        setError(error instanceof Error && error.name === 'QuotaExceededError' ? 'No hay espacio para guardar el pasaje. Exporta un respaldo y revisa el almacenamiento del navegador.' : error instanceof Error ? error.message : 'No se pudo proyectar el pasaje. Vuelve a intentarlo.');
      }
    } finally { if (request.current === controller) { request.current = null; setPending(false); } }
  };
  const projectVerse = (verse: BibleVerse) => { const name = bible?.books.find(entry => entry.id === verse.book)?.name; if (name) void project(bibleItem([verse], name, edition)); };
  const chooseResult = (verse: BibleVerse) => { setBook(verse.book); setChapter(verse.chapter); setSelection([verse.verse]); setQuery(''); if (directRef.current) projectVerse(verse); };
  const chooseVerse = (verse: BibleVerse) => {
    if (directRef.current) { setSelection([verse.verse]); projectVerse(verse); }
    else setSelection(previous => previous.includes(verse.verse) ? previous.filter(n => n !== verse.verse) : [...previous, verse.verse]);
  };
  const isOnAir = (verse: BibleVerse) => snapshot.mode === 'live' && snapshot.cue.type === 'bible' && snapshot.cue.subtitle === `${bible?.books.find(entry => entry.id === verse.book)?.name} ${verse.chapter}:${verse.verse} · ${edition}`;
  return <div className="library-page bible-page"><div className="page-title"><div><span className="eyebrow">LA PALABRA, SIEMPRE CERCA</span><h1>Biblia</h1><p className="muted">{localInstalled ? 'Cuatro versiones instaladas, incluida Reina-Valera 1960.' : 'Tres versiones instaladas. Puedes añadir tu Reina-Valera 1960.'} Contigo, incluso sin internet.</p></div><span className="status-chip"><BookOpen size={14} />Biblioteca local</span></div>
    <section className="bible-import" aria-label="Añadir versiones bíblicas"><div><strong>Añadir otra versión</strong><p>Importa una Biblia en formato JSON de Lumen. Quedará disponible para buscar, comparar y proyectar sin internet.</p><a href="/bible/ejemplo-importacion.json" download>Descargar ejemplo de formato</a></div><button className="button" disabled={importing} onClick={()=>customInput.current?.click()}>Importar otra versión</button><input ref={customInput} hidden type="file" accept=".json,application/json" aria-label="Archivo de nueva versión" onChange={async event=>{const file=event.target.files?.[0];if(!file)return;pause();setImporting(true);setImportError('');try{const result=await importCustomBible(file);setVersion(result.id);setBible(result.data);setBook(result.data.books[0].id);setChapter(1);setCompare('');setQuery('');setSelection([]);setImportNotice(`${result.data.version} guardada en este equipo.`);}catch(error){setImportError(error instanceof Error?error.message:'No se pudo importar.');}finally{setImporting(false);if(customInput.current)customInput.current.value='';}}}/></section>
    <section className="bible-import" aria-label="Reina-Valera 1960 local">
      <div><strong>Reina-Valera 1960</strong><p>{localInstalled ? 'Instalada en este navegador. Disponible sin conexión y incluida en tus copias de seguridad.' : 'Añade el archivo rvr1960-lumen.json de tu entrega. Se guarda en esta computadora para buscar y proyectar sin conexión.'}</p></div>
      <input ref={importInput} type="file" accept=".json,application/json" aria-label="Archivo Reina-Valera 1960" hidden onChange={event => void importLocal(event.target.files?.[0])} />
      {!localInstalled && <button className="button" disabled={importing} onClick={() => importInput.current?.click()}>{importing ? 'Verificando y guardando…' : 'Importar Reina-Valera 1960'}</button>}
      {localInstalled && version !== 'rvr1960' && <button className="button" onClick={() => { pause(); setVersion('rvr1960'); setSelection([]); setQuery(''); if (compare === 'rvr1960') setCompare(''); }}>Usar Reina-Valera 1960</button>}
      {importError && <p role="alert">{importError}</p>}
      {importNotice && <p role="status">{importNotice}</p>}
    </section>
    <section className={`bible-direct ${direct ? 'active' : ''}`} aria-label="Proyección directa de la Biblia">
      <div className="bible-direct-message" role="status"><Radio size={20} /><div><strong>{direct ? 'Proyección directa activada' : pending ? 'Enviando pasaje…' : 'Primero selecciona y proyecta un pasaje'}</strong><p>{direct ? 'Cada versículo que pulses se enviará a la pantalla. Puedes buscar otro pasaje sin salir de la Biblia.' : 'Pulsa Proyectar pasaje una vez. Después, cada clic en un versículo lo proyectará directamente.'}</p></div></div>
      <div className="bible-direct-actions">{(direct || pending) && <button className="button" onClick={pause}><Pause size={15} />Pausar proyección directa</button>}<button className="button" disabled={!hasControl} onClick={onOpenOutput}><Monitor size={15} />{connected ? 'Mostrar proyección' : 'Abrir proyección'}</button></div>
      <p className="bible-direct-hint">{!hasControl ? 'Este panel no tiene el control de la salida.' : !connected ? 'Abre la ventana de proyección para enviar versículos. La selección no cambia la salida.' : 'Al pausar o volver a Mi culto, el último texto queda en pantalla. Allí puedes proyectar una presentación u otro momento.'}</p>
    </section>
    <div className="bible-version-bar"><label>Versión bíblica<select aria-label="Versión bíblica" value={version} onChange={e => { setVersion(e.target.value); setSelection([]); if (compare === e.target.value) setCompare(''); }}>{editions.map(b => <option key={b.id} value={b.id}>{b.short} · {b.name}{b.storage === 'local' && !localInstalled ? ' (importar archivo)' : ''}</option>)}</select></label><label>Comparar con<select aria-label="Comparar con" value={compare} onChange={e => setCompare(e.target.value)}><option value="">Sin comparación</option>{editions.filter(b => b.id !== version && (b.storage !== 'local' || localInstalled)).map(b => <option key={b.id} value={b.id}>{b.short}</option>)}</select></label></div>
    <p className="bible-edition-note">{info.notice}. <a href={info.source} target="_blank" rel="noreferrer">Créditos y licencia</a></p>
    {compare && <p className="muted small">Comparación por número de versículo; puede haber diferencias de numeración entre ediciones. Solo se proyecta la versión principal.</p>}
    <div className="search-field bible-search"><Search size={18} /><input aria-label="Buscar en la Biblia" value={query} onChange={e => setQuery(e.target.value)} placeholder="Busca una frase o referencia, por ejemplo Juan 3:16" /></div>
    {error && <p className="error" role="alert">{error}</p>}
    {!bible && !error && (version !== 'rvr1960' || localInstalled) && <div className="empty-state">Abriendo tu Biblia…</div>}
    {bible && query.length >= 2 ? <div className="bible-results"><div className="section-heading"><h3>Resultados</h3><span className="muted">{results.length === 80 ? 'Primeras 80 coincidencias' : `${results.length} coincidencias`}</span></div>{results.map(v => <button className="bible-result" key={`${v.book}-${v.chapter}-${v.verse}`} disabled={pending && !direct} onClick={() => chooseResult(v)}><span>{bible.books.find(b => b.id === v.book)?.name} {v.chapter}:{v.verse}</span><p>{v.text}</p><ArrowRight size={18} /></button>)}{!results.length && <div className="empty-state">No encontramos esa frase. Prueba con menos palabras.</div>}</div> : bible && <div className="bible-layout"><aside className="bible-books"><span className="eyebrow">LIBROS</span>{bible.books.map(b => <button key={b.id} className={book === b.id ? 'active' : ''} onClick={() => { setBook(b.id); setChapter(1); setSelection([]); }}>{b.name}<span>{b.chapters}</span></button>)}</aside><section className="scripture"><div className="scripture-heading"><div><span className="eyebrow">{info.short}</span><h2>{currentBook?.name ?? 'Libro no incluido'} {currentBook ? chapter : ''}</h2></div><div className="chapter-navigation"><button className="icon-button" onClick={() => navigate(-1)} aria-label="Capítulo anterior"><ArrowLeft size={18} /></button><select aria-label="Capítulo" value={chapter} onChange={e => { setChapter(Number(e.target.value)); setSelection([]); }}>{Array.from({ length: currentBook?.chapters ?? 1 }, (_, i) => <option key={i} value={i + 1}>Capítulo {i + 1}</option>)}</select><button className="icon-button" onClick={() => navigate(1)} aria-label="Capítulo siguiente"><ArrowRight size={18} /></button></div></div><div className="section-heading"><p className="muted small">{direct ? 'Pulsa un versículo para enviarlo directamente.' : 'Selecciona los versículos que quieres compartir.'}</p><button className="text-button" disabled={pending || direct} onClick={() => setSelection(selection.length === chapterVerses.length ? [] : chapterVerses.map(v => v.verse))}>{selection.length && selection.length === chapterVerses.length ? 'Quitar selección' : 'Todo el capítulo'}</button></div>{!chapterVerses.length && <p className="empty-state">Esta edición no incluye el capítulo seleccionado. Elige otro libro o capítulo.</p>}<div className="verses">{chapterVerses.map(v => <button key={v.verse} className={`verse ${selection.includes(v.verse) ? 'selected' : ''} ${compare ? 'compared-verse' : ''}`} aria-pressed={selection.includes(v.verse)} aria-current={isOnAir(v) ? 'true' : undefined} disabled={pending && !direct} onClick={() => chooseVerse(v)}><span className="verse-number">{v.verse}</span><span>{compare && <small>{info.short}</small>}{v.text}</span>{compare && <span className="comparison-text"><small>{BIBLES.find(b => b.id === compare)?.short}</small>{!other ? 'Abriendo comparación…' : comparison.get(v.verse) || 'Sin texto en esta referencia de la edición.'}</span>}{selection.includes(v.verse) && <Check size={17} />}</button>)}</div><div className="scripture-footer"><span>{info.credit}</span><a href={info.source} target="_blank" rel="noreferrer">Fuente</a></div></section></div>}
    {bible && currentBook && chapterVerses.some(v => selection.includes(v.verse)) && query.length < 2 && <div className="selection-bar"><span><Check size={16} />{selection.length} versículo{selection.length > 1 ? 's' : ''} seleccionado{selection.length > 1 ? 's' : ''}</span><button className="button" disabled={pending} onClick={() => onAdd(makeItem())}><Plus size={16} />Añadir al culto</button><button className="button primary" disabled={!canProject || pending} onClick={() => void project(makeItem())}>{pending ? 'Enviando…' : 'Proyectar pasaje'}<ArrowRight size={16} /></button></div>}
    {direct && <p className="bible-parts-hint">Si el pasaje ocupa varias diapositivas, usa las flechas inferiores para leer sus partes. Para otro versículo, pulsa su texto. La lectura actual se actualiza en Mi culto, sin añadir un momento por cada clic.</p>}
  </div>;
}
