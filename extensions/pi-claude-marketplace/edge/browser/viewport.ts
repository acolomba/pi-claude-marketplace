/** @fileoverview Which part of a long list or document fits on the page. */

/** A list of whole entries and the place that it was left at. */
export interface ListWindow {
  readonly length: number;
  /** The rows that the entry at an index takes. */
  readonly heightAt: (index: number) => number;
  readonly room: number;
  readonly cursor: number;
  readonly offset: number;
}

/** The shown part of a list or document that is longer than its room. */
export interface ScrollState {
  readonly room: number;
  readonly shown: number;
  readonly total: number;
  readonly offset: number;
  readonly lastOffset: number;
}

/**
 * Finds the whole entries to draw, from `offset` up to but not including `end`.
 * The cursor stays in view, and no row stays free while an earlier entry fits.
 */
export function windowOf({ length, heightAt, room, cursor, offset }: ListWindow): {
  offset: number;
  end: number;
  lastOffset: number;
} {
  // Entries never split. An entry taller than the room is drawn alone.
  function startBefore(end: number): number {
    let start = end;
    let used = 0;
    while (start > 0) {
      used += heightAt(start - 1);
      if (start < end && used > room) {
        break;
      }

      start--;
    }

    return start;
  }

  const lastOffset = startBefore(length);
  const first = Math.min(Math.max(offset, startBefore(cursor + 1)), cursor, lastOffset);
  let end = first;
  let used = 0;
  while (end < length) {
    used += heightAt(end);
    if (end > first && used > room) {
      break;
    }

    end++;
  }

  return { offset: first, end, lastOffset };
}

/** Places the thumb between the two arrow cells of a scrollbar with `room` cells. */
export function thumbOf({ room, shown, total, offset, lastOffset }: ScrollState): {
  start: number;
  size: number;
} {
  const size = Math.max(1, Math.floor(((room - 2) * shown) / total));
  const start = 1 + Math.round((offset / lastOffset) * (room - 2 - size));
  return { start, size };
}

/** Draws one row of a scrollbar: an arrow at each end, and the thumb on its track. */
export function scrollGlyph(
  row: number,
  room: number,
  thumb: { readonly start: number; readonly size: number },
): string {
  if (row === 0) {
    return "↑";
  }

  if (row === room - 1) {
    return "↓";
  }

  return row >= thumb.start && row < thumb.start + thumb.size ? "┃" : "│";
}

/** Names the visible part, such as entries 1 to 14 of 40. */
export function rangeText(offset: number, end: number, total: number): string {
  return String(offset + 1) + "\u2013" + String(end) + " of " + String(total);
}
