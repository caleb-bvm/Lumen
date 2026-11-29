export const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash'] as const;
export const DEFAULT_GEMINI_MODEL = GEMINI_MODELS[0];
export const GEMINI_DAILY_LIMIT = 20;
export interface GeminiStatus {
  configured: boolean;
  model: string;
  csrf: string;
  used: number;
  limit: number;
}
export interface GeminiResult {
  answer: string;
  sources: { title: string; uri: string }[];
  suggestions: string;
  grounded: boolean;
  model: string;
}

export async function geminiRequest<T>(path: string, body?: unknown, csrf?: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/gemini/${path}`, {
      method: body === undefined ? 'GET' : 'POST', cache: 'no-store', signal,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Lumen-CSRF': csrf ?? '' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('No se pudo contactar con Lumen. Abre la aplicación con “Abrir Lumen” y comprueba la conexión. Tu biblioteca local sigue disponible.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? 'La conexión de Gemini necesita reiniciar Lumen. Cierra y vuelve a abrir “Abrir Lumen”.');
  return data as T;
}
