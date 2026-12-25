import assert from "node:assert/strict";
import test from "node:test";

import { createBrowserSession } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";

import type { Message } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";

test("PBO-06: a session has no due reload until something changed, and then keeps it", () => {
  // arrange
  const session = createBrowserSession();

  // act
  const before = session.reloadDue;
  session.changed();
  const first = session.reloadDue;
  session.changed();
  const second = session.reloadDue;

  // assert
  assert.deepStrictEqual([before, first, second], [false, true, true]);
});

test("PBO-06: a change in one session makes no reload due in another", () => {
  // arrange
  const changed = createBrowserSession();
  const other = createBrowserSession();

  // act
  changed.changed();

  // assert
  assert.equal(changed.reloadDue, true);
  assert.equal(other.reloadDue, false);
});

const result = (line: string): Omit<Message, "id"> => ({
  lines: [line],
  isError: false,
  scopes: ["project"],
  commands: ["/claude:plugin enable app@tools --scope project"],
  selection: { action: "enable", plugin: "app", marketplace: "tools", scope: "project" },
  from: "project",
});

test("PBO-04: a session keeps every result, newest first, each with an id of its own", () => {
  // arrange
  const session = createBrowserSession();
  const empty = session.messages;

  // act
  session.add(result("first"));
  session.add(result("second"));

  // assert
  const { messages } = session;
  assert.deepStrictEqual(empty, []);
  assert.deepStrictEqual(
    messages.map(({ lines }) => lines[0]),
    ["second", "first"],
  );
  const { id, ...kept } = messages[0]!;
  assert.deepStrictEqual(kept, result("second"));
  assert.notEqual(id, messages[1]!.id);
});

test("PBO-04: a dismissed message goes alone and its id does not come back", () => {
  // arrange
  const session = createBrowserSession();
  for (const line of ["first", "second", "third"]) {
    session.add(result(line));
  }

  const [third, second, first] = session.messages;

  // act
  session.dismiss(second!.id);
  const rest = session.messages;
  session.dismiss(third!.id);
  session.add(result("fourth"));

  // assert
  assert.deepStrictEqual(rest, [third, first]);
  assert.equal(session.messages.length, 2);
  assert.ok([first, second, third].every((old) => old!.id !== session.messages[0]!.id));
});

test("PBO-04: clearing a session leaves no message and keeps the due reload", () => {
  // arrange
  const session = createBrowserSession();
  session.changed();
  session.add(result("first"));
  session.add(result("second"));
  const before = session.messages;

  // act
  session.clear();
  const cleared = session.messages;
  session.add(result("third"));

  // assert
  assert.equal(before.length, 2);
  assert.deepStrictEqual(cleared, []);
  assert.equal(session.reloadDue, true);
  assert.equal(session.messages.length, 1);
  assert.ok(before.every(({ id }) => id !== session.messages[0]!.id));
});
