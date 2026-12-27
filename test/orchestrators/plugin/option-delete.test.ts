// Owner suite for orchestrators/plugin/option-delete.ts (D-PO4-06).
//
// Each case states what the two scopes still hold after an uninstall in a
// case-owned hermetic tree, runs the deletion, and compares its answer and the
// bytes of the user's config file.

import assert from "node:assert/strict";
import { access, mkdir, readFile, readlink, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import {
  deleteSavedOptions,
  type OptionDeleteOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { pluginRecord, seedState, stateFor } from "../scope-state-seeds.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

const MARKED = "marked-value";

/** The options of the uninstalled plugin and of another one, with other members around them. */
const STORED = {
  schemaVersion: 1,
  future: "kept",
  pluginConfigs: {
    "other@catalog": { options: { region: "eu" } },
    "demo@catalog": { options: { mode: MARKED } },
  },
  marketplaces: { catalog: { source: "/sources/catalog" } },
};

const WITHOUT_DEMO = {
  ...STORED,
  pluginConfigs: { "other@catalog": { options: { region: "eu" } } },
};

interface Tree {
  readonly cwd: string;
  readonly user: ScopedLocations;
  readonly project: ScopedLocations;
}

async function createTree(t: TestContext, label: string): Promise<Tree> {
  const { cwd } = await createHermeticEnvironment(t, `option-delete-${label}-`);
  return { cwd, user: locationsFor("user", cwd), project: locationsFor("project", cwd) };
}

async function writeText(filePath: string, text: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, text, "utf8");
}

/** Writes the user's base config and gives its text. */
async function store(tree: Tree, config: unknown = STORED): Promise<string> {
  const text = JSON.stringify(config);
  await writeText(tree.user.baseConfigJsonPath, text);
  return text;
}

async function record(loc: ScopedLocations, plugin: string, enabled = true): Promise<void> {
  const demo = pluginRecord("/sources/catalog/demo", enabled);
  await seedState(loc.extensionRoot, stateFor(loc.scope, "/sources/catalog", { [plugin]: demo }));
}

async function deleteDemo(tree: Tree, scope: Scope): Promise<OptionDeleteOutcome> {
  return deleteSavedOptions({ cwd: tree.cwd, scope, pluginIds: ["demo@catalog"] });
}

async function storedConfig(tree: Tree): Promise<unknown> {
  return JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));
}

function otherOf(scope: Scope): Scope {
  return scope === "user" ? "project" : "user";
}

for (const scope of ["user", "project"] as const) {
  test(`D-PO4-06: deletes the entry after an uninstall in ${scope} scope and keeps the rest of the file`, async (t) => {
    // arrange
    const tree = await createTree(t, "delete");
    await record(tree[scope], "sibling");
    await record(tree[otherOf(scope)], "sibling");
    await store(tree);

    // act
    const outcome = await deleteDemo(tree, scope);

    // assert
    assert.deepStrictEqual(outcome, { scope, deleted: ["demo@catalog"] });
    assert.deepStrictEqual(await storedConfig(tree), WITHOUT_DEMO);
  });

  for (const { title, enabled } of [
    { title: "a record", enabled: true },
    { title: "a disabled record", enabled: false },
  ]) {
    test(`D-PO4-06: keeps the entry after an uninstall in ${scope} scope while the other scope has ${title}`, async (t) => {
      // arrange
      const tree = await createTree(t, "recorded");
      await record(tree[otherOf(scope)], "demo", enabled);
      const before = await store(tree);

      // act
      const outcome = await deleteDemo(tree, scope);

      // assert
      assert.deepStrictEqual(outcome, { scope, deleted: [] });
      assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
    });
  }
}

