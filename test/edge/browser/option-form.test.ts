import assert from "node:assert/strict";
import { test } from "node:test";

import { visibleWidth } from "@earendil-works/pi-tui";
import { mock, verify, when } from "strong-mock";

import { optionForm } from "../../../extensions/pi-claude-marketplace/edge/browser/option-form.ts";

import type { OptionField } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-edit.ts";

const ENTER = "\r";
const ESC = "\x1b";
const UP = "\x1b[A";
const DOWN = "\x1b[B";
const LEFT = "\x1b[D";
const RIGHT = "\x1b[C";
const BACKSPACE = "\x7f";

type Done = Parameters<typeof optionForm>[2];

function token(set: boolean): OptionField {
  return {
    key: "token",
    set,
    option: {
      type: "string",
      title: "Token",
      description: "Access key",
      sensitive: true,
      required: true,
    },
  };
}

test("marks a missing secret, masks a paste and saves only the first line", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([{ key: "token", text: "sëcret" }]);
  }).thenReturn(undefined);
  const form = optionForm("server", [token(false)], done);

  // act
  const empty = form.render(80, 24);
  form.handleInput("\x1b[200~sëcret\r\nsecond line\x1b[201~");
  const editing = form.render(80, 24);
  form.handleInput(DOWN);
  const saving = form.render(80, 24);
  form.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(empty, [
    "Configure server",
    "Plugin options",
    "",
    "❯ (sensitive) Token*",
    "",
    "  Save",
    "",
    "Access key",
    "",
    "↑/↓ to move · enter to continue · esc to cancel",
  ]);
  assert.strictEqual(editing[3], "❯ (sensitive) Token  ******");
  assert.strictEqual(saving[3], "  (sensitive) Token  ******");
  assert.strictEqual(saving[5], "❯ Save");
  assert.doesNotMatch([...editing, ...saving].join("\n"), /sëcret/);
  verify(done);
});

test("distinguishes a plain field that imitates the sensitive label from a masked field", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const form = optionForm(
    "server",
    [
      {
        key: "spoof",
        set: false,
        option: { type: "string", title: "\x1b[31m(sensitive) Token", description: "Name" },
      },
      token(false),
    ],
    done,
  );

  // act
  const screen = form.render(80, 24);

  // assert
  assert.match(screen[3] ?? "", /^❯ \(plain\) \(sensitive\) Token/);
  assert.strictEqual(screen[4], "  (sensitive) Token*");
  verify(done);
});

test("shows the saved value's error and blocks Save until the user corrects it", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([
      { key: "port", text: "8" },
      { key: "tone", text: "cold" },
    ]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "port",
        set: false,
        problem: "Port: It takes a number.\x1b[2J",
        option: { type: "number", title: "Port", description: "Port number", required: true },
      },
      {
        key: "tone",
        set: false,
        problem: "Pick an available tone.",
        option: {
          type: "string",
          title: "Tone",
          description: "Voice",
          options: ["cold", "warm"],
          default: "warm",
        },
      },
    ],
    done,
  );

  // act
  const invalid = form.render(80, 24);
  form.handleInput(DOWN);
  form.handleInput(DOWN);
  form.handleInput(ENTER);
  const blocked = form.render(80, 24);
  form.handleInput(UP);
  form.handleInput(UP);
  form.handleInput("8");
  const corrected = form.render(80, 24);
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  const choice = form.render(80, 24);
  form.handleInput(RIGHT);
  form.handleInput(ENTER);

  // assert
  assert.strictEqual(invalid[8], "✘ Port: It takes a number.");
  assert.strictEqual(blocked[6], "❯ Save · Port: It takes a number.");
  assert.strictEqual(corrected[8], "Port number");
  assert.strictEqual(choice[8], "✘ Pick an available tone.");
  verify(done);
});

