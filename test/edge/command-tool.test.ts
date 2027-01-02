import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

import { It, mock, verify, when } from "strong-mock";

import {
  commandToolPorts,
  registerCommandTool,
} from "../../extensions/pi-claude-marketplace/edge/command-tool.ts";
import { createForkRunner } from "../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import { RefusedPluginOptionError } from "../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";
import { createSubagentBusFake } from "../platform/subagent-bus-fake.ts";

import type { RunSettings } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";
import type { CommandToolPorts } from "../../extensions/pi-claude-marketplace/edge/command-tool.ts";
import type {
  CommandInvocationOutcome,
  CommandInvocationRequest,
  ModelCommand,
  ModelCommandListRequest,
} from "../../extensions/pi-claude-marketplace/orchestrators/command-invocation.ts";
import type {
  ForkEnd,
  ForkRunner,
  ForkStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type {
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  SessionStartEvent,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Branch = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;
type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];
type ToolDefinition = Parameters<ExtensionAPI["registerTool"]>[0];
type StartListener = (event: BeforeAgentStartEvent, ctx: ExtensionContext) => Promise<void>;
type SessionListener = (event: SessionStartEvent, ctx: ExtensionContext) => void;
type StartRecord = Pick<RunRecord, "start">;

const DEPLOY: PiCommand = {
  name: "demo:deploy",
  source: "prompt",
  sourceInfo: {
    path: "/workspace/.pi/pi-claude-marketplace/resources/prompts/demo:deploy.md",
    source: "extension",
    scope: "temporary",
    origin: "top-level",
  },
};

const LISTED: readonly ModelCommand[] = [
  { name: "demo:deploy", text: "Deploys the branch." },
  { name: "demo:advise", text: "Gives advice. - Use when asked." },
];

const DESCRIPTION = [
  "Run a slash command of an installed Claude Code plugin when the user's request matches it. " +
    "The result is the command's instructions with the arguments filled in. Follow them as if " +
    "the user had typed the command. Its !`command` lines run unless disabled.",
  "",
  "The following commands are available:",
  "- demo:deploy: Deploys the branch.",
  "- demo:advise: Gives advice. - Use when asked.",
].join("\n");

const START_EVENT = {
  type: "before_agent_start",
  messageType: "user",
  prompt: "hello",
  systemPrompt: "",
  systemPromptOptions: {},
} as BeforeAgentStartEvent;

interface Registration {
  readonly pi: ExtensionAPI;
  readonly start: (ctx: ExtensionContext) => Promise<void>;
  readonly newSession: () => void;
}

test("D-PO2-01: the production ports list the staged commands of Pi, and expand a call through the given reads", async () => {
  // arrange
  const asked: string[] = [];
  const ports = commandToolPorts(() => ({
    host: { platform: "linux", env: {}, isFile: () => false, signalGroup: () => assert.fail() },
    runShell: () => Promise.reject(new Error("Unexpected shell call")),
    mentions: {
      stat: () => Promise.reject(new Error("Unexpected stat")),
      read: () => Promise.reject(new Error("Unexpected read")),
      homeDir: () => "/home",
    },
    getAgentDir: () => "/agent",
    readFile: (file) => {
      asked.push(file);
      return Promise.resolve("---\ndescription: Deploys.\n---\n\nTo ${user_config.target}.");
    },
    optionsOf: (item) => {
      asked.push(`${item.scope} ${item.kind} ${item.name}`);
      return Promise.reject(new RefusedPluginOptionError("target", "a reason."));
    },
    token: () => "0f0f",
  }));
  const request: CommandInvocationRequest = {
    commands: [DEPLOY],
    name: "demo:deploy",
    typed: "/demo:deploy",
    args: "",
    cwd: "/workspace",
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "medium",
    reloadCommand: undefined,
  };

  // act
  const listed = await ports.list({ commands: [], cwd: "/workspace", projectTrusted: true });
  const outcome = await ports.expand(
    request,
    "run_plugin_command",
    listContext(0),
    "call-1",
    undefined,
  );

  // assert
  assert.deepStrictEqual(listed, []);
  assert.deepStrictEqual(outcome, {
    kind: "refuse",
    message: 'Plugin option "target" has no usable value. a reason.',
  });
  assert.deepStrictEqual(asked, [DEPLOY.sourceInfo.path, "project prompts demo:deploy"]);
});

/** A record that no call may start. */
function idleRecord(): StartRecord {
  return mock<StartRecord>({ exactParams: true, name: "run record" });
}

/** Registers the tool on a strict Pi mock and captures its two listeners. */
function register(
  ports: CommandToolPorts,
  record: StartRecord = idleRecord(),
  forks: ForkRunner = mock<ForkRunner>({ exactParams: true, name: "fork runner" }),
): Registration {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const session = It.willCapture<SessionListener>("session");
  const start = It.willCapture<StartListener>("before agent start");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("before_agent_start", start);
  })
    .thenReturn()
    .times(1);
  registerCommandTool(pi, record, forks, ports);
  return {
    pi,
    start: (ctx) => {
      if (start.value === undefined) {
        throw new Error("the tool registered no before_agent_start listener");
      }

      return start.value(START_EVENT, ctx);
    },
    newSession: () => {
      session.value?.({ type: "session_start", reason: "reload" }, listContext(0));
    },
  };
}

