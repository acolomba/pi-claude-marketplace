import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { dispatchMcpToolHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import {
  BUCKET_A_EVENTS,
  type BucketAEvent,
} from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../../platform/mock-pi.ts";
import { adapterCommand } from "../../platform/pi-inventory-seed.ts";

import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { HooksHost } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  BeforeAgentStartEvent,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";
const EVENT = {
  type: "tool_call",
  toolName: "bash",
  toolCallId: "example-call",
  input: { command: "date" },
};
const DENIAL = JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: "deny",
    permissionDecisionReason: "policy denied",
  },
});

const DEEP_INPUT = JSON.parse('{"a":'.repeat(256) + "{}" + "}".repeat(256)) as unknown;
const TOO_DEEP =
  "An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.";

// The end of the first line of a strict hook's block, and of its second line.
const TAIL =
  " and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.";
const DETAILS =
  " Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.";

// One event of each admitted kind, so an event that Pi gains needs a row here.
const TOOL_RESULT = { ...EVENT, type: "tool_result", content: [] };
const EVENTS: Readonly<Record<BucketAEvent, object>> = {
  SessionStart: { source: "clear" },
  UserPromptSubmit: { text: "hello" },
  PreToolUse: EVENT,
  PreSkillShellCommand: { ...EVENT, commandName: "demo:status", invokedBy: "user" },
  PostToolUse: TOOL_RESULT,
  PostToolUseFailure: TOOL_RESULT,
  PreCompact: { reason: "manual" },
  PostCompact: { reason: "manual", compactionEntry: { summary: "notes" } },
  SessionEnd: { reason: "clear" },
  Stop: { last_assistant_message: "Done.", stop_hook_active: false },
  StopFailure: { error: "server_error" },
  UserPromptExpansion: { command_name: "demo:hello", command_args: "" },
  PreModelSwitch: { to_model: "model", source: "command" },
  PostModelSwitch: { to_model: "model", source: "command" },
  SubagentStart: { agent_id: "child", agent_type: "editor" },
  SubagentStop: { agent_id: "child", agent_type: "editor", stop_hook_active: false },
  WorktreeCreate: { name: "review" },
  PostToolBatch: { tool_calls: [TOOL_RESULT] },
  Interrupt: { source: "user", via: "client" },
  PermissionRequest: EVENT,
  Notification: { message: "waiting", notification_type: "idle_prompt" },
  FileChanged: { file_path: "/project/.env", event: "change" },
  InstructionsLoaded: {
    file_path: "/project/AGENTS.md",
    memory_type: "Project",
    load_reason: "session_start",
  },
};

function textAnswer(...texts: string[]) {
  const content = texts.map((text) => ({ type: "text", text }));
  return { ok: true, result: { content, details: { mcpResult: { content } } } };
}

// One hook that names the server `guard` of its own plugin, and a bus on which
// `answer` stands in for pi-mcp-adapter.
function setup(
  answer: () => unknown,
  cwd = "/project",
  slashCommands: readonly unknown[] = [],
  runtime = createHooksRuntime(),
) {
  const { pi } = makeMockPi([], slashCommands);
  const requests: unknown[] = [];
  pi.events.on(CHANNEL, (request) => {
    requests.push({ ...(request as object) });
    (request as { result?: unknown }).result = answer();
  });
  runtime.setMcpServers("user", [
    {
      builtinServer: "plugin_policy_guard",
      adapterKey: "plugin_policy_guard",
      server: { name: "plugin:policy:guard", source: "plugin" },
    },
  ]);
  const ctx: ExtensionContext = {
    ...makeCtx(cwd).ctx,
    sessionManager: SessionManager.inMemory(cwd, { id: "session" }),
  };
  function run(options: RunOptions = {}) {
    const { fields = {}, context = ctx, event = EVENT, withPi = true, ...overrides } = options;
    const entry: RoutingEntry = {
      scope: "user",
      marketplace: "fixtures",
      pluginId: "policy",
      resolvedSource: asAbsolutePluginRoot("/plugins/policy"),
      claudeEvent: "PreToolUse",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: { type: "mcp_tool", server: "plugin:policy:guard", tool: "check", ...fields },
      declarationIndex: 0,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: MATCH_ALL_IF,
      options: resolveOptions(undefined),
      ...overrides,
    };
    return dispatchMcpToolHook(entry, event, context, withPi ? pi : undefined, runtime);
  }

  return { ctx, requests, run, runtime };
}

