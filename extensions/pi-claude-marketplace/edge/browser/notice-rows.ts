/** @fileoverview The rows above the hints that show the result of an operation. */

import { wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { cut } from "./browser-text.ts";

/**
 * TUI-S61: the mark and the text of a result, without colors, in at most `rows`
 * rows. A text that needs more than two names Messages first, which keeps all of
 * it. What does not fit is cut.
 */
export function noticeRows({
  text,
  isError,
  width,
  rows,
}: {
  readonly text: string;
  readonly isError: boolean;
  /** The columns of the terminal. */
  readonly width: number;
  readonly rows: number;
}): string[] {
  const wrap = (value: string) => wrapTextWithAnsi(value, width - 5);
  const full = wrap(text);
  const lines = full.length > 2 ? wrap("See Messages. " + text) : full;
  const whole = lines.slice(0, rows - 1);
  const rest = lines.slice(rows - 1).join(" ");
  const mark = isError ? "⊘ " : "✓ ";
  return [...whole, ...(rest ? [rest] : [])].map((line, index) =>
    cut((index ? "  " : mark) + line, width - 3),
  );
}
