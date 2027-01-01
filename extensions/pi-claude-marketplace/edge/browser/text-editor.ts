/** @fileoverview The text fields of the browser: text, caret, the keys that edit it, the cuts they restore and how it is drawn. */
import { decodePrintableKey, parseKey, sliceByColumn, visibleWidth } from "@earendil-works/pi-tui";

import { cut, plain } from "./browser-text.ts";

import type { Theme } from "../../platform/pi-api.ts";

const characters = new Intl.Segmenter();

const pasteStart = "\x1b[200~";
const pasteEnd = "\x1b[201~";

/**
 * The text that a key types or a paste holds, or undefined for any other input.
 * TUI-S111: a paste loses the line endings at its end. With any other control
 * character in it, all of it is refused.
 */
export function typedText(data: string): string | undefined {
  let text = data;
  if (data.startsWith(pasteStart) && data.endsWith(pasteEnd)) {
    let end = data.length - pasteEnd.length;
    while (/[\r\n]/u.test(data.charAt(end - 1))) {
      end--;
    }

    text = data.slice(pasteStart.length, end);
  }

  return decodePrintableKey(data) ?? (text === "" || /\p{Cc}/u.test(text) ? undefined : text);
}

// tmux sends 1~ and 4~ where parseKey expects 7~ and 8~.
const tmuxKeys: Record<string, string> = { "\x1b[1": "\x1b[7", "\x1b[4": "\x1b[8" };

/** The field that an editor belongs to. The source of a marketplace has some rules of its own. */
export type Field = "search" | "source";

/** Names a key as the tables below do. Shift changes no editing key (TUI-S94). */
function fieldKey(data: string, field: Field): string {
  const start = tmuxKeys[data.slice(0, 3)];
  const rest = data.slice(3);
  const key = parseKey(start && /^(?:;[\d:]+)?~$/u.test(rest) ? start + rest : data) ?? "";
  const parts = key.split("+");
  const name = parts.at(-1);
  // TUI-S97, TUI-S98: with two modifiers, Home and End ignore even Ctrl in a search. In a
  // source, Ctrl makes them do nothing.
  if (field === "search" && parts.length > 2 && (name === "home" || name === "end")) {
    return name;
  }

  return key.replace(/^shift\+/u, "");
}

/** Names the place that a key reaches from the caret. */
type Reach = (text: string, at: number) => number;

function previousCharacter(text: string, at: number): number {
  return characters.segment(text).containing(at - 1)?.index ?? 0;
}

function nextCharacter(text: string, at: number): number {
  return at + (characters.segment(text).containing(at)?.segment.length ?? 0);
}

/** Passes everything that is not part of a word, then one word. */
function wordEdge(forward: boolean, member: RegExp): Reach {
  return (text, start) => {
    const parts = characters.segment(text);
    let at = start;
    let inside = false;
    for (;;) {
      const part = parts.containing(forward ? at : at - 1);
      const isMember = part !== undefined && member.test(part.segment);
      if (!part || (inside && !isMember)) {
        return at;
      }

      inside ||= isMember;
      at = forward ? part.index + part.segment.length : part.index;
    }
  };
}

const toStart: Reach = () => 0;
const toEnd: Reach = (text) => text.length;
// TUI-S93: a combining mark belongs to its letter, and a path separator to no word.
const letters = /[\p{L}\p{N}]/u;
const previousWord = wordEdge(false, letters);
const nextWord = wordEdge(true, letters);

const moves: Record<string, Reach> = {
  left: previousCharacter,
  "ctrl+b": previousCharacter,
  right: nextCharacter,
  "ctrl+f": nextCharacter,
  home: toStart,
  "alt+home": toStart,
  "ctrl+a": toStart,
  end: toEnd,
  "alt+end": toEnd,
  "ctrl+e": toEnd,
  "ctrl+left": previousWord,
  "alt+left": previousWord,
  "ctrl+alt+left": previousWord,
  "alt+b": previousWord,
  "ctrl+right": nextWord,
  "alt+right": nextWord,
  "ctrl+alt+right": nextWord,
  "alt+f": nextWord,
};

const deletions: Record<string, Reach> = {
  backspace: previousCharacter,
  delete: nextCharacter,
  "ctrl+delete": nextCharacter,
  "alt+delete": nextCharacter,
  "ctrl+alt+delete": nextCharacter,
};

const cuts: Record<string, Reach> = {
  // TUI-S92: this word ends only at a space, so the key takes a whole path.
  "ctrl+w": wordEdge(false, /\S/u),
  "alt+backspace": previousWord,
  "ctrl+backspace": previousWord,
  "ctrl+alt+backspace": previousWord,
  "alt+d": nextWord,
  "ctrl+u": toStart,
  "ctrl+k": toEnd,
};

const sourceCuts: Record<string, Reach> = {
  ...cuts,
  // TUI-S98: in a search, these keys delete one character.
  "alt+delete": toEnd,
  "ctrl+alt+delete": toEnd,
};

