import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

import { It, mock, verify, when } from "strong-mock";

import { registerCommandInvocation } from "../../extensions/pi-claude-marketplace/edge/command-invocation.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import type { RunSettings } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";
import type {
  CommandInvocationOutcome,
  CommandInvocationRequest,
} from "../../extensions/pi-claude-marketplace/orchestrators/command-invocation.ts";
import type {
  ForkEnd,
  ForkRunner,
  ForkStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type InputListener = (
  event: InputEvent,
  ctx: ExtensionContext,
) => InputEventResult | Promise<InputEventResult>;
type CommandInvoker = (
  request: CommandInvocationRequest,
  ctx: ExtensionContext,
) => Promise<CommandInvocationOutcome>;
type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];
type PendingStarts = Pick<RunRecord, "expect">;

function piCommand(name: string, source: PiCommand["source"], file: string): PiCommand {
  return {
    name,
    source,
    sourceInfo: { path: file, source: "extension", scope: "temporary", origin: "top-level" },
  };
}

const GREET_PROMPT = piCommand(
  "demo:greet",
  "prompt",
  "/workspace/.pi/pi-claude-marketplace/resources/prompts/demo:greet.md",
);

/** Registers the handler on a strict Pi mock and captures its input listener. */
function register(
  invoke: CommandInvoker,
  createInvocationId: () => string = () => {
    throw new Error("an invocation that is not refused must not open a notification run");
  },
  record: PendingStarts = mock<PendingStarts>({ exactParams: true, name: "run record" }),
  forks: ForkRunner = mock<ForkRunner>({ exactParams: true, name: "fork runner" }),
): { pi: ExtensionAPI; input: (event: InputEvent, ctx: ExtensionContext) => unknown } {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const input = It.willCapture<InputListener>("input");
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  registerCommandInvocation(pi, record, forks, invoke, createInvocationId);
  return {
    pi,
    input: (event, ctx) => {
      if (input.value === undefined) {
        throw new Error("the handler registered no input listener");
      }

      return input.value(event, ctx);
    },
  };
}

/** A context that an invocation reads its directory, trust, session id, and mode from once. */
function invocationContext(mode: "tui" | "rpc" | "json" = "tui"): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const sessionManager = mock<ExtensionContext["sessionManager"]>({
    exactParams: true,
    name: "session manager",
  });
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  when(() => ctx.sessionManager)
    .thenReturn(sessionManager)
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

  return ctx;
}

/** Arranges the Pi reads of one invocation: the command list `listReads` times and the thinking level once. */
function expectInvocationReads(pi: ExtensionAPI, listReads = 1): void {
  when(() => pi.getCommands())
    .thenReturn([GREET_PROMPT])
    .times(listReads);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
}

function greetRequest(
  args: string,
  reloadCommand: CommandInvocationRequest["reloadCommand"] = "/reload",
): CommandInvocationRequest {
  return {
    commands: [GREET_PROMPT],
    name: "demo:greet",
    typed: "/demo:greet",
    args,
    cwd: "/workspace",
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "low",
    reloadCommand,
  };
}

/** Arranges the inventory reads that opening a notification run makes besides the command list. */
function expectNotificationRun(pi: ExtensionAPI): void {
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
}

test("T-03-06: passes extension input through without reading pi or the context", () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, input } = register(invoke);

  // act
  const outcome = input({ type: "input", text: "/demo:greet Ada", source: "extension" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "continue" });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

for (const text of ['<skill name="demo-greet">\nGreet Ada.\n</skill>', "greet Ada", "/"]) {
  test(`D-CF3-06: passes ${JSON.stringify(text)} through without reading pi or the context`, () => {
    // arrange
    const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const { pi, input } = register(invoke);

    // act
    const outcome = input({ type: "input", text, source: "interactive" }, ctx);

    // assert
    assert.deepStrictEqual(outcome, { action: "continue" });
    verify(pi);
    verify(ctx);
    verify(invoke);
  });
}

