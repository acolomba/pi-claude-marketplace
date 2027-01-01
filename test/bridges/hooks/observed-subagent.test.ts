import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import {
  createForkHookObserver,
  runObservedSubagentStop,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { HookExecutor } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type {
  ChildReports,
  HooksRuntime,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type ObservedEvent = "SubagentStart" | "SubagentStop" | "StopFailure";

const FORK = {
  agentId: "1a2b3c4d-request",
  agentType: "Explore",
  agent: "Explore-fork-1a2b3c4d",
} as const;

// A runtime whose buckets each hold one hook per plugin named; `childReports`
// answers for the children that run their own hooks.
function runtimeOf(
  buckets: Partial<Record<ObservedEvent, readonly string[]>>,
  childReports?: ChildReports,
): HooksRuntime {
  const runtime = createHooksRuntime(childReports === undefined ? {} : { childReports });
  for (const [claudeEvent, plugins] of Object.entries(buckets) as [ObservedEvent, string[]][]) {
    runtime.setRoutingBucket(
      claudeEvent,
      plugins.map((pluginId) => ({
        scope: "project",
        marketplace: "fixtures",
        pluginId,
        resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
        claudeEvent,
        matcher: parseNameMatcher(""),
        rawMatcher: "",
        handlerDecl: { type: "command", command: `record ${pluginId}` },
        declarationIndex: 0,
        origin: PLUGIN_HOOK_ORIGIN,
        ifPredicate: MATCH_ALL_IF,
        options: resolveOptions(undefined),
      })),
    );
  }

  return runtime;
}

interface ObservedRun {
  readonly pluginId: string;
  readonly event: unknown;
}

// Records the runs of each hook, which answers as `answers` says, or a noop.
function hookRecorder(answers: Readonly<Record<string, HookExecResult>> = {}): {
  readonly executor: HookExecutor;
  readonly observed: ObservedRun[];
} {
  const observed: ObservedRun[] = [];
  return {
    observed,
    executor: (entry, event) => {
      observed.push({ pluginId: entry.pluginId, event });
      return Promise.resolve(answers[entry.pluginId] ?? { kind: "noop" });
    },
  };
}

// The main session in RPC mode, whose hook notices `capture` keeps, with the
// session file given.
function mainSession(sessionFile: string | undefined): {
  readonly ctx: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly shown: () => unknown[];
} {
  const capture = createJsonCapture();
  return {
    ctx: {
      mode: "rpc",
      sessionManager: { getSessionFile: () => sessionFile },
    } as unknown as ExtensionContext,
    pi: {
      getCommands: () => [],
      getAllTools: () => [],
      appendEntry: capture.entrySink.appendEntry,
    } as unknown as ExtensionAPI,
    shown: () =>
      capture.entries.map(({ payload }) => (payload as { readonly text?: unknown }).text),
  };
}

const NOTICE: HookExecResult = { kind: "noop", systemMessage: "Checked the files." };

for (const { title, current, onlyPrompt, fork } of [
  {
    title: "runs only matching command and HTTP hooks for a finished workflow child",
    current: true,
    onlyPrompt: false,
    fork: false,
  },
  {
    title: "runs only matching command and HTTP hooks when a waiting fork ends",
    current: true,
    onlyPrompt: false,
    fork: true,
  },
  {
    title: "keeps prompt and agent checks out of a stale child observation",
    current: false,
    onlyPrompt: false,
    fork: false,
  },
  {
    title: "skips the executor for a prompt-only child observation",
    current: true,
    onlyPrompt: true,
    fork: false,
  },
]) {
  test(title, async () => {
    // arrange
    const runtime = runtimeOf({ SubagentStop: ["command", "prompt", "agent", "http", "other"] });
    const [command, prompt, agent, http, other] = runtime.getRoutingBucket("SubagentStop");
    assert.ok(command && prompt && agent && http && other);
    const check = {
      ...prompt,
      scope: "user",
      handlerDecl: { type: "prompt", prompt: "Check the child" },
    } as const;
    runtime.setRoutingBucket(
      "SubagentStop",
      onlyPrompt
        ? [check]
        : [
            command,
            check,
            { ...agent, scope: "user", handlerDecl: { type: "agent", prompt: "Review the child" } },
            { ...http, handlerDecl: { type: "http", url: "http://local.test/check" } },
            { ...other, rawMatcher: "Plan", matcher: parseNameMatcher("Plan") },
          ],
    );
    const { executor, observed } = hookRecorder({ http: NOTICE });
    const session = mainSession(undefined);
    const child = fork ? FORK : { agentId: "workflow-task", agentType: "Explore" };
    const transcriptPath = fork ? undefined : "/s/workflow-task.jsonl";
    const event = {
      agent_id: child.agentId,
      agent_type: child.agentType,
      stop_hook_active: false,
      last_assistant_message: "Done.",
      ...(fork ? {} : { agent_transcript_path: transcriptPath }),
    };

    // act
    if (fork) {
      const observer = createForkHookObserver(runtime, session.pi, executor);
      await observer.stopped(session.ctx, { ...FORK, finalOutput: "Done.", runId: undefined });
    } else {
      await runObservedSubagentStop(
        runtime,
        session.pi,
        session.ctx,
        executor,
        { ...child, transcriptPath, finalOutput: "Done." },
        () => current,
        "tool call workflow-1",
      );
    }

    // assert
    assert.deepStrictEqual(
      observed,
      onlyPrompt || !current
        ? []
        : [
            { pluginId: "command", event },
            { pluginId: "http", event },
          ],
    );
    assert.deepStrictEqual(
      session.shown(),
      current && !onlyPrompt ? ["SubagentStop:Explore says: Checked the files."] : [],
    );
  });
}

test("HEVT-06: an observed stop runs SubagentStop with the child's fields and stop_hook_active false", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);

  // act
  await runObservedSubagentStop(
    runtimeOf({ SubagentStop: ["stopper"] }),
    session.pi,
    session.ctx,
    executor,
    { ...FORK, transcriptPath: "/s/child.jsonl", finalOutput: "Found two files." },
    () => true,
    "fork 1a2b3c4d-request",
  );

  // assert
  assert.deepStrictEqual(observed, [
    {
      pluginId: "stopper",
      event: {
        agent_id: FORK.agentId,
        agent_type: "Explore",
        stop_hook_active: false,
        agent_transcript_path: "/s/child.jsonl",
        last_assistant_message: "Found two files.",
      },
    },
  ]);
});

