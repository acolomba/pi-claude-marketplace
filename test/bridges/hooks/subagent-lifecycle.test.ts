import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import { takeAgentBinding } from "../../../extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts";
import { readSessionHeaderId } from "../../../extensions/pi-claude-marketplace/bridges/hooks/child-root-session.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { createSubagentLifecycle } from "../../../extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts";
import { WORKFLOW_STATUS_READER } from "../../../extensions/pi-claude-marketplace/bridges/hooks/workflow-status.ts";
import {
  parseMatcher,
  parseNameMatcher,
} from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { HookExecutor } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type {
  ChildMarks,
  ChildReports,
  HooksRuntime,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  AgentToolCheck,
  SubagentLifecycle,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts";
import type {
  WorkflowChildRow,
  WorkflowStatus,
  WorkflowStatusReader,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/workflow-status.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolExecutionUpdateEvent,
  ToolResultEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

const CALL = { agent: "demo:plain", task: "Secret task text." } as const;

const OWN_TOOL = {
  agentTool: (piName: string) =>
    Promise.resolve(piName === "subagent" || piName.startsWith("subagent_")),
} satisfies AgentToolCheck;

type ChildEvent = "SubagentStart" | "SubagentStop" | "StopFailure";

function hookEntry(pluginId: string, claudeEvent: ChildEvent, rawMatcher = ""): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId,
    resolvedSource: asAbsolutePluginRoot("/test/plugin-root"),
    claudeEvent,
    matcher: parseNameMatcher(rawMatcher),
    rawMatcher,
    handlerDecl: { type: "command", command: `echo ${pluginId}` },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

// A runtime whose two child buckets each hold one hook that records its runs.
function childRuntime(options: { readonly childReports?: ChildReports } = {}): HooksRuntime {
  const runtime = createHooksRuntime(options);
  runtime.setRoutingBucket("SubagentStart", [hookEntry("starter", "SubagentStart")]);
  runtime.setRoutingBucket("SubagentStop", [hookEntry("stopper", "SubagentStop")]);
  return runtime;
}

interface HookRun {
  readonly pluginId: string;
  readonly event: unknown;
}

// An executor that records each run and answers with the result of the
// plugin it runs, or a noop.
function recordingExecutor(results: Readonly<Record<string, HookExecResult>> = {}): {
  readonly executor: HookExecutor;
  readonly runs: HookRun[];
} {
  const runs: HookRun[] = [];
  const executor: HookExecutor = (entry, event) => {
    runs.push({ pluginId: entry.pluginId, event });
    return Promise.resolve(results[entry.pluginId] ?? { kind: "noop" });
  };

  return { executor, runs };
}

// An RPC context and a Pi API that capture the hook notices a run shows.
function noticeHost(): {
  readonly context: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly capture: ReturnType<typeof createJsonCapture>;
} {
  const capture = createJsonCapture();
  const context = { mode: "rpc" } as unknown as ExtensionContext;
  const pi = {
    getCommands: () => [],
    getAllTools: () => [],
    appendEntry: capture.entrySink.appendEntry,
  } as unknown as ExtensionAPI;
  return { context, pi, capture };
}

function noticeTexts(capture: ReturnType<typeof createJsonCapture>): unknown[] {
  return capture.entries.map(({ payload }) => (payload as { readonly text?: unknown }).text);
}

async function sessionDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "subagent-lifecycle-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

// A child's session file whose header names `id`.
async function sessionFile(directory: string, id: string): Promise<string> {
  const file = path.join(directory, `${id}.jsonl`);
  await writeFile(file, `${JSON.stringify({ type: "session", id })}\n`, "utf8");
  return file;
}

function update(
  toolCallId: string,
  fields: {
    readonly agent?: string;
    readonly sessionFile?: string;
    readonly totals?: Readonly<Record<string, unknown>>;
    readonly ending?: Readonly<Record<string, unknown>>;
  },
  args: unknown = CALL,
): ToolExecutionUpdateEvent {
  return {
    type: "tool_execution_update",
    toolCallId,
    toolName: "subagent",
    args,
    partialResult: {
      content: [{ type: "text", text: "(running...)" }],
      details: {
        mode: "single",
        results: [{ agent: fields.agent, task: "[prompt redacted]", ...fields.ending }],
        progress: [
          { sessionFile: fields.sessionFile, durationMs: 1200, toolCount: 2, ...fields.totals },
        ],
      },
    },
  };
}

function result(toolCallId: string, details: unknown, isError = false): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId,
    toolName: "subagent",
    input: { ...CALL },
    content: [{ type: "text", text: "Secret final output." }],
    isError,
    details,
  };
}

function completed(
  file: string | undefined,
  finalOutput: unknown = "Secret final output.",
): unknown {
  return {
    mode: "single",
    results: [{ agent: "demo:plain", task: "[prompt redacted]", sessionFile: file, finalOutput }],
  };
}

function lifecycleOf(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  executor: HookExecutor,
  tools: AgentToolCheck = OWN_TOOL,
  isBackgroundRun?: (runId: string) => boolean,
  readHeaderId?: (file: string) => Promise<string | undefined>,
  statusReader?: WorkflowStatusReader,
): SubagentLifecycle {
  return createSubagentLifecycle(
    runtime,
    runtime.currentGeneration(),
    pi,
    tools,
    executor,
    isBackgroundRun,
    readHeaderId === undefined && statusReader === undefined
      ? undefined
      : {
          readHeaderId: readHeaderId ?? readSessionHeaderId,
          statusReader: statusReader ?? WORKFLOW_STATUS_READER,
        },
  );
}

const START_EVENT = { agent_id: "child-1", agent_type: "demo:plain" } as const;

// A check that proves every tool of pi-subagents its own.
const OWN_TOOLS = {
  agentTool: (piName: string) =>
    Promise.resolve(piName === "subagent" || piName.startsWith("subagent_")),
} satisfies AgentToolCheck;

const LAUNCH = { workflowRunId: "call-0", key: "task-1", ...CALL } as const;

describe("onUpdate", () => {
  test("D-RG4-02: an update of pi-subagents' own subagent_launch call starts no child", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, OWN_TOOLS);

    // act
    await lifecycle.onUpdate(
      {
        ...update("call-1", { agent: "demo:plain", sessionFile: file }, LAUNCH),
        toolName: "subagent_launch",
      },
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-05: an update that names the agent and a readable session file runs SubagentStart once", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
  });

  test("HEVT-05: two overlapping updates of one call start the child once", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    const snapshot = update("call-1", { agent: "demo:plain", sessionFile: file });

    // act
    await Promise.all([
      lifecycle.onUpdate(snapshot, host.context),
      lifecycle.onUpdate(snapshot, host.context),
    ]);

    // assert
    assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
  });

  test("HEVT-05: a header that does not read gives the claim back, so the next update starts the child", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const directory = await sessionDirectory(t);
    const file = path.join(directory, "child-1.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    const snapshot = update("call-1", { agent: "demo:plain", sessionFile: file });
    await lifecycle.onUpdate(snapshot, host.context);
    const runsBeforeHeader = [...runs];
    await sessionFile(directory, "child-1");

    // act
    await lifecycle.onUpdate(snapshot, host.context);

    // assert
    assert.deepStrictEqual(runsBeforeHeader, []);
    assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the session header of tool call call-1 did not read",
    ]);
  });

  test("HEVT-05: an update that names no session file starts nothing until a later update names it", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain" }), host.context);
    const runsBeforeFile = [...runs];

    // act
    await lifecycle.onUpdate(update("call-1", { sessionFile: file }), host.context);

    // assert
    assert.deepStrictEqual(runsBeforeFile, []);
    assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
  });

  for (const { label, toolName, args, tools } of [
    { label: "another tool", toolName: "bash", args: CALL, tools: OWN_TOOL },
    {
      label: "a workflow call",
      toolName: "subagent",
      args: { tasks: [CALL] },
      tools: OWN_TOOL,
    },
    {
      label: "another extension's subagent tool",
      toolName: "subagent",
      args: CALL,
      tools: { agentTool: () => Promise.resolve(false) } satisfies AgentToolCheck,
    },
  ]) {
    test(`HEVT-07: an update of ${label} starts no child`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, tools);

      // act
      await lifecycle.onUpdate(
        { ...update("call-1", { agent: "demo:plain", sessionFile: file }, args), toolName },
        host.context,
      );

      // assert
      assert.deepStrictEqual(runs, []);
    });
  }

  test("HEVT-05: the observer runs in a pi-subagents child too", async (t) => {
    // arrange
    const previous = process.env.PI_SUBAGENT_CHILD;
    t.after(() => {
      if (previous === undefined) {
        delete process.env.PI_SUBAGENT_CHILD;
      } else {
        process.env.PI_SUBAGENT_CHILD = previous;
      }
    });
    process.env.PI_SUBAGENT_CHILD = "1";
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
  });

  test("D-RG4-04: a SubagentStart context cannot reach a foreground child and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor } = recordingExecutor({
      starter: { kind: "noop", additionalContext: "Use the house style." },
    });
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: 1 additionalContext value(s) cannot reach the foreground child of tool call call-1",
    ]);
    assert.deepStrictEqual(noticeTexts(host.capture), []);
  });

  test("NFR-2: an update whose tool check fails writes one debug line naming the call and the failure class", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const tools = {
      agentTool: () => Promise.reject(new TypeError("Secret task text.")),
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, tools);

    // act
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain" }), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the update of tool call call-1 failed (TypeError)",
    ]);
  });

  test("NFR-2: a rejection that is not an Error is named by its type", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const tools = {
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a rejection that is not an Error is the case
      agentTool: () => Promise.reject("Secret task text."),
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, tools);

    // act
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain" }), host.context);

    // assert
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the update of tool call call-1 failed (string)",
    ]);
  });

  test("HEVT-05: an update that resumes after a later bridge load runs no hook", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const tools = {
      agentTool: () => {
        runtime.advanceGeneration();
        return Promise.resolve(true);
      },
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(runtime, host.pi, executor, tools);

    // act
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-05: a bridge load during the header read keeps the child from starting", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const captured = runtime.currentGeneration();
    let reads = 0;
    t.mock.method(runtime, "currentGeneration", () => {
      reads += 1;
      return reads === 1 ? captured : captured + 1;
    });
    const lifecycle = createSubagentLifecycle(runtime, captured, host.pi, OWN_TOOL, executor);

    // act
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });
});

