/** @fileoverview The search field of the browser: its text, its caret, the keys that edit it and how it is drawn. */
import { decodePrintableKey, parseKey, sliceByColumn, visibleWidth } from "@earendil-works/pi-tui";

import { cut, plain } from "./browser-text.ts";

import type { Theme } from "../../platform/pi-api.ts";

const characters = new Intl.Segmenter();

/** The text that a key types, or undefined for any other input. */
export function typedText(data: string): string | undefined {
  return decodePrintableKey(data) ?? (data === "" || /\p{Cc}/u.test(data) ? undefined : data);
}

/** The caret stands before a whole character, however many code points form it. */
export class SearchEditor {
  private value = "";
  /** The caret, as a UTF-16 index into the text. */
  private at = 0;

  get text(): string {
    return this.value;
  }

  /** Takes over a text, with the caret after it. */
  open(text: string): void {
    this.value = text;
    this.at = text.length;
  }

  clear(): void {
    this.open("");
  }

  /** Applies one key and says whether the key belongs to a text field. */
  handle(data: string): boolean {
    const parts = characters.segment(this.value);
    const previous = parts.containing(this.at - 1)?.index ?? 0;
    const key = parseKey(data);
    const text = typedText(data);
    if (key === "left") {
      this.at = previous;
    } else if (key === "right") {
      this.at += parts.containing(this.at)?.segment.length ?? 0;
    } else if (key === "backspace") {
      this.replaceFrom(previous, "");
    } else if (text !== undefined) {
      this.replaceFrom(this.at, text);
    } else {
      return false;
    }

    return true;
  }

  private replaceFrom(start: number, text: string): void {
    this.value = this.value.slice(0, start) + text + this.value.slice(this.at);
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