test("D-RG4-05: an observed stop with no transcript path and no output leaves both keys out", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);

  // act
  await runObservedSubagentStop(
    runtimeOf({ SubagentStop: ["stopper"] }),
    session.pi,
    session.ctx,
    executor,
    { ...FORK, transcriptPath: undefined, finalOutput: undefined },
    () => true,
    "fork 1a2b3c4d-request",
  );

  // assert
  assert.deepStrictEqual(observed, [
    {
      pluginId: "stopper",
      event: { agent_id: FORK.agentId, agent_type: "Explore", stop_hook_active: false },
    },
  ]);
});

test("HEVT-06: an observed stop with no SubagentStop hook runs nothing", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);

  // act
  await runObservedSubagentStop(
    runtimeOf({}),
    session.pi,
    session.ctx,
    executor,
    { ...FORK, transcriptPath: undefined, finalOutput: "Done." },
    () => true,
    "fork 1a2b3c4d-request",
  );

  // assert
  assert.deepStrictEqual(observed, []);
});

test("HEVT-06: an observed stop shows its notice under the child's label", async () => {
  // arrange
  const { executor } = hookRecorder({ stopper: NOTICE });
  const session = mainSession(undefined);

  // act
  await runObservedSubagentStop(
    runtimeOf({ SubagentStop: ["stopper"] }),
    session.pi,
    session.ctx,
    executor,
    { ...FORK, transcriptPath: undefined, finalOutput: "Done." },
    () => true,
    "fork 1a2b3c4d-request",
  );

  // assert
  assert.deepStrictEqual(session.shown(), ["SubagentStop:Explore says: Checked the files."]);
});