for (const type of ["string", "file", "directory"] as const) {
  test(`saves a cleared optional ${type} as empty and leaves an unset field alone`, () => {
    // arrange
    const done = mock<Done>({ exactParams: true, name: "done" });
    when(() => {
      done([{ key: "saved", text: "" }]);
    }).thenReturn(undefined);
    const form = optionForm(
      "server",
      [
        {
          key: "saved",
          set: true,
          current: "x",
          option: { type, title: "Saved", description: "First" },
        },
        { key: "unset", set: false, option: { type, title: "Unset", description: "Second" } },
      ],
      done,
    );

    // act
    form.handleInput(BACKSPACE);
    form.handleInput(ENTER);
    const screen = form.render(80, 24);
    form.handleInput(ENTER);

    // assert
    assert.strictEqual(screen[3], "  Saved");
    verify(done);
  });
}

test("keeps a saved secret when the user erases its replacement", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([]);
  }).thenReturn(undefined);
  const form = optionForm("server", [token(true)], done);

  // act
  form.handleInput("x");
  form.handleInput(BACKSPACE);
  const screen = form.render(80, 24);
  form.handleInput(ENTER);

  // assert
  assert.strictEqual(screen[3], "❯ (sensitive) Token  (unchanged)");
  verify(done);
});

test("blocks Save on the first missing field even with a text default", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const form = optionForm(
    "server",
    [
      {
        key: "name",
        set: false,
        option: {
          type: "string",
          title: "Name",
          description: "Your name",
          default: "Bob",
          required: true,
        },
      },
      token(false),
    ],
    done,
  );

  // act
  form.handleInput("  ");
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  form.handleInput(DOWN);
  form.handleInput("x");
  form.handleInput(ENTER);
  const screen = form.render(80, 24);

  // assert
  assert.match(screen[3] ?? "", /^ {2}Name\*$/);
  assert.strictEqual(screen[6], "❯ Save · Name is required");
  verify(done);
});

test("Enter keeps focus on the last option until Save shows the error without echoing a pasted secret", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const form = optionForm(
    "server",
    [
      token(false),
      {
        key: "region",
        set: false,
        option: { type: "string", title: "Region", description: "Server region" },
      },
    ],
    done,
  );

  // act
  form.handleInput("\x1b[200~private\0token\nsecond line\x1b[201~");
  const rejected = form.render(80, 24);
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  const last = form.render(80, 24);
  form.handleInput(DOWN);
  const blocked = form.render(80, 24);

  // assert
  assert.strictEqual(rejected[8], "✘ Token must not hold a null character.");
  assert.match(last[4] ?? "", /^❯ Region/);
  assert.strictEqual(last[6], "  Save");
  assert.strictEqual(last[8], "Server region");
  assert.strictEqual(blocked[6], "❯ Save · Token must not hold a null character.");
  assert.doesNotMatch([...rejected, ...last, ...blocked].join("\n"), /private|second line/);
  verify(done);
});

test("checks a secret number as it changes without echoing a rejected value", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([{ key: "pin", text: "8" }]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "pin",
        set: false,
        option: {
          type: "number",
          title: "Pin",
          description: "Your pin",
          min: 2,
          max: 9,
          sensitive: true,
        },
      },
    ],
    done,
  );

  // act
  form.handleInput("81");
  const rejected = form.render(80, 24);
  form.handleInput(DOWN);
  const blocked = form.render(80, 24);
  form.handleInput(ENTER);
  form.handleInput(UP);
  form.handleInput(BACKSPACE);
  const corrected = form.render(80, 24);
  form.handleInput(ENTER);

  // assert
  assert.strictEqual(rejected[7], "✘ It takes a number between 2 and 9.");
  assert.strictEqual(blocked[5], "❯ Save · It takes a number between 2 and 9.");
  assert.doesNotMatch([...rejected, ...blocked].join("\n"), /81/);
  assert.strictEqual(corrected[7], "Your pin");
  verify(done);
});