/** A context that a listing reads its directory and trust from `times` times. */
function listContext(times: number): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "list context" });
  if (times > 0) {
    when(() => ctx.cwd)
      .thenReturn("/workspace")
      .times(times);
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(times);
  }

  return ctx;
}

/** A context a call reads its directory, trust, session id, and mode from once. */
function callContext(
  mode: "tui" | "rpc" | "json" = "tui",
  model?: PiModel,
  projectTrusted = false,
  branch: Branch = [],
): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "call context" });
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
  when(() => sessionManager.getBranch())
    .thenReturn(branch)
    .times(1);
  when(() => sessionManager.getSessionId())
    .thenReturn("session-1")
    .times(1);
  // RELOADCMD-D1: the request reads the mode once, and the host field only
  // outside Pi's terminal.
  when(() => ctx.mode)
    .thenReturn(mode)
    .times(1);
  if (mode !== "tui") {
    when(() => ctx.hasUI)
      .thenReturn(mode === "rpc")
      .times(1);
  }

  if (model !== undefined) {
    when(() => ctx.model)
      .thenReturn(model)
      .times(1);
  }

  return ctx;
}

const LIST_REQUEST: ModelCommandListRequest = {
  commands: [DEPLOY],
  cwd: "/workspace",
  projectTrusted: true,
};

/** Registers, lists `listed` at the first start, and captures the registered tool. */
async function registeredTool(
  expand: CommandToolPorts["expand"],
  record?: StartRecord,
  forks?: ForkRunner,
): Promise<{ pi: ExtensionAPI; tool: ToolDefinition }> {
  const definition = It.willCapture<ToolDefinition>("tool");
  const { pi, start } = register({ list: () => Promise.resolve(LISTED), expand }, record, forks);
  when(() => pi.getCommands())
    .thenReturn([DEPLOY])
    .times(1);
  when(() => {
    pi.registerTool(definition);
  })
    .thenReturn()
    .times(1);
  await start(listContext(1));
  if (definition.value === undefined) {
    throw new Error("no tool was registered");
  }

  return { pi, tool: definition.value };
}

/** Arms `pi` for the command list and thinking level one call reads. */
function armCall(pi: ExtensionAPI): void {
  when(() => pi.getCommands())
    .thenReturn([DEPLOY])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
}

function callRequest(overrides: Partial<CommandInvocationRequest>): CommandInvocationRequest {
  return {
    commands: [DEPLOY],
    name: "demo:deploy",
    typed: "/demo:deploy",
    args: "",
    cwd: "/workspace",
    projectTrusted: false,
    sessionId: "session-1",
    thinkingLevel: "low",
    reloadCommand: "/reload",
    ...overrides,
  };
}

