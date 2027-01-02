import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

import { It, mock, verify, when } from "strong-mock";

import { registerSkillAliases } from "../../extensions/pi-claude-marketplace/edge/skill-aliases.ts";
import { createPluginNamesCache } from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import type { RunSettings } from "../../extensions/pi-claude-marketplace/domain/run-settings.ts";
import type {
  ForkEnd,
  ForkRunner,
  ForkStart,
} from "../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type {
  AliasMenuText,
  PluginAliasTarget,
  PluginNamesCache,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type {
  SkillHooksStart,
  SkillHookStarter,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts";
import type {
  SkillInvocationOutcome,
  SkillInvocationRequest,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  SessionStartEvent,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AutocompleteProvider } from "@earendil-works/pi-tui";

type SessionListener = (event: SessionStartEvent, ctx: ExtensionContext) => void;
type InputListener = (
  event: InputEvent,
  ctx: ExtensionContext,
) => InputEventResult | Promise<InputEventResult>;
type ProviderFactory = Parameters<ExtensionContext["ui"]["addAutocompleteProvider"]>[0];
type SkillInvoker = (
  request: SkillInvocationRequest,
  ctx: ExtensionContext,
) => Promise<SkillInvocationOutcome>;
type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

const GREET_SKILL: PiCommand = {
  name: "skill:demo-greet",
  source: "skill",
  sourceInfo: {
    path: "/workspace/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md",
    source: "extension",
    scope: "temporary",
    origin: "top-level",
  },
};

const GREET_BLOCK = '<skill name="demo-greet">\nGreet Ada.\n</skill>';

type AliasLoader = (
  pi: ExtensionAPI,
  cwd: string,
  projectTrusted: boolean,
) => Promise<ReadonlyMap<string, PluginAliasTarget>>;

/**
 * A name cache over `loadAliases`, whose tables hold no skill or command name
 * and list `notUserInvocable` as the items the user may not type.
 */
function aliasCache(
  pi: ExtensionAPI,
  loadAliases: AliasLoader,
  notUserInvocable: ReadonlySet<string> = new Set(),
): PluginNamesCache {
  return createPluginNamesCache(pi, (loadPi, cwd, projectTrusted) =>
    loadAliases(loadPi, cwd, projectTrusted).then((aliases) => ({
      aliases,
      skills: new Map(),
      commands: new Set(),
      commandClaudeNames: new Map(),
      notUserInvocable,
      incomplete: false,
    })),
  );
}

/** A name cache that fails the case when a table is loaded. */
function noAliases(pi: ExtensionAPI): PluginNamesCache {
  return aliasCache(pi, () => {
    throw new Error("this input must not load skill aliases");
  });
}

/** An invocation that fails the case. */
function noInvocation(): Promise<SkillInvocationOutcome> {
  return Promise.reject(new Error("this input must not invoke a skill"));
}

const NO_MENU: AliasMenuText = { description: undefined, argumentHint: undefined };

/** The alias target of the bridged skill `generatedName`, with the menu text `menu`. */
function skillAlias(generatedName: string, menu: AliasMenuText = NO_MENU): PluginAliasTarget {
  return { kind: "skill", generatedName, menu };
}

type PendingStarts = Pick<RunRecord, "expect">;

/** A run record that fails the case on any pending start. */
function noPendingStarts(): PendingStarts {
  return mock<PendingStarts>({ exactParams: true, name: "run record" });
}

/** A fork runner that fails the case on any fork. */
function noForks(): ForkRunner {
  return mock<ForkRunner>({ exactParams: true, name: "fork runner" });
}

/** A skill hook starter that fails the case on any start. */
function noSkillHookStarts(): SkillHookStarter {
  return mock<SkillHookStarter>({ exactParams: true, name: "skill hook starter" });
}

const GUARD_START: SkillHooksStart = {
  skill: "demo-greet",
  file: "/workspace/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md",
  hooks: { PreToolUse: [{ hooks: [{ type: "command", command: "guard-pre" }] }] },
  declared: true,
};

/** Registers the handlers on strict mocks and captures the input listener. */
function registerWithInvoker(
  invokeSkill: SkillInvoker,
  {
    createInvocationId = () => {
      throw new Error("an invocation that does not abort must not open a notification run");
    },
    loadAliases = () => {
      throw new Error("this input must not load skill aliases");
    },
    record = noPendingStarts(),
    forks = noForks(),
    startHooks,
  }: {
    createInvocationId?: () => string;
    loadAliases?: AliasLoader;
    record?: PendingStarts;
    forks?: ForkRunner;
    startHooks?: SkillHookStarter;
  } = {},
): { pi: ExtensionAPI; input: ReturnType<typeof It.willCapture<InputListener>> } {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  registerSkillAliases(
    pi,
    record,
    forks,
    aliasCache(pi, loadAliases),
    invokeSkill,
    createInvocationId,
    startHooks,
  );
  return { pi, input };
}

/**
 * A context whose session id and mode an invocation reads once, and its
 * directory and project trust `cwdReads` times.
 */
function invocationContext(
  cwdReads = 1,
  projectTrusted = true,
  mode: "tui" | "rpc" | "json" = "tui",
): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const sessionManager = mock<ExtensionContext["sessionManager"]>({
    exactParams: true,
    name: "session manager",
  });
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(cwdReads);
  when(() => ctx.isProjectTrusted())
    .thenReturn(projectTrusted)
    .times(cwdReads);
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

function greetRequest(
  args: string,
  reloadCommand: SkillInvocationRequest["reloadCommand"] = "/reload",
): SkillInvocationRequest {
  return {
    commands: [GREET_SKILL],
    generatedName: "demo-greet",
    typed: "/skill:demo-greet",
    args,
    cwd: "/workspace",
    projectTrusted: true,
    sessionId: "session-1",
    thinkingLevel: "low",
    reloadCommand,
  };
}

test("D-CF2-05: passes extension input through without invoking a skill", () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, input } = registerWithInvoker(invokeSkill);

  // act
  const skill = input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "extension" },
    ctx,
  );
  const alias = input.value?.({ type: "input", text: "/demo:greet Ada", source: "extension" }, ctx);

  // assert
  assert.deepStrictEqual(skill, { action: "continue" });
  assert.deepStrictEqual(alias, { action: "continue" });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

