// Owner suite for orchestrators/plugin/option-delete.ts (D-PO4-06).
//
// Each case states what the two scopes still hold after an uninstall in a
// case-owned hermetic tree, runs the deletion, and compares its answer and the
// bytes of the user's config file and secrets file.

import assert from "node:assert/strict";
import fs from "node:fs";
import {
  access,
  chmod,
  mkdir,
  readFile,
  readlink,
  stat,
  symlink,
  utimes,
  writeFile,
} from "node:fs/promises";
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

/** The secrets of the uninstalled plugin and of another one, with another member before them. */
const SECRETS = {
  note: "kept",
  pluginSecrets: { "demo@catalog": { token: MARKED }, "other@catalog": { token: "dummy" } },
};

const SECRETS_WITHOUT_DEMO = {
  note: "kept",
  pluginSecrets: { "other@catalog": { token: "dummy" } },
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

/** Writes the user's secrets file and gives its text. */
async function storeSecrets(tree: Tree, secrets: unknown = SECRETS): Promise<string> {
  const text = JSON.stringify(secrets);
  await writeText(tree.user.secretsJsonPath, text);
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

async function storedSecrets(tree: Tree): Promise<unknown> {
  return JSON.parse(await readFile(tree.user.secretsJsonPath, "utf8"));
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
  const undecided = {
    pluginIds: ["demo@catalog"],
    scope: otherOf(scope),
    file,
    stores: ["options"],
  };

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
      undecided: {
        pluginIds: ["demo@catalog"],
        scope: "user",
        file: "claude-plugins.json",
        stores: ["options"],
      },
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
    undecided: {
      pluginIds: ["demo@catalog"],
      scope: "project",
      file: "state.json",
      stores: ["options"],
    },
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
      failed: [{ store: "options", pluginIds: ["demo@catalog"], reason: "unreadable" }],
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
    failed: [{ store: "options", pluginIds: ["demo@catalog"], reason: "unreadable" }],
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
    failed: [{ store: "options", pluginIds: ["demo@catalog"], reason: "lock held" }],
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
    failed: [{ store: "options", pluginIds: ["demo@catalog"], reason: "unreadable" }],
  });
  assert.deepStrictEqual(await storedConfig(tree), STORED);
});

for (const scope of ["user", "project"] as const) {
  test(`D-PO4-06: deletes the secrets after an uninstall in ${scope} scope, makes no config, and keeps the rest of the file`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-only");
    await storeSecrets(tree);

    // act
    const outcome = await deleteDemo(tree, scope);

    // assert
    assert.deepStrictEqual(outcome, { scope, deleted: ["demo@catalog"] });
    assert.deepStrictEqual(await storedSecrets(tree), SECRETS_WITHOUT_DEMO);
    await assert.rejects(access(tree.user.baseConfigJsonPath), { code: "ENOENT" });
  });

  for (const { title, enabled } of [
    { title: "a record", enabled: true },
    { title: "a disabled record", enabled: false },
  ]) {
    test(`D-PO4-06: keeps the secrets after an uninstall in ${scope} scope while the other scope has ${title}`, async (t) => {
      // arrange
      const tree = await createTree(t, "secrets-recorded");
      await record(tree[otherOf(scope)], "demo", enabled);
      const before = await storeSecrets(tree);

      // act
      const outcome = await deleteDemo(tree, scope);

      // assert
      assert.deepStrictEqual(outcome, { scope, deleted: [] });
      assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), before);
    });
  }

  test(`D-PO4-06: keeps the secrets after an uninstall in ${scope} scope while the other scope declares the plugin`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-declared");
    await writeText(
      tree[otherOf(scope)].localConfigJsonPath,
      JSON.stringify({ plugins: { "demo@catalog": {} } }),
    );
    const before = await storeSecrets(tree);

    // act
    const outcome = await deleteDemo(tree, scope);

    // assert
    assert.deepStrictEqual(outcome, { scope, deleted: [] });
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), before);
  });
}

