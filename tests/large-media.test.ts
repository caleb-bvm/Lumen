import { afterEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { hashBlob } from '../src/core/db';
import { MB, mediaLimit, prepareStorage } from '../src/core/storage';
import { validatePresentationFile } from '../src/core/presentations';

afterEach(() => vi.unstubAllGlobals());
it('hashes several chunks without reading the entire file and preserves SHA-256 compatibility', async () => {
  const bytes = new Uint8Array(9 * MB + 17).fill(57);
  const blob = new Blob([bytes]);
  vi.spyOn(blob, 'arrayBuffer').mockRejectedValue(new Error('Full file read forbidden'));
  const slices = vi.spyOn(blob, 'slice');
  expect(await hashBlob(blob)).toBe(createHash('sha256').update(bytes).digest('hex'));
  expect(slices).toHaveBeenCalledTimes(3);
  expect(await hashBlob(new Blob())).toBe(createHash('sha256').digest('hex'));
});
it('accepts a 200 MB presentation and retains the new upper bound', () => {
  validatePresentationFile({name: 'Charla.pdf', size: 200 * MB} as File);
  expect(() => validatePresentationFile({name: 'Charla.pptx', size: 251 * MB} as File)).toThrow('250 MB');
  expect(mediaLimit('video/mp4')).toBe(2048 * MB);
  expect(mediaLimit('image/png')).toBe(250 * MB);
});
it('detects insufficient estimated space, but allows denied persistence and unknown quota', async () => {
  vi.stubGlobal('navigator', {storage: {persist: async () => false, estimate: async () => ({quota: 500 * MB, usage: 400 * MB})}});
  await expect(prepareStorage(110 * MB)).rejects.toThrow('No hay espacio suficiente');
  await expect(prepareStorage(20 * MB)).resolves.toBeUndefined();
  vi.stubGlobal('navigator', {});
  await expect(prepareStorage(200 * MB)).resolves.toBeUndefined();
});