describe("beforeToolResult", () => {
  test("HEVT-06: the result runs SubagentStop after the start with the child's fields and stop_hook_active false", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "stopper",
        event: {
          agent_id: "child-1",
          agent_type: "demo:plain",
          stop_hook_active: false,
          last_assistant_message: "Secret final output.",
          agent_transcript_path: file,
        },
      },
    ]);
  });

  test("HEVT-07: a result with no update before it starts the child, then stops it", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file, 7)), host.context);

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "stopper",
        event: {
          agent_id: "child-1",
          agent_type: "demo:plain",
          stop_hook_active: false,
          agent_transcript_path: file,
        },
      },
    ]);
  });

  test("HEVT-07: a result that holds asyncId runs nothing and forgets the call", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain" }), host.context);

    // act
    await lifecycle.beforeToolResult(
      result("call-1", { mode: "single", results: [], asyncId: "run-1" }),
      host.context,
    );
    await lifecycle.onUpdate(update("call-1", { sessionFile: file }), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a failed result runs no SubagentStop", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
  });

  test("HEVT-07: a result whose child header never reads runs neither event and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = path.join(await sessionDirectory(t), "missing.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the session header of tool call call-1 did not read",
    ]);
  });

  test("HEVT-07: a result that names no child runs nothing and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", "not details"), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStop: the result of tool call call-1 names no child",
    ]);
  });

  test("HEVT-05: two calls at once keep their children apart by tool call id", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const first = await sessionFile(directory, "child-1");
    const second = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: first }),
      host.context,
    );
    await lifecycle.onUpdate(
      update("call-2", { agent: "demo:other", sessionFile: second }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-2", completed(second, "two")), host.context);
    await lifecycle.beforeToolResult(result("call-1", completed(first, "one")), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId, event }) => [pluginId, (event as { agent_id: string }).agent_id]),
      [
        ["starter", "child-1"],
        ["starter", "child-2"],
        ["stopper", "child-2"],
        ["stopper", "child-1"],
      ],
    );
  });

  test("HEVT-07: the 65th call drops the oldest with one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-0", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );
    for (let index = 1; index <= 64; index += 1) {
      await lifecycle.onUpdate(update(`call-${index}`, { agent: "demo:plain" }), host.context);
    }

    // act
    await lifecycle.beforeToolResult(result("call-0", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "starter", "stopper"],
    );
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: dropped the oldest foreground call of 64",
    ]);
  });

  test("HEVT-07: a new update moves its call last, so the 65th call drops the call idle longest", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-0", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );
    for (let index = 1; index <= 63; index += 1) {
      await lifecycle.onUpdate(update(`call-${index}`, { agent: "demo:plain" }), host.context);
    }

    await lifecycle.onUpdate(
      update("call-0", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // act
    await lifecycle.onUpdate(update("call-64", { agent: "demo:plain" }), host.context);
    await lifecycle.beforeToolResult(result("call-0", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: dropped the oldest foreground call of 64",
    ]);
  });

  test("HEVT-07: a workflow update moves its call last, so the cap keeps the launch of a live workflow call", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.beforeToolResult(launchResult("call-0", "task-1"), host.context);
    for (let index = 1; index <= 63; index += 1) {
      await lifecycle.onUpdate(update(`call-${index}`, { agent: "demo:plain" }), host.context);
    }

    await lifecycle.onUpdate(
      childrenUpdate("call-0", [workflowChild("task-1", { running: false })]),
      host.context,
    );

    // act
    await lifecycle.onUpdate(update("call-64", { agent: "demo:plain" }), host.context);
    await lifecycle.onUpdate(
      childrenUpdate("call-0", [endedChild("task-1", "completed", file)]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
  });

  test("HEVT-08: a SubagentStop group whose matcher does not fire on the agent type does not run", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("SubagentStop", [
      hookEntry("named", "SubagentStop", "demo:plain"),
      hookEntry("bare", "SubagentStop", "plain"),
    ]);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["named"],
    );
  });

  test("D-CPL7-07: a completed child leaves one debug count and a warning for each SubagentStop block", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("SubagentStop", [
      hookEntry("blocker", "SubagentStop"),
      hookEntry("exiter", "SubagentStop"),
      hookEntry("stopper", "SubagentStop"),
      hookEntry("speaker", "SubagentStop"),
      hookEntry("quiet", "SubagentStop"),
    ]);
    const { executor } = recordingExecutor({
      blocker: { kind: "block", reason: "Add a summary line." },
      exiter: { kind: "block", reason: "fix it", fromStderr: true },
      stopper: { kind: "stop", stopReason: "halt" },
      speaker: { kind: "noop", additionalContext: "Secret hook output." },
      quiet: { kind: "noop", additionalContext: "" },
    });
    const host = noticeHost();
    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStop: 4 block, stop, or context answer(s) cannot reach the foreground child of tool call call-1",
    ]);
    assert.deepStrictEqual(noticeTexts(host.capture), [
      "SubagentStop:demo:plain hook could not block because the subagent had already finished\nAdd a summary line.",
      "SubagentStop:demo:plain hook could not block because the subagent had already finished\n[echo exiter]: fix it",
    ]);
  });

  test("HEVT-06: a SubagentStop systemMessage and failure show under the child's label", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("SubagentStop", [
      hookEntry("speaker", "SubagentStop"),
      hookEntry("failer", "SubagentStop"),
    ]);
    const { executor } = recordingExecutor({
      speaker: { kind: "noop", systemMessage: "Child done." },
      failer: { kind: "noop", failure: { kind: "exit", stderr: "boom" } },
    });
    const host = noticeHost();
    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(noticeTexts(host.capture), [
      "SubagentStop:demo:plain says: Child done.",
      "SubagentStop:demo:plain hook error: Failed with non-blocking status code: boom",
    ]);
  });

  test("HEVT-06: an empty SubagentStop bucket runs nothing at the result", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("SubagentStart", [hookEntry("starter", "SubagentStart")]);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
  });

  test("HEVT-07: a result of another tool runs nothing", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.beforeToolResult(
      { ...result("call-1", completed(file)), toolName: "bash" },
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  // The details are those that pi-subagents returns for an accepted steer of a
  // background run and for the resume of a child, which continues it as a new
  // background run.
  for (const { toolName, details } of [
    {
      toolName: "subagent_steer",
      details: {
        mode: "management",
        results: [],
        steering: {
          requestId: "steer-1",
          state: "pending",
          deliveryStatus: "queued",
          sourceRunId: "run-1",
          targets: [{ index: 0, state: "pending" }],
        },
      },
    },
    {
      toolName: "subagent_resume",
      details: {
        mode: "single",
        runId: "run-2",
        results: [],
        asyncId: "run-2",
        asyncDir: "/tmp/pi-subagents/async/run-2",
      },
    },
  ]) {
    test(`D-RG4-02: the result of a ${toolName} call that names one child runs no event and writes no debug line`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, OWN_TOOLS);

      // act
      const facts = await lifecycle.beforeToolResult(
        {
          ...result("call-1", details),
          toolName,
          input: { id: "run-1", message: "Secret message." },
        },
        host.context,
      );

      // assert
      assert.deepStrictEqual(facts, {});
      assert.deepStrictEqual(runs, []);
      assert.deepStrictEqual(logged, []);
    });
  }

  test("D-RG4-02: a result of pi-subagents' own subagent_launch call runs nothing and gives no fact", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, OWN_TOOLS);

    // act
    const facts = await lifecycle.beforeToolResult(
      { ...result("call-1", completed(file)), toolName: "subagent_launch", input: { ...LAUNCH } },
      host.context,
    );

    // assert
    assert.deepStrictEqual(facts, {});
    assert.deepStrictEqual(runs, []);
  });

  test("NFR-2: a result whose tool check fails writes one debug line naming the call and the failure class", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const tools = {
      agentTool: () => Promise.reject(new RangeError("Secret final output.")),
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, tools);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(undefined)), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStop: the result of tool call call-1 failed (RangeError)",
    ]);
  });

  test("HEVT-06: a result that arrives after a later bridge load runs no hook", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const tools = {
      agentTool: () => {
        runtime.advanceGeneration();
        return Promise.resolve(true);
      },
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(runtime, host.pi, executor, tools);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-06: a bridge load during the start keeps SubagentStop from running", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const host = noticeHost();
    const runtime = childRuntime();
    const runs: string[] = [];
    const executor: HookExecutor = (entry) => {
      runs.push(entry.pluginId);
      runtime.advanceGeneration();
      return Promise.resolve({ kind: "noop" });
    };

    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(runs, ["starter"]);
  });

  test("HEVT-06: a bridge load during the SubagentStop hooks shows nothing", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const host = noticeHost();
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("SubagentStop", [hookEntry("speaker", "SubagentStop")]);
    const executor: HookExecutor = () => {
      runtime.advanceGeneration();
      return Promise.resolve({ kind: "noop", systemMessage: "Child done." });
    };

    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(noticeTexts(host.capture), []);
  });
});

describe("the facts of a child (HMAT-01)", () => {
  test("HMAT-01: gives the child's id and the totals of its last update", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );
    await lifecycle.onUpdate(
      update("call-1", { totals: { durationMs: 3400, toolCount: 5 } }),
      host.context,
    );

    // act
    const facts = await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(facts, {
      hookAgentId: "child-1",
      hookAgentDurationMs: 3400,
      hookAgentToolCount: 5,
    });
  });

  test("HMAT-01: a later update without valid totals keeps the totals before it", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );
    await lifecycle.onUpdate(
      update("call-1", { totals: { durationMs: -1, toolCount: 2.5 } }),
      host.context,
    );
    await lifecycle.onUpdate(
      update("call-1", { totals: { durationMs: "3400", toolCount: Number.MAX_SAFE_INTEGER + 1 } }),
      host.context,
    );

    // act
    const facts = await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(facts, {
      hookAgentId: "child-1",
      hookAgentDurationMs: 1200,
      hookAgentToolCount: 2,
    });
  });

  test("HMAT-01: the result's own progress gives the totals when no update came", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    const details = {
      mode: "single",
      results: [{ agent: "demo:plain", sessionFile: file, finalOutput: "Done." }],
      progress: [{ durationMs: 800, toolCount: 1 }],
    };

    // act
    const facts = await lifecycle.beforeToolResult(result("call-1", details), host.context);

    // assert
    assert.deepStrictEqual(facts, {
      hookAgentId: "child-1",
      hookAgentDurationMs: 800,
      hookAgentToolCount: 1,
    });
  });

  test("HMAT-01: a result with no update and no readable header gives no fact", async (t) => {
    // arrange
    const file = path.join(await sessionDirectory(t), "missing.jsonl");
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    const facts = await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(facts, {});
  });

  test("HMAT-01: a result that names no child keeps the totals of its updates", async () => {
    // arrange
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(update("call-1", {}), host.context);

    // act
    const facts = await lifecycle.beforeToolResult(
      result("call-1", { mode: "single" }),
      host.context,
    );

    // assert
    assert.deepStrictEqual(facts, { hookAgentDurationMs: 1200, hookAgentToolCount: 2 });
  });

  for (const { label, event, tools } of [
    {
      label: "a background launch",
      event: result("call-1", { mode: "single", asyncId: "run-1" }),
      tools: OWN_TOOL,
    },
    { label: "a failed call", event: result("call-1", {}, true), tools: OWN_TOOL },
    {
      label: "another tool",
      event: { ...result("call-1", {}), toolName: "bash" } as ToolResultEvent,
      tools: OWN_TOOL,
    },
    {
      label: "a tool check that fails",
      event: result("call-1", {}),
      tools: {
        agentTool: () => Promise.reject(new Error("x")),
      } satisfies AgentToolCheck,
    },
  ]) {
    test(`HMAT-01: ${label} gives no fact`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, tools);
      await lifecycle.onUpdate(
        update("call-1", { agent: "demo:plain", sessionFile: file }),
        host.context,
      );

      // act
      const facts = await lifecycle.beforeToolResult(event, host.context);

      // assert
      assert.deepStrictEqual(facts, {});
    });
  }
});

// A runtime whose child buckets and StopFailure bucket each hold one hook.
function failureRuntime(): HooksRuntime {
  const runtime = childRuntime();
  runtime.setRoutingBucket("StopFailure", [hookEntry("failure", "StopFailure")]);
  return runtime;
}

const FAILED_UPDATE = {
  agent: "demo:plain",
  ending: { exitCode: 1, error: " 400: Secret detail \n" },
};

