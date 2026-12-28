import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";
import { mock, verify } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import {
  createSkillHookSession,
  NO_SKILL_HOOK_STARTER,
  recordedPlugins,
  skillHooksStartOf,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import type { HooksRouting } from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import type { HooksRuntime } from "../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  SkillHookDependencies,
  SkillHookSession,
  SkillHooksStart,
  SkillHookStarter,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts";

type SkillHookState = Awaited<ReturnType<SkillHookDependencies["loadState"]>>;
type SkillHookPlugin = SkillHookState["marketplaces"][string]["plugins"][string];
type StarterContext = Parameters<SkillHookStarter["start"]>[1];

const AGENT_DIR = "/agent";
const CWD = "/work";
const USER_GUARD = "/agent/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md";
const PROJECT_GUARD = "/work/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md";
const GUARD_HOOKS = {
  PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "guard-pre" }] }],
};

function createSkillHookStarter(
  routing: Parameters<typeof createSkillHookSession>[1],
  dependencies: Omit<SkillHookDependencies, "readFile">,
): SkillHookStarter {
  return createSkillHookSession(
    { appendEntry: () => undefined },
    routing,
    createHooksRuntime().skillHookChanges,
    { ...dependencies, readFile: () => Promise.resolve("") },
  ).starter;
}

function guardPlugin(overrides: Partial<SkillHookPlugin> = {}): SkillHookPlugin {
  return {
    resolvedSource: "/plugins/demo",
    enabled: true,
    userConfig: null,
    resources: { skills: ["demo-guard"] },
    ...overrides,
  };
}

/** Where the marketplace `name` comes from. */
function originOf(name: string) {
  return {
    name,
    source: `/marketplaces/${name}`,
    marketplaceRoot: `/marketplaces/${name}`,
    manifestPath: `/marketplaces/${name}/.claude-plugin/marketplace.json`,
  };
}

function stateWith(scope: "user" | "project", plugin: SkillHookPlugin): SkillHookState {
  return {
    marketplaces: { fixtures: { ...originOf("fixtures"), scope, plugins: { demo: plugin } } },
  };
}

/**
 * A starter over the real hooks routing of `runtime`, whose state read gives
 * the state `states` holds for an extension root and fails for any other root.
 */
function starterOver(
  runtime: HooksRuntime,
  states: Readonly<Record<string, SkillHookState | undefined>>,
): SkillHookStarter {
  return createSkillHookStarter(createHooksRouting(runtime, { readHooksJson }), {
    getAgentDir: () => AGENT_DIR,
    loadState: (extensionRoot) => {
      const state = states[extensionRoot];
      return state === undefined
        ? Promise.reject(new Error(`unexpected state read under ${extensionRoot}`))
        : Promise.resolve(state);
    },
  });
}

/**
 * A starter over the real hooks routing of `runtime` whose state reads wait:
 * `reads` holds the resolver of each read in the order the reads began.
 */
function heldStarter(runtime: HooksRuntime): {
  readonly routing: HooksRouting;
  readonly starter: SkillHookStarter;
  readonly reads: ((state: SkillHookState) => void)[];
} {
  const routing = createHooksRouting(runtime, { readHooksJson });
  const reads: ((state: SkillHookState) => void)[] = [];
  const starter = createSkillHookStarter(routing, {
    getAgentDir: () => AGENT_DIR,
    loadState: () =>
      new Promise((resolve) => {
        reads.push(resolve);
      }),
  });
  return { routing, starter, reads };
}

function guardStart(file: string = USER_GUARD): SkillHooksStart {
  return { skill: "demo-guard", file, hooks: GUARD_HOOKS, declared: true };
}

function context(projectTrusted: boolean): StarterContext {
  return { cwd: CWD, isProjectTrusted: () => projectTrusted };
}

function routedHooks(runtime: HooksRuntime) {
  return Array.from(runtime.routingTableEntries()).flatMap(([event, entries]) =>
    entries.map((entry) => ({
      event,
      scope: entry.scope,
      marketplace: entry.marketplace,
      pluginId: entry.pluginId,
      resolvedSource: entry.resolvedSource,
      command: entry.handlerDecl.command,
      options: entry.options,
      origin: entry.origin,
    })),
  );
}

const NO_OPTIONS = {
  declared: false,
  values: new Map(),
  mcpValues: new Map(),
  unsetRequired: [],
  sensitive: new Set(),
};

