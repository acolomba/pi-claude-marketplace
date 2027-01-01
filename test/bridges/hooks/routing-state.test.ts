// test/bridges/hooks/routing-state.test.ts
//
// Tests whose SUBJECT is the routing-state module itself, sitting next to the
// module they exercise. Tests that merely USE `currentEpoch` or
// `getRoutingBucket` while asserting event-router behaviour stay in
// event-router.test.ts -- they are testing that module's public interface and
// these are helpers.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PLUGIN_HOOK_ORIGIN,
  createRoutingStateOperations,
  PROMPT_CONTEXT_EVENTS,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type {
  CacheEntry,
  RoutingEntry,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";

test("reports zero and exact successive epoch values", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());

  // act
  const epochs = [
    routingState.currentEpoch(),
    routingState.bumpEpoch(),
    routingState.currentEpoch(),
    routingState.bumpEpoch(),
    routingState.currentEpoch(),
  ];

  // assert
  assert.deepStrictEqual(epochs, [0, 1, 1, 2, 2]);
});

test("a fresh runtime begins at zero without changing an advanced peer", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const firstEpoch = routingState.bumpEpoch();
  const secondEpoch = routingState.bumpEpoch();

  // act
  const freshState = createRoutingStateOperations(createHooksRuntime());
  const freshValue = freshState.currentEpoch();
  const retainedValue = routingState.currentEpoch();

  // assert
  assert.deepStrictEqual(
    { firstEpoch, secondEpoch, freshValue, retainedValue },
    { firstEpoch: 1, secondEpoch: 2, freshValue: 0, retainedValue: 2 },
  );
});

test("names the prompt events whose context the buffer carries, in the order of their parts (D-PG6-20)", () => {
  // act
  const events = [...PROMPT_CONTEXT_EVENTS];

  // assert
  assert.deepStrictEqual(events, ["UserPromptSubmit", "UserPromptExpansion"]);
});

test("reads a missing parsed config without creating a cache entry", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const missingKey = "project\u0000catalog\u0000missing-plugin";

  // act
  const missingEntry = routingState.parsedConfigEntries().get(missingKey);
  const cacheEntries = Array.from(routingState.parsedConfigEntries());

  // assert
  assert.deepStrictEqual(
    { missingEntry, cacheEntries },
    { missingEntry: undefined, cacheEntries: [] },
  );
});

test("D-PG10-10 sets and stably reads a complete parsed config with its options", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const cacheKey = "user\u0000catalog-alpha\u0000plugin-alpha";
  const options = resolveOptions({
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  });
  const cacheEntry = {
    scope: "user",
    marketplace: "catalog-alpha",
    pluginId: "plugin-alpha",
    prefix: "plugin-alpha",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-alpha/plugin-alpha"),
    config: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [{ type: "command", command: "echo alpha" }],
        },
      ],
    },
    ifPredicates: new Map([["PreToolUse|0|0", { kind: "match-all" }]]),
    options,
  } satisfies CacheEntry;
  const expectedEntry = {
    scope: "user",
    marketplace: "catalog-alpha",
    pluginId: "plugin-alpha",
    prefix: "plugin-alpha",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-alpha/plugin-alpha"),
    config: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [{ type: "command", command: "echo alpha" }],
        },
      ],
    },
    ifPredicates: new Map([["PreToolUse|0|0", { kind: "match-all" }]]),
    options: resolveOptions({
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    }),
  } satisfies CacheEntry;

  // act
  routingState.setParsedConfig(cacheKey, cacheEntry);
  const firstRead = routingState.parsedConfigEntries().get(cacheKey);
  const secondRead = routingState.parsedConfigEntries().get(cacheKey);
  const cacheEntries = Array.from(routingState.parsedConfigEntries());

  // assert
  assert.deepStrictEqual(firstRead, expectedEntry);
  assert.deepStrictEqual(secondRead, expectedEntry);
  assert.deepStrictEqual(cacheEntries, [[cacheKey, expectedEntry]]);
});

