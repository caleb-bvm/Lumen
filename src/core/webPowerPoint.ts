import { isAllowedEmbedHost, uid, webPowerPointSchema } from './model';
import type { ServiceItem, WebPowerPoint } from './model';

/**
 * PowerPoint para la Web insertado (iframe de Microsoft). Reproduce la presentación original con las
 * animaciones y transiciones que PowerPoint para la Web admite. Microsoft no ofrece una API para
 * controlar ese visor desde la página que lo contiene: se avanza haciendo clic o con el teclado
 * dentro del propio visor. Ver docs/21-powerpoint-web-analisis.md.
 */
export { WEB_POWERPOINT_HOSTS, isAllowedEmbedHost, webPowerPointSchema } from './model';
export type { WebPowerPoint } from './model';

/** Accepts the «Insertar» code copied from PowerPoint para la Web, or just its address. */
export function parseEmbedInput(input: string): { url: string } | { error: string } {
  const text = input.trim();
  if (!text) return { error: 'Pega el código «Insertar» o el enlace de la presentación.' };
  const fromIframe = text.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
  const candidate = (fromIframe ?? text).replace(/&amp;/g, '&');
  let url: URL;
  try { url = new URL(candidate); } catch { return { error: 'No se reconoce el código. En PowerPoint para la Web usa Archivo → Compartir → Insertar y copia el código completo.' }; }
  if (url.protocol !== 'https:') return { error: 'La dirección debe empezar con https://.' };
  if (!isAllowedEmbedHost(url.hostname.toLowerCase())) return { error: 'Solo se aceptan presentaciones alojadas en Microsoft (OneDrive o SharePoint).' };
  if (url.username || url.password) return { error: 'La dirección no es válida.' };
  return { url: url.toString() };
}

export function webPowerPointItem(info: Omit<WebPowerPoint, 'display'> & { display?: WebPowerPoint['display'] }): ServiceItem {
  const value = webPowerPointSchema.parse(info);
  return { id: uid(), title: value.title, type: 'presentation', cues: [{ id: uid(), type: 'text', label: 'PowerPoint para la Web', text: '', subtitle: value.title, webPowerPoint: value }] };
}

// ---------------- Microsoft sign-in (MSAL) and Microsoft Graph ----------------
/** Least privilege: read the person's own files. Files.ReadWrite is asked only to create an embed link (personal OneDrive). */
export const READ_SCOPES = ['Files.Read'];
export const EMBED_LINK_SCOPES = ['Files.ReadWrite'];
const PERSONAL_TENANT = '9188040d-6c67-4c5b-b112-36a304b66dad';
const GRAPH = 'https://graph.microsoft.com/v1.0';

type Msal = import('@azure/msal-browser').PublicClientApplication;
type MsalAccount = import('@azure/msal-browser').AccountInfo;
let msal: Promise<Msal> | undefined; let msalClient = '';
async function client(clientId: string) {
  if (!msal || msalClient !== clientId) {
    msalClient = clientId;
    msal = import('@azure/msal-browser').then(async ({ PublicClientApplication }) => {
      const app = new PublicClientApplication({
        auth: { clientId, authority: 'https://login.microsoftonline.com/common', redirectUri: `${location.origin}/ms-redirect.html`, postLogoutRedirectUri: `${location.origin}/ms-redirect.html` },
        // Tokens only for this tab; nothing is kept after closing it. No password ever reaches Lumen.
        cache: { cacheLocation: 'sessionStorage' },
      });
      await app.initialize(); return app;
    });
  }
  return msal;
}
export class MicrosoftError extends Error {}
export const isPersonalAccount = (account: MsalAccount) => account.tenantId === PERSONAL_TENANT;

export async function microsoftAccount(clientId: string) {
  const app = await client(clientId); return app.getActiveAccount() ?? app.getAllAccounts()[0] ?? null;
}
export async function signInMicrosoft(clientId: string) {
  const app = await client(clientId);
  try {
    const result = await app.loginPopup({ scopes: READ_SCOPES, prompt: 'select_account' });
    app.setActiveAccount(result.account); return result.account;
  } catch (error) { throw new MicrosoftError(microsoftMessage(error)); }
}
export async function signOutMicrosoft(clientId: string) {
  const app = await client(clientId); const account = app.getActiveAccount();
  if (account) await app.clearCache({ account });
}
export async function microsoftToken(clientId: string, scopes: string[]) {
  const app = await client(clientId);
  const account = app.getActiveAccount() ?? app.getAllAccounts()[0];
  if (!account) throw new MicrosoftError('Conecta tu cuenta de Microsoft primero.');
  try { return (await app.acquireTokenSilent({ scopes, account })).accessToken; }
  catch {
    try { return (await app.acquireTokenPopup({ scopes, account })).accessToken; }
    catch (error) { throw new MicrosoftError(microsoftMessage(error)); }
  }
}
export function microsoftMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'errorCode' in error ? String(error.errorCode) : '';
  const text = error instanceof Error ? error.message : String(error ?? '');
  if (code === 'user_cancelled' || /user_cancelled|cancel/i.test(text)) return 'Se canceló el inicio de sesión con Microsoft.';
  if (code === 'popup_window_error' || /popup/i.test(code + text)) return 'El navegador bloqueó la ventana de Microsoft. Permite ventanas emergentes para este sitio y vuelve a intentarlo.';
  if (/consent_required|AADSTS65001/i.test(code + text)) return 'No se concedió el permiso solicitado. Sin ese permiso puedes usar «Pegar código de inserción».';
  if (/AADSTS50011|redirect/i.test(text)) return 'La dirección de retorno no está registrada en Microsoft Entra. Revisa la guía de configuración (ms-redirect.html).';
  if (/AADSTS700016|unauthorized_client/i.test(text)) return 'El ID de aplicación de Microsoft no es válido o no admite este tipo de cuenta.';
  if (/network|fetch/i.test(text)) return 'No hay conexión con Microsoft.';
  return 'No se pudo conectar con Microsoft. Inténtalo de nuevo.';
}