test("D-RG4-04: an observed stop that is no longer current shows nothing and writes no debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { executor, observed } = hookRecorder({
    stopper: { kind: "block", reason: "Add a summary line." },
    speaker: NOTICE,
  });
  const session = mainSession(undefined);

  const runtime = runtimeOf({ SubagentStop: ["stopper", "speaker"] });
  let current = true;
  const delayed: HookExecutor = (...args) => {
    current = false;
    return executor(...args);
  };

  // act
  await runObservedSubagentStop(
    runtime,
    session.pi,
    session.ctx,
    delayed,
    { ...FORK, transcriptPath: undefined, finalOutput: "Done." },
    () => current,
    "fork 1a2b3c4d-request",
  );

  // assert
  assert.deepStrictEqual(
    observed.map(({ pluginId }) => pluginId),
    ["stopper", "speaker"],
  );
  assert.deepStrictEqual(session.shown(), []);
  assert.deepStrictEqual(logged, []);
});

test("D-RG4-04: an observed stop's answer that would continue the child writes one debug line naming its origin", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { executor } = hookRecorder({
    stopper: { kind: "stop", stopReason: "halt" },
    speaker: { kind: "noop", additionalContext: "Keep going." },
    quiet: { kind: "noop", additionalContext: "" },
  });
  const session = mainSession(undefined);

  // act
  await runObservedSubagentStop(
    runtimeOf({ SubagentStop: ["stopper", "speaker", "quiet"] }),
    session.pi,
    session.ctx,
    executor,
    { ...FORK, transcriptPath: undefined, finalOutput: "Done." },
    () => true,
    "fork 1a2b3c4d-request",
  );

  // assert
  assert.deepStrictEqual(logged, [
    "[hooks] SubagentStop: 2 block, stop, or context answer(s) cannot reach the foreground child of fork 1a2b3c4d-request",
  ]);
});

for (const { label, sessionFile, runId } of [
  { label: "a session with no file", sessionFile: undefined, runId: "r1" },
  { label: "a run id that names a parent directory", sessionFile: "/s/a/x.jsonl", runId: ".." },
  { label: "a run id that holds a separator", sessionFile: "/s/a/x.jsonl", runId: "r1/../.." },
]) {
  test(`T-06-11: a fork's stop for ${label} checks no file and leaves the key out`, async () => {
    // arrange
    const checked: string[] = [];
    const { executor, observed } = hookRecorder();
    const session = mainSession(sessionFile);
    const observer = createForkHookObserver(
      runtimeOf({ SubagentStop: ["stopper"] }),
      session.pi,
      executor,
      (file) => {
        checked.push(file);
        return Promise.resolve(true);
      },
    );

    // act
    await observer.stopped(session.ctx, { ...FORK, finalOutput: "Done.", runId });

    // assert
    assert.deepStrictEqual(checked, []);
    assert.deepStrictEqual(
      observed.map(({ event }) => Object.hasOwn(event as object, "agent_transcript_path")),
      [false],
    );
  });
}

test("D-RG6-03: a fork's start runs SubagentStart with the request id and Claude Code's agent name", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);
  const observer = createForkHookObserver(
    runtimeOf({ SubagentStart: ["starter"] }),
    session.pi,
    executor,
  );

  // act
  await observer.started(session.ctx, FORK);

  // assert
  assert.deepStrictEqual(observed, [
    { pluginId: "starter", event: { agent_id: FORK.agentId, agent_type: "Explore" } },
  ]);
});

