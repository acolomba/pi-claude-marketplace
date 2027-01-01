/** @fileoverview The rows above the hints that show the result of an operation. */

import { visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { cut, safeProse } from "./browser-text.ts";

/**
 * TUI-S61: the mark and the text of a result, without colors, in at most `rows`
 * rows. A text that needs more than two names Messages first, which keeps all of
 * it. A row after the first that starts like a mark is quoted. What does not fit is
 * cut. With `pointer`, a text of one row names Messages
 * behind it, where the row has room for both.
 */
export function noticeRows({
  text,
  isError,
  hasOmissions,
  pointer,
  width,
  rows,
}: {
  readonly text: string;
  readonly isError: boolean;
  /** Put the warning before the name and versions when the notes might be cut. */
  readonly hasOmissions?: boolean;
  /** Whether the message of the result offers a new attempt. */
  readonly pointer: boolean;
  /** The columns of the terminal. */
  readonly width: number;
  readonly rows: number;
}): string[] {
  const wrap = (value: string) => wrapTextWithAnsi(value, width - 5);
  const full = wrap(text);
  const warning = hasOmissions && full.length > rows ? "⚠ Content left out. " : "";
  const lines = warning || full.length > 2 ? wrap(warning + "See Messages. " + text) : full;
  const whole = lines.slice(0, rows - 1);
  const rest = lines.slice(rows - 1).join(" ");
  const mark = isError ? "⊘ " : "✓ ";
  const pointed = mark + text + " See Messages.";
  if (pointer && visibleWidth(pointed) <= width - 3) {
    return [pointed];
  }

  return [...whole, ...(rest ? [rest] : [])].map((line, index) =>
    cut(index ? "  " + safeProse(line) : mark + line, width - 3),
  );
}