test("D-CF3-01: registers the tool with the listed commands at the first start of a session, once", async () => {
  // arrange
  const list = mock<CommandToolPorts["list"]>({ exactParams: true, name: "list" });
  when(() => list(LIST_REQUEST))
    .thenResolve(LISTED)
    .times(1);
  const expand = mock<CommandToolPorts["expand"]>({ exactParams: true, name: "expand" });
  const definition = It.willCapture<ToolDefinition>("tool");
  const { pi, start } = register({ list, expand });
  when(() => pi.getCommands())
    .thenReturn([DEPLOY])
    .times(1);
  when(() => {
    pi.registerTool(definition);
  })
    .thenReturn()
    .times(1);

  // act
  await start(listContext(1));
  await start(listContext(0));

  // assert
  assert.deepStrictEqual(
    {
      name: definition.value?.name,
      label: definition.value?.label,
      executionMode: definition.value?.executionMode,
      description: definition.value?.description,
      parameters: definition.value?.parameters,
    },
    {
      name: "run_plugin_command",
      label: "Run Plugin Command",
      executionMode: "sequential",
      description: DESCRIPTION,
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description:
              "The command to run, as listed, such as demo:deploy. A leading / is ignored.",
          },
          args: {
            type: "string",
            description: "The arguments, as the user would type them after the command.",
          },
        },
        required: ["command"],
      },
    },
  );
  verify(pi);
  verify(list);
  verify(expand);
});

test("D-CF3-01: lists the commands again in a new session", async () => {
  // arrange
  const lists: ModelCommandListRequest[] = [];
  const { pi, start, newSession } = register({
    list: (request) => {
      lists.push(request);
      return Promise.resolve([]);
    },
    expand: () => Promise.reject(new Error("no call")),
  });
  when(() => pi.getCommands())
    .thenReturn([DEPLOY])
    .times(2);

  // act
  await start(listContext(1));
  newSession();
  await start(listContext(1));

  // assert
  assert.deepStrictEqual(lists, [LIST_REQUEST, LIST_REQUEST]);
  verify(pi);
});

for (const { relation, agentDir, projectTrusted } of [
  { relation: "shared", agentDir: "/workspace/.pi", projectTrusted: false },
  { relation: "distinct", agentDir: "/agent", projectTrusted: true },
] as const) {
  test(`ISO-04: lists and runs the commands of a trusted project whose scope roots are ${relation} with the project ${projectTrusted ? "loaded" : "unloaded"}`, async (t) => {
    // arrange
    restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
    process.env.PI_CODING_AGENT_DIR = agentDir;
    const list = mock<CommandToolPorts["list"]>({ exactParams: true, name: "list" });
    when(() => list({ ...LIST_REQUEST, projectTrusted }))
      .thenResolve(LISTED)
      .times(1);
    const expand = mock<CommandToolPorts["expand"]>({ exactParams: true, name: "expand" });
    when(() =>
      expand(
        callRequest({ projectTrusted }),
        "run_plugin_command",
        It.willCapture<ExtensionContext>("context"),
        "call-1",
        undefined,
      ),
    )
      .thenResolve({ kind: "send", text: "Deploy now.", settings: undefined, fork: undefined })
      .times(1);
    const definition = It.willCapture<ToolDefinition>("tool");
    const { pi, start } = register({ list, expand });
    when(() => pi.getCommands())
      .thenReturn([DEPLOY])
      .times(1);
    when(() => {
      pi.registerTool(definition);
    })
      .thenReturn()
      .times(1);
    await start(listContext(1));
    armCall(pi);
    const ctx = callContext("tui", undefined, true);

    // act
    const outcome = await definition.value?.execute(
      "call-1",
      { command: "demo:deploy" },
      undefined,
      undefined,
      ctx as Parameters<ToolDefinition["execute"]>[4],
    );

    // assert
    assert.deepStrictEqual(outcome, {
      content: [{ type: "text", text: "Deploy now." }],
      details: { command: "demo:deploy", commandBody: true },
    });
    verify(pi);
    verify(ctx);
    verify(list);
    verify(expand);
  });
}

for (const { title, list } of [
  { title: "no command is listed", list: () => Promise.resolve([]) },
  { title: "the list cannot be built", list: () => Promise.reject(new Error("EACCES")) },
]) {
  test(`D-CF3-01: registers no tool when ${title}`, async () => {
    // arrange
    const { pi, start } = register({ list, expand: () => Promise.reject(new Error("no call")) });
    when(() => pi.getCommands())
      .thenReturn([DEPLOY])
      .times(1);

    // act & assert
    await assert.doesNotReject(start(listContext(1)));
    verify(pi);
  });
}

test("D-CF3-01: logs the message of a list that cannot be built", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { pi, start } = register({
    list: () => Promise.reject(new Error("EACCES")),
    expand: () => Promise.reject(new Error("no call")),
  });
  when(() => pi.getCommands())
    .thenReturn([DEPLOY])
    .times(1);

  // act
  await start(listContext(1));

  // assert
  assert.deepStrictEqual(diagnostics, ["[commands] run_plugin_command is not registered: EACCES"]);
  verify(pi);
});

