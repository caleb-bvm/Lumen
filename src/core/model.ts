import { z } from 'zod';

export const uid = () => crypto.randomUUID();
export const localDate = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const nextSundayDate = () => { const date = new Date(); date.setDate(date.getDate() + (7 - date.getDay()) % 7); return localDate(date); };
export const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const id = z.string().min(1).max(120);
export const sectionSchema = z.object({ id, label: z.string().min(1).max(100), text: z.string().max(16000) });
export const songSchema = z.object({
  id, title: z.string().min(1).max(200), artist: z.string().max(200),
  source: z.string().min(1).max(500), rights: z.enum(['original', 'public-domain', 'licensed', 'unspecified']),
  sections: z.array(sectionSchema).min(1).max(100), arrangement: z.array(id).max(300), updatedAt: z.number(),
}).refine(s => s.arrangement.length > 0 && s.arrangement.every(id => s.sections.some(x => x.id === id)), 'El arreglo debe referenciar secciones existentes.');
export const themeSchema = z.object({
  id, name: z.string().min(1).max(120),
  background: z.enum(['aurora', 'midnight', 'dawn', 'minimal', 'ocean', 'ember', 'nebula', 'rays', 'tides', 'golden', 'stars', 'rose', 'navy-gold', 'ivory', 'burgundy', 'slate', 'emerald', 'linen', 'silk', 'halo', 'horizon', 'ribbons', 'prism', 'glow']),
  collection: z.enum(['formal', 'ambient']).optional(),
  backgroundMediaId: id.optional(), backgroundMediaType: z.enum(['image', 'video']).optional(),
  motion: z.enum(['none', 'drift', 'breathe', 'flow']).optional(), motionSpeed: z.number().min(15).max(90).optional(),
  fontSize: z.number().min(3).max(8), align: z.enum(['left', 'center', 'right']),
  font: z.enum(['sans', 'serif']), dim: z.number().min(0).max(0.85),
  transition: z.enum(['fade', 'none']), color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  verticalAlign: z.enum(['top', 'center', 'bottom']).optional(), safeMargin: z.number().min(5).max(18).optional(),
  weight: z.enum(['400', '500', '700']).optional(), lineHeight: z.number().min(1.05).max(1.8).optional(),
  letterSpacing: z.number().min(-0.03).max(0.15).optional(), textPanel: z.enum(['none', 'soft', 'solid']).optional(),
});
export const nativeDeckSchema = z.object({ deckId: z.string().regex(/^[a-f0-9]{64}$/), computerId: z.string().regex(/^[a-f0-9]{32}$/) });
export const nativeCueSchema = nativeDeckSchema.extend({ slide: z.number().int().min(1).max(80) });
export type NativeDeck = z.infer<typeof nativeDeckSchema>;
// PowerPoint para la Web (visor de Microsoft insertado). Ver src/core/webPowerPoint.ts.
export const WEB_POWERPOINT_HOSTS = ['onedrive.live.com', '1drv.ms', 'sharepoint.com', 'officeapps.live.com', 'office.com', 'microsoft365.com'];
export const isAllowedEmbedHost = (host: string) => WEB_POWERPOINT_HOSTS.some(allowed => host === allowed || host.endsWith(`.${allowed}`));

