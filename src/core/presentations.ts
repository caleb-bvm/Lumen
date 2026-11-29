import { MAX_PRESENTATION_FILE_BYTES, prepareStorage } from './storage';
import { z } from 'zod';
import { db, hashBlob } from './db';
import { nativeDeckSchema, uid } from './model';
import type { MediaAsset, NativeDeck, PresentationDeck } from './model';

const convertedSchema = z.object({ warnings: z.array(z.string().max(500)).max(20), slides: z.array(z.object({ number: z.number().int().min(1).max(80), data: z.string().max(12 * 1024 * 1024) })).min(1).max(80) });
export const MAX_PRESENTATION_BYTES = MAX_PRESENTATION_FILE_BYTES;
export const MAX_PRESENTATION_SLIDES = 80;
export const MAX_SLIDE_BYTES = 8 * 1024 * 1024;
export const MAX_PRESENTATION_IMAGE_BYTES = 250 * 1024 * 1024;

export function validatePresentationFile(file: File) {
  if (!/\.(pdf|pptx)$/i.test(file.name)) throw new Error('Selecciona un PDF o un archivo .pptx. Si tienes un .ppt antiguo, guarda una copia como PDF.');
  if (!file.size) throw new Error('El archivo está vacío. Selecciona una presentación válida.');
  if (file.size > MAX_PRESENTATION_BYTES) throw new Error('El límite es 250 MB por presentación. Reduce imágenes o divide el archivo.');
}
export async function removePresentationFromLibrary(id: string) {
  return db.transaction('rw', db.presentations, async () => {
    const deck = await db.presentations.get(id);
    if (!deck) throw new Error('Esta presentación ya no está en la biblioteca.');
    // Keep slide assets: services, the live snapshot and undo of removed service items
    // can still reference them. Removing a library entry must never interrupt output.
    await db.presentations.delete(id);
    return deck;
  });
}
export async function restorePresentationToLibrary(deck: PresentationDeck) {
  return db.transaction('rw', db.presentations, async () => {
    const existing = await db.presentations.where('sourceHash').equals(deck.sourceHash).filter(candidate => candidate.nativePowerPoint?.computerId === deck.nativePowerPoint?.computerId).first();
    if (existing) return existing;
    await db.presentations.put(deck); return deck;
  });
}
export async function savePresentation(file: File, raw: unknown, signal?: AbortSignal, nativePowerPoint?: NativeDeck) {
  const converted = convertedSchema.parse(raw);
  if (converted.slides.some((slide, index) => nativePowerPoint ? slide.number <= (converted.slides[index - 1]?.number ?? 0) : slide.number !== index + 1)) throw new Error('El orden de las diapositivas no es válido. No se guardó la presentación.');
  const images: Blob[] = []; let total = 0;
  for (const slide of converted.slides) {
    signal?.throwIfAborted();
    const bytes = Uint8Array.from(atob(slide.data), c => c.charCodeAt(0)); total += bytes.length;
    if (total > MAX_PRESENTATION_IMAGE_BYTES || bytes.length > MAX_SLIDE_BYTES) throw new Error('Las diapositivas ocupan demasiado espacio. Divide la presentación.');
    images.push(new Blob([bytes], { type: 'image/jpeg' }));
  }
  return savePresentationImages(file, images, converted.warnings, signal, nativePowerPoint, converted.slides.map(slide => slide.number));
}

// Both importers use the same atomic storage path. No partial deck is visible.
export async function savePresentationImages(file: File, images: Blob[], warnings: string[], signal?: AbortSignal, nativePowerPoint?: NativeDeck, numbers?: number[]) {
  validatePresentationFile(file);
  if (!images.length || images.length > MAX_PRESENTATION_SLIDES) throw new Error('Importa entre 1 y 80 diapositivas por archivo.');
  const checkedWarnings = z.array(z.string().max(500)).max(20).parse(warnings);
  signal?.throwIfAborted();
  const sourceHash = await hashBlob(file);
  const native = nativePowerPoint ? nativeDeckSchema.parse(nativePowerPoint) : undefined;
  if (native && native.deckId !== sourceHash) throw new Error('El auxiliar devolvió otro archivo. No se guardó la presentación.');
  if (native && (!numbers || numbers.length !== images.length || numbers.some((number, index) => !Number.isInteger(number) || number < 1 || number > 80 || number <= (numbers[index - 1] ?? 0)))) throw new Error('El orden de las diapositivas nativas no es válido.');
  const assets: MediaAsset[] = []; let total = 0;
  for (const [index, blob] of images.entries()) {
    signal?.throwIfAborted();
    total += blob.size;
    const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    if (total > MAX_PRESENTATION_IMAGE_BYTES || blob.size > MAX_SLIDE_BYTES || blob.type !== 'image/jpeg' || header[0] !== 0xff || header[1] !== 0xd8) throw new Error('No se pudo verificar una diapositiva. No se guardó la presentación.');
    const bitmap = await createImageBitmap(blob);
    const valid = bitmap.width > 0 && bitmap.height > 0 && bitmap.width <= 1920 && bitmap.height <= 1920; bitmap.close();
    if (!valid) throw new Error('Una diapositiva tiene dimensiones no admitidas.');
    assets.push({ id: uid(), name: `${file.name.slice(0, 230)} · ${index + 1}`, type: 'image', mime: 'image/jpeg', blob, hash: await hashBlob(blob), size: blob.size, createdAt: Date.now(), presentationSlide: true });
  }
  signal?.throwIfAborted();
  await prepareStorage(total);
  return db.transaction('rw', db.presentations, db.media, async () => {
    const existing = await db.presentations.where('sourceHash').equals(sourceHash).filter(deck => deck.nativePowerPoint?.computerId === native?.computerId).first(); if (existing) return existing;
    const deck: PresentationDeck = { id: uid(), title: file.name.replace(/\.(pptx|pdf)$/i, '').slice(0, 200) || 'Presentación', sourceName: file.name.slice(0, 300), sourceHash, createdAt: Date.now(), warnings: checkedWarnings, nativePowerPoint: native, slides: assets.map((asset, index) => ({ mediaId: asset.id, number: native ? numbers![index] : index + 1 })) };
    signal?.throwIfAborted();
    await db.media.bulkAdd(assets); await db.presentations.add(deck); signal?.throwIfAborted(); return deck;
  });
}
