import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  hookNameFacts,
  savedHookNameFacts,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/hook-names.ts";
import { pluginRecord, stateFor } from "../scope-state-seeds.ts";

describe("hookNameFacts", () => {
  test("uses the entry name without a manifest name", () => {
    // arrange
    const record = pluginRecord("/demo", true);

    // act
    const entry = hookNameFacts("demo", record);

    // assert
    assert.deepStrictEqual(entry, { prefix: "demo", installedAt: record.installedAt });
  });
});

describe("savedHookNameFacts", () => {
  test("keeps the manifest name and the original install time", () => {
    // arrange
    const record = { ...pluginRecord("/demo", true), manifestName: "tools" };
    const state = stateFor("user", "/market", { demo: record });

    // act
    const saved = savedHookNameFacts(state, "catalog", "demo");

    // assert
    assert.deepStrictEqual(saved, { prefix: "tools", installedAt: record.installedAt });
  });

  for (const [market, plugin] of [
    ["toString", "demo"],
    ["catalog", "toString"],
  ] as const) {
    test(`rejects an inherited key in ${plugin}@${market}`, () => {
      // arrange
      const state = stateFor("user", "/market", {});

      // act & assert
      assert.throws(() => savedHookNameFacts(state, market, plugin), assert.AssertionError);
    });
  }
});