test("D-PO4-06: keeps the secrets of a plugin that its own scope records again", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-own-record");
  await record(tree.project, "demo");
  const before = await storeSecrets(tree);

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), before);
});

test("D-PO4-06: keeps the secrets of a plugin that another process installs before the lock is taken", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-installed-meanwhile");
  const before = await storeSecrets(tree);
  const takeLock = lockfile.lock;
  t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
    await record(tree.user, "demo");
    return takeLock(...args);
  });

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: [] });
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), before);
});

test("D-PO4-06: keeps a secret that another process saves before the lock is taken", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-saved-meanwhile");
  await storeSecrets(tree);
  const saved = { "later@catalog": { token: "dummy" } };
  const takeLock = lockfile.lock;
  t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
    await storeSecrets(tree, {
      ...SECRETS,
      pluginSecrets: { ...SECRETS.pluginSecrets, ...saved },
    });
    return takeLock(...args);
  });

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, { scope: "project", deleted: ["demo@catalog"] });
  assert.deepStrictEqual(await storedSecrets(tree), {
    ...SECRETS_WITHOUT_DEMO,
    pluginSecrets: { ...SECRETS_WITHOUT_DEMO.pluginSecrets, ...saved },
  });
});

test("D-PO4-06: deletes the entries of several plugins from both files, each file in its own write", async (t) => {
  // arrange
  const tree = await createTree(t, "both-files");
  await store(tree, { pluginConfigs: { "demo@catalog": {}, "lib@catalog": {} } });
  await storeSecrets(tree, { pluginSecrets: { "demo@catalog": {}, "key@catalog": {} } });
  const lockSpy = t.mock.method(lockfile, "lock");

  // act
  const outcome = await deleteSavedOptions({
    cwd: tree.cwd,
    scope: "user",
    pluginIds: ["key@catalog", "lib@catalog", "none@catalog", "demo@catalog"],
  });

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: ["key@catalog", "lib@catalog", "demo@catalog"],
  });
  assert.deepStrictEqual(await storedConfig(tree), { schemaVersion: 1 });
  assert.deepStrictEqual(await storedSecrets(tree), {});
  assert.strictEqual(lockSpy.mock.callCount(), 1);
});

for (const { title, secrets } of [
  { title: "no entry for the plugin", secrets: SECRETS_WITHOUT_DEMO },
  { title: "no pluginSecrets", secrets: { note: "kept" } },
]) {
  test(`D-PO4-06: a secrets file with ${title} keeps its bytes while the saved options go`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-no-entry");
    await store(tree);
    const before = await storeSecrets(tree, secrets);

    // act
    const outcome = await deleteDemo(tree, "user");

    // assert
    assert.deepStrictEqual(outcome, { scope: "user", deleted: ["demo@catalog"] });
    assert.deepStrictEqual(await storedConfig(tree), WITHOUT_DEMO);
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), before);
  });
}

test("D-PO4-06: a secrets file that is missing is not made", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-missing");
  await store(tree);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, { scope: "user", deleted: ["demo@catalog"] });
  await assert.rejects(access(tree.user.secretsJsonPath), { code: "ENOENT" });
});

const SECRETS_FAILED = {
  store: "secrets",
  pluginIds: ["demo@catalog"],
  reason: "unreadable",
} as const;