describe("a failed child (HEVT-07)", () => {
  test("HEVT-07: a failed call of a started child runs StopFailure with the child's identity and no SubagentStop", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { ...FAILED_UPDATE, sessionFile: file }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "failure",
        event: {
          error: "unknown",
          error_details: "400: Secret detail",
          last_assistant_message: "400: Secret detail",
          agent_id: "child-1",
          agent_type: "demo:plain",
        },
      },
    ]);
    assert.deepStrictEqual(logged, []);
  });

  test("HEVT-07: a failed call whose child never started starts it first", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const file = path.join(directory, "child-1.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { ...FAILED_UPDATE, sessionFile: file }),
      host.context,
    );
    await sessionFile(directory, "child-1");

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "failure"],
    );
  });

  test("HEVT-07: a failure with no error text is unknown and has no last message", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: file }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(runs.at(-1), {
      pluginId: "failure",
      event: { error: "unknown", agent_id: "child-1", agent_type: "demo:plain" },
    });
  });

  test("HEVT-07: a failure whose child header never reads runs no hook", async (t) => {
    // arrange
    const file = path.join(await sessionDirectory(t), "missing.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { ...FAILED_UPDATE, sessionFile: file }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a failure with no update before it names no child and runs no hook", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStop: the result of tool call call-1 names no child",
    ]);
  });

  for (const flag of ["stopped", "interrupted", "detached"]) {
    for (const isError of [false, true]) {
      test(`HEVT-07: a ${flag} child runs no end event when its call ${isError ? "fails" : "returns"}`, async (t) => {
        // arrange
        const file = await sessionFile(await sessionDirectory(t), "child-1");
        const { executor, runs } = recordingExecutor();
        const host = noticeHost();
        const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
        await lifecycle.onUpdate(
          update("call-1", { agent: "demo:plain", sessionFile: file, ending: { [flag]: true } }),
          host.context,
        );

        // act
        const facts = await lifecycle.beforeToolResult(
          result("call-1", isError ? {} : completed(file), isError),
          host.context,
        );

        // assert
        assert.deepStrictEqual(
          { runs: runs.map(({ pluginId }) => pluginId), facts },
          { runs: ["starter"], facts: {} },
        );
      });
    }
  }

  test("HEVT-07: a result that shows its child detached runs no SubagentStop", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    const details = {
      mode: "single",
      results: [{ agent: "demo:plain", sessionFile: file, detached: true }],
    };

    // act
    await lifecycle.beforeToolResult(result("call-1", details), host.context);

    // assert
    // D-FCH-04: the child ran, so its missing start runs at the result.
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
  });

  test("HEVT-07: a flag that is not true does not halt the child", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", {
        agent: "demo:plain",
        sessionFile: file,
        ending: { stopped: false, interrupted: "yes", detached: 1 },
      }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
  });

  test("HEVT-07: two failed calls at once keep their children apart", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const first = await sessionFile(directory, "child-1");
    const second = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { ...FAILED_UPDATE, sessionFile: first }),
      host.context,
    );
    await lifecycle.onUpdate(
      update("call-2", { agent: "demo:other", sessionFile: second, ending: { error: "429" } }),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-2", {}, true), host.context);
    await lifecycle.beforeToolResult(result("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(
      runs
        .filter(({ pluginId }) => pluginId === "failure")
        .map(({ event }) => {
          const { error, agent_id } = event as { error: string; agent_id: string };
          return [agent_id, error];
        }),
      [
        ["child-2", "rate_limit"],
        ["child-1", "unknown"],
      ],
    );
  });

  test("HEVT-07: a bridge load during the start runs no StopFailure", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const host = noticeHost();
    const runtime = failureRuntime();
    const ran: string[] = [];
    const executor: HookExecutor = (entry) => {
      ran.push(entry.pluginId);
      runtime.advanceGeneration();
      return Promise.resolve({ kind: "noop" });
    };

    const lifecycle = lifecycleOf(runtime, host.pi, executor);

    // act
    await lifecycle.beforeToolResult(
      {
        ...result("call-1", { results: [{ agent: "demo:plain", sessionFile: file }] }),
        isError: true,
      },
      host.context,
    );

    // assert
    assert.deepStrictEqual(ran, ["starter"]);
  });
});

const WORKFLOW_CALL = {
  tasks: [{ agent: "demo:plain", task: "Secret task text." }],
  async: false,
} as const;

// A row of a workflow update's `workflowChildren`; a row with `activity`
// runs in the parent's process.
function workflowChild(
  childId: string,
  fields: { readonly agent?: string; readonly sessionFile?: string; readonly running?: false },
): Readonly<Record<string, unknown>> {
  return {
    childId,
    state: "running",
    runId: `run-${childId}`,
    agent: fields.agent,
    sessionFile: fields.sessionFile,
    ...(fields.running === false ? {} : { activity: { toolCount: 1, durationMs: 900 } }),
  };
}

function workflowUpdate(toolCallId: string, details: unknown): ToolExecutionUpdateEvent {
  return {
    type: "tool_execution_update",
    toolCallId,
    toolName: "subagent",
    args: WORKFLOW_CALL,
    partialResult: { content: [{ type: "text", text: "(running...)" }], details },
  };
}

function childrenUpdate(
  toolCallId: string,
  children: readonly Readonly<Record<string, unknown>>[],
): ToolExecutionUpdateEvent {
  return workflowUpdate(toolCallId, {
    mode: "workflow",
    results: [],
    workflowChildren: { version: 1, children },
  });
}

function workflowResult(toolCallId: string, details: unknown, isError = false): ToolResultEvent {
  return { ...result(toolCallId, details, isError), input: WORKFLOW_CALL };
}

// A `results` entry of a workflow's result for the child of key `workflowKey`.
function childResult(
  workflowKey: string,
  file: string | undefined,
  ending: Readonly<Record<string, unknown>> = {},
): Readonly<Record<string, unknown>> {
  return {
    workflowKey,
    agent: "demo:plain",
    exitCode: 0,
    sessionFile: file,
    finalOutput: `Secret output of ${workflowKey}.`,
    ...ending,
  };
}

function finished(results: readonly unknown[]): unknown {
  return { mode: "workflow", results };
}

function stopEvent(agentId: string, file: string, workflowKey: string): unknown {
  return {
    agent_id: agentId,
    agent_type: "demo:plain",
    stop_hook_active: false,
    last_assistant_message: `Secret output of ${workflowKey}.`,
    agent_transcript_path: file,
  };
}

describe("a workflow child (HEVT-07)", () => {
  test("HEVT-07: an in-process child starts once at the update whose header reads and stops at its result entry", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    const snapshot = childrenUpdate("call-1", [
      workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
    ]);
    await Promise.all([
      lifecycle.onUpdate(snapshot, host.context),
      lifecycle.onUpdate(snapshot, host.context),
    ]);
    await lifecycle.onUpdate(snapshot, host.context);

    // act
    const facts = await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      { pluginId: "stopper", event: stopEvent("child-1", file, "task-1") },
    ]);
    assert.deepStrictEqual(facts, {});
  });

  test("HEVT-07: a child that shows activity before its header reads starts at its result entry", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild("task-1", { agent: "demo:plain" })]),
      host.context,
    );
    const runsBeforeResult = [...runs];

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runsBeforeResult, []);
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
  });

  for (const { label, update: snapshot, tools } of [
    {
      label: "a child that never shows activity",
      update: (file: string) =>
        childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file, running: false }),
        ]),
      tools: OWN_TOOL,
    },
    {
      label: "a child row with no key",
      update: (file: string) =>
        childrenUpdate("call-1", [
          { ...workflowChild("task-1", { agent: "demo:plain", sessionFile: file }), childId: 7 },
        ]),
      tools: OWN_TOOL,
    },
    {
      label: "a child of an update that names no children",
      update: () =>
        workflowUpdate("call-1", { mode: "workflow", workflowChildren: { children: {} } }),
      tools: OWN_TOOL,
    },
    {
      label: "a child of another extension's subagent tool",
      update: (file: string) =>
        childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
        ]),
      tools: { agentTool: () => Promise.resolve(false) } satisfies AgentToolCheck,
    },
  ]) {
    test(`HEVT-07: ${label} is never started, even at its result entry`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(childRuntime(), host.pi, executor, tools);
      await lifecycle.onUpdate(snapshot(file), host.context);

      // act
      await lifecycle.beforeToolResult(
        workflowResult("call-1", finished([childResult("task-1", file)])),
        host.context,
      );

      // assert
      assert.deepStrictEqual(runs, []);
    });
  }

  test("HEVT-07: two children of one call keep their entries apart by key", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const first = await sessionFile(directory, "child-1");
    const second = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: first }),
        workflowChild("task-2", { agent: "demo:plain", sessionFile: second }),
      ]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(
      workflowResult(
        "call-1",
        finished([childResult("task-2", second), childResult("task-1", first)]),
      ),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs.filter(({ pluginId }) => pluginId === "stopper").map(({ event }) => event),
      [stopEvent("child-1", first, "task-1"), stopEvent("child-2", second, "task-2")],
    );
    assert.deepStrictEqual(runs.filter(({ pluginId }) => pluginId === "starter").length, 2);
  });

  test("HEVT-07: two workflows at once keep children of one key apart by tool call id", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const first = await sessionFile(directory, "child-1");
    const second = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: first }),
      ]),
      host.context,
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-2", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: second }),
      ]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-2", finished([childResult("task-1", second)])),
      host.context,
    );
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", first)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId, event }) => [pluginId, (event as { agent_id: string }).agent_id]),
      [
        ["starter", "child-1"],
        ["starter", "child-2"],
        ["stopper", "child-2"],
        ["stopper", "child-1"],
      ],
    );
  });

  for (const { label, ending, failure } of [
    {
      label: "an error",
      ending: { error: " 400: Secret detail \n" },
      failure: {
        error: "unknown",
        error_details: "400: Secret detail",
        last_assistant_message: "400: Secret detail",
      },
    },
    { label: "a non-zero exit code", ending: { exitCode: 1 }, failure: { error: "unknown" } },
    { label: "a time-out", ending: { timedOut: true }, failure: { error: "unknown" } },
  ]) {
    test(`HEVT-07: a result entry with ${label} runs StopFailure with the child's identity and no SubagentStop`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
        ]),
        host.context,
      );

      // act
      await lifecycle.beforeToolResult(
        workflowResult("call-1", finished([childResult("task-1", file, ending)])),
        host.context,
      );

      // assert
      assert.deepStrictEqual(runs, [
        { pluginId: "starter", event: START_EVENT },
        {
          pluginId: "failure",
          event: { ...failure, agent_id: "child-1", agent_type: "demo:plain" },
        },
      ]);
    });
  }

  for (const flag of ["stopped", "interrupted", "detached"]) {
    test(`HEVT-07: a result entry that shows its child ${flag} runs no end event`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
        ]),
        host.context,
      );

      // act
      await lifecycle.beforeToolResult(
        workflowResult(
          "call-1",
          finished([childResult("task-1", file, { [flag]: true, error: "Secret stop." })]),
        ),
        host.context,
      );

      // assert
      assert.deepStrictEqual(
        runs.map(({ pluginId }) => pluginId),
        ["starter"],
      );
    });
  }

  test("HEVT-07: a started child with no result entry runs no end event and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(workflowResult("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStop: the result of tool call call-1 holds no entry of a workflow child",
    ]);
  });

  test("HEVT-07: a child whose header never reads runs neither event and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = path.join(await sessionDirectory(t), "missing.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild("task-1", { agent: "demo:plain" })]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the session header of tool call call-1 did not read",
    ]);
  });

  test("HEVT-07: a workflow result that holds asyncId runs nothing and forgets the children", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const file = path.join(directory, "child-1.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );
    await sessionFile(directory, "child-1");

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", {
        ...(finished([childResult("task-1", file)]) as object),
        asyncId: "run-1",
      }),
      host.context,
    );
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: each of the 70 children of one workflow starts once and ends once, and a stale running row starts no ended child again", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const directory = await sessionDirectory(t);
    const children = await Promise.all(
      Array.from({ length: 70 }, async (_, index) => ({
        childId: `task-${index}`,
        file: await sessionFile(directory, `child-${index}`),
      })),
    );
    const running = children.map(({ childId, file }) =>
      workflowChild(childId, { agent: "demo:plain", sessionFile: file }),
    );
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(childrenUpdate("call-1", running), host.context);
    await lifecycle.onUpdate(
      childrenUpdate(
        "call-1",
        children.slice(0, 65).map(({ childId, file }) => endedChild(childId, "completed", file)),
      ),
      host.context,
    );

    // act
    await lifecycle.onUpdate(childrenUpdate("call-1", running.slice(0, 1)), host.context);
    await lifecycle.beforeToolResult(
      workflowResult(
        "call-1",
        finished(children.map(({ childId, file }) => childResult(childId, file))),
      ),
      host.context,
    );

    // assert
    const agentsOf = (pluginId: string): string[] =>
      runs
        .filter((run) => run.pluginId === pluginId)
        .map(({ event }) => String((event as { readonly agent_id?: unknown }).agent_id))
        .sort();
    const expected = children.map(({ file }) => path.basename(file, ".jsonl")).sort();
    assert.deepStrictEqual(
      { starts: agentsOf("starter"), stops: agentsOf("stopper") },
      { starts: expected, stops: expected },
    );
    assert.deepStrictEqual(
      logged.filter((line) => line.includes("dropped")),
      [],
    );
  });

  test("HEVT-07: the 65th call drops a workflow call that has no result with all its children", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const directory = await sessionDirectory(t);
    const first = await sessionFile(directory, "child-1");
    const second = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-0", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: first }),
        workflowChild("task-2", { agent: "demo:plain", sessionFile: second }),
      ]),
      host.context,
    );
    for (let index = 1; index <= 64; index += 1) {
      await lifecycle.onUpdate(update(`call-${index}`, { agent: "demo:plain" }), host.context);
    }

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-0", [
        endedChild("task-1", "completed", first),
        endedChild("task-2", "completed", second),
      ]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "starter"],
    );
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: dropped the oldest foreground call of 64",
    ]);
  });

  test("HEVT-07: a workflow update that resumes after a later bridge load runs no hook", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const tools = {
      agentTool: () => {
        runtime.advanceGeneration();
        return Promise.resolve(true);
      },
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(runtime, host.pi, executor, tools);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a workflow result after a later bridge load runs no hook", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const lifecycle = lifecycleOf(runtime, host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );
    runtime.advanceGeneration();

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
  });

  test("HEVT-07: a bridge load during a workflow child's start at its result keeps SubagentStop from running", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const host = noticeHost();
    const runtime = childRuntime();
    const ran: string[] = [];
    const executor: HookExecutor = (entry) => {
      ran.push(entry.pluginId);
      runtime.advanceGeneration();
      return Promise.resolve({ kind: "noop" });
    };

    const lifecycle = lifecycleOf(runtime, host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild("task-1", { agent: "demo:plain" })]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(ran, ["starter"]);
  });

  test("HEVT-07: a child whose run id the bus announced is never started, even with activity", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      (runId) => runId === "run-task-1",
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a started child whose result entry names a run the bus announced runs no end event", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      (runId) => runId === "run-late",
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        { ...workflowChild("task-1", { agent: "demo:plain", sessionFile: file }), runId: 7 },
      ]),
      host.context,
    );

    // act
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file, { runId: "run-late" })])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
  });
});

