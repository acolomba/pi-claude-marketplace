/**
 * @fileoverview Drives the `/claude:plugin browse` picker in a real terminal
 * as a user does, reading it from the terminal's current screen.
 *
 * The picker draws each screen in a frame: a border row, its title, its rows,
 * its key hint, and a border row. It takes the place of Pi's editor, so the
 * last two border rows on the screen are its frame while it is open. A row is
 * its label and its description, two columns the picker aligns, and the
 * selected row starts with an arrow. Every text the driver reads there is the
 * extension's own.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { PiTuiSession } from "./pi-tui.ts";

/** One row of a picker screen. */
export interface PickerRow {
  readonly label: string;
  readonly description: string;
  readonly selected: boolean;
}

/** One picker screen: its title and its rows in screen order. */
export interface PickerScreen {
  readonly title: string;
  readonly rows: readonly PickerRow[];
}

const FIRST_TITLE = "Browse Claude Plugin Marketplaces";

// The hint the picker shows while it loads a marketplace's plugins.
const LOADING_HINT = "loading…";

// The picker has four screens: marketplaces, plugins, actions, and scopes.
const SCREEN_COUNT = 4;

// Pi-tui reads these bytes as the arrow keys, Enter, and Escape.
const DOWN_KEY = "\u001b[B";
const UP_KEY = "\u001b[A";
const ENTER_KEY = "\r";
const ESCAPE_KEY = "\u001b";

// A redraw follows a keystroke within milliseconds; the deadline covers a
// plugin list that loads from disk and an install that the choice runs.
const PICKER_QUIET_MS = 500;
const PICKER_STEP_MS = 20_000;

const SELECTED_PREFIX = "→ ";

function isBorder(line: string): boolean {
  return /^─+$/u.test(line);
}

// A row splits at its first run of two or more spaces only, so a description
// that holds such a run keeps its whole text.
function pickerRow(line: string): PickerRow {
  const selected = line.startsWith(SELECTED_PREFIX);
  const body = line.slice(SELECTED_PREFIX.length);
  const gap = / {2,}/u.exec(body);
  if (gap === null) {
    return { label: body, description: "", selected };
  }

  const label = body.slice(0, gap.index);
  const description = body.slice(gap.index + gap[0].length);
  return { label, description, selected };
}

// The picker's frame on `lines`: its title, its hint, and the rows between
// them, or undefined when the picker is not open. Pi's editor frame holds one
// row, the picker's at least a title and a hint.
function pickerFrame(
  lines: readonly string[],
): { readonly title: string; readonly hint: string; readonly rows: readonly string[] } | undefined {
  const borders = lines.flatMap((line, index) => (isBorder(line) ? [index] : []));
  const [top, bottom] = borders.slice(-2);
  if (top === undefined || bottom === undefined || bottom - top < 3) {
    return undefined;
  }

  const inner = lines.slice(top + 1, bottom);
  const title = inner[0]?.trim() ?? "";
  const hint = inner.at(-1)?.trim() ?? "";
  return { title, hint, rows: inner.slice(1, -1) };
}

/**
 * Returns the picker screen on `lines`, the terminal's current screen, or
 * undefined when the picker is not open or is still loading.
 */
function readPickerScreen(lines: readonly string[]): PickerScreen | undefined {
  const frame = pickerFrame(lines);
  if (frame === undefined || frame.hint === LOADING_HINT) {
    return undefined;
  }

  return {
    title: frame.title,
    rows: frame.rows.filter((line) => line.trim() !== "").map(pickerRow),
  };
}

/** Returns the picker screen the terminal shows now, and fails when the picker is not open. */
export function currentPickerScreen(tui: PiTuiSession): PickerScreen {
  const screen = readPickerScreen(tui.screenLines());
  if (screen === undefined) {
    assert.fail(`the plugin picker is not open:\n${tui.screenLines().join("\n")}`);
  }

  return screen;
}

