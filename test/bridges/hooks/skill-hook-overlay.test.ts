import assert from "node:assert/strict";
import { homedir } from "node:os";
import { describe, test } from "node:test";

import { createHooksRouting } from "../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import {
  createRoutingStateOperations,
  PLUGIN_HOOK_ORIGIN,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import {
  dropPluginSkillHooks,
  dropProjectSkillHooks,
  endSkillHookShares,
  skillHookOrigin,
  spendOnceHooks,
  storeSkillHooks,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type {
  RoutingEntry,
  SkillHookShare,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type {
  HooksRuntime,
  SkillHookChange,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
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
    counts: { hooks: 3, matcherCharacters: 8 },
    ifPredicates: new Map(),
    options: resolveOptions(undefined),
    skill: "review",
    start: 1,
    spent: new Set(),
    ...overrides,
  };
}

describe("storeSkillHooks", () => {
  for (const { limit, handlers, matcher, extra } of [
    { limit: "1,024 hooks", handlers: 1024, matcher: "Bash", extra: "hook" },
    {
      limit: "16,384 matcher characters",
      handlers: 1,
      matcher: "Bash|" + "x".repeat(16379),
      extra: "character",
    },
  ]) {
    const hooks = {
      PreToolUse: [
        {
          matcher,
          hooks: Array.from({ length: handlers }, () => ({ type: "command", command: "pre" })),
        },
      ],
    };

    test(`D-RG10-03: registers exactly ${limit}`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const state = createRoutingStateOperations(runtime);

      // act
      const outcome = storeSkillHooks(state, skillInput({ hooks }));

      // assert
      assert.deepStrictEqual(outcome, { kind: "registered", handlers });
      assert.deepStrictEqual(
        Array.from(runtime.skillHookShares.values(), (share) => share.config),
        [hooks],
      );
    });

    test(`D-RG10-03: rejects a second skill one ${extra} past ${limit}`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const state = createRoutingStateOperations(runtime);
      storeSkillHooks(state, skillInput({ hooks }));
      const audit = skillInput({
        skill: "audit",
        hooks: { PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: "audit" }] }] },
      });

      // act
      const outcome = storeSkillHooks(state, audit);

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "none",
        reason: `the skill registers none of its hooks because the plugin's skills would exceed ${limit}`,
      });
      assert.deepStrictEqual(
        Array.from(runtime.skillHookShares.values(), (share) => share.skill),
        ["review"],
      );
    });
  }

  for (const [limit, hooks] of [
    [
      "1,024 hooks",
      {
        ...PRE_TOOL_HOOKS,
        SessionStart: [
          { hooks: Array.from({ length: 1024 }, () => ({ type: "command", command: "start" })) },
        ],
      },
    ],
    [
      "16,384 matcher characters",
      {
        PreToolUse: [
          { matcher: "Bash|" + "x".repeat(16380), hooks: [{ type: "command", command: "wide" }] },
        ],
      },
    ],
  ] as const) {
    test(`D-RG10-03: a restart past ${limit} removes the earlier share`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const state = createRoutingStateOperations(runtime);
      storeSkillHooks(state, skillInput());

      // act
      const outcome = storeSkillHooks(state, skillInput({ hooks }));

      // assert
      assert.deepStrictEqual(outcome, {
        kind: "none",
        reason: `the skill registers none of its hooks because the plugin's skills would exceed ${limit}`,
      });
      assert.equal(runtime.skillHookShares.size, 0);
    });
  }

  test("D-RG10-03: only other skills of the same plugin count toward the matcher limit", () => {
    // arrange
    const runtime = createHooksRuntime();
    const state = createRoutingStateOperations(runtime);
    const hooks = {
      PreToolUse: [
        { matcher: "Bash|" + "x".repeat(8995), hooks: [{ type: "command", command: "wide" }] },
      ],
    };
    const start = skillInput({ hooks });
    storeSkillHooks(state, start);

    // act
    const restart = storeSkillHooks(state, start);
    const second = storeSkillHooks(state, { ...start, skill: "audit" });
    const other = storeSkillHooks(state, { ...start, pluginId: "other" });

    // assert
    assert.deepStrictEqual(restart, { kind: "registered", handlers: 1 });
    assert.deepStrictEqual(second, {
      kind: "none",
      reason:
        "the skill registers none of its hooks because the plugin's skills would exceed 16,384 matcher characters",
    });
    assert.deepStrictEqual(other, restart);
    assert.deepStrictEqual(
      Array.from(runtime.skillHookShares.values(), (share) => share.skill),
      ["review", "review"],
    );
  });

  test("D-RG10-03: dropping a plugin frees its skills' hook counts", () => {
    // arrange
    const runtime = createHooksRuntime();
    const state = createRoutingStateOperations(runtime);
    const hooks = {
      ...PRE_TOOL_HOOKS,
      Notification: [{ hooks: Array.from({ length: 800 }, () => ({})) }],
    };
    storeSkillHooks(state, skillInput({ hooks }));
    const next = skillInput({ hooks, skill: "audit" });

    // act
    const before = storeSkillHooks(state, next);
    dropPluginSkillHooks(runtime, "user", "catalog", "demo");
    const after = storeSkillHooks(state, { ...next, drops: 1 });

    // assert
    assert.equal(before.kind, "none");
    assert.deepStrictEqual(after, { kind: "registered", handlers: 3 });
  });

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
  readonly skillHookChanges: HooksRuntime["skillHookChanges"];
  readonly countPluginHookDrop: () => void;
  readonly drops: () => number;
} {
  let drops = 0;
  return {
    skillHookChanges: createHooksRuntime().skillHookChanges,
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

    const changes: SkillHookChange[] = [];
    runtime.skillHookChanges.listen((change) => changes.push(change));

    // act
    dropPluginSkillHooks(runtime, "user", "catalog", "demo");

    // assert
    assert.deepStrictEqual(changes, [
      { kind: "removed", scope: "user", marketplace: "catalog", plugin: "demo" },
    ]);
    assert.deepStrictEqual(Array.from(runtime.skillHookShares.values()), kept);
  });

  test("D-RG10-02: counts the drop of a plugin that has no skill share", () => {
    // arrange
    const runtime = countingRuntime([]);

    const changes: SkillHookChange[] = [];
    runtime.skillHookChanges.listen((change) => changes.push(change));

    // act
    dropPluginSkillHooks(runtime, "user", "catalog", "demo");

    // assert
    assert.deepStrictEqual(changes, [
      { kind: "removed", scope: "user", marketplace: "catalog", plugin: "demo" },
    ]);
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

const ONCE_HOOKS = {
  PreToolUse: [
    {
      matcher: "Bash",
      hooks: [
        { type: "command", command: "setup", once: true },
        { type: "command", command: "guard" },
      ],
    },
  ],
};

/** A runtime whose routing holds a plugin hook and the started share of `review`. */
function startedOnceRuntime(hooks: unknown = ONCE_HOOKS): {
  readonly runtime: HooksRuntime;
  readonly routing: ReturnType<typeof createHooksRouting>;
} {
  const runtime = createHooksRuntime();
  const routing = createHooksRouting(runtime, {
    readHooksJson: () => Promise.reject(new Error("no hooks file is read")),
  });
  routing.startSkillHooks(skillInput({ hooks }));
  runtime.setRoutingBucket("PreToolUse", [pluginOnceEntry(), ...preToolUse(runtime)]);
  return { runtime, routing };
}

function pluginOnceEntry(): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId: "demo",
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "plugin-setup", once: true },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

function preToolUse(runtime: HooksRuntime): readonly RoutingEntry[] {
  return runtime.getRoutingBucket("PreToolUse");
}

function routedHook(runtime: HooksRuntime, command: string): RoutingEntry {
  const entry = preToolUse(runtime).find((routed) => routed.handlerDecl.command === command);
  if (entry === undefined) {
    throw new Error(`no routed hook runs ${command}`);
  }

  return entry;
}

function routedCommands(runtime: HooksRuntime): unknown[] {
  return preToolUse(runtime).map((entry) => [entry.handlerDecl.command, entry.origin]);
}

function spentSlots(runtime: HooksRuntime): unknown[] {
  return Array.from(runtime.skillHookShares.values(), (share) => [
    share.skill,
    share.start,
    Array.from(share.spent),
  ]);
}

const SKILL_SETUP = { kind: "skill", skill: "review", start: 1, group: 0, handler: 0 } as const;
const SKILL_GUARD = { kind: "skill", skill: "review", start: 1, group: 0, handler: 1 } as const;

describe("spendOnceHooks", () => {
  test("a successful Stop spends only the skill's implicit single-use prompt until its next start", () => {
    // arrange
    const prompt = { type: "prompt", prompt: "Check" };
    const persistent = { ...prompt, once: false };
    const command = { type: "command", command: "finish" };
    const hooks = { Stop: [{ hooks: [prompt, persistent, command] }] };
    const { runtime, routing } = startedOnceRuntime(hooks);
    const plugin = { ...pluginOnceEntry(), claudeEvent: "Stop", handlerDecl: prompt } as const;
    const stops = (): readonly RoutingEntry[] => runtime.getRoutingBucket("Stop");
    runtime.setRoutingBucket("Stop", [plugin, ...stops()]);

    // act
    for (const hook of stops()) {
      spendOnceHooks(runtime, hook);
    }

    const remaining = stops().map((hook) => [hook.origin.kind, hook.handlerDecl]);
    routing.startSkillHooks(skillInput({ hooks }));

    // assert
    assert.deepStrictEqual(remaining, [
      ["plugin", prompt],
      ["skill", persistent],
      ["skill", command],
    ]);
    assert.deepStrictEqual(
      stops()
        .filter((hook) => hook.origin.kind === "skill")
        .map((hook) => hook.handlerDecl),
      [prompt, persistent, command],
    );
  });

  test("a skill prompt on PreToolUse keeps checking after success without once", () => {
    // arrange
    const prompt = { type: "prompt", prompt: "Check" };
    const { runtime } = startedOnceRuntime({ PreToolUse: [{ hooks: [prompt] }] });

    // act
    for (const hook of preToolUse(runtime)) {
      spendOnceHooks(runtime, hook);
    }

    // assert
    assert.deepStrictEqual(
      preToolUse(runtime).map((hook) => hook.handlerDecl),
      [pluginOnceEntry().handlerDecl, prompt],
    );
  });

  test("reports a spent slot only once", () => {
    // arrange
    const { runtime } = startedOnceRuntime();
    const setup = routedHook(runtime, "setup");
    const changes: SkillHookChange[] = [];
    runtime.skillHookChanges.listen((change) => changes.push(change));

    // act
    spendOnceHooks(runtime, setup);
    spendOnceHooks(runtime, setup);

    // assert
    assert.deepStrictEqual(changes, [
      {
        kind: "spent",
        scope: "user",
        marketplace: "catalog",
        plugin: "demo",
        skill: "review",
        event: "PreToolUse",
        group: 0,
        handler: 0,
      },
    ]);
  });

  test("D-RG10-03: spends the slot of a skill's once hook and takes only its entry out of the bucket", () => {
    // arrange
    const { runtime, routing } = startedOnceRuntime();
    routing.startSkillHooks(skillInput({ skill: "audit", hooks: ONCE_HOOKS }));
    runtime.setRoutingBucket("PreToolUse", [
      pluginOnceEntry(),
      routedHook(runtime, "setup"),
      routedHook(runtime, "guard"),
    ]);

    // act
    spendOnceHooks(runtime, routedHook(runtime, "setup"));

    // assert
    assert.deepStrictEqual(routedCommands(runtime), [
      ["plugin-setup", PLUGIN_HOOK_ORIGIN],
      ["guard", SKILL_GUARD],
    ]);
    assert.deepStrictEqual(spentSlots(runtime), [
      ["review", 1, ["PreToolUse|0|0"]],
      ["audit", 2, []],
    ]);
  });

  test("D-RG10-03: keeps the spent slots of the share when it spends another", () => {
    // arrange
    const hooks = {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [
            { type: "command", command: "setup", once: true },
            { type: "command", command: "seed", once: true },
          ],
        },
      ],
    };
    const { runtime } = startedOnceRuntime(hooks);
    spendOnceHooks(runtime, routedHook(runtime, "setup"));

    // act
    spendOnceHooks(runtime, routedHook(runtime, "seed"));

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [
      ["review", 1, ["PreToolUse|0|0", "PreToolUse|0|1"]],
    ]);
    assert.deepStrictEqual(routedCommands(runtime), [["plugin-setup", PLUGIN_HOOK_ORIGIN]]);
  });

  for (const { title, entryOf } of [
    {
      title: "a skill hook without once",
      entryOf: (runtime: HooksRuntime): RoutingEntry => routedHook(runtime, "guard"),
    },
    {
      title: "a skill hook whose once is the text true",
      entryOf: (runtime: HooksRuntime): RoutingEntry => ({
        ...routedHook(runtime, "setup"),
        handlerDecl: { type: "command", command: "setup", once: "true" },
      }),
    },
    {
      title: "a plugin hook with once (D-CF5-17)",
      entryOf: (runtime: HooksRuntime): RoutingEntry => routedHook(runtime, "plugin-setup"),
    },
  ]) {
    test(`D-RG10-03: spends nothing for ${title}`, () => {
      // arrange
      const { runtime } = startedOnceRuntime();
      const bucket = preToolUse(runtime);

      // act
      spendOnceHooks(runtime, entryOf(runtime));

      // assert
      assert.deepStrictEqual(preToolUse(runtime), bucket);
      assert.deepStrictEqual(spentSlots(runtime), [["review", 1, []]]);
    });
  }

  test("D-RG10-03: a run of an earlier start leaves a later start of the skill armed", () => {
    // arrange
    const { runtime, routing } = startedOnceRuntime();
    const earlier = routedHook(runtime, "setup");
    routing.startSkillHooks(skillInput({ hooks: ONCE_HOOKS }));
    const bucket = preToolUse(runtime);

    // act
    spendOnceHooks(runtime, earlier);

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [["review", 2, []]]);
    assert.deepStrictEqual(preToolUse(runtime), bucket);
    assert.deepStrictEqual(routedCommands(runtime), [
      ["setup", { ...SKILL_SETUP, start: 2 }],
      ["guard", { ...SKILL_GUARD, start: 2 }],
    ]);
  });

  test("D-RG10-03: a run that ends after the plugin's shares were dropped and the skill started again spends nothing", () => {
    // arrange
    const { runtime, routing } = startedOnceRuntime();
    const earlier = routedHook(runtime, "setup");
    routing.removePluginConfigFromCache("user", "catalog", "demo");
    routing.startSkillHooks(skillInput({ hooks: ONCE_HOOKS, drops: runtime.pluginHookDrops() }));
    const bucket = preToolUse(runtime);

    // act
    spendOnceHooks(runtime, earlier);

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [["review", 2, []]]);
    assert.deepStrictEqual(preToolUse(runtime), bucket);
  });

  test("D-RG10-03: a run whose share is gone spends nothing", () => {
    // arrange
    const { runtime, routing } = startedOnceRuntime();
    const earlier = routedHook(runtime, "setup");
    routing.endSkillHooks("user", "review");
    runtime.setRoutingBucket("PreToolUse", [earlier]);

    // act
    spendOnceHooks(runtime, earlier);

    // assert
    assert.deepStrictEqual(Array.from(runtime.skillHookShares), []);
    assert.deepStrictEqual(routedCommands(runtime), [["setup", SKILL_SETUP]]);
  });

  test("D-RG10-03: a slot that is spent already changes nothing", () => {
    // arrange
    const { runtime } = startedOnceRuntime();
    const setup = routedHook(runtime, "setup");
    spendOnceHooks(runtime, setup);
    const share = Array.from(runtime.skillHookShares.values())[0];
    runtime.setRoutingBucket("PreToolUse", [setup]);

    // act
    spendOnceHooks(runtime, setup);

    // assert
    assert.strictEqual(Array.from(runtime.skillHookShares.values())[0], share);
    assert.deepStrictEqual(routedCommands(runtime), [["setup", SKILL_SETUP]]);
  });

  test("D-CF5-10: spends the once copies of a merged entry and not the copy that its own fields describe", () => {
    // arrange
    const { runtime } = startedOnceRuntime();
    const merged = {
      ...routedHook(runtime, "guard"),
      handlerDecl: { type: "command", command: "guard", once: true },
      onceCopies: [SKILL_SETUP],
    };

    // act
    spendOnceHooks(runtime, merged);

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [["review", 1, ["PreToolUse|0|0"]]]);
    assert.deepStrictEqual(routedCommands(runtime), [
      ["plugin-setup", PLUGIN_HOOK_ORIGIN],
      ["guard", SKILL_GUARD],
    ]);
  });

  test("D-CF5-10: spends the once copy of each skill that a merged entry records", () => {
    // arrange
    const { runtime, routing } = startedOnceRuntime();
    routing.startSkillHooks(skillInput({ skill: "audit", hooks: ONCE_HOOKS }));
    const auditSetup = { ...SKILL_SETUP, skill: "audit", start: 2 };
    const merged = { ...routedHook(runtime, "setup"), onceCopies: [SKILL_SETUP, auditSetup] };

    // act
    spendOnceHooks(runtime, merged);

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [
      ["review", 1, ["PreToolUse|0|0"]],
      ["audit", 2, ["PreToolUse|0|0"]],
    ]);
    assert.deepStrictEqual(routedCommands(runtime), [
      ["guard", SKILL_GUARD],
      ["guard", { ...SKILL_GUARD, skill: "audit", start: 2 }],
    ]);
  });

  test("D-CF5-10: spends each once copy in its own share when the copies come from two installs of the plugin", () => {
    // arrange
    const { runtime, routing } = startedOnceRuntime();
    routing.startSkillHooks(skillInput({ marketplace: "mirror", hooks: ONCE_HOOKS }));
    const mirrorSetup = { ...SKILL_SETUP, start: 2 };
    const merged = { ...routedHook(runtime, "setup"), onceCopies: [SKILL_SETUP, mirrorSetup] };

    // act
    spendOnceHooks(runtime, merged);

    // assert
    assert.deepStrictEqual(spentSlots(runtime), [
      ["review", 1, ["PreToolUse|0|0"]],
      ["review", 2, ["PreToolUse|0|0"]],
    ]);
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