// A child's session file whose header names `id` and whose last entry is an
// assistant message with `fields`.
async function endedSessionFile(
  directory: string,
  id: string,
  fields: Readonly<Record<string, unknown>>,
): Promise<string> {
  const file = await sessionFile(directory, id);
  const entry = { type: "message", message: { role: "assistant", ...fields } };
  await writeFile(file, `${JSON.stringify(entry)}\n`, { encoding: "utf8", flag: "a" });
  return file;
}

const ANSWERED = { content: [{ type: "text", text: "Secret answer." }], stopReason: "stop" };
const FAILED = { content: [], stopReason: "error", errorMessage: "400: Secret detail" };

// The row of an update that shows `childId` in the end state `state`, as
// pi-subagents sends it: no agent and no activity.
function endedChild(
  childId: string,
  state: string,
  file: string,
): Readonly<Record<string, unknown>> {
  return { childId, state, runId: `run-${childId}`, sessionFile: file };
}

describe("a workflow child that ends at an update (HEVT-07)", () => {
  test("HEVT-07: the child of a subagent_workflow call starts once at its update and stops once at its end row", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    const call = {
      toolName: "subagent_workflow",
      args: { script: "return 1;", async: false },
    } as const;
    await lifecycle.onUpdate(
      {
        ...childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
        ]),
        ...call,
      },
      host.context,
    );
    const runsAtStart = runs.map(({ pluginId }) => pluginId);
    await lifecycle.onUpdate(
      { ...childrenUpdate("call-1", [endedChild("task-1", "completed", file)]), ...call },
      host.context,
    );
    const runsAtEnd = runs.map(({ pluginId }) => pluginId);

    // act
    await lifecycle.beforeToolResult(
      {
        ...workflowResult("call-1", finished([childResult("task-1", file)])),
        toolName: call.toolName,
        input: call.args,
      },
      host.context,
    );

    // assert
    assert.deepStrictEqual(runsAtStart, ["starter"]);
    assert.deepStrictEqual(runsAtEnd, ["starter", "stopper"]);
    assert.strictEqual(runs.length, 2);
  });

  test("HEVT-07: a completed row runs SubagentStop at once with the last assistant text of the child's session file", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild("task-1", "completed", file)]),
      host.context,
    );
    const runsAtUpdate = [...runs];
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult("task-1", file)])),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runsAtUpdate, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "stopper",
        event: {
          agent_id: "child-1",
          agent_type: "demo:plain",
          stop_hook_active: false,
          agent_transcript_path: file,
          last_assistant_message: "Secret answer.",
        },
      },
    ]);
    assert.deepStrictEqual(runs, runsAtUpdate);
  });

  test("HEVT-07: a failed row runs StopFailure with the error of the child's session file, and the failed workflow's result runs nothing", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", FAILED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild("task-1", "failed", file)]),
      host.context,
    );
    await lifecycle.beforeToolResult(workflowResult("call-1", {}, true), host.context);

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "failure",
        event: {
          error: "unknown",
          error_details: "400: Secret detail",
          last_assistant_message: "400: Secret detail",
          agent_id: "child-1",
          agent_type: "demo:plain",
        },
      },
    ]);
    assert.deepStrictEqual(logged, []);
  });

  for (const state of ["paused", "stopped", "rejected", "detached"]) {
    test(`HEVT-07: a ${state} row runs no end event, at the update or at the result`, async (t) => {
      // arrange
      const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
        ]),
        host.context,
      );

      // act
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [endedChild("task-1", state, file)]),
        host.context,
      );
      await lifecycle.beforeToolResult(
        workflowResult("call-1", finished([childResult("task-1", file)])),
        host.context,
      );

      // assert
      assert.deepStrictEqual(
        runs.map(({ pluginId }) => pluginId),
        ["starter"],
      );
    });
  }

  test("HEVT-07: two end rows at once and a later running row end the child once", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    const running = childrenUpdate("call-1", [
      workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
    ]);
    const ended = childrenUpdate("call-1", [endedChild("task-1", "completed", file)]);
    await lifecycle.onUpdate(running, host.context);

    // act
    await Promise.all([
      lifecycle.onUpdate(ended, host.context),
      lifecycle.onUpdate(ended, host.context),
    ]);
    await lifecycle.onUpdate(running, host.context);

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
  });

  test("HEVT-07: an end row during the child's start ends it after its SubagentStart hooks finish", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const steps: string[] = [];
    const executor: HookExecutor = async (entry) => {
      steps.push(`${entry.pluginId} begins`);
      await new Promise((resolve) => setImmediate(resolve));
      steps.push(`${entry.pluginId} ends`);
      return { kind: "noop" };
    };

    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await Promise.all([
      lifecycle.onUpdate(
        childrenUpdate("call-1", [
          workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
        ]),
        host.context,
      ),
      lifecycle.onUpdate(
        childrenUpdate("call-1", [endedChild("task-1", "completed", file)]),
        host.context,
      ),
    ]);

    // assert
    assert.deepStrictEqual(steps, [
      "starter begins",
      "starter ends",
      "stopper begins",
      "stopper ends",
    ]);
  });

  test("HEVT-07: a completed row retries a pending read that missed the session header", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const readHeaderId = t.mock.fn(readSessionHeaderId);
    let release = (): void => undefined;
    const pending = new Promise<undefined>((resolve) => {
      release = () => {
        resolve(undefined);
      };
    });
    const reading = new Promise<void>((resolve) => {
      readHeaderId.mock.mockImplementationOnce(() => {
        resolve();
        return pending;
      });
    });
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      undefined,
      readHeaderId,
    );
    const running = lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: file }),
      ]),
      host.context,
    );
    await reading;

    // act
    const ended = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild("task-1", "completed", file)]),
      host.context,
    );
    release();
    await Promise.all([running, ended]);

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "stopper",
        event: {
          ...START_EVENT,
          stop_hook_active: false,
          agent_transcript_path: file,
          last_assistant_message: "Secret answer.",
        },
      },
    ]);
  });

  test("HEVT-07: an end row whose session file holds no assistant message leaves the text and the error out", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const first = await sessionFile(directory, "child-1");
    const second = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild("task-1", { agent: "demo:plain", sessionFile: first }),
        workflowChild("task-2", { agent: "demo:plain", sessionFile: second }),
      ]),
      host.context,
    );

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        endedChild("task-1", "completed", first),
        endedChild("task-2", "failed", second),
      ]),
      host.context,
    );

    // assert: the two ends run at once, so the order of their runs is not fixed
    assert.deepStrictEqual(
      runs
        .filter(({ pluginId }) => pluginId !== "starter")
        .sort((left, right) => left.pluginId.localeCompare(right.pluginId)),
      [
        {
          pluginId: "failure",
          event: { error: "unknown", agent_id: "child-2", agent_type: "demo:plain" },
        },
        {
          pluginId: "stopper",
          event: {
            agent_id: "child-1",
            agent_type: "demo:plain",
            stop_hook_active: false,
            agent_transcript_path: first,
          },
        },
      ],
    );
  });

  test("HEVT-07: a child first seen in an end row is not followed", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild("task-1", "completed", file)]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a bridge load during the start at an end row keeps SubagentStop from running", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const host = noticeHost();
    const runtime = childRuntime();
    const ran: string[] = [];
    const executor: HookExecutor = (entry) => {
      ran.push(entry.pluginId);
      runtime.advanceGeneration();
      return Promise.resolve({ kind: "noop" });
    };

    const lifecycle = lifecycleOf(runtime, host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild("task-1", { agent: "demo:plain" })]),
      host.context,
    );

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild("task-1", "completed", file)]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(ran, ["starter"]);
  });
});

// An executor that records when each run begins and ends, and holds each run
// of the plugin `held` open until `release` is called. `begun` settles when a
// held run begins. `readHeaderId` reads a session header and records the read
// first, so a start that does not wait shows in `steps` before `begun`
// settles: its read follows the update with no file read in between, while
// the held run begins only after the end has read the child's last message.
function heldExecutor(held: string): {
  readonly executor: HookExecutor;
  readonly steps: string[];
  readonly begun: Promise<void>;
  readonly release: () => void;
  readonly readHeaderId: (file: string) => Promise<string | undefined>;
} {
  const steps: string[] = [];
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let begin = (): void => undefined;
  const begun = new Promise<void>((resolve) => {
    begin = resolve;
  });
  const executor: HookExecutor = async (entry, event) => {
    const step = `${entry.pluginId} ${String((event as { readonly agent_id?: unknown }).agent_id)}`;
    steps.push(`${step} begins`);
    if (entry.pluginId === held) {
      begin();
      await gate;
    }

    steps.push(`${step} ends`);
    return { kind: "noop" };
  };

  return {
    executor,
    steps,
    begun,
    release: () => {
      release();
    },
    readHeaderId: (file) => {
      steps.push(`header ${path.basename(file, ".jsonl")} read`);
      return readSessionHeaderId(file);
    },
  };
}

const LEFT = "task-1";
const RIGHT = "task-2";

