/** @fileoverview Compare two real Pi terminals, preserving the events and cells of each step. */

import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual as equal } from "node:util";

import xterm from "@xterm/headless";

import { launchedPiVersion } from "../features/lib/pi-rpc.ts";

import { cases, journeys } from "./tui-browser-cases.mjs";
import { withPair, withReference } from "./tui-reference.mjs";

const deadline = 10_000;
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

function inputFor(step, reference) {
  if (step.columns) {
    return { kind: "resize", columns: step.columns, rows: step.rows };
  }

  if (step.open) {
    const command = reference ? "/browser-prototype" : step.open;
    return { kind: "input", text: command + "\r" };
  }

  return { kind: "input", text: step.text };
}

async function send(tui, input) {
  const mark = tui.markOutput();
  if (input.kind === "resize") {
    await tui.resize(input.columns, input.rows);
  } else {
    tui.typeText(input.text);
  }

  // Pi emits a cursor update even when the browser ignores a key.
  await tui.waitForScreen(() => tui.markOutput() > mark, deadline, "post-input redraw");
  await tui.waitForQuiet(200, deadline);
}

async function capture(tui, step, index, reference) {
  const before = await tui.snapshot();
  const input = inputFor(step, reference);
  let error;
  try {
    await send(tui, input);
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

function checkTransition(record, step, index, reference) {
  if (!record) {
    return { kind: "missing side" };
  }

  if (record.error) {
    return { kind: "terminal", message: record.error };
  }

  const input = inputFor(step, reference);
  const { snapshot, raw } = record;
  const delta = snapshot.events.slice(record.start);
  const actions = delta.filter(({ kind }) => kind !== "output");
  if (record.index !== index || !equal(record.input, input) || !equal(actions, [input])) {
    return { kind: "input order", index, expected: input, actual: actions };
  }

  if (!delta.some((event) => event.kind === "output" && event.text)) {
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
const controls = [
  { due: 8, label: "? help", find: " · ? help", line: -1 },
  { due: 2, label: "Pending, Messages, Settings", find: " Pending  Messages  Settings", line: 1 },
  {
    due: 2,
    label: "Pending, Messages (1), Settings",
    find: " Pending  Messages (1)  Settings",
    line: 1,
  },
  { due: 3, label: "Messages (1)", find: "  Messages (1)", line: 1 },
  { due: 2, label: "Compact tab count", find: "/6 ›", replacement: "/3 ›", line: 1 },
  { due: 2, label: "Type to search", find: " · type to search", line: -2 },
  { due: 4, label: "Space select", find: " · Space select", line: -2, before: " · Enter details" },
  { due: 4, label: "Space select", find: " · Space select", line: -2, before: " · Enter open" },
  {
    due: 3,
    label: "Reload now ^R",
    find: "Changes applied. Reload now ^R",
    replacement: "Run /reload after closing.",
    line: -3,
  },
];

const blank = [" ", 1, "", 0, -1, 0, -1];

function matchesTail(rule, tail) {
  if (rule.line === 1) {
    // The prototype leaves the logo anchored to the right of the tab strip.
    return !tail.trim() || /^ +⡇⠶⢿⡾⢷⡿⠉⢸$/u.test(tail);
  }

  return rule.before ? tail.startsWith(rule.before) : !tail.trim();
}

function applyControl(frame, rule, context) {
  const row = frame.rows.at(rule.line);
  const text = rowText(row);
  const start = text.indexOf(rule.find);
  if (start < 0 || context.phase >= rule.due) {
    return undefined;
  }

  const end = start + rule.find.length;
  if (!matchesTail(rule, text.slice(end))) {
    return undefined;
  }

  const original = row.cells.slice(start, end);
  if (original.map(([glyph]) => glyph).join("") !== rule.find) {
    return undefined;
  }

  const replacement = rule.replacement ?? "";
  const insert = [...replacement].map((glyph, i) => [glyph, ...original[i].slice(1)]);
  if (rule.line === 1 && !replacement) {
    insert.push(...original.map(() => blank));
  }

  row.cells.splice(start, original.length, ...insert);
  while (row.cells.length < frame.columns) {
    row.cells.push(blank);
  }

  return {
    ...context,
    decision,
    control: rule.label,
    due: rule.due,
    row: frame.rows.indexOf(row) + 1,
    column: start + 1,
    removed: original,
    inserted: insert,
    shift: insert.length - original.length,
  };
}

const hiddenRows = [
  [4, "    [ ] Partial (omit unsupported components)"],
  [4, "    [ ] Map model (Claude to Pi)"],
  [5, "    Update now"],
  [5, "    Reinstall"],
  [2, "    Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F"],
  [2, "    Scope ^S: (x) All  ( ) Project  ( ) User"],
  [2, "    ⌕ Search plugins…"],
  [2, "    ⌕ Search installed plugins…"],
  [6, "    Bootstrap ^B"],
];

function omitRow(frame, line, due, context, changes) {
  const y = frame.rows.findIndex((row) => rowText(row) === line);
  if (context.phase >= due || y < 3) {
    return;
  }

  // Move surviving actions up, stopping before feedback and the footer.
  const stop = frame.rows.findIndex(
    (row, index) =>
      index > y && (index === frame.rows.length - 3 || rowText(row).startsWith("  ✓ ")),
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
    due,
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
  const expansion = clippedOffers.get(frame.columns);
  if (!expansion || !["E5", "I1"].includes(context.id)) {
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
    due: 4,
    row: line + 1,
    column: start + 1,
    removed,
    inserted,
    shift: inserted.length - removed.length,
  });
}

function spaceAboveWarning(frame, context, changes) {
  // The pinned installInfo adds a gap when its four lines have room to
  // spare. At minimum size only the two hidden toggles free that space.
  if (
    context.id === "I1" &&
    frame.columns === 60 &&
    frame.rows.length === 20 &&
    rowText(frame.rows[8]) === "    ⚠ Plugins can run code on your computer." &&
    changes.some(({ control }) => control === "[ ] Map model (Claude to Pi)") &&
    changes.some(({ control }) => control === "[ ] Partial (omit unsupported components)")
  ) {
    const [gap] = frame.rows.splice(15, 1);
    frame.rows.splice(8, 0, gap);
    changes.push({
      ...context,
      decision,
      control: "Partial and Map model (Info spacing)",
      due: 4,
      row: 9,
      through: 16,
      shiftRows: 1,
    });
  }
}

function stageLocal(frame, context, changes) {
  for (const [label, due] of [
    ["Bootstrap ^B", 6],
    ["Actions ^A", 5],
  ]) {
    const change = applyControl(frame, { label, due, find: "   " + label, line: 3 }, context);
    if (change) {
      changes.push(change);
    }
  }

  for (const [due, line] of hiddenRows) {
    omitRow(frame, line, due, context, changes);
  }

  spaceAboveWarning(frame, context, changes);

  for (const [line, row] of frame.rows.entries()) {
    if (/^ {2}[❯ ] \[ \] ○ (formatter|lint|app)/u.test(rowText(row))) {
      const change = applyControl(
        frame,
        { due: 4, label: "Selection checkbox", find: "[ ] ", before: "○ ", line },
        context,
      );
      if (change) {
        changes.push(change);
        expandOffer(frame, line, context, changes);
      }
    }
  }
}

function stageEmpty(frame, context, changes) {
  const rows = frame.rows;
  if (
    context.phase >= 6 ||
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
    due: 6,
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
    ["E1", "E2", "I1", "E5", "K3"].includes(context.id) &&
    frame.columns >= 60 &&
    frame.rows.length >= 20 &&
    rowText(frame.rows[1]).startsWith("  Plugins ")
  ) {
    if (context.id !== "E1") {
      stageLocal(frame, context, changes);
    } else {
      stageEmpty(frame, context, changes);
    }

    for (const rule of controls) {
      const change = applyControl(frame, rule, context);
      if (change) {
        changes.push(change);
      }
    }
  }

  return { frame, changes };
}

function hasCue(frame) {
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
  const candidate = rawDifference ? staged(expected, context) : { frame: expected, changes: [] };
  const stagedDifference = difference(candidate.frame, actual);
  const monochrome = difference(
    projection(stagedDifference ? expected : candidate.frame),
    projection(actual),
  );
  const needsCue = !context.step.exit && expected.columns >= 60 && expected.rows.length >= 20;
  const cueLost = needsCue && (!hasCue(expected) || !hasCue(actual));
  const cueFailure = cueLost ? { kind: "no non-color cue" } : undefined;
  return {
    rawDifference,
    stagedDifference,
    changes: stagedDifference ? [] : candidate.changes,
    projection: { kind: "color-free projection", firstDifference: monochrome, cueLost },
    failure: stagedDifference ? rawDifference : (monochrome ?? cueFailure),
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
    if (guard && y < 4) {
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
  const failure =
    checkTransition(expected, step, index, true) ??
    checkTransition(actual, step, index, false) ??
    checkMovement(expected, left[previous], step) ??
    checkMovement(actual, right[previous], step);
  if (failure) {
    return { failure };
  }

  const context = {
    id: scenario.id,
    index,
    step,
    phase: scenario.phase,
    theme: scenario.theme,
    noColor: !!scenario.noColor,
    size: sizeKey(expected.snapshot),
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

async function record(side, step, index, reference, host) {
  const result = await capture(side.tui, step, index, reference);
  result.normalized = normalize(result, host, step);
  return result;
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
    const [a, b] = await Promise.all([
      record(expected, step, index, true, leftHost),
      record(actual, step, index, false, rightHost),
    ]);
    await pairEvidence(folder, index, a, b);
    left.push(a);
    right.push(b);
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
    NO_COLOR: scenario.noColor ? "1" : null,
    theme: scenario.theme,
    projection: "foreground and background removed, attributes retained",
    cell: ["glyph", "width", "attributes", "fgMode", "fg", "bgMode", "bg"],
  };
}

async function runLive(root, source, scenario) {
  const { id, theme, noColor } = scenario;
  const folder = path.join(
    root,
    [id, sizeKey(scenario), theme, noColor ? "no-color" : "color"].join("-"),
  );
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
  return !report.failure;
}

async function currentPhase() {
  const state = await readFile(new URL("../.planning/STATE.md", import.meta.url), "utf8");
  const phase = Number(/^current_phase: (\d+)$/m.exec(state)?.[1]);
  // Unknown or later milestones cannot inherit temporary exceptions.
  return phase && /^milestone: plugin-browser-tui$/m.test(state) ? phase : Infinity;
}

async function runCases(root, source, id) {
  for (const required of ["E1", "E2", "I1"]) {
    assert.equal(cases.filter((scenario) => scenario.id === required).length, 1, required);
  }

  const selected = cases.filter((scenario) => id === undefined || scenario.id === id);
  assert.ok(selected.length, "unknown or empty browser case selection");
  const phase = await currentPhase();
  let passed = true;
  for (const scenario of selected) {
    for (const journey of journeys(scenario, id === undefined)) {
      const result = await runLive(root, source, { ...journey, phase });
      passed = passed && result;
    }
  }

  if (!passed) {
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
  const result = compareStep(scenario, index, frames, right);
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

async function stagedControls(folder, scenario, frames) {
  const reference = frames[0];
  const context = { id: scenario.id, phase: scenario.phase };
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
    scenario.id === "I1" && scenario.columns === 60
      ? "Selection checkbox (clipped label)"
      : "? help";
  const allowance = result.changes.find(({ control }) => control === label);
  assert.ok(allowance);
  const text = approved.raw.rows.map(rowText).join("\n");
  assert.doesNotMatch(
    text,
    /\? help|Bootstrap|Pending|Messages|Settings|type to search|Space select|Scope \^S|Filters \^F|⌕ Search|\[ \]/,
  );
  assert.match(
    text,
    scenario.id === "E1"
      ? /1\/3 .*\n.*\n.*No marketplaces.*\n.*marketplace add <source>/
      : /❯ ○ formatter/,
  );
  const expired = compareStep({ ...scenario, phase: allowance.due }, 0, frames, right);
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
  const mutate = (name, change, kind = "cell") =>
    mutation(folder, scenario, frames, 0, name, change, kind);
  const first = frames[0].raw.rows;
  const focus = first.findIndex((row) => rowText(row).includes("❯"));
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
  const scenario = { ...journey, phase: 1 };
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
  await widthControls();
  context.diagnostic(
    `Matched ${frames.length + checked.frames.length + clipped.frames.length} control frames. Rejected altered cells, sequences and missing evidence. ${folder}`,
  );
}

const [mode, id, extra] = process.argv.slice(2);
assert.ok(
  !extra && (mode === "--case" ? id : !id && ["--self-test", "--all"].includes(mode)),
  "Use --self-test, --case ID or --all",
);
const folder = await mkdtemp(path.join(tmpdir(), "pi-tui-compare-"));
if (mode === "--self-test") {
  test("every visual route has a complete replay matrix", () => {
    for (const [group, count] of Object.entries({ E: 5, C: 7, I: 10, R: 10, K: 9, M: 3 })) {
      for (let number = 1; number <= count; number++) {
        const route = group + number;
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
    }
  });
  test("focus styling on identical text changes the comparison", async (context) => {
    context.diagnostic(`Control artifacts: ${folder}`);
    await withReference((source) => selfTest(folder, source, context));
  });
} else {
  process.stdout.write(JSON.stringify({ folder }) + "\n");
  await withReference((source) => runCases(folder, source, id));
}
