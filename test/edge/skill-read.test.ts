import assert from "node:assert/strict";
import { homedir } from "node:os";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

import { It, mock, verify, when } from "strong-mock";

import {
  attachWithReadFill,
  defaultSkillReadPorts,
  registerSkillReadFill,
  skillReadFillPorts,
} from "../../extensions/pi-claude-marketplace/edge/skill-read.ts";
import { NO_SKILL_HOOK_STARTER } from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts";
import { stagedSkillStart } from "../../extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts";
import { RefusedPluginOptionError } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import type { RunSettings } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";
import type {
  MainSession,
  SkillReadFillPorts,
} from "../../extensions/pi-claude-marketplace/edge/skill-read.ts";
import type { ModelContentDependencies } from "../../extensions/pi-claude-marketplace/orchestrators/content-fill.ts";
import type {
  ForkEnd,
  ForkRunner,
  ForkStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type { PluginNamesCache } from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type {
  SkillHooksStart,
  SkillHookStarter,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts";
import type {
  SkillReadFill,
  SkillReadFork,
  SkillReadRequest,
  SkillReadStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  ToolResultEvent,
  ToolResultEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AttachChildHooks } from "../../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

type ToolResultListener = (
  event: ToolResultEvent,
  ctx: ExtensionContext,
) => ToolResultEventResult | undefined | Promise<ToolResultEventResult | undefined>;
type ReadFill = (request: SkillReadRequest) => Promise<SkillReadFill | undefined>;
type StartOf = (request: SkillReadRequest) => Promise<SkillReadStart | undefined>;
type ForkOf = (request: SkillReadRequest) => Promise<SkillReadFork | undefined>;
type StartRecord = Pick<RunRecord, "start">;
type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

const SKILL = "/workspace/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md";

const GREET_SKILL: PiCommand = {
  name: "skill:demo-greet",
  source: "skill",
  sourceInfo: { path: SKILL, source: "extension", scope: "temporary", origin: "top-level" },
};

/** What the fill gives a read whose text becomes `text`. */
function filled(text: string): SkillReadFill {
  return { kind: "text", text };
}

/** A record that no read may start. */
function idleRecord(): StartRecord {
  return mock<StartRecord>({ exactParams: true, name: "run record" });
}

/** The forks and the name table of a handler, the fork a read starts, and the starter of its hooks. */
interface ForkPorts {
  readonly forks?: ForkRunner;
  readonly names?: PluginNamesCache;
  readonly forkOf?: ForkOf;
  readonly startHooks?: SkillHookStarter;
}

/** Registers the handler on a strict Pi mock and captures its listener. */
function register(
  fill: ReadFill,
  record: StartRecord = idleRecord(),
  startOf: StartOf = () => Promise.resolve(undefined),
  {
    forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" }),
    names = mock<PluginNamesCache>({ exactParams: true, name: "plugin names" }),
    forkOf = () => Promise.resolve(undefined),
    startHooks = NO_SKILL_HOOK_STARTER,
  }: ForkPorts = {},
): {
  pi: ExtensionAPI;
  listener: (event: ToolResultEvent, ctx: ExtensionContext) => unknown;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const listener = It.willCapture<ToolResultListener>("tool result");
  when(() => {
    pi.on("tool_result", listener);
  })
    .thenReturn()
    .times(1);
  registerSkillReadFill(pi, record, forks, names, {
    fill,
    home: () => "/home/ada",
    startOf,
    startHooks,
    forkOf,
  });
  return {
    pi,
    listener: (event, ctx) => {
      if (listener.value === undefined) {
        throw new Error("the handler registered no tool result listener");
      }

      return listener.value(event, ctx);
    },
  };
}

test("D-PO2-01 / D-RG10-01: the production ports fill and fork a read through the given reads, and start its hooks through the given starter", async () => {
  // arrange
  const content = "---\ncontext: fork\nbackground: false\n---\n\nWord ${user_config.word}.";
  const dependencies: ModelContentDependencies = {
    getAgentDir: () => "/agent",
    readFile: (file) =>
      file === SKILL
        ? Promise.resolve(content)
        : Promise.reject(new Error(`unexpected read of ${file}`)),
    optionsOf: () => Promise.reject(new RefusedPluginOptionError("word", "a reason.")),
    token: () => "0f0f",
  };
  const startHooks: SkillHookStarter = { start: () => Promise.resolve() };
  const plain: ModelContentDependencies = {
    ...dependencies,
    readFile: () => Promise.resolve(content.replace("${user_config.word}", "core")),
  };

  // act
  const refusing = defaultSkillReadPorts(dependencies, startHooks);
  const ports = defaultSkillReadPorts(plain, startHooks);

  // assert
  assert.deepStrictEqual(await refusing.fill(fillRequest({ text: content })), {
    kind: "refused",
    message: 'Plugin option "word" has no usable value. a reason.',
  });
  assert.deepStrictEqual(await ports.forkOf(fillRequest({ text: await plain.readFile(SKILL) })), {
    name: "demo-greet",
    fork: {
      frontmatter: { agent: undefined, waits: true },
      task:
        "Base directory for this skill: " +
        "/workspace/.pi/pi-claude-marketplace/resources/skills/demo-greet\n\nWord core.",
    },
    settings: undefined,
  } satisfies SkillReadFork);
  assert.deepStrictEqual(
    { home: ports.home, startOf: ports.startOf, startHooks: ports.startHooks },
    { home: homedir, startOf: stagedSkillStart, startHooks },
  );
});

/** A read result whose input is `input` and whose one content block is `text`. */
function readResult(input: Record<string, unknown>, text: string): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: "call-1",
    toolName: "read",
    input,
    content: [{ type: "text", text }],
    isError: false,
    details: undefined,
  };
}

/**
 * A context whose directory, trust, and session a fill reads once; a start reads its model once when `model` is given.
 */
function fillContext(model?: PiModel, projectTrusted = true): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  if (model !== undefined) {
    when(() => ctx.model)
      .thenReturn(model)
      .times(1);
  }

  const sessionManager = mock<ExtensionContext["sessionManager"]>({
    exactParams: true,
    name: "session manager",
  });
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(projectTrusted)
    .times(1);
  when(() => ctx.sessionManager)
    .thenReturn(sessionManager)
    .times(1);
  when(() => sessionManager.getSessionId())
    .thenReturn("session-1")
    .times(1);
  return ctx;
}

