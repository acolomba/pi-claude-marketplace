import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { readChildLastMessage } from "../../../extensions/pi-claude-marketplace/bridges/hooks/child-last-message.ts";

// A session file that holds a header and then `entries`, one JSON line each.
async function sessionHolding(t: TestContext, entries: readonly unknown[]): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "child-last-message-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "session.jsonl");
  const lines = [{ type: "session", id: "child-1" }, ...entries].map((entry) =>
    JSON.stringify(entry),
  );
  await writeFile(file, `${lines.join("\n")}\n`, "utf8");
  return file;
}

function assistant(fields: Readonly<Record<string, unknown>>): unknown {
  return { type: "message", message: { role: "assistant", ...fields } };
}

test("HEVT-07: joins the text blocks of the last assistant message and gives no error", async (t) => {
  // arrange
  const file = await sessionHolding(t, [
    assistant({ content: [{ type: "text", text: "Earlier." }] }),
    { type: "message", message: { role: "toolResult", content: [] } },
    assistant({
      content: [
        { type: "text", text: "Secret " },
        { type: "toolCall", name: "bash" },
        { type: "text", text: "answer." },
      ],
      stopReason: "stop",
    }),
    { type: "custom", customType: "note" },
  ]);

  // act
  const last = await readChildLastMessage(file);

  // assert
  assert.deepStrictEqual(last, { text: "Secret answer.", error: undefined });
});

test("HEVT-07: gives the error of a last assistant message that ended the run with one", async (t) => {
  // arrange
  const file = await sessionHolding(t, [
    assistant({ content: [], stopReason: "error", errorMessage: "400: Secret detail" }),
  ]);

  // act
  const last = await readChildLastMessage(file);

  // assert
  assert.deepStrictEqual(last, { text: undefined, error: "400: Secret detail" });
});

test("HEVT-07: a last assistant message with no content list and an empty error gives neither", async (t) => {
  // arrange
  const file = await sessionHolding(t, [assistant({ content: "Secret", errorMessage: "" })]);

  // act
  const last = await readChildLastMessage(file);

  // assert
  assert.deepStrictEqual(last, { text: undefined, error: undefined });
});

for (const { label, entries } of [
  { label: "no assistant message", entries: [{ type: "message", message: { role: "user" } }] },
  { label: "an entry that is not an object", entries: [["message"], null] },
]) {
  test(`HEVT-07: a session file with ${label} gives nothing`, async (t) => {
    // arrange
    const file = await sessionHolding(t, entries);

    // act
    const last = await readChildLastMessage(file);

    // assert
    assert.strictEqual(last, undefined);
  });
}

test("HEVT-07: a session file that does not read gives nothing", async (t) => {
  // arrange
  const file = path.join(path.dirname(await sessionHolding(t, [])), "missing.jsonl");

  // act
  const last = await readChildLastMessage(file);

  // assert
  assert.strictEqual(last, undefined);
});

test("HEVT-07: a read of the end of a longer file skips the line it starts inside", async (t) => {
  // arrange
  const file = await sessionHolding(t, []);
  const cut = JSON.stringify(assistant({ content: [{ type: "text", text: "Cut." }] }));
  const prefix = '{"type":"custom","pad":"';
  const pad = "y".repeat(1_048_576 - cut.length - 2 - prefix.length - 2);
  await writeFile(file, `x${cut}\n${prefix}${pad}"}\n`, { flag: "a" });

  // act
  const last = await readChildLastMessage(file);

  // assert
  assert.strictEqual(last, undefined);
});

test("HEVT-07: a last assistant line longer than the read bound gives nothing", async (t) => {
  // arrange
  const file = await sessionHolding(t, [
    assistant({ content: [{ type: "text", text: "Earlier." }] }),
    assistant({ content: [{ type: "text", text: "z".repeat(1_048_576) }] }),
  ]);

  // act
  const last = await readChildLastMessage(file);

  // assert
  assert.strictEqual(last, undefined);
});
