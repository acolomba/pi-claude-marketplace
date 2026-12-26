// Owner suite for orchestrators/plugin/configure.ts (D-PO1-07).
//
// Each case records a plugin in a case-owned hermetic tree, runs the save, and
// states the notification and the bytes of the user's config file.

import assert from "node:assert/strict";
import { mkdir, readFile, readlink, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import {
  configurePlugin,
  type SyncPluginServers,
  type TypedOption,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { StateLockHeldError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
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

/**
 * The longest text for the option `mode` in three-byte characters: with the
 * name `CLAUDE_PLUGIN_OPTION_MODE`, `=`, and the null byte, it has 131,072 bytes.
 */
const LONGEST_WORD = `${"漢".repeat(43_681)}ab`;

/** Records the plugin `demo@catalog` with `userConfig` in the scope of `loc`. */
async function seedDemo(
  loc: ScopedLocations,
  userConfig: PluginInstallRecord["userConfig"],
  { version = "1.0.0", enabled = true } = {},
): Promise<void> {
  const record = { ...pluginRecord("/sources/catalog/demo", enabled), userConfig, version };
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
    projectTrusted: true,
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

test("D-PO1-05: saves a value that fills the hook variable", async (t) => {
  // arrange
  const tree = await createTree(t, "longest");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const { severity } = await configure(tree, [{ key: "mode", text: LONGEST_WORD }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.strictEqual(severity, undefined);
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { "demo@catalog": { options: { mode: LONGEST_WORD } } },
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

for (const { userEnabled, projectEnabled, hint } of [
  { userEnabled: true, projectEnabled: true, hint: "\n\n/reload to pick up changes" },
  { userEnabled: true, projectEnabled: false, hint: "\n\n/reload to pick up changes" },
  { userEnabled: false, projectEnabled: true, hint: "\n\n/reload to pick up changes" },
  { userEnabled: false, projectEnabled: false, hint: "" },
]) {
  test(`D-PO1-07: saves one value for a plugin of both scopes, user enabled ${userEnabled}, project enabled ${projectEnabled}`, async (t) => {
    // arrange
    const tree = await createTree(t, "both");
    await seedDemo(tree.user, OPTIONS, { version: "2.0.0", enabled: userEnabled });
    await seedDemo(tree.project, OPTIONS, { enabled: projectEnabled });
    await writeUserConfig(tree, DECLARED);

    // act
    const notification = await configure(tree, [{ key: "mode", text: "slow" }]);
    const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(notification, {
      message:
        "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n" +
        `● catalog [user]\n  ● demo v2.0.0 (configured)${hint}`,
    });
    assert.deepStrictEqual(written, {
      ...DECLARED,
      pluginConfigs: { "demo@catalog": { options: { mode: "slow" } } },
    });
    await assert.rejects(readFile(tree.project.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
  });
}

test("D-PO1-07: gives the same row and the same bytes for the same call again", async (t) => {
  // arrange
  const tree = await createTree(t, "again");
  await seedDemo(tree.user, OPTIONS);
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  const pairs = [
    { key: "mode", text: "slow" },
    { key: "count", text: "3" },
  ];
  const first = await configure(tree, pairs);
  const before = await readFile(tree.user.baseConfigJsonPath, "utf8");

  // act
  const second = await configure(tree, pairs);

  // assert
  assert.deepStrictEqual(second, first);
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

const NUMBER = { type: "number", title: "Level", description: "The level." };
const BOOLEAN = { type: "boolean", title: "Level", description: "The level." };
const TEXT = { type: "string", title: "Level", description: "The level." };

for (const { label, inUser, inProject, text, saved } of [
  { label: "a number before a text", inUser: NUMBER, inProject: TEXT, text: "3.10", saved: "3.10" },
  { label: "a number that reads as typed", inUser: NUMBER, inProject: TEXT, text: " 3 ", saved: 3 },
  { label: "a boolean before a text", inUser: BOOLEAN, inProject: TEXT, text: "Yes", saved: "Yes" },
  {
    label: "a number before a list of texts",
    inUser: NUMBER,
    inProject: { ...TEXT, multiple: true },
    text: "0x10",
    saved: "0x10",
  },
  { label: "two numbers", inUser: NUMBER, inProject: NUMBER, text: "3.10", saved: 3.1 },
  { label: "two booleans", inUser: BOOLEAN, inProject: BOOLEAN, text: "yes", saved: true },
  { label: "a text before a number", inUser: TEXT, inProject: NUMBER, text: " 3 ", saved: "3" },
  {
    label: "a boolean whose JSON value is no number",
    inUser: BOOLEAN,
    inProject: NUMBER,
    text: " 1 ",
    saved: "1",
  },
  {
    label: "a number whose JSON value is none of the choices",
    inUser: NUMBER,
    inProject: { ...TEXT, options: ["1e3"], default: "1e3" },
    text: "1e3",
    saved: "1e3",
  },
]) {
  test(`D-PO1-07: saves a value that fits the option of both records for ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "two-types");
    await seedDemo(tree.user, { level: inUser });
    await seedDemo(tree.project, { level: inProject });
    await writeUserConfig(tree, DECLARED);

    // act
    await configure(tree, [{ key: "level", text }]);
    const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(written, {
      ...DECLARED,
      pluginConfigs: { "demo@catalog": { options: { level: saved } } },
    });
  });
}

test("D-PO1-07: knows a key that only one of two records declares", async (t) => {
  // arrange
  const tree = await createTree(t, "one-declares");
  await seedDemo(tree.user, { level: NUMBER });
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  await configure(tree, [
    { key: "mode", text: "slow" },
    { key: "level", text: "7" },
  ]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { "demo@catalog": { options: { mode: "slow", level: 7 } } },
  });
});

const WIDE_COUNT = { ...OPTIONS.count, max: 100 };

for (const { label, inUser, inProject, pairs, scope, causes } of [
  {
    label: "the user's record only",
    inUser: OPTIONS,
    inProject: { ...OPTIONS, count: WIDE_COUNT },
    pairs: [{ key: "count", text: "9" }],
    scope: "user",
    causes: ["count: It takes a number between 1 and 5."],
  },
  {
    label: "the project's record only",
    inUser: { ...OPTIONS, count: WIDE_COUNT },
    inProject: OPTIONS,
    pairs: [
      { key: "mode", text: "slow" },
      { key: "count", text: "9" },
    ],
    scope: "project",
    causes: ["count: It takes a number between 1 and 5."],
  },
  {
    label: "both records with one sentence",
    inUser: OPTIONS,
    inProject: OPTIONS,
    pairs: [{ key: "count", text: MARKED }],
    scope: "user",
    causes: ["count: It takes a number between 1 and 5."],
  },
  {
    label: "both records with two sentences",
    inUser: { ...OPTIONS, count: WIDE_COUNT },
    inProject: OPTIONS,
    pairs: [{ key: "count", text: MARKED }],
    scope: "user",
    causes: [
      "count: It takes a number between 1 and 100.",
      "count: It takes a number between 1 and 5.",
    ],
  },
  {
    label: "neither record declaring the key",
    inUser: { level: NUMBER, count: WIDE_COUNT },
    inProject: OPTIONS,
    pairs: [{ key: "nokey", text: MARKED }],
    scope: "user",
    causes: ['This plugin has no option "nokey". Known options: level, count, mode, token.'],
  },
]) {
  test(`D-PO1-07: saves nothing when two versions are installed and a pair is refused by ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "both-refused");
    await seedDemo(tree.user, inUser);
    await seedDemo(tree.project, inProject);
    const before = await writeUserConfig(tree, DECLARED);

    // act
    const notification = await configure(tree, pairs);

    // assert
    assert.deepStrictEqual(notification, {
      message:
        `A plugin operation has failed.\n\n● catalog [${scope}]\n` +
        `  ⊘ demo (failed) {invalid options}${causes.map((cause) => `\n    cause: ${cause}`).join("")}`,
      severity: "error",
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

test("D-PG10-25: saves nothing while the options of one of two records do not parse", async (t) => {
  // arrange
  const tree = await createTree(t, "one-unparsed");
  await seedDemo(tree.user, OPTIONS);
  await seedDemo(tree.project, MARKED);
  const before = await writeUserConfig(tree, DECLARED);

  // act
  const notification = await configure(tree, [{ key: "mode", text: "slow" }]);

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
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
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
  {
    label: "a value one byte too long for the hook variable",
    userConfig: OPTIONS,
    pairs: [{ key: "mode", text: `${LONGEST_WORD}x` }],
    cause: "mode is too long for an environment variable (over 128 KB).",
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
    projectTrusted: true,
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

for (const { label, pluginConfigs, member } of [
  {
    label: "a store that is a list",
    pluginConfigs: [MARKED],
    member: '"pluginConfigs" in claude-plugins.json',
  },
  {
    label: "an entry that is a text",
    pluginConfigs: { "demo@catalog": MARKED },
    member: 'the entry "demo@catalog" of "pluginConfigs" in claude-plugins.json',
  },
  {
    label: "options that are null",
    pluginConfigs: { "demo@catalog": { future: MARKED, options: null } },
    member: '"options" of "demo@catalog" in claude-plugins.json',
  },
]) {
  for (const { fit, text } of [
    { fit: "fits", text: "3" },
    { fit: "does not fit", text: MARKED },
  ]) {
    test(`D-PO1-07: names the member and writes nothing for ${label} when the typed value ${fit}`, async (t) => {
      // arrange
      const tree = await createTree(t, "store");
      await seedDemo(tree.project, OPTIONS);
      const before = await writeUserConfig(tree, { pluginConfigs });

      // act
      const notification = await configure(tree, [{ key: "count", text }]);

      // assert
      assert.deepStrictEqual(notification, {
        message:
          "A plugin operation has failed.\n\n● catalog [project]\n" +
          `  ⊘ demo (failed) {unreadable}\n    cause: ${member} is not an object`,
        severity: "error",
      });
      assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
    });
  }
}

test("D-PO1-07: replaces a saved value that does not fit and keeps the malformed entry of another plugin", async (t) => {
  // arrange
  const tree = await createTree(t, "replace");
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, {
    pluginConfigs: {
      "other@catalog": ["kept"],
      "demo@catalog": { options: { count: 99, mode: "slow" } },
    },
  });

  // act
  const notification = await configure(tree, [{ key: "count", text: "3" }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(notification, {
    message: "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes",
  });
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: {
      "other@catalog": ["kept"],
      "demo@catalog": { options: { count: 3, mode: "slow" } },
    },
  });
});

test("fails as unreadable and keeps the link when the user's file is a link with no target", async (t) => {
  // arrange
  const tree = await createTree(t, "link");
  await seedDemo(tree.project, OPTIONS);
  const target = path.join(tree.cwd, "synced.json");
  await symlink(target, tree.user.baseConfigJsonPath);

  // act
  const notification = await configure(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [project]\n" +
      "  ⊘ demo (failed) {unreadable}\n" +
      "    cause: saveConfig contains symlink claude-plugins.json -> synced.json " +
      "(parent: agent, target: claude-plugins.json).",
    severity: "error",
  });
  assert.strictEqual(await readlink(tree.user.baseConfigJsonPath), target);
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

/** Saves `mode=slow` with `sync` in place of the production step, and gives every notification. */
async function configureWith(
  tree: Tree,
  sync: SyncPluginServers,
  {
    emissions = 1,
    projectTrusted = true,
    text = "slow",
  }: {
    readonly emissions?: number;
    readonly projectTrusted?: boolean;
    readonly text?: string;
  } = {},
): Promise<readonly Notification[]> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(emissions);
  await configurePlugin(
    {
      ctx,
      run: runWithNothingLoaded(),
      cwd: tree.cwd,
      projectTrusted,
      plugin: "demo",
      marketplace: "catalog",
      pairs: [{ key: "mode", text }],
    },
    sync,
  );
  verifyBoundary();
  return notifications;
}

/** `demo` enabled in both scopes, the user's in version 2.0.0. */
async function seedBothScopes(tree: Tree): Promise<void> {
  await seedDemo(tree.user, OPTIONS, { version: "2.0.0" });
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);
}

test("D-PO1-06: syncs the servers of the user scope and then of the project scope, after the save and with its lock released", async (t) => {
  // arrange
  const tree = await createTree(t, "sync-order");
  await seedBothScopes(tree);
  const synced: unknown[] = [];

  // act
  await configureWith(tree, async (input) => {
    const config: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));
    const lockHeld = await lockfile.check(tree.user.extensionRoot, {
      lockfilePath: tree.user.stateLockFile,
      realpath: false,
    });
    synced.push({ input, config, lockHeld });
    return [];
  });

  // assert
  const target = { cwd: tree.cwd, plugin: "demo", marketplace: "catalog" };
  const config = { ...DECLARED, pluginConfigs: { "demo@catalog": { options: { mode: "slow" } } } };
  assert.deepStrictEqual(synced, [
    { input: { ...target, scope: "user" }, config, lockHeld: false },
    { input: { ...target, scope: "project" }, config, lockHeld: false },
  ]);
});

for (const { failing, project, user } of [
  { failing: "user", project: "", user: " {lock held}" },
  { failing: "project", project: " {lock held}", user: "" },
] as const) {
  test(`D-PO1-07: keeps the row of the ${failing} scope as configured with a warning when its sync throws, and leaves the other row alone`, async (t) => {
    // arrange
    const tree = await createTree(t, `sync-throws-${failing}`);
    await seedBothScopes(tree);
    const cause =
      `\n    cause: The option values are saved, but the ${failing}-scope mcp-adapter.json could not be ` +
      "brought up to date. Run /reload to try again. -> Another pi-claude-marketplace " +
      `operation is in progress for ${failing} scope (.state-lock). Retry after it completes.`;

    // act
    const notifications = await configureWith(tree, ({ scope }) =>
      scope === failing
        ? Promise.reject(new StateLockHeldError(scope, tree[scope].stateLockFile))
        : Promise.resolve([]),
    );
    const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          `● catalog [project]\n  ● demo v1.0.0 (configured)${project}${project && cause}\n\n` +
          `● catalog [user]\n  ● demo v2.0.0 (configured)${user}${user && cause}\n\n` +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
    assert.deepStrictEqual(written, {
      ...DECLARED,
      pluginConfigs: { "demo@catalog": { options: { mode: "slow" } } },
    });
  });
}

test("D-PO1-07: sends the notices of the synced scopes after the rows", async (t) => {
  // arrange
  const tree = await createTree(t, "sync-notices");
  await seedBothScopes(tree);

  // act
  const notifications = await configureWith(
    tree,
    ({ scope }) =>
      Promise.resolve([
        {
          kind: "option-blocked",
          scope,
          file: "mcp-adapter.json",
          plugin: "demo",
          server: "srv",
          marketplace: "mp",
          names: ["count"],
          reason: "unset",
        },
      ]),
    { emissions: 2 },
  );

  // assert
  const line = (scope: string): string =>
    `Server "srv" from demo is held back in the ${scope}-scope mcp-adapter.json, because it names ` +
    "plugin options that have no value: count. Run /claude:plugin configure demo@mp KEY=VALUE to " +
    "save a new value, and then run /reload.";
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n" +
        "● catalog [user]\n  ● demo v2.0.0 (configured)\n\n/reload to pick up changes",
    },
    {
      message: `MCP server left out.\n\n${line("user")}\n${line("project")}`,
      severity: "warning",
    },
  ]);
});

test("D-PG10-23: syncs only the user scope while Pi does not trust the project", async (t) => {
  // arrange
  const tree = await createTree(t, "sync-untrusted");
  await seedBothScopes(tree);
  const scopes: string[] = [];

  // act
  await configureWith(
    tree,
    ({ scope }) => {
      scopes.push(scope);
      return Promise.resolve([]);
    },
    { projectTrusted: false },
  );

  // assert
  assert.deepStrictEqual(scopes, ["user"]);
});

test("D-PO1-07: syncs no scope whose plugin is disabled, and none after a refusal", async (t) => {
  // arrange
  const tree = await createTree(t, "sync-none");
  await seedDemo(tree.user, OPTIONS, { enabled: false });
  await seedDemo(tree.project, { mode: { ...OPTIONS.mode, options: ["slow"], default: "slow" } });
  await writeUserConfig(tree, DECLARED);
  const scopes: string[] = [];
  const sync: SyncPluginServers = ({ scope }) => {
    scopes.push(scope);
    return Promise.resolve([]);
  };

  // act
  await configureWith(tree, sync, { text: MARKED });
  const afterRefusal = [...scopes];
  await configureWith(tree, sync);

  // assert
  assert.deepStrictEqual([afterRefusal, scopes], [[], ["project"]]);
});
