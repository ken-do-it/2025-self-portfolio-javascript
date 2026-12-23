import type { CultureEvent } from './events.ts';

// Legacy keys contain the original date range. Only migrate unambiguous extensions.
export function reconcileSaved(saved: Set<string>, events: CultureEvent[]) {
  const ids = new Set(events.map(e => e.id));
  let changed = false;
  for (const id of [...saved]) {
    if (ids.has(id)) continue;
    try {
      const [title, start, , place] = JSON.parse(id);
      const matches = events.filter(e => e.title === title && e.start === start && e.place === place);
      if (matches.length === 1) {
        saved.delete(id); saved.add(matches[0]!.id); changed = true;
      }
    } catch { /* Preserve unknown keys. */ }
  }
  return changed;
}
