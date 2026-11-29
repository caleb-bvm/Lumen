import type { ServiceItem } from './model';

// Never advance beyond the chosen presentation into the next service moment.
export function nextPresentationCue(item: ServiceItem, currentId: string, loop: boolean) {
  if (item.type !== 'presentation' || item.cues.length < 2) return undefined;
  const index = item.cues.findIndex(cue => cue.id === currentId);
  if (index < 0) return undefined;
  return item.cues[index + 1] ?? (loop ? item.cues[0] : undefined);
}