test("cycles booleans and fixed choices, ignores letters, and saves the displayed defaults", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([
      { key: "tone", text: "warm" },
      { key: "debug", text: "false" },
      { key: "quiet", text: "true" },
      { key: "pick", text: "a" },
    ]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "tone",
        set: true,
        current: "cold",
        option: {
          type: "string",
          title: "Tone",
          description: "Voice",
          options: ["cold", "warm"],
          default: "warm",
        },
      },
      {
        key: "debug",
        set: false,
        option: { type: "boolean", title: "Debug", description: "Log events" },
      },
      {
        key: "quiet",
        set: false,
        option: { type: "boolean", title: "Quiet", description: "Hide events", default: true },
      },
      {
        key: "pick",
        set: false,
        option: {
          type: "string",
          title: "Pick",
          description: "Pick one",
          options: ["a", "b"],
          required: true,
        },
      },
    ],
    done,
  );

  // act
  const saved = form.render(80, 24);
  form.handleInput(LEFT);
  form.handleInput("other");
  const selected = form.render(80, 24);
  form.handleInput(ENTER);
  form.handleInput(RIGHT);
  const enabled = form.render(80, 24);
  form.handleInput(RIGHT);
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  form.handleInput(ENTER);

  // assert
  assert.strictEqual(saved[3], "❯ Tone   ◀ cold ▶");
  assert.strictEqual(selected[3], "❯ Tone   ◀ warm ▶");
  assert.ok(selected.includes("↑/↓ to move · ←/→ to change · enter to continue · esc to cancel"));
  assert.strictEqual(enabled[4], "❯ Debug  ◀ true ▶");
  verify(done);
});

test("shows the selected choices and preserves saved spellings during an unrelated edit", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([{ key: "name", text: "sky" }]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "debug",
        set: true,
        current: "yes",
        option: { type: "boolean", title: "Debug", description: "Log events" },
      },
      {
        key: "quiet",
        set: true,
        current: "1",
        option: { type: "boolean", title: "Quiet", description: "Hide events" },
      },
      {
        key: "tone",
        set: true,
        current: " warm ",
        option: {
          type: "string",
          title: "Tone",
          description: "Voice",
          options: ["cold", "warm"],
          default: "cold",
        },
      },
      {
        key: "name",
        set: false,
        option: { type: "string", title: "Name", description: "Your name" },
      },
    ],
    done,
  );

  // act
  const screen = form.render(80, 24);
  form.handleInput(RIGHT);
  form.handleInput(LEFT);
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  form.handleInput("sky");
  form.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(screen.slice(3, 6), [
    "❯ Debug  ◀ true ▶",
    "  Quiet  true",
    "  Tone   warm",
  ]);
  verify(done);
});

test("keeps saved number and boolean lists intact when another option changes", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([{ key: "name", text: "sky" }]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "ports",
        set: true,
        current: "1,2",
        option: { type: "number", title: "Ports", description: "Port list", multiple: true },
      },
      {
        key: "flags",
        set: true,
        current: "true,false",
        option: { type: "boolean", title: "Flags", description: "Flag list", multiple: true },
      },
      {
        key: "name",
        set: false,
        option: { type: "string", title: "Name", description: "Your name" },
      },
    ],
    done,
  );

  // act
  const screen = form.render(80, 24);
  form.handleInput(ENTER);
  form.handleInput(ENTER);
  form.handleInput("sky");
  form.handleInput(ENTER);

  // assert
  assert.strictEqual(screen[9], "Port list");
  assert.strictEqual(screen[4], "  Flags  true,false");
  verify(done);
});

test("edits a saved path at the cursor and leaves an untouched list and a cleared number alone", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([{ key: "dir", text: "a🐝c" }]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "dir",
        set: true,
        current: "ac",
        option: { type: "directory", title: "Folder", description: "Work folder" },
      },
      {
        key: "tags",
        set: true,
        current: "a,b",
        option: { type: "string", title: "Tags", description: "Labels", multiple: true },
      },
      {
        key: "port",
        set: true,
        current: "8",
        option: { type: "number", title: "Port", description: "Port number" },
      },
    ],
    done,
  );

  // act
  form.handleInput(LEFT);
  form.handleInput("🐝");
  const editing = form.render(60, 24);
  form.handleInput(ENTER);
  const tags = form.render(60, 24);
  form.handleInput(ENTER);
  form.handleInput(BACKSPACE);
  form.handleInput(ENTER);

  // assert
  assert.match(editing[3] ?? "", /^❯ Folder\s+a🐝/);
  assert.strictEqual(editing[4], "  Tags    a,b");
  assert.strictEqual(tags[3], "  Folder  a🐝c");
  assert.strictEqual(tags[9], "Labels");
  verify(done);
});

