import assert from "node:assert/strict";
import { lstat, mkdir, readFile, readdir, rename, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { createHookSession } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { AssistantMessage } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

test("shares a private workspace across prompts and removes it at shutdown", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-session-");
  const sessionManager = SessionManager.create(cwd, cwd);
  const session = createHookSession();

  // act
  session.start();
  assert.strictEqual(session.state, "active");
  const startup = await session.prepare({ cwd, sessionManager }, undefined);
  const ctx = { cwd, sessionManager };
  session.beginPrompt(ctx);
  session.acceptPrompt(ctx, "hello", false);
  session.messageStarted("hello");
  sessionManager.appendMessage({ role: "user", content: "hello", timestamp: 1 });
  const prompt = await session.prepare({ cwd, sessionManager }, {});
  const tool = await session.prepare({ cwd, sessionManager }, {}, undefined, "PreToolUse");
  session.beginPrompt(ctx);
  session.acceptPrompt(ctx, "/greeting", false);
  session.messageStarted("expanded greeting");
  const next = await session.prepare({ cwd, sessionManager }, {});

  // assert
  assert.ok(startup.scratchpad && prompt.promptId);
  assert.strictEqual((await lstat(startup.scratchpad)).mode & 0o777, 0o700);
  assert.strictEqual(startup.promptId, undefined);
  assert.match(prompt.promptId, /^[a-f0-9-]{36}$/u);
  assert.deepStrictEqual(tool, { ...startup, promptId: prompt.promptId });
  assert.ok(next.promptId && next.promptId !== prompt.promptId);
  assert.match(await readFile(next.transcript, "utf8"), /"content":"hello"/u);
  await session.close();
  assert.strictEqual(session.state, "closed");
  await assert.rejects(lstat(dirname(next.transcript)), { code: "ENOENT" });
  await session.close();
});

test("keeps the parent and acting agent transcripts separate", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-child-");
  const sessionManager = SessionManager.create(cwd, cwd, { id: "child" });
  const answer = {
    role: "assistant",
    content: [{ type: "text", text: "reply" }],
    timestamp: 1,
    providerThinkingLevel: "high",
    model: "m",
    provider: "p",
    api: "faux",
    stopReason: "stop",
    usage: {
      input: 1,
      output: 1,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 2,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
  } satisfies AssistantMessage;
  const parent = { sessionId: "parent", transcriptPath: join(cwd, "parent.jsonl") };
  await writeFile(
    parent.transcriptPath,
    JSON.stringify({ type: "session", cwd: join(cwd, "other"), id: "other" }) +
      "\n" +
      JSON.stringify({
        type: "message",
        parentId: null,
        id: "root",
        message: { role: "user", content: "question" },
      }),
  );
  const session = createHookSession();
  session.start();
  const event = { agent_id: "child", stop_hook_active: false };
  const ctx = { cwd, sessionManager };

  // act
  session.recordChildAnswer(ctx, answer);
  const input = await session.prepare(
    ctx,
    event,
    {
      kind: "known",
      childId: "child",
      agentType: "test",
      root: parent,
    },
    "SubagentStop",
  );
  assert.ok(input.agentTranscript);
  const preview = await readFile(input.agentTranscript, "utf8");
  const persisted = sessionManager.getBranch();
  sessionManager.appendMessage(answer);
  const observed = await session.prepare(
    { cwd, sessionManager },
    { agent_id: "other", agent_transcript_path: parent.transcriptPath },
  );
  const unavailable = await session.prepare({ cwd, sessionManager }, { agent_id: "other" });
  const repeat = await session.prepare(
    { cwd, sessionManager },
    event,
    {
      kind: "known",
      childId: "child",
      agentType: "test",
      root: parent,
    },
    "SubagentStop",
  );

  const identity = { kind: "known", childId: "child", agentType: "test", root: parent } as const;
  const prompt = await session.prepare({ cwd, sessionManager }, {}, identity, "UserPromptSubmit");
  sessionManager.appendThinkingLevelChange("low");
  const changed = await session.prepare({ cwd, sessionManager }, {}, identity, "Stop");
  sessionManager.appendModelChange("p", "other");
  const switched = await session.prepare({ cwd, sessionManager }, {}, identity, "Stop");

  // assert
  assert.deepStrictEqual(persisted, []);
  assert.match(preview, /"text":"reply"/u);
  assert.doesNotMatch(await readFile(input.transcript, "utf8"), /"text":"reply"/u);
  assert.strictEqual(prompt.providerEffort, undefined);
  assert.strictEqual(changed.providerEffort, undefined);
  assert.strictEqual(switched.providerEffort, undefined);
  assert.deepStrictEqual(repeat, input);
  assert.strictEqual(unavailable.agentTranscript, undefined);
  assert.strictEqual(input.providerEffort, "high");
  assert.ok(input.agentTranscript && observed.agentTranscript);
  assert.match(await readFile(input.transcript, "utf8"), /"sessionId":"parent"/u);
  assert.match(await readFile(input.agentTranscript, "utf8"), /"sessionId":"child"/u);
  const observedText = await readFile(observed.agentTranscript, "utf8");
  assert.strictEqual((JSON.parse(observedText) as { cwd: string }).cwd, join(cwd, "other"));
  assert.match(observedText, /"sessionId":"other"/u);
  await session.close();
});

