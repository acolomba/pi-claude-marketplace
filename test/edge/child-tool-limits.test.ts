import assert from "node:assert/strict";
import { test } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { registerChildToolLimits } from "../../extensions/pi-claude-marketplace/edge/child-tool-limits.ts";
import { claimForkChild } from "../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { toolCall } from "../orchestrators/run-settings/tool-call-doubles.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const PARENT_FILE = "/sessions/main.jsonl";
const WRITE = toolCall("write", { path: "output.txt", content: "change" });

type Judge = (
  event: ToolCallEvent,
  ctx: ExtensionContext,
) => Promise<ToolCallEventResult | undefined> | undefined;

function childApi() {
  const judges: Judge[] = [];
  const pi = {
    on: (name: string, handler: Judge) => {
      assert.strictEqual(name, "tool_call");
      judges.push(handler);
    },
  } as unknown as ExtensionAPI;
  return { pi, judges };
}

function parent(getSessionFile: () => string | undefined = () => PARENT_FILE): ExtensionContext {
  return { cwd: "/parent", sessionManager: { getSessionFile } } as ExtensionContext;
}

function child(parentSession?: string): ExtensionContext {
  const sessionManager: ExtensionContext["sessionManager"] = SessionManager.inMemory(
    "/child",
    parentSession ? { parentSession } : {},
  );
  return { cwd: "/child", sessionManager } as ExtensionContext;
}

function registered(rules: readonly string[]) {
  const { pi, judges } = childApi();
  const slot = {};
  const registerLast = registerChildToolLimits(pi, parent(), rules, slot);
  assert.strictEqual(judges.length, 1);
  assert.ok(registerLast);
  registerLast();
  const [early, late] = judges;
  assert.ok(early && late);
  return { early, late, slot };
}

for (const { label, rules, file } of [
  { label: "no rules", rules: [], file: () => PARENT_FILE },
  { label: "no session file", rules: ["Write"], file: () => undefined },
  { label: "an empty file name", rules: ["Write"], file: () => "" },
  {
    label: "a replaced session",
    rules: ["Write"],
    file: () => {
      throw new Error("session replaced");
    },
  },
]) {
  test(`registers no judges for a parent with ${label}`, () => {
    // arrange
    const { pi, judges } = childApi();

    // act
    const registerLast = registerChildToolLimits(pi, parent(file), rules);

    // assert
    assert.strictEqual(registerLast, undefined);
    assert.deepStrictEqual(judges, []);
  });
}

test("keeps the parent's launch rules for the linked session alone", async (t) => {
  // arrange
  const rules = ["Write"];
  const { early, slot } = registered(rules);
  const linked = child(PARENT_FILE);
  const unrelated = child("/other/main.jsonl");
  const detached = child();
  const fork = child(PARENT_FILE);
  claimForkChild(fork.sessionManager, slot);
  const unreadable = child(PARENT_FILE);
  t.mock.method(unreadable.sessionManager, "getHeader", () => {
    throw new Error("session replaced");
  });
  rules.length = 0;

  // act
  const answers = [
    await early(WRITE, linked),
    await early(WRITE, unrelated),
    await early(WRITE, detached),
    await early(WRITE, fork),
    await early(WRITE, unreadable),
    await early(WRITE, linked),
  ];

  // assert
  const denied = {
    block: true,
    reason:
      "Error: No such tool available: write. write is disabled for this session, in subagents as well as here.",
  };
  assert.deepStrictEqual(answers, [denied, undefined, undefined, undefined, undefined, denied]);
});

test("checks the current header when Pi reuses the same manager for another session", async () => {
  // arrange
  const { early } = registered(["Write"]);
  const manager = SessionManager.inMemory("/child", { parentSession: PARENT_FILE });
  const ctx = { sessionManager: manager } as unknown as ExtensionContext;

  // act
  const linked = await early(WRITE, ctx);
  manager.newSession({ parentSession: "/other/main.jsonl" });
  const unrelated = await early(WRITE, ctx);

  // assert
  assert.strictEqual(linked?.block, true);
  assert.strictEqual(unrelated, undefined);
});

test("refuses an inherited path both before a hook and after its rewrite", async () => {
  // arrange
  const { early, late } = registered(["Read(./private)"]);
  const ctx = child(PARENT_FILE);
  const allowed = toolCall("read", { path: "private" });
  const denied = toolCall("read", { path: "../parent/private" });

  // act
  const answers = [await early(allowed, ctx), await early(denied, ctx), await late(denied, ctx)];

  // assert
  const reason = "File is in a directory that is denied by your permission settings.";
  assert.deepStrictEqual(answers, [
    undefined,
    { block: true, reason },
    {
      block: true,
      reason: `PreToolUse hook for Read returned updatedInput that the tool refused: ${reason}\nThe tool input from the model was valid; the hook's rewrite of it was not.`,
    },
  ]);
});