for (const { title, text } of [
  { title: "that is no JSON", text: `{ "pluginSecrets": ${MARKED}` },
  { title: "that is a list", text: `["${MARKED}"]` },
  { title: "whose pluginSecrets is a list", text: `{ "pluginSecrets": ["${MARKED}"] }` },
  { title: "whose pluginSecrets is null", text: '{ "pluginSecrets": null }' },
]) {
  test(`D-PO4-06: a secrets file ${title} keeps its bytes, mode, and time while the saved options go`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-unreadable");
    await store(tree);
    await writeText(tree.user.secretsJsonPath, text);
    await chmod(tree.user.secretsJsonPath, 0o644);
    await utimes(tree.user.secretsJsonPath, 1_700_000_000, 1_700_000_000);
    const { mode, mtimeMs, ctimeMs, ino } = await stat(tree.user.secretsJsonPath);
    const debugLines = captureDebugLog(t);

    // act
    const outcome = await deleteDemo(tree, "user");

    // assert
    assert.deepStrictEqual(outcome, {
      scope: "user",
      deleted: ["demo@catalog"],
      failed: [SECRETS_FAILED],
    });
    assert.deepStrictEqual(await storedConfig(tree), WITHOUT_DEMO);
    const after = await stat(tree.user.secretsJsonPath);
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), text);
    assert.deepStrictEqual(
      { mode: after.mode, mtimeMs: after.mtimeMs, ctimeMs: after.ctimeMs, ino: after.ino },
      { mode, mtimeMs, ctimeMs, ino },
    );
    assert.deepStrictEqual(debugLines, []);
  });
}

test("D-PO4-06: a secrets file that cannot be read fails for a plugin with no saved option, and no lock or folder is made", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-unreadable-only");
  await writeText(tree.user.secretsJsonPath, "{");

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, { scope: "user", deleted: [], failed: [SECRETS_FAILED] });
  await assert.rejects(access(tree.user.extensionRoot), { code: "ENOENT" });
});

test("D-PO4-06: both files that cannot be read fail, the secrets first", async (t) => {
  // arrange
  const tree = await createTree(t, "both-unreadable");
  await writeText(tree.user.baseConfigJsonPath, "{");
  await writeText(tree.user.secretsJsonPath, "{");

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: [],
    failed: [SECRETS_FAILED, { ...SECRETS_FAILED, store: "options" }],
  });
});

test("D-PO4-06: a user config that cannot be read keeps its bytes while the secrets go", async (t) => {
  // arrange
  const tree = await createTree(t, "options-unreadable");
  await writeText(tree.user.baseConfigJsonPath, "{");
  await storeSecrets(tree);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: ["demo@catalog"],
    failed: [{ ...SECRETS_FAILED, store: "options" }],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), "{");
  assert.deepStrictEqual(await storedSecrets(tree), SECRETS_WITHOUT_DEMO);
});

test("D-PO4-06: files of the user that cannot be read give no answer while the project has the plugin", async (t) => {
  // arrange
  const tree = await createTree(t, "both-unreadable-held");
  await record(tree.project, "demo");
  await writeText(tree.user.baseConfigJsonPath, "{");
  await writeText(tree.user.secretsJsonPath, "{");

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, { scope: "user", deleted: [] });
});

test("NFR-10: a secrets file that is a link fails as unreadable, its target keeps its bytes, and the saved options go", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-link");
  const target = path.join(tree.cwd, "synced.json");
  const before = JSON.stringify(SECRETS);
  await writeText(target, before);
  await symlink(target, tree.user.secretsJsonPath);
  await store(tree);
  const debugLines = captureDebugLog(t);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: ["demo@catalog"],
    failed: [SECRETS_FAILED],
  });
  assert.deepStrictEqual(await storedConfig(tree), WITHOUT_DEMO);
  assert.strictEqual(await readFile(target, "utf8"), before);
  assert.strictEqual(await readlink(tree.user.secretsJsonPath), target);
  assert.strictEqual(debugLines.length, 1);
  assert.doesNotMatch(debugLines.join("\n"), /marked-value|token/);
});

test("NFR-10: a user config that is a link fails as unreadable while the secrets go", async (t) => {
  // arrange
  const tree = await createTree(t, "options-link");
  const target = path.join(tree.cwd, "dotfiles.json");
  await writeText(target, JSON.stringify(STORED));
  await symlink(target, tree.user.baseConfigJsonPath);
  await storeSecrets(tree);

  // act
  const outcome = await deleteDemo(tree, "user");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: ["demo@catalog"],
    failed: [{ ...SECRETS_FAILED, store: "options" }],
  });
  assert.deepStrictEqual(await storedSecrets(tree), SECRETS_WITHOUT_DEMO);
});

