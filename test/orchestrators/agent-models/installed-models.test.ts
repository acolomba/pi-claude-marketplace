import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { installedModelValues } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/installed-models.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  agentPath,
  indexPath,
  storedRow,
  writeIndex,
} from "../../bridges/agents/agent-grant-seeds.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

/** Seeds the index of a scope with one agent for each of `models`, one without a model among them. */
async function seedModels(
  locations: ScopedLocations,
  models: readonly (string | undefined)[],
): Promise<void> {
  const row = storedRow(agentPath(locations), "adapter");
  await writeIndex(
    locations,
    models.map((originalModel) => ({
      ...row,
      ...(originalModel === undefined ? {} : { originalModel }),
    })),
  );
}

for (const { trusted, values } of [
  { trusted: true, values: ["opus", "faux/helper:free", "claude-haiku-5-5"] },
  { trusted: false, values: ["opus", "faux/helper:free"] },
]) {
  test(`D-CPL4-09 / D-LOC-01: the values of the agents while Pi ${trusted ? "trusts" : "does not trust"} the project`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "installed-models-");
    await seedModels(locationsFor("user", cwd), ["opus", undefined, "faux/helper:free"]);
    await seedModels(locationsFor("project", cwd), ["claude-haiku-5-5"]);

    // act
    const installed = await installedModelValues(cwd, trusted);

    // assert
    assert.deepStrictEqual(installed, values);
  });
}

test("D-SI-01: a store that both scopes share is read once", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "installed-models-");
  const user = locationsFor("user", cwd);
  await seedModels(user, ["opus"]);
  await symlink(user.scopeRoot, path.join(cwd, ".pi"));

  // act
  const installed = await installedModelValues(cwd, true);

  // assert
  assert.deepStrictEqual(installed, ["opus"]);
});

test("D-CPL4-09: an index that cannot be read gives no values and one debug line, and the other scope counts", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "installed-models-");
  const user = locationsFor("user", cwd);
  await mkdir(user.extensionRoot, { recursive: true });
  await writeFile(indexPath(user), "{");
  await seedModels(locationsFor("project", cwd), ["haiku"]);
  const logged = captureDebugLog(t);

  // act
  const installed = await installedModelValues(cwd, true);

  // assert
  assert.deepStrictEqual(installed, ["haiku"]);
  assert.strictEqual(logged.length, 1);
  assert.match(logged[0] ?? "", /^\[models\] the models of the user agents cannot be read: /);
});