for (const { title, layer, entry } of [
  { title: "in its base file", layer: "baseConfigJsonPath", entry: {} },
  { title: "in its local file", layer: "localConfigJsonPath", entry: {} },
  { title: "with enabled: false", layer: "baseConfigJsonPath", entry: { enabled: false } },
] as const) {
  test(`D-PO4-06: keeps the entry after an uninstall in user scope while the project declares the plugin ${title}`, async (t) => {
    // arrange
    const tree = await createTree(t, "project-declares");
    await writeText(tree.project[layer], JSON.stringify({ plugins: { "demo@catalog": entry } }));
    const before = await store(tree);

    // act
    const outcome = await deleteDemo(tree, "user");

    // assert
    assert.deepStrictEqual(outcome, { scope: "user", deleted: [] });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });

  test(`D-PO4-06: keeps the entry after an uninstall in project scope while the user scope declares the plugin ${title}`, async (t) => {
    // arrange
    const tree = await createTree(t, "user-declares");
    const declared = { plugins: { "demo@catalog": entry } };
    await writeText(tree.user[layer], JSON.stringify(declared));
    const before = await store(
      tree,
      layer === "baseConfigJsonPath" ? { ...STORED, ...declared } : STORED,
    );

    // act
    const outcome = await deleteDemo(tree, "project");

    // assert
    assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

for (const { scope, file, member } of [
  { scope: "user", file: "state.json", member: "stateJsonPath" },
  { scope: "user", file: "claude-plugins.json", member: "baseConfigJsonPath" },
  { scope: "user", file: "claude-plugins.local.json", member: "localConfigJsonPath" },
  { scope: "project", file: "state.json", member: "stateJsonPath" },
  { scope: "project", file: "claude-plugins.local.json", member: "localConfigJsonPath" },
] as const) {
  const undecided = { pluginIds: ["demo@catalog"], scope: otherOf(scope), file };

  test(`D-PO4-06: keeps the entry after an uninstall in ${scope} scope and names ${file} of the other scope that is no JSON`, async (t) => {
    // arrange
    const tree = await createTree(t, "no-json");
    await writeText(tree[otherOf(scope)][member], "{");
    const before = await store(tree);

    // act
    const outcome = await deleteDemo(tree, scope);

    // assert
    assert.deepStrictEqual(outcome, { scope, deleted: [], undecided });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });

  test(`D-PO4-06: keeps the entry after an uninstall in ${scope} scope and names ${file} of the other scope that is a link with no target`, async (t) => {
    // arrange
    const tree = await createTree(t, "no-target");
    const link = tree[otherOf(scope)][member];
    await mkdir(path.dirname(link), { recursive: true });
    await symlink(path.join(tree.cwd, "absent"), link);
    const before = await store(tree);

    // act
    const outcome = await deleteDemo(tree, scope);

    // assert
    assert.deepStrictEqual(outcome, { scope, deleted: [], undecided });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

for (const { title, prepare } of [
  { title: "is no JSON", prepare: (file: string) => writeText(file, "{") },
  { title: "is a link with no target", prepare: (file: string) => symlink(`${file}.absent`, file) },
]) {
  test(`D-PO4-06: names the user's file that ${title} after an uninstall in project scope`, async (t) => {
    // arrange
    const tree = await createTree(t, "user-file");
    await prepare(tree.user.baseConfigJsonPath);

    // act
    const outcome = await deleteDemo(tree, "project");

    // assert
    assert.deepStrictEqual(outcome, {
      scope: "project",
      deleted: [],
      undecided: { pluginIds: ["demo@catalog"], scope: "user", file: "claude-plugins.json" },
    });
  });
}

test("D-PO4-06: a folder of the other scope's record that is a link with no target keeps the entry", async (t) => {
  // arrange
  const tree = await createTree(t, "folder-no-target");
  await mkdir(tree.project.scopeRoot, { recursive: true });
  await symlink(path.join(tree.cwd, "absent"), tree.project.extensionRoot);
  await store(tree);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: [],
    undecided: { pluginIds: ["demo@catalog"], scope: "project", file: "state.json" },
  });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});

test("D-PO4-06: a plugin that the other scope records gives no answer while another of its files cannot be read", async (t) => {
  // arrange
  const tree = await createTree(t, "recorded-unreadable");
  await record(tree.project, "demo");
  await writeText(tree.project.baseConfigJsonPath, "{");
  await store(tree);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, { scope: "user", deleted: [] });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});

test("D-PO4-06: keeps the entry of a plugin that its own scope records again", async (t) => {
  // arrange
  const tree = await createTree(t, "own-record");
  await record(tree.project, "demo");
  await store(tree);

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});

test("D-PO4-06: keeps the entry of a plugin that its own scope declares again", async (t) => {
  // arrange
  const tree = await createTree(t, "own-declaration");
  const declared = { ...STORED, plugins: { "demo@catalog": {} } };
  await store(tree, declared);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, { scope: "user", deleted: [] });
  assert.deepStrictEqual(await storedConfig(tree), declared);
});

test("D-PO4-06: a project config that cannot be read does not stop the deletion of a project uninstall", async (t) => {
  // arrange
  const tree = await createTree(t, "own-unreadable");
  await writeText(tree.project.baseConfigJsonPath, "{");
  await store(tree);

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: ["demo@catalog"] });
  assert.deepStrictEqual(await storedConfig(tree), WITHOUT_DEMO);
});

for (const { title, config } of [
  { title: "no entry for the plugin", config: WITHOUT_DEMO },
  { title: "no pluginConfigs", config: { schemaVersion: 1 } },
]) {
  test(`D-PO4-06: a user config with ${title} keeps its bytes, and no lock or folder is made`, async (t) => {
    // arrange
    const tree = await createTree(t, "no-entry");
    const before = await store(tree, config);

    // act
    const outcome = await deleteDemo(tree, "project");

    // assert
    assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
    await assert.rejects(access(tree.user.extensionRoot), { code: "ENOENT" });
  });
}

test("D-PO4-06: a user config that is missing is not made", async (t) => {
  // arrange
  const tree = await createTree(t, "missing");
  await record(tree.user, "sibling");

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
  await assert.rejects(access(tree.user.baseConfigJsonPath), { code: "ENOENT" });
});