describe("createSkillHookSession", () => {
  const STARTED = {
    kind: "started",
    scope: "user",
    marketplace: "fixtures",
    plugin: "demo",
    skill: "demo-guard",
    digest: "d6d6283b94509c22602520f054c6031d35ee4892e49cc5ed13369b0844201b0b",
  } as const;

  test("a registered skill appends its identity and digest only", async () => {
    // arrange
    const { session, entries } = replayFixture();

    // act
    await session.starter.start(guardStart(), context(false));

    // assert
    assert.deepStrictEqual(entries, [{ type: "claude-skill-hooks", data: STARTED }]);
  });

  const RELOAD = { type: "session_start", reason: "reload" } as const;

  function replayContext(data: unknown, trusted = false) {
    const sessionManager = SessionManager.inMemory(CWD);
    for (const entry of Array.isArray(data) ? data : [data]) {
      sessionManager.appendCustomEntry("claude-skill-hooks", entry);
    }

    return { ...context(trusted), sessionManager };
  }

  function replayFixture(
    scope: "user" | "project" = "user",
    hooks: unknown = GUARD_HOOKS,
    overrides: Partial<SkillHookDependencies> = {},
  ) {
    const runtime = createHooksRuntime();
    const entries: { type: string; data: unknown }[] = [];
    const files: string[] = [];
    const session = createSkillHookSession(
      {
        appendEntry: (type, data) => {
          entries.push({ type, data });
        },
      },
      createHooksRouting(runtime, { readHooksJson }),
      runtime.skillHookChanges,
      {
        getAgentDir: () => AGENT_DIR,
        loadState: () => Promise.resolve(stateWith(scope, guardPlugin())),
        ...overrides,
        readFile: (file) => {
          files.push(file);
          if (overrides.readFile !== undefined) {
            return overrides.readFile(file);
          }

          const record = JSON.stringify(guardRecord({ hooks }));
          return Promise.resolve(`---\npi-claude-marketplace: ${record}\n---\nBody`);
        },
      },
    );
    return { runtime, entries, files, session };
  }

  const DROP = { kind: "removed", scope: "user", marketplace: "fixtures", plugin: "demo" } as const;
  const SPENT = {
    ...DROP,
    kind: "spent",
    skill: "demo-guard",
    event: "PreToolUse",
    group: 0,
    handler: 0,
  } as const;

  test("a spent slot stays out of routing after reload", async () => {
    // arrange
    const first = replayFixture();
    await first.session.starter.start(guardStart(), context(false));
    const next = replayFixture();

    // act
    first.runtime.skillHookChanges.emit(SPENT);
    await next.session.sessionStart(
      RELOAD,
      replayContext(first.entries.map((entry) => entry.data)),
    );

    // assert
    assert.deepStrictEqual(
      first.entries.map((entry) => entry.data),
      [STARTED, SPENT],
    );
    assert.deepStrictEqual(next.files, [USER_GUARD]);
    assert.deepStrictEqual(routedHooks(next.runtime), []);
    assert.deepStrictEqual(next.entries, []);
  });

  test("a changed hook ignores the old spend and a fresh start arms it over the next reload", async () => {
    // arrange
    const hooks = {
      PreToolUse: [{ hooks: [{ type: "command", command: "new-guard", once: true }] }],
    };
    const changed = replayFixture("user", hooks);
    const next = replayFixture("user", hooks);
    const branch = [STARTED, SPENT];

    // act
    await changed.session.sessionStart(RELOAD, replayContext(branch));
    const refused = routedHooks(changed.runtime);
    await changed.session.starter.start({ ...guardStart(), hooks }, context(false));
    await next.session.sessionStart(
      RELOAD,
      replayContext([...branch, ...changed.entries.map((entry) => entry.data)]),
    );

    // assert
    assert.deepStrictEqual(refused, []);
    assert.deepStrictEqual(
      routedHooks(changed.runtime).map((hook) => hook.command),
      ["new-guard"],
    );
    assert.deepStrictEqual(
      routedHooks(next.runtime).map((hook) => hook.command),
      ["new-guard"],
    );
  });

  for (const { reason, loadState } of [
    {
      reason: "the plugin is disabled",
      loadState: () => Promise.resolve(stateWith("user", guardPlugin({ enabled: false }))),
    },
    {
      reason: "the state cannot be read",
      loadState: () => Promise.reject(new Error("state unavailable")),
    },
  ]) {
    test(`a restart refused because ${reason} ends only that skill across reloads`, async () => {
      // arrange
      const previous = [
        STARTED,
        { ...STARTED, skill: "demo-other" },
        { ...STARTED, scope: "project" },
      ];
      const first = replayFixture("user", GUARD_HOOKS, { loadState });
      await first.session.sessionStart(RELOAD, replayContext(previous));
      const next = replayFixture();

      // act
      await first.session.starter.start(guardStart(), context(false));
      const changes = first.entries.map((entry) => entry.data);
      await next.session.sessionStart(RELOAD, replayContext([...previous, ...changes]));

      // assert
      assert.deepStrictEqual(changes, [{ ...DROP, skill: "demo-guard" }]);
      assert.deepStrictEqual(next.files, [
        "/agent/pi-claude-marketplace/resources/skills/demo-other/SKILL.md",
      ]);
      assert.deepStrictEqual(routedHooks(next.runtime), []);
    });
  }

  for (const { title, previous, expected } of [
    { title: "writes no start", previous: [], expected: [] },
    {
      title: "retires a saved start even if replay refused it",
      previous: [STARTED],
      expected: [{ ...DROP, skill: STARTED.skill }],
    },
  ]) {
    test(`a skill with malformed hooks ${title}`, async (t) => {
      // arrange
      const first = replayFixture("user", "PreToolUse");
      await first.session.sessionStart(RELOAD, replayContext(previous));
      const lines = captureDebugLog(t);
      const next = replayFixture();

      // act
      await first.session.starter.start({ ...guardStart(), hooks: "PreToolUse" }, context(false));
      const changes = first.entries.map((entry) => entry.data);
      await next.session.sessionStart(RELOAD, replayContext([...previous, ...changes]));

      // assert
      assert.deepStrictEqual(changes, expected);
      assert.deepStrictEqual(next.files, []);
      assert.deepStrictEqual(routedHooks(next.runtime), []);
      assert.deepStrictEqual(lines, ["[hooks] : must be object"]);
    });
  }

  test("a restart without hooks ends only that skill once", async () => {
    // arrange
    const first = replayFixture();
    await first.session.starter.start(guardStart(), context(false));
    const next = replayFixture();

    // act
    await first.session.starter.start({ ...guardStart(), hooks: {} }, context(false));
    first.runtime.skillHookChanges.emit(DROP);
    await next.session.sessionStart(
      RELOAD,
      replayContext(first.entries.map((entry) => entry.data)),
    );

    // assert
    assert.deepStrictEqual(
      first.entries.map((entry) => entry.data),
      [STARTED, { ...DROP, skill: "demo-guard" }],
    );
    assert.deepStrictEqual(next.files, []);
    assert.deepStrictEqual(routedHooks(next.runtime), []);
  });

  test("a disable after a start without hooks records nothing and enabling restores nothing", async () => {
    // arrange
    const first = replayFixture();
    const enabled = replayFixture();

    // act
    await first.session.starter.start({ ...guardStart(), hooks: {} }, context(false));
    first.runtime.skillHookChanges.emit(DROP);
    await enabled.session.sessionStart(
      RELOAD,
      replayContext(first.entries.map((entry) => entry.data)),
    );

    // assert
    assert.deepStrictEqual(first.entries, []);
    assert.deepStrictEqual(routedHooks(enabled.runtime), []);
  });

  test("an update ends a registered start once", async () => {
    // arrange
    const first = replayFixture();
    const next = replayFixture();
    await first.session.starter.start(guardStart(), context(false));

    // act
    first.runtime.skillHookChanges.emit({ ...DROP, plugin: "other" });
    first.runtime.skillHookChanges.emit(DROP);
    first.runtime.skillHookChanges.emit(DROP);
    await next.session.sessionStart(
      RELOAD,
      replayContext(first.entries.map((entry) => entry.data)),
    );

    // assert
    assert.deepStrictEqual(
      first.entries.map((entry) => entry.data),
      [STARTED, DROP],
    );
    assert.deepStrictEqual(next.files, []);
    assert.deepStrictEqual(routedHooks(next.runtime), []);
  });

  test("a disable ends even a start refused on reload before the original hooks return", async () => {
    // arrange
    const changed = replayFixture("user", {});
    const enabled = replayFixture();
    await changed.session.sessionStart(RELOAD, replayContext(STARTED));

    // act
    changed.runtime.skillHookChanges.emit(DROP);
    await enabled.session.sessionStart(
      RELOAD,
      replayContext([STARTED, ...changed.entries.map((entry) => entry.data)]),
    );

    // assert
    assert.deepStrictEqual(
      changed.entries.map((entry) => entry.data),
      [DROP],
    );
    assert.deepStrictEqual(enabled.files, []);
    assert.deepStrictEqual(routedHooks(enabled.runtime), []);
  });

  const thrownValues: readonly { readonly thrown: unknown; readonly failure: string }[] = [
    { thrown: new Error("guard-pre"), failure: "Error" },
    { thrown: "guard-pre", failure: "string" },
  ];
  for (const { thrown, failure } of thrownValues) {
    test(`a change append that throws a value of type ${failure} logs one line without its text`, (t) => {
      // arrange
      const lines = captureDebugLog(t);
      const runtime = createHooksRuntime();
      createSkillHookSession(
        {
          appendEntry: () => {
            throw thrown;
          },
        },
        createHooksRouting(runtime, { readHooksJson }),
        runtime.skillHookChanges,
      );

      // act
      runtime.skillHookChanges.emit(SPENT);

      // assert
      assert.deepStrictEqual(lines, [
        `[skill-hooks] could not record spent entry of skill demo-guard (${failure})`,
      ]);
    });
  }

  test("D-RG10-02: a start whose append fails stays routed, and a later removal still records it", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const appended: unknown[] = [];
    let failing = true;
    const session = createSkillHookSession(
      {
        appendEntry: (_type, data) => {
          if (failing) {
            throw new Error("guard-pre");
          }

          appended.push(data);
        },
      },
      createHooksRouting(runtime, { readHooksJson }),
      runtime.skillHookChanges,
      {
        getAgentDir: () => AGENT_DIR,
        loadState: () => Promise.resolve(stateWith("user", guardPlugin())),
        readFile: () => Promise.resolve(""),
      },
    );

    // act
    await session.starter.start(guardStart(), context(false));
    const routed = routedHooks(runtime).length;
    failing = false;
    runtime.skillHookChanges.emit(DROP);

    // assert
    assert.strictEqual(routed, 1);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] could not record started entry of skill demo-guard (Error)",
    ]);
    assert.deepStrictEqual(appended, [DROP]);
  });

  test("reload reads the staged file and routes the matching start without appending", async () => {
    // arrange
    const { runtime, entries, files, session } = replayFixture();

    // act
    await session.sessionStart(RELOAD, replayContext(STARTED));

    // assert
    assert.deepStrictEqual(files, [USER_GUARD]);
    assert.deepStrictEqual(
      routedHooks(runtime).map((hook) => hook.command),
      ["guard-pre"],
    );
    assert.deepStrictEqual(entries, []);
  });

  test("reload finds a trusted project skill under the project root", async () => {
    // arrange
    const { runtime, files, session } = replayFixture("project");
    runtime.recordProjectTrust(CWD, true);

    // act
    await session.sessionStart(RELOAD, replayContext({ ...STARTED, scope: "project" }, true));

    // assert
    assert.deepStrictEqual(files, [PROJECT_GUARD]);
    assert.deepStrictEqual(
      routedHooks(runtime).map((hook) => hook.scope),
      ["project"],
    );
  });

  const BOUNDARY = { kind: "boundary" };

  function branchBefore(prior: readonly unknown[], change: unknown) {
    const ctx = replayContext(prior);
    const point = ctx.sessionManager.appendMessage({
      role: "user",
      content: "first",
      timestamp: 1,
    });
    ctx.sessionManager.appendCustomEntry("claude-skill-hooks", change);
    ctx.sessionManager.branch(point);
    ctx.sessionManager.appendMessage({ role: "user", content: "again", timestamp: 2 });
    return ctx;
  }

  for (const { title, prior, change, files, commands } of [
    { title: "a spend", prior: [STARTED], change: SPENT, files: [USER_GUARD], commands: [] },
    {
      title: "a refused restart",
      prior: [STARTED],
      change: { ...DROP, skill: STARTED.skill },
      files: [],
      commands: [],
    },
    { title: "a resume", prior: [STARTED], change: BOUNDARY, files: [], commands: [] },
    { title: "a start", prior: [], change: STARTED, files: [USER_GUARD], commands: ["guard-pre"] },
  ]) {
    test(`reload honors ${title} on another branch of the session`, async () => {
      // arrange
      const next = replayFixture();
      const ctx = branchBefore(prior, change);

      // act
      await next.session.sessionStart(RELOAD, ctx);

      // assert
      assert.deepStrictEqual(
        routedHooks(next.runtime).map((hook) => hook.command),
        commands,
      );
      assert.deepStrictEqual(next.files, files);
      assert.deepStrictEqual(next.entries, []);
    });
  }

  test("resume closes a start on another branch of the session", async () => {
    // arrange
    const { session, entries } = replayFixture();
    const ctx = branchBefore([], STARTED);

    // act
    await session.sessionStart({ type: "session_start", reason: "resume" }, ctx);

    // assert
    assert.deepStrictEqual(entries, [{ type: "claude-skill-hooks", data: BOUNDARY }]);
  });

  for (const reason of ["startup", "new", "resume", "fork"] as const) {
    test(`${reason} closes prior starts without replaying them`, async () => {
      // arrange
      const { entries, files, session } = replayFixture();

      // act
      await session.sessionStart(
        { type: "session_start", reason },
        replayContext([STARTED, STARTED]),
      );

      // assert
      assert.deepStrictEqual(files, []);
      assert.deepStrictEqual(entries, [{ type: "claude-skill-hooks", data: BOUNDARY }]);
    });

    test(`${reason} writes nothing without a start since the last boundary`, async () => {
      // arrange
      const { entries, files, session } = replayFixture();

      // act
      await session.sessionStart(
        { type: "session_start", reason },
        replayContext([STARTED, BOUNDARY, DROP]),
      );

      // assert
      assert.deepStrictEqual(files, []);
      assert.deepStrictEqual(entries, []);
    });
  }

  test("resume closes even a start that ended before the session resumed", async () => {
    // arrange
    const { entries, session } = replayFixture();

    // act
    await session.sessionStart(
      { type: "session_start", reason: "resume" },
      replayContext([STARTED, DROP]),
    );

    // assert
    assert.deepStrictEqual(entries, [{ type: "claude-skill-hooks", data: BOUNDARY }]);
  });

  test("reload reads only skills started after the last boundary", async () => {
    // arrange
    const { files, runtime, session } = replayFixture();
    const branch = [{ ...STARTED, skill: "demo-old" }, BOUNDARY, STARTED];

    // act
    await session.sessionStart(RELOAD, replayContext(branch));

    // assert
    assert.deepStrictEqual(files, [USER_GUARD]);
    assert.deepStrictEqual(
      routedHooks(runtime).map((hook) => hook.command),
      ["guard-pre"],
    );
  });

  test("reload refuses a skill directory linked outside the staged skills before reading it", async (t) => {
    // arrange
    const root = await mkdtemp(join(tmpdir(), "skill-replay-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const skills = join(root, "pi-claude-marketplace", "resources", "skills");
    await mkdir(skills, { recursive: true });
    await symlink(root, join(skills, "demo-guard"), "junction");
    const lines = captureDebugLog(t);
    const { runtime, files, session } = replayFixture("user", GUARD_HOOKS, {
      getAgentDir: () => root,
    });

    // act
    await session.sessionStart(RELOAD, replayContext(STARTED));

    // assert
    assert.deepStrictEqual(files, []);
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.equal(lines.length, 1);
    assert.doesNotMatch(lines.join(""), /guard-pre/);
  });

  for (const { label, entry, expectedFiles, overrides } of [
    { label: "invalid entry", entry: { ...STARTED, command: "guard-pre" }, expectedFiles: [] },
    {
      label: "invalid frontmatter",
      entry: STARTED,
      expectedFiles: [USER_GUARD],
      overrides: { readFile: () => Promise.resolve("---\nhooks: [guard-pre\n---\nBody") },
    },
    {
      label: "missing owner",
      entry: STARTED,
      expectedFiles: [USER_GUARD],
      overrides: { loadState: () => Promise.resolve({ marketplaces: {} }) },
    },
    {
      label: "disabled plugin",
      entry: STARTED,
      expectedFiles: [USER_GUARD],
      overrides: {
        loadState: () => Promise.resolve(stateWith("user", guardPlugin({ enabled: false }))),
      },
    },
    { label: "unsafe name", entry: { ...STARTED, skill: "../x" }, expectedFiles: [] },
    { label: "untrusted project", entry: { ...STARTED, scope: "project" }, expectedFiles: [] },
    {
      label: "changed digest",
      entry: { ...STARTED, digest: "a".repeat(64) },
      expectedFiles: [USER_GUARD],
    },
    {
      label: "different owner",
      entry: { ...STARTED, plugin: "other" },
      expectedFiles: [USER_GUARD],
    },
  ]) {
    test(`reload refuses a start because of ${label} and logs one line`, async (t) => {
      // arrange
      const lines = captureDebugLog(t);
      const { runtime, entries, files, session } = replayFixture("user", GUARD_HOOKS, overrides);

      // act
      await session.sessionStart(RELOAD, replayContext(entry));

      // assert
      assert.deepStrictEqual(files, expectedFiles);
      assert.deepStrictEqual(routedHooks(runtime), []);
      assert.deepStrictEqual(entries, []);
      assert.equal(lines.length, 1);
      assert.doesNotMatch(lines.join(""), /guard-pre/);
    });
  }

  test("a missing staged file in the isolated Pi home leaves the skill inactive", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const session = createSkillHookSession(
      { appendEntry: () => undefined },
      createHooksRouting(runtime, { readHooksJson }),
      runtime.skillHookChanges,
    );

    // act
    await session.sessionStart(RELOAD, replayContext(STARTED));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: the start failed (Error)",
    ]);
  });

  test("D-RG10-01: a typed start of a user-scope skill routes its PreToolUse hook into the PreToolUse bucket", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {
      "/agent/pi-claude-marketplace": stateWith("user", guardPlugin()),
    });

    // act
    await starter.start(guardStart(), context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), [
      {
        event: "PreToolUse",
        scope: "user",
        marketplace: "fixtures",
        pluginId: "demo",
        resolvedSource: "/plugins/demo",
        command: "guard-pre",
        options: NO_OPTIONS,
        origin: { kind: "skill", skill: "demo-guard", start: 1, group: 0, handler: 0 },
      },
    ]);
  });

  test("D-RG10-01: a start of a project-scope skill in a trusted project routes it", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust(CWD, true);
    const starter = starterOver(runtime, {
      "/work/.pi/pi-claude-marketplace": stateWith("project", guardPlugin()),
    });

    // act
    await starter.start(guardStart(PROJECT_GUARD), context(true));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), [
      {
        event: "PreToolUse",
        scope: "project",
        marketplace: "fixtures",
        pluginId: "demo",
        resolvedSource: "/plugins/demo",
        command: "guard-pre",
        options: NO_OPTIONS,
        origin: { kind: "skill", skill: "demo-guard", start: 1, group: 0, handler: 0 },
      },
    ]);
  });

  for (const { name, userConfig } of [
    {
      name: "declares an option with a default",
      userConfig: {
        mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      },
    },
    { name: "holds options that do not parse", userConfig: "not-an-object" },
  ]) {
    test(`D-PO1-04: a start of a skill whose plugin record ${name} routes its hook with no option`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const starter = starterOver(runtime, {
        "/agent/pi-claude-marketplace": stateWith("user", guardPlugin({ userConfig })),
      });

      // act
      await starter.start(guardStart(), context(false));

      // assert
      assert.deepStrictEqual(
        routedHooks(runtime).map(({ command, options }) => ({ command, options })),
        [{ command: "guard-pre", options: NO_OPTIONS }],
      );
    });
  }

  test("D-RG10-03: a start of a project-scope skill in a project that Pi does not trust reads no state, routes nothing, and says why", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust(CWD, true);
    const starter = starterOver(runtime, {});

    // act
    await starter.start(guardStart(PROJECT_GUARD), context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: Pi does not trust the project",
    ]);
  });

  test("D-SI-01: a start of a project record's skill routes it as the user's in a store that both scopes share", async (t) => {
    // arrange
    restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
    process.env.PI_CODING_AGENT_DIR = "/work/.pi";
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {
      "/agent/pi-claude-marketplace": stateWith("project", guardPlugin()),
    });

    // act
    await starter.start(guardStart(), context(false));

    // assert
    assert.deepStrictEqual(
      routedHooks(runtime).map(({ event, scope, pluginId }) => ({ event, scope, pluginId })),
      [{ event: "PreToolUse", scope: "user", pluginId: "demo" }],
    );
  });

  for (const { label, run } of [
    {
      label: "a start",
      run: (session: SkillHookSession) =>
        session.starter.start(guardStart(PROJECT_GUARD), context(true)),
    },
    {
      label: "a reload",
      run: (session: SkillHookSession) =>
        session.sessionStart(RELOAD, replayContext({ ...STARTED, scope: "project" }, true)),
    },
  ]) {
    test(`ISO-04: ${label} of a trusted project's skill whose scope roots are shared reads no file, routes nothing, and says why`, async (t) => {
      // arrange
      restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
      process.env.PI_CODING_AGENT_DIR = "/work/.pi";
      const lines = captureDebugLog(t);
      const { runtime, files, session } = replayFixture("project");

      // act
      await run(session);

      // assert
      assert.deepStrictEqual(routedHooks(runtime), []);
      assert.deepStrictEqual(files, []);
      assert.deepStrictEqual(lines, [
        "[skill-hooks] skill demo-guard starts no hooks: this project's .pi folder is, or may be, the Pi agent folder",
      ]);
    });
  }

  test("D-RG10-01: a start whose file lies under no staged skills directory reads no state, routes nothing, and says why", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {});

    // act
    await starter.start(guardStart("/elsewhere/skills/demo-guard/SKILL.md"), context(true));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: its file lies under no scope's staged skills directory",
    ]);
  });

  for (const { label, state, reason } of [
    {
      label: "no record lists the skill",
      state: stateWith("user", guardPlugin({ resources: { skills: ["demo-other"] } })),
      reason: "no plugin of the user scope lists it",
    },
    {
      label: "the only record that lists it belongs to a marketplace of the other scope",
      state: stateWith("project", guardPlugin()),
      reason: "no plugin of the user scope lists it",
    },
    {
      label: "its plugin is disabled",
      state: stateWith("user", guardPlugin({ enabled: false })),
      reason: "its plugin demo@fixtures is disabled",
    },
    {
      label: "its plugin's recorded source is not an absolute path",
      state: stateWith("user", guardPlugin({ resolvedSource: "plugins/demo" })),
      reason: "the start failed (Error)",
    },
  ]) {
    test(`D-RG10-03: a start routes nothing and says why when ${label}`, async (t) => {
      // arrange
      const lines = captureDebugLog(t);
      const runtime = createHooksRuntime();
      const starter = starterOver(runtime, { "/agent/pi-claude-marketplace": state });

      // act
      await starter.start(guardStart(), context(false));

      // assert
      assert.deepStrictEqual(routedHooks(runtime), []);
      assert.deepStrictEqual(lines, [`[skill-hooks] skill demo-guard starts no hooks: ${reason}`]);
    });
  }

  test("NFR-2: a start whose state read fails does not reject, routes nothing, and says why", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {});

    // act & assert
    await assert.doesNotReject(starter.start(guardStart(), context(false)));
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: the start failed (Error)",
    ]);
  });

  for (const { label, thrown, reason } of [
    {
      label: "an error",
      thrown: new TypeError("guard-pre"),
      reason: "the start failed (TypeError)",
    },
    {
      label: "a value that is not an error",
      thrown: "guard-pre",
      reason: "the start failed (not an Error)",
    },
  ]) {
    test(`NFR-2 / T-10-12: a start whose routing throws ${label} does not reject, names no command, and ends the skill's earlier start`, async (t) => {
      // arrange
      const lines = captureDebugLog(t);
      const ends: [string, string][] = [];
      const starter = createSkillHookStarter(
        {
          pluginHookDrops: () => 0,
          startSkillHooks: () => {
            // eslint-disable-next-line @typescript-eslint/only-throw-error -- a routing may throw a value that is not an Error
            throw thrown;
          },
          endSkillHooks: (scope, skill) => {
            ends.push([scope, skill]);
          },
        },
        {
          getAgentDir: () => AGENT_DIR,
          loadState: () => Promise.resolve(stateWith("user", guardPlugin())),
        },
      );

      // act & assert
      await assert.doesNotReject(starter.start(guardStart(), context(false)));
      assert.deepStrictEqual(lines, [`[skill-hooks] skill demo-guard starts no hooks: ${reason}`]);
      assert.deepStrictEqual(ends, [["user", "demo-guard"]]);
    });
  }

  test("NFR-2: a start whose end of the skill's earlier start throws does not reject and writes one line", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const starter = createSkillHookStarter(
      {
        pluginHookDrops: () => 0,
        startSkillHooks: () => {
          throw new TypeError("guard-pre");
        },
        endSkillHooks: () => {
          throw new RangeError("guard-pre");
        },
      },
      {
        getAgentDir: () => AGENT_DIR,
        loadState: () => Promise.resolve(stateWith("user", guardPlugin())),
      },
    );

    // act & assert
    await assert.doesNotReject(starter.start(guardStart(), context(false)));
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: the start failed (RangeError)",
    ]);
  });

  test("D-RG10-03: a start whose value holds no hook that runs from a skill routes nothing and gives the routing's reason", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {
      "/agent/pi-claude-marketplace": stateWith("user", guardPlugin()),
    });
    const hooks = { Notification: [{ hooks: [{ type: "command", command: "guard-idle" }] }] };

    // act
    await starter.start({ ...guardStart(), hooks }, context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: no hook of the value runs from a skill",
    ]);
  });

  test("D-RG10-04: a start whose value is not a mapping routes nothing and leaves the one line to the hooks parser", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {
      "/agent/pi-claude-marketplace": stateWith("user", guardPlugin()),
    });

    // act
    await starter.start({ ...guardStart(), hooks: "PreToolUse" }, context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, ["[hooks] : must be object"]);
  });

  test("D-RG10-02: a start of a skill that declares hooks its record does not hold ends the earlier start and names a reinstall", async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {
      "/agent/pi-claude-marketplace": stateWith("user", guardPlugin()),
    });
    await starter.start(guardStart(), context(false));
    const lines = captureDebugLog(t);

    // act
    await starter.start({ ...guardStart(), hooks: undefined }, context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: the skill declares hooks that its staged copy does not hold; run /claude:plugin reinstall demo@fixtures --keep-data, or update the plugin to a new version, to stage them",
    ]);
  });

  test("D-RG10-02: a start with no hooks key and no record member writes no line and ends the earlier start", async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {
      "/agent/pi-claude-marketplace": stateWith("user", guardPlugin()),
    });
    await starter.start(guardStart(), context(false));
    const lines = captureDebugLog(t);

    // act
    await starter.start({ ...guardStart(), hooks: undefined, declared: false }, context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, []);
  });

  test("D-RG10-02: a start whose plugin's hooks are dropped during its state read routes nothing and says why", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const { routing, starter, reads } = heldStarter(runtime);
    const started = starter.start(guardStart(), context(false));

    // act
    routing.removePluginConfigFromCache("user", "fixtures", "demo");
    reads[0]?.(stateWith("user", guardPlugin()));
    await started;

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: a plugin's hooks were dropped while the start read its state",
    ]);
  });

  test("D-RG10-02: a drop of another plugin during the state read also refuses the start, which ends the skill's earlier start", async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    const { routing, starter, reads } = heldStarter(runtime);
    const first = starter.start(guardStart(), context(false));
    reads[0]?.(stateWith("user", guardPlugin()));
    await first;
    const lines = captureDebugLog(t);
    const second = starter.start(guardStart(), context(false));

    // act
    routing.removePluginConfigFromCache("user", "fixtures", "other");
    reads[1]?.(stateWith("user", guardPlugin()));
    await second;

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    assert.deepStrictEqual(lines, [
      "[skill-hooks] skill demo-guard starts no hooks: a plugin's hooks were dropped while the start read its state",
    ]);
  });

  for (const { label, file, root, scope, later, trusted, reason } of [
    {
      label: "finds its plugin disabled",
      file: USER_GUARD,
      root: "/agent/pi-claude-marketplace",
      scope: "user" as const,
      later: stateWith("user", guardPlugin({ enabled: false })),
      trusted: true,
      reason: "its plugin demo@fixtures is disabled",
    },
    {
      label: "finds no plugin that lists the skill",
      file: USER_GUARD,
      root: "/agent/pi-claude-marketplace",
      scope: "user" as const,
      later: stateWith("user", guardPlugin({ resources: { skills: [] } })),
      trusted: true,
      reason: "no plugin of the user scope lists it",
    },
    {
      label: "finds that Pi does not trust the project",
      file: PROJECT_GUARD,
      root: "/work/.pi/pi-claude-marketplace",
      scope: "project" as const,
      later: stateWith("project", guardPlugin()),
      trusted: false,
      reason: "Pi does not trust the project",
    },
    {
      label: "cannot read its state",
      file: USER_GUARD,
      root: "/agent/pi-claude-marketplace",
      scope: "user" as const,
      later: undefined,
      trusted: true,
      reason: "the start failed (Error)",
    },
  ]) {
    test(`D-RG10-02: a start that ${label} ends the skill's earlier start and leaves no hook of it in any bucket`, async (t) => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.recordProjectTrust(CWD, true);
      const states: Record<string, SkillHookState | undefined> = {
        [root]: stateWith(scope, guardPlugin()),
      };
      const starter = starterOver(runtime, states);
      await starter.start(guardStart(file), context(true));
      states[root] = later;
      const lines = captureDebugLog(t);

      // act
      await starter.start(guardStart(file), context(trusted));

      // assert
      assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), []);
      assert.deepStrictEqual(routedHooks(runtime), []);
      assert.deepStrictEqual(lines, [`[skill-hooks] skill demo-guard starts no hooks: ${reason}`]);
    });
  }

  test("FMRUN-06: two overlapping starts of two skills of one plugin both register, in the order their state reads finish", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const runtime = createHooksRuntime();
    const { starter, reads } = heldStarter(runtime);
    const state = stateWith(
      "user",
      guardPlugin({ resources: { skills: ["demo-guard", "demo-audit"] } }),
    );
    const guard = starter.start(guardStart(), context(false));
    const audit = starter.start(
      {
        ...guardStart("/agent/pi-claude-marketplace/resources/skills/demo-audit/SKILL.md"),
        skill: "demo-audit",
      },
      context(false),
    );

    // act
    reads[1]?.(state);
    await audit;
    reads[0]?.(state);
    await guard;

    // assert
    assert.deepStrictEqual(
      routedHooks(runtime).map(({ origin }) => origin),
      [
        { kind: "skill", skill: "demo-audit", start: 1, group: 0, handler: 0 },
        { kind: "skill", skill: "demo-guard", start: 2, group: 0, handler: 0 },
      ],
    );
    assert.deepStrictEqual(lines, []);
  });

  test("T-10-12: no line of the starter holds a hook's command", async (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const marker = "MARKER-7f3a";
    const hooks = { PreToolUse: [{ hooks: [{ type: "command", command: marker }] }] };
    const idle = { Notification: [{ hooks: [{ type: "command", command: marker }] }] };
    const states = { "/agent/pi-claude-marketplace": stateWith("user", guardPlugin()) };
    const disabled = {
      "/agent/pi-claude-marketplace": stateWith("user", guardPlugin({ enabled: false })),
    };
    const throwing = createSkillHookStarter(
      {
        pluginHookDrops: () => 0,
        startSkillHooks: () => {
          throw new Error(marker);
        },
        endSkillHooks: () => undefined,
      },
      {
        getAgentDir: () => AGENT_DIR,
        loadState: () => Promise.resolve(states["/agent/pi-claude-marketplace"]),
      },
    );

    // act
    await starterOver(createHooksRuntime(), states).start(
      { ...guardStart(), hooks },
      context(false),
    );
    await starterOver(createHooksRuntime(), states).start(
      { ...guardStart(), hooks: idle },
      context(false),
    );
    await starterOver(createHooksRuntime(), disabled).start(
      { ...guardStart(), hooks },
      context(false),
    );
    await starterOver(createHooksRuntime(), {}).start(
      { ...guardStart(PROJECT_GUARD), hooks },
      context(false),
    );
    await throwing.start({ ...guardStart(), hooks }, context(false));

    // assert
    assert.strictEqual(lines.length, 4);
    assert.deepStrictEqual(
      lines.filter((line) => line.includes(marker)),
      [],
    );
  });

  test("D-RG10-01: no hooks start reads nothing and routes nothing", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const dependencies = mock<SkillHookDependencies>({ exactParams: true, name: "dependencies" });
    const ctx = mock<StarterContext>({ exactParams: true, name: "context" });
    const { starter } = createSkillHookSession(
      { appendEntry: () => undefined },
      createHooksRouting(runtime, { readHooksJson }),
      runtime.skillHookChanges,
      dependencies,
    );

    // act
    await starter.start(undefined, ctx);

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
    verify(dependencies);
    verify(ctx);
  });
});