/** Arms `pi` for the one command list and thinking level a fill reads. */
function armFill(pi: ExtensionAPI): void {
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
}

function fillRequest(overrides: Partial<SkillReadRequest>): SkillReadRequest {
  return {
    commands: [GREET_SKILL],
    file: SKILL,
    text: "Greet $ARGUMENTS.",
    offset: undefined,
    limit: undefined,
    cwd: "/workspace",
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "low",
    ...overrides,
  };
}

for (const { requested, file } of [
  { requested: SKILL, file: SKILL },
  { requested: ".pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md", file: SKILL },
  { requested: "~/skills/SKILL.md", file: "/home/ada/skills/SKILL.md" },
  { requested: "~", file: "/home/ada" },
]) {
  test(`D-CF1-03: replaces the read text of ${requested} with the filled text`, async () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    when(() => fill(fillRequest({ file })))
      .thenResolve(filled("Greet ."))
      .times(1);
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: requested }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    verify(pi);
    verify(ctx);
    verify(fill);
  });
}

for (const { relation, agentDir, projectTrusted } of [
  { relation: "shared", agentDir: "/workspace/.pi", projectTrusted: false },
  { relation: "distinct", agentDir: "/agent", projectTrusted: true },
] as const) {
  test(`ISO-04: a read in a trusted project whose scope roots are ${relation} fills with the project ${projectTrusted ? "loaded" : "unloaded"}`, async (t) => {
    // arrange
    restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
    process.env.PI_CODING_AGENT_DIR = agentDir;
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    when(() => fill(fillRequest({ projectTrusted })))
      .thenResolve(filled("Greet ."))
      .times(1);
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    verify(pi);
    verify(ctx);
    verify(fill);
  });
}

for (const { input, offset, limit } of [
  { input: { offset: 3, limit: 2 }, offset: 3, limit: 2 },
  { input: { offset: "3", limit: "2" }, offset: undefined, limit: undefined },
]) {
  test(`D-CF1-03: passes the read call's offset ${JSON.stringify(input.offset)} and limit ${JSON.stringify(input.limit)} to the fill as ${String(offset)} and ${String(limit)}`, async () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    when(() => fill(fillRequest({ offset, limit })))
      .thenResolve(filled("Greet ."))
      .times(1);
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(
      readResult({ path: SKILL, ...input }, "Greet $ARGUMENTS."),
      ctx,
    );

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    verify(pi);
    verify(ctx);
    verify(fill);
  });
}

for (const { title, fill } of [
  {
    title: "the fill keeps the text",
    fill: (): Promise<SkillReadFill | undefined> => Promise.resolve(undefined),
  },
  {
    title: "the fill returns the same text",
    fill: (): Promise<SkillReadFill | undefined> => Promise.resolve(filled("Greet $ARGUMENTS.")),
  },
  {
    title: "the fill fails",
    fill: (): Promise<SkillReadFill | undefined> => Promise.reject(new Error("EACCES")),
  },
]) {
  test(`D-CF1-03: leaves the read result unchanged when ${title}`, async () => {
    // arrange
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.strictEqual(replaced, undefined);
    verify(pi);
    verify(ctx);
  });
}

for (const { title, event } of [
  {
    title: "another tool's result",
    event: { ...readResult({ path: SKILL }, "Greet $ARGUMENTS."), toolName: "grep" },
  },
  {
    title: "a failed read",
    event: { ...readResult({ path: SKILL }, "ENOENT"), isError: true },
  },
  {
    title: "a read of an image",
    event: {
      ...readResult({ path: SKILL }, "Read image file [image/png]"),
      content: [
        { type: "text", text: "Read image file [image/png]" },
        { type: "image", data: "aGk=", mimeType: "image/png" },
      ],
    },
  },
  {
    title: "a read whose content is an image alone",
    event: {
      ...readResult({ path: SKILL }, ""),
      content: [{ type: "image", data: "aGk=", mimeType: "image/png" }],
    },
  },
  {
    title: "a read with no content",
    event: { ...readResult({ path: SKILL }, ""), content: [] },
  },
  {
    title: "a read whose path is not a string",
    event: readResult({ path: 7 }, "Greet $ARGUMENTS."),
  },
] satisfies { title: string; event: ToolResultEvent }[]) {
  test(`D-CF1-03 / D-RG5-05: passes ${title} through without a fill or a start`, () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    const startOf = mock<StartOf>({ exactParams: true, name: "start of" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const { pi, listener } = register(fill, idleRecord(), startOf);

    // act
    const replaced = listener(event, ctx);

    // assert
    assert.strictEqual(replaced, undefined);
    verify(pi);
    verify(ctx);
    verify(fill);
    verify(startOf);
  });
}

test("logs the message of a fill that fails", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = fillContext();
  const { pi, listener } = register(() => Promise.reject(new Error("EACCES")));
  armFill(pi);

  // act
  await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(diagnostics, ["[skills] a skill read fill failed: EACCES"]);
});

test("D-PO2-07: a refused read gives the model the reason as a failed result and starts no setting, no hook, and no fork", async () => {
  // arrange
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  const record = idleRecord();
  const startOf = mock<StartOf>({ exactParams: true, name: "start of" });
  const startHooks = mock<SkillHookStarter>({ exactParams: true, name: "hook starter" });
  const ctx = fillContext();
  const { pi, listener } = register(
    () => Promise.resolve({ kind: "refused", message: "The option has no value." }),
    record,
    startOf,
    { forks, startHooks },
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, {
    content: [{ type: "text", text: "The option has no value." }],
    isError: true,
  });
  verify(forks);
  verify(record);
  verify(startOf);
  verify(startHooks);
  verify(ctx);
});

const HIGH: RunSettings = { effort: "high", limits: ["Write"] };

const MODEL = { id: "model-1" } as PiModel;

