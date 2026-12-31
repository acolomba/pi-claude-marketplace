import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import { saveStyleChoice } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/style-setting.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

for (const { choice, expected } of [
  {
    choice: "demo:Warm",
    expected: { schemaVersion: 1, autoapply: true, outputStyle: "demo:Warm" },
  },
  { choice: "off", expected: { schemaVersion: 1, autoapply: true } },
]) {
  test(`saving ${choice} preserves unrelated user settings`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "style-choice-");
    const loc = locationsFor("user", cwd);
    await mkdir(loc.scopeRoot, { recursive: true });
    await writeFile(
      loc.baseConfigJsonPath,
      JSON.stringify({ autoapply: true, outputStyle: "demo:Old" }),
    );
    const { ctx, verifyBoundary } = createNotificationBoundary(0);

    // act
    const saved = await saveStyleChoice({ ctx, run: runWithNothingLoaded() }, cwd, choice);

    // assert
    assert.equal(saved, true);
    assert.deepStrictEqual(JSON.parse(await readFile(loc.baseConfigJsonPath, "utf8")), expected);
    verifyBoundary();
  });
}

test("a broken config prevents a style change", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "style-invalid-");
  const loc = locationsFor("user", cwd);
  await mkdir(loc.scopeRoot, { recursive: true });
  await writeFile(loc.baseConfigJsonPath, "{");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const saved = await saveStyleChoice({ ctx, run: runWithNothingLoaded() }, cwd, "off");

  // assert
  assert.equal(saved, false);
  assert.match(notifications[0]?.message ?? "", /invalid manifest/);
  assert.equal(await readFile(loc.baseConfigJsonPath, "utf8"), "{");
  verifyBoundary();
});

test("a held lock prevents a style change", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "style-locked-");
  const loc = locationsFor("user", cwd);
  await mkdir(loc.extensionRoot, { recursive: true });
  const release = await lockfile.lock(loc.extensionRoot, {
    lockfilePath: loc.stateLockFile,
    realpath: false,
  });
  t.after(() => release());
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const saved = await saveStyleChoice({ ctx, run: runWithNothingLoaded() }, cwd, "demo:Warm");

  // assert
  assert.equal(saved, false);
  assert.match(notifications[0]?.message ?? "", /lock held/);
  await assert.rejects(readFile(loc.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});