for (const { mode, reloadCommand } of [
  { mode: "rpc", reloadCommand: "/claude:plugin reload" },
  { mode: "json", reloadCommand: undefined },
] as const) {
  test(`RELOADCMD-D1: a ${mode} skill request carries ${String(reloadCommand)} as its reload command`, async () => {
    // arrange
    const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
    when(() =>
      invokeSkill(
        { ...greetRequest("Ada"), reloadCommand },
        It.willCapture<ExtensionContext>("context"),
      ),
    )
      .thenResolve({
        kind: "ok",
        hooks: undefined,
        text: GREET_BLOCK,
        settings: undefined,
        fork: undefined,
      })
      .times(1);
    const ctx = invocationContext(1, true, mode);
    const { pi, input } = registerWithInvoker(invokeSkill);
    when(() => pi.getCommands())
      .thenReturn([GREET_SKILL])
      .times(1);
    when(() => pi.getThinkingLevel())
      .thenReturn("low")
      .times(1);
    const images: NonNullable<InputEvent["images"]> = [
      { type: "image", data: "a", mimeType: "image/png" },
    ];

    // act
    const sent = await input.value?.(
      { type: "input", text: "/skill:demo-greet Ada", source: "rpc", images },
      ctx,
    );

    // assert
    assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK, images });
    verify(pi);
    verify(ctx);
    verify(invokeSkill);
  });
}

for (const source of ["interactive", "rpc"] as const) {
  test(`D-CF2-05 / D-CF2-06: sends the user's images before the skill's images for ${source} input`, async () => {
    // arrange
    const logo = { type: "image", data: "YQ==", mimeType: "image/jpeg" } as const;
    const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
    when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
      .thenResolve({
        kind: "ok",
        hooks: undefined,
        text: GREET_BLOCK,
        images: [logo],
        settings: undefined,
        fork: undefined,
      })
      .times(1);
    const ctx = invocationContext();
    const { pi, input } = registerWithInvoker(invokeSkill);
    when(() => pi.getCommands())
      .thenReturn([GREET_SKILL])
      .times(1);
    when(() => pi.getThinkingLevel())
      .thenReturn("low")
      .times(1);
    const images: NonNullable<InputEvent["images"]> = [
      { type: "image", data: "a", mimeType: "image/png" },
    ];

    // act
    const sent = await input.value?.(
      { type: "input", text: "/skill:demo-greet   Ada  ", source, images },
      ctx,
    );

    // assert
    assert.deepStrictEqual(sent, {
      action: "transform",
      text: GREET_BLOCK,
      images: [...images, logo],
    });
    verify(pi);
    verify(ctx);
    verify(invokeSkill);
  });
}

test("D-CF2-06: sends no images and empty arguments when the user typed neither", async () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest(""), It.willCapture<ExtensionContext>("context")))
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings: undefined,
      fork: undefined,
    })
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = registerWithInvoker(invokeSkill);
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

test("FMRUN-01: keeps the run settings of a skill as a pending start keyed on the text it sends", async () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: "/greet Ada",
      settings: { effort: "high", limits: [] },
      fork: undefined,
    })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect("​/greet Ada", { effort: "high", limits: [] }, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext();
  const { pi, input } = registerWithInvoker(invokeSkill, { record });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: "​/greet Ada" });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
  verify(record);
});

test("D-RG10-01: a typed skill starts its hooks once and waits for the start before its run settings and text", async () => {
  // arrange
  const settings: RunSettings = { effort: "high", limits: [] };
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "ok", hooks: GUARD_START, text: GREET_BLOCK, settings, fork: undefined })
    .times(1);
  const ctx = invocationContext();
  const log: unknown[] = [];
  const startHooks: SkillHookStarter = {
    start: async (start, startCtx) => {
      log.push(["start begun", start, startCtx === ctx]);
      await Promise.resolve();
      log.push(["start ended"]);
    },
  };
  const record: PendingStarts = {
    expect: (text, expected) => {
      log.push(["expect", text, expected]);
    },
  };
  const { pi, input } = registerWithInvoker(invokeSkill, { record, startHooks });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  assert.deepStrictEqual(log, [
    ["start begun", GUARD_START, true],
    ["start ended"],
    ["expect", GREET_BLOCK, settings],
  ]);
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

type RegistryModel = ReturnType<ExtensionContext["modelRegistry"]["getAll"]>[number];

/** A model of the scripted provider with the id `id`, as Pi's registry lists it. */
function fauxModel(id: string): RegistryModel {
  return {
    id,
    name: id,
    api: "faux",
    provider: "faux",
    baseUrl: "http://localhost:0",
    reasoning: true,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 16384,
  };
}

test("FMRUN-05: a typed skill with a model keeps the model it resolves as the target of its start", async () => {
  // arrange
  const session = fauxModel("faux-1");
  const haiku = fauxModel("claude-haiku-5-5");
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings: { effort: undefined, limits: [], model: "haiku" },
      fork: undefined,
    })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(
      GREET_BLOCK,
      { effort: undefined, limits: [], model: "haiku" },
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
  const { pi, input } = registerWithInvoker(invokeSkill, { record });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  verify(pi);
  verify(ctx);
  verify(registry);
  verify(record);
});

test("D-RG7-03: a typed skill with a model pi does not have warns about the typed skill and starts on the session's model", async () => {
  // arrange
  const session = fauxModel("faux-1");
  const settings = { effort: "high", limits: [], model: "banana" } as const;
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "ok", hooks: undefined, text: GREET_BLOCK, settings, fork: undefined })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(GREET_BLOCK, settings, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext(1, true, "rpc");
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
  const { pi, input } = registerWithInvoker(invokeSkill, {
    record,
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "diagnostic",
      origin: { kind: "command", commandId: "skill", invocationId: "invocation-1" },
      severity: "warning",
      needsReload: false,
      header: "The skill /skill:demo-greet runs on this session's model.",
      lines: ['pi has no model named "banana".'],
    });
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  verify(pi);
  verify(ctx);
  verify(record);
});

test("NFR-2: a typed skill whose model warning throws still starts on the session's model, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const session = fauxModel("faux-1");
  const settings = { effort: "high", limits: [], model: "banana" } as const;
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "ok", hooks: undefined, text: GREET_BLOCK, settings, fork: undefined })
    .times(1);
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(GREET_BLOCK, settings, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext(1, true, "rpc");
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
  const { pi, input } = registerWithInvoker(invokeSkill, {
    record,
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  assert.deepStrictEqual(diagnostics, ["[run-settings] model warning not shown: TypeError"]);
  verify(pi);
  verify(ctx);
  verify(record);
});

const FORK_TASK = "Base directory for this skill: /workspace/demo-greet\n\nGreet Ada.";

const FORK_OUTCOME: SkillInvocationOutcome = {
  kind: "ok",
  hooks: GUARD_START,
  text: GREET_BLOCK,
  settings: { effort: "high", limits: [] },
  fork: { frontmatter: { agent: undefined, waits: true }, task: FORK_TASK },
};

const FORK_START: ForkStart = {
  name: "demo-greet",
  task: FORK_TASK,
  fork: { agent: undefined, waits: true },
  settings: { effort: "high", limits: [] },
  sessionId: "session-1",
  cwd: "/workspace",
  projectTrusted: true,
  mode: "rpc",
  model: undefined,
};

/** An invoker that answers the RPC request for `/skill:demo-greet Ada` with a fork. */
function forkingInvoker(outcome: SkillInvocationOutcome = FORK_OUTCOME): SkillInvoker {
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve(outcome)
    .times(1);
  return invokeSkill;
}

function forksEnding(end: ForkEnd, ctx: ExtensionContext, start = FORK_START): ForkRunner {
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

test("FMRUN-04 / D-RG10-01: a skill that forks posts the child's result, starts no run and no hooks, and handles the line", async () => {
  // arrange
  const invokeSkill = forkingInvoker();
  const ctx = invocationContext(1, true, "rpc");
  const forks = forksEnding({ kind: "result", status: "completed", text: "Hello, Ada." }, ctx);
  // The wait UI reads the mode once and shows nothing outside the terminal.
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const startHooks = noSkillHookStarts();
  const { pi, input } = registerWithInvoker(invokeSkill, { forks, startHooks });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-fork-result",
        content: "/skill:demo-greet\n\nHello, Ada.",
        display: true,
        details: { status: "completed" },
      },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "handled" });
  verify(pi);
  verify(ctx);
  verify(forks);
  verify(startHooks);
});

