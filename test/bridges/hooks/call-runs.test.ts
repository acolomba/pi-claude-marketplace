import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createCallRuns } from "../../../extensions/pi-claude-marketplace/bridges/hooks/call-runs.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";

const GIVEN = { text: "one" };

function onceEntry(): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId: "demo",
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "*",
    handlerDecl: { type: "command", command: "guard", once: true },
    options: resolveOptions(undefined),
    declarationIndex: 0,
    ifPredicate: { kind: "match-all" },
    origin: PLUGIN_HOOK_ORIGIN,
  };
}

describe("firstGiven", () => {
  for (const { title, first, again, left } of [
    {
      title: "a denial with its reason, and drops its repeated context and message",
      first: { kind: "block", reason: "no", additionalContext: "why", systemMessage: "checked" },
      again: { kind: "block", reason: "no", additionalContext: "why", systemMessage: "checked" },
      left: { kind: "block", reason: "no" },
    },
    {
      title: "a stop",
      first: { kind: "stop", stopReason: "halt" },
      again: { kind: "stop", stopReason: "halt" },
      left: { kind: "stop", stopReason: "halt" },
    },
    {
      title: "another context and another message",
      first: { kind: "noop", additionalContext: "server a", systemMessage: "a" },
      again: { kind: "noop", additionalContext: "server b", systemMessage: "b", succeeded: true },
      left: { kind: "noop", additionalContext: "server b", systemMessage: "b", succeeded: true },
    },
    {
      title: "no repeated failure",
      first: { kind: "noop", failure: { kind: "exit", stderr: "broken" } },
      again: { kind: "noop", failure: { kind: "exit", stderr: "broken" } },
      left: { kind: "noop" },
    },
    {
      title: "no second change of the input",
      first: { kind: "mutate", updatedInput: { text: "[t] one" } },
      again: { kind: "mutate", updatedInput: { text: "[u] one" }, permissionDecision: "allow" },
      left: { kind: "mutate", permissionDecision: "allow" },
    },
    {
      title: "the first change after a run that gave the input back",
      first: { kind: "mutate", updatedInput: { text: "one" } },
      again: { kind: "mutate", updatedInput: { text: "[t] one" } },
      left: { kind: "mutate", updatedInput: { text: "[t] one" } },
    },
    {
      title: "an allowed call for a question that the user answered",
      first: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "sure?" },
      again: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "sure?" },
      left: { kind: "mutate", permissionDecision: "allow" },
    },
    {
      title: "another question",
      first: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "sure?" },
      again: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "delete it?" },
      left: { kind: "mutate", permissionDecision: "ask", permissionDecisionReason: "delete it?" },
    },
  ] satisfies {
    title: string;
    first: HookExecResult;
    again: HookExecResult;
    left: HookExecResult;
  }[]) {
    test(`gives whole on the first run of a hook, and on the next run ${title} (D-PO5-04)`, () => {
      // arrange
      const callRuns = createCallRuns();

      // act
      const outputs = [first, again].map((output) => callRuns.firstGiven("hook", output, GIVEN));

      // assert
      assert.deepStrictEqual(outputs, [first, left]);
    });
  }

  test("gives what another hook gave before (D-PO5-04)", () => {
    // arrange
    const callRuns = createCallRuns();
    const output = {
      kind: "mutate",
      updatedInput: { text: "[t] one" },
      permissionDecision: "ask",
      additionalContext: "why",
    } satisfies HookExecResult;
    callRuns.firstGiven("first", output, GIVEN);

    // act
    const given = callRuns.firstGiven("second", output, GIVEN);

    // assert
    assert.deepStrictEqual(given, output);
  });
});

describe("takeGiven", () => {
  test("gives the arguments of the call for the input that the hooks made of them, and lets each hook change them again (D-PO5-04)", () => {
    // arrange
    const callRuns = createCallRuns();
    const change = { kind: "mutate", updatedInput: { text: "[t] one" } } satisfies HookExecResult;
    callRuns.firstGiven("hook", change, GIVEN);
    callRuns.keepChange(GIVEN, { text: "[t] one" });

    // act
    const taken = callRuns.takeGiven({ text: "[t] one" });

    // assert
    assert.deepStrictEqual(taken, GIVEN);
    assert.deepStrictEqual(callRuns.firstGiven("hook", change, GIVEN), change);
  });

  test("gives nothing for another input, and a hook that changed the call changes it no more (D-PO5-04)", () => {
    // arrange
    const callRuns = createCallRuns();
    const change = { kind: "mutate", updatedInput: { text: "[t] one" } } satisfies HookExecResult;
    callRuns.firstGiven("hook", change, GIVEN);
    callRuns.keepChange(GIVEN, { text: "[t] one" });

    // act
    const taken = callRuns.takeGiven({ text: "two" });

    // assert
    assert.strictEqual(taken, undefined);
    assert.deepStrictEqual(callRuns.firstGiven("hook", change, { text: "two" }), {
      kind: "mutate",
    });
  });

  test("gives nothing when no hook changed the arguments (D-PO5-04)", () => {
    // arrange
    const callRuns = createCallRuns();

    // act
    const taken = callRuns.takeGiven({ text: "one" });

    // assert
    assert.strictEqual(taken, undefined);
  });
});

test("keeps the once hooks that the runs used up (D-PO5-04)", () => {
  // arrange
  const callRuns = createCallRuns();
  const entry = onceEntry();

  // act
  callRuns.keepUsedUp(entry);

  // assert
  assert.deepStrictEqual(callRuns.usedUp, [entry]);
});
