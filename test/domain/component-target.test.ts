import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { componentTarget } from "../../extensions/pi-claude-marketplace/domain/component-target.ts";
import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
} from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";

test("reads a shared file only when the marketplace owns the plugin tree", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "component-target-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const plugin = path.join(root, "plugin");
  const link = path.join(plugin, "guide.md");
  const target = path.join(root, "shared.md");
  await mkdir(plugin);
  await writeFile(target, "Help.");
  await symlink("../shared.md", link);
  const warnings: string[] = [];

  // act
  const shared = await componentTarget(inPlaceManifestBoundary(plugin, root), link, warnings);
  const refused = await componentTarget(copyManifestBoundary(plugin), link, warnings);

  // assert
  assert.strictEqual(shared?.path, target);
  assert.strictEqual(shared?.stats.isFile(), true);
  assert.strictEqual(refused, undefined);
  assert.deepStrictEqual(warnings, [
    'Skipping "guide.md" because its link points outside the plugin directory.',
  ]);
});

test("skips missing paths and warns about loops in a link and in a directory walk", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "component-loops-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const boundary = copyManifestBoundary(root);
  await symlink("loop", path.join(root, "loop"));
  await symlink("missing", path.join(root, "broken"));
  await symlink(".", path.join(root, "parent"));
  const warnings: string[] = [];

  // act
  const targets = [];
  for (const name of ["missing", "broken", "loop", "parent"]) {
    targets.push(await componentTarget(boundary, path.join(root, name), warnings, [root]));
  }

  // assert
  assert.deepStrictEqual(targets, [undefined, undefined, undefined, undefined]);
  assert.deepStrictEqual(warnings, [
    'Skipping "loop" because its link forms a loop.',
    'Skipping "parent" because its link points to a parent folder.',
  ]);
});

test("reports a filesystem failure while checking a link or inspecting its target", async () => {
  // arrange
  const long = path.join(tmpdir(), "x".repeat(300));

  // act & assert
  await assert.rejects(() => componentTarget(copyManifestBoundary(tmpdir()), long, []), {
    code: "ENAMETOOLONG",
  });
  await assert.rejects(() => componentTarget(copyManifestBoundary(long), long, []), {
    code: "ENAMETOOLONG",
  });
});