for (const { title, fill, expectedResult } of [
  {
    title: "a read whose text the fill changes",
    fill: (): Promise<SkillReadFill | undefined> => Promise.resolve(filled("Greet .")),
    expectedResult: { content: [{ type: "text", text: "Greet ." }] },
  },
  {
    title: "a read whose text the fill keeps",
    fill: (): Promise<SkillReadFill | undefined> => Promise.resolve(undefined),
    expectedResult: undefined,
  },
  {
    title: "a read whose fill fails",
    fill: (): Promise<SkillReadFill | undefined> => Promise.reject(new Error("EACCES")),
    expectedResult: undefined,
  },
]) {
  test(`D-RG5-05: starts the staged skill's settings for the context's model at ${title}`, async () => {
    // arrange
    const record = mock<StartRecord>({ exactParams: true, name: "run record" });
    when(() => {
      record.start(HIGH, MODEL);
    })
      .thenReturn()
      .times(1);
    const startOf = mock<StartOf>({ exactParams: true, name: "start of" });
    when(() => startOf(fillRequest({})))
      .thenResolve({ settings: HIGH, hooks: undefined })
      .times(1);
    const ctx = fillContext(MODEL);
    const { pi, listener } = register(fill, record, startOf);
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, expectedResult);
    verify(record);
    verify(startOf);
    verify(ctx);
  });
}

/** A starter that records each start it is given and the context it runs in, in `starts`. */
function recordingStarter(
  starts: [SkillHooksStart | undefined, unknown][],
  outcome: () => Promise<void> = () => Promise.resolve(),
): SkillHookStarter {
  return {
    start: (start, context) => {
      starts.push([start, context]);
      return outcome();
    },
  };
}

const GUARD_START: SkillHooksStart = {
  skill: "demo-greet",
  file: SKILL,
  hooks: { PreToolUse: [{ hooks: [{ type: "command", command: "${CLAUDE_PLUGIN_ROOT}/pre" }] }] },
  declared: true,
};

test("D-RG5-05 / D-RG10-01: a read of a file that gives no start starts no settings and gives the starter nothing to start", async () => {
  // arrange
  const starts: [SkillHooksStart | undefined, unknown][] = [];
  const ctx = fillContext();
  const { pi, listener } = register(
    () => Promise.resolve(filled("Greet .")),
    idleRecord(),
    () => Promise.resolve(undefined),
    { startHooks: recordingStarter(starts) },
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
  assert.deepStrictEqual(starts, [[undefined, ctx]]);
  verify(ctx);
});

for (const { title, settings, model, expectedSteps } of [
  {
    title: "after its settings",
    settings: HIGH,
    model: MODEL,
    expectedSteps: ["settings", "hooks"],
  },
  {
    title: "when it sets no run setting",
    settings: undefined,
    model: undefined,
    expectedSteps: ["hooks"],
  },
]) {
  test(`D-RG10-01: a read starts the staged skill's hooks in the read's context ${title}`, async () => {
    // arrange
    const steps: string[] = [];
    const starts: [SkillHooksStart | undefined, unknown][] = [];
    const record: StartRecord = {
      start: (started, startModel) => {
        assert.deepStrictEqual([started, startModel], [HIGH, MODEL]);
        steps.push("settings");
      },
    };
    const startHooks = recordingStarter(starts, () => {
      steps.push("hooks");
      return Promise.resolve();
    });
    const ctx = fillContext(model);
    const { pi, listener } = register(
      () => Promise.resolve(filled("Greet .")),
      record,
      () => Promise.resolve({ settings, hooks: GUARD_START }),
      { startHooks },
    );
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    assert.deepStrictEqual(steps, expectedSteps);
    assert.deepStrictEqual(starts, [[GUARD_START, ctx]]);
    verify(ctx);
  });
}

test("NFR-2: a read whose request cannot be built starts nothing and keeps its text", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, listener } = register(
    () => Promise.reject(new Error("no fill")),
    idleRecord(),
    () => Promise.reject(new Error("no settings")),
  );
  when(() => pi.getCommands())
    .thenThrow(new Error("no commands"))
    .times(1);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.strictEqual(replaced, undefined);
  assert.deepStrictEqual(diagnostics, ["[skills] a skill read fill failed: no commands"]);
  verify(ctx);
});

for (const { title, record, startOf, outcome, model, expectedStarts, expectedLog } of [
  {
    title: "a start read that throws",
    record: idleRecord,
    model: undefined,
    startOf: (): Promise<SkillReadStart | undefined> => Promise.reject(new TypeError("EACCES")),
    outcome: (): Promise<void> => Promise.resolve(),
    expectedStarts: [],
    expectedLog: "[run-settings] a skill read start failed: TypeError",
  },
  {
    title: "a settings start that throws a non-error",
    record: (): StartRecord => ({
      start: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: a thrown value that is no Error
        throw "no level";
      },
    }),
    startOf: (): Promise<SkillReadStart | undefined> =>
      Promise.resolve({ settings: HIGH, hooks: GUARD_START }),
    outcome: (): Promise<void> => Promise.resolve(),
    model: MODEL,
    expectedStarts: [],
    expectedLog: "[run-settings] a skill read start failed: string",
  },
  {
    title: "a hooks start that rejects",
    record: idleRecord,
    startOf: (): Promise<SkillReadStart | undefined> =>
      Promise.resolve({ settings: undefined, hooks: GUARD_START }),
    outcome: (): Promise<void> => Promise.reject(new RangeError("no routing")),
    model: undefined,
    expectedStarts: [GUARD_START],
    expectedLog: "[run-settings] a skill read start failed: RangeError",
  },
]) {
  test(`NFR-2: ${title} leaves the filled result with one debug line`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const starts: [SkillHooksStart | undefined, unknown][] = [];
    const ctx = fillContext(model);
    const { pi, listener } = register(() => Promise.resolve(filled("Greet .")), record(), startOf, {
      startHooks: recordingStarter(starts, outcome),
    });
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    assert.deepStrictEqual(
      starts.map(([start]) => start),
      expectedStarts,
    );
    assert.deepStrictEqual(diagnostics, [expectedLog]);
    verify(ctx);
  });
}

const READ_FORK: SkillReadFork = {
  name: "demo-greet",
  fork: {
    frontmatter: { agent: undefined, waits: true },
    task: "Base directory for this skill: /workspace/.pi/skills/demo-greet\n\nGreet .",
  },
  settings: HIGH,
};

