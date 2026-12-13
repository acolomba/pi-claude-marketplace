import assert from "node:assert/strict";
import test from "node:test";

import {
  isEarlierReleaseGeneration,
  stateGenerationRemedy,
} from "../../extensions/pi-claude-marketplace/shared/state-generation-remedy.ts";

for (const { found, expected } of [
  { found: "none", expected: true },
  { found: "1", expected: true },
  { found: "2", expected: true },
  { found: "3", expected: true },
  { found: "4", expected: false },
  { found: "5", expected: false },
  { found: "0", expected: false },
  { found: "-1", expected: false },
  { found: "unknown", expected: false },
]) {
  test(`GEN-01: generation ${found} is ${expected ? "" : "not "}one an earlier release wrote`, () => {
    // act
    const earlier = isEarlierReleaseGeneration(found);

    // assert
    assert.strictEqual(earlier, expected);
  });
}

for (const { name, found, scope, expected } of [
  {
    name: "names the scope's reset for an earlier release's generation",
    found: "3",
    scope: "project",
    expected: "Run /claude:plugin reset --scope project --keep-data to rebuild it.",
  },
  {
    name: "names the reset of both scopes when no scope is given",
    found: "none",
    scope: undefined,
    expected: "Run /claude:plugin reset --keep-data to rebuild it.",
  },
  {
    name: "moves state.json aside before the scope's reset for a newer generation",
    found: "5",
    scope: "user",
    expected:
      "A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope user --keep-data to rebuild it.",
  },
  {
    name: "moves state.json aside before the reset of both scopes for an unknown generation",
    found: "unknown",
    scope: undefined,
    expected:
      "A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --keep-data to rebuild it.",
  },
] as const) {
  test(`GEN-02 / GEN-03 / D-NBC-05: the remedy ${name}`, () => {
    // act
    const remedy = stateGenerationRemedy(found, scope);

    // assert
    assert.strictEqual(remedy, expected);
  });
}