for (const { params, name, expandedArgs } of [
  {
    params: { command: "demo:deploy", args: " production " },
    name: "demo:deploy",
    expandedArgs: "production",
  },
  { params: { command: " /demo:deploy" }, name: "demo:deploy", expandedArgs: "" },
]) {
  test(`D-CF3-01: returns the expanded body for the call ${JSON.stringify(params)}`, async () => {
    // arrange
    const { signal } = new AbortController();
    const expand = mock<CommandToolPorts["expand"]>({ exactParams: true, name: "expand" });
    when(() =>
      expand(
        callRequest({ name, typed: `/${name}`, args: expandedArgs }),
        "run_plugin_command",
        It.willCapture<ExtensionContext>("context"),
        "call-1",
        signal,
      ),
    )
      .thenResolve({ kind: "send", text: "Deploy now.", settings: undefined, fork: undefined })
      .times(1);
    const { pi, tool } = await registeredTool(expand);
    armCall(pi);
    const ctx = callContext();

    // act
    const outcome = await tool.execute(
      "call-1",
      params,
      signal,
      undefined,
      ctx as Parameters<ToolDefinition["execute"]>[4],
    );

    // assert
    assert.deepStrictEqual(outcome, {
      content: [{ type: "text", text: "Deploy now." }],
      details: { command: "demo:deploy", commandBody: true },
    });
    verify(pi);
    verify(ctx);
    verify(expand);
  });
}

for (const { mode, reloadCommand } of [
  { mode: "rpc", reloadCommand: "/claude:plugin reload" },
  { mode: "json", reloadCommand: undefined },
] as const) {
  test(`RELOADCMD-D1: a ${mode} call carries ${String(reloadCommand)} as its reload command`, async () => {
    // arrange
    const expand = mock<CommandToolPorts["expand"]>({ exactParams: true, name: "expand" });
    when(() =>
      expand(
        callRequest({ reloadCommand }),
        "run_plugin_command",
        It.willCapture<ExtensionContext>("context"),
        "call-1",
        undefined,
      ),
    )
      .thenResolve({ kind: "send", text: "Deploy now.", settings: undefined, fork: undefined })
      .times(1);
    const { pi, tool } = await registeredTool(expand);
    armCall(pi);
    const ctx = callContext(mode);

    // act
    const outcome = await tool.execute(
      "call-1",
      { command: "demo:deploy" },
      undefined,
      undefined,
      ctx as Parameters<ToolDefinition["execute"]>[4],
    );

    // assert
    assert.deepStrictEqual(outcome, {
      content: [{ type: "text", text: "Deploy now." }],
      details: { command: "demo:deploy", commandBody: true },
    });
    verify(pi);
    verify(ctx);
    verify(expand);
  });
}

for (const { title, expand, text } of [
  {
    title: "a refused command",
    expand: (): Promise<CommandInvocationOutcome> =>
      Promise.resolve({ kind: "refuse", message: "Command demo:deploy cannot be used." }),
    text: "Command demo:deploy cannot be used.",
  },
  {
    title: "a command this extension did not stage",
    expand: (): Promise<CommandInvocationOutcome> => Promise.resolve({ kind: "not-staged" }),
    text: "Unknown plugin command: demo:deploy",
  },
  {
    title: "a failed expansion",
    expand: (): Promise<CommandInvocationOutcome> => Promise.reject(new Error("EACCES")),
    text: "EACCES",
  },
]) {
  test(`D-CF3-01: returns an error result for ${title}`, async () => {
    // arrange
    const { pi, tool } = await registeredTool(expand);
    armCall(pi);
    const ctx = callContext();

    // act
    const outcome = await tool.execute(
      "call-1",
      { command: "demo:deploy" },
      undefined,
      undefined,
      ctx as Parameters<ToolDefinition["execute"]>[4],
    );

    // assert
    assert.deepStrictEqual(outcome, {
      content: [{ type: "text", text }],
      details: { command: "demo:deploy" },
      isError: true,
    });
    verify(pi);
    verify(ctx);
  });
}

