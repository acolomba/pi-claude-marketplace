/** @fileoverview Catalog text that is safe to draw in the browser. */
import { truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

/** Only an inspection line of the browser itself may start with a reserved mark. */
export type DocumentLine = string | { readonly inspection: string };

/** Replaces each control, bidirectional and line-breaking character by a space. */
export function plain(value: string): string {
  return value.replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu, " ");
}

/** Makes catalog text safe to draw, without the spaces around it. */
export function clean(value: string): string {
  return plain(value).trim();
}

/** A version to show. A hash stands for a plugin that declares none, and says nothing to a user. */
export function shownVersion(version = ""): string | undefined {
  const text = clean(version);
  return text && !text.startsWith("hash-") ? text : undefined;
}

/** Starts a word of the browser's own text with a capital letter. */
export function caption(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Shortens text to a number of terminal cells and shows the cut. */
export function cut(value: string, width: number): string {
  return truncateToWidth(value, width, "…");
}

/** Quotes a line that starts with a mark of the controls or of feedback. */
export function safeProse(line: string): string {
  // A leading combining mark can attach to the indentation in the terminal.
  // Wrapping can leave a space attached to that mark on the continuation.
  return /^[\s\p{Cf}\p{M}\p{Default_Ignorable_Code_Point}]*[❯✓⊘]/u.test(line)
    ? "│ " + line.trimStart()
    : line;
}

/** Cleans a line of a document and keeps an inspection line as it is. */
export function cleanLine(line: DocumentLine): DocumentLine {
  return typeof line === "string" ? clean(line) : line;
}

/** Wraps a line of a document into quoted rows of at most `width` cells. */
export function proseRows(value: DocumentLine, width: number): string[] {
  const marked = typeof value !== "string";
  const text = marked ? value.inspection : value;
  return wrapTextWithAnsi(text, width).flatMap((line, index) => {
    const quoted = marked && index === 0 ? line : safeProse(line);
    if (quoted !== line && visibleWidth(quoted) > width) {
      return wrapTextWithAnsi(line, width - 2).map(safeProse);
    }

    return [quoted];
  });
}
