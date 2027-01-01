import assert from "node:assert/strict";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";
import { setImmediate, setTimeout as delay } from "node:timers/promises";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { createChildHooks } from "../../../extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts";
import { createHooksHydration } from "../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import { readHooksJson } from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { loadState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { pluginRecord, seedState, stateFor } from "../../orchestrators/scope-state-seeds.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../../platform/mock-pi.ts";
import { adapterCommand } from "../../platform/pi-inventory-seed.ts";
import { restoreEnvironmentAfter } from "../../platform/process-environment.ts";

import type {
  ChildHooks,
  ChildHooksDeps,
  ChildLaunchRead,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts";
import type { HooksHost } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { SavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { ChildHooksAsker } from "../../../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

type HooksJson = Readonly<Record<string, readonly unknown[]>>;

const BASH_CALL = { type: "tool_call", toolName: "bash", input: { command: "date" } } as const;

const READ_CALL = { type: "tool_call", toolName: "read", input: { path: "a.txt" } } as const;

const GUARD_COMMAND = "echo 'not here' >&2; exit 2";

// A plugin that blocks every Bash call and writes each start's input to `log`.
function guardHooks(log: string): HooksJson {
  return {
    PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: GUARD_COMMAND }] }],
    SubagentStart: [{ hooks: [{ type: "command", command: `cat >> '${log}'; echo >> '${log}'` }] }],
  };
}

// A plugin whose hook writes its name and the value of the option `mode` to `log`.
function optionHook(name: string, log: string): HooksJson {
  const command = `printf '{"hook":"${name}","mode":"%s"}\\n' "$CLAUDE_PLUGIN_OPTION_MODE" >> '${log}'`;
  return { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command }] }] };
}

const BLOCKED = {
  block: true,
  reason: `PreToolUse:Bash hook error: [${GUARD_COMMAND}]: not here`,
};

/** D-PO1-03: a reader of a store in which the user saved no option value. */
function readNoSavedOptions(): Promise<SavedOptions> {
  return Promise.resolve({ of: () => ({ kind: "none" }) });
}

function hooksFile(scope: "user" | "project", cwd: string, plugin: string): string {
  return path.join(locationsFor(scope, cwd).hooksDir, plugin, "hooks.json");
}

function stateFile(scope: "user" | "project", cwd: string): string {
  return path.join(locationsFor(scope, cwd).extensionRoot, "state.json");
}

// Installs `plugins` in one scope of the project at `cwd`, with their files under `folder`.
async function install(
  scope: "user" | "project",
  cwd: string,
  plugins: Readonly<Record<string, HooksJson>>,
  folder = path.join(cwd, "plugins"),
): Promise<void> {
  const records: Parameters<typeof stateFor>[2] = {};
  for (const [plugin, hooks] of Object.entries(plugins)) {
    const file = hooksFile(scope, cwd, plugin);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(hooks));
    const record = pluginRecord(path.join(folder, plugin), true);
    records[plugin] = { ...record, resources: { ...record.resources, hooks: [plugin] } };
  }

  await seedState(locationsFor(scope, cwd).extensionRoot, stateFor(scope, cwd, records));
}

function sessionContext(cwd: string, sessionId: string, { ctx } = makeCtx(cwd)): ExtensionContext {
  return Object.assign(ctx, {
    mode: "print",
    sessionManager: SessionManager.inMemory(cwd, { id: sessionId }),
  });
}

function runStart(agentTag: string): unknown {
  return {
    type: "before_agent_start",
    messageType: "user",
    prompt: "Secret task text.",
    systemPrompt: "agent body",
    systemPromptOptions: { customPrompt: `${agentTag}agent body` },
  };
}

function tagOf(agent: string): string {
  return `<active_agent name="${agent}"/>\n\n`;
}

interface Child {
  /** The child's session manager, which all its extensions share. */
  readonly session: object;
  readonly pi: ReturnType<typeof makeMockPi>["pi"];
  readonly registered: () => string[];
  /** Runs the child's handlers of `event` in order and gives their answers. */
  readonly fire: (event: string, payload: unknown) => Promise<unknown[]>;
  /** Loads the child's hooks and starts its session, as pi-subagents does. */
  readonly load: (asker?: ChildHooksAsker) => Promise<void>;
  /** Starts a run of the child, under the agent of `agentTag`. */
  readonly run: (agentTag?: string) => Promise<unknown[]>;
  readonly shutdown: () => Promise<unknown[]>;
}