describe("recordedPlugins", () => {
  test("gives every plugin with its marketplace, in the order of the records", () => {
    // arrange
    const marketplaces = {
      fixtures: { ...originOf("fixtures"), scope: "user", plugins: { demo: "a", other: "b" } },
      more: { ...originOf("more"), scope: "project", plugins: { demo: "c" } },
    } as const;

    const { fixtures, more } = marketplaces;

    // act
    const plugins = recordedPlugins({ marketplaces });

    // assert
    assert.deepStrictEqual(plugins, [
      { marketplace: "fixtures", scope: "user", pluginId: "demo", plugin: "a", origin: fixtures },
      { marketplace: "fixtures", scope: "user", pluginId: "other", plugin: "b", origin: fixtures },
      { marketplace: "more", scope: "project", pluginId: "demo", plugin: "c", origin: more },
    ]);
  });
});

describe("NO_SKILL_HOOK_STARTER", () => {
  test("D-RG10-01: the starter of a pi-subagents child reads nothing and starts nothing", async () => {
    // arrange
    const ctx = mock<StarterContext>({ exactParams: true, name: "context" });

    // act & assert
    await assert.doesNotReject(NO_SKILL_HOOK_STARTER.start(guardStart(), ctx));
    verify(ctx);
  });
});

const RECORD_KEY = "pi-claude-marketplace";