const DEPLOY_RESULT = {
  type: "message",
  id: "previous",
  parentId: null,
  timestamp: "2026-12-01T12:00:00Z",
  message: {
    role: "toolResult",
    toolCallId: "call-0",
    toolName: "run_plugin_command",
    details: { command: "demo:deploy", commandBody: true },
    content: [{ type: "text", text: "Deploy now." }],
    isError: false,
    timestamp: 0,
  },
} satisfies Branch[number];

const COMPACTION = {
  type: "compaction",
  id: "summary",
  parentId: "previous",
  timestamp: "2026-12-01T12:01:00Z",
  summary: "Ready.",
  firstKeptEntryId: "next",
  tokensBefore: 1000,
} satisfies Branch[number];

for (const { title, branch, reminder } of [
  {
    title: "an identical body on this branch",
    branch: [COMPACTION, DEPLOY_RESULT],
    reminder: true,
  },
  { title: "a body before compaction", branch: [DEPLOY_RESULT, COMPACTION], reminder: false },
  {
    title: "changed output",
    branch: [
      {
        ...DEPLOY_RESULT,
        message: { ...DEPLOY_RESULT.message, content: [{ type: "text", text: "Wait." }] },
      },
    ],
    reminder: false,
  },
  {
    title: "a failed call",
    branch: [{ ...DEPLOY_RESULT, message: { ...DEPLOY_RESULT.message, isError: true } }],
    reminder: false,
  },
  {
    title: "a fork result",
    branch: [
      {
        ...DEPLOY_RESULT,
        message: { ...DEPLOY_RESULT.message, details: { command: "demo:deploy" } },
      },
    ],
    reminder: false,
  },
  {
    title: "another command",
    branch: [
      {
        ...DEPLOY_RESULT,
        message: { ...DEPLOY_RESULT.message, details: { command: "demo:test", commandBody: true } },
      },
    ],
    reminder: false,
  },
  {
    title: "another tool",
    branch: [{ ...DEPLOY_RESULT, message: { ...DEPLOY_RESULT.message, toolName: "read" } }],
    reminder: false,
  },
  {
    title: "a user message",
    branch: [{ ...DEPLOY_RESULT, message: { role: "user", content: "Deploy now.", timestamp: 0 } }],
    reminder: false,
  },
  {
    title: "a settings change",
    branch: [{ ...DEPLOY_RESULT, type: "thinking_level_change", thinkingLevel: "high" }],
    reminder: false,
  },
] satisfies { title: string; branch: Branch; reminder: boolean }[]) {
  test(`The model gets ${reminder ? "a reminder" : "full instructions"} after ${title}`, async () => {
    // arrange
    const { pi, tool } = await registeredTool(() =>
      Promise.resolve({ kind: "send", text: "Deploy now.", settings: undefined, fork: undefined }),
    );
    armCall(pi);
    const ctx = callContext("tui", undefined, false, branch);

    // act
    const result = await tool.execute(
      "call-1",
      { command: "demo:deploy" },
      undefined,
      undefined,
      ctx as Parameters<ToolDefinition["execute"]>[4],
    );

    // assert
    assert.deepStrictEqual(result, {
      content: [
        {
          type: "text",
          text: reminder ? 'Command "demo:deploy" is already loaded.' : "Deploy now.",
        },
      ],
      details: reminder
        ? { command: "demo:deploy" }
        : { command: "demo:deploy", commandBody: true },
    });
    verify(ctx);
    verify(pi);
  });
}

const HIGH: RunSettings = { effort: "high", limits: [] };

const MODEL = { id: "model-1" } as PiModel;

test("FMRUN-01: a call that returns a command with settings starts them for the context's model", async () => {
  // arrange
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(HIGH, MODEL);
  })
    .thenReturn()
    .times(1);
  const { pi, tool } = await registeredTool(
    () => Promise.resolve({ kind: "send", text: "Deploy now.", settings: HIGH, fork: undefined }),
    record,
  );
  armCall(pi);
  const ctx = callContext("tui", MODEL);

  // act
  const outcome = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(outcome, {
    content: [{ type: "text", text: "Deploy now." }],
    details: { command: "demo:deploy", commandBody: true },
  });
  verify(record);
  verify(ctx);
});