function childOf(
  hooks: ChildHooks,
  cwd: string,
  sessionId: string,
  inventory: { readonly tools?: readonly unknown[]; readonly commands?: readonly unknown[] } = {},
): Child {
  const { pi, events } = makeMockPi(inventory.tools ?? [], inventory.commands ?? []);
  const context = sessionContext(cwd, sessionId);
  async function fire(event: string, payload: unknown): Promise<unknown[]> {
    const answers: unknown[] = [];
    for (const handler of events.get(event) ?? []) {
      answers.push(await handler(payload, context));
    }

    return answers.filter((answer) => answer !== undefined);
  }

  return {
    session: context.sessionManager,
    pi,
    registered: () => [...events.keys()],
    fire,
    async load(asker = "child") {
      await hooks.attach(pi, asker);
      await fire("session_start", { type: "session_start", reason: "startup" });
    },
    async run(agentTag = tagOf("demo:runner")) {
      const answers = await fire("before_agent_start", runStart(agentTag));
      await fire("agent_start", { type: "agent_start" });
      return answers;
    },
    shutdown: () => fire("session_shutdown", { type: "session_shutdown", reason: "quit" }),
  };
}

interface MainSession {
  readonly cwd: string;
  readonly childFolder: string;
  readonly log: string;
  /** What the hooks of `guardHooks` and `optionHook` wrote to `log`. */
  readonly starts: () => Promise<Record<string, unknown>[]>;
  /** Reads the installed hooks as the main session's own load does. */
  readonly readHooks: () => Promise<void>;
  /** Registers the main session's hooks and starts it, which reads a shared store again (D-SI-01). */
  readonly start: () => Promise<void>;
  readonly hooks: ChildHooks;
  /** What the main session showed the user. */
  readonly notices: ReturnType<typeof makeCtx>["notifications"];
}

// A main session at `cwd` in a home folder of its own.
async function mainSession(
  t: TestContext,
  overrides: Partial<ChildHooksDeps> = {},
  readSavedOptions: () => Promise<SavedOptions> = readNoSavedOptions,
): Promise<MainSession> {
  const { root, cwd } = await createHermeticEnvironment(t, "child-lane-");
  restoreEnvironmentAfter(t, ["PI_SUBAGENT_CHILD"]);
  delete process.env.PI_SUBAGENT_CHILD;
  const childFolder = path.join(root, "elsewhere");
  await mkdir(childFolder);
  const log = path.join(root, "starts.log");
  const hydration = {
    loadState,
    readHooksJson,
    readMcpServerNames: () => Promise.resolve([]),
    readSavedOptions,
  };
  const runtime = createHooksRuntime();
  const shown = makeCtx(cwd);
  const host: HooksHost = {
    pi: makeMockPi([]).pi,
    ctx: sessionContext(cwd, "main-session", shown),
  };
  return {
    cwd,
    childFolder,
    log,
    notices: shown.notifications,
    starts: async () =>
      (await readFile(log, "utf8").catch(() => ""))
        .split("\n")
        .filter((line) => line !== "")
        .map((line) => JSON.parse(line) as Record<string, unknown>),
    readHooks: async () => {
      const hooks = createHooksHydration(runtime, hydration);
      await hooks.registerHooksBridge(makeMockPi([]).pi, { cwd: homedir() });
      await hooks.hydrateProjectScopeForCwd(cwd, true);
    },
    start: async () => {
      const { pi, events } = makeMockPi([]);
      await createHooksHydration(runtime, hydration).registerHooksBridge(pi, { cwd: homedir() });
      for (const handler of events.get("session_start") ?? []) {
        await handler({ type: "session_start", reason: "startup" }, host.ctx);
      }
    },
    hooks: createChildHooks({
      hydration,
      host: () => host,
      expected: () => true,
      held: () => runtime.parsedConfigEntries(),
      readLaunch: () => ({ kind: "missing" }),
      isFork: () => false,
      ...overrides,
    }),
  };
}

const LANE_LINE = "[hooks] a child runs without its own plugin hooks: ";

function closedNotice(reason: string): { message: string; severity: string } {
  return {
    message: `Plugin hooks do not run in a subagent: ${reason}. No hook checks its tool calls.`,
    severity: "info",
  };
}

interface ClosedLane {
  readonly title: string;
  readonly asker: ChildHooksAsker;
  readonly tag?: string;
  readonly launch?: ChildLaunchRead;
  readonly commands?: readonly { readonly name: string }[];
  readonly lines: readonly string[];
}