describe("the order of a workflow's children (HEVT-07)", () => {
  test("HEVT-07: a later child starts only after an earlier child's SubagentStop hooks finish", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const left = await endedSessionFile(directory, "child-1", ANSWERED);
    const right = await sessionFile(directory, "child-2");
    const { executor, steps, begun, release, readHeaderId } = heldExecutor("stopper");
    const host = noticeHost();
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      undefined,
      readHeaderId,
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
      host.context,
    );
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "completed", left)]),
      host.context,
    );

    // act
    const starting = lifecycle.onUpdate(
      childrenUpdate("call-1", [
        endedChild(LEFT, "completed", left),
        workflowChild(RIGHT, { agent: "demo:plain", sessionFile: right }),
      ]),
      host.context,
    );
    await begun;
    const whileHeld = [...steps];
    release();
    await Promise.all([ending, starting]);

    // assert
    assert.deepStrictEqual(whileHeld, [
      "header child-1 read",
      "starter child-1 begins",
      "starter child-1 ends",
      "stopper child-1 begins",
    ]);
    assert.deepStrictEqual(steps.slice(whileHeld.length), [
      "stopper child-1 ends",
      "header child-2 read",
      "starter child-2 begins",
      "starter child-2 ends",
    ]);
  });

  for (const order of ["the end row first", "the running row first"]) {
    test(`HEVT-07: one update that ends a child and starts the next, with ${order}, starts the next after the end`, async (t) => {
      // arrange
      const directory = await sessionDirectory(t);
      const left = await endedSessionFile(directory, "child-1", ANSWERED);
      const right = await sessionFile(directory, "child-2");
      const { executor, steps, begun, release, readHeaderId } = heldExecutor("stopper");
      const host = noticeHost();
      const lifecycle = lifecycleOf(
        childRuntime(),
        host.pi,
        executor,
        OWN_TOOL,
        undefined,
        readHeaderId,
      );
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
        host.context,
      );
      const rows = [
        endedChild(LEFT, "completed", left),
        workflowChild(RIGHT, { agent: "demo:plain", sessionFile: right }),
      ];

      // act
      const update = lifecycle.onUpdate(
        childrenUpdate("call-1", order === "the end row first" ? rows : rows.reverse()),
        host.context,
      );
      await begun;
      const whileHeld = [...steps];
      release();
      await update;

      // assert
      assert.deepStrictEqual(whileHeld, [
        "header child-1 read",
        "starter child-1 begins",
        "starter child-1 ends",
        "stopper child-1 begins",
      ]);
      assert.deepStrictEqual(steps.slice(whileHeld.length), [
        "stopper child-1 ends",
        "header child-2 read",
        "starter child-2 begins",
        "starter child-2 ends",
      ]);
    });
  }

  test("HEVT-07: the starts that two ends ask for in one update wait for no end", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const left = path.join(directory, "child-1.jsonl");
    const right = path.join(directory, "child-2.jsonl");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        workflowChild(LEFT, { agent: "demo:plain", sessionFile: left }),
        workflowChild(RIGHT, { agent: "demo:plain", sessionFile: right }),
      ]),
      host.context,
    );
    await endedSessionFile(directory, "child-1", ANSWERED);
    await endedSessionFile(directory, "child-2", ANSWERED);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        endedChild(LEFT, "completed", left),
        endedChild(RIGHT, "completed", right),
      ]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(
      runs
        .map(({ pluginId, event }) => `${pluginId} ${(event as { agent_id: string }).agent_id}`)
        .sort(),
      ["starter child-1", "starter child-2", "stopper child-1", "stopper child-2"],
    );
  });

  test("HEVT-07: an end whose StopFailure hooks are held keeps the next child waiting until they finish", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const left = await endedSessionFile(directory, "child-1", FAILED);
    const right = await sessionFile(directory, "child-2");
    const { executor, steps, begun, release, readHeaderId } = heldExecutor("failure");
    const host = noticeHost();
    const lifecycle = lifecycleOf(
      failureRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      undefined,
      readHeaderId,
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
      host.context,
    );
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "failed", left)]),
      host.context,
    );

    // act
    const starting = lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(RIGHT, { agent: "demo:plain", sessionFile: right })]),
      host.context,
    );
    await begun;
    const whileHeld = [...steps];
    release();
    await Promise.all([ending, starting]);

    // assert
    assert.deepStrictEqual(whileHeld, [
      "header child-1 read",
      "starter child-1 begins",
      "starter child-1 ends",
      "failure child-1 begins",
    ]);
    assert.deepStrictEqual(steps.slice(whileHeld.length), [
      "failure child-1 ends",
      "header child-2 read",
      "starter child-2 begins",
      "starter child-2 ends",
    ]);
  });

  test("HEVT-07: an end whose hooks reject still lets the next child start", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const directory = await sessionDirectory(t);
    const left = await endedSessionFile(directory, "child-1", ANSWERED);
    const right = await sessionFile(directory, "child-2");
    const runs: string[] = [];
    const executor: HookExecutor = (entry) => {
      runs.push(entry.pluginId);
      return entry.pluginId === "stopper"
        ? Promise.reject(new Error("held"))
        : Promise.resolve({ kind: "noop" });
    };

    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
      host.context,
    );

    // act
    await Promise.all([
      lifecycle.onUpdate(
        childrenUpdate("call-1", [endedChild(LEFT, "completed", left)]),
        host.context,
      ),
      lifecycle.onUpdate(
        childrenUpdate("call-1", [
          workflowChild(RIGHT, { agent: "demo:plain", sessionFile: right }),
        ]),
        host.context,
      ),
    ]);

    // assert
    assert.deepStrictEqual(runs, ["starter", "stopper", "starter"]);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the update of tool call call-1 failed (Error)",
    ]);
  });

  test("HEVT-07: a bridge load while the next child waits keeps its SubagentStart from running", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const left = await endedSessionFile(directory, "child-1", ANSWERED);
    const right = await sessionFile(directory, "child-2");
    const { executor, steps, begun, release, readHeaderId } = heldExecutor("stopper");
    const host = noticeHost();
    const runtime = childRuntime();
    const lifecycle = lifecycleOf(runtime, host.pi, executor, OWN_TOOL, undefined, readHeaderId);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
      host.context,
    );
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "completed", left)]),
      host.context,
    );
    const starting = lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(RIGHT, { agent: "demo:plain", sessionFile: right })]),
      host.context,
    );
    await begun;

    // act
    runtime.advanceGeneration();
    release();
    await Promise.all([ending, starting]);

    // assert
    assert.deepStrictEqual(steps, [
      "header child-1 read",
      "starter child-1 begins",
      "starter child-1 ends",
      "stopper child-1 begins",
      "stopper child-1 ends",
      "header child-2 read",
    ]);
  });

  test("HEVT-07: a child of another workflow call starts while an end of the first is held", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const left = await endedSessionFile(directory, "child-1", ANSWERED);
    const other = await sessionFile(directory, "child-2");
    const { executor, steps, release } = heldExecutor("stopper");
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
      host.context,
    );
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "completed", left)]),
      host.context,
    );

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-2", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: other })]),
      host.context,
    );
    const whileHeld = [...steps];
    release();
    await ending;

    // assert
    assert.deepStrictEqual(whileHeld.slice(-2), ["starter child-2 begins", "starter child-2 ends"]);
  });
});

// A `tool_call` event of the tool `toolName` that the call `parent` made.
function nestedCall(toolName: string, parent?: string): ToolCallEvent {
  return {
    type: "tool_call",
    toolCallId: `${parent ?? "call-9"}/1`,
    toolName,
    input: { workflowRunId: "call-1", key: RIGHT },
    ...(parent === undefined ? {} : { parentToolCallId: parent }),
  } as unknown as ToolCallEvent;
}

describe("beforeLaunch (HEVT-07)", () => {
  for (const [pattern, ifKind, expected] of [
    ["*", "match-all", true],
    ["Agent", "agent-call", true],
    ["Task", "match-all", true],
    ["^Task$", "match-all", true],
    ["^Bash$", "match-all", false],
    ["Bash", "match-all", false],
    ["missing", "match-all", false],
    ["*", "no-call", false],
  ] as const) {
    test(`requests an id for a matching Agent hook only (${pattern}, ${ifKind})`, async () => {
      // arrange
      const runtime = childRuntime();
      const lifecycle = lifecycleOf(runtime, noticeHost().pi, recordingExecutor().executor);
      runtime.setRoutingBucket("PostToolUse", [
        {
          ...hookEntry("after", "SubagentStop"),
          claudeEvent: "PostToolUse",
          matcher: parseMatcher(pattern),
          ifPredicate: { kind: ifKind },
        },
      ]);
      const one = { agent: "reviewer" };
      const many = { tasks: [{}], async: true };

      // act
      for (const input of [one, many]) {
        await lifecycle.beforeLaunch({ ...nestedCall("subagent"), input });
      }

      // assert
      assert.deepStrictEqual(one, { agent: "reviewer" });
      assert.strictEqual(takeAgentBinding(one), expected);
      assert.strictEqual(takeAgentBinding(many), false);
    });
  }

  test("HEVT-07: a subagent_launch call waits for the end in progress of its workflow call, and only that call's", async (t) => {
    // arrange
    const left = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, steps, begun, release } = heldExecutor("stopper");
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: left })]),
      host.context,
    );
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "completed", left)]),
      host.context,
    );

    // act
    const waits = [
      lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1")),
      lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-2")),
      lifecycle.beforeLaunch(nestedCall("subagent_launch")),
      lifecycle.beforeLaunch(nestedCall("bash", "call-1")),
    ];
    const launched = waits[0]?.then(() => [...steps]);
    await begun;
    release();
    await ending;

    // assert
    assert.deepStrictEqual(
      waits.map((wait) => wait !== undefined),
      [true, false, false, false],
    );
    assert.deepStrictEqual((await launched)?.at(-1), "stopper child-1 ends");
    assert.strictEqual(lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1")), undefined);
  });
});

// The result of the `subagent_launch` call that the workflow call `parent`
// made for its child `key`.
function launchResult(
  parent: string | undefined,
  key: string,
  fields: { readonly agent?: string; readonly isError?: boolean } = { agent: "demo:plain" },
): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: `${parent ?? "call-9"}/${key}`,
    toolName: "subagent_launch",
    input: {
      workflowRunId: "run-workflow",
      key,
      ...(fields.agent === undefined ? {} : { agent: fields.agent }),
    },
    content: [{ type: "text", text: "Records approval for a workflow child launch." }],
    isError: fields.isError ?? false,
    details: { task: "Secret task text." },
    ...(parent === undefined ? {} : { parentToolCallId: parent }),
  } as unknown as ToolResultEvent;
}

describe("a launched workflow child that no running row showed (HEVT-07)", () => {
  for (const [state, ending, last] of [
    ["completed", "stopper", ANSWERED],
    ["failed", "failure", FAILED],
  ] as const) {
    test(`HEVT-07: a launched child whose first row is ${state} starts and runs ${ending === "stopper" ? "SubagentStop" : "StopFailure"} at that row`, async (t) => {
      // arrange
      const file = await endedSessionFile(await sessionDirectory(t), "child-1", last);
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
      await lifecycle.beforeToolResult(launchResult("call-1", "task-1"), host.context);

      // act
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [{ ...endedChild("task-1", state, file), runId: "run-task-1" }]),
        host.context,
      );

      // assert
      assert.deepStrictEqual(
        runs.map(({ pluginId, event }) => [
          pluginId,
          (event as { readonly agent_id?: unknown }).agent_id,
          (event as { readonly agent_type?: unknown }).agent_type,
        ]),
        [
          ["starter", "child-1", "demo:plain"],
          [ending, "child-1", "demo:plain"],
        ],
      );
    });
  }

  test("HEVT-07: a launched child whose first row names a background run runs no event in the main session", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(
      failureRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      (runId) => runId === "run-task-1",
    );
    await lifecycle.beforeToolResult(launchResult("call-1", "task-1"), host.context);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        { ...endedChild("task-1", "completed", file), runId: "run-task-1" },
      ]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a launched child whose first end row names no run runs no event", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
    await lifecycle.beforeToolResult(launchResult("call-1", "task-1"), host.context);
    const { runId: _runId, ...row } = endedChild("task-1", "completed", file);

    // act
    await lifecycle.onUpdate(childrenUpdate("call-1", [row]), host.context);

    // assert
    assert.deepStrictEqual(runs, []);
  });

  const unrecorded: readonly (readonly [string, ToolResultEvent])[] = [
    [
      "a blocked or refused launch",
      launchResult("call-1", "task-1", { agent: "demo:plain", isError: true }),
    ],
    ["a launch that no workflow call made", launchResult(undefined, "task-1")],
    ["a launch that names no agent", launchResult("call-1", "task-1", {})],
    ["a launch with an empty agent", launchResult("call-1", "task-1", { agent: "" })],
    [
      "a launch with no key",
      {
        ...launchResult("call-1", "task-1"),
        input: { agent: "demo:plain" },
      },
    ],
    [
      "a launch whose agent is not a string",
      {
        ...launchResult("call-1", "task-1"),
        input: { key: "task-1", agent: 1 },
      },
    ],
  ];
  for (const [label, launch] of unrecorded) {
    test(`HEVT-07: ${label} lets no first end row start its child`, async (t) => {
      // arrange
      const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor);
      await lifecycle.beforeToolResult(launch, host.context);

      // act
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [
          { ...endedChild("task-1", "completed", file), runId: "run-task-1" },
        ]),
        host.context,
      );

      // assert
      assert.deepStrictEqual(runs, []);
    });
  }

  test("D-RG4-01: a launch of a subagent_launch tool that is not pi-subagents' own lets no first end row start its child", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const tools = { agentTool: (piName: string) => Promise.resolve(piName === "subagent") };
    const lifecycle = lifecycleOf(failureRuntime(), host.pi, executor, tools);
    await lifecycle.beforeToolResult(launchResult("call-1", "task-1"), host.context);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        { ...endedChild("task-1", "completed", file), runId: "run-task-1" },
      ]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: a launch whose result arrives after a bridge load is not recorded", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = failureRuntime();
    const tools = {
      agentTool: (piName: string) => {
        runtime.advanceGeneration();
        return OWN_TOOL.agentTool(piName);
      },
    };
    const lifecycle = lifecycleOf(runtime, host.pi, executor, tools);
    await lifecycle.beforeToolResult(launchResult("call-1", "task-1"), host.context);
    const next = lifecycleOf(runtime, host.pi, executor);

    // act
    await next.onUpdate(
      childrenUpdate("call-1", [
        { ...endedChild("task-1", "completed", file), runId: "run-task-1" },
      ]),
      host.context,
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [
        { ...endedChild("task-1", "completed", file), runId: "run-task-1" },
      ]),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("HEVT-07: the next launch of the workflow call waits for the end of a launched child that no running row showed", async (t) => {
    // arrange
    const left = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, steps, begun, release } = heldExecutor("stopper");
    const host = noticeHost();
    const lifecycle = lifecycleOf(childRuntime(), host.pi, executor);
    await lifecycle.beforeToolResult(launchResult("call-1", LEFT), host.context);
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [{ ...endedChild(LEFT, "completed", left), runId: `run-${LEFT}` }]),
      host.context,
    );

    // act
    const launched = lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1"))?.then(() => {
      steps.push("launch approved");
    });
    await begun;
    release();
    await Promise.all([ending, launched]);

    // assert
    assert.deepStrictEqual(steps, [
      "starter child-1 begins",
      "starter child-1 ends",
      "stopper child-1 begins",
      "stopper child-1 ends",
      "launch approved",
    ]);
  });

  test("HEVT-07: a launched child that no row showed starts and ends at its results entry", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const file = await sessionFile(directory, "child-1");
    const runner = await sessionFile(directory, "child-2");
    const loose = await sessionFile(directory, "child-3");
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      OWN_TOOL,
      (runId) => runId === "run-task-2",
    );
    for (const key of ["task-1", "task-2", "task-3", "task-4"]) {
      await lifecycle.beforeToolResult(launchResult("call-1", key), host.context);
    }

    // act
    await lifecycle.beforeToolResult(
      workflowResult(
        "call-1",
        finished([
          { ...childResult("task-1", file), runId: "run-task-1" },
          { ...childResult("task-2", runner), runId: "run-task-2" },
          childResult("task-3", loose),
        ]),
      ),
      host.context,
    );

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: { agent_id: "child-1", agent_type: "demo:plain" } },
      { pluginId: "stopper", event: stopEvent("child-1", file, "task-1") },
    ]);
  });
});