function guardRecord(extra: Readonly<Record<string, unknown>> = {}): Record<string, unknown> {
  return { names: ["demo:guard"], pluginRoot: "/plugins/demo", pluginData: "/data/demo", ...extra };
}

describe("skillHooksStartOf", () => {
  test("D-RG10-01: gives the skill, its staged file, the record's raw hooks, and that the frontmatter declares them", () => {
    // arrange
    const frontmatter = {
      name: "demo-guard",
      hooks: { PreToolUse: [] },
      [RECORD_KEY]: guardRecord({ hooks: GUARD_HOOKS }),
    };

    // act
    const start = skillHooksStartOf("demo-guard", USER_GUARD, frontmatter);

    // assert
    assert.deepStrictEqual(start, {
      skill: "demo-guard",
      file: USER_GUARD,
      hooks: GUARD_HOOKS,
      declared: true,
    });
  });

  test("D-RG10-02: gives a start with no raw hooks for a skill that declares hooks its record does not hold", () => {
    // arrange
    const frontmatter = { name: "demo-guard", hooks: GUARD_HOOKS, [RECORD_KEY]: guardRecord() };

    // act
    const start = skillHooksStartOf("demo-guard", USER_GUARD, frontmatter);

    // assert
    assert.deepStrictEqual(start, {
      skill: "demo-guard",
      file: USER_GUARD,
      hooks: undefined,
      declared: true,
    });
  });

  test("D-RG10-01: gives no start for a skill with no hooks key and no record member", () => {
    // arrange
    const frontmatter = { name: "demo-guard", [RECORD_KEY]: guardRecord() };

    // act
    const start = skillHooksStartOf("demo-guard", USER_GUARD, frontmatter);

    // assert
    assert.strictEqual(start, undefined);
  });

  test("D-RG10-01: gives no start for a skill whose frontmatter forks, whatever hooks it holds", () => {
    // arrange
    const frontmatter = {
      name: "demo-guard",
      context: "fork",
      hooks: GUARD_HOOKS,
      [RECORD_KEY]: guardRecord({ hooks: GUARD_HOOKS }),
    };

    // act
    const start = skillHooksStartOf("demo-guard", USER_GUARD, frontmatter);

    // assert
    assert.strictEqual(start, undefined);
  });
});
