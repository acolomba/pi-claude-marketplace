import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { test } from "node:test";

import { settleCatalogChanges } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts";
import { emptyReconcilePlan } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";

const plan = emptyReconcilePlan("project");
const change = {
  marketplace: "mp",
  from: "gone",
  installed: false,
  key: "gone@mp",
  reasons: ["removed from marketplace"],
} as const;

for (const read of [
  { plan: undefined, invalidOutcomes: [] },
  { plan, invalidOutcomes: [] },
  {
    plan,
    catalogChanges: [{ marketplace: "mp", from: "gone", installed: true, reasons: [] }],
    invalidOutcomes: [],
  },
]) {
  test(`no config edits with ${read.plan === undefined ? "no plan" : "catalogChanges" in read ? "only an uninstall" : "no changes"}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "settle-");
    const outcomes: PerEntryOutcome[] = [];

    // act
    const settled = await settleCatalogChanges(cwd, "project", read, outcomes);

    // assert
    assert.equal(settled, read);
    assert.deepEqual(outcomes, []);
  });
}

test("a key-only outcome follows the write and carries the catalog cause", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "settle-");
  const loc = locationsFor("project", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  await writeFile(
    loc.baseConfigJsonPath,
    JSON.stringify({ schemaVersion: 1, plugins: { "gone@mp": {} } }),
  );
  const cause = new Error("policy");
  const changes = [change, { ...change, from: "old", key: "old@mp", cause }];
  const read = {
    plan: { ...plan, keysToChange: changes },
    catalogChanges: changes,
    invalidOutcomes: [],
  };
  const outcomes: PerEntryOutcome[] = [];

  // act
  const settled = await settleCatalogChanges(cwd, "project", read, outcomes);

  // assert
  assert.equal(settled, read);
  assert.deepEqual(JSON.parse(await readFile(loc.baseConfigJsonPath, "utf8")), {
    schemaVersion: 1,
    plugins: {},
  });
  const row = {
    kind: "plugin-key-changed",
    scope: "project",
    marketplace: "mp",
    plugin: "gone",
    reasons: ["removed from marketplace"],
  };
  assert.deepEqual(outcomes, [row, { ...row, plugin: "old", cause }]);
});

test("a file that became invalid stops the scope before the plan runs", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "settle-");
  const loc = locationsFor("project", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  await writeFile(loc.baseConfigJsonPath, "{");
  const outcomes: PerEntryOutcome[] = [];

  // act
  const settled = await settleCatalogChanges(
    cwd,
    "project",
    { plan, catalogChanges: [change], invalidOutcomes: [] },
    outcomes,
  );

  // assert
  assert.equal(settled.plan, undefined);
  assert.equal(outcomes.length, 1);
  assert.partialDeepStrictEqual(outcomes, [
    { kind: "invalid-block", basename: "claude-plugins.json", scope: "project" },
  ]);
});