for (const { reason, line } of [
  { reason: "not-loaded", line: "pi-subagents did not answer." },
  {
    reason: "child",
    line: "This session is a pi-subagents child, and a child starts no child of its own.",
  },
] as const) {
  test(`HTYP-08 / D-RG10-01: a fork that ends inline as ${reason} runs the skill inline with its settings and a notice, and starts no hooks`, async () => {
    // arrange
    const invokeSkill = forkingInvoker();
    const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
    when(() => {
      record.expect(GREET_BLOCK, { effort: "high", limits: [] }, undefined);
    })
      .thenReturn()
      .times(1);
    const ctx = invocationContext(1, true, "rpc");
    const forks = forksEnding({ kind: "inline", reason }, ctx);
    when(() => ctx.mode)
      .thenReturn("rpc")
      .times(2);
    const startHooks = noSkillHookStarts();
    const { pi, input } = registerWithInvoker(invokeSkill, {
      forks,
      record,
      createInvocationId: () => "invocation-1",
      startHooks,
    });
    when(() => pi.getCommands())
      .thenReturn([GREET_SKILL])
      .times(2);
    when(() => pi.getThinkingLevel())
      .thenReturn("low")
      .times(1);
    expectNotificationRun(pi);
    when(() => {
      pi.appendEntry("claude-plugin", {
        schemaVersion: 1,
        kind: "diagnostic",
        origin: { kind: "command", commandId: "skill", invocationId: "invocation-1" },
        severity: "warning",
        needsReload: false,
        header: "The skill /skill:demo-greet ran in this session, not in a child.",
        lines: [line],
      });
    })
      .thenReturn()
      .times(1);

    // act
    const sent = await input.value?.(
      { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
      ctx,
    );

    // assert
    assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
    verify(pi);
    verify(ctx);
    verify(record);
    verify(startHooks);
  });
}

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

/** The fork outcome and start of `/skill:demo-greet Ada` with the `model` value `model`. */
function modelFork(model: string): {
  readonly outcome: SkillInvocationOutcome;
  readonly settings: RunSettings;
} {
  const settings: RunSettings = { effort: "high", limits: [], model };
  return {
    outcome: {
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings,
      fork: { frontmatter: { agent: undefined, waits: true }, task: FORK_TASK },
    },
    settings,
  };
}

test("D-RG7-06: a typed skill that forks with a model resolves it once and gives its fork that model", async () => {
  // arrange
  const session = fauxModel("faux-1");
  const haiku = fauxModel("claude-haiku-5-5");
  const { outcome, settings } = modelFork("haiku");
  const ctx = invocationContext(1, true, "rpc");
  const registry = registryOnce(ctx, session, [session, haiku]);
  const forks = forksEnding({ kind: "result", status: "completed", text: "Hello, Ada." }, ctx, {
    ...FORK_START,
    settings,
    model: haiku,
  });
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const { pi, input } = registerWithInvoker(forkingInvoker(outcome), { forks });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  when(() => {
    pi.sendMessage(
      {
        customType: "claude-fork-result",
        content: "/skill:demo-greet\n\nHello, Ada.",
        display: true,
        details: { status: "completed" },
      },
      { triggerTurn: false },
    );
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "handled" });
  verify(pi);
  verify(ctx);
  verify(registry);
  verify(forks);
});

test("D-RG7-06: a typed skill with a model whose fork ends in the session starts on that model", async () => {
  // arrange
  const session = fauxModel("faux-1");
  const haiku = fauxModel("claude-haiku-5-5");
  const { outcome, settings } = modelFork("haiku");
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(
      GREET_BLOCK,
      settings,
      It.matches((target) => target === haiku),
    );
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext(1, true, "rpc");
  const registry = registryOnce(ctx, session, [session, haiku]);
  const forks = forksEnding({ kind: "inline", reason: "not-loaded" }, ctx, {
    ...FORK_START,
    settings,
    model: haiku,
  });
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(2);
  const { pi, input } = registerWithInvoker(forkingInvoker(outcome), {
    forks,
    record,
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "diagnostic",
      origin: { kind: "command", commandId: "skill", invocationId: "invocation-1" },
      severity: "warning",
      needsReload: false,
      header: "The skill /skill:demo-greet ran in this session, not in a child.",
      lines: ["pi-subagents did not answer."],
    });
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  verify(pi);
  verify(ctx);
  verify(registry);
  verify(record);
});

test("D-RG7-03 / D-RG7-06: a typed fork with a model pi does not have warns once, gives its fork no model, and ends in the session on the session's model", async () => {
  // arrange
  const session = fauxModel("faux-1");
  const { outcome, settings } = modelFork("banana");
  const record = mock<PendingStarts>({ exactParams: true, name: "run record" });
  when(() => {
    record.expect(GREET_BLOCK, settings, undefined);
  })
    .thenReturn()
    .times(1);
  const ctx = invocationContext(1, true, "rpc");
  const registry = registryOnce(ctx, session, [session]);
  const forks = forksEnding({ kind: "inline", reason: "not-loaded" }, ctx, {
    ...FORK_START,
    settings,
  });
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(3);
  const { pi, input } = registerWithInvoker(forkingInvoker(outcome), {
    forks,
    record,
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(3);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);
  expectNotificationRun(pi);
  const entry = (header: string, line: string): unknown => ({
    schemaVersion: 1,
    kind: "diagnostic",
    origin: { kind: "command", commandId: "skill", invocationId: "invocation-1" },
    severity: "warning",
    needsReload: false,
    header,
    lines: [line],
  });
  when(() => {
    pi.appendEntry(
      "claude-plugin",
      entry(
        "The skill /skill:demo-greet runs on this session's model.",
        'pi has no model named "banana".',
      ),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.appendEntry(
      "claude-plugin",
      entry(
        "The skill /skill:demo-greet ran in this session, not in a child.",
        "pi-subagents did not answer.",
      ),
    );
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  verify(pi);
  verify(ctx);
  verify(registry);
  verify(record);
});

test("NFR-2: a fork that throws is reported as a usage error and the line is handled", async () => {
  // arrange
  const invokeSkill = forkingInvoker();
  const ctx = invocationContext(1, true, "rpc");
  const forks = mock<ForkRunner>({ exactParams: true, name: "fork runner" });
  when(() =>
    forks.run(
      // The typed wait adds its own stop signal to the start.
      It.matches(({ stop: _stop, ...rest }: ForkStart) => isDeepStrictEqual(rest, FORK_START)),
      It.matches((value) => value === ctx),
    ),
  )
    .thenReject(new Error("bus gone"))
    .times(1);
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(2);
  const { pi, input } = registerWithInvoker(invokeSkill, {
    forks,
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "usage-error",
      origin: { kind: "command", commandId: "skill", invocationId: "invocation-1" },
      severity: "error",
      needsReload: false,
      message: "bus gone",
      usage: "",
    });
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "handled" });
  verify(pi);
  verify(ctx);
});

test("D-CF1-03 / D-RG10-01: leaves a skill the invocation does not own to Pi's expansion and starts no hooks", async () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "not-bridged" })
    .times(1);
  const ctx = invocationContext();
  const startHooks = noSkillHookStarts();
  const { pi, input } = registerWithInvoker(invokeSkill, { startHooks });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "continue" });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
  verify(startHooks);
});

