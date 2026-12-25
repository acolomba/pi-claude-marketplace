/** @fileoverview Compare two real Pi terminals, preserving the events and cells of each step. */

import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual as equal, stripVTControlCharacters } from "node:util";

import { truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import xterm from "@xterm/headless";

import { launchedPiVersion } from "../features/lib/pi-rpc.ts";
import { hasTuiFrame } from "../features/lib/pi-tui.ts";
import {
  isWorkRow,
  pointerCell,
  pointerCodes,
  pointerReport,
  scrollbarCell,
} from "../features/lib/plugin-picker.ts";

import { cases, journeys, referenceDescription } from "./tui-browser-cases.mjs";
import {
  checkRemovalForm,
  obstruct,
  removalPath,
  withPair,
  withReference,
} from "./tui-reference.mjs";
import { lacks, pinTabs, unshipped, unshippedControls, unshippedRows } from "./tui-unshipped.mjs";

const deadline = 15_000;
// Enter can apply a real installation before the terminal has a result.
const actionDeadline = 120_000;
const attributes = [
  "Bold",
  "Italic",
  "Dim",
  "Underline",
  "Blink",
  "Inverse",
  "Invisible",
  "Strikethrough",
  "Overline",
];
const pin = "a0b0e3cbfb846f1d7d836abd227ca34d931dd849";

function cellValue(cell) {
  // Keep width-zero continuations, blank cells and combined glyphs. The first
  // three fields are the projection with foreground and background removed.
  const flags = attributes.filter((name) => cell[`is${name}`]()).join(" ");
  return [
    cell.getChars(),
    cell.getWidth(),
    flags,
    cell.getFgColorMode(),
    cell.getFgColor(),
    cell.getBgColorMode(),
    cell.getBgColor(),
  ];
}

function cells(terminal) {
  const buffer = terminal.buffer.active;
  const rows = Array.from({ length: terminal.rows }, (_, row) => {
    const line = buffer.getLine(buffer.baseY + row);
    return {
      wrapped: line.isWrapped,
      cells: Array.from({ length: terminal.cols }, (_, column) => cellValue(line.getCell(column))),
    };
  });
  return { columns: terminal.cols, rows };
}

async function replay(events) {
  const [first, ...rest] = events;
  assert.equal(first.kind, "resize");
  const terminal = new xterm.Terminal({
    cols: first.columns,
    rows: first.rows,
    allowProposedApi: true,
  });
  try {
    for (const event of rest) {
      if (event.kind === "resize") {
        terminal.resize(event.columns, event.rows);
      } else if (event.kind === "output") {
        await new Promise((resolve) => terminal.write(event.text, resolve));
      } else {
        assert.equal(event.kind, "input");
      }
    }

    return cells(terminal);
  } finally {
    terminal.dispose();
  }
}

function projection(frame) {
  const rows = frame.rows.map((row) => ({
    wrapped: row.wrapped,
    cells: row.cells.map((cell) => cell.slice(0, 3)),
  }));
  return { columns: frame.columns, rows };
}

function rowText(row) {
  return row.cells
    .map(([glyph, width]) => glyph || (width ? " " : ""))
    .join("")
    .trimEnd();
}

function difference(expected, actual) {
  if (!expected || !actual) {
    return { kind: "missing side" };
  }

  const size = (frame) => [frame.columns, frame.rows.length];
  if (!equal(size(expected), size(actual))) {
    return { kind: "dimensions", expected: size(expected), actual: size(actual) };
  }

  for (const [y, left] of expected.rows.entries()) {
    const right = actual.rows[y];
    if (left.wrapped !== right.wrapped) {
      return { kind: "wrapping", row: y + 1, expected: left.wrapped, actual: right.wrapped };
    }

    for (const [x, cell] of left.cells.entries()) {
      if (!equal(cell, right.cells[x])) {
        return { kind: "cell", row: y + 1, column: x + 1, expected: cell, actual: right.cells[x] };
      }
    }
  }

  return undefined;
}

// Finds the target of a pointer event in the frame that the user aims at.
function targetCell({ pointer, target }, { columns, rows }) {
  const lines = rows.map(rowText);
  if (pointer.startsWith("wheel")) {
    return { x: 8, y: rows.length >> 1 };
  }

  if (target.bar) {
    return scrollbarCell(lines, columns, target.bar);
  }

  if (target.tab) {
    const [, strip] = lines;
    // Only the full strip names a tab that is not open.
    const cell = pointerCell([strip], strip.includes(target.tab) ? target.tab : target.arrow);
    return { ...cell, y: 1 };
  }

  return pointerCell(lines, target);
}

function inputFor(step, reference, frame) {
  if (step.pointer) {
    const code = step.pointer in pointerCodes ? step.pointer : "left";
    const end = step.pointer === "release" ? "release" : "press";
    return {
      kind: "input",
      text: pointerReport(pointerCodes[code], targetCell(step, frame), end),
    };
  }

  if (step.columns) {
    return { kind: "resize", columns: step.columns, rows: step.rows };
  }

  if (step.open) {
    const command = reference ? "/browser-prototype" : step.open;
    return { kind: "input", text: command + "\r" };
  }

  return { kind: "input", text: step.text };
}

async function send(tui, input, unchanged = false) {
  const mark = tui.markOutput();
  if (input.kind === "resize") {
    await tui.resize(input.columns, input.rows, { waitForRedraw: true });
  } else {
    tui.typeText(input.text);
  }

  // Pi may skip a repaint after a release or a repeated arrow.
  // Compare that snapshot with the preceding frame on each side.
  if (!unchanged) {
    // A quiet PTY can still be waiting for file I/O. Ignore progress only
    // in the feedback slot. The same text can be a real plugin description.
    const opening = input.kind === "input" && input.text.startsWith("/");
    await tui.waitForScreen(
      (lines, output) =>
        hasTuiFrame(output, mark) &&
        (!opening || lines[1]?.startsWith("  Plugins  ")) &&
        !isWorkRow(lines.at(-4) ?? ""),
      input.text === "\r" ? actionDeadline : deadline,
      "complete browser redraw after input",
    );
  }

  await tui.waitForQuiet(unchanged ? 200 : 75, deadline);
}

async function capture(tui, step, index, reference, frame) {
  const before = await tui.snapshot();
  const input = inputFor(step, reference, frame);
  let error;
  try {
    await send(tui, input, step.unchanged);
  } catch (failure) {
    error = failure.message;
  }

  const snapshot = await tui.snapshot();
  return {
    index,
    input,
    start: before.events.length,
    error,
    resizeAcknowledged: input.kind === "resize" && !error,
    snapshot,
    raw: await replay(snapshot.events),
  };
}

function checkTransition(record, step, index, reference, frame) {
  if (!record) {
    return { kind: "missing side" };
  }

  if (record.error) {
    return { kind: "terminal", message: record.error };
  }

  const input = inputFor(step, reference, frame);
  const { snapshot, raw } = record;
  const delta = snapshot.events.slice(record.start);
  const actions = delta.filter(({ kind }) => kind !== "output");
  if (record.index !== index || !equal(record.input, input) || !equal(actions, [input])) {
    return { kind: "input order", index, expected: input, actual: actions };
  }

  if (!step.unchanged && !delta.some((event) => event.kind === "output" && event.text)) {
    return { kind: "stale frame" };
  }

  if (step.columns && !record.resizeAcknowledged) {
    return { kind: "resize acknowledgement" };
  }

  if (
    raw.columns !== (step.columns ?? snapshot.columns) ||
    raw.rows.length !== (step.rows ?? snapshot.rows)
  ) {
    return { kind: "dimensions" };
  }

  return undefined;
}

function checkRun(source, scenario, expected, actual) {
  if (source.pin !== pin || !source.production) {
    return { kind: "revision" };
  }

  if (!scenario.events.length) {
    return { kind: "empty run" };
  }

  if (expected.length !== scenario.events.length || actual.length !== scenario.events.length) {
    return {
      kind: "frame count",
      planned: scenario.events.length,
      expected: expected.length,
      actual: actual.length,
    };
  }

  return undefined;
}

// The only edits here are literal replacements at known positions in a
// reference frame. A new layout needs a reviewed rule, never an actual frame.
const decision = "01-CASES.md#controls-that-span-phases (2026-12-20)";
const hints = [
  { entry: "help", line: -1 },
  { entry: "selection", line: -2, before: " · Enter details" },
  { entry: "selection", line: -2, before: " · Enter open" },
];

const blank = [" ", 1, "", 0, -1, 0, -1];

// Gives a shortened row its width back. The scrollbar of a list keeps its column.
function refill(row, columns) {
  const bar = row.cells.length - 4;
  const at = /^[↑┃│↓]$/u.test(row.cells[bar]?.[0] ?? "") ? bar : row.cells.length;
  row.cells.splice(at, 0, ...Array(columns - row.cells.length).fill(blank));
}

// Takes the four blank cells of the unused checkbox out of a row.
function dropGutter(row, at, columns) {
  const removed = row.cells.splice(at, 4);
  assert.ok(removed.every((cell) => equal(cell, blank)));
  refill(row, columns);
  return removed;
}

function applyControl(frame, rule, context) {
  const row = frame.rows.at(rule.line);
  const text = rowText(row);
  const start = text.indexOf(rule.find);
  if (start < 0 || !lacks(context.unshipped, rule.entry)) {
    return undefined;
  }

  const end = start + rule.find.length;
  const tail = text.slice(end);
  if (rule.before ? !tail.startsWith(rule.before) : tail.trim()) {
    return undefined;
  }

  const original = row.cells.slice(start, end);
  if (original.map(([glyph]) => glyph).join("") !== rule.find) {
    return undefined;
  }

  row.cells.splice(start, original.length);
  refill(row, frame.columns);
  return {
    ...context,
    decision,
    control: rule.label,
    entry: rule.entry,
    row: frame.rows.indexOf(row) + 1,
    column: start + 1,
    removed: original,
    shift: -original.length,
  };
}

/** The tabs that only the pin shows. */
const hiddenTabs = (context) =>
  lacks(context.unshipped, "pending") ? [{ tab: unshipped.pending.tab, entry: "pending" }] : [];
const tabLogo = "⡇⠶⢿⡾⢷⡿⠉⢸";
const fullStrip =
  /^ {2}Plugins {2}Browse {2}Installed {2}Marketplaces {2}Pending {2}Messages( \(\d+\+?\))? {2}Settings(?: +⡇⠶⢿⡾⢷⡿⠉⢸)?$/u;
const compactStrip =
  /^( {2}Plugins {2}‹ (\w+)(?: \(\d+\+?\))? )(\d\/6) ›(?: {2}Messages \(\d+\+?\))?(?: +⡇⠶⢿⡾⢷⡿⠉⢸)?$/u;

/** The selected tab, or nothing in a terminal that is too small for a page. */
function selectedTab({ rows: [, row] }) {
  const text = rowText(row);
  const [, , compact] = compactStrip.exec(text) ?? [];
  return (
    compact ??
    pinTabs.find(
      (name) => fullStrip.test(text) && row.cells[text.indexOf(name)][2].includes("Inverse"),
    )
  );
}

const down = { name: "Down", text: "\x1b[B" };

/**
 * What the pin still needs to reach the row that Pi marks: the same key again on
 * a hidden tab, and Down on a row that the comparison takes out.
 */
function stepToShown(frame, step, context) {
  const tab = selectedTab(frame);
  if (hiddenTabs(context).some((item) => item.tab === tab)) {
    assert.ok(step.text, "only a key passes a hidden tab");
    return step;
  }

  const texts = frame.rows.map(rowText);
  const marked = texts.find((row) => row.startsWith("  ❯ "))?.replace("❯", " ");
  const rows = texts.map((row) => row.replace(/^ {2}❯ /u, "    "));
  // A control row of a tab, such as Bootstrap ^B, is no item of its list.
  const isHidden = unshippedRows(context.unshipped, rows, tab).some(({ line }) => line === marked);
  return isHidden && !marked.includes("^") ? { ...down, row: marked } : undefined;
}

// Takes cells out of the strip. The free cells land before the logo, or at the end of the row.
function takeFromStrip(row, start, length) {
  const text = rowText(row);
  const end = text.endsWith(tabLogo) ? text.length - tabLogo.length : row.cells.length;
  const removed = row.cells.splice(start, length);
  row.cells.splice(end - length, 0, ...Array(length).fill(blank));
  return removed;
}

function hideFromCompact(row, hidden, save) {
  const strip = compactStrip.exec(rowText(row));
  const shown = pinTabs.filter((name) => !hidden.some(({ tab }) => tab === name));
  if (!strip || !hidden.length || !shown.includes(strip[2])) {
    return;
  }

  const [, lead, current, place] = strip;
  const numbers = [shown.indexOf(current) + 1, shown.length].join("/");
  const removed = row.cells.slice(lead.length, lead.length + place.length);
  const inserted = [...numbers].map((glyph, i) => [glyph, ...removed[i].slice(1)]);
  row.cells.splice(lead.length, place.length, ...inserted);
  save({ ...hidden[0], tab: "Tab position" }, lead.length, removed, inserted);
}

// D-PBT-02: the strip shows a tab only when its page works. A selected tab always
// stays, so a pin that stands on a hidden tab fails the comparison.
function hideTabs(frame, context, changes) {
  const row = frame.rows[1];
  const hidden = hiddenTabs(context);
  const save = ({ tab, entry }, column, removed, inserted = []) => {
    changes.push({
      ...context,
      decision: "D-PBT-02",
      control: tab,
      entry,
      row: 2,
      column: column + 1,
      removed,
      inserted,
    });
  };

  const strip = fullStrip.exec(rowText(row));
  if (!strip) {
    hideFromCompact(row, hidden, save);
    return;
  }

  let end = "  Plugins ".length;
  const places = pinTabs.map((name) => {
    const start = end;
    end += name.length + 2 + (name === "Messages" ? (strip[1] ?? "").length : 0);
    return { name, start, length: end - start };
  });
  // From the right, so that the places of the other tabs still hold.
  for (const { name, start, length } of places.reverse()) {
    const tab = hidden.find((item) => item.tab === name);
    const cells = row.cells.slice(start, start + length);
    if (tab && !cells.some(([, , flags]) => flags.includes("Inverse"))) {
      save(tab, start, takeFromStrip(row, start, length));
    }
  }
}

/** Takes one row out. `reason` names the entry, or says how long the rule holds. */
function omitRow(frame, line, reason, context, changes) {
  const y = frame.rows.findIndex((row) => rowText(row) === line);
  if (y < 3) {
    return;
  }

  // Move surviving actions up, stopping before feedback and the footer.
  const stop = frame.rows.findIndex(
    (row, index) =>
      index > y && (index === frame.rows.length - 3 || /^ {2}[✓⊘] /u.test(rowText(row))),
  );
  if (stop <= y) {
    return;
  }

  const [removed] = frame.rows.splice(y, 1);
  frame.rows.splice(stop - 1, 0, { wrapped: false, cells: Array(frame.columns).fill(blank) });
  changes.push({
    ...context,
    decision,
    control: line.trim(),
    ...reason,
    row: y + 1,
    through: stop,
    shiftRows: -1,
    removed,
  });
}

// The pinned pluginItem gives the four checkbox columns back to a clipped
// name first. At 79 columns only the marketplace needs more room.
const clippedOffers = new Map([
  [60, ["formatter-with", "-a-l…"]],
  [61, ["formatter-with-", "a-lo…"]],
  [79, ["formatter-with-a-long-readable-name  @inspection-too", "ls", "  [project]"]],
]);

function expandOffer(frame, line, context, changes) {
  const expansion =
    context.id === "C6"
      ? new Map([
          [60, ["formatter-with-an-identical-", "pref…"]],
          [61, ["formatter-with-an-identical-p", "refi…"]],
        ]).get(frame.columns)
      : clippedOffers.get(frame.columns);
  if (!expansion || !["E5", "I1", "R1", "C6"].includes(context.id)) {
    return;
  }

  const [prefix, replacement, suffix = ""] = expansion;
  const row = frame.rows[line];
  const start = 6 + prefix.length;
  if (!rowText(row).startsWith("○ " + prefix + "…" + suffix, 4)) {
    return;
  }

  // Truncation resets color at the ellipsis. Without it the rest of
  // the same marketplace suffix keeps its original muted style.
  const tail = row.cells.slice(start, start + 1 + suffix.length);
  if (tail.some((cell) => !equal(cell.slice(1), blank.slice(1)))) {
    return;
  }

  const style = row.cells[start - 1].slice(1);
  const inserted = [...(replacement + suffix)].map((c) =>
    c === "…" ? row.cells[start] : [c, ...style],
  );
  const removed = row.cells.splice(start, tail.length, ...inserted);
  row.cells.length = frame.columns;
  changes.push({
    ...context,
    decision,
    control: "Selection checkbox (clipped label)",
    entry: "selection",
    row: line + 1,
    column: start + 1,
    removed,
    inserted,
    shift: inserted.length - removed.length,
  });
}

function checkOfferSource(id, rows, description) {
  if (id === "C6") {
    assert.equal(rowText(description), "  東京 e\u0301 👩‍💻");
  } else {
    assert.equal(rowText(rows[6]), "    Skills · supported");
    if (rows.length === 21) {
      assert.equal(rowText(rows[7]), "    MCP servers · supported");
    }
  }
}

// A form with two free rows shows its whole Info, so the keys that scroll it go.
const infoHint = {
  entry: "install options",
  label: "PgUp/PgDn info",
  line: -1,
  find: "PgUp/PgDn info · ",
  before: "Esc back",
};

function revealLongOffer(frame, context, changes) {
  const rows = frame.rows;
  if (
    !["C6", "I10"].includes(context.id) ||
    !lacks(context.unshipped, "install options") ||
    !(
      (frame.columns === 60 && rows.length === 20) ||
      (context.id === "I10" && frame.columns === 61 && rows.length === 21)
    ) ||
    rowText(rows.at(-3)) !== "  Info 1\u2013" + String(rows.length - 17) + " of 5" ||
    rowText(rows.at(-13)) !== "    ⚠ Plugins can run code on your computer." ||
    !changes.some((c) => c.control === "[ ] Map model (Claude to Pi)") ||
    !changes.some((c) => c.control === "[ ] Partial (omit unsupported components)")
  ) {
    return;
  }

  const description = context.description;
  checkOfferSource(context.id, rows, description);
  const [first, second] = rows.splice(rows.length - 6, 2);
  assert.equal(rowText(first) + rowText(second), "");
  const support = structuredClone(first);
  const label = context.id === "C6" ? "    Skills · supported" : "    MCP servers · supported";
  for (const [i, c] of [...label].entries()) {
    support.cells[i] = [c, ...blank.slice(1)];
  }

  const text = structuredClone(second);
  if (context.id === "C6") {
    text.cells = [blank, blank, ...description.cells.slice(0, -2)];
  } else {
    for (const [i, c] of [..."    No description provided."].entries()) {
      text.cells[i] = [c, ...blank.slice(1)];
    }
  }

  const inserted = frame.columns === 60 ? [support, text] : [text, second];
  rows.splice(frame.columns === 60 ? 7 : 8, 0, ...inserted);
  const [range] = rows.splice(rows.length - 3, 1, first);
  const hint = applyControl(frame, infoHint, context);
  assert.ok(hint);
  changes.push(
    {
      ...context,
      decision,
      entry: "install options",
      control: "Partial and Map model (long offer)",
      row: frame.columns === 60 ? 8 : 9,
      through: rows.length - 4,
      shiftRows: 2,
      removed: range,
      inserted,
    },
    hint,
  );
}

const agentCases = ["D9", "R11-agent", "R13-overflow", "R14-control", "R14-short", "R14-long"];

// Text without a style, at the columns of a line of Info.
function plainRow(text, columns) {
  const cells = Array(columns).fill(blank);
  cells.splice(0, text.length, ...[...text].map((glyph) => [glyph, ...blank.slice(1)]));
  return { wrapped: false, cells };
}

// The pin gives two rows of a short form to Partial and Map model. Without them
// the next two lines of its own text fit: the companion and the description.
function revealCompanion(frame, context, changes) {
  const { rows, columns } = frame;
  const compact = columns === 60 && rows.length === 20;
  const at = compact ? 8 : 9;
  if (
    !lacks(context.unshipped, "install options") ||
    !agentCases.includes(context.id) ||
    !(compact || (columns === 61 && rows.length === 21)) ||
    rowText(rows[7]) !== "    Agents · supported" ||
    rowText(rows[at]) !== "    ⚠ Plugins can run code on your computer." ||
    rowText(rows.at(-3)) !== "  Info 1\u2013" + String(at - 4) + " of 7" ||
    !changes.some((c) => c.control === "[ ] Map model (Claude to Pi)") ||
    !changes.some((c) => c.control === "[ ] Partial (omit unsupported components)")
  ) {
    return;
  }

  const inserted = [
    "    {requires pi-subagents} Runtime requirement;",
    "    installation can proceed.",
    "    No description provided.",
  ]
    .slice(at - 8, at - 6)
    .map((text) => plainRow(text, columns));
  const free = rows.splice(rows.length - 6, 2);
  assert.equal(free.map(rowText).join(""), "");
  rows.splice(at, 0, ...inserted);
  const removed = structuredClone(rows.at(-3));
  if (compact) {
    const last = rows.at(-3).cells["  Info 1\u2013".length];
    assert.equal(last[0], "4");
    last[0] = "6";
  } else {
    // The whole text is in view, so the range and its keys go.
    rows.splice(-3, 1, free[0]);
    const hint = applyControl(frame, infoHint, context);
    assert.ok(hint);
    changes.push(hint);
  }

  changes.push({
    ...context,
    decision,
    control: "Partial and Map model (companion)",
    entry: "install options",
    row: at + 1,
    through: rows.length - 4,
    shiftRows: 2,
    removed,
    inserted,
  });
}

const continuation = {
  "C9-wrap": "│ ❯ Install",
  "C9-join-wrap": "│ \u034f❯ Install",
};

function revealDescription(frame, context, changes) {
  revealLongOffer(frame, context, changes);
  const rows = frame.rows;
  const wrapped = continuation[context.id];
  const at = wrapped ? 8 : 7;
  const rangeText = wrapped ? "  Info 1\u20134 of 5" : "  Info 1\u20133 of 4";
  if (
    !lacks(context.unshipped, "install options") ||
    frame.columns !== 60 ||
    rows.length !== 20 ||
    rowText(rows[3]) !== "  ‹ Install · app" ||
    rowText(rows[6]) !== "    Skills · supported" ||
    rowText(rows[at]) !== "    ⚠ Plugins can run code on your computer." ||
    rowText(rows[17]) !== rangeText ||
    rowText(rows[19]) !== "  PgUp/PgDn info · Esc back · ? help" ||
    !changes.some((c) => c.control === "[ ] Map model (Claude to Pi)") ||
    !changes.some((c) => c.control === "[ ] Partial (omit unsupported components)")
  ) {
    return;
  }

  // Both hidden toggles free the last Info line and the normal gap.
  // Take the continuation from the pinned detail immediately before the form.
  const cells = Array(60).fill(blank);
  if (wrapped) {
    assert.equal(rowText(context.description), "  " + wrapped);
    cells.splice(2, 58, ...context.description.cells.slice(0, -2));
  } else {
    const text = "    No description provided.";
    cells.splice(0, text.length, ...[...text].map((glyph) => [glyph, ...blank.slice(1)]));
  }

  const [free] = rows.splice(15, 1);
  assert.equal(rowText(free), "");
  rows.splice(at, 0, { wrapped: false, cells });
  const [range] = rows.splice(17, 1, free);
  const hint = applyControl(frame, infoHint, context);
  assert.ok(hint);
  changes.push(
    {
      ...context,
      decision,
      control: "Partial and Map model (Info range)",
      entry: "install options",
      row: at + 1,
      through: 16,
      shiftRows: 1,
      removed: range,
      inserted: rows[at],
    },
    hint,
  );
}

function spaceAboveWarning(frame, context, changes) {
  const quote = continuation[context.id];
  const wrapped = quote && rowText(frame.rows[8]) === "    " + quote;
  const at = wrapped ? 9 : 8;
  if (
    lacks(context.unshipped, "install options") &&
    ((frame.columns === 60 && frame.rows.length === 20) ||
      (frame.columns === 61 &&
        frame.rows.length === 21 &&
        (wrapped ||
          /^ {2}(?: {2}|❯ )Scope: \([ x]\) Project \(this repository\)$/u.test(
            rowText(frame.rows[11]),
          )))) &&
    rowText(frame.rows[at]) === "    ⚠ Plugins can run code on your computer." &&
    changes.some(({ control }) => control === "[ ] Map model (Claude to Pi)") &&
    changes.some(({ control }) => control === "[ ] Partial (omit unsupported components)")
  ) {
    const [gap] = frame.rows.splice(frame.rows.length - 5, 1);
    assert.equal(rowText(gap), "");
    frame.rows.splice(at, 0, gap);
    changes.push({
      ...context,
      decision,
      control: "Partial and Map model (Info spacing)",
      entry: "install options",
      row: at + 1,
      through: frame.rows.length - 4,
      shiftRows: 1,
    });
  }
}

function stageNoOffers(frame, context, changes) {
  const rows = frame.rows;
  const start = [3, 4, 5].find((i) => rowText(rows[i]).startsWith("    No plugins "));
  if (
    !start ||
    !lacks(context.unshipped, "marketplace actions") ||
    rows.slice(3, start).some(rowText)
  ) {
    return;
  }

  const text = rows
    .slice(start, start + 2)
    .map((row) => rowText(row).trim())
    .join(" ")
    .trim();
  if (text !== "No plugins in your marketplaces. Add a marketplace, or update the ones you have.") {
    return;
  }

  const guidance = "No plugins in your marketplaces. See Installed.";
  const style = rows[start].cells[4].slice(1);
  const cells = Array(frame.columns).fill(blank);
  cells.splice(2, guidance.length + 2, ...[...("  " + guidance)].map((c) => [c, ...style]));
  const last = rowText(rows[start + 1]) ? start + 1 : start;
  const removed = rows.slice(3, last + 1);
  rows.fill({ wrapped: false, cells: Array(frame.columns).fill(blank) }, 3, last + 1);
  rows[3] = { wrapped: false, cells };
  changes.push({
    ...context,
    decision,
    control: "Add or update marketplaces",
    entry: "marketplace actions",
    row: 4,
    removed,
    inserted: rows.slice(3, last + 1),
  });
}

// Removing the checkbox frees four cells at the cut. Derive only those
// cells from the fixture, leaving the pin's prefix and ellipsis intact.
function extendCut(row, text, columns) {
  const cut = (width) => stripVTControlCharacters(truncateToWidth(text, width, "…"));
  const original = cut(columns - 15);
  assert.equal(rowText(row).replace(/ +[↑┃│↓]$/u, ""), "          " + original);
  if (!original.endsWith("…")) {
    return [];
  }

  const prefix = original.slice(0, -1);
  const wider = cut(columns - 11);
  assert.ok(wider.startsWith(prefix) && wider.endsWith("…"));
  const start = 10 + visibleWidth(prefix);
  const style = row.cells[10].slice(2);
  const added = [];
  for (const { segment } of new Intl.Segmenter().segment(wider.slice(prefix.length, -1))) {
    const width = visibleWidth(segment);
    added.push([segment, width, ...style]);
    if (width === 2) {
      added.push(["", 0, ...style]);
    }
  }

  assert.equal(added.length, 4);
  row.cells.splice(start, 0, ...added);
  assert.ok(row.cells.splice(columns).every((cell) => equal(cell, blank)));
  return added;
}

// Reads the description that the fixture gives the plugin of an offer row.
// Plugins that share a clipped name must share the description too.
function offerDescription(row, id) {
  const [, name] = /^ {2}[❯ ] [○⊖◌] (\S+)/u.exec(rowText(row));
  const { fixture } = cases.find((c) => c.id === id || c.restored?.id === id);
  const texts = fixture.plugins
    .filter((p) => (name.endsWith("…") ? p.name.startsWith(name.slice(0, -1)) : p.name === name))
    .map((p) => p.description ?? "");
  assert.equal(new Set(texts).size, 1, "description of " + name + " in " + id);
  return texts[0];
}

function shiftDescription(frame, line, context, changes) {
  const text = referenceDescription(
    offerDescription(frame.rows[line], context.id),
    frame.columns,
  ).replace(/\s+/gu, " ");
  if (!text) {
    return;
  }

  const row = frame.rows[line + 1];
  const inserted = extendCut(row, text, frame.columns);
  const removed = dropGutter(row, 6, frame.columns);
  changes.push({
    ...context,
    decision,
    control: "Selection checkbox (description)",
    entry: "selection",
    row: line + 2,
    column: 7,
    inserted,
    removed,
    shift: -4,
  });
}

// Filters lets Browse show rows that nobody can select for installation.
const browsedStatuses = ["F9", "F20"];
const longCatalogs = ["P8", "P9", "P15", "P15-mixed"];

function stageCatalog(frame, context, changes) {
  if (
    ![
      "C1",
      "C3",
      "D7",
      "K10-install",
      "K10-reopen",
      "K10-fresh",
      "K10-remove",
      "K10-refuse-restored",
      "R14-control",
      "R14-short",
      "R14-long",
      "S20",
      ...longCatalogs,
      ...browsedStatuses,
    ].includes(context.id)
  ) {
    return;
  }

  for (const [line, row] of frame.rows.entries()) {
    const text = rowText(row).replace(/ +[↑┃│↓]$/u, "");
    if (
      (/^ {2}[❯ ] {5}● (app|lint)( \(installed\))? {2}\[(user|project)\]$/u.test(text) ||
        (["K10-reopen", "K10-fresh"].includes(context.id) &&
          /^ {8}● lib( \(installed\))? {2}\[project\]$/u.test(text)) ||
        (context.id === "D7" &&
          /^ {2}[❯ ] {5}⊘ lib( \(unavailable\))? {2}\[project\]$/u.test(text)) ||
        (context.id === "R14-long" &&
          /^ {8}● lib-(?:0[1-9]|1[01])( \(installed\))? {2}\[project\]$/u.test(text)) ||
        (browsedStatuses.includes(context.id) &&
          /^ {2}[❯ ] {5}(● app|⊘ lib-02)( \((installed|unavailable)\))? {2}@tools {2}\[project\]$/u.test(
            text,
          )) ||
        (longCatalogs.includes(context.id) &&
          /^ {2}[❯ ] {5}⊘ lib-(?:0[89]|[123]\d)( \(unavailable\))? {2}\[project\]$/u.test(text)) ||
        (context.id === "P15-mixed" &&
          /^ {2}[❯ ] {5}⊘ lib-(?:0[5-7]|40)( \(unavailable\))? {2}\[project\]$/u.test(text))) &&
      lacks(context.unshipped, "selection")
    ) {
      const removed = dropGutter(row, 4, frame.columns);
      changes.push({
        ...context,
        decision,
        entry: "selection",
        control: "Unused selection gutter",
        row: line + 1,
        shift: -4,
        removed,
      });
    }
  }
}

function stageDetails(frame, context, changes) {
  const rows = frame.rows;
  // Both rows of the result stand below the actions.
  const start = ["R13-overflow", "R14-long"].includes(context.id)
    ? "  ✓ See Messages. Installed app. Running agents requires"
    : "  ✓ Installed app. Running agents requires pi-subagents.";
  const companion =
    ["R11-agent", "R13-overflow", "R14-control", "R14-short", "R14-long"].includes(context.id) &&
    rowText(rows[8]) === "  Installed components: Skills, Agents" &&
    rowText(rows[15]) === start;
  // The page has a blank row less on the pin only beside a fourth action of its own.
  const fourthAction =
    context.id === "Z5-journey"
      ? /^ {4}Fetch$/u
      : /^ {2}(?: {2}|❯ )Install in (User|Project) scope$/u;
  if (
    frame.columns === 60 &&
    rows.length === 20 &&
    lacks(context.unshipped, "plugin updates") &&
    changes.some((c) => c.control === "Reinstall") &&
    (companion ||
      (/^ {2}Installed components: Skills(, MCP servers)?$/.test(rowText(rows[8])) &&
        rows.some((row) => fourthAction.test(rowText(row)))))
  ) {
    const [free] = rows.splice(companion ? 14 : 15, 1);
    assert.equal(rowText(free), "");
    rows.splice(8, 0, free);
    changes.push({
      ...context,
      decision,
      entry: "plugin updates",
      control: "Reinstall (component spacing)",
      row: 9,
      through: companion ? 15 : 16,
      shiftRows: 1,
    });
  }
}

// Check the exact pinned value before changing its order. On a narrow terminal
// the final name is clipped, so use the reload notice to identify the new list.
function alphabeticalSummary(frame, { id }, changes) {
  const { rows, columns } = frame;
  if (
    !["K10-reopen", "K10-fresh", "R14-long"].includes(id) ||
    rowText(rows[3]) !== "  ‹ tools [project]" ||
    (id !== "K10-fresh" && rowText(rows.at(-3)) !== "  Changes applied. Reload now ^R")
  ) {
    return;
  }

  const previous =
    id === "R14-long"
      ? Array.from({ length: 11 }, (_, i) => "lib-" + String(i + 1).padStart(2, "0")).join(", ")
      : "lib";
  const prefix = "  Installed:   ";
  const clip = (value) =>
    stripVTControlCharacters(truncateToWidth(prefix + value, columns - 1, "…"));
  const before = clip(previous + ", app");
  const after = clip("app, " + previous);
  const line = rows.findIndex((row) => rowText(row) === before);
  if (line < 0) {
    return;
  }

  assert.equal(before.length, after.length);
  for (let i = prefix.length; i < after.length; i++) {
    rows[line].cells[i][0] = after[i];
  }

  changes.push({
    decision: "D-PBT-07",
    control: "Alphabetical installed names",
    row: line + 1,
    before,
    after,
    until: "alphabetical reference",
  });
}

// The gap below the note about Partial goes with it. The free row lands above the footer.
function omitNoteGap({ rows }, context, changes) {
  const note = changes.find(({ control }) => control.startsWith("Install shows "));
  if (note && !rowText(rows[note.row - 1])) {
    rows.splice(rows.length - 3, 0, ...rows.splice(note.row - 1, 1));
    const control = "Partial note (gap)";
    changes.push({ ...context, decision, control, entry: "partial install", row: note.row });
  }
}

// PBC-04: the pin does not say what a plugin depends on, so the line comes from the fixture.
function nameDependencies({ columns, rows }, context, changes) {
  const [plugin] = cases.find((c) => c.id === context.id)?.fixture.plugins ?? [];
  if (!plugin?.dependencies || rowText(rows[3]) !== "  ‹ Info") {
    return;
  }

  assert.ok(rowText(rows[rows.length >= 24 ? 5 : 4]).includes(" " + plugin.name + "@"));
  const names = plugin.dependencies.map((name) => name + "@" + plugin.market).sort();
  const lines = wrapTextWithAnsi("Dependencies: " + names.join(", "), columns - 9);
  const start = rows.slice(0, -3).findLastIndex((row) => rowText(row)) + 1;
  for (const [i, line] of lines.entries()) {
    assert.equal(rowText(rows[start + i]), "");
    rows[start + i] = plainRow("    " + line, columns);
  }

  changes.push({
    ...context,
    decision: "PBC-04",
    control: "Dependencies",
    row: start + 1,
    inserted: lines,
    until: "dependencies in the prototype",
  });
}

// PBC-04: the pin names the MCP implementation where Pi names the companion.
function nameCompanion({ columns, rows }, context, changes) {
  const before = "    MCP implementation: builtin";
  const line = rows.findIndex((row) => rowText(row) === before);
  if (line < 0 || rowText(rows[3]) !== "  ‹ Info") {
    return;
  }

  const after = "    Requires mcp";
  rows[line] = plainRow(after, columns);
  changes.push({
    ...context,
    decision: "PBC-04",
    control: "MCP implementation",
    row: line + 1,
    before,
    after,
    until: "companions in the prototype",
  });
}

// The typed `fetch` and `info --fetch` do the same. Pi runs and names the first one.
function nameFetch(frame, context, changes) {
  if (selectedTab(frame) !== "Messages") {
    return;
  }

  const until = "typed command in the prototype";
  for (const [line, row] of frame.rows.entries()) {
    const [lead] = /^ +\/claude:plugin (?=info --fetch )/u.exec(rowText(row)) ?? [];
    if (!lead) {
      continue;
    }

    const removed = row.cells.splice(lead.length, "info --".length);
    row.cells.push(...removed.map(() => structuredClone(blank)));
    const control = "Command of a fetch";
    changes.push({ ...context, decision: "PBC-05", control, row: line + 1, removed, until });

    // The end of a command that no longer needs a second row goes back to the first.
    const text = rowText(row);
    const rest = rowText(frame.rows[line + 1]);
    const indent = " ".repeat(lead.indexOf("/"));
    if (rest === indent + "project" && text.length + " project".length <= frame.columns - 5) {
      const cells = row.cells[lead.length].slice(1);
      const end = [..." project"].map((glyph) => [glyph, ...structuredClone(cells)]);
      row.cells.splice(text.length, end.length, ...end);
      omitRow(frame, rest, { until }, context, changes);
    }
  }
}

/** Before `plugin updates`, Actions of Installed holds only a fetch, so Pi needs a git plugin. */
function offersFetch({ id }) {
  return cases.some(
    (item) =>
      item.id === id &&
      item.fixture.plugins.some(({ sourceType, remote }) => sourceType === "git" || remote),
  );
}

function stageLocal(frame, tab, context, changes) {
  alphabeticalSummary(frame, context, changes);
  // At 60 and 61 columns Filters with a count starts the second row of controls.
  const wrappedFilters = rowText(frame.rows[4]).startsWith("    Filters (");
  const isMarkets = rowText(frame.rows[3]).includes("Add marketplace");
  const markets = { entry: "marketplace actions" };
  const updates = offersFetch(context) ? [] : [{ entry: "plugin updates", label: "Actions ^A" }];
  for (const rule of [
    { ...markets, label: "Bootstrap ^B" },
    ...(isMarkets ? [{ ...markets, label: "Actions ^A" }] : updates),
    { ...markets, label: "Add marketplace ^N" },
  ]) {
    const change = applyControl(
      frame,
      { ...rule, find: "   " + rule.label, line: wrappedFilters ? 4 : 3 },
      context,
    );
    if (change) {
      changes.push(change);
    }
  }

  const texts = frame.rows.map(rowText);
  for (const { entry, line } of unshippedRows(context.unshipped, texts, tab)) {
    omitRow(frame, line, { entry }, context, changes);
  }

  omitNoteGap(frame, context, changes);

  stageCatalog(frame, context, changes);
  stageDetails(frame, context, changes);
  stageNoOffers(frame, context, changes);
  revealCompanion(frame, context, changes);
  nameDependencies(frame, context, changes);
  nameCompanion(frame, context, changes);
  revealDescription(frame, context, changes);
  spaceAboveWarning(frame, context, changes);

  for (const [line, row] of frame.rows.entries()) {
    const [, mark] =
      /^ {2}[❯ ] \[ \] ([○⊖◌] )(?:formatter|lint|app|lib|ghp|pin|one|two|three)/u.exec(
        rowText(row),
      ) ?? [];
    if (mark) {
      const change = applyControl(
        frame,
        { entry: "selection", label: "Selection checkbox", find: "[ ] ", before: mark, line },
        context,
      );
      if (change) {
        changes.push(change);
        expandOffer(frame, line, context, changes);
        shiftDescription(frame, line, context, changes);
      }
    }
  }
}

function stageEmpty(frame, context, changes) {
  const rows = frame.rows;
  if (
    !lacks(context.unshipped, "marketplace actions") ||
    rowText(rows[3]) !== "  ❯ Bootstrap ^B" ||
    rowText(rows.at(-2)) !== "  Enter select"
  ) {
    return;
  }

  const start = rows.length >= 24 ? 5 : 4;
  const lines = rows.slice(start, start + 2).map((row) => rowText(row).trim());
  if (lines.join(" ").trim() !== "No marketplaces. Run Bootstrap, or add one in Marketplaces.") {
    return;
  }

  const style = rows[start].cells[4].slice(1);
  const guidance = [
    "No marketplaces. After closing, run",
    "/claude:plugin marketplace add <source>",
  ];
  const replacement = guidance.map((text) => {
    const cells = Array(frame.columns).fill(blank);
    cells.splice(2, text.length + 2, ...[...("  " + text)].map((c) => [c, ...style]));
    return { wrapped: false, cells };
  });
  const cleared = { wrapped: false, cells: Array(frame.columns).fill(blank) };
  const removed = rows.splice(3, 3, ...replacement, cleared);
  const [hint] = rows.splice(-2, 1, cleared);
  changes.push({
    ...context,
    decision,
    control: "Bootstrap ^B",
    entry: "marketplace actions",
    row: 4,
    removed,
    inserted: replacement,
    hint,
    hintRow: rows.length - 1,
  });
}

function staged(expected, context) {
  const frame = structuredClone(expected);
  const changes = [];
  if (
    cases.some(({ id, restored }) => id === context.id || restored?.id === context.id) &&
    frame.columns >= 60 &&
    frame.rows.length >= 20 &&
    rowText(frame.rows[1]).startsWith("  Plugins ")
  ) {
    nameFetch(frame, context, changes);
    // A strip without its hidden tabs no longer names the selected one.
    const tab = selectedTab(frame);
    hideTabs(frame, context, changes);
    if (context.id !== "E1") {
      stageLocal(frame, tab, context, changes);
    } else {
      stageEmpty(frame, context, changes);
    }

    for (const rule of hints) {
      const find = unshipped[rule.entry].hint;
      const change = applyControl(frame, { ...rule, find, label: find.slice(3) }, context);
      if (change) {
        changes.push(change);
      }
    }
  }

  return { frame, changes };
}

function plainRemoval({ id, unstyled }) {
  return unstyled === true && (id === "M3-plain-cancel" || id === "M3-plain-confirm");
}

// Only the reference stays visually unchanged when the invisible selection
// moves. Its next Enter must still reach the prescribed destination.
function plainColumn(scenario, index, step) {
  if (!plainRemoval(scenario)) {
    return undefined;
  }

  const position = index - (scenario.columns === 60 ? 12 : 6);
  const input = ["\r", "\x1b[C", ...(scenario.id === "M3-plain-cancel" ? ["\x1b[D"] : [])][
    position
  ];
  if (!input || input !== step.text) {
    return undefined;
  }

  return position === 1 ? 12 : 2;
}

function referenceStep(scenario, index, step) {
  return plainColumn(scenario, index, step) !== undefined && step.text !== "\r"
    ? { ...step, unchanged: true }
    : step;
}

// The title and the first line of each question, by the word of its button.
const questions = {
  Uninstall: ["  ‹ Uninstall app?", "    Project / Base · app"],
  Clear: ["  ‹ Clear all messages?", "    Delete all 2 messages of the history."],
};

function markPlainChoice(frame, column, changes) {
  const lines = frame.rows.map(rowText);
  const row = lines.findIndex((line) => /^ {4}Cancel {4}(?:Uninstall|Clear)$/u.test(line));
  const cells = frame.rows[row]?.cells;
  const [title, text] = questions[lines[row]?.slice(14)] ?? [];
  if (
    !cells ||
    lines[3] !== title ||
    lines.slice(4, 6).find(Boolean) !== text ||
    !cells.slice(0, lines[row].length + 1).every((cell) => equal(cell.slice(1), blank.slice(1))) ||
    !equal(cells[column], blank)
  ) {
    return false;
  }

  const marker = ["❯", ...blank.slice(1)];
  changes.push({
    decision: "D-PBT-06",
    control: "Unstyled choice of a question",
    row: row + 1,
    column: column + 1,
    removed: [cells[column]],
    inserted: [marker],
    until: "effective inverse",
  });
  cells[column] = marker;
  return true;
}

function hasCue(frame, context) {
  // These journeys start with both copies installed. No offer can have
  // focus. Each host still shows the empty state and the tab keys.
  if (
    plainRemoval(context) &&
    (context.index === 0 || context.step.restore === 0) &&
    frame.rows.some((row) => rowText(row).startsWith("    No plugins to install.")) &&
    /^ {2}← ?→ tabs · Esc close/u.test(rowText(frame.rows.at(-1)))
  ) {
    return true;
  }

  // A read-only document has a Back heading, and no selectable row.
  if (frame.rows.some((row) => rowText(row) === "  ‹ Info")) {
    return true;
  }

  return frame.rows.some((row) =>
    row.cells.some(
      ([glyph, , flags]) => glyph === "❯" || (glyph.trim() && flags.includes("Inverse")),
    ),
  );
}

function compareCells(expected, actual, context) {
  const rawDifference = difference(expected, actual);
  const column = plainColumn(context, context.index, context.step);
  const candidate =
    rawDifference || column !== undefined
      ? staged(expected, context)
      : { frame: expected, changes: [] };
  const marked =
    column !== undefined && markPlainChoice(candidate.frame, column, candidate.changes);
  const stagedDifference = difference(candidate.frame, actual);
  const monochrome = difference(
    projection(stagedDifference ? expected : candidate.frame),
    projection(actual),
  );
  const needsCue = !context.step.exit && expected.columns >= 60 && expected.rows.length >= 20;
  const cueLost =
    needsCue &&
    ((column !== undefined ? !marked : !hasCue(expected, context)) || !hasCue(actual, context));
  const cueFailure = cueLost ? { kind: "no non-color cue" } : undefined;
  return {
    rawDifference,
    stagedDifference,
    changes: stagedDifference ? [] : candidate.changes,
    projection: { kind: "color-free projection", firstDifference: monochrome, cueLost },
    failure: stagedDifference ?? monochrome ?? cueFailure,
  };
}

function sizeKey({ columns, rows }) {
  return `${columns}x${rows}`;
}

// Pi leaves its editor visible below the four-line resize page. Compare
// chrome with that same terminal's idle frame at the same size, cell by cell.
function normalize(record, host, step) {
  const { raw, snapshot } = record;
  const guard = raw.columns < 60 || raw.rows.length < 20;
  if (!step.exit && !guard) {
    return raw;
  }

  const before = host.get(sizeKey(snapshot));
  assert.ok(before, "missing Pi chrome baseline");
  const rows = raw.rows.map((row, y) => {
    if (!step.exit && guard && y < 4) {
      return row;
    }

    const cells = row.cells.map((cell, x) =>
      equal(cell, before.rows[y].cells[x]) ? ["<Pi>", 1, ""] : cell,
    );
    return { wrapped: row.wrapped, cells };
  });
  return { columns: raw.columns, rows };
}

async function hostFrames(tui, scenario) {
  const frames = new Map();
  const sizes = scenario.events.filter((event) => event.columns);
  for (const size of [...sizes, scenario]) {
    const shot = await tui.snapshot();
    if (sizeKey(shot) !== sizeKey(size)) {
      await send(tui, inputFor(size, false));
    }

    frames.set(sizeKey(size), await replay((await tui.snapshot()).events));
  }

  return frames;
}

function checkMovement(record, previous, step) {
  if (!previous) {
    return undefined;
  }

  const changed = difference(previous.normalized, record.normalized);
  if (step.unchanged || step.restore !== undefined) {
    return changed && { kind: "view changed", changed };
  }

  return changed ? undefined : { kind: "stale frame" };
}

function compareStep(scenario, index, left, right) {
  const step = scenario.events[index];
  const expected = left[index];
  const actual = right[index];
  const previous = step.restore ?? index - 1;
  const pinned = referenceStep(scenario, index, step);
  const failure =
    checkTransition(expected, pinned, index, true, left[index - 1]?.normalized) ??
    checkTransition(actual, step, index, false, right[index - 1]?.normalized) ??
    checkMovement(expected, left[previous], pinned) ??
    checkMovement(actual, right[previous], step);
  if (failure) {
    return { failure };
  }

  const descriptionRow = { C6: 8, "C9-wrap": 9, "C9-join-wrap": 9 }[scenario.id];
  const context = {
    id: scenario.id,
    index,
    step,
    unshipped: scenario.unshipped,
    theme: scenario.theme,
    noColor: !!scenario.noColor,
    unstyled: !!scenario.unstyled,
    columns: scenario.columns,
    size: sizeKey(expected.snapshot),
    description: left[index - 1]?.normalized.rows[descriptionRow],
  };
  return compareCells(expected.normalized, actual.normalized, context);
}

async function save(folder, name, value) {
  await writeFile(path.join(folder, name + ".json"), JSON.stringify(value) + "\n", { mode: 0o600 });
}

async function pairEvidence(folder, index, expected, actual) {
  await Promise.all([
    save(folder, index + "-expected", expected ?? null),
    save(folder, index + "-actual", actual ?? null),
  ]);
}

async function record(side, step, index, reference, host, frame) {
  const result = await capture(side.tui, step, index, reference, frame);
  result.normalized = normalize(result, host, step);
  return result;
}

async function removalStops(folder, scenario, index, pair, host, original, report) {
  let frame = original;
  const stops = [];
  const entry = "removal options";
  report.removal = { index, decision, entry, defaultPrune: true, stagedPrune: false, stops };
  for (const [n, step] of removalPath.entries()) {
    const lines = frame.raw.rows.map(rowText);
    const control = checkRemovalForm(lines, step, scenario.unshipped);
    if (!step.text) {
      report.removal.destination = control;
      return frame;
    }

    const after = index + "-removal-" + n;
    const before = n === 0 ? index + "-expected" : stops.at(-1).after;
    frame = await record(pair.expected, step, index, true, host);
    await save(folder, after, frame);
    stops.push({ control, before, input: frame.input, after });
    assert.equal(checkTransition(frame, step, index, true), undefined);
  }

  assert.fail("missing Uninstall destination");
}

function needsRemovalControls(scenario, index, frames) {
  if (scenario.id === "K10-remove") {
    // Only the prescribed scoped path, including the optional size recovery.
    const form = scenario.events.length - 7;
    if (index !== form) {
      return false;
    }

    const catalog = frames[index - 4].raw.rows.map(rowText);
    const detail = frames[index - 1].raw.rows.map(rowText);
    assert.equal(catalog[3], "  ‹ tools [project]");
    assert.equal(detail[3], "  ‹ app");
    assert.ok(detail.some((line) => /^ +Marketplace: +tools$/u.test(line)));
    assert.ok(detail.some((line) => /^ +Scope: +project$/u.test(line)));
    assert.ok(detail.includes("  ❯ Uninstall"));
    assert.equal(scenario.events[index].text, "\r");
    return true;
  }

  // P7 also opens an install form, so its removal form needs the whole path.
  if (["P2", "P7", "Y4-remove"].includes(scenario.id)) {
    const path = scenario.events.slice(index - 3, index + 1).map(({ name }) => name);
    return equal(path, ["Enter", "End", "Up", "Enter"]);
  }

  return (
    (scenario.id.startsWith("M3") ||
      scenario.id === "M4-delete" ||
      scenario.id === "S24" ||
      scenario.id === "R11-dependent") &&
    scenario.events[index].name === "Enter" &&
    scenario.events[index - 1].name === "Up"
  );
}

function checkPlainDestination(scenario, index, lines) {
  if (!plainRemoval(scenario)) {
    return;
  }

  const remaining = scenario.events.length - index - 1;
  if (scenario.id === "M3-plain-confirm" && remaining === 1) {
    assert.ok(lines.includes("  ✓ Uninstalled app from Project scope."));
  }

  if (scenario.id === "M3-plain-cancel" && remaining === 3) {
    assert.equal(lines[3], "  ‹ Uninstall · app");
  }
}

const back = { name: "Back", text: "\x1b" };
const failureRule = "03-CASES.md#a-failure-on-both-sides";
// The pin keeps the form or the question of an operation that failed. Pi leaves it.
const isForm = ({ rows }) =>
  /^ {2}‹ (?:(?:Install|Fetch(?: plugins)?|Uninstall|Enable|Disable) · .+|Uninstall .+\?)$/u.test(
    rowText(rows[3]),
  );

/** Puts the failure that `from` shows at its place in `frame`, which has free rows there. */
function keepFailure(from, frame, context, changes) {
  const end = from.rows.length - 3;
  const start = from.rows.findLastIndex((row, y) => y < end && rowText(row).startsWith("  ⊘ "));
  assert.ok(start >= end - 2, "the pin shows no failure");
  for (let y = start; y < end; y += 1) {
    assert.equal(rowText(frame.rows[y]), "", "the failure hides a row of the page");
    frame.rows[y] = structuredClone(from.rows[y]);
    changes.push({
      ...context,
      control: "Failure notice",
      row: y + 1,
      text: rowText(from.rows[y]),
    });
  }
}

/** Leaves what Pi leaves after a failure, and puts back the notice that the extra key clears. */
async function leaveFailure(folder, index, expected, host, first, report) {
  const changes = [];
  let shown = first;
  for (let n = 1; isForm(shown.raw); n += 1) {
    shown = await record(expected, back, index, true, host, shown.normalized);
    await save(folder, index + "-left-" + n, shown);
    assert.equal(checkTransition(shown, back, index, true), undefined);
    changes.push({
      index,
      decision: failureRule,
      control: "Extra Escape",
      after: index + "-left-" + n,
    });
  }

  if (changes.length) {
    keepFailure(first.raw, shown.normalized, { index, decision: failureRule }, changes);
  }

  report.left = changes;
  return shown.normalized;
}

/** Takes the pin to the page that Pi shows, and saves each extra step beside the numbered one. */
async function shownFrame(folder, scenario, index, expected, host, first) {
  let shown = first;
  const passed = new Set();
  for (let n = 1; ; n += 1) {
    const next = stepToShown(shown.raw, scenario.events[index], scenario);
    if (!next) {
      return shown.normalized;
    }

    const from = next.row ?? selectedTab(shown.raw);
    assert.ok(!passed.has(from), "the pin does not reach the page that Pi shows");
    passed.add(from);
    shown = await record(expected, next, index, true, host, shown.normalized);
    await save(folder, index + "-shown-" + n, shown);
    assert.equal(checkTransition(shown, next, index, true), undefined);
  }
}

async function live(folder, scenario, pair, report) {
  const { expected, actual } = pair;
  const [leftHost, rightHost] = await Promise.all([
    hostFrames(expected.tui, scenario),
    hostFrames(actual.tui, scenario),
  ]);
  await save(folder, "hosts", {
    expected: { sandbox: expected.sandbox, bridge: expected.tui.bridgePid, frames: [...leftHost] },
    actual: { sandbox: actual.sandbox, bridge: actual.tui.bridgePid, frames: [...rightHost] },
  });

  const left = [];
  const right = [];
  for (const [index, step] of scenario.events.entries()) {
    if (step.name === "Inspect missing source") {
      assert.equal(scenario.id, "R9");
      assert.ok(actual.tui.screenLines().some((line) => line.trim() === "‹ app"));
      const app = path.join(actual.sandbox.home, "marketplaces", "tools", "plugins", "app");
      await rename(app, app + ".removed");
    }

    const restore = step.fails && (await obstruct(actual.sandbox, scenario.fixture.failure));
    const [a, b] = await Promise.all([
      record(
        expected,
        referenceStep(scenario, index, step),
        index,
        true,
        leftHost,
        left.at(-1)?.normalized,
      ),
      record(actual, step, index, false, rightHost, right.at(-1)?.normalized),
    ]).finally(() => restore?.());
    await pairEvidence(folder, index, a, b);
    let shown = a;
    if (needsRemovalControls(scenario, index, left)) {
      assert.equal(checkTransition(a, step, index, true), undefined);
      shown = await removalStops(folder, scenario, index, pair, leftHost, a, report);
    }

    a.normalized = step.fails
      ? await leaveFailure(folder, index, expected, leftHost, shown, report)
      : await shownFrame(folder, scenario, index, expected, leftHost, shown);

    left.push(a);
    right.push(b);
    checkPlainDestination(scenario, index, a.snapshot.lines);

    const result = compareStep(scenario, index, left, right);
    report.transitions.push({ index, step, ...result });
    if (result.failure) {
      // Never send subsequent browser shortcuts into a different destination.
      return { index, step, ...result.failure };
    }
  }

  return checkRun(report, scenario, left, right);
}

function environment(scenario) {
  return {
    node: process.version,
    pi: launchedPiVersion(),
    platform: process.platform,
    terminal: "@xterm/headless",
    pty: "python3",
    TERM: "xterm-256color",
    COLORTERM: "truecolor",
    FORCE_COLOR: scenario.unstyled ? "0" : null,
    NO_COLOR: scenario.noColor ? "1" : null,
    theme: scenario.theme,
    projection: "foreground and background removed, attributes retained",
    cell: ["glyph", "width", "attributes", "fgMode", "fg", "bgMode", "bg"],
  };
}

async function runLive(root, source, scenario) {
  // The entire Source document fits on the taller screens. End must then
  // preserve every cell on both sides, including focus and the scroll bar.
  if (
    ["C8-long", "C8-apostrophe-info", "C8-question-info"].includes(scenario.id) &&
    scenario.columns >= 79
  ) {
    const events = scenario.events.map((step) =>
      step.name === "End" ? { ...step, unchanged: true } : step,
    );
    scenario = { ...scenario, events };
  }

  const folder = path.join(root, cellId(scenario));
  await mkdir(folder);
  const report = {
    pin: source.pin,
    production: source.production,
    scenario,
    environment: environment(scenario),
    transitions: [],
  };
  await save(folder, "run", report);
  try {
    report.failure = await withPair(source, scenario.fixture, scenario, async (pair) => {
      try {
        return await live(folder, scenario, pair, report);
      } catch (failure) {
        await pairEvidence(
          folder,
          "error",
          await pair.expected.tui.snapshot(),
          await pair.actual.tui.snapshot(),
        );
        throw failure;
      }
    });
  } catch (error) {
    report.failure = { kind: "launch or replay", message: error.message };
  }

  await save(folder, "run", report);
  process.stdout.write(
    JSON.stringify({
      folder,
      matched: report.transitions.filter((t) => !t.failure).length,
      failure: report.failure,
    }) + "\n",
  );
  return report;
}

// This expectation is separate from the generator: dropping a row or a
// transition from the inventory cannot shrink the acceptance contract.
const lengths = {
  E1: 6,
  E2: 4,
  E3: 4,
  E4: 5,
  E5: 5,
  C1: 10,
  C2: 8,
  C3: 18,
  C4: 16,
  C5: 6,
  C6: 7,
  "C7-empty": 4,
  "C7-controls": 4,
  "C7-wide": 4,
  "C8-short": 6,
  "C8-long": 10,
  "C8-apostrophe": 6,
  "C8-question": 6,
  "C8-apostrophe-info": 10,
  "C8-question-info": 10,
  "C8-stale": 3,
  "C9-join-start": 9,
  "C9-join-wrap": 9,
  "C9-join-ok": 9,
  "C9-join-stop": 9,
  "C9-start": 9,
  "C9-wrap": 9,
  "C9-feedback": 9,
  C10: 7,
  I1: 12,
  I3: 9,
  I4: 11,
  I5: 9,
  I6: 15,
  "I6-local": 6,
  I10: 6,
  R1: 12,
  R2: 6,
  R3: 6,
  R4: 3,
  "R5-local": 6,
  "R5-base": 3,
  R6: 3,
  R7: 3,
  R8: 3,
  R9: 7,
  R10: 3,
  "R11-agent": 8,
  "R11-dependent": 10,
  "R12-disabled": 8,
  "R13-overflow": 14,
  D6: 6,
  D7: 13,
  D8: 4,
  D9: 9,
  "D9-variables": 7,
  "D9-state": 8,
  "D9-disable": 13,
  D10: 7,
  D11: 7,
  "R14-control": 13,
  "R14-short": 13,
  "R14-long": 17,
  K1: 8,
  K2: 2,
  K3: 8,
  "K4-59x20": 10,
  "K4-60x19": 10,
  "K4-59x19": 10,
  "K4-59x20-Exit": 5,
  "K4-60x19-Interrupt": 5,
  K5: 8,
  K6: 6,
  K7: 3,
  K8: 5,
  K9: 10,
  "K10-install": 13,
  "K10-reopen": 17,
  "K10-fresh": 9,
  "K10-remove": 16,
  "K10-refuse": 8,
  M1: 8,
  M2: 7,
  "M2-space": 5,
  M3: 11,
  "M3-confirm": 10,
  "M3-plain-cancel": 13,
  "M3-plain-confirm": 10,
  "M3-orphan": 12,
  "M3-left": 12,
  "M3-arrows": 15,
  "M3-tab": 13,
  "M3-reverse": 13,
  "M4-cancel": 13,
  "M4-retain": 8,
  "M4-delete": 7,
  "M5-space-true": 4,
  "M5-space-false": 4,
  "M5-space-absent": 4,
  "M5-form-true": 10,
  "M5-form-false": 10,
  "M5-form-absent": 10,
  "M6-base": 12,
  "M6-local": 13,
  N13: 13,
  N19: 4,
  N3: 16,
  N9: 11,
  N14: 8,
  N18: 9,
  P1: 9,
  P2: 23,
  P5: 17,
  P6: 14,
  P7: 35,
  P8: 12,
  "P7-notice": 8,
  P9: 24,
  P15: 15,
  "P15-mixed": 11,
  P18: 16,
  S1: 7,
  S2: 10,
  S3: 11,
  S4: 20,
  S6: 4,
  S9: 9,
  S11: 7,
  S20: 22,
  "S20-long": 11,
  S24: 19,
  T2: 21,
  T6: 16,
  T10: 10,
  T11: 13,
  T12: 10,
  T14: 11,
  T15: 8,
  T16: 11,
  T17: 6,
  F1: 9,
  N12: 4,
  F21: 13,
  F8: 11,
  F9: 8,
  F12: 8,
  F15: 15,
  F19: 15,
  F20: 5,
  N17: 10,
  N20: 13,
  L5: 10,
  L6: 13,
  "Z1-key": 6,
  "Z2-click": 4,
  "Z3-settings": 8,
  "Z4-busy": 6,
  "Z5-journey": 10,
  "G1-empty": 5,
  "G2-list": 20,
  "G3-scope": 23,
  "G4-page": 24,
  "G5-gone": 11,
  "G6-dismiss": 17,
  "G7-many": 107,
  "G8-reopen": 6,
  "G9-cancel": 15,
  "G10-clear": 12,
  "G11-error": 16,
  "G12-fade": 6,
  "G13-market": 15,
  "C11-forged": 9,
  "W1-move": 14,
  "W2-busy": 10,
  "W3-late": 10,
  "W4-closed": 6,
  "W5-toggle": 5,
  "W6-away": 7,
  "W7-unread": 9,
  "W8-gone": 13,
  "W9-reopen": 5,
  "W10-below": 6,
  "J9-broken": 8,
  "X1-fetch": 13,
  "X2-none": 8,
  "X3-scope": 9,
  "X4-keep": 21,
  "X5-fail": 15,
  "X6-market": 17,
  "X7-all": 11,
  "X8-none": 13,
  "X9-cancel": 12,
  "X10-again": 13,
  "X11-closed": 8,
  "X12-lock": 12,
  "X13-mark": 13,
  "X14-info": 8,
  "X15-below": 5,
  "Y1-fetch": 14,
  "Y2-install": 19,
  "Y3-gone": 10,
  "Y4-remove": 22,
  "Y5-canceled": 12,
  "Y6-market": 15,
  "Y7-secret": 7,
  "Y8-dependency": 9,
  "Y9-refused": 12,
};
for (const [target, install, second, pending] of [
  ["user-base", 7, 9, 10],
  ["user-local", 11, 12, 6],
  ["project-base", 7, 12, 9],
  ["project-local", 10, 9, 6],
]) {
  lengths["I2-" + target] = install;
  lengths["I7-" + target] = second;
  lengths["I8-" + target] = pending;
  lengths["I9-" + target] = 8;
}

function cellId(scenario) {
  return [
    scenario.id,
    sizeKey(scenario),
    scenario.theme,
    scenario.noColor ? "no-color" : "color",
  ].join("-");
}

// Independently pin the choices between the preview and the return to the form.
// Each fixed selection has a separate input and a decisive key immediately after it.
const removalKeys = new Map([
  [
    "M3-plain-cancel",
    [
      ["\x1b[C", false],
      ["\x1b[D", false],
    ],
  ],
  ["M3-left", [["\x1b[D", true]]],
  [
    "M3-arrows",
    [
      ["\x1b[C", false],
      ["\x1b[C", true],
      ["\x1b[D", false],
      ["\x1b[D", true],
    ],
  ],
  [
    "M3-tab",
    [
      ["\t", false],
      ["\t", false],
    ],
  ],
  [
    "M3-reverse",
    [
      ["\x1b[Z", false],
      ["\x1b[Z", false],
    ],
  ],
]);

function checkLayeredRoute(id, events, fixture) {
  const [group, path, value] = id.split("-");
  const enabledLayers = { base: true };
  if (value !== "absent") {
    enabledLayers.local = value !== "false";
  }

  assert.deepEqual(fixture.installations, [
    {
      name: "app",
      market: "tools",
      scope: "project",
      local: false,
      layers: ["base", "local"],
      enabledLayers,
      enabled: value !== "false",
    },
  ]);
  const right = "\x1b[C";
  const enter = "\r";
  const end = "\x1b[F";
  const back = "\x1b";
  const toggle = path === "space" ? [" "] : [enter, enter, back, enter, end, enter, back];
  const remove = [
    enter,
    end,
    "\x1b[A",
    enter,
    ...(path === "local" ? [right] : []),
    end,
    enter,
    right,
    enter,
    back,
  ];
  assert.deepEqual(
    events.slice(1).map((step) => step.text),
    [right, ...(group === "M5" ? toggle : remove), back],
    id,
  );
  assert.ok(
    events.at(-1).exit && events.slice(1, -1).every((step) => !step.exit && !step.unchanged),
    id,
  );
}

function checkInspectionRoute(id, events, fixture) {
  assert.deepEqual(fixture.markets, [{ name: "tools", scope: "project", local: false }]);
  const names = id === "R9" ? ["app"] : ["app", "lib"];
  assert.deepEqual(
    fixture.plugins,
    names.map((name) => ({ name, market: "tools", version: "1.0.0" })),
  );
  const back = "\x1b";
  const inputs =
    id === "R9"
      ? ["\r", "\r", "\r", back, back, back]
      : ["\r", back, "\x1b[B", "\r", "\x1b[F", "\r", back, back, back];
  assert.deepEqual(
    events
      .slice(1)
      .map((step) => [step.text, !!step.unchanged, step.name === "Inspect missing source"]),
    inputs.map((text, i) => [text, id === "R9" && i === 2, id === "R9" && i === 1]),
    "inspection keys for " + id,
  );
  assert.ok(events.at(-1).exit);
}

function checkMarketplaceRoute({ id, events, fixture, restored }) {
  const installed =
    {
      "K10-remove": ["app"],
      "K10-refuse-restored": ["app"],
      "K10-reopen": ["lib"],
      "K10-fresh": ["lib", "app"],
    }[id] ?? [];
  assert.deepEqual(
    fixture,
    {
      markets: [
        { name: "tools", scope: "project", local: false },
        { name: "extras", scope: "user", local: false },
      ],
      plugins: [
        { name: "app", market: "tools", version: "1.0.0" },
        { name: "lib", market: "tools", version: "1.0.0" },
        { name: "lint", market: "extras", version: "2.0.0" },
      ],
      installations: installed.map((name) => ({
        name,
        market: "tools",
        scope: "project",
        local: false,
        enabled: true,
      })),
      declarations: [],
    },
    "marketplace fixture for " + id,
  );
  const suffix = {
    "K10-install": "Enter Enter Back Back Back Editor",
    "K10-reopen": "Enter Enter Back Back Back Enter Enter Back Back Editor",
    "K10-remove": "End Up Enter Enter Right Enter Back Back Editor",
    "K10-refuse": "Enter",
    "K10-refuse-restored": "Back Back Back Editor",
  };
  const inputs = {
    Browse: "/claude:plugin browse",
    Right: "\x1b[C",
    Down: "\x1b[B",
    Enter: "\r",
    Up: "\x1b[A",
    End: "\x1b[F",
    Back: "\x1b",
    Editor: "\x1b",
  };
  const order =
    id === "K10-fresh"
      ? "Browse Right Right Down Enter Enter Back Back Editor"
      : "Browse Right Right Down Enter Enter Enter " + suffix[id];
  assert.deepEqual(
    events.map((e) => [e.name, e.open ?? e.text, !!e.exit, !!e.unchanged]),
    order.split(" ").map((name) => [name, inputs[name], name === "Editor", false]),
    "marketplace keys for " + id,
  );
  if (id === "K10-refuse") {
    assert.equal(restored?.id, "K10-refuse-restored");
    assert.equal(restored.events.length, 11, "missing transition after refusal");
    checkMarketplaceRoute(restored);
  } else {
    assert.equal(restored, undefined);
  }
}

function checkPlainRoute(scenario) {
  const { id, events, fixture } = scenario;
  const plain = id === "M3-plain-cancel" || id === "M3-plain-confirm";
  assert.equal(!!scenario.unstyled, plain || id === "L5", "wrong styling capability");
  if (plain) {
    const confirm = id === "M3-plain-confirm";
    assert.deepEqual(fixture, cases.find((item) => item.id === "M3").fixture);
    assert.equal(events[0].open, "/claude:plugin browse");
    assert.ok(events.at(-1).exit && !events.some((event) => event.unchanged));
    assert.deepEqual(
      events.slice(1).map((e) => e.text),
      [
        "\x1b[C",
        "\r",
        "\x1b[F",
        "\x1b[A",
        "\r",
        "\r",
        "\x1b[C",
        ...(confirm ? [] : ["\x1b[D"]),
        "\r",
        ...(confirm ? [] : ["\x1b", "\x1b"]),
        "\x1b",
      ],
      "wrong removal keys",
    );
  }
}

function checkRoute(scenario) {
  const { id, events, fixture } = scenario;
  checkPlainRoute(scenario);
  assert.equal(events.length, lengths[id], "missing transition in " + id);
  assert.ok(events[0].open, "missing browser entry");
  if (id.startsWith("K10-")) {
    checkMarketplaceRoute(scenario);
  }

  if (id === "R9" || id === "K9") {
    checkInspectionRoute(id, events, fixture);
  }

  const choices = removalKeys.get(id);
  if (/^M[56]-/u.test(id)) {
    checkLayeredRoute(id, events, fixture);
  }

  if (id.startsWith("M4-")) {
    const layered = id !== "M4-delete";
    assert.deepEqual(
      events.slice(1).map((step) => [step.text, !!step.unchanged]),
      [
        ...["\x1b[C", "\r", "\x1b[F", "\x1b[A", "\r", ...(layered ? ["\x1b[B"] : []), "\r"].map(
          (text) => [text, false],
        ),
        ...(id === "M4-cancel"
          ? [
              ["\x1b[D", true],
              ["\r", false],
              ["\x1b", false],
              ["\x1b", false],
              ["\x1b", false],
            ]
          : []),
      ],
      "wrong layered removal keys in " + id,
    );
  }

  if (choices) {
    assert.deepEqual(
      events.slice(7).map((step) => [step.text, !!step.unchanged]),
      [...choices, ["\r", false], ["\x1b", false], ["\x1b", false], ["\x1b", false]],
      "wrong removal keys in " + id,
    );
  }
}

// These routes shrink the terminal themselves, at every size.
const shrinks = ({ id }) => id === "L6" || id.startsWith("K4-");

// A resize inside a route stays at 120 by 40 only.
function droppedResizes({ id, columns }) {
  return columns === 120 ? 0 : ({ E5: 1, I1: 1, N14: 2 }[id] ?? 0);
}

function checkMatrix(inventory, matrix) {
  assert.deepEqual(
    inventory.map((c) => c.id).sort(),
    Object.keys(lengths).sort(),
    "missing or duplicate case",
  );
  const required = [];
  for (const scenario of inventory) {
    checkRoute(scenario);
    const { id } = scenario;
    if (!shrinks(scenario)) {
      required.push(id + "-120x40-dark-color");
    }

    for (const size of ["60x20", "61x21", "79x24", "80x24", "100x32"]) {
      for (const theme of ["dark-color", "light-color", "dark-no-color"]) {
        required.push([id, size, theme].join("-"));
      }
    }
  }

  assert.deepEqual(matrix.map(cellId).sort(), required.sort(), "missing or duplicate matrix cell");
  for (const cell of matrix) {
    const scenario = inventory.find((item) => item.id === cell.id);
    const minimum = cell.columns === 60 && !shrinks(cell);
    const resizes = droppedResizes(cell);
    const expected = scenario.events.length + (minimum ? 6 : 0) - resizes;
    assert.equal(cell.events.length, expected, "missing transition in " + cellId(cell));
    const ordered = cell.events.filter((event, index) => !minimum || !index || index > 6);
    const base = scenario.events.filter((event) => !resizes || !event.columns);
    assert.deepEqual(
      ordered.map((event) => (event.restore === 2 ? { ...event, columns: 60, rows: 20 } : event)),
      base,
      "reordered transition in " + cellId(cell),
    );
    if (minimum) {
      assert.deepEqual(
        cell.events.slice(1, 7).map((step) => (step.columns ? sizeKey(step) : step.text)),
        ["59x20", "\x1b[C", "60x20", "60x19", "\r", "60x20"],
      );
    }
  }
}

async function runGroup(queue, run) {
  // Limit the number of simultaneous PTYs and independent Pi homes.
  const jobs = queue.values();
  await Promise.all(
    Array.from({ length: Math.min(queue.length, 4) }, async () => {
      for (const job of jobs) {
        await run(job);
      }
    }),
  );
}

function replaySelector(matrix) {
  const folders = new Map();
  const defaults = new Map(
    cases.map((item) => [item.id, cellId(journeys(item, false).next().value)]),
  );
  function register(cell, group) {
    const key = cellId(cell);
    assert.ok(!folders.has(key) && !defaults.has(key), "duplicate browser folder " + key);
    folders.set(key, group);
  }

  for (const cell of matrix) {
    const group = [cell];
    register(cell, group);
    // The competing install is real only in Pi. Both restored hosts
    // start independently with that installation already present.
    if (cell.restored) {
      const { columns, rows, theme, noColor, restored } = cell;
      const sibling = { ...restored, columns, rows, theme, noColor };
      group.push(sibling);
      register(sibling, [sibling]);
    }
  }

  return (id) => {
    const selected = new Set();
    for (const name of id === undefined ? folders.keys() : id.split(",")) {
      const group = folders.get(defaults.get(name) ?? name);
      assert.ok(group, "unknown case " + name);
      for (const cell of group) {
        selected.add(cell);
      }
    }

    assert.ok(selected.size, "empty browser case selection");
    return [...selected];
  };
}

async function runCases(root, source, id) {
  const matrix = cases.flatMap((scenario) => [...journeys(scenario, true)]);
  checkMatrix(cases, matrix);
  const runs = replaySelector(matrix)(id);
  const names = await unshippedControls();
  const results = runs.map((scenario) => ({
    folder: cellId(scenario),
    planned: scenario.events.length,
    status: "pending",
  }));
  const report = { pin: source.pin, production: source.production, unshipped: names, results };
  await save(root, "matrix", report);
  const run = async (index) => {
    const scenario = runs[index];
    const result = await runLive(root, source, { ...scenario, unshipped: names });
    results[index].status = result.failure ? "failed" : "passed";
    results[index].failure = result.failure;
    results[index].matched = result.transitions.filter((t) => !t.failure).length;
  };

  // Keep running independent pairs even if an earlier pair diverges. Save
  // progress between batches so interrupted sweeps cannot look complete.
  for (let start = 0; start < runs.length; start += 32) {
    const group = runs.slice(start, start + 32);
    await runGroup(
      group.map((_, i) => start + i),
      run,
    );
    await save(root, "matrix", report);
  }

  if (results.some((row) => row.status !== "passed" || row.matched !== row.planned)) {
    process.exitCode = 1;
  }
}

async function referenceJourney(source, scenario) {
  return withPair(source, scenario.fixture, scenario, async ({ expected }) => {
    const host = await hostFrames(expected.tui, scenario);
    const records = [];
    for (const [index, step] of scenario.events.entries()) {
      const frame = await record(expected, step, index, true, host);
      assert.equal(frame.error, undefined, step.name);
      records.push(frame);
    }

    return records;
  });
}

async function controlPair(folder, name, expected, actual) {
  await pairEvidence(folder, name, expected, actual);
  for (const side of ["expected", "actual"]) {
    const stored = JSON.parse(
      await readFile(path.join(folder, name + "-" + side + ".json"), "utf8"),
    );
    assert.ok(
      stored.raw.rows.length && stored.normalized.rows.length && stored.snapshot.events.length,
    );
  }
}

async function mutation(folder, scenario, frames, index, name, alter, kind) {
  const changed = structuredClone(frames[index]);
  await alter(changed);
  const right = frames.with(index, changed);
  await controlPair(folder, name, frames[index], changed);
  const result = compareStep({ ...scenario, unshipped: [] }, index, frames, right);
  await save(folder, name, result);
  assert.equal(result.failure?.kind, kind, name);
  return result.failure;
}

async function focusControl(folder, scenario, frames) {
  const frame = frames[0];
  const row = frame.snapshot.lines.findIndex(
    (line) => line.includes("❯") && line.includes("formatter"),
  );
  assert.ok(row >= 0);
  const column = frame.snapshot.lines[row].indexOf("❯");
  const fail = await mutation(
    folder,
    scenario,
    frames,
    0,
    "inverse-focus",
    async (changed) => {
      const text = `\x1b[${row + 1};${column + 1}H\x1b[0;7m❯\x1b[0m`;
      changed.snapshot.events.push({ kind: "output", text });
      changed.raw = await replay(changed.snapshot.events);
      changed.normalized = changed.raw;
      assert.deepEqual(changed.raw.rows.map(rowText), frame.raw.rows.map(rowText));
    },
    "cell",
  );
  assert.deepEqual([fail.row, fail.column], [row + 1, column + 1]);
  assert.notEqual(fail.expected[2], fail.actual[2]);
}

const everyName = Object.keys(unshipped);

/** Every entry but these, as after the change that ships their controls. */
function without(...shipped) {
  assert.deepEqual(
    shipped.filter((name) => !everyName.includes(name)),
    [],
  );
  return everyName.filter((name) => !shipped.includes(name));
}

async function stagedControls(folder, scenario, frames) {
  const reference = frames[0];
  const context = { id: scenario.id, unshipped: scenario.unshipped };
  const stagedFrame = staged(reference.raw, context);
  const approved = structuredClone(reference);
  approved.raw = stagedFrame.frame;
  approved.normalized = approved.raw;
  const right = frames.with(0, approved);
  await controlPair(folder, "approved", reference, approved);
  const result = compareStep(scenario, 0, frames, right);
  await save(folder, "approved", result);
  assert.equal(result.failure, undefined);
  const label =
    scenario.columns === 60
      ? ({
          I1: "Selection checkbox (clipped label)",
          "C9-start": "Selection checkbox (description)",
        }[scenario.id] ?? "? help")
      : "? help";
  const allowance = result.changes.find(({ control }) => control === label);
  assert.ok(allowance);
  const text = approved.raw.rows.map(rowText).join("\n");
  assert.doesNotMatch(text, /\? help|Bootstrap|Pending|Space select|\[ \]/);
  const content = {
    E1: /1\/5 .*\n.*\n.*No marketplaces.*\n.*marketplace add <source>/,
    "C9-start": /❯ ○ app.*\n {6}│ ❯ Install/u,
    I1: /❯ ○ formatter/,
  };
  assert.match(text, content[scenario.id]);
  const expired = compareStep(
    { ...scenario, unshipped: without(allowance.entry) },
    0,
    frames,
    right,
  );
  assert.equal(expired.failure?.kind, "cell");
  const adjacent = structuredClone(approved);
  adjacent.normalized.rows[allowance.row - 1].cells[allowance.column - 2][0] = "X";
  await controlPair(folder, "adjacent", reference, adjacent);
  const altered = compareStep(scenario, 0, frames, frames.with(0, adjacent));
  await save(folder, "adjacent", altered);
  assert.equal(altered.failure.kind, "cell");
  assert.deepEqual(
    [altered.stagedDifference.row, altered.stagedDifference.column],
    [allowance.row, allowance.column - 1],
  );
}

async function failureControls(folder, source, scenario, frames) {
  const baseline = path.join(folder, "control.json");
  const before = await readFile(baseline, "utf8");
  const mutate = (name, change, kind = "cell") =>
    mutation(folder, scenario, frames, 0, name, change, kind);
  const first = frames[0].raw.rows;
  const focus = first.findIndex((row) => rowText(row).includes("❯"));
  await mutate("changed-control", ({ normalized }) => {
    const label = normalized.rows.at(-2);
    const column = rowText(label).indexOf("Enter details");
    assert.ok(column >= 0);
    label.cells[column][0] = "!";
  });
  const missing = frames.slice(0, -1);
  await controlPair(folder, "missing-transition", frames.at(-1), missing.at(-1));
  const result = checkRun(source, scenario, frames, missing);
  await save(folder, "missing-transition", result);
  assert.equal(result.kind, "frame count");
  await mutate("focus", ({ normalized }) => {
    normalized.rows[focus].cells[2][0] = " ";
  });
  await mutate("foreground", ({ normalized }) => {
    normalized.rows[focus].cells[2][4] ^= 1;
  });
  await mutate("clipping", ({ normalized }) => {
    normalized.rows[focus].cells.at(-1)[0] = "!";
  });
  await mutate(
    "wrapping",
    ({ normalized }) => {
      normalized.rows[focus].wrapped = true;
    },
    "wrapping",
  );
  await mutate("row-order", ({ normalized: { rows } }) => {
    [rows[focus], rows[focus + 1]] = [rows[focus + 1], rows[focus]];
  });
  await mutate(
    "frame-order",
    (frame) => {
      frame.index++;
    },
    "input order",
  );
  await mutate(
    "input",
    (frame) => {
      frame.input.text = "different";
    },
    "input order",
  );
  await mutate(
    "stale",
    (frame) => {
      frame.snapshot.events.splice(frame.start + 1);
    },
    "stale frame",
  );
  await mutate(
    "timeout",
    (frame) => {
      frame.error = "redraw timeout";
    },
    "terminal",
  );
  await mutate(
    "dimensions",
    (frame) => {
      frame.snapshot.columns--;
    },
    "dimensions",
  );
  await mutation(
    folder,
    scenario,
    frames,
    1,
    "resize",
    (frame) => {
      frame.resizeAcknowledged = false;
    },
    "resize acknowledgement",
  );
  const back = scenario.events.findIndex((event) => event.name === "Back");
  await mutation(
    folder,
    scenario,
    frames,
    back,
    "back",
    (frame) => {
      frame.normalized = frames[1].raw;
    },
    "cell",
  );
  assert.equal(checkRun(source, scenario, frames, frames.slice(1)).kind, "frame count");
  assert.equal(checkRun(source, { events: [] }, [], []).kind, "empty run");
  assert.equal(checkRun({ ...source, pin: "" }, scenario, frames, frames).kind, "revision");
  assert.equal(compareStep(scenario, 0, frames, []).failure.kind, "missing side");
  assert.ok((await readFile(baseline, "utf8")) === before, "lost the clean control recording");
}

async function widthControls() {
  for (const columns of [79, 80]) {
    const events = [
      { kind: "resize", columns, rows: 20 },
      { kind: "output", text: "x".repeat(columns - 3) + "界e" },
      { kind: "output", text: "\u0301!" },
    ];
    const frame = await replay(events);
    const last = frame.rows[0].cells.slice(-3);
    assert.deepEqual(
      last.map((cell) => cell.slice(0, 2)),
      [
        ["界", 2],
        ["", 0],
        ["e\u0301", 1],
      ],
    );
    assert.equal(frame.rows[1].wrapped, true);
    for (const offset of [1, 2]) {
      const changed = structuredClone(frame);
      changed.rows[0].cells.at(-offset)[0] = "e";
      assert.equal(difference(frame, changed).column, columns + 1 - offset);
    }
  }
}

async function cleanControl(folder, source, journey) {
  const scenario = { ...journey, unshipped: everyName };
  // Both control recordings use the pinned command. Never use production to
  // construct either a control or an approved difference.
  scenario.events = scenario.events.map((step) =>
    step.open ? { ...step, open: "/browser-prototype" } : step,
  );
  const frames = await referenceJourney(source, scenario);
  await save(folder, "control", {
    scenario,
    environment: environment(scenario),
    pin: source.pin,
    production: source.production,
  });
  assert.equal(checkRun(source, scenario, frames, frames), undefined);
  for (const [index, frame] of frames.entries()) {
    const copy = structuredClone(frame);
    await controlPair(folder, index, frame, copy);
    const result = compareStep(scenario, index, frames, frames.with(index, copy));
    assert.equal(result.failure, undefined, JSON.stringify({ index, result }));
  }

  return { scenario, frames };
}

async function selfTest(folder, source, context) {
  const local = cases.find(({ id }) => id === "I1");
  const empty = cases.find(({ id }) => id === "E1");
  const boundary = [...journeys(empty, true)].find((journey) => journey.columns === 60);
  const recovery = path.join(folder, "recovery");
  await mkdir(recovery);
  const checked = await cleanControl(recovery, source, boundary);
  await stagedControls(recovery, checked.scenario, checked.frames);
  assert.equal(
    checked.frames.filter((frame) =>
      frame.snapshot.lines.some((line) => line.includes("Resize to at least")),
    ).length,
    4,
  );
  const { scenario, frames } = await cleanControl(
    folder,
    source,
    journeys(local, false).next().value,
  );
  await focusControl(folder, scenario, frames);
  await failureControls(folder, source, scenario, frames);
  await stagedControls(folder, scenario, frames);
  const narrow = path.join(folder, "narrow");
  await mkdir(narrow);
  const clipped = await cleanControl(narrow, source, {
    ...local,
    columns: 60,
    rows: 20,
    theme: "dark",
    events: local.events.slice(0, 1),
  });
  await stagedControls(narrow, clipped.scenario, clipped.frames);
  const catalog = path.join(folder, "catalog");
  await mkdir(catalog);
  const marker = cases.find((c) => c.id === "C9-start");
  const quoted = await cleanControl(catalog, source, {
    ...marker,
    columns: 60,
    rows: 20,
    theme: "dark",
    events: marker.events.slice(0, 1),
  });
  await stagedControls(catalog, quoted.scenario, quoted.frames);
  await widthControls();
  context.diagnostic(
    `Matched ${frames.length + checked.frames.length + clipped.frames.length + quoted.frames.length} control frames. Rejected altered cells, sequences and missing evidence. ${folder}`,
  );
}

// Draws `lines` from the second row of an empty terminal.
function draw(columns, rows, lines) {
  return replay([
    { kind: "resize", columns, rows },
    { kind: "output", text: lines.map((line, i) => `\x1b[${i + 2};1H` + line).join("") },
  ]);
}

const [mode, id, extra] = process.argv.slice(2);
assert.ok(
  extra === undefined &&
    ((mode === "--negative" && ["focus", "control", "missing-transition"].includes(id)) ||
      (mode === "--case" && id) ||
      (id === undefined && ["--self-test", "--all"].includes(mode))),
  "Use --self-test, --case ID, --all or --negative focus|control|missing-transition",
);
const folder = await mkdtemp(path.join(tmpdir(), "pi-tui-compare-"));
if (mode === "--negative") {
  process.stdout.write(JSON.stringify({ folder }) + "\n");
  await withReference(async (source) => {
    const local = cases.find((c) => c.id === "I1");
    const { scenario, frames } = await cleanControl(
      folder,
      source,
      journeys(local, false).next().value,
    );
    await failureControls(folder, source, scenario, frames);
    const name = id === "control" ? "changed-control" : id;
    const result = JSON.parse(await readFile(path.join(folder, name + ".json"), "utf8"));
    const failure = result.failure ?? result;
    const expected = id === "missing-transition" ? "frame count" : "cell";
    assert.equal(failure.kind, expected);
    process.stdout.write(JSON.stringify({ id, failure }) + "\n");
    process.exitCode = 1;
  });
} else if (mode === "--self-test") {
  test("an incomplete redraw or a pending installation cannot settle a comparison", async () => {
    let output = "";
    const lines = ["", "  Plugins  Browse", "  Working…", "", "", "  Esc back"];
    const pending = "\x1b[?2026hWorking…";
    const complete = pending + "\x1b[?2026l";
    const terminal = {
      markOutput: () => output.length,
      typeText: () => {
        output = complete;
      },
      waitForScreen: async (ready) => {
        for (const row of [
          "Working…",
          "Installing app…",
          "Still installing app. Wait for it to finish.",
        ]) {
          assert.equal(ready(lines.with(2, "  " + row), complete), false, row);
        }

        const settled = [
          "",
          "  Plugins  Browse",
          "  Working…",
          "  ✓ Installed app.",
          "",
          "",
          "  Esc back",
        ];
        assert.equal(ready(settled, pending), false, "partial redraw");
        assert.ok(ready(settled, complete), "a description may say Working…");
      },
      waitForQuiet: async () => undefined,
    };
    await send(terminal, { kind: "input", text: "\r" });
  });
  for (const { form, columns, tabs, shown } of [
    {
      form: "full",
      columns: 80,
      tabs: "\x1b[7m Browse \x1b[0m Installed  Marketplaces  Pending  Messages (2)  Settings ",
      shown: "Browse  Installed  Marketplaces  Messages (2)  Settings",
    },
    {
      form: "full strip beside the logo",
      columns: 100,
      tabs: "\x1b[7m Browse \x1b[0m Installed  Marketplaces  Pending  Messages  Settings ",
      shown: "Browse  Installed  Marketplaces  Messages  Settings",
    },
    {
      form: "compact",
      columns: 61,
      tabs: " ‹ \x1b[7mInstalled\x1b[0m 2/6 ›  Messages (2)",
      shown: "‹ Installed 2/5 ›  Messages (2)",
    },
  ]) {
    test("hidden tabs leave the " + form + " strip and no other cell (D-PBT-02)", async () => {
      const hasLogo = columns !== 80;
      const lines = [
        "  Plugins " + tabs + (hasLogo ? `\x1b[2;${columns - 8}H` + tabLogo : ""),
        "",
        "    ○ lint (remote)  [project]",
      ];
      const frame = await draw(columns, 24, lines);
      const context = { id: "I1", unshipped: everyName, step: {} };
      const { frame: approved, changes } = staged(frame, context);
      const strip = rowText(approved.rows[1]);
      const text = "  Plugins  " + shown;
      assert.equal(strip, hasLogo ? text.padEnd(columns - 9) + tabLogo : text);
      assert.deepEqual(approved.rows[3], frame.rows[3]);
      assert.ok(changes.length && changes.every((c) => c.removed.length && c.entry));
      assert.equal(compareCells(frame, approved, context).failure, undefined);
      const wrong = structuredClone(approved);
      wrong.rows[1].cells[text.length - 2][0] = "x";
      const { kind, row, column } = compareCells(frame, wrong, context).failure;
      assert.deepEqual([kind, row, column], ["cell", 2, text.length - 1]);
      const later = { ...context, unshipped: without("pending") };
      assert.deepEqual(staged(frame, later).frame, frame);
    });
  }

  test("a selected tab stays in the strip while its page is hidden (D-PBT-02)", async () => {
    const context = { id: "I1", unshipped: everyName, step: {} };
    const full = await draw(80, 24, [
      "  Plugins  Browse  Installed  Marketplaces \x1b[7m Pending \x1b[0m Messages  Settings ",
    ]);
    const { frame } = staged(full, context);
    assert.equal(
      rowText(frame.rows[1]),
      "  Plugins  Browse  Installed  Marketplaces  Pending  Messages  Settings",
    );
    const compact = await draw(60, 20, ["  Plugins  ‹ \x1b[7mPending\x1b[0m 4/6 ›  Messages (2)"]);
    assert.deepEqual(staged(compact, context), { frame: compact, changes: [] });
  });
  test("Settings keeps only the item that Pi has (D-PBT-02)", async () => {
    const context = { id: "I1", unshipped: everyName, step: {} };
    const items = {
      Autoapply: "Effective: Off · default",
      Import: "Add marketplaces and plugins from Claude Code",
      Reset: "Preview a rebuild from the existing configuration",
      "Reload now": "Reload Pi even when no plugin changes are pending",
      Help: "Keys, plugin states and the command reference",
    };
    const page = (marked, tab) =>
      draw(80, 24, [
        "  Plugins  Browse  Installed  Marketplaces  Pending  Messages  Settings ".replace(
          " " + tab + " ",
          "\x1b[7m " + tab + " \x1b[0m",
        ),
        "",
        ...Object.entries(items).flatMap(([name, about]) => [
          (name === marked ? "  ❯ " : "    ") + name,
          "      " + about,
        ]),
      ]);
    const { frame, changes } = staged(await page("Reload now", "Settings"), context);
    const rows = frame.rows.map(rowText).slice(3);
    const kept = ["  ❯ Reload now", "      " + items["Reload now"]];
    assert.deepEqual(rows.filter(Boolean), kept);
    assert.deepEqual(rows.slice(0, 2), kept);
    assert.deepEqual(
      changes.filter(({ row }) => row > 3).map(({ control, entry }) => [control, entry]),
      ["Autoapply", "Import", "Reset", "Help"].flatMap((name) => [
        [name, name.toLowerCase()],
        [items[name], name.toLowerCase()],
      ]),
    );
    const other = staged(await page("Reload now", "Browse"), context).frame.rows.map(rowText);
    assert.ok(other.includes("    Autoapply") && other.includes("    Help"));
  });
  test("the pin goes on from a tab that only it has (D-PBT-02)", async () => {
    const strip = "  Plugins  Browse  Installed  Marketplaces  Pending  Messages  Settings ";
    const select = (tab) => strip.replace(" " + tab + " ", "\x1b[7m " + tab + " \x1b[0m");
    const right = { name: "Right", text: "\x1b[C" };
    const next = async (lines, step = right, names = everyName) =>
      stepToShown(await draw(80, 24, lines), step, { unshipped: names })?.name;
    assert.equal(await next([select("Pending")]), "Right");
    assert.equal(await next([select("Pending")], right, without("pending")), undefined);
    assert.equal(await next([select("Messages")]), undefined);
    assert.equal(await next([select("Marketplaces")]), undefined);
    assert.equal(await next([select("Settings"), "", "  ❯ Autoapply"]), "Down");
    assert.equal(await next([select("Settings"), "", "  ❯ Reload now"]), undefined);
    assert.equal(await next(["  Resize to at least 60 columns × 20 rows."]), undefined);
    const compact = "  Plugins  ‹ \x1b[7mPending\x1b[0m 4/6 ›";
    assert.equal(
      stepToShown(await draw(60, 20, [compact]), right, { unshipped: everyName }),
      right,
    );
    await assert.rejects(next([select("Pending")], { name: "Pointer press", pointer: "press" }));
  });
  test("hiding an action leaves the retention warning on its original row", async () => {
    const warning = "  ⊘ app stays installed: uninstall it from Local too.";
    const frame = await replay([
      { kind: "resize", columns: 60, rows: 20 },
      { kind: "output", text: "\x1b[10;1H    Reinstall\r\n  ❯ Uninstall\x1b[17;1H" + warning },
    ]);
    const original = structuredClone(frame.rows[16]);
    omitRow(frame, "    Reinstall", { entry: "plugin updates" }, {}, []);
    assert.equal(rowText(frame.rows[9]), "  ❯ Uninstall");
    assert.equal(rowText(original), warning);
    assert.deepEqual(frame.rows[16], original);
  });
  test("missing cases, sizes, appearances and transitions fail the sweep", () => {
    const matrix = cases.flatMap((scenario) => [...journeys(scenario, true)]);
    checkMatrix(cases, matrix);
    assert.throws(() => checkMatrix(cases.slice(1), matrix), /duplicate case/);
    for (const select of [(c) => c.theme === "dark", (c) => !c.noColor, (c) => c.columns !== 79]) {
      assert.throws(() => checkMatrix(cases, matrix.filter(select)), /matrix cell/);
    }

    assert.throws(
      () => checkMatrix(cases, matrix.with(0, { ...matrix[0], events: matrix[0].events.slice(1) })),
      /missing transition/,
    );
  });
  test("a repeated arrow preserves every cell until a distinct action", () => {
    const matrix = cases.flatMap((scenario) => [...journeys(scenario, true)]);
    const index = cases.findIndex(({ id }) => id === "M3-arrows");
    const scenario = cases[index];
    const repeat = scenario.events[8];
    const wrong = scenario.events.with(8, { ...repeat, text: "\x1b[D" });
    assert.throws(
      () => checkMatrix(cases.with(index, { ...scenario, events: wrong }), matrix),
      /wrong removal keys/,
    );
    const selected = { normalized: { columns: 1, rows: [{ cells: [["U", 1, "Inverse"]] }] } };
    const plain = { normalized: { columns: 1, rows: [{ cells: [["U", 1, ""]] }] } };
    assert.equal(checkMovement(selected, selected, repeat), undefined);
    assert.equal(checkMovement(plain, selected, repeat).changed.kind, "cell");
    assert.equal(checkMovement(selected, selected, scenario.events[9]).kind, "stale frame");
  });
  test("a pointer target that is missing or stands twice sends no report", async () => {
    const press = { name: "Press", pointer: "press", target: "lint" };
    const frameOf = (text) =>
      replay([
        { kind: "resize", columns: 60, rows: 20 },
        { kind: "output", text },
      ]);
    const sent = [];
    const events = [];
    const terminal = {
      snapshot: async () => ({ columns: 60, rows: 20, events }),
      markOutput: () => 0,
      typeText: (text) => sent.push(text),
      waitForScreen: async () => undefined,
      waitForQuiet: async () => undefined,
    };
    for (const text of ["\x1b[5;5Happ", "\x1b[5;5Hlint\x1b[6;5Hlint"]) {
      const frame = await frameOf(text);
      await assert.rejects(capture(terminal, press, 1, false, frame), /expected lint once/u);
    }

    const bar = { ...press, target: { bar: "thumb" } };
    const plain = await frameOf("\x1b[5;5Hlint");
    await assert.rejects(capture(terminal, bar, 1, false, plain), /scrollbar part thumb/u);
    assert.deepEqual(sent, []);
    events.push({ kind: "resize", columns: 60, rows: 20 });
    await capture(terminal, press, 1, false, plain);
    assert.deepEqual(sent, ["\x1b[<0;5;5M"]);
  });
  test("a report that misses its target in the saved frame fails the comparison", async () => {
    const step = { name: "Press", pointer: "press", target: "lint", unchanged: true };
    const start = [
      { kind: "resize", columns: 60, rows: 20 },
      { kind: "output", text: "\x1b[5;5Hlint" },
    ];
    const frame = await replay(start);
    const recordOf = (text) => ({
      index: 1,
      start: 2,
      input: { kind: "input", text },
      raw: frame,
      snapshot: { columns: 60, rows: 20, events: [...start, { kind: "input", text }] },
    });
    assert.equal(checkTransition(recordOf("\x1b[<0;5;5M"), step, 1, false, frame), undefined);
    for (const text of ["\x1b[<0;6;5M", "\x1b[<0;5;6M", "\x1b[<0;5;5m", "\x1b[<2;5;5M"]) {
      const failure = checkTransition(recordOf(text), step, 1, false, frame);
      assert.equal(failure?.kind, "input order", text);
    }
  });
  test("removal keys require each scoped target and an unchecked result", () => {
    const form = [
      "",
      "",
      "",
      "  ‹ Uninstall · app",
      "    Scope: Project (this repository)",
      "    Configuration: Base",
      "    [ ] Keep data",
      "  ❯ [x] Prune unused dependencies",
      "    Uninstall",
      "",
      "",
    ];
    for (const rows of [form, form.toSpliced(4, 0, "")]) {
      assert.equal(
        checkRemovalForm(rows, removalPath[1], everyName),
        "[x] Prune unused dependencies",
      );
    }

    assert.deepEqual(
      removalPath.map((step) => step.text),
      ["\x1b[B", " ", "\x1b[B", undefined],
    );
    assert.throws(() => checkRemovalForm(form, removalPath[0], everyName), /unexpected target/);
    assert.throws(() => checkRemovalForm(form, removalPath[2], everyName), /unexpected target/);
    assert.throws(
      () => checkRemovalForm(form.with(7, "  ❯ Uninstall"), removalPath[1], everyName),
      /unexpected target/,
    );
    assert.throws(
      () => checkRemovalForm(form.with(4, "    Scope: User"), removalPath[1], everyName),
      /unexpected target/,
    );
    const later = without("removal options");
    assert.throws(() => checkRemovalForm(form, removalPath[1], later), /expired/);
  });
  test("inspection routes keep the file change and second selection before Info", () => {
    const blocked = cases.find((item) => item.id === "R9");
    const delayed = cases.find((item) => item.id === "K9");
    assert.deepEqual(
      blocked.events.map((step) => step.name),
      ["Browse", "Enter", "Inspect missing source", "Ignore Enter", "Back", "Back", "Editor"],
    );
    assert.deepEqual(
      delayed.events.map((step) => step.name),
      ["Browse", "Enter", "Back", "Down", "Enter", "End", "Enter", "Back", "Back", "Editor"],
    );
    for (const route of [blocked, delayed]) {
      checkRoute(route);
      const events = route.events.slice();
      [events[2], events[3]] = [events[3], events[2]];
      assert.throws(() => checkRoute({ ...route, events }), /inspection keys/u);
    }
  });

  test("scoped marketplace routes require every parent and the original scope", () => {
    const scoped = cases.filter(({ id }) => id.startsWith("K10-"));
    assert.deepEqual(
      scoped.map(({ id }) => id),
      ["K10-install", "K10-fresh", "K10-reopen", "K10-remove", "K10-refuse"],
    );
    for (const scenario of scoped) {
      checkRoute(scenario);
      const wrong = structuredClone(scenario);
      wrong.fixture.markets[0].scope = "user";
      assert.throws(() => checkRoute(wrong), /marketplace fixture/u);

      const missing = structuredClone(scenario);
      const route = missing.restored ?? missing;
      route.events.splice(-3, 1);
      assert.throws(() => checkRoute(missing), /missing transition/u);
      route.events.splice(-2, 0, { name: "Enter", text: "\r" });
      assert.throws(() => checkRoute(missing), /marketplace keys/u);
    }
  });

  test("private source and joined description routes keep every input and cell", async () => {
    const short = ["C8-apostrophe", "C8-question"];
    const info = short.map((id) => id + "-info");
    const joined = ["C9-join-start", "C9-join-wrap", "C9-join-ok", "C9-join-stop"];
    const required = [...short, ...info, "C8-stale", ...joined];
    const routes = cases.filter(({ id }) => required.includes(id));
    assert.deepEqual(routes.map(({ id }) => id).sort(), required.sort());
    for (const route of routes) {
      const keys = route.events.slice(1).map((event) => event.text);
      if (short.includes(route.id)) {
        assert.deepEqual(keys, ["\x1b[C", "\x1b[C", "\r", "\x1b", "\x1b"]);
      } else if (info.includes(route.id)) {
        assert.deepEqual(keys, [
          "\x1b[C",
          "\x1b[C",
          "\r",
          "\x1b[B",
          "\r",
          "\x1b[F",
          "\x1b",
          "\x1b",
          "\x1b",
        ]);
        assert.throws(
          () => checkRoute({ ...route, events: route.events.toSpliced(5, 1) }),
          /missing transition/u,
        );
      } else if (route.id === "C8-stale") {
        assert.deepEqual(keys, ["\r", "\r"]);
      } else {
        assert.deepEqual(keys, ["\r", "\r", "\x1b", "\x1b[F", "\r", "\x1b", "\x1b", "\x1b"]);
      }

      checkRoute(route);
    }

    for (const [id, text, mutation] of [
      ["C8-question-info", "m?token=***", "m?token=***?private"],
      ["C9-join-wrap", "│ \u034f❯ Install", "\u034f❯ Install"],
      ["C9-join-stop", "│ \u034f⊘ Install failed", "│ \u034f⊘ Install failed!"],
    ]) {
      const frame = (value) =>
        replay([
          { kind: "resize", columns: 60, rows: 20 },
          { kind: "output", text: "\x1b[4;1H  ‹ Info\x1b[9;3H" + value },
        ]);
      const expected = await frame(text);
      const context = { id, step: {}, unshipped: everyName };
      assert.equal(compareCells(expected, expected, context).failure, undefined);
      assert.equal(compareCells(expected, await frame(mutation), context).failure?.kind, "cell");
    }
  });
  test("scoped results retain the last warning and the path back through tools", async () => {
    const routes = cases.filter(({ id }) => id.startsWith("R14-"));
    assert.deepEqual(
      routes.map(({ id }) => id),
      ["R14-control", "R14-short", "R14-long"],
    );
    for (const route of routes) {
      checkRoute(route);
      const long = route.id === "R14-long";
      const fixture = cases.find(({ id }) => id === (long ? "R13-overflow" : "R11-agent")).fixture;
      assert.deepEqual(route.fixture, fixture);
      assert.deepEqual(
        route.events.slice(1).map((e) => e.text),
        [
          "\x1b[C",
          "\x1b[C",
          "\x1b[B",
          "\r",
          "\r",
          "\r",
          "\r",
          "\r",
          "\x1b",
          "\x1b",
          "\x1b",
          ...(long ? ["\x1b[C", "\r", "\x1b[F", "\x1b"] : []),
          "\x1b",
        ],
      );
    }

    const frame = await replay([
      { kind: "resize", columns: 60, rows: 20 },
      {
        kind: "output",
        text: '\x1b[4;1H  ‹ Message\x1b[16;5Hagent source "helper" at "[redacted path]\x1b[17;3H❯ Dismiss message',
      },
    ]);
    for (const column of [3, 4]) {
      const altered = structuredClone(frame);
      altered.rows[15].cells[column][0] = column === 4 ? " " : "a";
      const { failure } = compareCells(frame, altered, {
        id: "R14-long",
        step: {},
        unshipped: everyName,
      });
      assert.deepEqual([failure.kind, failure.row, failure.column], ["cell", 16, column + 1]);
    }
  });
  test("the page of a later offer keeps every row but the offer", async () => {
    const page = (status, rows) => [
      "  Plugins  Browse",
      "",
      "  ‹ app",
      "  Status:       " + status,
      "  Version:      1.0.0",
      "",
      ...rows,
    ];
    const note = ["  Install shows what Partial will omit.", ""];
    for (const { status, rows, kept, controls: expected } of [
      {
        status: "⊖ partially available",
        rows: [...note, "  Components: Skills", "", "    Install", "  ❯ Info"],
        kept: ["  Components: Skills", "", "  ❯ Info"],
        controls: ["Install", "Install shows what Partial will omit.", "Partial note (gap)"],
      },
      {
        status: "◌ remote",
        rows: ["    Install", "    Fetch", "  ❯ Info"],
        kept: ["    Fetch", "  ❯ Info"],
        controls: ["Install"],
      },
      { status: "○ available", rows: ["    Install", "  ❯ Info"], controls: [] },
    ]) {
      const lines = page(status, rows);
      const frame = await draw(60, 20, lines);
      const { frame: approved, changes } = staged(frame, { id: "D6", unshipped: everyName });
      assert.deepEqual(
        changes.map(({ control }) => control),
        expected,
      );
      const wanted = page(status, kept ?? rows);
      assert.deepEqual(approved.rows.slice(1).map(rowText), [
        ...wanted,
        ...Array(19 - wanted.length).fill(""),
      ]);
    }
  });
  test("every control that Pi lacks has a rule, and every rule has its control", async () => {
    const named = new Set();
    for (const tool of ["tui-compare.mjs", "tui-scenarios.mjs", "tui-reference.mjs"]) {
      const source = await readFile(new URL(tool, import.meta.url), "utf8");
      // The self-tests name entries too, and are no rules.
      const [rules] = source.split("\nconst [mode, id, extra]");
      const names = rules.matchAll(/(?:\bentry: |\blacks\(\s*[\w.]+,\s*)"([^"]+)"/gu);
      for (const [, name] of names) {
        named.add(name);
      }
    }

    // One rule takes out the rows of every entry. The next test draws each of them.
    const ruled = everyName.filter((name) => named.has(name) || unshipped[name].rows?.length);
    assert.deepEqual(ruled, everyName);
    assert.deepEqual(
      [...named].filter((name) => !everyName.includes(name)),
      [],
    );
  });
  test("each row of a control that Pi lacks goes with its entry, and stays without it", async () => {
    const strip = "  Plugins  Browse  Installed  Marketplaces  Pending  Messages  Settings ";
    const samples = [
      "    Selected plugins (2)",
      "      Effective: Off · default",
      "  Status:       ⊖ partially available",
      "  Status:       ◌ remote",
    ];
    const text = (row) => samples.find((line) => row instanceof RegExp && row.test(line)) ?? row;
    for (const [name, { page, on = "Browse", rows = [] }] of Object.entries(unshipped)) {
      for (const row of rows.map(text)) {
        const selected = strip.replace(" " + on + " ", "\x1b[7m " + on + " \x1b[0m");
        const status = page ? [text(page)] : [];
        const kept = ["  ‹ app", ...status, "  ❯ Info"];
        const lines = [selected, "", ...kept.slice(0, -1), row, ...kept.slice(-1)];
        const frame = await draw(80, 24, lines);
        const context = { id: "D6", step: {}, unshipped: everyName };
        const { frame: approved } = staged(frame, context);
        assert.deepEqual(approved.rows.slice(3).map(rowText).filter(Boolean), kept, row);
        assert.equal(compareCells(frame, approved, context).failure, undefined, row);
        assert.equal(rowText(approved.rows[kept.length + 2]), "  ❯ Info", row);
        for (const names of [without(name), []]) {
          const shipped = { ...context, unshipped: names };
          assert.equal(compareCells(frame, approved, shipped).failure?.kind, "cell", row);
          assert.deepEqual(staged(frame, shipped).frame.rows.slice(3), frame.rows.slice(3), row);
        }
      }
    }
  });
  test("the marker of the pin leaves the rows that Pi does not have yet", async () => {
    const enter = { name: "Enter", text: "\r" };
    const next = async (rows, names = everyName) =>
      stepToShown(await draw(60, 20, ["  Plugins  Browse", "", "  ‹ app", ...rows]), enter, {
        unshipped: names,
      })?.name;
    const remote = ["  Status:       ◌ remote", "  ❯ Install", "    Fetch", "    Info"];
    assert.equal(await next(remote), "Down");
    assert.equal(await next(remote, without("remote install")), undefined);
    const partial = ["  Status:       ⊖ partially available", "  ❯ Install", "    Info"];
    assert.equal(await next(partial), "Down");
    assert.equal(await next(partial, without("partial install")), undefined);
    assert.equal(await next(["  Status:       ○ available", "  ❯ Install"]), undefined);
    assert.equal(await next(["  ❯ Update now", "    Uninstall"]), "Down");
    assert.equal(
      await next(["  ❯ Update now", "    Uninstall"], without("plugin updates")),
      undefined,
    );
    assert.equal(await next(["  ❯ Uninstall"]), undefined);
    assert.equal(await next(["  ❯ Bootstrap ^B"]), undefined);
  });
  test("Installed keeps its Actions only with a git plugin", async () => {
    const controls = "    Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A";
    const strip =
      "  Plugins  Browse  \x1b[7mInstalled\x1b[0m  Marketplaces  Pending  Messages  Settings";
    for (const [id, kept] of [
      ["X7-all", true],
      ["D6", false],
    ]) {
      const frame = await draw(80, 24, [strip, "", controls, "", "  ❯ ● app"]);
      const { frame: approved } = staged(frame, { id, unshipped: everyName });
      assert.equal(rowText(approved.rows[3]).endsWith("Actions ^A"), kept, id);
    }
  });
  test("only Messages says fetch where the pin says info --fetch", async () => {
    const command = "/claude:plugin info --fetch ghp@gits --scope project";
    for (const tab of ["Messages", "Browse"]) {
      const strip =
        "  Plugins  Browse  Installed  Marketplaces  Pending  Messages  Settings ".replace(
          " " + tab + " ",
          "\x1b[7m " + tab + " \x1b[0m",
        );
      const page = [strip, "", "  ✓ Fetched ghp.", "      " + command];
      const frame = await draw(80, 24, page);
      const { frame: approved, changes } = staged(frame, { id: "D6", unshipped: everyName });
      const isShort = tab === "Messages";
      const wanted = isShort ? command.replace("info --fetch", "fetch") : command;
      assert.equal(rowText(approved.rows[4]), "      " + wanted);
      const named = changes.filter(({ control }) => control === "Command of a fetch");
      assert.equal(named.length, isShort ? 1 : 0);
    }

    const wrapped = await draw(60, 20, [
      "  Plugins  ‹ \x1b[7mMessages\x1b[0m 5/6 ›",
      "",
      "  ❯ ✓ Fetched ghp.  [project]",
      "      /claude:plugin info --fetch ghp@gits --scope",
      "      project",
    ]);
    const { frame: joined } = staged(wrapped, { id: "D6", unshipped: everyName });
    assert.deepEqual(joined.rows.slice(3, 6).map(rowText), [
      "  ❯ ✓ Fetched ghp.  [project]",
      "      /claude:plugin fetch ghp@gits --scope project",
      "",
    ]);
  });
  test("a companion fills the two rows of a short form that later controls take", async () => {
    for (const [columns, rows, last] of [
      [60, 20, 4],
      [61, 21, 5],
    ]) {
      const form = [
        "  Plugins  Browse",
        "",
        "  ‹ Install · app",
        "    ○ app@tools",
        "    Status: available · Version: 1.0.0",
        "    Skills · supported",
        "    Agents · supported",
        ...(columns === 61 ? ["    {requires pi-subagents} Runtime requirement;"] : []),
        "    ⚠ Plugins can run code on your computer.",
        "",
        "    [ ] Partial (omit unsupported components)",
        "    [ ] Map model (Claude to Pi)",
        "  ❯ Install",
      ];
      const lines = [
        ...form,
        ...Array(rows - 4 - form.length).fill(""),
        "  Info 1\u2013" + last + " of 7",
        "  Enter select",
        "  PgUp/PgDn info · Esc back · ? help",
      ];
      const context = { id: "D9", unshipped: everyName, step: {} };
      const { frame: approved, changes } = staged(await draw(columns, rows, lines), context);
      const texts = approved.rows.map(rowText);
      const sentence = [
        "    {requires pi-subagents} Runtime requirement;",
        "    installation can proceed.",
      ];
      assert.deepEqual(texts.slice(8, columns === 60 ? 11 : 12), [
        ...sentence,
        ...(columns === 60 ? [] : ["    No description provided."]),
        "    ⚠ Plugins can run code on your computer.",
      ]);
      assert.equal(texts.at(-3), columns === 60 ? "  Info 1\u20136 of 7" : "");
      assert.equal(texts.length, rows);
      assert.ok(changes.some((c) => c.control === "Partial and Map model (companion)"));
      const later = staged(await draw(columns, rows, lines), {
        ...context,
        unshipped: without("install options"),
      });
      assert.equal(later.frame.rows.map(rowText)[columns === 60 ? 8 : 9], form.at(-5));
      const other = staged(await draw(columns, rows, lines), { ...context, id: "I1" });
      assert.ok(!other.frame.rows.map(rowText).includes("    installation can proceed."));
    }
  });
  test("the line of dependencies comes from the fixture and hides no other row", async () => {
    const lines = ["  Plugins  Browse", "", "  ‹ Info", "    ○ app@tools [project]", "    Skills"];
    const frame = await draw(60, 20, lines);
    const context = { id: "D10", unshipped: [], step: {} };
    const { frame: approved } = staged(frame, context);
    assert.equal(rowText(approved.rows[6]), "    Dependencies: lib@tools, lint@tools");
    assert.equal(difference(frame, approved).row, 7);
    approved.rows[6] = frame.rows[6];
    assert.equal(difference(frame, approved), undefined);
    const wrong = await draw(60, 20, lines.with(3, "    ○ lib@tools [project]"));
    assert.throws(() => staged(wrong, context), assert.AssertionError);
    assert.equal(staged(frame, { ...context, id: "D9" }).changes.length, 0);
  });
  test("the companion replaces only the row that names the MCP implementation", async () => {
    const lines = [
      "  Plugins  Browse",
      "",
      "  ‹ Info",
      "    ● app@tools [project]",
      "    MCP servers · supported",
      "    MCP implementation: builtin",
      "    Runtime: MCP server: api · not loaded",
    ];
    const context = { id: "D9-state", unshipped: [], step: {} };
    const { frame: approved, changes } = staged(await draw(60, 20, lines), context);
    const pi = lines.with(5, "    Requires mcp".padEnd(60));
    assert.equal(difference(await draw(60, 20, pi), approved), undefined);
    assert.deepEqual(
      changes.map(({ decision, control, row }) => [decision, control, row]),
      [["PBC-04", "MCP implementation", 7]],
    );
    const wrong = await draw(60, 20, pi.with(6, "    Runtime: MCP server: api · failed"));
    assert.equal(difference(wrong, approved).row, 8);
    const form = await draw(60, 20, lines.with(2, "  ‹ Install · app"));
    assert.deepEqual(staged(form, context).changes, []);
  });
  for (const { control, id, line } of [
    { control: "checkbox", id: "I1", line: "    [ ] ○ lint (available)  [project]" },
    { control: "gutter", id: "C1", line: "        ● app (installed)  [project]" },
    {
      control: "gutter for an unavailable plugin",
      id: "P8",
      line: "        ⊘ lib-08 (unavailable)  [project]",
    },
    {
      control: "gutter for an unavailable plugin of a mixed list",
      id: "P15-mixed",
      line: "        ⊘ lib-05 (unavailable)  [project]",
    },
    {
      control: "gutter for a plugin without its files",
      id: "D7",
      line: "        ⊘ lib (unavailable)  [project]",
    },
    {
      control: "checkbox before a partial mark",
      id: "F9",
      line: "    [ ] ⊖ formatter (partially-available)  [project]",
    },
    {
      control: "checkbox before a remote mark",
      id: "F9",
      line: "    [ ] ◌ lib (remote)  [project]",
    },
    {
      control: "gutter for an installed plugin on Browse",
      id: "F20",
      line: "  ❯     ● app (installed)  @tools  [project]",
    },
    {
      control: "gutter for an unavailable plugin on Browse",
      id: "F9",
      line: "        ⊘ lib-02 (unavailable)  @tools  [project]",
    },
  ]) {
    test("a row without its " + control + " keeps each scrollbar cell in its column", async () => {
      const text =
        "\x1b[2;1H  Plugins  Browse\x1b[5;1H" + line + "\x1b[5;57H┃\x1b[18;1H  1\u20131 of 40";
      const frame = await replay([
        { kind: "resize", columns: 60, rows: 20 },
        { kind: "output", text },
      ]);
      const { frame: approved, changes } = staged(frame, { id, unshipped: everyName });
      assert.equal(changes.length, 1);
      const context = { id, step: { exit: true }, unshipped: [] };
      assert.equal(compareCells(frame, approved, context).failure?.kind, "cell");
      assert.equal(rowText(approved.rows[4]), (line.slice(0, 4) + line.slice(8)).padEnd(56) + "┃");
      assert.equal(difference(approved, approved), undefined);
      const wrong = structuredClone(approved);
      wrong.rows[4].cells[56][0] = "│";
      const { row, column } = difference(approved, wrong);
      assert.deepEqual([row, column], [5, 57]);
    });
  }

  test("a description loses the checkbox columns and keeps the text of its own plugin", async () => {
    const lines = [
      "\x1b[2;1H  Plugins  Browse",
      "\x1b[6;1H    [ ] ○ lint (available)  @tools  [project]",
      "\x1b[7;1H    [ ] ○ app (available)  @tools  [project]",
      "\x1b[8;1H          Runs a code review on every file.",
    ];
    const frame = (rows) =>
      replay([
        { kind: "resize", columns: 60, rows: 20 },
        { kind: "output", text: rows.join("") },
      ]);
    const expected = await frame(lines);
    const context = { id: "S1", unshipped: everyName, step: { exit: true } };
    const { frame: approved } = staged(expected, context);
    assert.equal(rowText(approved.rows[6]), "    ○ app (available)  @tools  [project]");
    assert.equal(rowText(approved.rows[7]), "      Runs a code review on every file.");
    assert.equal(compareCells(expected, approved, context).failure, undefined);
    const wrong = structuredClone(approved);
    wrong.rows[7].cells[6][0] = "r";
    const { kind, row, column } = compareCells(expected, wrong, context).failure;
    assert.deepEqual([kind, row, column], ["cell", 8, 7]);
    const other = await frame(lines.with(3, "\x1b[8;1H          Reviews code by hand."));
    assert.throws(() => staged(other, context), /Runs a code review/u);
  });
  test("a description beside a scrollbar keeps each scrollbar cell in its column", async () => {
    const frame = await replay([
      { kind: "resize", columns: 60, rows: 20 },
      {
        kind: "output",
        text:
          "\x1b[2;1H  Plugins  Browse\x1b[7;1H    [ ] ○ app (available)  @tools  [project]" +
          "\x1b[8;1H          Runs a code review on every file.\x1b[8;57H┃",
      },
    ]);
    const context = { id: "S1", unshipped: everyName, step: { exit: true } };
    const { frame: approved } = staged(frame, context);
    const text = "      Runs a code review on every file.";
    assert.equal(rowText(approved.rows[7]), text.padEnd(56) + "┃");
    assert.equal(compareCells(frame, approved, context).failure, undefined);
    const wrong = structuredClone(approved);
    wrong.rows[7].cells[56][0] = "│";
    const { kind, row, column } = compareCells(frame, wrong, context).failure;
    assert.deepEqual([kind, row, column], ["cell", 8, 57]);
  });
  test("a caret one cell away from its place fails the comparison", async () => {
    const frame = (field) =>
      replay([
        { kind: "resize", columns: 60, rows: 20 },
        { kind: "output", text: "\x1b[2;1H  Plugins  Browse\x1b[4;1H  ❯ ⌕ " + field },
      ]);
    const context = { id: "N14", unshipped: everyName, step: {} };
    const expected = await frame("lin\x1b[7mt\x1b[0m");
    assert.equal(compareCells(expected, expected, context).failure, undefined);
    const moved = await frame("lint\x1b[7m \x1b[0m");
    const { kind, row, column } = compareCells(expected, moved, context).failure;
    assert.deepEqual([kind, row, column], ["cell", 4, 10]);
  });
  test("a wrapped Filters control keeps its place without Bootstrap", async () => {
    const lines = [
      "\x1b[2;1H  Plugins  Browse",
      "\x1b[4;1H    Scope ^S: (x) All  ( ) Project  ( ) User",
      "\x1b[5;1H    Filters (2) ^F   Bootstrap ^B",
      "\x1b[6;1H    ⌕ Search plugins…",
    ];
    for (const [columns, rows] of [
      [60, 20],
      [61, 21],
    ]) {
      const frame = await replay([
        { kind: "resize", columns, rows },
        { kind: "output", text: lines.join("") },
      ]);
      const { frame: approved, changes } = staged(frame, { id: "F9", unshipped: everyName });
      assert.deepEqual(
        changes.map(({ control, row }) => [control, row]),
        [["Bootstrap ^B", 5]],
      );
      assert.deepEqual(
        [3, 4, 5].map((index) => rowText(approved.rows[index])),
        [
          "    Scope ^S: (x) All  ( ) Project  ( ) User",
          "    Filters (2) ^F",
          "    ⌕ Search plugins…",
        ],
      );
      const wrong = structuredClone(approved);
      wrong.rows[4].cells[13][0] = "1";
      const { row, column } = difference(approved, wrong);
      assert.deepEqual([row, column], [5, 14]);
    }
  });
  test("the alphabetical summary adjustment preserves every other cell", async () => {
    const frame = await replay([
      { kind: "resize", columns: 60, rows: 20 },
      {
        kind: "output",
        text: "\x1b[4;1H  ‹ tools [project]\x1b[7;1H  Installed:   lib, app",
      },
    ]);
    const adjusted = structuredClone(frame);
    const changes = [];
    alphabeticalSummary(adjusted, { id: "K10-fresh" }, changes);
    assert.equal(changes.length, 1);
    assert.equal(rowText(adjusted.rows[6]), "  Installed:   app, lib");
    const ordered = structuredClone(frame);
    for (const [i, letter] of [..."app, lib"].entries()) {
      ordered.rows[6].cells[15 + i][0] = letter;
    }

    assert.deepEqual(adjusted, ordered);
    for (const id of ["K10-install", "K10-reopen", "R14-long"]) {
      const other = structuredClone(frame);
      alphabeticalSummary(other, { id }, []);
      assert.deepEqual(other, frame);
    }

    const different = structuredClone(frame);
    different.rows[6].cells[15][0] = "x";
    const original = structuredClone(different);
    alphabeticalSummary(different, { id: "K10-fresh" }, []);
    assert.deepEqual(different, original);
  });

  test("only the plain removal prompt can replace the selected space", async () => {
    const routes = cases.filter(({ id }) => id.startsWith("M3-plain-"));
    assert.deepEqual(
      routes.map(({ id }) => id),
      ["M3-plain-cancel", "M3-plain-confirm"],
    );
    for (const route of routes) {
      checkRoute(route);
      assert.equal(environment(route).FORCE_COLOR, "0");
      assert.throws(() => checkRoute({ ...route, unstyled: false }), /capability/u);
      const wrong = route.events.with(7, { name: "Right", text: "\x1b[D" });
      assert.throws(() => checkRoute({ ...route, events: wrong }), /removal keys/u);
    }

    const ask = (title, text, button) =>
      replay([
        { kind: "resize", columns: 60, rows: 20 },
        {
          kind: "output",
          text:
            "\x1b[2;1H  Plugins  Installed\x1b[4;1H" +
            title +
            "\x1b[5;1H" +
            text +
            "\x1b[15;1H    Cancel    " +
            button +
            " ",
        },
      ]);
    const frame = await ask("  ‹ Uninstall app?", "    Project / Base · app", "Uninstall");
    const cancel = structuredClone(frame);
    cancel.rows[14].cells[2][0] = "❯";
    const context = {
      id: routes[0].id,
      unshipped: everyName,
      step: routes[0].events[6],
      index: 6,
      unstyled: true,
    };
    assert.equal(compareCells(frame, cancel, context).failure, undefined);
    assert.ok(compareCells(frame, frame, context).failure);
    const history = "    Delete all 2 messages of the history.";
    const clear = await ask("  ‹ Clear all messages?", history, "Clear");
    const marked = structuredClone(clear);
    marked.rows[14].cells[2][0] = "❯";
    assert.equal(compareCells(clear, marked, context).failure, undefined);
    assert.ok(compareCells(clear, clear, context).failure);
    const mixed = await ask("  ‹ Uninstall app?", "    Project / Base · app", "Clear");
    assert.ok(compareCells(mixed, marked, context).failure);
    for (const override of [{ id: "M3" }, { unstyled: false }, { index: 7 }, { index: 5 }]) {
      assert.ok(compareCells(frame, cancel, { ...context, ...override }).failure);
    }

    const arrow = referenceStep(routes[0], 7, routes[0].events[7]);
    const record = {
      index: 7,
      input: inputFor(arrow, true),
      start: 0,
      raw: frame,
      snapshot: { columns: 60, rows: 20, events: [] },
    };
    assert.equal(checkTransition(record, arrow, 7, true).kind, "input order");
    record.snapshot.events.push(record.input);
    assert.equal(checkTransition(record, arrow, 7, true), undefined);
    assert.equal(checkTransition(record, routes[0].events[7], 7, false).kind, "stale frame");
    const styled = structuredClone(frame);
    styled.rows[14].cells[4][2] = "Inverse";
    assert.ok(compareCells(styled, cancel, context).failure);
    for (const column of [3, 12]) {
      const extra = structuredClone(cancel);
      extra.rows[14].cells[column][0] = "❯";
      assert.equal(compareCells(frame, extra, context).failure?.column, column + 1);
    }
  });
  test("each archived folder replays its own fixture, keys and terminal", () => {
    const primary = cases.flatMap((scenario) => [...journeys(scenario, true)]);
    checkMatrix(cases, primary);
    const select = replaySelector(primary);
    const parent = "K10-refuse-60x20-dark-color";
    const restored = "K10-refuse-restored-60x20-dark-color";
    assert.deepEqual(select(restored).map(cellId), [restored]);
    assert.deepEqual(select(parent + "," + restored).map(cellId), [parent, restored]);
    assert.deepEqual(select("K10-refuse").map(cellId), [
      "K10-refuse-120x40-dark-color",
      "K10-refuse-restored-120x40-dark-color",
    ]);
    assert.deepEqual(select("K4-59x19," + restored).map(cellId), [
      "K4-59x19-60x20-dark-color",
      restored,
    ]);
    for (const name of ["", " ", ",", parent + ",", "K10-refuse-restored", "../" + restored]) {
      assert.throws(() => select(name), /unknown|empty/u);
    }

    assert.throws(() => replaySelector([...primary, primary[0]]), /duplicate/u);
    const expected = [];
    const refusal = cases.find((item) => item.id === "K10-refuse");
    for (const cell of primary) {
      const group = [cell];
      if (cell.id === refusal.id) {
        const { columns, rows, theme, noColor } = cell;
        const sibling = { ...refusal.restored, columns, rows, theme, noColor };
        checkMarketplaceRoute(sibling);
        group.push(sibling);
        assert.deepEqual(select(cellId(sibling)), [sibling]);
      }

      assert.deepEqual(select(cellId(cell)), group);
      expected.push(...group);
    }

    assert.equal(expected.length, primary.length + 16);
    assert.equal(new Set(expected.map(cellId)).size, expected.length);
    assert.deepEqual(select(), expected);
  });

  test("every visual route has a complete replay matrix", () => {
    const groups = Object.entries({ E: 5, C: 10, I: 10, R: 14, K: 10, M: 6 });
    const routes = groups.flatMap(([group, count]) =>
      Array.from({ length: count }, (_, index) => group + String(index + 1)),
    );
    const searches = "S1 S2 S3 S4 S6 S9 S11 S20 S24 N3 N9 N14 N18 P8".split(" ");
    const pointing = "P1 P2 P5 P6 P7 P9 P15 P18".split(" ");
    const facts = "D6 D7 D8 D9 D10 D11".split(" ");
    const editing = "T2 T6 T10 T11 T12 T14 T15 T16 T17".split(" ");
    const filters = "F1 F8 F9 F12 F15 F19 F20 F21 N12 N17 N20".split(" ");
    for (const route of [
      ...routes,
      "N13",
      "N19",
      ...searches,
      ...facts,
      ...editing,
      ...filters,
      ...pointing,
      "Z1",
      "Z2",
      "Z3",
      "Z4",
      "Z5",
      "J9",
      "G1",
      "G2",
      "G3",
      "G4",
      "G5",
      "G6",
      "G7",
      "G8",
      "G9",
      "G10",
      "G11",
      "G12",
      "W1",
      "W2",
      "W3",
      "W4",
      "W5",
      "W6",
      "W7",
      "X1",
      "X2",
      "X3",
      "X4",
      "X5",
      "X6",
      "X7",
      "X8",
      "X9",
      "X10",
      "X11",
      "X12",
      "Y1",
      "Y2",
      "Y3",
      "Y4",
      "Y5",
      "Y6",
      "Y7",
    ]) {
      const examples = cases.filter(({ id }) => id.split("-")[0] === route);
      assert.ok(examples.length, `missing route ${route}`);
      for (const example of examples) {
        const matrix = [...journeys(example, true)];
        for (const size of ["60x20", "61x21", "79x24", "80x24", "100x32"]) {
          for (const theme of ["dark", "light", "mono"]) {
            const matches = matrix.filter(
              (cell) => sizeKey(cell) === size && (cell.noColor ? "mono" : cell.theme) === theme,
            );
            assert.equal(matches.length, 1, `${example.id} ${size} ${theme}`);
            assert.ok(matches[0].events.length, "empty journey");
          }
        }
      }
    }
  });
  test("a failure moves with its rows to the page that Pi shows, and hides none there", async () => {
    const failure = ["  ⊘ Fetch failed for ghp: source", "    missing. See Messages."];
    const form = [
      "  Plugins",
      "",
      "  ‹ Fetch · ghp",
      ...Array(11).fill(""),
      ...failure,
      "",
      "  hints",
    ];
    const page = ["  Plugins", "", "  ‹ ghp", "  ❯ Fetch"];
    const from = await draw(60, 20, form);
    assert.ok(isForm(from));
    const frame = await draw(60, 20, page);
    assert.ok(!isForm(frame));
    const changes = [];
    keepFailure(from, frame, { index: 2 }, changes);
    assert.deepEqual(frame.rows.slice(15, 17), from.rows.slice(15, 17));
    assert.deepEqual(
      changes.map(({ control, row, text }) => [control, row, text]),
      failure.map((text, i) => ["Failure notice", 16 + i, text]),
    );
    const full = await draw(60, 20, [...page, ...Array(11).fill("  row")]);
    assert.throws(() => keepFailure(from, full, {}, []), /hides a row/u);
    assert.throws(() => keepFailure(frame, from, {}, []), /hides a row/u);
    assert.throws(() => keepFailure(full, frame, {}, []), /shows no failure/u);
  });
  test("a wrong reason of a failure changes the comparison", async () => {
    const wanted = cases.find((c) => c.id === "Y1-fetch");
    const { fixture } = wanted;
    const failure = { ...fixture.failure, reason: "network unreachable" };
    const scenario = {
      ...journeys({ ...wanted, fixture: { ...fixture, failure } }, false).next().value,
      events: wanted.events.slice(0, 3),
      unshipped: await unshippedControls(),
    };
    const report = await withReference((source) => runLive(folder, source, scenario));
    assert.equal(report.transitions.length, 3);
    const { index, kind, expected, actual } = report.failure;
    assert.deepEqual([index, kind, expected[0], actual[0]], [2, "cell", "n", "s"]);
  });
  test("focus styling on identical text changes the comparison", async (context) => {
    context.diagnostic(`Control artifacts: ${folder}`);
    await withReference((source) => selfTest(folder, source, context));
  });
} else {
  process.stdout.write(JSON.stringify({ folder }) + "\n");
  await withReference((source) => runCases(folder, source, id));
}