const embedUrl = z.string().max(4000).refine(value => { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && isAllowedEmbedHost(url.hostname.toLowerCase()); } catch { return false; } });
export const webPowerPointSchema = z.object({
  title: z.string().min(1).max(200),
  source: z.enum(['embed', 'onedrive-personal', 'onedrive-business']),
  embedUrl: embedUrl.optional(),
  driveId: z.string().max(200).optional(), itemId: z.string().max(200).optional(),
  /** projector: el visor está en la ventana del proyector. mirror: el visor está en el panel y se refleja. */
  display: z.enum(['projector', 'mirror']).default('projector'),
});
export type WebPowerPoint = z.infer<typeof webPowerPointSchema>;
export const cueSchema = z.object({
  id, label: z.string().max(180), text: z.string().max(16000),
  subtitle: z.string().max(1000), type: z.enum(['song', 'bible', 'text', 'image', 'video']), mediaId: id.optional(),
  layout: z.enum(['cover', 'editorial', 'lower-third']).optional(), overline: z.string().max(100).optional(),
  originalSlide: z.boolean().optional(),
  nativePowerPoint: nativeCueSchema.optional(),
  webPowerPoint: webPowerPointSchema.optional(),
});
export const autoplaySchema = z.object({ seconds: z.number().int().min(2).max(600), loop: z.boolean() });
export type AutoplaySettings = z.infer<typeof autoplaySchema>;
export const itemSchema = z.object({ id, title: z.string().max(200), type: z.enum(['song', 'bible', 'text', 'image', 'video', 'presentation']), songId: id.optional(), cues: z.array(cueSchema).min(1).max(1000), presenter: z.string().max(100).optional(), notes: z.string().max(2000).optional(), durationMinutes: z.number().int().min(1).max(180).optional(), autoplay: autoplaySchema.optional() });
export const presentationSchema = z.object({ id, title: z.string().min(1).max(200), sourceName: z.string().max(300), sourceHash: z.string().regex(/^[a-f0-9]{64}$/), createdAt: z.number(), warnings: z.array(z.string().max(500)).max(20), nativePowerPoint: nativeDeckSchema.optional(), slides: z.array(z.object({ mediaId: id, number: z.number().int().min(1).max(80) })).min(1).max(80) });
export type PresentationDeck = z.infer<typeof presentationSchema>;
export function presentationItem(deck: PresentationDeck): ServiceItem {
  const itemId = uid();
  return { id: itemId, title: deck.title, type: 'presentation', cues: deck.slides.map((slide, index) => ({ id: uid(), type: 'image', label: `Diapositiva ${index + 1} de ${deck.slides.length}`, text: '', subtitle: '', mediaId: slide.mediaId, originalSlide: true, nativePowerPoint: deck.nativePowerPoint ? { ...deck.nativePowerPoint, slide: slide.number } : undefined })) };
}
export const serviceSchema = z.object({ id, title: z.string().min(1).max(200), date: z.string().max(30), items: z.array(itemSchema).max(500), themeId: id, updatedAt: z.number(), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional() });
export const snapshotSchema = z.object({
  protocol: z.literal(1), sessionId: id, sequence: z.number().int().nonnegative(),
  cue: cueSchema, theme: themeSchema, mode: z.enum(['live', 'clear', 'black']),
  mediaPlaying: z.boolean(), updatedAt: z.number(),
});
export type Song = z.infer<typeof songSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type Cue = z.infer<typeof cueSchema>;
export type ServiceItem = z.infer<typeof itemSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type MediaAsset = { id: string; name: string; type: 'image' | 'video'; mime: string; blob: Blob; hash: string; size: number; createdAt: number; presentationSlide?: boolean };
export type BibleVerse = { book: string; chapter: number; verse: number; text: string };
export type BibleBook = { id: string; name: string; chapters: number };
export type BibleData = { version: string; source: string; license: string; books: BibleBook[]; verses: BibleVerse[] };

export const THEMES: Theme[] = [
  { id: 'aurora', name: 'Aurora', background: 'aurora', fontSize: 5.2, align: 'center', font: 'sans', dim: 0.18, transition: 'fade', color: '#ffffff' },
  { id: 'midnight', name: 'Medianoche', background: 'midnight', fontSize: 5.2, align: 'center', font: 'sans', dim: 0.15, transition: 'fade', color: '#ffffff' },
  { id: 'dawn', name: 'Alba', background: 'dawn', fontSize: 5.2, align: 'center', font: 'serif', dim: 0.2, transition: 'fade', color: '#ffffff' },
  { id: 'minimal', name: 'Esencial', background: 'minimal', fontSize: 5.2, align: 'center', font: 'sans', dim: 0, transition: 'none', color: '#ffffff' },
  { id: 'ocean', name: 'Océano', background: 'ocean', fontSize: 5.2, align: 'center', font: 'sans', dim: 0.18, transition: 'fade', color: '#ffffff' },
  { id: 'ember', name: 'Resplandor', background: 'ember', fontSize: 5.2, align: 'center', font: 'serif', dim: 0.16, transition: 'fade', color: '#fff5e8' },
];

THEMES.push(...[
  ['nebula', 'Nebulosa', 'drift'], ['rays', 'Rayos de luz', 'flow'], ['tides', 'Mareas', 'flow'],
  ['golden', 'Luz dorada', 'breathe'], ['stars', 'Cielo estrellado', 'drift'], ['rose', 'Amanecer rosa', 'breathe'],
].map(([id, name, motion]) => ({ ...THEMES[0], id, name, background: id as Theme['background'], motion: motion as Theme['motion'], motionSpeed: 40, dim: 0.25 })));

THEMES.push(
  ...([
    ['navy-gold', 'Azul y oro', '#fff5dc', 'serif'],
    ['ivory', 'Marfil ceremonial', '#30291f', 'serif'],
    ['burgundy', 'Borgoña clásico', '#fff3e7', 'serif'],
    ['slate', 'Grafito editorial', '#f5f4ee', 'sans'],
    ['emerald', 'Esmeralda solemne', '#f4f1df', 'serif'],
    ['linen', 'Lino natural', '#342e26', 'sans'],
  ] as const).map(([id, name, color, font]): Theme => ({ ...THEMES[0], id, name, background: id, collection: 'formal', color, font, dim: 0, motion: 'none', safeMargin: 12 })),
  ...([
    ['silk', 'Seda azul', 'flow', 60],
    ['halo', 'Halo dorado', 'breathe', 55],
    ['horizon', 'Horizonte sereno', 'drift', 70],
    ['ribbons', 'Velos de luz', 'flow', 65],
    ['prism', 'Cristal nocturno', 'drift', 60],
    ['glow', 'Ámbar en calma', 'breathe', 75],
  ] as const).map(([id, name, motion, motionSpeed]): Theme => ({ ...THEMES[0], id, name, background: id, collection: 'ambient', motion, motionSpeed, dim: 0.22, safeMargin: 12 })),
);

