import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  hookNameFacts,
  hooksDoNotRun,
  recordedHookNameClaims,
  otherHolderOf,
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

describe("recordedHookNameClaims", () => {
  test("only enabled plugins with hooks in the requested scope claim names", () => {
    // arrange
    const plain = pluginRecord("/plain", true);
    const guard = {
      ...plain,
      manifestName: "tools",
      resources: { ...plain.resources, hooks: ["guard"] },
    };
    const state = stateFor("user", "/market", { plain, guard, off: { ...guard, enabled: false } });

    // act
    const user = recordedHookNameClaims("user", state);
    const project = recordedHookNameClaims("project", state);

    // assert
    assert.deepStrictEqual(user, [
      { scope: "user", prefix: "tools", installedAt: guard.installedAt, key: "guard@catalog" },
    ]);
    assert.deepStrictEqual(project, []);
  });
});

describe("otherHolderOf", () => {
  test("only a waiting plugin has another holder", () => {
    // arrange
    const user = {
      scope: "user",
      key: "guard@catalog",
      prefix: "tools",
      installedAt: "1",
    } as const;
    const claims = [user, { ...user, scope: "project" }] as const;

    // act
    const holder = otherHolderOf(claims, "user", user.key);
    const waiting = otherHolderOf(claims, "project", user.key);
    const unknown = otherHolderOf(claims, "project", "absent@catalog");

    // assert
    assert.strictEqual(holder, undefined);
    assert.strictEqual(waiting, user);
    assert.strictEqual(unknown, undefined);
  });
});

describe("hooksDoNotRun", () => {
  test("escapes control characters in the name and install key", () => {
    // arrange
    const claim = {
      scope: "project",
      prefix: "a\nb",
      key: "c\td@market",
      installedAt: "1",
    } as const;

    // act
    const note = hooksDoNotRun(claim);

    // assert
    assert.strictEqual(
      note,
      'the hooks do not run: "a\\u{a}b" is also the name of c\\u{9}d@market [project], and one plugin per name runs its hooks',
    );
  });
});
