import { describe, expect, it } from 'vitest';
import { autoplaySchema, itemSchema, textItem } from '../src/core/model';
import { nextPresentationCue } from '../src/core/autoplay';

const item = { ...textItem('Anuncios', 'Uno'), type: 'presentation' as const };
item.cues = [0, 1, 2].map(index => ({ ...item.cues[0], id: `slide-${index}` }));
describe('automatic presentation navigation', () => {
  it('accepts only safe whole-second intervals', () => {
    for (const seconds of [2, 8, 600]) expect(autoplaySchema.safeParse({ seconds, loop: false }).success).toBe(true);
    for (const seconds of [0, 1, 2.5, 601, NaN, Infinity]) expect(autoplaySchema.safeParse({ seconds, loop: false }).success).toBe(false);
  });
  it('moves within the presentation and stops at the last slide', () => {
    expect(nextPresentationCue(item, 'slide-0', false)?.id).toBe('slide-1');
    expect(nextPresentationCue(item, 'slide-2', false)).toBeUndefined();
    expect(nextPresentationCue(item, 'slide-2', true)?.id).toBe('slide-0');
  });
  it('does not jump from missing cues, other types or single-slide presentations', () => {
    expect(nextPresentationCue(item, 'missing', true)).toBeUndefined();
    expect(nextPresentationCue({ ...item, type: 'song' }, 'slide-0', true)).toBeUndefined();
    expect(nextPresentationCue({ ...item, cues: [item.cues[0]] }, 'slide-0', true)).toBeUndefined();
  });
  it('keeps saved settings without persisting running state and accepts legacy items', () => {
    expect(itemSchema.parse(item).autoplay).toBeUndefined();
    const parsed = itemSchema.parse({ ...item, autoplay: { seconds: 9, loop: true, running: true } });
    expect(parsed.autoplay).toEqual({ seconds: 9, loop: true });
  });
});