test("D-CF1-03: passes a token that pi lists only as another kind of command through", () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, input } = register(invoke);
  when(() => pi.getCommands())
    .thenReturn([
      piCommand("demo:greet", "skill", "/workspace/skills/demo-greet/SKILL.md"),
      piCommand("demo:greet", "extension", "/workspace/extensions/demo.ts"),
      piCommand("demo:other", "prompt", "/workspace/.pi/prompts/demo:other.md"),
    ])
    .times(1);

  // act
  const outcome = input({ type: "input", text: "/demo:greet Ada", source: "interactive" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "continue" });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

for (const { mode, reloadCommand } of [
  { mode: "rpc", reloadCommand: "/claude:plugin reload" },
  { mode: "json", reloadCommand: undefined },
] as const) {
  test(`RELOADCMD-D1: a ${mode} command request carries ${String(reloadCommand)} as its reload command`, async () => {
    // arrange
    const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
    when(() =>
      invoke(
        { ...greetRequest("Ada"), reloadCommand },
        It.willCapture<ExtensionContext>("context"),
      ),
    )
      .thenResolve({ kind: "not-staged" })
      .times(1);
    const ctx = invocationContext(mode);
    const { pi, input } = register(invoke);
    expectInvocationReads(pi);

    // act
    const outcome = await input({ type: "input", text: "/demo:greet Ada", source: "rpc" }, ctx);

    // assert
    assert.deepStrictEqual(outcome, { action: "continue" });
    verify(pi);
    verify(ctx);
    verify(invoke);
  });
}

test("D-CF1-03: passes a prompt command the invocation finds not staged through", async () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "not-staged" })
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = register(invoke);
  expectInvocationReads(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "continue" });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

for (const source of ["interactive", "rpc"] as const) {
  test(`D-CF3-06: sends a staged command from ${source} input through the invocation`, async () => {
    // arrange
    const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
    when(() => invoke(greetRequest("Ada  'New York'"), It.willCapture<ExtensionContext>("context")))
      .thenResolve({ kind: "send", text: "Greet Ada.", settings: undefined, fork: undefined })
      .times(1);
    const ctx = invocationContext();
    const { pi, input } = register(invoke);
    expectInvocationReads(pi);

    // act
    const outcome = await input(
      { type: "input", text: "/demo:greet   Ada  'New York'  ", source },
      ctx,
    );

    // assert
    assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
    verify(pi);
    verify(ctx);
    verify(invoke);
  });
}

for (const { relation, agentDir, projectTrusted } of [
  { relation: "shared", agentDir: "/workspace/.pi", projectTrusted: false },
  { relation: "distinct", agentDir: "/agent", projectTrusted: true },
] as const) {
  test(`ISO-04: a typed command of a trusted project whose scope roots are ${relation} asks with the project ${projectTrusted ? "loaded" : "unloaded"}`, async (t) => {
    // arrange
    restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
    process.env.PI_CODING_AGENT_DIR = agentDir;
    const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
    when(() =>
      invoke(
        { ...greetRequest("Ada"), projectTrusted },
        It.willCapture<ExtensionContext>("context"),
      ),
    )
      .thenResolve({ kind: "send", text: "Greet Ada.", settings: undefined, fork: undefined })
      .times(1);
    const ctx = invocationContext();
    const { pi, input } = register(invoke);
    expectInvocationReads(pi);

    // act
    const outcome = await input(
      { type: "input", text: "/demo:greet Ada", source: "interactive" },
      ctx,
    );

    // assert
    assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
    verify(pi);
    verify(ctx);
    verify(invoke);
  });
}

