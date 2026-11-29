import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import Dexie from 'dexie';
import { Cloud, CloudOff, Eye, EyeOff, LogOut, RefreshCw, Trash2, UserRound, Copy } from 'lucide-react';
import { db, initialize, openWorkspace } from '../core/db';
import { hasSupabase, loadConfig } from '../core/config';
import type { LumenConfig } from '../core/config';
import { appUrl, authMessage, createCloudClient, isConfirmed, MIN_PASSWORD, readAuthRedirect, supabaseRemote, validateEmail, validatePassword } from '../core/cloud';
import { startSync, syncOnce } from '../core/sync';
import type { SyncStatus } from '../core/sync';
import { accountDbName, cleanupGuests, copyLegacyInto, endGuest, guestDbName, legacyDecisionKey, legacySummary, startGuestHeartbeat } from '../core/workspace';
import type { LegacySummary } from '../core/workspace';
import { localDate, THEMES, uid } from '../core/model';
import './auth.css';

type Screen = 'loading' | 'login' | 'signup' | 'forgot' | 'recovery' | 'check-email' | 'legacy' | 'ready';
export type AccountInfo = { kind: 'guest' } | { kind: 'account'; email: string };
const MODE_KEY = 'lumen-mode';

export function AuthGate({ children }: { children: (account: ReactNode) => ReactNode }) {
  const [screen, setScreen] = useState<Screen>('loading');
  const [config, setConfig] = useState<LumenConfig>();
  const [info, setInfo] = useState<AccountInfo>();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [needsResend, setNeedsResend] = useState(false);
  const [legacy, setLegacy] = useState<LegacySummary | null>(null);
  const [status, setStatus] = useState<SyncStatus>();
  const client = useRef<SupabaseClient | null>(null);
  const user = useRef<User | null>(null);
  const sync = useRef<{ syncNow: () => Promise<void>; stop: () => void } | null>(null);
  const stopHeartbeat = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    const redirect = readAuthRedirect(location.hash);
    void (async () => {
      const loaded = await loadConfig(); if (cancelled) return; setConfig(loaded);
      const resumingGuest = sessionStorage.getItem(MODE_KEY) === 'guest';
      void cleanupGuests(resumingGuest ? guestDbName() : null).catch(() => {});
      if (resumingGuest && !redirect) { await enterGuest(); return; }
      if (!hasSupabase(loaded)) { setScreen('login'); return; }
      const supabase = createCloudClient(loaded); client.current = supabase;
      supabase.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') { clearHash(); setScreen('recovery'); } });
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (redirect?.kind === 'error') { clearHash(); setError(redirect.message); setScreen('login'); return; }
      if (redirect?.kind === 'recovery') { clearHash(); setScreen(data.session ? 'recovery' : 'login'); if (!data.session) setError('El enlace para cambiar la contraseña no es válido o caducó. Pide uno nuevo.'); return; }
      if (redirect?.kind === 'confirmed') {
        // Confirming the e-mail does not log the person in: the password is always asked.
        clearHash(); await supabase.auth.signOut({ scope: 'local' });
        setMessage('Correo confirmado. Ahora entra con tu correo y tu contraseña.'); setScreen('login'); return;
      }
      if (data.session?.user && sessionStorage.getItem(MODE_KEY) === 'account') { await enterAccount(data.session.user); return; }
      if (data.session) await supabase.auth.signOut({ scope: 'local' });
      setScreen('login');
    })();
    return () => { cancelled = true; sync.current?.stop(); stopHeartbeat.current(); };
  }, []);

  const enterGuest = async () => {
    const name = guestDbName(); sessionStorage.setItem(MODE_KEY, 'guest');
    openWorkspace(name); await initialize({ samples: true });
    stopHeartbeat.current = startGuestHeartbeat(name);
    setInfo({ kind: 'guest' }); setScreen('ready');
  };

  const enterAccount = async (account: User) => {
    if (!isConfirmed(account)) { await client.current?.auth.signOut({ scope: 'local' }); setNeedsResend(true); setError('Todavía no confirmas tu correo. Abre el mensaje que te enviamos y pulsa el enlace.'); setScreen('login'); return; }
    user.current = account; sessionStorage.setItem(MODE_KEY, 'account');
    const workspace = openWorkspace(accountDbName(account.id));
    await initialize({ samples: false });
    const remote = supabaseRemote(client.current!, account.id);
    const maxBlobBytes = (config?.maxCloudFileMB ?? (await loadConfig()).maxCloudFileMB) * 1024 * 1024;
    setScreen('loading'); setMessage('Descargando los cultos y alabanzas de tu cuenta…');
    try { await Promise.race([syncOnce(workspace, remote, { maxBlobBytes }), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 25000))]); } catch { /* Continue with the local copy; the background sync retries. */ }
    if (!await workspace.services.count()) {
      await workspace.services.add({ id: uid(), title: 'Culto de hoy', date: localDate(), items: [], themeId: THEMES[0].id, updatedAt: Date.now() });
    }
    setMessage('');
    setInfo({ kind: 'account', email: account.email ?? '' });
    sync.current = startSync(workspace, remote, { maxBlobBytes, onStatus: setStatus });
    const summary = localStorage.getItem(legacyDecisionKey(account.id)) ? null : await legacySummary();
    if (summary) { setLegacy(summary); setScreen('legacy'); } else setScreen('ready');
  };

  const run = (task: () => Promise<void>) => async (event?: FormEvent) => {
    event?.preventDefault(); setError(''); setMessage(''); setBusy(true);
    try { await task(); } catch (failure) { setError(authMessage(failure)); } finally { setBusy(false); }
  };
  const check = (problem: string) => { if (problem) { setError(problem); throw Object.assign(new Error(problem), { handled: true }); } };
  const guarded = (task: () => Promise<void>) => run(async () => { try { await task(); } catch (failure) { if ((failure as { handled?: boolean }).handled) return; throw failure; } });

  const login = guarded(async () => {
    check(validateEmail(email)); check(password ? '' : 'Escribe tu contraseña.');
    const { data, error: failure } = await client.current!.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (failure) { setNeedsResend(failure.code === 'email_not_confirmed'); throw failure; }
    setPassword(''); await enterAccount(data.user);
  });
  const signup = guarded(async () => {
    check(validateEmail(email)); check(validatePassword(password, confirm));
    const { data, error: failure } = await client.current!.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: appUrl() } });
    if (failure) throw failure;
    setPassword(''); setConfirm('');
    if (data.session) {
      // The project confirms e-mails automatically: warn instead of silently entering.
      await client.current!.auth.signOut({ scope: 'local' });
      setError('Atención: en Supabase está desactivada la confirmación de correo («Confirm email»). Actívala para que solo entren correos reales.');
    }
    setNeedsResend(true); setScreen('check-email');
  });
  const resend = guarded(async () => {
    check(validateEmail(email));
    const { error: failure } = await client.current!.auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: appUrl() } });
    if (failure) throw failure;
    setMessage('Te enviamos otro mensaje de confirmación. Revisa también la carpeta de correo no deseado.');
  });
  const forgot = guarded(async () => {
    check(validateEmail(email));
    const { error: failure } = await client.current!.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: appUrl() });
    if (failure) throw failure;
    setMessage('Si ese correo tiene una cuenta, te enviamos un enlace para crear una nueva contraseña.');
  });
  const recover = guarded(async () => {
    check(validatePassword(password, confirm));
    const { error: failure } = await client.current!.auth.updateUser({ password });
    if (failure) throw failure;
    await client.current!.auth.signOut({ scope: 'local' });
    setPassword(''); setConfirm(''); setScreen('login'); setMessage('Contraseña cambiada. Entra con tu correo y la nueva contraseña.');
  });

  const decideLegacy = async (copy: boolean) => {
    setBusy(true); setError('');
    try {
      if (copy) { const copied = await copyLegacyInto(db); void sync.current?.syncNow(); setMessage(`Se copiaron ${copied.songs} alabanzas y ${copied.services} cultos a tu cuenta. El original sigue intacto en este navegador.`); }
      if (user.current) localStorage.setItem(legacyDecisionKey(user.current.id), copy ? 'copied' : 'skipped');
      setScreen('ready');
    } catch { setError('No se pudo copiar. Tus datos originales no se modificaron.'); } finally { setBusy(false); }
  };

  const signOut = async (wipe = false) => {
    if (info?.kind === 'guest') {
      if (!window.confirm('Al salir del modo invitado se borra todo lo que hiciste en esta sesión. ¿Salir?')) return;
      stopHeartbeat.current(); db.close(); await endGuest(guestDbName());
    } else {
      if (wipe && !window.confirm('Se cerrará la sesión y se borrará la copia de esta cuenta guardada en este equipo. Lo que ya está en la nube no se borra; los archivos que solo estaban en este equipo se perderán. ¿Continuar?')) return;
      try { await sync.current?.syncNow(); } catch { /* best effort: unsent changes stay in this computer */ }
      sync.current?.stop();
      // Local scope: other computers using the same account stay connected.
      await client.current?.auth.signOut({ scope: 'local' }); sessionStorage.removeItem(MODE_KEY);
      if (wipe) { const name = db.name; db.close(); await Dexie.delete(name); }
    }
    location.replace('/');
  };

  const legacyCard = legacy && <>
        <h1>Datos guardados en este navegador</h1>
        <p className="auth-note">Este navegador tiene una biblioteca de la versión anterior: {legacy.songs} alabanzas, {legacy.services} cultos, {legacy.presentations} presentaciones y {legacy.media} archivos. ¿Quieres copiarla a tu cuenta? El original no se borra ni se modifica.</p>
        <button className="button primary auth-wide" onClick={() => void decideLegacy(true)} disabled={busy}>{busy ? 'Copiando…' : 'Copiar a mi cuenta'}</button>
        <button className="button auth-wide" onClick={() => void decideLegacy(false)} disabled={busy}>Ahora no</button>
        <small className="muted">Podrás copiarla más tarde desde el menú de tu cuenta.</small>
        {error && <p className="auth-error" role="alert">{error}</p>}
      </>;
  if ((screen === 'ready' || screen === 'legacy') && info) return <>
    {children(<AccountChip info={info} status={status} onSync={() => void sync.current?.syncNow()} onSignOut={wipe => void signOut(wipe)} onCopyLegacy={info.kind === 'account' ? async () => { const summary = await legacySummary(); if (!summary) { window.alert('No hay datos de la versión anterior en este navegador.'); return; } setLegacy(summary); setScreen('legacy'); } : undefined} />)}
    {screen === 'legacy' && <div className="auth-overlay" role="dialog" aria-modal="true"><section className="auth-card">{legacyCard}</section></div>}
    {message && <div className="auth-toast" role="status" onClick={() => setMessage('')}>{message}</div>}
  </>;

  const cloud = !!config && hasSupabase(config);
  const passwordInput = (label: string, value: string, set: (v: string) => void, autoComplete: string) => <label>{label}<span className="auth-password"><input type={show ? 'text' : 'password'} value={value} onChange={e => set(e.target.value)} autoComplete={autoComplete} minLength={autoComplete === 'new-password' ? MIN_PASSWORD : undefined} maxLength={72} required /><button type="button" className="icon-button" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>;
  const emailInput = <label>Correo<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" inputMode="email" maxLength={254} required autoFocus /></label>;

  return <main className="auth-screen">
    <section className="auth-card" aria-live="polite">
      <div className="auth-brand"><div className="brand-mark">l<span>ı</span></div><div><strong>Lumen Church</strong><small>Cada momento, en su luz.</small></div></div>
      {screen === 'loading' && <p className="muted">{message || 'Preparando Lumen…'}</p>}
      {screen === 'login' && <>
        <h1>Entrar</h1>
        {cloud ? <form noValidate onSubmit={login}>{emailInput}{passwordInput('Contraseña', password, setPassword, 'current-password')}<button className="button primary auth-wide" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button></form>
          : <p className="auth-note">Las cuentas aún no están configuradas en este sitio. {config?.problems[0] ?? 'Completa lumen-config.json con los datos de Supabase.'} Mientras tanto puedes usar el modo invitado.</p>}
        {cloud && <div className="auth-links"><button className="text-button" onClick={() => { setError(''); setMessage(''); setScreen('signup'); }}>Crear una cuenta</button><button className="text-button" onClick={() => { setError(''); setMessage(''); setScreen('forgot'); }}>Olvidé mi contraseña</button></div>}
        {needsResend && cloud && <button className="text-button" onClick={() => void resend()} disabled={busy}>Reenviar el correo de confirmación</button>}
      </>}
      {screen === 'signup' && <>
        <h1>Crear cuenta</h1>
        <p className="auth-note">Usa un correo real: te enviaremos un mensaje para confirmarlo antes de entrar. Todas las personas que entren con este correo y contraseña verán los mismos cultos y alabanzas.</p>
        <form noValidate onSubmit={signup}>{emailInput}{passwordInput(`Contraseña (mínimo ${MIN_PASSWORD} caracteres)`, password, setPassword, 'new-password')}{passwordInput('Repite la contraseña', confirm, setConfirm, 'new-password')}<button className="button primary auth-wide" disabled={busy}>{busy ? 'Creando…' : 'Crear cuenta'}</button></form>
        <button className="text-button" onClick={() => { setError(''); setScreen('login'); }}>Ya tengo cuenta</button>
      </>}
      {screen === 'check-email' && <>
        <h1>Revisa tu correo</h1>
        <p className="auth-note">Si <strong>{email.trim()}</strong> es un correo nuevo, te enviamos un mensaje. Pulsa el enlace para confirmarlo y después entra con tu contraseña. Si ya tenías cuenta, entra o recupera tu contraseña.</p>
        <button className="button auth-wide" onClick={() => void resend()} disabled={busy}>Reenviar el mensaje</button>
        <button className="text-button" onClick={() => { setError(''); setScreen('login'); }}>Volver a entrar</button>
      </>}
      {screen === 'forgot' && <>
        <h1>Recuperar contraseña</h1>
        <p className="auth-note">Te enviaremos un enlace para crear una contraseña nueva.</p>
        <form noValidate onSubmit={forgot}>{emailInput}<button className="button primary auth-wide" disabled={busy}>Enviar enlace</button></form>
        <button className="text-button" onClick={() => { setError(''); setScreen('login'); }}>Volver</button>
      </>}
      {screen === 'recovery' && <>
        <h1>Nueva contraseña</h1>
        <form noValidate onSubmit={recover}>{passwordInput(`Nueva contraseña (mínimo ${MIN_PASSWORD} caracteres)`, password, setPassword, 'new-password')}{passwordInput('Repite la contraseña', confirm, setConfirm, 'new-password')}<button className="button primary auth-wide" disabled={busy}>Guardar contraseña</button></form>
      </>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && screen !== 'loading' && <p className="auth-message" role="status">{message}</p>}
      {['login', 'signup', 'forgot', 'check-email'].includes(screen) && <div className="auth-guest">
        <button className="button auth-wide" onClick={() => void enterGuest()} disabled={busy}><UserRound size={16} />Entrar como invitado</button>
        <small>Como invitado no se guarda nada: todo se borra al salir o al cerrar la pestaña.</small>
      </div>}
    </section>
  </main>;
}