interface RunOptions extends Partial<RoutingEntry> {
  readonly fields?: Readonly<Record<string, unknown>>;
  readonly context?: ExtensionContext;
  readonly event?: unknown;
  readonly withPi?: boolean;
}

test("D-RG14-01: the server's answer decides like a command hook's output", async () => {
  // arrange
  const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

  // act
  const decision = await run({
    fields: { input: { text: "${tool_name}: ${tool_input.command}", session: "${session_id}" } },
  });

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "policy denied" });
  assert.deepStrictEqual(requests, [
    {
      version: 1,
      tool: "check",
      args: { text: "Bash: date", session: "session" },
      server: "plugin_policy_guard",
    },
  ]);
});

test("fills the input of a child's hook with the child's identity", async () => {
  // arrange
  const runtime = createHooksRuntime({ backgroundChild: true });
  runtime.captureChildIdentity(
    {
      type: "before_agent_start",
      systemPromptOptions: { customPrompt: '<active_agent name="reviewer"/>\n\n' },
    } as BeforeAgentStartEvent,
    "session",
  );
  const { requests, run } = setup(() => Promise.resolve(textAnswer("")), "/project", [], runtime);

  // act
  await run({ fields: { input: { id: "${agent_id}", type: "${agent_type}" } } });

  // assert
  assert.deepStrictEqual(requests, [
    {
      version: 1,
      tool: "check",
      args: { id: "session", type: "reviewer" },
      server: "plugin_policy_guard",
    },
  ]);
});

test("asks a server that no plugin declares by the name in the hook", async () => {
  // arrange
  const { requests, run } = setup(() => Promise.resolve(textAnswer("")));

  // act
  const decision = await run({ fields: { server: "corporate" } });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(requests, [{ version: 1, tool: "check", args: {}, server: "corporate" }]);
});

test("reads the texts of an answer as one output of one line each", async () => {
  // arrange
  const content = [
    { type: "text", text: "first" },
    { type: "image", text: "picture" },
    { type: "text", text: "second" },
  ];
  const { run } = setup(() =>
    Promise.resolve({ ok: true, result: { content, details: { mcpResult: { content } } } }),
  );

  // act
  const decision = await run({ claudeEvent: "UserPromptSubmit" });

  // assert
  assert.deepStrictEqual(decision, { kind: "mutate", additionalContext: "first\n[image]\nsecond" });
});

for (const { name, options } of [
  { name: "whose server is no text", options: { fields: { server: 1 } } },
  { name: "whose tool is no text", options: { fields: { tool: 1 } } },
  { name: "of a project that no session trusts", options: { scope: "project" } },
] as const) {
  test(`D-RG14-01: a hook ${name} calls nothing`, async () => {
    // arrange
    const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

    // act
    const decision = await run(options);

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(requests, []);
  });
}

test("D-RG14-01: a cancelled event calls nothing", async () => {
  // arrange
  const { ctx, requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

  // act
  const decision = await run({ context: { ...ctx, signal: AbortSignal.abort() } });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(requests, []);
});

test("D-RG14-01: a context that Pi has ended calls nothing", async () => {
  // arrange
  const { ctx, requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));
  const context: ExtensionContext = {
    ...ctx,
    get sessionManager(): ExtensionContext["sessionManager"] {
      throw new Error("the context is stale");
    },
  };

  // act
  const decision = await run({ context });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(requests, []);
});

test("D-RG14-01: a hook with no Pi to ask gives no decision", async () => {
  // arrange
  const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

  // act
  const decision = await run({ withPi: false });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(requests, []);
});

test("runs a project's hook while the project stays trusted", async () => {
  // arrange
  const { requests, run, runtime } = setup(() => Promise.resolve(textAnswer(DENIAL)));
  runtime.recordProjectTrust("/project", true);

  // act
  const decision = await run({ scope: "project" });

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "policy denied" });
  assert.strictEqual(requests.length, 1);
});

for (const { name, change } of [
  {
    name: "a new generation of hooks",
    change: ({ runtime }: Changed) => {
      runtime.advanceGeneration();
    },
  },
  {
    name: "a project that lost its trust",
    change: ({ runtime }: Changed) => {
      runtime.recordProjectTrust("/project", false);
    },
  },
  {
    name: "another session",
    change: ({ ctx }: Changed) => {
      ctx.sessionManager = SessionManager.inMemory("/project", { id: "other" });
    },
  },
  {
    name: "a context that Pi has ended",
    change: ({ ctx }: Changed) => {
      Object.defineProperty(ctx, "sessionManager", {
        get: () => {
          throw new Error("the context is stale");
        },
      });
    },
  },
]) {
  for (const onFailure of ["continue", "block"]) {
    test(`D-RG14-01: an answer that arrives after ${name} decides nothing, with onFailure ${onFailure}`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const { ctx, run, runtime } = setup(() => nextTurn(textAnswer(DENIAL)));
      runtime.recordProjectTrust("/project", true);
      const pending = run({ scope: "project", fields: { onFailure } });

      // act
      change({ ctx, runtime });
      const decision = await pending;

      // assert
      assert.deepStrictEqual(decision, { kind: "noop" });
      assert.deepStrictEqual(logged, []);
    });
  }
}