test("D-CF3-06: sends an empty argument string when nothing follows the command", async () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest(""), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "send", text: "Greet someone.", settings: undefined, fork: undefined })
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = register(invoke);
  expectInvocationReads(pi);

  // act
  const outcome = await input({ type: "input", text: "/demo:greet", source: "interactive" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet someone." });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

test("D-CF3-06: sends the user's images before the command's images", async () => {
  // arrange
  const image = { type: "image", data: "aW1hZ2U=", mimeType: "image/png" } as const;
  const chart = { type: "image", data: "YQ==", mimeType: "image/webp" } as const;
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({
      kind: "send",
      text: "Greet Ada.",
      images: [chart],
      settings: undefined,
      fork: undefined,
    })
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = register(invoke);
  expectInvocationReads(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive", images: [image] },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    action: "transform",
    text: "Greet Ada.",
    images: [image, chart],
  });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

test("prefixes a sent body that starts with another command with a zero-width space, so pi does not expand it again", async () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "send", text: "/demo:other Ada", settings: undefined, fork: undefined })
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = register(invoke);
  expectInvocationReads(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "\u200B/demo:other Ada" });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

test("FMRUN-01: keeps the run settings of a command as a pending start keyed on the text it sends", async () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({
      kind: "send",
      text: "/demo:other Ada",
      settings: { effort: "high", limits: [] },
      fork: undefined,
    })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect("\u200B/demo:other Ada", { effort: "high", limits: [] }, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = register(
    invoke,
    () => {
      throw new Error("a sent command must not open a notification run");
    },
    record,
  );
  expectInvocationReads(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "\u200B/demo:other Ada" });
  verify(pi);
  verify(ctx);
  verify(invoke);
  verify(record);
});

type RegistryModel = ReturnType<ExtensionContext["modelRegistry"]["getAll"]>[number];

/** A model of the scripted provider with the id `id`, as Pi's registry lists it. */
function registryModel(id: string): RegistryModel {
  return {
    id,
    name: id,
    api: "faux",
    provider: "faux",
    baseUrl: "http://localhost:0",
    reasoning: false,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 200000,
    maxTokens: 8192,
  };
}

test("FMRUN-05 / D-RG7-01: a typed command with a model keeps the model it resolves as the target of its start", async () => {
  // arrange
  const session = registryModel("faux-1");
  const haiku = registryModel("claude-haiku-5-5");
  const settings = { effort: undefined, limits: [], model: "haiku" };
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "send", text: "Greet Ada.", settings, fork: undefined })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(
      "Greet Ada.",
      settings,
      It.matches((target) => target === haiku),
    );
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext();
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => ctx.model)
    .thenReturn(session)
    .times(1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(2);
  when(() => registry.getAll())
    .thenReturn([session, haiku])
    .times(1);
  when(() => registry.getAvailable())
    .thenReturn([session, haiku])
    .times(1);
  const { pi, input } = register(
    invoke,
    () => {
      throw new Error("a sent command must not open a notification run");
    },
    record,
  );
  expectInvocationReads(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
  verify(ctx);
  verify(registry);
  verify(record);
});

test("D-RG7-03: a typed command with a model pi does not have warns about the typed command and starts on the session's model", async () => {
  // arrange
  const session = registryModel("faux-1");
  const settings = { effort: undefined, limits: [], model: "banana" };
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() =>
    invoke(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "send", text: "Greet Ada.", settings, fork: undefined })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect("Greet Ada.", settings, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext("rpc");
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => ctx.model)
    .thenReturn(session)
    .times(1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(2);
  when(() => registry.getAll())
    .thenReturn([session])
    .times(1);
  when(() => registry.getAvailable())
    .thenReturn([session])
    .times(1);
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const { pi, input } = register(invoke, () => "invocation-1", record);
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "diagnostic",
      origin: { kind: "command", commandId: "demo:greet", invocationId: "invocation-1" },
      severity: "warning",
      needsReload: false,
      header: "The command /demo:greet runs on this session's model.",
      lines: ['pi has no model named "banana".'],
    });
  })
    .thenReturn()
    .times(1);

  // act
  const outcome = await input({ type: "input", text: "/demo:greet Ada", source: "rpc" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
  verify(pi);
  verify(ctx);
  verify(record);
});

test("NFR-2: a typed command whose model warning throws still starts on the session's model, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const session = registryModel("faux-1");
  const settings = { effort: undefined, limits: [], model: "banana" };
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() =>
    invoke(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "send", text: "Greet Ada.", settings, fork: undefined })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect("Greet Ada.", settings, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext("rpc");
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => ctx.model)
    .thenReturn(session)
    .times(1);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    .times(2);
  when(() => registry.getAll())
    .thenReturn([session])
    .times(1);
  when(() => registry.getAvailable())
    .thenReturn([session])
    .times(1);
  when(() => ctx.mode)
    .thenThrow(new TypeError("no mode"))
    .times(1);
  const { pi, input } = register(invoke, () => "invocation-1", record);
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);

  // act
  const outcome = await input({ type: "input", text: "/demo:greet Ada", source: "rpc" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
  assert.deepStrictEqual(diagnostics, ["[run-settings] model warning not shown: TypeError"]);
  verify(pi);
  verify(ctx);
  verify(record);
});

