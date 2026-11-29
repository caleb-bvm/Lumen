import { useEffect, useRef, useState } from 'react';
import { Cloud, LogOut, MonitorUp, Presentation, Search, Square, X } from 'lucide-react';
import type { Cue, ServiceItem, Snapshot, WebPowerPoint } from '../core/model';
import { loadConfig } from '../core/config';
import { captureElement, createEmbedLink, EMBED_LINK_SCOPES, isPersonalAccount, microsoftAccount, MicrosoftError, microsoftToken, mirror, mirrorSupported, parseEmbedInput, READ_SCOPES, searchPresentations, signInMicrosoft, signOutMicrosoft, webPowerPointItem } from '../core/webPowerPoint';
import type { DriveFile } from '../core/webPowerPoint';
import { outputWindowRef } from '../core/presentation';
import './web-powerpoint.css';

const IFRAME_ALLOW = 'fullscreen; autoplay; clipboard-write';

/** What the projector (full) or a preview card shows for a PowerPoint para la Web cue. */
export function WebPowerPointStage({ cue, mode, full }: { cue: Cue; mode: 'live' | 'clear' | 'black'; full: boolean }) {
  const web = cue.webPowerPoint!;
  const [stream, setStream] = useState<MediaStream | null>(mirror.get());
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => mirror.subscribe(setStream), []);
  useEffect(() => { if (video.current) video.current.srcObject = stream; }, [stream, web.display]);
  if (!full) return <div className="web-ppt-card"><Presentation size={22} /><strong>{web.title}</strong><small>PowerPoint para la Web · se controla {web.display === 'mirror' ? 'en el panel (reflejo)' : 'en la ventana del proyector'}</small></div>;
  const hidden = mode !== 'live';
  return <div className="web-ppt-stage">
    {web.display === 'mirror'
      ? (stream ? <video ref={video} autoPlay muted playsInline /> : <div className="web-ppt-wait">Esperando el reflejo desde el panel de Lumen…</div>)
      : web.embedUrl ? <iframe key={web.embedUrl} src={web.embedUrl} title={web.title} allow={IFRAME_ALLOW} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <div className="web-ppt-wait">Falta la dirección de la presentación.</div>}
    {hidden && <div className="web-ppt-black" />}
  </div>;
}

/** Projector window: lets the panel hand over the live mirror stream (same origin). */
export function exposeMirrorReceiver() {
  (window as unknown as { lumenSetMirror?: (stream: MediaStream | null) => void }).lumenSetMirror = stream => mirror.set(stream);
}