test("D-RG4-04: a fork's SubagentStart context cannot reach its child and writes one debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { executor } = hookRecorder({
    starter: { kind: "noop", additionalContext: "Use the house style." },
  });
  const session = mainSession(undefined);
  const observer = createForkHookObserver(
    runtimeOf({ SubagentStart: ["starter"] }),
    session.pi,
    executor,
  );

  // act
  await observer.started(session.ctx, FORK);

  // assert
  assert.deepStrictEqual(logged, [
    "[hooks] SubagentStart: 1 additionalContext value(s) cannot reach the child of fork 1a2b3c4d-request",
  ]);
});

test("D-RG6-03: a fork's SubagentStart with no context writes no debug line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const session = mainSession(undefined);
  const observer = createForkHookObserver(runtimeOf({}), session.pi, hookRecorder().executor);

  // act
  await observer.started(session.ctx, FORK);

  // assert
  assert.deepStrictEqual(logged, []);
});

test("T-06-11: a fork's stop sends the child's session file when it exists", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "observed-subagent-");
  const sessionFile = path.join(environment.cwd, "sessions", "2026_main.jsonl");
  const childFile = path.join(
    environment.cwd,
    "sessions",
    "2026_main",
    "r1",
    "run-0",
    "session.jsonl",
  );
  await mkdir(path.dirname(childFile), { recursive: true });
  await writeFile(childFile, "{}\n");
  const { executor, observed } = hookRecorder();
  const session = mainSession(sessionFile);
  const observer = createForkHookObserver(
    runtimeOf({ SubagentStop: ["stopper"] }),
    session.pi,
    executor,
  );

  // act
  await observer.stopped(session.ctx, { ...FORK, finalOutput: "Found two files.", runId: "r1" });

  // assert
  assert.deepStrictEqual(observed, [
    {
      pluginId: "stopper",
      event: {
        agent_id: FORK.agentId,
        agent_type: "Explore",
        stop_hook_active: false,
        agent_transcript_path: childFile,
        last_assistant_message: "Found two files.",
      },
    },
  ]);
});

test("T-06-11: a fork's stop leaves the child's session file out when the file does not exist", async () => {
  // arrange
  const checked: string[] = [];
  const { executor, observed } = hookRecorder();
  const session = mainSession("/s/a/2026_x.jsonl");
  const observer = createForkHookObserver(
    runtimeOf({ SubagentStop: ["stopper"] }),
    session.pi,
    executor,
    (file) => {
      checked.push(file);
      return Promise.resolve(false);
    },
  );

  // act
  await observer.stopped(session.ctx, { ...FORK, finalOutput: "", runId: "r1" });

  // assert
  assert.deepStrictEqual(checked, ["/s/a/2026_x/r1/run-0/session.jsonl"]);
  assert.deepStrictEqual(observed, [
    {
      pluginId: "stopper",
      event: {
        agent_id: FORK.agentId,
        agent_type: "Explore",
        stop_hook_active: false,
        last_assistant_message: "",
      },
    },
  ]);
});

test("T-06-11: a fork's stop with no run id checks no file and leaves the key out", async () => {
  // arrange
  const checked: string[] = [];
  const { executor, observed } = hookRecorder();
  const session = mainSession("/s/a/2026_x.jsonl");
  const observer = createForkHookObserver(
    runtimeOf({ SubagentStop: ["stopper"] }),
    session.pi,
    executor,
    (file) => {
      checked.push(file);
      return Promise.resolve(true);
    },
  );

  // act
  await observer.stopped(session.ctx, { ...FORK, finalOutput: "Done.", runId: undefined });

  // assert
  assert.deepStrictEqual(checked, []);
  assert.deepStrictEqual(observed, [
    {
      pluginId: "stopper",
      event: {
        agent_id: FORK.agentId,
        agent_type: "Explore",
        stop_hook_active: false,
        last_assistant_message: "Done.",
      },
    },
  ]);
});

