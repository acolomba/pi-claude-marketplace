/** @fileoverview Terminal state and replay records shared by assertions and screenshots. */

import xterm from "@xterm/headless";

/** One ordered event in a terminal recording. Input is recorded but never rendered. */
export type TuiEvent =
  | { readonly kind: "output" | "input"; readonly text: string }
  | { readonly kind: "resize"; readonly columns: number; readonly rows: number };

/** A frozen view of the terminal and the events that produced it. */
export interface TuiSnapshot {
  readonly columns: number;
  readonly rows: number;
  readonly lines: readonly string[];
  readonly cursor: { readonly column: number; readonly row: number };
  readonly events: readonly TuiEvent[];
}

/** Bounds terminal dimensions before allocating a screen or resizing a PTY. */
export function validateTuiSize(columns: number, rows: number): void {
  if (
    columns < 2 ||
    ![columns, rows].every((size) => Number.isInteger(size) && size >= 1 && size <= 500)
  ) {
    throw new RangeError(
      "Terminal dimensions must be integers up to 500, with at least 2 columns and 1 row.",
    );
  }
}

/** Parses output incrementally; callers await writes before observing a complete frame. */
export class TuiScreen {
  private readonly terminal: xterm.Terminal;
  private readonly events: TuiEvent[] = [];
  private pending = Promise.resolve();

  constructor(columns: number, rows: number) {
    validateTuiSize(columns, rows);
    this.terminal = new xterm.Terminal({ cols: columns, rows, allowProposedApi: true });
    this.events.push({ kind: "resize", columns, rows });
  }

  write(text: string): Promise<void> {
    this.pending = this.pending.then(
      () =>
        new Promise<void>((resolve) => {
          this.events.push({ kind: "output", text });
          this.terminal.write(text, resolve);
        }),
    );
    return this.pending;
  }

  recordInput(text: string): void {
    this.pending = this.pending.then(() => {
      this.events.push({ kind: "input", text });
    });
  }

  resize(columns: number, rows: number): Promise<void> {
    validateTuiSize(columns, rows);
    this.pending = this.pending.then(() => {
      this.events.push({ kind: "resize", columns, rows });
      this.terminal.resize(columns, rows);
    });
    return this.pending;
  }

  lines(): string[] {
    const buffer = this.terminal.buffer.active;
    return Array.from({ length: this.terminal.rows }, (_, row) =>
      (
        buffer.getLine(buffer.baseY + row)?.translateToString(true, 0, this.terminal.cols) ?? ""
      ).replace(/ +$/u, ""),
    );
  }

  async snapshot(): Promise<TuiSnapshot> {
    await this.pending;
    const buffer = this.terminal.buffer.active;
    return {
      columns: this.terminal.cols,
      rows: this.terminal.rows,
      lines: this.lines(),
      cursor: { column: buffer.cursorX, row: buffer.cursorY },
      events: [...this.events],
    };
  }

  async dispose(): Promise<void> {
    await this.pending;
    this.terminal.dispose();
  }
}