interface Changed {
  readonly ctx: { sessionManager: ExtensionContext["sessionManager"] };
  readonly runtime: ReturnType<typeof createHooksRuntime>;
}

test("stops the wait when the user cancels the event", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const abort = new AbortController();
  const { ctx, run } = setup(() => new Promise(() => undefined));
  const pending = run({ context: { ...ctx, signal: abort.signal } });

  // act
  abort.abort();
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(logged, []);
});

for (const { code, answer, fields, error } of [
  {
    code: "timeout",
    answer: () => new Promise(() => undefined),
    fields: { timeout: 0.01 },
    error: "Hook cancelled",
  },
  {
    code: "tool_error",
    answer: () =>
      Promise.resolve({ ok: false, error: new Error("MCP tool call failed: tool_error") }),
    fields: {},
    error: "The MCP tool returned an error.",
  },
  {
    code: "server_backoff",
    answer: () =>
      Promise.resolve({ ok: false, error: new Error("MCP tool call failed: server_backoff") }),
    fields: {},
    error: "MCP server 'plugin:policy:guard' not connected",
  },
  {
    code: "unrecognized_error",
    answer: () => Promise.resolve({ ok: false, error: new Error("secret-token") }),
    fields: {},
    error: "The call to the MCP server failed.",
  },
  {
    code: "invalid_json",
    answer: () => Promise.resolve(textAnswer('{"secret', "}")),
    fields: {},
    error: "The MCP tool's answer looks like JSON, but is not a valid hook output.",
  },
  {
    code: "unexpected_error",
    answer: () => {
      const details = {
        get mcpResult() {
          throw new Error("secret-token");
        },
      };
      return Promise.resolve({ ok: true, result: { content: [], details } });
    },
    fields: {},
    error: "The call to the MCP server failed.",
  },
]) {
  test(`D-RG14-03: a call that ends with ${code} fails with a fixed cause and one debug line`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { run } = setup(answer);

    // act
    const decision = await run({ fields });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "mcp", error } });
    assert.deepStrictEqual(logged, [`[hooks] mcp: PreToolUse plugin:policy:guard/check: ${code}`]);
  });
}

for (const claudeEvent of BUCKET_A_EVENTS) {
  test(`D-RG14-01: a ${claudeEvent} hook sends a field of its own event`, async () => {
    // arrange
    const { requests, run } = setup(() => Promise.resolve(textAnswer("")));

    // act
    await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
      fields: { input: { text: "${hook_event_name}" } },
    });

    // assert
    assert.deepStrictEqual(requests, [
      { version: 1, tool: "check", args: { text: claudeEvent }, server: "plugin_policy_guard" },
    ]);
  });
}

test("D-RG14-04: a hook that nobody answers is skipped, also with onFailure block", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { run } = setup(() => undefined);

  // act
  const decision = await run({ fields: { onFailure: "block" } });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: unanswered"]);
});

test("D-RG17-13: a strict hook blocks when a loaded adapter does not answer", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { run } = setup(() => undefined, "/project", [adapterCommand()]);

  // act
  const decision = await run({ fields: { onFailure: "block" } });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: `[plugin:policy:guard/check]: failed; blocking because onFailure is "block"${TAIL}\nThe call to the MCP server failed.${DETAILS}`,
    suppressOriginalPrompt: true,
  });
  assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: unanswered"]);
});

test("D-RG17-13: a hook without onFailure reports that a loaded adapter does not answer", async () => {
  // arrange
  const { run } = setup(() => undefined, "/project", [adapterCommand()]);

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "mcp", error: "The call to the MCP server failed." },
  });
});

test("D-RG14-03: a denial that arrives after the timeout changes nothing", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  let settle!: (answer: unknown) => void;
  const call = new Promise((resolve) => {
    settle = resolve;
  });
  const { run } = setup(() => call);
  const decision = await run({ fields: { timeout: 0.01 } });

  // act
  settle(textAnswer(DENIAL));
  await nextTurn();

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "mcp", error: "Hook cancelled" },
  });
  assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: timeout"]);
});

