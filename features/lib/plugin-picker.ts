/** @fileoverview Drives the browser through Pi's live terminal and reads settled frames. */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { PiTuiSession } from "./pi-tui.ts";

const deadline = 20_000;
const keys = {
  Up: "\x1b[A",
  Down: "\x1b[B",
  Right: "\x1b[C",
  Left: "\x1b[D",
  Enter: "\r",
  Escape: "\x1b",
  "Ctrl+C": "\x03",
  Space: " ",
};

function isBrowser(lines: readonly string[]): boolean {
  return lines[1]?.startsWith("  Plugins  ") === true && lines.at(-1)?.includes("Esc ") === true;
}

/** All content rows, including the focus marker, notice and range. */
export function currentPickerScreen(tui: PiTuiSession): string[] {
  const lines = tui.screenLines();
  assert.ok(isBrowser(lines), "expected the open browser:\n" + lines.join("\n"));
  return lines
    .slice(3, -2)
    .map((line) => line.trim())
    .filter(Boolean);
}

async function send(tui: PiTuiSession, input: string): Promise<void> {
  const mark = tui.markOutput();
  tui.typeText(input);
  await tui.waitForScreen(
    (lines) => tui.markOutput() > mark && !lines.some((line) => line.trim() === "Working…"),
    deadline,
    "browser response",
  );
  await tui.waitForQuiet(250, deadline);
}

/** Wait for Pi to process the command before asserting on the overlay. */
export async function openPicker(tui: PiTuiSession, command: string): Promise<void> {
  await send(tui, command + "\r");
  currentPickerScreen(tui);
}

/** Sends a single key. Escape goes back one level. */
export async function pressPickerKey(tui: PiTuiSession, key: string): Promise<void> {
  assert.ok(Object.hasOwn(keys, key), key);
  await send(tui, keys[key as keyof typeof keys]);
}

/** The same monotonic microsecond clock as Node's filesystem trace. */
function traceTime(): number {
  return Number(process.hrtime.bigint() / 1000n);
}

/** Both keys reach Pi in one write, before the first disk read can settle. */
export async function confirmPickerTwice(
  tui: PiTuiSession,
  label: string,
): Promise<{ start: number; end: number }> {
  assert.deepStrictEqual(
    currentPickerScreen(tui).filter((line) => line.startsWith("❯ ")),
    ["❯ " + label],
  );
  const start = traceTime();
  await send(tui, "\r\r");
  return { start, end: traceTime() };
}

interface FileEvent {
  readonly ts: number;
  readonly ph: string;
  readonly id: string;
  readonly name: string;
  readonly args: { readonly path?: string };
}

/**
 * The scope lock is a directory. Even an install that finds an existing
 * record must take that lock. Node records the path at the start of the
 * filesystem call and its operation name at the end. Match by request id,
 * which Node can reuse as soon as the call finishes.
 */
export async function projectLockAttempts(
  project: string,
  interval: { readonly start: number; readonly end: number },
): Promise<number> {
  const file = path.join(project, "picker-trace.json");
  const trace = JSON.parse(await readFile(file, "utf8")) as {
    readonly traceEvents: readonly FileEvent[];
  };
  const lock = path.join(project, ".pi", "pi-claude-marketplace", ".state-lock");
  const requests = new Set<string>();
  let attempts = 0;
  for (const event of trace.traceEvents) {
    if (event.ts < interval.start || event.ts > interval.end) {
      continue;
    }

    if (event.ph === "b" && event.args.path === lock) {
      requests.add(event.id);
    } else if (event.ph === "e" && requests.delete(event.id) && event.name === "mkdir") {
      attempts++;
    }
  }

  return attempts;
}

/** Checks the current editor for a lingering overlay or duplicate notice. */
export function checkPickerClosed(tui: PiTuiSession): void {
  const lines = tui.screenLines();
  assert.ok(!isBrowser(lines));
  assert.ok(lines.filter((line) => line.trim() === "Usage: /claude:plugin browse").length <= 1);
  assert.deepStrictEqual(
    lines.filter((line) => /\/reload to pick up changes|✓ Installed |Plugin browser/u.test(line)),
    [],
  );
}

/** Pi may discard the report before requesting any redraw. */
export async function sendIgnoredInput(tui: PiTuiSession, input: string): Promise<void> {
  tui.typeText(input);
  await tui.waitForQuiet(300, deadline);
}
