/** @fileoverview Which control a press belongs to, and whether its release still runs it. */

/** A part of one row of the current frame that takes a click. Places are zero-based cells. */
export interface HitTarget {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** Names what the target stands for, where another one can take its place. */
  readonly part?: string;
  readonly run: () => void;
}

/** A text that takes a click. */
export interface Button {
  readonly text: string;
  readonly run: () => void;
}

function targetAt(x: number, y: number, targets: readonly HitTarget[]): HitTarget | undefined {
  return targets.find((t) => t.y === y && x >= t.x && x < t.x + t.width);
}

/** Holds a press until its release (TUI-S81), or the scrollbar thumb while it is dragged. */
export class PointerTracker {
  private armed: HitTarget | undefined;
  /** The cell of the thumb that the drag holds. */
  private held: number | undefined;

  /** Whether a release or a drag still belongs to the last press. */
  get capturing(): boolean {
    return this.armed !== undefined || this.held !== undefined;
  }

  get grab(): number | undefined {
    return this.held;
  }

  /** Pi can lose a release, so each press starts from a clean state. */
  press(x: number, y: number, targets: readonly HitTarget[]): void {
    this.cancel();
    this.armed = targetAt(x, y, targets);
  }

  hold(cell: number): void {
    this.held = cell;
  }

  /** Returns what to run when the press was on the same target (TUI-S83). */
  release(x: number, y: number, targets: readonly HitTarget[]): (() => void) | undefined {
    const { armed } = this;
    this.cancel();
    const target = targetAt(x, y, targets);
    const isSame = target?.y === armed?.y && target?.x === armed?.x && target?.part === armed?.part;
    return isSame ? target?.run : undefined;
  }

  cancel(): void {
    this.armed = undefined;
    this.held = undefined;
  }
}