const GREET_ALIASES: ReadonlyMap<string, PluginAliasTarget> = new Map([
  ["demo:greet", skillAlias("demo-greet")],
  ["greet", skillAlias("demo-greet")],
]);

// D-CF2-05: one table over both user sources, so an alias and `/skill:` reach
// the invocation the same way from interactive and RPC input.
for (const source of ["interactive", "rpc"] as const) {
  for (const token of ["demo:greet", "greet"]) {
    test(`D-CF2-05: sends the alias /${token} from ${source} input through the invocation`, async () => {
      // arrange
      const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
      when(() =>
        invokeSkill(
          { ...greetRequest("Ada"), typed: `/${token}` },
          It.willCapture<ExtensionContext>("context"),
        ),
      )
        .thenResolve({
          kind: "ok",
          hooks: undefined,
          text: GREET_BLOCK,
          settings: undefined,
          fork: undefined,
        })
        .times(1);
      const ctx = invocationContext(2);
      const { pi, input } = registerWithInvoker(invokeSkill, {
        loadAliases: () => Promise.resolve(GREET_ALIASES),
      });
      when(() => pi.getCommands())
        .thenReturn([GREET_SKILL])
        .times(1);
      when(() => pi.getThinkingLevel())
        .thenReturn("low")
        .times(1);

      // act
      const sent = await input.value?.({ type: "input", text: `/${token} Ada`, source }, ctx);

      // assert
      assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
      verify(pi);
      verify(ctx);
      verify(invokeSkill);
    });
  }
}