/** Library section: connect a presentation without converting it. */
export function WebPowerPointConnect({ onAdd }: { onAdd: (item: ServiceItem) => Promise<void> }) {
  const [code, setCode] = useState(''); const [title, setTitle] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false);
  const [clientId, setClientId] = useState('');
  const [account, setAccount] = useState<{ name: string; personal: boolean } | null>(null);
  const [explained, setExplained] = useState(false);
  const [query, setQuery] = useState(''); const [files, setFiles] = useState<DriveFile[]>();
  const [pendingPersonal, setPendingPersonal] = useState<DriveFile>();
  useEffect(() => { void loadConfig().then(async config => { setClientId(config.microsoftClientId); if (config.microsoftClientId) { const current = await microsoftAccount(config.microsoftClientId).catch(() => null); if (current) setAccount({ name: current.username, personal: isPersonalAccount(current) }); } }); }, []);
  const act = (task: () => Promise<void>) => async () => { setError(''); setNotice(''); setBusy(true); try { await task(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo completar.'); } finally { setBusy(false); } };

  const addPasted = act(async () => {
    const parsed = parseEmbedInput(code);
    if ('error' in parsed) throw new Error(parsed.error);
    await onAdd(webPowerPointItem({ title: title.trim() || 'Presentación de PowerPoint', source: 'embed', embedUrl: parsed.url }));
    setCode(''); setTitle(''); setNotice('Presentación añadida al culto. Se reproduce desde Microsoft: necesita Internet durante el culto.');
  });
  const connect = act(async () => { const result = await signInMicrosoft(clientId); setAccount({ name: result.username, personal: isPersonalAccount(result) }); setFiles(undefined); });
  const search = act(async () => setFiles(await searchPresentations(await microsoftToken(clientId, READ_SCOPES), query)));
  const choose = (file: DriveFile) => act(async () => {
    const name = file.name.replace(/\.[^.]+$/, '');
    if (account?.personal) { setPendingPersonal(file); return; }
    await onAdd(webPowerPointItem({ title: name, source: 'onedrive-business', driveId: file.driveId, itemId: file.id }));
    setNotice(`«${name}» añadida al culto. Al proyectarla, Lumen pedirá a Microsoft una vista temporal.`);
  })();
  const confirmPersonal = act(async () => {
    const file = pendingPersonal!; const name = file.name.replace(/\.[^.]+$/, '');
    const url = await createEmbedLink(await microsoftToken(clientId, EMBED_LINK_SCOPES), file);
    await onAdd(webPowerPointItem({ title: name, source: 'onedrive-personal', embedUrl: url, driveId: file.driveId, itemId: file.id }));
    setPendingPersonal(undefined); setNotice(`«${name}» añadida al culto.`);
  });
  const disconnect = act(async () => { await signOutMicrosoft(clientId); setAccount(null); setFiles(undefined); });

  return <section className="web-ppt-connect">
    <div className="web-ppt-head"><Presentation size={18} /><div><h2>PowerPoint para la Web (con animaciones)</h2><p>La presentación original se reproduce con el visor de Microsoft, sin convertirla a imágenes ni a video. Se ven las animaciones y transiciones que PowerPoint para la Web admite. <strong>Los botones de Lumen no pueden avanzarla:</strong> se avanza con clic, flechas o el control remoto dentro del visor.</p></div></div>
    <div className="web-ppt-columns">
      <div className="web-ppt-box">
        <h3>1. Pegar el código «Insertar» <small>(no pide permisos)</small></h3>
        <ol><li>Abre la presentación en PowerPoint para la Web (OneDrive).</li><li>Archivo → Compartir → <strong>Insertar esta presentación</strong> y copia el código.</li><li>Pégalo aquí.</li></ol>
        <label>Nombre en el culto<input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="Anuncios del domingo" /></label>
        <label>Código o enlace<textarea rows={3} value={code} onChange={e => setCode(e.target.value)} placeholder='<iframe src="https://onedrive.live.com/embed?..."></iframe>' /></label>
        <button className="button primary" onClick={() => void addPasted()} disabled={busy || !code.trim()}>Añadir al culto</button>
        <small className="muted">Aviso: cualquiera que tenga ese enlace puede ver la presentación.</small>
      </div>
      <div className="web-ppt-box">
        <h3>2. Elegir desde mi OneDrive</h3>
        {!clientId ? <p className="muted">Para usar esta opción, añade el «ID de aplicación» de Microsoft en lumen-config.json (ver la guía).</p>
          : !account ? (!explained ? <>
            <p>Lumen abrirá una ventana de Microsoft para que inicies sesión. Microsoft te pedirá permiso para:</p>
            <ul><li><strong>Leer tus archivos</strong> (Files.Read): solo para buscar y mostrar tus presentaciones. Lumen no los modifica.</li><li>Con una cuenta <strong>personal</strong>, al elegir un archivo se pedirá además <strong>crear un enlace para insertar</strong> (Files.ReadWrite). Te lo explicaremos antes.</li></ul>
            <p className="muted">Lumen nunca ve tu contraseña de Microsoft. Puedes retirar el permiso en account.microsoft.com → Privacidad → Aplicaciones.</p>
            <button className="button primary" onClick={() => setExplained(true)}>Entendido, continuar</button>
          </> : <button className="button primary" onClick={() => void connect()} disabled={busy}><Cloud size={15} />Conectar con Microsoft</button>)
          : <>
            <p className="web-ppt-account"><Cloud size={14} />{account.name} · {account.personal ? 'cuenta personal' : 'cuenta de trabajo o escuela'}<button className="icon-button" aria-label="Desconectar Microsoft" onClick={() => void disconnect()}><LogOut size={14} /></button></p>
            <form className="web-ppt-search" onSubmit={e => { e.preventDefault(); void search(); }}><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar presentación (vacío = todas)" maxLength={100} /><button className="button" disabled={busy}><Search size={14} />Buscar</button></form>
            {files && (files.length ? <ul className="web-ppt-files">{files.map(file => <li key={file.id}><button onClick={() => choose(file)} disabled={busy}><Presentation size={14} /><span>{file.name}</span><small>{file.modified ? new Date(file.modified).toLocaleDateString('es') : ''}</small></button></li>)}</ul> : <p className="muted">No se encontraron presentaciones.</p>)}
            {!account.personal && <small className="muted">Cuentas de trabajo o escuela: Microsoft no documenta si su vista insertada reproduce las animaciones igual que el modo presentación. Pruébalo antes del culto.</small>}
          </>}
      </div>
    </div>
    {pendingPersonal && <div className="web-ppt-consent" role="dialog" aria-modal="true"><div>
      <h3>Permiso para crear un enlace</h3>
      <p>En OneDrive personal, Microsoft solo permite insertar una presentación mediante un <strong>enlace para insertar</strong>. Para crearlo, Microsoft te pedirá el permiso <strong>Files.ReadWrite</strong> (leer y escribir tus archivos). Lumen solo lo usará para crear ese enlace de «{pendingPersonal.name}».</p>
      <p><strong>Importante:</strong> cualquier persona que tenga el enlace podrá ver la presentación. Puedes quitarlo después en OneDrive → Compartir → Administrar acceso.</p>
      <p className="muted">Si prefieres no conceder ese permiso, usa la opción 1 («Pegar el código Insertar»).</p>
      <div className="web-ppt-actions"><button className="button" onClick={() => setPendingPersonal(undefined)}>Cancelar</button><button className="button primary" onClick={() => void confirmPersonal()} disabled={busy}>Conceder y añadir</button></div>
    </div></div>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    {notice && <p className="auth-message" role="status">{notice}</p>}
  </section>;
}

/** Operator panel while a PowerPoint para la Web cue is live. */
export function WebPowerPointDock({ snapshot, send }: { snapshot: Snapshot; send: (patch: Partial<Pick<Snapshot, 'cue'>>) => Promise<boolean> }) {
  const web = snapshot.mode === 'live' ? snapshot.cue.webPowerPoint : undefined;
  const [minimized, setMinimized] = useState(false); const [error, setError] = useState('');
  const [mirroring, setMirroring] = useState<MediaStream | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const live = useRef<MediaStream | null>(null);
  // Only talks to the projector window this panel opened; never opens or closes windows.
  const handOver = (stream: MediaStream | null) => {
    const target = outputWindowRef.current;
    const receiver = target && !target.closed ? (target as unknown as { lumenSetMirror?: (s: MediaStream | null) => void }).lumenSetMirror : undefined;
    if (!receiver) { if (stream) throw new Error('Abre la proyección desde este panel (botón «Abrir proyección») y vuelve a intentarlo.'); return; }
    receiver(stream);
  };
  const stop = () => {
    if (!live.current) return;
    live.current.getTracks().forEach(track => track.stop()); live.current = null; setMirroring(null);
    try { handOver(null); } catch { /* projector already closed */ }
  };
  useEffect(() => { if (web?.display !== 'mirror') stop(); }, [web?.display, web?.embedUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!web) return null;
  const setDisplay = (display: WebPowerPoint['display']) => void send({ cue: { ...snapshot.cue, webPowerPoint: { ...web, display } } });
  const start = async () => {
    setError('');
    try {
      const stream = await captureElement(frame.current!);
      stream.getVideoTracks()[0].addEventListener('ended', stop);
      try { handOver(stream); } catch (failure) { stream.getTracks().forEach(track => track.stop()); throw failure; }
      live.current = stream; setMirroring(stream);
    } catch (failure) { setError(failure instanceof Error && failure.name !== 'NotAllowedError' ? failure.message : 'No se concedió el permiso para capturar la pestaña.'); }
  };
  return <aside className={`web-ppt-dock ${minimized ? 'minimized' : ''} ${web.display}`} aria-label="PowerPoint para la Web en vivo">
    <header><Presentation size={15} /><strong>{web.title}</strong><span className="tiny-dot" /><small>En vivo</small><button className="icon-button" onClick={() => setMinimized(!minimized)} aria-label={minimized ? 'Mostrar panel' : 'Minimizar panel'}>{minimized ? <MonitorUp size={14} /> : <X size={14} />}</button></header>
    {!minimized && <>
      <div className="segment web-ppt-mode"><button className={web.display === 'projector' ? 'active' : ''} onClick={() => setDisplay('projector')}>Controlar en el proyector</button><button className={web.display === 'mirror' ? 'active' : ''} onClick={() => setDisplay('mirror')} disabled={!mirrorSupported() || !web.embedUrl}>Reflejar desde aquí</button></div>
      {web.display === 'projector' ? <p className="web-ppt-help">Haz <strong>un clic dentro de la ventana del proyector</strong> y avanza con clic, flechas o el control remoto. Los botones y flechas de Lumen no mueven esta presentación; úsalos para pasar al siguiente momento del culto.</p> : <>
        <div ref={frame} className="web-ppt-frame">{web.embedUrl && <iframe src={web.embedUrl} title={web.title} allow={IFRAME_ALLOW} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}</div>
        <p className="web-ppt-help">Controla la presentación aquí (clic dentro del visor y flechas). El proyector muestra en vivo esta zona; agranda la ventana para más nitidez. No se transmite el audio.</p>
        {mirroring ? <button className="button" onClick={stop}><Square size={13} />Dejar de reflejar</button> : <button className="button primary" onClick={() => void start()}><MonitorUp size={14} />Reflejar en el proyector</button>}
      </>}
      {!mirrorSupported() && <small className="muted">Reflejar requiere Chrome o Edge de escritorio.</small>}
      {error && <p className="auth-error">{error}</p>}
    </>}
  </aside>;
}
export { MicrosoftError };
