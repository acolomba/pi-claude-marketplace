import assert from "node:assert/strict";
import test from "node:test";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  clearQuestion,
  messagePage,
  messageRows,
  messagesIn,
  perWidth,
} from "../../../extensions/pi-claude-marketplace/edge/browser/message-rows.ts";

import type { Message } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";

const command = "/claude:plugin install app@tools --scope project";

function message(changes: Partial<Message> = {}): Message {
  return {
    id: 1,
    lines: ["Installed app."],
    isError: false,
    scopes: ["project"],
    commands: [command],
    selection: { action: "install", plugin: "app", marketplace: "tools", scope: "project" },
    from: "project",
    mayRetry: false,
    unfinished: [],
    ...changes,
  };
}

test("PBC-07: a scope keeps its messages in their order and reads none of their texts", () => {
  // arrange
  const all = [
    message({ id: 3, scopes: ["user"] }),
    message({ id: 2, scopes: ["project", "user"] }),
    message({ id: 1 }),
  ];
  let reads = 0;
  for (const entry of all) {
    Object.defineProperty(entry, "lines", {
      get: () => {
        reads++;
        return [];
      },
    });
  }

  // act
  const lists = (["all", "project", "user"] as const).map((scope) => messagesIn(all, scope));

  // assert
  assert.deepStrictEqual(
    lists.map((list) => list.map(({ id }) => id)),
    [
      ["3", "2", "1"],
      ["2", "1"],
      ["3", "2"],
    ],
  );
  assert.ok(lists[0]!.every(({ record, tall }, index) => record === all[index] && !tall));
  assert.equal(reads, 0);
});

test("TUI-S15: a row has the mark, the result and the scope, and the command below it", () => {
  // act
  const success = messageRows(message(), 71);
  const failure = messageRows(message({ isError: true, scopes: ["project", "user"] }), 71);

  // assert
  assert.deepStrictEqual(success, {
    result: ["✓ Installed app.  [project]"],
    command: [command],
  });
  assert.deepStrictEqual(failure.result, ["⊘ Installed app.  [project] [user]"]);
});

test("a long result wraps whole and shows only its first line", () => {
  // act
  const { result } = messageRows(
    message({ lines: ["Install failed for a plugin with ✓ many words.", "second line"] }),
    20,
  );

  // assert
  assert.deepStrictEqual(result, [
    "✓ Install failed for",
    "a plugin with ✓ many",
    "words.  [project]",
  ]);
});

test("PBO-04: a wrapped result cannot start a row with a mark of the browser", () => {
  // act
  const { result } = messageRows(message({ lines: ["Cannot read the ❯ Install row"] }), 18);

  // assert
  assert.deepStrictEqual(result, ["✓ Cannot read the", "│ ❯ Install row", "[project]"]);
});

for (const { title, commands, width, expected } of [
  { title: "wraps to a second row", commands: [command], width: 32, expected: 2 },
  { title: "is cut after its second row", commands: [command], width: 22, expected: 2 },
]) {
  test("the command of a row " + title, () => {
    // act
    const rows = messageRows(message({ commands }), width).command;

    // assert
    assert.equal(rows.length, expected);
    assert.ok(rows.every((row) => visibleWidth(row) <= width - 2));
    assert.equal(rows.join(" ").includes("…"), width === 22);
    assert.equal(rows.join(" ") === command, width === 32);
  });
}

test("a row counts the commands that it leaves out", () => {
  // act
  const more = messageRows(message({ commands: [command, "second", "third"] }), 71).command;
  const none = messageRows(message({ commands: [], lines: [] }), 71);

  // assert
  assert.deepStrictEqual(more, [command + "  +2 more"]);
  assert.deepStrictEqual(none, { result: ["✓   [project]"], command: [""] });
});

test("PBO-04: the page shows every line and command from a row of its own", () => {
  // act
  const rows = messagePage(
    message({
      lines: ["Installed app.", "✓ Skipped lib", "one two three four five six seven"],
      scopes: ["project", "user"],
      commands: [command, "⊘ second"],
    }),
    26,
  );

  // assert
  assert.deepStrictEqual(rows, [
    "Installed app.",
    "│ ✓ Skipped lib",
    "one two three four five",
    "six seven",
    "Scope: [project] [user]",
    "/claude:plugin install",
    "app@tools --scope project",
    "│ ⊘ second",
    "",
  ]);
});

test("PBC-07: a message is built once for each width in a row", () => {
  // arrange
  const built: [number, number][] = [];
  const rowsOf = perWidth(({ id }: Message, width) => {
    built.push([id, width]);
    return { id };
  });
  const [first, second] = [message({ id: 1 }), message({ id: 2 })];

  // act
  const rows = [rowsOf(first, 60), rowsOf(second, 60), rowsOf(first, 60)];
  rowsOf(first, 80);

  // assert
  assert.equal(rows[2], rows[0]);
  assert.deepStrictEqual(built, [
    [1, 60],
    [2, 60],
    [1, 80],
  ]);
});

for (const [count, what] of [
  [1, "the one message"],
  [2, "all 2 messages"],
  [101, "all 101 messages"],
] as const) {
  test(`PBO-04: the question before Clear names ${what}`, () => {
    // act
    const lines = clearQuestion(count);

    // assert
    assert.deepStrictEqual(lines, [
      "Delete " + what + " of the history.",
      "Plugins, marketplaces and their configuration stay as they are.",
    ]);
  });
}
