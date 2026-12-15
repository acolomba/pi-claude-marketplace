import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  canonicalModelName,
  matchersMatchingNoModelName,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts";

describe("canonicalModelName", () => {
  for (const [modelId, expected] of [
    ["claude-opus-4-6", "claude-opus-4-6"],
    ["anthropic/claude-opus-4.6:batch", "claude-opus-4-6"],
    ["us.anthropic.claude-opus-4-6-v1", "claude-opus-4-6"],
    ["claude-opus-4@20250514", "claude-opus-4-0"],
    ["claude-sonnet-4-0", "claude-sonnet-4-0"],
    ["claude-haiku-4-5-claude-opus-4-6", "claude-opus-4-6"],
    ["claude-opus-4-60", undefined],
    ["CLAUDE.OPUS.4.6", undefined],
    ["claude-3-opusx", undefined],
    ["my-gateway-model", undefined],
  ] as const) {
    test(`D-RG3-01: folds ${modelId} to ${expected ?? "no name"}`, () => {
      // arrange

      // act
      const name = canonicalModelName(modelId);

      // assert
      assert.strictEqual(name, expected);
    });
  }
});

// Every model id whose name Claude Code 2.1.346 reported, with that name or
// none, grouped by name.
const OBSERVED_NAMES: readonly (readonly [string, string | undefined])[] = [
  ["claude-3-5-haiku-20241022", "claude-3-5-haiku"],
  ["claude-3.5-haiku", "claude-3-5-haiku"],
  ["claude-3-5-haiku-claude-3-haiku", "claude-3-5-haiku"],
  ["claude-3-5-haiku-latest", "claude-3-5-haiku"],
  ["claude-3-haiku-claude-3-5-haiku", "claude-3-5-haiku"],
  ["anthropic/claude-3.5-sonnet", "claude-3-5-sonnet"],
  ["claude-3-5-sonnet-20240620", "claude-3-5-sonnet"],
  ["claude-3-5-sonnet-20241022", "claude-3-5-sonnet"],
  ["claude-3-5-sonnet-20241022-v2:0", "claude-3-5-sonnet"],
  ["claude-3-5-sonnet-latest", "claude-3-5-sonnet"],
  ["claude-3-5-sonnet-v2", "claude-3-5-sonnet"],
  ["anthropic/claude-3.7-sonnet", "claude-3-7-sonnet"],
  ["claude-3-7-sonnet-20250219", "claude-3-7-sonnet"],
  ["claude-3-7-sonnet-latest", "claude-3-7-sonnet"],
  ["claude-3-haiku-20240307", "claude-3-haiku"],
  ["claude-3-opus-latest", "claude-3-opus"],
  ["claude-3-sonnet-20240229", "claude-3-sonnet"],
  ["anthropic/claude-fable-5.1-batch", "claude-fable-5-1"],
  ["anthropic/claude-fable-5.1:batch", "claude-fable-5-1"],
  ["anthropic.claude-fable-5-1", "claude-fable-5-1"],
  ["anthropic/claude-fable-5.1", "claude-fable-5-1"],
  ["claude-fable-5-1", "claude-fable-5-1"],
  ["claude-fable-5.1", "claude-fable-5-1"],
  ["global.anthropic.claude-fable-5-1", "claude-fable-5-1"],
  ["us.anthropic.claude-fable-5-1", "claude-fable-5-1"],
  ["anthropic/claude-fable-5.2-batch", "claude-fable-5-2"],
  ["anthropic/claude-fable-5.2:batch", "claude-fable-5-2"],
  ["anthropic.claude-fable-5-2", "claude-fable-5-2"],
  ["anthropic/claude-fable-5.2", "claude-fable-5-2"],
  ["anthropic/claude-fable-5.2-fast", "claude-fable-5-2"],
  ["claude-fable-5-2", "claude-fable-5-2"],
  ["claude-fable-5.2", "claude-fable-5-2"],
  ["claude-fable-5-2-claude-mythos-5-2", "claude-fable-5-2"],
  ["claude-fable-5-2-claude-opus-5-5", "claude-fable-5-2"],
  ["claude-mythos-5-2-claude-fable-5-2", "claude-fable-5-2"],
  ["claude-opus-5-5-claude-fable-5-2", "claude-fable-5-2"],
  ["global.anthropic.claude-fable-5-2", "claude-fable-5-2"],
  ["us.anthropic.claude-fable-5-2", "claude-fable-5-2"],
  ["anthropic/claude-fable-5-batch", "claude-fable-5"],
  ["anthropic/claude-fable-5:batch", "claude-fable-5"],
  ["anthropic.claude-fable-5", "claude-fable-5"],
  ["anthropic/claude-fable-5", "claude-fable-5"],
  ["claude-fable-5", "claude-fable-5"],
  ["global.anthropic.claude-fable-5", "claude-fable-5"],
  ["us.anthropic.claude-fable-5", "claude-fable-5"],
  ["anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["anthropic/claude-haiku-4.5-batch", "claude-haiku-4-5"],
  ["anthropic/claude-haiku-4.5:batch", "claude-haiku-4-5"],
  ["anthropic/claude-haiku-4.5", "claude-haiku-4-5"],
  ["au.anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["claude-haiku-4-5[1m]", "claude-haiku-4-5"],
  ["claude-haiku-4-5-20251001", "claude-haiku-4-5"],
  ["claude-haiku-4-5", "claude-haiku-4-5"],
  ["claude-haiku-4.5", "claude-haiku-4-5"],
  ["claude-opus-4-9-claude-haiku-4-5", "claude-haiku-4-5"],
  ["eu.anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["global.anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["in.anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["jp.anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["us.anthropic.claude-haiku-4-5-20251001-v1:0", "claude-haiku-4-5"],
  ["anthropic/claude-haiku-5.5-batch", "claude-haiku-5-5"],
  ["anthropic/claude-haiku-5.5:batch", "claude-haiku-5-5"],
  ["anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["anthropic/claude-haiku-5.5", "claude-haiku-5-5"],
  ["au.anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["ca.anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["claude-haiku-5-5", "claude-haiku-5-5"],
  ["claude-haiku-5.5", "claude-haiku-5-5"],
  ["eu.anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["global.anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["jp.anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["us.anthropic.claude-haiku-5-5", "claude-haiku-5-5"],
  ["anthropic/claude-mythos-5.1", "claude-mythos-5-1"],
  ["claude-mythos-5-1", "claude-mythos-5-1"],
  ["anthropic/claude-mythos-5.2", "claude-mythos-5-2"],
  ["claude-mythos-5-2", "claude-mythos-5-2"],
  ["claude-mythos-5-2-claude-opus-5-5", "claude-mythos-5-2"],
  ["claude-opus-5-5-claude-mythos-5-2", "claude-mythos-5-2"],
  ["anthropic/claude-mythos-5", "claude-mythos-5"],
  ["claude-mythos-5", "claude-mythos-5"],
  ["claude-mythos-preview", "claude-mythos-preview"],
  ["claude-opus-4-0-20250514", "claude-opus-4-0"],
  ["claude-opus-4@20250514", "claude-opus-4-0"],
  ["claude-opus-4-20250514-v1:0", "claude-opus-4-0"],
  ["claude-opus-4--6", "claude-opus-4-0"],
  ["claude-opus-4", "claude-opus-4-0"],
  ["claude-opus-4-claude-sonnet-4", "claude-opus-4-0"],
  ["claude-opus-4x", "claude-opus-4-0"],
  ["claude-sonnet-4-claude-opus-4", "claude-opus-4-0"],
  ["anthropic.claude-opus-4-1-20250805-v1:0", "claude-opus-4-1"],
  ["anthropic/claude-opus-4.1:batch", "claude-opus-4-1"],
  ["anthropic/claude-opus-4.1", "claude-opus-4-1"],
  ["claude-opus-4-0-claude-opus-4-1", "claude-opus-4-1"],
  ["claude-opus-4-1234", "claude-opus-4-1"],
  ["claude-opus-4-1-claude-opus-4-0", "claude-opus-4-1"],
  ["claude-opus-4-1x", "claude-opus-4-1"],
  ["us.anthropic.claude-opus-4-1-20250805-v1:0", "claude-opus-4-1"],
  ["anthropic.claude-opus-4-5-20251101-v1:0", "claude-opus-4-5"],
  ["anthropic/claude-opus-4.5-batch", "claude-opus-4-5"],
  ["anthropic/claude-opus-4.5:batch", "claude-opus-4-5"],
  ["anthropic/claude-opus-4.5", "claude-opus-4-5"],
  ["claude-opus-4-5-20251101", "claude-opus-4-5"],
  ["claude-opus-4-5@20251101", "claude-opus-4-5"],
  ["claude-opus-4-5-claude", "claude-opus-4-5"],
  ["claude-opus-4-5", "claude-opus-4-5"],
  ["eu.anthropic.claude-opus-4-5-20251101-v1:0", "claude-opus-4-5"],
  ["global.anthropic.claude-opus-4-5-20251101-v1:0", "claude-opus-4-5"],
  ["us.anthropic.claude-opus-4-5-20251101-v1:0", "claude-opus-4-5"],
  ["9claude-opus-4-6", "claude-opus-4-6"],
  ["a/claude-opus-4-6", "claude-opus-4-6"],
  ["a_claude-opus-4-6", "claude-opus-4-6"],
  ["anthropic/claude-opus-4.6-batch", "claude-opus-4-6"],
  ["anthropic/claude-opus-4.6:batch", "claude-opus-4-6"],
  ["anthropic/claude-opus-4.6", "claude-opus-4-6"],
  ["anthropic.claude-opus-4-6-v1", "claude-opus-4-6"],
  [
    "arn:aws:bedrock:us-east-1:123:inference-profile/us.anthropic.claude-opus-4-6-v1",
    "claude-opus-4-6",
  ],
  ["au.anthropic.claude-opus-4-6-v1", "claude-opus-4-6"],
  ["claude-3-5-haiku-claude-opus-4-6", "claude-opus-4-6"],
  ["claude-3-7-sonnet-claude-opus-4-6", "claude-opus-4-6"],
  ["claude-haiku-4-5-claude-opus-4-60", "claude-opus-4-6"],
  ["claude-haiku-4-5-claude-opus-4-6", "claude-opus-4-6"],
  ["claude-opus-4-5-claude-opus-4-6", "claude-opus-4-6"],
  ["claude-opus-4-60-claude-haiku-4-5", "claude-opus-4-6"],
  ["claude-opus-4-6.0", "claude-opus-4-6"],
  ["claude-opus-4-6-123456789", "claude-opus-4-6"],
  ["claude-opus-4-6-12345678", "claude-opus-4-6"],
  ["claude-opus-4-6-1234567", "claude-opus-4-6"],
  ["claude-opus-4-6 1", "claude-opus-4-6"],
  ["claude-opus-4-6:1", "claude-opus-4-6"],
  ["claude-opus-4-6@1", "claude-opus-4-6"],
  ["claude-opus-4-6_1", "claude-opus-4-6"],
  ["claude-opus-4.6.1", "claude-opus-4-6"],
  ["claude-opus-4-6[1m]", "claude-opus-4-6"],
  ["claude-opus-4-6a", "claude-opus-4-6"],
  ["claude-opus-4-6-claude-haiku-4-5", "claude-opus-4-6"],
  ["claude-opus-4-6-claude-opus-4-5", "claude-opus-4-6"],
  ["claude-opus-4-6", "claude-opus-4-6"],
  ["claude-opus-4.6", "claude-opus-4-6"],
  ["Claude-Opus-4.6", "claude-opus-4-6"],
  ["CLAUDE-OPUS-4-6", "claude-opus-4-6"],
  ["claude-opus-4-6-claude-sonnet-4-6", "claude-opus-4-6"],
  ["claude-opus-4-6-v1", "claude-opus-4-6"],
  ["claude-opus-4-6.x", "claude-opus-4-6"],
  ["claude-opus-4-6@x", "claude-opus-4-6"],
  ["claude-opus-4-6x", "claude-opus-4-6"],
  ["claude-sonnet-4-6-claude-opus-4-6", "claude-opus-4-6"],
  ["eu.anthropic.claude-opus-4-6-v1", "claude-opus-4-6"],
  ["global.anthropic.claude-opus-4-6-v1", "claude-opus-4-6"],
  ["my-claude-opus-4-6", "claude-opus-4-6"],
  ["us.anthropic.claude-opus-4-6-v1", "claude-opus-4-6"],
  ["xclaude-opus-4-6", "claude-opus-4-6"],
  ["anthropic/claude-opus-4.7-batch", "claude-opus-4-7"],
  ["anthropic/claude-opus-4.7:batch", "claude-opus-4-7"],
  ["anthropic.claude-opus-4-7", "claude-opus-4-7"],
  ["anthropic/claude-opus-4.7", "claude-opus-4-7"],
  ["au.anthropic.claude-opus-4-7", "claude-opus-4-7"],
  ["claude-opus-4-7", "claude-opus-4-7"],
  ["eu.anthropic.claude-opus-4-7", "claude-opus-4-7"],
  ["global.anthropic.claude-opus-4-7", "claude-opus-4-7"],
  ["jp.anthropic.claude-opus-4-7", "claude-opus-4-7"],
  ["us.anthropic.claude-opus-4-7", "claude-opus-4-7"],
  ["anthropic/claude-opus-4.8-batch", "claude-opus-4-8"],
  ["anthropic/claude-opus-4.8:batch", "claude-opus-4-8"],
  ["anthropic.claude-opus-4-8", "claude-opus-4-8"],
  ["anthropic/claude-opus-4.8", "claude-opus-4-8"],
  ["anthropic/claude-opus-4.8-fast", "claude-opus-4-8"],
  ["au.anthropic.claude-opus-4-8", "claude-opus-4-8"],
  ["claude-opus-4-8", "claude-opus-4-8"],
  ["claude-opus-4.8", "claude-opus-4-8"],
  ["eu.anthropic.claude-opus-4-8", "claude-opus-4-8"],
  ["global.anthropic.claude-opus-4-8", "claude-opus-4-8"],
  ["jp.anthropic.claude-opus-4-8", "claude-opus-4-8"],
  ["us.anthropic.claude-opus-4-8", "claude-opus-4-8"],
  ["anthropic/claude-opus-5.5-batch", "claude-opus-5-5"],
  ["anthropic/claude-opus-5.5:batch", "claude-opus-5-5"],
  ["anthropic.claude-opus-5-5", "claude-opus-5-5"],
  ["anthropic/claude-opus-5.5", "claude-opus-5-5"],
  ["anthropic/claude-opus-5.5-fast", "claude-opus-5-5"],
  ["au.anthropic.claude-opus-5-5", "claude-opus-5-5"],
  ["claude-opus-5-5-2", "claude-opus-5-5"],
  ["claude-opus-5-5", "claude-opus-5-5"],
  ["claude-opus-5.5", "claude-opus-5-5"],
  ["claude-opus-5-claude-opus-5-5", "claude-opus-5-5"],
  ["eu.anthropic.claude-opus-5-5", "claude-opus-5-5"],
  ["global.anthropic.claude-opus-5-5", "claude-opus-5-5"],
  ["jp.anthropic.claude-opus-5-5", "claude-opus-5-5"],
  ["us.anthropic.claude-opus-5-5", "claude-opus-5-5"],
  ["anthropic/claude-opus-5-batch", "claude-opus-5"],
  ["anthropic/claude-opus-5:batch", "claude-opus-5"],
  ["anthropic/claude-opus-5", "claude-opus-5"],
  ["anthropic/claude-opus-5-fast", "claude-opus-5"],
  ["au.anthropic.claude-opus-5", "claude-opus-5"],
  ["claude-opus-5-2025", "claude-opus-5"],
  ["claude-opus-5-20260101", "claude-opus-5"],
  ["claude-opus-5", "claude-opus-5"],
  ["eu.anthropic.claude-opus-5", "claude-opus-5"],
  ["global.anthropic.claude-opus-5", "claude-opus-5"],
  ["in.anthropic.claude-opus-5", "claude-opus-5"],
  ["us.anthropic.claude-opus-5", "claude-opus-5"],
  ["claude-sonnet-4-0", "claude-sonnet-4-0"],
  ["claude-sonnet-4-20250514", "claude-sonnet-4-0"],
  ["claude-sonnet-4@20250514", "claude-sonnet-4-0"],
  ["claude-sonnet-4", "claude-sonnet-4-0"],
  ["us.anthropic.claude-sonnet-4-20250514-v1:0", "claude-sonnet-4-0"],
  ["anthropic.claude-sonnet-4-5-20250929-v1:0", "claude-sonnet-4-5"],
  ["anthropic/claude-sonnet-4.5", "claude-sonnet-4-5"],
  ["au.anthropic.claude-sonnet-4-5-20250929-v1:0", "claude-sonnet-4-5"],
  ["claude-haiku-4-5-claude-sonnet-4-5", "claude-sonnet-4-5"],
  ["claude-sonnet-4-5[1m]", "claude-sonnet-4-5"],
  ["claude-sonnet-4-5@20250929", "claude-sonnet-4-5"],
  ["claude-sonnet-4-5-claude-haiku-4-5", "claude-sonnet-4-5"],
  ["claude-sonnet-4-5", "claude-sonnet-4-5"],
  ["eu.anthropic.claude-sonnet-4-5-20250929-v1:0", "claude-sonnet-4-5"],
  ["global.anthropic.claude-sonnet-4-5-20250929-v1:0", "claude-sonnet-4-5"],
  ["jp.anthropic.claude-sonnet-4-5-20250929-v1:0", "claude-sonnet-4-5"],
  ["us.anthropic.claude-sonnet-4-5-20250929-v1:0", "claude-sonnet-4-5"],
  ["anthropic/claude-sonnet-4.6-batch", "claude-sonnet-4-6"],
  ["anthropic/claude-sonnet-4.6:batch", "claude-sonnet-4-6"],
  ["anthropic.claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["anthropic/claude-sonnet-4.6", "claude-sonnet-4-6"],
  ["au.anthropic.claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["claude-sonnet-4.6", "claude-sonnet-4-6"],
  ["eu.anthropic.claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["global.anthropic.claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["jp.anthropic.claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["us.anthropic.claude-sonnet-4-6", "claude-sonnet-4-6"],
  ["anthropic/claude-sonnet-5.5-batch", "claude-sonnet-5-5"],
  ["anthropic/claude-sonnet-5.5:batch", "claude-sonnet-5-5"],
  ["anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["anthropic/claude-sonnet-5.5", "claude-sonnet-5-5"],
  ["au.anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["ca.anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["claude-haiku-5-5-claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["claude-sonnet-5.5", "claude-sonnet-5-5"],
  ["claude-sonnet-5-claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["eu.anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["global.anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["jp.anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["us.anthropic.claude-sonnet-5-5", "claude-sonnet-5-5"],
  ["anthropic/claude-sonnet-5-batch", "claude-sonnet-5"],
  ["anthropic/claude-sonnet-5:batch", "claude-sonnet-5"],
  ["anthropic.claude-sonnet-5", "claude-sonnet-5"],
  ["anthropic/claude-sonnet-5", "claude-sonnet-5"],
  ["au.anthropic.claude-sonnet-5", "claude-sonnet-5"],
  ["claude-sonnet-5", "claude-sonnet-5"],
  ["eu.anthropic.claude-sonnet-5", "claude-sonnet-5"],
  ["global.anthropic.claude-sonnet-5", "claude-sonnet-5"],
  ["in.anthropic.claude-sonnet-5", "claude-sonnet-5"],
  ["us.anthropic.claude-sonnet-5", "claude-sonnet-5"],
  ["~anthropic/claude-fable-latest", undefined],
  ["~anthropic/claude-haiku-latest", undefined],
  ["~anthropic/claude-opus-latest", undefined],
  ["~anthropic/claude-sonnet-latest", undefined],
  ["arn:aws:bedrock:us-east-1:123:application-inference-profile/abc", undefined],
  ["claude-2.0", undefined],
  ["claude-2.1", undefined],
  ["claude-3-opusx", undefined],
  ["claude-fable-5-3", undefined],
  ["claude-foo-1-2", undefined],
  ["claude-haiku-3-5", undefined],
  ["claude-haiku-4-6", undefined],
  ["claude-haiku-4", undefined],
  ["claude-haiku-5", undefined],
  ["claude-instant-1.2", undefined],
  ["claude-mythos-5-3", undefined],
  ["claude-mythos-preview-1", undefined],
  ["claude-mythos-preview2", undefined],
  ["claude-opus-40", undefined],
  ["claude-opus-4-0x", undefined],
  ["claude-opus-4-60", undefined],
  ["claude-opus-4-61", undefined],
  ["claude-opus4-6", undefined],
  ["claude_opus_4_6", undefined],
  ["CLAUDE.OPUS.4.6", undefined],
  ["claude-opus-4-9", undefined],
  ["claude-opus-5-1", undefined],
  ["claude-opus-5-55", undefined],
  ["claude-opus-5-9", undefined],
  ["claude-opus-9-9", undefined],
  ["claude-sonnet-3-7", undefined],
  ["claude-sonnet-4-9", undefined],
  ["claude-sonnet-5-1", undefined],
  ["claude-sonnet-5-55", undefined],
  ["claude-sonnet-5-6", undefined],
  ["gpt-5", undefined],
  ["my-gateway-model", undefined],
  ["opus-4-6", undefined],
];

describe("canonicalModelName against the names Claude Code reports", () => {
  test("D-RG3-01: the table holds every observed model id once", () => {
    // arrange
    const ids = OBSERVED_NAMES.map(([modelId]) => modelId);

    // act
    const distinct = new Set(ids).size;

    // assert
    assert.deepStrictEqual({ rows: ids.length, distinct }, { rows: 289, distinct: 289 });
  });

  for (const [modelId, expected] of OBSERVED_NAMES) {
    test(`D-RG3-01: names ${modelId} as Claude Code does`, () => {
      // arrange

      // act
      const name = canonicalModelName(modelId);

      // assert
      assert.strictEqual(name, expected);
    });
  }
});

// A pattern whose test of the names backtracks for longer than any time limit.
const NEVER_ENDS = "(.*.*)*X";

describe("matchersMatchingNoModelName", () => {
  for (const [matcher, expected] of [
    ["", false],
    ["*", false],
    ["claude-opus-4-6", false],
    ["opus|claude-opus-4-6", false],
    ["claude-opus-4-[0-9]", false],
    ["claude-3-haiku", false],
    ["claude-opus-4-0", false],
    ["opus", true],
    ["Claude-Opus-4-6", true],
    ["us.anthropic.claude-opus-4-6-v1", true],
    ["gpt-5.*", true],
    ["claude-(opus", true],
  ] as const) {
    test(`D-RG3-02: ${expected ? "lists" : "leaves out"} the matcher "${matcher}"`, () => {
      // arrange

      // act
      const matchesNone = matchersMatchingNoModelName([matcher]).has(matcher);

      // assert
      assert.strictEqual(matchesNone, expected);
    });
  }

  test("D-RG3-02: a pattern after one that never ends has no verdict and is left out", () => {
    // arrange
    const matchers = [NEVER_ENDS, "gpt-5.*"];

    // act
    const matchesNone = matchersMatchingNoModelName(matchers);

    // assert
    assert.deepStrictEqual([...matchesNone], []);
  });

  test("D-RG3-02: a pattern that matches no name before one that never ends is still listed", () => {
    // arrange
    const matchers = ["gpt-5.*", NEVER_ENDS];

    // act
    const matchesNone = matchersMatchingNoModelName(matchers);

    // assert
    assert.deepStrictEqual([...matchesNone], ["gpt-5.*"]);
  });

  test("D-RG3-02: an exact matcher and an invalid pattern after one that never ends are still listed", () => {
    // arrange
    const matchers = [NEVER_ENDS, "opus", "claude-(opus"];

    // act
    const matchesNone = matchersMatchingNoModelName(matchers);

    // assert
    assert.deepStrictEqual([...matchesNone].sort(), ["claude-(opus", "opus"]);
  });

  test("D-RG3-02: each of many ordinary patterns gets its own verdict", () => {
    // arrange
    const matchers = Array.from({ length: 200 }, (_, index) =>
      index % 2 === 0 ? `gpt-${index}.*` : `^claude-(opus|sonnet)|x${index}`,
    );

    // act
    const matchesNone = matchersMatchingNoModelName(matchers);

    // assert
    assert.deepStrictEqual(
      [...matchesNone],
      matchers.filter((_, index) => index % 2 === 0),
    );
  });

  test("T-03-27: a pattern whose test throws has no verdict, and the patterns around it are still tested", () => {
    // arrange
    const tooLarge = `${"a".repeat(50_000)}.`;
    const matchers = ["gpt-5.*", tooLarge, "claude-opus-4-[0-9]", "gemini-.*"];

    // act
    const matchesNone = matchersMatchingNoModelName(matchers);

    // assert
    assert.deepStrictEqual([...matchesNone], ["gpt-5.*", "gemini-.*"]);
  });
});