for (const { name, late } of [
  { name: "a denial", late: () => textAnswer(DENIAL) },
  { name: "an approval", late: () => textAnswer(DENIAL.replace("deny", "allow")) },
  {
    name: "a rejection",
    late: () => {
      throw new Error("private-detail");
    },
  },
]) {
  test(`D-RG14-05: ${name} that arrives after a strict guard's timeout changes nothing`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const logged = captureDebugLog(t);
    let answer!: () => void;
    const call = new Promise<void>((resolve) => {
      answer = resolve;
    }).then(late);
    const { requests, run } = setup(() => call);
    const pending = run({ fields: { timeout: 1, onFailure: "block" } });
    t.mock.timers.tick(1000);
    const decision = await pending;

    // act
    answer();
    await nextTurn();

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason: `[plugin:policy:guard/check]: timed out; blocking because onFailure is "block"${TAIL}`,
      suppressOriginalPrompt: true,
    });
    assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: timeout"]);
    assert.strictEqual(requests.length, 1);
  });
}

const CUT_ANSWER = {
  ok: true,
  result: {
    content: [{ type: "text", text: "private-detail, see /tmp/pi-mcp-adapter/private.txt" }],
    details: {
      mcpResult: { omitted: true },
      outputGuard: { truncated: true, fullOutputPath: "/tmp/pi-mcp-adapter/private.txt" },
    },
  },
};
const CUT_ANSWER_LINE =
  'MCP tool "check" on server "plugin:policy:guard" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.';

for (const onFailure of ["continue", "block"]) {
  test(`D-RG14-05: a guard whose answer the adapter cut refuses and names no file, with onFailure ${onFailure}`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { run } = setup(() => Promise.resolve(CUT_ANSWER));

    // act
    const decision = await run({
      origin: { kind: "skill", skill: "check", start: 1, group: 0, handler: 0 },
      fields: { onFailure },
    });

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason: `a PreToolUse mcp_tool hook could not run (${CUT_ANSWER_LINE}); refusing rather than skipping that gate`,
    });
    assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: no_text"]);
  });
}

for (const { onFailure, outcome } of [
  {
    onFailure: "continue",
    outcome: { kind: "noop", failure: { kind: "mcp", error: CUT_ANSWER_LINE } },
  },
  {
    onFailure: "block",
    outcome: {
      kind: "block",
      reason: `[plugin:policy:guard/check]: failed; blocking because onFailure is "block"${TAIL}\nThe call to the MCP server failed.${DETAILS}`,
      suppressOriginalPrompt: true,
    },
  },
]) {
  test(`D-RG14-05: a PostToolUse hook whose answer the adapter cut fails and names no file, with onFailure ${onFailure}`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { run } = setup(() => Promise.resolve(CUT_ANSWER));

    // act
    const decision = await run({
      claudeEvent: "PostToolUse",
      event: EVENTS.PostToolUse,
      fields: { onFailure },
    });

    // assert
    assert.deepStrictEqual(decision, outcome);
    assert.deepStrictEqual(logged, ["[hooks] mcp: PostToolUse plugin:policy:guard/check: no_text"]);
  });
}

test("D-RG14-05: a name that names no server is not connected, and no server is asked", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

  // act
  const decision = await run({ fields: { server: "plugin:policy:ghost" } });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "mcp", error: "MCP server 'plugin:policy:ghost' not connected" },
  });
  assert.deepStrictEqual(requests, []);
  assert.deepStrictEqual(logged, [
    "[hooks] mcp: PreToolUse plugin:policy:ghost/check: unknown_server",
  ]);
});

for (const { onFailure, outcome } of [
  {
    onFailure: "continue",
    outcome: {
      kind: "noop",
      failure: { kind: "mcp", error: "The call to the MCP server failed." },
    },
  },
  {
    onFailure: "block",
    outcome: {
      kind: "block",
      reason: `[plugin:policy:guard/check]: failed; blocking because onFailure is "block"${TAIL}\nThe call to the MCP server failed.${DETAILS}`,
      suppressOriginalPrompt: true,
    },
  },
]) {
  test(`D-RG14-03: an input that cannot be filled fails and asks no server, with onFailure ${onFailure}`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

    // act
    const decision = await run({
      fields: { input: { text: "${tool_input}" }, onFailure },
      event: { ...EVENT, input: { command: 1n } },
    });

    // assert
    assert.deepStrictEqual(decision, outcome);
    assert.deepStrictEqual(requests, []);
    assert.deepStrictEqual(logged, [
      "[hooks] mcp: PreToolUse plugin:policy:guard/check: no_payload",
    ]);
  });
}