/**
 * The fork that `READ_FORK` starts from `ctx` with the stop `stop`, and with
 * the settings and model of `changes`.
 */
function forkStart(
  stop: AbortSignal | undefined,
  changes: Pick<ForkStart, "settings" | "model"> = { settings: HIGH, model: undefined },
): ForkStart {
  return {
    name: "demo-greet",
    task: READ_FORK.fork.task,
    fork: READ_FORK.fork.frontmatter,
    sessionId: "session-1",
    cwd: "/workspace",
    projectTrusted: true,
    mode: "rpc",
    stop,
    ...changes,
  };
}

/** A fill context that also gives the fork its mode and its stop, `modeReads` times. */
function forkContext(
  stop: AbortSignal | undefined,
  modeReads = 1,
  model?: PiModel,
): ExtensionContext {
  const ctx = fillContext(model);
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(modeReads);
  when(() => ctx.signal)
    .thenReturn(stop)
    .times(1);
  return ctx;
}

/** A name table that knows `demo-greet` as `claudeName`, or as nothing. */
function namesOf(claudeName: string | undefined): PluginNamesCache {
  const names = mock<PluginNamesCache>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/workspace", true))
    .thenResolve({
      aliases: new Map(),
      skills: new Map(
        claudeName === undefined ? [] : [["demo-greet", { name: claudeName, prefix: "demo" }]],
      ),
      commands: new Set(),
      commandClaudeNames: new Map(),
      notUserInvocable: new Set(),
      incomplete: false,
    })
    .times(1);
  return names;
}

/** A runner whose one fork of `start` from `ctx` ends with `end`. */
function forksEnding(start: ForkStart, ctx: ExtensionContext, end: ForkEnd): ForkRunner {
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() =>
    forks.run(
      start,
      It.matches((value) => value === ctx),
    ),
  )
    .thenResolve(end)
    .times(1);
  return forks;
}

for (const { title, end, expectedResult } of [
  {
    title: "a completed fork gets Claude Code's forked execution text with the result",
    end: { kind: "result", status: "completed", text: "Greeted." },
    expectedResult: {
      content: [
        {
          type: "text",
          text: 'Skill "demo:greet" completed (forked execution).\n\nResult:\nGreeted.',
        },
      ],
      isError: false,
    },
  },
  {
    title: "a failed fork gets the fork's error as an error",
    end: { kind: "result", status: "failed", text: "The child failed." },
    expectedResult: { content: [{ type: "text", text: "The child failed." }], isError: true },
  },
  {
    title: "a stopped fork gets Claude Code's interruption text as an error",
    end: { kind: "result", status: "cancelled", text: "[Request interrupted by user]" },
    expectedResult: {
      content: [{ type: "text", text: "[Request interrupted by user]" }],
      isError: true,
    },
  },
  {
    title: "a fork that the shutdown ends gets Claude Code's interruption text as an error",
    end: { kind: "shutdown" },
    expectedResult: {
      content: [{ type: "text", text: "[Request interrupted by user]" }],
      isError: true,
    },
  },
] satisfies { title: string; end: ForkEnd; expectedResult: ToolResultEventResult }[]) {
  test(`D-RG6-01 / D-RG6-04: a read of a skill that forks waits, and ${title} with no fill and no start`, async () => {
    // arrange
    const stop = new AbortController().signal;
    const ctx = forkContext(stop);
    const forks = forksEnding(forkStart(stop), ctx, end);
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    const startOf = mock<StartOf>({ exactParams: true, name: "start of" });
    const startHooks = mock<SkillHookStarter>({ exactParams: true, name: "hook starter" });
    const { pi, listener } = register(fill, idleRecord(), startOf, {
      forks,
      names: namesOf("demo:greet"),
      forkOf: () => Promise.resolve(READ_FORK),
      startHooks,
    });
    armFill(pi);

    // act
    const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

    // assert
    assert.deepStrictEqual(replaced, expectedResult);
    verify(forks);
    verify(fill);
    verify(startOf);
    verify(startHooks);
    verify(ctx);
  });
}

test("D-RG6-02: a read of a skill whose fork launches in the background gets Claude Code's launch text with no fill and no start", async () => {
  // arrange
  const ctx = forkContext(undefined);
  const forks = forksEnding(forkStart(undefined), ctx, { kind: "launched", asyncId: "run-7" });
  const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
  const record = idleRecord();
  const { pi, listener } = register(fill, record, undefined, {
    forks,
    names: namesOf("demo:greet"),
    forkOf: () => Promise.resolve(READ_FORK),
  });
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, {
    content: [
      {
        type: "text",
        text:
          'Skill "demo:greet" launched (forked execution, running in the background).\n\n' +
          "Running in the background as run-7",
      },
    ],
    isError: false,
  });
  verify(forks);
  verify(fill);
  verify(record);
  verify(ctx);
});

test("D-RG6-01: a fork whose skill the name table lacks is named by its generated name", async () => {
  // arrange
  const ctx = forkContext(undefined);
  const forks = forksEnding(forkStart(undefined), ctx, {
    kind: "result",
    status: "completed",
    text: "Greeted.",
  });
  const names = namesOf(undefined);
  const { pi, listener } = register(
    mock<ReadFill>({ exactParams: true, name: "read fill" }),
    idleRecord(),
    undefined,
    { forks, names, forkOf: () => Promise.resolve(READ_FORK) },
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, {
    content: [
      {
        type: "text",
        text: 'Skill "demo-greet" completed (forked execution).\n\nResult:\nGreeted.',
      },
    ],
    isError: false,
  });
  verify(forks);
  verify(names);
  verify(pi);
  verify(ctx);
});