test("FMRUN-01: a refused command leaves no pending start", async () => {
  // arrange
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() =>
    invoke(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "refuse", message: "Cannot run /demo:greet in an untrusted project." })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  const ctx = invocationContext("rpc");
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const { pi, input } = register(invoke, () => "invocation-1", record);
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "usage-error",
      origin: { kind: "command", commandId: "demo:greet", invocationId: "invocation-1" },
      severity: "error",
      needsReload: false,
      message: "Cannot run /demo:greet in an untrusted project.",
      usage: "",
    });
  })
    .thenReturn()
    .times(1);

  // act
  const outcome = await input({ type: "input", text: "/demo:greet Ada", source: "rpc" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "handled" });
  verify(record);
  verify(invoke);
});

test("T-01-24: reports a refused command as a usage error entry over RPC and handles the prompt", async () => {
  // arrange
  const message = 'Shell command failed for pattern "!`exit 3`": partial';
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() =>
    invoke(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "refuse", message })
    .times(1);
  const ctx = invocationContext("rpc");
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const { pi, input } = register(invoke, () => "invocation-1");
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "usage-error",
      origin: { kind: "command", commandId: "demo:greet", invocationId: "invocation-1" },
      severity: "error",
      needsReload: false,
      message,
      usage: "",
    });
  })
    .thenReturn()
    .times(1);

  // act
  const outcome = await input({ type: "input", text: "/demo:greet Ada", source: "rpc" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "handled" });
  verify(pi);
  verify(ctx);
  verify(invoke);
});

for (const { title, arrange, message } of [
  {
    title: "shows a refused command's message alone in the terminal UI",
    arrange: (invoke: CommandInvoker) => {
      when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
        .thenResolve({ kind: "refuse", message: "Cannot read the command /demo:greet." })
        .times(1);
    },
    message: "Cannot read the command /demo:greet.",
  },
  {
    title: "reports an invocation that fails unexpectedly as a usage error",
    arrange: (invoke: CommandInvoker) => {
      when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
        .thenReject(new Error("spawn failed"))
        .times(1);
    },
    message: "spawn failed",
  },
]) {
  test(`T-01-24: ${title} and handles the prompt`, async () => {
    // arrange
    const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
    arrange(invoke);
    const ctx = invocationContext();
    const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(1);
    when(() => ctx.ui)
      .thenReturn(ui)
      .times(1);
    when(() => {
      ui.notify(message, "error");
    })
      .thenReturn()
      .times(1);
    const { pi, input } = register(invoke, () => "invocation-1");
    expectInvocationReads(pi, 2);
    expectNotificationRun(pi);

    // act
    const outcome = await input(
      { type: "input", text: "/demo:greet Ada", source: "interactive" },
      ctx,
    );

    // assert
    assert.deepStrictEqual(outcome, { action: "handled" });
    verify(pi);
    verify(ctx);
    verify(ui);
    verify(invoke);
  });
}

const REVIEW_FORK = { frontmatter: { agent: undefined, waits: true }, task: "Greet Ada." };

const REVIEW_START: ForkStart = {
  name: "demo:greet",
  task: "Greet Ada.",
  fork: { agent: undefined, waits: true },
  settings: { effort: "high", limits: [] },
  sessionId: "session-1",
  cwd: "/workspace",
  projectTrusted: true,
  mode: "tui",
  model: undefined,
};

/**
 * An invocation whose command forks, a context that also gives the fork its
 * mode, the terminal UI that shows the warnings with the headers
 * `startWarnings` before the fork, and the terminal UI that shows the fork's
 * wait.
 */