const RUN_DIRECTORY = "/runs/workflow-1";

// The result of pi-subagents' own workflow call `toolCallId` that started
// its workflow in the background, in the run directory `RUN_DIRECTORY`.
function backgroundResult(toolCallId: string): ToolResultEvent {
  return {
    ...workflowResult(toolCallId, {
      mode: "workflow",
      runId: "workflow-1",
      asyncId: "workflow-1",
      asyncDir: RUN_DIRECTORY,
      results: [],
    }),
    input: { ...WORKFLOW_CALL, async: true },
  };
}

// The row of a background workflow's status for `childId` in `state`.
function statusRow(childId: string, state: string, file: string): WorkflowChildRow {
  return { childId, state, runId: `run-${childId}`, agent: "demo:plain", sessionFile: file };
}

function runningRun(...rows: readonly WorkflowChildRow[]): WorkflowStatus {
  return { state: "running", rows };
}

function endedRun(...rows: readonly WorkflowChildRow[]): WorkflowStatus {
  return { state: "complete", rows };
}

// A status reader whose reads give `statuses` in turn, then the last one
// again, and whose waits the case runs one at a time with `nextRead`.
function scriptedReader(
  statuses: readonly (WorkflowStatus | undefined)[],
  read?: (runDirectory: string) => Promise<WorkflowStatus | undefined>,
): {
  readonly reader: WorkflowStatusReader;
  readonly reads: string[];
  readonly waits: (() => Promise<void>)[];
  readonly nextRead: () => Promise<void>;
} {
  const reads: string[] = [];
  const waits: (() => Promise<void>)[] = [];
  const reader: WorkflowStatusReader = {
    read:
      read ??
      ((runDirectory) => {
        reads.push(runDirectory);
        return Promise.resolve(statuses[Math.min(reads.length, statuses.length) - 1]);
      }),
    wait: (next) => {
      waits.push(next);
    },
  };
  return {
    reader,
    reads,
    waits,
    nextRead: async () => {
      const next = waits.shift();
      assert.ok(next !== undefined, "a read is timed");
      await next();
    },
  };
}

function backgroundLifecycle(
  runtime: HooksRuntime,
  host: ReturnType<typeof noticeHost>,
  executor: HookExecutor,
  reader: WorkflowStatusReader,
  isBackgroundRun?: (runId: string) => boolean,
): SubagentLifecycle {
  return lifecycleOf(runtime, host.pi, executor, OWN_TOOLS, isBackgroundRun, undefined, reader);
}

describe("a child of a background workflow (HEVT-07)", () => {
  // A resume with no message starts a stopped workflow again, in the
  // background.
  for (const { toolName, input } of [
    { toolName: "subagent_workflow", input: { script: "return 1;", async: true } },
    { toolName: "subagent_resume", input: { id: "workflow-1" } },
  ]) {
    test(`HEVT-07: the workflow that a ${toolName} call started is followed, and its child starts and ends once`, async (t) => {
      // arrange
      const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const status = scriptedReader([
        runningRun(statusRow("task-1", "running", file)),
        endedRun(statusRow("task-1", "completed", file)),
      ]);
      const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
      await lifecycle.beforeToolResult(
        { ...backgroundResult("call-1"), toolName, input },
        host.context,
      );

      // act
      await status.nextRead();
      await status.nextRead();

      // assert
      assert.deepStrictEqual(
        runs.map(({ pluginId }) => pluginId),
        ["starter", "stopper"],
      );
      assert.deepStrictEqual(status.reads, [RUN_DIRECTORY, RUN_DIRECTORY]);
      assert.strictEqual(status.waits.length, 0);
    });
  }

  test("HEVT-07: a child in pi's process starts at the read that shows it running and ends at the read that shows it completed", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([
      runningRun(statusRow("task-1", "running", file)),
      runningRun(statusRow("task-1", "completed", file)),
      endedRun(statusRow("task-1", "completed", file)),
    ]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);

    // act
    const facts = await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);
    const readsAtResult = [...status.reads];
    await status.nextRead();
    const runsAtStart = [...runs];
    await status.nextRead();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(facts, {});
    assert.deepStrictEqual(readsAtResult, []);
    assert.deepStrictEqual(runsAtStart, [{ pluginId: "starter", event: START_EVENT }]);
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "stopper",
        event: {
          agent_id: "child-1",
          agent_type: "demo:plain",
          stop_hook_active: false,
          agent_transcript_path: file,
          last_assistant_message: "Secret answer.",
        },
      },
    ]);
    assert.deepStrictEqual(status.reads, [RUN_DIRECTORY, RUN_DIRECTORY, RUN_DIRECTORY]);
    assert.strictEqual(status.waits.length, 0);
  });

  test("HEVT-07: a child that the first read shows completed runs SubagentStart, then SubagentStop", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([endedRun(statusRow("task-1", "completed", file))]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
    assert.strictEqual(status.waits.length, 0);
  });

  test("HEVT-07: the same end state in two reads ends the child once", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([
      runningRun(statusRow("task-1", "completed", file)),
      runningRun(statusRow("task-1", "completed", file)),
      endedRun(statusRow("task-1", "completed", file)),
    ]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();
    await status.nextRead();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter", "stopper"],
    );
  });

  test("HEVT-07: a failed child runs StopFailure with the error of its session file and no SubagentStop", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", FAILED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([
      { state: "failed", rows: [statusRow("task-1", "failed", file)] },
    ]);
    const lifecycle = backgroundLifecycle(failureRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();

    // assert
    assert.deepStrictEqual(runs, [
      { pluginId: "starter", event: START_EVENT },
      {
        pluginId: "failure",
        event: {
          error: "unknown",
          error_details: "400: Secret detail",
          last_assistant_message: "400: Secret detail",
          agent_id: "child-1",
          agent_type: "demo:plain",
        },
      },
    ]);
  });

  for (const state of ["paused", "stopped", "rejected", "detached"]) {
    test(`HEVT-07: a ${state} child runs no end event`, async (t) => {
      // arrange
      const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const status = scriptedReader([
        runningRun(statusRow("task-1", "running", file)),
        { state: "stopped", rows: [statusRow("task-1", state, file)] },
      ]);
      const lifecycle = backgroundLifecycle(failureRuntime(), host, executor, status.reader);
      await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

      // act
      await status.nextRead();
      await status.nextRead();

      // assert
      assert.deepStrictEqual(
        runs.map(({ pluginId }) => pluginId),
        ["starter"],
      );
      assert.strictEqual(status.waits.length, 0);
    });
  }

  test("HEVT-07: only a child whose step says async false runs, read from the run's status file", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const files = [
      await endedSessionFile(directory, "child-1", ANSWERED),
      await endedSessionFile(directory, "child-2", ANSWERED),
      await endedSessionFile(directory, "child-3", ANSWERED),
    ];
    const keys = ["task-1", "task-2", "task-3"];
    await writeFile(
      path.join(directory, "status.json"),
      JSON.stringify({
        state: "complete",
        steps: [false, true, undefined].map((async, index) => ({
          workflowKey: keys[index],
          async,
        })),
        workflowChildren: {
          children: keys.map((key, index) => ({
            childId: key,
            state: "completed",
            runId: `run-${key}`,
            agent: "demo:plain",
            sessionFile: files[index],
          })),
        },
      }),
    );
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([], WORKFLOW_STATUS_READER.read);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(
      {
        ...backgroundResult("call-1"),
        details: { mode: "workflow", asyncId: "workflow-1", asyncDir: directory, results: [] },
      },
      host.context,
    );

    // act
    await status.nextRead();

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId, event }) => [
        pluginId,
        (event as { readonly agent_id?: unknown }).agent_id,
      ]),
      [
        ["starter", "child-1"],
        ["stopper", "child-1"],
      ],
    );
  });

  test("HEVT-07: a child whose run id the bus announced runs no event, and a row with no run id runs", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const announced = await endedSessionFile(directory, "child-1", ANSWERED);
    const loose = await endedSessionFile(directory, "child-2", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([
      runningRun(statusRow("task-1", "running", announced)),
      endedRun(statusRow("task-1", "completed", announced), {
        childId: "task-2",
        state: "completed",
        agent: "demo:plain",
        sessionFile: loose,
      }),
    ]);
    const lifecycle = backgroundLifecycle(
      childRuntime(),
      host,
      executor,
      status.reader,
      (runId) => runId === "run-task-1",
    );
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId, event }) => [
        pluginId,
        (event as { readonly agent_id?: unknown }).agent_id,
      ]),
      [
        ["starter", "child-2"],
        ["stopper", "child-2"],
      ],
    );
  });

  test("HEVT-07: a bridge load between two reads ends the reads and runs nothing more", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const status = scriptedReader([
      runningRun(statusRow("task-1", "running", file)),
      endedRun(statusRow("task-1", "completed", file)),
    ]);
    const lifecycle = backgroundLifecycle(runtime, host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);
    await status.nextRead();

    // act
    runtime.advanceGeneration();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(
      runs.map(({ pluginId }) => pluginId),
      ["starter"],
    );
    assert.deepStrictEqual(status.reads, [RUN_DIRECTORY]);
    assert.strictEqual(status.waits.length, 0);
  });

  test("HEVT-07: a bridge load during a read runs nothing and ends the reads", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const status = scriptedReader([], () => {
      runtime.advanceGeneration();
      return Promise.resolve(endedRun(statusRow("task-1", "completed", file)));
    });
    const lifecycle = backgroundLifecycle(runtime, host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();

    // assert
    assert.deepStrictEqual(runs, []);
    assert.strictEqual(status.waits.length, 0);
  });

  test("HEVT-07: a bridge load during the tool check of the result follows nothing", async () => {
    // arrange
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const status = scriptedReader([]);
    const tools = {
      agentTool: () => {
        runtime.advanceGeneration();
        return Promise.resolve(true);
      },
    } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(
      runtime,
      host.pi,
      executor,
      tools,
      undefined,
      undefined,
      status.reader,
    );

    // act
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // assert
    assert.strictEqual(status.waits.length, 0);
  });

  test("D-RG4-01: the result of a subagent tool that is not pi-subagents' own is not followed", async () => {
    // arrange
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([]);
    const tools = { agentTool: () => Promise.resolve(false) } satisfies AgentToolCheck;
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      tools,
      undefined,
      undefined,
      status.reader,
    );

    // act
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // assert
    assert.strictEqual(status.waits.length, 0);
    assert.deepStrictEqual(status.reads, []);
  });

  test("HEVT-07: 20 reads in a row that find no status end the reads with one debug line that names no path", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([undefined]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    for (let read = 0; read < 20; read += 1) {
      await status.nextRead();
    }

    // assert
    assert.strictEqual(status.reads.length, 20);
    assert.strictEqual(status.waits.length, 0);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the status of the background workflow of tool call call-1 did not read 20 times",
    ]);
  });

  test("HEVT-07: a status that reads between misses starts the count of misses again", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const misses = Array.from({ length: 19 }, () => undefined);
    const status = scriptedReader([...misses, runningRun(), ...misses]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    for (let read = 0; read < 39; read += 1) {
      await status.nextRead();
    }

    // assert
    assert.strictEqual(status.waits.length, 1);
    assert.deepStrictEqual(logged, []);
  });

  test("NFR-2: a read that rejects writes one debug line and the reads go on", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([], () => Promise.reject(new TypeError("read failed")));
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();

    // assert
    assert.strictEqual(status.waits.length, 1);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the status read of tool call call-1 failed (TypeError)",
    ]);
  });

  test("NFR-2: rows whose start rejects write one debug line and the reads go on", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([runningRun(statusRow("task-1", "running", "/runs/child-1"))]);
    const lifecycle = lifecycleOf(
      childRuntime(),
      host.pi,
      executor,
      OWN_TOOLS,
      undefined,
      () => Promise.reject(new RangeError("header failed")),
      status.reader,
    );
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();

    // assert
    assert.deepStrictEqual(runs, []);
    assert.strictEqual(status.waits.length, 1);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: the status rows of tool call call-1 failed (RangeError)",
    ]);
  });

  test("HEVT-07: a followed run that the cap drops is read no more", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([runningRun()]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);
    for (let call = 2; call <= 65; call += 1) {
      await lifecycle.beforeToolResult(launchResult(`call-${call}`, "task-1"), host.context);
    }

    // act
    await status.nextRead();

    // assert
    assert.deepStrictEqual(status.reads, []);
    assert.strictEqual(status.waits.length, 0);
    assert.deepStrictEqual(logged, [
      "[hooks] SubagentStart: dropped the oldest foreground call of 64",
    ]);
  });

  test("HEVT-07: a run whose children all run in a runner drops its launch records when it ends", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([endedRun()]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);
    await lifecycle.beforeToolResult(launchResult("call-1", "task-1"), host.context);
    await status.nextRead();

    // act
    for (let call = 2; call <= 65; call += 1) {
      await lifecycle.beforeToolResult(launchResult(`call-${call}`, "task-1"), host.context);
    }

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(logged, []);
  });

  test("HEVT-07: the launch of the next child reads the status once, then waits for the end it shows", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, steps, begun, release } = heldExecutor("stopper");
    const host = noticeHost();
    const status = scriptedReader([endedRun(statusRow(LEFT, "completed", file))]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    const wait = lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1"));
    const launched = wait?.then(() => [...steps]);
    // A launch that does not read the status settles before the end it should
    // wait for begins.
    const first = await Promise.race([
      begun.then(() => "the end began"),
      Promise.resolve(launched).then(() => "the launch went on"),
    ]);
    assert.strictEqual(
      first,
      "the end began",
      "the launch must read the status before it waits for the ends in progress",
    );
    const readsWhileHeld = [...status.reads];
    release();
    const stepsAtLaunch = await launched;
    await status.nextRead();

    // assert
    assert.deepStrictEqual(readsWhileHeld, [RUN_DIRECTORY]);
    assert.deepStrictEqual(stepsAtLaunch?.at(-1), "stopper child-1 ends");
    assert.deepStrictEqual(status.reads, [RUN_DIRECTORY]);
    assert.strictEqual(lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1")), undefined);
  });

  test("HEVT-07: the launch of a child after a bridge load reads nothing", async () => {
    // arrange
    const { executor } = recordingExecutor();
    const host = noticeHost();
    const runtime = childRuntime();
    const status = scriptedReader([runningRun()]);
    const lifecycle = backgroundLifecycle(runtime, host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);
    runtime.advanceGeneration();

    // act
    await lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1"));

    // assert
    assert.deepStrictEqual(status.reads, []);
  });

  test("HEVT-07: with no child hook routed, a child's start and end run nothing and show nothing", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([
      runningRun(statusRow("task-1", "running", file)),
      endedRun(statusRow("task-1", "completed", file)),
    ]);
    const lifecycle = backgroundLifecycle(createHooksRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(noticeTexts(host.capture), []);
    assert.deepStrictEqual(logged, []);
  });
});

