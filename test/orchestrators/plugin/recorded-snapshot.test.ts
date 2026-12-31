import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { hasRecordedSnapshot } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/recorded-snapshot.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

async function seed(t: TestContext) {
  const { cwd } = await createHermeticEnvironment(t, "recorded-snapshot-");
  const locations = locationsFor("project", cwd);
  await mkdir(locations.pluginClonesDir, { recursive: true });
  const key = "snapshot-" + "a".repeat(32);
  const resolvedSource = path.join(locations.pluginClonesDir, key);
  const record = { resolvedSource, snapshot: { key, revision: "hash-" + "a".repeat(12) } };
  return { locations, record };
}

test("only a directory at the recorded key can be reused", async (t) => {
  // arrange
  const { locations, record } = await seed(t);
  await mkdir(record.resolvedSource);

  // act
  const present = await hasRecordedSnapshot(locations, record);
  const wrongOwner = await hasRecordedSnapshot(locations, {
    ...record,
    resolvedSource: locations.pluginClonesDir,
  });

  // assert
  assert.strictEqual(present, true);
  assert.strictEqual(wrongOwner, false);
});

test("a missing directory requires a replacement", async (t) => {
  // arrange
  const { locations, record } = await seed(t);

  // act
  const present = await hasRecordedSnapshot(locations, record);

  // assert
  assert.strictEqual(present, false);
});

test("a file at the directory path requires a replacement", async (t) => {
  // arrange
  const { locations, record } = await seed(t);
  await writeFile(record.resolvedSource, "not a directory");

  // act
  const present = await hasRecordedSnapshot(locations, record);

  // assert
  assert.strictEqual(present, false);
});

test("a redirected directory requires a replacement", async (t) => {
  // arrange
  const { locations, record } = await seed(t);
  await symlink(locations.cwd, record.resolvedSource, "dir");

  // act
  const present = await hasRecordedSnapshot(locations, record);

  // assert
  assert.strictEqual(present, false);
});
