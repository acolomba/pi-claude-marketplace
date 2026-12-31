/** @fileoverview One form owns the draft and hands changes only to its caller. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import { OptionForm } from "../../../extensions/pi-claude-marketplace/edge/browser/option-form.ts";

import type { OptionField } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts";
import type { TypedOption } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts";

const MODE: OptionField = {
  key: "mode",
  title: "Mode",
  description: "Choose a mode.",
  type: "string",
  multiple: false,
  sensitive: false,
  required: false,
  state: "not-set",
};

function open(
  fields: readonly OptionField[],
  preview: (pair: TypedOption) => string | undefined = () => undefined,
  compact = false,
) {
  const submissions: (readonly TypedOption[])[] = [];
  const terminal = { rows: 24, columns: 80 };
  const form = new OptionForm({
    plugin: "demo",
    marketplace: "catalog",
    scope: "project",
    compact,
    selection: { fields, expectedFingerprint: "identity", preview, unread: [] },
    theme: { fg: (_color, text) => text, bold: (text) => text, inverse: (text) => "|" + text },
    tui: { terminal, requestRender: () => undefined },
    finish(pairs) {
      submissions.push(pairs);
    },
  });
  function render() {
    return form
      .render(terminal.columns)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function press(...keys: string[]) {
    for (const key of keys) {
      form.handleInput(key);
    }
  }

  form.invalidate();
  render();
  return { render, press, submissions, terminal, form };
}

const UP = "\x1b[A";
const DOWN = "\x1b[B";

test("Save requires a deliberate choice even when the first choice is visible", () => {
  // arrange
  const { press, render, submissions } = open([
    { ...MODE, required: true, choices: ["red", "blue"] },
  ]);

  // act
  press("\r");
  const blocked = render();
  press(UP, "\x1b[D", "\x1b[C", "\r");

  // assert
  assert.deepStrictEqual(blocked, [
    "Configure demo@catalog [project]",
    "Mode (mode) · required, unset  ◀ red ▶",
    "❯ Save",
    "mode is required.",
    "↑↓ Move · Enter Save · Esc Cancel",
  ]);
  assert.deepStrictEqual(submissions, [[{ key: "mode", text: "red" }]]);
});

test("the focused selector shows the full choice and saves the one on screen", () => {
  // arrange
  const prefix = "a".repeat(63);
  const { press, render, submissions, terminal } = open([
    { ...MODE, required: true, choices: [prefix + "x", prefix + "y"] },
  ]);
  terminal.columns = 60;
  terminal.rows = 20;

  // act
  const first = render();
  press("\x1b[C");
  const second = render();
  terminal.columns = 80;
  const wide = render();
  press("\r");

  // assert
  assert.deepStrictEqual(first.slice(2, 5), ["◀ 1 of 2 ▶", "a".repeat(56), "aaaaaaax"]);
  assert.deepStrictEqual(second.slice(2, 5), ["◀ 2 of 2 ▶", "a".repeat(56), "aaaaaaay"]);
  assert.deepStrictEqual(wide.slice(1, 3), [
    "❯ Mode (mode) · required, unset  ◀ 2 of 2 ▶",
    prefix + "y",
  ]);
  assert.deepStrictEqual(submissions, [[{ key: "mode", text: prefix + "y" }]]);
});

test("a wrapped choice leaves the focused field and its description visible", () => {
  // arrange
  const { form, press, terminal } = open([
    ...Array<OptionField>(5).fill(MODE),
    { ...MODE, required: true, choices: ["界".repeat(64)] },
  ]);
  terminal.columns = 60;
  terminal.rows = 20;

  // act
  press(DOWN, DOWN, DOWN, DOWN, DOWN);
  const frame = form.render(60);

  // assert
  assert.equal(frame.length, 20);
  assert.ok(frame.every((line) => visibleWidth(line) <= 60));
  assert.deepStrictEqual(frame.slice(9, 14), [
    "  ❯ Mode (mode) · required, unset",
    "    ◀ 1 of 1 ▶",
    "    " + "界".repeat(28),
    "    " + "界".repeat(28),
    "    " + "界".repeat(8),
  ]);
  assert.equal(frame[17], "  Choose a mode.");
});

for (const { current, key, text } of [
  { current: "off", key: "\x1b[C", text: "true" },
  { current: " NO ", key: "\x1b[D", text: "true" },
  { current: "0", key: "\x1b[C", text: "true" },
  { current: "FaLsE", key: "\x1b[D", text: "true" },
  { current: "yes", key: "\x1b[C", text: "false" },
  { current: "On", key: "\x1b[D", text: "false" },
]) {
  test(`one arrow toggles ${current} to ${text}`, () => {
    // arrange
    const { press, submissions } = open([{ ...MODE, type: "boolean", state: "set", current }]);

    // act
    press(key, "\r");

    // assert
    assert.deepStrictEqual(submissions, [[{ key: "mode", text }]]);
  });
}

test("returning to the saved choice preserves its spelling", () => {
  // arrange
  const { press, submissions } = open([{ ...MODE, type: "boolean", state: "set", current: "Off" }]);

  // act
  press("\x1b[D", "\x1b[C", "\r");

  // assert
  assert.deepStrictEqual(submissions, [[]]);
});

test("a saved list of booleans stays intact when the user skips it", () => {
  // arrange
  const { press, render, submissions } = open([
    { ...MODE, type: "boolean", state: "set", multiple: true, current: "off,on" },
  ]);

  // act
  const lines = render();
  press("\r");

  // assert
  assert.equal(lines[1], "❯ Mode (mode) · optional, set  ◀ off,on ▶");
  assert.deepStrictEqual(submissions, [[]]);
});

test("the footer shows how to choose a sole option or false", () => {
  // arrange
  const { press, render, submissions } = open([
    { ...MODE, required: true, choices: ["red"] },
    { ...MODE, key: "flag", type: "boolean", required: true },
  ]);

  // act
  const choice = render();
  press("\x1b[C", "\r");
  const flag = render();
  press("\x1b[C", "\x1b[C", "\r");

  // assert
  assert.equal(choice.at(-1), "↑↓ Move · ←→ Choose · Enter Next · Esc Cancel");
  assert.equal(flag.at(-1), "↑↓ Move · ←→ Choose · Enter Save · Esc Cancel");
  assert.deepStrictEqual(submissions, [
    [
      { key: "mode", text: "red" },
      { key: "flag", text: "false" },
    ],
  ]);
});

test("moves through the fields and submits just the change from the last row", () => {
  // arrange
  const { render, press, submissions } = open([
    { ...MODE, state: "set", current: "quick" },
    { ...MODE, key: "secret", title: "Secret", required: true, sensitive: true, state: "set" },
    {
      ...MODE,
      key: "flag",
      title: "Flag",
      type: "boolean",
      defaultText: "true",
      usableDefault: true,
    },
  ]);

  // act
  press(UP, "er");
  const editing = render();
  press("\r", DOWN, "\r", "\r");

  // assert
  assert.deepStrictEqual(editing, [
    "Configure demo@catalog [project]",
    "❯ Mode (mode) · optional, set  quicker|",
    "Secret (secret) · required, sensitive, set  (unchanged)",
    "Flag (flag) · optional, unset  ◀ true ▶",
    "Save",
    "Choose a mode.",
    "↑↓ Move · Enter Next · Esc Cancel",
  ]);
  assert.deepStrictEqual(submissions, [[{ key: "mode", text: "quicker" }]]);
  assert.deepStrictEqual(render(), []);
});

test("Save stops Down and sends no pairs for untouched choices", () => {
  // arrange
  const { render, press, submissions } = open([
    { ...MODE, choices: ["one", "two"], state: "set", current: "two" },
    { ...MODE, key: "flag", type: "boolean" },
    { ...MODE, key: "text", current: "saved", state: "set" },
  ]);

  // act
  press("a", DOWN, DOWN, DOWN, DOWN, "x");
  const save = render();
  press("\r");

  // assert
  assert.deepStrictEqual(save, [
    "Configure demo@catalog [project]",
    "Mode (mode) · optional, set  ◀ two ▶",
    "Mode (flag) · optional, unset  ◀ false ▶",
    "Mode (text) · optional, set  saved",
    "❯ Save",
    "↑↓ Move · Enter Save · Esc Cancel",
  ]);
  assert.deepStrictEqual(submissions, [[]]);
});

test("keeps a rejected value private and discards the draft on Escape", () => {
  // arrange
  const { render, press, submissions } = open([
    { ...MODE, sensitive: true, state: "not-usable", reason: "Choose a value." },
  ]);

  // act
  const initial = render();
  press("private");
  const typing = render();
  press("\x1b");

  // assert
  assert.deepStrictEqual(initial, [
    "Configure demo@catalog [project]",
    "❯ Mode (mode) · optional, sensitive, set {invalid}  |",
    "Save",
    "Choose a value.",
    "↑↓ Move · Enter Save · Esc Cancel",
  ]);
  assert.equal(typing[1], "❯ Mode (mode) · optional, sensitive, set {invalid}  *******|");
  assert.deepStrictEqual(submissions, [[]]);
});

test("keeps every edit when a paste includes a line end or a control", () => {
  // arrange
  const { render, press, submissions } = open([
    { ...MODE, type: "number", required: true, defaultText: "5" },
  ]);

  // act
  press("\r");
  const missing = render();
  press(UP, "2", "\x1b[200~7\n\x1b[201~", "\r");
  const invalid = render();
  press(UP, "\x1b[200~8\x00\x1b[201~");
  const second = render();
  press("1", "\r");

  // assert
  assert.equal(missing.at(-2), "mode is required.");
  assert.equal(invalid.at(-2), "Use one line without control characters.");
  assert.equal(second.at(-2), "Use one line without control characters.");
  assert.deepStrictEqual(submissions, [[{ key: "mode", text: "21" }]]);
});

test("shows the first refusal and keeps an invalid optional value out of a later save", () => {
  // arrange
  const { press, render, submissions } = open(
    [
      { ...MODE, key: "path", type: "file", multiple: true, current: "a,b,c", state: "set" },
      {
        ...MODE,
        key: "count",
        type: "number",
        state: "not-usable",
        reason: "count takes a number.",
      },
      { ...MODE, key: "flag", type: "boolean", sensitive: true, required: true },
    ],
    (pair) => (pair.text === "bad" ? "flag must be a boolean." : undefined),
  );

  // act
  press(DOWN, DOWN, "bad");
  const problem = render();
  press("\r");
  const failed = render();
  press(UP, "\x15", "yes", "\r");

  // assert
  assert.equal(problem.at(-2), "flag must be a boolean.");
  assert.equal(failed.at(-2), "flag must be a boolean.");
  assert.deepStrictEqual(submissions, [[{ key: "flag", text: "yes" }]]);
});

test("clearing a replacement keeps the secret and cuts belong to just one field", () => {
  // arrange
  const { press, render, submissions } = open([
    { ...MODE, key: "token", sensitive: true, required: true, state: "set" },
    { ...MODE, key: "place", type: "directory" },
  ]);

  // act
  press("private", "\x15", DOWN, "\x19", "/tmp");
  const kept = render();
  press("\r");

  // assert
  assert.equal(kept[1], "Mode (token) · required, sensitive, set  (unchanged)");
  assert.deepStrictEqual(submissions, [[{ key: "place", text: "/tmp" }]]);
});

test("does not accept hidden input or submit after disposal", () => {
  // arrange
  const { terminal, form, press, render, submissions } = open([MODE]);

  // act
  terminal.columns = 59;
  press("hidden", "\r");
  const warning = render();
  terminal.columns = 60;
  press("ignored");
  const visible = render();
  form.dispose();
  press("\r");

  // assert
  assert.deepStrictEqual(warning, ["Resize to at least 60 columns × 20 rows. Escape closes."]);
  assert.deepStrictEqual(visible, [
    "Configure demo@catalog [project]",
    "❯ Mode (mode) · optional, unset",
    "|",
    "Save",
    "Choose a mode.",
    "↑↓ Move · Enter Save · Esc Cancel",
  ]);
  assert.deepStrictEqual(submissions, []);
});

for (const color of ["\x1b[97m", "\x1b[30m", ""]) {
  test(
    "keeps a wide caret and masked text in view with " + (color ? color.slice(2) : "no color"),
    () => {
      // arrange
      const fields = Array.from({ length: 12 }, (_, index): OptionField => ({
        ...MODE,
        title: "東京\u202e".repeat(30),
        key: "key" + String(index),
        description: "safe\u001btext",
        sensitive: index === 11,
      }));
      const theme = {
        fg: (_color: string, text: string) => color + text + "\x1b[0m",
        inverse: (text: string) => "\x1b[7m" + text + "\x1b[27m",
        bold: (text: string) => text,
      };
      const form = new OptionForm({
        plugin: "demo",
        marketplace: "catalog",
        scope: "project",
        theme,
        tui: { terminal: { columns: 60, rows: 20 }, requestRender: () => undefined },
        selection: { fields, preview: () => undefined, expectedFingerprint: "read", unread: [] },
        finish: () => undefined,
      });

      // act
      form.render(60);
      form.handleInput("東京".repeat(60));
      const top = form.render(60);
      for (const _field of fields.slice(1)) {
        form.handleInput(DOWN);
      }

      form.handleInput("abcXYZqrs");
      form.handleInput("\x1b[D");
      const typing = form.render(60);
      form.handleInput(UP);
      const hidden = form.render(60);
      form.handleInput("\x1b");

      // assert
      for (const frame of [top, typing, hidden]) {
        assert.equal(frame.length, 20);
        assert.ok(frame.every((line) => visibleWidth(line) <= 60));
        assert.doesNotMatch(frame.join("\n"), /abcXYZ|XYZqrs|\u202e/u);
        assert.equal(frame.join("\n").includes("safe\x1b"), false);
        assert.ok(frame.map(stripVTControlCharacters).some((line) => line.includes("safe text")));
      }

      assert.ok(top.some((line) => line.includes("東京\x1b[0m\x1b[7m")));
      assert.ok(typing.some((line) => line.includes("********\x1b[7m*")));
      assert.ok(hidden.some((line) => line.includes("*********")));
      assert.deepStrictEqual(form.render(60), []);
    },
  );
}

test("an explicit change can replace a saved value but a default needs no edit", () => {
  // arrange
  const { press, submissions } = open([
    { ...MODE, type: "boolean", state: "set", current: "false" },
    {
      ...MODE,
      key: "color",
      required: true,
      choices: ["red", "blue"],

      usableDefault: true,
      defaultText: "blue",
    },
  ]);

  // act
  press("\x1b[C", "\r", "\r");

  // assert
  assert.deepStrictEqual(submissions, [[{ key: "mode", text: "true" }]]);
});

test("saves another edit while a required option uses its default", () => {
  // arrange
  const { press, submissions } = open([
    { ...MODE, required: true, usableDefault: true, defaultText: "blue" },
    { ...MODE, key: "other", title: "Other" },
  ]);

  // act
  press("\r", "fast", "\r");

  // assert
  assert.deepStrictEqual(submissions, [[{ key: "other", text: "fast" }]]);
});

test("requires a replacement when a choice default is unusable", () => {
  // arrange
  const { press, render, submissions } = open([
    { ...MODE, required: true, choices: ["blue"], defaultText: "blue" },
  ]);

  // act
  press("\r");

  // assert
  assert.deepStrictEqual(submissions, []);
  assert.equal(render().at(-2), "mode is required.");
});

test("Page keys scroll a wrapped value without changing the selected field", () => {
  const longValue = Array.from({ length: 250 }, (_, index) => `word${index}`).join(" ");
  const { press, render, submissions } = open([
    { ...MODE, current: longValue, state: "set" },
    { ...MODE, key: "other", title: "Other" },
  ]);

  const start = render().join(" ");
  press("\x1b[6~");
  const middle = render().join(" ");
  press("\x1b[5~");
  const returned = render().join(" ");
  press(DOWN, "x", "\r");

  assert.match(start, /word0/u);
  assert.doesNotMatch(start, /word249/u);
  assert.notEqual(middle, start);
  assert.match(returned, /word0/u);
  assert.deepStrictEqual(submissions, [[{ key: "other", text: "x" }]]);
});

test("A narrow form wraps a long value and restores focus after paging", () => {
  const longValue = Array.from({ length: 280 }, (_, index) => `part${index}`).join(" ");
  const { press, render, terminal } = open([
    { ...MODE, key: "first", title: "First" },
    { ...MODE, current: longValue, state: "set" },
  ]);
  terminal.columns = 70;
  press(DOWN);
  assert.match(render().join(" "), /part0/u);
  press("\x1b[6~");
  assert.doesNotMatch(render().join(" "), /part0/u);
  press(UP);
  assert.match(render().join(" "), /First/u);
});

test("Paging with Save selected retains validation", () => {
  const { press, render, submissions } = open([{ ...MODE, required: true }]);
  press(DOWN, "\x1b[6~");
  assert.match(render().join(" "), /mode is required/u);
  press("\x1b[5~", "\r");
  assert.deepStrictEqual(submissions, []);
});

test("A long secret stays masked across pages", () => {
  const { press, render } = open([{ ...MODE, sensitive: true }]);
  press("\x1b[200~" + "secret".repeat(400) + "\x1b[201~");
  assert.doesNotMatch(render().join(" "), /secret/u);
  press("\x1b[6~");
  assert.doesNotMatch(render().join(" "), /secret/u);
  assert.match(render().join(" "), /\*\*/u);
});