test("T-02-17: passes Pi's project trust to the alias table and the invocation", async () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      { ...greetRequest("Ada"), typed: "/greet", projectTrusted: false },
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings: undefined,
      fork: undefined,
    })
    .times(1);
  const ctx = invocationContext(2, false);
  const trustSeen: boolean[] = [];
  const { pi, input } = registerWithInvoker(invokeSkill, {
    loadAliases: (_pi, _cwd, projectTrusted) => {
      trustSeen.push(projectTrusted);
      return Promise.resolve(GREET_ALIASES);
    },
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.({ type: "input", text: "/greet Ada", source: "rpc" }, ctx);

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  assert.deepStrictEqual(trustSeen, [false]);
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

test("ISO-04: asks the alias table and the invocation with the project unloaded while the scope roots are shared, and loads the table again once they are distinct", async (t) => {
  // arrange
  restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      { ...greetRequest("Ada"), typed: "/greet", projectTrusted: false },
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings: undefined,
      fork: undefined,
    })
    .times(1);
  when(() =>
    invokeSkill(
      { ...greetRequest("Ada"), typed: "/greet", projectTrusted: true },
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings: undefined,
      fork: undefined,
    })
    .times(1);
  const trustSeen: boolean[] = [];
  const { pi, input } = registerWithInvoker(invokeSkill, {
    loadAliases: (_pi, _cwd, projectTrusted) => {
      trustSeen.push(projectTrusted);
      return Promise.resolve(GREET_ALIASES);
    },
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(2);
  const shared = invocationContext(2, true);
  const distinct = invocationContext(2, true);

  // act
  process.env.PI_CODING_AGENT_DIR = "/workspace/.pi";
  const sharedSent = await input.value?.(
    { type: "input", text: "/greet Ada", source: "rpc" },
    shared,
  );
  process.env.PI_CODING_AGENT_DIR = "/agent";
  const distinctSent = await input.value?.(
    { type: "input", text: "/greet Ada", source: "rpc" },
    distinct,
  );

  // assert
  assert.deepStrictEqual(sharedSent, { action: "transform", text: GREET_BLOCK });
  assert.deepStrictEqual(distinctSent, { action: "transform", text: GREET_BLOCK });
  assert.deepStrictEqual(trustSeen, [false, true]);
  verify(pi);
  verify(shared);
  verify(distinct);
  verify(invokeSkill);
});

test("ISO-04: sends a typed /skill: token with the project unloaded while the scope roots are shared", async (t) => {
  // arrange
  restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
  process.env.PI_CODING_AGENT_DIR = "/workspace/.pi";
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      { ...greetRequest("Ada"), projectTrusted: false },
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({
      kind: "ok",
      hooks: undefined,
      text: GREET_BLOCK,
      settings: undefined,
      fork: undefined,
    })
    .times(1);
  const ctx = invocationContext(1, true);
  const { pi, input } = registerWithInvoker(invokeSkill);
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "transform", text: GREET_BLOCK });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

const SHIP_ALIASES: ReadonlyMap<string, PluginAliasTarget> = new Map([
  ["demo:fancy", { kind: "command", name: "demo:ship", menu: NO_MENU }],
  ["fancy", { kind: "command", name: "demo:ship", menu: NO_MENU }],
]);

for (const { token, event, expected } of [
  {
    token: "demo:fancy",
    event: { type: "input", text: "/demo:fancy  to production", source: "interactive" },
    expected: { action: "transform", text: "/demo:ship  to production" },
  },
  {
    token: "fancy",
    event: {
      type: "input",
      text: "/fancy",
      source: "rpc",
      images: [{ type: "image", data: "aGk=", mimeType: "image/png" }],
    },
    expected: {
      action: "transform",
      text: "/demo:ship",
      images: [{ type: "image", data: "aGk=", mimeType: "image/png" }],
    },
  },
] satisfies { token: string; event: InputEvent; expected: InputEventResult }[]) {
  test(`D-CF2-02: rewrites the command alias /${token} to the command's own name`, async () => {
    // arrange
    const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    when(() => ctx.cwd)
      .thenReturn("/workspace")
      .times(1);
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);
    const { pi, input } = registerWithInvoker(invokeSkill, {
      loadAliases: () => Promise.resolve(SHIP_ALIASES),
    });
    when(() => pi.getCommands())
      .thenReturn([GREET_SKILL])
      .times(1);

    // act
    const sent = await input.value?.(event, ctx);

    // assert
    assert.deepStrictEqual(sent, expected);
    verify(pi);
    verify(ctx);
    verify(invokeSkill);
  });
}

test("leaves text that is not a slash token to Pi without reading commands", () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, input } = registerWithInvoker(invokeSkill);

  // act
  const plain = input.value?.({ type: "input", text: "hello /demo:greet", source: "rpc" }, ctx);

  // assert
  assert.deepStrictEqual(plain, { action: "continue" });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

test("D-CF2-05: leaves a token the alias table does not hold to Pi, loading the table once per directory", async () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(2);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(2);
  let loads = 0;
  const { pi, input } = registerWithInvoker(invokeSkill, {
    loadAliases: () => {
      loads++;
      return Promise.resolve(GREET_ALIASES);
    },
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);

  // act
  const bare = await input.value?.(
    { type: "input", text: "/plugin-dev-agent-development build it", source: "interactive" },
    ctx,
  );
  const qualified = await input.value?.(
    { type: "input", text: "/demo:missing", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(bare, { action: "continue" });
  assert.deepStrictEqual(qualified, { action: "continue" });
  assert.strictEqual(loads, 1);
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

test("leaves a command collision unchanged", () => {
  // arrange
  const cwd = "/workspace";
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => pi.getCommands())
    .thenReturn([
      {
        name: "skill:skill-creator",
        source: "skill",
        sourceInfo: {
          path: path.join(cwd, ".pi/pi-claude-marketplace/resources/skills/skill-creator/SKILL.md"),
          source: "project",
          scope: "project",
          origin: "top-level",
        },
      },
      {
        name: "skill-creator",
        source: "prompt",
        sourceInfo: {
          path: path.join(cwd, ".pi/skills/prompt.md"),
          source: "project",
          scope: "project",
          origin: "top-level",
        },
      },
      {
        name: "foo:bar",
        source: "prompt",
        sourceInfo: {
          path: path.join(cwd, ".pi/prompts/foo:bar.md"),
          source: "project",
          scope: "project",
          origin: "top-level",
        },
      },
    ])
    .times(2);

  // act
  registerSkillAliases(
    pi,
    noPendingStarts(),
    noForks(),
    aliasCache(pi, () => {
      throw new Error("command input must not load skill state");
    }),
    noInvocation,
  );
  const collision = input.value?.(
    { type: "input", text: "/skill-creator", source: "interactive" },
    ctx,
  );
  const qualifiedCollision = input.value?.(
    { type: "input", text: "/foo:bar", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(collision, { action: "continue" });
  assert.deepStrictEqual(qualifiedCollision, { action: "continue" });
  verify(pi);
  verify(ctx);
});

/** Arranges the inventory reads that opening a notification run makes. */
function expectNotificationRun(pi: ExtensionAPI): void {
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
}

test("T-01-24 / D-RG10-01: reports an aborted skill as a usage error entry over RPC, starts no hooks, and handles the prompt", async () => {
  // arrange
  const message = 'Shell command failed for pattern "!`exit 3`": partial';
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() =>
    invokeSkill(
      greetRequest("Ada", "/claude:plugin reload"),
      It.willCapture<ExtensionContext>("context"),
    ),
  )
    .thenResolve({ kind: "abort", message })
    .times(1);
  const ctx = invocationContext(1, true, "rpc");
  when(() => ctx.mode)
    .thenReturn("rpc")
    .times(1);
  const startHooks = noSkillHookStarts();
  const { pi, input } = registerWithInvoker(invokeSkill, {
    createInvocationId: () => "invocation-1",
    startHooks,
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);
  when(() => {
    pi.appendEntry("claude-plugin", {
      schemaVersion: 1,
      kind: "usage-error",
      origin: { kind: "command", commandId: "skill", invocationId: "invocation-1" },
      severity: "error",
      needsReload: false,
      message,
      usage: "",
    });
  })
    .thenReturn()
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "rpc" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "handled" });
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
  verify(startHooks);
});

test("T-01-24: shows an aborted skill's message alone in the terminal UI and handles the prompt", async () => {
  // arrange
  const message = 'Shell command failed for pattern "!`exit 3`": partial';
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenResolve({ kind: "abort", message })
    .times(1);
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
  const { pi, input } = registerWithInvoker(invokeSkill, {
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "handled" });
  verify(pi);
  verify(ctx);
  verify(ui);
  verify(invokeSkill);
});

test("reports an invocation that fails unexpectedly as a usage error and handles the prompt", async () => {
  // arrange
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  when(() => invokeSkill(greetRequest("Ada"), It.willCapture<ExtensionContext>("context")))
    .thenReject(new Error("spawn failed"))
    .times(1);
  const ctx = invocationContext();
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.notify("spawn failed", "error");
  })
    .thenReturn()
    .times(1);
  const { pi, input } = registerWithInvoker(invokeSkill, {
    createInvocationId: () => "invocation-1",
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(2);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);
  expectNotificationRun(pi);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/skill:demo-greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "handled" });
  verify(pi);
  verify(ctx);
  verify(ui);
  verify(invokeSkill);
});

test("leaves a token to Pi when the alias table cannot be loaded", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const invokeSkill = mock<SkillInvoker>({ exactParams: true, name: "skill invocation" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  const { pi, input } = registerWithInvoker(invokeSkill, {
    loadAliases: () => Promise.reject(new Error("commands unavailable")),
  });
  when(() => pi.getCommands())
    .thenReturn([GREET_SKILL])
    .times(1);

  // act
  const sent = await input.value?.(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(sent, { action: "continue" });
  assert.deepStrictEqual(diagnostics, ["[skills] alias input skipped: commands unavailable"]);
  verify(pi);
  verify(ctx);
  verify(invokeSkill);
});

test("offers plugin-qualified completion without replacing native commands", async () => {
  // arrange
  const cwd = "/workspace";
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  const factory = It.willCapture<ProviderFactory>("provider factory");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.addAutocompleteProvider(factory);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  const base = {
    getSuggestions: () =>
      Promise.resolve({ items: [{ value: "foo:command", label: "foo:command" }], prefix: "/foo:" }),
    applyCompletion: (lines: string[]) => ({ lines, cursorLine: 0, cursorCol: 0 }),
  } satisfies AutocompleteProvider;

  // act
  registerSkillAliases(
    pi,
    noPendingStarts(),
    noForks(),
    aliasCache(pi, () => Promise.resolve(new Map([["foo:bar", skillAlias("foo-bar")]]))),
    noInvocation,
  );
  session.value?.({ type: "session_start", reason: "startup" }, ctx);
  const suggestions = await factory
    .value?.(base)
    .getSuggestions(["/foo:"], 0, 5, { signal: new AbortController().signal });

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [
      { value: "foo:command", label: "foo:command" },
      { value: "foo:bar", label: "foo:bar" },
    ],
    prefix: "/foo:",
  });
  verify(pi);
  verify(ctx);
  verify(ui);
});

test("ISO-04: completes the aliases of a shared store with the project unloaded", async (t) => {
  // arrange
  restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
  process.env.PI_CODING_AGENT_DIR = "/workspace/.pi";
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  const factory = It.willCapture<ProviderFactory>("provider factory");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.addAutocompleteProvider(factory);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  const trustSeen: boolean[] = [];
  const base = {
    getSuggestions: () => Promise.resolve({ items: [], prefix: "/foo:" }),
    applyCompletion: (lines: string[]) => ({ lines, cursorLine: 0, cursorCol: 0 }),
  } satisfies AutocompleteProvider;

  // act
  registerSkillAliases(
    pi,
    noPendingStarts(),
    noForks(),
    aliasCache(pi, (_pi, _cwd, projectTrusted) => {
      trustSeen.push(projectTrusted);
      return Promise.resolve(new Map([["foo:bar", skillAlias("foo-bar")]]));
    }),
    noInvocation,
  );
  session.value?.({ type: "session_start", reason: "startup" }, ctx);
  const suggestions = await factory
    .value?.(base)
    .getSuggestions(["/foo:"], 0, 5, { signal: new AbortController().signal });

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [{ value: "foo:bar", label: "foo:bar" }],
    prefix: "/foo:",
  });
  assert.deepStrictEqual(trustSeen, [false]);
  verify(pi);
  verify(ctx);
  verify(ui);
});