export type DriveFile = { id: string; name: string; driveId: string; size: number; modified: string };
export async function searchPresentations(token: string, query: string, fetcher: typeof fetch = fetch): Promise<DriveFile[]> {
  const q = (query.trim() || 'pptx').replace(/'/g, "''").slice(0, 100);
  const response = await fetcher(`${GRAPH}/me/drive/root/search(q='${encodeURIComponent(q)}')?$select=id,name,size,lastModifiedDateTime,parentReference,file&$top=100`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new MicrosoftError(response.status === 401 || response.status === 403 ? 'Microsoft no permitió leer tus archivos. Vuelve a conectar tu cuenta.' : 'No se pudo buscar en OneDrive.');
  const body = await response.json() as { value?: { id: string; name: string; size?: number; lastModifiedDateTime?: string; parentReference?: { driveId?: string }; file?: unknown }[] };
  return (body.value ?? []).filter(item => item.file && /\.(pptx|ppsx|pptm|ppt|pps)$/i.test(item.name) && item.parentReference?.driveId)
    .map(item => ({ id: item.id, name: item.name, driveId: item.parentReference!.driveId!, size: item.size ?? 0, modified: item.lastModifiedDateTime ?? '' }));
}
/** OneDrive personal: creates an «embed» link (anyone with the link can view it). Needs Files.ReadWrite. */
export async function createEmbedLink(token: string, file: Pick<DriveFile, 'driveId' | 'id'>, fetcher: typeof fetch = fetch) {
  const response = await fetcher(`${GRAPH}/drives/${encodeURIComponent(file.driveId)}/items/${encodeURIComponent(file.id)}/createLink`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'embed' }) });
  if (!response.ok) throw new MicrosoftError('Microsoft no permitió crear el enlace para insertar. Puedes usar «Pegar código de inserción».');
  const body = await response.json() as { link?: { webUrl?: string; webHtml?: string } };
  const parsed = parseEmbedInput(body.link?.webHtml || body.link?.webUrl || '');
  if ('error' in parsed) throw new MicrosoftError('Microsoft devolvió un enlace que Lumen no puede insertar.');
  return parsed.url;
}
/** OneDrive para la empresa / SharePoint: short-lived embeddable address (Files.Read). Requested again on every projection. */
export async function previewUrl(token: string, file: { driveId: string; itemId: string }, fetcher: typeof fetch = fetch) {
  const response = await fetcher(`${GRAPH}/drives/${encodeURIComponent(file.driveId)}/items/${encodeURIComponent(file.itemId)}/preview`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
  if (!response.ok) throw new MicrosoftError('No se pudo abrir la presentación en Microsoft. Comprueba que sigues conectado y que el archivo existe.');
  const body = await response.json() as { getUrl?: string };
  const parsed = parseEmbedInput(body.getUrl ?? '');
  if ('error' in parsed) throw new MicrosoftError('Microsoft no devolvió una vista insertable para este archivo.');
  return parsed.url;
}

// ---------------- Live mirror from the panel to the projector window ----------------
type Listener = (stream: MediaStream | null) => void;
const listeners = new Set<Listener>(); let mirrorStream: MediaStream | null = null;
export const mirror = {
  get: () => mirrorStream,
  set(stream: MediaStream | null) { mirrorStream = stream; listeners.forEach(listener => listener(stream)); },
  subscribe(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
export const mirrorSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia && 'CropTarget' in globalThis;

/** Captures this tab (with permission) and crops it to the PowerPoint viewer. Chrome/Edge desktop. */
export async function captureElement(element: HTMLElement) {
  if (!mirrorSupported()) throw new Error('Tu navegador no permite reflejar una parte de la pestaña. Usa Chrome o Edge de escritorio, o el modo «Controlar en el proyector».');
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' } as DisplayMediaStreamOptions);
  const [track] = stream.getVideoTracks();
  const target = await (globalThis as unknown as { CropTarget: { fromElement(element: Element): Promise<unknown> } }).CropTarget.fromElement(element);
  try { await (track as unknown as { cropTo(target: unknown): Promise<void> }).cropTo(target); }
  catch { stream.getTracks().forEach(t => t.stop()); throw new Error('Elige «Esta pestaña» en la ventana de permiso para reflejar la presentación.'); }
  return stream;
}