/** TUI-S94: the ten latest cuts of one open browser. They stay in its memory. */
export class CutRing {
  /** The latest cut comes first. */
  private readonly kept: string[] = [];
  /** The cut that the next one joins, or an empty text between chains. */
  private chain = "";
  private turn = 0;

  /** Keeps a text that stood before or after the caret, joined to the cut right before it. */
  add(text: string, side: "before" | "after"): void {
    if (this.chain) {
      this.kept.shift();
    }

    this.chain = side === "before" ? text + this.chain : this.chain + text;
    this.kept.unshift(this.chain);
    this.kept.splice(10);
  }

  /** Makes the next cut a new one and the latest cut the first to restore. */
  endChain(): void {
    this.chain = "";
    this.turn = 0;
  }

  latest(): string | undefined {
    return this.kept[0];
  }

  /** The cut before the one restored last, or the latest one after the oldest. */
  older(): string | undefined {
    this.turn = (this.turn + 1) % this.kept.length;
    return this.kept[this.turn];
  }
}

/** The caret stands before a whole character, however many code points form it. */
export class SearchEditor {
  private readonly ring: CutRing;
  private readonly field: Field;
  private value = "";
  /** The caret, as a UTF-16 index into the text. */
  private at = 0;
  /** The span that the last key restored. */
  private restored: { readonly start: number; readonly end: number } | undefined;

  constructor(ring: CutRing, field: Field) {
    this.ring = ring;
    this.field = field;
  }

  get text(): string {
    return this.value;
  }

  /** Takes over a text, with the caret after it. */
  open(text: string): void {
    this.value = text;
    this.at = text.length;
    this.endChain();
  }

  /** Makes the next cut a new one, and leaves the restored text as it is. */
  endChain(): void {
    this.restored = undefined;
    this.ring.endChain();
  }

  clear(): void {
    this.open("");
  }

  /**
   * Puts the caret after the text. When it stands there already, nothing changes,
   * so a chain of cuts and the restored text stay (TUI-S96).
   */
  moveToEnd(): void {
    if (this.at !== this.value.length) {
      this.open(this.value);
    }
  }

  /** Applies one key and says whether the key belongs to a text field. */
  handle(data: string): boolean {
    const key = fieldKey(data, this.field);
    const { restored } = this;
    this.restored = undefined;
    const cutTo = (this.field === "source" ? sourceCuts : cuts)[key];
    if (cutTo) {
      this.cut(cutTo(this.value, this.at));
    } else if (key === "alt+y" && restored) {
      this.restore(restored.start, restored.end, this.ring.older());
    } else {
      this.ring.endChain();
      return this.edit(key, data);
    }

    return true;
  }

  private edit(key: string, data: string): boolean {
    const moveTo = moves[key];
    const deleteTo = deletions[key];
    const text = typedText(data);
    if (moveTo) {
      this.at = moveTo(this.value, this.at);
    } else if (deleteTo) {
      this.remove(deleteTo(this.value, this.at));
    } else if (key === "ctrl+y") {
      this.restore(this.at, this.at, this.ring.latest());
    } else if (text !== undefined) {
      this.replace(this.at, this.at, text);
    } else {
      return key === "alt+y";
    }

    return true;
  }

  private restore(start: number, end: number, text: string | undefined): void {
    if (text !== undefined) {
      this.replace(start, end, text);
      this.restored = { start, end: start + text.length };
    }
  }

  private cut(to: number): void {
    const back = to < this.at;
    const removed = this.remove(to);
    if (removed) {
      this.ring.add(removed, back ? "before" : "after");
    } else {
      this.ring.endChain();
    }
  }

  /** Removes the text between the caret and a place on either side of it. */
  private remove(to: number): string {
    const start = Math.min(to, this.at);
    const end = Math.max(to, this.at);
    const removed = this.value.slice(start, end);
    this.replace(start, end, "");
    return removed;
  }

  private replace(start: number, end: number, text: string): void {
    this.value = this.value.slice(0, start) + text + this.value.slice(end);
    this.at = start + text.length;
    // The new neighbors of the caret can join into one character.
    const joined = characters.segment(this.value).containing(this.at);
    if (joined && joined.index < this.at) {
      this.at = joined.index + joined.segment.length;
    }
  }

  /** Draws the text around the caret in at most `width` cells, or the hint when there is no text. */
  render(width: number, theme: Pick<Theme, "fg" | "inverse">, hint: string): string {
    if (this.value === "") {
      return theme.inverse(hint.slice(0, 1)) + theme.fg("muted", hint.slice(1));
    }

    const current = characters.segment(this.value).containing(this.at)?.segment ?? " ";
    const shown = plain(current);
    const after = plain(this.value.slice(this.at + current.length));
    let before = plain(this.value.slice(0, this.at));
    const room = width - visibleWidth(shown) - (after ? 1 : 0);
    const hidden = visibleWidth(before) - room;
    if (hidden > 0) {
      before = "…" + sliceByColumn(before, hidden + 1, room - 1, true);
    }

    return (
      theme.fg("accent", before) +
      theme.inverse(shown) +
      theme.fg("accent", cut(after, width - visibleWidth(before + shown)))
    );
  }
}
