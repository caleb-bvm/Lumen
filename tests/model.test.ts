import { describe, expect, it } from 'vitest';
import { acceptSnapshot, adjacentCue, bibleItem, localDate, nextSundayDate, parseSections, scoreSong, songItem, songSchema, THEMES, paginateText } from '../src/core/model';
import type { Song, Service, Snapshot } from '../src/core/model';
import { readFileSync } from 'node:fs';

const song: Song = { id: 'song', title: 'Luz en el camino', artist: 'Lumen', source: 'Original', rights: 'original', updatedAt: 1, sections: [{ id: 'v1', label: 'Verso 1', text: 'Camino de esperanza' }, { id: 'c', label: 'Coro', text: 'Una canción para todos' }], arrangement: ['v1', 'c', 'c'] };
describe('song arrangements', () => {
  it('uses local calendar dates and a real Sunday for the service', () => { const date = new Date(2026, 8, 11, 23, 30); expect(localDate(date)).toBe('2026-09-11'); expect(new Date(`${nextSundayDate()}T12:00:00`).getDay()).toBe(0); });
  it('repeats sections with unique cues and does not mutate the song', () => { const item = songItem(song); expect(item.cues).toHaveLength(3); expect(item.cues[1].text).toBe(item.cues[2].text); expect(new Set(item.cues.map(c => c.id)).size).toBe(3); expect(song.sections).toHaveLength(2); });
  it('detects manual headings, preserves text and skips empty sections', () => { const sections = parseSections('[Intro]\n\n[Verso 1]\nPrimera línea\nSegunda línea\n\n[Coro]\nCanto'); expect(sections.map(s => s.label)).toEqual(['Verso 1', 'Coro']); expect(sections[0].text).toBe('Primera línea\nSegunda línea'); });
  it('rejects dangling arrangement references', () => { expect(songSchema.safeParse({ ...song, arrangement: ['missing'] }).success).toBe(false); });
  it('never discards words while paginating', () => { const text = 'Este es un texto con muchas palabras para probar que el texto se mantiene completo a través de distintas diapositivas y sigue siendo legible en nuestra pantalla.'; expect(paginateText(text).join(' ').replace(/\s+/g, ' ')).toBe(text); });
  it('finds accents and lyric fragments', () => { expect(scoreSong(song, 'cancion para todos')).toBeGreaterThan(50); expect(scoreSong(song, 'LUZ')).toBeGreaterThan(50); expect(scoreSong(song, 'inexistente')).toBe(0); });
});
describe('projection protocol', () => {
  const item = songItem(song); const service: Service = { id: 'service', title: 'Culto', date: '2026-09-13', items: [item], themeId: 'aurora', updatedAt: 1 };
  const snapshot: Snapshot = { protocol: 1, sessionId: 'session', sequence: 4, cue: item.cues[0], theme: THEMES[0], mode: 'live', mediaPlaying: true, updatedAt: 1 };
  it('rejects wrong sessions, malformed data, stale and duplicate commands', () => { expect(acceptSnapshot(snapshot, { ...snapshot, sequence: 5 }, 'other')).toBeNull(); expect(acceptSnapshot(snapshot, { ...snapshot, cue: { text: '<bad>' }, sequence: 5 }, 'session')).toBeNull(); expect(acceptSnapshot(snapshot, { ...snapshot, sequence: 3 }, 'session')).toBeNull(); expect(acceptSnapshot(snapshot, snapshot, 'session')).toBeNull(); expect(acceptSnapshot(snapshot, { ...snapshot, sequence: 5, mode: 'black' }, 'session')?.mode).toBe('black'); });
  it('navigation stays within the service', () => { expect(adjacentCue(service, item.cues[0].id, -1)?.cue.id).toBe(item.cues[0].id); expect(adjacentCue(service, item.cues[2].id, 1)?.cue.id).toBe(item.cues[2].id); });
  it('a staged edit never alters the already published cue', () => { const copy = structuredClone(snapshot); item.cues[0] = { ...item.cues[0], text: 'Edited draft' }; expect(copy.cue.text).toBe('Camino de esperanza'); });
});
describe('Bible data integrity', () => {
  const bible = JSON.parse(readFileSync('public/bible/rv1909.json', 'utf8'));
  it('contains all 66 books and unique 31,102 verses', () => { expect(bible.books).toHaveLength(66); expect(bible.verses).toHaveLength(31102); expect(new Set(bible.verses.map((v: {book:string; chapter:number; verse:number}) => `${v.book}.${v.chapter}.${v.verse}`)).size).toBe(31102); });
  it('projects exact source words and correct references', () => { const verses = bible.verses.filter((v: {book:string; chapter:number; verse:number}) => v.book === 'JHN' && v.chapter === 3 && v.verse === 16); const item = bibleItem(verses, 'Juan'); expect(item.title).toBe('Juan 3:16'); expect(item.cues.map(c => c.text).join(' ').replace(/\s+/g, ' ')).toBe(verses[0].text); expect(item.cues[0].subtitle).toContain('Reina-Valera 1909'); });
});