for (const onFailure of ["block", "bogus", null]) {
  test(`D-RG14-05: a guard with onFailure ${JSON.stringify(onFailure)} blocks with no text of the server`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { run } = setup(() =>
      Promise.resolve({ ok: false, error: new Error("private-detail: disk full") }),
    );

    // act
    const decision = await run({ fields: { onFailure } });

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason: `[plugin:policy:guard/check]: failed; blocking because onFailure is "block"${TAIL}\nThe call to the MCP server failed.${DETAILS}`,
      suppressOriginalPrompt: true,
    });
    assert.deepStrictEqual(logged, [
      "[hooks] mcp: PreToolUse plugin:policy:guard/check: unrecognized_error",
    ]);
  });
}

test("D-RG14-05: a strict guard's block shows no credential that its server name holds", async () => {
  // arrange
  const { run } = setup(() =>
    Promise.resolve({ ok: false, error: new Error("MCP tool call failed: server_not_found") }),
  );

  // act
  const decision = await run({
    fields: { server: "https://user:hunter2@mcp.test/guard", onFailure: "block" },
  });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: `[https://***@mcp.test/guard/check]: failed; blocking because onFailure is "block"${TAIL}\nMCP server 'https://***@mcp.test/guard' not connected`,
    suppressOriginalPrompt: true,
  });
});

for (const claudeEvent of BUCKET_A_EVENTS) {
  test(`D-RG14-03: a failed ${claudeEvent} hook with no onFailure blocks nothing`, async () => {
    // arrange
    const { run } = setup(() =>
      Promise.resolve({ ok: false, error: new Error("MCP tool call failed: tool_error") }),
    );

    // act
    const { postCompactRun: _line, ...decision } = await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
    });

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "mcp", error: "The MCP tool returned an error." },
    });
  });
}

const NO_OUTPUT_BLOCK = {
  kind: "block",
  reason: `[plugin:policy:guard/check]: failed; blocking because onFailure is "block"${TAIL}\nThe MCP tool's answer is not a hook's JSON output, {} or empty.${DETAILS}`,
  suppressOriginalPrompt: true,
};
const PLAIN_ANSWER_OUTCOMES: Readonly<Record<BucketAEvent, object>> = {
  PreToolUse: NO_OUTPUT_BLOCK,
  UserPromptSubmit: NO_OUTPUT_BLOCK,
  UserPromptExpansion: NO_OUTPUT_BLOCK,
  SessionStart: { kind: "mutate", additionalContext: "looks fine" },
  PreModelSwitch: { kind: "noop" },
  PostModelSwitch: { kind: "mutate", additionalContext: "looks fine" },
  PostToolUse: { kind: "noop" },
  PostToolUseFailure: { kind: "noop" },
  PreCompact: { kind: "mutate", compactionInstructions: "looks fine" },
  PostCompact: { kind: "noop", postCompactRun: { succeeded: true, output: "looks fine" } },
  SessionEnd: { kind: "noop" },
  Stop: { kind: "noop" },
  StopFailure: { kind: "noop" },
  SubagentStart: { kind: "noop" },
  SubagentStop: { kind: "noop" },
  WorktreeCreate: { kind: "mutate", worktreePath: "looks fine" },
  PostToolBatch: { kind: "noop" },
  Interrupt: { kind: "noop" },
  PermissionRequest: { kind: "noop" },
  Notification: { kind: "noop" },
  FileChanged: { kind: "noop" },
  InstructionsLoaded: { kind: "noop" },
  PreSkillShellCommand: { kind: "noop" },
};

for (const claudeEvent of BUCKET_A_EVENTS) {
  test(`D-RG14-03: a plain answer of a strict ${claudeEvent} hook ends as the event reads it`, async () => {
    // arrange
    const { run } = setup(() => Promise.resolve(textAnswer("looks fine")));

    // act
    const decision = await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
      fields: { onFailure: "block" },
    });

    // assert
    assert.deepStrictEqual(decision, PLAIN_ANSWER_OUTCOMES[claudeEvent]);
  });
}