test("NFR-2: a start that throws leaves the result as it was, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const record: StartRecord = {
    start: () => {
      throw new RangeError("no level");
    },
  };
  const { pi, tool } = await registeredTool(
    () => Promise.resolve({ kind: "send", text: "Deploy now.", settings: HIGH, fork: undefined }),
    record,
  );
  armCall(pi);
  const ctx = callContext("tui", MODEL);

  // act
  const outcome = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(outcome, {
    content: [{ type: "text", text: "Deploy now." }],
    details: { command: "demo:deploy", commandBody: true },
  });
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] run_plugin_command start failed: RangeError",
  ]);
});

test("NFR-2: a start that throws a non-error names its type in the debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const record: StartRecord = {
    start: () => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the case throws a non-error on purpose
      throw "no level";
    },
  };
  const { pi, tool } = await registeredTool(
    () => Promise.resolve({ kind: "send", text: "Deploy now.", settings: HIGH, fork: undefined }),
    record,
  );
  armCall(pi);

  // act
  await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    callContext("tui", MODEL) as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(diagnostics, ["[run-settings] run_plugin_command start failed: string"]);
});

const DEPLOY_FORK = { frontmatter: { agent: undefined, waits: true }, task: "Deploy now." };

const FORKING: CommandInvocationOutcome = {
  kind: "send",
  text: "Deploy now.",
  settings: HIGH,
  fork: DEPLOY_FORK,
};

/**
 * The fork that a call for `demo:deploy` starts with the stop `stop`, and
 * with the settings and model of `changes`.
 */
function deployStart(
  stop: AbortSignal | undefined,
  mode: ForkStart["mode"] = "tui",
  changes: Pick<ForkStart, "settings" | "model"> = { settings: HIGH, model: undefined },
): ForkStart {
  return {
    name: "demo:deploy",
    task: "Deploy now.",
    fork: DEPLOY_FORK.frontmatter,
    sessionId: "session-1",
    cwd: "/workspace",
    projectTrusted: false,
    mode,
    stop,
    ...changes,
  };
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

/** A call context that also gives the fork its mode, and the notice its mode when `notices`. */
function forkCallContext(mode: "tui" | "rpc", notices: boolean, model?: PiModel): ExtensionContext {
  const ctx = callContext(mode, model);
  when(() => ctx.mode)
    .thenReturn(mode)
    .times(notices ? 2 : 1);
  return ctx;
}

for (const { title, end, expectedResult } of [
  {
    title: "a completed fork returns Claude Code's forked execution text with the result",
    end: { kind: "result", status: "completed", text: "Deployed." },
    expectedResult: {
      content: [
        {
          type: "text",
          text: 'Skill "demo:deploy" completed (forked execution).\n\nResult:\nDeployed.',
        },
      ],
      details: { command: "demo:deploy" },
      isError: false,
    },
  },
  {
    title: "a failed fork returns the fork's error as an error",
    end: { kind: "result", status: "failed", text: "The child failed." },
    expectedResult: {
      content: [{ type: "text", text: "The child failed." }],
      details: { command: "demo:deploy" },
      isError: true,
    },
  },
  {
    title: "a fork that the shutdown ends returns Claude Code's interruption text as an error",
    end: { kind: "shutdown" },
    expectedResult: {
      content: [{ type: "text", text: "[Request interrupted by user]" }],
      details: { command: "demo:deploy" },
      isError: true,
    },
  },
] satisfies { title: string; end: ForkEnd; expectedResult: unknown }[]) {
  test(`D-RG6-01 / D-RG6-04: a call for a command that forks waits with the call's signal, and ${title} with no start`, async () => {
    // arrange
    const signal = new AbortController().signal;
    const ctx = forkCallContext("tui", false);
    const forks = forksEnding(deployStart(signal), ctx, end);
    const { pi, tool } = await registeredTool(() => Promise.resolve(FORKING), idleRecord(), forks);
    armCall(pi);

    // act
    const outcome = await tool.execute(
      "call-1",
      { command: "demo:deploy" },
      signal,
      undefined,
      ctx as Parameters<ToolDefinition["execute"]>[4],
    );

    // assert
    assert.deepStrictEqual(outcome, expectedResult);
    verify(forks);
    verify(ctx);
  });
}

test("D-RG6-02: a call for a command whose fork launches in the background returns Claude Code's launch text with no start", async () => {
  // arrange
  const signal = new AbortController().signal;
  const ctx = forkCallContext("tui", false);
  const forks = forksEnding(deployStart(signal), ctx, { kind: "launched", asyncId: "run-7" });
  const record = idleRecord();
  const { pi, tool } = await registeredTool(() => Promise.resolve(FORKING), record, forks);
  armCall(pi);

  // act
  const outcome = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    signal,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(outcome, {
    content: [
      {
        type: "text",
        text:
          'Skill "demo:deploy" launched (forked execution, running in the background).\n\n' +
          "Running in the background as run-7",
      },
    ],
    details: { command: "demo:deploy" },
    isError: false,
  });
  verify(forks);
  verify(record);
  verify(ctx);
});

test("T-06-21: an aborted call signal ends the fork's wait with Claude Code's interruption text", async () => {
  // arrange
  const bus = createSubagentBusFake({ owner: "registered", answer: "started" });
  const forks = createForkRunner(bus, {
    env: {},
    createRequestId: () => "1a2b3c4d-5e6f-7081-92a3-b4c5d6e7f809",
    openLimits: () => [],
    hooks: {
      started: () => Promise.resolve(),
      stopped: () => Promise.resolve(),
      failed: () => Promise.resolve(),
    },
    slot: {},
    entryExists: () => Promise.resolve(true),
  });
  const ctx = forkCallContext("tui", false);
  const { pi, tool } = await registeredTool(() => Promise.resolve(FORKING), idleRecord(), forks);
  armCall(pi);
  const stop = new AbortController();
  const running = tool.execute(
    "call-1",
    { command: "demo:deploy" },
    stop.signal,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );
  let settled = false;
  void running.finally(() => {
    settled = true;
  });
  while (!settled && bus.listenerCount("prompt-template:subagent:response") === 0) {
    await new Promise((resolve) => setImmediate(resolve));
  }

  // act
  stop.abort();
  const outcome = await running;

  // assert
  assert.deepStrictEqual(outcome, {
    content: [{ type: "text", text: "[Request interrupted by user]" }],
    details: { command: "demo:deploy" },
    isError: true,
  });
  assert.deepStrictEqual(bus.emitted.at(-1)?.channel, "prompt-template:subagent:cancel");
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
          origin: { kind: "command", commandId: "demo:deploy" },
          severity: "warning",
          needsReload: false,
          header: "The command /demo:deploy ran in this session, not in a child.",
          lines: ["pi-subagents did not answer."],
        }),
      ),
    );
  })
    .thenReturn()
    .times(1);
}