test("creates a plugin-qualified completion when Pi has none", async () => {
  // arrange
  const cwd = "/workspace";
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  const factory = It.willCapture<ProviderFactory>("provider factory");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.addAutocompleteProvider(factory);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(2);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(2);
  const base = {
    getSuggestions: () => Promise.resolve(null),
    applyCompletion: (
      lines: string[],
      line: number,
      col: number,
      item: { value: string },
      prefix: string,
    ) => {
      const updated = [...lines];
      updated[line] = `/${item.value} `;
      return {
        lines: updated,
        cursorLine: line,
        cursorCol: col - prefix.length + item.value.length + 2,
      };
    },
  } satisfies AutocompleteProvider;

  // act
  registerSkillAliases(
    pi,
    noPendingStarts(),
    noForks(),
    aliasCache(pi, () => Promise.resolve(new Map([["foo:bar", skillAlias("foo-bar")]]))),
    noInvocation,
  );
  session.value?.({ type: "session_start", reason: "startup" }, ctx);
  const provider = factory.value?.(base);
  const matched = await provider?.getSuggestions(["/foo:b"], 0, 6, {
    signal: new AbortController().signal,
  });
  const missing = await provider?.getSuggestions(["/foo:missing"], 0, 12, {
    signal: new AbortController().signal,
  });
  const completion =
    matched === null || matched === undefined
      ? undefined
      : provider?.applyCompletion(["/foo:b"], 0, 6, matched.items[0]!, matched.prefix);

  // assert
  assert.deepStrictEqual(matched, {
    items: [{ value: "foo:bar", label: "foo:bar" }],
    prefix: "/foo:b",
  });
  assert.strictEqual(missing, null);
  assert.deepStrictEqual(completion?.lines, ["/foo:bar "]);
  assert.strictEqual(provider?.shouldTriggerFileCompletion?.(["/foo:b"], 0, 6), true);
  verify(pi);
  verify(ctx);
  verify(ui);
});

test("leaves ordinary text, arguments and file completion to Pi", async () => {
  // arrange
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  const factory = It.willCapture<ProviderFactory>("provider factory");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.addAutocompleteProvider(factory);
  })
    .thenReturn()
    .times(1);
  const native = {
    items: [{ value: "skill:skill-creator", label: "skill:skill-creator" }],
    prefix: "/skill:",
  };
  const base = {
    getSuggestions: () => Promise.resolve(native),
    applyCompletion: (lines: string[]) => ({ lines, cursorLine: 0, cursorCol: 0 }),
    shouldTriggerFileCompletion: () => false,
  } satisfies AutocompleteProvider;

  // act
  registerSkillAliases(pi, noPendingStarts(), noForks(), noAliases(pi), noInvocation);
  session.value?.({ type: "session_start", reason: "startup" }, ctx);
  const provider = factory.value?.(base);
  const plain = await provider?.getSuggestions(["hello"], 0, 5, {
    signal: new AbortController().signal,
  });
  const empty = await provider?.getSuggestions([], 0, 0, { signal: new AbortController().signal });
  const argument = await provider?.getSuggestions(["/skill-creator task"], 0, 19, {
    signal: new AbortController().signal,
  });
  const forcedFile = await provider?.getSuggestions(["/skill-creator"], 0, 14, {
    signal: new AbortController().signal,
    force: true,
  });

  // assert
  assert.deepStrictEqual(plain, native);
  assert.deepStrictEqual(empty, native);
  assert.deepStrictEqual(argument, native);
  assert.deepStrictEqual(forcedFile, native);
  assert.strictEqual(provider?.shouldTriggerFileCompletion?.(["/skill:"], 0, 7), false);
  verify(pi);
  verify(ctx);
  verify(ui);
});

test("keeps Pi's suggestions and logs when the alias table fails, then loads it again", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  const factory = It.willCapture<ProviderFactory>("provider factory");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.addAutocompleteProvider(factory);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(2);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(2);
  const base = {
    getSuggestions: () =>
      Promise.resolve({ items: [{ value: "foo:command", label: "foo:command" }], prefix: "/foo:" }),
    applyCompletion: (lines: string[]) => ({ lines, cursorLine: 0, cursorCol: 0 }),
  } satisfies AutocompleteProvider;
  let loads = 0;
  const loadAliases: AliasLoader = () => {
    loads += 1;
    return loads === 1
      ? Promise.reject(new Error("state unreadable"))
      : Promise.resolve(new Map([["foo:bar", skillAlias("foo-bar")]]));
  };

  registerSkillAliases(pi, noPendingStarts(), noForks(), aliasCache(pi, loadAliases), noInvocation);
  session.value?.({ type: "session_start", reason: "startup" }, ctx);
  const provider = factory.value?.(base);
  const options = { signal: new AbortController().signal };

  // act
  const failed = await provider?.getSuggestions(["/foo:"], 0, 5, options);
  const retried = await provider?.getSuggestions(["/foo:"], 0, 5, options);

  // assert
  assert.deepStrictEqual(failed, {
    items: [{ value: "foo:command", label: "foo:command" }],
    prefix: "/foo:",
  });
  assert.deepStrictEqual(retried, {
    items: [
      { value: "foo:command", label: "foo:command" },
      { value: "foo:bar", label: "foo:bar" },
    ],
    prefix: "/foo:",
  });
  assert.deepStrictEqual(diagnostics, ["[skills] alias completion skipped: state unreadable"]);
  verify(pi);
  verify(ctx);
  verify(ui);
});