test("D-RG4-04: a fork's stop whose bridge loads again while its hooks run shows nothing", async () => {
  // arrange
  const runtime = runtimeOf({ SubagentStop: ["stopper"] });
  const session = mainSession(undefined);
  const executor: HookExecutor = () => {
    runtime.advanceGeneration();
    return Promise.resolve(NOTICE);
  };

  const observer = createForkHookObserver(runtime, session.pi, executor);

  // act
  await observer.stopped(session.ctx, { ...FORK, finalOutput: "Done.", runId: undefined });

  // assert
  assert.deepStrictEqual(session.shown(), []);
});

test("D-RG6-03: a fork's failure runs StopFailure with its error type, its error, and the fork's identity", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);
  const observer = createForkHookObserver(
    runtimeOf({ StopFailure: ["failure"] }),
    session.pi,
    executor,
  );

  // act
  await observer.failed(session.ctx, { ...FORK, error: "Rate limit reached (429)" });

  // assert
  assert.deepStrictEqual(observed, [
    {
      pluginId: "failure",
      event: {
        error: "rate_limit",
        error_details: "Rate limit reached (429)",
        last_assistant_message: "Rate limit reached (429)",
        agent_id: FORK.agentId,
        agent_type: "Explore",
      },
    },
  ]);
});

test("D-RG6-03: a fork's failure with no error text leaves the message and details out", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);
  const observer = createForkHookObserver(
    runtimeOf({ StopFailure: ["failure"] }),
    session.pi,
    executor,
  );

  // act
  await observer.failed(session.ctx, { ...FORK, error: "" });

  // assert
  assert.deepStrictEqual(observed, [
    {
      pluginId: "failure",
      event: { error: "unknown", agent_id: FORK.agentId, agent_type: "Explore" },
    },
  ]);
});

const EVERY_EVENT = {
  SubagentStart: ["starter"],
  SubagentStop: ["stopper"],
  StopFailure: ["failure"],
} as const;

// The report of the child of `FORK`, under its agent's name.
function reportOf(
  marks: { readonly started: boolean; readonly ended: boolean },
  closed = true,
): ChildReports {
  return {
    expected: () => false,
    of: (key) => (key === FORK.agent ? { sessionId: "child-session", marks, closed } : undefined),
  };
}

for (const { marks, seen } of [
  {
    marks: { started: true, ended: true },
    seen: [],
  },
  {
    marks: { started: true, ended: false },
    seen: [
      ["stopper", "child-session"],
      ["failure", "child-session"],
    ],
  },
  {
    marks: { started: false, ended: true },
    seen: [["starter", "child-session"]],
  },
  {
    marks: { started: false, ended: false },
    seen: [
      ["starter", "child-session"],
      ["stopper", "child-session"],
      ["failure", "child-session"],
    ],
  },
]) {
  test(`D-FCH-04: with the marks ${JSON.stringify(marks)} the main session runs ${JSON.stringify(seen.map(([hook]) => hook))}, under the child's session id`, async () => {
    // arrange
    const { executor, observed } = hookRecorder();
    const session = mainSession(undefined);
    const observer = createForkHookObserver(
      runtimeOf(EVERY_EVENT, reportOf(marks)),
      session.pi,
      executor,
    );

    // act
    await observer.started(session.ctx, FORK);
    await observer.stopped(session.ctx, { ...FORK, finalOutput: "Done.", runId: undefined });
    await observer.failed(session.ctx, { ...FORK, error: "boom" });

    // assert
    assert.deepStrictEqual(
      observed.map(({ pluginId, event }) => [
        pluginId,
        (event as { readonly agent_id: string }).agent_id,
      ]),
      seen,
    );
  });
}