const CLOSED_LANES: readonly ClosedLane[] = [
  {
    title: "whose agent's name has a launch",
    asker: "child",
    launch: { kind: "launch", launch: { rules: ["Read"], hooks: { claudeAgent: "Explore" } } },
    lines: [],
  },
  {
    title: "whose launch cannot be read",
    asker: "child",
    launch: { kind: "unreadable" },
    lines: [`${LANE_LINE}its launch cannot be read`],
  },
  {
    title: "of an agent hook whose launch is gone",
    asker: "child",
    tag: tagOf("pcm-hook-0f7c"),
    lines: [],
  },
  {
    title: "with no agent name",
    asker: "child",
    tag: "",
    lines: [`${LANE_LINE}the name of its agent cannot be read`],
  },
  {
    title: "with a malformed agent name",
    asker: "child",
    tag: "<active_agent name=runner/>\n\n",
    lines: [`${LANE_LINE}the name of its agent cannot be read`],
  },
  {
    title: "that loads this whole extension",
    asker: "child",
    commands: [{ name: "claude:plugin" }],
    lines: [],
  },
  {
    title: "that loads this whole extension twice",
    asker: "child",
    commands: [{ name: "claude:plugin:1" }, { name: "claude:plugin:2" }],
    lines: [],
  },
  { title: "of a fork with no launch", asker: "fork", lines: [] },
  {
    title: "of a fork whose launch holds no hooks",
    asker: "fork",
    launch: { kind: "launch", launch: { rules: [] } },
    lines: [],
  },
  {
    title: "of a fork whose launch cannot be read",
    asker: "fork",
    launch: { kind: "unreadable" },
    lines: [`${LANE_LINE}its launch cannot be read`],
  },
];