/**
 * The suggestions of the alias provider for the typed text `typed`, over Pi's
 * own `nativeItems` and the alias table `aliases`.
 */
async function aliasSuggestions(
  typed: string,
  nativeItems: readonly { value: string; label: string; description?: string }[],
  aliases: ReadonlyMap<string, PluginAliasTarget>,
  notUserInvocable: ReadonlySet<string> = new Set(),
  enableSkillCommands = true,
): Promise<unknown> {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "UI" });
  const factory = It.willCapture<ProviderFactory>("provider factory");
  const session = It.willCapture<SessionListener>("session");
  const input = It.willCapture<InputListener>("input");
  when(() => {
    pi.on("session_start", session);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => {
    ui.addAutocompleteProvider(factory);
  })
    .thenReturn()
    .times(1);
  when(() => ctx.cwd)
    .thenReturn("/workspace")
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  if (notUserInvocable.size > 0 && nativeItems.length > 0) {
    when(() => pi.getSettings())
      .thenReturn({ enableSkillCommands })
      .times(1);
  }

  const base = {
    getSuggestions: () =>
      Promise.resolve(nativeItems.length === 0 ? null : { items: [...nativeItems], prefix: typed }),
    applyCompletion: (lines: string[]) => ({ lines, cursorLine: 0, cursorCol: 0 }),
  } satisfies AutocompleteProvider;

  registerSkillAliases(
    pi,
    noPendingStarts(),
    noForks(),
    aliasCache(pi, () => Promise.resolve(aliases), notUserInvocable),
    noInvocation,
  );
  session.value?.({ type: "session_start", reason: "startup" }, ctx);
  const suggestions = await factory
    .value?.(base)
    .getSuggestions([typed], 0, typed.length, { signal: new AbortController().signal });
  verify(pi);
  verify(ctx);
  verify(ui);
  return suggestions;
}

for (const { title, menu, expected } of [
  {
    title: "joins the argument hint and the description with a spaced em dash",
    menu: { description: "Reviews a change.", argumentHint: "<change>" },
    expected: { description: "<change> \u2014 Reviews a change." },
  },
  {
    title: "shows the argument hint alone when the target has no description",
    menu: { description: undefined, argumentHint: "<change>" },
    expected: { description: "<change>" },
  },
  {
    title: "shows the description alone when the target has no argument hint",
    menu: { description: "Reviews a change.", argumentHint: undefined },
    expected: { description: "Reviews a change." },
  },
  {
    title: "has no description when the target has neither",
    menu: { description: undefined, argumentHint: undefined },
    expected: {},
  },
]) {
  test(`D-PG11-09: an alias suggestion ${title}, as pi-tui 1.5.0 builds a native row`, async () => {
    // act
    const suggestions = await aliasSuggestions(
      "/demo:fa",
      [],
      new Map([["demo:fancy", skillAlias("demo-review", menu)]]),
    );

    // assert
    assert.deepStrictEqual(suggestions, {
      items: [{ value: "demo:fancy", label: "demo:fancy", ...expected }],
      prefix: "/demo:fa",
    });
  });
}

test("D-PG11-09: aliases that replace no row follow Pi's own items in the table's order and skip a value Pi already suggests", async () => {
  // arrange
  const nativeItems = [
    { value: "demo:fancy", label: "demo:fancy", description: "Pi's own row." },
    { value: "demo:other", label: "demo:other" },
  ];
  const reviewMenu = { description: "Reviews a change.", argumentHint: "<change>" };

  // act
  const suggestions = await aliasSuggestions(
    "/demo:",
    nativeItems,
    new Map([
      ["demo:fancy", skillAlias("demo-review", reviewMenu)],
      ["demo:zeta", skillAlias("demo-review", reviewMenu)],
      ["demo:alpha", skillAlias("demo-review", reviewMenu)],
    ]),
  );

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [
      ...nativeItems,
      {
        value: "demo:zeta",
        label: "demo:zeta",
        description: "<change> \u2014 Reviews a change.",
      },
      {
        value: "demo:alpha",
        label: "demo:alpha",
        description: "<change> \u2014 Reviews a change.",
      },
    ],
    prefix: "/demo:",
  });
});

test("hides the skill and its alias while offering other matching aliases", async () => {
  // arrange
  const nativeItems = [{ value: "skill:demo-quiet", label: "skill:demo-quiet" }];

  // act
  const suggestions = await aliasSuggestions(
    "/demo:qu",
    nativeItems,
    new Map([
      ["demo:quiet", skillAlias("demo-quiet")],
      ["demo:quick", skillAlias("demo-quick")],
    ]),
    new Set(["skill:demo-quiet"]),
  );

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [{ value: "demo:quick", label: "demo:quick" }],
    prefix: "/demo:qu",
  });
});

test("keeps other rows when the user types /skill: and adds no aliases", async () => {
  // arrange
  const ownTemplate = {
    value: "skill:demo-quiet",
    label: "skill:demo-quiet",
    description: "My template.",
  };
  const anotherSkill = { value: "skill:demo-quick", label: "skill:demo-quick" };

  // act
  const suggestions = await aliasSuggestions(
    "/skill:",
    [ownTemplate, anotherSkill, { value: "skill:demo-quiet", label: "skill:demo-quiet" }],
    new Map([["skill:quick", skillAlias("demo-quick")]]),
    new Set(["skill:demo-quiet"]),
  );

  // assert
  assert.deepStrictEqual(suggestions, { items: [ownTemplate, anotherSkill], prefix: "/skill:" });
});

test("keeps a template that shares a hidden skill's name when Pi offers no skill rows", async () => {
  // arrange
  const template = { value: "skill:demo-quiet", label: "skill:demo-quiet" };

  // act
  const suggestions = await aliasSuggestions(
    "/skill:",
    [template],
    new Map(),
    new Set(["skill:demo-quiet"]),
    false,
  );

  // assert
  assert.deepStrictEqual(suggestions, { items: [template], prefix: "/skill:" });
});

test("a hidden command of a plugin named skill leaves the matching skill in the menu", async () => {
  // arrange
  const skill = { value: "skill:demo-quiet", label: "skill:demo-quiet", description: "My skill." };

  // act
  const suggestions = await aliasSuggestions(
    "/skill:",
    [{ value: "skill:demo-quiet", label: "skill:demo-quiet" }, skill],
    new Map(),
    new Set(["command:skill:demo-quiet"]),
  );

  // assert
  assert.deepStrictEqual(suggestions, { items: [skill], prefix: "/skill:" });
});