test("NFR-2: a fork whose name table read fails still runs, named by its generated name, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = forkContext(undefined);
  const forks = forksEnding(forkStart(undefined), ctx, {
    kind: "result",
    status: "completed",
    text: "Greeted.",
  });
  const names = mock<PluginNamesCache>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/workspace", true))
    .thenReject(new Error("state.json unreadable"))
    .times(1);
  const { pi, listener } = register(
    mock<ReadFill>({ exactParams: true, name: "read fill" }),
    idleRecord(),
    undefined,
    { forks, names, forkOf: () => Promise.resolve(READ_FORK) },
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, {
    content: [
      {
        type: "text",
        text: 'Skill "demo-greet" completed (forked execution).\n\nResult:\nGreeted.',
      },
    ],
    isError: false,
  });
  assert.deepStrictEqual(diagnostics, [
    "[fork] a skill read name lookup failed: state.json unreadable",
  ]);
  verify(forks);
  verify(names);
  verify(pi);
  verify(ctx);
});

/** A notice entry with its random invocation id left out. */
function withoutInvocationId(entry: unknown): unknown {
  const { origin, ...rest } = entry as { origin: Record<string, unknown> };
  const { invocationId: _invocationId, ...kept } = origin;
  return { ...rest, origin: kept };
}

/** Arms `pi` for the notification run of one notice and expects its diagnostic. */
function expectInlineNotice(pi: ExtensionAPI): void {
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
  when(() => {
    pi.appendEntry(
      "claude-plugin",
      It.matches((entry: unknown) =>
        isDeepStrictEqual(withoutInvocationId(entry), {
          schemaVersion: 1,
          kind: "diagnostic",
          origin: { kind: "command", commandId: "skill" },
          severity: "warning",
          needsReload: false,
          header: "The skill demo:greet ran in this session, not in a child.",
          lines: ["pi-subagents did not answer."],
        }),
      ),
    );
  })
    .thenReturn()
    .times(1);
}

test("D-RG6-05: a read whose fork pi-subagents does not take gets the fill and one start with the notice", async () => {
  // arrange
  const ctx = forkContext(undefined, 2, MODEL);
  const forks = forksEnding(forkStart(undefined), ctx, { kind: "inline", reason: "not-loaded" });
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(HIGH, MODEL);
  })
    .thenReturn()
    .times(1);
  const { pi, listener } = register(
    () => Promise.resolve(filled("Greet .")),
    record,
    () => Promise.resolve({ settings: HIGH, hooks: undefined }),
    { forks, names: namesOf("demo:greet"), forkOf: () => Promise.resolve(READ_FORK) },
  );
  armFill(pi);
  expectInlineNotice(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
  verify(record);
  verify(pi);
  verify(ctx);
});

test("NFR-2 / D-RG5-05: a read whose fork check throws gets the fill and one start with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = fillContext(MODEL);
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(HIGH, MODEL);
  })
    .thenReturn()
    .times(1);
  const { pi, listener } = register(
    () => Promise.resolve(filled("Greet .")),
    record,
    () => Promise.resolve({ settings: HIGH, hooks: undefined }),
    { forkOf: () => Promise.reject(new Error("EACCES")) },
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
  assert.deepStrictEqual(diagnostics, ["[fork] a skill read fork check failed: EACCES"]);
  verify(record);
  verify(ctx);
});

test("D-RG6-04: a read whose fork run throws gets the error as a failed result with no fill and no start", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = forkContext(undefined);
  const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
  const startOf = mock<StartOf>({ exactParams: true, name: "start of" });
  const startHooks = mock<SkillHookStarter>({ exactParams: true, name: "hook starter" });
  const { pi, listener } = register(fill, idleRecord(), startOf, {
    forkOf: () => Promise.resolve(READ_FORK),
    forks: { run: () => Promise.reject(new Error("bus gone")), endAll: () => undefined },
    names: namesOf("demo:greet"),
    startHooks,
  });
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, {
    content: [{ type: "text", text: "bus gone" }],
    isError: true,
  });
  assert.deepStrictEqual(diagnostics, ["[fork] a skill read fork failed: bus gone"]);
  verify(fill);
  verify(startOf);
  verify(startHooks);
});

test("FMRUN-04: two reads that fork in one tool batch each get their own child's result", async () => {
  // arrange
  const wave = "/workspace/.pi/pi-claude-marketplace/resources/skills/demo-wave/SKILL.md";
  const waveFork: SkillReadFork = { ...READ_FORK, name: "demo-wave" };
  const waiting = new Map<string, (end: ForkEnd) => void>();
  const forks: ForkRunner = {
    run: (start) =>
      new Promise((resolve) => {
        waiting.set(start.name, resolve);
      }),
    endAll: () => undefined,
  };
  const names = mock<PluginNamesCache>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/workspace", true))
    .thenResolve({
      aliases: new Map(),
      skills: new Map([
        ["demo-greet", { name: "demo:greet", prefix: "demo" }],
        ["demo-wave", { name: "demo:wave", prefix: "demo" }],
      ]),
      commands: new Set(),
      commandClaudeNames: new Map(),
      notUserInvocable: new Set(),
      incomplete: false,
    })
    .times(2);
  const { pi, listener } = register(
    mock<ReadFill>({ exactParams: true, name: "read fill" }),
    idleRecord(),
    undefined,
    {
      forks,
      names,
      forkOf: (request) => Promise.resolve(request.file === wave ? waveFork : READ_FORK),
    },
  );
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(2);
  const greetingContext = forkContext(undefined);
  const wavingContext = forkContext(undefined);
  const greeting = listener(readResult({ path: SKILL }, "Greet."), greetingContext);
  const waving = listener(readResult({ path: wave }, "Wave."), wavingContext);
  while (waiting.size < 2) {
    await new Promise((resolve) => setImmediate(resolve));
  }

  // act
  waiting.get("demo-wave")?.({ kind: "result", status: "completed", text: "Waved." });
  waiting.get("demo-greet")?.({ kind: "result", status: "completed", text: "Greeted." });

  // assert
  assert.deepStrictEqual(
    [await greeting, await waving],
    [
      {
        content: [
          {
            type: "text",
            text: 'Skill "demo:greet" completed (forked execution).\n\nResult:\nGreeted.',
          },
        ],
        isError: false,
      },
      {
        content: [
          {
            type: "text",
            text: 'Skill "demo:wave" completed (forked execution).\n\nResult:\nWaved.',
          },
        ],
        isError: false,
      },
    ],
  );
  verify(names);
  verify(pi);
  verify(greetingContext);
  verify(wavingContext);
});