for (const { claudeEvent, onFailure, code, answer, line } of [
  {
    claudeEvent: "PreToolUse",
    onFailure: "bogus",
    code: "no_output",
    answer: "private-detail",
    line: "The MCP tool's answer is not a hook's JSON output, {} or empty.",
  },
  {
    claudeEvent: "PreToolUse",
    onFailure: null,
    code: "invalid_output",
    answer: '{"decision":"private-detail"}',
    line: "The MCP tool's answer looks like JSON, but is not a valid hook output.",
  },
  {
    claudeEvent: "PostToolUse",
    onFailure: "block",
    code: "invalid_output",
    answer: '{"systemMessage":"private-detail","continue":"yes"}',
    line: "The MCP tool's answer looks like JSON, but is not a valid hook output.",
  },
] as const) {
  test(`D-RG14-03: a ${claudeEvent} hook with onFailure ${JSON.stringify(onFailure)} fails with ${code} and no text of the server`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { run } = setup(() => Promise.resolve(textAnswer(answer)));

    // act
    const decision = await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
      fields: { onFailure },
    });

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason: `[plugin:policy:guard/check]: failed; blocking because onFailure is "block"${TAIL}\n${line}${DETAILS}`,
      suppressOriginalPrompt: true,
    });
    assert.deepStrictEqual(logged, [
      `[hooks] mcp: ${claudeEvent} plugin:policy:guard/check: ${code}`,
    ]);
  });
}

for (const { answer, outcome } of [
  { answer: "{}", outcome: { kind: "noop" } },
  { answer: DENIAL, outcome: { kind: "block", reason: "policy denied" } },
]) {
  test(`D-RG14-03: a strict guard's answer ${answer} decides as it says`, async () => {
    // arrange
    const { run } = setup(() => Promise.resolve(textAnswer(answer)));

    // act
    const decision = await run({ fields: { onFailure: "block" } });

    // assert
    assert.deepStrictEqual(decision, outcome);
  });
}

test("reports an invalid answer without blocking a permissive MCP hook", async () => {
  // arrange
  const { run } = setup(() => Promise.resolve(textAnswer('{"decision":"maybe"}')));

  // act
  const decision = await run({ fields: { onFailure: "continue" } });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: {
      kind: "mcp",
      error: "The MCP tool's answer looks like JSON, but is not a valid hook output.",
    },
  });
});

for (const answer of ["looks fine", '{"foo":1}']) {
  test(`D-CF5-18: a guard without onFailure lets the answer ${answer} pass`, async () => {
    // arrange
    const { run } = setup(() => Promise.resolve(textAnswer(answer)));

    // act
    const decision = await run({ fields: { onFailure: "continue" } });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
  });
}

for (const claudeEvent of ["Stop", "SubagentStop"] as const) {
  test(`D-RG14-03: a strict ${claudeEvent} hook whose tool reports an error blocks nothing`, async () => {
    // arrange
    const { run } = setup(() =>
      Promise.resolve({ ok: false, error: new Error("MCP tool call failed: tool_error") }),
    );

    // act
    const decision = await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
      fields: { onFailure: "block" },
    });

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "mcp", error: "The MCP tool returned an error." },
    });
  });
}

for (const claudeEvent of ["PreToolUse", "UserPromptSubmit", "UserPromptExpansion"] as const) {
  test(`D-RG14-05: a ${claudeEvent} hook with an input of 257 levels blocks and asks no server`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { requests, run } = setup(() => Promise.resolve(textAnswer("")));

    // act
    const decision = await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
      fields: { input: DEEP_INPUT, onFailure: "continue" },
    });

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason: `Blocked, and retrying will not help. ${TOO_DEEP}\nThis hook comes from the policy@fixtures plugin.`,
      suppressOriginalPrompt: true,
    });
    assert.deepStrictEqual(requests, []);
    assert.deepStrictEqual(logged, [
      `[hooks] mcp: ${claudeEvent} plugin:policy:guard/check: too_deep`,
    ]);
  });
}

for (const claudeEvent of [
  "SessionStart",
  "PostToolUse",
  "PostToolUseFailure",
  "PreCompact",
  "SessionEnd",
  "Stop",
  "StopFailure",
  "PreModelSwitch",
  "PostModelSwitch",
  "SubagentStart",
  "SubagentStop",
  "Notification",
] as const) {
  test(`D-RG14-05: a ${claudeEvent} hook with an input of 257 levels only writes one debug line`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

    // act
    const decision = await run({
      claudeEvent,
      event: EVENTS[claudeEvent],
      fields: { input: DEEP_INPUT, onFailure: "block" },
    });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(requests, []);
    assert.deepStrictEqual(logged, [
      `[hooks] mcp: ${claudeEvent} plugin:policy:guard/check: too_deep`,
    ]);
  });
}