export function parseSections(input: string): Section[] {
  const sections: Section[] = []; let current: { label: string; lines: string[] } | null = null;
  const flush = () => { if (current?.lines.join('\n').trim()) sections.push({ id: `section-${sections.length + 1}`, label: current.label, text: current.lines.join('\n').trim() }); };
  for (const line of input.replace(/\r\n/g, '\n').split('\n')) {
    const heading = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (heading) { flush(); current = { label: heading[1].trim(), lines: [] }; }
    else { if (!current) current = { label: 'Verso 1', lines: [] }; current.lines.push(line); }
  }
  flush(); return sections;
}

export function paginateText(text: string, maxLines = 4): string[] {
  const lines = text.split('\n').flatMap(line => {
    if (line.length <= 48) return [line];
    const result: string[] = []; let current = '';
    for (const word of line.split(/\s+/)) { if (current && `${current} ${word}`.length > 48) { result.push(current); current = word; } else current += (current ? ' ' : '') + word; }
    if (current) result.push(current); return result;
  });
  const pages: string[] = []; for (let i = 0; i < lines.length; i += maxLines) { const page = lines.slice(i, i + maxLines).join('\n').trim(); if (page) pages.push(page); }
  return pages.length ? pages : [''];
}

export function songItem(song: Song): ServiceItem {
  const itemId = uid();
  const cues = song.arrangement.flatMap((sectionId, occurrence) => {
    const section = song.sections.find(s => s.id === sectionId);
    if (!section) return [];
    const pages = paginateText(section.text);
    return pages.map((text, page) => ({ id: `${itemId}-${occurrence}-${page}`, label: section.label + (pages.length > 1 ? ` · ${page + 1}/${pages.length}` : ''), text, subtitle: `${song.title} · ${song.source}`, type: 'song' as const }));
  });
  return { id: itemId, title: song.title, type: 'song', songId: song.id, cues };
}

export function textItem(title: string, text: string): ServiceItem {
  const itemId = uid(); return { id: itemId, title, type: 'text', cues: paginateText(text).map((text, i) => ({ id: `${itemId}-${i}`, label: i ? `Continuación ${i + 1}` : 'Texto', text, subtitle: '', type: 'text' })) };
}
export function bibleItem(verses: BibleVerse[], bookName: string, version = 'Reina-Valera 1909'): ServiceItem {
  if (!verses.length) throw new Error('Selecciona al menos un versículo.');
  const itemId = uid(); const first = verses[0]; const last = verses.at(-1)!;
  const contiguous = verses.every((v, i) => v.chapter === first.chapter && (!i || v.verse === verses[i - 1].verse + 1));
  const reference = contiguous ? `${first.chapter}:${first.verse}${verses.length > 1 ? `–${last.verse}` : ''}` : verses.map(v => `${v.chapter}:${v.verse}`).join(', ');
  const title = `${bookName} ${reference}`.slice(0, 200);
  return { id: itemId, title, type: 'bible', cues: verses.flatMap(v => paginateText(v.text).map((text, i) => ({ id: `${itemId}-${v.chapter}-${v.verse}-${i}`, label: `${bookName} ${v.chapter}:${v.verse}`, text, subtitle: `${bookName} ${v.chapter}:${v.verse} · ${version}`, type: 'bible' as const }))) };
}
export function flattenCues(service: Service) { return service.items.flatMap(item => item.cues.map(cue => ({ cue, itemId: item.id }))); }
export function adjacentCue(service: Service, cueId: string, direction: number) {
  const all = flattenCues(service); const index = all.findIndex(c => c.cue.id === cueId);
  return all[Math.max(0, Math.min(all.length - 1, (index < 0 ? 0 : index) + direction))];
}
export function acceptSnapshot(current: Snapshot | null, candidate: unknown, sessionId: string): Snapshot | null {
  const result = snapshotSchema.safeParse(candidate);
  if (!result.success || result.data.sessionId !== sessionId || (current && result.data.sequence <= current.sequence)) return null;
  return result.data;
}
export function scoreSong(song: Song, query: string) {
  const q = normalize(query); if (!q) return 1;
  const title = normalize(song.title); if (title === q) return 100;
  if (title.includes(q)) return 85;
  const all = normalize(`${song.title} ${song.artist} ${song.sections.map(s => s.text).join(' ')}`);
  if (all.includes(q)) return 65;
  const tokens = q.split(/\s+/).filter(w => w.length > 2);
  return tokens.length ? tokens.filter(t => all.includes(t)).length / tokens.length * 50 : 0;
}
