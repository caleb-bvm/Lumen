import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Globe2, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import { DEFAULT_GEMINI_MODEL, GEMINI_MODELS, geminiRequest } from '../core/gemini';
import type { GeminiResult, GeminiStatus } from '../core/gemini';
import { Modal } from './Modal';
import './gemini.css';

const studioUrl = 'https://aistudio.google.com/apikey';
function GoogleLinks() {
  return <div className="gemini-links"><a href={studioUrl} target="_blank" rel="noreferrer">Obtener clave en Google AI Studio <ArrowUpRight size={13} /></a><a href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noreferrer">Precios y cuotas</a><a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Privacidad y condiciones</a></div>;
}

export function GeminiSettings() {
  const [status, setStatus] = useState<GeminiStatus>();
  const [key, setKey] = useState('');
  const [model, setModel] = useState<string>(DEFAULT_GEMINI_MODEL);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(true);
  const [verified, setVerified] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const editingRef = useRef(false);
  const operation = useRef<AbortController | null>(null);
  useEffect(() => {
    const online = () => { if (!operation.current) setRevision(value => value + 1); };
    window.addEventListener('online', online);
    return () => { window.removeEventListener('online', online); operation.current?.abort(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController(); setBusy(true); setError(''); setVerified(false);
    void geminiRequest<GeminiStatus>('status', undefined, undefined, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setStatus(value); setVerified(true); if (!editingRef.current) setModel(value.model);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [revision]);
  function stopEditing() { editingRef.current = false; setEditing(false); setKey(''); setConsent(false); if (status) setModel(status.model); }
  async function save(disconnect = false) {
    if (!status || busy) return;
    const controller = new AbortController(); operation.current = controller;
    setBusy(true); setError(''); setMessage('');
    try {
      // Refresh the local session token after a server restart; never retry a paid search.
      const fresh = await geminiRequest<GeminiStatus>('status', undefined, undefined, controller.signal);
      const next = await geminiRequest<GeminiStatus>(disconnect ? 'disconnect' : 'config', disconnect ? {} : { key: key.trim(), model, consent }, fresh.csrf, controller.signal);
      if (controller.signal.aborted) return;
      setStatus(next); setVerified(true); stopEditing(); setModel(next.model); setConfirmDisconnect(false);
      setMessage(disconnect ? 'Clave retirada de Lumen. La búsqueda local sigue disponible.' : 'Clave guardada para las próximas veces que abras Lumen. La primera búsqueda comprobará el acceso a Google.');
    } catch (error) { if (!controller.signal.aborted) setError((error as Error).message); }
    finally { if (operation.current === controller) operation.current = null; if (!controller.signal.aborted) setBusy(false); }
  }
  return <section className="settings-card gemini-settings" aria-labelledby="gemini-settings-title">
    <span className="settings-icon"><Sparkles size={22} /></span>
    <h3 id="gemini-settings-title">Asistente con Gemini</h3>
    <span className="integration-status">{busy ? 'Comprobando…' : !verified ? 'No se pudo comprobar la conexión' : status?.configured ? 'Clave guardada en este equipo' : 'Sin configurar'}</span>
    <p>Encuentra alabanzas por nombre o por una frase, con búsqueda de Google y fuentes para revisar.</p>
    {status?.configured && !editing && <div className="gemini-saved">
      <p><ShieldCheck size={17} />Tu clave ya está guardada. No necesitas volver a pegarla al abrir Lumen.</p>
      <p className="muted small">Modelo: {status.model}. Por seguridad, la clave no se muestra. El acceso a Google se comprueba al realizar una búsqueda.</p>
      <div className="gemini-actions"><button className="button" disabled={busy || !verified} onClick={() => { editingRef.current = true; setEditing(true); setMessage(''); }}>Cambiar clave</button><button className="button" disabled={busy || !verified} onClick={() => setConfirmDisconnect(true)}>Desconectar Gemini</button></div>
    </div>}
    {verified && (!status?.configured || editing) && <form onSubmit={event => { event.preventDefault(); void save(); }}>
      <label>{status?.configured ? 'Nueva clave de Gemini (para reemplazar)' : 'Clave de Gemini'}<input type="password" autoComplete="off" spellCheck={false} value={key} onChange={event => setKey(event.target.value)} placeholder="Pega aquí tu clave, no en el chat" minLength={20} maxLength={2048} aria-describedby="gemini-key-help" required disabled={busy} /></label>
      <p id="gemini-key-help" className="muted small">Admite claves nuevas con puntos, como AQ.… Copia el código completo. Se conserva al cerrar y volver a abrir Lumen.</p>
      <label>Modelo de Gemini<select value={model} onChange={event => setModel(event.target.value)} disabled={busy}>{GEMINI_MODELS.map(model => <option key={model} value={model}>{model.replace('gemini-', 'Gemini ')}</option>)}</select></label>
      <label className="gemini-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} /><span>Autorizo enviar a Google las consultas que decida buscar. Entiendo que pueden generar costos en mi proyecto.</span></label>
      <div className="gemini-actions"><button className="button primary" disabled={busy || key.trim().length < 20 || !consent}>{status?.configured ? 'Reemplazar configuración' : 'Guardar clave de Gemini'}</button>{editing && <button type="button" className="button" disabled={busy} onClick={stopEditing}>Cancelar cambio</button>}</div>
    </form>}
    {error && <p className="gemini-error" role="alert">{error} No vuelvas a introducir tu clave solo por un fallo de conexión.</p>}
    {!verified && !busy && <button className="button" onClick={() => setRevision(value => value + 1)}>Volver a comprobar</button>}
    {message && <p className="gemini-message" role="status">{message}</p>}
    <small><ShieldCheck size={14} /> La clave se guarda en un archivo privado de este equipo, no en la biblioteca ni en sus respaldos. No está cifrada: protege tu cuenta del equipo.</small>
    <small>Solo se envía la consulta escrita, nunca tus cultos, notas o archivos. No incluyas datos personales o confidenciales. Google conserva datos según el servicio y sus condiciones.</small>
    {status && <small>{status.used} de {status.limit} intentos usados hoy (reinicio 00:00 UTC). Máximo 3 por minuto. Es un límite de solicitudes, no un tope de dinero; una consulta puede realizar varias búsquedas de Google. Configura también las cuotas de tu proyecto.</small>}
    <GoogleLinks />
    {confirmDisconnect && <Modal title="¿Retirar la clave guardada?" onClose={() => { if (!busy) setConfirmDisconnect(false); }}><p>Solo hazlo si ya no quieres usar esta clave en Lumen. Para buscar después tendrás que introducirla de nuevo. No se revoca en Google.</p><div className="modal-footer"><button className="button" disabled={busy} onClick={() => setConfirmDisconnect(false)}>Cancelar</button><button className="button" disabled={busy} onClick={() => void save(true)}>Retirar clave guardada</button></div></Modal>}
  </section>;
}

// Only Google's search-suggestion widget is HTML. The answer itself stays plain text.
// An opaque-origin sandbox prohibits scripts, forms, same-origin access and navigation of Lumen.
export function SearchSuggestions({ html }: { html: string }) {
  const document = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; script-src 'none'; form-action 'none'; base-uri 'none'"></head><body>${html}</body></html>`;
  return <iframe className="gemini-suggestions" title="Sugerencias de Google Search" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={document} />;
}

export function GeminiSearch({ initialQuery, onSettings }: { initialQuery: string; onSettings: () => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<GeminiStatus>();
  const [result, setResult] = useState<GeminiResult>();
  const [submitted, setSubmitted] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function show() {
    setOpen(true); setQuery(initialQuery); setChecking(true); setError('');
    const controller = new AbortController(); request.current = controller;
    try { setStatus(await geminiRequest<GeminiStatus>('status', undefined, undefined, controller.signal)); }
    catch (error) { if (!controller.signal.aborted) setError((error as Error).message); }
    finally { if (!controller.signal.aborted) setChecking(false); }
  }
  async function search() {
    if (!status?.configured || !consent || busy) return;
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setError(''); setResult(undefined); setSubmitted(query.trim());
    try {
      const fresh = await geminiRequest<GeminiStatus>('status', undefined, undefined, controller.signal);
      if (!fresh.configured) { setStatus(fresh); throw new Error('La clave fue retirada de Lumen. Revisa Configuración.'); }
      const value = await geminiRequest<GeminiResult>('search', { query: query.trim(), consent: true }, fresh.csrf, controller.signal);
      if (!controller.signal.aborted) setResult(value);
    } catch (error) { if (!controller.signal.aborted) setError((error as Error).message); }
    finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        void geminiRequest<GeminiStatus>('status', undefined, undefined, controller.signal).then(setStatus).catch(() => {});
      }
    }
  }
  function close() { request.current?.abort(); setBusy(false); setOpen(false); setResult(undefined); setConsent(false); }
  return <section className={`gemini-search ${open ? 'expanded' : ''}`} aria-label="Búsqueda de alabanzas con Gemini">
    <div className="gemini-heading"><span className="gemini-orb"><Sparkles size={21} /></span><div><h3>¿Recuerdas una frase, pero no el nombre?</h3><p>Identifica la alabanza con Gemini y Google Search.</p></div>{open ? <button className="icon-button" aria-label="Cerrar búsqueda de internet" onClick={close}><X size={18} /></button> : <button className="button" onClick={() => void show()}><Globe2 size={16} />Buscar en internet</button>}</div>
    {open && <div className="gemini-body">
      {checking && <p role="status">Comprobando la configuración local…</p>}
      {status && !status.configured && <div className="gemini-setup"><p>Falta tu clave de Gemini para activar la búsqueda. La biblioteca local ya funciona sin ella.</p><button className="button primary" onClick={onSettings}>Configurar Gemini</button></div>}
      {status?.configured && <form onSubmit={event => { event.preventDefault(); void search(); }}>
        <label>Nombre o frase de la alabanza<textarea rows={2} maxLength={300} minLength={3} required value={query} disabled={busy} onChange={event => setQuery(event.target.value)} placeholder="Por ejemplo: la canción que habla de la bondad de Dios" /></label>
        <div className="gemini-query-note"><span>Solo se envía este texto a Google.</span><span>{query.length}/300</span></div>
        <label className="gemini-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} /><span>Enviar esta consulta a Google. Puede tener costo. No incluyo información privada.</span></label>
        <div className="gemini-actions"><button className="button primary" disabled={busy || !consent || query.trim().length < 3 || status.used >= status.limit}><Search size={16} />{busy ? 'Buscando con Gemini…' : 'Identificar alabanza'}</button>{busy && <button type="button" className="button" onClick={() => { request.current?.abort(); setBusy(false); setError('Búsqueda cancelada. Si Google ya la recibió, puede consumir cuota.'); }}>Cancelar búsqueda</button>}<span className="muted small">{Math.max(0, status.limit - status.used)} intentos disponibles hoy · 00:00 UTC</span></div>
      </form>}
      {error && <p className="gemini-error" role="alert">{error}</p>}
      {busy && <p className="gemini-message" role="status">Consultando Google… La proyección y tu biblioteca continúan funcionando.</p>}
      {result && <article className="gemini-result" aria-label="Resultado de Gemini"><div className="gemini-result-header"><span className="eyebrow">{result.grounded ? 'RESPUESTA CON FUENTES WEB' : 'SIN VERIFICACIÓN WEB'}</span><span className="muted small">{result.model}</span></div><h4>Tu consulta: {submitted}</h4>{!result.grounded && <p className="gemini-warning">Gemini no aportó fuentes de una búsqueda verificable. Toma esta respuesta como una sugerencia, no como una identificación confirmada.</p>}<div className="gemini-answer">{result.answer}</div>{result.sources.length > 0 && <div className="gemini-sources"><h4>Fuentes para revisar</h4>{result.sources.map((source, index) => <a key={`${source.uri}-${index}`} href={source.uri} target="_blank" rel="noreferrer"><span>{index + 1}. {source.title}</span><ArrowUpRight size={15} /></a>)}</div>}{result.suggestions && <SearchSuggestions html={result.suggestions} />}<p className="muted small">Gemini puede equivocarse. Comprueba la obra y sus créditos en las fuentes. No se añaden letras ni se envían resultados al proyector automáticamente.</p></article>}
      <p className="gemini-footnote"><ShieldCheck size={14} />La búsqueda local no usa Gemini. Las consultas se envían solo al pulsar “Identificar alabanza”. Los resultados no se guardan en tus respaldos.</p>
    </div>}
  </section>;
}