test("D-RG14-05: a PostCompact hook with an input of 257 levels reads as failed after /compact", async () => {
  // arrange
  const { requests, run } = setup(() => Promise.resolve(textAnswer("")));

  // act
  const decision = await run({
    claudeEvent: "PostCompact",
    event: EVENTS.PostCompact,
    fields: { input: DEEP_INPUT, onFailure: "block" },
  });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    postCompactRun: { succeeded: false, output: TOO_DEEP },
  });
  assert.deepStrictEqual(requests, []);
});

test("D-RG14-05: a skill's guard with an input of 257 levels refuses, whatever server it names", async () => {
  // arrange
  const { run } = setup(() => Promise.resolve(textAnswer("")));

  // act
  const decision = await run({
    origin: { kind: "skill", skill: "check", start: 1, group: 0, handler: 0 },
    fields: { input: DEEP_INPUT, server: "plugin:policy:ghost" },
  });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: `Blocked, and retrying will not help. ${TOO_DEEP}`,
    suppressOriginalPrompt: true,
  });
});

test("shows no credential that a hook's server name holds", async () => {
  // arrange
  const { run } = setup(() =>
    Promise.resolve({ ok: false, error: new Error("MCP tool call failed: server_not_found") }),
  );

  // act
  const decision = await run({
    claudeEvent: "PostCompact",
    event: EVENTS.PostCompact,
    fields: { server: "https://user:hunter2@mcp.test/guard" },
  });

  // assert
  const error = "MCP server 'https://***@mcp.test/guard' not connected";
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "mcp", error },
    postCompactRun: { succeeded: false, output: error },
  });
});

for (const { name, source, answer, event } of [
  {
    name: "a plain text",
    source: "stdout",
    answer: "x".repeat(12_000),
    event: "UserPromptSubmit",
  },
  {
    name: "the context of a JSON answer",
    source: "additionalContext",
    answer: JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "x".repeat(12_000) },
    }),
    event: "PreToolUse",
  },
] as const) {
  test(`saves ${name} over the limit and gives the model its head`, async (t) => {
    // arrange
    const { agentDir, cwd } = await createHermeticEnvironment(t, "mcp-tool-context-");
    const { run } = setup(() => Promise.resolve(textAnswer(answer)), cwd);

    // act
    const decision = await run({ claudeEvent: event });

    // assert
    const directory = join(agentDir, "pi-claude-marketplace", "data", "_shared", "hook-output");
    const [file, ...others] = await readdir(directory);
    assert.deepStrictEqual(others, []);
    assert.ok(file);
    assert.match(file, new RegExp(`^hook-[a-f0-9-]+-${source}\\.txt$`, "u"));
    assert.strictEqual(await readFile(join(directory, file), "utf8"), "x".repeat(12_000));
    assert.deepStrictEqual(decision, {
      kind: "mutate",
      additionalContext: [
        "<persisted-output>",
        `Output too large (11.7KB). Full output saved to: ${join(directory, file)}`,
        "",
        "Preview (first 2KB):",
        "x".repeat(2000),
        "...",
        "</persisted-output>",
      ].join("\n"),
    });
  });
}

test("D-RG14-01: hooks that change while a large context is saved leave no decision", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "mcp-tool-stale-");
  const { run, runtime } = setup(() => Promise.resolve(textAnswer("x".repeat(12_000))), cwd);
  const pending = run({ claudeEvent: "UserPromptSubmit" });
  await nextTurn();

  // act
  runtime.advanceGeneration();
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("gives the head of a large context and no private path when saving fails", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "mcp-tool-private-path-");
  const shared = join(agentDir, "pi-claude-marketplace", "data", "_shared");
  await mkdir(shared, { recursive: true });
  await writeFile(join(shared, "hook-output"), "existing");
  const { run } = setup(() => Promise.resolve(textAnswer("x".repeat(12_000))), cwd);

  // act
  const decision = await run({ claudeEvent: "UserPromptSubmit" });

  // assert
  const marker =
    "\n\n[Hook stdout truncated at 10000 chars \u2014 persist-to-disk failed: Cannot save MCP tool hook output]";
  assert.deepStrictEqual(decision, {
    kind: "mutate",
    additionalContext: "x".repeat(10_000 - marker.length) + marker,
  });
});

