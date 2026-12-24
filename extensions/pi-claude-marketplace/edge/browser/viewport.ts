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

/** Finds the offset that puts the cell `grab` of the thumb on a row of the scrollbar. */
export function offsetAt(row: number, grab: number, state: ScrollState): number {
  const { room, lastOffset } = state;
  const travel = Math.max(1, room - 2 - thumbOf(state).size);
  const offset = Math.round(((row - 1 - grab) / travel) * lastOffset);
  return Math.min(lastOffset, Math.max(0, offset));
}

/**
 * Moves the view and the cursor by one page. The new page ends or starts beside
 * the shown one, so no entry is left out where the heights differ (TUI-S18). A
 * view at its end stays, and the cursor then goes to the first or the last entry.
 */
export function pageMove(list: ListWindow, direction: 1 | -1): { cursor: number; offset: number } {
  const { length, cursor } = list;
  const { offset, end } = windowOf(list);
  if (direction > 0 ? end === length : offset === 0) {
    return { cursor: direction > 0 ? Math.max(0, length - 1) : 0, offset };
  }

  const page = windowOf({
    ...list,
    ...(direction > 0 ? { cursor: end, offset: end } : { cursor: offset - 1, offset: 0 }),
  });
  const target = cursor + direction * (end - offset);
  return { cursor: Math.min(page.end - 1, Math.max(page.offset, target)), offset: page.offset };
}

/** A text with actions of one row each below it. They scroll together. */
export interface Sheet {
  readonly text: number;
  readonly actions: number;
  readonly room: number;
}

/** The view of a sheet and the action that has the marker when it is in view. */
export interface SheetPlace {
  readonly cursor: number;
  readonly offset: number;
}

/** Keeps the view inside the sheet, and the marker on the nearest action in view. */
export function sheetView(
  { cursor, offset }: SheetPlace,
  { text, actions, room }: Sheet,
): SheetPlace & { readonly isMarked: boolean } {
  const top = Math.max(0, Math.min(offset, text + actions - room));
  const last = Math.min(actions, top + room - text) - 1;
  const first = Math.max(0, top - text);
  return {
    offset: top,
    cursor: Math.max(first, Math.min(last, cursor)),
    isMarked: last >= 0,
  };
}

/**
 * Moves by one row. The next action takes the marker, and only without one the
 * view moves. Home and End are moves without an end.
 */
export function sheetStep(place: SheetPlace, sheet: Sheet, delta: number): SheetPlace {
  const { cursor, offset, isMarked } = sheetView(place, sheet);
  const next = cursor + delta;
  if (isMarked && next >= 0 && next < sheet.actions) {
    const row = sheet.text + next;
    return { cursor: next, offset: Math.min(row, Math.max(offset, row - sheet.room + 1)) };
  }

  return { cursor: Number.isFinite(delta) ? cursor : next, offset: offset + delta };
}

/** Moves by one page. The marker goes to the action at the end that the view reached. */
export function sheetPage(place: SheetPlace, sheet: Sheet, direction: 1 | -1): SheetPlace {
  const { cursor, offset, isMarked } = sheetView(place, sheet);
  const isAtEnd = direction > 0 ? isMarked : offset === 0;
  return {
    cursor: isAtEnd ? direction * Infinity : cursor,
    offset: offset + direction * sheet.room,
  };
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
