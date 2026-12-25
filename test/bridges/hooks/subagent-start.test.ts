import assert from "node:assert/strict";
import test from "node:test";

import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { runSubagentStart } from "../../../extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { HookExecutor } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type {
  ForegroundChild,
  HooksRuntime,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const START = { agentId: "child-session", agentType: "demo:runner" } as const;

function startEntry(pluginId: string, rawMatcher = ""): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId,
    resolvedSource: asAbsolutePluginRoot("/test/plugin-root"),
    claudeEvent: "SubagentStart",
    matcher: parseNameMatcher(rawMatcher),
    rawMatcher,
    handlerDecl: { type: "command", command: `echo ${pluginId}` },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

function runtimeWith(entries: readonly RoutingEntry[], foreground?: ForegroundChild): HooksRuntime {
  const runtime = createHooksRuntime(foreground === undefined ? {} : { foreground });
  runtime.setRoutingBucket("SubagentStart", entries);
  return runtime;
}

interface HookCall {
  readonly pluginId: string;
  readonly event: unknown;
}

// An executor that records each call and answers with the result of the
// plugin it runs, or a noop.
function recordingExecutor(results: Readonly<Record<string, HookExecResult>> = {}): {
  readonly executor: HookExecutor;
  readonly calls: HookCall[];
} {
  const calls: HookCall[] = [];
  const executor: HookExecutor = (entry, event) => {
    calls.push({ pluginId: entry.pluginId, event });
    return Promise.resolve(results[entry.pluginId] ?? { kind: "noop" });
  };

  return { executor, calls };
}

// An RPC context and a Pi API that capture the hook notices the run shows.
function noticeHost(): {
  readonly context: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly capture: ReturnType<typeof createJsonCapture>;
} {
  const capture = createJsonCapture();
  const context = { mode: "rpc" } as unknown as ExtensionContext;
  const pi = { appendEntry: capture.entrySink.appendEntry } as unknown as ExtensionAPI;
  return { context, pi, capture };
}

function noticeTexts(capture: ReturnType<typeof createJsonCapture>): unknown[] {
  return capture.entries.map(({ payload }) => (payload as { readonly text?: unknown }).text);
}

test("HEVT-05: a bucket with no SubagentStart group runs nothing", async () => {
  // arrange
  const runtime = runtimeWith([]);
  const { executor, calls } = recordingExecutor();
  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual({ contexts, calls }, { contexts: [], calls: [] });
});

test("HEVT-08: runs the groups whose matcher fires on the agent type, with the child's two fields", async () => {
  // arrange
  const runtime = runtimeWith([
    startEntry("every"),
    startEntry("pattern", "demo:runner"),
    startEntry("other", "demo:other"),
    startEntry("bare", "runner"),
  ]);
  const { executor, calls } = recordingExecutor();
  const host = noticeHost();

  // act
  await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  const event = { agent_id: "child-session", agent_type: "demo:runner" };
  assert.deepStrictEqual(calls, [
    { pluginId: "every", event },
    { pluginId: "pattern", event },
  ]);
});

test("HEVT-05: gives the hooks' non-empty contexts in routing order", async () => {
  // arrange
  const runtime = runtimeWith([startEntry("first"), startEntry("empty"), startEntry("second")]);
  const { executor } = recordingExecutor({
    first: { kind: "mutate", additionalContext: "first context" },
    empty: { kind: "noop", additionalContext: "" },
    second: { kind: "noop", additionalContext: "second context" },
  });
  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual(contexts, ["first context", "second context"]);
  assert.deepStrictEqual(noticeTexts(host.capture), []);
});

test("HEVT-05: an exit 2 shows its stderr as a hook error and adds no context", async () => {
  // arrange
  const runtime = runtimeWith([startEntry("guard")]);
  const { executor } = recordingExecutor({
    guard: { kind: "block", reason: "not now", fromStderr: true },
  });
  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual(
    { contexts, notices: noticeTexts(host.capture) },
    { contexts: [], notices: ["SubagentStart:demo:runner hook error: [echo guard]: not now"] },
  );
  host.capture.assertValid();
});

test("names the HTTP endpoint in a child stderr notice and suppresses a JSON block", async () => {
  // arrange
  const runtime = runtimeWith([
    {
      ...startEntry("remote"),
      handlerDecl: {
        type: "http",
        url: "https://user:pass@hooks.example/start?key=hidden#private",
      },
    },
    {
      ...startEntry("silent"),
      resolvedSource: asAbsolutePluginRoot("/test/silent"),
      handlerDecl: { type: "http", url: "https://hooks.example/silent" },
    },
  ]);
  const { executor, calls } = recordingExecutor({
    remote: { kind: "block", reason: "not now", fromStderr: true },
    silent: { kind: "block", reason: "ignored" },
  });
  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual(contexts, []);
  assert.deepStrictEqual(noticeTexts(host.capture), [
    "SubagentStart:demo:runner hook error: [https://hooks.example/start]: not now",
  ]);
  const event = { agent_id: "child-session", agent_type: "demo:runner" };
  assert.deepStrictEqual(calls, [
    { pluginId: "remote", event },
    { pluginId: "silent", event },
  ]);
  host.capture.assertValid();
});