test("a foreground child gets the launching session's in-memory branch", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-parent-");
  const parentDir = join(cwd, "parent");
  const parent = SessionManager.create(parentDir, cwd, { id: "parent" });
  parent.appendMessage({ role: "user", content: "question", timestamp: 1 });
  const sessionManager = SessionManager.create(cwd, cwd, { id: "child" });
  sessionManager.appendMessage({ role: "user", content: "child task", timestamp: 1 });
  const session = createHookSession(() => ({ ctx: { cwd: parentDir, sessionManager: parent } }));
  session.start();

  // act
  const input = await session.prepare(
    { cwd, sessionManager },
    {},
    {
      kind: "known",
      childId: "child",
      agentType: "test",
      root: { sessionId: "parent", transcriptPath: join(cwd, "parent.jsonl") },
    },
  );

  // assert
  const snapshot = await readFile(input.transcript, "utf8");
  assert.strictEqual((JSON.parse(snapshot) as { cwd: string }).cwd, parentDir);
  assert.match(snapshot, /"content":"question"/u);
  assert.doesNotMatch(snapshot, /child task/u);
  await session.close();
});

test("unsaved sessions and their children leave no hook workspace", async (t) => {
  // arrange
  const { cwd, agentDir } = await createHermeticEnvironment(t, "hook-unsaved-");
  const sessionManager = SessionManager.inMemory(cwd);
  sessionManager.appendMessage({ role: "user", content: "private", timestamp: 1 });
  const session = createHookSession();
  session.start();
  const ctx = { cwd, sessionManager };
  session.beginPrompt(ctx);

  // act
  const prompt = await session.prepare(ctx, {}, undefined, "UserPromptSubmit");
  const child = await session.prepare(
    { cwd, sessionManager: SessionManager.create(cwd, cwd, { id: "child" }) },
    { agent_id: "child", stop_hook_active: false },
    {
      kind: "known",
      childId: "child",
      agentType: "test",
      root: { sessionId: "parent", transcriptPath: "" },
    },
    "SubagentStop",
  );

  // assert
  assert.ok(prompt.promptId);
  assert.deepStrictEqual(prompt, { promptId: prompt.promptId, transcript: "" });
  assert.deepStrictEqual(child, { promptId: undefined, transcript: "" });
  assert.deepStrictEqual(await readdir(agentDir), []);
  await session.close();
});

test("refuses a linked workspace on write and cleanup", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-link-");
  const sessionManager = SessionManager.create(cwd, cwd);
  const session = createHookSession();
  session.start();
  const first = await session.prepare({ cwd, sessionManager }, {});
  const folder = dirname(first.transcript);
  const outside = join(cwd, "outside");
  await mkdir(outside);
  await rename(folder, folder + "-moved");
  await symlink(outside, folder, "dir");

  // act
  const input = await session.prepare({ cwd, sessionManager }, {});
  await session.close();

  // assert
  assert.deepStrictEqual(input, { promptId: undefined, transcript: "" });
  assert.strictEqual((await lstat(folder)).isSymbolicLink(), true);
  assert.deepStrictEqual(await readdir(outside), []);
});

