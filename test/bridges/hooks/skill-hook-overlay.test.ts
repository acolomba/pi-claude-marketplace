import assert from "node:assert/strict";
import { homedir } from "node:os";
import { describe, test } from "node:test";

import { createRoutingStateOperations } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import {
  dropPluginSkillHooks,
  dropProjectSkillHooks,
  endSkillHookShares,
  skillHookOrigin,
  storeSkillHooks,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { SkillHookShare } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { SkillHooksInput } from "../../../extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts";

const PRE_TOOL_HOOKS = {
  PreToolUse: [
    {
      matcher: "Bash",
      hooks: [
        { type: "command", command: "pre-one" },
        { type: "command", command: "pre-two" },
      ],
    },
  ],
  Stop: [{ hooks: [{ type: "command", command: "stop" }] }],
};

function skillInput(overrides: Partial<SkillHooksInput> = {}): SkillHooksInput {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId: "demo",
    skill: "review",
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    options: resolveOptions(undefined),
    hooks: PRE_TOOL_HOOKS,
    cwd: "/work/project",
    drops: 0,
    ...overrides,
  };
}

function expectedShare(overrides: Partial<SkillHookShare> = {}): SkillHookShare {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId: "demo",
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    config: PRE_TOOL_HOOKS,
    ifPredicates: new Map(),
    options: resolveOptions(undefined),
    skill: "review",
    start: 1,
    spent: new Set(),
    ...overrides,
  };
}

describe("storeSkillHooks", () => {
  test("D-RG10-03: stores a skill's share and reports its handler count", () => {
    // arrange
    const runtime = createHooksRuntime();

    // act
    const outcome = storeSkillHooks(createRoutingStateOperations(runtime), skillInput());

    // assert
    assert.deepStrictEqual(outcome, { kind: "registered", handlers: 3 });
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), [expectedShare()]);
  });

  test("D-RG10-03: stores the spent slots of the input", () => {
    // arrange
    const runtime = createHooksRuntime();
    const spent = new Set(["PreToolUse|0|1"]);

    // act
    storeSkillHooks(createRoutingStateOperations(runtime), skillInput({ spent }));

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), [
      expectedShare({ spent: new Set(["PreToolUse|0|1"]) }),
    ]);
  });

  test("D-RG10-03: compiles a handler's if rule with the start's directory and the home directory", () => {
    // arrange
    const runtime = createHooksRuntime();
    const hooks = {
      PreToolUse: [
        { matcher: "Read", hooks: [{ type: "command", command: "guarded", if: "Read(./src/**)" }] },
      ],
    };

    // act
    storeSkillHooks(createRoutingStateOperations(runtime), skillInput({ hooks }));
    const predicates = Array.from(runtime.skillHookShares.values()).flatMap((share) =>
      Array.from(share.ifPredicates, ([slot, predicate]) => ({
        slot,
        kind: predicate.kind,
        base: predicate.kind === "path-tool" ? predicate.pathGlob.absoluteBase : undefined,
        home: predicate.kind === "path-tool" ? predicate.homedir : undefined,
      })),
    );

    // assert
    assert.deepStrictEqual(predicates, [
      { slot: "PreToolUse|0|0", kind: "path-tool", base: "/work/project", home: homedir() },
    ]);
  });

  test("D-RG10-03: registers a project-scope start in a project that Pi trusts", () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust("/work/project", true);

    // act
    const outcome = storeSkillHooks(
      createRoutingStateOperations(runtime),
      skillInput({ scope: "project" }),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "registered", handlers: 3 });
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), [
      expectedShare({ scope: "project" }),
    ]);
  });

  test("D-RG10-03: registers a user-scope start whatever Pi says of the project", () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordProjectTrust("/work/project", false);

    // act
    const outcome = storeSkillHooks(createRoutingStateOperations(runtime), skillInput());

    // assert
    assert.deepStrictEqual(outcome, { kind: "registered", handlers: 3 });
  });

  test("D-RG10-02: a project-scope start in a project that Pi does not trust registers none and ends the earlier start", () => {
    // arrange
    const runtime = createHooksRuntime();
    const routingState = createRoutingStateOperations(runtime);
    runtime.recordProjectTrust("/work/project", true);
    storeSkillHooks(routingState, skillInput({ scope: "project" }));
    runtime.recordProjectTrust("/work/project", false);

    // act
    const outcome = storeSkillHooks(routingState, skillInput({ scope: "project" }));

    // assert
    assert.deepStrictEqual(outcome, { kind: "none", reason: "Pi does not trust the project" });
    assert.deepStrictEqual(Array.from(runtime.skillHookShares), []);
  });

  for (const { title, hooks, outcome: expected } of [
    {
      title: "a value with no hook that runs from a skill",
      hooks: { Notification: [{ hooks: [{ type: "command", command: "idle" }] }] },
      outcome: { kind: "none", reason: "no hook of the value runs from a skill" },
    },
    {
      title: "a value that is not a mapping",
      hooks: "PreToolUse",
      outcome: { kind: "invalid", reason: "hooks: must be object" },
    },
    {
      title: "no value",
      hooks: undefined,
      outcome: { kind: "none", reason: "the skill's record holds no hooks" },
    },
  ]) {
    test(`D-RG10-02: a start of ${title} registers none and ends the earlier start`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const routingState = createRoutingStateOperations(runtime);
      storeSkillHooks(routingState, skillInput());

      // act
      const outcome = storeSkillHooks(routingState, skillInput({ hooks }));

      // assert
      assert.deepStrictEqual(outcome, expected);
      assert.deepStrictEqual(Array.from(runtime.skillHookShares), []);
    });
  }

  test("D-RG10-02: a start whose plugin drop count moved since its state read began registers none and ends the earlier start", () => {
    // arrange
    const runtime = createHooksRuntime();
    const routingState = createRoutingStateOperations(runtime);
    storeSkillHooks(routingState, skillInput());
    runtime.countPluginHookDrop();

    // act
    const outcome = storeSkillHooks(routingState, skillInput());

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "none",
      reason: "a plugin's hooks were dropped while the start read its state",
    });
    assert.deepStrictEqual(Array.from(runtime.skillHookShares), []);
  });

  test("D-RG10-02: a start that read the current plugin drop count registers", () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.countPluginHookDrop();

    // act
    const outcome = storeSkillHooks(
      createRoutingStateOperations(runtime),
      skillInput({ drops: 1 }),
    );

    // assert
    assert.deepStrictEqual(outcome, { kind: "registered", handlers: 3 });
  });

  test("D-RG10-03: a second start of a skill replaces its share with a new start number, last in start order", () => {
    // arrange
    const runtime = createHooksRuntime();
    const routingState = createRoutingStateOperations(runtime);
    storeSkillHooks(routingState, skillInput());
    storeSkillHooks(routingState, skillInput({ skill: "audit" }));

    // act
    storeSkillHooks(routingState, skillInput());

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), [
      expectedShare({ skill: "audit", start: 2 }),
      expectedShare({ start: 3 }),
    ]);
  });

  test("D-RG10-03: keeps the shares of the same skill name in another plugin, marketplace, and scope", () => {
    // arrange
    const runtime = createHooksRuntime();
    const routingState = createRoutingStateOperations(runtime);
    runtime.recordProjectTrust("/work/project", true);

    // act
    storeSkillHooks(routingState, skillInput());
    storeSkillHooks(routingState, skillInput({ pluginId: "other" }));
    storeSkillHooks(routingState, skillInput({ marketplace: "mirror" }));
    storeSkillHooks(routingState, skillInput({ scope: "project" }));

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), [
      expectedShare(),
      expectedShare({ pluginId: "other", start: 2 }),
      expectedShare({ marketplace: "mirror", start: 3 }),
      expectedShare({ scope: "project", start: 4 }),
    ]);
  });
});