test("keeps a hidden value until the user picks a replacement after the plugin drops its sensitive label", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done([{ key: "tone", text: "warm" }]);
  }).thenReturn(undefined);
  const form = optionForm(
    "server",
    [
      {
        key: "debug",
        set: true,
        option: {
          type: "boolean",
          title: "Debug",
          description: "Log events",
          required: true,
          default: true,
        },
      },
      {
        key: "tone",
        set: true,
        option: {
          type: "string",
          title: "Tone",
          description: "Voice",
          options: ["cold", "warm"],
          default: "cold",
        },
      },
    ],
    done,
  );

  // act
  form.handleInput("x");
  const hidden = form.render(80, 24);
  form.handleInput(ENTER);
  form.handleInput(LEFT);
  const changed = form.render(80, 24);
  form.handleInput(ENTER);

  // assert
  assert.deepStrictEqual(hidden.slice(3, 5), ["❯ Debug  (unchanged)", "  Tone   (unchanged)"]);
  assert.strictEqual(changed[4], "❯ Tone   ◀ warm ▶");
  verify(done);
});

test("Escape drops all edits, even on Save", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  when(() => {
    done(undefined);
  }).thenReturn(undefined);
  const form = optionForm("server", [token(true)], done);

  // act
  form.handleInput("replacement");
  form.handleInput(DOWN);
  const screen = form.render(80, 24);
  form.handleInput(ESC);

  // assert
  assert.strictEqual(screen[5], "❯ Save");
  verify(done);
});

test("keeps terminal controls from plugin metadata, saved text and pasted input off screen", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const form = optionForm(
    "safe\x1b[2J",
    [
      {
        key: "name",
        set: true,
        current: "one\x1b[2J",
        option: { type: "string", title: "\n", description: "A\r\nname" },
      },
    ],
    done,
  );

  // act
  form.handleInput("\x1b[200~two\x1b]52;bad\x07\x1b[201~");
  const screen = form.render(80, 24);

  // assert
  assert.strictEqual(screen[0], "Configure safe");
  assert.strictEqual(screen[3], "❯ name  onetwo");
  assert.deepStrictEqual(screen.slice(7, 9), ["A", "name"]);
  assert.doesNotMatch(screen.join(""), /[\p{Cc}]/u);
  verify(done);
});

test("pages without moving the selection and resizes wide characters safely", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const fields = Array.from({ length: 21 }, (_, index): OptionField => ({
    key: String(index),
    set: false,
    option: { type: "file", title: `Row ${index} 文件`, description: `File ${index}` },
  }));
  const form = optionForm("server", fields, done);

  // act
  const top = form.render(60, 19);
  form.handleInput("\x1b[6~");
  const middle = form.render(60, 19);
  form.handleInput("\x1b[6~");
  form.invalidate();
  form.render(15, 19);
  form.handleInput("\x1b[6~");
  const narrow = form.render(15, 19);
  form.handleInput("\x1b[5~");
  form.handleInput("\x1b[5~");
  const back = form.render(80, 24);

  // assert
  assert.match(top.at(-1) ?? "", /↓$/);
  assert.match(middle[0] ?? "", /↑$/);
  assert.ok(middle.includes("File 0"));
  assert.match(narrow.join("\n"), /Row 20/);
  assert.ok(narrow.every((line) => visibleWidth(line) <= 15));
  assert.match(back.join("\n"), /❯ Row 0/);
  verify(done);
});