type RegistryModel = ReturnType<ExtensionContext["modelRegistry"]["getAll"]>[number];

const SESSION_MODEL = { provider: "faux", id: "faux-1" } as RegistryModel;

const HAIKU = { provider: "faux", id: "claude-haiku-5-5" } as RegistryModel;

/** The settings with the `model` value `model`, and the read fork of `demo-greet` with them. */
function modelRead(model: string): {
  readonly settings: RunSettings;
  readonly read: SkillReadFork;
} {
  const settings: RunSettings = { effort: "high", limits: ["Write"], model };
  return { settings, read: { ...READ_FORK, settings } };
}

/**
 * A fork context that also gives one read of Pi's registry, which lists
 * `models` with a key, and the session's model at the resolve and, when the
 * fork ends in the session, at the start.
 */
function modelForkContext(
  models: readonly RegistryModel[],
  inline: boolean,
): { readonly ctx: ExtensionContext; readonly registry: ExtensionContext["modelRegistry"] } {
  const ctx = forkContext(undefined, inline ? 2 : 1);
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => ctx.model)
    .thenReturn(SESSION_MODEL)
    .times(inline ? 2 : 1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(2);
  when(() => registry.getAll())
    .thenReturn([...models])
    .times(1);
  when(() => registry.getAvailable())
    .thenReturn([...models])
    .times(1);
  return { ctx, registry };
}

const GREETED: ToolResultEventResult = {
  content: [
    {
      type: "text",
      text: 'Skill "demo:greet" completed (forked execution).\n\nResult:\nGreeted.',
    },
  ],
  isError: false,
};

test("D-RG7-06: a read of a skill that forks with a model resolves it once and gives its fork that model", async () => {
  // arrange
  const { settings, read } = modelRead("haiku");
  const { ctx, registry } = modelForkContext([SESSION_MODEL, HAIKU], false);
  const forks = forksEnding(forkStart(undefined, { settings, model: HAIKU }), ctx, {
    kind: "result",
    status: "completed",
    text: "Greeted.",
  });
  const record = idleRecord();
  const { pi, listener } = register(
    mock<ReadFill>({ exactParams: true, name: "read fill" }),
    record,
    undefined,
    {
      forks,
      names: namesOf("demo:greet"),
      forkOf: () => Promise.resolve(read),
    },
  );
  armFill(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, GREETED);
  verify(forks);
  verify(record);
  verify(registry);
  verify(ctx);
});

test("D-RG7-06: a read whose fork with a model ends in the session starts its settings on the session's model, with no target", async () => {
  // arrange
  const { settings, read } = modelRead("haiku");
  const { ctx, registry } = modelForkContext([SESSION_MODEL, HAIKU], true);
  const forks = forksEnding(forkStart(undefined, { settings, model: HAIKU }), ctx, {
    kind: "inline",
    reason: "not-loaded",
  });
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(
      settings,
      It.matches((model) => model === SESSION_MODEL),
    );
  })
    .thenReturn()
    .times(1);
  const { pi, listener } = register(
    () => Promise.resolve(filled("Greet .")),
    record,
    () => Promise.resolve({ settings, hooks: undefined }),
    { forks, names: namesOf("demo:greet"), forkOf: () => Promise.resolve(read) },
  );
  armFill(pi);
  expectInlineNotice(pi);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
  verify(record);
  verify(registry);
  verify(pi);
  verify(ctx);
});

test("D-RG7-03 / D-RG7-06: a read of a skill that forks with a model pi does not have warns once by the skill's Claude name and gives its fork no model", async () => {
  // arrange
  const { settings, read } = modelRead("banana");
  const { ctx, registry } = modelForkContext([SESSION_MODEL], false);
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const forks = forksEnding(forkStart(undefined, { settings, model: undefined }), ctx, {
    kind: "result",
    status: "completed",
    text: "Greeted.",
  });
  const { pi, listener } = register(
    mock<ReadFill>({ exactParams: true, name: "read fill" }),
    idleRecord(),
    undefined,
    {
      forks,
      names: namesOf("demo:greet"),
      forkOf: () => Promise.resolve(read),
    },
  );
  armFill(pi);
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
  when(() => {
    pi.appendEntry(
      "claude-plugin",
      It.matches((entry: unknown) =>
        isDeepStrictEqual(withoutInvocationId(entry), {
          schemaVersion: 1,
          kind: "diagnostic",
          origin: { kind: "command", commandId: "skill" },
          severity: "warning",
          needsReload: false,
          header: "The skill demo:greet runs on this session's model.",
          lines: ['pi has no model named "banana".'],
        }),
      ),
    );
  })
    .thenReturn()
    .times(1);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, GREETED);
  verify(forks);
  verify(registry);
  verify(pi);
  verify(ctx);
});

test("D-RG7-03: a read of a skill that does not fork with a model pi does not have reads no registry and warns nothing", async () => {
  // arrange
  const { settings } = modelRead("banana");
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(settings, MODEL);
  })
    .thenReturn()
    .times(1);
  const { pi, listener } = register(
    () => Promise.resolve(filled("Greet .")),
    record,
    () => Promise.resolve({ settings, hooks: undefined }),
  );
  armFill(pi);
  const ctx = fillContext(MODEL);

  // act
  const replaced = await listener(readResult({ path: SKILL }, "Greet $ARGUMENTS."), ctx);

  // assert
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
  verify(record);
  verify(pi);
  verify(ctx);
});

const CHILD_HOOKS: AttachChildHooks = () => Promise.resolve();

/** A main session whose commands, folder, trust, and session id a read of a child takes once. */
function readableHost(projectTrusted = true): MainSession {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "main API" });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  return { pi, ctx: fillContext(undefined, projectTrusted) };
}

/**
 * Attaches a child whose thinking level is `high` and whose folder is
 * `/child`. `read` gives its answer to one tool result.
 */
