// Owner suite for orchestrators/reset/sweep-removals.ts.
//
// RST-02 / RST-04 / NFR-10: each case seeds a project scope under a hermetic
// Pi home and runs one removal against the real filesystem.

import assert from "node:assert/strict";
import { unlinkSync, utimesSync, writeFileSync } from "node:fs";
import {
  chmod,
  link,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  clearExtensionRoot,
  fileIdentity,
  reviewRemovals,
  type SweepEffect,
  removeOwnedAgents,
  removeRecordedWorkflows,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { WorkflowsUnstageRefusedError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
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

/**
 * The message this runtime gives the EACCES of unlinking `target`, whose
 * wording differs across Node majors.
 */
async function unlinkDenial(target: string): Promise<string> {
  try {
    await unlink(target);
  } catch (error: unknown) {
    assert.strictEqual((error as NodeJS.ErrnoException).code, "EACCES");
    return (error as Error).message;
  }

  throw new Error(`unlinking ${target} was not denied`);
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

describe("fileIdentity", () => {
  test("distinguishes a missing file from an unreadable path", async (t) => {
    // arrange
    const locations = await createScope(t, "identity");
    await writeUnder(locations.extensionRoot, { plain: "content" });

    // act
    const missing = await fileIdentity(locations.stateJsonPath);
    const invalid = fileIdentity(path.join(locations.extensionRoot, "plain", "nested"));

    // assert
    assert.strictEqual(missing, "");
    await assert.rejects(invalid, { code: "ENOTDIR" });
  });
});

describe("clearExtensionRoot", () => {
  test("removes only reviewed files and leaves a link target and shared data in place", async (t) => {
    // arrange
    const locations = await createScope(t, "review");
    const outside = await createOutsideDirectory(t);
    await writeUnder(locations.extensionRoot, {
      "cache/item": "generated",
      "state.json": "{}",
      "data/_shared/file": "live",
      "data/old/file": "unused",
      "git-neutral/file": "working",
    });
    await symlink(outside, path.join(locations.extensionRoot, "linked"));
    const targets = await reviewRemovals(locations, false);
    const effects = new Set<SweepEffect>();

    // act
    const failure = await clearExtensionRoot(locations, false, {
      ...targets,
      effects,
      assertHeld: () => undefined,
    });

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(effects, new Set(["generated", "data"]));
    assert.deepStrictEqual(await filesUnder(locations.extensionRoot), {
      "state.json": "{}",
      "data/_shared/file": "live",
      "git-neutral/file": "working",
    });
    assert.deepStrictEqual(await filesUnder(outside), { "kept.txt": "outside" });
  });

  test("removes reviewed hard links across generated and data directories", async (t) => {
    // arrange
    const locations = await createScope(t, "links");
    await writeUnder(locations.extensionRoot, { "cache/item": "saved", "data/dir/other": "data" });
    const file = path.join(locations.extensionRoot, "cache", "item");
    await link(file, path.join(locations.dataRoot, "a"));
    await link(file, path.join(locations.dataRoot, "dir", "b"));
    const targets = await reviewRemovals(locations, false);
    const effects = new Set<SweepEffect>();

    // act
    const failure = await clearExtensionRoot(locations, false, {
      ...targets,
      effects,
      assertHeld: () => undefined,
    });

    // assert
    assert.equal(failure, undefined);
    assert.deepStrictEqual(effects, new Set(["generated", "data"]));
    assert.deepStrictEqual(await filesUnder(locations.extensionRoot), {});
  });

  for (const change of ["replacement", "edit", "same-size edit"]) {
    test(`a concurrent ${change} of the second hard link survives the sweep`, async (t) => {
      // arrange
      const locations = await createScope(t, "links-replaced");
      await writeUnder(locations.dataRoot, { a: "abc" });
      const second = path.join(locations.dataRoot, "b");
      const text = change === "same-size edit" ? "xyz" : "edited";
      await link(path.join(locations.dataRoot, "a"), second);
      utimesSync(second, 100, 100);
      const targets = await reviewRemovals(locations, false);
      const effects = new Set<SweepEffect>();

      // act
      const failure = await clearExtensionRoot(locations, false, {
        ...targets,
        effects,
        assertHeld: () => {
          if (!effects.size) {
            if (change === "replacement") {
              unlinkSync(second);
            }

            writeFileSync(second, text);
            utimesSync(second, 100, 100);
          }
        },
      });

      // assert
      assert.equal(failure?.basename, "data");
      assert.deepStrictEqual(effects, new Set(["data"]));
      assert.deepStrictEqual(await filesUnder(locations.dataRoot), { b: text });
    });
  }

  test("a replacement under a reviewed directory stops deletion", async (t) => {
    // arrange
    const locations = await createScope(t, "replacement");
    await writeUnder(locations.dataRoot, { "old/file": "abc" });
    const targets = await reviewRemovals(locations, false);
    const effects = new Set<SweepEffect>();
    await unlink(path.join(locations.dataRoot, "old/file"));
    await writeUnder(locations.dataRoot, { "old/file": "xyz" });

    // act
    const failure = await clearExtensionRoot(locations, false, {
      ...targets,
      effects,
      assertHeld: () => undefined,
    });

    // assert
    assert.strictEqual(failure?.basename, "data");
    assert.deepStrictEqual(effects, new Set());
    assert.deepStrictEqual(await filesUnder(locations.dataRoot), { "old/file": "xyz" });
  });

  test("a lost lock stops at the next file and preserves the first effect", async (t) => {
    // arrange
    const locations = await createScope(t, "lost");
    await writeUnder(locations.extensionRoot, { a: "first", b: "second", "data/old": "kept" });
    const targets = await reviewRemovals(locations, true);
    const effects = new Set<SweepEffect>();
    const error = new Error("lock lost");

    // act
    const failure = await clearExtensionRoot(locations, true, {
      ...targets,
      effects,
      assertHeld: () => {
        if (effects.size > 0) {
          throw error;
        }
      },
    });

    // assert
    assert.deepStrictEqual(failure, { basename: "pi-claude-marketplace", error });
    assert.deepStrictEqual(effects, new Set(["generated"]));
    assert.deepStrictEqual(await filesUnder(locations.extensionRoot), {
      b: "second",
      "data/old": "kept",
    });
  });

  test("an empty review cannot remove new plugin data", async (t) => {
    // arrange
    const locations = await createScope(t, "added");
    await writeUnder(locations.dataRoot, { "late/data.txt": "new" });

    // act
    const failure = await clearExtensionRoot(locations, false, {
      generated: [],
      data: [],
      effects: new Set(),
      assertHeld: () => undefined,
    });

    // assert
    assert.deepStrictEqual(await filesUnder(locations.dataRoot), { "late/data.txt": "new" });
    assert.strictEqual(failure?.basename, "data");
  });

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

describe("removeRecordedWorkflows", () => {
  test("WLIF-01: removes each recorded name and keeps a workflow no record names", async (t) => {
    // arrange
    const locations = await createScope(t, "workflows");
    await writeUnder(locations.workflowsSavedDir, {
      "acme:deploy.json": '{"name":"acme:deploy"}\n',
      "beta:status.json": '{"name":"beta:status"}\n',
      "other:keep.json": '{"name":"other:keep"}\n',
    });

    // act
    const failure = await removeRecordedWorkflows(
      locations,
      ["acme:deploy", "beta:status"],
      new Set(),
    );

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(await filesUnder(locations.workflowsSavedDir), {
      "other:keep.json": '{"name":"other:keep"}\n',
    });
  });

  test("WISO-04: keeps the file of a recorded name the other scope holds", async (t) => {
    // arrange
    const locations = await createScope(t, "workflows-kept");
    await writeUnder(locations.workflowsSavedDir, {
      "acme:deploy.json": '{"name":"acme:deploy"}\n',
      "beta:status.json": '{"name":"beta:status"}\n',
    });

    // act
    const failure = await removeRecordedWorkflows(
      locations,
      ["acme:deploy", "beta:status"],
      new Set(["beta:status"]),
    );

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(await filesUnder(locations.workflowsSavedDir), {
      "beta:status.json": '{"name":"beta:status"}\n',
    });
  });

  test("returns nothing and touches no file when no workflow name is recorded", async (t) => {
    // arrange
    const locations = await createScope(t, "no-workflows");
    await writeUnder(locations.workflowsSavedDir, { "other:keep.json": "{}" });

    // act
    const failure = await removeRecordedWorkflows(locations, [], new Set());

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(await filesUnder(locations.workflowsSavedDir), {
      "other:keep.json": "{}",
    });
  });

  test("names the first workflow it could not remove, with the text marketplace remove reports", async (t) => {
    // arrange
    assert.ok(await chmodDeniesThisProcess(), CHMOD_DENIAL_HINT);
    const locations = await createScope(t, "workflow-stuck");
    await writeUnder(locations.workflowsSavedDir, { "acme:a.json": "{}", "acme:b.json": "{}" });
    await chmod(locations.workflowsSavedDir, 0o555);
    t.after(() => chmod(locations.workflowsSavedDir, 0o755).catch(() => undefined));
    const denialA = await unlinkDenial(path.join(locations.workflowsSavedDir, "acme:a.json"));
    const denialB = await unlinkDenial(path.join(locations.workflowsSavedDir, "acme:b.json"));

    // act
    const failure = await removeRecordedWorkflows(locations, ["acme:a", "acme:b"], new Set());
    await chmod(locations.workflowsSavedDir, 0o755);

    // assert
    assert.deepStrictEqual(failure, {
      basename: "acme:a",
      error: new Error(`Failed to remove 2 workflow(s): acme:a: ${denialA}; acme:b: ${denialB}`),
    });
    assert.deepStrictEqual(await filesUnder(locations.workflowsSavedDir), {
      "acme:a.json": "{}",
      "acme:b.json": "{}",
    });
  });

  test("NFR-10: a containment refusal is named by the first recorded workflow", async (t) => {
    // arrange
    const locations = await createScope(t, "workflow-link");
    const outside = await createOutsideDirectory(t);
    await writeUnder(locations.workflowsSavedDir, { "acme:a.json": "{}" });
    await symlink(
      path.join(outside, "kept.txt"),
      path.join(locations.workflowsSavedDir, "acme:b.json"),
    );

    // act
    const failure = await removeRecordedWorkflows(locations, ["acme:a", "acme:b"], new Set());

    // assert
    assert.strictEqual(failure?.basename, "acme:a");
    assert.ok(failure.error instanceof WorkflowsUnstageRefusedError);
    assert.deepStrictEqual(failure.error.removedNames, ["acme:a"]);
    assert.deepStrictEqual(await filesUnder(outside), { "kept.txt": "outside" });
  });
});

describe("removeOwnedAgents", () => {
  test("refuses a newly marked agent and leaves both agents for a fresh review", async (t) => {
    // arrange
    const locations = await createScope(t, "agents-changed");
    const marker = "generated by pi-claude-marketplace";
    await writeUnder(locations.agentsDir, {
      "pi-claude-marketplace-a.md": marker,
      "mine.md": "mine",
    });
    const targets = await reviewRemovals(locations, true);
    await writeUnder(locations.agentsDir, { "pi-claude-marketplace-b.md": marker });

    // act
    const failure = await removeOwnedAgents(locations.agentsDir, {
      ...targets,
      effects: new Set(),
      assertHeld: () => undefined,
    });

    // assert
    assert.strictEqual(failure?.basename, "agents");
    assert.deepStrictEqual(await filesUnder(locations.agentsDir), {
      "pi-claude-marketplace-a.md": marker,
      "pi-claude-marketplace-b.md": marker,
      "mine.md": "mine",
    });
  });

  test("removes the approved agent alone", async (t) => {
    // arrange
    const locations = await createScope(t, "agents-confirmed");
    await writeUnder(locations.agentsDir, {
      "pi-claude-marketplace-a.md": "generated by pi-claude-marketplace",
      "mine.md": "mine",
    });
    const targets = await reviewRemovals(locations, true);
    const effects = new Set<SweepEffect>();

    // act
    const failure = await removeOwnedAgents(locations.agentsDir, {
      ...targets,
      effects,
      assertHeld: () => undefined,
    });

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(effects, new Set(["agent"]));
    assert.deepStrictEqual(await filesUnder(locations.agentsDir), { "mine.md": "mine" });
  });

  test("AG-5: removes the regular files with the generated prefix and a marker, and keeps every other entry", async (t) => {
    // arrange
    const locations = await createScope(t, "agents");
    const outside = await createOutsideDirectory(t);
    await writeUnder(locations.agentsDir, {
      "pi-claude-marketplace-current.md": "generatedBy: pi-claude-marketplace\n",
      "pi-claude-marketplace-legacy.md": "<!-- generated by pi-claude-marketplace -->\n",
      "pi-claude-marketplace-mine.md": "mine\n",
      "mine.md": "generatedBy: pi-claude-marketplace\n",
      "pi-claude-marketplace-dir.md/inner.md": "generatedBy: pi-claude-marketplace\n",
    });
    await writeFile(path.join(outside, "marked.md"), "generatedBy: pi-claude-marketplace\n");
    await symlink(
      path.join(outside, "marked.md"),
      path.join(locations.agentsDir, "pi-claude-marketplace-link.md"),
    );

    // act
    const failure = await removeOwnedAgents(locations.agentsDir);

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual((await readdir(locations.agentsDir)).sort(), [
      "mine.md",
      "pi-claude-marketplace-dir.md",
      "pi-claude-marketplace-link.md",
      "pi-claude-marketplace-mine.md",
    ]);
    assert.deepStrictEqual(await filesUnder(locations.agentsDir), {
      "mine.md": "generatedBy: pi-claude-marketplace\n",
      "pi-claude-marketplace-dir.md/inner.md": "generatedBy: pi-claude-marketplace\n",
      "pi-claude-marketplace-mine.md": "mine\n",
    });
    assert.deepStrictEqual(await filesUnder(outside), {
      "kept.txt": "outside",
      "marked.md": "generatedBy: pi-claude-marketplace\n",
    });
  });

  test("RST-05: removes a generated agent file with the pre-0.10 marker and keeps the user's files", async (t) => {
    // arrange
    const locations = await createScope(t, "pre-ten-agents");
    await writeUnder(locations.agentsDir, {
      "pi-claude-marketplace-old.md": "<!-- generated by pi-claude-marketplace -->\n",
      "mine.md": "mine\n",
      "pi-claude-marketplace-notes.md": "notes\n",
    });

    // act
    const failure = await removeOwnedAgents(locations.agentsDir);

    // assert
    assert.strictEqual(failure, undefined);
    assert.deepStrictEqual(await filesUnder(locations.agentsDir), {
      "mine.md": "mine\n",
      "pi-claude-marketplace-notes.md": "notes\n",
    });
  });

  test("returns nothing when the agents directory does not exist", async (t) => {
    // arrange
    const locations = await createScope(t, "no-agents");

    // act
    const failure = await removeOwnedAgents(locations.agentsDir);

    // assert
    assert.strictEqual(failure, undefined);
  });
});