test("overwrites a parsed config under the same cache key", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const cacheKey = "project\u0000catalog-beta\u0000plugin-beta";
  const initialEntry = {
    scope: "project",
    marketplace: "catalog-beta",
    pluginId: "plugin-beta",
    prefix: "plugin-beta",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-beta/plugin-beta-v1"),
    config: {
      SessionStart: [
        {
          matcher: "startup",
          hooks: [{ type: "command", command: "echo version-one" }],
        },
      ],
    },
    ifPredicates: new Map([["SessionStart|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;
  const replacementEntry = {
    scope: "project",
    marketplace: "catalog-beta",
    pluginId: "plugin-beta",
    prefix: "plugin-beta",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-beta/plugin-beta-v2"),
    config: {
      SessionEnd: [
        {
          hooks: [{ type: "command", command: "echo version-two" }],
        },
      ],
    },
    ifPredicates: new Map([["SessionEnd|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;
  const expectedEntry = {
    scope: "project",
    marketplace: "catalog-beta",
    pluginId: "plugin-beta",
    prefix: "plugin-beta",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-beta/plugin-beta-v2"),
    config: {
      SessionEnd: [
        {
          hooks: [{ type: "command", command: "echo version-two" }],
        },
      ],
    },
    ifPredicates: new Map([["SessionEnd|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;

  // act
  routingState.setParsedConfig(cacheKey, initialEntry);
  routingState.setParsedConfig(cacheKey, replacementEntry);
  const cacheEntries = Array.from(routingState.parsedConfigEntries());

  // assert
  assert.deepStrictEqual(cacheEntries, [[cacheKey, expectedEntry]]);
});

test("deletes a parsed config and keeps it absent after a repeated delete", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const cacheKey = "user\u0000catalog-gamma\u0000plugin-gamma";
  const cacheEntry = {
    scope: "user",
    marketplace: "catalog-gamma",
    pluginId: "plugin-gamma",
    prefix: "plugin-gamma",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-gamma/plugin-gamma"),
    config: {
      PostCompact: [
        {
          hooks: [{ type: "command", command: "echo compacted" }],
        },
      ],
    },
    ifPredicates: new Map([["PostCompact|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;

  routingState.setParsedConfig(cacheKey, cacheEntry);

  // act
  routingState.deleteParsedConfig(cacheKey);
  const firstReadAfterDelete = routingState.parsedConfigEntries().get(cacheKey);
  routingState.deleteParsedConfig(cacheKey);
  const secondReadAfterDelete = routingState.parsedConfigEntries().get(cacheKey);
  const cacheEntries = Array.from(routingState.parsedConfigEntries());

  // assert
  assert.deepStrictEqual(
    { firstReadAfterDelete, secondReadAfterDelete, cacheEntries },
    { firstReadAfterDelete: undefined, secondReadAfterDelete: undefined, cacheEntries: [] },
  );
});

test("returns an empty bucket and an empty routing table by default", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());

  // act
  const preToolUseBucket = routingState.getRoutingBucket("PreToolUse");
  const routingEntries = Array.from(routingState.routingTableEntries());

  // assert
  assert.deepStrictEqual(
    { preToolUseBucket, routingEntries },
    { preToolUseBucket: [], routingEntries: [] },
  );
});

test("sets and stably reads routing entries in per-bucket order", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const firstEntry = {
    scope: "user",
    marketplace: "catalog-alpha",
    pluginId: "plugin-alpha",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-alpha/plugin-alpha"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo alpha" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const secondEntry = {
    scope: "project",
    marketplace: "catalog-beta",
    pluginId: "plugin-beta",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-beta/plugin-beta"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo beta" },
    declarationIndex: 1,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const expectedEntries = [
    {
      scope: "user",
      marketplace: "catalog-alpha",
      pluginId: "plugin-alpha",
      resolvedSource: asAbsolutePluginRoot("/plugins/catalog-alpha/plugin-alpha"),
      claudeEvent: "PreToolUse",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: { type: "command", command: "echo alpha" },
      declarationIndex: 0,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    },
    {
      scope: "project",
      marketplace: "catalog-beta",
      pluginId: "plugin-beta",
      resolvedSource: asAbsolutePluginRoot("/plugins/catalog-beta/plugin-beta"),
      claudeEvent: "PreToolUse",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: { type: "command", command: "echo beta" },
      declarationIndex: 1,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    },
  ] satisfies ReadonlyArray<RoutingEntry>;

  // act
  routingState.setRoutingBucket("PreToolUse", [firstEntry, secondEntry]);
  const firstRead = routingState.getRoutingBucket("PreToolUse");
  const secondRead = routingState.getRoutingBucket("PreToolUse");

  // assert
  assert.deepStrictEqual(firstRead, expectedEntries);
  assert.deepStrictEqual(secondRead, expectedEntries);
});

test("replaces a routing bucket without retaining earlier entries", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const initialEntry = {
    scope: "user",
    marketplace: "catalog-initial",
    pluginId: "plugin-initial",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-initial/plugin-initial"),
    claudeEvent: "SessionEnd",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo initial" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const replacementEntry = {
    scope: "project",
    marketplace: "catalog-replacement",
    pluginId: "plugin-replacement",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-replacement/plugin-replacement"),
    claudeEvent: "SessionEnd",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo replacement" },
    declarationIndex: 4,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const expectedEntries = [
    {
      scope: "project",
      marketplace: "catalog-replacement",
      pluginId: "plugin-replacement",
      resolvedSource: asAbsolutePluginRoot("/plugins/catalog-replacement/plugin-replacement"),
      claudeEvent: "SessionEnd",
      matcher: { kind: "match-all" },
      rawMatcher: "",
      handlerDecl: { type: "command", command: "echo replacement" },
      declarationIndex: 4,
      origin: PLUGIN_HOOK_ORIGIN,
      ifPredicate: { kind: "match-all" },
      options: resolveOptions(undefined),
    },
  ] satisfies ReadonlyArray<RoutingEntry>;

  // act
  routingState.setRoutingBucket("SessionEnd", [initialEntry]);
  routingState.setRoutingBucket("SessionEnd", [replacementEntry]);
  const sessionEndBucket = routingState.getRoutingBucket("SessionEnd");
  const routingEntries = Array.from(routingState.routingTableEntries());

  // assert
  assert.deepStrictEqual(sessionEndBucket, expectedEntries);
  assert.deepStrictEqual(routingEntries, [["SessionEnd", expectedEntries]]);
});

test("reads all routing buckets while preserving each bucket's order", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const sessionEndEntry = {
    scope: "project",
    marketplace: "catalog-session",
    pluginId: "plugin-session",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-session/plugin-session"),
    claudeEvent: "SessionEnd",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo session" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const firstPreToolEntry = {
    scope: "user",
    marketplace: "catalog-tools",
    pluginId: "plugin-tool-one",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-tools/plugin-tool-one"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo tool-one" },
    declarationIndex: 2,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const secondPreToolEntry = {
    scope: "project",
    marketplace: "catalog-tools",
    pluginId: "plugin-tool-two",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-tools/plugin-tool-two"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo tool-two" },
    declarationIndex: 3,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
  const expectedRoutingEntries = new Map<"SessionEnd" | "PreToolUse", ReadonlyArray<RoutingEntry>>([
    [
      "SessionEnd",
      [
        {
          scope: "project",
          marketplace: "catalog-session",
          pluginId: "plugin-session",
          resolvedSource: asAbsolutePluginRoot("/plugins/catalog-session/plugin-session"),
          claudeEvent: "SessionEnd",
          matcher: { kind: "match-all" },
          rawMatcher: "",
          handlerDecl: { type: "command", command: "echo session" },
          declarationIndex: 0,
          origin: PLUGIN_HOOK_ORIGIN,
          ifPredicate: { kind: "match-all" },
          options: resolveOptions(undefined),
        },
      ],
    ],
    [
      "PreToolUse",
      [
        {
          scope: "user",
          marketplace: "catalog-tools",
          pluginId: "plugin-tool-one",
          resolvedSource: asAbsolutePluginRoot("/plugins/catalog-tools/plugin-tool-one"),
          claudeEvent: "PreToolUse",
          matcher: { kind: "match-all" },
          rawMatcher: "",
          handlerDecl: { type: "command", command: "echo tool-one" },
          declarationIndex: 2,
          origin: PLUGIN_HOOK_ORIGIN,
          ifPredicate: { kind: "match-all" },
          options: resolveOptions(undefined),
        },
        {
          scope: "project",
          marketplace: "catalog-tools",
          pluginId: "plugin-tool-two",
          resolvedSource: asAbsolutePluginRoot("/plugins/catalog-tools/plugin-tool-two"),
          claudeEvent: "PreToolUse",
          matcher: { kind: "match-all" },
          rawMatcher: "",
          handlerDecl: { type: "command", command: "echo tool-two" },
          declarationIndex: 3,
          origin: PLUGIN_HOOK_ORIGIN,
          ifPredicate: { kind: "match-all" },
          options: resolveOptions(undefined),
        },
      ],
    ],
  ]);

  // act
  routingState.setRoutingBucket("SessionEnd", [sessionEndEntry]);
  routingState.setRoutingBucket("PreToolUse", [firstPreToolEntry, secondPreToolEntry]);
  const firstRead = routingState.routingTableEntries();
  const secondRead = routingState.routingTableEntries();

  // assert
  assert.deepStrictEqual(firstRead, expectedRoutingEntries);
  assert.deepStrictEqual(secondRead, expectedRoutingEntries);
});

test("a fresh runtime starts empty without clearing a populated peer", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const cacheKey = "project\u0000catalog-reset\u0000plugin-reset";
  const cacheEntry = {
    scope: "project",
    marketplace: "catalog-reset",
    pluginId: "plugin-reset",
    prefix: "plugin-reset",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-reset/plugin-reset"),
    config: {
      PreToolUse: [
        {
          hooks: [{ type: "command", command: "echo reset" }],
        },
      ],
    },
    ifPredicates: new Map([["PreToolUse|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;
  const routingEntry = {
    scope: "project",
    marketplace: "catalog-reset",
    pluginId: "plugin-reset",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-reset/plugin-reset"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo reset" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;

  routingState.setParsedConfig(cacheKey, cacheEntry);
  routingState.setRoutingBucket("PreToolUse", [routingEntry]);
  routingState.bumpEpoch();

  // act
  const stateBeforeReset = {
    epoch: routingState.currentEpoch(),
    parsedKeys: Array.from(routingState.parsedConfigEntries().keys()),
    routingEvents: Array.from(routingState.routingTableEntries().keys()),
    routedPluginIds: routingState.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
  };
  const freshState = createRoutingStateOperations(createHooksRuntime());
  const stateFromFreshRuntime = {
    epoch: freshState.currentEpoch(),
    parsedKeys: Array.from(freshState.parsedConfigEntries().keys()),
    routingEvents: Array.from(freshState.routingTableEntries().keys()),
    routedPluginIds: freshState.getRoutingBucket("PreToolUse").map((entry) => entry.pluginId),
  };

  // assert
  assert.deepStrictEqual(stateBeforeReset, {
    epoch: 1,
    parsedKeys: [cacheKey],
    routingEvents: ["PreToolUse"],
    routedPluginIds: ["plugin-reset"],
  });
  assert.deepStrictEqual(stateFromFreshRuntime, {
    epoch: 0,
    parsedKeys: [],
    routingEvents: [],
    routedPluginIds: [],
  });
});

test("binds routing operations to one required runtime instance", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const runtime = createHooksRuntime();
  const operations = createRoutingStateOperations(runtime);
  const cacheKey = "project\u0000catalog-bound\u0000plugin-bound";
  const cacheEntry = {
    scope: "project",
    marketplace: "catalog-bound",
    pluginId: "plugin-bound",
    prefix: "plugin-bound",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-bound/plugin-bound"),
    config: {
      PreToolUse: [
        {
          hooks: [{ type: "command", command: "echo bound" }],
        },
      ],
    },
    ifPredicates: new Map([["PreToolUse|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;
  const route = {
    scope: "project",
    marketplace: "catalog-bound",
    pluginId: "plugin-bound",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-bound/plugin-bound"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: "echo bound" },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;

  // act
  operations.setParsedConfig(cacheKey, cacheEntry);
  operations.setRoutingBucket("PreToolUse", [route]);
  const explicitEpoch = operations.bumpEpoch();
  routingState.setParsedConfig(cacheKey, cacheEntry);
  routingState.setRoutingBucket("PreToolUse", [route]);
  const transitionEpoch = routingState.bumpEpoch();
  const explicitState = {
    epoch: operations.currentEpoch(),
    parsed: Array.from(operations.parsedConfigEntries()),
    routes: Array.from(operations.routingTableEntries()),
  };
  const transitionState = {
    epoch: routingState.currentEpoch(),
    parsed: Array.from(routingState.parsedConfigEntries()),
    routes: Array.from(routingState.routingTableEntries()),
  };
  operations.deleteParsedConfig(cacheKey);
  operations.setRoutingBucket("PreToolUse", []);
  operations.bumpEpoch();

  // assert
  assert.strictEqual(explicitEpoch, 1);
  assert.strictEqual(transitionEpoch, 1);
  assert.deepStrictEqual(explicitState, transitionState);
  assert.deepStrictEqual(
    {
      epoch: routingState.currentEpoch(),
      parsed: Array.from(routingState.parsedConfigEntries()),
      routes: Array.from(routingState.routingTableEntries()),
    },
    transitionState,
  );
});

test("advancing generation preserves the runtime's other routing state", () => {
  // arrange
  const routingState = createRoutingStateOperations(createHooksRuntime());
  const cacheKey = "user\u0000catalog-preserved\u0000plugin-preserved";
  const cacheEntry = {
    scope: "user",
    marketplace: "catalog-preserved",
    pluginId: "plugin-preserved",
    prefix: "plugin-preserved",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/plugins/catalog-preserved/plugin-preserved"),
    config: {},
    ifPredicates: new Map(),
    options: resolveOptions(undefined),
  } satisfies CacheEntry;
  routingState.setParsedConfig(cacheKey, cacheEntry);
  routingState.setRoutingBucket("SessionEnd", []);
  routingState.bumpEpoch();

  // act
  const advancedEpoch = routingState.bumpEpoch();

  // assert
  assert.strictEqual(advancedEpoch, 2);
  assert.strictEqual(routingState.currentEpoch(), 2);
  assert.deepStrictEqual(Array.from(routingState.parsedConfigEntries()), [[cacheKey, cacheEntry]]);
  assert.deepStrictEqual(Array.from(routingState.routingTableEntries()), [["SessionEnd", []]]);
});

test("D-FCH-04: records the plugins that a scope lists with hooks on the bound runtime", () => {
  // arrange
  const runtime = createHooksRuntime();
  const routingState = createRoutingStateOperations(runtime);

  // act
  routingState.setListedHooks("user", ["user\0fixtures\0guard"]);

  // assert
  assert.deepStrictEqual(
    [runtime.hooksRemoved("user\0fixtures\0guard"), runtime.hooksRemoved("user\0fixtures\0notes")],
    [false, true],
  );
});

test("sets a scope's plugin MCP servers on the bound runtime (D-PG6-07)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const routingState = createRoutingStateOperations(runtime);

  // act
  routingState.setMcpServers("user", [
    {
      builtinServer: "plugin_demo_stub",
      adapterKey: "plugin_demo_stub_",
      server: { name: "plugin:demo:stub", source: "plugin" },
    },
  ]);

  // assert
  assert.deepStrictEqual(
    runtime.mcpServerFor({ piName: "mcp__plugin_demo_stub__echo", builtinServer: undefined }),
    { name: "plugin:demo:stub", source: "plugin" },
  );
});

test("D-RG10-03: keeps the plugin origin a frozen plugin arm", () => {
  // arrange

  // act
  const pluginOrigin: { readonly kind: "plugin" } = PLUGIN_HOOK_ORIGIN;

  // assert
  assert.deepStrictEqual(pluginOrigin, { kind: "plugin" });
  assert.strictEqual(Object.isFrozen(pluginOrigin), true);
});

test("D-RG10-03: binds the skill hook shares and the start counter to the runtime", () => {
  // arrange
  const runtime = createHooksRuntime();
  const routingState = createRoutingStateOperations(runtime);

  // act
  const starts = [routingState.nextSkillHookStart(), runtime.nextSkillHookStart()];

  // assert
  assert.strictEqual(routingState.skillHookChanges, runtime.skillHookChanges);
  assert.strictEqual(routingState.skillHookShares, runtime.skillHookShares);
  assert.deepStrictEqual(starts, [1, 2]);
});

test("D-RG10-02: binds the plugin hook drop count to the runtime", () => {
  // arrange
  const runtime = createHooksRuntime();
  const routingState = createRoutingStateOperations(runtime);

  // act
  routingState.countPluginHookDrop();
  runtime.countPluginHookDrop();

  // assert
  assert.deepStrictEqual([routingState.pluginHookDrops(), runtime.pluginHookDrops()], [2, 2]);
});
