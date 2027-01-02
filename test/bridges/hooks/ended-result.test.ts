import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  endedResult,
  requestFailure,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { HookExitFacts } from "../../../extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";

const SUCCESS = {
  startFailed: false,
  timedOut: false,
  exitCode: 0,
  stdout: "",
  stderr: "",
} satisfies HookExitFacts;

const NOOP = { kind: "noop" } satisfies HookExecResult;

function skillEntry(overrides: Partial<RoutingEntry> = {}): RoutingEntry {
  return {
    scope: "project",
    marketplace: "catalog",
    pluginId: "demo",
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "http", url: "http://local.test/", once: true },
    declarationIndex: 0,
    origin: { kind: "skill", skill: "guard", start: 1, group: 0, handler: 0 },
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
    ...overrides,
  };
}

describe("endedResult", () => {
  test("a pre-switch command or request timeout refuses even without onFailure", () => {
    // arrange
    const entry = skillEntry({ claudeEvent: "PreModelSwitch" });
    const facts = { ...SUCCESS, timedOut: true, exitCode: null };
    const refusal = { kind: "block", reason: "A hook timed out before it could answer." };

    // act
    const command = endedResult(entry, facts, NOOP, undefined);
    const request = requestFailure(entry, facts, {
      kind: "noop",
      failure: { kind: "http", error: "timeout" },
    });

    // assert
    assert.deepStrictEqual(command, refusal);
    assert.deepStrictEqual(request, refusal);
  });

  test("a model switch timeout preserves the configured onFailure explanation", () => {
    // arrange
    const entry = skillEntry({ claudeEvent: "PreModelSwitch" });
    const strict = { kind: "block", reason: "strict timeout" } as const;

    // act
    const result = endedResult(entry, { ...SUCCESS, timedOut: true }, NOOP, strict);

    // assert
    assert.deepStrictEqual(result, strict);
  });

  for (const { answer, ended } of [
    { answer: NOOP, ended: { kind: "noop", succeeded: true } },
    {
      answer: { kind: "mutate", permissionDecision: "allow" },
      ended: { kind: "mutate", permissionDecision: "allow", succeeded: true },
    },
  ] satisfies { answer: HookExecResult; ended: HookExecResult }[]) {
    test(`marks a skill hook's ${answer.kind} as the success that spends it`, () => {
      // arrange
      const entry = skillEntry();

      // act
      const outcome = endedResult(entry, SUCCESS, answer, undefined);

      // assert
      assert.deepStrictEqual(outcome, ended);
    });
  }

  for (const { name, facts, answer, failure } of [
    { name: "a block", answer: { kind: "block", reason: "denied" } },
    { name: "a stop", answer: { kind: "stop", stopReason: "enough" } },
    {
      name: "a failed answer",
      answer: { kind: "noop", failure: { kind: "http", error: "HTTP 500" } },
    },
    { name: "a hook that never started", facts: { startFailed: true }, answer: NOOP },
    { name: "a timeout", facts: { timedOut: true }, answer: NOOP },
    { name: "a nonzero exit", facts: { exitCode: 1 }, answer: NOOP },
    { name: "an onFailure block", answer: NOOP, failure: { kind: "block", reason: "failed" } },
  ] satisfies {
    name: string;
    facts?: Partial<HookExitFacts>;
    answer: HookExecResult;
    failure?: HookExecResult;
  }[]) {
    test(`keeps a skill's hook after ${name}`, () => {
      // arrange
      const entry = skillEntry();
      const settled = failure ?? answer;

      // act
      const outcome = endedResult(entry, { ...SUCCESS, ...facts }, answer, failure);

      // assert
      assert.deepStrictEqual(outcome, settled);
    });
  }

  test("never marks a plugin's own hook", () => {
    // arrange
    const entry = skillEntry({ origin: PLUGIN_HOOK_ORIGIN });

    // act
    const outcome = endedResult(entry, SUCCESS, NOOP, undefined);

    // assert
    assert.deepStrictEqual(outcome, { kind: "noop" });
  });

  test("adds how a PostCompact hook ended beside the mark", () => {
    // arrange
    const entry = skillEntry({ claudeEvent: "PostCompact" });

    // act
    const outcome = endedResult(entry, { ...SUCCESS, stdout: "saved\n" }, NOOP, undefined);

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "noop",
      succeeded: true,
      postCompactRun: { succeeded: true, output: "saved\n" },
    });
  });

  test("reports a PostCompact failure that onFailure turned into a block", () => {
    // arrange
    const entry = skillEntry({ claudeEvent: "PostCompact" });
    const failure = { kind: "block", reason: "failed" } satisfies HookExecResult;

    // act
    const outcome = endedResult(
      entry,
      { ...SUCCESS, exitCode: 1, stderr: "disk full" },
      NOOP,
      failure,
    );

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "block",
      reason: "failed",
      postCompactRun: {
        succeeded: false,
        output: 'failed; blocking because onFailure is "block"\ndisk full',
      },
    });
  });
});

const FAILED_REQUEST = {
  startFailed: true,
  timedOut: false,
  exitCode: null,
  stdout: "",
  stderr: "HTTP 500",
} satisfies HookExitFacts;

const FAILURE = {
  kind: "noop",
  failure: { kind: "http", error: "HTTP 500" },
} satisfies HookExecResult;

const STRICT = { type: "http", url: "http://local.test/", once: true, onFailure: "block" };

describe("requestFailure", () => {
  for (const claudeEvent of [
    "Notification",
    "FileChanged",
    "InstructionsLoaded",
    "StopFailure",
    "SessionEnd",
    "SubagentStart",
    "PostModelSwitch",
    "SessionStart",
  ] as const) {
    test(`never turns a failure on ${claudeEvent} into a block`, () => {
      // arrange
      const entry = skillEntry({ claudeEvent, handlerDecl: STRICT });

      // act
      const outcome = requestFailure(entry, FAILED_REQUEST, FAILURE);

      // assert
      assert.deepStrictEqual(outcome, FAILURE);
    });
  }

  test("blocks another event when the hook sets onFailure block", () => {
    // arrange
    const entry = skillEntry({ handlerDecl: STRICT });

    // act
    const outcome = requestFailure(entry, FAILED_REQUEST, FAILURE);

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "block",
      reason: '[http://local.test/]: failed; blocking because onFailure is "block"\nHTTP 500',
      suppressOriginalPrompt: true,
    });
  });

  test("returns the failure of a hook that lets it pass", () => {
    // arrange
    const entry = skillEntry();

    // act
    const outcome = requestFailure(entry, FAILED_REQUEST, FAILURE);

    // assert
    assert.deepStrictEqual(outcome, FAILURE);
  });

  test("adds a PostCompact failure to the notice", () => {
    // arrange
    const entry = skillEntry({ claudeEvent: "PostCompact" });

    // act
    const outcome = requestFailure(entry, FAILED_REQUEST, FAILURE);

    // assert
    assert.deepStrictEqual(outcome, {
      ...FAILURE,
      postCompactRun: { succeeded: false, output: "HTTP 500" },
    });
  });
});