test("hides the template and its alias and keeps the extension command with the same name", async () => {
  // arrange
  const extension = { value: "demo:hidden", label: "demo:hidden", description: "Extension check." };
  const nativeItems = [
    { value: "demo:hidden", label: "demo:hidden", description: "Runs the hidden check." },
    extension,
  ];

  // act
  const suggestions = await aliasSuggestions(
    "/demo:hidden",
    nativeItems,
    new Map([["demo:hush", { kind: "command", name: "demo:hidden", menu: NO_MENU }]]),
    new Set(["command:demo:hidden"]),
  );

  // assert
  assert.deepStrictEqual(suggestions, { items: [extension], prefix: "/demo:hidden" });
});

for (const { title, typed, native, expected, prefix } of [
  {
    title: "offers every matching alias, qualified or bare, before the user types a colon",
    typed: "/fan",
    native: [],
    expected: ["demo:fancy", "fancy", "demo:fancy-tools"],
    prefix: "/fan",
  },
  {
    title: "ignores spaces before the slash",
    typed: "  /demo",
    native: [],
    expected: ["demo:fancy", "demo:fancy-tools"],
    prefix: "/demo",
  },
  {
    title: "puts a skill's aliases in the place of Pi's own row of it and keeps Pi's other rows",
    typed: "/demo",
    native: ["demo:ship", "skill:demo-fancy", "skill:my-demo"],
    expected: ["demo:ship", "demo:fancy", "skill:my-demo", "demo:fancy-tools"],
    prefix: "/demo",
  },
  {
    title: "keeps Pi's own row of a skill when no alias of it matches",
    typed: "/fancy-t",
    native: ["skill:demo-fancy", "skill:demo-fancy-tools"],
    expected: ["skill:demo-fancy", "demo:fancy-tools"],
    prefix: "/fancy-t",
  },
  {
    title: "puts an alias typed in full first",
    typed: "/fancy",
    native: ["skill:fancy-notes", "skill:demo-fancy"],
    expected: ["fancy", "skill:fancy-notes", "demo:fancy", "demo:fancy-tools"],
    prefix: "/fancy",
  },
]) {
  test(`the menu ${title}`, async () => {
    // act
    const suggestions = await aliasSuggestions(
      typed,
      native.map((value) => ({ value, label: value })),
      new Map([
        ["demo:fancy", skillAlias("demo-fancy")],
        ["fancy", skillAlias("demo-fancy")],
        ["demo:fancy-tools", skillAlias("demo-fancy-tools")],
      ]),
    );

    // assert
    assert.deepStrictEqual(suggestions, {
      items: expected.map((value) => ({ value, label: value })),
      prefix,
    });
  });
}

test("the menu keeps Pi's own row of a command beside the command's other names", async () => {
  // arrange
  const nativeItems = [{ value: "demo:ship", label: "demo:ship" }];

  // act
  const suggestions = await aliasSuggestions(
    "/demo",
    nativeItems,
    new Map([["demo:fancy", { kind: "command", name: "demo:ship", menu: NO_MENU }]]),
  );

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [...nativeItems, { value: "demo:fancy", label: "demo:fancy" }],
    prefix: "/demo",
  });
});

for (const { title, typed, native, expected } of [
  {
    title: "leaves out a command alias that only respells the row Pi shows with dots",
    typed: "/demo",
    native: ["demo.build.web"],
    expected: ["demo.build.web"],
  },
  {
    title: "offers the colon form of a command that Pi names with dots when Pi shows no row of it",
    typed: "/demo:",
    native: [],
    expected: ["demo:build:web"],
  },
]) {
  test(`the menu ${title}`, async () => {
    // act
    const suggestions = await aliasSuggestions(
      typed,
      native.map((value) => ({ value, label: value })),
      new Map([["demo:build:web", { kind: "command", name: "demo.build.web", menu: NO_MENU }]]),
    );

    // assert
    assert.deepStrictEqual(suggestions, {
      items: expected.map((value) => ({ value, label: value })),
      prefix: typed,
    });
  });
}

test("the menu lists every alias after a lone slash, in place of each skill's Pi row", async () => {
  // act
  const suggestions = await aliasSuggestions(
    "/",
    [
      { value: "model", label: "model" },
      { value: "skill:demo-fancy", label: "skill:demo-fancy" },
    ],
    new Map([
      ["demo:fancy", skillAlias("demo-fancy")],
      ["demo:other", skillAlias("demo-other")],
    ]),
  );

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [
      { value: "model", label: "model" },
      { value: "demo:fancy", label: "demo:fancy" },
      { value: "demo:other", label: "demo:other" },
    ],
    prefix: "/",
  });
});

test("the menu matches an alias without regard to case and puts it first when typed in full", async () => {
  // act
  const suggestions = await aliasSuggestions(
    "/fancy",
    [{ value: "fancy-notes", label: "fancy-notes" }],
    new Map([["Fancy", skillAlias("demo-fancy")]]),
  );

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [
      { value: "Fancy", label: "Fancy" },
      { value: "fancy-notes", label: "fancy-notes" },
    ],
    prefix: "/fancy",
  });
});

test("the menu leaves out a command alias that respells a dotted row when the alias holds a dot too", async () => {
  // arrange
  const nativeItems = [{ value: "my.plugin.lint", label: "my.plugin.lint" }];

  // act
  const suggestions = await aliasSuggestions(
    "/my",
    nativeItems,
    new Map([["my.plugin:lint", { kind: "command", name: "my.plugin.lint", menu: NO_MENU }]]),
  );

  // assert
  assert.deepStrictEqual(suggestions, { items: nativeItems, prefix: "/my" });
});

test("a hidden alias leaves a longer alias available", async () => {
  // arrange
  const nativeItems = [{ value: "skill:demo-fan", label: "skill:demo-fan" }];

  // act
  const suggestions = await aliasSuggestions(
    "/fan",
    nativeItems,
    new Map([
      ["fan", skillAlias("demo-fan")],
      ["fanout", skillAlias("demo-fanout")],
    ]),
    new Set(["skill:demo-fan"]),
  );

  // assert
  assert.deepStrictEqual(suggestions, {
    items: [{ value: "fanout", label: "fanout" }],
    prefix: "/fan",
  });
});

for (const token of ["demo:ship", "skill:demo-ship", "ship"]) {
  test(`a hidden /${token} leaves a longer completion available`, async () => {
    // arrange
    const longer = { value: token + "ping", label: token + "ping" };

    // act
    const suggestions = await aliasSuggestions(
      "/" + token,
      [{ value: token, label: token }, longer].filter((item) => item.value !== "ship"),
      new Map([["ship", skillAlias("demo-ship")]]),
      new Set(["command:demo:ship", "skill:demo-ship"]),
    );

    // assert
    assert.deepStrictEqual(suggestions, { items: [longer], prefix: "/" + token });
  });
}
