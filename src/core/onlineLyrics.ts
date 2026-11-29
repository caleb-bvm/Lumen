import { z } from 'zod';
import { parseSections, uid } from './model';
import type { Section, Song } from './model';

export const onlineTrackSchema = z.object({
  id: z.number().int().nonnegative(), trackName: z.string().min(1).max(200), artistName: z.string().max(200),
  albumName: z.string().max(300).nullish(), duration: z.number().nonnegative().nullish(), instrumental: z.boolean(),
  plainLyrics: z.string().max(64000).nullish(), syncedLyrics: z.string().max(96000).nullish(),
});
export type OnlineTrack = z.infer<typeof onlineTrackSchema>;
export const trackSource = (id: number) => `https://lrclib.net/api/get/${id}`;

// Preserve order and repetitions. Unmarked blocks are not guessed to be choruses.
export function prepareLyrics(track: OnlineTrack): { sections: Section[]; inferred: boolean } {
  let raw = track.plainLyrics?.trim() || track.syncedLyrics?.trim() || '';
  if (track.instrumental || !raw) throw new Error('Esta versión no tiene una letra disponible. Elige otra grabación.');
  if (!track.plainLyrics?.trim()) {
    const timed: { time: number; text: string; order: number }[] = [];
    for (const [order, line] of raw.split(/\r?\n/).entries()) {
      const tags = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
      const text = line.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim();
      for (const tag of tags) timed.push({ time: Number(tag[1]) * 60 + Number(tag[2]) + Number(`0.${tag[3] ?? 0}`), text, order });
    }
    if (timed.length) raw = timed.sort((a, b) => a.time - b.time || a.order - b.order).map(line => line.text).join('\n');
  }
  const clean = raw.replace(/\r\n?/g, '\n').split('\n')
    .filter(line => !/^\s*\[(?:ar|ti|al|by|offset|length|re|ve):.*\]\s*$/i.test(line))
    .map(line => line.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').replace(/<\d{1,3}:\d{2}(?:\.\d{1,3})?>/g, '').trim()).join('\n').trim();
  if (!clean) throw new Error('La fuente no contiene texto utilizable.');
  const heading = /^(?:\[([^\]\n]+)\]|((?:verso|estrofa|coro|estribillo|pre[- ]?coro|puente|intro|outro|final|verse|chorus|pre[- ]?chorus|bridge|refrain)(?:\s+\d+)?):?)$/i;
  let marked = false;
  const normalized = clean.split('\n').map(line => {
    const match = line.match(heading); if (!match) return line;
    marked = true;
    const label = (match[1] ?? match[2]).replace(/^pre[- ]?chorus/i, 'Pre-coro').replace(/^chorus/i, 'Coro').replace(/^verse/i, 'Verso').replace(/^bridge/i, 'Puente').replace(/^refrain/i, 'Estribillo');
    return `[${label.slice(0, 100)}]`;
  }).join('\n');
  const sections = marked ? parseSections(normalized) : clean.split(/\n\s*\n/).filter(Boolean).map((text, i) => ({ id: `section-${i + 1}`, label: `Estrofa ${i + 1} · revisar`, text }));
  if (!sections.length || sections.length > 100 || sections.some(s => s.text.length > 16000)) throw new Error('La letra es demasiado extensa para importarla. Usa el editor manual.');
  return { sections, inferred: !marked };
}
export function onlineSongDraft(track: OnlineTrack, sections: Section[]): Song {
  return { id: uid(), title: track.trackName, artist: track.artistName, source: `LRCLIB · ${trackSource(track.id)}`, rights: 'unspecified', sections, arrangement: sections.map(s => s.id), updatedAt: Date.now() };
}
