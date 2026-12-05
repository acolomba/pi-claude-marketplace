// Owner suite for orchestrators/reset/sweep-removals.ts.
//
// RST-02 / RST-04 / NFR-10: each case seeds a project scope under a hermetic
// Pi home and runs one removal against the real filesystem.

import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { clearExtensionRoot } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { SymlinkRefusedError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

async function createScope(t: TestContext, label: string): Promise<ScopedLocations> {
  const { cwd } = await createHermeticEnvironment(t, `reset-removals-${label}-`);
  const locations = locationsFor("project", cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  return locations;
}

/** A directory outside every scope root, holding one file. */
async function createOutsideDirectory(t: TestContext): Promise<string> {
  const outside = await mkdtemp(path.join(tmpdir(), "reset-removals-outside-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await writeFile(path.join(outside, "kept.txt"), "outside", "utf8");
  return outside;
}

async function writeUnder(root: string, files: Readonly<Record<string, string>>): Promise<void> {
  for (const [relative, text] of Object.entries(files)) {
    const target = path.join(root, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, text, "utf8");
  }
}

/** Every file under `root`, relative to it, with its text, in name order. */
async function filesUnder(root: string): Promise<Readonly<Record<string, string>>> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile());
  const pairs = await Promise.all(
    files.map(async (entry): Promise<[string, string]> => {
      const absolute = path.join(entry.parentPath, entry.name);
      return [path.relative(root, absolute), await readFile(absolute, "utf8")];
    }),
  );
  return Object.fromEntries(pairs.sort(([left], [right]) => left.localeCompare(right)));
}

describe("clearExtensionRoot", () => {
  test("NFR-10: removes a root child that links outside the root as a link, and the outside directory keeps its bytes", async (t) => {
    // arrange
    const locations = await createScope(t, "link-child");
    const outside = await createOutsideDirectory(t);
    await symlink(outside, path.join(locations.extensionRoot, "linked"));

    // act
    const failure = await clearExtensionRoot(locations, false);

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(await readdir(locations.extensionRoot), []);
    assert.deepStrictEqual(await filesUnder(outside), { "kept.txt": "outside" });
  });

  for (const { keepData, expectedFiles } of [
    {
      keepData: false,
      expectedFiles: {
        ".state-lock/lock.txt": "lock",
        "data/_shared/claude-env-x.env": "X=1",
        "git-neutral/probe.txt": "neutral",
        "state.json": "{}",
      },
    },
    {
      keepData: true,
      expectedFiles: {
        ".state-lock/lock.txt": "lock",
        "data/_shared/claude-env-x.env": "X=1",
        "data/mp/p/f": "plugin data",
        "git-neutral/probe.txt": "neutral",
        "state.json": "{}",
      },
    },
  ]) {
    test(`D-NBC-02: with keepData ${keepData}, keeps the lock, the neutral directory, state.json, and the shared data`, async (t) => {
      // arrange
      const locations = await createScope(t, `kept-${keepData}`);
      await writeUnder(locations.extensionRoot, {
        ".state-lock/lock.txt": "lock",
        "data/_shared/claude-env-x.env": "X=1",
        "data/mp/p/f": "plugin data",
        "git-neutral/probe.txt": "neutral",
        "sources/mp/marketplace.txt": "clone",
        "state.json": "{}",
      });

      // act
      const failure = await clearExtensionRoot(locations, keepData);

      // assert
      assert.strictEqual(failure, undefined);
      assert.deepStrictEqual(await filesUnder(locations.extensionRoot), expectedFiles);
    });
  }

  test("NFR-10: refuses a data tree that links outside the root, and the outside directory keeps its bytes", async (t) => {
    // arrange
    const locations = await createScope(t, "link-data");
    const outside = await createOutsideDirectory(t);
    await symlink(outside, locations.dataRoot);

    // act
    const failure = await clearExtensionRoot(locations, false);

    // assert
    assert.strictEqual(failure?.basename, "data");
    assert.ok(failure.error instanceof SymlinkRefusedError);
    assert.strictEqual(failure.error.linkPath, locations.dataRoot);
    assert.deepStrictEqual(await filesUnder(outside), { "kept.txt": "outside" });
  });

  test("returns the data tree it cannot list", async (t) => {
    // arrange
    assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
    const locations = await createScope(t, "unlistable-data");
    await writeUnder(locations.dataRoot, { "mp/p/f": "plugin data" });
    await chmod(locations.dataRoot, 0o000);
    t.after(() => chmod(locations.dataRoot, 0o755).catch(() => undefined));

    // act
    const failure = await clearExtensionRoot(locations, false);
    await chmod(locations.dataRoot, 0o755);

    // assert
    assert.strictEqual(failure?.basename, "data");
    assert.strictEqual((failure.error as NodeJS.ErrnoException).code, "EACCES");
    assert.deepStrictEqual(await filesUnder(locations.dataRoot), { "mp/p/f": "plugin data" });
  });

  test("stops at the first child it cannot remove and keeps the children after it", async (t) => {
    // arrange
    assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
    const locations = await createScope(t, "stopped");
    await writeUnder(locations.extensionRoot, {
      "cache/plugins/mp.json": "{}",
      "plugin-clones/k/plugin.txt": "clone",
      "sources/mp/marketplace.txt": "clone",
    });
    const clonesDir = path.join(locations.extensionRoot, "plugin-clones");
    await chmod(clonesDir, 0o555);
    t.after(() => chmod(clonesDir, 0o755).catch(() => undefined));

    // act
    const failure = await clearExtensionRoot(locations, false);
    await chmod(clonesDir, 0o755);

    // assert
    assert.strictEqual(failure?.basename, "plugin-clones");
    assert.strictEqual((failure.error as NodeJS.ErrnoException).code, "EACCES");
    assert.deepStrictEqual(await filesUnder(locations.extensionRoot), {
      "plugin-clones/k/plugin.txt": "clone",
      "sources/mp/marketplace.txt": "clone",
    });
  });
});