const MAIN_SESSION = "main-session";

// A main session whose children can run their own hooks. It waits for a report
// of each id in `awaited` until `marks` holds one.
function reportedSession(...awaited: readonly string[]): {
  readonly runtime: HooksRuntime;
  readonly context: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly marks: Map<string, ChildMarks>;
} {
  const marks = new Map<string, ChildMarks>();
  const childReports: ChildReports = {
    expected: (child, launcher) =>
      launcher === MAIN_SESSION && awaited.includes(child) && !marks.has(child),
    of: (key) => {
      const left = marks.get(key);
      return left === undefined ? undefined : { sessionId: key, marks: { ...left }, closed: true };
    },
  };
  const runtime = childRuntime({ childReports });
  runtime.setRoutingBucket("StopFailure", [hookEntry("failure", "StopFailure")]);
  const { context, pi } = noticeHost();
  return {
    runtime,
    context: Object.assign(context, { sessionManager: { getSessionId: () => MAIN_SESSION } }),
    pi,
    marks,
  };
}

// The hooks that ran, each with the id of its child.
function runsByChild(runs: readonly HookRun[]): string[] {
  return runs.map(
    ({ pluginId, event }) => `${pluginId} ${(event as { readonly agent_id: string }).agent_id}`,
  );
}

const NO_MARKS = { started: false, ended: false } as const;
const STARTED = { started: true, ended: false } as const;
const ENDED = { started: true, ended: true } as const;

describe("a child that can run its own hooks", () => {
  test("D-FCH-04: a child that ran its start and its end gives its facts and causes no event", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi, marks } = reportedSession("child-1");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    marks.set("child-1", { ...STARTED });
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain", sessionFile: file }), context);
    marks.set("child-1", { ...ENDED });

    // act
    const facts = await lifecycle.beforeToolResult(result("call-1", completed(file)), context);

    // assert
    assert.deepStrictEqual(runs, []);
    assert.deepStrictEqual(facts, {
      hookAgentId: "child-1",
      hookAgentDurationMs: 1200,
      hookAgentToolCount: 2,
    });
  });

  test("D-FCH-04: a child whose report is still expected is left alone without a debug line, and its header is read once", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi } = reportedSession("child-1");
    const read: string[] = [];
    const lifecycle = lifecycleOf(runtime, pi, executor, OWN_TOOL, undefined, (file) => {
      read.push(file);
      return Promise.resolve("child-1");
    });
    const snapshot = update("call-1", { agent: "demo:plain", sessionFile: "/child-1.jsonl" });

    // act
    await lifecycle.onUpdate(snapshot, context);
    await lifecycle.onUpdate(snapshot, context);

    // assert
    assert.deepStrictEqual(
      { runs, read, logged },
      { runs: [], read: ["/child-1.jsonl"], logged: [] },
    );
  });

  for (const { title, left, isError, expected } of [
    {
      title: "completed child that left no report",
      left: undefined,
      isError: false,
      expected: ["starter child-1", "stopper child-1"],
    },
    {
      title: "failed child that left no report",
      left: undefined,
      isError: true,
      expected: ["starter child-1", "failure child-1"],
    },
    {
      title: "completed child that reported no event",
      left: NO_MARKS,
      isError: false,
      expected: ["starter child-1", "stopper child-1"],
    },
    {
      title: "failed child that reported no event",
      left: NO_MARKS,
      isError: true,
      expected: ["starter child-1", "failure child-1"],
    },
    {
      title: "completed child that reported only its start",
      left: STARTED,
      isError: false,
      expected: ["stopper child-1"],
    },
    {
      title: "failed child that reported only its start",
      left: STARTED,
      isError: true,
      expected: ["failure child-1"],
    },
    {
      title: "failed child that reported its start and its end",
      left: ENDED,
      isError: true,
      expected: [],
    },
  ]) {
    test(`D-FCH-04: a ${title} gets each missing event once, at its end`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const { runtime, context, pi, marks } = reportedSession("child-1");
      const lifecycle = lifecycleOf(runtime, pi, executor);
      if (left !== undefined) {
        marks.set("child-1", left);
      }

      await lifecycle.onUpdate(
        update("call-1", { agent: "demo:plain", sessionFile: file }),
        context,
      );
      const runsBeforeEnd = runsByChild(runs);

      // act
      await lifecycle.beforeToolResult(result("call-1", completed(file), isError), context);

      // assert
      assert.deepStrictEqual(runsBeforeEnd, []);
      assert.deepStrictEqual(runsByChild(runs), expected);
    });
  }

  test("D-FCH-04: a child that ran its start and hit its time limit gets only StopFailure from the main session", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi, marks } = reportedSession("child-1");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    marks.set("child-1", STARTED);
    await lifecycle.onUpdate(
      update("call-1", {
        agent: "demo:plain",
        sessionFile: file,
        ending: { timedOut: true, error: "The child hit its time limit." },
      }),
      context,
    );

    // act
    await lifecycle.beforeToolResult(result("call-1", {}, true), context);

    // assert
    assert.deepStrictEqual(runsByChild(runs), ["failure child-1"]);
  });

  for (const flag of ["stopped", "interrupted", "detached"]) {
    for (const { title, left, expected } of [
      { title: "left no report", left: undefined, expected: ["starter child-1"] },
      { title: "ran only its start", left: STARTED, expected: [] },
      { title: "ran its start and its end", left: ENDED, expected: [] },
    ]) {
      test(`D-FCH-04: a child that was ${flag} and ${title} gets no end event from the main session, and a start only if it had none`, async (t) => {
        // arrange
        const file = await sessionFile(await sessionDirectory(t), "child-1");
        const { executor, runs } = recordingExecutor();
        const { runtime, context, pi, marks } = reportedSession("child-1");
        const lifecycle = lifecycleOf(runtime, pi, executor);
        await lifecycle.onUpdate(
          update("call-1", { agent: "demo:plain", sessionFile: file }),
          context,
        );
        const runsBeforeHalt = runsByChild(runs);
        if (left !== undefined) {
          marks.set("child-1", left);
        }

        // act
        const facts = await lifecycle.beforeToolResult(
          result("call-1", { mode: "single", results: [{ agent: "demo:plain", [flag]: true }] }),
          context,
        );

        // assert
        assert.deepStrictEqual(runsBeforeHalt, []);
        assert.deepStrictEqual(runsByChild(runs), expected);
        assert.deepStrictEqual(facts, {});
      });
    }
  }

  test("D-FCH-04: a child whose report is not expected starts at its first readable update", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi } = reportedSession();
    const lifecycle = lifecycleOf(runtime, pi, executor);

    // act
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain", sessionFile: file }), context);

    // assert
    assert.deepStrictEqual(runsByChild(runs), ["starter child-1"]);
  });

  test("D-FCH-04: a result during an update's header read still starts and stops a child without a report", async () => {
    // arrange
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi } = reportedSession("child-1");
    let answerHeader!: (id: string) => void;
    const header = new Promise<string>((resolve) => {
      answerHeader = resolve;
    });
    const lifecycle = lifecycleOf(runtime, pi, executor, OWN_TOOL, undefined, () => header);
    const updating = lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: "/child-1.jsonl" }),
      context,
    );

    // act
    const ending = lifecycle.beforeToolResult(
      result("call-1", completed("/child-1.jsonl")),
      context,
    );
    answerHeader("child-1");
    await Promise.all([updating, ending]);

    // assert
    assert.deepStrictEqual(runsByChild(runs), ["starter child-1", "stopper child-1"]);
  });

  // pi-subagents shows a resumed child before the child's session loads again,
  // so its first update still finds the report of the former run.
  test("D-FCH-04: a start that only the former run of a resumed child reported runs at the child's end", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi, marks } = reportedSession("child-1");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    marks.set("child-1", ENDED);
    await lifecycle.onUpdate(update("call-1", { agent: "demo:plain", sessionFile: file }), context);
    marks.delete("child-1");

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(file)), context);

    // assert
    assert.deepStrictEqual(runsByChild(runs), ["starter child-1", "stopper child-1"]);
  });
});