function sharesUnderOpaqueKeys(shares: readonly SkillHookShare[]): Map<string, SkillHookShare> {
  return new Map(shares.map((share, index) => [`share-${index}`, share]));
}

/** A runtime view over `shares` that counts its plugin hook drops. */
function countingRuntime(shares: readonly SkillHookShare[]): {
  readonly skillHookShares: Map<string, SkillHookShare>;
  readonly countPluginHookDrop: () => void;
  readonly drops: () => number;
} {
  let drops = 0;
  return {
    skillHookShares: sharesUnderOpaqueKeys(shares),
    countPluginHookDrop: () => {
      drops += 1;
    },
    drops: () => drops,
  };
}

describe("dropPluginSkillHooks", () => {
  test("D-RG10-02: drops every skill share of the plugin, by the share's own fields", () => {
    // arrange
    const kept = [
      expectedShare({ pluginId: "other", start: 3 }),
      expectedShare({ marketplace: "mirror", start: 4 }),
      expectedShare({ scope: "project", start: 5 }),
    ];
    const runtime = countingRuntime([
      expectedShare(),
      expectedShare({ skill: "audit", start: 2 }),
      ...kept,
    ]);

    // act
    dropPluginSkillHooks(runtime, "user", "catalog", "demo");

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), kept);
  });

  test("D-RG10-02: counts the drop of a plugin that has no skill share", () => {
    // arrange
    const runtime = countingRuntime([]);

    // act
    dropPluginSkillHooks(runtime, "user", "catalog", "demo");

    // assert
    assert.strictEqual(runtime.drops(), 1);
  });
});

describe("dropProjectSkillHooks", () => {
  test("D-RG10-03: drops every project-scope skill share, by the share's own scope", () => {
    // arrange
    const userShare = expectedShare();
    const mirrorShare = expectedShare({ marketplace: "mirror", start: 4 });
    const runtime = countingRuntime([
      expectedShare({ scope: "project", start: 2 }),
      userShare,
      expectedShare({ scope: "project", pluginId: "other", start: 3 }),
      mirrorShare,
    ]);

    // act
    dropProjectSkillHooks(runtime);

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), [userShare, mirrorShare]);
  });

  test("D-RG10-02: counts a drop when no project-scope skill share exists", () => {
    // arrange
    const runtime = countingRuntime([expectedShare()]);

    // act
    dropProjectSkillHooks(runtime);

    // assert
    assert.strictEqual(runtime.drops(), 1);
  });
});

describe("endSkillHookShares", () => {
  test("D-RG10-02: ends every share of the skill in the scope, by the share's own fields, and counts no plugin drop", () => {
    // arrange
    const kept = [
      expectedShare({ skill: "audit", start: 3 }),
      expectedShare({ scope: "project", start: 4 }),
    ];
    const runtime = countingRuntime([
      expectedShare(),
      expectedShare({ marketplace: "mirror", pluginId: "other", start: 2 }),
      ...kept,
    ]);

    // act
    endSkillHookShares(runtime, "user", "review");

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), kept);
    assert.strictEqual(runtime.drops(), 0);
  });
});

describe("skillHookOrigin", () => {
  test("D-RG10-03: names the skill, its start, and the slot of a handler", () => {
    // arrange
    const originOf = skillHookOrigin({ skill: "review", start: 7 });

    // act
    const origin = originOf(2, 1);

    // assert
    assert.deepStrictEqual(origin, {
      kind: "skill",
      skill: "review",
      start: 7,
      group: 2,
      handler: 1,
    });
  });
});
