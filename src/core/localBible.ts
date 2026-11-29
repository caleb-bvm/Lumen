import { z } from 'zod';
import type { BibleData } from './model';

export const RVR1960_KEY = 'bible-rvr1960';
// SHA-256 of the canonical JSON generated and verified from the supplied PDF.
const RVR1960_HASH = 'd84c520fa6d4b816c3f40c51b96d687065825fa6c99bf5ac561ee120ab6c87ef';
export const localBibleSchema = z.object({
  version: z.literal('RVR1960'), source: z.string().max(500), license: z.string().max(1000),
  books: z.array(z.object({ id: z.string().max(3), name: z.string().max(80), chapters: z.number().int().min(1).max(150) })).length(66),
  verses: z.array(z.object({ book: z.string().max(3), chapter: z.number().int().min(1).max(150), verse: z.number().int().min(1).max(176), text: z.string().min(1).max(16000) })).length(31104),
});

export async function validateRvr1960(value: unknown): Promise<BibleData> {
  const parsed = localBibleSchema.safeParse(value);
  if (!parsed.success) throw new Error('Selecciona el archivo rvr1960-lumen.json preparado para Lumen. No se puede importar este archivo como Reina-Valera 1960.');
  const bytes = new TextEncoder().encode(JSON.stringify(parsed.data));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== RVR1960_HASH) throw new Error('El texto no coincide con la Biblia verificada. Usa el archivo rvr1960-lumen.json de la entrega original.');
  return parsed.data;
}