test("D-PO4-06: makes the extension folder of the user scope for the lock when it is missing", async (t) => {
  // arrange
  const tree = await createTree(t, "no-folder");
  await store(tree);

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: ["demo@catalog"] });
  assert.deepStrictEqual(await storedConfig(tree), WITHOUT_DEMO);
  await access(tree.user.extensionRoot);
});

test("D-PO4-06: deletes each entry of several plugins that may go in one locked step", async (t) => {
  // arrange
  const tree = await createTree(t, "several");
  await record(tree.user, "held");
  const configs = {
    "held@catalog": { options: { mode: MARKED } },
    "lib@catalog": { options: { mode: MARKED } },
    ...STORED.pluginConfigs,
  };
  await store(tree, { ...STORED, pluginConfigs: configs });
  const lockSpy = t.mock.method(lockfile, "lock");

  // act
  const outcome = await deleteSavedOptions({
    cwd: tree.cwd,
    scope: "project",
    pluginIds: ["demo@catalog", "plain@catalog", "held@catalog", "lib@catalog"],
  });

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "project",
    deleted: ["demo@catalog", "lib@catalog"],
  });
  assert.deepStrictEqual(await storedConfig(tree), {
    ...STORED,
    pluginConfigs: {
      "held@catalog": configs["held@catalog"],
      "other@catalog": configs["other@catalog"],
    },
  });
  assert.strictEqual(lockSpy.mock.callCount(), 1);
});

test("D-PO4-06: keeps the entry of a plugin that another process installs before the lock is taken", async (t) => {
  // arrange
  const tree = await createTree(t, "installed-meanwhile");
  await store(tree);
  const takeLock = lockfile.lock;
  t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
    await record(tree.user, "demo");
    return takeLock(...args);
  });

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});

for (const { title, text } of [
  { title: "that is no JSON", text: `{ "pluginConfigs": ${MARKED}` },
  { title: "whose pluginConfigs is a list", text: `{ "pluginConfigs": ["${MARKED}"] }` },
  { title: "whose pluginConfigs is null", text: '{ "pluginConfigs": null }' },
]) {
  test(`D-PO4-06: a user config ${title} fails the deletion as unreadable and keeps its bytes`, async (t) => {
    // arrange
    const tree = await createTree(t, "store-unreadable");
    await writeText(tree.user.baseConfigJsonPath, text);

    // act
    const outcome = await deleteDemo(tree, "user");

    // assert
    assert.deepStrictEqual(outcome, {
      scope: "user",
      deleted: [],
      failed: { pluginIds: ["demo@catalog"], reason: "unreadable" },
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), text);
  });
}

test("D-PO4-06: a user config that cannot be read gives no answer while the other scope has the plugin", async (t) => {
  // arrange
  const tree = await createTree(t, "store-unreadable-held");
  await record(tree.project, "demo");
  await writeText(tree.user.baseConfigJsonPath, "{");

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, { scope: "user", deleted: [] });
});

test("NFR-10: a user config that is a link fails the deletion as unreadable, and its target keeps its bytes", async (t) => {
  // arrange
  const tree = await createTree(t, "link");
  const target = path.join(tree.cwd, "dotfiles.json");
  const before = JSON.stringify(STORED);
  await writeText(target, before);
  await symlink(target, tree.user.baseConfigJsonPath);
  const debugLines = captureDebugLog(t);

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "project",
    deleted: [],
    failed: { pluginIds: ["demo@catalog"], reason: "unreadable" },
  });
  assert.strictEqual(await readFile(target, "utf8"), before);
  assert.strictEqual(await readlink(tree.user.baseConfigJsonPath), target);
  assert.strictEqual(debugLines.length, 1);
  assert.doesNotMatch(debugLines.join("\n"), /marked-value|mode/);
});

test("D-PO4-06: a lock that another process holds fails the deletion as lock held and keeps the entry", async (t) => {
  // arrange
  const tree = await createTree(t, "lock-held");
  await store(tree);
  await mkdir(tree.user.extensionRoot, { recursive: true });
  const release = await lockfile.lock(tree.user.extensionRoot, {
    lockfilePath: tree.user.stateLockFile,
    realpath: false,
  });
  t.after(() => release());

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "project",
    deleted: [],
    failed: { pluginIds: ["demo@catalog"], reason: "lock held" },
  });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});

test("D-06: a lock that is lost before the write fails the deletion as unreadable and keeps the entry", async (t) => {
  // arrange
  const tree = await createTree(t, "lock-lost");
  await store(tree);
  const takeLock = lockfile.lock;
  t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
    const release = await takeLock(...args);
    t.after(() => release());
    args[1]?.onCompromised?.(new Error("the lock file is gone"));
    return release;
  });

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "project",
    deleted: [],
    failed: { pluginIds: ["demo@catalog"], reason: "unreadable" },
  });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});
