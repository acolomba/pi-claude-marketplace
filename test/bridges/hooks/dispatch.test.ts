import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { describe, test, type TestContext } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import {
  collectBucketOutcomes,
  dispatchInterrupt,
  compositeHandlerFor,
  failureNotices,
  matcherFiresOnClosedSetValue,
  reachedToolCheckFor,
  showOutcomeNotices,
  toolResultCompositeHandler,
  uncheckedCallReporterFor,
  watchOwnerActive,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import { createHooksRouting } from "../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import {
  compileIfPredicate,
  MATCH_ALL_IF,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { createHookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import {
  parseMatcher,
  parseNameMatcher,
} from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { adapterCommand, adapterProxyTool, toolInfo } from "../../platform/pi-inventory-seed.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type {
  CompositeDispatchEvent,
  CompositeReturnFor,
  HookExecutor,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HooksRouting } from "../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import type {
  HookExecResult,
  HookFailure,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type { ClaudeSessionEndEvent } from "../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/session-end.ts";
import type { ClaudeSessionStartEvent } from "../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts";
import type { UserPromptExpansionEvent } from "../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-expansion.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type {
  HooksHost,
  HooksRuntime,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { SkillHooksInput } from "../../../extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts";
import type {
  BucketAEvent,
  SessionStartSource,
} from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type {
  McpCallCheck,
  McpReachedCall,
  McpUncheckedCall,
} from "../../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import type {
  AssistantMessage,
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  SessionBeforeCompactEvent,
  SessionCompactEvent,
  ToolCallEvent,
  ToolResultEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

void ([
  "PreToolUse",
  "UserPromptSubmit",
  "SessionStart",
  "SessionEnd",
  "PreCompact",
  "PostCompact",
  "UserPromptExpansion",
] satisfies readonly CompositeDispatchEvent[]);
// @ts-expect-error PostToolUse belongs to toolResultCompositeHandler
void ("PostToolUse" satisfies CompositeDispatchEvent);
// @ts-expect-error PostToolUseFailure belongs to toolResultCompositeHandler
void ("PostToolUseFailure" satisfies CompositeDispatchEvent);
// @ts-expect-error Stop belongs to settle dispatch
void ("Stop" satisfies CompositeDispatchEvent);
// @ts-expect-error StopFailure belongs to settle dispatch
void ("StopFailure" satisfies CompositeDispatchEvent);
// @ts-expect-error PostModelSwitch belongs to its own model_select handler
void ("PostModelSwitch" satisfies CompositeDispatchEvent);

interface ExecutorCall {
  readonly entry: {
    readonly scope: RoutingEntry["scope"];
    readonly marketplace: string;
    readonly pluginId: string;
    readonly resolvedSource: string;
    readonly claudeEvent: RoutingEntry["claudeEvent"];
    readonly matcher: { readonly kind: "tool-set"; readonly toolNames: readonly string[] };
    readonly rawMatcher: string;
    readonly handlerDecl: RoutingEntry["handlerDecl"];
    readonly declarationIndex: number;
    readonly ifPredicateKind: RoutingEntry["ifPredicate"]["kind"];
  };
  readonly event: unknown;
  readonly context: ExtensionContext;
  readonly pi: ExtensionAPI | undefined;
  readonly returned: HookExecResult;
}

interface RecordedCall {
  readonly pluginId: string;
  readonly event: unknown;
}

function createExtensionContext(cwd: string): ExtensionContext {
  return {
    get ui(): ExtensionContext["ui"] {
      throw new Error("composite dispatch must not read ui");
    },
    mode: "print",
    hasUI: false,
    cwd,
    sessionManager: SessionManager.inMemory(cwd, { id: "dispatch-owner-session" }),
    get modelRegistry(): ExtensionContext["modelRegistry"] {
      throw new Error("composite dispatch must not read modelRegistry");
    },
    model: undefined,
    scopedModels: [],
    isIdle(): never {
      throw new Error("composite dispatch must not call isIdle");
    },
    isProjectTrusted(): never {
      throw new Error("composite dispatch must not call isProjectTrusted");
    },
    signal: undefined,
    abort(): never {
      throw new Error("composite dispatch must not abort");
    },
    hasPendingMessages(): never {
      throw new Error("composite dispatch must not inspect pending messages");
    },
    shutdown(): never {
      throw new Error("composite dispatch must not shut down Pi");
    },
    getContextUsage(): never {
      throw new Error("composite dispatch must not inspect context usage");
    },
    compact(): never {
      throw new Error("composite dispatch must not compact the session");
    },
    getSystemPrompt(): never {
      throw new Error("composite dispatch must not read the system prompt");
    },
  };
}

function recordExecutorCall(
  entry: RoutingEntry,
  event: unknown,
  context: ExtensionContext,
  pi: ExtensionAPI | undefined,
  returned: HookExecResult,
): ExecutorCall {
  if (entry.matcher.kind !== "tool-set") {
    throw new Error(`expected a tool-set matcher for ${entry.pluginId}`);
  }

  return {
    entry: {
      scope: entry.scope,
      marketplace: entry.marketplace,
      pluginId: entry.pluginId,
      resolvedSource: entry.resolvedSource,
      claudeEvent: entry.claudeEvent,
      matcher: { kind: "tool-set", toolNames: [...entry.matcher.toolNames] },
      rawMatcher: entry.rawMatcher,
      handlerDecl: structuredClone(entry.handlerDecl),
      declarationIndex: entry.declarationIndex,
      ifPredicateKind: entry.ifPredicate.kind,
    },
    event: structuredClone(event),
    context,
    pi,
    returned,
  };
}

function createRoutingEntry(input: {
  readonly pluginId: string;
  readonly claudeEvent: BucketAEvent;
  readonly rawMatcher: string;
  readonly declarationIndex: number;
  readonly asyncRewake?: boolean;
  readonly ifPredicate?: RoutingEntry["ifPredicate"];
  readonly scope?: RoutingEntry["scope"];
  readonly marketplace?: string;
}): RoutingEntry {
  return {
    scope: input.scope ?? "user",
    marketplace: input.marketplace ?? "dispatch-catalog",
    pluginId: input.pluginId,
    resolvedSource: asAbsolutePluginRoot(`/plugins/${input.pluginId}`),
    claudeEvent: input.claudeEvent,
    matcher: parseMatcher(input.rawMatcher),
    rawMatcher: input.rawMatcher,
    handlerDecl: {
      type: "command",
      command: `printf ${input.pluginId}`,
      timeout: 23,
      asyncRewake: input.asyncRewake ?? false,
    },
    declarationIndex: input.declarationIndex,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: input.ifPredicate ?? MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

function createToolCallEvent(
  toolName = "bash",
  input: Record<string, unknown> = { command: "git status" },
): ToolCallEvent {
  return {
    type: "tool_call",
    toolCallId: "dispatch-call",
    toolName,
    input,
  };
}

function createToolResultEvent(isError: boolean, toolName = "bash"): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: "dispatch-call",
    toolName,
    input: { command: "git status" },
    content: [{ type: "text", text: "original output" }],
    isError,
    details: undefined,
  };
}

function createRecordingExecutor(
  results: Readonly<Record<string, HookExecResult>>,
  calls: RecordedCall[],
): HookExecutor {
  return (entry, event) => {
    calls.push({ pluginId: entry.pluginId, event: structuredClone(event) });
    const result = results[entry.pluginId];
    if (result === undefined) {
      return Promise.reject(new Error(`unexpected executor entry: ${entry.pluginId}`));
    }

    return Promise.resolve(result);
  };
}

/** Resolve a deferred hook execution and fail clearly if it never started. */
function finishDeferredExecution(
  finish: ((result: HookExecResult) => void) | undefined,
  result: HookExecResult,
): void {
  if (finish === undefined) {
    throw new Error("the deferred hook executor did not start");
  }

  finish(result);
}

describe("compositeHandlerFor", () => {
  for (const source of ["startup", "resume", "compact"] as const) {
    test(`collects the watch paths from every ${source} hook`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const updates: Array<readonly string[]> = [];
      runtime.fileEvents = {
        update: (paths) => {
          updates.push(paths);
          return Promise.resolve();
        },
      } as NonNullable<typeof runtime.fileEvents>;
      runtime.setRoutingBucket(
        "SessionStart",
        ["one", "two", "three", "four"].map((pluginId, declarationIndex) =>
          createRoutingEntry({
            pluginId,
            scope: pluginId === "two" ? "project" : "user",
            claudeEvent: "SessionStart",
            rawMatcher: "",
            declarationIndex,
          }),
        ),
      );
      const executor = createRecordingExecutor(
        {
          one: { kind: "noop", watchPaths: ["/a"] },
          two: { kind: "noop", watchPaths: ["/untrusted"] },
          three: { kind: "noop", watchPaths: ["/b"] },
          four: { kind: "noop" },
        },
        [],
      );
      const handler = compositeHandlerFor(
        runtime,
        "SessionStart",
        runtime.advanceGeneration(),
        undefined,
        executor,
      );

      // act
      const ctx = createExtensionContext("/project");
      Object.assign(ctx, { isProjectTrusted: () => false });
      await handler({ source }, ctx);

      // assert
      assert.deepStrictEqual(updates, [["/a", "/b"]]);
    });
  }

  test("routes SessionStart context through only the supplied runtime", async () => {
    // arrange
    const owningRuntime = createHooksRuntime();
    const peerRuntime = createHooksRuntime();
    const capturedGeneration = owningRuntime.advanceGeneration();
    const entry = createRoutingEntry({
      pluginId: "session-owner",
      claudeEvent: "SessionStart",
      rawMatcher: "startup",
      declarationIndex: 0,
      scope: "project",
      marketplace: "owner-marketplace",
    });
    owningRuntime.setRoutingBucket("SessionStart", [entry]);
    peerRuntime.setRoutingBucket("SessionStart", [
      createRoutingEntry({
        pluginId: "peer-session",
        claudeEvent: "SessionStart",
        rawMatcher: "startup",
        declarationIndex: 0,
      }),
    ]);
    const context = createExtensionContext("/workspace/session-owner");
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "session-owner": { kind: "mutate", additionalContext: "owned context" } },
      executorCalls,
    );
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      owningRuntime,
      "SessionStart",
      capturedGeneration,
      createMessagePi(sent),
      executor,
    );

    // act
    await handler({ source: "startup" }, context);

    // assert
    assert.deepStrictEqual(sent, [sessionStartContextMessage(["owned context"])]);
    assert.deepStrictEqual(executorCalls, [
      {
        pluginId: "session-owner",
        event: { source: "startup" },
      },
    ]);
  });

  test("requires matcher and if agreement, then runs both mutations on one snapshot (D-CF5-09)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const cwd = "/workspace/dispatch-owner";
    const compileContext = { homedir: "/home/tester", cwd, projectRoot: cwd };
    const context = createExtensionContext(cwd);
    const matcherSkippedEntry = {
      scope: "user",
      marketplace: "dispatch-catalog",
      pluginId: "matcher-skipped",
      resolvedSource: asAbsolutePluginRoot("/plugins/matcher-skipped"),
      claudeEvent: "PreToolUse",
      matcher: parseMatcher("Read"),
      rawMatcher: "Read",
      handlerDecl: {
        type: "command",
        command: "printf matcher-skipped",
        timeout: 11,
        asyncRewake: false,
        if: "Bash(git status)",
      },
      declarationIndex: 0,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: compileIfPredicate("Bash(git status)", "PreToolUse", compileContext),
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;
    const ifSkippedEntry = {
      scope: "user",
      marketplace: "dispatch-catalog",
      pluginId: "if-skipped",
      resolvedSource: asAbsolutePluginRoot("/plugins/if-skipped"),
      claudeEvent: "PreToolUse",
      matcher: parseMatcher("Bash"),
      rawMatcher: "Bash",
      handlerDecl: {
        type: "command",
        command: "printf if-skipped",
        timeout: 13,
        asyncRewake: false,
        if: "Bash(npm test)",
      },
      declarationIndex: 1,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: compileIfPredicate("Bash(npm test)", "PreToolUse", compileContext),
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;
    const firstMutationEntry = {
      scope: "user",
      marketplace: "dispatch-catalog",
      pluginId: "first-mutation",
      resolvedSource: asAbsolutePluginRoot("/plugins/first-mutation"),
      claudeEvent: "PreToolUse",
      matcher: parseMatcher("Bash"),
      rawMatcher: "Bash",
      handlerDecl: {
        type: "command",
        command: "printf first-mutation",
        timeout: 17,
        asyncRewake: false,
        if: "Bash(git status)",
      },
      declarationIndex: 2,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: compileIfPredicate("Bash(git status)", "PreToolUse", compileContext),
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;
    const secondMutationEntry = {
      scope: "user",
      marketplace: "dispatch-catalog",
      pluginId: "second-mutation",
      resolvedSource: asAbsolutePluginRoot("/plugins/second-mutation"),
      claudeEvent: "PreToolUse",
      matcher: parseMatcher("Bash"),
      rawMatcher: "Bash",
      handlerDecl: {
        type: "command",
        command: "printf second-mutation",
        timeout: 19,
        asyncRewake: false,
        if: "Bash(git status)",
      },
      declarationIndex: 3,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: compileIfPredicate("Bash(git status)", "PreToolUse", compileContext),
      options: resolveOptions(undefined),
    } satisfies RoutingEntry;
    const routingBucket = [
      matcherSkippedEntry,
      ifSkippedEntry,
      firstMutationEntry,
      secondMutationEntry,
    ] satisfies ReadonlyArray<RoutingEntry>;
    const event = {
      type: "tool_call",
      toolCallId: "dispatch-call",
      toolName: "bash",
      input: { command: "git status", original: "kept" },
    } satisfies ToolCallEvent;
    const firstMutation = {
      kind: "mutate",
      updatedInput: { command: "first" },
    } satisfies HookExecResult;
    const secondMutation = {
      kind: "mutate",
      updatedInput: { command: "second" },
    } satisfies HookExecResult;
    const executorCalls: ExecutorCall[] = [];
    const executorEntries: RoutingEntry[] = [];
    const executor: HookExecutor = (entry, observedEvent, observedContext, pi) => {
      executorEntries.push(entry);
      let returned: HookExecResult;
      if (entry.pluginId === "first-mutation") {
        returned = firstMutation;
      } else if (entry.pluginId === "second-mutation") {
        returned = secondMutation;
      } else {
        return Promise.reject(new Error(`unexpected executor entry: ${entry.pluginId}`));
      }

      executorCalls.push(recordExecutorCall(entry, observedEvent, observedContext, pi, returned));
      return Promise.resolve(returned);
    };

    runtime.setRoutingBucket("PreToolUse", routingBucket);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedExecutorEntries = [firstMutationEntry, secondMutationEntry];
    const expectedExecutorCalls: ExecutorCall[] = [
      {
        entry: {
          scope: "user",
          marketplace: "dispatch-catalog",
          pluginId: "first-mutation",
          resolvedSource: "/plugins/first-mutation",
          claudeEvent: "PreToolUse",
          matcher: { kind: "tool-set", toolNames: ["bash"] },
          rawMatcher: "Bash",
          handlerDecl: {
            type: "command",
            command: "printf first-mutation",
            timeout: 17,
            asyncRewake: false,
            if: "Bash(git status)",
          },
          declarationIndex: 2,
          ifPredicateKind: "bash",
        },
        event: {
          type: "tool_call",
          toolCallId: "dispatch-call",
          toolName: "bash",
          input: { command: "git status", original: "kept" },
        },
        context,
        pi: undefined,
        returned: {
          kind: "mutate",
          updatedInput: { command: "first" },
        },
      },
      {
        entry: {
          scope: "user",
          marketplace: "dispatch-catalog",
          pluginId: "second-mutation",
          resolvedSource: "/plugins/second-mutation",
          claudeEvent: "PreToolUse",
          matcher: { kind: "tool-set", toolNames: ["bash"] },
          rawMatcher: "Bash",
          handlerDecl: {
            type: "command",
            command: "printf second-mutation",
            timeout: 19,
            asyncRewake: false,
            if: "Bash(git status)",
          },
          declarationIndex: 3,
          ifPredicateKind: "bash",
        },
        event: {
          type: "tool_call",
          toolCallId: "dispatch-call",
          toolName: "bash",
          input: { command: "git status", original: "kept" },
        },
        context,
        pi: undefined,
        returned: {
          kind: "mutate",
          updatedInput: { command: "second" },
        },
      },
    ];
    const expectedEvent = {
      type: "tool_call",
      toolCallId: "dispatch-call",
      toolName: "bash",
      input: { command: "second" },
    } satisfies ToolCallEvent;
    const expectedAdaptedOutput: CompositeReturnFor<"PreToolUse"> = undefined;

    // act
    const adaptedOutput = await handler(event, context);

    // assert
    assert.deepStrictEqual(adaptedOutput, expectedAdaptedOutput);
    assert.deepStrictEqual(event, expectedEvent);
    assert.deepStrictEqual(executorEntries, expectedExecutorEntries);
    assert.deepStrictEqual(executorCalls, expectedExecutorCalls);
  });
});

describe("matcherFiresOnClosedSetValue", () => {
  for (const { claudeEvent, rawMatcher, value, expected } of [
    { claudeEvent: "SessionStart", rawMatcher: "", value: "startup", expected: true },
    { claudeEvent: "SessionStart", rawMatcher: "*", value: "reload", expected: true },
    { claudeEvent: "SessionStart", rawMatcher: "resume", value: "resume", expected: true },
    { claudeEvent: "SessionStart", rawMatcher: "fork", value: "startup", expected: false },
    { claudeEvent: "SessionStart", rawMatcher: "reload, clear", value: "clear", expected: true },
    { claudeEvent: "SessionStart", rawMatcher: "resume|fork", value: "clear", expected: false },
    { claudeEvent: "SessionEnd", rawMatcher: "quit|clear", value: "clear", expected: true },
    { claudeEvent: "SessionEnd", rawMatcher: "Clear, Resume", value: "clear", expected: false },
    { claudeEvent: "PreCompact", rawMatcher: "auto, manual", value: "manual", expected: true },
    { claudeEvent: "PostCompact", rawMatcher: " manual ", value: "manual", expected: true },
    { claudeEvent: "PostCompact", rawMatcher: "manual.*", value: "manual", expected: true },
    {
      claudeEvent: "StopFailure",
      rawMatcher: "rate_limit|overloaded",
      value: "overloaded",
      expected: true,
    },
    {
      claudeEvent: "StopFailure",
      rawMatcher: "rate_limit, overloaded",
      value: "overloaded",
      expected: false,
    },
  ] as const) {
    test(`reports ${String(expected)} for the ${claudeEvent} raw matcher ${JSON.stringify(rawMatcher)} and value ${JSON.stringify(value)}`, () => {
      // arrange
      const entry = createRoutingEntry({
        pluginId: `closed-${rawMatcher || "empty"}`,
        claudeEvent,
        rawMatcher,
        declarationIndex: 0,
      });
      const expectedMatch = expected;

      // act
      const matches = matcherFiresOnClosedSetValue(entry, value);

      // assert
      assert.strictEqual(matches, expectedMatch);
    });
  }
});

function httpEntries(claudeEvent: BucketAEvent, rawMatcher: string): RoutingEntry[] {
  return ["one", "two"].map((pluginId, declarationIndex) => ({
    ...createRoutingEntry({ pluginId, claudeEvent, rawMatcher, declarationIndex }),
    handlerDecl: { type: "http", url: `http://local.test/${pluginId}` },
  }));
}

function collectPolicyReads(reads: Promise<unknown>[]): HookExecutor {
  return async (entry) => {
    assert.ok(entry.readHttpLists);
    const pending = entry.readHttpLists();
    reads.push(pending);
    await pending;
    return { kind: "noop" };
  };
}

describe("collectBucketOutcomes", () => {
  test("a prompt or agent hook blocks a skill shell command without calling a model", async () => {
    // arrange
    const entries = [
      ...promptChecks("PreSkillShellCommand", 1),
      { ...agentCheck("agent"), claudeEvent: "PreSkillShellCommand" as const },
    ];

    // act
    const outcomes = await collectBucketOutcomes(
      createHooksRuntime(),
      entries,
      {},
      createExtensionContext("/project"),
      undefined,
      () => true,
    );

    // assert
    const block = {
      kind: "block",
      reason: "prompt and agent hooks don't run on PreSkillShellCommand",
    };
    assert.deepStrictEqual(
      outcomes.map(({ result }) => result),
      [block, block],
    );
  });

  test("shares one trusted read per event and preserves the routing entries", async (t) => {
    // arrange
    const { agentDir, cwd } = await createHermeticEnvironment(t, "dispatch-http-");
    await mkdir(join(cwd, ".pi"));
    await writeFile(
      join(cwd, ".pi", "claude-plugins.json"),
      '{"httpHookAllowedEnvVars":["TOKEN"]}',
    );
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust(cwd, true);
    const entries = httpEntries("PreToolUse", "Bash");
    const event = createToolCallEvent();
    const context = createExtensionContext(cwd);
    const reads: Promise<unknown>[] = [];
    const execute = collectPolicyReads(reads);
    function collect() {
      return collectBucketOutcomes(
        runtime,
        entries,
        event,
        context,
        undefined,
        () => true,
        execute,
      );
    }

    // act
    const outcomes = await collect();
    await writeFile(join(agentDir, "claude-plugins.json"), '{"allowedHttpHookUrls":[]}');
    await collect();

    // assert
    assert.strictEqual(outcomes[0]?.entry, entries[0]);
    assert.deepStrictEqual(entries, httpEntries("PreToolUse", "Bash"));
    assert.strictEqual(reads[0], reads[1]);
    assert.strictEqual(reads[2], reads[3]);
    assert.deepStrictEqual(await Promise.all(reads), [
      { status: "read", envVars: ["TOKEN"] },
      { status: "read", envVars: ["TOKEN"] },
      { status: "read", envVars: ["TOKEN"], urls: [] },
      { status: "read", envVars: ["TOKEN"], urls: [] },
    ]);
  });

  test("skips HTTP settings for empty, command and unmatched buckets", async () => {
    // arrange
    const runtime = {
      ...createHooksRuntime(),
      isProjectTrusted: () => assert.fail("unexpected policy read"),
    };
    const context = createExtensionContext("/workspace/no-http");
    const command = createRoutingEntry({
      pluginId: "cmd",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const event = createToolCallEvent();
    const execute: HookExecutor = (entry) => {
      assert.strictEqual(entry, command);
      return Promise.resolve({ kind: "noop" });
    };

    // act
    const empty = await collectBucketOutcomes(
      runtime,
      [],
      event,
      context,
      undefined,
      () => true,
      execute,
    );
    const matched = await collectBucketOutcomes(
      runtime,
      [command, ...httpEntries("PreToolUse", "Edit")],
      event,
      context,
      undefined,
      (entry) => entry.rawMatcher === "Bash",
      execute,
    );

    // assert
    assert.deepStrictEqual(empty, []);
    assert.deepStrictEqual(matched, [{ entry: command, result: { kind: "noop" } }]);
  });

  test("preserves matching observation order and runs an async rewake entry through the executor", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const cwd = "/workspace/dispatch-collection";
    const context = createExtensionContext(cwd);
    const compileContext = { homedir: "/home/tester", cwd, projectRoot: cwd };
    const matcherSkippedEntry = createRoutingEntry({
      pluginId: "matcher-skipped",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const ifSkippedEntry = createRoutingEntry({
      pluginId: "if-skipped",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 1,
      ifPredicate: compileIfPredicate("Bash(npm test)", "PreToolUse", compileContext),
    });
    const asyncEntry = createRoutingEntry({
      pluginId: "async-background",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 2,
      asyncRewake: true,
    });
    const firstNoopEntry = createRoutingEntry({
      pluginId: "first-noop",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 3,
    });
    const secondNoopEntry = createRoutingEntry({
      pluginId: "second-noop",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 4,
    });
    const blockEntry = createRoutingEntry({
      pluginId: "observed-block",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 5,
    });
    const stopEntry = createRoutingEntry({
      pluginId: "observed-stop",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 6,
    });
    const bucket = [
      matcherSkippedEntry,
      ifSkippedEntry,
      asyncEntry,
      firstNoopEntry,
      secondNoopEntry,
      blockEntry,
      stopEntry,
    ];
    const event = createToolCallEvent();
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "async-background": { kind: "noop" },
        "first-noop": { kind: "noop" },
        "second-noop": { kind: "noop" },
        "observed-block": { kind: "block", reason: "observe denial" },
        "observed-stop": { kind: "stop", stopReason: "observe stop" },
      },
      executorCalls,
    );
    const expectedOutcomes = [
      {
        entry: createRoutingEntry({
          pluginId: "async-background",
          claudeEvent: "PreToolUse",
          rawMatcher: "Bash",
          declarationIndex: 2,
          asyncRewake: true,
        }),
        result: { kind: "noop" },
      },
      {
        entry: createRoutingEntry({
          pluginId: "first-noop",
          claudeEvent: "PreToolUse",
          rawMatcher: "Bash",
          declarationIndex: 3,
        }),
        result: { kind: "noop" },
      },
      {
        entry: createRoutingEntry({
          pluginId: "second-noop",
          claudeEvent: "PreToolUse",
          rawMatcher: "Bash",
          declarationIndex: 4,
        }),
        result: { kind: "noop" },
      },
      {
        entry: createRoutingEntry({
          pluginId: "observed-block",
          claudeEvent: "PreToolUse",
          rawMatcher: "Bash",
          declarationIndex: 5,
        }),
        result: { kind: "block", reason: "observe denial" },
      },
      {
        entry: createRoutingEntry({
          pluginId: "observed-stop",
          claudeEvent: "PreToolUse",
          rawMatcher: "Bash",
          declarationIndex: 6,
        }),
        result: { kind: "stop", stopReason: "observe stop" },
      },
    ];
    const expectedExecutorCalls: RecordedCall[] = [
      { pluginId: "async-background", event: createToolCallEvent() },
      { pluginId: "first-noop", event: createToolCallEvent() },
      { pluginId: "second-noop", event: createToolCallEvent() },
      { pluginId: "observed-block", event: createToolCallEvent() },
      { pluginId: "observed-stop", event: createToolCallEvent() },
    ];

    // act
    const outcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      event,
      context,
      undefined,
      (entry) => entry.pluginId !== "matcher-skipped",
      executor,
    );

    // assert
    assert.deepStrictEqual(outcomes, expectedOutcomes);
    assert.deepStrictEqual(executorCalls, expectedExecutorCalls);
  });

  test("returns an empty outcome list for an empty bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const context = createExtensionContext("/workspace/dispatch-empty-collection");
    const expectedOutcomes: readonly [] = [];

    // act
    const outcomes = await collectBucketOutcomes(
      runtime,
      [],
      { phase: "stop" },
      context,
      undefined,
      () => true,
    );

    // assert
    assert.deepStrictEqual(outcomes, expectedOutcomes);
  });

  test("returns no outcome when the generation changes while its hooks run", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/stale-outcome-collection");
    const bucket = [
      createRoutingEntry({
        pluginId: "awaited",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "parallel-peer",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 1,
      }),
    ];
    const calls: string[] = [];
    let finishExecution: ((result: HookExecResult) => void) | undefined;
    const executor: HookExecutor = (entry) => {
      calls.push(entry.pluginId);
      if (entry.pluginId === "parallel-peer") {
        return Promise.resolve({ kind: "noop" });
      }

      return new Promise((resolve) => {
        finishExecution = resolve;
      });
    };

    const pending = collectBucketOutcomes(
      runtime,
      bucket,
      createToolCallEvent(),
      context,
      undefined,
      () => true,
      executor,
    );
    runtime.advanceGeneration();

    // act
    finishDeferredExecution(finishExecution, { kind: "noop" });
    const outcomes = await pending;

    // assert
    assert.deepStrictEqual(outcomes, []);
    assert.deepStrictEqual(calls, ["awaited", "parallel-peer"]);
  });
});

describe("composite dispatch reduction", () => {
  test("keeps equal noop outcomes in stable declaration order", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-noops");
    const entries = [
      createRoutingEntry({
        pluginId: "noop-a",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 8,
      }),
      createRoutingEntry({
        pluginId: "noop-b",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 8,
      }),
      createRoutingEntry({
        pluginId: "noop-c",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 8,
      }),
    ];
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "noop-a": { kind: "noop" },
        "noop-b": { kind: "noop" },
        "noop-c": { kind: "noop" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", entries);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput: CompositeReturnFor<"PreToolUse"> = undefined;
    const expectedCalls: RecordedCall[] = [
      { pluginId: "noop-a", event: createToolCallEvent() },
      { pluginId: "noop-b", event: createToolCallEvent() },
      { pluginId: "noop-c", event: createToolCallEvent() },
    ];

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("blocks with the first block in routing order after running every hook", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-block");
    const entries = [
      createRoutingEntry({
        pluginId: "leading-noop",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "first-block",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 1,
      }),
      createRoutingEntry({
        pluginId: "later-block",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 2,
      }),
    ];
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "leading-noop": { kind: "noop" },
        "first-block": { kind: "block", reason: "first denial" },
        "later-block": { kind: "block", reason: "later denial" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", entries);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = { block: true, reason: "PreToolUse:Bash hook error: first denial" };
    const expectedCalls: RecordedCall[] = [
      { pluginId: "leading-noop", event: createToolCallEvent() },
      { pluginId: "first-block", event: createToolCallEvent() },
      { pluginId: "later-block", event: createToolCallEvent() },
    ];

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("folds a stop over a later block after running every hook", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-stop");
    const entries = [
      createRoutingEntry({
        pluginId: "first-stop",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "later-block",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 1,
      }),
    ];
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "first-stop": { kind: "stop", stopReason: "stop now" },
        "later-block": { kind: "block", reason: "later denial" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", entries);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput: CompositeReturnFor<"PreToolUse"> = {
      block: true,
      reason: "stop now",
      terminate: true,
    };
    const expectedCalls: RecordedCall[] = [
      { pluginId: "first-stop", event: createToolCallEvent() },
      { pluginId: "later-block", event: createToolCallEvent() },
    ];

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("applies the last input rewrite in routing order to the snapshot both hooks read", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-mutations");
    const entries = [
      createRoutingEntry({
        pluginId: "mutation-a",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "mutation-b",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 1,
      }),
    ];
    const event = createToolCallEvent("bash", { command: "git status", preserved: true });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "mutation-a": { kind: "mutate", updatedInput: { command: "first" } },
        "mutation-b": { kind: "mutate", updatedInput: { command: "second" } },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", entries);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedEvent = createToolCallEvent("bash", { command: "second" });
    const expectedOutput: CompositeReturnFor<"PreToolUse"> = undefined;
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "mutation-a",
        event: createToolCallEvent("bash", { command: "git status", preserved: true }),
      },
      {
        pluginId: "mutation-b",
        event: createToolCallEvent("bash", { command: "git status", preserved: true }),
      },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(event, expectedEvent);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });
});

describe("composite dispatch closure partitions", () => {
  test("returns undefined from a stale composite closure without dispatching", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-stale");
    const entry = createRoutingEntry({
      pluginId: "stale-entry",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    runtime.setRoutingBucket("PreToolUse", [entry]);
    const handler = compositeHandlerFor(runtime, "PreToolUse", runtime.currentGeneration());
    runtime.advanceGeneration();
    const expectedOutput: CompositeReturnFor<"PreToolUse"> = undefined;

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
  });

  test("drops a tool-input mutation when its executor becomes stale while awaited", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-stale-await");
    const entry = createRoutingEntry({
      pluginId: "stale-await-entry",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    runtime.setRoutingBucket("PreToolUse", [entry]);
    let finishExecution: ((result: HookExecResult) => void) | undefined;
    const executor: HookExecutor = () =>
      new Promise((resolve) => {
        finishExecution = resolve;
      });
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const event = createToolCallEvent();
    const pending = handler(event, context);
    runtime.advanceGeneration();

    // act
    finishDeferredExecution(finishExecution, {
      kind: "mutate",
      updatedInput: { command: "stale command" },
    });
    const output = await pending;

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(event, createToolCallEvent());
  });

  test("drops SessionStart context when its executor becomes stale while awaited", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/session-stale-await");
    const entry = createRoutingEntry({
      pluginId: "stale-session-entry",
      claudeEvent: "SessionStart",
      rawMatcher: "startup",
      declarationIndex: 0,
    });
    runtime.setRoutingBucket("SessionStart", [entry]);
    let finishExecution: ((result: HookExecResult) => void) | undefined;
    const executor: HookExecutor = () =>
      new Promise((resolve) => {
        finishExecution = resolve;
      });
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      runtime.currentGeneration(),
      createMessagePi(sent),
      executor,
    );
    const pending = handler({ source: "startup" }, context);
    runtime.advanceGeneration();

    // act
    finishDeferredExecution(finishExecution, {
      kind: "mutate",
      additionalContext: "stale context",
    });
    await pending;

    // assert
    assert.deepStrictEqual(sent, []);
  });

  test("returns undefined from a live composite closure with an empty bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-empty");
    const handler = compositeHandlerFor(runtime, "PreToolUse", runtime.currentGeneration());
    const expectedOutput: CompositeReturnFor<"PreToolUse"> = undefined;

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
  });

  test("a native tool call resets a Stop-only runtime before the empty bucket exits", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    for (let index = 0; index < 8; index += 1) {
      runtime.recordStopReentry();
    }

    const handler = compositeHandlerFor(runtime, "PreToolUse", runtime.currentGeneration());

    // act
    const output = await handler(
      createToolCallEvent(),
      createExtensionContext("/workspace/stop-only"),
    );
    const nextStop = runtime.recordStopReentry();

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(nextStop, { reenter: true, notifyCap: false });
    assert.strictEqual(runtime.isStopHookActive(), true);
  });

  test("a stale native tool callback cannot reset the current Stop budget", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const staleHandler = compositeHandlerFor(runtime, "PreToolUse", runtime.currentGeneration());
    runtime.advanceGeneration();
    for (let index = 0; index < 8; index += 1) {
      runtime.recordStopReentry();
    }

    // act
    const output = await staleHandler(
      createToolCallEvent(),
      createExtensionContext("/workspace/stale-tool"),
    );
    const nextStop = runtime.recordStopReentry();

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(nextStop, { reenter: false, notifyCap: true });
  });

  test("a blocked native tool call resets the Stop budget before its hook decision", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    for (let index = 0; index < 8; index += 1) {
      runtime.recordStopReentry();
    }

    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "blocker",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ]);
    const calls: RecordedCall[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({ blocker: { kind: "block", reason: "denied" } }, calls),
    );

    // act
    const output = await handler(
      createToolCallEvent(),
      createExtensionContext("/workspace/blocked-tool"),
    );
    const nextStop = runtime.recordStopReentry();

    // assert
    assert.deepStrictEqual(output, { block: true, reason: "PreToolUse:Bash hook error: denied" });
    assert.deepStrictEqual(calls, [{ pluginId: "blocker", event: createToolCallEvent() }]);
    assert.deepStrictEqual(nextStop, { reenter: true, notifyCap: false });
  });

  test("a native tool call that later fails still resets the Stop budget", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    for (let index = 0; index < 8; index += 1) {
      runtime.recordStopReentry();
    }

    const generation = runtime.currentGeneration();
    const before = compositeHandlerFor(runtime, "PreToolUse", generation);
    const after = toolResultCompositeHandler(runtime, generation);
    const context = createExtensionContext("/workspace/failed-tool");

    // act
    const callOutput = await before(createToolCallEvent(), context);
    const failedOutput = await after(createToolResultEvent(true), context);
    const nextStop = runtime.recordStopReentry();

    // assert
    assert.strictEqual(callOutput, undefined);
    assert.strictEqual(failedOutput, undefined);
    assert.deepStrictEqual(nextStop, { reenter: true, notifyCap: false });
  });

  test("dispatches match-all, exact MCP, and whole regex matchers in declaration order", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-tool-matchers");
    const entries = [
      createRoutingEntry({
        pluginId: "match-all",
        claudeEvent: "PreToolUse",
        rawMatcher: "*",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "tool-set-miss",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 1,
      }),
      createRoutingEntry({
        pluginId: "mcp-exact",
        claudeEvent: "PreToolUse",
        rawMatcher: "mcp__catalog__fetch",
        declarationIndex: 2,
      }),
      createRoutingEntry({
        pluginId: "mcp-miss",
        claudeEvent: "PreToolUse",
        rawMatcher: "mcp__catalog__publish",
        declarationIndex: 3,
      }),
      createRoutingEntry({
        pluginId: "regex-match",
        claudeEvent: "PreToolUse",
        rawMatcher: ".*catalog__fetch",
        declarationIndex: 4,
      }),
      createRoutingEntry({
        pluginId: "unmapped-miss",
        claudeEvent: "PreToolUse",
        rawMatcher: "UnknownTool",
        declarationIndex: 5,
      }),
    ];
    const event = createToolCallEvent("mcp__catalog__fetch", { query: "hooks" });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "match-all": { kind: "noop" },
        "mcp-exact": { kind: "noop" },
        "regex-match": { kind: "noop" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", entries);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput: CompositeReturnFor<"PreToolUse"> = undefined;
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "match-all",
        event: createToolCallEvent("mcp__catalog__fetch", { query: "hooks" }),
      },
      {
        pluginId: "mcp-exact",
        event: createToolCallEvent("mcp__catalog__fetch", { query: "hooks" }),
      },
      {
        pluginId: "regex-match",
        event: createToolCallEvent("mcp__catalog__fetch", { query: "hooks" }),
      },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("never runs a tool event's entry whose matcher is a name set", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const entry: RoutingEntry = {
      ...createRoutingEntry({
        pluginId: "name-set",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      matcher: parseNameMatcher("Bash"),
    };
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor({ "name-set": { kind: "noop" } }, executorCalls);
    runtime.setRoutingBucket("PreToolUse", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(
      createToolCallEvent(),
      createExtensionContext("/workspace/name-set"),
    );

    // assert
    assert.deepStrictEqual({ output, executorCalls }, { output: undefined, executorCalls: [] });
  });

  for (const { pattern, toolName, fires } of [
    { pattern: "^Ba.*", toolName: "bash", fires: true },
    { pattern: "^ba.*", toolName: "bash", fires: false },
    { pattern: "(Read|Write)", toolName: "read", fires: true },
    { pattern: "(Read|Write)", toolName: "write", fires: true },
    { pattern: "(Read|Write)", toolName: "bash", fires: false },
    { pattern: "é", toolName: "bash", fires: false },
    { pattern: "ash$", toolName: "bash", fires: true },
    { pattern: "[", toolName: "bash", fires: false },
  ]) {
    test(`tests whole regex ${JSON.stringify(pattern)} against Claude-form ${toolName}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const entry = createRoutingEntry({
        pluginId: "regex",
        claudeEvent: "PreToolUse",
        rawMatcher: pattern,
        declarationIndex: 0,
      });
      const calls: RecordedCall[] = [];
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        createRecordingExecutor({ regex: { kind: "noop" } }, calls),
      );
      runtime.setRoutingBucket("PreToolUse", [entry]);

      // act
      await handler(createToolCallEvent(toolName), createExtensionContext("/workspace/regex"));
      await handler(createToolCallEvent(toolName), createExtensionContext("/workspace/regex"));

      // assert
      const expectedCalls: RecordedCall[] = fires
        ? [
            { pluginId: "regex", event: createToolCallEvent(toolName) },
            { pluginId: "regex", event: createToolCallEvent(toolName) },
          ]
        : [];
      assert.deepStrictEqual(calls, expectedCalls);
    });
  }

  for (const { toolName, fires } of [
    { toolName: "write", fires: true },
    { toolName: "edit", fires: true },
    { toolName: "bash", fires: false },
    { toolName: "apply_patch", fires: false },
  ]) {
    test(`${fires ? "dispatches" : "does not dispatch"} toolName "${toolName}" for the pipe-OR matcher "Write|Edit|apply_patch"`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const context = createExtensionContext("/workspace/dispatch-pipe-or");
      const entry = createRoutingEntry({
        pluginId: "pipe-or-write-edit",
        claudeEvent: "PreToolUse",
        rawMatcher: "Write|Edit|apply_patch",
        declarationIndex: 0,
      });
      const executorCalls: RecordedCall[] = [];
      const executor = createRecordingExecutor(
        { "pipe-or-write-edit": { kind: "noop" } },
        executorCalls,
      );
      runtime.setRoutingBucket("PreToolUse", [entry]);
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        executor,
      );
      const expectedCalls: RecordedCall[] = fires
        ? [{ pluginId: "pipe-or-write-edit", event: createToolCallEvent(toolName) }]
        : [];

      // act
      await handler(createToolCallEvent(toolName), context);

      // assert
      assert.deepStrictEqual(executorCalls, expectedCalls);
    });
  }

  for (const { toolName, firingPluginIds } of [
    {
      toolName: "mcp__plugin_acme_db__query",
      firingPluginIds: ["server-prefix", "prefix-or-write"],
    },
    { toolName: "mcp__plugin_acme_db2__query", firingPluginIds: [] },
    { toolName: "mcp", firingPluginIds: [] },
    { toolName: "write", firingPluginIds: ["prefix-or-write"] },
  ]) {
    test(`ANAME-02: a server-prefix matcher fires on the delivered plugin tool and on nothing else (toolName "${toolName}")`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const context = createExtensionContext("/workspace/dispatch-server-prefix");
      const entries = [
        createRoutingEntry({
          pluginId: "server-prefix",
          claudeEvent: "PreToolUse",
          rawMatcher: "mcp__plugin_acme_db__.*",
          declarationIndex: 0,
        }),
        createRoutingEntry({
          pluginId: "prefix-or-write",
          claudeEvent: "PreToolUse",
          rawMatcher: "mcp__plugin_acme_db__.*|Write",
          declarationIndex: 1,
        }),
        createRoutingEntry({
          pluginId: "case-mismatch",
          claudeEvent: "PreToolUse",
          rawMatcher: "mcp__Plugin_acme_db__.*",
          declarationIndex: 2,
        }),
      ];
      const executorCalls: RecordedCall[] = [];
      const executor = createRecordingExecutor(
        {
          "server-prefix": { kind: "noop" },
          "prefix-or-write": { kind: "noop" },
          "case-mismatch": { kind: "noop" },
        },
        executorCalls,
      );
      runtime.setRoutingBucket("PreToolUse", entries);
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        executor,
      );
      const expectedCalls: RecordedCall[] = firingPluginIds.map((pluginId) => ({
        pluginId,
        event: createToolCallEvent(toolName, { query: "hooks" }),
      }));

      // act
      await handler(createToolCallEvent(toolName, { query: "hooks" }), context);

      // assert
      assert.deepStrictEqual(executorCalls, expectedCalls);
    });
  }

  test("does not dispatch any tool_call when every pipe-OR alternative is discarded", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-pipe-or-unmapped");
    const entry = createRoutingEntry({
      pluginId: "pipe-or-fully-discarded",
      claudeEvent: "PreToolUse",
      rawMatcher: "apply_patch|ListAgents",
      declarationIndex: 0,
    });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "pipe-or-fully-discarded": { kind: "noop" } },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedCalls: RecordedCall[] = [];

    // act
    await handler(createToolCallEvent("bash"), context);

    // assert
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("dispatches SessionStart empty, star, and exact raw matchers in declaration order", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-session-matchers");
    const entries = [
      createRoutingEntry({
        pluginId: "session-empty",
        claudeEvent: "SessionStart",
        rawMatcher: "",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "session-star",
        claudeEvent: "SessionStart",
        rawMatcher: "*",
        declarationIndex: 1,
      }),
      createRoutingEntry({
        pluginId: "session-exact",
        claudeEvent: "SessionStart",
        rawMatcher: "resume",
        declarationIndex: 2,
      }),
      createRoutingEntry({
        pluginId: "session-miss",
        claudeEvent: "SessionStart",
        rawMatcher: "fork",
        declarationIndex: 3,
      }),
    ];
    const event = { source: "resume" } satisfies ClaudeSessionStartEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "session-empty": { kind: "noop" },
        "session-star": { kind: "noop" },
        "session-exact": { kind: "noop" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("SessionStart", entries);
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedCalls: RecordedCall[] = [
      { pluginId: "session-empty", event: { source: "resume" } },
      { pluginId: "session-star", event: { source: "resume" } },
      { pluginId: "session-exact", event: { source: "resume" } },
    ];

    // act
    await handler(event, context);

    // assert
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  for (const { source, expectedPluginIds } of [
    { source: "clear", expectedPluginIds: ["session-any", "session-clear"] },
    { source: "startup", expectedPluginIds: ["session-any", "session-startup"] },
  ] as const) {
    test(`filters SessionStart matchers on the Claude-side source ${source} (D-CF5-01)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const context = createExtensionContext("/workspace/dispatch-session-source");
      runtime.setRoutingBucket("SessionStart", [
        createRoutingEntry({
          pluginId: "session-any",
          claudeEvent: "SessionStart",
          rawMatcher: "*",
          declarationIndex: 0,
        }),
        createRoutingEntry({
          pluginId: "session-clear",
          claudeEvent: "SessionStart",
          rawMatcher: "clear",
          declarationIndex: 1,
        }),
        createRoutingEntry({
          pluginId: "session-startup",
          claudeEvent: "SessionStart",
          rawMatcher: "startup",
          declarationIndex: 2,
        }),
      ]);
      const executorCalls: RecordedCall[] = [];
      const executor = createRecordingExecutor(
        {
          "session-any": { kind: "noop" },
          "session-clear": { kind: "noop" },
          "session-startup": { kind: "noop" },
        },
        executorCalls,
      );
      const handler = compositeHandlerFor(
        runtime,
        "SessionStart",
        runtime.currentGeneration(),
        undefined,
        executor,
      );

      // act
      await handler({ source }, context);

      // assert
      assert.deepStrictEqual(
        executorCalls,
        expectedPluginIds.map((pluginId) => ({ pluginId, event: { source } })),
      );
    });
  }

  test("runs only the SessionStart hooks of the plugins that a late SessionStart names (HOOKLATESS-D1)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-session-late");
    const event = {
      source: "startup",
      newPluginsOnly: new Set(["session-added@dispatch-catalog"]),
    } satisfies ClaudeSessionStartEvent;
    runtime.setRoutingBucket("SessionStart", [
      createRoutingEntry({
        pluginId: "session-seen",
        claudeEvent: "SessionStart",
        rawMatcher: "*",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "session-added",
        claudeEvent: "SessionStart",
        rawMatcher: "*",
        declarationIndex: 1,
      }),
    ]);
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "session-seen": { kind: "noop" }, "session-added": { kind: "noop" } },
      executorCalls,
    );
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    await handler(event, context);

    // assert
    assert.deepStrictEqual(executorCalls, [{ pluginId: "session-added", event }]);
  });

  for (const { reason, expectedPluginIds } of [
    { reason: "other", expectedPluginIds: ["session-end-empty", "session-end-other"] },
    { reason: "clear", expectedPluginIds: ["session-end-empty", "session-end-clear"] },
  ] as const) {
    test(`filters SessionEnd matchers on the Claude-side reason ${reason} (D-CF5-02)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const context = createExtensionContext("/workspace/dispatch-session-reason");
      runtime.setRoutingBucket("SessionEnd", [
        createRoutingEntry({
          pluginId: "session-end-empty",
          claudeEvent: "SessionEnd",
          rawMatcher: "",
          declarationIndex: 0,
        }),
        createRoutingEntry({
          pluginId: "session-end-other",
          claudeEvent: "SessionEnd",
          rawMatcher: "other",
          declarationIndex: 1,
        }),
        createRoutingEntry({
          pluginId: "session-end-clear",
          claudeEvent: "SessionEnd",
          rawMatcher: "clear",
          declarationIndex: 2,
        }),
      ]);
      const executorCalls: RecordedCall[] = [];
      const executor = createRecordingExecutor(
        {
          "session-end-empty": { kind: "noop" },
          "session-end-other": { kind: "noop" },
          "session-end-clear": { kind: "noop" },
        },
        executorCalls,
      );
      const handler = compositeHandlerFor(
        runtime,
        "SessionEnd",
        runtime.currentGeneration(),
        undefined,
        executor,
      );

      // act
      await handler({ reason }, context);

      // assert
      assert.deepStrictEqual(
        executorCalls,
        expectedPluginIds.map((pluginId) => ({ pluginId, event: { reason } })),
      );
    });
  }
});

// A plugin MCP tool under its Claude Code name, as the adapter cases call it.
const ADAPTER_TOOL = "mcp__plugin_demo_stub__echo";

describe("toolResultCompositeHandler", () => {
  test("a batch hook alone keeps the input of a tool result for the end of the turn", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const context = createExtensionContext("/workspace/batch");
    runtime.setRoutingBucket("PostToolBatch", [
      createRoutingEntry({
        pluginId: "batch",
        claudeEvent: "PostToolBatch",
        rawMatcher: "",
        declarationIndex: 0,
      }),
    ]);
    const handler = toolResultCompositeHandler(runtime, runtime.currentGeneration());
    const event = createToolResultEvent(false);

    // act
    const output = await handler(event, context);

    // assert
    assert.equal(output, undefined);
    assert.deepStrictEqual(runtime.batchInputs.get(event.toolCallId), event);
  });

  test("returns undefined from a stale tool-result closure without dispatching", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-stale");
    const entry = createRoutingEntry({
      pluginId: "stale-result",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    runtime.setRoutingBucket("PostToolUse", [entry]);
    const handler = toolResultCompositeHandler(runtime, runtime.currentGeneration());
    runtime.advanceGeneration();
    const expectedOutput = undefined;

    // act
    const output = await handler(createToolResultEvent(false), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
  });

  test("drops a tool-result decision when its executor becomes stale while awaited", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-stale-await");
    const entry = createRoutingEntry({
      pluginId: "stale-result-await",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    runtime.setRoutingBucket("PostToolUse", [entry]);
    let finishExecution: ((result: HookExecResult) => void) | undefined;
    const executor: HookExecutor = () =>
      new Promise((resolve) => {
        finishExecution = resolve;
      });
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const event = createToolResultEvent(false);
    const pending = handler(event, context);
    runtime.advanceGeneration();

    // act
    finishDeferredExecution(finishExecution, { kind: "block", reason: "stale block" });
    const output = await pending;

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(event, createToolResultEvent(false));
  });

  test("returns undefined from a live tool-result closure with an empty bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-empty");
    const handler = toolResultCompositeHandler(runtime, runtime.currentGeneration());
    const expectedOutput = undefined;

    // act
    const output = await handler(createToolResultEvent(false), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
  });

  test("routes a successful result only through the PostToolUse bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-success");
    const successEntry = createRoutingEntry({
      pluginId: "success-observer",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const failureEntry = createRoutingEntry({
      pluginId: "failure-observer",
      claudeEvent: "PostToolUseFailure",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const event = createToolResultEvent(false);
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "success-observer": { kind: "noop" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PostToolUse", [successEntry]);
    runtime.setRoutingBucket("PostToolUseFailure", [failureEntry]);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = undefined;
    const expectedCalls: RecordedCall[] = [
      { pluginId: "success-observer", event: createToolResultEvent(false) },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("delivers one actual edit result to each pair before folding replacements", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", [
      createRoutingEntry({
        pluginId: "first",
        claudeEvent: "PostToolUse",
        rawMatcher: "Edit",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "second",
        claudeEvent: "PostToolUse",
        rawMatcher: "Edit",
        declarationIndex: 1,
      }),
    ]);
    const event: ToolResultEvent = {
      ...createToolResultEvent(false, "edit"),
      input: {
        path: "document.txt",
        edits: [
          { oldText: "first", newText: "one" },
          { oldText: "second", newText: "two" },
        ],
      },
      content: [{ type: "text", text: "Successfully replaced 2 blocks" }],
      details: { path: "document.txt", replacements: 2 },
      structuredContent: { replacements: 2 },
    };
    const original = structuredClone(event);
    const received: ToolResultEvent[] = [];
    const executor: HookExecutor = (entry, hookEvent) => {
      received.push(hookEvent as ToolResultEvent);
      return Promise.resolve({
        kind: "mutate",
        updatedToolOutput: {
          filePath: "/workspace/edit-results/document.txt",
          newString: `${entry.pluginId} replacement`,
        },
      });
    };

    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(event, createExtensionContext("/workspace/edit-results"));

    // assert
    assert.deepStrictEqual(
      received.map((seen) => seen.input),
      [
        {
          file_path: "/workspace/edit-results/document.txt",
          old_string: "first",
          new_string: "one",
        },
        {
          file_path: "/workspace/edit-results/document.txt",
          old_string: "first",
          new_string: "one",
        },
        {
          file_path: "/workspace/edit-results/document.txt",
          old_string: "second",
          new_string: "two",
        },
        {
          file_path: "/workspace/edit-results/document.txt",
          old_string: "second",
          new_string: "two",
        },
      ],
    );
    assert.deepStrictEqual(
      received.map((seen) => seen.toolCallId),
      ["dispatch-call#1", "dispatch-call#1", "dispatch-call#2", "dispatch-call#2"],
    );
    for (const seen of received) {
      assert.strictEqual(seen.content, event.content);
      assert.strictEqual(seen.details, event.details);
      assert.strictEqual(seen.structuredContent, event.structuredContent);
    }

    assert.deepStrictEqual(output, {
      content: [{ type: "text", text: "/workspace/edit-results/document.txt: second replacement" }],
      details: null,
    });
    assert.deepStrictEqual(event, original);
  });

  test("drops every edit pair result when the hook generation changes", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", [
      createRoutingEntry({
        pluginId: "late",
        claudeEvent: "PostToolUse",
        rawMatcher: "Edit",
        declarationIndex: 0,
      }),
    ]);
    const event: ToolResultEvent = {
      ...createToolResultEvent(false, "edit"),
      input: {
        path: "document.txt",
        edits: [
          { oldText: "first", newText: "one" },
          { oldText: "second", newText: "two" },
        ],
      },
    };
    const original = structuredClone(event);
    let calls = 0;
    const executor: HookExecutor = () => {
      calls += 1;
      runtime.advanceGeneration();
      return Promise.resolve({
        kind: "mutate",
        updatedToolOutput: { content: [{ type: "text", text: "stale" }] },
      });
    };

    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(event, createExtensionContext("/workspace/stale-edit"));

    // assert
    assert.strictEqual(output, undefined);
    assert.strictEqual(calls, 1);
    assert.deepStrictEqual(event, original);
  });

  test("routes a failed result only through the PostToolUseFailure bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-failure");
    const successEntry = createRoutingEntry({
      pluginId: "success-observer",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const failureEntry = createRoutingEntry({
      pluginId: "failure-observer",
      claudeEvent: "PostToolUseFailure",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const event = createToolResultEvent(true);
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "failure-observer": { kind: "noop" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PostToolUse", [successEntry]);
    runtime.setRoutingBucket("PostToolUseFailure", [failureEntry]);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = undefined;
    const expectedCalls: RecordedCall[] = [
      { pluginId: "failure-observer", event: createToolResultEvent(true) },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("gives duplicate edit pairs the same failure without accepting output changes", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUseFailure", [
      createRoutingEntry({
        pluginId: "failure",
        claudeEvent: "PostToolUseFailure",
        rawMatcher: "Edit",
        declarationIndex: 0,
      }),
    ]);
    const event: ToolResultEvent = {
      ...createToolResultEvent(true, "edit"),
      input: {
        path: "document.txt",
        edits: [
          { oldText: "missing", newText: "one" },
          { oldText: "missing", newText: "one" },
        ],
      },
      content: [
        { type: "text", text: "Could not find edits[0]" },
        { type: "image", data: "aGVsbG8=", mimeType: "image/png" },
      ],
      details: { failedIndex: 0 },
    };
    const original = structuredClone(event);
    const received: ToolResultEvent[] = [];
    const executor: HookExecutor = (_entry, hookEvent) => {
      received.push(hookEvent as ToolResultEvent);
      return Promise.resolve({
        kind: "mutate",
        updatedToolOutput: { content: [{ type: "text", text: "replaced" }], isError: false },
      });
    };

    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(event, createExtensionContext("/workspace/failed-edit"));

    // assert
    assert.strictEqual(output, undefined);
    assert.strictEqual(received.length, 2);
    assert.deepStrictEqual(
      received.map((seen) => seen.input),
      [
        {
          file_path: "/workspace/failed-edit/document.txt",
          old_string: "missing",
          new_string: "one",
        },
        {
          file_path: "/workspace/failed-edit/document.txt",
          old_string: "missing",
          new_string: "one",
        },
      ],
    );
    for (const seen of received) {
      assert.strictEqual(seen.content, event.content);
      assert.strictEqual(seen.details, event.details);
      assert.strictEqual(seen.isError, true);
    }

    assert.deepStrictEqual(event, original);
  });

  test("adapts a block without a reason to the tool output and the default feedback", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-block-empty");
    const entry = createRoutingEntry({
      pluginId: "block-empty",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor({ "block-empty": { kind: "block" } }, executorCalls);
    runtime.setRoutingBucket("PostToolUse", [entry]);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = {
      content: [
        { type: "text", text: "original output" },
        {
          type: "text",
          text: 'PostToolUse:Bash hook blocking error from command: "printf block-empty": Blocked by hook',
        },
      ],
      isError: false,
    };
    const expectedCalls: RecordedCall[] = [
      { pluginId: "block-empty", event: createToolResultEvent(false) },
    ];

    // act
    const output = await handler(createToolResultEvent(false), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("adapts the first reasoned block after running every tool-result entry", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-block");
    const firstEntry = createRoutingEntry({
      pluginId: "block-first",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const laterEntry = createRoutingEntry({
      pluginId: "block-later",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 1,
    });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "block-first": { kind: "block", reason: "tool denied" },
        "block-later": { kind: "block", reason: "later denial" },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PostToolUse", [firstEntry, laterEntry]);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = {
      content: [
        { type: "text", text: "original output" },
        {
          type: "text",
          text: 'PostToolUse:Bash hook blocking error from command: "printf block-first": tool denied',
        },
      ],
      isError: false,
    };
    const expectedCalls: RecordedCall[] = [
      { pluginId: "block-first", event: createToolResultEvent(false) },
      { pluginId: "block-later", event: createToolResultEvent(false) },
    ];

    // act
    const output = await handler(createToolResultEvent(false), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("applies a tool-output mutation through the selected result bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-mutate");
    const entry = createRoutingEntry({
      pluginId: "result-mutation",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const event = createToolResultEvent(false);
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "result-mutation": {
          kind: "mutate",
          updatedToolOutput: {
            stdout: "patched output",
          },
        },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PostToolUse", [entry]);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = {
      content: [{ type: "text", text: "patched output" }],
      details: null,
    };
    const expectedEvent: ToolResultEvent = createToolResultEvent(false);
    const expectedCalls: RecordedCall[] = [
      { pluginId: "result-mutation", event: createToolResultEvent(false) },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(event, expectedEvent);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("a failed tool hook stops the run even without a notice channel", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/tool-result-stop");
    const aborted: boolean[] = [];
    context.abort = () => {
      aborted.push(runtime.hookStopped);
    };

    const entry = createRoutingEntry({
      pluginId: "result-stop",
      claudeEvent: "PostToolUseFailure",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "result-stop": { kind: "stop", stopReason: "result stop" } },
      executorCalls,
    );
    runtime.setRoutingBucket("PostToolUseFailure", [entry]);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = undefined;
    const expectedCalls: RecordedCall[] = [
      { pluginId: "result-stop", event: createToolResultEvent(true) },
    ];

    // act
    const output = await handler(createToolResultEvent(true), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
    assert.deepStrictEqual(aborted, [true]);
  });

  test("starts no hook for a failed result under an aborted turn signal (D-BG-402)", async (t) => {
    // arrange
    const readDiagnostics = observeHookDebug(t);
    const expectedCalls: RecordedCall[] = [];

    // act
    const { output, calls } = await runBashToolResult(true, AbortSignal.abort());

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(calls, expectedCalls);
    assert.deepStrictEqual(readDiagnostics(), [
      "[hooks] dispatch: no PostToolUseFailure hook on a cancelled tool call",
    ]);
  });

  test("runs the PostToolUseFailure hook for a failed result under a live turn signal", async () => {
    // arrange
    const expectedCalls: RecordedCall[] = [
      { pluginId: "failure", event: createToolResultEvent(true) },
    ];

    // act
    const { calls } = await runBashToolResult(true, new AbortController().signal);

    // assert
    assert.deepStrictEqual(calls, expectedCalls);
  });

  test("runs the PostToolUse hook for a successful result under an aborted turn signal (D-BG-402)", async () => {
    // arrange
    const expectedCalls: RecordedCall[] = [
      { pluginId: "after", event: createToolResultEvent(false) },
    ];

    // act
    const { calls } = await runBashToolResult(false, AbortSignal.abort());

    // assert
    assert.deepStrictEqual(calls, expectedCalls);
  });

  for (const code of ["tool_error", "call_failed"]) {
    test(`routes a pi-mcp-adapter ${code} result to the PostToolUseFailure hook (D-BG-404)`, async () => {
      // arrange
      const reads: string[] = [];
      const expectedCalls: RecordedCall[] = [
        {
          pluginId: "failure-observer",
          event: { ...adapterToolResult({ error: code }), isError: true },
        },
      ];

      // act
      const { calls } = await runAdapterToolResult({ error: code }, true, reads);

      // assert
      assert.deepStrictEqual(calls, expectedCalls);
      assert.deepStrictEqual(reads, ["proxyRuleApplies", `identify ${ADAPTER_TOOL}`]);
    });
  }

  test("keeps a tool_error result on PostToolUse while pi-mcp-adapter is not the active implementation (D-BG-404)", async () => {
    // arrange
    const reads: string[] = [];
    const expectedCalls: RecordedCall[] = [
      { pluginId: "success-observer", event: adapterToolResult({ error: "tool_error" }) },
    ];

    // act
    const { calls } = await runAdapterToolResult({ error: "tool_error" }, false, reads);

    // assert
    assert.deepStrictEqual(calls, expectedCalls);
    assert.deepStrictEqual(reads, ["proxyRuleApplies", `identify ${ADAPTER_TOOL}`]);
  });

  for (const { name, details } of [
    { name: "undefined details", details: undefined },
    { name: "null details", details: null },
    { name: "details without an error", details: {} },
    { name: "a non-string error", details: { error: 1 } },
    { name: "another adapter code", details: { error: "input_required_needs_ui" } },
  ]) {
    test(`keeps a result with ${name} on PostToolUse without reading the proxy rule (D-BG-404)`, async () => {
      // arrange
      const reads: string[] = [];
      const expectedCalls: RecordedCall[] = [
        { pluginId: "success-observer", event: adapterToolResult(details) },
      ];

      // act
      const { calls } = await runAdapterToolResult(details, true, reads);

      // assert
      assert.deepStrictEqual(calls, expectedCalls);
      assert.deepStrictEqual(reads, [`identify ${ADAPTER_TOOL}`]);
    });
  }

  test("labels a block on a pi-mcp-adapter failure as PostToolUseFailure (D-BG-404)", async () => {
    // arrange
    const reads: string[] = [];
    const block: HookExecResult = { kind: "block", reason: "look again" };

    // act
    const { output } = await runAdapterToolResult({ error: "tool_error" }, true, reads, block);

    // assert
    assert.deepStrictEqual(output, {
      content: [
        { type: "text", text: "original output" },
        {
          type: "text",
          text: `PostToolUseFailure:${ADAPTER_TOOL} hook blocking error from command: "printf failure-observer": look again`,
        },
      ],
      isError: true,
    });
  });

  test("starts no hook for a pi-mcp-adapter failure under an aborted turn signal (D-BG-402, D-BG-404)", async () => {
    // arrange
    const reads: string[] = [];
    const expectedCalls: RecordedCall[] = [];

    // act
    const { calls } = await runAdapterToolResult(
      { error: "tool_error" },
      true,
      reads,
      { kind: "noop" },
      AbortSignal.abort(),
    );

    // assert
    assert.deepStrictEqual(calls, expectedCalls);
  });
});

// Runs one bash tool result under `signal`, with a PostToolUse hook `after`
// and a PostToolUseFailure hook `failure`, both matching Bash.
async function runBashToolResult(
  isError: boolean,
  signal: AbortSignal,
): Promise<{
  readonly output: Awaited<ReturnType<ReturnType<typeof toolResultCompositeHandler>>>;
  readonly calls: RecordedCall[];
}> {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const context = createExtensionContext("/workspace/tool-result-signal");
  context.signal = signal;
  runtime.setRoutingBucket("PostToolUse", [
    createRoutingEntry({
      pluginId: "after",
      claudeEvent: "PostToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    }),
  ]);
  runtime.setRoutingBucket("PostToolUseFailure", [
    createRoutingEntry({
      pluginId: "failure",
      claudeEvent: "PostToolUseFailure",
      rawMatcher: "Bash",
      declarationIndex: 0,
    }),
  ]);
  const calls: RecordedCall[] = [];
  const executor = createRecordingExecutor(
    { after: { kind: "noop" }, failure: { kind: "noop" } },
    calls,
  );
  const handler = toolResultCompositeHandler(
    runtime,
    runtime.currentGeneration(),
    undefined,
    executor,
  );
  const output = await handler(createToolResultEvent(isError), context);
  return { output, calls };
}

describe("composite per-event adapters", () => {
  test("adapts a PreToolUse block without a reason to Claude Code's default hook error", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/pre-tool-block-empty");
    const entry = createRoutingEntry({
      pluginId: "pre-tool-block-empty",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "pre-tool-block-empty": { kind: "block" } },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = { block: true, reason: "PreToolUse:Bash hook error: Blocked by hook" };
    const expectedCalls: RecordedCall[] = [
      { pluginId: "pre-tool-block-empty", event: createToolCallEvent() },
    ];

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("names the blocking hook's command before an exit-2 stderr reason (D-CF5-11)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/pre-tool-block-stderr");
    const entries = [
      createRoutingEntry({
        pluginId: "quiet-observer",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "stderr-guard",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 1,
      }),
    ];
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        "quiet-observer": { kind: "noop" },
        "stderr-guard": { kind: "block", reason: "blocked by policy", fromStderr: true },
      },
      executorCalls,
    );
    runtime.setRoutingBucket("PreToolUse", entries);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual(output, {
      block: true,
      reason: "PreToolUse:Bash hook error: [printf stderr-guard]: blocked by policy",
    });
  });

  test("adapts a UserPromptSubmit block to handled", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/input-block");
    const entry = createRoutingEntry({
      pluginId: "input-block",
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const event = {
      type: "input",
      text: "review hooks",
      source: "interactive",
    } satisfies InputEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "input-block": { kind: "block", reason: "handled upstream" } },
      executorCalls,
    );
    runtime.setRoutingBucket("UserPromptSubmit", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = { action: "handled" };
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "input-block",
        event: { type: "input", text: "review hooks", source: "interactive" },
      },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("drops a UserPromptSubmit mutation without additional context", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/input-mutation-empty");
    const entry = createRoutingEntry({
      pluginId: "input-mutation-empty",
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const event = {
      type: "input",
      text: "review hooks",
      source: "extension",
    } satisfies InputEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "input-mutation-empty": { kind: "mutate", updatedInput: { ignored: true } } },
      executorCalls,
    );
    runtime.setRoutingBucket("UserPromptSubmit", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = undefined;
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "input-mutation-empty",
        event: { type: "input", text: "review hooks", source: "extension" },
      },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("stops the prompt on a UserPromptSubmit continue false (D-CF5-11)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/input-stop");
    const entry = createRoutingEntry({
      pluginId: "input-stop",
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const event = {
      type: "input",
      text: "review hooks",
      source: "interactive",
    } satisfies InputEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "input-stop": { kind: "stop", stopReason: "input stop" } },
      executorCalls,
    );
    runtime.setRoutingBucket("UserPromptSubmit", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = { action: "handled" };
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "input-stop",
        event: { type: "input", text: "review hooks", source: "interactive" },
      },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("drops prompt context an earlier input left before the prompt's hooks buffer theirs (D-CF5-13)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.appendPendingPromptContext({
      context: "stale context",
      scope: "user",
      marketplace: "stale-marketplace",
      pluginId: "stale-plugin",
      event: "UserPromptSubmit",
    });
    const entry = createRoutingEntry({
      pluginId: "input-context",
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex: 0,
    });
    runtime.setRoutingBucket("UserPromptSubmit", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor(
        { "input-context": { kind: "mutate", additionalContext: "fresh context" } },
        [],
      ),
    );

    // act
    await handler(
      { type: "input", text: "review hooks", source: "interactive" },
      createExtensionContext("/workspace/input-context"),
    );

    // assert
    assert.deepStrictEqual(runtime.pendingPromptContextEntries(), [
      {
        context: "fresh context",
        scope: entry.scope,
        marketplace: entry.marketplace,
        pluginId: "input-context",
        event: "UserPromptSubmit",
      },
    ]);
  });

  test("drops prompt context an earlier input left when no UserPromptSubmit hook is routed", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.appendPendingPromptContext({
      context: "stale context",
      scope: "project",
      marketplace: "stale-marketplace",
      pluginId: "stale-plugin",
      event: "UserPromptSubmit",
    });
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({}, []),
    );

    // act
    const output = await handler(
      { type: "input", text: "review hooks", source: "interactive" },
      createExtensionContext("/workspace/input-stale"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(runtime.pendingPromptContextEntries(), []);
  });

  for (const { name, streamingBehavior, left } of [
    { name: "drops", streamingBehavior: undefined, left: [] },
    {
      name: "keeps",
      streamingBehavior: "followUp",
      left: [
        {
          context: "unread context",
          scope: "project",
          marketplace: "stale-marketplace",
          pluginId: "stale-plugin",
          event: "UserPromptSubmit",
          prompt: "an earlier follow-up",
        },
      ],
    },
  ] as const) {
    test(`${name} the follow-up context Pi has not read when a prompt arrives with streaming behavior ${String(streamingBehavior)} (D-CF5-13)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.queueFollowUpContext({
        context: "unread context",
        scope: "project",
        marketplace: "stale-marketplace",
        pluginId: "stale-plugin",
        event: "UserPromptSubmit",
        prompt: "an earlier follow-up",
      });
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptSubmit",
        runtime.currentGeneration(),
        undefined,
        createRecordingExecutor({}, []),
      );

      // act
      await handler(
        {
          type: "input",
          text: "review hooks",
          source: "rpc",
          ...(streamingBehavior === undefined ? {} : { streamingBehavior }),
        },
        createExtensionContext("/workspace/follow-up-stale"),
      );

      // assert
      assert.deepStrictEqual(runtime.drainFollowUpContext(), left);
    });
  }

  test("passes a UserPromptSubmit noop through as undefined", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/input-noop");
    const entry = createRoutingEntry({
      pluginId: "input-noop",
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const event = {
      type: "input",
      text: "review hooks",
      source: "interactive",
    } satisfies InputEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor({ "input-noop": { kind: "noop" } }, executorCalls);
    runtime.setRoutingBucket("UserPromptSubmit", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedOutput = undefined;
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "input-noop",
        event: { type: "input", text: "review hooks", source: "interactive" },
      },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.deepStrictEqual(output, expectedOutput);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("sends SessionStart context to the model once its hooks finish", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/session-start-provenance");
    const entry = createRoutingEntry({
      pluginId: "session-context",
      claudeEvent: "SessionStart",
      rawMatcher: "startup",
      declarationIndex: 0,
      scope: "project",
      marketplace: "project-hooks",
    });
    const event = { source: "startup" } satisfies ClaudeSessionStartEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "session-context": { kind: "mutate", additionalContext: "project guidance" } },
      executorCalls,
    );
    runtime.setRoutingBucket("SessionStart", [entry]);
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      runtime.currentGeneration(),
      createMessagePi(sent),
      executor,
    );
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "session-context",
        event: { source: "startup" },
      },
    ];

    // act
    await handler(event, context);

    // assert
    assert.deepStrictEqual(sent, [sessionStartContextMessage(["project guidance"])]);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("sends every hook's SessionStart context when one hook blocks (D-CF5-09, HKRL-02)", async () => {
    // arrange
    const results = {
      guard: { kind: "block", reason: "denied", additionalContext: "guard context" },
      notes: { kind: "mutate", additionalContext: "notes context" },
    } satisfies Record<string, HookExecResult>;

    // act
    const sent = await sendSessionStartOf(
      results,
      "startup",
      createExtensionContext("/workspace/session-start-block"),
    );

    // assert
    assert.deepStrictEqual(sent, [sessionStartContextMessage(["guard context", "notes context"])]);
  });

  test("sends only the SessionStart values a resumed session does not hold (HKRL-02)", async () => {
    // arrange
    const cwd = "/workspace/session-start-resume";
    const sessionManager = SessionManager.inMemory(cwd, { id: "dispatch-resumed-session" });
    sessionManager.appendCustomMessageEntry(
      "claude-hook-additional-context",
      [{ type: "text", text: "SessionStart hook additional context: held context" }],
      false,
      { event: "SessionStart", values: ["held context"] },
    );
    const context = Object.assign(createExtensionContext(cwd), { sessionManager });
    const results = {
      held: { kind: "mutate", additionalContext: "held context" },
      fresh: { kind: "mutate", additionalContext: "fresh context" },
    } satisfies Record<string, HookExecResult>;

    // act
    const sent = await sendSessionStartOf(results, "resume", context);

    // assert
    assert.deepStrictEqual(sent, [sessionStartContextMessage(["fresh context"])]);
  });

  test("drops a SessionEnd block after observing it", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/session-end-block");
    const entry = createRoutingEntry({
      pluginId: "session-end-block",
      claudeEvent: "SessionEnd",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const event = { reason: "other" } satisfies ClaudeSessionEndEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "session-end-block": { kind: "block", reason: "ignored block" } },
      executorCalls,
    );
    runtime.setRoutingBucket("SessionEnd", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "SessionEnd",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedCalls: RecordedCall[] = [
      {
        pluginId: "session-end-block",
        event: { reason: "other" },
      },
    ];

    // act
    await handler(event, context);

    // assert
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  for (const { reason, expectedPluginIds } of [
    { reason: "manual", expectedPluginIds: ["pre-any", "pre-manual"] },
    { reason: "threshold", expectedPluginIds: ["pre-any", "pre-auto"] },
    { reason: "overflow", expectedPluginIds: ["pre-any", "pre-auto"] },
  ] as const) {
    test(`filters PreCompact matchers on the trigger of a ${reason} compaction (D-CF5-04)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const context = createExtensionContext("/workspace/pre-compact-trigger");
      runtime.setRoutingBucket(
        "PreCompact",
        ["pre-any", "pre-manual", "pre-auto"].map((pluginId, declarationIndex) =>
          createRoutingEntry({
            pluginId,
            claudeEvent: "PreCompact",
            rawMatcher: ["*", "manual", "auto"][declarationIndex] ?? "",
            declarationIndex,
          }),
        ),
      );
      const event = {
        type: "session_before_compact",
        preparation: {
          firstKeptEntryId: "kept-entry",
          messagesToSummarize: [],
          turnPrefixMessages: [],
          isSplitTurn: false,
          tokensBefore: 256,
          fileOps: {
            read: new Set<string>(),
            written: new Set<string>(),
            edited: new Set<string>(),
          },
          settings: { enabled: true, reserveTokens: 100, keepRecentTokens: 50 },
        },
        branchEntries: [],
        reason,
        willRetry: false,
        signal: new AbortController().signal,
      } satisfies SessionBeforeCompactEvent;
      const executorCalls: RecordedCall[] = [];
      const executor = createRecordingExecutor(
        {
          "pre-any": { kind: "noop" },
          "pre-manual": { kind: "noop" },
          "pre-auto": { kind: "noop" },
        },
        executorCalls,
      );
      const handler = compositeHandlerFor(
        runtime,
        "PreCompact",
        runtime.currentGeneration(),
        undefined,
        executor,
      );

      // act
      await handler(event, context);

      // assert
      assert.deepStrictEqual(
        executorCalls,
        expectedPluginIds.map((pluginId) => ({ pluginId, event: structuredClone(event) })),
      );
    });
  }

  for (const { reason, expectedPluginIds } of [
    { reason: "manual", expectedPluginIds: ["post-any", "post-manual"] },
    { reason: "threshold", expectedPluginIds: ["post-any", "post-auto"] },
    { reason: "overflow", expectedPluginIds: ["post-any", "post-auto"] },
  ] as const) {
    test(`filters PostCompact matchers on the trigger of a ${reason} compaction (D-CF5-04)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const context = createExtensionContext("/workspace/post-compact-trigger");
      runtime.setRoutingBucket(
        "PostCompact",
        ["post-any", "post-manual", "post-auto"].map((pluginId, declarationIndex) =>
          createRoutingEntry({
            pluginId,
            claudeEvent: "PostCompact",
            rawMatcher: ["", "manual", "auto"][declarationIndex] ?? "",
            declarationIndex,
          }),
        ),
      );
      const event = {
        type: "session_compact",
        compactionEntry: {
          type: "compaction",
          id: "compaction-trigger",
          parentId: "parent-entry",
          timestamp: "2026-08-31T12:00:00.000Z",
          summary: "trigger summary",
          firstKeptEntryId: "kept-entry",
          tokensBefore: 256,
        },
        fromExtension: false,
        reason,
        willRetry: false,
      } satisfies SessionCompactEvent;
      const executorCalls: RecordedCall[] = [];
      const executor = createRecordingExecutor(
        {
          "post-any": { kind: "noop" },
          "post-manual": { kind: "noop" },
          "post-auto": { kind: "noop" },
        },
        executorCalls,
      );
      const handler = compositeHandlerFor(
        runtime,
        "PostCompact",
        runtime.currentGeneration(),
        undefined,
        executor,
      );

      // act
      await handler(event, context);

      // assert
      assert.deepStrictEqual(
        executorCalls,
        expectedPluginIds.map((pluginId) => ({ pluginId, event: structuredClone(event) })),
      );
    });
  }

  test("drops a PreCompact stop after observing it", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/pre-compact-stop");
    const entry = createRoutingEntry({
      pluginId: "pre-compact-stop",
      claudeEvent: "PreCompact",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const abortController = new AbortController();
    const event = {
      type: "session_before_compact",
      preparation: {
        firstKeptEntryId: "kept-entry",
        messagesToSummarize: [],
        turnPrefixMessages: [],
        isSplitTurn: false,
        tokensBefore: 256,
        fileOps: { read: new Set<string>(), written: new Set<string>(), edited: new Set<string>() },
        settings: { enabled: true, reserveTokens: 100, keepRecentTokens: 50 },
      },
      branchEntries: [],
      customInstructions: "focus on hooks",
      reason: "manual",
      willRetry: false,
      signal: abortController.signal,
    } satisfies SessionBeforeCompactEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "pre-compact-stop": { kind: "stop", stopReason: "ignored stop" } },
      executorCalls,
    );
    runtime.setRoutingBucket("PreCompact", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "PreCompact",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedCalls: RecordedCall[] = [
      { pluginId: "pre-compact-stop", event: structuredClone(event) },
    ];

    // act
    const output = await handler(event, context);

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });

  test("cancels the compaction on a PreCompact block, as Claude Code does", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreCompact", routedEntries("PreCompact", ["quiet", "keeper"]));
    const handler = compositeHandlerFor(
      runtime,
      "PreCompact",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor(
        { quiet: { kind: "noop" }, keeper: { kind: "block", reason: "keep", fromStderr: true } },
        [],
      ),
    );

    // act
    const output = await handler(
      { reason: "threshold" } as SessionBeforeCompactEvent,
      createExtensionContext("/workspace/pre-compact-block"),
    );

    // assert
    assert.deepStrictEqual(output, { cancel: true });
  });

  test("cancels the compaction on a PreCompact block that follows another hook's stop", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreCompact", routedEntries("PreCompact", ["stopper", "keeper"]));
    const handler = compositeHandlerFor(
      runtime,
      "PreCompact",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor(
        { stopper: { kind: "stop" }, keeper: { kind: "block", reason: "keep", fromStderr: true } },
        [],
      ),
    );

    // act
    const output = await handler(
      { reason: "manual" } as SessionBeforeCompactEvent,
      createExtensionContext("/workspace/pre-compact-stop-and-block"),
    );

    // assert
    assert.deepStrictEqual(output, { cancel: true });
  });

  test("passes a PostCompact noop through after observing it", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/post-compact-noop");
    const entry = createRoutingEntry({
      pluginId: "post-compact-noop",
      claudeEvent: "PostCompact",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const event = {
      type: "session_compact",
      compactionEntry: {
        type: "compaction",
        id: "compaction-entry",
        parentId: "parent-entry",
        timestamp: "2026-08-31T12:00:00.000Z",
        summary: "hook summary",
        firstKeptEntryId: "kept-entry",
        tokensBefore: 256,
      },
      fromExtension: false,
      reason: "threshold",
      willRetry: false,
    } satisfies SessionCompactEvent;
    const executorCalls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { "post-compact-noop": { kind: "noop" } },
      executorCalls,
    );
    runtime.setRoutingBucket("PostCompact", [entry]);
    const handler = compositeHandlerFor(
      runtime,
      "PostCompact",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const expectedCalls: RecordedCall[] = [
      { pluginId: "post-compact-noop", event: structuredClone(event) },
    ];

    // act
    await handler(event, context);

    // assert
    assert.deepStrictEqual(executorCalls, expectedCalls);
  });
});

/**
 * A real `ExtensionAPI` value for the optional `pi` collaborator. Every member
 * throws on call: `dispatch.ts` forwards the inventory to the executor and
 * never reads it, so a read from inside dispatch is itself the defect this
 * value detects.
 */
function createPiInventory(): ExtensionAPI {
  return {
    on(_event: string, _handler: unknown): void {
      throw new Error("composite dispatch must not register Pi listeners");
    },
    sendMessage(_message: unknown, _options: unknown): void {
      throw new Error("composite dispatch must not send Pi messages");
    },
  } as ExtensionAPI;
}

/** Records the inventory each dispatch hands its executor, in call order. */
function createPiObservingExecutor(observed: Array<ExtensionAPI | undefined>): HookExecutor {
  return (_entry, _event, _context, pi) => {
    observed.push(pi);
    return Promise.resolve({ kind: "noop" });
  };
}

/** Collects the OBS-01 debug lines a case's dispatch emits, restoring the flag after. */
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

describe("optional Pi inventory collaborator", () => {
  test("compositeHandlerFor hands a supplied inventory to the executor and undefined without one", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-pi-composite");
    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "pi-observer",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ]);
    const inventory = createPiInventory();
    const observed: Array<ExtensionAPI | undefined> = [];
    const executor = createPiObservingExecutor(observed);
    const withInventory = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      inventory,
      executor,
    );
    const withoutInventory = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const suppliedOutput = await withInventory(createToolCallEvent(), context);
    const omittedOutput = await withoutInventory(createToolCallEvent(), context);

    // assert
    assert.deepStrictEqual([suppliedOutput, omittedOutput], [undefined, undefined]);
    assert.strictEqual(observed.length, 2);
    assert.strictEqual(observed[0], inventory);
    assert.strictEqual(observed[1], undefined);
  });

  test("toolResultCompositeHandler hands a supplied inventory to the executor and undefined without one", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-pi-tool-result");
    runtime.setRoutingBucket("PostToolUse", [
      createRoutingEntry({
        pluginId: "pi-result-observer",
        claudeEvent: "PostToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ]);
    const inventory = createPiInventory();
    const observed: Array<ExtensionAPI | undefined> = [];
    const executor = createPiObservingExecutor(observed);
    const withInventory = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      inventory,
      executor,
    );
    const withoutInventory = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const suppliedOutput = await withInventory(createToolResultEvent(false), context);
    const omittedOutput = await withoutInventory(createToolResultEvent(false), context);

    // assert
    assert.deepStrictEqual([suppliedOutput, omittedOutput], [undefined, undefined]);
    assert.strictEqual(observed.length, 2);
    assert.strictEqual(observed[0], inventory);
    assert.strictEqual(observed[1], undefined);
  });

  test("collectBucketOutcomes hands a supplied inventory to the executor and undefined without one", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-pi-outcomes");
    const bucket = [
      createRoutingEntry({
        pluginId: "pi-outcome-observer",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ];
    const inventory = createPiInventory();
    const observed: Array<ExtensionAPI | undefined> = [];
    const executor = createPiObservingExecutor(observed);
    const event = createToolCallEvent();

    // act
    const suppliedOutcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      event,
      context,
      inventory,
      () => true,
      executor,
    );
    const omittedOutcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      event,
      context,
      undefined,
      () => true,
      executor,
    );

    // assert
    assert.deepStrictEqual(suppliedOutcomes, omittedOutcomes);
    assert.strictEqual(observed.length, 2);
    assert.strictEqual(observed[0], inventory);
    assert.strictEqual(observed[1], undefined);
  });

  test("refuses an asyncRewake spawn through its own executor default when no inventory is supplied", async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-pi-async-rewake");
    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "async-rewake-plugin",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
        asyncRewake: true,
      }),
    ]);
    const readDiagnostics = observeHookDebug(t);
    // No executor: the module's own `dispatchHookExec` default runs, which is
    // where an absent inventory stops being a forwarded value and starts
    // deciding whether the async lane may spawn at all.
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
    );

    // act
    const output = await handler(createToolCallEvent(), context);

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(readDiagnostics(), [
      "[hooks] async-rewake: pi missing on async dispatch (async-rewake-plugin/PreToolUse); skipping spawn",
    ]);
  });

  test("propagates a rejecting executor rather than absorbing it into the reducer", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const context = createExtensionContext("/workspace/dispatch-pi-throwing-executor");
    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "throwing-executor-plugin",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ]);
    // The never-throws contract belongs to `dispatchHookExec`, the default this
    // seam is defaulted to. A caller that substitutes a rejecting executor is
    // outside that contract, and the reducer says so instead of hiding it.
    const executor: HookExecutor = () => Promise.reject(new Error("injected executor refused"));
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      createPiInventory(),
      executor,
    );

    // act & assert
    await assert.rejects(handler(createToolCallEvent(), context), {
      message: "injected executor refused",
    });
  });
});

// Starts every hook and holds its result until the case finishes it, so a
// case decides the order the hooks finish in.
function createHeldExecutor(started: string[]): {
  readonly executor: HookExecutor;
  readonly finish: (pluginId: string, result: HookExecResult) => void;
} {
  const pending = new Map<string, (result: HookExecResult) => void>();
  return {
    executor: (entry) => {
      started.push(entry.pluginId);
      return new Promise((resolve) => {
        pending.set(entry.pluginId, resolve);
      });
    },
    finish: (pluginId, result) => {
      finishDeferredExecution(pending.get(pluginId), result);
    },
  };
}

// Lets the started executors reach their held promises.
async function settleStartedHooks(): Promise<void> {
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

function preToolUseEntries(pluginIds: readonly string[]): RoutingEntry[] {
  return pluginIds.map((pluginId, declarationIndex) =>
    createRoutingEntry({
      pluginId,
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex,
    }),
  );
}

function setModelBucket(runtime: HooksRuntime, event: BucketAEvent, entries: RoutingEntry[]): void {
  for (const entry of entries) {
    if (entry.handlerDecl.type === "prompt" || entry.handlerDecl.type === "agent") {
      runtime.setParsedConfig(entry.pluginId, {
        prefix: entry.pluginId,
        installedAt: "2026-01-01T00:00:00.000Z",
        ...entry,
        config: { [event]: [{ hooks: [entry.handlerDecl] }] },
        ifPredicates: new Map(),
      });
    }
  }

  runtime.setRoutingBucket(event, entries);
}

describe("parallel run and routing-order fold", () => {
  for (const { handlerDecl, name } of [
    { handlerDecl: { type: "command", command: "guard.sh" }, name: "guard.sh" },
    {
      handlerDecl: { type: "http", url: "https://hooks.example/guard?trace=private" },
      name: "https://hooks.example/guard",
    },
  ]) {
    test(`keeps the first ${handlerDecl.type} denial when a later prompt hook ends the turn`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const generation = runtime.advanceGeneration();
      const [first, second] = preToolUseEntries(["first", "second"]);
      assert.ok(first && second);
      setModelBucket(runtime, "PreToolUse", [
        { ...first, handlerDecl },
        { ...second, handlerDecl: { type: "prompt", prompt: "Check $ARGUMENTS" } },
      ]);
      const held = createHeldExecutor([]);
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        generation,
        undefined,
        held.executor,
      );
      const context = createExtensionContext("/workspace/mixed");
      const denial = {
        kind: "block",
        reason: "first reason",
        fromStderr: true,
      } satisfies HookExecResult;

      // act
      const pending = handler(createToolCallEvent(), context);
      await settleStartedHooks();
      held.finish("second", { kind: "block", reason: "later reason", endsTurn: true });
      held.finish("first", denial);
      const decision = await pending;
      const next = handler({ ...createToolCallEvent(), toolCallId: "independent" }, context);
      await settleStartedHooks();
      held.finish("first", denial);
      held.finish("second", { kind: "noop" });
      const independent = await next;

      // assert
      const reason = `PreToolUse:Bash hook error: [${name}]: first reason`;
      assert.deepStrictEqual(decision, { block: true, reason, terminate: true });
      assert.deepStrictEqual(independent, { block: true, reason });
      assert.deepStrictEqual(denial, { kind: "block", reason: "first reason", fromStderr: true });
    });
  }

  test("an explicit stop wins over a prompt denial that ends the turn", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.advanceGeneration();
    const [judge, stop] = preToolUseEntries(["judge", "stop"]);
    assert.ok(judge && stop);
    setModelBucket(runtime, "PreToolUse", [
      { ...judge, handlerDecl: { type: "prompt", prompt: "Check $ARGUMENTS" } },
      stop,
    ]);
    const host = createNoticeHost("/workspace/prompt-stop");
    const execute = createRecordingExecutor(
      {
        judge: { kind: "block", reason: "denied", endsTurn: true },
        stop: { kind: "stop", stopReason: "halt" },
      },
      [],
    );
    const handler = compositeHandlerFor(runtime, "PreToolUse", generation, host.pi, execute);

    // act
    const decision = await handler(createToolCallEvent(), host.context);

    // assert
    assert.deepStrictEqual(decision, { block: true, reason: "halt", terminate: true });
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("PreToolUse:Bash hook stopped continuation: halt"),
    ]);
    host.capture.assertValid();
  });

  test(
    "starts every matching hook before any finishes (D-CF5-09)",
    { timeout: 5_000 },
    async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["left", "right"]));
      const gates = new Map<string, () => void>();
      const met = (pluginId: string): Promise<void> =>
        new Promise((resolve) => {
          gates.set(pluginId, resolve);
        });
      const leftMet = met("left");
      const rightMet = met("right");
      const executor: HookExecutor = async (entry) => {
        const [own, other] = entry.pluginId === "left" ? ["left", rightMet] : ["right", leftMet];
        gates.get(own)?.();
        await other;
        return { kind: "noop" };
      };

      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        executor,
      );

      // act
      const output = await handler(
        createToolCallEvent(),
        createExtensionContext("/workspace/meet"),
      );

      // assert
      assert.strictEqual(output, undefined);
    },
  );

  test("blocks with the first block in routing order whatever order the hooks finish in", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["quiet", "first", "second"]));
    const started: string[] = [];
    const held = createHeldExecutor(started);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      held.executor,
    );

    // act
    const pending = handler(createToolCallEvent(), createExtensionContext("/workspace/reverse"));
    await settleStartedHooks();
    held.finish("second", { kind: "block", reason: "r2", fromStderr: true });
    held.finish("first", { kind: "block", reason: "r1", fromStderr: true });
    held.finish("quiet", { kind: "noop" });
    const output = await pending;

    // assert
    assert.deepStrictEqual(started, ["quiet", "first", "second"]);
    assert.deepStrictEqual(output, {
      block: true,
      reason: "PreToolUse:Bash hook error: [printf first]: r1",
    });
  });

  test("lets a block win over an earlier ask (D-CF5-09)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["asker", "denier"]));
    const executor = createRecordingExecutor(
      {
        asker: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "sure?" },
        denier: { kind: "block", reason: "no" },
      },
      [],
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(createToolCallEvent(), createExtensionContext("/workspace/ask"));

    // assert
    assert.deepStrictEqual(output, { block: true, reason: "PreToolUse:Bash hook error: no" });
  });

  test("lets a block win over a mutation that adds context", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const entries = ["context", "blocker"].map((pluginId, declarationIndex) =>
      createRoutingEntry({
        pluginId,
        claudeEvent: "UserPromptSubmit",
        rawMatcher: "",
        declarationIndex,
      }),
    );
    runtime.setRoutingBucket("UserPromptSubmit", entries);
    const executor = createRecordingExecutor(
      {
        context: { kind: "mutate", additionalContext: "a" },
        blocker: { kind: "block", reason: "no", additionalContext: "b" },
      },
      [],
    );
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(
      { type: "input", text: "hello", source: "interactive" },
      createExtensionContext("/workspace/context-block"),
    );

    // assert
    assert.deepStrictEqual(output, { action: "handled" });
  });

  test("joins every hook's context in routing order whatever order they finish in", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.advanceGeneration();
    const entries = ["early", "silent", "late"].map((pluginId, declarationIndex) =>
      createRoutingEntry({
        pluginId,
        claudeEvent: "SessionStart",
        rawMatcher: "",
        declarationIndex,
        scope: "project",
      }),
    );
    runtime.setRoutingBucket("SessionStart", entries);
    const held = createHeldExecutor([]);
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      generation,
      createMessagePi(sent),
      held.executor,
    );

    // act
    const pending = handler({ source: "startup" }, createExtensionContext("/workspace/contexts"));
    await settleStartedHooks();
    held.finish("late", { kind: "mutate", additionalContext: "b" });
    held.finish("silent", { kind: "mutate", additionalContext: "" });
    held.finish("early", { kind: "mutate", additionalContext: "a" });
    await pending;

    // assert
    assert.deepStrictEqual(sent, [sessionStartContextMessage(["a", "b"])]);
  });

  test("keeps every outcome with its system message in routing order", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const entries = preToolUseEntries(["first", "second"]);
    const held = createHeldExecutor([]);

    // act
    const pending = collectBucketOutcomes(
      runtime,
      entries,
      createToolCallEvent(),
      createExtensionContext("/workspace/outcomes"),
      undefined,
      () => true,
      held.executor,
    );
    await settleStartedHooks();
    held.finish("second", { kind: "noop", systemMessage: "two" });
    held.finish("first", { kind: "block", reason: "r", systemMessage: "one" });
    const outcomes = await pending;

    // assert
    assert.deepStrictEqual(
      outcomes.map(({ entry, result }) => [entry.pluginId, result]),
      [
        ["first", { kind: "block", reason: "r", systemMessage: "one" }],
        ["second", { kind: "noop", systemMessage: "two" }],
      ],
    );
  });
});

describe("hook dedupe (D-CF5-10)", () => {
  async function sharedPrompt() {
    const runtime = createHooksRuntime();
    const ctx = createExtensionContext("/workspace/shared");
    runtime.recordProjectTrust(ctx.cwd, true);
    Object.assign(ctx, { isProjectTrusted: () => true });
    const routing = createHooksRouting(runtime, {
      readHooksJson: () =>
        Promise.resolve(
          JSON.stringify({
            hooks: { PreToolUse: [{ hooks: [{ type: "prompt", prompt: "Check" }] }] },
          }),
        ),
    });
    async function register(scope: RoutingEntry["scope"]) {
      await routing.readAndCachePluginHooks({
        scope,
        marketplace: "catalog",
        plugin: "target",
        prefix: `${scope}-target`,
        installedAt: "2026-01-01T00:00:00.000Z",
        resolvedSource: asAbsolutePluginRoot("/plugins/target"),
        hooksJsonPath: scope,
        cwd: ctx.cwd,
        logPrefix: "install",
        options: resolveOptions(undefined),
      });
      routing.rebuildRoutingTables();
    }

    await register("project");
    await register("user");
    const [project, user] = runtime.getRoutingBucket("PreToolUse");
    assert.ok(project?.scope === "project" && user?.scope === "user");
    assert.notStrictEqual(project.handlerDecl, user.handlerDecl);
    return { runtime, ctx, routing, register, project, user };
  }

  test("runs the last prompt owner once at the first position and checks its trust", async () => {
    // arrange
    const { runtime, ctx, project, user } = await sharedPrompt();
    const [between] = preToolUseEntries(["between"]);
    assert.ok(between);
    const started: string[] = [];
    const block = { kind: "block", reason: "checked" } as const;
    function collect(bucket: RoutingEntry[]) {
      return collectBucketOutcomes(
        runtime,
        bucket,
        createToolCallEvent(),
        ctx,
        undefined,
        () => true,
        (entry) => {
          started.push(`${entry.scope}/${entry.pluginId}`);
          return Promise.resolve(block);
        },
      );
    }

    // act
    const projectOnly = await collect([project]);
    const userOnly = await collect([user]);
    const both = await collect([project, between, user]);
    Object.assign(ctx, { isProjectTrusted: () => false });
    const trusted = await collect([project, user]);
    const refused = await collect([user, project]);

    // assert
    assert.deepStrictEqual(projectOnly, [{ entry: project, result: block }]);
    assert.deepStrictEqual(userOnly, [{ entry: user, result: block }]);
    assert.deepStrictEqual(both, [
      { entry: user, result: block },
      { entry: between, result: block },
    ]);
    assert.deepStrictEqual(trusted, userOnly);
    assert.deepStrictEqual(refused, [{ entry: project, result: { kind: "noop" } }]);
    assert.deepStrictEqual(started, [
      "project/target",
      "user/target",
      "user/target",
      "user/between",
      "user/target",
    ]);
  });

  for (const replaced of ["project", "user"] as const) {
    test(`checks the queued prompt's winning owner after replacement in the ${replaced} scope`, async () => {
      // arrange
      const { runtime, ctx, routing, register, user } = await sharedPrompt();
      const busy = promptChecks("PreToolUse", 12);
      setModelBucket(runtime, "PreToolUse", busy);
      routing.rebuildRoutingTables();
      const gate = deferred<HookExecResult>();
      const started: string[] = [];
      const block = { kind: "block", reason: "checked" } as const;

      // act
      const pending = collectBucketOutcomes(
        runtime,
        runtime.getRoutingBucket("PreToolUse"),
        createToolCallEvent(),
        ctx,
        undefined,
        () => true,
        (entry) => {
          started.push(`${entry.scope}/${entry.pluginId}`);
          return gate.promise;
        },
      );
      const initial = [...started];
      routing.removePluginConfigFromCache(replaced, "catalog", "target");
      await register(replaced);
      gate.resolve(block);
      const outcomes = await pending;

      // assert
      const first = busy.map((entry) => `user/${entry.pluginId}`).sort();
      assert.deepStrictEqual(initial, first);
      assert.deepStrictEqual(started, replaced === "user" ? first : [...first, "user/target"]);
      assert.deepStrictEqual(outcomes.slice(12), [
        { entry: user, result: replaced === "user" ? { kind: "noop" } : block },
      ]);
    });
  }

  test("keeps the first HTTP position with the last skill fields and a separate plugin root", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const handlerDecl = { type: "http", url: "http://127.0.0.1/check", timeout: 5 };
    const plugin = {
      ...createRoutingEntry({
        pluginId: "demo",
        claudeEvent: "PreToolUse",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      handlerDecl,
    };
    const other = { ...plugin, resolvedSource: asAbsolutePluginRoot("/plugins/other") };
    const command = createRoutingEntry({
      pluginId: "demo",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 1,
    });
    const skill = {
      ...plugin,
      declarationIndex: 2,
      handlerDecl: { ...handlerDecl, headers: { "X-Copy": "last" }, timeout: 9 },
      origin: { kind: "skill", skill: "review", start: 1, group: 0, handler: 0 } as const,
    };

    // act
    const outcomes = await collectBucketOutcomes(
      runtime,
      [plugin, command, other, skill],
      createToolCallEvent(),
      createExtensionContext("/workspace/dedupe"),
      undefined,
      () => true,
      () => Promise.resolve({ kind: "noop" }),
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        entry: { ...plugin, handlerDecl: skill.handlerDecl, origin: skill.origin },
        result: { kind: "noop" },
      },
      { entry: command, result: { kind: "noop" } },
      { entry: other, result: { kind: "noop" } },
    ]);
  });

  function hookEntry(input: {
    readonly pluginId: string;
    readonly rawMatcher: string;
    readonly declarationIndex: number;
    readonly timeout: number;
  }): RoutingEntry {
    return {
      ...createRoutingEntry({ ...input, claudeEvent: "PreToolUse" }),
      handlerDecl: { type: "command", command: "guard", timeout: input.timeout },
    };
  }

  test("runs a hook one plugin declares twice once, at the first position with the last copy's fields", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", [
      hookEntry({ pluginId: "demo", rawMatcher: "Bash", declarationIndex: 0, timeout: 5 }),
      hookEntry({ pluginId: "other", rawMatcher: "Bash", declarationIndex: 1, timeout: 6 }),
      hookEntry({ pluginId: "demo", rawMatcher: "*", declarationIndex: 2, timeout: 7 }),
    ]);
    const ran: Array<{ pluginId: string; rawMatcher: string; timeout: unknown }> = [];
    const executor: HookExecutor = (entry) => {
      ran.push({
        pluginId: entry.pluginId,
        rawMatcher: entry.rawMatcher,
        timeout: entry.handlerDecl.timeout,
      });
      return Promise.resolve({ kind: "noop" });
    };

    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    await handler(createToolCallEvent(), createExtensionContext("/workspace/dedupe"));

    // assert
    assert.deepStrictEqual(ran, [
      { pluginId: "demo", rawMatcher: "Bash", timeout: 7 },
      { pluginId: "other", rawMatcher: "Bash", timeout: 6 },
    ]);
  });

  test("keeps hooks that differ in shell, arguments, or if as separate hooks", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const base = hookEntry({
      pluginId: "demo",
      rawMatcher: "Bash",
      declarationIndex: 0,
      timeout: 1,
    });
    const bucket: RoutingEntry[] = [
      base,
      { ...base, handlerDecl: { ...base.handlerDecl, shell: "powershell" } },
      { ...base, handlerDecl: { ...base.handlerDecl, args: ["x"] } },
      { ...base, handlerDecl: { type: "command", command: "guard", if: "Bash(git *)" } },
    ];
    const ran: unknown[] = [];

    // act
    const outcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      createToolCallEvent(),
      createExtensionContext("/workspace/distinct"),
      undefined,
      () => true,
      (entry) => {
        ran.push(entry.handlerDecl);
        return Promise.resolve({ kind: "noop" });
      },
    );

    // assert
    assert.strictEqual(outcomes.length, 4);
    assert.deepStrictEqual(
      ran,
      bucket.map((entry) => entry.handlerDecl),
    );
  });

  test("D-RG10-03: runs a command that the plugin and its skill both declare once, with the skill copy's origin, fields, and options", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const pluginCopy: RoutingEntry = {
      ...hookEntry({ pluginId: "demo", rawMatcher: "Bash", declarationIndex: 0, timeout: 5 }),
      handlerDecl: { type: "command", command: "guard ${CLAUDE_PLUGIN_DATA}", timeout: 5 },
      options: resolveOptions({
        mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      }),
    };
    const skillOrigin = { kind: "skill", skill: "guard", start: 1, group: 0, handler: 0 } as const;
    const skillCopy: RoutingEntry = {
      ...pluginCopy,
      rawMatcher: "*",
      matcher: parseMatcher("*"),
      handlerDecl: { ...pluginCopy.handlerDecl, timeout: 9 },
      origin: skillOrigin,
      options: resolveOptions(undefined),
    };
    const other = hookEntry({
      pluginId: "other",
      rawMatcher: "Bash",
      declarationIndex: 0,
      timeout: 6,
    });
    const ran: unknown[] = [];
    const executor: HookExecutor = (entry) => {
      ran.push({
        pluginId: entry.pluginId,
        rawMatcher: entry.rawMatcher,
        timeout: entry.handlerDecl.timeout,
        origin: entry.origin,
        options: [...entry.options.values],
      });
      return Promise.resolve({ kind: "noop" });
    };

    const runBucket = (bucket: RoutingEntry[]): Promise<readonly unknown[]> =>
      collectBucketOutcomes(
        runtime,
        bucket,
        createToolCallEvent(),
        createExtensionContext("/workspace/shared"),
        undefined,
        () => true,
        executor,
      );

    // act
    await runBucket([pluginCopy, other]);
    await runBucket([pluginCopy, other, skillCopy]);

    // assert
    assert.deepStrictEqual(ran, [
      {
        pluginId: "demo",
        rawMatcher: "Bash",
        timeout: 5,
        origin: PLUGIN_HOOK_ORIGIN,
        options: [["mode", "fast"]],
      },
      {
        pluginId: "other",
        rawMatcher: "Bash",
        timeout: 6,
        origin: PLUGIN_HOOK_ORIGIN,
        options: [],
      },
      { pluginId: "demo", rawMatcher: "Bash", timeout: 9, origin: skillOrigin, options: [] },
      {
        pluginId: "other",
        rawMatcher: "Bash",
        timeout: 6,
        origin: PLUGIN_HOOK_ORIGIN,
        options: [],
      },
    ]);
  });
});

describe("once hooks of a skill (D-RG10-03)", () => {
  const onceHooks = {
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [
          { type: "command", command: "setup", once: true },
          { type: "command", command: "guard" },
        ],
      },
    ],
  };

  function skillStart(runtime: HooksRuntime): SkillHooksInput {
    return {
      scope: "user",
      marketplace: "dispatch-catalog",
      pluginId: "demo",
      skill: "review",
      resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
      hooks: onceHooks,
      cwd: "/workspace/once",
      drops: runtime.pluginHookDrops(),
    };
  }

  test("removes a skill's once HTTP hook after a successful reply", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "dispatch-http-skill-");
    const requests: Array<string | undefined> = [];
    const server = createServer((request, response) => {
      requests.push(request.url);
      request.resume();
      response.end("{}");
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server[Symbol.asyncDispose]());
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/skill`;
    const runtime = createHooksRuntime();
    const routing = createHooksRouting(runtime, {
      readHooksJson: () => Promise.reject(new Error("unexpected read")),
    });
    const hooks = { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "http", url, once: true }] }] };
    routing.startSkillHooks({ ...skillStart(runtime), cwd, hooks });
    const context = createExtensionContext(cwd);
    function collect() {
      return collectBucketOutcomes(
        runtime,
        runtime.getRoutingBucket("PreToolUse"),
        createToolCallEvent(),
        context,
        undefined,
        () => true,
      );
    }

    // act
    const first = await collect();
    const second = await collect();

    // assert
    assert.deepStrictEqual(
      first.map(({ result }) => result),
      [{ kind: "noop", succeeded: true }],
    );
    assert.deepStrictEqual(second, []);
    assert.deepStrictEqual(requests, ["/skill"]);
  });

  function startedRouting(): { readonly runtime: HooksRuntime; readonly routing: HooksRouting } {
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const routing = createHooksRouting(runtime, {
      readHooksJson: () => Promise.reject(new Error("no hooks file is read")),
    });
    routing.startSkillHooks(skillStart(runtime));
    return { runtime, routing };
  }

  function preToolUseHandler(
    runtime: HooksRuntime,
    executor: HookExecutor,
  ): (event: ToolCallEvent) => Promise<unknown> {
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    return (event) => handler(event, createExtensionContext("/workspace/once"));
  }

  /** An executor that holds each hook's run until the case finishes it by its command. */
  function createCommandHeldExecutor(started: string[]): {
    readonly executor: HookExecutor;
    readonly finish: (command: string, result: HookExecResult) => void;
  } {
    const pending = new Map<string, (result: HookExecResult) => void>();
    return {
      executor: (entry) => {
        const command = String(entry.handlerDecl.command);
        started.push(command);
        return new Promise((resolve) => {
          pending.set(command, resolve);
        });
      },
      finish: (command, result) => {
        finishDeferredExecution(pending.get(command), result);
      },
    };
  }

  function routedSkillHooks(runtime: HooksRuntime): unknown[] {
    return runtime
      .getRoutingBucket("PreToolUse")
      .map((entry) => [
        entry.handlerDecl.command,
        entry.origin.kind === "skill" && entry.origin.start,
      ]);
  }

  function spentSlots(runtime: HooksRuntime): unknown[] {
    return Array.from(runtime.skillHookShares.values(), (share) => [
      share.start,
      Array.from(share.spent),
    ]);
  }

  for (const { event, hook, answer } of [
    {
      event: "PreModelSwitch",
      hook: { type: "command", command: "confirm" },
      answer: { kind: "mutate", permissionDecision: "ask", succeeded: true },
    },
    {
      event: "WorktreeCreate",
      hook: { type: "command", command: "create" },
      answer: { kind: "mutate", worktreePath: "child", succeeded: true },
    },
    {
      event: "WorktreeCreate",
      hook: { type: "http", url: "https://example.com/create" },
      answer: { kind: "noop", succeeded: true },
    },
  ] as const) {
    test(`spends both skills' copies of a ${event} ${hook.type} hook only after acceptance`, async () => {
      // arrange
      const { runtime, routing } = startedRouting();
      const hooks = { [event]: [{ hooks: [{ ...hook, once: true }] }] };
      routing.startSkillHooks({ ...skillStart(runtime), hooks });
      routing.startSkillHooks({ ...skillStart(runtime), skill: "second", hooks });

      // act
      const outcomes = await collectBucketOutcomes(
        runtime,
        runtime.getRoutingBucket(event),
        {},
        createExtensionContext("/workspace/once"),
        undefined,
        () => true,
        () => Promise.resolve(answer),
      );
      const before = spentSlots(runtime);
      outcomes[0]?.spendOnAcceptance?.();

      // assert
      assert.deepStrictEqual(
        outcomes.map(({ result }) => result),
        [answer],
      );
      assert.deepStrictEqual(before, [
        [2, []],
        [3, []],
      ]);
      assert.deepStrictEqual(spentSlots(runtime), [
        [2, [`${event}|0|0`]],
        [3, [`${event}|0|0`]],
      ]);
      assert.deepStrictEqual(runtime.getRoutingBucket(event), []);
    });
  }

  for (const { event, command, answer } of [
    {
      event: "PreModelSwitch",
      command: { command: "allow" },
      answer: { kind: "mutate", permissionDecision: "allow", succeeded: true },
    },
    {
      event: "PreModelSwitch",
      command: { command: "observe" },
      answer: { kind: "noop", succeeded: true },
    },
    {
      event: "WorktreeCreate",
      command: { command: "observe", async: true },
      answer: { kind: "noop", succeeded: true },
    },
    {
      event: "WorktreeCreate",
      command: { command: "wake", asyncRewake: true },
      answer: { kind: "noop", succeeded: true },
    },
    {
      event: "WorktreeCreate",
      command: { command: "defer" },
      answer: { kind: "noop", asyncOnStdout: true, succeeded: true },
    },
  ] as const) {
    test(`spends a successful ${event} ${command.command} hook immediately`, async () => {
      // arrange
      const { runtime, routing } = startedRouting();
      const hooks = { [event]: [{ hooks: [{ type: "command", ...command, once: true }] }] };
      routing.startSkillHooks({ ...skillStart(runtime), hooks });
      const bucket = runtime.getRoutingBucket(event);

      // act
      const outcomes = await collectBucketOutcomes(
        runtime,
        bucket,
        {},
        createExtensionContext("/workspace/once"),
        undefined,
        () => true,
        () => Promise.resolve(answer),
      );

      // assert
      assert.deepStrictEqual(outcomes, [{ entry: bucket[0], result: answer }]);
      assert.deepStrictEqual(spentSlots(runtime), [[2, [`${event}|0|0`]]]);
    });
  }

  test("D-RG10-03: runs a skill's once hook for the first event only, after its run succeeded", async () => {
    // arrange
    const { runtime } = startedRouting();
    const ran: string[] = [];
    const runEvent = preToolUseHandler(runtime, (entry) => {
      ran.push(String(entry.handlerDecl.command));
      return Promise.resolve({ kind: "noop", succeeded: true });
    });

    // act
    await runEvent(createToolCallEvent());
    await runEvent(createToolCallEvent());

    // assert
    assert.deepStrictEqual(ran, ["setup", "guard", "guard"]);
    assert.deepStrictEqual(spentSlots(runtime), [[1, ["PreToolUse|0|0"]]]);
    assert.deepStrictEqual(routedSkillHooks(runtime), [["guard", 1]]);
  });

  test("D-RG10-03: keeps a skill's once hook whose run is not marked as a success", async () => {
    // arrange
    const { runtime } = startedRouting();
    const ran: string[] = [];
    const runEvent = preToolUseHandler(runtime, (entry) => {
      ran.push(String(entry.handlerDecl.command));
      return Promise.resolve({ kind: "noop" });
    });

    // act
    await runEvent(createToolCallEvent());
    await runEvent(createToolCallEvent());

    // assert
    assert.deepStrictEqual(ran, ["setup", "guard", "setup", "guard"]);
    assert.deepStrictEqual(spentSlots(runtime), [[1, []]]);
  });

  test("D-RG10-03: a spend during an event leaves the event's other hooks running and folded", async () => {
    // arrange
    const { runtime } = startedRouting();
    const started: string[] = [];
    const held = createCommandHeldExecutor(started);
    const runEvent = preToolUseHandler(runtime, held.executor);

    // act
    const pending = runEvent(createToolCallEvent());
    await settleStartedHooks();
    held.finish("setup", { kind: "noop", succeeded: true });
    await settleStartedHooks();
    const bucketAfterSpend = routedSkillHooks(runtime);
    held.finish("guard", { kind: "block", reason: "not now" });
    const output = await pending;

    // assert
    assert.deepStrictEqual(started, ["setup", "guard"]);
    assert.deepStrictEqual(bucketAfterSpend, [["guard", 1]]);
    assert.deepStrictEqual(output, {
      block: true,
      reason: "PreToolUse:Bash hook error: not now",
    });
  });

  test("D-RG10-03: a run that ends after a rebuild that kept the share, with the generation advanced, spends its slot", async () => {
    // arrange
    const { runtime, routing } = startedRouting();
    const held = createCommandHeldExecutor([]);
    const runEvent = preToolUseHandler(runtime, held.executor);

    // act
    const pending = runEvent(createToolCallEvent());
    await settleStartedHooks();
    runtime.advanceGeneration();
    routing.rebuildRoutingTables();
    held.finish("setup", { kind: "noop", succeeded: true });
    held.finish("guard", { kind: "noop", succeeded: true });
    await pending;

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [[1, ["PreToolUse|0|0"]]]);
    assert.deepStrictEqual(routedSkillHooks(runtime), [["guard", 1]]);
  });

  test("D-RG10-03: a run that ends after a second start of the skill leaves the new start armed", async () => {
    // arrange
    const { runtime, routing } = startedRouting();
    const started: string[] = [];
    const held = createCommandHeldExecutor(started);
    const runEvent = preToolUseHandler(runtime, held.executor);

    // act
    const pending = runEvent(createToolCallEvent());
    await settleStartedHooks();
    routing.startSkillHooks(skillStart(runtime));
    held.finish("setup", { kind: "noop", succeeded: true });
    held.finish("guard", { kind: "noop", succeeded: true });
    await pending;

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [[2, []]]);
    assert.deepStrictEqual(routedSkillHooks(runtime), [
      ["setup", 2],
      ["guard", 2],
    ]);
  });

  function sharedCommandHooks(once: boolean): unknown {
    return {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [{ type: "command", command: "shared", ...(once ? { once: true } : {}) }],
        },
      ],
    };
  }

  /** Starts the skills `first` and `second` of one plugin, each declaring the command `shared`. */
  function startedSharedCommand(firstOnce: boolean, secondOnce: boolean): HooksRuntime {
    const { runtime, routing } = startedRouting();
    routing.endSkillHooks("user", "review");
    routing.startSkillHooks({
      ...skillStart(runtime),
      skill: "first",
      hooks: sharedCommandHooks(firstOnce),
    });
    routing.startSkillHooks({
      ...skillStart(runtime),
      skill: "second",
      hooks: sharedCommandHooks(secondOnce),
    });
    return runtime;
  }

  /** Runs `events` tool calls, each skill run a success, and gives each run's command and owner. */
  async function runSharedEvents(runtime: HooksRuntime, events: number): Promise<string[][]> {
    const ran: string[][] = [];
    const runEvent = preToolUseHandler(runtime, (entry) => {
      const owner = entry.origin.kind === "skill" ? entry.origin.skill : "plugin";
      ran.push([String(entry.handlerDecl.command), owner]);
      return Promise.resolve(
        entry.origin.kind === "skill" ? { kind: "noop", succeeded: true } : { kind: "noop" },
      );
    });
    for (let event = 0; event < events; event += 1) {
      await runEvent(createToolCallEvent());
    }

    return ran;
  }

  test("D-CF5-10: a merge spends only the later skill's once copy and runs the earlier copy once per event", async () => {
    // arrange
    const runtime = startedSharedCommand(false, true);

    // act
    const ran = await runSharedEvents(runtime, 3);

    // assert
    assert.deepStrictEqual(ran, [
      ["shared", "second"],
      ["shared", "first"],
      ["shared", "first"],
    ]);
    assert.deepStrictEqual(spentSlots(runtime), [
      [2, []],
      [3, ["PreToolUse|0|0"]],
    ]);
  });

  test("D-CF5-10: a merge spends only the earlier skill's once copy and runs the later copy once per event", async () => {
    // arrange
    const runtime = startedSharedCommand(true, false);

    // act
    const ran = await runSharedEvents(runtime, 3);

    // assert
    assert.deepStrictEqual(ran, [
      ["shared", "second"],
      ["shared", "second"],
      ["shared", "second"],
    ]);
    assert.deepStrictEqual(spentSlots(runtime), [
      [2, ["PreToolUse|0|0"]],
      [3, []],
    ]);
  });

  test("D-CF5-10: a merge of two skills' once copies spends both at its first success", async () => {
    // arrange
    const runtime = startedSharedCommand(true, true);

    // act
    const ran = await runSharedEvents(runtime, 2);

    // assert
    assert.deepStrictEqual(ran, [["shared", "second"]]);
    assert.deepStrictEqual(spentSlots(runtime), [
      [2, ["PreToolUse|0|0"]],
      [3, ["PreToolUse|0|0"]],
    ]);
    assert.deepStrictEqual(routedSkillHooks(runtime), []);
  });

  test("D-CF5-17: a plugin copy merged with a skill's once copy stays and runs once per event", async () => {
    // arrange
    const runtime = startedSharedCommand(false, true);
    const [, secondCopy] = runtime.getRoutingBucket("PreToolUse");
    assert.ok(secondCopy !== undefined);
    const pluginCopy: RoutingEntry = { ...secondCopy, origin: PLUGIN_HOOK_ORIGIN };
    runtime.setRoutingBucket("PreToolUse", [pluginCopy, secondCopy]);

    // act
    const ran = await runSharedEvents(runtime, 3);

    // assert
    assert.deepStrictEqual(ran, [
      ["shared", "second"],
      ["shared", "plugin"],
      ["shared", "plugin"],
    ]);
    assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), [pluginCopy]);
  });

  test("spends both skill copies only after the winning agent succeeds", async () => {
    // arrange
    const runtime = startedSharedCommand(true, true);
    const agents = runtime.getRoutingBucket("PreToolUse").map((entry) => ({
      ...entry,
      handlerDecl: { type: "agent", prompt: "Check once", once: true },
    }));
    runtime.setRoutingBucket("PreToolUse", agents);
    const owners: string[] = [];
    let decision: HookExecResult = { kind: "block", reason: "denied" };
    const run = preToolUseHandler(runtime, (entry) => {
      assert.strictEqual(entry.origin.kind, "skill");
      owners.push(entry.origin.skill);
      return Promise.resolve(decision);
    });

    // act
    await run(createToolCallEvent());
    decision = { kind: "noop", failure: { kind: "agent", cause: "timeout" } };
    await run(createToolCallEvent());
    const beforeSuccess = spentSlots(runtime);
    decision = { kind: "noop", succeeded: true };
    await run(createToolCallEvent());
    await run(createToolCallEvent());

    // assert
    assert.deepStrictEqual(owners, ["second", "second", "second"]);
    assert.deepStrictEqual(beforeSuccess, [
      [2, []],
      [3, []],
    ]);
    assert.deepStrictEqual(spentSlots(runtime), [
      [2, ["PreToolUse|0|0"]],
      [3, ["PreToolUse|0|0"]],
    ]);
    assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), []);
  });

  test("D-RG10-03: a once agent hook that one check spends keeps the refusal of a check still running", async () => {
    // arrange
    const { runtime } = startedRouting();
    const agents = runtime.getRoutingBucket("PreToolUse").map((entry) => ({
      ...entry,
      rawMatcher: "Edit",
      matcher: { kind: "match-all" as const },
      handlerDecl: { type: "agent", prompt: "Check once", once: true },
    }));
    runtime.setRoutingBucket("PreToolUse", agents.slice(0, 1));
    const refusal = deferred<HookExecResult>();
    const authority: unknown[] = [];
    let checks = 0;
    const run = preToolUseHandler(runtime, async (entry) => {
      checks += 1;
      if (checks === 1) {
        return { kind: "noop", succeeded: true };
      }

      const result = await refusal.promise;
      authority.push(entry.isCurrentRegistration?.());
      return result;
    });

    // act
    const pending = run({
      type: "tool_call",
      toolCallId: "edit-1",
      toolName: "edit",
      input: {
        path: "notes.txt",
        edits: [
          { oldText: "first", newText: "one" },
          { oldText: "second", newText: "two" },
        ],
      },
    });
    await new Promise((resolve) => setImmediate(resolve));
    const spent = spentSlots(runtime);
    refusal.resolve({ kind: "block", reason: "denied" });
    const decision = await pending;

    // assert
    assert.strictEqual(checks, 2);
    assert.deepStrictEqual(spent, [[1, ["PreToolUse|0|0"]]]);
    assert.deepStrictEqual(authority, [true]);
    assert.deepStrictEqual(decision, {
      block: true,
      reason: "PreToolUse:Edit hook error: denied",
    });
  });

  test("D-RG10-03: a dropped skill ends its agent check that is still running", async () => {
    // arrange
    const { runtime } = startedRouting();
    runtime.setRoutingBucket(
      "PreToolUse",
      runtime.getRoutingBucket("PreToolUse").map((entry) => ({
        ...entry,
        handlerDecl: { type: "agent", prompt: "Check once", once: true },
      })),
    );
    const refusal = deferred<HookExecResult>();
    const run = preToolUseHandler(runtime, () => refusal.promise);

    // act
    const pending = run(createToolCallEvent());
    runtime.skillHookShares.clear();
    refusal.resolve({ kind: "block", reason: "denied" });
    const decision = await pending;

    // assert
    assert.strictEqual(decision, undefined);
  });

  test("D-CF5-10: dedupe records each skill copy with once on the merged entry, the first copy included", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const base = createRoutingEntry({
      pluginId: "demo",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const onceDecl = { type: "command", command: "shared", once: true };
    const plainDecl = { type: "command", command: "shared" };
    const firstOrigin = { kind: "skill", skill: "first", start: 1, group: 0, handler: 0 } as const;
    const secondOrigin = {
      kind: "skill",
      skill: "second",
      start: 2,
      group: 0,
      handler: 0,
    } as const;
    const thirdOrigin = { kind: "skill", skill: "third", start: 3, group: 1, handler: 2 } as const;
    const merges: unknown[] = [];

    // act
    await collectBucketOutcomes(
      runtime,
      [
        { ...base, handlerDecl: onceDecl, origin: firstOrigin },
        { ...base, handlerDecl: plainDecl, origin: secondOrigin },
        { ...base, handlerDecl: onceDecl, origin: thirdOrigin },
      ],
      createToolCallEvent(),
      createExtensionContext("/workspace/once"),
      undefined,
      () => true,
      (entry) => {
        merges.push({
          origin: entry.origin,
          onceCopies: "onceCopies" in entry ? entry.onceCopies : "none",
        });
        return Promise.resolve({ kind: "noop" });
      },
    );

    // assert
    assert.deepStrictEqual(merges, [
      { origin: thirdOrigin, onceCopies: [firstOrigin, thirdOrigin] },
    ]);
  });

  test("D-CF5-17: dedupe records no once copies on a merge of plugin copies", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const base = createRoutingEntry({
      pluginId: "demo",
      claudeEvent: "PreToolUse",
      rawMatcher: "Bash",
      declarationIndex: 0,
    });
    const onceDecl = { type: "command", command: "shared", once: true };
    const merges: unknown[] = [];

    // act
    await collectBucketOutcomes(
      runtime,
      [
        { ...base, handlerDecl: onceDecl },
        { ...base, handlerDecl: onceDecl },
      ],
      createToolCallEvent(),
      createExtensionContext("/workspace/once"),
      undefined,
      () => true,
      (entry) => {
        merges.push("onceCopies" in entry);
        return Promise.resolve({ kind: "noop" });
      },
    );

    // assert
    assert.deepStrictEqual(merges, [false]);
  });

  test("D-RG10-03: two overlapping successful runs of a once hook spend its slot once", async () => {
    // arrange
    const { runtime } = startedRouting();
    const finishes: Array<(result: HookExecResult) => void> = [];
    const runEvent = preToolUseHandler(runtime, (entry) =>
      entry.handlerDecl.command === "setup"
        ? new Promise((resolve) => {
            finishes.push(resolve);
          })
        : Promise.resolve({ kind: "noop" }),
    );

    // act
    const firstEvent = runEvent(createToolCallEvent());
    const secondEvent = runEvent(createToolCallEvent());
    await settleStartedHooks();
    const overlappingRuns = finishes.length;
    for (const finish of finishes) {
      finish({ kind: "noop", succeeded: true });
    }

    await Promise.all([firstEvent, secondEvent]);

    // assert
    assert.strictEqual(overlappingRuns, 2);
    assert.deepStrictEqual(spentSlots(runtime), [[1, ["PreToolUse|0|0"]]]);
    assert.deepStrictEqual(routedSkillHooks(runtime), [["guard", 1]]);
  });
});

/**
 * A view whose proxy rule gives `applies`, recording each read in `log`, so a
 * case can pin which reads a call makes and in what order (D-P5-07).
 */
function createProxyRuleView(applies: boolean, log: string[]): HookToolView {
  return {
    memoryServers: new Set(),
    identify: (piName) => {
      log.push(`identify ${piName}`);
      return { piName, builtinServer: undefined };
    },
    gatewayServers: () => ({ keys: [], certain: true }),
    proxyRuleApplies: () => {
      log.push("proxyRuleApplies");
      return applies;
    },
    agentTool: (piName) => {
      log.push(`agentTool ${piName}`);
      return Promise.resolve(false);
    },
    agentToolProof: (piName) => {
      log.push(`agentToolProof ${piName}`);
      return Promise.resolve("foreign");
    },
    workflowToolProof: (piName) => {
      log.push(`workflowToolProof ${piName}`);
      return Promise.resolve("foreign");
    },
  };
}

interface ProxyRuleRow {
  readonly name: string;
  readonly toolName: string;
  readonly input: Readonly<Record<string, unknown>>;
  /** Whether the view's proxy rule applies (pi-mcp-adapter is the active implementation). */
  readonly applies: boolean;
  readonly runs: boolean;
  /** The view reads the call makes, in order. */
  readonly reads: readonly string[];
}

function proxyRuleTitle(
  claudeEvent: "PreToolUse" | "PostToolUse",
  { name, applies, runs }: ProxyRuleRow,
): string {
  const rule = applies
    ? "the proxy rule applies (pi-mcp-adapter)"
    : "the proxy rule does not apply (built-in MCP or none)";
  return `${runs ? "runs" : "runs no"} ${claudeEvent} hook for ${name} when ${rule}`;
}

describe("mcp proxy calls (D-CF5-12, MHK-02)", () => {
  // MHK-02, D-P5-06: each call under a view whose proxy rule applies and under
  // one whose rule does not. Only a proxy-shaped call reads the rule, and only
  // a call that runs its hooks reads its tool (D-P5-07).
  const PROXY_ROWS: readonly ProxyRuleRow[] = [
    {
      name: "a call through the mcp proxy",
      toolName: "mcp",
      input: { tool: "mcp__plugin_demo_stub__echo", args: { text: "ping" } },
      applies: true,
      runs: false,
      reads: ["proxyRuleApplies"],
    },
    {
      name: "a call through the mcp proxy",
      toolName: "mcp",
      input: { tool: "mcp__plugin_demo_stub__echo", args: { text: "ping" } },
      applies: false,
      runs: true,
      reads: ["proxyRuleApplies", "identify mcp"],
    },
    {
      name: "a call through a namespace proxy",
      toolName: "mcp__stub",
      input: { tool: "echo", args: { text: "ping" } },
      applies: true,
      runs: false,
      reads: ["proxyRuleApplies"],
    },
    {
      name: "a call through a namespace proxy",
      toolName: "mcp__stub",
      input: { tool: "echo", args: { text: "ping" } },
      applies: false,
      runs: true,
      reads: ["proxyRuleApplies", "identify mcp__stub"],
    },
    {
      name: "an mcp proxy search",
      toolName: "mcp",
      input: { search: "x" },
      applies: true,
      runs: true,
      reads: ["identify mcp"],
    },
    {
      name: "an mcp proxy search",
      toolName: "mcp",
      input: { search: "x" },
      applies: false,
      runs: true,
      reads: ["identify mcp"],
    },
    {
      name: "an mcp proxy describe action",
      toolName: "mcp",
      input: { tool: "mcp__plugin_demo_stub__echo", action: "describe" },
      applies: true,
      runs: true,
      reads: ["identify mcp"],
    },
    {
      name: "an mcp proxy describe action",
      toolName: "mcp",
      input: { tool: "mcp__plugin_demo_stub__echo", action: "describe" },
      applies: false,
      runs: true,
      reads: ["identify mcp"],
    },
    {
      name: "a real mcp tool whose input names a tool",
      toolName: "mcp__plugin_demo_stub__echo",
      input: { tool: "echo" },
      applies: true,
      runs: true,
      reads: ["identify mcp__plugin_demo_stub__echo"],
    },
    {
      name: "a real mcp tool whose input names a tool",
      toolName: "mcp__plugin_demo_stub__echo",
      input: { tool: "echo" },
      applies: false,
      runs: true,
      reads: ["identify mcp__plugin_demo_stub__echo"],
    },
    {
      name: "a shortened adapter tool whose input names a tool (D-PG1-08)",
      toolName: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      input: { text: "ping", tool: "echo" },
      applies: true,
      runs: true,
      reads: ["identify mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3"],
    },
  ];

  for (const row of PROXY_ROWS) {
    const { toolName, input, applies, runs, reads: expectedReads } = row;
    test(proxyRuleTitle("PreToolUse", row), async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PreToolUse", [
        createRoutingEntry({
          pluginId: "any",
          claudeEvent: "PreToolUse",
          rawMatcher: "*",
          declarationIndex: 0,
        }),
      ]);
      const calls: RecordedCall[] = [];
      const reads: string[] = [];
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        createRecordingExecutor({ any: { kind: "noop" } }, calls),
        createProxyRuleView(applies, reads),
      );

      // act
      const output = await handler(
        createToolCallEvent(toolName, { ...input }),
        createExtensionContext("/workspace/proxy"),
      );

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(
        calls,
        runs ? [{ pluginId: "any", event: createToolCallEvent(toolName, { ...input }) }] : [],
      );
      assert.deepStrictEqual(reads, expectedReads);
    });

    test(proxyRuleTitle("PostToolUse", row), async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PostToolUse", [
        createRoutingEntry({
          pluginId: "after",
          claudeEvent: "PostToolUse",
          rawMatcher: "*",
          declarationIndex: 0,
        }),
      ]);
      const calls: RecordedCall[] = [];
      const reads: string[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createRecordingExecutor({ after: { kind: "noop" } }, calls),
        createProxyRuleView(applies, reads),
      );

      // act
      const output = await handler(
        { ...createToolResultEvent(false, toolName), input: { ...input } },
        createExtensionContext("/workspace/proxy-result"),
      );

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(
        calls,
        runs
          ? [
              {
                pluginId: "after",
                event: { ...createToolResultEvent(false, toolName), input: { ...input } },
              },
            ]
          : [],
      );
      assert.deepStrictEqual(reads, expectedReads);
    });
  }

  test("reads neither the proxy rule nor the tool for a proxy-shaped call when the PreToolUse bucket is empty", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const reads: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({}, []),
      createProxyRuleView(true, reads),
    );

    // act
    const output = await handler(
      createToolCallEvent("mcp", { tool: "mcp__plugin_demo_stub__echo" }),
      createExtensionContext("/workspace/proxy-empty"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(reads, []);
  });

  test("a proxy call resets the Stop budget before its PreToolUse view is skipped", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "before",
        claudeEvent: "PreToolUse",
        rawMatcher: "*",
        declarationIndex: 0,
      }),
    ]);
    for (let index = 0; index < 8; index += 1) {
      runtime.recordStopReentry();
    }

    const reads: string[] = [];
    const calls: RecordedCall[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({}, calls),
      createProxyRuleView(true, reads),
    );

    // act
    const output = await handler(
      createToolCallEvent("mcp", { tool: "mcp__plugin_demo_stub__echo" }),
      createExtensionContext("/workspace/proxy-reset"),
    );
    const nextStop = runtime.recordStopReentry();

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(reads, ["proxyRuleApplies"]);
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(nextStop, { reenter: true, notifyCap: false });
  });

  test("reads neither the proxy rule nor the tool for a proxy-shaped result when the bucket is empty", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const reads: string[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({}, []),
      createProxyRuleView(true, reads),
    );

    // act
    const output = await handler(
      { ...createToolResultEvent(true, "mcp"), input: { tool: "mcp__plugin_demo_stub__echo" } },
      createExtensionContext("/workspace/proxy-result-empty"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(reads, []);
  });
});

describe("routing-order fold of mutations", () => {
  test("PHRN-11: defer wins over ask and allow in a headless run", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["asker", "holder", "approver"]));
    const executor = createRecordingExecutor(
      {
        asker: { kind: "mutate", permissionDecision: "ask" },
        holder: { kind: "mutate", permissionDecision: "defer" },
        approver: { kind: "mutate", permissionDecision: "allow" },
      },
      [],
    );
    const handler = compositeHandlerFor(runtime, "PreToolUse", generation, undefined, executor);

    // act
    const result = await handler(
      createToolCallEvent("bash", { command: "inspect" }),
      createExtensionContext("/workspace/defer"),
    );

    // assert
    assert.deepStrictEqual(result, { block: true, terminate: true });
  });

  test("allows with the last input rewrite in routing order", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["approver", "rewriter", "quiet"]));
    const held = createHeldExecutor([]);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      held.executor,
    );
    const event = createToolCallEvent("bash", { command: "echo from-model" });

    // act
    const pending = handler(event, createExtensionContext("/workspace/allow"));
    await settleStartedHooks();
    held.finish("quiet", { kind: "noop" });
    held.finish("rewriter", { kind: "mutate", updatedInput: { command: "echo rewritten" } });
    held.finish("approver", {
      kind: "mutate",
      permissionDecision: "allow",
      updatedInput: { command: "echo approved" },
    });
    const output = await pending;

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(event, createToolCallEvent("bash", { command: "echo rewritten" }));
  });

  for (const { name, ask } of [
    {
      name: "with its reason",
      ask: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "sure?" },
    },
    { name: "without a reason", ask: { kind: "mutate", permissionDecision: "ask" } },
  ] as const) {
    test(`attributes a fold to its first ask ${name}, not to the last mutation`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const generation = runtime.advanceGeneration();
      const entries = ["asker", "second-asker", "later"].map((pluginId, declarationIndex) =>
        createRoutingEntry({
          pluginId,
          claudeEvent: "UserPromptSubmit",
          rawMatcher: "",
          declarationIndex,
          scope: "project",
        }),
      );
      runtime.setRoutingBucket("UserPromptSubmit", entries);
      const executor = createRecordingExecutor(
        {
          asker: { ...ask, additionalContext: "a" },
          "second-asker": {
            kind: "mutate",
            permissionDecision: "ask",
            permissionDecisionReason: "b?",
          },
          later: { kind: "mutate", additionalContext: "b" },
        },
        [],
      );
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptSubmit",
        generation,
        undefined,
        executor,
      );

      // act
      await handler(
        { type: "input", text: "ask attribution", source: "interactive" },
        createExtensionContext("/workspace/ask-attribution"),
      );

      // assert
      assert.deepStrictEqual(runtime.pendingPromptContextEntries(), [
        {
          context: "a\nb",
          scope: "project",
          marketplace: "dispatch-catalog",
          pluginId: "asker",
          event: "UserPromptSubmit",
        },
      ]);
    });
  }

  test("applies the last tool-output rewrite in routing order", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PostToolUse",
      ["first", "second"].map((pluginId, declarationIndex) =>
        createRoutingEntry({
          pluginId,
          claudeEvent: "PostToolUse",
          rawMatcher: "Bash",
          declarationIndex,
        }),
      ),
    );
    const executor = createRecordingExecutor(
      {
        first: { kind: "mutate", updatedToolOutput: { stdout: "one" } },
        second: { kind: "mutate", updatedToolOutput: { stdout: "two" } },
      },
      [],
    );
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const event = createToolResultEvent(false);

    // act
    const output = await handler(event, createExtensionContext("/workspace/outputs"));

    // assert
    assert.deepStrictEqual(output, { content: [{ type: "text", text: "two" }], details: null });
  });

  test("applies a legacy output only to a recovered MCP tool", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["legacy"]));
    const executor = createRecordingExecutor(
      {
        legacy: {
          kind: "mutate",
          updatedMCPToolOutput: { content: [{ type: "text", text: "safe" }] },
        },
      },
      [],
    );
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
      createBuiltinToolView([]),
    );

    // act
    const mcpOutput = await handler(
      builtinToolResultEvent(false),
      createExtensionContext("/workspace"),
    );
    const customOutput = await handler(
      createToolResultEvent(false, "owner-tool"),
      createExtensionContext("/workspace"),
    );

    // assert
    assert.deepStrictEqual(mcpOutput, { content: [{ type: "text", text: "safe" }], details: null });
    assert.strictEqual(customOutput, undefined);
  });

  test("uses a modern false output as data without falling back to legacy output", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["both"]));
    const executor = createRecordingExecutor(
      {
        both: {
          kind: "mutate",
          updatedToolOutput: false,
          updatedMCPToolOutput: { content: [{ type: "text", text: "legacy" }] },
        },
      },
      [],
    );
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
      createBuiltinToolView([]),
    );

    // act
    const output = await handler(
      builtinToolResultEvent(false),
      createExtensionContext("/workspace"),
    );

    // assert
    assert.deepStrictEqual(output, { content: [{ type: "text", text: "false" }], details: null });
  });

  test("keeps an accepted replacement when a later output is invalid or unchanged", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PostToolUse",
      routedEntries("PostToolUse", ["first", "noop", "invalid", "echo"]),
    );
    const executor = createRecordingExecutor(
      {
        first: { kind: "mutate", updatedToolOutput: { content: [{ type: "text", text: "safe" }] } },
        noop: { kind: "noop" },
        invalid: { kind: "mutate", updatedToolOutput: { content: "invalid" } },
        echo: {
          kind: "mutate",
          updatedToolOutput: { content: [{ type: "text", text: "original output" }] },
        },
      },
      [],
    );
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    const output = await handler(
      createToolResultEvent(false, "owner-tool"),
      createExtensionContext("/workspace"),
    );

    // assert
    assert.deepStrictEqual(output, { content: [{ type: "text", text: "safe" }], details: null });
  });
});

describe("PreToolUse decisions (D-CF5-11)", () => {
  test("blocks a folded ask with its reason in print mode without opening a dialog", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["rewriter", "asker"]));
    const executor = createRecordingExecutor(
      {
        rewriter: { kind: "mutate", permissionDecision: "allow", updatedInput: { command: "x" } },
        asker: {
          kind: "mutate",
          permissionDecision: "ask",
          permissionDecisionReason: "please confirm",
        },
      },
      [],
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const event = createToolCallEvent();

    // act
    const output = await handler(event, createExtensionContext("/workspace/ask-print"));

    // assert
    assert.deepStrictEqual(output, { block: true, reason: "please confirm" });
    assert.deepStrictEqual(event, createToolCallEvent());
  });
});

/** A JSON-mode context and Pi API that capture the hook notices a dispatch appends. */
function createNoticeHost(cwd: string): {
  readonly context: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly capture: ReturnType<typeof createJsonCapture>;
} {
  const capture = createJsonCapture();
  const context = Object.defineProperties(createExtensionContext(cwd), {
    mode: { value: "json" },
    ui: { get: () => capture.ui },
  });
  const pi = {
    getAllTools: () => [],
    appendEntry: capture.entrySink.appendEntry,
    sendMessage: () => undefined,
  } as unknown as ExtensionAPI;
  return { context, pi, capture };
}

/** The `claude-plugin` entry of one hook notice. */
function hookNoticeEntry(text: string): {
  readonly customType: string;
  readonly payload: Record<string, unknown>;
} {
  const ordinary =
    text.includes("operation blocked by hook") || text.startsWith("Compaction blocked by")
      ? "warning"
      : "info";

  return {
    customType: "claude-plugin",
    payload: {
      schemaVersion: 1,
      origin: { kind: "hook" },
      kind: "hook-notice",
      severity: text.includes(" hook error:") ? "error" : ordinary,
      needsReload: false,
      text,
    },
  };
}

function promptEntries(pluginIds: readonly string[]): RoutingEntry[] {
  return pluginIds.map((pluginId, declarationIndex) =>
    createRoutingEntry({
      pluginId,
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex,
    }),
  );
}

const PROMPT_EVENT = { type: "input", text: "hello", source: "interactive" } as InputEvent;

describe("hook notices (HOOK-05 / D-CF5-14)", () => {
  test("reports an unsupported Read rewrite without revealing its fields or values", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "rewrite",
        claudeEvent: "PreToolUse",
        rawMatcher: "Read",
        declarationIndex: 0,
      }),
    ]);
    const host = createNoticeHost("/workspace/notices");
    const event = createToolCallEvent("read", { path: "original.txt", offset: 1 });
    const executor = createRecordingExecutor(
      {
        rewrite: {
          kind: "mutate",
          updatedInput: { file_path: "replacement.txt", pages: "secret-value" },
        },
      },
      [],
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      host.pi,
      executor,
    );

    // act
    const output = await handler(event, host.context);

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(event, createToolCallEvent("read", { path: "original.txt", offset: 1 }));
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("PreToolUse:Read ignored input rewrite (field)"),
    ]);
    host.capture.assertValid();
  });

  test("shows each prompt hook's non-empty system message in routing order whatever order the hooks finish in", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["first", "quiet", "third"]));
    const host = createNoticeHost("/workspace/notices");
    const held = createHeldExecutor([]);
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      host.pi,
      held.executor,
    );

    // act
    const pending = handler(PROMPT_EVENT, host.context);
    await settleStartedHooks();
    held.finish("third", { kind: "noop", systemMessage: "three" });
    held.finish("quiet", { kind: "noop", systemMessage: "" });
    held.finish("first", { kind: "noop", systemMessage: "one" });
    await pending;

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("UserPromptSubmit says: one"),
      hookNoticeEntry("UserPromptSubmit says: three"),
    ]);
    host.capture.assertValid();
  });

  test("drops a prompt hook's system message with a debug line when no Pi API is given", async (t) => {
    // arrange
    const debugLines = observeHookDebug(t);
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["speaker"]));
    const executor = createRecordingExecutor(
      { speaker: { kind: "noop", systemMessage: "hi" } },
      [],
    );
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      undefined,
      executor,
    );

    // act
    await handler(PROMPT_EVENT, createExtensionContext("/workspace/no-pi"));

    // assert
    assert.deepStrictEqual(debugLines(), ["[hooks] dispatch: no Pi API to show 1 hook notice(s)"]);
  });

  test("debug-logs a hook notice that fails to show and still stops a blocked prompt", async (t) => {
    // arrange
    const debugLines = observeHookDebug(t);
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["speaker"]));
    const executor = createRecordingExecutor(
      { speaker: { kind: "block", reason: "no", systemMessage: "hi" } },
      [],
    );
    // The print-mode context's `ui` throws, so the notice cannot be shown. The
    // Pi double answers both probe reads, so only the notice failure is traced.
    const pi = { getAllTools: () => [], getCommands: () => [] } as unknown as ExtensionAPI;
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      pi,
      executor,
    );

    // act
    const output = await handler(PROMPT_EVENT, createExtensionContext("/workspace/stale"));

    // assert
    assert.deepStrictEqual(output, { action: "handled" });
    assert.deepStrictEqual(debugLines(), [
      "[hooks] dispatch: hook notice failed: composite dispatch must not read ui",
    ]);
  });

  const SESSION_START = { source: "startup" } satisfies ClaudeSessionStartEvent;
  const SESSION_END = { reason: "clear" } satisfies ClaudeSessionEndEvent;
  const PRE_COMPACT = { reason: "manual" } as SessionBeforeCompactEvent;
  const POST_COMPACT = { reason: "threshold" } as SessionCompactEvent;

  for (const { name, claudeEvent, event, results, notices } of [
    {
      name: "a PreToolUse system message after the event and Claude's tool name",
      claudeEvent: "PreToolUse",
      event: createToolCallEvent(),
      results: { checker: { kind: "noop", systemMessage: "checked" } },
      notices: ["PreToolUse:Bash says: checked"],
    },
    {
      name: "no notice for a PreToolUse block, which goes to the model",
      claudeEvent: "PreToolUse",
      event: createToolCallEvent(),
      results: { guard: { kind: "block", reason: "no" } },
      notices: [],
    },
    {
      name: "a SessionStart system message after the event and its source",
      claudeEvent: "SessionStart",
      event: SESSION_START,
      results: { greeter: { kind: "mutate", additionalContext: "ctx", systemMessage: "hello" } },
      notices: ["SessionStart:startup says: hello"],
    },
    {
      name: "the system messages, then the first block of a blocked prompt in routing order",
      claudeEvent: "UserPromptSubmit",
      event: PROMPT_EVENT,
      results: {
        speaker: { kind: "noop", systemMessage: "said" },
        first: { kind: "block", reason: "r1", fromStderr: true },
        second: { kind: "block", reason: "r2" },
      },
      notices: [
        "UserPromptSubmit says: said",
        "UserPromptSubmit operation blocked by hook:\n[printf first]: r1\n\nOriginal prompt: hello",
      ],
    },
    {
      name: "a blocked prompt's notice without the prompt that its hook suppressed (D-PG6-20)",
      claudeEvent: "UserPromptSubmit",
      event: PROMPT_EVENT,
      results: { guard: { kind: "block", reason: "no", suppressOriginalPrompt: true } },
      notices: ["UserPromptSubmit operation blocked by hook:\nno"],
    },
    {
      name: "the stop notice and no blocked-prompt notice for a prompt a hook stops (D-PG5-13)",
      claudeEvent: "UserPromptSubmit",
      event: PROMPT_EVENT,
      results: {
        stopper: { kind: "stop", stopReason: "enough" },
        guard: { kind: "block", reason: "no" },
      },
      notices: ["Operation stopped by hook: enough"],
    },
    {
      name: "a hook error for each SessionStart block in routing order",
      claudeEvent: "SessionStart",
      event: SESSION_START,
      results: {
        check: { kind: "block", reason: "startup check failed", fromStderr: true },
        quiet: { kind: "noop" },
        strict: {
          kind: "block",
          reason: '[printf strict]: failed; blocking because onFailure is "block"\nboom',
        },
      },
      notices: [
        "SessionStart:startup hook error: [printf check]: startup check failed",
        'SessionStart:startup hook error: [printf strict]: failed; blocking because onFailure is "block"\nboom',
      ],
    },
    {
      name: "a hook error for a SessionEnd block after the event and its reason",
      claudeEvent: "SessionEnd",
      event: SESSION_END,
      results: { ender: { kind: "block", reason: "bye", fromStderr: true } },
      notices: ["SessionEnd:clear hook error: [printf ender]: bye"],
    },
    {
      name: "one compaction-blocked notice for the PreCompact blocks in routing order",
      claudeEvent: "PreCompact",
      event: PRE_COMPACT,
      results: {
        compactor: { kind: "block", reason: "not now", fromStderr: true },
        quiet: { kind: "noop" },
        keeper: { kind: "block", reason: "keep the history" },
      },
      notices: [
        "Compaction blocked by PreCompact hook: [printf compactor]: not now\nkeep the history",
      ],
    },
    {
      name: "the compaction-blocked notice of a PreCompact block that another hook's stop does not hide",
      claudeEvent: "PreCompact",
      event: PRE_COMPACT,
      results: { stopper: { kind: "stop" }, keeper: { kind: "block", reason: "keep" } },
      notices: ["Compaction blocked by PreCompact hook: keep"],
    },
    {
      name: "no notice for a PreCompact hook that stops",
      claudeEvent: "PreCompact",
      event: PRE_COMPACT,
      results: { stopper: { kind: "stop" }, quiet: { kind: "noop" } },
      notices: [],
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly claudeEvent: CompositeDispatchEvent;
    readonly event: unknown;
    readonly results: Readonly<Record<string, HookExecResult>>;
    readonly notices: readonly string[];
  }>) {
    test(`shows ${name} (D-CF5-14 / D-CF5-24)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(claudeEvent, routedEntries(claudeEvent, Object.keys(results)));
      const host = createNoticeHost("/workspace/event-notices");
      const handler = compositeHandlerFor(
        runtime,
        claudeEvent,
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(results, []),
      );

      // act
      await handler(event, host.context);

      // assert
      assert.deepStrictEqual(
        host.capture.entries,
        notices.map((text) => hookNoticeEntry(text)),
      );
      host.capture.assertValid();
    });
  }

  for (const { claudeEvent, event } of [
    { claudeEvent: "SessionEnd", event: SESSION_END },
    { claudeEvent: "PreCompact", event: PRE_COMPACT },
    { claudeEvent: "PostCompact", event: POST_COMPACT },
  ] satisfies ReadonlyArray<{
    readonly claudeEvent: CompositeDispatchEvent;
    readonly event: unknown;
  }>) {
    test(`drops a ${claudeEvent} system message with a debug line (D-CF5-14)`, async (t) => {
      // arrange
      const debugLines = observeHookDebug(t);
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(claudeEvent, routedEntries(claudeEvent, ["first", "second"]));
      const host = createNoticeHost("/workspace/dropped-notices");
      const handler = compositeHandlerFor(
        runtime,
        claudeEvent,
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(
          {
            first: { kind: "noop", systemMessage: "one" },
            second: { kind: "noop", systemMessage: "two" },
          },
          [],
        ),
      );

      // act
      await handler(event, host.context);

      // assert
      assert.deepStrictEqual(host.capture.entries, []);
      assert.deepStrictEqual(debugLines(), [
        `[hooks] dispatch: 2 systemMessage(s) dropped on ${claudeEvent}`,
      ]);
      host.capture.assertValid();
    });
  }

  test("names an empty command in the hook error of a hook that declares none (D-CF5-18)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const [entry] = routedEntries("SessionStart", ["bare"]);
    assert.ok(entry !== undefined);
    runtime.setRoutingBucket("SessionStart", [
      { ...entry, handlerDecl: { type: "command", timeout: 1 } },
    ]);
    const host = createNoticeHost("/workspace/bare-notice");
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      runtime.currentGeneration(),
      host.pi,
      createRecordingExecutor({ bare: { kind: "block", reason: "boom", fromStderr: true } }, []),
    );

    // act
    await handler(SESSION_START, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("SessionStart:startup hook error: []: boom"),
    ]);
    host.capture.assertValid();
  });

  for (const { isError, notice } of [
    { isError: false, notice: "PostToolUse:Bash says: looked" },
    { isError: true, notice: "PostToolUseFailure:Bash says: looked" },
  ]) {
    test(`shows ${notice} from the tool-result composite (D-CF5-14)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const claudeEvent = isError ? "PostToolUseFailure" : "PostToolUse";
      runtime.setRoutingBucket(claudeEvent, routedEntries(claudeEvent, ["looker", "guard"]));
      const host = createNoticeHost("/workspace/tool-result-notices");
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(
          {
            looker: { kind: "noop", systemMessage: "looked" },
            guard: { kind: "block", reason: "check the output" },
          },
          [],
        ),
      );

      // act
      await handler(createToolResultEvent(isError), host.context);

      // assert
      assert.deepStrictEqual(host.capture.entries, [hookNoticeEntry(notice)]);
      host.capture.assertValid();
    });
  }
});

const EXIT_FAILURE = { kind: "noop", failure: { kind: "exit", stderr: "boom\n" } } as const;

test("the pre-switch handler owns the refusal and the dispatcher shows the system message once", () => {
  // arrange
  const runtime = createHooksRuntime();
  const host = createNoticeHost("/workspace/pre-model-switch-notices");
  const entry = createRoutingEntry({
    pluginId: "guard",
    claudeEvent: "PreModelSwitch",
    rawMatcher: "",
    declarationIndex: 0,
  });

  // act
  showOutcomeNotices(runtime, host.context, host.pi, "PreModelSwitch", "PreModelSwitch", [
    { entry, result: { kind: "block", reason: "denied", systemMessage: "Check budget" } },
  ]);

  // assert
  assert.deepStrictEqual(host.capture.entries, [
    hookNoticeEntry("PreModelSwitch says: Check budget"),
  ]);
  host.capture.assertValid();
});

describe("showOutcomeNotices (HEVT-03 / D-RG3-05)", () => {
  const LABEL = "PostModelSwitch:claude-opus-4-6";

  for (const { name, results, notices, debug } of [
    {
      name: "a system message after the label",
      results: { speaker: { kind: "noop", systemMessage: "switched" } },
      notices: ["PostModelSwitch:claude-opus-4-6 says: switched"],
      debug: [],
    },
    {
      name: "the stderr of an exit 2 as the hook error",
      results: { guard: { kind: "block", reason: "nope", fromStderr: true } },
      notices: ["PostModelSwitch:claude-opus-4-6 hook error: [printf guard]: nope"],
      debug: [],
    },
    {
      name: "no notice and one debug line for a JSON block decision",
      results: { guard: { kind: "block", reason: "no" } },
      notices: [],
      debug: ["[hooks] dispatch: 1 PostModelSwitch block decision(s) ignored"],
    },
    {
      name: "no notice for a hook that stops",
      results: { stopper: { kind: "stop", stopReason: "halt" } },
      notices: [],
      debug: [],
    },
    {
      name: "the failure notice of a hook that exited with an error",
      results: { failer: EXIT_FAILURE },
      notices: [
        "PostModelSwitch:claude-opus-4-6 hook error: Failed with non-blocking status code: boom",
      ],
      debug: [],
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly results: Readonly<Record<string, HookExecResult>>;
    readonly notices: readonly string[];
    readonly debug: readonly string[];
  }>) {
    test(`shows ${name}`, (t) => {
      // arrange
      const debugLines = observeHookDebug(t);
      const runtime = createHooksRuntime();
      const host = createNoticeHost("/workspace/model-switch-notices");
      const outcomes = Object.entries<HookExecResult>(results).map(
        ([pluginId, result], declarationIndex) => ({
          entry: createRoutingEntry({
            pluginId,
            claudeEvent: "PostModelSwitch",
            rawMatcher: "",
            declarationIndex,
          }),
          result,
        }),
      );

      // act
      showOutcomeNotices(runtime, host.context, host.pi, "PostModelSwitch", LABEL, outcomes);

      // assert
      assert.deepStrictEqual(
        {
          entries: host.capture.entries,
          debug: debugLines().filter((line) => line.startsWith("[hooks]")),
        },
        { entries: notices.map((text) => hookNoticeEntry(text)), debug },
      );
      host.capture.assertValid();
    });
  }
});

describe("failure notices (D-PG5-10 / D-PG5-12)", () => {
  const SESSION_START = { source: "startup" } satisfies ClaudeSessionStartEvent;
  const SESSION_END = { reason: "clear" } satisfies ClaudeSessionEndEvent;
  const PRE_COMPACT = { reason: "manual" } as SessionBeforeCompactEvent;
  const POST_COMPACT = { reason: "manual" } as SessionCompactEvent;

  for (const { name, claudeEvent, event, results, notices } of [
    {
      name: "a PreToolUse hook that exited with an error",
      claudeEvent: "PreToolUse",
      event: createToolCallEvent(),
      results: { failer: EXIT_FAILURE },
      notices: ["PreToolUse:Bash hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "a UserPromptSubmit hook that exited with an error",
      claudeEvent: "UserPromptSubmit",
      event: PROMPT_EVENT,
      results: { failer: EXIT_FAILURE },
      notices: ["UserPromptSubmit hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "a SessionStart hook that exited with an error",
      claudeEvent: "SessionStart",
      event: SESSION_START,
      results: { failer: EXIT_FAILURE },
      notices: ["SessionStart:startup hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "a PreCompact hook that exited with an error",
      claudeEvent: "PreCompact",
      event: PRE_COMPACT,
      results: { failer: EXIT_FAILURE },
      notices: ["PreCompact:manual hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "a SessionEnd hook that exited with an error",
      claudeEvent: "SessionEnd",
      event: SESSION_END,
      results: { failer: EXIT_FAILURE },
      notices: ["SessionEnd:clear hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "no notice for a PostCompact hook that exited with an error",
      claudeEvent: "PostCompact",
      event: POST_COMPACT,
      results: { failer: EXIT_FAILURE },
      notices: [],
    },
    {
      name: "the system messages, then the block notice, then the failure notices",
      claudeEvent: "UserPromptSubmit",
      event: PROMPT_EVENT,
      results: {
        failer: EXIT_FAILURE,
        speaker: { kind: "noop", systemMessage: "said" },
        guard: { kind: "block", reason: "no" },
      },
      notices: [
        "UserPromptSubmit says: said",
        "UserPromptSubmit operation blocked by hook:\nno\n\nOriginal prompt: hello",
        "UserPromptSubmit hook error: Failed with non-blocking status code: boom",
      ],
    },
    {
      name: "two notices for two hooks that fail with the same text, in routing order",
      claudeEvent: "SessionStart",
      event: SESSION_START,
      results: {
        first: EXIT_FAILURE,
        quiet: { kind: "noop" },
        second: EXIT_FAILURE,
      },
      notices: [
        "SessionStart:startup hook error: Failed with non-blocking status code: boom",
        "SessionStart:startup hook error: Failed with non-blocking status code: boom",
      ],
    },
    {
      name: "the failure of a hook beside a hook that blocks",
      claudeEvent: "PreToolUse",
      event: createToolCallEvent(),
      results: { failer: EXIT_FAILURE, guard: { kind: "block", reason: "no" } },
      notices: ["PreToolUse:Bash hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "the failure of a hook beside a hook that mutates",
      claudeEvent: "PreToolUse",
      event: createToolCallEvent(),
      results: {
        failer: { kind: "noop", failure: { kind: "exit", stderr: "" } },
        allower: { kind: "mutate", permissionDecision: "allow" },
      },
      notices: [
        "PreToolUse:Bash hook error: Failed with non-blocking status code: No stderr output",
      ],
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly claudeEvent: CompositeDispatchEvent;
    readonly event: unknown;
    readonly results: Readonly<Record<string, HookExecResult>>;
    readonly notices: readonly string[];
  }>) {
    test(`shows ${name}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(claudeEvent, routedEntries(claudeEvent, Object.keys(results)));
      const host = createNoticeHost("/workspace/failure-notices");
      const handler = compositeHandlerFor(
        runtime,
        claudeEvent,
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(results, []),
      );

      // act
      await handler(event, host.context);

      // assert
      assert.deepStrictEqual(
        host.capture.entries,
        notices.map((text) => hookNoticeEntry(text)),
      );
      host.capture.assertValid();
    });
  }

  for (const { isError, notice } of [
    {
      isError: false,
      notice: "PostToolUse:Bash hook error: Failed with non-blocking status code: boom",
    },
    {
      isError: true,
      notice: "PostToolUseFailure:Bash hook error: Failed with non-blocking status code: boom",
    },
  ]) {
    test(`shows ${notice} from the tool-result composite`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const claudeEvent = isError ? "PostToolUseFailure" : "PostToolUse";
      runtime.setRoutingBucket(claudeEvent, routedEntries(claudeEvent, ["failer", "guard"]));
      const host = createNoticeHost("/workspace/tool-result-failures");
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(
          { failer: EXIT_FAILURE, guard: { kind: "block", reason: "check the output" } },
          [],
        ),
      );

      // act
      await handler(createToolResultEvent(isError), host.context);

      // assert
      assert.deepStrictEqual(host.capture.entries, [hookNoticeEntry(notice)]);
      host.capture.assertValid();
    });
  }
});

const MISSING_SCRIPT_STDERR =
  "python3: can't open file '/x/gone.py': [Errno 2] No such file or directory\n";
// The em dash (U+2014) of the missing-script notice, escaped because the
// fix-unicode-dashes hook rewrites a literal one.
const MISSING_SCRIPT_NOTICE = `UserPromptSubmit hook error: Hook script appears to be missing \u2014 "printf gone" exited 2 with: ${MISSING_SCRIPT_STDERR.trim()}. Treating as non-blocking. Run /claude:plugin reinstall gone@dispatch-catalog --scope user --keep-data to reinstall it.`;

// The runtime of a foreground child whose main session is `main` (D-FCH-02).
function foregroundRuntime(main?: HooksHost): HooksRuntime {
  const runtime = createHooksRuntime({
    foreground: {
      root: { sessionId: "main-session", transcriptPath: "/sessions/main.jsonl" },
      projectFolder: "/workspace/main",
      claudeAgent: () => "Explore",
      host: () => main,
      isOpen: () => true,
      marks: { started: false, ended: false },
      ended: new AbortController().signal,
    },
  });
  runtime.advanceGeneration();
  return runtime;
}

describe("notices of a foreground child (D-FCH-02)", () => {
  const SPOKEN = "PreToolUse:Bash says: checked";
  const FAILED = "PreToolUse:Bash hook error: Failed with non-blocking status code: boom";

  // Runs a hook that speaks and a hook that fails before a call of the child.
  function callWithNotices(
    runtime: HooksRuntime,
    child: Pick<HooksHost, "pi"> & { readonly context: ExtensionContext },
  ): Promise<CompositeReturnFor<"PreToolUse">> {
    runtime.setRoutingBucket(
      "PreToolUse",
      ["speaker", "failer"].map((pluginId, declarationIndex) =>
        createRoutingEntry({
          pluginId,
          claudeEvent: "PreToolUse",
          rawMatcher: "Bash",
          declarationIndex,
        }),
      ),
    );
    return compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      child.pi,
      createRecordingExecutor(
        { speaker: { kind: "noop", systemMessage: "checked" }, failer: EXIT_FAILURE },
        [],
      ),
    )(createToolCallEvent(), child.context);
  }

  const notified = [
    { text: SPOKEN, severity: "info" },
    { text: FAILED, severity: "error" },
  ];
  const entries = [SPOKEN, FAILED].map((text) => hookNoticeEntry(text));
  for (const { mode, shown } of [
    { mode: "tui", shown: { notified, entries: [] } },
    { mode: "print", shown: { notified, entries: [] } },
    { mode: "json", shown: { notified: [], entries } },
    { mode: "rpc", shown: { notified: [], entries } },
  ]) {
    test(`D-FCH-02: a child's tool hooks show each notice once in a main session in ${mode} mode`, async () => {
      // arrange
      const mainNotified: unknown[] = [];
      const main = createNoticeHost("/workspace/main");
      const child = createNoticeHost("/workspace/child");
      const mainContext = {
        mode,
        ui: {
          notify(text: string, severity?: string): void {
            mainNotified.push({ text, severity });
          },
        },
      } as unknown as ExtensionContext;
      const runtime = foregroundRuntime({ pi: main.pi, ctx: mainContext });

      // act
      const output = await callWithNotices(runtime, child);

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual({ notified: mainNotified, entries: main.capture.entries }, shown);
      assert.deepStrictEqual(child.capture.entries, []);
      child.capture.assertValid();
    });
  }

  for (const { title, lost, main } of [
    {
      title: "the main session's context is stale",
      lost: "main session replaced",
      main: {
        pi: { getAllTools: () => [], getCommands: () => [] },
        ctx: {
          get mode(): never {
            throw new Error("main session replaced");
          },
        },
      } as unknown as HooksHost,
    },
    { title: "the main session closed", lost: "no ui in the child", main: undefined },
  ]) {
    test(`D-FCH-02: a child's call goes on and loses its notices with one debug line when ${title}`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const child = {
        pi: { getAllTools: () => [], getCommands: () => [] } as unknown as ExtensionAPI,
        context: Object.defineProperties(createExtensionContext("/workspace/child"), {
          ui: {
            get: (): never => {
              throw new Error("no ui in the child");
            },
          },
        }),
      };

      // act
      const output = await callWithNotices(foregroundRuntime(main), child);

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(diagnostics, [`[hooks] dispatch: hook notice failed: ${lost}`]);
    });
  }
});

describe("missing-script notices (D-PG5-08 / D-PG5-11)", () => {
  const missing = {
    kind: "noop",
    failure: { kind: "missing-script", stderr: MISSING_SCRIPT_STDERR },
  } as const;

  for (const { name, results, outcome, notices } of [
    {
      name: "lets the prompt go on with the other hooks' results and shows the notice",
      results: { gone: missing, quiet: { kind: "noop" } },
      outcome: undefined,
      notices: [MISSING_SCRIPT_NOTICE],
    },
    {
      name: "blocks the prompt beside a hook that blocks and shows both notices",
      results: { gone: missing, guard: { kind: "block", reason: "no" } },
      outcome: { action: "handled" },
      notices: [
        "UserPromptSubmit operation blocked by hook:\nno\n\nOriginal prompt: hello",
        MISSING_SCRIPT_NOTICE,
      ],
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly results: Readonly<Record<string, HookExecResult>>;
    readonly outcome: unknown;
    readonly notices: readonly string[];
  }>) {
    test(name, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        "UserPromptSubmit",
        routedEntries("UserPromptSubmit", Object.keys(results)),
      );
      const host = createNoticeHost("/workspace/missing-script");
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptSubmit",
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(results, []),
      );

      // act
      const result = await handler(PROMPT_EVENT, host.context);

      // assert
      assert.deepStrictEqual(result, outcome);
      assert.deepStrictEqual(
        host.capture.entries,
        notices.map((text) => hookNoticeEntry(text)),
      );
      host.capture.assertValid();
    });
  }

  test("shows the notice of a missing script on every prompt", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", routedEntries("UserPromptSubmit", ["gone"]));

    // act
    const entries = await promptNotices(runtime, { gone: missing }, 2);

    // assert
    assert.deepStrictEqual(entries, [
      hookNoticeEntry(MISSING_SCRIPT_NOTICE),
      hookNoticeEntry(MISSING_SCRIPT_NOTICE),
    ]);
  });
});

describe("failureNotices for the Stop event (D-PG5-10)", () => {
  test("builds a Stop hook's failure notice with the Stop label", () => {
    // arrange
    const [entry] = routedEntries("Stop", ["failer"]);
    assert.ok(entry !== undefined);

    // act
    const notices = failureNotices("Stop", "Stop", [{ entry, result: EXIT_FAILURE }]);

    // assert
    assert.deepStrictEqual(notices, [
      { severity: "error", text: "Stop hook error: Failed with non-blocking status code: boom" },
    ]);
  });
});

describe("failureNotices for the subagent events (HEVT-05, HEVT-06)", () => {
  for (const event of ["SubagentStart", "SubagentStop"] as const) {
    test(`builds a ${event} hook's failure notice with its label`, () => {
      // arrange
      const [entry] = routedEntries(event, ["failer"]);
      assert.ok(entry !== undefined);
      const label = `${event}:demo:reviewer`;

      // act
      const notices = failureNotices(event, label, [{ entry, result: EXIT_FAILURE }]);

      // assert
      assert.deepStrictEqual(notices, [
        {
          severity: "error",
          text: `${label} hook error: Failed with non-blocking status code: boom`,
        },
      ]);
    });
  }
});

const SPAWN_FAILURE = {
  kind: "noop",
  failure: { kind: "spawn", error: "spawn guard.sh ENOENT" },
} as const;
const SPAWN_NOTICE =
  "UserPromptSubmit hook error: Failed with non-blocking status code: Error occurred while executing hook command: spawn guard.sh ENOENT";

// Prompt entries of `pluginIds` in routing order that all declare `command`.
function promptEntriesWithCommand(pluginIds: readonly string[], command: string): RoutingEntry[] {
  return promptEntries(pluginIds).map((entry) => ({
    ...entry,
    handlerDecl: { ...entry.handlerDecl, command },
  }));
}

// Runs the prompt handler of `runtime` once for each of `prompts` and returns
// the entries of every notice the runs show.
async function promptNotices(
  runtime: HooksRuntime,
  results: Readonly<Record<string, HookExecResult>>,
  prompts: number,
): Promise<readonly unknown[]> {
  const host = createNoticeHost("/workspace/start-failures");
  const handler = compositeHandlerFor(
    runtime,
    "UserPromptSubmit",
    runtime.currentGeneration(),
    host.pi,
    createRecordingExecutor(results, []),
  );
  for (let prompt = 0; prompt < prompts; prompt += 1) {
    await handler(PROMPT_EVENT, host.context);
  }

  host.capture.assertValid();
  return host.capture.entries;
}

describe("HTTP failure notices", () => {
  const url = "https://user:pass@hooks.example/guard?trace=hidden#private";
  const text = "UserPromptSubmit hook error: HTTP 500 from https://hooks.example/guard";

  test("shows the HTTP failure on each prompt", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const entries = promptEntries(["guard"]).map((entry) => ({
      ...entry,
      handlerDecl: { type: "http", url },
    }));
    runtime.setRoutingBucket("UserPromptSubmit", entries);
    const guard = {
      kind: "noop",
      failure: { kind: "http", error: `HTTP 500 from ${url}` },
    } satisfies HookExecResult;

    // act
    const notices = await promptNotices(runtime, { guard }, 2);

    // assert
    assert.deepStrictEqual(notices, [hookNoticeEntry(text), hookNoticeEntry(text)]);
  });

  test("shows duplicate HTTP outcomes once per hook on the same event", () => {
    // arrange
    const entry = createRoutingEntry({
      pluginId: "guard",
      claudeEvent: "UserPromptSubmit",
      rawMatcher: "",
      declarationIndex: 0,
    });
    const outcome = {
      entry: { ...entry, handlerDecl: { type: "http", url } },
      result: {
        kind: "noop",
        failure: { kind: "http", error: `HTTP 500 from ${url}` },
      } satisfies HookExecResult,
    };

    // act
    const notices = failureNotices("UserPromptSubmit", "UserPromptSubmit", [outcome, outcome]);

    // assert
    assert.deepStrictEqual(notices, [{ text, severity: "error" }]);
  });
});

const MCP_FAILURE = {
  kind: "noop",
  failure: { kind: "mcp", error: "MCP server 'ghost' not connected" },
} as const;

function mcpToolEntry(
  claudeEvent: BucketAEvent,
  hook: { readonly pluginId: string; readonly server: string; readonly tool: string },
): RoutingEntry {
  const { pluginId, server, tool } = hook;
  return {
    ...createRoutingEntry({ pluginId, claudeEvent, rawMatcher: "Bash", declarationIndex: 0 }),
    handlerDecl: { type: "mcp_tool", server, tool },
  };
}

const GUARD_FAILURE = "PreToolUse:Bash hook error: MCP server 'ghost' not connected";
const DEMO_UNCHECKED = `A hook of the "demo" plugin gave no usable answer, so it didn't check this action.`;

function guardRuntime(entries: RoutingEntry[]): HooksRuntime {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("PreToolUse", entries);
  return runtime;
}

// Runs the PreToolUse handler of `runtime` for `calls` tool calls and returns
// the entries of every notice the runs show.
async function guardNotices(
  runtime: HooksRuntime,
  results: Readonly<Record<string, HookExecResult>>,
  calls: number,
): Promise<readonly unknown[]> {
  const host = createNoticeHost("/workspace/unchecked-actions");
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    host.pi,
    createRecordingExecutor(results, []),
  );
  for (let call = 0; call < calls; call += 1) {
    await handler(createToolCallEvent(), host.context);
  }

  host.capture.assertValid();
  return host.capture.entries;
}

describe("MCP tool failure notices (D-RG14-05)", () => {
  test("shows the cause of a failed PostToolUse hook on each call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", [
      mcpToolEntry("PostToolUse", { pluginId: "demo", server: "ghost", tool: "echo" }),
    ]);
    const host = createNoticeHost("/workspace/mcp-failures");
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      host.pi,
      createRecordingExecutor({ demo: MCP_FAILURE }, []),
    );

    // act
    await handler(createToolResultEvent(false), host.context);
    await handler(createToolResultEvent(false), host.context);

    // assert
    const notice = hookNoticeEntry("PostToolUse:Bash hook error: MCP server 'ghost' not connected");
    assert.deepStrictEqual(host.capture.entries, [notice, notice]);
    host.capture.assertValid();
  });

  test("adds the line about the unchecked action to a plugin guard's first failure only", async () => {
    // arrange
    const runtime = guardRuntime([
      mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "echo" }),
    ]);

    // act
    const notices = await guardNotices(runtime, { demo: MCP_FAILURE }, 2);

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry(`${GUARD_FAILURE}\n${DEMO_UNCHECKED}`),
      hookNoticeEntry(GUARD_FAILURE),
    ]);
  });

  test("names no plugin in the line about a skill guard's unchecked action", async () => {
    // arrange
    const runtime = guardRuntime([
      {
        ...mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "echo" }),
        origin: { kind: "skill", skill: "review", start: 1, group: 0, handler: 0 },
      },
    ]);

    // act
    const notices = await guardNotices(runtime, { demo: MCP_FAILURE }, 2);

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry(
        `${GUARD_FAILURE}\nA hook gave no usable answer, so it didn't check this action.`,
      ),
      hookNoticeEntry(GUARD_FAILURE),
    ]);
  });

  test("adds the line once for each owner, server and tool", async () => {
    // arrange
    const guard = mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "echo" });
    const guards = [
      guard,
      { ...guard, handlerDecl: { ...guard.handlerDecl, input: { strict: true } } },
      mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "scan" }),
      mcpToolEntry("PreToolUse", { pluginId: "demo", server: "other", tool: "echo" }),
      mcpToolEntry("PreToolUse", { pluginId: "extra", server: "ghost", tool: "echo" }),
    ];
    const runtime = guardRuntime([]);

    // act
    const notices: unknown[] = [];
    for (const entry of guards) {
      runtime.setRoutingBucket("PreToolUse", [entry]);
      notices.push(...(await guardNotices(runtime, { demo: MCP_FAILURE, extra: MCP_FAILURE }, 1)));
    }

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry(`${GUARD_FAILURE}\n${DEMO_UNCHECKED}`),
      hookNoticeEntry(GUARD_FAILURE),
      hookNoticeEntry(`${GUARD_FAILURE}\n${DEMO_UNCHECKED}`),
      hookNoticeEntry(`${GUARD_FAILURE}\n${DEMO_UNCHECKED}`),
      hookNoticeEntry(
        `${GUARD_FAILURE}\nA hook of the "extra" plugin gave no usable answer, so it didn't check this action.`,
      ),
    ]);
  });

  test("adds the line again in a new bridge load", async () => {
    // arrange
    const runtime = guardRuntime([
      mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "echo" }),
    ]);

    // act
    const firstNotices = await guardNotices(runtime, { demo: MCP_FAILURE }, 1);
    runtime.prepareSettleForRegistration();
    const secondNotices = await guardNotices(runtime, { demo: MCP_FAILURE }, 1);

    // assert
    const notice = hookNoticeEntry(`${GUARD_FAILURE}\n${DEMO_UNCHECKED}`);
    assert.deepStrictEqual([firstNotices, secondNotices], [[notice], [notice]]);
  });

  test("keeps the line whole after a failure text that is cut", async () => {
    // arrange
    const runtime = guardRuntime([
      mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "echo" }),
    ]);
    const demo = {
      kind: "noop",
      failure: { kind: "mcp", error: "x".repeat(250) },
    } satisfies HookExecResult;

    // act
    const notices = await guardNotices(runtime, { demo }, 1);

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry(`PreToolUse:Bash hook error: ${"x".repeat(200)}…\n${DEMO_UNCHECKED}`),
    ]);
  });

  test("redacts credentials in the plugin name of the line", async () => {
    // arrange
    const pluginId = `ghp_${"x".repeat(30)}`;
    const runtime = guardRuntime([
      mcpToolEntry("PreToolUse", { pluginId, server: "ghost", tool: "echo" }),
    ]);

    // act
    const notices = await guardNotices(runtime, { [pluginId]: MCP_FAILURE }, 1);

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry(
        `${GUARD_FAILURE}\nA hook of the "***" plugin gave no usable answer, so it didn't check this action.`,
      ),
    ]);
  });

  test("adds the line to the next failure when a notice failed to show", async (t) => {
    // arrange
    const runtime = guardRuntime([
      mcpToolEntry("PreToolUse", { pluginId: "demo", server: "ghost", tool: "echo" }),
    ]);
    const host = createNoticeHost("/workspace/unchecked-actions");
    const appendEntry = t.mock.fn((...entry: Parameters<ExtensionAPI["appendEntry"]>): void => {
      host.pi.appendEntry(...entry);
    });
    appendEntry.mock.mockImplementationOnce(() => {
      throw new Error("append failed");
    });
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      { ...host.pi, appendEntry },
      createRecordingExecutor({ demo: MCP_FAILURE }, []),
    );

    // act
    await handler(createToolCallEvent(), host.context);
    await handler(createToolCallEvent(), host.context);
    await handler(createToolCallEvent(), host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(`${GUARD_FAILURE}\n${DEMO_UNCHECKED}`),
      hookNoticeEntry(GUARD_FAILURE),
    ]);
    host.capture.assertValid();
  });

  for (const { name, handlerDecl, failure, text } of [
    {
      name: "a command",
      handlerDecl: { type: "command", command: "guard.sh" },
      failure: { kind: "exit", stderr: "boom" },
      text: "Failed with non-blocking status code: boom",
    },
    {
      name: "an HTTP",
      handlerDecl: { type: "http", url: "https://hooks.example/guard" },
      failure: { kind: "http", error: "HTTP 500" },
      text: "HTTP 500",
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly handlerDecl: RoutingEntry["handlerDecl"];
    readonly failure: HookFailure;
    readonly text: string;
  }>) {
    test(`adds no line to the failure of ${name} guard`, async () => {
      // arrange
      const [entry] = preToolUseEntries(["demo"]);
      assert.ok(entry !== undefined);
      const runtime = guardRuntime([{ ...entry, handlerDecl }]);

      // act
      const notices = await guardNotices(runtime, { demo: { kind: "noop", failure } }, 1);

      // assert
      assert.deepStrictEqual(notices, [hookNoticeEntry(`PreToolUse:Bash hook error: ${text}`)]);
    });
  }
});

describe("start failure notices (D-PG5-12)", () => {
  test("invalid answers leave the first start failure visible", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["starter"]));
    const starter = {
      kind: "noop",
      failure: { kind: "output", error: "Invalid JSON hook output" },
    } as const;

    // act
    const invalid = await promptNotices(runtime, { starter }, 2);
    const failed = await promptNotices(runtime, { starter: SPAWN_FAILURE }, 2);

    // assert
    const notice = hookNoticeEntry("UserPromptSubmit hook error: Invalid JSON hook output");
    assert.deepStrictEqual(invalid, [notice, notice]);
    assert.deepStrictEqual(failed, [hookNoticeEntry(SPAWN_NOTICE)]);
  });

  test("shows a hook that cannot start on the first event and not on the second", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["starter"]));

    // act
    const notices = await promptNotices(runtime, { starter: SPAWN_FAILURE }, 2);

    // assert
    assert.deepStrictEqual(notices, [hookNoticeEntry(SPAWN_NOTICE)]);
  });

  test("shows a start failure at the next event when its notice failed to show", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["starter"]));
    const host = createNoticeHost("/workspace/start-failures");
    let appends = 0;
    const pi = {
      ...host.pi,
      appendEntry: (...entry: Parameters<ExtensionAPI["appendEntry"]>): void => {
        appends += 1;
        if (appends === 1) {
          throw new Error("append failed");
        }

        host.pi.appendEntry(...entry);
      },
    };
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      runtime.currentGeneration(),
      pi,
      createRecordingExecutor({ starter: SPAWN_FAILURE }, []),
    );

    // act
    await handler(PROMPT_EVENT, host.context);
    await handler(PROMPT_EVENT, host.context);
    await handler(PROMPT_EVENT, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [hookNoticeEntry(SPAWN_NOTICE)]);
  });

  test("shows an exception in the runner once", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["starter"]));

    // act
    const notices = await promptNotices(
      runtime,
      { starter: { kind: "noop", failure: { kind: "run", error: "bad root" } } },
      2,
    );

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry("UserPromptSubmit hook error: Failed to run: bad root"),
    ]);
  });

  test("shows a hook that exits with an error on every event", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["failer"]));

    // act
    const notices = await promptNotices(runtime, { failer: EXIT_FAILURE }, 2);

    // assert
    assert.deepStrictEqual(notices, [
      hookNoticeEntry("UserPromptSubmit hook error: Failed with non-blocking status code: boom"),
      hookNoticeEntry("UserPromptSubmit hook error: Failed with non-blocking status code: boom"),
    ]);
  });

  test("shows the same command once more on another event", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["starter"]));
    runtime.setRoutingBucket("SessionStart", routedEntries("SessionStart", ["starter"]));
    const host = createNoticeHost("/workspace/start-failures");
    const executor = createRecordingExecutor({ starter: SPAWN_FAILURE }, []);
    const generation = runtime.currentGeneration();
    const promptHandler = compositeHandlerFor(
      runtime,
      "UserPromptSubmit",
      generation,
      host.pi,
      executor,
    );
    const sessionHandler = compositeHandlerFor(
      runtime,
      "SessionStart",
      generation,
      host.pi,
      executor,
    );

    // act
    await promptHandler(PROMPT_EVENT, host.context);
    await sessionHandler({ source: "startup" } satisfies ClaudeSessionStartEvent, host.context);
    await sessionHandler({ source: "startup" } satisfies ClaudeSessionStartEvent, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(SPAWN_NOTICE),
      hookNoticeEntry(
        "SessionStart:startup hook error: Failed with non-blocking status code: Error occurred while executing hook command: spawn guard.sh ENOENT",
      ),
    ]);
    host.capture.assertValid();
  });

  test("shows a hook that declares no command and cannot start once", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "UserPromptSubmit",
      promptEntries(["bare"]).map((entry) => ({
        ...entry,
        handlerDecl: { type: "command", timeout: 1 },
      })),
    );

    // act
    const notices = await promptNotices(runtime, { bare: SPAWN_FAILURE }, 2);

    // assert
    assert.deepStrictEqual(notices, [hookNoticeEntry(SPAWN_NOTICE)]);
  });

  test("shows a new runtime's start failure again", async () => {
    // arrange
    const firstRuntime = createHooksRuntime();
    const secondRuntime = createHooksRuntime();
    for (const runtime of [firstRuntime, secondRuntime]) {
      runtime.advanceGeneration();
      runtime.setRoutingBucket("UserPromptSubmit", promptEntries(["starter"]));
    }

    // act
    const firstNotices = await promptNotices(firstRuntime, { starter: SPAWN_FAILURE }, 1);
    const secondNotices = await promptNotices(secondRuntime, { starter: SPAWN_FAILURE }, 1);

    // assert
    assert.deepStrictEqual(
      [firstNotices, secondNotices],
      [[hookNoticeEntry(SPAWN_NOTICE)], [hookNoticeEntry(SPAWN_NOTICE)]],
    );
  });

  for (const { name, command, notices } of [
    {
      name: "one notice for two hooks of one event with the same command",
      command: "guard.sh",
      notices: [SPAWN_NOTICE],
    },
    {
      name: "a notice for each plugin root a braced plugin root command names",
      command: "$" + "{CLAUDE_PLUGIN_ROOT}/hooks/guard.sh",
      notices: [SPAWN_NOTICE, SPAWN_NOTICE],
    },
    {
      name: "a notice for each plugin root a bare plugin root command names",
      command: "$CLAUDE_PLUGIN_ROOT/hooks/guard.sh",
      notices: [SPAWN_NOTICE, SPAWN_NOTICE],
    },
    {
      name: "one notice for a command whose variable only starts with the plugin root name",
      command: "$CLAUDE_PLUGIN_ROOTS/hooks/guard.sh",
      notices: [SPAWN_NOTICE],
    },
  ]) {
    test(`shows ${name}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        "UserPromptSubmit",
        promptEntriesWithCommand(["first", "second"], command),
      );

      // act
      const shown = await promptNotices(
        runtime,
        { first: SPAWN_FAILURE, second: SPAWN_FAILURE },
        1,
      );

      // assert
      assert.deepStrictEqual(
        shown,
        notices.map((text) => hookNoticeEntry(text)),
      );
    });
  }
});

const EDIT_INPUT = {
  path: "document.txt",
  edits: [
    { oldText: "first", newText: "one" },
    { oldText: "second", newText: "two" },
  ],
};

function promptChecks(event: BucketAEvent, count: number): RoutingEntry[] {
  const names = Array.from({ length: count }, (_, i) => `check-${i}`);
  return routedEntries(event, names).map((entry) => ({
    ...entry,
    handlerDecl: { type: "prompt", prompt: entry.pluginId },
  }));
}

function agentCheck(pluginId: string, scope: RoutingEntry["scope"] = "user"): RoutingEntry {
  return {
    ...createRoutingEntry({
      pluginId,
      scope,
      claudeEvent: "PreToolUse",
      rawMatcher: "",
      declarationIndex: 0,
    }),
    handlerDecl: { type: "agent", prompt: "private rule" },
  };
}

describe("agent registration during dispatch", () => {
  test("keeps the last agent owner and its trust when declarations overlap", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const ctx = createExtensionContext("/workspace/owners");
    runtime.recordProjectTrust(ctx.cwd, true);
    Object.assign(ctx, { isProjectTrusted: () => false });
    const user = agentCheck("user");
    const project = { ...agentCheck("project", "project"), resolvedSource: user.resolvedSource };
    const between = agentCheck("between");
    const entries = [project, between, user];
    setModelBucket(runtime, "PreToolUse", entries);
    const started: string[] = [];
    const execute: HookExecutor = (entry) => {
      started.push(entry.pluginId);
      return Promise.resolve({ kind: "block", reason: "denied" });
    };

    function collect(bucket: RoutingEntry[]) {
      return collectBucketOutcomes(
        runtime,
        bucket,
        createToolCallEvent(),
        ctx,
        undefined,
        () => true,
        execute,
      );
    }

    // act
    const accepted = await collect(entries);
    const refused = await collect([user, project]);

    // assert
    assert.deepStrictEqual(started, ["user", "between"]);
    assert.deepStrictEqual(
      accepted.map(({ entry }) => entry),
      [user, between],
    );
    assert.deepStrictEqual(refused, [{ entry: project, result: { kind: "noop" } }]);
  });

  for (const change of [
    "uninstall",
    "replace",
    "disable",
    "abort",
    "shutdown",
    "reload",
    "session",
    "trust loss",
    "Pi refusal",
    "expired context",
  ]) {
    test(`rejects the pending verdict and skips the queued agent after ${change}`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const runtime = createHooksRuntime();
      const ctx = createExtensionContext("/workspace/agent");
      const controller = new AbortController();
      runtime.recordProjectTrust(ctx.cwd, true);
      Object.assign(ctx, { signal: controller.signal, isProjectTrusted: () => true });
      const active = agentCheck("active", "project");
      const queued = agentCheck("queued", "project");
      const busy = promptChecks("PreToolUse", 11);
      const bucket = [active, ...busy, queued];
      setModelBucket(runtime, "PreToolUse", bucket);
      const gate = deferred<HookExecResult>();
      const authority: boolean[] = [];
      const agents: string[] = [];
      const execute: HookExecutor = async (entry) => {
        if (entry.handlerDecl.type === "prompt") {
          return gate.promise;
        }

        agents.push(entry.pluginId);
        assert.ok(entry.isCurrentRegistration);
        authority.push(entry.isCurrentRegistration());
        const decision = await gate.promise;
        authority.push(entry.isCurrentRegistration());
        return decision;
      };

      // act
      const pending = collectBucketOutcomes(
        runtime,
        bucket,
        createToolCallEvent(),
        ctx,
        undefined,
        () => true,
        execute,
      );
      if (change === "uninstall") {
        runtime.deleteParsedConfig("active");
        runtime.deleteParsedConfig("queued");
      } else if (change === "replace") {
        setModelBucket(runtime, "PreToolUse", [
          agentCheck("active", "project"),
          ...busy,
          agentCheck("queued", "project"),
        ]);
      } else if (change === "disable") {
        runtime.setRoutingBucket("PreToolUse", busy);
      } else if (change === "abort") {
        controller.abort();
        Object.assign(ctx, { signal: undefined });
      } else if (change === "shutdown") {
        runtime.cancelAgentChecks();
      } else if (change === "reload") {
        runtime.advanceGeneration();
      } else if (change === "session") {
        Object.assign(ctx, {
          sessionManager: SessionManager.inMemory(ctx.cwd, { id: "replacement" }),
        });
      } else if (change === "trust loss") {
        runtime.recordProjectTrust(ctx.cwd, false);
      } else if (change === "Pi refusal") {
        Object.assign(ctx, { isProjectTrusted: () => false });
      } else {
        Object.defineProperty(ctx, "signal", {
          get: () => {
            throw new Error("expired");
          },
        });
      }

      gate.resolve({ kind: "noop", succeeded: true });
      const outcomes = await pending;

      // assert
      assert.deepStrictEqual(agents, ["active"]);
      assert.deepStrictEqual(authority, [true, false]);
      assert.deepStrictEqual(
        diagnostics.filter((line) => line.includes("ended registration")),
        [
          "[hooks] agent: dropped the answer of a check of an ended registration",
          "[hooks] agent: dropped a queued check of an ended registration",
        ],
      );
      assert.deepStrictEqual(
        outcomes.filter(({ entry }) => entry.handlerDecl.type === "agent"),
        change === "reload"
          ? []
          : [active, queued].map((entry) => ({ entry, result: { kind: "noop" } })),
      );
    });
  }

  test("skips all background agents with one safe debug line per event", async (t) => {
    // arrange
    const runtime = createHooksRuntime({ backgroundChild: true });
    const entries = [agentCheck("first"), agentCheck("second")];
    setModelBucket(runtime, "PreToolUse", entries);
    const diagnostics = captureDebugLog(t);

    // act
    const outcomes = await collectBucketOutcomes(
      runtime,
      entries,
      createToolCallEvent(),
      createExtensionContext("/workspace/background"),
      undefined,
      () => true,
      () => assert.fail("unexpected delegate"),
    );

    // assert
    assert.deepStrictEqual(
      outcomes,
      entries.map((entry) => ({ entry, result: { kind: "noop" } })),
    );
    assert.deepStrictEqual(diagnostics, ["[hooks] agent: skipped check in a background child"]);
  });

  test("PHRN-12: a child without a delegation bridge skips agent hooks and runs the others", async (t) => {
    // arrange
    const runtime = foregroundRuntime();
    const command = createRoutingEntry({
      pluginId: "command",
      claudeEvent: "PreToolUse",
      rawMatcher: "",
      declarationIndex: 0,
    });
    setModelBucket(runtime, "PreToolUse", [agentCheck("first"), agentCheck("second"), command]);
    const calls: RecordedCall[] = [];
    const diagnostics = captureDebugLog(t);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      createPiInventory(),
      createRecordingExecutor({ command: { kind: "noop" } }, calls),
    );

    // act
    const outputs = [
      await handler(createToolCallEvent(), createExtensionContext("/workspace/child")),
      await handler(createToolCallEvent(), createExtensionContext("/workspace/child")),
    ];

    // assert
    assert.deepStrictEqual(outputs, [undefined, undefined]);
    assert.deepStrictEqual(
      calls.map(({ pluginId }) => pluginId),
      ["command", "command"],
    );
    assert.deepStrictEqual(diagnostics, [
      "[hooks] agent: skipped check in a foreground child",
      "[hooks] agent: skipped check in a foreground child",
    ]);
  });

  test("skips an expired skill start and a previously aborted caller before launch", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const expired = {
      ...agentCheck("expired"),
      origin: { kind: "skill", start: 1, skill: "review", group: 0, handler: 0 } as const,
    };
    const active = agentCheck("active");
    const ctx = createExtensionContext("/workspace/expired");
    setModelBucket(runtime, "PreToolUse", [expired, active]);
    const execute: HookExecutor = () => assert.fail("unexpected agent");

    // act
    const stale = await collectBucketOutcomes(
      runtime,
      [expired],
      createToolCallEvent(),
      ctx,
      undefined,
      () => true,
      execute,
    );
    Object.assign(ctx, { signal: AbortSignal.abort() });
    const cancelled = await collectBucketOutcomes(
      runtime,
      [active],
      createToolCallEvent(),
      ctx,
      undefined,
      () => true,
      execute,
    );

    // assert
    assert.deepStrictEqual(stale, [{ entry: expired, result: { kind: "noop" } }]);
    assert.deepStrictEqual(cancelled, [{ entry: active, result: { kind: "noop" } }]);
  });
});

function mixedChecks(event: BucketAEvent, count: number): RoutingEntry[] {
  return promptChecks(event, count).map((entry, index) =>
    index % 2 === 0 ? { ...entry, handlerDecl: { ...entry.handlerDecl, type: "agent" } } : entry,
  );
}

function mcpToolEntries(event: BucketAEvent, tools: readonly string[]): RoutingEntry[] {
  return routedEntries(event, tools).map((entry) => ({
    ...entry,
    handlerDecl: { type: "mcp_tool", server: "plugin:policy:guard", tool: entry.pluginId },
  }));
}

describe("MCP tool hooks in a group (D-RG14-05)", () => {
  test("starts thirteen MCP tool hooks at once while a prompt hook waits for a slot of its own queue", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const prompts = promptChecks("PreToolUse", 13);
    const tools = Array.from({ length: 13 }, (_, index) => `tool-${index}`);
    const entries = [
      ...prompts.slice(0, 12),
      ...mcpToolEntries("PreToolUse", tools),
      ...prompts.slice(12),
    ];
    setModelBucket(runtime, "PreToolUse", entries);
    const started: string[] = [];
    const held = createHeldExecutor(started);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      held.executor,
    );

    // act
    const pending = handler(createToolCallEvent(), createExtensionContext("/workspace/guards"));
    await settleStartedHooks();
    const initialTools = started.filter((name) => name.startsWith("tool-"));
    const initialChecks = started.filter((name) => name.startsWith("check-"));
    const count = started.length;
    held.finish("check-0", { kind: "noop" });
    await settleStartedHooks();
    const afterSlot = started.slice(count);
    for (const { pluginId } of entries) {
      held.finish(pluginId, { kind: "noop" });
    }

    await pending;

    // assert
    assert.deepStrictEqual(initialTools, tools);
    assert.deepStrictEqual(
      initialChecks,
      prompts.slice(0, 12).map(({ pluginId }) => pluginId),
    );
    assert.deepStrictEqual(afterSlot, ["check-12"]);
  });

  test("joins the contexts of two MCP tool hooks in declaration order when the first answers last", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.advanceGeneration();
    runtime.setRoutingBucket("SessionStart", mcpToolEntries("SessionStart", ["first", "second"]));
    const started: string[] = [];
    const held = createHeldExecutor(started);
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "SessionStart",
      generation,
      createMessagePi(sent),
      held.executor,
    );

    // act
    const pending = handler({ source: "clear" }, createExtensionContext("/workspace/contexts"));
    await settleStartedHooks();
    held.finish("second", { kind: "mutate", additionalContext: "b" });
    await settleStartedHooks();
    held.finish("first", { kind: "mutate", additionalContext: "a" });
    await pending;

    // assert
    assert.deepStrictEqual(started, ["first", "second"]);
    assert.deepStrictEqual(sent, [sessionStartContextMessage(["a", "b"])]);
  });
});

describe("shared agent and prompt slots", () => {
  test("holds twelve per event, starts siblings immediately and keeps the earlier denial", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const entries = mixedChecks("PreToolUse", 16);
    const names = entries.map(({ pluginId }) => pluginId);
    const siblings = [...preToolUseEntries(["command"]), ...httpEntries("PreToolUse", "Bash")];
    setModelBucket(runtime, "PreToolUse", [
      ...siblings.slice(0, 1),
      ...entries,
      ...siblings.slice(1),
    ]);
    const ctx = createExtensionContext("/workspace/overlap");
    function start(toolCallId: string) {
      const started: string[] = [];
      const finished: string[] = [];
      const held = createHeldExecutor(started);
      const execute: HookExecutor = (entry, ...args) => {
        if (entry.handlerDecl.type === "command" || entry.handlerDecl.type === "http") {
          finished.push(entry.pluginId);
          return Promise.resolve({ kind: "block", reason: entry.pluginId });
        }

        return held.executor(entry, ...args);
      };

      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        execute,
      );
      const pending = handler({ ...createToolCallEvent(), toolCallId }, ctx);
      return { started, finished, pending, finish: held.finish };
    }

    // act
    const first = start("first");
    const second = start("second");
    await settleStartedHooks();
    const initial = [...first.started];
    const immediate = [...first.finished];
    first.finish("check-0", { kind: "noop" });
    await settleStartedHooks();
    const replacement = [...first.started];
    const independent = [...second.started];
    for (const name of names.slice(1, 4)) {
      first.finish(name, { kind: "noop" });
    }

    for (const name of names.slice(0, 4)) {
      second.finish(name, { kind: "noop" });
    }

    await settleStartedHooks();
    for (const name of names.slice(4).reverse()) {
      second.finish(name, { kind: "block", reason: name });
      first.finish(name, { kind: "block", reason: name });
    }

    const decisions = await Promise.all([first.pending, second.pending]);

    // assert
    assert.deepStrictEqual(initial, names.slice(0, 12));
    assert.deepStrictEqual(immediate, ["command", "one", "two"]);
    assert.deepStrictEqual(replacement, names.slice(0, 13));
    assert.deepStrictEqual(independent, names.slice(0, 12));
    assert.deepStrictEqual(first.started, names);
    assert.deepStrictEqual(second.started, names);
    assert.deepStrictEqual(decisions, [
      { block: true, reason: "PreToolUse:Bash hook error: command" },
      { block: true, reason: "PreToolUse:Bash hook error: command" },
    ]);
  });

  test("drains mixed waiters with their own capacity failures while twelve calls remain pending", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const entries = mixedChecks("PreToolUse", 16);
    setModelBucket(runtime, "PreToolUse", entries);
    const terminal = deferred<undefined>();
    const started: string[] = [];
    const execute: HookExecutor = (entry) => {
      started.push(entry.pluginId);
      assert.ok(entry.trackPrompt);
      entry.trackPrompt(terminal.promise);
      const failure =
        entry.handlerDecl.type === "agent"
          ? ({ kind: "agent", cause: "tool-budget" } as const)
          : ({ kind: "prompt", cause: "timeout" } as const);

      return Promise.resolve({ kind: "noop", failure });
    };

    // act
    const pending = collectBucketOutcomes(
      runtime,
      entries,
      createToolCallEvent(),
      createExtensionContext("/workspace/mixed"),
      undefined,
      () => true,
      execute,
    );
    await settleStartedHooks();
    const outcomes = await Promise.race([pending, Promise.resolve(undefined)]);
    terminal.resolve(undefined);
    await pending;

    // assert
    assert.deepStrictEqual(
      started,
      entries.slice(0, 12).map((entry) => entry.pluginId),
    );
    assert.deepStrictEqual(
      outcomes?.map((outcome) => outcome.result),
      entries.map(({ handlerDecl }, index) => {
        const overrun = handlerDecl.type === "agent" ? "tool-budget" : "timeout";
        return {
          kind: "noop",
          failure: { kind: handlerDecl.type, cause: index >= 12 ? "capacity" : overrun },
        };
      }),
    );
  });

  test("releases an overdue agent slot on peer rejection while prompts are running", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const entries = mixedChecks("PreToolUse", 14);
    setModelBucket(runtime, "PreToolUse", entries);
    const peer = deferred<undefined>();
    const response = peer.promise.then(() => {
      throw new Error("late child failure");
    });
    const gate = deferred<HookExecResult>();
    const started: string[] = [];
    const execute: HookExecutor = (entry) => {
      started.push(entry.pluginId);
      if (entry.pluginId === "check-0") {
        entry.trackPrompt?.(response);
        return Promise.resolve({ kind: "noop", failure: { kind: "agent", cause: "timeout" } });
      }

      return gate.promise;
    };

    // act
    const pending = collectBucketOutcomes(
      runtime,
      entries,
      createToolCallEvent(),
      createExtensionContext("/workspace/late"),
      undefined,
      () => true,
      execute,
    );
    await settleStartedHooks();
    const afterTimeout = started.length;
    peer.resolve(undefined);
    await settleStartedHooks();
    const afterRejection = started.length;
    gate.resolve({ kind: "noop" });
    await pending;

    // assert
    assert.strictEqual(afterTimeout, 12);
    assert.strictEqual(afterRejection, 13);
    assert.deepStrictEqual(
      started,
      entries.map(({ pluginId }) => pluginId),
    );
  });
});

describe("prompt concurrency per event", () => {
  test("finishes at the deadline with twelve providers still running and records late charges", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const runtime = createHooksRuntime();
    const prompts = promptChecks("PreToolUse", 16);
    setModelBucket(runtime, "PreToolUse", prompts);
    const { ctx, pi, reports } = createPromptRegistry(piModel(true));
    const requests: ReturnType<typeof deferred<AssistantMessage>>[] = [];
    Object.assign(ctx.modelRegistry, {
      streamSimple() {
        const request = deferred<AssistantMessage>();
        requests.push(request);
        return { result: () => request.promise };
      },
    });

    // act
    const pending = collectBucketOutcomes(
      runtime,
      prompts,
      createToolCallEvent(),
      ctx,
      pi,
      () => true,
    );
    const initial = requests.length;
    t.mock.timers.tick(30_000);
    await settleStartedHooks();
    const outstanding = requests.length;
    const beforeReplies = await Promise.race([pending, Promise.resolve(undefined)]);
    const earlyCharges = [...reports];
    const usage = {
      input: 1,
      output: 2,
      cacheRead: 3,
      cacheWrite: 4,
      totalTokens: 10,
      cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10 },
    };
    for (const request of requests) {
      request.resolve({
        role: "assistant",
        content: [{ type: "text", text: '{"ok":false}' }],
        stopReason: "stop",
        model: "faux-1",
        api: "faux",
        provider: "faux",
        timestamp: 1,
        usage,
      });
    }

    await settleStartedHooks();

    // assert
    assert.deepStrictEqual(
      { initial, outstanding, final: requests.length },
      { initial: 12, outstanding: 12, final: 12 },
    );
    assert.deepStrictEqual(
      beforeReplies?.map(({ result }) => result),
      prompts.map((_, index) => ({
        kind: "noop",
        failure: { kind: "prompt", cause: index < 12 ? "timeout" : "capacity" },
      })),
    );
    assert.deepStrictEqual(earlyCharges, []);
    assert.deepStrictEqual(
      reports,
      prompts.slice(0, 12).map(({ pluginId }) => ({
        kind: "claude_hook",
        provider: "faux",
        model: "faux-1",
        usage,
        note: `prompt hook ${pluginId}/PreToolUse`,
      })),
    );
  });

  test("admits a waiter when an overdue provider settles before the other checks finish", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const prompts = promptChecks("PreToolUse", 13);
    setModelBucket(runtime, "PreToolUse", prompts);
    const provider = deferred<undefined>();
    const gate = deferred<HookExecResult>();
    const started: string[] = [];
    const execute: HookExecutor = (entry) => {
      started.push(entry.pluginId);
      if (entry.pluginId === "check-0") {
        entry.trackPrompt?.(provider.promise);
        return Promise.resolve({ kind: "noop", failure: { kind: "prompt", cause: "timeout" } });
      }

      entry.trackPrompt?.(Promise.resolve());
      return gate.promise;
    };

    // act
    const pending = collectBucketOutcomes(
      runtime,
      prompts,
      createToolCallEvent(),
      createExtensionContext("/workspace/bucket"),
      undefined,
      () => true,
      execute,
    );
    await settleStartedHooks();
    const timedOut = [...started];
    provider.resolve(undefined);
    await settleStartedHooks();
    const settled = [...started];
    gate.resolve({ kind: "noop" });
    await pending;

    // assert
    const names = prompts.map(({ pluginId }) => pluginId);
    assert.deepStrictEqual(timedOut, names.slice(0, 12));
    assert.deepStrictEqual(settled, names);
    assert.deepStrictEqual(started, names);
  });

  test("skips an old bucket's thirteen checks when dispatch starts after eviction", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const ctx = createExtensionContext("/workspace/update");
    const routing = createHooksRouting(runtime, {
      readHooksJson: (name) => {
        const hooks = Array.from({ length: name === "old" ? 13 : 1 }, (_, index) => ({
          type: "prompt",
          prompt: `${name}-${index}`,
        }));
        return Promise.resolve(JSON.stringify({ hooks: { PreToolUse: [{ hooks }] } }));
      },
    });
    for (const plugin of ["old", "unrelated"]) {
      await routing.readAndCachePluginHooks({
        scope: "user",
        marketplace: "catalog",
        plugin,
        prefix: plugin,
        installedAt: "2026-01-01T00:00:00.000Z",
        resolvedSource: asAbsolutePluginRoot(`/plugins/${plugin}`),
        hooksJsonPath: plugin,
        cwd: ctx.cwd,
        logPrefix: "install",
        options: resolveOptions(undefined),
      });
    }

    routing.rebuildRoutingTables();
    const snapshot = runtime.getRoutingBucket("PreToolUse");
    const started: string[] = [];

    // act
    routing.removePluginConfigFromCache("user", "catalog", "old");
    const outcomes = await collectBucketOutcomes(
      runtime,
      snapshot,
      createToolCallEvent(),
      ctx,
      undefined,
      () => true,
      (entry) => {
        started.push(entry.pluginId);
        return Promise.resolve({ kind: "block", reason: "checked" });
      },
    );

    // assert
    assert.strictEqual(snapshot.length, 14);
    assert.deepStrictEqual(started, ["unrelated"]);
    assert.deepStrictEqual(
      outcomes.map(({ result }) => result),
      [
        ...Array.from({ length: 13 }, () => ({ kind: "noop" })),
        { kind: "block", reason: "checked" },
      ],
    );
  });

  for (const change of ["remove", "replace", "update in progress"]) {
    test(`keeps only unrelated waiters on plugin and skill ${change}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const ctx = createExtensionContext("/workspace/registration");
      const routing = createHooksRouting(runtime, {
        readHooksJson: (name) => {
          const hooks = Array.from({ length: name === "busy" ? 12 : 1 }, (_, index) => ({
            type: "prompt",
            prompt: `${name}-${index}`,
          }));
          return Promise.resolve(JSON.stringify({ hooks: { PreToolUse: [{ hooks }] } }));
        },
      });
      function register(plugin: string) {
        return routing.readAndCachePluginHooks({
          scope: "user",
          marketplace: "catalog",
          plugin,
          prefix: plugin,
          installedAt: "2026-01-01T00:00:00.000Z",
          resolvedSource: asAbsolutePluginRoot(`/plugins/${plugin}`),
          hooksJsonPath: plugin,
          cwd: ctx.cwd,
          logPrefix: "install",
          options: resolveOptions(undefined),
        });
      }

      const skill: SkillHooksInput = {
        scope: "user",
        marketplace: "catalog",
        pluginId: "target",
        resolvedSource: asAbsolutePluginRoot("/plugins/target"),
        skill: "review",
        cwd: ctx.cwd,
        hooks: { PreToolUse: [{ hooks: [{ type: "prompt", prompt: "skill" }] }] },
        drops: routing.pluginHookDrops(),
      };
      await register("busy");
      await register("target");
      await register("unrelated");
      routing.startSkillHooks(skill);
      routing.startSkillHooks({
        ...skill,
        pluginId: "unrelated",
        skill: "other",
        resolvedSource: asAbsolutePluginRoot("/plugins/unrelated"),
        hooks: { PreToolUse: [{ hooks: [{ type: "prompt", prompt: "other skill" }] }] },
      });
      const gate = deferred<HookExecResult>();
      const started: unknown[] = [];

      // act
      const pending = collectBucketOutcomes(
        runtime,
        runtime.getRoutingBucket("PreToolUse"),
        createToolCallEvent(),
        ctx,
        undefined,
        () => true,
        (entry) => {
          started.push(entry.handlerDecl.prompt);
          return gate.promise;
        },
      );
      const initial = [...started];
      routing.removePluginConfigFromCache("user", "catalog", "target");
      if (change === "replace") {
        await register("target");
        routing.startSkillHooks({ ...skill, drops: routing.pluginHookDrops() });
      } else if (change === "remove") {
        routing.rebuildRoutingTables();
      }

      gate.resolve({ kind: "block", reason: "checked" });
      const outcomes = await pending;

      // assert
      const busy = Array.from({ length: 12 }, (_, index) => `busy-${index}`);
      assert.deepStrictEqual(initial, busy);
      assert.deepStrictEqual(started, [...busy, "unrelated-0", "other skill"]);
      assert.deepStrictEqual(
        outcomes.slice(12).map(({ result }) => result),
        [
          { kind: "noop" },
          { kind: "block", reason: "checked" },
          { kind: "noop" },
          { kind: "block", reason: "checked" },
        ],
      );
    });
  }

  test("starts twelve prompts and admits one waiter for each completion", async () => {
    // arrange
    const prompts = promptChecks("PreToolUse", 16);
    const runtime = createHooksRuntime();
    setModelBucket(runtime, "PreToolUse", prompts);
    const names = prompts.map(({ pluginId }) => pluginId);
    const started: string[] = [];
    const held = createHeldExecutor(started);
    const siblings = [...preToolUseEntries(["command"]), ...httpEntries("PreToolUse", "Bash")];
    const finished: string[] = [];
    const execute: HookExecutor = async (entry, ...args) => {
      if (entry.handlerDecl.type === "prompt") {
        return held.executor(entry, ...args);
      }

      finished.push(entry.pluginId);
      return { kind: "noop" };
    };

    // act
    const pending = collectBucketOutcomes(
      runtime,
      [...prompts, ...siblings],
      createToolCallEvent(),
      createExtensionContext("/workspace/bucket"),
      undefined,
      () => true,
      execute,
    );
    const first = [...started];
    const immediate = [...finished];
    held.finish("check-0", { kind: "noop" });
    await settleStartedHooks();
    const next = [...started];
    for (const name of names.slice(1, 4)) {
      held.finish(name, { kind: "noop" });
    }

    await settleStartedHooks();
    for (const name of names.slice(4).reverse()) {
      held.finish(name, { kind: "block", reason: name });
    }

    const outcomes = await pending;

    // assert
    assert.deepStrictEqual(first, names.slice(0, 12));
    assert.deepStrictEqual(immediate, ["command", "one", "two"]);
    assert.deepStrictEqual(next, names.slice(0, 13));
    assert.deepStrictEqual(started, names);
    assert.deepStrictEqual(
      outcomes.slice(4, 16).map((outcome) => outcome.result),
      names.slice(4).map((reason) => ({ kind: "block", reason })),
    );
  });

  test("overlapping calls have independent limits and keep the first denial", async () => {
    // arrange
    const runtime = createHooksRuntime();
    setModelBucket(runtime, "PreToolUse", promptChecks("PreToolUse", 14));
    const gate = deferred<undefined>();
    let started = 0;
    const execute: HookExecutor = async (entry) => {
      started++;
      await gate.promise;
      return { kind: "block", reason: entry.pluginId };
    };

    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      execute,
    );
    const ctx = createExtensionContext("/workspace/overlap");

    // act
    const first = handler(createToolCallEvent(), ctx);
    const second = handler({ ...createToolCallEvent(), toolCallId: "another" }, ctx);
    await settleStartedHooks();
    const held = started;
    gate.resolve(undefined);
    const decisions = await Promise.all([first, second]);

    // assert
    assert.strictEqual(held, 24);
    assert.strictEqual(started, 28);
    assert.deepStrictEqual(decisions, [
      { block: true, reason: "PreToolUse:Bash hook error: check-0" },
      { block: true, reason: "PreToolUse:Bash hook error: check-0" },
    ]);
  });

  for (const [event, checks, label] of [
    ["PreToolUse", promptChecks, "prompt"],
    ["PostToolUse", promptChecks, "prompt"],
    ["PreToolUse", mixedChecks, "mixed"],
    ["PostToolUse", mixedChecks, "mixed"],
  ] as const) {
    test(`shares twelve ${label} slots across ${event} edit pairs`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      setModelBucket(runtime, event, checks(event, 8));
      const ctx = createExtensionContext("/workspace/edit");
      const gate = deferred<undefined>();
      const started: string[] = [];
      const execute: HookExecutor = async (entry) => {
        started.push(entry.pluginId);
        await gate.promise;
        return { kind: "noop" };
      };

      const generation = runtime.currentGeneration();
      const preflight = compositeHandlerFor(runtime, "PreToolUse", generation, undefined, execute);
      const post = toolResultCompositeHandler(runtime, generation, undefined, execute);

      // act
      const pending =
        event === "PreToolUse"
          ? preflight(createToolCallEvent("edit", EDIT_INPUT), ctx)
          : post({ ...createToolResultEvent(false, "edit"), input: EDIT_INPUT }, ctx);
      await settleStartedHooks();
      const held = started.length;
      gate.resolve(undefined);
      await pending;

      // assert
      assert.strictEqual(held, 12);
      assert.strictEqual(started.length, 16);
    });
  }

  test("a refused project cannot send its prompt alongside a user hook", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const ctx = createExtensionContext("/workspace/refused");
    runtime.recordProjectTrust(ctx.cwd, true);
    Object.assign(ctx, { isProjectTrusted: () => false });
    const entries = promptChecks("PreToolUse", 2).map((entry, index): RoutingEntry => ({
      ...entry,
      scope: index === 0 ? "user" : "project",
    }));
    setModelBucket(runtime, "PreToolUse", entries);
    const started: string[] = [];

    // act
    const results = await collectBucketOutcomes(
      runtime,
      entries,
      createToolCallEvent(),
      ctx,
      undefined,
      () => true,
      (entry) => {
        started.push(entry.pluginId);
        return Promise.resolve({ kind: "block", reason: "checked" });
      },
    );

    // assert
    assert.deepStrictEqual(
      results.map(({ result }) => result),
      [{ kind: "block", reason: "checked" }, { kind: "noop" }],
    );
    assert.deepStrictEqual(started, ["check-0"]);
  });

  for (const change of ["abort", "reload", "trust loss", "Pi refusal", "invalid context"]) {
    test(`skips queued prompts after ${change}`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const runtime = createHooksRuntime();
      const controller = new AbortController();
      const ctx = createExtensionContext("/workspace/stale");
      let signal = controller.signal;
      let trusted = true;
      let invalid = false;
      Object.defineProperty(ctx, "signal", {
        get() {
          if (invalid) {
            throw new Error("Pi invalidated this context");
          }

          return signal;
        },
      });
      Object.assign(ctx, { isProjectTrusted: () => trusted });
      runtime.recordProjectTrust(ctx.cwd, true);
      const entries = promptChecks("PreToolUse", 14).map((entry) => ({
        ...entry,
        scope: "project" as const,
      }));
      setModelBucket(runtime, "PreToolUse", entries);
      const gate = deferred<HookExecResult>();
      let started = 0;
      const execute: HookExecutor = () => {
        started++;
        return gate.promise;
      };

      // act
      const pending = collectBucketOutcomes(
        runtime,
        entries,
        createToolCallEvent(),
        ctx,
        undefined,
        () => true,
        execute,
      );
      if (change === "abort") {
        controller.abort();
        signal = new AbortController().signal;
      } else if (change === "reload") {
        runtime.advanceGeneration();
      } else if (change === "Pi refusal") {
        trusted = false;
      } else if (change === "invalid context") {
        invalid = true;
      } else {
        runtime.recordProjectTrust(ctx.cwd, false);
      }

      gate.resolve({ kind: "noop", succeeded: true });
      const outcomes = await pending;

      // assert
      assert.strictEqual(started, 12);
      assert.deepStrictEqual(
        outcomes.slice(12).map((outcome) => outcome.result),
        change === "reload" ? [] : [{ kind: "noop" }, { kind: "noop" }],
      );
      assert.deepStrictEqual(
        diagnostics.filter((line) => line.includes("ended registration")),
        Array.from(
          { length: 2 },
          () => "[hooks] prompt: dropped a queued check of an ended registration",
        ),
      );
    });
  }

  test("hands a rejected prompt's slot to a waiter", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const entries = promptChecks("PreToolUse", 14);
    setModelBucket(runtime, "PreToolUse", entries);
    const gate = deferred<HookExecResult>();
    let started = 0;
    const execute: HookExecutor = async (entry) => {
      started++;
      if (entry.pluginId === "check-0") {
        throw new Error("rejected prompt");
      }

      return gate.promise;
    };

    // act
    const pending = collectBucketOutcomes(
      runtime,
      entries,
      createToolCallEvent(),
      createExtensionContext("/workspace/reject"),
      undefined,
      () => true,
      execute,
    );
    await assert.rejects(pending, { message: "rejected prompt" });
    const afterRejection = started;
    gate.resolve({ kind: "noop" });
    await settleStartedHooks();

    // assert
    assert.strictEqual(afterRejection, 13);
    assert.strictEqual(started, 14);
  });
});

// An executor whose result for a pair is the one `resultFor` gives the pair's
// old string.
function pairExecutor(resultFor: (oldString: unknown) => HookExecResult): HookExecutor {
  return (_entry, event) => {
    const input = (event as { readonly input: Record<string, unknown> }).input;
    return Promise.resolve(resultFor(input.old_string));
  };
}

describe("failure notices of a multi-pair edit (D-PG5-12)", () => {
  test("shows each failed check once per edit and keeps the denial", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.advanceGeneration();
    const [judge, failed, guard] = routedEntries("PreToolUse", ["judge", "failed", "guard"]);
    assert.ok(judge && failed && guard);
    setModelBucket(runtime, "PreToolUse", [
      { ...judge, handlerDecl: { type: "prompt", prompt: "private-prompt $ARGUMENTS" } },
      failed,
      guard,
    ]);
    const host = createNoticeHost("/workspace/edit-prompt");
    const execute = createRecordingExecutor(
      {
        judge: { kind: "noop", failure: { kind: "prompt", cause: "timeout" } },
        failed: EXIT_FAILURE,
        guard: { kind: "block", reason: "deny edit" },
      },
      [],
    );
    const handler = compositeHandlerFor(runtime, "PreToolUse", generation, host.pi, execute);

    // act
    const first = await handler(createToolCallEvent("edit", EDIT_INPUT), host.context);
    const second = await handler(createToolCallEvent("edit", EDIT_INPUT), host.context);

    // assert
    const denial = { block: true, reason: "PreToolUse:Edit hook error: deny edit" };
    const timeout = hookNoticeEntry(
      "PreToolUse:Edit hook error: judge@dispatch-catalog prompt hook: The model request timed out. The hook did not check this action.",
    );
    const exit = hookNoticeEntry(
      "PreToolUse:Edit hook error: Failed with non-blocking status code: boom",
    );
    assert.deepStrictEqual([first, second], [denial, denial]);
    assert.deepStrictEqual(host.capture.entries, [timeout, exit, timeout, exit]);
    host.capture.assertValid();
  });

  for (const { name, resultFor, notices } of [
    {
      name: "one notice for a hook that exits with the same error for both pairs",
      resultFor: (): HookExecResult => EXIT_FAILURE,
      notices: ["PreToolUse:Edit hook error: Failed with non-blocking status code: boom"],
    },
    {
      name: "a notice for each first line of a hook that fails differently for each pair",
      resultFor: (oldString: unknown): HookExecResult => ({
        kind: "noop",
        failure: { kind: "exit", stderr: `bad ${String(oldString)}\ntrace` },
      }),
      notices: [
        "PreToolUse:Edit hook error: Failed with non-blocking status code: bad first",
        "PreToolUse:Edit hook error: Failed with non-blocking status code: bad second",
      ],
    },
    {
      name: "one notice for a hook that cannot start for both pairs",
      resultFor: (): HookExecResult => SPAWN_FAILURE,
      notices: [
        "PreToolUse:Edit hook error: Failed with non-blocking status code: Error occurred while executing hook command: spawn guard.sh ENOENT",
      ],
    },
  ]) {
    test(`shows ${name} before the edit`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PreToolUse", routedEntries("PreToolUse", ["guard"]));
      const host = createNoticeHost("/workspace/edit-failures");
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        host.pi,
        pairExecutor(resultFor),
      );

      // act
      const output = await handler(createToolCallEvent("edit", EDIT_INPUT), host.context);

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(
        host.capture.entries,
        notices.map((text) => hookNoticeEntry(text)),
      );
      host.capture.assertValid();
    });
  }

  test("shows the system messages of each pair before the failure notice", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", routedEntries("PreToolUse", ["failer", "speaker"]));
    const host = createNoticeHost("/workspace/edit-failures");
    const executor: HookExecutor = (entry, event) => {
      const input = (event as { readonly input: Record<string, unknown> }).input;
      return Promise.resolve(
        entry.pluginId === "failer"
          ? EXIT_FAILURE
          : { kind: "noop", systemMessage: `saw ${String(input.old_string)}` },
      );
    };

    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      host.pi,
      executor,
    );

    // act
    await handler(createToolCallEvent("edit", EDIT_INPUT), host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("PreToolUse:Edit says: saw first"),
      hookNoticeEntry("PreToolUse:Edit says: saw second"),
      hookNoticeEntry("PreToolUse:Edit hook error: Failed with non-blocking status code: boom"),
    ]);
    host.capture.assertValid();
  });

  test("shows one notice for a hook that fails for both pairs after the edit", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["guard"]));
    const host = createNoticeHost("/workspace/edit-failures");
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      host.pi,
      pairExecutor(() => EXIT_FAILURE),
    );
    const event: ToolResultEvent = {
      ...createToolResultEvent(false, "edit"),
      input: EDIT_INPUT,
      content: [{ type: "text", text: "Successfully replaced 2 blocks" }],
      details: { path: "document.txt", replacements: 2 },
    };

    // act
    await handler(event, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("PostToolUse:Edit hook error: Failed with non-blocking status code: boom"),
    ]);
    host.capture.assertValid();
  });
});

describe("PostCompact notices (D-BG-501 / D-BG-502 / D-BG-504)", () => {
  const MANUAL = { reason: "manual" } as SessionCompactEvent;

  function postCompactHandler(
    entries: readonly RoutingEntry[],
    pi: ExtensionAPI,
    executor: HookExecutor,
  ): ReturnType<typeof compositeHandlerFor<"PostCompact">> {
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostCompact", entries);
    return compositeHandlerFor(runtime, "PostCompact", runtime.currentGeneration(), pi, executor);
  }

  test("lists each hook's end after a manual compaction in routing order whatever order the hooks finish in", async () => {
    // arrange
    const host = createNoticeHost("/workspace/post-compact");
    const held = createHeldExecutor([]);
    const handler = postCompactHandler(
      routedEntries("PostCompact", ["first", "second", "third"]),
      host.pi,
      held.executor,
    );

    // act
    const pending = handler(MANUAL, host.context);
    await settleStartedHooks();
    held.finish("third", { kind: "noop", postCompactRun: { succeeded: true, output: "" } });
    held.finish("first", { kind: "noop", postCompactRun: { succeeded: true, output: "saved" } });
    held.finish("second", {
      kind: "block",
      reason: "not now",
      fromStderr: true,
      postCompactRun: { succeeded: false, output: "not now" },
    });
    await pending;

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(
        "PostCompact [printf first] completed successfully: saved\n" +
          "PostCompact [printf second] failed: not now\n" +
          "PostCompact [printf third] completed successfully",
      ),
    ]);
    host.capture.assertValid();
  });

  for (const reason of ["threshold", "overflow"] as const) {
    test(`shows nothing and writes one debug line after a ${reason} compaction`, async (t) => {
      // arrange
      const debugLines = observeHookDebug(t);
      const host = createNoticeHost("/workspace/post-compact-auto");
      const handler = postCompactHandler(
        routedEntries("PostCompact", ["first", "second"]),
        host.pi,
        createRecordingExecutor(
          {
            first: { kind: "noop", postCompactRun: { succeeded: true, output: "" } },
            second: { kind: "noop", postCompactRun: { succeeded: false, output: "boom" } },
          },
          [],
        ),
      );

      // act
      await handler({ reason } as SessionCompactEvent, host.context);

      // assert
      assert.deepStrictEqual(host.capture.entries, []);
      assert.deepStrictEqual(debugLines(), [
        "[hooks] dispatch: 2 PostCompact line(s) not shown after an automatic compaction",
      ]);
    });
  }

  test("shows nothing and writes no debug line for results that carry no run", async (t) => {
    // arrange
    const debugLines = observeHookDebug(t);
    const host = createNoticeHost("/workspace/post-compact-none");
    const handler = postCompactHandler(
      routedEntries("PostCompact", ["quiet"]),
      host.pi,
      createRecordingExecutor({ quiet: { kind: "noop" } }, []),
    );

    // act
    await handler(MANUAL, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, []);
    assert.deepStrictEqual(debugLines(), []);
  });

  test("names a PostCompact HTTP hook by its safe URL alone", async () => {
    // arrange
    const host = createNoticeHost("/workspace/post-compact-http");
    const entries = routedEntries("PostCompact", ["guard"]).map((entry) => ({
      ...entry,
      handlerDecl: {
        type: "http",
        url: "https://hooks.example/guard?trace=secret",
        args: ["private"],
      },
    }));
    const handler = postCompactHandler(
      entries,
      host.pi,
      createRecordingExecutor(
        {
          guard: { kind: "noop", postCompactRun: { succeeded: false, output: "timeout" } },
        },
        [],
      ),
    );

    // act
    await handler(MANUAL, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("PostCompact [https://hooks.example/guard] failed: timeout"),
    ]);
  });

  test("names each hook by its command and exec-form arguments", async () => {
    // arrange
    const [tagged, plain, bare] = routedEntries("PostCompact", ["tagged", "plain", "bare"]);
    assert.ok(tagged !== undefined && plain !== undefined && bare !== undefined);
    const host = createNoticeHost("/workspace/post-compact-commands");
    const ran = { kind: "noop", postCompactRun: { succeeded: true, output: "" } } as const;
    const handler = postCompactHandler(
      [
        { ...tagged, handlerDecl: { ...tagged.handlerDecl, args: ["note", 7] } },
        { ...plain, handlerDecl: { ...plain.handlerDecl, args: "ignored" } },
        { ...bare, handlerDecl: { type: "command", timeout: 1 } },
      ] as RoutingEntry[],
      host.pi,
      createRecordingExecutor({ tagged: ran, plain: ran, bare: ran }, []),
    );

    // act
    await handler(MANUAL, host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(
        "PostCompact [printf tagged note 7] completed successfully\n" +
          "PostCompact [printf plain] completed successfully\n" +
          "PostCompact [] completed successfully",
      ),
    ]);
  });
});

// Entries of `claudeEvent` with a match-all matcher, in routing order.
function routedEntries(claudeEvent: BucketAEvent, pluginIds: readonly string[]): RoutingEntry[] {
  return pluginIds.map((pluginId, declarationIndex) =>
    createRoutingEntry({ pluginId, claudeEvent, rawMatcher: "", declarationIndex }),
  );
}

interface SentMessage {
  readonly message: unknown;
  readonly options: unknown;
}

/** A Pi API that records every message a dispatch sends, or throws `failure` on a send. */
function createMessagePi(sent: SentMessage[], failure?: Error): ExtensionAPI {
  return {
    getAllTools: () => [],
    sendMessage: (message: unknown, options: unknown): void => {
      if (failure !== undefined) {
        throw failure;
      }

      sent.push({ message, options });
    },
  } as unknown as ExtensionAPI;
}

/** The message that carries a tool hook's context to the model, as Pi receives it. */
function toolContextMessage(content: string): SentMessage {
  return {
    message: { customType: "claude-hook-tool-context", content, display: false },
    options: { triggerTurn: false },
  };
}

/**
 * The hidden message that carries a SessionStart fold's values to the model,
 * with the values in its details (HKRL-01, HKRL-02).
 */
function sessionStartContextMessage(values: readonly string[]): SentMessage {
  return {
    message: {
      customType: "claude-hook-additional-context",
      content: [
        { type: "text", text: `SessionStart hook additional context: ${values.join("\n")}` },
      ],
      display: false,
      details: { event: "SessionStart", values },
    },
    options: { triggerTurn: false },
  };
}

// Runs the SessionStart composite handler for `source` over one hook per key
// of `results`, in that routing order, and returns the messages it sends.
async function sendSessionStartOf(
  results: Readonly<Record<string, HookExecResult>>,
  source: SessionStartSource,
  context: ExtensionContext,
): Promise<SentMessage[]> {
  const runtime = createHooksRuntime();
  const generation = runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "SessionStart",
    Object.keys(results).map((pluginId, declarationIndex) =>
      createRoutingEntry({
        pluginId,
        claudeEvent: "SessionStart",
        rawMatcher: "",
        declarationIndex,
      }),
    ),
  );
  const sent: SentMessage[] = [];
  const handler = compositeHandlerFor(
    runtime,
    "SessionStart",
    generation,
    createMessagePi(sent),
    createRecordingExecutor(results, []),
  );
  await handler({ source }, context);
  return sent;
}

describe("tool hook context (HOOK-04 / D-CF5-13)", () => {
  test("sends a PreToolUse fold's joined context to the model after the tool result", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["first", "quiet", "second"]));
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      createMessagePi(sent),
      createRecordingExecutor(
        {
          first: { kind: "mutate", additionalContext: "a" },
          quiet: { kind: "noop" },
          second: { kind: "mutate", additionalContext: "b" },
        },
        [],
      ),
    );

    // act
    const output = await handler(createToolCallEvent(), createExtensionContext("/workspace/ctx"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(sent, [
      toolContextMessage("PreToolUse:Bash hook additional context: a\nb"),
    ]);
  });

  test("sends a denied call's context and still blocks the call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["guard"]));
    const sent: SentMessage[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      createMessagePi(sent),
      createRecordingExecutor(
        { guard: { kind: "block", reason: "no echo", additionalContext: "denied" } },
        [],
      ),
    );

    // act
    const output = await handler(createToolCallEvent(), createExtensionContext("/workspace/deny"));

    // assert
    assert.deepStrictEqual(output, { block: true, reason: "PreToolUse:Bash hook error: no echo" });
    assert.deepStrictEqual(sent, [
      toolContextMessage("PreToolUse:Bash hook additional context: denied"),
    ]);
  });

  for (const { isError, label } of [
    { isError: false, label: "PostToolUse:Bash" },
    { isError: true, label: "PostToolUseFailure:Bash" },
  ]) {
    test(`sends a ${label} fold's context to the model with its own label`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const claudeEvent = isError ? "PostToolUseFailure" : "PostToolUse";
      runtime.setRoutingBucket(claudeEvent, routedEntries(claudeEvent, ["looker"]));
      const sent: SentMessage[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        createMessagePi(sent),
        createRecordingExecutor({ looker: { kind: "mutate", additionalContext: "seen" } }, []),
      );

      // act
      const output = await handler(
        createToolResultEvent(isError),
        createExtensionContext("/workspace/post"),
      );

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(sent, [toolContextMessage(`${label} hook additional context: seen`)]);
    });
  }

  for (const { name, result } of [
    { name: "no context", result: { kind: "mutate" } },
    { name: "an empty context", result: { kind: "block", reason: "r", additionalContext: "" } },
  ] satisfies ReadonlyArray<{ readonly name: string; readonly result: HookExecResult }>) {
    test(`sends nothing for a tool fold with ${name}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["looker"]));
      const sent: SentMessage[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        createMessagePi(sent),
        createRecordingExecutor({ looker: result }, []),
      );

      // act
      await handler(createToolResultEvent(false), createExtensionContext("/workspace/empty"));

      // assert
      assert.deepStrictEqual(sent, []);
    });
  }

  test("sends nothing and still adapts the call when no Pi API is given", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["guard"]));
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor(
        { guard: { kind: "block", reason: "no", additionalContext: "lost" } },
        [],
      ),
    );

    // act
    const output = await handler(createToolCallEvent(), createExtensionContext("/workspace/no-pi"));

    // assert
    assert.deepStrictEqual(output, { block: true, reason: "PreToolUse:Bash hook error: no" });
  });

  test("debug-logs a context send that throws and still returns the tool result", async (t) => {
    // arrange
    const debugLines = observeHookDebug(t);
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["looker"]));
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      createMessagePi([], new Error("session closed")),
      createRecordingExecutor(
        {
          looker: {
            kind: "mutate",
            additionalContext: "seen",
            updatedToolOutput: { stdout: "kept" },
          },
        },
        [],
      ),
    );

    // act
    const output = await handler(
      createToolResultEvent(false),
      createExtensionContext("/workspace/throws"),
    );

    // assert
    assert.deepStrictEqual(output, { content: [{ type: "text", text: "kept" }], details: null });
    assert.deepStrictEqual(debugLines(), [
      "[hooks] dispatch: tool hook context failed: session closed",
    ]);
  });
});

const BUILTIN_PI_NAME = "mcp__plugin_hook_demo_stub_server__echo";
const BUILTIN_CLAUDE_NAME = "mcp__plugin_hook-demo_stub-server__echo";

const BUILTIN_TOOLS: Readonly<Partial<Record<string, McpToolIdentity>>> = {
  [BUILTIN_PI_NAME]: {
    piName: BUILTIN_PI_NAME,
    builtinServer: "plugin_hook-demo_stub-server",
  },
  mcp__echo_server__echo_text: {
    piName: "mcp__echo_server__echo_text",
    builtinServer: "echo-server",
  },
};

/**
 * A tool view that names the tools of `BUILTIN_TOOLS` as tools of Pi's
 * built-in MCP and keeps every other name, recording each name it is asked
 * for.
 */
function createBuiltinToolView(identified: string[]): HookToolView {
  return {
    memoryServers: new Set(),
    identify: (piName) => {
      identified.push(piName);
      return BUILTIN_TOOLS[piName] ?? { piName, builtinServer: undefined };
    },
    gatewayServers: () => ({ keys: [], certain: true }),
    proxyRuleApplies: () => false,
    agentTool: () => Promise.resolve(false),
    agentToolProof: () => Promise.resolve("foreign"),
    workflowToolProof: () => Promise.resolve("foreign"),
  };
}

interface ReceivedEvent {
  readonly pluginId: string;
  readonly event: unknown;
}

/** A recording executor that keeps the very event object each hook received. */
function createEventKeepingExecutor(
  results: Readonly<Record<string, HookExecResult>>,
  received: ReceivedEvent[],
): HookExecutor {
  return (entry, event) => {
    received.push({ pluginId: entry.pluginId, event });
    return Promise.resolve(results[entry.pluginId] ?? { kind: "noop" });
  };
}

function builtinToolEntries(
  claudeEvent: BucketAEvent,
  rows: readonly { readonly pluginId: string; readonly rawMatcher: string }[],
): RoutingEntry[] {
  return rows.map(({ pluginId, rawMatcher }, declarationIndex) =>
    createRoutingEntry({ pluginId, claudeEvent, rawMatcher, declarationIndex }),
  );
}

test("native Read path condition selects a hook before its input is translated", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const cwd = "/workspace/if";
  runtime.setRoutingBucket("PreToolUse", [
    createRoutingEntry({
      pluginId: "path-match",
      claudeEvent: "PreToolUse",
      rawMatcher: "Read",
      declarationIndex: 0,
      ifPredicate: compileIfPredicate("Read(original.txt)", "PreToolUse", {
        homedir: "/home/tester",
        cwd,
        projectRoot: cwd,
      }),
    }),
  ]);
  const calls: RecordedCall[] = [];
  const event = createToolCallEvent("read", { path: "original.txt" });
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    createRecordingExecutor({ "path-match": { kind: "noop" } }, calls),
  );

  // act
  const result = await handler(event, createExtensionContext(cwd));

  // assert
  assert.strictEqual(result, undefined);
  assert.deepStrictEqual(calls, [
    { pluginId: "path-match", event: createToolCallEvent("read", { path: "original.txt" }) },
  ]);
  assert.deepStrictEqual(event, createToolCallEvent("read", { path: "original.txt" }));
});

test("native edit runs a hook for each pair before replacing one batch", async () => {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "PreToolUse",
    builtinToolEntries("PreToolUse", [{ pluginId: "rewrite", rawMatcher: "Edit" }]),
  );
  const input = {
    path: "document.txt",
    edits: [
      { oldText: "first", newText: "one" },
      { oldText: "second", newText: "two" },
    ],
  };
  const event = createToolCallEvent("edit", input);
  const received: unknown[] = [];
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    (_entry, pairEvent) => {
      received.push(structuredClone(pairEvent));
      assert.deepStrictEqual(input.edits, [
        { oldText: "first", newText: "one" },
        { oldText: "second", newText: "two" },
      ]);
      const pair = editInput(pairEvent as ToolCallEvent);
      return Promise.resolve(
        pair.old_string === "first"
          ? {
              kind: "mutate",
              updatedInput: {
                file_path: "/workspace/edit/document.txt",
                old_string: "first",
                new_string: "ONE",
              },
            }
          : { kind: "noop" },
      );
    },
  );

  assert.strictEqual(await handler(event, createExtensionContext("/workspace/edit")), undefined);
  assert.deepStrictEqual(received, [
    {
      ...createToolCallEvent("edit", {
        file_path: "/workspace/edit/document.txt",
        old_string: "first",
        new_string: "one",
      }),
      toolCallId: "dispatch-call#1",
    },
    {
      ...createToolCallEvent("edit", {
        file_path: "/workspace/edit/document.txt",
        old_string: "second",
        new_string: "two",
      }),
      toolCallId: "dispatch-call#2",
    },
  ]);
  assert.strictEqual(event.toolCallId, "dispatch-call");
  assert.deepStrictEqual(event.input, {
    path: "/workspace/edit/document.txt",
    edits: [
      { oldText: "first", newText: "ONE" },
      { oldText: "second", newText: "two" },
    ],
  });
});

test("shares settings across edit pairs and reads again for the result", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "dispatch-http-edit-");
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("PreToolUse", httpEntries("PreToolUse", "Edit"));
  runtime.setRoutingBucket("PostToolUse", httpEntries("PostToolUse", "Edit"));
  const reads: Promise<unknown>[] = [];
  const execute = collectPolicyReads(reads);
  const generation = runtime.currentGeneration();
  const preflight = compositeHandlerFor(runtime, "PreToolUse", generation, undefined, execute);
  const post = toolResultCompositeHandler(runtime, generation, undefined, execute);
  const context = createExtensionContext(cwd);

  // act
  await preflight(createToolCallEvent("edit", EDIT_INPUT), context);
  await post({ ...createToolResultEvent(false, "edit"), input: EDIT_INPUT }, context);

  // assert
  assert.strictEqual(reads.length, 8);
  assert.strictEqual(new Set(reads.slice(0, 4)).size, 1);
  assert.strictEqual(new Set(reads.slice(4)).size, 1);
  assert.notStrictEqual(reads[0], reads[4]);
});

test("a native edit with one pair keeps the call's tool use id before and after the call", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "PreToolUse",
    builtinToolEntries("PreToolUse", [{ pluginId: "pre", rawMatcher: "Edit" }]),
  );
  runtime.setRoutingBucket(
    "PostToolUse",
    builtinToolEntries("PostToolUse", [{ pluginId: "post", rawMatcher: "Edit" }]),
  );
  const input = { path: "document.txt", edits: [{ oldText: "first", newText: "one" }] };
  const received: string[] = [];
  const executor: HookExecutor = (_entry, hookEvent) => {
    received.push((hookEvent as ToolCallEvent | ToolResultEvent).toolCallId);
    return Promise.resolve({ kind: "noop" });
  };

  const preflight = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    executor,
  );
  const result = toolResultCompositeHandler(
    runtime,
    runtime.currentGeneration(),
    undefined,
    executor,
  );
  const ctx = createExtensionContext("/workspace/edit");

  // act
  await preflight(createToolCallEvent("edit", input), ctx);
  await result({ ...createToolResultEvent(false, "edit"), input }, ctx);

  // assert
  assert.deepStrictEqual(received, ["dispatch-call", "dispatch-call"]);
});

function editPreflight(
  decide: (
    input: Record<string, unknown>,
    runtime: HooksRuntime,
  ) => HookExecResult | Promise<HookExecResult>,
  input: Record<string, unknown> = {
    path: "document.txt",
    edits: [
      { oldText: "first", newText: "one" },
      { oldText: "second", newText: "two" },
    ],
  },
  ctx = createExtensionContext("/workspace/edit"),
) {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "PreToolUse",
    builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: "Edit" }]),
  );
  const received: string[] = [];
  const event = createToolCallEvent("edit", input);
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    (_entry, pairEvent) => {
      const pairInput = editInput(pairEvent as ToolCallEvent);
      received.push(String(pairInput.old_string));
      return Promise.resolve(decide(pairInput, runtime));
    },
  );
  return { runtime, event, handler, received, ctx };
}

function editInput(event: ToolCallEvent): Record<string, unknown> {
  return event.input;
}

function deferred<T>() {
  let resolve: ((value: T) => void) | undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  assert.ok(resolve);
  return { promise, resolve };
}

test("zero and malformed edit pairs leave native validation and input intact", async () => {
  for (const edits of [[], [null], [{ oldText: 1, newText: "two" }]]) {
    const input = { path: "document.txt", edits };
    const run = editPreflight(() => ({ kind: "noop" }), input);
    assert.strictEqual(await run.handler(run.event, run.ctx), undefined);
    assert.deepStrictEqual(run.received, []);
    assert.deepStrictEqual(run.event.input, input);
  }
});

test("null native edit input reaches Pi validation without a bridge exception", async () => {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "PreToolUse",
    builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: "Edit" }]),
  );
  const event = { ...createToolCallEvent("edit"), input: null } as unknown as ToolCallEvent;
  const calls: RecordedCall[] = [];
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    createRecordingExecutor({ guard: { kind: "noop" } }, calls),
  );

  assert.strictEqual(await handler(event, createExtensionContext("/workspace/edit")), undefined);
  assert.strictEqual(event.input, null);
});

test("one native edit pair produces one hook invocation and one accepted rewrite", async () => {
  const run = editPreflight(
    () => ({
      kind: "mutate",
      updatedInput: {
        file_path: "document.txt",
        old_string: "first",
        new_string: "ONE",
      },
    }),
    { path: "document.txt", edits: [{ oldText: "first", newText: "one" }] },
  );
  assert.strictEqual(await run.handler(run.event, run.ctx), undefined);
  assert.deepStrictEqual(run.received, ["first"]);
  assert.deepStrictEqual(editInput(run.event), {
    path: "/workspace/edit/document.txt",
    edits: [{ oldText: "first", newText: "ONE" }],
  });
});

test("equal edit pair values still produce two hook invocations", async () => {
  const run = editPreflight(() => ({ kind: "noop" }), {
    path: "document.txt",
    edits: [
      { oldText: "same", newText: "same" },
      { oldText: "same", newText: "same" },
    ],
  });
  assert.strictEqual(await run.handler(run.event, run.ctx), undefined);
  assert.deepStrictEqual(run.received, ["same", "same"]);
});

test("edit if conditions compare the original native input", async () => {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const cwd = "/workspace/edit";
  runtime.setRoutingBucket("PreToolUse", [
    createRoutingEntry({
      pluginId: "original-path",
      claudeEvent: "PreToolUse",
      rawMatcher: "Edit",
      declarationIndex: 0,
      ifPredicate: compileIfPredicate("Edit(document.txt)", "PreToolUse", {
        homedir: "/home/tester",
        cwd,
        projectRoot: cwd,
      }),
    }),
  ]);
  const calls: RecordedCall[] = [];
  const event = createToolCallEvent("edit", {
    path: "document.txt",
    edits: [{ oldText: "first", newText: "one" }],
  });
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    createRecordingExecutor({ "original-path": { kind: "noop" } }, calls),
  );
  assert.strictEqual(await handler(event, createExtensionContext(cwd)), undefined);
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual((calls[0]?.event as ToolCallEvent).input, {
    file_path: `${cwd}/document.txt`,
    old_string: "first",
    new_string: "one",
  });
  assert.strictEqual(editInput(event).path, "document.txt");
});

test("reversed hook completion still commits pair rewrites in native order", async () => {
  const first = deferred<HookExecResult>();
  const second = deferred<HookExecResult>();
  const run = editPreflight((input) =>
    input.old_string === "first" ? first.promise : second.promise,
  );
  const completion = run.handler(run.event, run.ctx);
  assert.deepStrictEqual(run.received, ["first", "second"]);
  second.resolve({
    kind: "mutate",
    updatedInput: {
      file_path: "document.txt",
      old_string: "second",
      new_string: "TWO",
    },
  });
  await Promise.resolve();
  first.resolve({
    kind: "mutate",
    updatedInput: {
      file_path: "document.txt",
      old_string: "first",
      new_string: "ONE",
    },
  });
  assert.strictEqual(await completion, undefined);
  assert.deepStrictEqual(editInput(run.event).edits, [
    { oldText: "first", newText: "ONE" },
    { oldText: "second", newText: "TWO" },
  ]);
});

test("a later edit pair can end the turn while the first pair supplies the reason", async () => {
  // arrange
  const first = deferred<HookExecResult>();
  const second = deferred<HookExecResult>();
  const run = editPreflight((input) =>
    input.old_string === "first" ? first.promise : second.promise,
  );
  const denial = { kind: "block", reason: "first pair", fromStderr: true } satisfies HookExecResult;

  // act
  const pending = run.handler(run.event, run.ctx);
  second.resolve({ kind: "block", reason: "second pair", endsTurn: true });
  await Promise.resolve();
  first.resolve(denial);
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, {
    block: true,
    reason: "PreToolUse:Edit hook error: [printf guard]: first pair",
    terminate: true,
  });
  assert.deepStrictEqual(denial, { kind: "block", reason: "first pair", fromStderr: true });
  assert.deepStrictEqual(editInput(run.event), EDIT_INPUT);
});

test("a later edit stop dominates a prior rewrite without changing the native input", async () => {
  const run = editPreflight((input) =>
    input.old_string === "first"
      ? {
          kind: "mutate",
          updatedInput: { file_path: "document.txt", old_string: "first", new_string: "ONE" },
        }
      : { kind: "stop", stopReason: "stop edit" },
  );
  assert.deepStrictEqual(await run.handler(run.event, run.ctx), {
    block: true,
    reason: "stop edit",
    terminate: true,
  });
  assert.deepStrictEqual(run.received, ["first", "second"]);
  assert.deepStrictEqual(editInput(run.event).edits, [
    { oldText: "first", newText: "one" },
    { oldText: "second", newText: "two" },
  ]);
});

test("a later edit block dominates a prior rewrite", async () => {
  const run = editPreflight((input) =>
    input.old_string === "first"
      ? {
          kind: "mutate",
          updatedInput: { file_path: "document.txt", old_string: "first", new_string: "ONE" },
        }
      : { kind: "block", reason: "deny edit" },
  );
  assert.deepStrictEqual(await run.handler(run.event, run.ctx), {
    block: true,
    reason: "PreToolUse:Edit hook error: deny edit",
  });
  assert.deepStrictEqual(run.received, ["first", "second"]);
  assert.strictEqual((editInput(run.event).edits as { newText: string }[])[0]?.newText, "one");
});

test("an edit ask rejection blocks before any pair rewrite", async () => {
  const run = editPreflight((input) =>
    input.old_string === "first"
      ? {
          kind: "mutate",
          updatedInput: { file_path: "document.txt", old_string: "first", new_string: "ONE" },
        }
      : { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "approve edit?" },
  );
  assert.deepStrictEqual(await run.handler(run.event, run.ctx), {
    block: true,
    reason: "approve edit?",
  });
  assert.strictEqual((editInput(run.event).edits as { newText: string }[])[0]?.newText, "one");
});

test("conflicting edit targets block even when an unsupported proposal follows", async () => {
  const run = editPreflight((input) =>
    input.old_string === "first"
      ? {
          kind: "mutate",
          updatedInput: { file_path: "other.txt", old_string: "first", new_string: "ONE" },
        }
      : {
          kind: "mutate",
          updatedInput: {
            file_path: "document.txt",
            old_string: "second",
            new_string: "TWO",
            replace_all: true,
          },
        },
  );
  assert.deepStrictEqual(await run.handler(run.event, run.ctx), {
    block: true,
    reason: "PreToolUse:Edit hook error: conflicting edit targets",
  });
  assert.strictEqual(editInput(run.event).path, "document.txt");
});

test("an unsupported later rewrite discards a supported earlier edit rewrite", async () => {
  const run = editPreflight((input) =>
    input.old_string === "first"
      ? {
          kind: "mutate",
          updatedInput: { file_path: "document.txt", old_string: "first", new_string: "ONE" },
        }
      : {
          kind: "mutate",
          updatedInput: {
            file_path: "document.txt",
            old_string: "second",
            new_string: "TWO",
            replace_all: true,
          },
        },
  );
  assert.strictEqual(await run.handler(run.event, run.ctx), undefined);
  assert.strictEqual(editInput(run.event).path, "document.txt");
  assert.strictEqual((editInput(run.event).edits as { newText: string }[])[0]?.newText, "one");
});

test("a batch with no edit rewrite keeps native input unchanged", async () => {
  const run = editPreflight(() => ({ kind: "noop" }));
  assert.strictEqual(await run.handler(run.event, run.ctx), undefined);
  assert.strictEqual(editInput(run.event).path, "document.txt");
});

test("reload during an edit hook cannot commit a stale rewrite", async () => {
  const pending = deferred<HookExecResult>();
  const run = editPreflight(() => pending.promise);
  const completion = run.handler(run.event, run.ctx);
  run.runtime.advanceGeneration();
  pending.resolve({
    kind: "mutate",
    updatedInput: { file_path: "document.txt", old_string: "first", new_string: "ONE" },
  });
  assert.strictEqual(await completion, undefined);
  assert.strictEqual(editInput(run.event).path, "document.txt");
});

test("cancellation during an edit hook cannot commit a rewrite", async () => {
  const pending = deferred<HookExecResult>();
  const controller = new AbortController();
  const ctx = Object.defineProperty(createExtensionContext("/workspace/edit"), "signal", {
    value: controller.signal,
  });
  const run = editPreflight(() => pending.promise, undefined, ctx);
  const completion = run.handler(run.event, run.ctx);
  controller.abort();
  pending.resolve({
    kind: "mutate",
    updatedInput: { file_path: "document.txt", old_string: "first", new_string: "ONE" },
  });
  assert.strictEqual(await completion, undefined);
  assert.strictEqual(editInput(run.event).path, "document.txt");
});

for (const invalidation of ["reload", "cancellation"] as const) {
  test(`${invalidation} while an edit ask awaits cannot commit a rewrite`, async () => {
    const answer = deferred<boolean>();
    const asked = deferred<undefined>();
    const controller = new AbortController();
    const ctx = Object.defineProperties(createExtensionContext("/workspace/edit"), {
      mode: { value: "tui" },
      signal: { value: controller.signal },
      ui: {
        get: () => ({
          confirm: () => {
            asked.resolve(undefined);
            return answer.promise;
          },
        }),
      },
    });
    const run = editPreflight(
      (input) =>
        input.old_string === "first"
          ? {
              kind: "mutate",
              permissionDecision: "ask",
              updatedInput: {
                file_path: "document.txt",
                old_string: "first",
                new_string: "ONE",
              },
            }
          : { kind: "noop" },
      undefined,
      ctx,
    );
    const completion = run.handler(run.event, run.ctx);
    await asked.promise;
    if (invalidation === "reload") {
      run.runtime.advanceGeneration();
    } else {
      controller.abort();
    }

    answer.resolve(true);
    assert.strictEqual(await completion, undefined);
    assert.strictEqual(editInput(run.event).path, "document.txt");
  });
}

describe("built-in MCP tool names (MHK-01)", () => {
  test("gives the adapter's full name to every PreToolUse hook when one spells it (D-PG1-08)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "literal", rawMatcher: fullName },
        { pluginId: "any", rawMatcher: "*" },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView([]),
    );
    const event = createToolCallEvent(piName, { text: "ping" });

    // act
    await handler(event, createExtensionContext("/workspace/adapter"));

    // assert
    assert.deepStrictEqual(received, [
      { pluginId: "literal", event: createToolCallEvent(fullName, { text: "ping" }) },
      { pluginId: "any", event: createToolCallEvent(fullName, { text: "ping" }) },
    ]);
  });

  test("names a shortened adapter tool in a block reason and notice by its full name (D-PG1-08)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: fullName }]),
    );
    const host = createNoticeHost("/workspace/adapter-labels");
    const sent: SentMessage[] = [];
    const pi = Object.assign(host.pi, {
      sendMessage: (message: unknown, options: unknown): void => {
        sent.push({ message, options });
      },
    });
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      pi,
      createEventKeepingExecutor(
        {
          guard: {
            kind: "block",
            reason: "no",
            systemMessage: "checked",
            additionalContext: "why",
          },
        },
        [],
      ),
      createBuiltinToolView([]),
    );

    // act
    const output = await handler(createToolCallEvent(piName, { text: "ping" }), host.context);

    // assert
    assert.deepStrictEqual(output, {
      block: true,
      reason: `PreToolUse:${fullName} hook error: no`,
    });
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(`PreToolUse:${fullName} says: checked`),
    ]);
    assert.deepStrictEqual(sent, [
      toolContextMessage(`PreToolUse:${fullName} hook additional context: why`),
    ]);
    host.capture.assertValid();
  });

  test("lands a full-name adapter hook's input rewrite on Pi's own input (D-PG1-08)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "rewriter", rawMatcher: fullName }]),
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor(
        { rewriter: { kind: "mutate", updatedInput: { text: "pong" } } },
        [],
      ),
      createBuiltinToolView([]),
    );
    const event = createToolCallEvent(piName, { text: "ping" });

    // act
    const output = await handler(event, createExtensionContext("/workspace/adapter-rewrite"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(event, createToolCallEvent(piName, { text: "pong" }));
  });

  test("recovers the adapter's full name from an if literal for all PreToolUse hooks (D-PG1-08)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    runtime.setRoutingBucket("PreToolUse", [
      createRoutingEntry({
        pluginId: "iffed",
        claudeEvent: "PreToolUse",
        rawMatcher: "*",
        declarationIndex: 0,
        ifPredicate: { kind: "mcp-literal", toolName: fullName },
      }),
      createRoutingEntry({
        pluginId: "any",
        claudeEvent: "PreToolUse",
        rawMatcher: "*",
        declarationIndex: 1,
      }),
    ]);
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView([]),
    );

    // act
    await handler(
      createToolCallEvent(piName, { text: "ping" }),
      createExtensionContext("/workspace/adapter"),
    );

    // assert
    assert.deepStrictEqual(received, [
      { pluginId: "iffed", event: createToolCallEvent(fullName, { text: "ping" }) },
      { pluginId: "any", event: createToolCallEvent(fullName, { text: "ping" }) },
    ]);
  });

  test("recovers the adapter's full name from another tool event's hook (D-PG1-08)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    runtime.setRoutingBucket(
      "PostToolUseFailure",
      builtinToolEntries("PostToolUseFailure", [{ pluginId: "literal", rawMatcher: fullName }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView([]),
    );

    // act
    await handler(
      createToolCallEvent(piName, { text: "ping" }),
      createExtensionContext("/workspace/adapter"),
    );

    // assert
    assert.deepStrictEqual(received, [
      { pluginId: "any", event: createToolCallEvent(fullName, { text: "ping" }) },
    ]);
  });

  test("reads no other tool-event bucket for a name without an adapter cut (D-PG1-08)", async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const getRoutingBucketSpy = t.mock.method(runtime, "getRoutingBucket");
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, []),
      createBuiltinToolView([]),
    );

    // act
    await handler(
      createToolCallEvent("mcp__plugin_demo_stub__echo", { text: "ping" }),
      createExtensionContext("/workspace/adapter"),
    );

    // assert
    assert.deepStrictEqual(
      getRoutingBucketSpy.mock.calls.map((call) => call.arguments[0]),
      ["PreToolUse"],
    );
  });

  test("runs the Claude-form literal, server prefix, and match-all hooks and not the folded-server ones (D-P5-04)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "literal", rawMatcher: BUILTIN_CLAUDE_NAME },
        { pluginId: "prefix", rawMatcher: "mcp__plugin_hook-demo_stub-server__.*" },
        { pluginId: "any", rawMatcher: "*" },
        { pluginId: "folded", rawMatcher: BUILTIN_PI_NAME },
        { pluginId: "folded-prefix", rawMatcher: "mcp__plugin_hook_demo_stub_server__.*" },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const identified: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView(identified),
    );
    const event = createToolCallEvent(BUILTIN_PI_NAME, { text: "ping" });
    const hookEvent = createToolCallEvent(BUILTIN_CLAUDE_NAME, { text: "ping" });

    // act
    const output = await handler(event, createExtensionContext("/workspace/builtin"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(received, [
      { pluginId: "literal", event: hookEvent },
      { pluginId: "prefix", event: hookEvent },
      { pluginId: "any", event: hookEvent },
    ]);
    assert.deepStrictEqual(
      received.map((run) => run.event.input === event.input),
      [true, true, true],
    );
    assert.deepStrictEqual(event, createToolCallEvent(BUILTIN_PI_NAME, { text: "ping" }));
    assert.deepStrictEqual(identified, [BUILTIN_PI_NAME]);
  });

  test("gives the hooks Pi's event itself for a tool the view keeps under Pi's name (D-P5-05)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "literal", rawMatcher: "mcp__plugin_demo_stub__echo" },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const identified: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView(identified),
    );
    const event = createToolCallEvent("mcp__plugin_demo_stub__echo", { text: "ping" });

    // act
    await handler(event, createExtensionContext("/workspace/adapter"));

    // assert
    assert.deepStrictEqual(received, [{ pluginId: "literal", event }]);
    assert.strictEqual(received[0]?.event, event);
    assert.deepStrictEqual(identified, ["mcp__plugin_demo_stub__echo"]);
  });

  test("lands a hook's input rewrite on Pi's own input (D-P5-03)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "rewriter", rawMatcher: BUILTIN_CLAUDE_NAME }]),
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor(
        { rewriter: { kind: "mutate", updatedInput: { text: "pong" } } },
        [],
      ),
      createBuiltinToolView([]),
    );
    const event = createToolCallEvent(BUILTIN_PI_NAME, { text: "ping" });

    // act
    const output = await handler(event, createExtensionContext("/workspace/rewrite"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(event, createToolCallEvent(BUILTIN_PI_NAME, { text: "pong" }));
  });

  test("names the tool in Claude's form in a block reason, a notice, and the model's context (D-P5-03)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: BUILTIN_CLAUDE_NAME }]),
    );
    const host = createNoticeHost("/workspace/labels");
    const sent: SentMessage[] = [];
    const pi = Object.assign(host.pi, {
      sendMessage: (message: unknown, options: unknown): void => {
        sent.push({ message, options });
      },
    });
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      pi,
      createEventKeepingExecutor(
        {
          guard: {
            kind: "block",
            reason: "no",
            systemMessage: "checked",
            additionalContext: "why",
          },
        },
        [],
      ),
      createBuiltinToolView([]),
    );

    // act
    const output = await handler(
      createToolCallEvent(BUILTIN_PI_NAME, { text: "ping" }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(output, {
      block: true,
      reason: `PreToolUse:${BUILTIN_CLAUDE_NAME} hook error: no`,
    });
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(`PreToolUse:${BUILTIN_CLAUDE_NAME} says: checked`),
    ]);
    assert.deepStrictEqual(sent, [
      toolContextMessage(`PreToolUse:${BUILTIN_CLAUDE_NAME} hook additional context: why`),
    ]);
    host.capture.assertValid();
  });

  test("names the tool in Claude's form in the ask dialog (D-P5-03)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "asker", rawMatcher: BUILTIN_CLAUDE_NAME }]),
    );
    const titles: string[] = [];
    const context = Object.defineProperties(createExtensionContext("/workspace/ask"), {
      mode: { value: "tui" },
      ui: {
        get: () => ({
          confirm: (title: string): Promise<boolean> => {
            titles.push(title);
            return Promise.resolve(false);
          },
        }),
      },
    });
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor(
        { asker: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "sure?" } },
        [],
      ),
      createBuiltinToolView([]),
    );

    // act
    const output = await handler(createToolCallEvent(BUILTIN_PI_NAME, { text: "ping" }), context);

    // assert
    assert.deepStrictEqual(output, { block: true, reason: "sure?" });
    assert.deepStrictEqual(titles, [
      `PreToolUse:${BUILTIN_CLAUDE_NAME} hook asks to allow this call`,
    ]);
  });

  test("asks the view once per tool event however many hooks match", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "first", rawMatcher: "*" },
        { pluginId: "second", rawMatcher: BUILTIN_CLAUDE_NAME },
      ]),
    );
    const identified: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, []),
      createBuiltinToolView(identified),
    );
    const context = createExtensionContext("/workspace/once");

    // act
    await handler(createToolCallEvent(BUILTIN_PI_NAME), context);
    await handler(createToolCallEvent("bash"), context);

    // assert
    assert.deepStrictEqual(identified, [BUILTIN_PI_NAME, "bash"]);
  });

  test("never asks the view when the PreToolUse bucket is empty", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const identified: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, []),
      createBuiltinToolView(identified),
    );

    // act
    const output = await handler(
      createToolCallEvent(BUILTIN_PI_NAME),
      createExtensionContext("/workspace/empty"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(identified, []);
  });
});

function builtinToolResultEvent(isError: boolean, toolName = BUILTIN_PI_NAME): ToolResultEvent {
  return {
    ...createToolResultEvent(isError, toolName),
    input: { text: "ping" },
    content: [{ type: "text", text: "echo:ping" }],
  };
}

describe("built-in MCP tool names in tool results and if fields (MHK-01)", () => {
  test("runs the server-prefix hook for a verified 64-character adapter name", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const server = `plugin_demo_${"x".repeat(37)}_`;
    const piName = `mcp__${server}_deadbeef`;
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [
        { pluginId: "prefixed", rawMatcher: `mcp__${server}_.*` },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView([]),
    );
    const event = {
      ...builtinToolResultEvent(false, piName),
      details: { server, tool: "deadbeef" },
    };

    // act
    const output = await handler(event, createExtensionContext("/workspace/adapter"));

    // assert
    assert.strictEqual(piName.length, 64);
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(received, [{ pluginId: "prefixed", event }]);
  });

  test("recovers a shortened adapter result name from its details for every PostToolUse hook (D-PG1-08)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fullName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [
        { pluginId: "any", rawMatcher: "*" },
        {
          pluginId: "prefixed",
          rawMatcher: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__.*",
        },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createBuiltinToolView([]),
    );
    const event = {
      ...builtinToolResultEvent(false, piName),
      details: {
        server: "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server_",
        tool: "echo",
      },
    };

    // act
    const output = await handler(event, createExtensionContext("/workspace/adapter"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(received, [
      { pluginId: "any", event: { ...event, toolName: fullName } },
      { pluginId: "prefixed", event: { ...event, toolName: fullName } },
    ]);
  });

  for (const { title, details } of [
    { title: "missing details", details: undefined },
    { title: "null details", details: null },
    { title: "non-object details", details: "server" },
    { title: "missing server", details: { tool: "echo" } },
    { title: "missing tool", details: { server: "plugin_demo_stub_" } },
    { title: "non-string server", details: { server: 1, tool: "echo" } },
    { title: "non-string tool", details: { server: "plugin_demo_stub_", tool: 1 } },
    { title: "another server", details: { server: "plugin_other_stub_", tool: "echo" } },
    {
      title: "another tool",
      details: {
        server: "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server_",
        tool: "other",
      },
    },
  ]) {
    test(`keeps Pi's cut name for adapter result ${title} (D-PG1-08)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
      runtime.setRoutingBucket(
        "PostToolUse",
        builtinToolEntries("PostToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
      );
      const received: ReceivedEvent[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createBuiltinToolView([]),
      );
      const event = { ...builtinToolResultEvent(false, piName), details };

      // act
      const output = await handler(event, createExtensionContext("/workspace/adapter"));

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(received, [{ pluginId: "any", event }]);
    });
  }

  for (const { title, matcher, name, tool } of [
    {
      title: "without a full-name literal",
      matcher: "*",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      tool: undefined,
    },
    {
      title: "with a full-name literal",
      matcher: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo",
      tool: undefined,
    },
    {
      title: "with a tool detail but no full-name literal",
      matcher: "*",
      name: "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3",
      tool: "echo",
    },
  ]) {
    test(`names an adapter PostToolUseFailure ${title} (D-PG1-08)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
      runtime.setRoutingBucket(
        "PostToolUseFailure",
        builtinToolEntries("PostToolUseFailure", [{ pluginId: "failure", rawMatcher: matcher }]),
      );
      const received: ReceivedEvent[] = [];
      const reads: string[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createProxyRuleView(true, reads),
      );
      const event = {
        ...builtinToolResultEvent(false, piName),
        details: {
          error: "tool_error",
          server: "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server_",
          ...(tool === undefined ? {} : { tool }),
        },
      };

      // act
      const output = await handler(event, createExtensionContext("/workspace/adapter"));

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(received, [
        { pluginId: "failure", event: { ...event, isError: true, toolName: name } },
      ]);
      assert.deepStrictEqual(reads, ["proxyRuleApplies", `identify ${piName}`]);
    });
  }

  for (const claudeEvent of ["PostToolUse", "PostToolUseFailure"] as const) {
    test(`gives every ${claudeEvent} hook the recovered adapter name (D-PG1-08)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const fullName =
        "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
      const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
      runtime.setRoutingBucket(
        claudeEvent,
        builtinToolEntries(claudeEvent, [
          { pluginId: "literal", rawMatcher: fullName },
          { pluginId: "any", rawMatcher: "*" },
        ]),
      );
      const received: ReceivedEvent[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createBuiltinToolView([]),
      );
      const isError = claudeEvent === "PostToolUseFailure";

      // act
      const output = await handler(
        builtinToolResultEvent(isError, piName),
        createExtensionContext("/workspace/adapter"),
      );

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(received, [
        { pluginId: "literal", event: builtinToolResultEvent(isError, fullName) },
        { pluginId: "any", event: builtinToolResultEvent(isError, fullName) },
      ]);
    });
  }

  for (const claudeEvent of ["PostToolUse", "PostToolUseFailure"] as const) {
    test(`runs the Claude-form ${claudeEvent} literal and server prefix and not the folded-server literal (D-P5-04)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        claudeEvent,
        builtinToolEntries(claudeEvent, [
          { pluginId: "literal", rawMatcher: BUILTIN_CLAUDE_NAME },
          { pluginId: "prefix", rawMatcher: "mcp__plugin_hook-demo_stub-server__.*" },
          { pluginId: "folded", rawMatcher: BUILTIN_PI_NAME },
        ]),
      );
      const received: ReceivedEvent[] = [];
      const identified: string[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createBuiltinToolView(identified),
      );
      const event = builtinToolResultEvent(claudeEvent === "PostToolUseFailure");
      const hookEvent = builtinToolResultEvent(
        claudeEvent === "PostToolUseFailure",
        BUILTIN_CLAUDE_NAME,
      );

      // act
      const output = await handler(event, createExtensionContext("/workspace/result"));

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(received, [
        { pluginId: "literal", event: hookEvent },
        { pluginId: "prefix", event: hookEvent },
      ]);
      assert.deepStrictEqual(
        received.map((run) => [
          run.event.input === event.input,
          run.event.content === event.content,
        ]),
        [
          [true, true],
          [true, true],
        ],
      );
      assert.deepStrictEqual(event, builtinToolResultEvent(claudeEvent === "PostToolUseFailure"));
      assert.deepStrictEqual(identified, [BUILTIN_PI_NAME]);
    });

    test(`names the tool in Claude's form in a ${claudeEvent} notice, block feedback, and context (D-P5-03)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        claudeEvent,
        builtinToolEntries(claudeEvent, [{ pluginId: "guard", rawMatcher: BUILTIN_CLAUDE_NAME }]),
      );
      const host = createNoticeHost("/workspace/result-labels");
      const sent: SentMessage[] = [];
      const pi = Object.assign(host.pi, {
        sendMessage: (message: unknown, options: unknown): void => {
          sent.push({ message, options });
        },
      });
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        pi,
        createEventKeepingExecutor(
          {
            guard: {
              kind: "block",
              reason: "no",
              systemMessage: "checked",
              additionalContext: "why",
            },
          },
          [],
        ),
        createBuiltinToolView([]),
      );
      const label = `${claudeEvent}:${BUILTIN_CLAUDE_NAME}`;

      // act
      const output = await handler(
        builtinToolResultEvent(claudeEvent === "PostToolUseFailure"),
        host.context,
      );

      // assert
      assert.deepStrictEqual(output, {
        content: [
          { type: "text", text: "echo:ping" },
          {
            type: "text",
            text: `${label} hook blocking error from command: "printf guard": no`,
          },
        ],
        isError: claudeEvent === "PostToolUseFailure",
      });
      assert.deepStrictEqual(host.capture.entries, [hookNoticeEntry(`${label} says: checked`)]);
      assert.deepStrictEqual(sent, [toolContextMessage(`${label} hook additional context: why`)]);
      host.capture.assertValid();
    });
  }

  test("never asks the view when the tool result's bucket is empty", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const identified: string[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, []),
      createBuiltinToolView(identified),
    );

    // act
    const output = await handler(
      builtinToolResultEvent(false),
      createExtensionContext("/workspace/result-empty"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(identified, []);
  });

  for (const { toolName, ran } of [
    { toolName: BUILTIN_PI_NAME, ran: ["iffed"] },
    { toolName: "mcp__echo_server__echo_text", ran: ["dashed"] },
    { toolName: "tool_search", ran: [] },
  ]) {
    test(`runs the PreToolUse hooks whose if names ${toolName} as Claude Code does: ${ran.join(", ") || "none"} (D-P5-04)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const compileContext = {
        homedir: "/home/plugin-user",
        cwd: "/workspace/if",
        projectRoot: "/workspace/if",
      };
      runtime.setRoutingBucket("PreToolUse", [
        createRoutingEntry({
          pluginId: "iffed",
          claudeEvent: "PreToolUse",
          rawMatcher: "*",
          declarationIndex: 0,
          ifPredicate: compileIfPredicate(BUILTIN_CLAUDE_NAME, "PreToolUse", compileContext),
        }),
        createRoutingEntry({
          pluginId: "dashed",
          claudeEvent: "PreToolUse",
          rawMatcher: "*",
          declarationIndex: 1,
          ifPredicate: compileIfPredicate(
            "mcp__echo-server__echo-text",
            "PreToolUse",
            compileContext,
          ),
        }),
      ]);
      const received: ReceivedEvent[] = [];
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createBuiltinToolView([]),
      );

      // act
      await handler(
        createToolCallEvent(toolName, { text: "ping" }),
        createExtensionContext("/workspace/if"),
      );

      // assert
      assert.deepStrictEqual(
        received.map(({ pluginId }) => pluginId),
        ran,
      );
    });
  }
});

const MEMORY_PI_NAME = "mcp__plugin_my_demo_srv___get_it";
const MEMORY_PROXY = "mcp__plugin_my_demo_srv_";
const MEMORY_CLAUDE_NAME = "mcp__plugin_my-demo_srv__get_it";
const PROXIED_CLAUDE_NAME = "mcp__plugin_my-demo_srv__get-it";
const MEMORY_IF_CONTEXT = { homedir: "/home/tester", cwd: "/workspace", projectRoot: "/workspace" };

/**
 * The view of a session that registered `key` with pi-mcp-adapter in memory,
 * where Pi lists the tool `toolName` in the namespace `namespace`.
 */
function createMemoryToolView(key: string, toolName: string, namespace: string): HookToolView {
  return createHookToolView(
    {
      getAllTools: () => [{ ...toolInfo(toolName), namespace: { name: namespace } }],
      getCommands: () => [adapterCommand()],
    },
    { memoryServers: new Set([key]) },
  );
}

/** One hook for each way to name the tool `get-it`, and two for other names. */
function memoryToolEntries(claudeEvent: BucketAEvent): RoutingEntry[] {
  return [
    ...builtinToolEntries(claudeEvent, [
      { pluginId: "literal", rawMatcher: "mcp__plugin_my-demo_srv__get-it" },
      { pluginId: "prefix", rawMatcher: "mcp__plugin_my-demo_srv__.*" },
      { pluginId: "folded", rawMatcher: "mcp__plugin_my_demo_srv__get_it" },
      { pluginId: "other-tool", rawMatcher: "mcp__plugin_my-demo_srv__put-it" },
    ]),
    ...[
      { pluginId: "if-literal", rule: "mcp__plugin_my-demo_srv__get-it" },
      { pluginId: "if-prefix", rule: "mcp__plugin_my-demo_srv__*" },
      { pluginId: "if-folded", rule: "mcp__plugin_my_demo_srv__*" },
    ].map(({ pluginId, rule }, index) =>
      createRoutingEntry({
        pluginId,
        claudeEvent,
        rawMatcher: "*",
        declarationIndex: 4 + index,
        ifPredicate: compileIfPredicate(rule, claudeEvent, MEMORY_IF_CONTEXT),
      }),
    ),
  ];
}

describe("tools of an MCP server registered in memory (D-PO5-04)", () => {
  test("a PreToolUse hook matches a tool or server but its if condition requires the full tool name", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", memoryToolEntries("PreToolUse"));
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createMemoryToolView("plugin_my-demo_srv_", MEMORY_PI_NAME, "mcp__plugin_my_demo_srv_"),
    );

    // act
    await handler(
      createToolCallEvent(MEMORY_PI_NAME, { text: "ping" }),
      createExtensionContext("/workspace/memory"),
    );

    // assert
    const hookEvent = createToolCallEvent(MEMORY_CLAUDE_NAME, { text: "ping" });
    assert.deepStrictEqual(received, [
      { pluginId: "literal", event: hookEvent },
      { pluginId: "prefix", event: hookEvent },
      { pluginId: "if-literal", event: hookEvent },
    ]);
  });

  for (const { claudeEvent, isError } of [
    { claudeEvent: "PostToolUse", isError: false },
    { claudeEvent: "PostToolUseFailure", isError: true },
  ] as const) {
    test(`a ${claudeEvent} hook matches a tool or server but its if condition requires the full tool name`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(claudeEvent, memoryToolEntries(claudeEvent));
      const received: ReceivedEvent[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createMemoryToolView("plugin_my-demo_srv_", MEMORY_PI_NAME, "mcp__plugin_my_demo_srv_"),
      );

      // act
      await handler(
        builtinToolResultEvent(isError, MEMORY_PI_NAME),
        createExtensionContext("/workspace/memory"),
      );

      // assert
      const hookEvent = builtinToolResultEvent(isError, MEMORY_CLAUDE_NAME);
      assert.deepStrictEqual(received, [
        { pluginId: "literal", event: hookEvent },
        { pluginId: "prefix", event: hookEvent },
        { pluginId: "if-literal", event: hookEvent },
      ]);
    });
  }

  test("a hook that names a tool whose name is cut runs and sees the cut end that Pi gives", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const tool = "long_tool_name_".repeat(5);
    const cutName = "mcp__plugin_demo_srv___long_tool_name_long_tool_name_lo_8e33430d";
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "literal", rawMatcher: `mcp__plugin_demo_srv__${tool}` },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createMemoryToolView("plugin_demo_srv_", cutName, "mcp__plugin_demo_srv_"),
    );

    // act
    await handler(
      createToolCallEvent(cutName, { text: "ping" }),
      createExtensionContext("/workspace/memory"),
    );

    // assert
    assert.deepStrictEqual(received, [
      {
        pluginId: "literal",
        event: createToolCallEvent(
          "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lo_8e33430d",
          { text: "ping" },
        ),
      },
    ]);
  });

  test("a search through the server's own proxy starts the hooks under the proxy's name", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createMemoryToolView("plugin_my-demo_srv_", MEMORY_PROXY, MEMORY_PROXY),
    );

    // act
    await handler(
      createToolCallEvent(MEMORY_PROXY, { search: "get" }),
      createExtensionContext("/workspace/memory-proxy"),
    );

    // assert
    assert.deepStrictEqual(received, [
      { pluginId: "any", event: createToolCallEvent(MEMORY_PROXY, { search: "get" }) },
    ]);
  });
});

/** The result of a call that asks the server's own proxy for the tool `get-it`. */
function proxiedToolResult(isError: boolean, details?: unknown): ToolResultEvent {
  return {
    ...builtinToolResultEvent(isError, MEMORY_PROXY),
    input: { tool: "get-it", args: { text: "ping" } },
    details,
  };
}

describe("patterns with a - on a direct call of a tool whose name Pi folds (D-PO5-04, D-P5-05)", () => {
  for (const { server, piName, toolView } of [
    {
      server: "plugin_my-demo_srv",
      piName: "mcp__plugin_my_demo_srv___delete_repo",
      toolView: createMemoryToolView(
        "plugin_my-demo_srv_",
        "mcp__plugin_my_demo_srv___delete_repo",
        "mcp__plugin_my_demo_srv_",
      ),
    },
    {
      server: "issue-tracker",
      piName: "mcp__issue_tracker__delete_repo",
      toolView: {
        ...createBuiltinToolView([]),
        identify: (name: string) => ({ piName: name, builtinServer: "issue-tracker" }),
      },
    },
  ]) {
    for (const { rawMatcher, denied } of [
      { rawMatcher: `mcp__${server}__(delete-repo|drop-repo)`, denied: true },
      { rawMatcher: "mcp__.*__delete-.*", denied: true },
      { rawMatcher: `^mcp__${server}__delete-repo$`, denied: true },
      { rawMatcher: `^mcp__${server}__delete_repo$`, denied: true },
      { rawMatcher: `mcp__${server}__(drop-repo|list-repo)`, denied: false },
    ]) {
      test(`a denying hook for ${rawMatcher} ${denied ? "stops" : "lets pass"} the tool delete-repo of ${server}`, async () => {
        // arrange
        const runtime = createHooksRuntime();
        runtime.advanceGeneration();
        runtime.setRoutingBucket(
          "PreToolUse",
          builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher }]),
        );
        const handler = compositeHandlerFor(
          runtime,
          "PreToolUse",
          runtime.currentGeneration(),
          undefined,
          createEventKeepingExecutor({ guard: { kind: "block", reason: "no" } }, []),
          toolView,
        );

        // act
        const answer = await handler(
          createToolCallEvent(piName, {}),
          createExtensionContext("/workspace/memory"),
        );

        // assert
        assert.strictEqual(answer?.block === true, denied);
      });
    }
  }
});

describe("calls that ask a memory server's own proxy for a tool (D-PO5-04)", () => {
  test("the PreToolUse hooks that name the tool in any form run once and see its Claude name and its arguments", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", [
      ...memoryToolEntries("PreToolUse"),
      ...builtinToolEntries("PreToolUse", [
        { pluginId: "dashed-pattern", rawMatcher: "mcp__plugin_my-demo_srv__get-i.*" },
      ]),
    ]);
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createMemoryToolView("plugin_my-demo_srv_", MEMORY_PI_NAME, "mcp__plugin_my_demo_srv_"),
    );
    const ctx = createExtensionContext("/workspace/memory-proxy");

    // act
    await handler(
      createToolCallEvent(MEMORY_PROXY, { tool: "get-it", args: { text: "ping" } }),
      ctx,
    );
    await handler(
      {
        ...createToolCallEvent(MEMORY_PI_NAME, { text: "ping" }),
        toolCallId: "dispatch-call/1",
        parentToolCallId: "dispatch-call",
      },
      ctx,
    );

    // assert
    const hookEvent = createToolCallEvent(PROXIED_CLAUDE_NAME, { text: "ping" });
    assert.deepStrictEqual(received, [
      { pluginId: "literal", event: hookEvent },
      { pluginId: "prefix", event: hookEvent },
      { pluginId: "if-literal", event: hookEvent },
      { pluginId: "dashed-pattern", event: hookEvent },
    ]);
  });

  test("a PreToolUse hook that denies the tool blocks the proxy's call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "guard", rawMatcher: "mcp__plugin_my-demo_srv__get-it" },
      ]),
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({ guard: { kind: "block", reason: "no reads" } }, []),
      createMemoryToolView("plugin_my-demo_srv_", MEMORY_PROXY, MEMORY_PROXY),
    );

    // act
    const answer = await handler(
      createToolCallEvent(MEMORY_PROXY, { tool: "mcp__plugin_my-demo_srv__get_it" }),
      createExtensionContext("/workspace/memory-proxy"),
    );

    // assert
    assert.deepStrictEqual(answer, {
      block: true,
      reason: "PreToolUse:mcp__plugin_my-demo_srv__get_it hook error: no reads",
    });
  });

  for (const { title, isError, details, ran } of [
    { title: "a result of the tool", isError: false, details: { mode: "call" }, ran: "success" },
    { title: "a thrown failure", isError: true, details: undefined, ran: "failure" },
    {
      title: "a failed call that the adapter reports by its code",
      isError: false,
      details: { error: "tool_error" },
      ran: "failure",
    },
    {
      title: "a call whose server asked for an input",
      isError: false,
      details: { error: "url_elicitation_required" },
      ran: "success",
    },
    {
      title: "a call that names an unknown tool",
      isError: false,
      details: { error: "tool_not_found" },
      ran: undefined,
    },
    {
      title: "a call whose nested call was refused",
      isError: true,
      details: { error: "nested_call_failed" },
      ran: undefined,
    },
  ]) {
    test(`${title} through the proxy runs ${ran === undefined ? "no hook" : `the ${ran} hook`}, under the tool's Claude name`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const rawMatcher = "mcp__plugin_my-demo_srv__get-it";
      runtime.setRoutingBucket(
        "PostToolUse",
        builtinToolEntries("PostToolUse", [{ pluginId: "success", rawMatcher }]),
      );
      runtime.setRoutingBucket(
        "PostToolUseFailure",
        builtinToolEntries("PostToolUseFailure", [{ pluginId: "failure", rawMatcher }]),
      );
      const received: ReceivedEvent[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createMemoryToolView("plugin_my-demo_srv_", MEMORY_PROXY, MEMORY_PROXY),
      );

      // act
      await handler(
        proxiedToolResult(isError, details),
        createExtensionContext("/workspace/memory-proxy"),
      );

      // assert
      const hookEvent = {
        ...builtinToolResultEvent(ran === "failure", PROXIED_CLAUDE_NAME),
        details,
      };
      assert.deepStrictEqual(
        received,
        ran === undefined ? [] : [{ pluginId: ran, event: hookEvent }],
      );
    });
  }
});

/**
 * The view of a session that registered each of `keys` in memory while Pi lists
 * none of their tools, as with pi-mcp-adapter's frozen tools.
 */
function createFrozenToolView(...keys: string[]): HookToolView {
  return createHookToolView(
    { getAllTools: () => [adapterProxyTool()], getCommands: () => [adapterCommand()] },
    { memoryServers: new Set(keys) },
  );
}

describe("calls that ask the mcp proxy for a tool of a memory server (D-PO5-04)", () => {
  test("the PreToolUse hooks that name the tool see it, and a change of its JSON arguments reaches the call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PreToolUse", memoryToolEntries("PreToolUse"));
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor(
        { literal: { kind: "mutate", updatedInput: { text: "from-hook" } } },
        received,
      ),
      createFrozenToolView("plugin_my-demo_srv_"),
    );
    const call = createToolCallEvent("mcp", {
      tool: "get-it",
      server: "plugin_my-demo_srv_",
      args: '{"text":"ping"}',
    });

    // act
    await handler(call, createExtensionContext("/workspace/gateway"));

    // assert
    assert.deepStrictEqual(
      received.map(({ pluginId, event }) => [pluginId, (event as ToolCallEvent).toolName]),
      ["literal", "prefix", "if-literal"].map((id) => [id, PROXIED_CLAUDE_NAME]),
    );
    assert.deepStrictEqual(call.input, {
      tool: "get-it",
      server: "plugin_my-demo_srv_",
      args: { text: "from-hook" },
    });
  });

  for (const { title, tool, rawMatcher, rule, updatedInput, answer, args } of [
    {
      title: "that names one tool blocks a call that can reach another server",
      tool: "get-it",
      rawMatcher: "mcp__plugin_my-demo_srv__get-it",
      rule: undefined,
      updatedInput: { text: "from-hook" },
      answer: {
        block: true,
        reason: `PreToolUse:${PROXIED_CLAUDE_NAME} hook error: it changes the input of a tool of one server, and this call names no server. Call the tool again with \`server\`.`,
      },
      args: { text: "ping" },
    },
    {
      title: "that names one tool in its if field blocks a call that can reach another server",
      tool: "get-it",
      rawMatcher: "*",
      rule: "mcp__plugin_my-demo_srv__get-it",
      updatedInput: { text: "from-hook" },
      answer: {
        block: true,
        reason: `PreToolUse:${PROXIED_CLAUDE_NAME} hook error: it changes the input of a tool of one server, and this call names no server. Call the tool again with \`server\`.`,
      },
      args: { text: "ping" },
    },
    {
      title: "that runs for every tool changes the input of a call that can reach another server",
      tool: "get-it",
      rawMatcher: "*",
      rule: undefined,
      updatedInput: { text: "from-hook" },
      answer: undefined,
      args: { text: "from-hook" },
    },
    {
      title: "that gives the input back lets a call pass that can reach another server",
      tool: "get-it",
      rawMatcher: "mcp__plugin_my-demo_srv__get-it",
      rule: undefined,
      updatedInput: { text: "ping" },
      answer: undefined,
      args: { text: "ping" },
    },
    {
      title: "whose pattern can name a tool behind a cut name blocks the call",
      tool: "mcp__plugin_my-demo_srv__long_tool_name_long_tool_name__477cddb8",
      rawMatcher: "mcp__.*_name_$",
      rule: undefined,
      updatedInput: { text: "from-hook" },
      answer: {
        block: true,
        reason:
          "PreToolUse:mcp__plugin_my-demo_srv__long_tool_name_long_tool_name__477cddb8 hook error: it changes the input of a tool that this call names only by a shortened name. Call the tool by its own name.",
      },
      args: { text: "ping" },
    },
    {
      title: "whose pattern names the server changes the input of a call with a cut name",
      tool: "mcp__plugin_my-demo_srv__long_tool_name_long_tool_name__477cddb8",
      rawMatcher: "mcp__plugin_my-demo_srv__.*",
      rule: undefined,
      updatedInput: { text: "from-hook" },
      answer: undefined,
      args: { text: "from-hook" },
    },
  ]) {
    test(`a hook with a changed input ${title}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PreToolUse", [
        createRoutingEntry({
          pluginId: "change",
          claudeEvent: "PreToolUse",
          rawMatcher,
          declarationIndex: 0,
          ...(rule !== undefined && {
            ifPredicate: compileIfPredicate(rule, "PreToolUse", MEMORY_IF_CONTEXT),
          }),
        }),
      ]);
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({ change: { kind: "mutate", updatedInput } }, []),
        createFrozenToolView("plugin_my-demo_srv_"),
      );
      const call = createToolCallEvent("mcp", { tool, args: { text: "ping" } });

      // act
      const handled = await handler(call, createExtensionContext("/workspace/gateway"));

      // assert
      assert.deepStrictEqual(handled, answer);
      assert.deepStrictEqual(call.input, { tool, args });
    });
  }

  for (const { title, matchers, ran } of [
    {
      title: "that a hook names is the whole name for every hook, and only its hooks run",
      matchers: [
        "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace",
        "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__list_pods",
        "mcp__.*__delete_.*",
        "mcp__.*__list_.*",
      ],
      ran: ["0", "2"].map((id) => [
        id,
        "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace",
      ]),
    },
    {
      title: "that no hook names runs each pattern that can name it, and no hook of another tool",
      matchers: [
        "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__list_pods",
        "mcp__.*__delete_.*",
        "mcp__github__.*",
        "*",
      ],
      ran: ["1", "3"].map((id) => [
        id,
        "mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__b5359fe7",
      ]),
    },
  ]) {
    test(`a tool behind a name that is cut inside the server's part ${title}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        "PreToolUse",
        builtinToolEntries(
          "PreToolUse",
          matchers.map((rawMatcher, index) => ({ pluginId: String(index), rawMatcher })),
        ),
      );
      const received: ReceivedEvent[] = [];
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createFrozenToolView("plugin_kubernetes-operations_kubernetes-cluster-admin_"),
      );

      // act
      await handler(
        createToolCallEvent("mcp", {
          tool: "mcp__plugin_kubernetes-operations_kubernetes-cluster-ad_b5359fe7",
        }),
        createExtensionContext("/workspace/gateway"),
      );

      // assert
      assert.deepStrictEqual(
        received.map(({ pluginId, event }) => [pluginId, (event as ToolCallEvent).toolName]),
        ran,
      );
    });
  }

  test("a call that names no server is judged for each server that it can reach, up to the first denial", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [
        { pluginId: "any", rawMatcher: "*" },
        { pluginId: "guard", rawMatcher: "mcp__plugin_my-demo_second__get-it" },
      ]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({ guard: { kind: "block", reason: "no reads" } }, received),
      createFrozenToolView("plugin_my-demo_srv_", "plugin_my-demo_second_", "plugin_my-demo_last_"),
    );

    // act
    const answer = await handler(
      createToolCallEvent("mcp", { tool: "get_it" }),
      createExtensionContext("/workspace/gateway"),
    );

    // assert
    assert.deepStrictEqual(answer, {
      block: true,
      reason: "PreToolUse:mcp__plugin_my-demo_second__get_it hook error: no reads",
    });
    assert.deepStrictEqual(
      received.map(({ pluginId, event }) => [pluginId, (event as ToolCallEvent).toolName]),
      [
        ["any", MEMORY_CLAUDE_NAME],
        ["any", "mcp__plugin_my-demo_second__get_it"],
        ["guard", "mcp__plugin_my-demo_second__get_it"],
      ],
    );
  });

  test("the result of the nested call runs the PostToolUse hooks once, under the id of the proxy's call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const rawMatcher = "mcp__plugin_my-demo_srv__get-it";
    runtime.setRoutingBucket("PreToolUse", []);
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [{ pluginId: "after", rawMatcher }]),
    );
    const received: ReceivedEvent[] = [];
    const executor = createEventKeepingExecutor(
      {
        after: {
          kind: "mutate",
          updatedMCPToolOutput: [{ type: "text", text: "changed" }],
        },
      },
      received,
    );
    const hookToolView = createMemoryToolView("plugin_my-demo_srv_", MEMORY_PI_NAME, MEMORY_PROXY);
    const generation = runtime.currentGeneration();
    const before = compositeHandlerFor(
      runtime,
      "PreToolUse",
      generation,
      undefined,
      executor,
      hookToolView,
    );
    const after = toolResultCompositeHandler(
      runtime,
      generation,
      undefined,
      executor,
      hookToolView,
    );
    const ctx = createExtensionContext("/workspace/gateway");
    const nested = { toolCallId: "dispatch-call/1", parentToolCallId: "dispatch-call" };
    const input = { tool: "get-it", args: { text: "ping" } };
    await before(createToolCallEvent("mcp", input), ctx);
    await before({ ...createToolCallEvent(MEMORY_PI_NAME, { text: "ping" }), ...nested }, ctx);

    // act
    const nestedAnswer = await after(
      { ...builtinToolResultEvent(false, MEMORY_PI_NAME), ...nested },
      ctx,
    );
    const answer = await after({ ...builtinToolResultEvent(false, "mcp"), input }, ctx);

    // assert
    assert.deepStrictEqual(
      received.map(({ pluginId, event }) => {
        const { toolCallId, toolName } = event as ToolResultEvent;
        return { pluginId, toolCallId, toolName };
      }),
      [
        {
          pluginId: "after",
          toolCallId: "dispatch-call",
          toolName: PROXIED_CLAUDE_NAME,
        },
      ],
    );
    assert.deepStrictEqual(
      [nestedAnswer, answer],
      [{ content: [{ type: "text", text: "changed" }], details: null }, undefined],
    );
  });

  test("a call of a server from the adapter's file runs no hook on the proxy's call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createFrozenToolView("plugin_my-demo_srv_"),
    );

    // act
    await handler(
      createToolCallEvent("mcp", { tool: "get-it", server: "github" }),
      createExtensionContext("/workspace/gateway"),
    );

    // assert
    assert.deepStrictEqual(received, []);
  });
});

/** Gives a hook's result from the event that the hook sees. */
type HookScript = (event: ToolCallEvent) => HookExecResult;

/**
 * The PreToolUse handler of a session with the servers `a` and `b` in memory, whose
 * only hook runs for every tool and gives what `script` says.
 */
function createEveryToolHandler(
  script: HookScript,
  options: { readonly pi?: ExtensionAPI; readonly entry?: Partial<RoutingEntry> } = {},
): {
  readonly runtime: HooksRuntime;
  readonly handle: ReturnType<typeof compositeHandlerFor<"PreToolUse">>;
  readonly seen: [string, unknown][];
} {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const seen: [string, unknown][] = [];
  runtime.setRoutingBucket(
    "PreToolUse",
    builtinToolEntries("PreToolUse", [{ pluginId: "every", rawMatcher: "*" }]).map((entry) => ({
      ...entry,
      ...options.entry,
    })),
  );
  const handle = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    options.pi,
    (_entry, event) => {
      const call = event as ToolCallEvent;
      seen.push([call.toolName, structuredClone(call.input)]);
      return Promise.resolve(script(call));
    },
    createFrozenToolView("plugin_demo_a_", "plugin_demo_b_"),
  );
  return { runtime, handle, seen };
}

/** The call of a tool of a server with an entry that the adapter makes for the call of `mcp`. */
function nestedFileCall(input: Record<string, unknown>): ToolCallEvent {
  return {
    ...createToolCallEvent("mcp__plugin_demo_github__echo", input),
    toolCallId: "dispatch-call/1",
    parentToolCallId: "dispatch-call",
  };
}

/** A terminal whose user allows each call that a hook asks about, with the dialogs' titles. */
function createAllowingTerminal(titles: string[]): ExtensionContext {
  return Object.defineProperties(createExtensionContext("/workspace/runs"), {
    mode: { value: "tui" },
    ui: {
      get: () => ({
        confirm: (title: string): Promise<boolean> => {
          titles.push(title);
          return Promise.resolve(true);
        },
      }),
    },
  });
}

/** Puts `[t] ` before the text of a call, as a hook that is not idempotent. */
function prefixText(event: ToolCallEvent): HookExecResult {
  const input = event.input as { readonly text: string };
  return { kind: "mutate", updatedInput: { ...input, text: `[t] ${input.text}` } };
}

describe("a hook that runs more than once for one call through the mcp proxy (D-PO5-04)", () => {
  test("changes the input once, from the arguments of the call, for each server that the call can reach", async () => {
    // arrange
    const { handle, seen } = createEveryToolHandler(prefixText);
    const call = createToolCallEvent("mcp", { tool: "echo", args: '{"text":"one"}' });

    // act
    const answer = await handle(call, createExtensionContext("/workspace/runs"));

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(seen, [
      ["mcp__plugin_demo_a__echo", { text: "one" }],
      ["mcp__plugin_demo_b__echo", { text: "one" }],
    ]);
    assert.deepStrictEqual(call.input, { tool: "echo", args: { text: "[t] one" } });
  });

  for (const { title, nestedInput, seenInput, changed } of [
    {
      title: "sees the arguments of the call and changes them once on the nested call",
      nestedInput: { text: "[t] one" },
      seenInput: { text: "one" },
      changed: { text: "[t] one" },
    },
    {
      title: "changes nothing on a nested call whose input another program changed too",
      nestedInput: { text: "[t] one", page: 2 },
      seenInput: { text: "[t] one", page: 2 },
      changed: { text: "[t] one", page: 2 },
    },
  ]) {
    test(`${title} of a server with an entry`, async () => {
      // arrange
      const { handle, seen } = createEveryToolHandler(prefixText);
      const ctx = createExtensionContext("/workspace/runs");
      await handle(createToolCallEvent("mcp", { tool: "echo", args: { text: "one" } }), ctx);
      const nested = nestedFileCall(nestedInput);

      // act
      const answer = await handle(nested, ctx);

      // assert
      assert.strictEqual(answer, undefined);
      assert.deepStrictEqual(seen.at(-1), ["mcp__plugin_demo_github__echo", seenInput]);
      assert.deepStrictEqual(nested.input, changed);
    });
  }

  for (const { title, reasonOf, asked } of [
    {
      title: "asks the user once with one reason",
      reasonOf: () => "sure?",
      asked: ["mcp__plugin_demo_a__echo"],
    },
    {
      title: "asks the user again with another reason",
      reasonOf: (toolName: string) => toolName,
      asked: [
        "mcp__plugin_demo_a__echo",
        "mcp__plugin_demo_b__echo",
        "mcp__plugin_demo_github__echo",
      ],
    },
  ]) {
    test(title, async () => {
      // arrange
      const { handle } = createEveryToolHandler(({ toolName }) => ({
        kind: "mutate",
        permissionDecision: "ask",
        permissionDecisionReason: reasonOf(toolName),
      }));
      const titles: string[] = [];
      const ctx = createAllowingTerminal(titles);

      // act
      await handle(createToolCallEvent("mcp", { tool: "echo" }), ctx);
      const answer = await handle(nestedFileCall({}), ctx);

      // assert
      assert.strictEqual(answer, undefined);
      assert.deepStrictEqual(
        titles,
        asked.map((toolName) => `PreToolUse:${toolName} hook asks to allow this call`),
      );
    });
  }

  for (const { title, nestedCalls, asked } of [
    {
      title: "asks the user again for the call of another tool under the call",
      nestedCalls: [{ toolName: "codemode", input: { code: "run()" } }],
      asked: ["mcp__plugin_demo_a__echo", "codemode"],
    },
    {
      title: "asks the user again for a second nested call",
      nestedCalls: [
        { toolName: "mcp__plugin_demo_github__echo", input: { text: "one" } },
        { toolName: "mcp__plugin_demo_github__echo", input: { text: "one" } },
      ],
      asked: ["mcp__plugin_demo_a__echo", "mcp__plugin_demo_github__echo"],
    },
    {
      title: "does not ask again for the nested call with other arguments and the name of the tool",
      nestedCalls: [{ toolName: "mcp__plugin_demo_github__echo", input: { text: "two" } }],
      asked: ["mcp__plugin_demo_a__echo"],
    },
    {
      title: "does not ask again for the nested call with the arguments and a cut name",
      nestedCalls: [{ toolName: "mcp__plugin_demo_github__e_0a1b2c3d", input: { text: "one" } }],
      asked: ["mcp__plugin_demo_a__echo"],
    },
  ]) {
    test(title, async () => {
      // arrange
      const { handle } = createEveryToolHandler(() => ({
        kind: "mutate",
        permissionDecision: "ask",
        permissionDecisionReason: "sure?",
      }));
      const titles: string[] = [];
      const ctx = createAllowingTerminal(titles);
      const call = createToolCallEvent("mcp", { tool: "echo", args: { text: "one" } });
      await handle(call, ctx);

      // act
      for (const [index, nested] of nestedCalls.entries()) {
        await handle(
          { ...nestedFileCall(nested.input), ...nested, toolCallId: `nested-${String(index)}` },
          ctx,
        );
      }

      // assert
      assert.deepStrictEqual(
        titles,
        asked.map((toolName) => `PreToolUse:${toolName} hook asks to allow this call`),
      );
    });
  }

  test("changes the input of the call of another tool under the call", async () => {
    // arrange
    const { handle } = createEveryToolHandler(prefixText);
    const ctx = createExtensionContext("/workspace/runs");
    await handle(createToolCallEvent("mcp", { tool: "echo", args: { text: "one" } }), ctx);
    const nested = {
      ...nestedFileCall({ text: "two" }),
      toolName: "mcp__plugin_demo_github__send",
    };

    // act
    await handle(nested, ctx);

    // assert
    assert.deepStrictEqual(nested.input, { text: "[t] two" });
  });

  test("gives the model its context once", async () => {
    // arrange
    const sent: SentMessage[] = [];
    const { handle } = createEveryToolHandler(
      () => ({ kind: "noop", additionalContext: "be brief" }),
      { pi: createMessagePi(sent) },
    );
    const ctx = createExtensionContext("/workspace/runs");

    // act
    await handle(createToolCallEvent("mcp", { tool: "echo" }), ctx);
    await handle(nestedFileCall({}), ctx);

    // assert
    assert.deepStrictEqual(sent, [
      toolContextMessage("PreToolUse:mcp__plugin_demo_a__echo hook additional context: be brief"),
    ]);
  });

  test("still denies the nested call of a server with an entry after the runs before it", async () => {
    // arrange
    const { handle } = createEveryToolHandler(({ toolName }) =>
      toolName === "mcp__plugin_demo_github__echo"
        ? { kind: "block", reason: "no" }
        : { kind: "noop" },
    );
    const ctx = createExtensionContext("/workspace/runs");
    const answerBefore = await handle(createToolCallEvent("mcp", { tool: "echo" }), ctx);

    // act
    const answer = await handle(nestedFileCall({}), ctx);

    // assert
    assert.strictEqual(answerBefore, undefined);
    assert.deepStrictEqual(answer, {
      block: true,
      reason: "PreToolUse:mcp__plugin_demo_github__echo hook error: no",
    });
  });

  test("a skill's once hook is used up by the call and still denies its nested call", async () => {
    // arrange
    const origin = { kind: "skill", skill: "review", start: 1, group: 0, handler: 0 } as const;
    const { runtime, handle, seen } = createEveryToolHandler(
      ({ toolName }) =>
        toolName === "mcp__plugin_demo_github__echo"
          ? { kind: "block", reason: "no" }
          : { kind: "noop", succeeded: true },
      {
        entry: { origin, handlerDecl: { type: "command", command: "guard", once: true } },
      },
    );
    runtime.skillHookShares.set("review", {
      counts: { hooks: 1, matcherCharacters: 1 },
      scope: "user",
      marketplace: "dispatch-catalog",
      pluginId: "every",
      resolvedSource: asAbsolutePluginRoot("/plugins/every"),
      config: {},
      ifPredicates: new Map(),
      options: resolveOptions(undefined),
      skill: "review",
      start: 1,
      spent: new Set(),
    });
    const ctx = createExtensionContext("/workspace/runs");
    await handle(createToolCallEvent("mcp", { tool: "echo" }), ctx);

    // act
    const answer = await handle(nestedFileCall({}), ctx);
    await handle({ ...createToolCallEvent("mcp", { tool: "echo" }), toolCallId: "next" }, ctx);

    // assert
    assert.deepStrictEqual(answer, {
      block: true,
      reason: "PreToolUse:mcp__plugin_demo_github__echo hook error: no",
    });
    assert.deepStrictEqual(
      seen.map(([toolName]) => toolName),
      ["mcp__plugin_demo_a__echo", "mcp__plugin_demo_b__echo", "mcp__plugin_demo_github__echo"],
    );
  });
});

// A successful-looking result of `ADAPTER_TOOL` with `details`, as
// pi-mcp-adapter returns a failed MCP call before its own handler flags it.
function adapterToolResult(details: unknown): ToolResultEvent {
  return { ...createToolResultEvent(false, ADAPTER_TOOL), details };
}

// Runs `adapterToolResult(details)` with a PostToolUse hook `success-observer`
// and a PostToolUseFailure hook `failure-observer` on `ADAPTER_TOOL`, through a
// view whose proxy rule gives `applies` and records its reads in `reads`.
async function runAdapterToolResult(
  details: unknown,
  applies: boolean,
  reads: string[],
  failureResult: HookExecResult = { kind: "noop" },
  signal: AbortSignal = new AbortController().signal,
): Promise<{
  readonly output: Awaited<ReturnType<ReturnType<typeof toolResultCompositeHandler>>>;
  readonly calls: RecordedCall[];
}> {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const context = createExtensionContext("/workspace/tool-result-adapter");
  context.signal = signal;
  runtime.setRoutingBucket("PostToolUse", [
    createRoutingEntry({
      pluginId: "success-observer",
      claudeEvent: "PostToolUse",
      rawMatcher: ADAPTER_TOOL,
      declarationIndex: 0,
    }),
  ]);
  runtime.setRoutingBucket("PostToolUseFailure", [
    createRoutingEntry({
      pluginId: "failure-observer",
      claudeEvent: "PostToolUseFailure",
      rawMatcher: ADAPTER_TOOL,
      declarationIndex: 0,
    }),
  ]);
  const calls: RecordedCall[] = [];
  const executor = createRecordingExecutor(
    { "success-observer": { kind: "noop" }, "failure-observer": failureResult },
    calls,
  );
  const handler = toolResultCompositeHandler(
    runtime,
    runtime.currentGeneration(),
    undefined,
    executor,
    createProxyRuleView(applies, reads),
  );
  const output = await handler(adapterToolResult(details), context);
  return { output, calls };
}

// A clock that reads `value` and counts its reads.
function countingClock(value: number): {
  readonly now: () => number;
  readonly reads: () => number;
} {
  let reads = 0;
  return {
    now: () => {
      reads += 1;
      return value;
    },
    reads: () => reads,
  };
}

describe("duration marks (D-PG6-06)", () => {
  for (const { name, result, entries } of [
    { name: "an empty PreToolUse bucket", result: { kind: "noop" } as const, entries: [] },
    {
      name: "a blocked call",
      result: { kind: "block", reason: "denied" } as const,
      entries: ["guard"],
    },
    { name: "a call whose executor rejects", result: "reject" as const, entries: ["guard"] },
    { name: "a call with hooks", result: { kind: "noop" } as const, entries: ["guard"] },
  ]) {
    test(`marks the call when its PreToolUse handler ends, after ${name}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("PreToolUse", preToolUseEntries(entries));
      const clock = countingClock(100);
      const readsWhenHooksRan: number[] = [];
      const executor: HookExecutor = () => {
        readsWhenHooksRan.push(clock.reads());
        return result === "reject"
          ? Promise.reject(new Error("injected executor refused"))
          : Promise.resolve(result);
      };

      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        undefined,
        executor,
        createHookToolView(undefined),
        clock.now,
      );

      // act
      await handler(createToolCallEvent(), createExtensionContext("/workspace/marks")).catch(
        (error: unknown) => error,
      );

      // assert
      assert.deepStrictEqual(
        readsWhenHooksRan,
        entries.map(() => 0),
      );
      assert.strictEqual(clock.reads(), 1);
      assert.strictEqual(runtime.takeToolDuration("dispatch-call", 175), 75);
    });
  }

  test("marks a call another tool issued with its parent's id", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.recordToolCallPrepared("a", undefined, 100);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({}, []),
      createHookToolView(undefined),
      () => 200,
    );

    // act
    await handler(
      { ...createToolCallEvent(), toolCallId: "a/1", parentToolCallId: "a" },
      createExtensionContext("/workspace/marks"),
    );

    // assert
    assert.deepStrictEqual(
      [runtime.takeToolDuration("a/1", 230), runtime.takeToolDuration("a", 400)],
      [30, 300],
    );
  });

  test("keeps no mark for a PreToolUse handler of a stale generation", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const stale = runtime.currentGeneration();
    runtime.advanceGeneration();
    const clock = countingClock(100);
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      stale,
      undefined,
      createRecordingExecutor({}, []),
      createHookToolView(undefined),
      clock.now,
    );

    // act
    const output = await handler(createToolCallEvent(), createExtensionContext("/workspace/marks"));

    // assert
    assert.strictEqual(output, undefined);
    assert.strictEqual(clock.reads(), 0);
    assert.strictEqual(runtime.takeToolDuration("dispatch-call", 175), undefined);
  });

  test("gives every result hook the time since the call's mark", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["first", "second"]));
    runtime.recordToolCallPrepared("dispatch-call", undefined, 100);
    const calls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      { first: { kind: "noop" }, second: { kind: "noop" } },
      calls,
    );
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
      createHookToolView(undefined),
      () => 175,
    );

    // act
    await handler(createToolResultEvent(false), createExtensionContext("/workspace/marks"));

    // assert
    assert.deepStrictEqual(
      calls.map(({ event }) => event),
      [
        { ...createToolResultEvent(false), hookDurationMs: 75 },
        { ...createToolResultEvent(false), hookDurationMs: 75 },
      ],
    );
    assert.strictEqual(runtime.takeToolDuration("dispatch-call", 300), undefined);
  });

  test("gives each pair of a multi-pair edit the call's duration", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", [
      createRoutingEntry({
        pluginId: "edits",
        claudeEvent: "PostToolUse",
        rawMatcher: "Edit",
        declarationIndex: 0,
      }),
    ]);
    runtime.recordToolCallPrepared("dispatch-call", undefined, 100);
    const received: unknown[] = [];
    const executor: HookExecutor = (_entry, event) => {
      received.push(event);
      return Promise.resolve({ kind: "noop" });
    };

    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
      createHookToolView(undefined),
      () => 175,
    );

    // act
    await handler(
      { ...createToolResultEvent(false, "edit"), input: EDIT_INPUT },
      createExtensionContext("/workspace/marks"),
    );

    // assert
    assert.deepStrictEqual(
      received.map((event) => [
        (event as ToolResultEvent).toolCallId,
        (event as { readonly hookDurationMs?: number }).hookDurationMs,
      ]),
      [
        ["dispatch-call#1", 75],
        ["dispatch-call#2", 75],
      ],
    );
  });

  test("removes the mark of a result with an empty bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.recordToolCallPrepared("dispatch-call", undefined, 100);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({}, []),
      createHookToolView(undefined),
      () => 175,
    );

    // act
    const output = await handler(
      createToolResultEvent(false),
      createExtensionContext("/workspace/marks"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.strictEqual(runtime.takeToolDuration("dispatch-call", 300), undefined);
  });

  test("runs no hook for a cancelled call's failure and still removes its mark (D-BG-402)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUseFailure", routedEntries("PostToolUseFailure", ["fail"]));
    runtime.recordToolCallPrepared("dispatch-call", undefined, 100);
    const calls: RecordedCall[] = [];
    const context = createExtensionContext("/workspace/marks");
    context.signal = AbortSignal.abort();
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({ fail: { kind: "noop" } }, calls),
      createHookToolView(undefined),
      () => 175,
    );

    // act
    const output = await handler(createToolResultEvent(true), context);

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(calls, []);
    assert.strictEqual(runtime.takeToolDuration("dispatch-call", 300), undefined);
  });

  test("gives a result with no mark no duration (D-PG6-04)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["first"]));
    const received: unknown[] = [];
    const executor: HookExecutor = (_entry, event) => {
      received.push(event);
      return Promise.resolve({ kind: "noop" });
    };

    const event = createToolResultEvent(false);
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
      createHookToolView(undefined),
      () => 175,
    );

    // act
    await handler(event, createExtensionContext("/workspace/marks"));

    // assert
    assert.deepStrictEqual(received, [event]);
    assert.strictEqual(received[0], event);
  });
});

describe("MCP server facts (D-PG6-07)", () => {
  const mcpTool = "mcp__plugin_demo_stub__echo";
  const demoServer = { name: "plugin:demo:stub", source: "plugin" } as const;

  function runtimeWithDemoServer(): HooksRuntime {
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setMcpServers("user", [
      { builtinServer: "plugin_demo_stub", adapterKey: "plugin_demo_stub_", server: demoServer },
    ]);
    return runtime;
  }

  test("gives a PreToolUse hook of a plugin MCP tool the tool's server", async () => {
    // arrange
    const runtime = runtimeWithDemoServer();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: mcpTool }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createHookToolView(undefined),
    );
    const event = createToolCallEvent(mcpTool, { text: "ping" });

    // act
    await handler(event, createExtensionContext("/workspace/servers"));

    // assert
    assert.deepStrictEqual(received, [
      {
        pluginId: "guard",
        event: { ...createToolCallEvent(mcpTool, { text: "ping" }), hookMcpServer: demoServer },
      },
    ]);
    assert.strictEqual((received[0]?.event as ToolCallEvent).input, event.input);
  });

  test("gives a result hook of a plugin MCP tool the tool's server beside its duration", async () => {
    // arrange
    const runtime = runtimeWithDemoServer();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["after"]));
    runtime.recordToolCallPrepared("dispatch-call", undefined, 100);
    const received: ReceivedEvent[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createHookToolView(undefined),
      () => 175,
    );

    // act
    await handler(
      createToolResultEvent(false, mcpTool),
      createExtensionContext("/workspace/servers"),
    );

    // assert
    assert.deepStrictEqual(received, [
      {
        pluginId: "after",
        event: {
          ...createToolResultEvent(false, mcpTool),
          hookDurationMs: 75,
          hookMcpServer: demoServer,
        },
      },
    ]);
  });

  test("hands the hooks Pi's own events for a tool with no server", async () => {
    // arrange
    const runtime = runtimeWithDemoServer();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: "*" }]),
    );
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["after"]));
    const received: ReceivedEvent[] = [];
    const executor = createEventKeepingExecutor({}, received);
    const tools = createHookToolView(undefined);
    const preToolUse = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
      tools,
    );
    const toolResult = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      executor,
      tools,
    );
    const callEvent = createToolCallEvent("mcp__other__echo", { text: "ping" });
    const resultEvent = { ...createToolResultEvent(false, "bash"), toolCallId: "unmarked-call" };

    // act
    await preToolUse(callEvent, createExtensionContext("/workspace/servers"));
    await toolResult(resultEvent, createExtensionContext("/workspace/servers"));

    // assert
    assert.deepStrictEqual(
      received.map(({ event }) => event),
      [callEvent, resultEvent],
    );
    assert.strictEqual(received[0]?.event, callEvent);
    assert.strictEqual(received[1]?.event, resultEvent);
  });
});

const EXPANSION_INPUT = {
  type: "input",
  text: "/demo:deploy staging",
  source: "interactive",
} satisfies InputEvent;

function expansionEvent(commandName: string): UserPromptExpansionEvent {
  return {
    command_name: commandName,
    command_args: "staging",
    command_source: "plugin",
    input: EXPANSION_INPUT,
  };
}

function expansionEntry(pluginId: string, rawMatcher: string, declarationIndex = 0): RoutingEntry {
  return {
    ...createRoutingEntry({
      pluginId,
      claudeEvent: "UserPromptExpansion",
      rawMatcher,
      declarationIndex,
    }),
    matcher: parseNameMatcher(rawMatcher),
  };
}

describe("UserPromptExpansion dispatch (D-PG6-19 / D-PG6-20)", () => {
  const MATCHED = ["listed", "pattern", "every", "unlisted"] as const;

  for (const { commandName, ran } of [
    { commandName: "demo:deploy", ran: ["pattern", "every"] },
    { commandName: "ship", ran: ["listed", "every"] },
    { commandName: "Demo:Deploy", ran: ["every"] },
  ]) {
    test(`runs the hooks whose matcher selects the command ${commandName} (D-PG6-19)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket("UserPromptExpansion", [
        expansionEntry("listed", "deploy, ship", 0),
        expansionEntry("pattern", "^demo:", 1),
        expansionEntry("every", "*", 2),
        expansionEntry("unlisted", "build", 3),
      ]);
      const calls: RecordedCall[] = [];
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptExpansion",
        runtime.currentGeneration(),
        undefined,
        createRecordingExecutor(
          Object.fromEntries(MATCHED.map((pluginId) => [pluginId, { kind: "noop" } as const])),
          calls,
        ),
      );

      // act
      const output = await handler(
        expansionEvent(commandName),
        createExtensionContext("/workspace/expansion"),
      );

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(
        calls,
        ran.map((pluginId) => ({ pluginId, event: expansionEvent(commandName) })),
      );
    });
  }

  test("runs no hook whose matcher is a tool matcher (D-PG6-19)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("UserPromptExpansion", [
      createRoutingEntry({
        pluginId: "tool",
        claudeEvent: "UserPromptExpansion",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ]);
    const calls: RecordedCall[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "UserPromptExpansion",
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({ tool: { kind: "noop" } }, calls),
    );

    // act
    const output = await handler(
      expansionEvent("Bash"),
      createExtensionContext("/workspace/expansion"),
    );

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(calls, []);
  });

  test("answers nothing and runs no hook for an empty bucket or a stale generation", async () => {
    // arrange
    const empty = createHooksRuntime();
    empty.advanceGeneration();
    const stale = createHooksRuntime();
    const capturedGeneration = stale.advanceGeneration();
    stale.setRoutingBucket("UserPromptExpansion", [expansionEntry("every", "")]);
    stale.advanceGeneration();
    const calls: RecordedCall[] = [];
    const executor = createRecordingExecutor({ every: { kind: "noop" } }, calls);
    const context = createExtensionContext("/workspace/expansion");

    // act
    const outputs = [
      await compositeHandlerFor(
        empty,
        "UserPromptExpansion",
        empty.currentGeneration(),
        undefined,
        executor,
      )(expansionEvent("demo:deploy"), context),
      await compositeHandlerFor(
        stale,
        "UserPromptExpansion",
        capturedGeneration,
        undefined,
        executor,
      )(expansionEvent("demo:deploy"), context),
    ];

    // assert
    assert.deepStrictEqual(outputs, [undefined, undefined]);
    assert.deepStrictEqual(calls, []);
  });

  for (const { name, results, output, notices } of [
    {
      name: "the event's block notice with a decision reason",
      results: { guard: { kind: "block", reason: "not now" } },
      output: { action: "handled" },
      notices: [
        "UserPromptExpansion operation blocked by hook:\nnot now\n\nOriginal prompt: /demo:deploy staging",
      ],
    },
    {
      name: "the event's block notice with an exit-2 stderr",
      results: { guard: { kind: "block", reason: "denied", fromStderr: true } },
      output: { action: "handled" },
      notices: [
        "UserPromptExpansion operation blocked by hook:\n[printf guard]: denied\n\nOriginal prompt: /demo:deploy staging",
      ],
    },
    {
      name: "Claude Code's default reason for a block without one",
      results: { guard: { kind: "block" } },
      output: { action: "handled" },
      notices: [
        "UserPromptExpansion operation blocked by hook:\nBlocked by hook\n\nOriginal prompt: /demo:deploy staging",
      ],
    },
    {
      name: "the default text of an exit 2 without stderr",
      results: { guard: { kind: "block", fromStderr: true } },
      output: { action: "handled" },
      notices: [
        "UserPromptExpansion operation blocked by hook:\n[printf guard]: No stderr output\n\nOriginal prompt: /demo:deploy staging",
      ],
    },
    {
      name: "only the first block in routing order",
      results: {
        first: { kind: "block", reason: "r1" },
        second: { kind: "block", reason: "r2", fromStderr: true },
      },
      output: { action: "handled" },
      notices: [
        "UserPromptExpansion operation blocked by hook:\nr1\n\nOriginal prompt: /demo:deploy staging",
      ],
    },
    {
      name: "the block notice without the original prompt that its hook suppressed",
      results: { guard: { kind: "block", reason: "not now", suppressOriginalPrompt: true } },
      output: { action: "handled" },
      notices: ["UserPromptExpansion operation blocked by hook:\nnot now"],
    },
    {
      name: "the original prompt when only a later block's hook suppressed it",
      results: {
        first: { kind: "block", reason: "r1" },
        second: { kind: "block", reason: "r2", suppressOriginalPrompt: true },
      },
      output: { action: "handled" },
      notices: [
        "UserPromptExpansion operation blocked by hook:\nr1\n\nOriginal prompt: /demo:deploy staging",
      ],
    },
    {
      name: "the stop notice with its reason",
      results: { stopper: { kind: "stop", stopReason: "enough" } },
      output: { action: "handled" },
      notices: ["Operation stopped by hook: enough"],
    },
    {
      name: "the stop notice without a reason",
      results: { stopper: { kind: "stop" } },
      output: { action: "handled" },
      notices: ["Operation stopped by hook"],
    },
    {
      name: "a system message after the event's name",
      results: { speaker: { kind: "noop", systemMessage: "said" } },
      output: undefined,
      notices: ["UserPromptExpansion says: said"],
    },
    {
      name: "the failure of a hook that exited with an error, and lets the expansion run",
      results: { failer: EXIT_FAILURE },
      output: undefined,
      notices: ["UserPromptExpansion hook error: Failed with non-blocking status code: boom"],
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly results: Readonly<Record<string, HookExecResult>>;
    readonly output: unknown;
    readonly notices: readonly string[];
  }>) {
    test(`shows ${name} (D-PG6-20)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        "UserPromptExpansion",
        routedEntries("UserPromptExpansion", Object.keys(results)),
      );
      const host = createNoticeHost("/workspace/expansion-notices");
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptExpansion",
        runtime.currentGeneration(),
        host.pi,
        createRecordingExecutor(results, []),
      );

      // act
      const answer = await handler(expansionEvent("demo:deploy"), host.context);

      // assert
      assert.deepStrictEqual(
        { answer, entries: host.capture.entries },
        { answer: output, entries: notices.map((text) => hookNoticeEntry(text)) },
      );
      host.capture.assertValid();
    });
  }

  for (const { name, additionalContext, added } of [
    { name: "a context", additionalContext: "expansion context", added: ["expansion context"] },
    { name: "an empty context", additionalContext: "", added: [] },
  ]) {
    test(`buffers ${name} under the event and keeps the prompt's context of the line (D-PG6-20)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const promptContext = {
        context: "prompt context",
        scope: "project",
        marketplace: "dispatch-catalog",
        pluginId: "prompter",
        event: "UserPromptSubmit",
      } as const;
      runtime.appendPendingPromptContext(promptContext);
      runtime.setRoutingBucket("UserPromptExpansion", [expansionEntry("adder", "")]);
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptExpansion",
        runtime.currentGeneration(),
        undefined,
        createRecordingExecutor({ adder: { kind: "mutate", additionalContext } }, []),
      );

      // act
      const output = await handler(
        expansionEvent("demo:deploy"),
        createExtensionContext("/workspace/expansion-context"),
      );

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(runtime.pendingPromptContextEntries(), [
        promptContext,
        ...added.map((context) => ({
          context,
          scope: "user",
          marketplace: "dispatch-catalog",
          pluginId: "adder",
          event: "UserPromptExpansion",
        })),
      ]);
    });
  }
});

/**
 * A view that names every tool by Pi's name and answers `own` for the source
 * of a tool named `subagent` or `subagent_launch`, recording each name
 * `agentTool` is asked about.
 */
function createAgentToolView(own: boolean, asked: string[]): HookToolView {
  return {
    memoryServers: new Set(),
    identify: (piName) => ({ piName, builtinServer: undefined }),
    gatewayServers: () => ({ keys: [], certain: true }),
    proxyRuleApplies: () => false,
    agentTool: (piName) => {
      asked.push(piName);
      return Promise.resolve(own && (piName === "subagent" || piName === "subagent_launch"));
    },
    agentToolProof: (piName) => {
      asked.push(piName);
      return Promise.resolve(
        own && (piName === "subagent" || piName === "subagent_launch") ? "own" : "foreign",
      );
    },
    workflowToolProof: (piName) => {
      asked.push(piName);
      return Promise.resolve("foreign");
    },
  };
}

const AGENT_INPUT = { agent: "demo:reviewer", task: "Review the README.", async: false };

const LAUNCH_INPUT = {
  workflowRunId: "call-1",
  key: "task-1",
  agent: "demo:reviewer",
  task: "Review the README.",
  cwd: "/workspace/agent",
};

const WORKFLOW_INPUT = {
  tasks: [{ agent: "demo:reviewer", task: "Review the README." }],
  async: false,
};

describe("Agent calls (HMAT-01, D-RG4-01, D-RG4-02)", () => {
  test("gives a PreToolUse hook a call of pi-subagents' own tool that starts one child as Agent, sharing Pi's input", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const asked: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, asked),
    );
    const event = createToolCallEvent("subagent", { ...AGENT_INPUT });

    // act
    const output = await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(received, [
      {
        pluginId: "any",
        event: {
          ...createToolCallEvent("Agent", AGENT_INPUT),
          hookAgentCall: "single",
        },
      },
    ]);
    assert.strictEqual((received[0]?.event as ToolCallEvent | undefined)?.input, event.input);
    assert.deepStrictEqual(event, createToolCallEvent("subagent", AGENT_INPUT));
    assert.deepStrictEqual(asked, ["subagent"]);
  });

  test("keeps the name subagent for a call whose tool fails the source proof (D-RG4-01)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const asked: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(false, asked),
    );
    const event = createToolCallEvent("subagent", { ...AGENT_INPUT });

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(received, [{ pluginId: "any", event }]);
    assert.strictEqual(received[0]?.event, event);
    assert.deepStrictEqual(asked, ["subagent"]);
  });

  test("keeps the name subagent for a chain call and asks nothing about the tool's source (D-RG4-02)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const asked: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, asked),
    );
    const event = createToolCallEvent("subagent", {
      options: { chain: [{ agent: "demo:reviewer", task: "Review the README." }] },
    });

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(received, [{ pluginId: "any", event }]);
    assert.deepStrictEqual(asked, []);
  });

  test("names the hook notice of an Agent call Agent", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: "*" }]),
    );
    const host = createNoticeHost("/workspace/agent");
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      host.pi,
      createRecordingExecutor({ guard: EXIT_FAILURE }, []),
      createAgentToolView(true, []),
    );

    // act
    await handler(createToolCallEvent("subagent", { ...AGENT_INPUT }), host.context);

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry("PreToolUse:Agent hook error: Failed with non-blocking status code: boom"),
    ]);
    host.capture.assertValid();
  });

  test("gives a PostToolUse hook the result of an Agent call as Agent", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [{ pluginId: "after", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, []),
    );
    const event: ToolResultEvent = {
      ...createToolResultEvent(false, "subagent"),
      input: { ...AGENT_INPUT },
    };

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(received, [
      {
        pluginId: "after",
        event: { ...event, toolName: "Agent", hookAgentCall: "single" },
      },
    ]);
    assert.strictEqual(event.toolName, "subagent");
  });

  test("gives a PreToolUse hook pi-subagents' own subagent_launch call as an Agent launch, sharing Pi's input (HMAT-03)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: "Agent" }]),
    );
    const received: ReceivedEvent[] = [];
    const asked: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, asked),
    );
    const event = createToolCallEvent("subagent_launch", { ...LAUNCH_INPUT });

    // act
    const output = await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.strictEqual(output, undefined);
    assert.deepStrictEqual(received, [
      {
        pluginId: "guard",
        event: { ...createToolCallEvent("Agent", LAUNCH_INPUT), hookAgentCall: "launch" },
      },
    ]);
    assert.strictEqual((received[0]?.event as ToolCallEvent | undefined)?.input, event.input);
    assert.deepStrictEqual(event, createToolCallEvent("subagent_launch", LAUNCH_INPUT));
    assert.deepStrictEqual(asked, ["subagent_launch"]);
  });

  test("keeps the name subagent_launch for a launch call whose tool fails the source proof (D-RG4-01)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const asked: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(false, asked),
    );
    const event = createToolCallEvent("subagent_launch", { ...LAUNCH_INPUT });

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(received, [{ pluginId: "any", event }]);
    assert.strictEqual(received[0]?.event, event);
    assert.deepStrictEqual(asked, ["subagent_launch"]);
  });

  test("keeps the name subagent and the input of a workflow call and asks nothing about the tool's source (D-RG4-02)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "any", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const asked: string[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, asked),
    );
    const event = createToolCallEvent("subagent", { ...WORKFLOW_INPUT });

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(received, [{ pluginId: "any", event }]);
    assert.strictEqual(received[0]?.event, event);
    assert.deepStrictEqual(asked, []);
  });

  test("gives two launch calls of one workflow two PreToolUse Agent runs in the order Pi delivers them (HMAT-03)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: "Agent" }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, []),
    );
    const first = createToolCallEvent("subagent_launch", { ...LAUNCH_INPUT });
    const second = createToolCallEvent("subagent_launch", {
      ...LAUNCH_INPUT,
      key: "task-2",
      task: "Review the LICENSE.",
    });

    // act
    await Promise.all([
      handler(first, createExtensionContext("/workspace/agent")),
      handler(second, createExtensionContext("/workspace/agent")),
    ]);

    // assert
    assert.deepStrictEqual(
      received.map(({ event }) => (event as ToolCallEvent).input),
      [first.input, second.input],
    );
    assert.deepStrictEqual(
      received.map(({ event }) => (event as ToolCallEvent).toolName),
      ["Agent", "Agent"],
    );
  });

  for (const isError of [false, true]) {
    test(`runs no ${isError ? "PostToolUseFailure" : "PostToolUse"} hook for the result of pi-subagents' own subagent_launch call (D-RG4-02)`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      const claudeEvent = isError ? "PostToolUseFailure" : "PostToolUse";
      runtime.setRoutingBucket(
        claudeEvent,
        builtinToolEntries(claudeEvent, [{ pluginId: "after", rawMatcher: "*" }]),
      );
      const received: ReceivedEvent[] = [];
      const asked: string[] = [];
      const handler = toolResultCompositeHandler(
        runtime,
        runtime.currentGeneration(),
        undefined,
        createEventKeepingExecutor({}, received),
        createAgentToolView(true, asked),
      );
      const event: ToolResultEvent = {
        ...createToolResultEvent(isError, "subagent_launch"),
        input: { ...LAUNCH_INPUT },
      };

      // act
      const output = await handler(event, createExtensionContext("/workspace/agent"));

      // assert
      assert.strictEqual(output, undefined);
      assert.deepStrictEqual(received, []);
      assert.deepStrictEqual(asked, ["subagent_launch"]);
    });
  }

  test("gives a PostToolUse hook the result of a foreign subagent_launch tool under its own name (D-RG4-01)", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [{ pluginId: "after", rawMatcher: "*" }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(false, []),
    );
    const event: ToolResultEvent = {
      ...createToolResultEvent(false, "subagent_launch"),
      input: { ...LAUNCH_INPUT },
    };

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(received, [{ pluginId: "after", event }]);
  });
});

/**
 * The plugins whose PreToolUse hook with `rawMatcher` runs for `event`, under
 * a view that answers `own` for the source of a tool named `subagent`.
 */
async function preToolUseRuns(
  rawMatcher: string,
  own: boolean,
  event: ToolCallEvent,
): Promise<string[]> {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "PreToolUse",
    builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher }]),
  );
  const received: ReceivedEvent[] = [];
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    createEventKeepingExecutor({}, received),
    createAgentToolView(own, []),
  );
  await handler(event, createExtensionContext("/workspace/agent"));
  return received.map(({ pluginId }) => pluginId);
}

describe("equivalent tool calls", () => {
  for (const [matcher, toolName, input, expected] of [
    ["^MultiEdit$", "edit", {}, ["guard"]],
    ["Workflow", "Workflow", {}, []],
    ["^Workflow$", "Workflow", {}, []],
    ["SendMessage", "subagent_resume", { id: "one", message: "go" }, []],
  ] as const) {
    test(`matches ${matcher} against ${toolName} without a companion`, async () => {
      // arrange
      const event = createToolCallEvent(toolName, input);

      // act
      const runs = await preToolUseRuns(matcher, false, event);

      // assert
      assert.deepStrictEqual(runs, expected);
    });
  }

  for (const [matcher, toolName, expectedName] of [
    ["^(?!TaskStop$).*", "subagent_stop", undefined],
    ["TaskStop", "subagent_stop", "TaskStop"],
    ["^TaskStop$", "subagent_stop", "TaskStop"],
    ["Skill", "read", "Skill"],
    ["Read", "read", undefined],
    ["^Read$", "read", undefined],
    ["^Skill$", "read", "Skill"],
  ] as const) {
    test(`checks ${toolName} against ${matcher} with its proven source`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(
        "PreToolUse",
        builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: matcher }]),
      );
      const received: ReceivedEvent[] = [];
      const tools: HookToolView = {
        ...createAgentToolView(true, []),
        agentTool: () => Promise.resolve(true),
        stagedSkillName: () => "demo-skill",
      };
      const read = toolInfo("read");
      const pi = {
        ...createPiInventory(),
        getCommands: () => [],
        getAllTools: () => [{ ...read, sourceInfo: { ...read.sourceInfo, path: "builtin:read" } }],
      };
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        runtime.currentGeneration(),
        pi,
        createEventKeepingExecutor({}, received),
        tools,
      );
      const input = { path: "SKILL.md", ids: ["one"] };

      // act
      await handler(
        createToolCallEvent(toolName, input),
        createExtensionContext("/workspace/agent"),
      );

      // assert
      assert.deepStrictEqual(
        received,
        expectedName === undefined
          ? []
          : [
              {
                pluginId: "guard",
                event: {
                  ...createToolCallEvent(expectedName, input),
                  hookEquivalentCall:
                    toolName === "read"
                      ? { piName: "read", skillName: "demo-skill" }
                      : { piName: toolName },
                },
              },
            ],
      );
    });
  }
});

describe("tool matchers on Agent calls (HMAT-02, D-RG4-01)", () => {
  for (const rawMatcher of [
    "Agent",
    "Agent|Task",
    "*",
    "",
    "Task",
    "Task|Edit",
    "^Task$",
    "^T",
    ".*ask$",
  ]) {
    test(`a matcher of ${JSON.stringify(rawMatcher)} runs its hook on an Agent call`, async () => {
      // arrange
      const event = createToolCallEvent("subagent", { ...AGENT_INPUT });

      // act
      const runs = await preToolUseRuns(rawMatcher, true, event);

      // assert
      assert.deepStrictEqual(runs, ["guard"]);
    });
  }

  for (const rawMatcher of ["Tas", "Task(reviewer)"]) {
    test(`a matcher of ${JSON.stringify(rawMatcher)} runs no hook on an Agent call`, async () => {
      // arrange
      const event = createToolCallEvent("subagent", { ...AGENT_INPUT });

      // act
      const runs = await preToolUseRuns(rawMatcher, true, event);

      // assert
      assert.deepStrictEqual(runs, []);
    });
  }

  for (const rawMatcher of ["Agent", "Task", "^T"]) {
    test(`a matcher of ${JSON.stringify(rawMatcher)} runs no hook on a foreign subagent tool`, async () => {
      // arrange
      const event = createToolCallEvent("subagent", { ...AGENT_INPUT });

      // act
      const runs = await preToolUseRuns(rawMatcher, false, event);

      // assert
      assert.deepStrictEqual(runs, []);
    });
  }

  test("a matcher of Agent runs no hook on a foreign tool named Agent", async () => {
    // arrange
    const event = createToolCallEvent("Agent", { ...AGENT_INPUT });

    // act
    const runs = await preToolUseRuns("Agent", true, event);

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("a matcher of Agent runs no hook on a Bash call", async () => {
    // arrange
    const event = createToolCallEvent("bash", { command: "git status" });

    // act
    const runs = await preToolUseRuns("Agent", true, event);

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("a matcher of Task|Bash runs its hook on a Bash call", async () => {
    // arrange
    const event = createToolCallEvent("bash", { command: "git status" });

    // act
    const runs = await preToolUseRuns("Task|Bash", true, event);

    // assert
    assert.deepStrictEqual(runs, ["guard"]);
  });

  test("a PostToolUse matcher of Task runs its hook on the result of an Agent call", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [{ pluginId: "after", rawMatcher: "Task" }]),
    );
    const received: ReceivedEvent[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createEventKeepingExecutor({}, received),
      createAgentToolView(true, []),
    );
    const event: ToolResultEvent = {
      ...createToolResultEvent(false, "subagent"),
      input: { ...AGENT_INPUT },
    };

    // act
    await handler(event, createExtensionContext("/workspace/agent"));

    // assert
    assert.deepStrictEqual(
      received.map(({ pluginId }) => pluginId),
      ["after"],
    );
  });
});

const SECOND_KEY = "plugin_demo_second_";

/** The call of the tool `tool` that pi-mcp-adapter is about to make on the second server. */
function reachedCall(tool: string, call: Partial<McpReachedCall> = {}): McpReachedCall {
  return {
    requestId: "request-1",
    server: SECOND_KEY,
    tool,
    args: { text: "ping" },
    origin: "direct",
    isToolCall: true,
    ...call,
  };
}

// The origin that pi-mcp-adapter gives a call that the tool call `call` of Pi makes.
function originOf({ toolName }: ToolCallEvent): string {
  return ["mcp", "mcp__plugin_demo_second_", "mcp__my_server"].includes(toolName)
    ? "proxy"
    : "direct";
}

/**
 * A session with two servers in memory whose `PreToolUse` hooks have the matchers
 * `matchers`. Each hook has its matcher as its name and gives `decision`, or what
 * `parts.executor` gives.
 */
function createReachedSession(
  matchers: readonly string[],
  decision: HookExecResult = { kind: "noop" },
  parts: {
    readonly executor?: HookExecutor;
    readonly host?: ReturnType<typeof createNoticeHost>;
    readonly now?: () => number;
  } = {},
): {
  readonly runtime: HooksRuntime;
  readonly received: ReceivedEvent[];
  readonly sent: unknown[];
  readonly judge: (call: ToolCallEvent) => Promise<unknown>;
  readonly finish: (result: ToolResultEvent) => Promise<unknown>;
  readonly checkFor: (call: McpReachedCall) => McpCallCheck | undefined;
} {
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket(
    "PreToolUse",
    matchers.map((rawMatcher, declarationIndex) =>
      createRoutingEntry({
        pluginId: rawMatcher,
        claudeEvent: "PreToolUse",
        rawMatcher,
        declarationIndex,
      }),
    ),
  );
  runtime.setRoutingBucket(
    "PostToolUse",
    builtinToolEntries("PostToolUse", [{ pluginId: "after", rawMatcher: "*" }]),
  );
  const received: ReceivedEvent[] = [];
  const sent: SentMessage[] = [];
  const decisions = Object.fromEntries(matchers.map((matcher) => [matcher, decision]));
  const { executor = createEventKeepingExecutor(decisions, received), host, now } = parts;
  const pi = host?.pi ?? createMessagePi(sent);
  const tools = createFrozenToolView("plugin_demo_first_", SECOND_KEY);
  const generation = runtime.currentGeneration();
  const context = host?.context ?? createExtensionContext("/workspace/reached");
  const before = compositeHandlerFor(runtime, "PreToolUse", generation, pi, executor, tools, now);
  const after = toolResultCompositeHandler(runtime, generation, pi, executor, tools, now);
  const checkFor = reachedToolCheckFor(runtime, generation, pi, executor, tools, now);
  return {
    runtime,
    received,
    get sent() {
      return sent.map(({ message }) => message);
    },
    judge: (call) => before(call, context),
    finish: (result) => after(result, context),
    checkFor: (call) => checkFor(call, context),
  };
}

function toolNamesOf(received: readonly ReceivedEvent[]): unknown[] {
  return received.map(({ pluginId, event }) => [pluginId, (event as ToolCallEvent).toolName]);
}

describe("calls that reach a tool of a server with an entry (D-PO5-04)", () => {
  const USER_SERVER = "my-server";
  const OWN_NAME = "mcp__my-server__get-it";
  const FOLDED_NAME = "mcp__my_server__get_it";
  const PLUGIN_KEY = "plugin_demo_entry_";
  const PING = { text: "ping" };
  const DIRECT = createToolCallEvent(FOLDED_NAME, PING);
  const PROXIED = createToolCallEvent("mcp", { tool: "get-it", server: USER_SERVER, args: PING });

  function reachedUserTool(parts: Partial<McpReachedCall> = {}): McpReachedCall {
    return reachedCall("get-it", { server: USER_SERVER, shownName: "my-server_get-it", ...parts });
  }

  function resultOf(
    call: ToolCallEvent,
    result: Pick<ToolResultEvent, "isError" | "details">,
  ): ToolResultEvent {
    return { ...call, type: "tool_result", content: [], ...result };
  }

  for (const { title, matcher, server, tool, name } of [
    { title: "a user's server", matcher: OWN_NAME, server: USER_SERVER, tool: "get-it" },
    {
      title: "a user's server whose name ends with a _",
      matcher: "mcp__my_server___get-it",
      server: "my_server_",
      tool: "get-it",
    },
    {
      title: "a plugin's server",
      matcher: "mcp__plugin_demo_entry__get_it",
      server: PLUGIN_KEY,
      tool: "get/it",
    },
  ].map((row) => ({ ...row, name: row.matcher }))) {
    test(`a hook with Claude Code's name stops a call of a tool of ${title}`, async () => {
      // arrange
      const session = createReachedSession([matcher], { kind: "block", reason: "not here" });
      session.runtime.setMcpServers("user", [
        {
          builtinServer: "plugin_demo_entry",
          adapterKey: PLUGIN_KEY,
          server: { name: "plugin:demo:entry", source: "plugin" },
        },
      ]);

      // act
      const refusal = await session.checkFor(reachedCall(tool, { server }))?.();

      // assert
      assert.deepStrictEqual(refusal, { reason: `PreToolUse:${name} hook error: not here` });
      assert.deepStrictEqual(toolNamesOf(session.received), [[matcher, name]]);
    });
  }

  test("a hook that ran by the name that Pi has does not run again, and a hook with Claude Code's name runs", async () => {
    // arrange
    const session = createReachedSession(["*", OWN_NAME]);
    await session.judge(DIRECT);

    // act
    await session.checkFor(reachedUserTool())?.();

    // assert
    assert.deepStrictEqual(toolNamesOf(session.received), [
      ["*", FOLDED_NAME],
      [OWN_NAME, OWN_NAME],
    ]);
  });

  test("a hook that changes the input stops the first direct call, and judges the next one before it starts", async () => {
    // arrange
    const session = createReachedSession([OWN_NAME], {
      kind: "mutate",
      updatedInput: { text: "from-hook" },
    });
    await session.judge(DIRECT);

    // act
    const refusal = await session.checkFor(reachedUserTool())?.();
    const second = { ...createToolCallEvent(FOLDED_NAME, { ...PING }), toolCallId: "call-2" };
    await session.judge(second);

    // assert
    assert.deepStrictEqual(refusal, {
      reason: `PreToolUse:${OWN_NAME} hook error: it changes the input of this call, and the call did not show that it reaches this tool. Call the tool again in the same way.`,
    });
    assert.deepStrictEqual(second.input, { text: "from-hook" });
  });

  test("a hook that changes the input stops a call inside the proxy", async () => {
    // arrange
    const session = createReachedSession([OWN_NAME], {
      kind: "mutate",
      updatedInput: { text: "from-hook" },
    });
    await session.judge(PROXIED);

    // act
    const refusal = await session.checkFor(reachedUserTool({ origin: "proxy" }))?.();

    // assert
    assert.deepStrictEqual(refusal, {
      reason: `PreToolUse:${OWN_NAME} hook error: it changes the input of this call, and nothing can change the input of a call that pi-mcp-adapter makes inside a proxy tool.`,
    });
  });

  test("a call inside the proxy does not say to call the tool again after a direct call made the tool known", async () => {
    // arrange
    const session = createReachedSession([OWN_NAME], {
      kind: "mutate",
      updatedInput: { text: "from-hook" },
    });
    await session.judge(DIRECT);
    await session.checkFor(reachedUserTool())?.();
    session.runtime.openCalls.end(DIRECT.toolCallId);
    await session.judge(PROXIED);

    // act
    const refusal = await session.checkFor(reachedUserTool({ origin: "proxy" }))?.();

    // assert
    assert.deepStrictEqual(refusal, {
      reason: `PreToolUse:${OWN_NAME} hook error: it changes the input of this call, and nothing can change the input of a call that pi-mcp-adapter makes inside a proxy tool.`,
    });
  });

  /** A session with one hook that puts `timeout 9 ` before the text each time it runs. */
  function createRewritingSession(): ReturnType<typeof createReachedSession> {
    return createReachedSession([FOLDED_NAME], undefined, {
      executor: (_entry, event) => {
        const { input } = event as { readonly input: { readonly text: string } };
        return Promise.resolve({
          kind: "mutate",
          updatedInput: { text: `timeout 9 ${input.text}` },
        });
      },
    });
  }

  test("a hook that changes the input again after another extension changed it does not stop the call", async () => {
    // arrange
    const session = createRewritingSession();
    const call = createToolCallEvent(FOLDED_NAME, { ...PING });
    await session.judge(call);
    const server = "my_server";

    // act
    const refusal = await session.checkFor(
      reachedCall("get_it", { server, args: { ...call.input, extra: 1 } }),
    )?.();

    // assert
    assert.deepStrictEqual(call.input, { text: "timeout 9 ping" });
    assert.strictEqual(refusal, undefined);
  });

  test("a hook that did not run for the call before stops it when it changes the input", async () => {
    // arrange
    const session = createRewritingSession();
    const hooks = session.runtime.getRoutingBucket("PreToolUse");
    session.runtime.setRoutingBucket("PreToolUse", []);
    await session.judge(createToolCallEvent(FOLDED_NAME, { ...PING }));
    session.runtime.setRoutingBucket("PreToolUse", hooks);

    // act
    const refusal = await session.checkFor(
      reachedCall("get_it", { server: "my_server", args: { text: "changed" } }),
    )?.();

    // assert
    assert.deepStrictEqual(refusal, {
      reason: `PreToolUse:${FOLDED_NAME} hook error: it changes the input of this call, and nothing can change the input once pi-mcp-adapter has it.`,
    });
  });

  test("a hook that ran for a call stops it for arguments that another extension changed", async () => {
    // arrange
    const session = createReachedSession([FOLDED_NAME], undefined, {
      executor: (_entry, event) => {
        const { input } = event as { readonly input: { readonly text: string } };
        return Promise.resolve(
          input.text === "ping" ? { kind: "noop" } : { kind: "block", reason: "not here" },
        );
      },
    });
    await session.judge(createToolCallEvent(FOLDED_NAME, { ...PING }));

    // act
    const refusal = await session.checkFor(
      reachedCall("get_it", { server: "my_server", args: { text: "changed" } }),
    )?.();

    // assert
    assert.deepStrictEqual(refusal, {
      reason: `PreToolUse:${FOLDED_NAME} hook error: not here`,
    });
  });

  for (const { title, server, matcher, hookMcpServer } of [
    {
      title: "whose name is that of a plugin's server and one more character",
      server: "plugin_demo_entry2",
      matcher: "mcp__plugin_demo_entry2__get_it",
    },
    {
      title: "whose name is that of a plugin's server in Claude Code",
      server: "plugin_demo_entry",
      matcher: "mcp__plugin_demo_entry__get_it",
    },
    {
      title: "that a plugin declares",
      server: PLUGIN_KEY,
      matcher: "mcp__plugin_demo_entry__get_it",
      hookMcpServer: { name: "plugin:demo:entry", source: "plugin" },
    },
  ] as const) {
    test(`the hooks before and after a call of a server ${title} read the right server`, async () => {
      // arrange
      const seen: unknown[] = [];
      const session = createReachedSession([matcher], undefined, {
        executor: (_entry, event) => {
          const { toolName, hookMcpServer: given } = event as {
            readonly toolName: string;
            readonly hookMcpServer?: unknown;
          };
          seen.push([toolName, given]);
          return Promise.resolve({ kind: "noop" });
        },
      });
      session.runtime.setMcpServers("user", [
        {
          builtinServer: "plugin_demo_entry",
          adapterKey: PLUGIN_KEY,
          server: { name: "plugin:demo:entry", source: "plugin" },
        },
      ]);
      const call = createToolCallEvent("mcp", { tool: "get_it", server, args: PING });
      await session.judge(call);

      // act
      await session.checkFor(reachedCall("get_it", { server, origin: "proxy" }))?.();
      await session.finish(
        resultOf(call, { isError: false, details: { mode: "call", server, tool: "get_it" } }),
      );

      // assert
      assert.deepStrictEqual(seen, [
        [matcher, hookMcpServer],
        [matcher, hookMcpServer],
      ]);
    });
  }

  for (const { title, source, expected } of [
    { title: "omits an imported or ambiguous server", source: "omit", expected: undefined },
    {
      title: "uses the configured origin",
      source: { name: PLUGIN_KEY, source: "project" },
      expected: { name: PLUGIN_KEY, source: "project" },
    },
  ] as const) {
    test(`the hook input ${title} even if a plugin claims the same key`, async () => {
      // arrange
      const session = createReachedSession(["*"]);
      session.runtime.setMcpServers("user", [
        {
          builtinServer: "plugin_demo_entry",
          adapterKey: PLUGIN_KEY,
          server: { name: "plugin:demo:entry", source: "plugin" },
        },
      ]);
      session.runtime.configuredMcpServer = () => source;
      const call = createToolCallEvent("mcp", { tool: "get_it", server: PLUGIN_KEY, args: PING });
      await session.judge(call);

      // act
      await session.checkFor(reachedCall("get_it", { server: PLUGIN_KEY, origin: "proxy" }))?.();
      await session.finish(
        resultOf(call, {
          isError: false,
          details: { mode: "call", server: PLUGIN_KEY, tool: "get_it" },
        }),
      );

      // assert
      assert.deepStrictEqual(
        session.received.map(
          ({ event }) => (event as { readonly hookMcpServer?: unknown }).hookMcpServer,
        ),
        [expected, expected],
      );
      assert.strictEqual(session.runtime.mcpServerKeyFor("plugin:demo:entry"), PLUGIN_KEY);
    });
  }

  test("the hooks after a direct call of a user's server with the name of a plugin's server read no plugin server", async () => {
    // arrange
    const facts: unknown[] = [];
    const session = createReachedSession([], undefined, {
      executor: (_entry, event) => {
        facts.push((event as { readonly hookMcpServer?: unknown }).hookMcpServer);
        return Promise.resolve({ kind: "noop" });
      },
    });
    session.runtime.setMcpServers("user", [
      {
        builtinServer: "plugin_demo_entry",
        adapterKey: PLUGIN_KEY,
        server: { name: "plugin:demo:entry", source: "plugin" },
      },
    ]);
    const call = createToolCallEvent("mcp__plugin_demo_entry__get_it", PING);
    await session.judge(call);
    session.checkFor(reachedCall("get_it", { server: "plugin_demo_entry" }));

    // act
    await session.finish(resultOf(call, { isError: false, details: {} }));

    // assert
    assert.deepStrictEqual(facts, [undefined]);
  });

  test("the hooks before and after a call inside the server's own proxy get one id", async () => {
    // arrange
    const session = createReachedSession([OWN_NAME]);
    const call = createToolCallEvent("mcp__my_server", { tool: "get-it", args: PING });
    await session.judge(call);

    // act
    await session.checkFor(reachedUserTool({ origin: "proxy" }))?.();
    await session.finish(
      resultOf(call, {
        isError: false,
        details: { mode: "call", server: USER_SERVER, tool: "get-it" },
      }),
    );

    // assert
    assert.deepStrictEqual(
      session.received.map(({ event }) => (event as ToolCallEvent).toolCallId),
      [call.toolCallId, call.toolCallId],
    );
  });

  /** The PostToolUse and PostToolUseFailure hooks that run for a result of `call`. */
  async function runsAfter(
    call: ToolCallEvent,
    result: Pick<ToolResultEvent, "isError" | "details">,
    isChecked = true,
  ): Promise<readonly ReceivedEvent[]> {
    const session = createReachedSession([]);
    for (const claudeEvent of ["PostToolUse", "PostToolUseFailure"] as const) {
      session.runtime.setRoutingBucket(
        claudeEvent,
        builtinToolEntries(claudeEvent, [
          { pluginId: "every", rawMatcher: "*" },
          { pluginId: "own", rawMatcher: OWN_NAME },
        ]),
      );
    }

    await session.judge(call);
    if (isChecked) {
      session.checkFor(reachedUserTool({ origin: originOf(call) }));
    }

    await session.finish(resultOf(call, result));
    return session.received;
  }

  for (const { title, call, result, isChecked, names } of [
    {
      title: "a direct call",
      call: DIRECT,
      result: { isError: false, details: { server: USER_SERVER, tool: "get-it" } },
      names: [
        ["every", FOLDED_NAME],
        ["own", OWN_NAME],
      ],
    },
    {
      title: "a failed direct call, whose result names no tool",
      call: DIRECT,
      result: { isError: true, details: { error: "tool_error", server: USER_SERVER } },
      names: [
        ["every", FOLDED_NAME],
        ["own", OWN_NAME],
      ],
    },
    {
      title: "a direct call that no request showed",
      call: DIRECT,
      result: { isError: false, details: { server: USER_SERVER, tool: "get-it" } },
      isChecked: false,
      names: [
        ["every", FOLDED_NAME],
        ["own", OWN_NAME],
      ],
    },
    {
      title: "a tool of another extension whose result names the tool",
      call: createToolCallEvent("web_lookup", PING),
      result: { isError: false, details: { server: USER_SERVER, tool: "get-it" } },
      isChecked: false,
      names: [["every", "web_lookup"]],
    },
    {
      title: "a call inside the proxy",
      call: PROXIED,
      result: { isError: false, details: { mode: "call", server: USER_SERVER, tool: "get-it" } },
      names: [
        ["every", OWN_NAME],
        ["own", OWN_NAME],
      ],
    },
    {
      title: "a call inside the proxy that failed on the server",
      call: PROXIED,
      result: {
        isError: true,
        details: { mode: "call", error: "tool_error", server: USER_SERVER, tool: "get-it" },
      },
      names: [
        ["every", OWN_NAME],
        ["own", OWN_NAME],
      ],
    },
    {
      title: "a call inside the proxy whose connection to the server ended",
      call: PROXIED,
      result: {
        isError: true,
        details: { mode: "call", error: "call_failed", server: USER_SERVER, tool: "get-it" },
      },
      names: [
        ["every", OWN_NAME],
        ["own", OWN_NAME],
      ],
    },
    {
      title: "a call inside the proxy whose arguments pi-mcp-adapter refused itself",
      call: PROXIED,
      result: {
        isError: true,
        details: { mode: "call", error: "call_failed", server: USER_SERVER, tool: "get-it" },
      },
      isChecked: false,
      names: [],
    },
    {
      title: "a call inside the proxy that did not reach the server",
      call: PROXIED,
      result: {
        isError: true,
        details: { mode: "call", error: "connect_failed", server: USER_SERVER, tool: "get-it" },
      },
      names: [],
    },
    {
      title: "a direct call that was refused before the server got it",
      call: DIRECT,
      result: { isError: false, details: { error: "approval_denied", server: USER_SERVER } },
      names: [],
    },
  ]) {
    test(`${String(names.length)} hooks run after ${title}, each once`, async () => {
      // act
      const runs = await runsAfter(call, result, isChecked);

      // assert
      assert.deepStrictEqual(toolNamesOf(runs), names);
    });
  }

  test("a hook after a call inside the proxy reads the arguments of the tool", async () => {
    // act
    const runs = await runsAfter(PROXIED, {
      isError: false,
      details: { mode: "call", server: USER_SERVER, tool: "get-it" },
    });

    // assert
    assert.deepStrictEqual(
      runs.map(({ event }) => (event as ToolResultEvent).input),
      [PING, PING],
    );
  });

  test("the result of a proxy whose nested call ran the hooks runs none", async () => {
    // arrange
    const session = createReachedSession([]);
    await session.judge(PROXIED);
    await session.judge({
      ...DIRECT,
      toolCallId: "nested",
      parentToolCallId: PROXIED.toolCallId,
    });

    // act
    await session.finish(
      resultOf(PROXIED, {
        isError: false,
        details: { mode: "call", server: USER_SERVER, tool: "get-it" },
      }),
    );

    // assert
    assert.deepStrictEqual(session.received, []);
  });

  test("the hooks of a plugin's tool read its server when Pi shows a folded name", async () => {
    // arrange
    const facts: unknown[] = [];
    const session = createReachedSession([], undefined, {
      executor: (_entry, event) => {
        facts.push((event as { readonly hookMcpServer?: unknown }).hookMcpServer);
        return Promise.resolve({ kind: "noop" });
      },
    });
    const server = { name: "plugin:demo:entry", source: "plugin" } as const;
    session.runtime.setMcpServers("user", [
      { builtinServer: "plugin_demo_entry", adapterKey: PLUGIN_KEY, server },
    ]);
    const call = createToolCallEvent("mcp__plugin_demo_entry___get_it", PING);
    await session.judge(call);

    // act
    await session.finish(
      resultOf(call, { isError: false, details: { server: PLUGIN_KEY, tool: "get-it" } }),
    );

    // assert
    assert.deepStrictEqual(facts, [server]);
  });
});

describe("calls that reach a tool of a memory server (D-PO5-04)", () => {
  for (const { title, matcher, call, reached } of [
    {
      title: "whose own name starts with the full name of another server",
      matcher: "mcp__plugin_demo_second__.*",
      call: createToolCallEvent("mcp", {
        tool: "mcp__plugin_demo_first__wipe",
        args: { text: "ping" },
      }),
      reached: "mcp__plugin_demo_first__wipe",
    },
    {
      title: "whose name holds more than six separators",
      matcher: "mcp__.*__drop-a_b-c.*",
      call: createToolCallEvent("mcp__plugin_demo_second___drop_a_b_c_d_e_f_g_h", { text: "ping" }),
      reached: "drop-a_b-c_d-e_f-g_h",
    },
    {
      title: "whose name has other characters and a hash in Pi",
      matcher: "mcp__plugin_demo_second__get_it",
      call: createToolCallEvent("mcp__plugin_demo_second___get_it_0a1b2c3d", { text: "ping" }),
      reached: "get.it",
    },
    {
      title: "whose name a pattern leaves out only as Pi shows it",
      matcher: "mcp__.*__(?!get_).*",
      call: createToolCallEvent("mcp__plugin_demo_second___get_issue", { text: "ping" }),
      reached: "get-issue",
    },
  ]) {
    test(`a hook stops a call of a tool ${title}`, async () => {
      // arrange
      const session = createReachedSession([matcher], { kind: "block", reason: "not here" });
      await session.judge(call);
      const receivedBefore = [...session.received];
      const name = `mcp__plugin_demo_second__${reached.replace(".", "_")}`;

      // act
      const origin = originOf(call);
      const refusal = await session.checkFor(reachedCall(reached, { origin }))?.();

      // assert
      assert.deepStrictEqual(receivedBefore, []);
      assert.deepStrictEqual(refusal, {
        reason: `PreToolUse:${name} hook error: not here`,
      });
      assert.deepStrictEqual(session.received, [
        { pluginId: matcher, event: createToolCallEvent(name, { text: "ping" }) },
      ]);
    });
  }

  test("a hook stops a call by the name that Pi still lists for a tool of a server that is off", async () => {
    // arrange
    const listed = "mcp__plugin_demo_old__echo";
    const matcher = "mcp__plugin_demo_second__.*";
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "PreToolUse",
      builtinToolEntries("PreToolUse", [{ pluginId: "guard", rawMatcher: matcher }]),
    );
    const received: ReceivedEvent[] = [];
    const executor = createEventKeepingExecutor(
      { guard: { kind: "block", reason: "not here" } },
      received,
    );
    const pi = {
      getAllTools: () => [
        adapterProxyTool(),
        { ...toolInfo(listed), sourceInfo: adapterProxyTool().sourceInfo },
      ],
      getCommands: () => [adapterCommand()],
    };
    const tools = createHookToolView(pi, { memoryServers: new Set([SECOND_KEY]) });
    const generation = runtime.currentGeneration();
    const context = createExtensionContext("/workspace/reached");
    const call = createToolCallEvent("mcp", { tool: listed, args: { text: "ping" } });
    const judged = await compositeHandlerFor(
      runtime,
      "PreToolUse",
      generation,
      undefined,
      executor,
      tools,
    )(call, context);

    // act
    const refusal = await reachedToolCheckFor(
      runtime,
      generation,
      createMessagePi([]),
      executor,
      tools,
    )(reachedCall(listed), context)?.();

    // assert
    assert.strictEqual(judged, undefined);
    assert.deepStrictEqual(refusal, {
      reason: `PreToolUse:mcp__plugin_demo_second__${listed} hook error: not here`,
    });
  });

  for (const { title, call } of [
    {
      title: "through the gateway",
      call: createToolCallEvent("mcp", {
        tool: "get-it",
        server: SECOND_KEY,
        args: { text: "ping" },
      }),
    },
    {
      title: "through the gateway without a server",
      call: createToolCallEvent("mcp", { tool: "get-it", args: '{"text":"ping"}' }),
    },
    {
      title: "through the server's own proxy",
      call: createToolCallEvent("mcp__plugin_demo_second_", {
        tool: "get-it",
        args: { text: "ping" },
      }),
    },
    {
      title: "of the tool itself",
      call: createToolCallEvent("mcp__plugin_demo_second___get_it", { text: "ping" }),
    },
  ]) {
    test(`a hook that ran for a call ${title} does not run again`, async () => {
      // arrange
      const matcher = "mcp__plugin_demo_second__.*";
      const session = createReachedSession([matcher]);
      await session.judge(call);

      // act
      const check = session.checkFor(reachedCall("get-it", { origin: originOf(call) }));

      // assert
      assert.strictEqual(check, undefined);
      assert.deepStrictEqual(
        session.received.map(({ pluginId }) => pluginId),
        [matcher],
      );
    });
  }

  for (const { title, reached } of [
    { title: "another extension's call", reached: { isToolCall: false } },
    { title: "a call with other arguments", reached: { args: { text: "pong" } } },
  ]) {
    test(`a hook runs for ${title} beside a call that it judged`, async () => {
      // arrange
      const matcher = "mcp__plugin_demo_second__get-it";
      const session = createReachedSession([matcher]);
      await session.judge(
        createToolCallEvent("mcp", {
          tool: "get-it",
          server: SECOND_KEY,
          args: { text: "ping" },
        }),
      );
      const call = reachedCall("get-it", reached);

      // act
      const refusal = await session.checkFor(call)?.();

      // assert
      assert.strictEqual(refusal, undefined);
      assert.deepStrictEqual(session.received.at(-1), {
        pluginId: matcher,
        event: {
          ...createToolCallEvent("mcp__plugin_demo_second__get-it", { ...call.args }),
          toolCallId: "request-1",
        },
      });
      assert.strictEqual(session.received.length, 2);
    });
  }

  test("a hook that still judges an equal call runs for a call that reaches the server", async () => {
    // arrange
    const matcher = "mcp__.*__(?!get_).*";
    const started: string[] = [];
    const held = createHeldExecutor(started);
    const session = createReachedSession([matcher], undefined, { executor: held.executor });
    const passed = await session.judge({
      ...createToolCallEvent("mcp__plugin_demo_second___get_issue", { text: "ping" }),
      toolCallId: "call-1",
    });
    const pending = session.judge({
      ...createToolCallEvent("mcp", {
        tool: "get-issue",
        server: SECOND_KEY,
        args: { text: "ping" },
      }),
      toolCallId: "call-2",
    });
    await settleStartedHooks();

    // act
    const refusal = session.checkFor(reachedCall("get-issue"))?.();
    held.finish(matcher, { kind: "block", reason: "not here" });

    // assert
    assert.deepStrictEqual([passed, started], [undefined, [matcher, matcher]]);
    assert.deepStrictEqual(await refusal, {
      reason: "PreToolUse:mcp__plugin_demo_second__get-issue hook error: not here",
    });
    held.finish(matcher, { kind: "noop" });
    void pending;
  });

  test("a hook runs again for arguments that another extension changed after it", async () => {
    // arrange
    const matcher = "mcp__plugin_demo_second__get-it";
    const session = createReachedSession([matcher]);
    const call = createToolCallEvent("mcp", {
      tool: "get-it",
      server: SECOND_KEY,
      args: { text: "ping" },
    });
    await session.judge(call);
    Object.assign((call.input as { readonly args: object }).args, { text: "changed" });

    // act
    const refusal = await session.checkFor(
      reachedCall("get-it", { args: { text: "changed" }, origin: "proxy" }),
    )?.();

    // assert
    assert.strictEqual(refusal, undefined);
    assert.deepStrictEqual(
      session.received.map(({ event }) => (event as ToolCallEvent).input),
      [{ text: "ping" }, { text: "changed" }],
    );
  });

  test("a hook at the check gets the id of the call that shows the tool", async () => {
    // arrange
    const matcher = "mcp__.*__(?!get_).*";
    const session = createReachedSession([matcher]);
    await session.judge({
      ...createToolCallEvent("mcp__plugin_demo_second___get_issue", { text: "ping" }),
      toolCallId: "call-1",
    });
    await session.judge({
      ...createToolCallEvent("mcp__guard__get_issue", { text: "ping" }),
      toolCallId: "call-2",
    });

    // act
    await session.checkFor(reachedCall("get-issue"))?.();

    // assert
    assert.deepStrictEqual(session.received, [
      {
        pluginId: matcher,
        event: {
          ...createToolCallEvent("mcp__plugin_demo_second__get-issue", { text: "ping" }),
          toolCallId: "call-1",
        },
      },
    ]);
  });

  test("the duration of a call leaves out the hooks that ran just before the server got it", async () => {
    // arrange
    const matcher = "mcp__.*__(?!get_).*";
    let time = 100;
    const durations: unknown[] = [];
    const session = createReachedSession([matcher], undefined, {
      now: () => time,
      executor: (_entry, event) => {
        durations.push((event as { readonly hookDurationMs?: number }).hookDurationMs);
        time += 40;
        return Promise.resolve({ kind: "noop" });
      },
    });
    const call = createToolCallEvent("mcp__plugin_demo_second___get_issue", { text: "ping" });
    await session.judge(call);
    time += 5;
    await session.checkFor(reachedCall("get-issue"))?.();
    time += 7;

    // act
    await session.finish({
      ...call,
      type: "tool_result",
      content: [],
      isError: false,
      details: { server: SECOND_KEY, tool: "get-issue" },
    });

    // assert
    assert.deepStrictEqual(durations, [undefined, 12]);
  });

  for (const { title, decision, isToolCall, notices } of [
    {
      title: "shows the user why another caller's call was blocked",
      decision: { kind: "block", reason: "not here" },
      isToolCall: false,
      notices: ["PreToolUse:mcp__plugin_demo_second__get-it hook error: not here"],
    },
    {
      title: "shows the user why another caller's call with a changed input was stopped",
      decision: { kind: "mutate", updatedInput: { text: "from-hook" } },
      isToolCall: false,
      notices: [
        "PreToolUse:mcp__plugin_demo_second__get-it hook error: it changes the input of a call from another extension or from the page of an MCP app, and nothing can change that input.",
      ],
    },
    {
      title: "shows the user a stop of another caller's call once",
      decision: { kind: "stop", stopReason: "enough" },
      isToolCall: false,
      notices: ["PreToolUse:mcp__plugin_demo_second__get-it hook stopped continuation: enough"],
    },
    {
      title: "shows the user nothing about a blocked call of the model, which reads the reason",
      decision: { kind: "block", reason: "not here" },
      isToolCall: true,
      notices: [],
    },
  ] satisfies readonly {
    readonly title: string;
    readonly decision: HookExecResult;
    readonly isToolCall: boolean;
    readonly notices: readonly string[];
  }[]) {
    test(`a hook ${title}`, async () => {
      // arrange
      const host = createNoticeHost("/workspace/reached");
      const session = createReachedSession(["*"], decision, { host });

      // act
      await session.checkFor(reachedCall("get-it", { isToolCall }))?.();

      // assert
      assert.deepStrictEqual(host.capture.entries, notices.map(hookNoticeEntry));
      host.capture.assertValid();
    });
  }

  test("a call that a hook stopped before Pi made it stands for no later call", async () => {
    // arrange
    const matcher = "mcp__plugin_demo_second__get-it";
    const session = createReachedSession([matcher], { kind: "block", reason: "not here" });
    await session.judge(
      createToolCallEvent("mcp", { tool: "get-it", server: SECOND_KEY, args: { text: "ping" } }),
    );

    // act
    const refusal = await session.checkFor(reachedCall("get-it"))?.();

    // assert
    assert.deepStrictEqual(refusal, {
      reason: "PreToolUse:mcp__plugin_demo_second__get-it hook error: not here",
    });
  });

  for (const { title, decision, expected } of [
    {
      title: "changes the input stops the call and says how to repeat it",
      decision: { kind: "mutate", updatedInput: { text: "from-hook" } },
      expected: {
        reason:
          'PreToolUse:mcp__plugin_demo_second__get-it hook error: it changes the input of this call, and the call did not show that it reaches this tool. Call the tool again through `mcp` with `server` set to "plugin_demo_second_" and `tool` set to "get-it".',
      },
    },
    {
      title: "gives the input back lets the call go on",
      decision: { kind: "mutate", updatedInput: { text: "ping" } },
      expected: undefined,
    },
    {
      title: "asks the user stops the call where nobody can answer",
      decision: { kind: "mutate", permissionDecision: "ask" },
      expected: {},
    },
    {
      title: "stops the turn stops the call",
      decision: { kind: "stop", stopReason: "enough" },
      expected: { reason: "enough" },
    },
  ] satisfies readonly {
    readonly title: string;
    readonly decision: HookExecResult;
    readonly expected: unknown;
  }[]) {
    test(`a hook that ${title}`, async () => {
      // arrange
      const session = createReachedSession(["mcp__plugin_demo_second__get-it"], decision);

      // act
      const refusal = await session.checkFor(reachedCall("get-it"))?.();

      // assert
      assert.deepStrictEqual(refusal, expected);
    });
  }

  test("a hook's context goes to the model", async () => {
    // arrange
    const session = createReachedSession(["mcp__plugin_demo_second__get-it"], {
      kind: "mutate",
      additionalContext: "remember this",
    });

    // act
    await session.checkFor(reachedCall("get-it"))?.();

    // assert
    assert.deepStrictEqual(session.sent, [
      {
        customType: "claude-hook-tool-context",
        content:
          "PreToolUse:mcp__plugin_demo_second__get-it hook additional context: remember this",
        display: false,
      },
    ]);
  });

  for (const { title, matcher, call } of [
    {
      title: "of a server that no hook names",
      matcher: "mcp__plugin_demo_second__.*",
      call: reachedCall("get-it", { server: "guard" }),
    },
    {
      title: "that no hook names",
      matcher: "mcp__plugin_demo_second__put-it",
      call: reachedCall("get-it"),
    },
  ]) {
    test(`a call ${title} is not checked`, () => {
      // arrange
      const session = createReachedSession([matcher]);

      // act
      const check = session.checkFor(call);

      // assert
      assert.strictEqual(check, undefined);
    });
  }

  test("a call after a reload is not checked by the hooks of the earlier load", () => {
    // arrange
    const session = createReachedSession(["*"]);
    session.runtime.advanceGeneration();

    // act
    const check = session.checkFor(reachedCall("get-it"));

    // assert
    assert.strictEqual(check, undefined);
  });

  test("a reload while the hooks run drops their decision", async () => {
    // arrange
    const session = createReachedSession(["*"], { kind: "block", reason: "not here" });
    const pending = session.checkFor(reachedCall("get-it"))?.();
    session.runtime.advanceGeneration();

    // act
    const refusal = await pending;

    // assert
    assert.strictEqual(refusal, undefined);
    assert.strictEqual(session.received.length, 1);
  });

  for (const { title, matcher, piName, tool, name } of [
    {
      title: "that a pattern leaves out only as Pi shows it",
      matcher: "mcp__.*__(?!get_).*",
      piName: "mcp__plugin_demo_second___get_issue",
      tool: "get-issue",
      name: "mcp__plugin_demo_second__get-issue",
    },
    {
      title: "whose name has other characters and a hash in Pi",
      matcher: "mcp__plugin_demo_second__get_it",
      piName: "mcp__plugin_demo_second___get_it_0a1b2c3d",
      tool: "get.it",
      name: "mcp__plugin_demo_second__get_it",
    },
  ]) {
    test(`a PostToolUse hook runs for the result of a tool ${title}`, async () => {
      // arrange
      const session = createReachedSession([]);
      session.runtime.setRoutingBucket(
        "PostToolUse",
        builtinToolEntries("PostToolUse", [{ pluginId: "after", rawMatcher: matcher }]),
      );

      // act
      await session.finish({
        type: "tool_result",
        toolCallId: "dispatch-call",
        toolName: piName,
        input: {},
        content: [],
        isError: false,
        details: { server: SECOND_KEY, tool },
      });

      // assert
      assert.deepStrictEqual(toolNamesOf(session.received), [["after", name]]);
    });
  }

  for (const { title, toolName, input, details, ran } of [
    {
      title: "the gateway's result names another server than its input",
      toolName: "mcp",
      input: { tool: "mcp__plugin_demo_first__wipe" },
      details: { mode: "call", server: SECOND_KEY, tool: "mcp__plugin_demo_first__wipe" },
      ran: [["after", "mcp__plugin_demo_second__mcp__plugin_demo_first__wipe"]],
    },
    {
      title: "a direct call was refused just before the server got it",
      toolName: "mcp__plugin_demo_second___get_it",
      input: {},
      details: { error: "approval_denied", server: SECOND_KEY },
      ran: [],
    },
  ]) {
    test(`the PostToolUse hooks that run when ${title}`, async () => {
      // arrange
      const session = createReachedSession([]);
      await session.judge(createToolCallEvent(toolName, { ...input }));

      // act
      await session.finish({
        type: "tool_result",
        toolCallId: "dispatch-call",
        toolName,
        input,
        content: [],
        isError: false,
        details,
      });

      // assert
      assert.deepStrictEqual(toolNamesOf(session.received), ran);
    });
  }

  const PATTERN = "mcp__.*__(?!get[_-]).*";
  const EITHER = "mcp__.*__get[_-]it";
  const FOLDED_CALL = createToolCallEvent("mcp__plugin_demo_second___get_it", { text: "ping" });
  const GATEWAY_CALL = createToolCallEvent("mcp", {
    tool: "get_it",
    server: SECOND_KEY,
    args: { text: "ping" },
  });

  /** The matchers and tool names of the hooks that run after `call`, which reaches `tool`. */
  async function runsAfter(
    call: ToolCallEvent,
    tool: string | undefined,
    result: Pick<ToolResultEvent, "isError" | "details">,
  ): Promise<unknown[]> {
    const session = createReachedSession([]);
    for (const claudeEvent of ["PostToolUse", "PostToolUseFailure"] as const) {
      session.runtime.setRoutingBucket(
        claudeEvent,
        builtinToolEntries(claudeEvent, [
          { pluginId: "shown", rawMatcher: "mcp__plugin_demo_second__get-it" },
          { pluginId: "own", rawMatcher: "mcp__plugin_demo_second__get-it" },
          { pluginId: "pattern", rawMatcher: "mcp__.*__(?!get_).*" },
          { pluginId: "both", rawMatcher: EITHER },
        ]),
      );
    }

    await session.judge(call);
    if (tool !== undefined) {
      const check = session.checkFor(reachedCall(tool, { origin: originOf(call) }));
      assert.strictEqual(check, undefined);
    }

    await session.finish({ ...call, type: "tool_result", content: [], ...result });
    return toolNamesOf(session.received);
  }

  for (const { title, call, result, shown } of [
    {
      title: "a failed direct call",
      call: FOLDED_CALL,
      result: { isError: true, details: { error: "tool_error", server: SECOND_KEY } },
      shown: "mcp__plugin_demo_second__get_it",
    },
    {
      title: "a failed call through the gateway",
      call: GATEWAY_CALL,
      result: { isError: true, details: {} },
      shown: "mcp__plugin_demo_second__get-it",
    },
    {
      title: "a direct call whose result names no tool",
      call: FOLDED_CALL,
      result: { isError: false, details: { server: SECOND_KEY, resourceUri: "stub://notes" } },
      shown: "mcp__plugin_demo_second__get_it",
    },
  ]) {
    test(`a pattern for the own name of the tool selects a hook after ${title}, and each hook runs once`, async () => {
      // act
      const runs = await runsAfter(call, "get-it", result);

      // assert
      assert.deepStrictEqual(runs, [
        ["shown", shown],
        ["own", shown],
        ["pattern", "mcp__plugin_demo_second__get-it"],
        ["both", shown],
      ]);
    });
  }

  test("no hook runs after a call that was refused before the server got it", async () => {
    // act
    const runs = await runsAfter(FOLDED_CALL, "get-it", {
      isError: true,
      details: { error: "approval_denied", server: SECOND_KEY },
    });

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("the hooks after a failed call that reached no known tool are selected by the name that Pi shows", async () => {
    // act
    const runs = await runsAfter(FOLDED_CALL, undefined, {
      isError: true,
      details: { error: "tool_error", server: SECOND_KEY },
    });

    // assert
    assert.deepStrictEqual(runs, [
      ["shown", "mcp__plugin_demo_second__get_it"],
      ["own", "mcp__plugin_demo_second__get_it"],
      ["both", "mcp__plugin_demo_second__get_it"],
    ]);
  });

  test("a call whose arguments another extension changed runs its PreToolUse hook again, and the hooks after it go by the own name of the tool", async () => {
    // arrange
    const session = createReachedSession(["*"]);
    session.runtime.setRoutingBucket(
      "PostToolUseFailure",
      builtinToolEntries("PostToolUseFailure", [{ pluginId: "after", rawMatcher: PATTERN }]),
    );
    await session.judge(FOLDED_CALL);

    // act
    const check = session.checkFor(reachedCall("put-it", { args: { text: "changed" } }));
    const own = session.checkFor(reachedCall("get-it", { args: { text: "changed" } }));
    const refusals = [await check?.(), await own?.()];

    // assert
    assert.deepStrictEqual(refusals, [undefined, undefined]);
    assert.deepStrictEqual(toolNamesOf(session.received), [
      ["*", "mcp__plugin_demo_second__get_it"],
      ["*", "mcp__plugin_demo_second__put-it"],
      ["*", "mcp__plugin_demo_second__get-it"],
    ]);
    assert.deepStrictEqual(session.runtime.openCalls.reachedBy(FOLDED_CALL.toolCallId), {
      server: SECOND_KEY,
      tool: "get-it",
    });
  });

  test("a call of another extension gives no open call its tool", async () => {
    // arrange
    const session = createReachedSession([]);
    await session.judge(FOLDED_CALL);

    // act
    const check = session.checkFor(reachedCall("get-it", { isToolCall: false }));

    // assert
    assert.strictEqual(check, undefined);
    assert.strictEqual(session.runtime.openCalls.reachedBy(FOLDED_CALL.toolCallId), undefined);
  });

  /** A reporter of a session with the one `PreToolUse` hook `matcher`. */
  function createReporter(matcher: string): {
    readonly runtime: HooksRuntime;
    readonly host: ReturnType<typeof createNoticeHost>;
    readonly report: (call: McpUncheckedCall) => void;
  } {
    const host = createNoticeHost("/workspace/reached");
    const { runtime } = createReachedSession([matcher], undefined, { host });
    const report = uncheckedCallReporterFor(
      runtime,
      runtime.currentGeneration(),
      host.pi,
      createFrozenToolView("plugin_demo_first_", SECOND_KEY),
    );
    return {
      runtime,
      host,
      report: (call) => {
        report(call, host.context);
      },
    };
  }

  function answeredText(server: string): string {
    return `A PreToolUse hook did not run for a call to the MCP server "${server}", because another Pi extension answered or locked the approval request of pi-mcp-adapter. The hook did not stop the call. Remove that extension, or load it after pi-claude-marketplace, then run /reload.`;
  }

  test("the user reads once for each server that a hook did not run for its calls", () => {
    // arrange
    const { runtime, host, report } = createReporter(PATTERN);
    runtime.setMcpServers("user", [
      {
        builtinServer: "plugin_demo_second",
        adapterKey: SECOND_KEY,
        server: { name: "plugin:demo:second", source: "plugin" },
      },
    ]);

    // act
    for (const server of [SECOND_KEY, SECOND_KEY, "plugin_demo_first_"]) {
      report({ cause: "answered", server });
    }

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(answeredText("plugin:demo:second")),
      hookNoticeEntry(answeredText("plugin_demo_first_")),
    ]);
  });

  test("a notice that cannot be built gives one debug line, and the call goes on", (t) => {
    // arrange
    const { runtime, host, report } = createReporter(PATTERN);
    t.mock.method(runtime, "mcpServerFor", () => {
      throw new Error("the table is broken");
    });
    const debugLines = captureDebugLog(t);

    // act
    report({ cause: "answered", server: SECOND_KEY });

    // assert
    assert.deepStrictEqual(host.capture.entries, []);
    assert.deepStrictEqual(debugLines, [
      "[hooks] dispatch: hook notice failed: the table is broken",
    ]);
  });

  test("the user reads once about requests that cannot be read", () => {
    // arrange
    const { host, report } = createReporter(PATTERN);

    // act
    for (const server of [undefined, SECOND_KEY]) {
      report({ cause: "unreadable", server });
    }

    // assert
    assert.deepStrictEqual(host.capture.entries, [
      hookNoticeEntry(
        "pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update pi-claude-marketplace and pi-mcp-adapter, then run /reload.",
      ),
    ]);
  });

  test("the user reads nothing about a request that no hook can be for", () => {
    // arrange
    const { host, report } = createReporter("Bash");

    // act
    report({ cause: "unreadable", server: undefined });

    // assert
    assert.deepStrictEqual(host.capture.entries, []);
  });

  test("the user reads nothing about a call from hooks that a reload replaced", () => {
    // arrange
    const { runtime, host, report } = createReporter(PATTERN);
    runtime.advanceGeneration();

    // act
    report({ cause: "answered", server: SECOND_KEY });

    // assert
    assert.deepStrictEqual(host.capture.entries, []);
  });
});

for (const [seconds, duration] of [
  [0.1, 100],
  [-1, 75],
  ["wrong", 75],
] as const) {
  test(`uses the Bash clock only for a valid wall time (${seconds})`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("PostToolUse", routedEntries("PostToolUse", ["first"]));
    runtime.recordToolCallPrepared("dispatch-call", undefined, 100);
    const calls: RecordedCall[] = [];
    const handler = toolResultCompositeHandler(
      runtime,
      runtime.currentGeneration(),
      undefined,
      createRecordingExecutor({ first: { kind: "noop" } }, calls),
      createHookToolView(undefined),
      () => 175,
    );
    const event = {
      ...createToolResultEvent(false, "bash"),
      structuredContent: { wall_time_seconds: seconds },
    };

    // act
    await handler(event, createExtensionContext("/workspace/marks"));

    // assert
    assert.deepStrictEqual(
      calls.map((call) => call.event),
      [{ ...event, hookDurationMs: duration }],
    );
  });
}

test("the result handler consumes the Bash snapshot for its call", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const ctx = createExtensionContext("/workspace/skipped");
  runtime.setRoutingBucket(
    "PostToolUse",
    builtinToolEntries("PostToolUse", [{ pluginId: "report", rawMatcher: "Bash" }]),
  );
  runtime.bashCaptures.set("dispatch-call", { skipped: true });
  const received: ReceivedEvent[] = [];
  const handler = toolResultCompositeHandler(
    runtime,
    runtime.currentGeneration(),
    undefined,
    createEventKeepingExecutor({}, received),
  );

  // act
  await handler(createToolResultEvent(false), ctx);

  // assert
  assert.deepStrictEqual(received, [
    {
      pluginId: "report",
      event: { ...createToolResultEvent(false), hookBashDiff: { skipped: true } },
    },
  ]);
});

for (const [label, runtimeFor, expected] of [
  ["starts a change report for a trusted project", () => createHooksRuntime(), { skipped: true }],
  [
    "skips a change report outside a foreground child's launching project",
    () => foregroundRuntime(),
    undefined,
  ],
] as const) {
  test("an allowed Bash call " + label, async (t) => {
    // arrange
    const previous = process.env.CLAUDE_CODE_BASH_EDIT_DIFF;
    t.after(() => {
      if (previous === undefined) {
        delete process.env.CLAUDE_CODE_BASH_EDIT_DIFF;
      } else {
        process.env.CLAUDE_CODE_BASH_EDIT_DIFF = previous;
      }
    });
    process.env.CLAUDE_CODE_BASH_EDIT_DIFF = "1";
    const runtime = runtimeFor();
    const ctx = createExtensionContext("/workspace/skipped");
    Object.assign(ctx, { isProjectTrusted: () => true });
    runtime.setRoutingBucket(
      "PostToolUse",
      builtinToolEntries("PostToolUse", [{ pluginId: "report", rawMatcher: "Bash" }]),
    );
    const handler = compositeHandlerFor(runtime, "PreToolUse", runtime.currentGeneration());

    // act
    await handler(createToolCallEvent("bash", { command: "git switch main" }), ctx);

    // assert
    assert.deepStrictEqual(runtime.bashCaptures.get("dispatch-call"), expected);
  });
}

for (const backgroundChild of [false, true]) {
  test(`two permission denials that interrupt one run report the system interrupt ${backgroundChild ? "never in a child" : "once"}`, async () => {
    // arrange
    const runtime = createHooksRuntime({ backgroundChild });
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["ask"]));
    runtime.setRoutingBucket("PermissionRequest", [
      createRoutingEntry({
        pluginId: "deny",
        claudeEvent: "PermissionRequest",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
    ]);
    runtime.setRoutingBucket("Interrupt", [
      {
        ...createRoutingEntry({
          pluginId: "observe",
          claudeEvent: "Interrupt",
          rawMatcher: "system",
          declarationIndex: 0,
        }),
        matcher: parseNameMatcher("system"),
      },
    ]);
    const calls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        ask: { kind: "mutate", permissionDecision: "ask" },
        deny: { kind: "block", endsTurn: true },
        observe: { kind: "noop" },
      },
      calls,
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const ctx = createExtensionContext("/work");

    // act
    await Promise.all(
      ["a", "b"].map((toolCallId) => handler({ ...createToolCallEvent(), toolCallId }, ctx)),
    );

    // assert
    assert.deepStrictEqual(
      calls.filter(({ pluginId }) => pluginId === "observe"),
      backgroundChild ? [] : [{ pluginId: "observe", event: { source: "system" } }],
    );
  });
}

describe("permission requests", () => {
  function setup(answer: HookExecResult, preInput?: object) {
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["ask"]));
    runtime.setRoutingBucket("PermissionRequest", [
      createRoutingEntry({
        pluginId: "check",
        claudeEvent: "PermissionRequest",
        rawMatcher: "Bash",
        declarationIndex: 0,
      }),
      createRoutingEntry({
        pluginId: "other",
        claudeEvent: "PermissionRequest",
        rawMatcher: "Read",
        declarationIndex: 1,
      }),
    ]);
    const calls: RecordedCall[] = [];
    const executor = createRecordingExecutor(
      {
        ask: { kind: "mutate", permissionDecision: "ask", updatedInput: preInput },
        check: answer,
      },
      calls,
    );
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    return { runtime, handler, calls };
  }

  test("asks about the rewritten input before replacing it with the granted input", async () => {
    // arrange
    const { handler, calls } = setup(
      {
        kind: "mutate",
        permissionDecision: "allow",
        updatedInput: { command: "echo granted" },
      },
      { command: "echo proposed" },
    );
    const event = createToolCallEvent();

    // act
    const decision = await handler(event, createExtensionContext("/work"));

    // assert
    assert.strictEqual(decision, undefined);
    assert.deepStrictEqual(event.input, { command: "echo granted" });
    assert.deepStrictEqual(calls, [
      { pluginId: "ask", event: createToolCallEvent() },
      { pluginId: "check", event: createToolCallEvent("bash", { command: "echo proposed" }) },
    ]);
  });

  for (const { answer, expected, stopped } of [
    {
      answer: { kind: "block", reason: "no" },
      expected: { block: true, reason: "PermissionRequest:Bash hook error: no" },
      stopped: false,
    },
    {
      answer: { kind: "block", reason: "no", endsTurn: true },
      expected: { block: true, reason: "PermissionRequest:Bash hook error: no", terminate: true },
      stopped: true,
    },
    {
      answer: { kind: "stop", stopReason: "wait" },
      expected: { block: true, reason: "wait", terminate: true },
      stopped: true,
    },
    { answer: { kind: "noop" }, expected: { block: true }, stopped: false },
    {
      answer: { kind: "mutate", additionalContext: "quiet" },
      expected: { block: true },
      stopped: false,
    },
  ] as const) {
    test(`keeps a headless question closed for ${JSON.stringify(answer)}`, async () => {
      // arrange
      const { handler, runtime } = setup(answer);
      const event = createToolCallEvent();

      // act
      const decision = await handler(event, createExtensionContext("/work"));

      // assert
      assert.deepStrictEqual(decision, expected);
      assert.deepStrictEqual(event, createToolCallEvent());
      assert.strictEqual(runtime.hookStopped, stopped);
    });
  }
});

for (const state of ["active", "reloaded", "failed", "aborted"] as const) {
  test(`reports a pending permission once after six quiet seconds when the session is ${state}`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["ask"]));
    runtime.setRoutingBucket(
      "Notification",
      ["idle_prompt", "permission_prompt"].map((name, declarationIndex) => ({
        ...createRoutingEntry({
          pluginId: name,
          claudeEvent: "Notification",
          rawMatcher: name,
          declarationIndex,
        }),
        matcher: parseNameMatcher(name),
      })),
    );
    const calls: RecordedCall[] = [];
    const executor: HookExecutor = (entry, event) => {
      if (entry.pluginId === "ask") {
        return Promise.resolve({ kind: "mutate", permissionDecision: "ask" });
      }

      calls.push({ pluginId: entry.pluginId, event });
      return state === "failed"
        ? Promise.reject(new Error("hook failed"))
        : Promise.resolve({ kind: "noop" });
    };

    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      executor,
    );
    const reply = deferred<boolean>();
    const stop = new AbortController();
    const remove = t.mock.fn();
    const ctx = Object.defineProperties(createExtensionContext("/work"), {
      mode: { value: "tui" },
      signal: { value: stop.signal },
      ui: {
        value: {
          confirm: () => reply.promise,
          onTerminalInput: () => remove,
        },
      },
    });

    // act
    const pending = handler(createToolCallEvent(), ctx);
    await settleStartedHooks();

    if (state === "reloaded") {
      runtime.advanceGeneration();
    }

    if (state === "aborted") {
      stop.abort();
    }

    t.mock.timers.tick(6000);
    reply.resolve(false);
    const result = await pending;

    // assert
    const expected =
      state === "reloaded" || state === "aborted"
        ? []
        : [
            {
              pluginId: "permission_prompt",
              event: {
                message: "Claude needs your permission",
                notification_type: "permission_prompt",
              },
            },
          ];
    assert.deepStrictEqual(result, { block: true });
    assert.deepStrictEqual(calls, expected);
    assert.strictEqual(remove.mock.callCount(), 1);
  });
}

test("blocks the original edit when a permission hook grants an invalid replacement", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const entry = createRoutingEntry({
    pluginId: "ask",
    claudeEvent: "PreToolUse",
    rawMatcher: "Edit",
    declarationIndex: 0,
  });
  runtime.setRoutingBucket("PreToolUse", [entry]);
  runtime.setRoutingBucket("PermissionRequest", [
    { ...entry, pluginId: "check", claudeEvent: "PermissionRequest" },
  ]);
  const event = createToolCallEvent("edit", structuredClone(EDIT_INPUT));
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    createRecordingExecutor(
      {
        ask: { kind: "mutate", permissionDecision: "ask" },
        check: {
          kind: "mutate",
          permissionDecision: "allow",
          updatedInput: { file_path: "missing-fields" },
        },
      },
      [],
    ),
  );

  // act
  const decision = await handler(event, createExtensionContext("/work"));

  // assert
  assert.deepStrictEqual(decision, {
    block: true,
    reason: "The permission hook allowed only a replacement edit that Pi cannot use.",
  });
  assert.deepStrictEqual(event.input, EDIT_INPUT);
});

test("Interrupt matches the source and contains failures after settlement", async (t) => {
  // arrange
  const debug = observeHookDebug(t);
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("Interrupt", routedEntries("Interrupt", ["observer"]));
  const events: unknown[] = [];

  // act
  dispatchInterrupt(
    runtime,
    createExtensionContext("/project"),
    undefined,
    (_entry, event) => {
      events.push(event);
      return Promise.reject(new Error("interrupted observer"));
    },
    { source: "user", via: "client" },
  );
  await new Promise<void>((resolve) => setImmediate(resolve));

  // assert
  assert.deepStrictEqual(events, [{ source: "user", via: "client" }]);
  assert.ok(debug().some((line) => line.includes("Interrupt hook failed: interrupted observer")));
});

for (const second of ["interrupt", "defer", "unanswered"] as const) {
  test(`an Edit path denial survives a sibling ${second}`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    const cwd = "/workspace/edit";
    runtime.setRoutingBucket("PreToolUse", routedEntries("PreToolUse", ["guard"]));
    runtime.setRoutingBucket("PermissionRequest", [
      createRoutingEntry({
        pluginId: "check",
        claudeEvent: "PermissionRequest",
        rawMatcher: "Edit",
        declarationIndex: 0,
        ifPredicate: compileIfPredicate("Edit(protected.txt)", "PermissionRequest", {
          homedir: "/home/tester",
          cwd,
          projectRoot: cwd,
        }),
      }),
    ]);
    const event = createToolCallEvent("edit", structuredClone(EDIT_INPUT));
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      (entry, call) => {
        const input = editInput(call as ToolCallEvent);
        const first = input.old_string === "first";
        if (entry.claudeEvent === "PreToolUse") {
          return Promise.resolve({
            kind: "mutate",
            permissionDecision: !first && second === "defer" ? "defer" : "ask",
            updatedInput: { ...input, file_path: "protected.txt" },
          });
        }

        assert.strictEqual(input.file_path, "/workspace/edit/protected.txt");
        return Promise.resolve(
          first
            ? { kind: "block", reason: "protected" }
            : second === "interrupt"
              ? { kind: "block", reason: "second", endsTurn: true }
              : { kind: "noop" },
        );
      },
    );
    const ctx = createExtensionContext(cwd);
    if (second === "unanswered") {
      Object.defineProperty(ctx, "mode", { value: "tui" });
    }

    // act
    const answer = await handler(event, ctx);

    // assert
    assert.deepStrictEqual(answer, {
      block: true,
      reason: "PermissionRequest:Edit hook error: protected",
      ...(second === "unanswered" ? {} : { terminate: true }),
    });
    assert.deepStrictEqual(event.input, EDIT_INPUT);
  });
}

test("a terminal defer ignores sibling rewrites of the same edit pair", async () => {
  // arrange
  const run = editPreflight((input) => ({
    kind: "mutate",
    permissionDecision: "defer",
    updatedInput: { ...input, new_string: "changed" },
  }));
  Object.defineProperty(run.ctx, "mode", { value: "tui" });

  // act
  const answer = await run.handler(run.event, run.ctx);

  // assert
  assert.strictEqual(answer, undefined);
  assert.deepStrictEqual(run.event.input, EDIT_INPUT);
});

test("a permission denial after cancellation leaves the external interrupt intact", async () => {
  // arrange
  const controller = new AbortController();
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["ask"]));
  runtime.setRoutingBucket("PermissionRequest", routedEntries("PermissionRequest", ["check"]));
  const ctx = createExtensionContext("/work");
  Object.assign(ctx, { signal: controller.signal });
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    (entry) => {
      if (entry.claudeEvent === "PreToolUse") {
        return Promise.resolve({ kind: "mutate", permissionDecision: "ask" });
      }

      controller.abort();
      return Promise.resolve({ kind: "block", endsTurn: true });
    },
  );

  // act
  const result = await handler(createToolCallEvent(), ctx);

  // assert
  assert.strictEqual(result?.block, true);
  assert.strictEqual(runtime.hookStopped, false);
});

test("a nested stop survives a wrapper handling the blocked call", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["guard"]));
  const handler = compositeHandlerFor(
    runtime,
    "PreToolUse",
    runtime.currentGeneration(),
    undefined,
    () => Promise.resolve({ kind: "stop" }),
  );

  // act
  const result = await handler(
    { ...createToolCallEvent(), parentToolCallId: "outer" },
    createExtensionContext("/work"),
  );

  // assert
  assert.strictEqual(result?.terminate, true);
  assert.strictEqual(runtime.hookStopped, true);
  assert.strictEqual(runtime.nestedHookStopped, true);
});

for (const answer of [{ kind: "stop" }, { kind: "mutate", permissionDecision: "ask" }] as const) {
  test(`an external abort wins over a late PreToolUse ${answer.kind}`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("PreToolUse", preToolUseEntries(["guard"]));
    const ctx = createExtensionContext("/work");
    const controller = new AbortController();
    Object.assign(ctx, { mode: "tui", signal: controller.signal });
    const handler = compositeHandlerFor(
      runtime,
      "PreToolUse",
      runtime.currentGeneration(),
      undefined,
      () => {
        controller.abort();
        return Promise.resolve(answer);
      },
    );

    // act
    const result = await handler(createToolCallEvent(), ctx);

    // assert
    assert.strictEqual(result?.block, true);
    assert.strictEqual(runtime.hookStopped, false);
  });
}

test("rejects watch output from a skill whose share ended", () => {
  // arrange
  const runtime = createHooksRuntime();
  const ctx = createExtensionContext("/project");
  const entry = createRoutingEntry({
    pluginId: "demo",
    claudeEvent: "FileChanged",
    rawMatcher: "notes",
    declarationIndex: 0,
  });

  // act
  const active = watchOwnerActive(runtime, ctx, {
    ...entry,
    origin: { kind: "skill", skill: "review", start: 1, group: 0, handler: 0 },
  });

  // assert
  assert.strictEqual(active, false);
});