describe("attach", () => {
  test("D-FCH-02: an installed guard blocks a child's call from its first run on, and SubagentStart runs once", async (t) => {
    // arrange
    const { cwd, childFolder, log, starts, readHooks, hooks } = await mainSession(t);
    await install("project", cwd, { guard: guardHooks(log) });
    await readHooks();
    const child = childOf(hooks, childFolder, "child-1");

    // act
    await child.load();
    const callBeforeRun = await child.fire("tool_call", BASH_CALL);
    const startsBeforeRun = await starts();
    await child.run();
    const callInRun = await child.fire("tool_call", BASH_CALL);
    await child.run();

    // assert
    assert.deepStrictEqual(
      { callBeforeRun, startsBeforeRun },
      { callBeforeRun: [], startsBeforeRun: [] },
    );
    assert.deepStrictEqual(callInRun, [BLOCKED]);
    assert.deepStrictEqual(
      (await starts()).map(({ session_id, agent_id, agent_type }) => ({
        session_id,
        agent_id,
        agent_type,
      })),
      [{ session_id: "main-session", agent_id: "child-1", agent_type: "demo:runner" }],
    );
  });

  test("D-FCH-04: a child's report exists from its first run on, and a reader gets a copy of its marks", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t);
    const child = childOf(hooks, cwd, "child-1");
    await child.load();
    const reportBeforeRun = hooks.reports.of("child-1");

    // act
    await child.run();
    const report = hooks.reports.of("child-1");
    Object.assign(report?.marks ?? {}, { ended: true });

    // assert
    assert.strictEqual(reportBeforeRun, undefined);
    assert.deepStrictEqual(hooks.reports.of("child-1"), {
      sessionId: "child-1",
      marks: { started: true, ended: false },
      closed: false,
    });
  });

  test("D-FCH-02: a fork's child runs its hooks as Claude Code's agent and reports under its agent's name", async (t) => {
    // arrange
    let limits: (() => readonly string[]) | undefined;
    const { cwd, log, starts, hooks } = await mainSession(t, {
      guardFor: (read) => {
        limits = read;
        return undefined;
      },
      readLaunch: (agent) =>
        agent === "demo-fork-1"
          ? { kind: "launch", launch: { rules: ["Read"], hooks: { claudeAgent: "Explore" } } }
          : { kind: "missing" },
    });
    await install("user", cwd, { guard: guardHooks(log) });
    const child = childOf(hooks, cwd, "child-1");
    await child.load("fork");

    // act
    const initial = limits?.();
    await child.run(tagOf("demo-fork-1"));

    // assert
    assert.deepStrictEqual(initial, []);
    assert.deepStrictEqual(limits?.(), ["Read"]);
    assert.deepStrictEqual(
      (await starts()).map(({ agent_type }) => agent_type),
      ["Explore"],
    );
    assert.deepStrictEqual(hooks.reports.of("demo-fork-1"), {
      sessionId: "child-1",
      marks: { started: true, ended: false },
      closed: false,
    });
  });

  for (const { title, asker, tag, launch, commands, lines } of CLOSED_LANES) {
    test(`D-FCH-05: a child ${title} runs no hook when the entry of a ${asker} asks`, async (t) => {
      // arrange
      const { cwd, log, starts, notices, hooks } = await mainSession(t, {
        readLaunch: () => launch ?? { kind: "missing" },
      });
      await install("user", cwd, { guard: guardHooks(log) });
      const child = childOf(hooks, cwd, "child-1", { commands: commands ?? [] });
      await child.load(asker);
      const logged = captureDebugLog(t);

      // act
      await child.run(tag);
      const answers = await child.fire("tool_call", BASH_CALL);

      // assert
      assert.deepStrictEqual({ answers, starts: await starts() }, { answers: [], starts: [] });
      assert.deepStrictEqual(
        [hooks.reports.of("child-1"), hooks.reports.of("demo:runner")],
        [undefined, undefined],
      );
      assert.deepStrictEqual(logged, lines);
      assert.deepStrictEqual(
        notices,
        lines.map((line) => closedNotice(line.slice(LANE_LINE.length))),
      );
    });
  }

  for (const asker of ["child", "fork"] as const) {
    for (const { title, unread, breakRead } of [
      {
        title: "the state of the user scope",
        unread: "guard",
        breakRead: ({ cwd }: MainSession) => writeFile(stateFile("user", cwd), "{"),
      },
      {
        title: "the state of the project scope",
        unread: "guard",
        breakRead: ({ cwd }: MainSession) => writeFile(stateFile("project", cwd), "{"),
      },
      {
        title: "one hooks file",
        unread: "other",
        breakRead: ({ cwd }: MainSession) => writeFile(hooksFile("project", cwd, "other"), "{"),
      },
    ]) {
      test(`D-FCH-04: a child that cannot read ${title} runs no hook when the entry of a ${asker} asks`, async (t) => {
        // arrange
        const main = await mainSession(t, {
          readLaunch: () =>
            asker === "fork"
              ? { kind: "launch", launch: { rules: ["Read"], hooks: { claudeAgent: "Explore" } } }
              : { kind: "missing" },
        });
        const { cwd, log, starts, readHooks, hooks } = main;
        await install("user", cwd, { guard: guardHooks(log) });
        await install("project", cwd, { guard: guardHooks(log), other: guardHooks(log) });
        await readHooks();
        await breakRead(main);
        const child = childOf(hooks, cwd, "child-1");
        const logged = captureDebugLog(t);

        // act
        await child.load(asker);
        await child.run();
        const answers = await child.fire("tool_call", BASH_CALL);

        // assert
        assert.deepStrictEqual({ answers, starts: await starts() }, { answers: [], starts: [] });
        assert.deepStrictEqual(
          [hooks.reports.of("child-1"), hooks.reports.of("demo:runner")],
          [undefined, undefined],
        );
        assert.strictEqual(logged.filter((line) => line.startsWith(LANE_LINE)).length, 1);
        assert.deepStrictEqual(main.notices, [
          closedNotice(`it could not read the hooks of ${unread}@catalog`),
        ]);
      });
    }
  }

  for (const { title, userPlugins, projectPlugins, change } of [
    {
      title: "removed from the user scope",
      userPlugins: ["guard", "other"],
      projectPlugins: [],
      change: (cwd: string, log: string) => install("user", cwd, { guard: guardHooks(log) }),
    },
    {
      title: "removed from the project scope",
      userPlugins: ["guard"],
      projectPlugins: ["other"],
      change: (cwd: string) => install("project", cwd, {}),
    },
    {
      title: "disabled in the project scope",
      userPlugins: ["guard"],
      projectPlugins: ["other"],
      change: (cwd: string) => {
        const record = pluginRecord(path.join(cwd, "plugins", "other"), false);
        const disabled = { ...record, resources: { ...record.resources, hooks: ["other"] } };
        return seedState(
          locationsFor("project", cwd).extensionRoot,
          stateFor("project", cwd, { other: disabled }),
        );
      },
    },
  ]) {
    test(`D-FCH-04: a plugin that another Pi ${title} leaves a child the hooks of the others`, async (t) => {
      // arrange
      const { cwd, log, notices, readHooks, hooks } = await mainSession(t);
      const guarded = (plugins: readonly string[]) =>
        Object.fromEntries(plugins.map((plugin) => [plugin, guardHooks(log)]));
      await install("user", cwd, guarded(userPlugins));
      await install("project", cwd, guarded(projectPlugins));
      await readHooks();
      await change(cwd, log);
      const child = childOf(hooks, cwd, "child-1");
      await child.load();

      // act
      await child.run();
      const answers = await child.fire("tool_call", BASH_CALL);

      // assert
      assert.deepStrictEqual(answers, [BLOCKED]);
      assert.deepStrictEqual(notices, []);
    });
  }

  test("D-FCH-02: a child runs a held plugin's hook with the main session's option value, and a plugin that only the child read with the saved one", async (t) => {
    // arrange
    let saved = "slow";
    const { cwd, log, starts, readHooks, hooks } = await mainSession(t, {}, () =>
      Promise.resolve({ of: () => ({ kind: "values", values: new Map([["mode", saved]]) }) }),
    );
    await install("user", cwd, { demo: optionHook("held", log) });
    await readHooks();
    saved = "quick";
    await install("user", cwd, {
      demo: optionHook("held", log),
      notes: optionHook("notes", log),
    });
    const child = childOf(hooks, cwd, "child-1");
    await child.load();

    // act
    await child.run();
    await child.fire("tool_call", BASH_CALL);

    // assert
    const runs = (await starts()).map((run) => `${String(run.hook)} ${String(run.mode)}`);
    assert.deepStrictEqual(runs.sort(), ["held slow", "notes quick"]);
  });

  test("D-FCH-02: a child runs the guard of the version that another Pi installed, when the main session's version is gone", async (t) => {
    // arrange
    const command = '"${CLAUDE_PLUGIN_ROOT}/guard.sh"';
    const guard: HooksJson = {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command }] }],
    };
    const { cwd, notices, readHooks, hooks } = await mainSession(t);
    const installVersion = async (version: string): Promise<void> => {
      const folder = path.join(cwd, "clones", version);
      await mkdir(path.join(folder, "guard"), { recursive: true });
      await writeFile(
        path.join(folder, "guard", "guard.sh"),
        `#!/bin/sh\necho '${version}' >&2\nexit 2\n`,
        { mode: 0o755 },
      );
      await install("user", cwd, { guard }, folder);
    };

    await installVersion("first");
    await readHooks();
    await installVersion("second");
    await rm(path.join(cwd, "clones", "first"), { recursive: true });
    const child = childOf(hooks, cwd, "child-1");
    await child.load();

    // act
    await child.run();
    const answers = await child.fire("tool_call", BASH_CALL);

    // assert
    assert.deepStrictEqual(answers, [
      { block: true, reason: `PreToolUse:Bash hook error: [${command}]: second` },
    ]);
    assert.deepStrictEqual(notices, []);
  });

  test("D-FCH-02: a child runs the changed hook of a plugin that another Pi updated in the same folder", async (t) => {
    // arrange
    const { cwd, log, starts, readHooks, hooks } = await mainSession(t);
    await install("user", cwd, { demo: optionHook("held", log) });
    await readHooks();
    await install("user", cwd, { demo: optionHook("changed", log) });
    const child = childOf(hooks, cwd, "child-1");
    await child.load();

    // act
    await child.run();
    await child.fire("tool_call", BASH_CALL);

    // assert
    assert.deepStrictEqual(await starts(), [{ hook: "changed", mode: "" }]);
  });

  for (const { title, failedRead, isLoop, reasons } of [
    { title: "runs it", failedRead: 0, isLoop: false, reasons: [] },
    {
      title: "that cannot read the store again runs no hook, and the user hears why",
      failedRead: 2,
      isLoop: false,
      reasons: ["it could not read the hooks of guard@catalog"],
    },
    {
      title: "that cannot tell whose store it is runs no hook, and the user hears why",
      failedRead: 0,
      isLoop: true,
      reasons: ["it could not read the hooks of guard@catalog"],
    },
  ]) {
    test(`D-SI-01 / D-FCH-04: with a project's guard in the store of both scopes, a child ${title}`, async (t) => {
      // arrange
      let readsOfUserStore = 0;
      const { cwd, log, notices, start, hooks } = await mainSession(t, {
        hydration: {
          loadState: (extensionRoot) => {
            const isUserStore = extensionRoot === locationsFor("user", homedir()).extensionRoot;
            readsOfUserStore += isUserStore ? 1 : 0;
            return isUserStore && readsOfUserStore === failedRead
              ? Promise.reject(new Error("the read failed"))
              : loadState(extensionRoot);
          },
          readHooksJson,
          readMcpServerNames: () => Promise.resolve([]),
          readSavedOptions: readNoSavedOptions,
        },
      });
      const projectFolder = path.join(cwd, ".pi");
      process.env.PI_CODING_AGENT_DIR = path.join(cwd, "agent");
      await mkdir(process.env.PI_CODING_AGENT_DIR);
      await symlink(process.env.PI_CODING_AGENT_DIR, projectFolder);
      await install("project", cwd, { guard: guardHooks(log) });
      await start();
      if (isLoop) {
        await rm(projectFolder);
        await symlink(projectFolder, projectFolder);
      }

      const child = childOf(hooks, cwd, "child-1");
      await child.load();

      // act
      await child.run();
      const answers = await child.fire("tool_call", BASH_CALL);

      // assert
      assert.deepStrictEqual(answers, reasons.length === 0 ? [BLOCKED] : []);
      assert.deepStrictEqual(notices, reasons.map(closedNotice));
    });
  }

  test("D-FCH-04: the main session says once why its children run no hook", async (t) => {
    // arrange
    const { cwd, hooks, notices } = await mainSession(t, {
      readLaunch: () => ({ kind: "unreadable" }),
    });
    const first = childOf(hooks, cwd, "child-1");
    const second = childOf(hooks, cwd, "child-2");
    await first.load();
    await second.load();

    // act
    await first.run();
    await second.run();

    // assert
    assert.deepStrictEqual(notices, [closedNotice("its launch cannot be read")]);
  });

  test("D-FCH-04: a reason that did not show is shown for the next child", async (t) => {
    // arrange
    const main: { host?: HooksHost } = {};
    const { cwd, hooks } = await mainSession(t, {
      host: () => main.host,
      readLaunch: () => ({ kind: "unreadable" }),
    });
    const shown = makeCtx(cwd);
    let broken = true;
    const ctx = sessionContext(cwd, "main-session", shown);
    const notify = ctx.ui.notify.bind(ctx.ui);
    t.mock.method(ctx.ui, "notify", (message: string, severity?: "info" | "warning" | "error") => {
      if (broken) {
        broken = false;
        throw new Error("no terminal");
      }

      notify(message, severity);
    });
    main.host = { pi: makeMockPi([]).pi, ctx };
    const first = childOf(hooks, cwd, "child-1");
    const second = childOf(hooks, cwd, "child-2");
    await first.load();
    await second.load();

    // act
    await first.run();
    await second.run();

    // assert
    assert.deepStrictEqual(shown.notifications, [closedNotice("its launch cannot be read")]);
  });

  for (const { title, breakHost, lines } of [
    {
      title: "whose main session cannot show a notice",
      breakHost: (host: HooksHost): HooksHost | undefined => ({
        pi: host.pi,
        ctx: {
          mode: "tui",
          ui: {
            notify: () => {
              throw new Error("no terminal");
            },
          },
        } as unknown as ExtensionContext,
      }),
      lines: ["[hooks] a child's hooks: notice failed: no terminal"],
    },
    {
      title: "whose main session closed",
      breakHost: (): HooksHost | undefined => undefined,
      lines: [],
    },
  ]) {
    test(`NFR-2: a child ${title} still starts its run when it runs no hook`, async (t) => {
      // arrange
      let host: HooksHost | undefined;
      const { cwd, hooks } = await mainSession(t, {
        host: () => host,
        readLaunch: () => ({ kind: "unreadable" }),
      });
      host = { pi: makeMockPi([]).pi, ctx: sessionContext(cwd, "main-session") };
      const child = childOf(hooks, cwd, "child-1");
      await child.load();
      host = breakHost(host);
      const logged = captureDebugLog(t);

      // act
      const answers = await child.run();

      // assert
      assert.deepStrictEqual(answers, []);
      assert.deepStrictEqual(logged, [`${LANE_LINE}its launch cannot be read`, ...lines]);
    });
  }

  test("D-FCH-03: the entry of ordinary children stands aside in a fork whose launch is gone", async (t) => {
    // arrange
    const forks = new WeakSet();
    const { cwd, log, starts, hooks } = await mainSession(t, {
      isFork: (session) => forks.has(session),
    });
    await install("user", cwd, { guard: guardHooks(log) });
    const fork = childOf(hooks, cwd, "fork-child");
    const ordinary = childOf(hooks, cwd, "ordinary-child");
    forks.add(fork.session);
    await fork.load("child");
    await ordinary.load("child");

    // act
    await fork.run(tagOf("general-purpose-fork-1a2b3c4d"));
    await ordinary.run();
    const answers = {
      fork: await fork.fire("tool_call", BASH_CALL),
      ordinary: await ordinary.fire("tool_call", BASH_CALL),
    };

    // assert
    assert.deepStrictEqual(answers, { fork: [], ordinary: [BLOCKED] });
    assert.deepStrictEqual(
      (await starts()).map(({ agent_id }) => agent_id),
      ["ordinary-child"],
    );
    assert.strictEqual(hooks.reports.of("fork-child"), undefined);
  });

  test("D-FCH-04: a plugin that neither session could read leaves a child the hooks of the others", async (t) => {
    // arrange
    const { cwd, log, readHooks, hooks } = await mainSession(t);
    await install("user", cwd, { broken: guardHooks(log), guard: guardHooks(log) });
    await writeFile(hooksFile("user", cwd, "broken"), "{");
    await readHooks();
    const child = childOf(hooks, cwd, "child-1");
    await child.load();

    // act
    await child.run();
    const answers = await child.fire("tool_call", BASH_CALL);

    // assert
    assert.deepStrictEqual(answers, [BLOCKED]);
  });

  test("D-FCH-02: a child whose hooks do not register runs none and leaves no report", async (t) => {
    // arrange
    const { cwd, log, starts, notices, hooks } = await mainSession(t);
    await install("user", cwd, { guard: guardHooks(log) });
    const child = childOf(hooks, cwd, "child-1");
    const register = child.pi.on.bind(child.pi) as (event: string, handler: unknown) => void;
    t.mock.method(child.pi, "on", (event: string, handler: unknown) => {
      if (event === "tool_result") {
        throw new Error("no more handlers");
      }

      register(event, handler);
    });

    // act
    await assert.rejects(hooks.attach(child.pi, "child"), { message: "no more handlers" });
    await child.run();
    const answers = await child.fire("tool_call", BASH_CALL);

    // assert
    assert.deepStrictEqual({ answers, starts: await starts() }, { answers: [], starts: [] });
    assert.strictEqual(hooks.reports.of("child-1"), undefined);
    assert.deepStrictEqual(notices, [closedNotice("its hooks did not register")]);
  });

  test("D-FCH-02: a child gets nothing without a main session", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t, { host: () => undefined });
    const child = childOf(hooks, cwd, "child-1");

    // act
    await hooks.attach(child.pi, "child");

    // assert
    assert.deepStrictEqual(child.registered(), []);
  });

  test("D-FCH-02: a child whose reads fail still starts its session", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t, {
      hydration: {
        loadState: () => Promise.reject(new Error("no state")),
        readHooksJson: () => Promise.reject(new Error("no hooks")),
        readMcpServerNames: () => Promise.reject(new Error("no servers")),
        readSavedOptions: readNoSavedOptions,
      },
    });
    const child = childOf(hooks, cwd, "child-1");

    // act
    const loading = child.load();

    // assert
    await assert.doesNotReject(loading);
  });

  test("D-FCH-02: after the main session closed, a child still runs its command hooks and skips its MCP tool hooks", async (t) => {
    // arrange
    const main = makeMockPi([], [adapterCommand()]).pi;
    const calls: unknown[] = [];
    main.events.on("pi-mcp-adapter:runtime-tool-call:v1", (call) => calls.push(call));
    let host: HooksHost | undefined;
    const { cwd, log, hooks } = await mainSession(t, { host: () => host });
    host = { pi: main, ctx: sessionContext(cwd, "main-session") };
    await install("user", cwd, {
      guard: {
        ...guardHooks(log),
        PreToolUse: [
          ...(guardHooks(log).PreToolUse ?? []),
          { matcher: "Read", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
        ],
      },
    });
    const child = childOf(hooks, cwd, "child-1");
    await child.load();
    await child.run();
    host = undefined;

    // act
    const bashAnswers = await child.fire("tool_call", BASH_CALL);
    const readAnswers = await child.fire("tool_call", READ_CALL);

    // assert
    assert.deepStrictEqual(
      { bashAnswers, readAnswers },
      { bashAnswers: [BLOCKED], readAnswers: [] },
    );
    assert.deepStrictEqual(calls, []);
  });
});