test("HEVT-05: a JSON block and a continue false show nothing and write one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([startEntry("blocker"), startEntry("stopper")]);
  const { executor } = recordingExecutor({
    blocker: { kind: "block", reason: "no" },
    stopper: { kind: "stop", stopReason: "halt" },
  });
  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual(
    { contexts, notices: noticeTexts(host.capture), logged },
    {
      contexts: [],
      notices: [],
      logged: ["[hooks] SubagentStart: 2 block or stop answer(s) ignored"],
    },
  );
});

test("D-PG5-10: a hook that failed shows its failure notice and the others still give context", async () => {
  // arrange
  const runtime = runtimeWith([startEntry("failer"), startEntry("speaker")]);
  const { executor } = recordingExecutor({
    failer: { kind: "noop", failure: { kind: "exit", stderr: "boom\n" } },
    speaker: { kind: "noop", additionalContext: "kept" },
  });
  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual(
    { contexts, notices: noticeTexts(host.capture) },
    {
      contexts: ["kept"],
      notices: ["SubagentStart:demo:runner hook error: Failed with non-blocking status code: boom"],
    },
  );
});

test("NFR-2: a notice that fails to show writes a debug line and the run still gives its context", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([startEntry("failer"), startEntry("speaker")]);
  const { executor } = recordingExecutor({
    failer: { kind: "noop", failure: { kind: "exit", stderr: "boom" } },
    speaker: { kind: "noop", additionalContext: "kept" },
  });
  const pi = {
    getCommands: () => [],
    getAllTools: () => [],
    appendEntry: () => {
      throw new Error("entry sink closed");
    },
  } as unknown as ExtensionAPI;

  // act
  const contexts = await runSubagentStart(
    runtime,
    pi,
    { mode: "rpc" } as unknown as ExtensionContext,
    executor,
    START,
  );

  // assert
  assert.deepStrictEqual(
    { contexts, logged },
    {
      contexts: ["kept"],
      logged: ["[hooks] SubagentStart: hook notice failed: entry sink closed"],
    },
  );
});

for (const { title, mainCtx, notices, debug } of [
  {
    title: "shows its notice in the main session",
    mainCtx: { mode: "rpc" },
    notices: ["SubagentStart:demo:runner hook error: Failed with non-blocking status code: boom"],
    debug: [],
  },
  {
    title: "loses its notice when the main session's context is stale",
    mainCtx: {
      get mode(): never {
        throw new Error("main session replaced");
      },
    },
    notices: [],
    debug: ["[hooks] SubagentStart: hook notice failed: main session replaced"],
  },
]) {
  test(`D-FCH-02: a failed start hook of a foreground child ${title}, and the child gets the other hooks' context`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const main = noticeHost();
    const child = noticeHost();
    const mainPi = {
      getAllTools: () => [],
      getCommands: () => [],
      appendEntry: main.capture.entrySink.appendEntry,
    } as unknown as ExtensionAPI;
    const runtime = runtimeWith([startEntry("failer"), startEntry("speaker")], {
      root: { sessionId: "main-session", transcriptPath: "" },
      projectFolder: "/workspace",
      claudeAgent: () => undefined,
      host: () => ({ pi: mainPi, ctx: mainCtx as unknown as ExtensionContext }),
      isOpen: () => true,
      marks: { started: false, ended: false },
      ended: new AbortController().signal,
    });
    const { executor } = recordingExecutor({
      failer: { kind: "noop", failure: { kind: "exit", stderr: "boom" } },
      speaker: { kind: "noop", additionalContext: "kept" },
    });

    // act
    const contexts = await runSubagentStart(runtime, child.pi, child.context, executor, START);

    // assert
    assert.deepStrictEqual(
      {
        contexts,
        main: noticeTexts(main.capture),
        child: noticeTexts(child.capture),
        logged,
      },
      { contexts: ["kept"], main: notices, child: [], logged: debug },
    );
  });
}

test("HEVT-05: a run whose bridge generation went stale gives no context and shows nothing", async () => {
  // arrange
  const runtime = runtimeWith([startEntry("late")]);
  const executor: HookExecutor = () => {
    runtime.advanceGeneration();
    return Promise.resolve({ kind: "noop", additionalContext: "late context" });
  };

  const host = noticeHost();

  // act
  const contexts = await runSubagentStart(runtime, host.pi, host.context, executor, START);

  // assert
  assert.deepStrictEqual(
    { contexts, notices: noticeTexts(host.capture) },
    { contexts: [], notices: [] },
  );
});