for (const { title, secrets, stores } of [
  { title: "the secrets file alone", secrets: JSON.stringify(SECRETS), stores: ["secrets"] },
  { title: "a secrets file that cannot be read", secrets: "{", stores: ["secrets"] },
] as const) {
  test(`D-PO4-06: a file of the project that cannot be read keeps the entry of ${title}`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-undecided");
    await writeText(tree.project.stateJsonPath, "{");
    await writeText(tree.user.secretsJsonPath, secrets);

    // act
    const outcome = await deleteDemo(tree, "user");

    // assert
    assert.deepStrictEqual(outcome, {
      scope: "user",
      deleted: [],
      undecided: { pluginIds: ["demo@catalog"], scope: "project", file: "state.json", stores },
    });
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
  });
}

test("D-PO4-06: a file of the project that cannot be read keeps the entries of both files, and names each plugin once", async (t) => {
  // arrange
  const tree = await createTree(t, "both-undecided");
  await writeText(tree.project.stateJsonPath, "{");
  const options = await store(tree, { pluginConfigs: { "demo@catalog": {}, "lib@catalog": {} } });
  const secrets = await storeSecrets(tree, {
    pluginSecrets: { "key@catalog": {}, "demo@catalog": {} },
  });

  // act
  const outcome = await deleteSavedOptions({
    cwd: tree.cwd,
    scope: "user",
    pluginIds: ["demo@catalog", "key@catalog", "lib@catalog", "none@catalog"],
  });

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "user",
    deleted: [],
    undecided: {
      pluginIds: ["demo@catalog", "key@catalog", "lib@catalog"],
      scope: "project",
      file: "state.json",
      stores: ["secrets", "options"],
    },
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), options);
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
});

for (const { title, prepareSecrets, reason } of [
  {
    title: "as lock held in both files",
    prepareSecrets: (tree: Tree) => storeSecrets(tree),
    reason: "lock held",
  },
  {
    title: "as unreadable in a secrets file that cannot be read",
    prepareSecrets: (tree: Tree) => writeText(tree.user.secretsJsonPath, "{"),
    reason: "unreadable",
  },
] as const) {
  test(`D-PO4-06: a lock that another process holds fails the deletion ${title}, and both files keep their bytes`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-lock-held");
    const options = await store(tree);
    await prepareSecrets(tree);
    const secrets = await readFile(tree.user.secretsJsonPath, "utf8");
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
      failed: [
        { ...SECRETS_FAILED, reason },
        { store: "options", pluginIds: ["demo@catalog"], reason: "lock held" },
      ],
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), options);
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
  });
}

test("D-06: a lock that is lost before the first write keeps both files", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-lock-lost");
  const options = await store(tree);
  const secrets = await storeSecrets(tree);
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
    failed: [SECRETS_FAILED, { ...SECRETS_FAILED, store: "options" }],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), options);
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
});

test("D-06: a lock that is lost during the write of the secrets keeps the user config", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-lock-lost-between");
  const options = await store(tree);
  await storeSecrets(tree);
  const takeLock = lockfile.lock;
  let loseLock = (): void => undefined;
  t.mock.method(lockfile, "lock", async (...args: Parameters<typeof takeLock>) => {
    const release = await takeLock(...args);
    t.after(() => release());
    loseLock = () => {
      args[1]?.onCompromised?.(new Error("the lock file is gone"));
    };

    return release;
  });
  const rename = fs.rename;
  t.mock.method(fs, "rename", (...args: Parameters<typeof rename>) => {
    loseLock();
    rename(...args);
  });

  // act
  const outcome = await deleteDemo(tree, "project");

  // assert
  assert.deepStrictEqual(outcome, {
    scope: "project",
    deleted: [],
    failed: [SECRETS_FAILED, { ...SECRETS_FAILED, store: "options" }],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), options);
  assert.deepStrictEqual(await storedSecrets(tree), SECRETS_WITHOUT_DEMO);
});
