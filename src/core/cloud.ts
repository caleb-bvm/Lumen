import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { LumenConfig } from './config';
import type { OutgoingRow, RemoteRow, RemoteStore } from './sync';

export const MIN_PASSWORD = 8;
export const MEDIA_BUCKET = 'lumen-media';
const ROW_COLUMNS = 'collection,record_id,data,deleted,updated_at';

/**
 * Supabase keeps only the session tokens, and only in sessionStorage: closing the tab ends the
 * session and the password is asked again next time. Lumen never stores the password.
 */
export function createCloudClient(config: LumenConfig, storage: Storage = sessionStorage): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { storage, storageKey: 'lumen-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
  });
}

export function validateEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!email) return 'Escribe tu correo.';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || /\.\./.test(email)) return 'Ese correo no parece válido. Revisa que esté completo (ejemplo: nombre@gmail.com).';
  return '';
}
export function validatePassword(password: string, confirm?: string) {
  if (password.length < MIN_PASSWORD) return `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`;
  if (password.length > 72) return 'La contraseña puede tener como máximo 72 caracteres.';
  if (!password.trim()) return 'La contraseña no puede ser solo espacios.';
  if (confirm !== undefined && password !== confirm) return 'Las dos contraseñas no coinciden.';
  return '';
}
export const isConfirmed = (user: User | null | undefined) => !!user?.email_confirmed_at || !!user?.confirmed_at;

export function authMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const text = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error ?? '');
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(text)) return 'Correo o contraseña incorrectos.';
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(text)) return 'Todavía no confirmas tu correo. Abre el mensaje que te enviamos y pulsa el enlace; luego vuelve a entrar.';
  if (code === 'user_already_exists' || /already registered/i.test(text)) return 'Ese correo ya tiene una cuenta. Entra con tu contraseña o recupérala.';
  if (code === 'weak_password' || /password should|weak/i.test(text)) return `La contraseña es demasiado débil. Usa al menos ${MIN_PASSWORD} caracteres combinando letras y números.`;
  if (/rate limit|over_email_send_rate_limit|too many/i.test(`${code} ${text}`)) return 'Se enviaron demasiados correos o intentos seguidos. Espera unos minutos y vuelve a intentarlo.';
  if (code === 'same_password' || /different from the old/i.test(text)) return 'La nueva contraseña debe ser distinta de la anterior.';
  if (code === 'email_address_invalid' || /email address .* invalid|invalid email/i.test(text)) return 'Supabase rechazó ese correo. Usa una dirección real a la que tengas acceso.';
  if (code === 'signup_disabled' || /signups not allowed/i.test(text)) return 'El registro de cuentas está desactivado en Supabase.';
  if (/fetch|network/i.test(text)) return 'No hay conexión con el servidor de cuentas. Revisa Internet o usa el modo invitado.';
  return 'No se pudo completar la operación. Inténtalo de nuevo.';
}

/** Where confirmation and recovery e-mails send the person back (must be in Supabase's Redirect URLs). */
export const appUrl = () => `${location.origin}/`;

/** Reads what Supabase put in the address after clicking an e-mail link, before the client consumes it. */
export function readAuthRedirect(hash: string) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const type = params.get('type');
  const error = params.get('error_code') || params.get('error');
  if (error) return { kind: 'error' as const, message: error === 'otp_expired' ? 'El enlace del correo caducó o ya se usó. Pide uno nuevo.' : 'El enlace del correo no es válido. Pide uno nuevo.' };
  if (type === 'recovery') return { kind: 'recovery' as const };
  if (type === 'signup' || type === 'email_change' || type === 'invite' || type === 'magiclink') return { kind: 'confirmed' as const };
  return null;
}

export function supabaseRemote(client: SupabaseClient, userId: string): RemoteStore {
  const path = (hash: string) => `${userId}/${hash}`;
  return {
    async pull(since) {
      const rows: RemoteRow[] = [];
      for (let from = 0; ; from += 1000) {
        let query = client.from('lumen_records').select(ROW_COLUMNS).order('updated_at', { ascending: true }).order('record_id', { ascending: true }).range(from, from + 999);
        if (since) query = query.gt('updated_at', since);
        const { data, error } = await query;
        if (error) throw error;
        rows.push(...(data as RemoteRow[]));
        if (!data || data.length < 1000) return rows;
      }
    },
    async push(rows: OutgoingRow[]) {
      const { data, error } = await client.from('lumen_records').upsert(rows.map(row => ({ ...row, user_id: userId })), { onConflict: 'user_id,collection,record_id' }).select(ROW_COLUMNS);
      if (error) throw error;
      return data as RemoteRow[];
    },
    async uploadBlob(hash, blob) {
      const { error } = await client.storage.from(MEDIA_BUCKET).upload(path(hash), blob, { upsert: true, contentType: blob.type || 'application/octet-stream', cacheControl: '31536000' });
      if (error && !/exists|Duplicate/i.test(error.message)) throw error;
    },
    async downloadBlob(hash, mime) {
      const { data, error } = await client.storage.from(MEDIA_BUCKET).download(path(hash));
      if (error || !data) throw error ?? new Error('download');
      return new Blob([data], { type: mime });
    },
  };
}