test("D-RG6-05: a call whose fork pi-subagents does not take returns the body and starts its settings with the notice", async () => {
  // arrange
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(HIGH, MODEL);
  })
    .thenReturn()
    .times(1);
  const ctx = forkCallContext("rpc", true, MODEL);
  const forks = forksEnding(deployStart(undefined, "rpc"), ctx, {
    kind: "inline",
    reason: "not-loaded",
  });
  const { pi, tool } = await registeredTool(() => Promise.resolve(FORKING), record, forks);
  when(() => pi.getCommands())
    .thenReturn([DEPLOY])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectInlineNotice(pi);

  // act
  const outcome = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(outcome, {
    content: [{ type: "text", text: "Deploy now." }],
    details: { command: "demo:deploy", commandBody: true },
  });
  verify(record);
  verify(pi);
  verify(ctx);
});

type RegistryModel = ReturnType<ExtensionContext["modelRegistry"]["getAll"]>[number];

const SESSION_MODEL = { provider: "faux", id: "faux-1" } as RegistryModel;

const HAIKU = { provider: "faux", id: "claude-haiku-5-5" } as RegistryModel;

/** The settings with the `model` value `model`, and a call outcome of `demo:deploy` with them. */
function modelCall(
  model: string,
  fork: typeof DEPLOY_FORK | undefined,
): { readonly settings: RunSettings; readonly outcome: CommandInvocationOutcome } {
  const settings: RunSettings = { effort: "high", limits: [], model };
  return { settings, outcome: { kind: "send", text: "Deploy now.", settings, fork } };
}

/**
 * Arms `ctx` for one read of Pi's registry, which lists `models` with a key,
 * and `sessionReads` reads of the session's model.
 */
function armRegistry(
  ctx: ExtensionContext,
  models: readonly RegistryModel[],
  sessionReads: number,
): ExtensionContext["modelRegistry"] {
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => ctx.model)
    .thenReturn(SESSION_MODEL)
    .times(sessionReads);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(2);
  when(() => registry.getAll())
    .thenReturn([...models])
    .times(1);
  when(() => registry.getAvailable())
    .thenReturn([...models])
    .times(1);
  return registry;
}

