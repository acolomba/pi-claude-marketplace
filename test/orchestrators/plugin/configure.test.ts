// Owner suite for orchestrators/plugin/configure.ts (D-PO1-07).
//
// Each case records a plugin in a case-owned hermetic tree, runs the save, and
// states the notification and the bytes of the user's config file.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import {
  configurePlugin,
  type TypedOption,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { pluginRecord, seedState, stateFor } from "../scope-state-seeds.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Notification } from "../../edge/notification-boundary.ts";
import type { TestContext } from "node:test";

/** A user config that declares the catalog, so its absence protects nothing. */
const DECLARED = {
  schemaVersion: 1,
  marketplaces: { catalog: { source: "/sources/catalog" } },
  plugins: { "demo@catalog": {} },
};

const OPTIONS = {
  mode: { type: "string", title: "Mode", description: "The mode." },
  count: { type: "number", title: "Count", description: "The count.", min: 1, max: 5 },
  token: { type: "string", title: "Token", description: "The token.", sensitive: true },
};

const MARKED = "marked-value";

interface Tree {
  readonly cwd: string;
  readonly user: ScopedLocations;
  readonly project: ScopedLocations;
}

async function createTree(t: TestContext, label: string): Promise<Tree> {
  const { cwd } = await createHermeticEnvironment(t, `configure-${label}-`);
  return { cwd, user: locationsFor("user", cwd), project: locationsFor("project", cwd) };
}

/** Records the plugin `demo@catalog` with `userConfig` in the scope of `loc`. */
async function seedDemo(
  loc: ScopedLocations,
  userConfig: PluginInstallRecord["userConfig"],
  version = "1.0.0",
): Promise<void> {
  const record = { ...pluginRecord("/sources/catalog/demo", true), userConfig, version };
  await seedState(loc.extensionRoot, stateFor(loc.scope, "/sources/catalog", { demo: record }));
}

async function writeUserConfig(tree: Tree, config: unknown): Promise<string> {
  const bytes = JSON.stringify(config);
  await mkdir(path.dirname(tree.user.baseConfigJsonPath), { recursive: true });
  await writeFile(tree.user.baseConfigJsonPath, bytes, "utf8");
  return bytes;
}

/** Runs the save and gives the one notification that it sent. */
async function configure(
  tree: Tree,
  pairs: readonly TypedOption[],
  plugin = "demo",
): Promise<Notification> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  await configurePlugin({
    ctx,
    run: runWithNothingLoaded(),
    cwd: tree.cwd,
    plugin,
    marketplace: "catalog",
    pairs,
  });
  verifyBoundary();
  const [notification] = notifications;
  assert.ok(notification !== undefined);
  return notification;
}

test("saves the values of a user plugin and reports the version and the reload", async (t) => {
  // arrange
  const tree = await createTree(t, "user");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const notification = await configure(tree, [
    { key: "mode", text: "slow" },
    { key: "count", text: "3" },
  ]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(notification, {
    message: "● catalog [user]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes",
  });
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { "demo@catalog": { options: { mode: "slow", count: 3 } } },
  });
});