describe("reports", () => {
  test("D-FCH-04: a report is expected from each child of the main session and of its children until the lane decides", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t);
    const open = childOf(hooks, cwd, "open-child");
    const closed = childOf(hooks, cwd, "closed-child", { commands: [{ name: "claude:plugin" }] });
    await open.load();
    await closed.load();
    const { expected } = hooks.reports;
    const before = [
      expected("open-child", "main-session"),
      expected("closed-child", "main-session"),
      expected("grandchild", "open-child"),
    ];

    // act
    await open.run();
    await closed.run();

    // assert
    assert.deepStrictEqual(before, [true, true, false]);
    assert.deepStrictEqual(
      [
        expected("open-child", "main-session"),
        expected("closed-child", "main-session"),
        expected("grandchild", "open-child"),
        expected("grandchild", "closed-child"),
        expected("grandchild", "another-session"),
      ],
      [false, false, true, true, false],
    );
  });

  test("D-FCH-04: no report is expected while pi-subagents does not load the entry", async (t) => {
    // arrange
    const { hooks } = await mainSession(t, { expected: () => false });

    // act
    const answer = hooks.reports.expected("child-1", "main-session");

    // assert
    assert.strictEqual(answer, false);
  });

  test("D-FCH-04: no report is expected from a child of a main session that closed", async (t) => {
    // arrange
    const { hooks } = await mainSession(t, { host: () => undefined });

    // act
    const answer = hooks.reports.expected("child-1", "main-session");

    // assert
    assert.strictEqual(answer, false);
  });

  test("D-FCH-04: a report outlives its child, and only a new load of the session replaces it", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t);
    const first = childOf(hooks, cwd, "child-1");
    await first.load();
    await first.run();
    await first.shutdown();
    const afterShutdown = hooks.reports.of("child-1");
    const second = childOf(hooks, cwd, "child-1");

    // act
    await second.load();
    const afterNewLoad = hooks.reports.of("child-1");
    const expectedAgain = hooks.reports.expected("child-1", "main-session");
    await second.run();
    await first.shutdown();

    // assert
    assert.deepStrictEqual(afterShutdown, {
      sessionId: "child-1",
      marks: { started: true, ended: false },
      closed: true,
    });
    assert.deepStrictEqual(
      { afterNewLoad, expectedAgain },
      { afterNewLoad: undefined, expectedAgain: true },
    );
    assert.deepStrictEqual(hooks.reports.of("child-1"), { ...afterShutdown, closed: false });
  });

  test("D-FCH-02: the end of a stopped child's session ends its slow start hook and waits until its run started", async (t) => {
    // arrange
    const { cwd, log, hooks } = await mainSession(t);
    await install("user", cwd, {
      slow: {
        SubagentStart: [{ hooks: [{ type: "command", command: `echo up > '${log}'; sleep 30` }] }],
      },
    });
    const child = childOf(hooks, cwd, "child-1");
    await child.load();
    const order: string[] = [];
    const run = child.fire("before_agent_start", runStart(tagOf("demo:runner"))).then(() => {
      order.push("hooks ended");
    });
    while ((await readFile(log, "utf8").catch(() => "")) === "") {
      await delay(20);
    }

    // act
    const end = child.shutdown().then(() => {
      order.push("session ended");
    });
    await run;
    await setImmediate();
    order.push("run starts");
    await child.fire("agent_start", { type: "agent_start" });
    await end;

    // assert
    assert.deepStrictEqual(order, ["hooks ended", "run starts", "session ended"]);
    assert.strictEqual(hooks.reports.of("child-1")?.closed, true);
  });

  test("D-FCH-02: the end of a child's session waits one second at most for a run that never starts", async (t) => {
    // arrange
    const { cwd, log, hooks } = await mainSession(t);
    await install("user", cwd, { guard: guardHooks(log) });
    const child = childOf(hooks, cwd, "child-1");
    await child.load();
    await child.fire("before_agent_start", runStart(tagOf("demo:runner")));
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let ended = false;
    const end = child.shutdown().then(() => {
      ended = true;
    });
    await setImmediate();

    // act
    t.mock.timers.tick(999);
    await setImmediate();
    const beforeLimit = ended;
    t.mock.timers.tick(1);
    await end;

    // assert
    assert.strictEqual(beforeLimit, false);
    assert.strictEqual(ended, true);
  });

  test("D-FCH-04: a new load of a session keeps the reports of the other children", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t);
    const other = childOf(hooks, cwd, "child-1");
    await other.load();
    await other.run();

    // act
    await childOf(hooks, cwd, "child-2").load();

    // assert
    assert.strictEqual(hooks.reports.of("child-1")?.sessionId, "child-1");
  });

  test("D-FCH-04: a child that never ran closes no report", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t);
    const child = childOf(hooks, cwd, "child-1");
    await child.load();

    // act
    await child.shutdown();

    // assert
    assert.strictEqual(hooks.reports.of("child-1"), undefined);
  });

  test("D-FCH-04: the 256 newest closed reports stay beside every open one", async (t) => {
    // arrange
    const { cwd, hooks } = await mainSession(t);
    const open = childOf(hooks, cwd, "open-child");
    await open.load();
    await open.run();

    // act
    for (let index = 0; index <= 256; index += 1) {
      const child = childOf(hooks, cwd, `child-${index}`);
      await child.load();
      await child.run();
      await child.shutdown();
    }

    // assert
    assert.deepStrictEqual(
      ["open-child", "child-0", "child-1", "child-256"].map(
        (key) => hooks.reports.of(key) !== undefined,
      ),
      [true, false, true, true],
    );
    assert.deepStrictEqual(
      ["child-0", "child-1", "child-256"].map((launcher) =>
        hooks.reports.expected("grandchild", launcher),
      ),
      [false, true, true],
    );
  });
});
