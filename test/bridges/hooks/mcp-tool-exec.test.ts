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
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../../platform/mock-pi.ts";

import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";
const EVENT = {
  type: "tool_call",
  toolName: "bash",
  toolCallId: "example-call",
  input: { command: "date" },
};
const DENIAL = JSON.stringify({
  hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "policy denied" },
});

function textAnswer(...texts: string[]) {
  return { ok: true, result: { content: texts.map((text) => ({ type: "text", text })) } };
}

// One hook that names the server `guard` of its own plugin, and a bus on which
// `answer` stands in for pi-mcp-adapter.
function setup(answer: () => unknown, cwd = "/project") {
  const { pi } = makeMockPi([]);
  const requests: unknown[] = [];
  pi.events.on(CHANNEL, (request) => {
    requests.push({ ...(request as object) });
    (request as { result?: unknown }).result = answer();
  });
  const runtime = createHooksRuntime();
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
  const { run } = setup(() =>
    Promise.resolve({
      ok: true,
      result: {
        content: [
          { type: "text", text: "first" },
          { type: "image", text: "picture" },
          { type: "text", text: "second" },
        ],
      },
    }),
  );

  // act
  const decision = await run({ claudeEvent: "UserPromptSubmit" });

  // assert
  assert.deepStrictEqual(decision, { kind: "mutate", additionalContext: "first\nsecond" });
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
  test(`D-RG14-01: an answer that arrives after ${name} decides nothing`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { ctx, run, runtime } = setup(() => nextTurn(textAnswer(DENIAL)));
    runtime.recordProjectTrust("/project", true);
    const pending = run({ scope: "project" });

    // act
    change({ ctx, runtime });
    const decision = await pending;

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(logged, []);
  });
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

for (const { code, answer, fields } of [
  { code: "timeout", answer: () => new Promise(() => undefined), fields: { timeout: 0.01 } },
  { code: "unanswered", answer: () => undefined, fields: {} },
  {
    code: "tool_error",
    answer: () =>
      Promise.resolve({ ok: false, error: new Error("MCP tool call failed: tool_error") }),
    fields: {},
  },
  {
    code: "unrecognized_error",
    answer: () => Promise.resolve({ ok: false, error: new Error("secret-token") }),
    fields: {},
  },
]) {
  test(`D-RG14-03: a call that ends with ${code} decides nothing and writes one debug line`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { run } = setup(answer);

    // act
    const decision = await run({ fields });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(
      logged.map((line) => line.replace(/^.*mcp: /u, "")),
      [`PreToolUse plugin:policy:guard/check: ${code}`],
    );
  });
}

for (const { name, options, line } of [
  {
    name: "a name that names no server",
    options: { fields: { server: "plugin:policy:ghost" } },
    line: "PreToolUse plugin:policy:ghost/check: unknown_server",
  },
  {
    name: "an input of 257 levels",
    options: {
      fields: { input: JSON.parse('{"a":'.repeat(256) + "{}" + "}".repeat(256)) as unknown },
    },
    line: "PreToolUse plugin:policy:guard/check: too_deep",
  },
  {
    name: "an event whose value has no JSON text",
    options: {
      fields: { input: { text: "${tool_input}" } },
      event: { ...EVENT, input: { command: 1n } },
    },
    line: "PreToolUse plugin:policy:guard/check: no_payload",
  },
]) {
  test(`D-RG14-05: ${name} calls nothing and writes one debug line`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { requests, run } = setup(() => Promise.resolve(textAnswer(DENIAL)));

    // act
    const decision = await run(options);

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(requests, []);
    assert.deepStrictEqual(
      logged.map((text) => text.replace(/^.*mcp: /u, "")),
      [line],
    );
  });
}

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
    answer: JSON.stringify({ hookSpecificOutput: { additionalContext: "x".repeat(12_000) } }),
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
