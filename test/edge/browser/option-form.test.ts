/** @fileoverview One form owns the draft and hands changes only to its caller. */
import assert from "node:assert/strict";
import { test } from "node:test";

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
  hasDefault: false,
  state: "not-set",
};

function open(fields: readonly OptionField[]) {
  const submissions: (readonly TypedOption[])[] = [];
  const terminal = { rows: 24, columns: 80 };
  const form = new OptionForm({
    title: "demo@catalog [project]",
    selection: { fields, expected: "identity", preview: () => undefined, unread: [] },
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

test("moves through the fields and submits just the change from the last row", () => {
  // arrange
  const { render, press, submissions } = open([
    { ...MODE, state: "set", current: "quick" },
    { ...MODE, key: "secret", title: "Secret", required: true, sensitive: true, state: "set" },
    { ...MODE, key: "flag", title: "Flag", type: "boolean", defaultText: "true", hasDefault: true },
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
    "❯ Mode (mode) · optional, sensitive, set {invalid}",
    "Save",
    "Choose a value.",
    "↑↓ Move · Enter Save · Esc Cancel",
  ]);
  assert.equal(typing[1], "❯ Mode (mode) · optional, sensitive, set {invalid}  ********");
  assert.deepStrictEqual(submissions, [[]]);
});
