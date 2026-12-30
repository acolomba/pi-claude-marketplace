/** @fileoverview Drives the browser through Pi's live terminal and reads settled frames. */

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { open, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual, promisify, stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";
import xterm from "@xterm/headless";

import { hasTuiFrame, type PiTuiSession } from "./pi-tui.ts";
import { expandTokens, type RunTokens } from "./run-tokens.ts";

import type { TuiEvent } from "./tui-screen.ts";

/** The terminal operations needed to drive the browser one frame at a time. */
export type PickerTerminal = Pick<
  PiTuiSession,
  "markOutput" | "typeText" | "waitForScreen" | "screenLines" | "waitForQuiet" | "snapshot"
>;

const deadline = 20_000;

/** The bytes that a terminal sends for each key that a scenario names. */
export const pickerKeys = {
  Up: "\x1b[A",
  Down: "\x1b[B",
  Right: "\x1b[C",
  Left: "\x1b[D",
  Enter: "\r",
  Escape: "\x1b",
  "Ctrl+C": "\x03",
  Home: "\x1b[H",
  End: "\x1b[F",
  PgUp: "\x1b[5~",
  PgDn: "\x1b[6~",
  Space: " ",
  Tab: "\t",
  "Shift+Tab": "\x1b[Z",
  Backspace: "\x7f",
  Delete: "\x1b[3~",
  "Ctrl+A": "\x01",
  "Ctrl+B": "\x02",
  "Ctrl+E": "\x05",
  "Ctrl+F": "\x06",
  "Ctrl+K": "\x0b",
  "Ctrl+L": "\x0c",
  "Ctrl+N": "\x0e",
  "Ctrl+R": "\x12",
  "Ctrl+S": "\x13",
  "Ctrl+U": "\x15",
  "Ctrl+W": "\x17",
  "Ctrl+X": "\x18",
  "Ctrl+Y": "\x19",
  "Alt+B": "\x1bb",
  "Alt+D": "\x1bd",
  "Alt+F": "\x1bf",
  "Alt+Y": "\x1by",
  "Alt+Backspace": "\x1b\x7f",
  "Alt+Delete": "\x1b[3;3~",
  "Ctrl+Delete": "\x1b[3;5~",
  "Alt+Home": "\x1b[1;3H",
  "Ctrl+Shift+Home": "\x1b[1;6H",
  "Ctrl+Left": "\x1b[1;5D",
  "Ctrl+Right": "\x1b[1;5C",
  i: "i",
};

/** Decodes the `\uXXXX` escapes that a scenario uses for text that the commit hooks rewrite. */
export function pickerText(text: string, tokens?: RunTokens): string {
  const value = tokens ? expandTokens(text, tokens) : text;
  return value.replace(/\\u([0-9a-f]{4})/gu, (_escape, code: string) =>
    String.fromCharCode(Number.parseInt(code, 16)),
  );
}

/** A secret may appear only in the editable Source row, even in a discarded frame. */
export function checkSourceSecret(output: string, secret: string): void {
  // Keep cursor moves and line erasures as boundaries before removing the colors.
  const boundary = /[\r\n]|\p{Cc}\[[\d;]*[A-HK]/u;
  const rows = output.split(boundary).map(stripVTControlCharacters);
  const source = (line: string) => line.startsWith("  ❯ Source: ");
  assert.ok(
    rows.some((line) => source(line) && line.includes(secret)),
    "source never showed the test credential",
  );
  const other = rows
    .filter((line) => !source(line))
    .join("")
    .replace(/[\s↑↓│┃]/gu, "");
  assert.equal(other.includes(secret), false, "source credential outside the field");
}

/** The bytes that a terminal sends for one paste, with its line endings as they are. */
export function pickerPaste(text: string): string {
  return "\x1b[200~" + text + "\x1b[201~";
}

/** A place on the screen, in zero-based cells. */
export interface PointerCell {
  readonly x: number;
  readonly y: number;
}

/**
 * Finds the first cell of a text that the user aims at. The text must stand on the
 * screen once. A button of a question is looked up on its own row.
 */
export function pointerCell(lines: readonly string[], text: string): PointerCell {
  const setting = /^Autoapply (User|Project) (Base|Local|gutter)$/u.exec(text);
  if (setting) {
    const [, scope, column] = setting;
    assert.ok(scope);
    const heading = pointerCell(lines, "Scope       Base         Local");
    const row = lines.findIndex((line) => line.trimStart().startsWith(scope + " "));
    assert.ok(row > heading.y, targetProblem(text, 0, lines));
    const cell = column === "Base" ? 12 : 25;
    const offset = column === "gutter" ? 20 : cell;
    return { x: heading.x + offset, y: row };
  }

  const buttons = lines.findIndex((line) => questionButton(line) !== undefined);
  const onButtons = buttons >= 0 && ["Cancel", questionButton(lines[buttons] ?? "")].includes(text);
  const cells: PointerCell[] = [];
  for (const [y, line] of lines.entries()) {
    if (onButtons && y !== buttons) {
      continue;
    }

    for (let at = line.indexOf(text); at >= 0; at = line.indexOf(text, at + 1)) {
      cells.push({ x: visibleWidth(line.slice(0, at)), y });
    }
  }

  const [cell] = cells;
  assert.ok(cell && cells.length === 1, targetProblem(text, cells.length, lines));
  return cell;
}

function targetProblem(text: string, found: number, lines: readonly string[]): string {
  return "expected " + text + " once, found it " + String(found) + " times:\n" + lines.join("\n");
}

/** An arrow, the thumb, or a cell of the track: its first, its middle or its last one. */
type ScrollbarPart = "↑" | "↓" | "thumb" | "start" | "middle" | "end";

/** Finds a cell of the scrollbar, which stands four columns before the right edge. */
// fallow-ignore-next-line unused-export -- the driver tests and the prototype replay read it.
export function scrollbarCell(
  lines: readonly string[],
  columns: number,
  part: string,
): PointerCell {
  const x = columns - 4;
  const bar = [...lines.entries()].filter(([, line]) => {
    const row = line.trimEnd();
    return /[↑┃│↓]$/u.test(row) && visibleWidth(row) === x + 1;
  });
  const rows = new Map<string, number | undefined>([
    ["↑", bar[0]?.[0]],
    ["start", bar[1]?.[0]],
    ["middle", bar[Math.floor(bar.length / 2)]?.[0]],
    ["end", bar.at(-2)?.[0]],
    ["↓", bar.at(-1)?.[0]],
    ["thumb", bar.find(([, line]) => line.trimEnd().endsWith("┃"))?.[0]],
  ] satisfies [ScrollbarPart, number | undefined][]);
  const y = rows.get(part);
  assert.ok(y !== undefined, targetProblem("the scrollbar part " + part, 0, lines));
  return { x, y };
}

/** The codes of a terminal's mouse reports. */
export const pointerCodes = {
  left: 0,
  middle: 1,
  right: 2,
  drag: 32,
  motion: 35,
  "wheel up": 64,
  "wheel down": 65,
};

/** The report that a terminal sends for one pointer event. Its cells count from one. */
export function pointerReport(
  code: number,
  { x, y }: PointerCell,
  end: "press" | "release" = "press",
): string {
  const place = [code, x + 1, y + 1].join(";");
  return "\x1b[<" + place + (end === "press" ? "M" : "m");
}

// Parse all output at a given size in one write. Input bytes never reach the screen.
async function renderOutput(terminal: xterm.Terminal, events: readonly TuiEvent[]): Promise<void> {
  let output = "";
  function flush(): Promise<void> {
    return new Promise((resolve) => {
      terminal.write(output, resolve);
    });
  }

  for (const event of events) {
    if (event.kind === "output") {
      output += event.text;
    } else if (event.kind === "resize") {
      if (output) {
        await flush();
        output = "";
      }

      terminal.resize(event.columns, event.rows);
    }
  }

  await flush();
}

async function readPickerFrame<T>(
  events: readonly TuiEvent[],
  read: (terminal: xterm.Terminal) => T,
): Promise<T> {
  assert.equal(events[0]?.kind, "resize");
  const terminal = new xterm.Terminal({ allowProposedApi: true });
  try {
    await renderOutput(terminal, events);
    return read(terminal);
  } finally {
    terminal.dispose();
  }
}

export interface PickerMarker {
  readonly row: number;
  readonly column: number;
  readonly glyph: string;
}

/** Returns one-based cell positions, including wide cells before each marker. */
export function pickerMarkers(events: readonly TuiEvent[]): Promise<PickerMarker[]> {
  return readPickerFrame(events, (terminal) => {
    const buffer = terminal.buffer.active;
    const markers: PickerMarker[] = [];
    for (let y = 0; y < terminal.rows; y++) {
      const line = buffer.getLine(buffer.baseY + y);
      assert.ok(line);
      for (let x = 0; x < terminal.cols; x++) {
        const cell = line.getCell(x);
        assert.ok(cell);
        // A combining mark belongs to the preceding cell, not its own column.
        const glyph = cell.getChars().charAt(0);
        if (cell.getWidth() && /[❯✓⊘│]/u.test(glyph)) {
          markers.push({ row: y + 1, column: x + 1, glyph });
        }
      }
    }

    return markers;
  });
}

/** The terminal capability selected before opening Pi. */
export type RemovalCue = "inverse" | "marker";

function readButtons(line: xterm.IBufferLine, button: string, cue: RemovalCue): string {
  const text = line.translateToString();
  const cancel = cue === "marker" ? text.startsWith("  ❯") : Boolean(line.getCell(3)?.isInverse());
  const label = cancel ? "Cancel" : button;
  if (cue === "marker") {
    assert.equal(
      text,
      ((cancel ? "  ❯ Cancel    " : "    Cancel  ❯ ") + button).padEnd(line.length),
    );
  } else {
    assert.equal(text, ("    Cancel    " + button).padEnd(line.length));
  }

  // Inverse includes exactly one space on each side of the selected word.
  const start = text.indexOf(label) - 1;
  for (let column = 0; column < line.length; column++) {
    const cell = line.getCell(column);
    assert.ok(cell);
    const inverse = cue === "inverse" && column >= start && column < start + label.length + 2;
    assert.equal(Boolean(cell.isInverse()), inverse, "partial focus on " + label);
    assert.ok(inverse ? !cell.isInvisible() : cell.isAttributeDefault());
  }

  return label;
}

/** The button beside Cancel in a row of buttons. Exact spacing and styling are checked later. */
function questionButton(text: string): string | undefined {
  return /^[ ❯]*Cancel[ ❯]+(Uninstall|Remove|Clear|Reset) *$/u.exec(text)?.[1];
}

/** Reads the two buttons from the final screen, including differential style updates. */
export function removalChoice(
  events: readonly TuiEvent[],
  cue: RemovalCue = "inverse",
): Promise<string> {
  return readPickerFrame(events, (terminal) => {
    const buffer = terminal.buffer.active;
    const choices: string[] = [];
    for (let row = 0; row < terminal.rows; row++) {
      const line = buffer.getLine(buffer.baseY + row);
      assert.ok(line);
      const button = questionButton(line.translateToString());
      if (button) {
        choices.push(readButtons(line, button, cue));
      }
    }

    assert.equal(choices.length, 1, "expected exactly one highlighted removal choice");
    assert.ok(choices[0]);
    return choices[0];
  });
}

function isBrowser(lines: readonly string[]): boolean {
  return lines[1]?.startsWith("  Plugins  ") === true && lines.at(-1)?.includes("Esc ") === true;
}

/**
 * Returns whether an untrimmed row starts with the Scope control, Filters,
 * Add marketplace, Bootstrap, Clear messages or a search field. A description starts further to the right, so
 * catalog text never does.
 */
// fallow-ignore-next-line unused-export -- currentPickerScreen below applies it, and the reference scripts leave out the same rows.
export function isControlRow(line: string): boolean {
  return /^ {2}(?:❯ | {2})(?:Scope \^S:|Filters (?:\(\d+\) )?\^F|Add marketplace \^N|Bootstrap \^B|Clear messages \^L|⌕ )/u.test(
    line,
  );
}

/** The controls above the search field, as drawn. */
export function pickerControls(lines: readonly string[]): string[] {
  return lines
    .filter((line) => isControlRow(line) && !/^ {2}[❯ ] ⌕ /u.test(line))
    .map((line) => line.trim());
}

/** A text field as the terminal draws it. */
export interface TextField {
  /** Whether the field has the marker, and so the keyboard. */
  readonly focused: boolean;
  /** The text or the hint, with a bar before each inverse cell. */
  readonly text: string;
}

function readField(line: xterm.IBufferLine, label: string): TextField {
  let text = "";
  for (
    let column = line.translateToString().indexOf(label) + label.length;
    column < line.length;
    column++
  ) {
    const cell = line.getCell(column);
    assert.ok(cell);
    // The second cell of a wide character has no width of its own.
    if (cell.getWidth()) {
      text += (cell.isInverse() ? "|" : "") + (cell.getChars() || " ");
    }
  }

  return { focused: line.getCell(2)?.getChars() === "❯", text: text.trimEnd() };
}

function textField(
  events: readonly TuiEvent[],
  label: string,
  name: string,
): Promise<TextField | undefined> {
  return readPickerFrame(events, (terminal) => {
    const buffer = terminal.buffer.active;
    const fields: TextField[] = [];
    for (let row = 0; row < terminal.rows; row++) {
      const line = buffer.getLine(buffer.baseY + row);
      assert.ok(line);
      const text = line.translateToString();
      if (/^ {2}[❯ ] /u.test(text) && text.startsWith(label, 4)) {
        fields.push(readField(line, label));
      }
    }

    assert.ok(fields.length <= 1, "expected at most one " + name + " field");
    return fields[0];
  });
}

/** Reads the search field from the final screen, or undefined when there is none. */
export function searchField(events: readonly TuiEvent[]): Promise<TextField | undefined> {
  return textField(events, "⌕ ", "search");
}

/** Reads the first row of Source from the final screen, or undefined when there is none. */
export function sourceField(events: readonly TuiEvent[]): Promise<TextField | undefined> {
  return textField(events, "Source: ", "source");
}

/** Reads the scrollbar from top to bottom, or an empty string when there is none. */
export function scrollbar(events: readonly TuiEvent[]): Promise<string> {
  return readPickerFrame(events, (terminal) => {
    const buffer = terminal.buffer.active;
    let glyphs = "";
    for (let row = 0; row < terminal.rows; row++) {
      glyphs +=
        buffer
          .getLine(buffer.baseY + row)
          ?.getCell(terminal.cols - 4)
          ?.getChars() ?? "";
    }

    // The logo ends in the same column and uses none of these glyphs.
    return glyphs.replace(/[^↑┃│↓]/gu, "");
  });
}

/** The rows with the marker, without the scrollbar of a list that does not fit. */
export function markedRows(rows: readonly string[]): string[] {
  return rows.filter((row) => row.startsWith("❯ ")).map((row) => row.replace(/ +[↑┃│↓]$/u, ""));
}

/** The two rows under the range that name the keys. */
export function pickerHints(tui: PickerTerminal): string[] {
  const lines = tui.screenLines();
  assert.ok(isBrowser(lines), "expected the open browser:\n" + lines.join("\n"));
  return lines.slice(-2).map((line) => line.trim());
}

/** The visible part of the list or text, as the row above the hints names it. */
export function pickerRange(lines: readonly string[]): string {
  assert.ok(isBrowser(lines), "expected the open browser:\n" + lines.join("\n"));
  return lines.at(-3)?.trim() ?? "";
}

/** How the tab strip names Messages, in its full and in its compact form. */
export function stripMessages(lines: readonly string[]): string | undefined {
  assert.ok(isBrowser(lines), "expected the open browser:\n" + lines.join("\n"));
  return /Messages(?: \(\d+\+?\))?/u.exec(lines[1] ?? "")?.[0];
}

/** The whole text of the message whose page these trimmed rows show. */
export function messageText(rows: readonly string[]): string {
  const facts = rows.findIndex((row) => row.startsWith("Scope: "));
  assert.equal(rows[0], "‹ Message");
  assert.ok(facts > 1, rows.join("\n"));
  return rows.slice(1, facts).join(" ");
}

/** The rows of a message page from its first action on. */
export function messageActions(rows: readonly string[]): readonly string[] {
  assert.equal(rows[0], "‹ Message");
  const first = rows.findIndex((row) => /^(?:❯ )?(?:Open |Retry$|Dismiss )/u.test(row));
  assert.ok(first > 1, rows.join("\n"));
  return rows.slice(first);
}

/** The free box of a plugin row, or the columns of a row without one, before its status mark. */
const freeBox = /^( {2}(?:❯ | {2}))(?:\[ \]| {3}) (?=[○◌⊖⊘●◍◉] )/u;

/**
 * Takes a box without a check out of a plugin row. Only the scenarios about the
 * selection show it. A check stays, because it says what `i` installs.
 */
// fallow-ignore-next-line unused-export -- currentPickerScreen below applies it, and the reference scripts read the same rows.
export function withoutFreeBox(line: string): string {
  return line.replace(freeBox, "$1");
}

/** Whether a row of the screen says this, with or without a free box before it. */
export function showsRow(lines: readonly string[], row: string): boolean {
  return lines.some((line) => withoutFreeBox(line).trim() === row);
}

/** The plugin rows of a list with boxes, each with its marker and its box or free columns. */
export function pickerBoxes(lines: readonly string[]): string[] {
  assert.ok(isBrowser(lines), "expected the open browser:\n" + lines.join("\n"));
  return lines
    .filter((line) => /^ {2}(?:❯ | {2})(?:\[[ x]\]| {3}) [○◌⊖⊘●◍◉] /u.test(line))
    .map((line) => line.slice(2).trimEnd());
}

/** All content rows but the controls, including the focus marker, notice and range. */
export function currentPickerScreen(tui: PiTuiSession): string[] {
  const lines = tui.screenLines();
  assert.ok(isBrowser(lines), "expected the open browser:\n" + lines.join("\n"));
  return lines
    .slice(3, -2)
    .filter((line) => !isControlRow(line))
    .map((line) => withoutFreeBox(line).trim())
    .filter(Boolean);
}

/**
 * Whether an untrimmed row says that a read or an operation runs. Only the row
 * above the three footer rows reports progress. A plugin description can hold
 * the same words, but it starts further to the right.
 */
export function isWorkRow(line: string): boolean {
  return /^ {2}(?:Working…|Checking configuration…|Canceling…|(?:Configur|Sav|Apply|Import|Resett|Install|Enabl|Disabl|Uninstall|Updat|Reinstall|Prun|Add|Remov)ing .*…|Still (?:configur|sav|apply|import|resett|install|enabl|disabl|uninstall|updat|reinstall|prun|add|remov)ing .+\.|Fetching .+…(?: {3}Cancel \^X)?|(?:Fetch|Install)ing .+: \d+ of \d+ done(?: {3}Cancel \^X)?|(?:Updat|Reinstall)ing .+: \d+ of \d+ done|Still (?:fetch|install)ing\. Wait for it to finish\. {3}Cancel \^X) *$/u.test(
    line,
  );
}

function isWorking(lines: readonly string[]): boolean {
  return isWorkRow(lines.at(-4) ?? "");
}

function readyBrowser(lines: readonly string[]): boolean {
  return isBrowser(lines) && !isWorking(lines);
}

function isEditor(lines: readonly string[]): boolean {
  return !isBrowser(lines) && lines.some((line) => /^─+$/u.test(line));
}

async function send(
  tui: PickerTerminal,
  input: string,
  description: string,
  ready: (lines: readonly string[]) => boolean,
  fixedChoice?: { label: string; cue: RemovalCue },
): Promise<void> {
  const mark = tui.markOutput();
  tui.typeText(input);
  if (fixedChoice) {
    // Pi can suppress an identical redraw. The next key must prove the destination.
    await tui.waitForQuiet(150, deadline);
    if (tui.markOutput() === mark) {
      assert.equal(
        await removalChoice((await tui.snapshot()).events, fixedChoice.cue),
        fixedChoice.label,
      );
    }
  }

  await tui.waitForScreen(
    (lines, output) =>
      hasTuiFrame(output, fixedChoice && output.length === mark ? 0 : mark) && ready(lines),
    deadline,
    description,
  );
}

/** Waits for the browser even if Pi redraws the editor while it loads. */
export async function openPicker(tui: PickerTerminal, command: string): Promise<void> {
  await send(tui, command + "\r", "plugin browser opening", readyBrowser);
}

// Enter has no target on an empty tab. The removal prompt shows the
// selected button in reverse video, so moving focus leaves the text intact.
function canKeepText(key: string, lines: readonly string[]): boolean {
  const footer = lines.at(-1) ?? "";
  if (key === "Enter") {
    return footer.includes("Esc close") && !lines.some((line) => line.trim().startsWith("❯ "));
  }

  // A question with one answer names no key that chooses.
  const isQuestion = footer.includes("Tab/←→ choose") || footer.trim().startsWith("Enter select");
  return isQuestion && ["Left", "Right", "Tab", "Shift+Tab"].includes(key);
}

/** Waits for a browser redraw or a return to the editor after a key. */
export async function pressPickerKey(
  tui: PickerTerminal,
  key: string,
  cue: RemovalCue = "inverse",
): Promise<void> {
  assert.ok(Object.hasOwn(pickerKeys, key), key);
  const before = tui.screenLines();
  const sameText = canKeepText(key, before);
  const arrow = key === "Left" || key === "Right";
  const button = before.map(questionButton).find((label) => label !== undefined);
  const destination = key === "Left" ? "Cancel" : button;
  await send(
    tui,
    pickerKeys[key as keyof typeof pickerKeys],
    "plugin browser after " + key,
    (lines) => {
      if (key === "Ctrl+C" || (key === "Escape" && !isBrowser(lines))) {
        return isEditor(lines);
      }

      return readyBrowser(lines) && (!isDeepStrictEqual(lines, before) || sameText);
    },
    sameText && arrow && destination ? { label: destination, cue } : undefined,
  );
}

/** Sends text in one write and waits until the browser shows what the text did. */
export async function typePickerText(tui: PickerTerminal, text: string): Promise<void> {
  const before = tui.screenLines();
  await send(
    tui,
    text,
    "plugin browser after typing " + JSON.stringify(text),
    (lines) => readyBrowser(lines) && !isDeepStrictEqual(lines, before),
  );
  // The text can bring more than one frame, as when it ends in Enter.
  await tui.waitForQuiet(150, deadline);
  assert.ok(readyBrowser(tui.screenLines()), "expected the open browser after " + text);
}

/** Sends a key to a field, where it can move the caret without changing any text. */
export async function pressFieldKey(tui: PickerTerminal, key: string): Promise<void> {
  assert.ok(Object.hasOwn(pickerKeys, key), key);
  tui.typeText(pickerKeys[key as keyof typeof pickerKeys]);
  await tui.waitForQuiet(300, deadline);
  assert.ok(readyBrowser(tui.screenLines()), "expected the open browser after " + key);
}

/**
 * Sends input while an operation runs and waits until a row shows what it did.
 * The operation keeps the row above the hints, also while a page is read.
 */
export async function sendWhileWorking(
  tui: PickerTerminal,
  input: string,
  row: string,
): Promise<void> {
  const mark = tui.markOutput();
  let drawn = "";
  tui.typeText(input);
  await tui.waitForScreen(
    (lines, output) => {
      drawn = output.slice(mark);
      const isShown = isBrowser(lines) && showsRow(lines, row);
      return hasTuiFrame(output, mark) && isShown;
    },
    deadline,
    "row " + row + " while the browser works",
  );
  assert.ok(isWorking(tui.screenLines()), tui.screenLines().join("\n"));
  assert.ok(!drawn.includes("Working…"), "a read took the row of the operation");
}

/** The same monotonic microsecond clock as Node's filesystem trace. */
export function traceTime(): number {
  return Number(process.hrtime.bigint() / 1000n);
}

/** Both keys reach Pi in one write, before the first disk read can settle. */
export async function confirmPickerTwice(
  tui: PiTuiSession,
  label: string,
  file: string,
): Promise<{ start: number; end: number }> {
  assert.deepStrictEqual(
    currentPickerScreen(tui).filter((line) => line.startsWith("❯ ")),
    ["❯ " + label],
  );
  const start = traceTime();
  const release = await holdPickerRead(tui, file, "\r\r");
  await release();
  await waitForPickerSettlement(tui);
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

/** Observes ignored input for a bounded interval because Pi can discard it without a redraw. */
export async function sendIgnoredInput(tui: PickerTerminal, input: string): Promise<void> {
  tui.typeText(input);
  await tui.waitForQuiet(300, deadline);
}

/** Types text that has nothing to do and requires the same screen text afterwards. */
export async function typeIgnoredText(tui: PickerTerminal, text: string): Promise<void> {
  const before = tui.screenLines();
  await sendIgnoredInput(tui, text);
  assert.deepStrictEqual(tui.screenLines(), before);
}

/** Sends a key that has nothing to do and requires the same screen text afterwards. */
export async function pressIgnoredKey(tui: PiTuiSession, key: string): Promise<void> {
  assert.ok(Object.hasOwn(pickerKeys, key), key);
  await typeIgnoredText(tui, pickerKeys[key as keyof typeof pickerKeys]);
}

/** Presses and releases the left button on a text and waits for what the click did. */
export async function clickPicker(tui: PickerTerminal, text: string): Promise<void> {
  const before = tui.screenLines();
  const cell = pointerCell(before, text);
  await sendIgnoredInput(tui, pointerReport(pointerCodes.left, cell));
  assert.deepStrictEqual(tui.screenLines(), before, "the press alone changed the screen");
  await send(
    tui,
    pointerReport(pointerCodes.left, cell, "release"),
    "plugin browser after a click on " + text,
    (lines) => readyBrowser(lines) && !isDeepStrictEqual(lines, before),
  );
}

/** Sends a key or a click that closes the browser, and waits until Pi has reloaded. */
export async function reloadFromPicker(
  tui: PiTuiSession,
  act: { readonly key: string } | { readonly click: string },
): Promise<void> {
  const mark = tui.markOutput();
  if ("key" in act) {
    assert.ok(Object.hasOwn(pickerKeys, act.key), act.key);
    tui.typeText(pickerKeys[act.key as keyof typeof pickerKeys]);
  } else {
    const cell = pointerCell(tui.screenLines(), act.click);
    tui.typeText(pointerReport(pointerCodes.left, cell));
    tui.typeText(pointerReport(pointerCodes.left, cell, "release"));
  }

  await tui.waitForReload(mark);
  checkPickerClosed(tui);
}

/** Sends a key that closes the browser, and waits until Pi says why it does not reload. */
export async function refuseReloadFromPicker(
  tui: PiTuiSession,
  key: string,
  message: string,
): Promise<void> {
  assert.ok(Object.hasOwn(pickerKeys, key), key);
  const mark = tui.markOutput();
  tui.typeText(pickerKeys[key as keyof typeof pickerKeys]);
  await tui.waitForTextAfter(message, mark, deadline);
  checkPickerClosed(tui);
}

/** Clicks where a click has nothing to do and requires the same screen text afterwards. */
export async function clickIgnored(
  tui: PickerTerminal,
  text: string,
  button: "left" | "middle" | "right" = "left",
): Promise<void> {
  const cell = pointerCell(tui.screenLines(), text);
  const code = pointerCodes[button];
  await typeIgnoredText(tui, pointerReport(code, cell));
  await typeIgnoredText(tui, pointerReport(code, cell, "release"));
}

/** Turns the wheel by one step in the middle of the screen. */
export async function turnWheel(
  tui: PickerTerminal,
  direction: string,
  changes = true,
): Promise<void> {
  assert.ok(direction === "up" || direction === "down", direction);
  const before = tui.screenLines();
  const cell = { x: 8, y: Math.floor(before.length / 2) };
  const report = pointerReport(pointerCodes[("wheel " + direction) as "wheel up"], cell);
  if (!changes) {
    await typeIgnoredText(tui, report);
    return;
  }

  await send(
    tui,
    report,
    "plugin browser after turning the wheel " + direction,
    (lines) => readyBrowser(lines) && !isDeepStrictEqual(lines, before),
  );
}

/** Presses a part of the scrollbar, moves to another one if there is one, and releases there. */
export async function useScrollbar(tui: PickerTerminal, part: string, to?: string): Promise<void> {
  const { columns } = await tui.snapshot();
  const before = tui.screenLines();
  const from = scrollbarCell(before, columns, part);
  const last = to === undefined ? from : scrollbarCell(before, columns, to);
  await sendIgnoredInput(tui, pointerReport(pointerCodes.left, from));
  if (to !== undefined) {
    await sendIgnoredInput(tui, pointerReport(pointerCodes.drag, last));
  }

  await sendIgnoredInput(tui, pointerReport(pointerCodes.left, last, "release"));
  assert.notDeepStrictEqual(tui.screenLines(), before, "the scrollbar changed nothing");
}

/**
 * Holds one actual file read and restores the path before letting a competing Pi run.
 * `isHeld` says how the screen looks while the read waits.
 */
export async function holdPickerRead(
  tui: PiTuiSession,
  file: string,
  keys: string,
  holdTargetCheck: boolean | "result" = false,
  isHeld = (lines: readonly string[]) => isBrowser(lines) && isWorking(lines),
): Promise<() => Promise<void>> {
  const original = await readFile(file);
  const pipe = file + ".browser-pipe";
  await promisify(execFile)("mkfifo", [pipe]);
  await rename(pipe, file);
  const mark = tui.markOutput();
  tui.typeText(keys);
  const until = Date.now() + 7000;
  // The Apply preview and Info each read configuration before the final target check.
  const beforeTarget = holdTargetCheck ? 2 : 0;
  let readsToSkip = holdTargetCheck === "result" ? 1 : beforeTarget;
  for (;;) {
    try {
      const writer = await open(file, constants.O_WRONLY | constants.O_NONBLOCK);
      // A fresh FIFO keeps each reader separate at EOF.
      if (readsToSkip > 0) {
        await promisify(execFile)("mkfifo", [pipe]);
        await rename(pipe, file);
        await writer.writeFile(original);
        await writer.close();
        readsToSkip--;
        continue;
      }

      await writeFile(pipe, original);
      await rename(pipe, file);
      try {
        await tui.waitForScreen(
          (lines, output) => hasTuiFrame(output, mark) && isHeld(lines),
          deadline,
          "pending browser read",
        );
      } catch (error) {
        await writer.close();
        throw error;
      }

      return async () => {
        try {
          await writer.writeFile(original);
        } finally {
          await writer.close();
        }
      };
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "ENXIO" &&
        Date.now() < until
      )) {
        throw new Error("Could not hold " + file + "\n" + tui.screenLines().join("\n"), {
          cause: error,
        });
      }

      await delay(25);
    }
  }
}

/** Require both reads in order, then distinguish a stale repaint from the new Info frame. */
export async function waitForInspectionCompletion(
  tui: PickerTerminal,
  read: () => Promise<string>,
  release: () => Promise<void>,
  timeout = 5_000,
): Promise<string> {
  const second = "start 1\nstart 2\nsettle 2\n";
  const both = second + "settle 1\n";
  const until = Date.now() + timeout;
  async function expectOrder(expected: string): Promise<void> {
    for (;;) {
      const events = await read();
      if (events === expected) {
        return;
      }

      if (!expected.startsWith(events) || Date.now() >= until) {
        throw new Error("Inspection observer expected " + expected + " but received " + events);
      }

      await delay(20);
    }
  }

  await expectOrder(second);
  await release();
  await expectOrder(both);
  await send(
    tui,
    pickerKeys.End,
    "Info focus",
    (lines) => readyBrowser(lines) && lines.some((line) => line.trim() === "❯ Info"),
  );
  await send(
    tui,
    pickerKeys.Enter,
    "Info document",
    (lines) => readyBrowser(lines) && lines.some((line) => line.trim() === "‹ Info"),
  );
  const events = await read();
  assert.equal(events, both, "unexpected inspection during Info");
  return events;
}

/** Waits for settlement or dismissal, without counting terminal paints. */
export async function waitForPickerSettlement(tui: PickerTerminal): Promise<void> {
  await tui.waitForScreen(
    (lines, output) => hasTuiFrame(output, 0) && (readyBrowser(lines) || isEditor(lines)),
    deadline,
    "browser settlement",
  );
}