// Follows one workflow through its updates (`foreground`), or through its
// run's status file (`background`). `show` gives the observer the state of
// each child.
async function followWorkflow(
  kind: "foreground" | "background",
  session: ReturnType<typeof reportedSession>,
  executor: HookExecutor,
): Promise<{ readonly show: (...rows: readonly WorkflowChildRow[]) => Promise<void> }> {
  if (kind === "foreground") {
    const lifecycle = lifecycleOf(session.runtime, session.pi, executor);
    return {
      show: (...rows) =>
        lifecycle.onUpdate(
          childrenUpdate(
            "call-1",
            rows.map((row) => (row.state === "running" ? { ...row, activity: {} } : { ...row })),
          ),
          session.context,
        ),
    };
  }

  let shown: WorkflowStatus | undefined;
  const status = scriptedReader([], () => Promise.resolve(shown));
  const lifecycle = lifecycleOf(
    session.runtime,
    session.pi,
    executor,
    OWN_TOOLS,
    undefined,
    undefined,
    status.reader,
  );
  await lifecycle.beforeToolResult(backgroundResult("call-1"), session.context);
  return {
    show: async (...rows) => {
      shown = runningRun(...rows);
      await status.nextRead();
    },
  };
}

describe("a workflow child that can run its own hooks", () => {
  for (const kind of ["foreground", "background"] as const) {
    test(`D-FCH-04: in a ${kind} workflow, only the child without marks gets its start and its end from the main session`, async (t) => {
      // arrange
      const directory = await sessionDirectory(t);
      const marked = await endedSessionFile(directory, "child-1", ANSWERED);
      const unmarked = await endedSessionFile(directory, "child-2", ANSWERED);
      const { executor, runs } = recordingExecutor();
      const session = reportedSession("child-1", "child-2");
      const { show } = await followWorkflow(kind, session, executor);
      await show(statusRow(LEFT, "running", marked), statusRow(RIGHT, "running", unmarked));
      const runsBeforeEnds = runsByChild(runs);
      session.marks.set("child-1", ENDED);

      // act
      await show(statusRow(LEFT, "completed", marked), statusRow(RIGHT, "completed", unmarked));

      // assert
      assert.deepStrictEqual(runsBeforeEnds, []);
      assert.deepStrictEqual(runsByChild(runs), ["starter child-2", "stopper child-2"]);
    });

    test(`D-FCH-04: a failed child of a ${kind} workflow that reported only its start gets only StopFailure`, async (t) => {
      // arrange
      const file = await endedSessionFile(await sessionDirectory(t), "child-1", FAILED);
      const { executor, runs } = recordingExecutor();
      const session = reportedSession("child-1");
      const { show } = await followWorkflow(kind, session, executor);
      session.marks.set("child-1", STARTED);
      await show(statusRow(LEFT, "running", file));

      // act
      await show(statusRow(LEFT, "failed", file));

      // assert
      assert.deepStrictEqual(runsByChild(runs), ["failure child-1"]);
    });

    for (const state of ["paused", "stopped", "detached"]) {
      test(`D-FCH-04: a ${state} child of a ${kind} workflow gets no end event, and a start only without a mark`, async (t) => {
        // arrange
        const directory = await sessionDirectory(t);
        const marked = await sessionFile(directory, "child-1");
        const unmarked = await sessionFile(directory, "child-2");
        const { executor, runs } = recordingExecutor();
        const session = reportedSession("child-1", "child-2");
        const { show } = await followWorkflow(kind, session, executor);
        await show(statusRow(LEFT, "running", marked), statusRow(RIGHT, "running", unmarked));
        session.marks.set("child-1", STARTED);

        // act
        await show(statusRow(LEFT, state, marked), statusRow(RIGHT, state, unmarked));

        // assert
        assert.deepStrictEqual(runsByChild(runs), ["starter child-2"]);
      });
    }
  }

  test("D-FCH-04: a launched workflow child that only its end row shows starts and ends once without a report", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi } = reportedSession("child-1");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    await lifecycle.beforeToolResult(launchResult("call-1", LEFT), context);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "completed", file)]),
      context,
    );
    await lifecycle.beforeToolResult(
      workflowResult("call-1", finished([childResult(LEFT, file)])),
      context,
    );

    // assert
    assert.deepStrictEqual(runsByChild(runs), ["starter child-1", "stopper child-1"]);
  });

  test("D-FCH-04: a workflow child that was never launched gets no event", async (t) => {
    // arrange
    const file = path.join(await sessionDirectory(t), "missing.jsonl");
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi } = reportedSession("child-1");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    await lifecycle.beforeToolResult(launchResult("call-1", LEFT), context);

    // act
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "rejected", file)]),
      context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  for (const { title, results, left, expected } of [
    {
      title: "a completed result entry and no report",
      results: [childResult(LEFT, undefined)],
      left: undefined,
      expected: ["starter child-1", "stopper child-1"],
    },
    {
      title: "a completed result entry and a report of its start",
      results: [childResult(LEFT, undefined)],
      left: STARTED,
      expected: ["stopper child-1"],
    },
    {
      title: "a failed result entry and a report of both events",
      results: [childResult(LEFT, undefined, { exitCode: 1, error: "boom" })],
      left: ENDED,
      expected: [],
    },
    {
      title: "a stopped result entry and no report",
      results: [childResult(LEFT, undefined, { stopped: true })],
      left: undefined,
      expected: ["starter child-1"],
    },
    {
      title: "no result entry and no report",
      results: [],
      left: undefined,
      expected: ["starter child-1"],
    },
  ]) {
    test(`D-FCH-04: a workflow child that no row ended, with ${title}, gets each missing event at the workflow's result`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const { runtime, context, pi, marks } = reportedSession("child-1");
      const lifecycle = lifecycleOf(runtime, pi, executor);
      await lifecycle.onUpdate(
        childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: file })]),
        context,
      );
      const runsBeforeResult = runsByChild(runs);
      if (left !== undefined) {
        marks.set("child-1", left);
      }

      // act
      await lifecycle.beforeToolResult(workflowResult("call-1", finished(results)), context);

      // assert
      assert.deepStrictEqual(runsBeforeResult, []);
      assert.deepStrictEqual(runsByChild(runs), expected);
    });
  }

  test("D-FCH-04: the next launch of a workflow does not wait for hooks of an end that the child ran itself", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, steps, begun, release } = heldExecutor("stopper");
    const { runtime, context, pi, marks } = reportedSession("child-1");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    await lifecycle.onUpdate(
      childrenUpdate("call-1", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: file })]),
      context,
    );
    marks.set("child-1", ENDED);
    const ending = lifecycle.onUpdate(
      childrenUpdate("call-1", [endedChild(LEFT, "completed", file)]),
      context,
    );

    // act
    await Promise.race([lifecycle.beforeLaunch(nestedCall("subagent_launch", "call-1")), begun]);
    release();
    await ending;

    // assert
    assert.deepStrictEqual(steps, []);
  });
});

describe("a child whose main session loaded its hooks again", () => {
  test("D-FCH-04: the observer of a former load runs no event of a child or a workflow child", async (t) => {
    // arrange
    const directory = await sessionDirectory(t);
    const single = await sessionFile(directory, "child-1");
    const nested = await sessionFile(directory, "child-2");
    const { executor, runs } = recordingExecutor();
    const { runtime, context, pi } = reportedSession("child-1", "child-2");
    const lifecycle = lifecycleOf(runtime, pi, executor);
    await lifecycle.onUpdate(
      update("call-1", { agent: "demo:plain", sessionFile: single }),
      context,
    );
    await lifecycle.onUpdate(
      childrenUpdate("call-2", [workflowChild(LEFT, { agent: "demo:plain", sessionFile: nested })]),
      context,
    );
    runtime.advanceGeneration();

    // act
    await lifecycle.beforeToolResult(result("call-1", completed(single)), context);
    await lifecycle.onUpdate(
      childrenUpdate("call-2", [endedChild(LEFT, "completed", nested)]),
      context,
    );
    await lifecycle.beforeToolResult(
      workflowResult("call-2", finished([childResult(LEFT, nested)])),
      context,
    );

    // assert
    assert.deepStrictEqual(runs, []);
  });

  test("D-FCH-04: the observer of the next load finds no report of the former one", async (t) => {
    // arrange
    const file = await sessionFile(await sessionDirectory(t), "child-1");
    const { executor, runs } = recordingExecutor();
    const former = reportedSession("child-1");
    former.marks.set("child-1", ENDED);
    await lifecycleOf(former.runtime, former.pi, executor).beforeToolResult(
      result("call-1", completed(file)),
      former.context,
    );
    const runsOfFormerLoad = runsByChild(runs);
    const { runtime, context, pi } = reportedSession();

    // act
    await lifecycleOf(runtime, pi, executor).beforeToolResult(
      result("call-2", completed(file)),
      context,
    );

    // assert
    assert.deepStrictEqual(runsOfFormerLoad, []);
    assert.deepStrictEqual(runsByChild(runs), ["starter child-1", "stopper child-1"]);
  });
});

describe("stopFollowing", () => {
  test("HEVT-07: ends the reads of a followed background workflow", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([runningRun(statusRow("task-1", "running", file))]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    lifecycle.stopFollowing();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(status.reads, []);
    assert.deepStrictEqual(runs, []);
    assert.strictEqual(status.waits.length, 0);
  });
});

describe("a background workflow that waits to run (HEVT-07)", () => {
  test("HEVT-07: a queued read keeps the run followed, and a later read starts its child", async (t) => {
    // arrange
    const file = await endedSessionFile(await sessionDirectory(t), "child-1", ANSWERED);
    const { executor, runs } = recordingExecutor();
    const host = noticeHost();
    const status = scriptedReader([
      { state: "queued", rows: [] },
      runningRun(statusRow("task-1", "running", file)),
    ]);
    const lifecycle = backgroundLifecycle(childRuntime(), host, executor, status.reader);
    await lifecycle.beforeToolResult(backgroundResult("call-1"), host.context);

    // act
    await status.nextRead();
    await status.nextRead();

    // assert
    assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
    assert.strictEqual(status.waits.length, 1);
  });
});

describe("a halted child whose session header did not read at an update (D-FCH-04)", () => {
  for (const halt of ["stopped", "interrupted", "detached"]) {
    test(`D-FCH-04: a ${halt} child starts at its result, once the header reads`, async (t) => {
      // arrange
      const file = await sessionFile(await sessionDirectory(t), "child-1");
      const { executor, runs } = recordingExecutor();
      const host = noticeHost();
      const readHeaderId = t.mock.fn(readSessionHeaderId);
      readHeaderId.mock.mockImplementationOnce(() => Promise.resolve(undefined));
      const lifecycle = lifecycleOf(
        childRuntime(),
        host.pi,
        executor,
        OWN_TOOL,
        undefined,
        readHeaderId,
      );
      await lifecycle.onUpdate(
        update("call-1", { agent: "demo:plain", sessionFile: file }),
        host.context,
      );

      // act
      await lifecycle.beforeToolResult(
        result("call-1", {
          mode: "single",
          results: [{ agent: "demo:plain", sessionFile: file, [halt]: true }],
        }),
        host.context,
      );

      // assert
      assert.deepStrictEqual(runs, [{ pluginId: "starter", event: START_EVENT }]);
    });
  }
});
