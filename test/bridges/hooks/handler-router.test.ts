import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { describe, test, type TestContext } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";
import { mock, verify } from "strong-mock";

import {
  type HandlerExecutor,
  hookDedupeKey,
  routeHookHandler,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { RUNNABLE_HANDLER_TYPES } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../../platform/mock-pi.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { RunnableHandlerType } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts";
import type { HookHandlerEntry } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function routingEntry(pluginId: string, handlerDecl: HookHandlerEntry): RoutingEntry {
  return {
    scope: "user",
    marketplace: "router-catalog",
    pluginId,
    resolvedSource: asAbsolutePluginRoot(`/plugins/${pluginId}`),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl,
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

function toolCallEvent(): ToolCallEvent {
  return {
    type: "tool_call",
    toolCallId: "router-call",
    toolName: "bash",
    input: { command: "printf router" },
  };
}

/** Collects the OBS-01 debug lines of a case, restoring the flag after. */
function observeHookDebug(t: TestContext): () => string[] {
  const previous = {
    existed: Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG"),
    value: process.env.PI_CLAUDE_MARKETPLACE_DEBUG,
  };
  t.after(() => {
    if (previous.existed && previous.value !== undefined) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous.value;
    } else {
      Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnostics: string[] = [];
  t.mock.method(console, "error", (diagnostic: unknown) => {
    diagnostics.push(String(diagnostic));
  });
  return () => [...diagnostics];
}

describe("routeHookHandler", () => {
  test("routes an agent check through the child guard without an inline model request", async () => {
    // arrange
    const { ctx, pi, calls } = createPromptRegistry(piModel(false));
    const entry = {
      ...routingEntry("review", { type: "agent", prompt: "Check", model: "faux/faux-1" }),
      isCurrentRegistration: () => true,
    };

    // act
    const routed = await routeHookHandler(entry, toolCallEvent(), ctx, pi, createHooksRuntime());

    // assert
    assert.deepStrictEqual(routed, { kind: "noop", failure: { kind: "agent", cause: "guard" } });
    assert.deepStrictEqual(calls, []);
  });

  test("returns the session registry's prompt denial when no executor is given", async () => {
    // arrange
    const { ctx, pi, answer, calls } = createPromptRegistry(piModel(false));
    const entry = routingEntry("guard", { type: "prompt", prompt: "Check $ARGUMENTS" });
    answer.resolve({
      role: "assistant",
      content: [{ type: "text", text: '{"ok":false,"reason":"denied"}' }],
      stopReason: "stop",
      model: "faux-1",
      api: "faux",
      provider: "faux",
      timestamp: 1,
      usage: {
        input: 1,
        output: 2,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 3,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
    });

    // act
    const routed = await routeHookHandler(entry, toolCallEvent(), ctx, pi, createHooksRuntime());

    // assert
    assert.deepStrictEqual(routed, {
      kind: "block",
      reason: "denied",
      fromStderr: true,
      endsTurn: true,
    });
    assert.strictEqual(calls.length, 1);
  });

  test("returns the HTTP endpoint's decision when no executor is given", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "router-http-");
    const server = createServer((request, response) => {
      request.resume();
      response.end('{"decision":"block","reason":"denied by guard"}');
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server[Symbol.asyncDispose]());
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/`;
    const entry = routingEntry("guard", { type: "http", url });
    const ctx = { ...makeCtx(cwd).ctx, sessionManager: SessionManager.inMemory(cwd) };
    const runtime = createHooksRuntime();
    runtime.startSession(ctx.sessionManager, "startup");

    // act
    const routed = await routeHookHandler(entry, toolCallEvent(), ctx, undefined, runtime);

    // assert
    assert.deepStrictEqual(routed, { kind: "block", reason: "denied by guard" });
  });

  test("returns the MCP server's decision when no executor is given", async () => {
    // arrange
    const { ctx, pi } = createPromptRegistry(piModel(false));
    const entry = routingEntry("guard", { type: "mcp_tool", server: "guard", tool: "echo" });
    const content = [{ type: "text", text: '{"decision":"block","reason":"denied"}' }];
    pi.events.on("pi-mcp-adapter:runtime-tool-call:v1", (request) => {
      (request as { result?: unknown }).result = Promise.resolve({
        ok: true,
        result: { content, details: { mcpResult: { content } } },
      });
    });

    // act
    const routed = await routeHookHandler(entry, toolCallEvent(), ctx, pi, createHooksRuntime());

    // assert
    assert.deepStrictEqual(routed, { kind: "block", reason: "denied" });
  });

  for (const { outcome, result } of [
    { outcome: "block", result: { kind: "block", reason: "denied by guard" } },
    {
      outcome: "context",
      result: { kind: "noop", additionalContext: "guard context" },
    },
    {
      outcome: "input change",
      result: { kind: "mutate", permissionDecision: "allow", updatedInput: { command: "ls" } },
    },
    {
      outcome: "failure",
      result: { kind: "noop", failure: { kind: "exit", stderr: "guard failed\n" } },
    },
    { outcome: "noop", result: { kind: "noop" } },
  ] satisfies ReadonlyArray<{ outcome: string; result: HookExecResult }>) {
    test(`HTYP-02: returns the command executor's ${outcome} result unchanged`, async (t) => {
      // arrange
      const entry = routingEntry("guard-plugin", { type: "command", command: "guard" });
      const event = toolCallEvent();
      const ctx = mock<ExtensionContext>({ name: "ctx" });
      const pi = mock<ExtensionAPI>({ name: "pi" });
      const runtime = createHooksRuntime();
      const command = t.mock.fn<HandlerExecutor>(() => Promise.resolve(result));

      // act
      const routed = await routeHookHandler(entry, event, ctx, pi, runtime, {
        command,
        http: () => assert.fail("unexpected HTTP dispatch"),
        mcp_tool: () => assert.fail("unexpected MCP tool dispatch"),
        prompt: () => assert.fail("unexpected prompt dispatch"),
        agent: () => assert.fail("unexpected agent dispatch"),
      });

      // assert
      assert.strictEqual(routed, result);
      assert.deepStrictEqual(
        command.mock.calls.map((call) => call.arguments),
        [[entry, event, ctx, pi, runtime]],
      );
      verify(ctx);
      verify(pi);
    });
  }

  for (const type of RUNNABLE_HANDLER_TYPES) {
    test(`HTYP-01: routes a ${type} hook to the executor of its type`, async () => {
      // arrange
      const ran: string[] = [];
      const { ctx } = makeCtx("/project");
      const statuses = new Map<string, string>();
      ctx.ui.setStatus = (key, text) => {
        if (text === undefined) {
          statuses.delete(key);
        } else {
          statuses.set(key, text);
        }
      };

      const recordAs =
        (name: string): HandlerExecutor =>
        () => {
          assert.deepStrictEqual([...statuses.values()], ["Reviewing"]);
          ran.push(name);
          return Promise.resolve({ kind: "noop" });
        };

      const executors = {
        command: recordAs("command"),
        http: recordAs("http"),
        mcp_tool: recordAs("mcp_tool"),
        prompt: recordAs("prompt"),
        agent: recordAs("agent"),
      } satisfies Record<RunnableHandlerType, HandlerExecutor>;
      const declarations = {
        command: { type: "command", command: "guard" },
        http: { type: "http", url: "http://127.0.0.1/" },
        mcp_tool: { type: "mcp_tool", server: "guard", tool: "echo" },
        prompt: { type: "prompt", prompt: "Check" },
        agent: { type: "agent", prompt: "Check" },
      };
      const entry = routingEntry("typed-plugin", {
        ...declarations[type],
        statusMessage: "Reviewing",
      });

      // act
      await routeHookHandler(
        entry,
        toolCallEvent(),
        ctx,
        undefined,
        createHooksRuntime(),
        executors,
      );

      // assert
      assert.deepStrictEqual(ran, [type]);
      assert.strictEqual(statuses.size, 0);
    });
  }

  test("HTYP-01: runs no executor for a hook of a type it cannot run and logs the type", async (t) => {
    // arrange
    const readDiagnostics = observeHookDebug(t);
    const entry = routingEntry("tool-plugin", { type: "future_type" });
    const ctx = mock<ExtensionContext>({ name: "ctx" });
    const command = t.mock.fn<HandlerExecutor>(() => Promise.resolve({ kind: "noop" }));

    // act
    const routed = await routeHookHandler(
      entry,
      toolCallEvent(),
      ctx,
      undefined,
      createHooksRuntime(),
      {
        command,
        http: () => assert.fail("unexpected HTTP dispatch"),
        mcp_tool: () => assert.fail("unexpected MCP tool dispatch"),
        prompt: () => assert.fail("unexpected prompt dispatch"),
        agent: () => assert.fail("unexpected agent dispatch"),
      },
    );

    // assert
    assert.deepStrictEqual(routed, { kind: "noop" });
    assert.deepStrictEqual(readDiagnostics(), [
      '[hooks] routeHookHandler: no executor for handler type "future_type" on tool-plugin/PreToolUse; skipping',
    ]);
    assert.strictEqual(command.mock.callCount(), 0);
    verify(ctx);
  });

  test("HTYP-01: runs a command hook with the command executor when none is given", async (t) => {
    // arrange
    const readDiagnostics = observeHookDebug(t);
    const entry = routingEntry("background-plugin", {
      type: "command",
      command: "guard",
      async: true,
    });

    // act
    const routed = await routeHookHandler(
      entry,
      toolCallEvent(),
      mock<ExtensionContext>({ name: "ctx" }),
      undefined,
      createHooksRuntime(),
    );

    // assert
    assert.deepStrictEqual(routed, { kind: "noop" });
    assert.deepStrictEqual(readDiagnostics(), [
      "[hooks] async-rewake: pi missing on async dispatch (background-plugin/PreToolUse); skipping spawn",
    ]);
  });
});

describe("hookDedupeKey", () => {
  for (const type of ["prompt", "agent"]) {
    for (const { plugin, fields, key } of [
      { plugin: "demo", fields: {}, key: `["/plugins/demo","${type}","Check",null,""]` },
      {
        plugin: "demo",
        fields: { timeout: 1, continueOnBlock: true },
        key: `["/plugins/demo","${type}","Check",null,""]`,
      },
      { plugin: "other", fields: {}, key: `["/plugins/other","${type}","Check",null,""]` },
      {
        plugin: "demo",
        fields: { prompt: "Ask" },
        key: `["/plugins/demo","${type}","Ask",null,""]`,
      },
      {
        plugin: "demo",
        fields: { model: "faux/guard" },
        key: `["/plugins/demo","${type}","Check","faux/guard",""]`,
      },
      {
        plugin: "demo",
        fields: { if: "Bash(ls)" },
        key: `["/plugins/demo","${type}","Check",null,"Bash(ls)"]`,
      },
    ]) {
      test(`keys the ${type} of ${plugin} with ${JSON.stringify(fields)} by root, rule, model and condition`, () => {
        // arrange
        const entry = routingEntry(plugin, { type, prompt: "Check", ...fields });

        // act
        const dedupeKey = hookDedupeKey(entry);

        // assert
        assert.strictEqual(dedupeKey, key);
      });
    }
  }

  for (const { fields, key } of [
    { fields: {}, key: '["/plugins/demo","http","http://LOCALHOST:80/guard?q=%41",""]' },
    {
      fields: { if: "Bash(ls)", headers: { "X-Check": "last" }, timeout: 5 },
      key: '["/plugins/demo","http","http://LOCALHOST:80/guard?q=%41","Bash(ls)"]',
    },
  ]) {
    test(`keys HTTP by root, type, raw URL and condition with ${JSON.stringify(fields)}`, () => {
      // arrange
      const entry = routingEntry("demo", {
        type: "http",
        url: "http://LOCALHOST:80/guard?q=%41",
        ...fields,
      });

      // act
      const dedupeKey = hookDedupeKey(entry);

      // assert
      assert.strictEqual(dedupeKey, key);
    });
  }

  for (const { fields, key } of [
    { fields: {}, key: String.raw`["/plugins/demo","mcp_tool","guard","echo","{}",""]` },
    { fields: { input: {} }, key: String.raw`["/plugins/demo","mcp_tool","guard","echo","{}",""]` },
    {
      fields: { timeout: 5, onFailure: "block", async: true },
      key: String.raw`["/plugins/demo","mcp_tool","guard","echo","{}",""]`,
    },
    {
      fields: { input: { a: 1, b: 2 } },
      key: String.raw`["/plugins/demo","mcp_tool","guard","echo","{\"a\":1,\"b\":2}",""]`,
    },
    {
      fields: { input: { b: 2, a: 1 } },
      key: String.raw`["/plugins/demo","mcp_tool","guard","echo","{\"b\":2,\"a\":1}",""]`,
    },
    {
      fields: { server: "plugin:demo:guard", tool: "check", if: "Bash(ls)" },
      key: String.raw`["/plugins/demo","mcp_tool","plugin:demo:guard","check","{}","Bash(ls)"]`,
    },
  ]) {
    test(`D-RG14-05: keys an MCP tool hook with ${JSON.stringify(fields)} by root, server, tool, input text and condition`, () => {
      // arrange
      const entry = routingEntry("demo", {
        type: "mcp_tool",
        server: "guard",
        tool: "echo",
        ...fields,
      });

      // act
      const dedupeKey = hookDedupeKey(entry);

      // assert
      assert.strictEqual(dedupeKey, key);
    });
  }

  for (const { fields, key } of [
    {
      fields: {},
      key: '["/plugins/demo","command","bash","guard",null,""]',
    },
    {
      fields: { shell: "powershell" },
      key: '["/plugins/demo","command","powershell","guard",null,""]',
    },
    {
      fields: { args: ["--strict", "x"] },
      key: '["/plugins/demo","command","bash","guard",["--strict","x"],""]',
    },
    {
      fields: { if: "Bash(git *)" },
      key: '["/plugins/demo","command","bash","guard",null,"Bash(git *)"]',
    },
    {
      fields: { shell: "sh", args: [], if: "Bash(rm *)" },
      key: '["/plugins/demo","command","sh","guard",[],"Bash(rm *)"]',
    },
  ]) {
    test(`D-CF5-10: keys a command hook with ${JSON.stringify(fields)} by root, type, shell, command, arguments, and if`, () => {
      // arrange
      const entry = routingEntry("demo", { type: "command", command: "guard", ...fields });

      // act
      const dedupeKey = hookDedupeKey(entry);

      // assert
      assert.strictEqual(dedupeKey, key);
    });
  }

  test("D-CF5-10: leaves the timeout and the async fields out of a command hook's key", () => {
    // arrange
    const entry = routingEntry("demo", {
      type: "command",
      command: "guard",
      timeout: 5,
      async: true,
      onFailure: "block",
    });

    // act
    const dedupeKey = hookDedupeKey(entry);

    // assert
    assert.strictEqual(dedupeKey, '["/plugins/demo","command","bash","guard",null,""]');
  });

  test("HTYP-01: keys a hook of a type with no executor by its type, apart from command hooks", () => {
    // arrange
    const entry = routingEntry("demo", { type: "future_type" });

    // act
    const dedupeKey = hookDedupeKey(entry);

    // assert
    assert.strictEqual(dedupeKey, '["/plugins/demo","future_type","bash",null,null,""]');
  });
});

test("removes a hook's status even when the executor throws", async () => {
  // arrange
  const shown = new Map<string, string | undefined>();
  const ctx = makeCtx("/project").ctx;
  ctx.ui.setStatus = (key, text) => {
    shown.set(key, text);
  };

  const entry = routingEntry("review", { type: "command", statusMessage: "Checking" });
  const fail: HandlerExecutor = () => {
    assert.deepStrictEqual([...shown.values()], ["Checking"]);
    throw new Error("failed check");
  };

  // act
  const result = routeHookHandler(entry, toolCallEvent(), ctx, undefined, createHooksRuntime(), {
    command: fail,
    http: fail,
    agent: fail,
    prompt: fail,
    mcp_tool: fail,
  });

  // assert
  await assert.rejects(result, /failed check/u);
  assert.deepStrictEqual([...shown.values()], [undefined]);
});

test("a long first message gives the model a preview and the path to the whole message", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "router-initial-");
  const { ctx } = makeCtx(cwd);
  const entry = {
    ...routingEntry("welcome", { type: "command", command: "hello" }),
    scope: "project" as const,
    claudeEvent: "SessionStart" as const,
  };
  const text = "x".repeat(12_000);
  const answer: HandlerExecutor = () => Promise.resolve({ kind: "noop", initialUserMessage: text });
  const folder = join(cwd, ".pi", "pi-claude-marketplace", "data", "_shared", "hook-output");

  // act
  const outcome = await routeHookHandler(
    entry,
    { source: "startup" },
    ctx,
    undefined,
    createHooksRuntime(),
    {
      command: answer,
      http: answer,
      agent: answer,
      prompt: answer,
      mcp_tool: answer,
    },
  );

  // assert
  const names = await readdir(folder);
  const saved = join(folder, names[0] ?? "");
  assert.deepStrictEqual(
    names.map((name) => name.replace(/^hook-[a-f0-9-]+-/u, "")),
    ["initialUserMessage.txt"],
  );
  assert.strictEqual(await readFile(saved, "utf8"), text);
  assert.deepStrictEqual(outcome, {
    kind: "noop",
    initialUserMessage:
      "<persisted-output>\nOutput too large (11.7KB). Full output saved to: " +
      saved +
      "\n\nPreview (first 2KB):\n" +
      "x".repeat(2_000) +
      "\n...\n</persisted-output>",
  });
});

test("a prompt hook names the session without terminal controls", async (t) => {
  // arrange
  const { pi } = makeMockPi([]);
  const rename = t.mock.fn<(name: string) => void>();
  pi.setSessionName = rename;
  const { ctx } = makeCtx("/project");
  const entry = {
    ...routingEntry("review", { type: "command", command: "title" }),
    claudeEvent: "UserPromptSubmit" as const,
  };
  const answer: HandlerExecutor = () =>
    Promise.resolve({ kind: "noop", sessionTitle: "Review\x1b[31m now" });

  // act
  await routeHookHandler(entry, { text: "test" }, ctx, pi, createHooksRuntime(), {
    command: answer,
    http: answer,
    agent: answer,
    prompt: answer,
    mcp_tool: answer,
  });

  // assert
  assert.deepStrictEqual(
    rename.mock.calls.map((call) => call.arguments),
    [["Review now"]],
  );
});

for (const [mode, terminalSequence, allowed, event] of [
  ["tui", "\u001b]0;Ignored\u0007", false, "InstructionsLoaded"],
  ["tui", "\u001b]0;Build\u0007", true],
  ["tui", "\u001b]2;Review\u001b\\", true],
  ["tui", "\u0007\u001b]1;Icon\u0007\u001b]9;Done\u0007", true],
  ["tui", "\u001b]99;;Kitty\u0007\u001b]777;notify;Done\u0007", true],
  ["tui", "\u001b]9;4;1;50\u0007", true],
  ["tui", "\u001b]9;4;0;\u0007", true],
  ["tui", "\u001b]9;4;3\u0007", true],
  ["tui", "\u001b]9;6;bad\u0007", false],
  ["tui", "\u001b]9;4;1;50;bad\u0007", false],
  ["tui", "\u001b]2;Initial\u0007\u001b]52;c;bad\u0007", false],
  ["tui", "\u001b]0;bad\u009b1m\u0007", false],
  ["tui", "\u001b]0;unfinished", false],
  ["tui", "\u001b]52;c;private\u0007", false],
  ["tui", "\u0007\u001b[2J", false],
  ["rpc", "\u001b]0;Build\u0007", false],
  ["tui", "\u0007", "failure"],
] as const) {
  test(
    "terminal operations in " +
      mode +
      " validate the whole field " +
      JSON.stringify(terminalSequence),
    async () => {
      // arrange
      const ctx = makeCtx("/project").ctx;
      const writes: string[] = [];
      const active = new Set<string>();
      ctx.ui.setWidget = (key, content) => {
        if (typeof content === "function") {
          active.add(key);
          const write = (value: string) => {
            writes.push(value);
            if (allowed === "failure") {
              throw new Error("terminal closed");
            }
          };

          const widget = content(
            { terminal: { write } } as unknown as Parameters<typeof content>[0],
            ctx.ui.theme,
          );
          widget.invalidate();
          widget.render(80);
        } else {
          active.delete(key);
        }
      };

      const entry = routingEntry("report", { type: "command", command: "report" });
      const answer: HandlerExecutor = () => Promise.resolve({ kind: "noop", terminalSequence });

      // act
      await routeHookHandler(
        event ? { ...entry, claudeEvent: event } : entry,
        toolCallEvent(),
        { ...ctx, mode },
        undefined,
        createHooksRuntime(),
        { command: answer, http: answer, agent: answer, prompt: answer, mcp_tool: answer },
      );

      // assert
      assert.deepStrictEqual(writes, allowed ? [terminalSequence] : []);
      assert.strictEqual(active.size, 0);
    },
  );
}

test("shutdown during a pending transcript write cancels the invocation", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "router-closing-");
  const ctx = { ...makeCtx(cwd).ctx, sessionManager: SessionManager.inMemory(cwd) };
  const runtime = createHooksRuntime();
  runtime.startSession(ctx.sessionManager, "startup");
  const entry = routingEntry("guard", { type: "command", command: "check" });
  const answer = t.mock.fn<HandlerExecutor>(() => Promise.resolve({ kind: "noop" }));

  // act
  const invoke = () =>
    routeHookHandler(entry, toolCallEvent(), ctx, undefined, runtime, {
      command: answer,
      http: answer,
      prompt: answer,
      agent: answer,
      mcp_tool: answer,
    });
  const pending = invoke();
  await runtime.hookSession.close();
  const late = await invoke();
  const outcome = await pending;

  // assert
  assert.deepStrictEqual(late, { kind: "noop" });
  assert.deepStrictEqual(outcome, { kind: "noop" });
  assert.strictEqual(answer.mock.callCount(), 0);
});

test("a file hook retired during transcript preparation cannot launch", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "router-retired-");
  const ctx = { ...makeCtx(cwd).ctx, sessionManager: SessionManager.inMemory(cwd) };
  const runtime = createHooksRuntime();
  runtime.startSession(ctx.sessionManager, "startup");
  const entry = routingEntry("watch", { type: "command", command: "check" });
  const answer = t.mock.fn<HandlerExecutor>(() => Promise.resolve({ kind: "noop" }));
  let current = true;

  // act
  const pending = routeHookHandler(
    { ...entry, claudeEvent: "FileChanged", isCurrentFileEvent: () => current },
    { file_path: "/file", event: "change" },
    ctx,
    undefined,
    runtime,
    {
      command: answer,
      http: answer,
      prompt: answer,
      agent: answer,
      mcp_tool: answer,
    },
  );
  current = false;
  const outcome = await pending;
  await runtime.hookSession.close();

  // assert
  assert.deepStrictEqual(outcome, { kind: "noop" });
  assert.strictEqual(answer.mock.callCount(), 0);
});