for (const { started, seen } of [
  { started: true, seen: [] },
  { started: false, seen: ["starter"] },
]) {
  test(`D-FCH-04: the main session runs no end event for a detached fork that ${started ? "started" : "did not start"} itself`, async () => {
    // arrange
    const { executor, observed } = hookRecorder();
    const session = mainSession(undefined);
    const observer = createForkHookObserver(
      runtimeOf(EVERY_EVENT, reportOf({ started, ended: false }, false)),
      session.pi,
      executor,
    );

    // act
    await observer.started(session.ctx, FORK);
    await observer.failed(session.ctx, { ...FORK, error: "Detached at user request." });
    await observer.stopped(session.ctx, { ...FORK, finalOutput: "Done.", runId: undefined });

    // assert
    assert.deepStrictEqual(
      observed.map(({ pluginId }) => pluginId),
      seen,
    );
  });
}

test("D-FCH-04: a fork whose child left no report keeps its request id in each event", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);
  const observer = createForkHookObserver(
    runtimeOf(EVERY_EVENT, reportOf({ started: true, ended: true })),
    session.pi,
    executor,
  );
  const other = { ...FORK, agent: "Explore-fork-5e6f7081" };

  // act
  await observer.started(session.ctx, other);
  await observer.stopped(session.ctx, { ...other, finalOutput: "Done.", runId: undefined });
  await observer.failed(session.ctx, { ...other, error: "boom" });

  // assert
  assert.deepStrictEqual(
    observed.map(({ pluginId, event }) => [
      pluginId,
      (event as { readonly agent_id: string }).agent_id,
    ]),
    [
      ["starter", FORK.agentId],
      ["stopper", FORK.agentId],
      ["failure", FORK.agentId],
    ],
  );
});

test("D-FCH-02: the notice of a child that a foreground child observes shows in the main session", async () => {
  // arrange
  const main = mainSession(undefined);
  const child = mainSession(undefined);
  const base = runtimeOf({ SubagentStop: ["stopper"] });
  const runtime = createHooksRuntime({
    foreground: {
      root: { sessionId: "main-session", transcriptPath: "" },
      projectFolder: "/project",
      claudeAgent: () => undefined,
      host: () => ({ pi: main.pi, ctx: main.ctx }),
      isOpen: () => true,
      marks: { started: true, ended: false },
      ended: new AbortController().signal,
    },
  });
  runtime.setRoutingBucket("SubagentStop", base.getRoutingBucket("SubagentStop"));

  // act
  await runObservedSubagentStop(
    runtime,
    child.pi,
    child.ctx,
    hookRecorder({ stopper: NOTICE }).executor,
    { ...FORK, transcriptPath: undefined, finalOutput: "Done." },
    () => true,
    "tool call subagent-1",
  );

  // assert
  assert.deepStrictEqual(main.shown(), ["SubagentStop:Explore says: Checked the files."]);
  assert.deepStrictEqual(child.shown(), []);
});

test("a reload while the parent task lookup is pending skips every observed stop handler", async () => {
  // arrange
  const { executor, observed } = hookRecorder();
  const session = mainSession(undefined);
  const runtime = runtimeOf({ SubagentStop: ["stopper"] });
  const generation = runtime.currentGeneration();
  let reply: (value: unknown) => void = () => assert.fail("expected a status request");
  const pi = {
    ...session.pi,
    getAllTools: () => [{ name: "subagent" }],
    events: {
      on(_channel: string, handler: (value: unknown) => void) {
        reply = handler;
        return () => undefined;
      },
      emit: () => undefined,
    },
  } as unknown as ExtensionAPI;

  // act
  const pending = runObservedSubagentStop(
    runtime,
    pi,
    session.ctx,
    executor,
    { ...FORK, transcriptPath: undefined, finalOutput: "Done." },
    () => generation === runtime.currentGeneration(),
    "fork 1a2b3c4d-request",
  );
  runtime.advanceGeneration();
  reply(undefined);
  await pending;

  // assert
  assert.deepStrictEqual(observed, []);
  assert.deepStrictEqual(session.shown(), []);
});