// D-FCH-02: a foreground child at `/elsewhere` of a main session at
// `projectFolder`. The main session has pi-mcp-adapter, which gives `answer`.
// The child has neither the adapter nor an answer of its own.
function setupForeground(answer: () => unknown, projectFolder = "/project") {
  const { pi } = makeMockPi([], [adapterCommand()]);
  const mainRequests: unknown[] = [];
  let main: HooksHost | undefined = { pi, ctx: makeCtx(projectFolder).ctx };
  pi.events.on(CHANNEL, (request) => {
    mainRequests.push({ ...(request as object) });
    (request as { result?: unknown }).result = answer();
  });
  const runtime = createHooksRuntime({
    foreground: {
      root: { sessionId: "main-session", transcriptPath: "/sessions/main.jsonl" },
      projectFolder,
      claudeAgent: () => "Explore",
      host: () => main,
      isOpen: () => true,
      marks: { started: false, ended: false },
      ended: new AbortController().signal,
    },
  });
  const { requests: childRequests, run } = setup(() => undefined, "/elsewhere", [], runtime);
  return {
    childRequests,
    closeMain: () => {
      main = undefined;
    },
    mainRequests,
    run,
    runtime,
  };
}

test("D-FCH-02: an MCP tool hook of a foreground child asks the main session's adapter", async () => {
  // arrange
  const { childRequests, mainRequests, run } = setupForeground(() =>
    Promise.resolve(textAnswer(DENIAL)),
  );

  // act
  const decision = await run({ fields: { input: { text: "${tool_input.command}" } } });

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "policy denied" });
  assert.deepStrictEqual(mainRequests, [
    { version: 1, tool: "check", args: { text: "date" }, server: "plugin_policy_guard" },
  ]);
  assert.deepStrictEqual(childRequests, []);
});

test("D-FCH-02: a foreground child's MCP tool hook fails when the main session's adapter does not answer", async () => {
  // arrange
  const { run } = setupForeground(() => undefined);

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "mcp", error: "The call to the MCP server failed." },
  });
});

test("D-FCH-02: once the main session closed, a foreground child's MCP tool hook asks its own bus and is skipped", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { childRequests, closeMain, mainRequests, run } = setupForeground(() =>
    Promise.resolve(textAnswer(DENIAL)),
  );
  closeMain();

  // act
  const decision = await run({ fields: { onFailure: "block" } });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(mainRequests, []);
  assert.strictEqual(childRequests.length, 1);
  assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: unanswered"]);
});

test("D-FCH-02: a foreground child reads nothing of a main session that closes during an MCP tool call", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { closeMain, run } = setupForeground(() => {
    closeMain();
    return undefined;
  });

  // act
  const decision = await run({ fields: { onFailure: "block" } });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(logged, ["[hooks] mcp: PreToolUse plugin:policy:guard/check: unanswered"]);
});

for (const { title, change } of [
  {
    title: "the child's hooks load again",
    change: (runtime: ReturnType<typeof createHooksRuntime>) => {
      runtime.advanceGeneration();
    },
  },
  {
    title: "Pi no longer trusts the main session's project",
    change: (runtime: ReturnType<typeof createHooksRuntime>) => {
      runtime.recordProjectTrust("/project", false);
    },
  },
]) {
  test(`D-FCH-02: an answer to a foreground child's MCP tool hook decides nothing once ${title}`, async () => {
    // arrange
    const { mainRequests, run, runtime } = setupForeground(() => nextTurn(textAnswer(DENIAL)));
    runtime.recordProjectTrust("/project", true);
    const pending = run({ scope: "project" });

    // act
    change(runtime);
    const decision = await pending;

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.strictEqual(mainRequests.length, 1);
  });
}

test("D-FCH-02: a foreground child's project MCP tool hook saves its long context in the main session's project", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "mcp-tool-foreground-");
  const context = JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "x".repeat(12_000) },
  });
  const { run, runtime } = setupForeground(() => Promise.resolve(textAnswer(context)), cwd);
  runtime.recordProjectTrust(cwd, true);

  // act
  await run({ scope: "project" });

  // assert
  const directory = join(cwd, ".pi", "pi-claude-marketplace", "data", "_shared", "hook-output");
  assert.strictEqual((await readdir(directory)).length, 1);
});

test("an MCP guard sees the embedded command and can deny it", async () => {
  // arrange
  const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

  // act
  const decision = await run({
    claudeEvent: "PreSkillShellCommand",
    event: EVENTS.PreSkillShellCommand,
    fields: { input: { text: "${command_name}: ${tool_input.command}" } },
  });

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "policy denied" });
  assert.deepStrictEqual(requests, [
    {
      version: 1,
      tool: "check",
      args: { text: "demo:status: date" },
      server: "plugin_policy_guard",
    },
  ]);
});
