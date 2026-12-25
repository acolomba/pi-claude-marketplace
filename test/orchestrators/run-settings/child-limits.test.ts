import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  clearChildLimits,
  readChildLimits,
  writeChildLimits,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

/** A rule whose JSON list `["<rule>"]` is `bytes` bytes long. */
function ruleOfListSize(bytes: number): string {
  return "x".repeat(bytes - '[""]'.length);
}

describe("writeChildLimits", () => {
  test("D-RG5-07: sets the variable to the JSON list of the rules", () => {
    // arrange
    const env: NodeJS.ProcessEnv = {};

    // act
    const outcome = writeChildLimits(env, ["Write", "Bash(rm *)"]);

    // assert
    assert.deepStrictEqual(
      { outcome, env },
      { outcome: "written", env: { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write","Bash(rm *)"]' } },
    );
  });

  test("D-RG5-07: writes a list of exactly 65,536 bytes", () => {
    // arrange
    const env: NodeJS.ProcessEnv = {};
    const rule = ruleOfListSize(65_536);

    // act
    const outcome = writeChildLimits(env, [rule]);

    // assert
    assert.deepStrictEqual(
      { outcome, value: env.PI_CLAUDE_MARKETPLACE_RUN_SETTINGS },
      { outcome: "written", value: `["${rule}"]` },
    );
  });

  test("D-RG5-07: reports a list over 65,536 bytes as too large and removes the variable", () => {
    // arrange
    const env: NodeJS.ProcessEnv = { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write"]' };

    // act
    const outcome = writeChildLimits(env, [ruleOfListSize(65_537)]);

    // assert
    assert.deepStrictEqual({ outcome, env }, { outcome: "too-large", env: {} });
  });

  test("D-RG5-07: counts the list's size in UTF-8 bytes", () => {
    // arrange
    const env: NodeJS.ProcessEnv = {};

    // act
    const outcome = writeChildLimits(env, ["é".repeat(40_000)]);

    // assert
    assert.deepStrictEqual({ outcome, env }, { outcome: "too-large", env: {} });
  });
});

test("D-RG5-07: clearChildLimits removes the variable and leaves the others", () => {
  // arrange
  const env: NodeJS.ProcessEnv = {
    PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write"]',
    PI_SUBAGENT_CHILD: "1",
  };

  // act
  clearChildLimits(env);

  // assert
  assert.deepStrictEqual(env, { PI_SUBAGENT_CHILD: "1" });
});

describe("readChildLimits", () => {
  for (const { label, env } of [
    { label: "a variable that is not set", env: {} },
    { label: "an empty JSON list", env: { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: "[]" } },
  ]) {
    test(`D-RG5-07: ${label} is no inherited limit`, (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);

      // act
      const limits = readChildLimits(env);

      // assert
      assert.deepStrictEqual(
        { limits, diagnostics },
        { limits: { kind: "none" }, diagnostics: [] },
      );
    });
  }

  for (const { label, value, rules } of [
    {
      label: "a JSON list of rules",
      value: '["Write","Bash(rm *)"]',
      rules: ["Write", "Bash(rm *)"],
    },
    {
      label: "a list of exactly 65,536 bytes",
      value: `["${ruleOfListSize(65_536)}"]`,
      rules: [ruleOfListSize(65_536)],
    },
  ]) {
    test(`D-RG5-07: ${label} gives the inherited rules`, (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);

      // act
      const limits = readChildLimits({ PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: value });

      // assert
      assert.deepStrictEqual(
        { limits, diagnostics },
        { limits: { kind: "rules", rules }, diagnostics: [] },
      );
    });
  }

  for (const { label, value, failure } of [
    {
      label: "a value over 65,536 bytes",
      value: `["${ruleOfListSize(65_537)}"]`,
      failure: "65537 bytes",
    },
    {
      label: "a value over 65,536 UTF-8 bytes",
      value: `["${"é".repeat(40_000)}"]`,
      failure: "80004 bytes",
    },
    { label: "text that is not JSON", value: "not json", failure: "not JSON" },
    { label: "the empty string", value: "", failure: "not JSON" },
    { label: "a JSON object", value: '{"rules":["Write"]}', failure: "not a list" },
    { label: "a JSON list that holds a number", value: '["Write",1]', failure: "not a list" },
    { label: "a JSON string", value: '"Write"', failure: "not a list" },
  ]) {
    test(`D-RG5-04: ${label} is unreadable, with one debug line that names the failure`, (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);

      // act
      const limits = readChildLimits({ PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: value });

      // assert
      assert.deepStrictEqual(
        { limits, diagnostics },
        {
          limits: { kind: "unreadable" },
          diagnostics: [`[run-settings] inherited tool limits cannot be read: ${failure}`],
        },
      );
    });
  }
});
