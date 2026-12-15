import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { canonicalModelName } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts";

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