async function readingChild(
  host: () => MainSession | undefined,
  ports: SkillReadFillPorts,
): Promise<{ readonly read: (event: ToolResultEvent) => Promise<unknown> }> {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "child API" });
  const listener = It.willCapture<ToolResultListener>("child tool result");
  when(() => {
    pi.on("tool_result", listener);
  })
    .thenReturn()
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("high")
    .anyTimes();
  await attachWithReadFill(CHILD_HOOKS, host, ports)(pi, "child");
  return {
    read: async (event) => {
      assert.ok(listener.value !== undefined, "the child has a tool result listener");
      const ctx = mock<ExtensionContext>({ exactParams: true, name: "child context" });
      when(() => ctx.cwd)
        .thenReturn("/child")
        .anyTimes();
      return listener.value(event, ctx);
    },
  };
}

/** Fill ports whose fill is `fill`, with the home folder `/home/ada`. */
function fillPorts(fill: ReadFill): SkillReadFillPorts {
  return { fill, home: () => "/home/ada" };
}

/** A fill that no read may ask. */
function idleFill(): ReadFill {
  return mock<ReadFill>({ exactParams: true, name: "read fill" });
}

for (const { title, failure } of [
  { title: "attached", failure: undefined },
  { title: "could not attach", failure: new Error("no hooks") },
]) {
  test(`D-PO2-01: a child gets the read fill after its hooks, which ${title}`, async () => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "child API" });
    const listener = It.willCapture<ToolResultListener>("child tool result");
    when(() => {
      pi.on("tool_result", listener);
    })
      .thenReturn()
      .times(1);
    const main: MainSession = {
      pi: mock<ExtensionAPI>({ exactParams: true, name: "main API" }),
      ctx: mock<ExtensionContext>({ exactParams: true, name: "main context" }),
    };
    const attached: unknown[] = [];
    const attach: AttachChildHooks = (child, asker) => {
      attached.push({ child, asker, listens: listener.value !== undefined });
      return failure === undefined ? Promise.resolve() : Promise.reject(failure);
    };

    // act
    const [outcome] = await Promise.allSettled([
      attachWithReadFill(attach, () => main, fillPorts(idleFill()))(pi, "fork"),
    ]);

    // assert
    assert.deepStrictEqual(
      outcome,
      failure === undefined
        ? { status: "fulfilled", value: undefined }
        : { status: "rejected", reason: failure },
    );
    assert.strictEqual(attached.length, 1);
    const [call] = attached as { child: ExtensionAPI; asker: string; listens: boolean }[];
    assert.strictEqual(call?.child, pi);
    assert.deepStrictEqual([call.asker, call.listens], ["fork", false]);
    verify(pi);
  });
}

test("D-PO2-01: a child that starts after the main session ended gets its hooks' factory alone", async () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "child API" });
  const attached: { readonly child: ExtensionAPI; readonly asker: string }[] = [];
  const attach: AttachChildHooks = (child, asker) => {
    attached.push({ child, asker });
    return Promise.resolve();
  };

  // act
  await attachWithReadFill(attach, () => undefined, fillPorts(idleFill()))(pi, "child");

  // assert
  assert.deepStrictEqual(
    attached.map(({ child, asker }) => [child === pi, asker]),
    [[true, "child"]],
  );
  verify(pi);
});

for (const { requested, file } of [
  { requested: SKILL, file: SKILL },
  { requested: "notes/SKILL.md", file: "/child/notes/SKILL.md" },
  { requested: "~/skills/SKILL.md", file: "/home/ada/skills/SKILL.md" },
]) {
  test(`D-PO2-01: a child's read of ${requested} is filled for the main session, with the child's own thinking level`, async () => {
    // arrange
    const fill = idleFill();
    when(() => fill(fillRequest({ file, thinkingLevel: "high", offset: 6, limit: 2 })))
      .thenResolve(filled("Greet ."))
      .times(1);
    const main = readableHost();
    const child = await readingChild(() => main, fillPorts(fill));

    // act
    const replaced = await child.read(
      readResult({ path: requested, offset: 6, limit: 2 }, "Greet $ARGUMENTS."),
    );

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "Greet ." }] });
    verify(fill);
    verify(main.pi);
    verify(main.ctx);
  });
}

test("D-PO2-07: a child's read of a skill that does not start gives the reason as a failed result", async () => {
  // arrange
  const main = readableHost();
  const child = await readingChild(
    () => main,
    fillPorts(() => Promise.resolve({ kind: "refused", message: "The option has no value." })),
  );

  // act
  const replaced = await child.read(readResult({ path: SKILL }, "Greet $ARGUMENTS."));

  // assert
  assert.deepStrictEqual(replaced, {
    content: [{ type: "text", text: "The option has no value." }],
    isError: true,
  });
});

test("D-CF1-03: a child's read whose text the fill keeps stays as it is", async () => {
  // arrange
  const main = readableHost();
  const child = await readingChild(
    () => main,
    fillPorts(() => Promise.resolve(undefined)),
  );

  // act
  const replaced = await child.read(readResult({ path: SKILL }, "Hook text."));

  // assert
  assert.strictEqual(replaced, undefined);
});

for (const { title, event } of [
  {
    title: "a result of another tool",
    event: { ...readResult({ path: SKILL }, "Greet."), toolName: "grep" } as ToolResultEvent,
  },
  {
    title: "a failed read",
    event: { ...readResult({ path: SKILL }, "ENOENT"), isError: true } as ToolResultEvent,
  },
  { title: "a read with no path", event: readResult({}, "Greet.") },
]) {
  test(`D-PO2-01: ${title} in a child asks the main session for nothing`, async () => {
    // arrange
    const main: MainSession = {
      pi: mock<ExtensionAPI>({ exactParams: true, name: "main API" }),
      ctx: mock<ExtensionContext>({ exactParams: true, name: "main context" }),
    };
    const child = await readingChild(() => main, fillPorts(idleFill()));

    // act
    const replaced = await child.read(event);

    // assert
    assert.strictEqual(replaced, undefined);
  });
}

/** The text parts that two PostToolUse hooks added to a read. */
const FEEDBACK: ToolResultEvent["content"] = [
  { type: "text", text: "First feedback." },
  { type: "text", text: "Second feedback." },
];

/** The read of the staged skill with the hooks' feedback after the file's text. */
function readWithFeedback(): ToolResultEvent {
  const event = readResult({ path: SKILL }, "Greet $ARGUMENTS.");
  return { ...event, content: [...event.content, ...FEEDBACK] };
}