const DEPLOYED = {
  content: [
    {
      type: "text",
      text: 'Skill "demo:deploy" completed (forked execution).\n\nResult:\nDeployed.',
    },
  ],
  details: { command: "demo:deploy" },
  isError: false,
};

test("D-RG7-06: a call for a command that forks with a model resolves it once and gives its fork that model", async () => {
  // arrange
  const { settings, outcome } = modelCall("haiku", DEPLOY_FORK);
  const ctx = forkCallContext("rpc", false);
  const registry = armRegistry(ctx, [SESSION_MODEL, HAIKU], 1);
  const forks = forksEnding(deployStart(undefined, "rpc", { settings, model: HAIKU }), ctx, {
    kind: "result",
    status: "completed",
    text: "Deployed.",
  });
  const record = idleRecord();
  const { pi, tool } = await registeredTool(() => Promise.resolve(outcome), record, forks);
  armCall(pi);

  // act
  const result = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(result, DEPLOYED);
  verify(forks);
  verify(record);
  verify(registry);
  verify(ctx);
});

test("D-RG7-06: a call whose fork with a model ends in the session starts its settings on the session's model, with no target", async () => {
  // arrange
  const { settings, outcome } = modelCall("haiku", DEPLOY_FORK);
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(
      settings,
      It.matches((model) => model === SESSION_MODEL),
    );
  })
    .thenReturn()
    .times(1);
  const ctx = forkCallContext("rpc", true);
  const registry = armRegistry(ctx, [SESSION_MODEL, HAIKU], 2);
  const forks = forksEnding(deployStart(undefined, "rpc", { settings, model: HAIKU }), ctx, {
    kind: "inline",
    reason: "not-loaded",
  });
  const { pi, tool } = await registeredTool(() => Promise.resolve(outcome), record, forks);
  armCall(pi);
  expectInlineNotice(pi);

  // act
  const result = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(result, {
    content: [{ type: "text", text: "Deploy now." }],
    details: { command: "demo:deploy", commandBody: true },
  });
  verify(record);
  verify(registry);
  verify(pi);
  verify(ctx);
});

test("D-RG7-03 / D-RG7-06: a call for a command that forks with a model pi does not have warns once by its typed name and gives its fork no model", async () => {
  // arrange
  const { settings, outcome } = modelCall("banana", DEPLOY_FORK);
  const ctx = forkCallContext("rpc", true);
  const registry = armRegistry(ctx, [SESSION_MODEL], 1);
  const forks = forksEnding(deployStart(undefined, "rpc", { settings, model: undefined }), ctx, {
    kind: "result",
    status: "completed",
    text: "Deployed.",
  });
  const { pi, tool } = await registeredTool(() => Promise.resolve(outcome), idleRecord(), forks);
  armCall(pi);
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
          origin: { kind: "command", commandId: "demo:deploy" },
          severity: "warning",
          needsReload: false,
          header: "The command /demo:deploy runs on this session's model.",
          lines: ['pi has no model named "banana".'],
        }),
      ),
    );
  })
    .thenReturn()
    .times(1);

  // act
  const result = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(result, DEPLOYED);
  verify(forks);
  verify(registry);
  verify(pi);
  verify(ctx);
});

test("D-RG7-03: a call for a command that does not fork with a model pi does not have reads no registry and warns nothing", async () => {
  // arrange
  const { settings, outcome } = modelCall("banana", undefined);
  const record = mock<StartRecord>({ exactParams: true, name: "run record" });
  when(() => {
    record.start(settings, MODEL);
  })
    .thenReturn()
    .times(1);
  const { pi, tool } = await registeredTool(() => Promise.resolve(outcome), record);
  armCall(pi);
  const ctx = callContext("rpc", MODEL);

  // act
  const result = await tool.execute(
    "call-1",
    { command: "demo:deploy" },
    undefined,
    undefined,
    ctx as Parameters<ToolDefinition["execute"]>[4],
  );

  // assert
  assert.deepStrictEqual(result, {
    content: [{ type: "text", text: "Deploy now." }],
    details: { command: "demo:deploy", commandBody: true },
  });
  verify(record);
  verify(pi);
  verify(ctx);
});
