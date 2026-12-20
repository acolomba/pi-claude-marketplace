import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { mock, verify } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import {
  createSkillHookStarter,
  NO_SKILL_HOOK_STARTER,
  skillHooksStartOf,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts";

import type { HooksRuntime } from "../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  SkillHookDependencies,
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

function guardPlugin(overrides: Partial<SkillHookPlugin> = {}): SkillHookPlugin {
  return {
    resolvedSource: "/plugins/demo",
    enabled: true,
    userConfig: null,
    resources: { skills: ["demo-guard"] },
    ...overrides,
  };
}

function stateWith(scope: "user" | "project", plugin: SkillHookPlugin): SkillHookState {
  return { marketplaces: { fixtures: { scope, plugins: { demo: plugin } } } };
}

/**
 * A starter over the real hooks routing of `runtime`, whose state read gives
 * the state `states` holds for an extension root and fails for any other root.
 */
function starterOver(
  runtime: HooksRuntime,
  states: Readonly<Record<string, SkillHookState>>,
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

function guardStart(file: string = USER_GUARD): SkillHooksStart {
  return { skill: "demo-guard", file, hooks: GUARD_HOOKS, declared: true };
}

function context(projectTrusted: boolean): StarterContext {
  return { cwd: CWD, isProjectTrusted: () => projectTrusted };
}

function routedHooks(runtime: HooksRuntime): readonly unknown[] {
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

describe("createSkillHookStarter", () => {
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

  test("D-RG10-01: a start of a project-scope skill in a trusted project routes it with the plugin's recorded options", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust(CWD, true);
    const userConfig = {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    };
    const starter = starterOver(runtime, {
      "/work/.pi/pi-claude-marketplace": stateWith("project", guardPlugin({ userConfig })),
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
        options: {
          declared: true,
          values: new Map([["mode", "fast"]]),
          mcpValues: new Map([["mode", "fast"]]),
          unsetRequired: [],
          sensitive: new Set(),
        },
        origin: { kind: "skill", skill: "demo-guard", start: 1, group: 0, handler: 0 },
      },
    ]);
  });

  test("D-RG10-03: a start of a project-scope skill in a project that Pi does not trust reads no state and routes nothing", async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust(CWD, true);
    const starter = starterOver(runtime, {});

    // act
    await starter.start(guardStart(PROJECT_GUARD), context(false));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
  });

  test("D-RG10-01: a start whose file lies under no staged skills directory reads no state and routes nothing", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const starter = starterOver(runtime, {});

    // act
    await starter.start(guardStart("/elsewhere/skills/demo-guard/SKILL.md"), context(true));

    // assert
    assert.deepStrictEqual(routedHooks(runtime), []);
  });

  for (const { label, state } of [
    {
      label: "no record lists the skill",
      state: stateWith("user", guardPlugin({ resources: { skills: ["demo-other"] } })),
    },
    {
      label: "the only record that lists it belongs to a marketplace of the other scope",
      state: stateWith("project", guardPlugin()),
    },
    {
      label: "its plugin is disabled",
      state: stateWith("user", guardPlugin({ enabled: false })),
    },
  ]) {
    test(`D-RG10-03: a start routes nothing when ${label}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const starter = starterOver(runtime, { "/agent/pi-claude-marketplace": state });

      // act
      await starter.start(guardStart(), context(false));

      // assert
      assert.deepStrictEqual(routedHooks(runtime), []);
    });
  }

  test("D-RG10-01: no hooks start reads nothing and routes nothing", async () => {
    // arrange
    const runtime = createHooksRuntime();
    const dependencies = mock<SkillHookDependencies>({ exactParams: true, name: "dependencies" });
    const ctx = mock<StarterContext>({ exactParams: true, name: "context" });
    const starter = createSkillHookStarter(
      createHooksRouting(runtime, { readHooksJson }),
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