test("shutdown drains a pending atomic snapshot and prevents later writes", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-close-");
  const sessionManager = SessionManager.create(cwd, cwd);
  const session = createHookSession();
  session.start();
  const pending = session.prepare({ cwd, sessionManager }, {});

  // act
  const closing = session.close();
  const after = await session.prepare({ cwd, sessionManager }, {});
  const [input] = await Promise.all([pending, closing]);

  // assert
  assert.ok(input.transcript);
  assert.deepStrictEqual(after, { promptId: undefined, transcript: "" });
  await assert.rejects(lstat(dirname(input.transcript)), { code: "ENOENT" });
});

test("a blocked or pending input does not replace the prompt of a running tool", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "prompt-queue-");
  const sessionManager = SessionManager.create(cwd, cwd);
  const session = createHookSession();
  const active = { cwd, sessionManager };
  const queued = { cwd, sessionManager };
  const blocked = { cwd, sessionManager };
  session.start();
  session.beginPrompt(active);
  const first = await session.prepare(active, {}, undefined, "UserPromptSubmit");
  session.acceptPrompt(active, "one", false);
  session.messageStarted("one");

  // act
  session.beginPrompt(queued);
  const next = await session.prepare(queued, {}, undefined, "UserPromptSubmit");
  const expansion = await session.prepare(queued, {}, undefined, "UserPromptExpansion");
  session.acceptPrompt(queued, "two", true);
  session.beginPrompt(blocked);
  const rejected = await session.prepare(blocked, {}, undefined, "UserPromptSubmit");
  // A handled input never reaches the final input handler.
  session.messageStarted(undefined);
  const tool = await session.prepare(active, {}, undefined, "PostToolUse");
  const stop = await session.prepare(active, {}, undefined, "Stop");
  session.messageStarted("two");
  const promoted = await session.prepare(active, {}, undefined, "Stop");
  session.messageStarted("unrelated");
  const after = await session.prepare(active, {}, undefined, "Stop");

  // assert
  assert.ok(first.promptId && next.promptId && rejected.promptId);
  assert.strictEqual(new Set([first.promptId, next.promptId, rejected.promptId]).size, 3);
  assert.strictEqual(expansion.promptId, next.promptId);
  assert.strictEqual(tool.promptId, first.promptId);
  assert.strictEqual(stop.promptId, first.promptId);
  assert.strictEqual(promoted.promptId, next.promptId);
  assert.strictEqual(after.promptId, next.promptId);
  await session.close();
});

test("parallel handlers share only the pending snapshot of the same event", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "hook-batch-");
  const session = createHookSession();
  const ctx = { cwd, sessionManager: SessionManager.create(cwd, cwd) };
  const event = { toolName: "bash" };
  session.start();

  // act
  const [first, second, other] = await Promise.all([
    session.prepare(ctx, event),
    session.prepare(ctx, event),
    session.prepare(ctx, { ...event }),
  ]);
  const later = await session.prepare(ctx, event);
  await session.close();

  // assert
  assert.ok(first.transcript);
  assert.strictEqual(second, first);
  assert.notStrictEqual(other, first);
  assert.notStrictEqual(later, first);
});

for (const hook of ["PreToolUse", "PostToolUse", "PostToolUseFailure"]) {
  test(hook + " shares the pending transcript across Edit pairs in one Pi call", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "hook-edit-");
    const session = createHookSession();
    const ctx = { cwd, sessionManager: SessionManager.create(cwd, cwd) };
    session.start();

    // act
    const [first, second, separate] = await Promise.all([
      session.prepare(ctx, { toolCallId: "edit#1" }, undefined, hook),
      session.prepare(ctx, { toolCallId: "edit#2" }, undefined, hook),
      session.prepare({ ...ctx }, { toolCallId: "other" }, undefined, hook),
    ]);
    await session.close();

    // assert
    assert.ok(first.transcript);
    assert.strictEqual(second, first);
    assert.notStrictEqual(separate, first);
  });
}