test("D-PO1-01: saves the values of a project plugin in the user's file and writes no project file", async (t) => {
  // arrange
  const tree = await createTree(t, "project");
  await seedDemo(tree.project, OPTIONS);

  // act
  const notification = await configure(tree, [{ key: "mode", text: "slow" }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(notification, {
    message: "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes",
  });
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: { "demo@catalog": { options: { mode: "slow" } } },
  });
  await assert.rejects(readFile(tree.project.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
});

test("reads the user's record of a plugin that both scopes record", async (t) => {
  // arrange
  const tree = await createTree(t, "both");
  await seedDemo(tree.user, OPTIONS, "2.0.0");
  await seedDemo(tree.project, null);
  await writeUserConfig(tree, DECLARED);

  // act
  const notification = await configure(tree, [{ key: "mode", text: "slow" }]);

  // assert
  assert.strictEqual(
    notification.message,
    "● catalog [user]\n  ● demo v2.0.0 (configured)\n\n/reload to pick up changes",
  );
});

test("D-PO1-07: saves the last of several values for one key", async (t) => {
  // arrange
  const tree = await createTree(t, "last");
  await seedDemo(tree.project, OPTIONS);

  // act
  await configure(tree, [
    { key: "count", text: "2" },
    { key: "count", text: "3" },
  ]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: { "demo@catalog": { options: { count: 3 } } },
  });
});

for (const plugin of ["other", "constructor"]) {
  test(`fails as not installed for the plugin "${plugin}", which no scope records`, async (t) => {
    // arrange
    const tree = await createTree(t, "absent");
    await seedDemo(tree.user, OPTIONS);
    const before = await writeUserConfig(tree, DECLARED);

    // act
    const notification = await configure(tree, [{ key: "mode", text: MARKED }], plugin);

    // assert
    assert.deepStrictEqual(notification, {
      message:
        `A plugin operation has failed.\n\n● catalog [user]\n` +
        `  ⊘ ${plugin} (failed) {not installed}`,
      severity: "error",
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

for (const { label, userConfig, pairs, cause } of [
  {
    label: "a key that the plugin does not declare",
    userConfig: OPTIONS,
    pairs: [
      { key: "mode", text: MARKED },
      { key: "nokey", text: MARKED },
    ],
    cause: 'This plugin has no option "nokey". Known options: mode, count, token.',
  },
  {
    label: "a key of a plugin that declares no options",
    userConfig: null,
    pairs: [{ key: "mode", text: MARKED }],
    cause: 'This plugin has no option "mode".',
  },
  {
    label: "an inherited property name",
    userConfig: OPTIONS,
    pairs: [{ key: "constructor", text: MARKED }],
    cause: 'This plugin has no option "constructor". Known options: mode, count, token.',
  },
  {
    label: "a value that does not fit",
    userConfig: OPTIONS,
    pairs: [
      { key: "mode", text: MARKED },
      { key: "count", text: MARKED },
    ],
    cause: "count: It takes a number between 1 and 5.",
  },
  {
    label: "a value that does not fit before one that does",
    userConfig: OPTIONS,
    pairs: [
      { key: "count", text: MARKED },
      { key: "count", text: "3" },
    ],
    cause: "count: It takes a number between 1 and 5.",
  },
  {
    label: "a value of a sensitive option",
    userConfig: OPTIONS,
    pairs: [{ key: "token", text: MARKED }],
    cause: "token is sensitive, and claude-plugins.json cannot hold its value.",
  },
]) {
  test(`D-PO1-07: saves nothing for ${label} and says why without the value`, async (t) => {
    // arrange
    const tree = await createTree(t, "refused");
    await seedDemo(tree.user, userConfig);
    const before = await writeUserConfig(tree, DECLARED);

    // act
    const notification = await configure(tree, pairs);

    // assert
    assert.deepStrictEqual(notification, {
      message:
        "A plugin operation has failed.\n\n● catalog [user]\n" +
        `  ⊘ demo (failed) {invalid options}\n    cause: ${cause}`,
      severity: "error",
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

test("D-PO1-07: gives every undeclared key in one line and each refused value its own, and saves nothing", async (t) => {
  // arrange
  const tree = await createTree(t, "every-refusal");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);

  // act
  const notification = await configure(tree, [
    { key: "token", text: MARKED },
    { key: "nokey", text: MARKED },
    { key: "mode", text: "slow" },
    { key: "count", text: MARKED },
    { key: "other", text: MARKED },
    { key: "nokey", text: MARKED },
    { key: "count", text: "9" },
  ]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [user]\n" +
      "  ⊘ demo (failed) {invalid options}\n" +
      '    cause: This plugin has no options "nokey", "other". Known options: mode, count, token.\n' +
      "    cause: token is sensitive, and claude-plugins.json cannot hold its value.\n" +
      "    cause: count: It takes a number between 1 and 5.",
    severity: "error",
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("D-PO1-07: gives JSON output one cause entry for each reason and no other member", async (t) => {
  // arrange
  const tree = await createTree(t, "json");
  await seedDemo(tree.project, OPTIONS);
  const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary("json");

  // act
  await configurePlugin({
    ctx,
    run,
    cwd: tree.cwd,
    plugin: "demo",
    marketplace: "catalog",
    pairs: [
      { key: "nokey", text: MARKED },
      { key: "count", text: MARKED },
    ],
  });

  // assert
  capture.assertValid();
  verifyBoundary();
  assert.deepStrictEqual(capture.entries, [
    {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        origin: run.origin,
        kind: "cascade",
        severity: "error",
        needsReload: false,
        summary: "A plugin operation has failed.",
        marketplaces: [
          {
            name: "catalog",
            scope: "project",
            plugins: [
              {
                id: "demo@catalog",
                name: "demo",
                scope: "project",
                status: "failed",
                reasons: ["invalid options"],
                cause: {
                  causeChain: [
                    'This plugin has no option "nokey". Known options: mode, count, token.',
                    "count: It takes a number between 1 and 5.",
                  ],
                  truncated: false,
                },
                leaks: [],
                rollbackPartial: [],
              },
            ],
          },
        ],
      },
    },
  ]);
});

test("D-PG10-25: saves nothing while the options of the record do not parse, and says how to restore them", async (t) => {
  // arrange
  const tree = await createTree(t, "unparsed");
  await seedDemo(tree.project, MARKED);

  // act
  const notification = await configure(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [project]\n" +
      "  ⊘ demo (failed) {unreadable}\n" +
      "    cause: The plugin options in the install record of demo@catalog do not parse " +
      "(userConfig is not an object). Run /claude:plugin disable demo@catalog --scope project " +
      "and then /claude:plugin enable demo@catalog --scope project to restore them.",
    severity: "error",
  });
  await assert.rejects(readFile(tree.user.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
});

test("D-PO1-09: fails as unreadable for a store that is no object and repeats no value", async (t) => {
  // arrange
  const tree = await createTree(t, "store");
  await seedDemo(tree.project, OPTIONS);
  const before = await writeUserConfig(tree, { pluginConfigs: [MARKED] });

  // act
  const notification = await configure(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [project]\n" +
      "  ⊘ demo (failed) {unreadable}\n" +
      '    cause: "pluginConfigs" in claude-plugins.json is not an object',
    severity: "error",
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("fails as lock held in the user scope and changes no file while another process holds the lock", async (t) => {
  // arrange
  const tree = await createTree(t, "lock");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);
  const release = await lockfile.lock(tree.user.extensionRoot, {
    lockfilePath: tree.user.stateLockFile,
    realpath: false,
  });
  t.after(() => release());

  // act
  const notification = await configure(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [user]\n" +
      "  ⊘ demo (failed) {lock held}\n" +
      "    cause: Another pi-claude-marketplace operation is in progress for user scope " +
      "(.state-lock). Retry after it completes.",
    severity: "error",
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("fails as unreadable with no absolute path when the extension's folder cannot be made", async (t) => {
  // arrange
  const tree = await createTree(t, "folder");
  await mkdir(path.dirname(tree.user.extensionRoot), { recursive: true });
  await writeFile(tree.user.extensionRoot, "a file", "utf8");

  // act
  const notification = await configure(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [user]\n" +
      "  ⊘ demo (failed) {unreadable}\n" +
      "    cause: EEXIST: file already exists, mkdir 'pi-claude-marketplace'",
    severity: "error",
  });
});

test("D-NBC-06: writes no base config whose absence protects a recorded plugin", async (t) => {
  // arrange
  const tree = await createTree(t, "protected");
  await seedDemo(tree.user, OPTIONS);

  // act
  const notification = await configure(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "Some operations have failed.\n\n" +
      "⊘ claude-plugins.json [user] (failed) {not found}\n" +
      "  ⊘ claude-plugins.json (failed) {not found}\n" +
      "    cause: The base config (claude-plugins.json) is missing, so applying the configs would " +
      "remove plugins or marketplaces that state.json records. Nothing was changed. Restore " +
      "claude-plugins.json, or run /claude:plugin reset --scope user --keep-data to write it " +
      "from state.json.\n\nReconcile pending: 2 failures",
    severity: "error",
  });
  await assert.rejects(readFile(tree.user.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
});

test("D-PO1-09: writes no typed or saved value into the debug log", async (t) => {
  // arrange
  const tree = await createTree(t, "debug");
  await seedDemo(tree.project, MARKED);
  await writeUserConfig(tree, {
    pluginConfigs: { "demo@catalog": { options: { mode: MARKED } } },
  });
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previousDebug === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const debugLines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    debugLines.push(String(line));
  });

  // act
  await configure(tree, [{ key: "count", text: MARKED }]);

  // assert
  assert.deepStrictEqual(
    debugLines.filter((line) => line.includes(MARKED)),
    [],
  );
});