function forkingInvocation(
  settings: RunSettings = { effort: "high", limits: [] },
  startWarnings: readonly string[] = [],
): {
  invoke: CommandInvoker;
  ctx: ExtensionContext;
  startUi: ExtensionContext["ui"];
  waitUi: ExtensionContext["ui"];
} {
  const invoke = mock<CommandInvoker>({ exactParams: true, name: "command invocation" });
  when(() => invoke(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "send", text: "Greet Ada.", settings, fork: REVIEW_FORK })
    .times(1);
  const ctx = invocationContext();
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  const startUi = warningUi(ctx, startWarnings);
  return { invoke, ctx, startUi, waitUi: expectWaitUi(ctx) };
}

/** The terminal wait UI of the typed fork `/demo:greet`, opened and closed once. */
function expectWaitUi(ctx: ExtensionContext): ExtensionContext["ui"] {
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "wait UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.hasUI)
    .thenReturn(true)
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() =>
    ui.onTerminalInput(It.willCapture<Parameters<typeof ui.onTerminalInput>[0]>("handler")),
  )
    .thenReturn(() => undefined)
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", "/demo:greet runs in a child. Press Escape to stop it.");
  })
    .thenReturn()
    .times(1);
  when(() => {
    ui.setStatus("claude-fork", undefined);
  })
    .thenReturn()
    .times(1);
  return ui;
}

/** A runner whose one fork of `start` from `ctx` ends with `end`. */
function forksEnding(ctx: ExtensionContext, end: ForkEnd, start = REVIEW_START): ForkRunner {
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() =>
    forks.run(
      // The typed wait adds its own stop signal to the start.
      It.matches(({ stop: _stop, ...rest }: ForkStart) => isDeepStrictEqual(rest, start)),
      It.matches((value) => value === ctx),
    ),
  )
    .thenResolve(end)
    .times(1);
  return forks;
}

test("D-RG6-01 / D-RG6-04: a command that forks posts the child's result under the typed line and leaves no pending start", async () => {
  // arrange
  const { invoke, ctx, waitUi } = forkingInvocation();
  const forks = forksEnding(ctx, { kind: "result", status: "completed", text: "Greeted." });
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  const { pi, input } = register(
    invoke,
    () => {
      throw new Error("a fork with a result must not open a notification run");
    },
    record,
    forks,
  );
  expectInvocationReads(pi);
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-fork-result",
        content: "/demo:greet\n\nGreeted.",
        display: true,
        details: { status: "completed" },
      },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "handled" });
  verify(pi);
  verify(record);
  verify(forks);
  verify(ctx);
  verify(waitUi);
});

test("D-RG6-05: a command whose fork pi-subagents does not take sends its filled body with its pending start and the notice", async () => {
  // arrange
  const { invoke, ctx, waitUi } = forkingInvocation();
  const forks = forksEnding(ctx, { kind: "inline", reason: "not-loaded" });
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect("Greet Ada.", { effort: "high", limits: [] }, undefined);
  })
    .thenReturn()
    .times(1);
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.notify(
      It.matches(
        (text: string) =>
          text.includes("The command /demo:greet ran in this session, not in a child.") &&
          text.includes("pi-subagents did not answer."),
      ),
      "warning",
    );
  })
    .thenReturn()
    .times(1);
  const { pi, input } = register(invoke, () => "invocation-1", record, forks);
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
  verify(record);
  verify(forks);
  verify(ui);
  verify(waitUi);
});

/** A registry that `ctx` gives once, listing `models` with a key, with `session` as its model. */
function registryOnce(
  ctx: ExtensionContext,
  session: RegistryModel,
  models: readonly RegistryModel[],
): ExtensionContext["modelRegistry"] {
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => ctx.model)
    .thenReturn(session)
    .times(1);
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