test("wraps a long label, plain input and description at words without losing line breaks", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const form = optionForm(
    "demo",
    [
      {
        key: "region",
        set: true,
        current: "Choose a region near the customer office",
        option: {
          type: "string",
          title: "Location of the support team",
          description: "First line\nSecond line gives more details about regional support.",
        },
      },
    ],
    done,
  );

  // act
  const lines = form.render(40, 24);
  form.handleInput(DOWN);
  const saved = form.render(40, 24);

  // assert
  for (const screen of [lines, saved]) {
    assert.ok(screen.every((line) => visibleWidth(line) <= 40));
    assert.match(
      screen.join("\n"),
      /❯? *Location of the +Choose a region\n +support team +near the customer\n +office/,
    );
  }

  assert.ok(lines.includes("First line"));
  assert.ok(lines.includes("regional support."));
  verify(done);
});

test("a live height change shows more fields while a short screen keeps the selection", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const fields = Array.from({ length: 18 }, (_, index): OptionField => ({
    key: String(index),
    set: false,
    option: { type: "string", title: `Field ${index}`, description: "Edit here" },
  }));
  const form = optionForm("demo", fields, done);

  // act
  const tall = form.render(80, 30);
  const short = form.render(40, 8);
  form.handleInput(UP);
  const tiny = form.render(20, 4);

  // assert
  assert.ok(tall.some((line) => line.includes("Field 17")));
  assert.ok(short.length <= 8);
  assert.match(short.join("\n"), /❯ Field 0/);
  assert.ok(tiny.length <= 4);
  assert.match(tiny.join("\n"), /❯ Field 0/);
  verify(done);
});

test("pages through a description taller than the screen", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const form = optionForm(
    "server",
    [
      {
        key: "host",
        set: false,
        option: { type: "string", title: "Host", description: "one\ntwo\nthree\nfour\nfive\nsix" },
      },
    ],
    done,
  );

  // act
  const start = form.render(20, 8);
  form.handleInput("\x1b[6~");
  const end = form.render(20, 8);
  form.handleInput("\x1b[5~");
  const back = form.render(20, 8);

  // assert
  assert.ok(start.every((line) => line !== "six"));
  assert.ok(end.includes("six"));
  assert.deepStrictEqual(back, start);

  verify(done);
});

test("navigation reveals wrapped rows and Save while paging leaves the selected field alone", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const fields = Array.from({ length: 9 }, (_, index): OptionField => ({
    key: String(index),
    set: false,
    option: { type: "string", title: `Field ${index} with a long label`, description: "Value" },
  }));
  const form = optionForm("demo", [...fields, token(false)], done);

  // act
  form.render(40, 7);
  for (const _field of fields) {
    form.handleInput(ENTER);
  }

  const advanced = form.render(40, 7);
  form.handleInput(DOWN);
  const save = form.render(40, 7);
  form.handleInput("\x1b[5~");
  const paged = form.render(40, 7);
  form.handleInput(UP);
  const resized = form.render(23, 5);
  form.handleInput("\x1b[5~");
  form.render(23, 5);
  form.handleInput("dummy-789");
  const editing = form.render(40, 7);
  for (const _field of fields) {
    form.handleInput(UP);
  }

  const top = form.render(40, 7);

  // assert
  assert.match(advanced.join("\n"), /❯ \(sensitive\) Token/);
  assert.match(save.join("\n"), /❯ Save/);
  assert.doesNotMatch(paged.join("\n"), /❯ Save/);
  assert.match(resized.join("\n"), /❯ \(sensitive\)/);
  assert.match(editing.join("\n"), /❯ \(sensitive\) Token/);
  assert.doesNotMatch(editing.join("\n"), /dummy-789/);
  assert.match(top.join("\n"), /❯ Field 0/);
  verify(done);
});

test("keeps the distinguishing part of a wrapped secret label in view", () => {
  // arrange
  const done = mock<Done>({ exactParams: true, name: "done" });
  const fields = ["staging", "production"].map((key) => ({
    ...token(false),
    key,
    option: { ...token(false).option, title: `Access token for ${key}` },
  }));
  const form = optionForm("demo", fields, done);

  // act
  form.handleInput(DOWN);
  const selected = form.render(40, 4);
  const tiny = form.render(40, 1);

  // assert
  assert.match(selected.join("\n"), /❯ \(sensitive\) Access/);
  assert.match(selected.join("\n"), /production/);
  assert.match(tiny.join("\n"), /❯ \(sensitive\) Access/);
  verify(done);
});