test("Paging with Save selected leaves an empty optional form ready to save", () => {
  const { press, render, submissions } = open([MODE]);
  press(DOWN, "\x1b[6~");
  assert.match(render().join(" "), /❯ Save/u);
  press("\r");
  assert.deepStrictEqual(submissions, [[]]);
});

test("A standalone form fits 40 by 12 and wraps a description", () => {
  const description = "Enter a value that is used by the plugin during each request.";
  const { press, render, terminal } = open(
    [
      { ...MODE, description },
      { ...MODE, key: "other", title: "Other" },
    ],
    undefined,
    true,
  );
  terminal.columns = 40;
  terminal.rows = 12;
  const first = render();
  assert.match(first.join(" "), /Enter a value that is used by the plugin during each request/u);
  press(DOWN);
  const second = render();
  assert.ok(second.some((line) => line.includes("Other")));
  assert.ok(second.length <= terminal.rows);
});

test("A long description scrolls within a 40 by 12 standalone form", () => {
  const description = Array.from({ length: 100 }, (_, index) => `detail${index}`).join(" ");
  const { press, render, terminal } = open([{ ...MODE, description }], undefined, true);
  terminal.columns = 40;
  terminal.rows = 12;
  const first = render();
  assert.ok(first.length <= terminal.rows);
  assert.match(first.join(" "), /detail0/u);
  for (let index = 0; index < 50; index++) {
    press("\x1b[6~");
  }

  const last = render();
  assert.ok(last.length <= terminal.rows);
  assert.match(last.join(" "), /detail99/u);
  assert.match(last.join(" "), /Save/u);
});

test("A compact form wraps a long choice and shows the resize notice below its minimum", () => {
  const { render, terminal } = open(
    [{ ...MODE, choices: ["a very long choice that wraps across several lines in a narrow form"] }],
    undefined,
    true,
  );
  terminal.columns = 40;
  terminal.rows = 12;
  assert.match(render().join(" "), /Mode \(mode\)/u);
  terminal.columns = 39;
  assert.match(render().join(" "), /Resize to at least 40/u);
});

test("A compact form wraps a long saved value", () => {
  const { render, terminal } = open(
    [{ ...MODE, current: "long value ".repeat(30), state: "set" }],
    undefined,
    true,
  );
  terminal.columns = 40;
  terminal.rows = 12;
  assert.match(render().join(" "), /long value/u);
});