function clearHash() { history.replaceState(null, '', location.pathname + location.search); }

function AccountChip({ info, status, onSync, onSignOut, onCopyLegacy }: { info: AccountInfo; status?: SyncStatus; onSync: () => void; onSignOut: (wipe?: boolean) => void; onCopyLegacy?: () => void }) {
  const [open, setOpen] = useState(false);
  const label = info.kind === 'guest' ? 'Invitado' : info.email;
  const state = info.kind === 'guest' ? 'No se guarda' : status?.state === 'syncing' ? 'Sincronizando…' : status?.state === 'ok' ? 'Guardado en la nube' : status?.state === 'offline' ? 'Sin conexión' : status?.state === 'error' ? 'Reintentando' : 'Conectando…';
  return <div className="account-chip">
    <button className={`account-button ${info.kind}`} onClick={() => setOpen(!open)} aria-expanded={open} title={label}>{info.kind === 'guest' ? <UserRound size={14} /> : status?.state === 'ok' || status?.state === 'syncing' ? <Cloud size={14} /> : <CloudOff size={14} />}<span><strong>{label}</strong><small>{state}</small></span></button>
    {open && <div className="account-menu" role="menu">
      {info.kind === 'guest' ? <p>Estás como invitado. Nada de lo que hagas se guardará al salir.</p> : <>
        <p>Cuenta: <strong>{info.email}</strong></p>
        {status?.message && <p className="auth-error">{status.message}</p>}
        {!!status?.report?.localOnly.length && <p className="muted">Solo en este equipo (superan el límite de la nube): {status.report.localOnly.slice(0, 5).join(', ')}{status.report.localOnly.length > 5 ? '…' : ''}</p>}
        <button className="button" onClick={onSync}><RefreshCw size={14} />Sincronizar ahora</button>
        {onCopyLegacy && <button className="button" onClick={() => { setOpen(false); onCopyLegacy(); }}><Copy size={14} />Copiar datos de este navegador</button>}
      </>}
      <button className="button" onClick={() => onSignOut()}><LogOut size={14} />{info.kind === 'guest' ? 'Salir y borrar' : 'Cerrar sesión'}</button>
      {info.kind === 'account' && <button className="button" onClick={() => onSignOut(true)}><Trash2 size={14} />Cerrar sesión y borrar de este equipo</button>}
    </div>}
  </div>;
}