test("D-RG7-06: a typed command that forks with a model resolves it once and gives its fork that model", async () => {
  // arrange
  const session = registryModel("faux-1");
  const haiku = registryModel("claude-haiku-5-5");
  const settings: RunSettings = { effort: "high", limits: [], model: "haiku" };
  const { invoke, ctx, waitUi } = forkingInvocation(settings);
  const registry = registryOnce(ctx, session, [session, haiku]);
  const forks = forksEnding(
    ctx,
    { kind: "result", status: "completed", text: "Greeted." },
    { ...REVIEW_START, settings, model: haiku },
  );
  const { pi, input } = register(
    invoke,
    () => {
      throw new Error("a fork with a result must not open a notification run");
    },
    mock<PendingStarts>({ exactParams: true, name: "run record" }),
    forks,
  );
  expectInvocationReads(pi);
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-fork-result",
        content: "/demo:greet\n\nGreeted.",
        display: true,
        details: { status: "completed" },
      },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "handled" });
  verify(pi);
  verify(forks);
  verify(ctx);
  verify(registry);
  verify(waitUi);
});

/** A terminal UI on `ctx` that shows exactly the warnings whose headers are `headers`. */
function warningUi(ctx: ExtensionContext, headers: readonly string[]): ExtensionContext["ui"] {
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  for (const header of headers) {
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(1);
    when(() => ctx.ui)
      .thenReturn(ui)
      .times(1);
    when(() => {
      ui.notify(
        It.matches((text: string) => text.includes(header)),
        "warning",
      );
    })
      .thenReturn()
      .times(1);
  }

  return ui;
}

const INLINE_HEADER = "The command /demo:greet ran in this session, not in a child.";

test("D-RG7-06: a typed command with a model whose fork ends in the session starts on that model", async () => {
  // arrange
  const session = registryModel("faux-1");
  const haiku = registryModel("claude-haiku-5-5");
  const settings: RunSettings = { effort: "high", limits: [], model: "haiku" };
  const { invoke, ctx, waitUi } = forkingInvocation(settings);
  const registry = registryOnce(ctx, session, [session, haiku]);
  const forks = forksEnding(
    ctx,
    { kind: "inline", reason: "not-loaded" },
    { ...REVIEW_START, settings, model: haiku },
  );
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(
      "Greet Ada.",
      settings,
      It.matches((target) => target === haiku),
    );
  })
    .thenReturn()
    .times(1);
  const ui = warningUi(ctx, [INLINE_HEADER]);
  const { pi, input } = register(invoke, () => "invocation-1", record, forks);
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
  verify(record);
  verify(forks);
  verify(registry);
  verify(ui);
  verify(waitUi);
});

test("D-RG7-03 / D-RG7-06: a typed command fork with a model pi does not have warns once, gives its fork no model, and ends in the session on the session's model", async () => {
  // arrange
  const session = registryModel("faux-1");
  const settings: RunSettings = { effort: "high", limits: [], model: "banana" };
  const { invoke, ctx, startUi, waitUi } = forkingInvocation(settings, [
    "The command /demo:greet runs on this session's model.",
  ]);
  const registry = registryOnce(ctx, session, [session]);
  const forks = forksEnding(
    ctx,
    { kind: "inline", reason: "not-loaded" },
    { ...REVIEW_START, settings },
  );
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect("Greet Ada.", settings, undefined);
  })
    .thenReturn()
    .times(1);
  const ui = warningUi(ctx, [INLINE_HEADER]);
  const { pi, input } = register(invoke, () => "invocation-1", record, forks);
  expectInvocationReads(pi, 3);
  expectNotificationRun(pi);
  expectNotificationRun(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "transform", text: "Greet Ada." });
  verify(record);
  verify(forks);
  verify(registry);
  verify(startUi);
  verify(ui);
  verify(waitUi);
});

test("NFR-2: a fork that fails unexpectedly is reported as a usage error and handles the prompt", async () => {
  // arrange
  const { invoke, ctx, waitUi } = forkingInvocation();
  const forks: ForkRunner = {
    run: () => Promise.reject(new Error("bus gone")),
    endAll: () => undefined,
  };
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.notify("bus gone", "error");
  })
    .thenReturn()
    .times(1);
  const { pi, input } = register(
    invoke,
    () => "invocation-1",
    mock<PendingStarts>({ exactParams: true, name: "run record" }),
    forks,
  );
  expectInvocationReads(pi, 2);
  expectNotificationRun(pi);

  // act
  const outcome = await input(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "handled" });
  verify(ui);
  verify(ctx);
  verify(waitUi);
});
