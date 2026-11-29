import { describe, expect, it } from 'vitest';
import { onlineSongDraft, prepareLyrics } from '../src/core/onlineLyrics';
import type { OnlineTrack } from '../src/core/onlineLyrics';
import { songItem, songSchema } from '../src/core/model';

const track: OnlineTrack = { id: 123, trackName: 'Alabanza de prueba', artistName: 'Lumen', instrumental: false, plainLyrics: '[Verse 1]\nTexto original de prueba.\n\n[Chorus]\nCantamos juntos aquí.\n\n[Verse 2]\nOtro verso de ejemplo.\n\n[Chorus]\nCantamos juntos aquí.' };
describe('free lyrics preparation', () => {
  it('preserves labels, every repeated chorus and the source, without projecting or guessing rights', () => {
    const prepared = prepareLyrics(track); expect(prepared.inferred).toBe(false);
    expect(prepared.sections.map(s => s.label)).toEqual(['Verso 1', 'Coro', 'Verso 2', 'Coro']);
    const draft = onlineSongDraft(track, prepared.sections);
    expect(songSchema.safeParse(draft).success).toBe(true);
    expect(draft.source).toContain('https://lrclib.net/api/get/123'); expect(draft.rights).toBe('unspecified');
    expect(songItem(draft).cues.map(c => c.text)).toEqual(prepared.sections.map(s => s.text));
  });
  it('marks unstructured blocks for review rather than inventing a chorus', () => {
    const prepared = prepareLyrics({ ...track, plainLyrics: 'Una línea.\nOtra línea.\n\nRepetición.\n\nRepetición.' });
    expect(prepared.inferred).toBe(true); expect(prepared.sections).toHaveLength(3);
    expect(prepared.sections.every(s => s.label.includes('revisar'))).toBe(true);
    expect(prepared.sections[1].text).toBe(prepared.sections[2].text);
  });
  it('recognizes Spanish headings and strips CRLF without losing text', () => {
    const prepared = prepareLyrics({ ...track, plainLyrics: 'Estrofa 1:\r\nTexto.\r\nCoro:\r\nRespuesta.' });
    expect(prepared.sections.map(s => s.label)).toEqual(['Estrofa 1', 'Coro']);
    expect(prepared.sections.map(s => s.text)).toEqual(['Texto.', 'Respuesta.']);
  });
  it('expands repeated LRC timestamps chronologically and removes metadata', () => {
    const prepared = prepareLyrics({ ...track, plainLyrics: null, syncedLyrics: '[ar:Autor]\n[00:01.00][00:09.00]Estribillo de prueba.\n[00:05.00]Otra línea.' });
    expect(prepared.sections[0].text).toBe('Estribillo de prueba.\nOtra línea.\nEstribillo de prueba.');
    expect(prepared.inferred).toBe(true);
  });
  it('rejects instrumentals, missing text and oversized sections', () => {
    expect(() => prepareLyrics({ ...track, instrumental: true })).toThrow('no tiene');
    expect(() => prepareLyrics({ ...track, plainLyrics: '' })).toThrow('no tiene');
    expect(() => prepareLyrics({ ...track, plainLyrics: 'a'.repeat(16001) })).toThrow('extensa');
  });
});
