import { StorageStatus } from './StorageStatus';
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, FileUp, Plus, Presentation, ShieldCheck, Trash2, Undo2 } from 'lucide-react';
import { db, hashBlob } from '../core/db';
import { removePresentationFromLibrary, restorePresentationToLibrary, savePresentation, savePresentationImages, validatePresentationFile } from '../core/presentations';
import { presentationItem } from '../core/model';
import type { PresentationDeck, ServiceItem } from '../core/model';
import { useMediaURL } from './Stage';
import { Modal } from './Modal';
import './presentations.css';
import { NativePowerPointSetup } from './NativePowerPoint';
import { WebPowerPointConnect } from './WebPowerPoint';
import { importNativePowerPoint, useNativePowerPoint } from '../core/nativePowerPoint';

function SlideImage({ mediaId, label }: { mediaId: string; label: string }) { const url = useMediaURL(mediaId); return url ? <img src={url} alt={label} /> : <span>Cargando diapositiva…</span>; }
type Status = { available: boolean; csrf: string; maxBytes: number; maxSlides: number };
const localHost = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
export function PresentationLibrary({ onAdd, hasControl }: { onAdd: (item: ServiceItem) => Promise<void>; hasControl: boolean }) {
  const native = useNativePowerPoint();
  const decks = useLiveQuery(() => db.presentations.orderBy('createdAt').reverse().toArray(), []) ?? [];
  const [selected, setSelected] = useState(''); const deck = decks.find(deck => deck.id === selected) ?? decks[0];
  const [index, setIndex] = useState(0); const slide = deck?.slides[Math.min(index, deck.slides.length - 1)];
  const [busy, setBusy] = useState(false); const [adding, setAdding] = useState(false); const [error, setError] = useState(''); const [progress, setProgress] = useState('');
  const [status, setStatus] = useState<Status>(); const input = useRef<HTMLInputElement>(null); const pdfInput = useRef<HTMLInputElement>(null); const request = useRef<AbortController | null>(null);
  const [dragging, setDragging] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PresentationDeck>();
  const [removed, setRemoved] = useState<PresentationDeck>(); const [deleting, setDeleting] = useState(false);
  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true); setError('');
    try { const deleted = await removePresentationFromLibrary(deleteTarget.id); setRemoved(deleted); setDeleteTarget(undefined); setSelected(''); setIndex(0); setProgress('Presentación eliminada de la biblioteca. Los cultos existentes y la proyección no cambian.'); }
    catch (error) { setError(error instanceof Error ? error.message : 'No se pudo eliminar la presentación.'); }
    finally { setDeleting(false); }
  }
  async function undoDelete() {
    if (!removed || deleting) return;
    setDeleting(true); setError('');
    try { const restored = await restorePresentationToLibrary(removed); setSelected(restored.id); setIndex(0); setRemoved(undefined); setProgress('Presentación restaurada en la biblioteca.'); }
    catch { setError('No se pudo restaurar la presentación. Inténtalo de nuevo.'); }
    finally { setDeleting(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    // Published sites have no native converter. PDF import must never depend on it.
    if (localHost) void fetch('/api/presentations/status', { cache: 'no-store', signal: controller.signal }).then(async response => { if (!response.ok) throw new Error(); return response.json(); }).then(value => {
      if (!controller.signal.aborted && value.available === true && typeof value.csrf === 'string') setStatus(value);
    }).catch(() => { /* PDF stays available when the optional local converter is absent. */ }).finally(() => clearTimeout(timer));
    const preventFileNavigation = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      if (event.type === 'drop') {
        setDragging(false);
        if (!(event.target instanceof Element) || !event.target.closest('.presentation-drop')) setError('Suelta el archivo dentro del recuadro de Presentaciones o usa Importar PDF.');
      }
    };
    window.addEventListener('dragover', preventFileNavigation);
    window.addEventListener('drop', preventFileNavigation);
    return () => { clearTimeout(timer); controller.abort(); request.current?.abort(); window.removeEventListener('dragover', preventFileNavigation); window.removeEventListener('drop', preventFileNavigation); };
  }, []);
  async function importFile(file?: File) {
    if (!file || busy || native.busy || request.current) return;
    setError(''); setProgress('');
    try { validatePresentationFile(file); } catch (error) { setError((error as Error).message); if (input.current) input.current.value = ''; if (pdfInput.current) pdfInput.current.value = ''; return; }
    const isPDF = /\.pdf$/i.test(file.name);
    if (!isPDF && !native.ready && !status?.available) { setError('Para conservar los efectos, conecta el auxiliar de Windows y usa Importar PPTX con efectos. Para páginas estáticas, guarda una copia como PDF y pulsa Importar PDF.'); if (input.current) input.current.value = ''; return; }
    const controller = new AbortController(); request.current = controller; setBusy(true); setProgress('Preparando el archivo…');
    try {
      const useNative = !isPDF && native.ready;
      const existing = await db.presentations.where('sourceHash').equals(await hashBlob(file)).filter(deck => useNative ? deck.nativePowerPoint?.computerId === native.status?.computerId : !deck.nativePowerPoint).first();
      controller.signal.throwIfAborted();
      if (existing && !useNative) { setSelected(existing.id); setIndex(0); setProgress('Esta presentación ya está en tu biblioteca.'); return; }
      let imported: PresentationDeck;
      if (useNative) {
        setProgress('PowerPoint está preparando miniaturas. No cierres el auxiliar.');
        const importedNative = await importNativePowerPoint(file);
        controller.signal.throwIfAborted();
        imported = await savePresentation(file, importedNative, controller.signal, importedNative.nativePowerPoint);
      } else if (isPDF) {
        setProgress('Abriendo el lector PDF de este navegador…');
        const { convertPDF } = await import('../core/pdfPresentation');
        controller.signal.throwIfAborted();
        const converted = await convertPDF(file, controller.signal, (page, count) => { if (!controller.signal.aborted) setProgress(`Preparando diapositiva ${page} de ${count}…`); });
        controller.signal.throwIfAborted(); setProgress('Verificando y guardando las diapositivas…');
        imported = await savePresentationImages(file, converted.images, converted.warnings, controller.signal);
      } else {
        setProgress('Convirtiendo las diapositivas en este equipo… Puede tardar unos minutos.');
        const response = await fetch('/api/presentations/convert', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Lumen-Format': 'pptx', 'X-Lumen-CSRF': status!.csrf }, body: file, signal: controller.signal });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) throw new Error(data?.error ?? 'No se pudo convertir el archivo. Recarga Lumen e inténtalo de nuevo.');
        setProgress('Verificando y guardando las diapositivas…');
        imported = await savePresentation(file, data, controller.signal);
      }
      if (!controller.signal.aborted) { setSelected(imported.id); setIndex(0); setProgress(`${imported.slides.length} diapositivas guardadas. Revisa el resultado y añádelo al culto.`); }
    } catch (error) { if (!controller.signal.aborted) { setProgress(''); setError(error instanceof Error && error.name === 'QuotaExceededError' ? 'No hay espacio suficiente en este navegador. Exporta una copia de seguridad y libera espacio antes de volver a importar.' : error instanceof Error ? error.message : 'No se pudo importar la presentación.'); } }
    finally { if (request.current === controller) { request.current = null; if (!controller.signal.aborted) setBusy(false); if (input.current) input.current.value = ''; if (pdfInput.current) pdfInput.current.value = ''; } }
  }
  const cancel = () => { request.current?.abort(); request.current = null; setBusy(false); setProgress('Importación cancelada. No se guardaron diapositivas.'); if (input.current) input.current.value = ''; if (pdfInput.current) pdfInput.current.value = ''; };
  return <div className="library-page presentation-library">
    <div className="page-title"><div><span className="eyebrow">TUS DIAPOSITIVAS, DENTRO DE LUMEN</span><h1>Presentaciones</h1><p className="muted">Conecta PowerPoint para la Web con sus animaciones, o importa PDF/PPTX como imágenes (funciona sin Internet).</p></div><div className="presentation-actions"><button className="button primary" disabled={busy || native.busy} onClick={() => pdfInput.current?.click()}><FileUp size={16} />Importar PDF</button>{status?.available && <button className="button" disabled={busy} onClick={() => input.current?.click()}><FileUp size={16} />Importar PowerPoint</button>}</div></div>
    <WebPowerPointConnect onAdd={onAdd} />
    <StorageStatus refreshKey={decks.length} />
    <NativePowerPointSetup hasControl={hasControl} />
    <button className="button primary" disabled={busy || !native.ready || native.busy || !hasControl} onClick={() => input.current?.click()}><FileUp size={16} />Importar PPTX con efectos</button>
    <input ref={pdfInput} aria-label="Archivo PDF" type="file" accept=".pdf,application/pdf" hidden onChange={event => void importFile(event.target.files?.[0])} />
    <input ref={input} aria-label="Archivo PowerPoint" type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden onChange={event => void importFile(event.target.files?.[0])} />
    <div className={`presentation-drop${dragging ? ' dragging' : ''}`} aria-busy={busy} onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy'; if (!busy) setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }} onDrop={event => { event.preventDefault(); setDragging(false); if (busy) return; if (event.dataTransfer.files.length > 1) setError('Importa una presentación a la vez.'); else void importFile(event.dataTransfer.files[0]); }}><Presentation size={28} /><div><h3>Arrastra aquí tu {status?.available || native.ready ? 'PDF o PowerPoint' : 'PDF'}</h3><p>Hasta 250 MB y 80 páginas · Cada página se convierte en una diapositiva</p></div></div>
    <p className="presentation-notice"><ShieldCheck size={16} />PDF y conversión de Mac: diapositivas estáticas, sin efectos originales. PPTX con auxiliar de Windows: PowerPoint reproduce las transiciones y animaciones. Las miniaturas solo sirven de vista previa. Revisa el resultado en tu proyector antes del culto.</p>
    <details className="presentation-help"><summary>¿Cómo preparo mi PowerPoint para usarlo aquí?</summary><p>Guarda o exporta la presentación como PDF, con una diapositiva por página, y pulsa <strong>Importar PDF</strong>. No necesitas Adobe ni instalar un conversor para importar ese PDF en Lumen.</p><p>Para conservar efectos en Windows, conecta el auxiliar e importa el .pptx sin convertirlo. Funciona también con el sitio de Netlify, pero requiere el auxiliar y PowerPoint en esa misma computadora. En Mac, el conversor local sigue generando imágenes estáticas. El PDF no conserva las animaciones.</p><p>Después de importar: revisa la vista previa, pulsa <strong>Añadir presentación al culto</strong> y luego <strong>Proyectar</strong>. Desde Mi culto puedes avanzar y retroceder. El avance automático está disponible para PDF y diapositivas estáticas; los PPTX nativos usan avance manual.</p></details>
    {error && <p className="presentation-error" role="alert">{error}</p>}
    {progress && <div className="presentation-progress" role="status"><span>{progress}</span>{busy && <button className="button" onClick={cancel}>Cancelar importación</button>}</div>}
    {removed && <button className="button" disabled={deleting} onClick={() => void undoDelete()}><Undo2 size={16} />Deshacer eliminación</button>}
    {!decks.length && !busy && <div className="empty-state"><Presentation size={34} /><h3>Tu próxima presentación, aquí</h3><p>Importa una charla, un estudio bíblico o los anuncios del culto.</p></div>}
    {!!decks.length && <div className="presentation-workspace"><aside className="presentation-list" aria-label="Presentaciones guardadas">{decks.map(item => <button key={item.id} className={deck?.id === item.id ? 'selected' : ''} onClick={() => { setSelected(item.id); setIndex(0); }} onKeyDown={event => { if (['Delete', 'Backspace'].includes(event.key) && !busy && !adding && !deleting) { event.preventDefault(); setDeleteTarget(item); } }}><div className="presentation-cover"><SlideImage mediaId={item.slides[0].mediaId} label={item.title} /></div><strong>{item.title}</strong><span>{item.slides.length} diapositivas · {item.nativePowerPoint ? 'PowerPoint con efectos' : 'Estáticas'}</span></button>)}</aside>{deck && slide && <section className="presentation-review" aria-label="Revisión de presentación"><div className="section-heading"><div><h2>{deck.title}</h2><p className="muted small">{deck.sourceName}</p>{deck.nativePowerPoint && <p className="native-badge">PowerPoint nativo · necesita su auxiliar de Windows</p>}</div><div className="presentation-actions"><button className="button" disabled={busy || adding || deleting} onClick={() => setDeleteTarget(deck)}><Trash2 size={16} />Eliminar de biblioteca</button><button className="button primary" disabled={adding || deleting} onClick={async () => { setAdding(true); try { await onAdd(presentationItem(deck)); } catch { setError('No se pudo añadir la presentación al culto.'); } finally { setAdding(false); } }}><Plus size={16} />Añadir presentación al culto</button></div></div><div className="presentation-preview"><SlideImage mediaId={slide.mediaId} label={`Diapositiva ${index + 1}`} /></div><div className="presentation-controls"><button className="button" aria-label="Anterior en vista previa" disabled={index <= 0} onClick={() => setIndex(index - 1)}><ChevronLeft size={17} />Anterior</button><span>{index + 1} / {deck.slides.length}</span><button className="button" aria-label="Siguiente en vista previa" disabled={index >= deck.slides.length - 1} onClick={() => setIndex(index + 1)}>Siguiente<ChevronRight size={17} /></button></div><div className="presentation-thumbnails">{deck.slides.map((slide, position) => <button key={slide.number} className={index === position ? 'selected' : ''} aria-label={`Ver diapositiva ${position + 1}`} aria-pressed={index === position} onClick={() => setIndex(position)}><SlideImage mediaId={slide.mediaId} label={`Miniatura ${position + 1}`} /><span>{position + 1}</span></button>)}</div>{deck.warnings.map(warning => <p key={warning} className="presentation-notice">{warning}</p>)}<p className="muted small">Esta vista previa no modifica la salida. Al añadirla al culto, usa Proyectar y las flechas ← → para controlarla.</p></section>}</div>}
    {deleteTarget && <Modal title="¿Eliminar de la biblioteca?" onClose={() => { if (!deleting) setDeleteTarget(undefined); }}><p>Vas a eliminar <strong>{deleteTarget.title}</strong> de Presentaciones.</p><p className="muted small">Las copias que añadiste a tus cultos, sus imágenes y la salida en vivo se conservan. Tu archivo PowerPoint original no se toca. Para retirarla de un culto, usa “Quitar del culto” en Mi culto.</p><div className="modal-footer"><button className="button" disabled={deleting} onClick={() => setDeleteTarget(undefined)}>Cancelar</button><button className="button" disabled={deleting} onClick={() => void confirmDelete()}><Trash2 size={16} />{deleting ? 'Eliminando…' : 'Eliminar presentación'}</button></div></Modal>}
  </div>;
}
