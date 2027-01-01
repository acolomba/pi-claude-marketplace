import assert from "node:assert/strict";
import { test } from "node:test";

import { createHooksRouting } from "../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import {
  compileIfPredicate,
  MATCH_ALL_IF,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { readHooksJson } from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import {
  PLUGIN_HOOK_ORIGIN,
  createRoutingStateOperations,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { parseHooksConfig } from "../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";

test("parseHooksConfig side-map flows into RoutingEntry predicates in declaration order", () => {
  // arrange
  const runtime = createHooksRuntime();
  const routingState = createRoutingStateOperations(runtime);
  const hooksRouting = createHooksRouting(runtime, { readHooksJson });
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } as const;
  const raw = JSON.stringify({
    PreToolUse: [
      {
        matcher: "",
        hooks: [
          { type: "command", command: "echo bash", if: "Bash(git *)" },
          { type: "command", command: "echo always" },
        ],
      },
      {
        matcher: "Read|Edit",
        hooks: [
          { type: "command", command: "echo path", if: "Read(src/**)" },
          { type: "command", command: "echo mcp", if: "mcp__files__read" },
        ],
      },
    ],
  });
  const resolvedSource = asAbsolutePluginRoot("/workspace/plugin");
  const expectedRows = [
    {
      scope: "project",
      marketplace: "verified-marketplace",
      pluginId: "verified-plugin",
      resolvedSource: "/workspace/plugin",
      claudeEvent: "PreToolUse",
      matcherKind: "match-all",
      rawMatcher: "",
      handlerDecl: { type: "command", command: "echo bash", if: "Bash(git *)" },
      declarationIndex: 0,
      origin: PLUGIN_HOOK_ORIGIN,
      predicateKind: "bash",
    },
    {
      scope: "project",
      marketplace: "verified-marketplace",
      pluginId: "verified-plugin",
      resolvedSource: "/workspace/plugin",
      claudeEvent: "PreToolUse",
      matcherKind: "match-all",
      rawMatcher: "",
      handlerDecl: { type: "command", command: "echo always" },
      declarationIndex: 1,
      origin: PLUGIN_HOOK_ORIGIN,
      predicateKind: "match-all",
    },
    {
      scope: "project",
      marketplace: "verified-marketplace",
      pluginId: "verified-plugin",
      resolvedSource: "/workspace/plugin",
      claudeEvent: "PreToolUse",
      matcherKind: "tool-set",
      rawMatcher: "Read|Edit",
      handlerDecl: { type: "command", command: "echo path", if: "Read(src/**)" },
      declarationIndex: 2,
      origin: PLUGIN_HOOK_ORIGIN,
      predicateKind: "path-tool",
    },
    {
      scope: "project",
      marketplace: "verified-marketplace",
      pluginId: "verified-plugin",
      resolvedSource: "/workspace/plugin",
      claudeEvent: "PreToolUse",
      matcherKind: "tool-set",
      rawMatcher: "Read|Edit",
      handlerDecl: { type: "command", command: "echo mcp", if: "mcp__files__read" },
      declarationIndex: 3,
      origin: PLUGIN_HOOK_ORIGIN,
      predicateKind: "mcp-literal",
    },
  ];

  // act
  const parsed = parseHooksConfig(raw, compileContext, compileIfPredicate);
  if (!parsed.ok) {
    throw new Error(`fixture did not parse: ${parsed.reason}`);
  }

  routingState.setParsedConfig("project\u0000verified-marketplace\u0000verified-plugin", {
    scope: "project",
    marketplace: "verified-marketplace",
    pluginId: "verified-plugin",
    prefix: "verified-plugin",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource,
    config: parsed.value,
    ifPredicates: parsed.ifPredicates,
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  const rows = runtime.getRoutingBucket("PreToolUse");
  const actualRows = rows.map((row) => ({
    scope: row.scope,
    marketplace: row.marketplace,
    pluginId: row.pluginId,
    resolvedSource: row.resolvedSource,
    claudeEvent: row.claudeEvent,
    matcherKind: row.matcher.kind,
    rawMatcher: row.rawMatcher,
    handlerDecl: row.handlerDecl,
    declarationIndex: row.declarationIndex,
    origin: row.origin,
    predicateKind: row.ifPredicate.kind,
  }));

  // assert
  assert.deepStrictEqual(actualRows, expectedRows);
  assert.strictEqual(rows[0]?.ifPredicate, parsed.ifPredicates.get("PreToolUse|0|0"));
  assert.strictEqual(rows[1]?.ifPredicate, MATCH_ALL_IF);
  assert.strictEqual(rows[2]?.ifPredicate, parsed.ifPredicates.get("PreToolUse|1|0"));
  assert.strictEqual(rows[3]?.ifPredicate, parsed.ifPredicates.get("PreToolUse|1|1"));
});

test("D-CF5-23: an if condition on a session event reaches its routing entry as a never-firing predicate", () => {
  // arrange
  const runtime = createHooksRuntime();
  const routingState = createRoutingStateOperations(runtime);
  const hooksRouting = createHooksRouting(runtime, { readHooksJson });
  const compileContext = {
    homedir: "/home/plugin-user",
    cwd: "/workspace/plugin",
    projectRoot: "/workspace/plugin",
  } as const;
  const raw = JSON.stringify({
    SessionStart: [
      {
        matcher: "*",
        hooks: [
          {
            type: "command",
            command: "echo gated",
            if: "Bash(echo *)",
            once: true,
            onFailure: "block",
          },
        ],
      },
    ],
  });

  // act
  const parsed = parseHooksConfig(raw, compileContext, compileIfPredicate);
  if (!parsed.ok) {
    throw new Error(`fixture did not parse: ${parsed.reason}`);
  }

  routingState.setParsedConfig("project\u0000verified-marketplace\u0000verified-plugin", {
    scope: "project",
    marketplace: "verified-marketplace",
    pluginId: "verified-plugin",
    prefix: "verified-plugin",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot("/workspace/plugin"),
    config: parsed.value,
    ifPredicates: parsed.ifPredicates,
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  const rows = runtime.getRoutingBucket("SessionStart").map((row) => ({
    claudeEvent: row.claudeEvent,
    handlerDecl: row.handlerDecl,
    predicate: row.ifPredicate,
  }));

  // assert
  assert.deepStrictEqual(rows, [
    {
      claudeEvent: "SessionStart",
      handlerDecl: {
        type: "command",
        command: "echo gated",
        if: "Bash(echo *)",
        once: true,
        onFailure: "block",
      },
      predicate: { kind: "tool-less-event" },
    },
  ]);
});
