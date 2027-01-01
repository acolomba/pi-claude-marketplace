import assert from "node:assert/strict";
import test from "node:test";

import { createBrowserSession } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";

import type { Message } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";

test("PBL-09: clearing messages retains the preview only in its own session", () => {
  // arrange
  const session = createBrowserSession();
  const other = createBrowserSession();
  session.prunePreviews.set("project", new Set(["app@tools"]));

  // act
  session.clear();

  // assert
  assert.deepStrictEqual(session.prunePreviews.get("project"), new Set(["app@tools"]));
  assert.equal(other.prunePreviews.size, 0);
});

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
  mayRetry: false,
  unfinished: [],
});

test("the next Reset retires only the repeated scope and preserves Keep data", () => {
  // arrange
  const session = createBrowserSession();
  session.add({
    ...result("Reset failed."),
    scopes: ["project", "user"],
    selection: {
      action: "reset",
      scope: undefined,
      remaining: ["project", "user"],
      keepData: true,
    },
    mayRetry: true,
  });

  // act
  session.add({
    ...result("Reset User scope."),
    scopes: ["user"],
    selection: { action: "reset", scope: "user", remaining: [], keepData: false },
  });

  // assert
  assert.deepEqual(session.messages[1]?.selection, {
    action: "reset",
    scope: undefined,
    remaining: ["project"],
    keepData: true,
  });
});

test("an unrelated Reset cannot restore a retired recovery action", () => {
  // arrange
  const session = createBrowserSession();
  const id = session.add({
    ...result("Interrupted."),
    selection: {
      action: "reset",
      scope: undefined,
      remaining: ["project"],
      keepData: true,
      recovery: true,
    },
    mayRetry: true,
  });
  session.retireRetry(id);

  // act
  session.add({
    ...result("Reset User scope."),
    scopes: ["user"],
    selection: { action: "reset", scope: "user", remaining: [], keepData: false },
  });

  // assert
  assert.equal(session.messages[1]?.mayRetry, false);
  assert.deepEqual(session.messages[1]?.lines, ["Interrupted."]);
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

test("PBO-04: a message can get other lines, and one that is gone stays away", () => {
  // arrange
  const session = createBrowserSession();
  const first = session.add(result("first"));
  const second = session.add(result("second"));
  const before = session.messages;

  // act
  session.amend(first, ["first again", "and more"]);
  const amended = session.messages;
  session.dismiss(second);
  session.amend(second, ["second again"]);

  // assert
  assert.deepStrictEqual(
    before.map(({ lines }) => lines),
    [["second"], ["first"]],
  );
  assert.deepStrictEqual(amended, [
    before[0],
    { ...result("first"), id: first, lines: ["first again", "and more"] },
  ]);
  assert.deepStrictEqual(session.messages, [amended[1]]);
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

test("Only the newest Autoapply request for a cell can offer Retry", () => {
  // arrange
  const session = createBrowserSession();
  const failure: Omit<Message, "id"> = {
    ...result("Autoapply failed."),
    commands: ["/claude:plugin autoapply inherit --scope project --local"],
    selection: { action: "autoapply", scope: "project", local: true, value: "inherit" },
    isError: true,
    mayRetry: true,
  };
  const first = session.add(failure);
  session.add(result("Plugin."));
  const base = session.add({
    ...failure,
    commands: ["/claude:plugin autoapply on --scope project"],
    selection: { action: "autoapply", scope: "project", local: false, value: "on" },
  });

  // act
  const latest = session.add(failure);
  session.dismiss(latest);

  // assert
  assert.deepStrictEqual(
    session.messages.map(({ id, mayRetry }) => [id, mayRetry]),
    [
      [base, true],
      [first + 1, false],
      [first, false],
    ],
  );
  assert.equal(session.reloadDue, false);
});

test("Retiring Retry keeps the message and leaves other retries alone", () => {
  // arrange
  const session = createBrowserSession();
  const first = { ...result("First"), mayRetry: true };
  const second = { ...result("Second"), mayRetry: true };
  const id = session.add(first);
  const other = session.add(second);

  // act
  session.retireRetry(id);

  // assert
  assert.deepStrictEqual(session.messages, [
    { ...second, id: other },
    { ...first, id, mayRetry: false },
  ]);
});

test("A later Apply replaces Retry only in the scopes it covered", () => {
  // arrange
  const session = createBrowserSession();
  const failure: Omit<Message, "id"> = {
    ...result("Apply failed."),
    scopes: ["project", "user"],
    commands: ["/claude:plugin apply"],
    selection: { action: "apply", scope: undefined, remaining: ["project", "user"] },
    isError: true,
    mayRetry: true,
  };
  session.add(failure);
  session.add(result("Unrelated change."));

  // act
  for (const scope of ["project", "user"] as const) {
    session.add({
      ...result("Applied."),
      scopes: [scope],
      commands: ["/claude:plugin apply --scope " + scope],
      selection: { action: "apply", scope },
    });

    // assert
    const first = session.messages.at(-1);
    assert.deepEqual(first?.commands, ["/claude:plugin apply"]);
    assert.deepEqual(first?.scopes, ["project", "user"]);
    assert.deepEqual(first?.selection, {
      action: "apply",
      scope: undefined,
      remaining: scope === "project" ? ["user"] : [],
    });
    assert.equal(first?.mayRetry, scope === "project");
  }
});

test("Retry only covers the scopes the next Import did not revisit", () => {
  // arrange
  const session = createBrowserSession();
  const failure: Omit<Message, "id"> = {
    ...result("Import failed."),
    scopes: ["project", "user"],
    commands: ["/claude:plugin import"],
    selection: { action: "import", scope: undefined, remaining: ["project", "user"] },
    isError: true,
    mayRetry: true,
  };
  session.add(failure);
  const original = session.messages[0];

  // act
  session.add({
    ...failure,
    selection: { action: "apply", scope: undefined, remaining: ["user"] },
  });
  session.add({
    ...result("Imported."),
    scopes: ["user"],
    commands: ["/claude:plugin import --scope user"],
    selection: { action: "import", scope: "user", remaining: [] },
  });

  // assert
  assert.deepEqual(original, { ...failure, id: 0 });
  assert.deepEqual(session.messages.at(-1), {
    ...failure,
    id: 0,
    selection: { action: "import", scope: undefined, remaining: ["project"] },
  });
  assert.equal(session.messages[1]?.mayRetry, true);
});
