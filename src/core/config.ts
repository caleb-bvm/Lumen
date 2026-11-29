import { z } from 'zod';

/**
 * Runtime settings live in /lumen-config.json (dist/lumen-config.json after building).
 * They are edited after compiling; no project key is written in the source code.
 * The Supabase "anon"/"publishable" key and the Microsoft client ID are public by design:
 * access is protected by Row Level Security and by Microsoft consent, not by hiding them.
 */
const supabaseUrl = z.string().trim().refine(value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && url.pathname.replace(/\/+$/, '') === ''; } catch { return false; }
}, 'La dirección de Supabase debe empezar con https:// y no llevar rutas.');

export const configSchema = z.object({
  supabaseUrl: z.union([z.literal(''), supabaseUrl]).default(''),
  supabaseAnonKey: z.string().trim().max(4000).default(''),
  microsoftClientId: z.union([z.literal(''), z.string().trim().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'El ID de aplicación de Microsoft debe tener el formato 00000000-0000-0000-0000-000000000000.')]).default(''),
  maxCloudFileMB: z.number().int().min(1).max(5000).default(50),
}).passthrough();
export type LumenConfig = z.infer<typeof configSchema> & { problems: string[] };

export const EMPTY_CONFIG: LumenConfig = { supabaseUrl: '', supabaseAnonKey: '', microsoftClientId: '', maxCloudFileMB: 50, problems: [] };
export const hasSupabase = (config: LumenConfig) => !!config.supabaseUrl && !!config.supabaseAnonKey;

export function parseConfig(input: unknown): LumenConfig {
  const result = configSchema.safeParse(input ?? {});
  if (result.success) {
    const problems: string[] = [];
    if (!!result.data.supabaseUrl !== !!result.data.supabaseAnonKey) problems.push('Falta la dirección o la clave pública de Supabase en lumen-config.json.');
    if (/service_role|sb_secret_/i.test(result.data.supabaseAnonKey) || roleOf(result.data.supabaseAnonKey) === 'service_role') problems.push('La clave de Supabase es secreta (service_role). Usa solo la clave pública «anon» o «publishable».');
    return { ...result.data, ...(problems.length ? { supabaseUrl: '', supabaseAnonKey: '' } : {}), problems };
  }
  return { ...EMPTY_CONFIG, problems: result.error.issues.map(issue => issue.message) };
}

function roleOf(key: string) {
  try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role as string | undefined; } catch { return undefined; }
}

let cached: Promise<LumenConfig> | undefined;
export function loadConfig(fetcher: typeof fetch = fetch): Promise<LumenConfig> {
  cached ??= fetcher('/lumen-config.json', { cache: 'no-store' })
    .then(async response => response.ok ? parseConfig(await response.json()) : { ...EMPTY_CONFIG, problems: ['No se encontró lumen-config.json junto a index.html.'] })
    .catch(() => ({ ...EMPTY_CONFIG, problems: ['No se pudo leer lumen-config.json (revisa la conexión o el formato JSON).'] }));
  return cached;
}
export const resetConfigCache = () => { cached = undefined; };