for (const { title, answer, replaced } of [
  {
    title: "fills the text of the file and keeps the parts",
    answer: filled("Greet ."),
    replaced: { content: [{ type: "text", text: "Greet ." }, ...FEEDBACK] },
  },
  {
    title: "puts the reason in place of the text and keeps the parts",
    answer: { kind: "refused", message: "The option has no value." },
    replaced: {
      content: [{ type: "text", text: "The option has no value." }, ...FEEDBACK],
      isError: true,
    },
  },
  {
    title: "stays as it is when the fill keeps the text",
    answer: undefined,
    replaced: undefined,
  },
] satisfies {
  title: string;
  answer: SkillReadFill | undefined;
  replaced: ToolResultEventResult | undefined;
}[]) {
  test(`D-PO2-01 / D-CF5-11: a read with hook feedback ${title}`, async () => {
    // arrange
    const fill = mock<ReadFill>({ exactParams: true, name: "read fill" });
    when(() => fill(fillRequest({})))
      .thenResolve(answer)
      .times(1);
    const ctx = fillContext();
    const { pi, listener } = register(fill);
    armFill(pi);

    // act
    const result = await listener(readWithFeedback(), ctx);

    // assert
    assert.deepStrictEqual(result, replaced);
    verify(fill);
    verify(ctx);
  });

  test(`D-PO2-01 / D-CF5-11: a child's read with hook feedback ${title}`, async () => {
    // arrange
    const fill = idleFill();
    when(() => fill(fillRequest({ thinkingLevel: "high" })))
      .thenResolve(answer)
      .times(1);
    const main = readableHost();
    const child = await readingChild(() => main, fillPorts(fill));

    // act
    const result = await child.read(readWithFeedback());

    // assert
    assert.deepStrictEqual(result, replaced);
    verify(fill);
  });
}

for (const { title, fill, starts } of [
  {
    title: "starts the skill's settings and hooks",
    fill: filled("Greet ."),
    starts: ["settings", "hooks"],
  },
  {
    title: "starts nothing when the skill is refused",
    fill: { kind: "refused", message: "The option has no value." },
    starts: [],
  },
] satisfies { title: string; fill: SkillReadFill; starts: string[] }[]) {
  test(`D-RG5-05 / D-CF5-11: a read with hook feedback ${title}`, async () => {
    // arrange
    const steps: string[] = [];
    const { pi, listener } = register(
      () => Promise.resolve(fill),
      { start: () => steps.push("settings") },
      () => Promise.resolve({ settings: HIGH, hooks: GUARD_START }),
      {
        startHooks: {
          start: () => {
            steps.push("hooks");
            return Promise.resolve();
          },
        },
      },
    );
    armFill(pi);
    const ctx = starts.length === 0 ? fillContext() : fillContext(MODEL);

    // act
    await listener(readWithFeedback(), ctx);

    // assert
    assert.deepStrictEqual(steps, starts);
    verify(ctx);
  });
}

test("D-RG6-01 / D-CF5-11: a read with hook feedback of a skill that forks gets the fork's text before the feedback", async () => {
  // arrange
  const ctx = forkContext(undefined);
  const forks = forksEnding(forkStart(undefined), ctx, {
    kind: "result",
    status: "failed",
    text: "The child failed.",
  });
  const { pi, listener } = register(idleFill(), idleRecord(), undefined, {
    forks,
    names: namesOf("demo:greet"),
    forkOf: () => Promise.resolve(READ_FORK),
  });
  armFill(pi);

  // act
  const result = await listener(readWithFeedback(), ctx);

  // assert
  assert.deepStrictEqual(result, {
    content: [{ type: "text", text: "The child failed." }, ...FEEDBACK],
    isError: true,
  });
  verify(forks);
  verify(ctx);
});

test("D-PO2-01: a read of a child that goes on after the main session ended stays as it is, with no debug line", async (t) => {
  // arrange
  let main: MainSession | undefined = readableHost();
  const child = await readingChild(() => main, fillPorts(idleFill()));
  const logged = captureDebugLog(t);
  main = undefined;

  // act
  const replaced = await child.read(readResult({ path: SKILL }, "Greet $ARGUMENTS."));

  // assert
  assert.strictEqual(replaced, undefined);
  assert.deepStrictEqual(logged, []);
});

test("NFR-2: a child's read whose main session throws keeps its text, with one debug line", async (t) => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "main API" });
  when(() => pi.getCommands())
    .thenThrow(new Error("the session was replaced"))
    .times(1);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "main context" });
  const child = await readingChild(() => ({ pi, ctx }), fillPorts(idleFill()));
  const logged = captureDebugLog(t);

  // act
  const replaced = await child.read(readResult({ path: SKILL }, "Greet $ARGUMENTS."));

  // assert
  assert.strictEqual(replaced, undefined);
  assert.deepStrictEqual(logged, ["[skills] a skill read fill failed: the session was replaced"]);
});

for (const { projectTrusted, asked, expected } of [
  {
    projectTrusted: true,
    asked: ["project skills demo-greet"],
    expected: {
      content: [{ type: "text", text: 'Plugin option "word" has no usable value. a reason.' }],
      isError: true,
    },
  },
  { projectTrusted: false, asked: [], expected: undefined },
]) {
  test(`T-02-17: a child's read of a project skill ${projectTrusted ? "asks for" : "does not ask for"} the options when the main session ${projectTrusted ? "trusts" : "does not trust"} the project`, async () => {
    // arrange
    const content = "---\ndescription: Greets.\n---\n\nWord ${user_config.word}.";
    const items: string[] = [];
    const ports = skillReadFillPorts({
      getAgentDir: () => "/agent",
      readFile: () => Promise.resolve(content),
      optionsOf: ({ scope, kind, name }) => {
        items.push(`${scope} ${kind} ${name}`);
        return Promise.reject(new RefusedPluginOptionError("word", "a reason."));
      },
      token: () => "0f0f",
    });
    const main = readableHost(projectTrusted);
    const child = await readingChild(() => main, ports);

    // act
    const replaced = await child.read(readResult({ path: SKILL }, content));

    // assert
    assert.deepStrictEqual(replaced, expected);
    assert.deepStrictEqual(items, asked);
  });
}