// Waits until the picker shows a screen other than the one titled `title`,
// or has closed, and the terminal is quiet.
async function waitForScreenChange(tui: PiTuiSession, title: string): Promise<void> {
  await tui.waitForScreen(
    (lines) => {
      const frame = pickerFrame(lines);
      return frame === undefined || (frame.title !== title && frame.hint !== LOADING_HINT);
    },
    PICKER_STEP_MS,
    `the plugin picker to leave the screen ${title}`,
  );
  await tui.waitForQuiet(PICKER_QUIET_MS, PICKER_STEP_MS);
}

/** Types `command` and waits until the picker shows its first screen. */
export async function openPicker(tui: PiTuiSession, command: string): Promise<void> {
  tui.sendLine(command);
  await tui.waitForScreen(
    (lines) => readPickerScreen(lines)?.title === FIRST_TITLE,
    PICKER_STEP_MS,
    "the plugin picker",
  );
  await tui.waitForQuiet(PICKER_QUIET_MS, PICKER_STEP_MS);
}

/** Moves to the unique row labeled `label` and returns the title of its screen. */
export async function focusPickerRow(tui: PiTuiSession, label: string): Promise<string> {
  // A resize can redraw the title and rows before the lower border arrives.
  await tui.waitForScreen(
    (lines) => readPickerScreen(lines) !== undefined,
    PICKER_STEP_MS,
    "a complete picker frame",
  );
  const { title, rows } = currentPickerScreen(tui);
  const labels = rows.map((row) => row.label);
  const target = labels.indexOf(label);
  if (target === -1 || labels.lastIndexOf(label) !== target) {
    assert.fail(`the screen ${title} has no single row ${label}: ${JSON.stringify(labels)}`);
  }

  const selected = rows.findIndex((row) => row.selected);
  if (selected === -1) {
    assert.fail(`the screen ${title} selects no row: ${JSON.stringify(labels)}`);
  }

  const delta = target - selected;
  tui.typeText((delta > 0 ? DOWN_KEY : UP_KEY).repeat(Math.abs(delta)));
  await tui.waitForScreen(
    (lines) => readPickerScreen(lines)?.rows[target]?.selected === true,
    PICKER_STEP_MS,
    `the row ${label} selected`,
  );
  return title;
}

/** Selects one row and requires a new screen inside the picker. */
export async function choosePickerRow(tui: PiTuiSession, label: string): Promise<void> {
  const title = await focusPickerRow(tui, label);
  tui.typeText(ENTER_KEY);
  await waitForScreenChange(tui, title);
  assert.notEqual(currentPickerScreen(tui).title, title);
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
  const title = await focusPickerRow(tui, label);
  const start = traceTime();
  tui.typeText(ENTER_KEY + ENTER_KEY);
  await waitForScreenChange(tui, title);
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

/** The whole visible result, including the focus marker and available keys. */
export function pickerResult(tui: PiTuiSession): string {
  const frame = pickerFrame(tui.screenLines());
  assert.ok(frame, "the picker closed before showing the result");
  return [frame.title, ...frame.rows, frame.hint].join("\n");
}

/** Fails if the editor still contains a picker or a second install notice. */
export function checkPickerClosed(tui: PiTuiSession): void {
  const lines = tui.screenLines();
  assert.equal(pickerFrame(lines), undefined);
  assert.ok(lines.filter((line) => line.trim() === "Usage: /claude:plugin browse").length <= 1);
  assert.deepStrictEqual(
    lines.filter((line) => line.includes("/reload to pick up changes")),
    [],
  );
}

/** Presses Escape until the picker closes, at most once per screen. */
export async function cancelPicker(tui: PiTuiSession): Promise<void> {
  for (let press = 0; press < SCREEN_COUNT; press += 1) {
    const screen = readPickerScreen(tui.screenLines());
    if (screen === undefined) {
      return;
    }

    tui.typeText(ESCAPE_KEY);
    await waitForScreenChange(tui, screen.title);
  }

  assert.equal(readPickerScreen(tui.screenLines()), undefined, "the plugin picker stayed open");
}
