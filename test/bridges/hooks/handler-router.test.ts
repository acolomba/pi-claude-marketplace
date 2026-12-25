import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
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
import { makeCtx } from "../../platform/mock-pi.ts";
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

    // act
    const routed = await routeHookHandler(
      entry,
      toolCallEvent(),
      ctx,
      undefined,
      createHooksRuntime(),
    );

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
      const recordAs =
        (name: string): HandlerExecutor =>
        () => {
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
      const entry = routingEntry("typed-plugin", declarations[type]);

      // act
      await routeHookHandler(
        entry,
        toolCallEvent(),
        mock<ExtensionContext>({ name: "ctx" }),
        undefined,
        createHooksRuntime(),
        executors,
      );

      // assert
      assert.deepStrictEqual(ran, [type]);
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
