// Owner suite for orchestrators/plugin/option-save.ts (D-PO1-07, D-PO3-03).
//
// Each case records a plugin in a case-owned hermetic tree, runs the save, and
// states its answer and the bytes of the user's config file and secrets file.

import assert from "node:assert/strict";
import fs from "node:fs";
import { mkdir, readFile, readlink, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import {
  listPluginOptions,
  type OptionSelection,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts";
import {
  installedPlugins,
  optionPreview,
  savePluginOptions,
  type OptionSaveAnswer,
  type OptionSaveRequest,
  type SyncPluginServers,
  type TypedOption,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { optionOwnerOf } from "../../../extensions/pi-claude-marketplace/persistence/option-owner.ts";
import { StateLockHeldError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import {
  marketplaceRecord,
  pluginRecord,
  savedKey,
  seedState,
  stateFor,
} from "../scope-state-seeds.ts";

import type { OptionOwner } from "../../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

const CATALOG = marketplaceRecord("catalog", "user", "/sources/catalog", {});

/** Whose saved values the plugins of the catalog get. */
const DEMO = optionOwnerOf("demo", CATALOG);
const OTHER = optionOwnerOf("other", CATALOG);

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
  const { cwd } = await createHermeticEnvironment(t, `option-save-${label}-`);
  return { cwd, user: locationsFor("user", cwd), project: locationsFor("project", cwd) };
}

/**
 * The longest text for the option `mode` in three-byte characters: with the
 * name `CLAUDE_PLUGIN_OPTION_MODE`, `=`, and the null byte, it has 131,072 bytes.
 */
const LONGEST_WORD = `${"漢".repeat(43_681)}ab`;

test("previews a shared option against both rules and the files that hold it", () => {
  // arrange
  const mode = { type: "string", title: "Mode", description: "The mode." } as const;
  const preview = optionPreview(
    [
      { scope: "project", options: { mode } },
      { scope: "user", options: { mode: { ...mode, options: ["slow", "fast"] } } },
    ],
    { kind: "values", values: new Map([["mode", "slow"]]) },
  );

  // act
  const reasons = ["fast", "other", "", LONGEST_WORD + "z"].map((text) =>
    preview({ key: "mode", text }),
  );

  // assert
  assert.deepStrictEqual(reasons, [
    undefined,
    "mode must be one of: slow, fast",
    'mode must not be empty. To remove a saved value, delete its key from the entry of the plugin in "pluginConfigs" in claude-plugins.json.',
    "mode is too long for an environment variable (over 128 KB).",
  ]);
});

/**
 * Records the plugin `demo@catalog` with `userConfig` in the scope of `loc`,
 * from the marketplace folder `source`.
 */
async function seedDemo(
  loc: ScopedLocations,
  userConfig: PluginInstallRecord["userConfig"],
  { version = "1.0.0", enabled = true, source = "/sources/catalog" } = {},
): Promise<void> {
  const record = { ...pluginRecord(`${source}/demo`, enabled), userConfig, version };
  await seedState(loc.extensionRoot, stateFor(loc.scope, source, { demo: record }));
}

async function writeUserConfig(tree: Tree, config: unknown): Promise<string> {
  const bytes = JSON.stringify(config);
  await mkdir(path.dirname(tree.user.baseConfigJsonPath), { recursive: true });
  await writeFile(tree.user.baseConfigJsonPath, bytes, "utf8");
  return bytes;
}

/** The request to save `pairs` for `demo@catalog`. */
function requestFor(
  tree: Tree,
  pairs: readonly TypedOption[],
  { plugin = "demo", projectTrusted = true } = {},
): OptionSaveRequest {
  return { cwd: tree.cwd, projectTrusted, plugin, marketplace: "catalog", pairs };
}

async function save(
  tree: Tree,
  pairs: readonly TypedOption[],
  plugin = "demo",
): Promise<OptionSaveAnswer> {
  return savePluginOptions(requestFor(tree, pairs, { plugin }));
}

/** A notice that a stand-in for the sync gives for one scope. */
function noticeOf(scope: Scope): McpConfigNotice {
  return { kind: "left-unchanged", scope, file: "mcp-adapter.json" };
}

test("saves the values of a user plugin and gives its scope and version", async (t) => {
  // arrange
  const tree = await createTree(t, "user");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const answer = await save(tree, [
    { key: "mode", text: "slow" },
    { key: "count", text: "3" },
  ]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(answer, {
    kind: "saved",
    scopes: [{ scope: "user", version: "1.0.0", enabled: true, synced: true }],
    notices: [],
  });
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow", count: 3 } } },
  });
});

test("D-PO1-05: saves a value that fills the hook variable", async (t) => {
  // arrange
  const tree = await createTree(t, "longest");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const { kind } = await save(tree, [{ key: "mode", text: LONGEST_WORD }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.strictEqual(kind, "saved");
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: LONGEST_WORD } } },
  });
});

test("D-PO1-01: saves the values of a project plugin in the user's file and writes no project file", async (t) => {
  // arrange
  const tree = await createTree(t, "project");
  await seedDemo(tree.project, OPTIONS);

  // act
  const answer = await save(tree, [{ key: "mode", text: "slow" }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(answer, {
    kind: "saved",
    scopes: [{ scope: "project", version: "1.0.0", enabled: true, synced: true }],
    notices: [],
  });
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
  });
  await assert.rejects(readFile(tree.project.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
});

for (const { userEnabled, projectEnabled } of [
  { userEnabled: true, projectEnabled: true },
  { userEnabled: true, projectEnabled: false },
  { userEnabled: false, projectEnabled: true },
  { userEnabled: false, projectEnabled: false },
]) {
  test(`D-PO1-07: saves one value for a plugin of both scopes, user enabled ${userEnabled}, project enabled ${projectEnabled}`, async (t) => {
    // arrange
    const tree = await createTree(t, "both");
    await seedDemo(tree.user, OPTIONS, { version: "2.0.0", enabled: userEnabled });
    await seedDemo(tree.project, OPTIONS, { enabled: projectEnabled });
    await writeUserConfig(tree, DECLARED);

    // act
    const answer = await save(tree, [{ key: "mode", text: "slow" }]);
    const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(answer, {
      kind: "saved",
      scopes: [
        { scope: "user", version: "2.0.0", enabled: userEnabled, synced: userEnabled },
        { scope: "project", version: "1.0.0", enabled: projectEnabled, synced: projectEnabled },
      ],
      notices: [],
    });
    assert.deepStrictEqual(written, {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
    });
    await assert.rejects(readFile(tree.project.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
  });
}

test("D-PO1-07: gives the same answer and the same bytes for the same call again", async (t) => {
  // arrange
  const tree = await createTree(t, "again");
  await seedDemo(tree.user, OPTIONS);
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  const pairs = [
    { key: "mode", text: "slow" },
    { key: "count", text: "3" },
  ];
  const first = await save(tree, pairs);
  const before = await readFile(tree.user.baseConfigJsonPath, "utf8");

  // act
  const second = await save(tree, pairs);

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
    await save(tree, [{ key: "level", text }]);
    const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(written, {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { level: saved } } },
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
  await save(tree, [
    { key: "mode", text: "slow" },
    { key: "level", text: "7" },
  ]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow", level: 7 } } },
  });
});

const WIDE_COUNT = { ...OPTIONS.count, max: 100 };

for (const { label, inUser, inProject, pairs, scope, sentences } of [
  {
    label: "the user's record only",
    inUser: OPTIONS,
    inProject: { ...OPTIONS, count: WIDE_COUNT },
    pairs: [{ key: "count", text: "9" }],
    scope: "user",
    sentences: ["count: It takes a number between 1 and 5."],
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
    sentences: ["count: It takes a number between 1 and 5."],
  },
  {
    label: "both records with one sentence",
    inUser: OPTIONS,
    inProject: OPTIONS,
    pairs: [{ key: "count", text: MARKED }],
    scope: "user",
    sentences: ["count: It takes a number between 1 and 5."],
  },
  {
    label: "both records with two sentences",
    inUser: { ...OPTIONS, count: WIDE_COUNT },
    inProject: OPTIONS,
    pairs: [{ key: "count", text: MARKED }],
    scope: "user",
    sentences: [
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
    sentences: [
      "This plugin has no option with a name that you typed. Known options: level, count, mode, token.",
    ],
  },
]) {
  test(`D-PO1-07: saves nothing when two versions are installed and a pair is refused by ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "both-refused");
    await seedDemo(tree.user, inUser);
    await seedDemo(tree.project, inProject);
    const before = await writeUserConfig(tree, DECLARED);

    // act
    const answer = await save(tree, pairs);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope,
      reason: "invalid options",
      sentences,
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
  const answer = await save(tree, [{ key: "mode", text: "slow" }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "project",
    reason: "unreadable",
    sentences: [
      "The plugin options in the install record of demo@catalog do not parse " +
        "(userConfig is not an object). Run /claude:plugin disable demo@catalog --scope project " +
        "and then /claude:plugin enable demo@catalog --scope project to restore them.",
    ],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("D-PO1-07: saves the last of several values for one key", async (t) => {
  // arrange
  const tree = await createTree(t, "last");
  await seedDemo(tree.project, OPTIONS);

  // act
  await save(tree, [
    { key: "count", text: "2" },
    { key: "count", text: "3" },
  ]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { count: 3 } } },
  });
});

for (const plugin of ["other", "constructor"]) {
  test(`refuses as not installed for the plugin "${plugin}", which no scope records`, async (t) => {
    // arrange
    const tree = await createTree(t, "absent");
    await seedDemo(tree.user, OPTIONS);
    const before = await writeUserConfig(tree, DECLARED);

    // act
    const answer = await save(tree, [{ key: "mode", text: MARKED }], plugin);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "user",
      reason: "not installed",
      sentences: [],
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

for (const { label, userConfig, pairs, sentence } of [
  {
    label: "a key that the plugin does not declare",
    userConfig: OPTIONS,
    pairs: [
      { key: "mode", text: MARKED },
      { key: "nokey", text: MARKED },
    ],
    sentence:
      "This plugin has no option with a name that you typed. Known options: mode, count, token.",
  },
  {
    label: "a key of a plugin that declares no options",
    userConfig: null,
    pairs: [{ key: "mode", text: MARKED }],
    sentence: "This plugin has no options to set.",
  },
  {
    label: "an inherited property name",
    userConfig: OPTIONS,
    pairs: [{ key: "constructor", text: MARKED }],
    sentence:
      "This plugin has no option with a name that you typed. Known options: mode, count, token.",
  },
  {
    label: "a key with a dot, which names a server's option in Claude Code",
    userConfig: OPTIONS,
    pairs: [{ key: "server.mode", text: MARKED }],
    sentence:
      "This plugin has no option with a name that you typed. Known options: mode, count, token.",
  },
  {
    label: "a value that does not fit",
    userConfig: OPTIONS,
    pairs: [
      { key: "mode", text: MARKED },
      { key: "count", text: MARKED },
    ],
    sentence: "count: It takes a number between 1 and 5.",
  },
  {
    label: "a value that does not fit before one that does",
    userConfig: OPTIONS,
    pairs: [
      { key: "count", text: MARKED },
      { key: "count", text: "3" },
    ],
    sentence: "count: It takes a number between 1 and 5.",
  },
  {
    label: "a value of a sensitive option that does not fit",
    userConfig: OPTIONS,
    pairs: [{ key: "token", text: `${MARKED}\n` }],
    sentence: "token must be a single line.",
  },
  {
    label: "a value one byte too long for the hook variable",
    userConfig: OPTIONS,
    pairs: [{ key: "mode", text: `${LONGEST_WORD}x` }],
    sentence: "mode is too long for an environment variable (over 128 KB).",
  },
]) {
  test(`D-PO1-07: saves nothing for ${label} and says why without the value`, async (t) => {
    // arrange
    const tree = await createTree(t, "refused");
    await seedDemo(tree.user, userConfig);
    const before = await writeUserConfig(tree, DECLARED);

    // act
    const answer = await save(tree, pairs);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "user",
      reason: "invalid options",
      sentences: [sentence],
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

test("D-PO1-07: gives every undeclared key in one sentence and each refused value its own, and saves nothing", async (t) => {
  // arrange
  const tree = await createTree(t, "every-refusal");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);

  // act
  const answer = await save(tree, [
    { key: "token", text: `${MARKED}\n` },
    { key: "nokey", text: MARKED },
    { key: "mode", text: "slow" },
    { key: "count", text: MARKED },
    { key: "other", text: MARKED },
    { key: "nokey", text: MARKED },
    { key: "count", text: "9" },
  ]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "invalid options",
    sentences: [
      "This plugin has no options with 2 of the names that you typed. Known options: mode, count, token.",
      "token must be a single line.",
      "count: It takes a number between 1 and 5.",
    ],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("D-PG10-25: saves nothing while the options of the record do not parse, and says how to restore them", async (t) => {
  // arrange
  const tree = await createTree(t, "unparsed");
  await seedDemo(tree.project, MARKED);

  // act
  const answer = await save(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "project",
    reason: "unreadable",
    sentences: [
      "The plugin options in the install record of demo@catalog do not parse " +
        "(userConfig is not an object). Run /claude:plugin disable demo@catalog --scope project " +
        "and then /claude:plugin enable demo@catalog --scope project to restore them.",
    ],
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
    pluginConfigs: { [DEMO.key]: MARKED },
    member: 'the entry of demo@catalog in "pluginConfigs" in claude-plugins.json',
  },
  {
    label: "options that are null",
    pluginConfigs: { [DEMO.key]: { future: MARKED, options: null } },
    member: '"options" of demo@catalog in claude-plugins.json',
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
      const answer = await save(tree, [{ key: "count", text }]);

      // assert
      assert.deepStrictEqual(answer, {
        kind: "refused",
        scope: "project",
        reason: "unreadable",
        sentences: [`${member} is not an object`],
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
      [OTHER.key]: ["kept"],
      [DEMO.key]: { options: { count: 99, mode: "slow" } },
    },
  });

  // act
  const answer = await save(tree, [{ key: "count", text: "3" }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.strictEqual(answer.kind, "saved");
  assert.deepStrictEqual(written, {
    schemaVersion: 1,
    pluginConfigs: {
      [OTHER.key]: ["kept"],
      [DEMO.key]: { marketplace: "catalog", options: { count: 3, mode: "slow" } },
    },
  });
});

test("refuses as unreadable and keeps the link when the user's file is a link with no target", async (t) => {
  // arrange
  const tree = await createTree(t, "link");
  await seedDemo(tree.project, OPTIONS);
  const target = path.join(tree.cwd, "synced.json");
  await symlink(target, tree.user.baseConfigJsonPath);

  // act
  const answer = await save(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "project",
    reason: "unreadable",
    sentences: [
      "saveConfig contains symlink claude-plugins.json -> synced.json " +
        "(parent: agent, target: claude-plugins.json).",
    ],
  });
  assert.strictEqual(await readlink(tree.user.baseConfigJsonPath), target);
});

test("refuses as lock held in the user scope and changes no file while another process holds the lock", async (t) => {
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
  const answer = await save(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "lock held",
    sentences: [
      "Another pi-claude-marketplace operation is in progress for user scope " +
        "(.state-lock). Retry after it completes.",
    ],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("refuses as unreadable with no absolute path when the extension's folder cannot be made", async (t) => {
  // arrange
  const tree = await createTree(t, "folder");
  await mkdir(path.dirname(tree.user.extensionRoot), { recursive: true });
  await writeFile(tree.user.extensionRoot, "a file", "utf8");

  // act
  const answer = await save(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "unreadable",
    sentences: ["EEXIST: file already exists, mkdir 'pi-claude-marketplace'"],
  });
});

test("D-NBC-06: writes no base config whose absence protects a recorded plugin", async (t) => {
  // arrange
  const tree = await createTree(t, "protected");
  await seedDemo(tree.user, OPTIONS);

  // act
  const answer = await save(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "not-written",
    refusal: { kind: "base-config-missing" },
  });
  await assert.rejects(readFile(tree.user.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
});

test("D-PO1-09: writes no typed or saved value into the debug log", async (t) => {
  // arrange
  const tree = await createTree(t, "debug");
  await seedDemo(tree.project, MARKED);
  await writeUserConfig(tree, {
    pluginConfigs: { [DEMO.key]: { options: { mode: MARKED } } },
  });
  const debugLines = captureDebugLog(t);

  // act
  await save(tree, [{ key: "count", text: MARKED }]);

  // assert
  assert.deepStrictEqual(
    debugLines.filter((line) => line.includes(MARKED)),
    [],
  );
});

/** Saves `mode=slow`, or another text, with `sync` in place of the production step. */
async function saveWith(
  tree: Tree,
  sync: SyncPluginServers,
  { projectTrusted = true, text = "slow" } = {},
): Promise<OptionSaveAnswer> {
  return savePluginOptions(requestFor(tree, [{ key: "mode", text }], { projectTrusted }), sync);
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
  await saveWith(tree, async (input) => {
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
  const config = {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
  };
  assert.deepStrictEqual(synced, [
    { input: { ...target, scope: "user" }, config, lockHeld: false },
    { input: { ...target, scope: "project" }, config, lockHeld: false },
  ]);
});

for (const failing of ["user", "project"] as const) {
  test(`D-PO1-07: keeps the save and gives the failure of the ${failing} scope when its sync throws`, async (t) => {
    // arrange
    const tree = await createTree(t, `sync-throws-${failing}`);
    await seedBothScopes(tree);
    const failure = {
      reason: "lock held",
      error: new Error(
        `Another pi-claude-marketplace operation is in progress for ${failing} scope ` +
          "(.state-lock). Retry after it completes.",
      ),
    };

    // act
    const answer = await saveWith(tree, ({ scope }) =>
      scope === failing
        ? Promise.reject(new StateLockHeldError(scope, tree[scope].stateLockFile))
        : Promise.resolve([noticeOf(scope)]),
    );
    const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

    // assert
    const other = failing === "user" ? "project" : "user";
    const scopes = { user: { version: "2.0.0" }, project: { version: "1.0.0" } };
    assert.deepStrictEqual(answer, {
      kind: "saved",
      scopes: (["user", "project"] as const).map((scope) => ({
        scope,
        ...scopes[scope],
        enabled: true,
        synced: scope === other,
        ...(scope === failing && { failure }),
      })),
      notices: [noticeOf(other)],
    });
    assert.deepStrictEqual(written, {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
    });
  });
}

test("D-PO1-07: gives the notices of the synced scopes, the user scope first", async (t) => {
  // arrange
  const tree = await createTree(t, "sync-notices");
  await seedBothScopes(tree);

  // act
  const answer = await saveWith(tree, ({ scope }) => Promise.resolve([noticeOf(scope)]));

  // assert
  assert.deepStrictEqual(answer, {
    kind: "saved",
    scopes: [
      { scope: "user", version: "2.0.0", enabled: true, synced: true },
      { scope: "project", version: "1.0.0", enabled: true, synced: true },
    ],
    notices: [noticeOf("user"), noticeOf("project")],
  });
});

test("D-PG10-23: syncs only the user scope while Pi does not trust the project", async (t) => {
  // arrange
  const tree = await createTree(t, "sync-untrusted");
  await seedBothScopes(tree);
  const scopes: string[] = [];

  // act
  const answer = await saveWith(
    tree,
    ({ scope }) => {
      scopes.push(scope);
      return Promise.resolve([]);
    },
    { projectTrusted: false },
  );

  // assert
  assert.deepStrictEqual(scopes, ["user"]);
  assert.deepStrictEqual(answer, {
    kind: "saved",
    scopes: [
      { scope: "user", version: "2.0.0", enabled: true, synced: true },
      { scope: "project", version: "1.0.0", enabled: true, synced: false },
    ],
    notices: [],
  });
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
  await saveWith(tree, sync, { text: MARKED });
  const afterRefusal = [...scopes];
  await saveWith(tree, sync);

  // assert
  assert.deepStrictEqual([afterRefusal, scopes], [[], ["project"]]);
});

for (const { label, scopes, pairs, scope, sentences } of [
  {
    label: "a pair that fits",
    scopes: ["project"],
    pairs: [{ key: "mode", text: MARKED }],
    scope: "project",
    sentences: [],
  },
  {
    label: "no pair, for a plugin of both scopes",
    scopes: ["user", "project"],
    pairs: [],
    scope: "user",
    sentences: [],
  },
  {
    label: "a key that the plugin does not declare and a value that does not fit",
    scopes: ["user"],
    pairs: [
      { key: "count", text: MARKED },
      { key: "nokey", text: MARKED },
    ],
    scope: "user",
    sentences: [
      "This plugin has no option with a name that you typed. Known options: mode, count, token.",
      "count: It takes a number between 1 and 5.",
    ],
  },
] as const) {
  test(`D-PO3-03: a fault refuses ${label} and stands first, and nothing is saved`, async (t) => {
    // arrange
    const tree = await createTree(t, "fault");
    for (const name of scopes) {
      await seedDemo(tree[name], OPTIONS);
    }

    const before = await writeUserConfig(tree, DECLARED);
    const fault = "One argument is no pair.";

    // act
    const answer = await savePluginOptions({ ...requestFor(tree, pairs), faults: [fault] });

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope,
      reason: "invalid options",
      sentences: [fault, ...sentences],
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  });
}

const SECRET = "dummy-value-7";

test("saves one edit without rewriting a list, an invalid number or a secret", async (t) => {
  // arrange
  const tree = await createTree(t, "untouched");
  await seedDemo(tree.project, { ...OPTIONS, tags: { ...OPTIONS.mode, multiple: true } });
  const options = { tags: ["one", "two"], count: 55 };
  await writeUserConfig(tree, { ...DECLARED, pluginConfigs: { [DEMO.key]: { options } } });
  const original = await writeSecrets(tree, { token: SECRET, other: "kept" });
  const { expectedFingerprint } = await openProject(tree);

  // act
  const answer = await savePluginOptions({
    ...requestFor(tree, [{ key: "mode", text: "fast" }]),
    scope: "project",
    expectedFingerprint,
  });

  // assert
  assert.strictEqual(answer.kind, "saved");
  assert.deepStrictEqual(await storedJson(tree.user.baseConfigJsonPath), {
    ...DECLARED,
    pluginConfigs: {
      [DEMO.key]: {
        marketplace: "catalog",
        options: { tags: ["one", "two"], count: 55, mode: "fast" },
      },
    },
  });
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), original);
});

test("keeps a masked replacement in the secrets file when only the file marks it", async (t) => {
  // arrange
  const tree = await createTree(t, "store-secret");
  await seedDemo(tree.project, OPTIONS);
  const config = await writeUserConfig(tree, DECLARED);
  await writeSecrets(tree, { mode: SECRET });
  const { expectedFingerprint } = await openProject(tree);

  // act
  const answer = await savePluginOptions({
    ...requestFor(tree, [{ key: "mode", text: "replacement" }]),
    scope: "project",
    expectedFingerprint,
  });

  // assert
  assert.strictEqual(answer.kind, "saved");
  assert.deepStrictEqual(
    await storedJson(tree.user.secretsJsonPath),
    savedSecrets({ mode: "replacement" }),
  );
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
});

test("hides the choices of a key that the other scope marks sensitive", async (t) => {
  // arrange
  const tree = await createTree(t, "choices");
  await seedDemo(tree.project, {
    mode: { ...OPTIONS.mode, options: [SECRET, "two"], default: SECRET },
  });
  await seedDemo(tree.user, { mode: OPTIONS.token });
  const config = await writeUserConfig(tree, DECLARED);
  const { expectedFingerprint, preview } = await openProject(tree);
  const pair = { key: "mode", text: "three" };

  // act
  const reason = preview(pair);
  const answer = await savePluginOptions({
    ...requestFor(tree, [pair]),
    scope: "project",
    expectedFingerprint,
  });

  // assert
  assert.strictEqual(reason, "mode must match a listed choice.");
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "project",
    reason: "invalid options",
    sentences: [reason],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
  assert.strictEqual(await storedJson(tree.user.secretsJsonPath), undefined);
});

test("explains an invalid protected number without repeating it", async (t) => {
  // arrange
  const tree = await createTree(t, "number");
  await seedDemo(tree.project, OPTIONS);
  await writeSecrets(tree, { count: "3" });
  const { preview } = await openProject(tree);

  // act
  const reason = preview({ key: "count", text: "123456" });

  // assert
  assert.strictEqual(reason, "count: It takes a number between 1 and 5.");
});

test("refuses an editor request without its original scope", async (t) => {
  // arrange
  const tree = await createTree(t, "scope");
  await seedDemo(tree.project, OPTIONS);
  const config = await writeUserConfig(tree, DECLARED);
  const { expectedFingerprint } = await openProject(tree);

  // act
  const answer = await savePluginOptions({
    ...requestFor(tree, [{ key: "count", text: "1" }]),
    expectedFingerprint,
  });

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "project",
    reason: "source mismatch",
    sentences: ["The installation or its options changed. Open Configure again."],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
});

/** The content of a secrets file that a save wrote, with `options` for the plugin of `owner`. */
function savedSecrets(options: unknown, owner: OptionOwner = DEMO): unknown {
  return { pluginSecrets: { [owner.key]: { marketplace: "catalog", options } } };
}

/** Writes the user's secrets file with `options` in the entry `key`, and gives its bytes. */
async function writeSecrets(tree: Tree, options: unknown, key = DEMO.key): Promise<string> {
  const bytes = JSON.stringify({ pluginSecrets: { [key]: { options } } });
  await mkdir(path.dirname(tree.user.secretsJsonPath), { recursive: true });
  await writeFile(tree.user.secretsJsonPath, bytes, { mode: 0o600 });
  return bytes;
}

test("D-PO4-02: takes the old values of the saved keys out of the secrets file and keeps the rest", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-move");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  await writeSecrets(tree, { mode: SECRET, token: "dummy-value-8", count: "4" });

  // act
  const answer = await save(tree, [
    { key: "mode", text: "slow" },
    { key: "count", text: "3" },
  ]);
  const config: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));
  const secrets: unknown = JSON.parse(await readFile(tree.user.secretsJsonPath, "utf8"));

  // assert
  assert.strictEqual(answer.kind, "saved");
  assert.deepStrictEqual(config, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow", count: 3 } } },
  });
  assert.deepStrictEqual(secrets, savedSecrets({ token: "dummy-value-8" }));
});

test("D-PO4-02: does not write a secrets file that holds no saved key", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-untouched");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  const bytes = await writeSecrets(tree, { token: SECRET });
  const before = await stat(tree.user.secretsJsonPath, { bigint: true });

  // act
  const { kind } = await save(tree, [{ key: "mode", text: "slow" }]);
  const after = await stat(tree.user.secretsJsonPath, { bigint: true });

  // assert
  assert.strictEqual(kind, "saved");
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), bytes);
  assert.deepStrictEqual([after.ino, after.ctimeNs], [before.ino, before.ctimeNs]);
});

test("D-PO4-03: writes the secrets file before claude-plugins.json", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-order");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  await writeSecrets(tree, { mode: SECRET });
  const renameSpy = t.mock.method(fs, "rename");

  // act
  await saveWith(tree, () => Promise.resolve([]));

  // assert
  assert.deepStrictEqual(
    renameSpy.mock.calls.map(({ arguments: [, target] }) => target),
    [tree.user.secretsJsonPath, tree.user.baseConfigJsonPath],
  );
});

test("D-PO4-03: a removal that fails changes no file and gives only its error", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-link");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);
  const target = path.join(tree.cwd, "synced.json");
  const secrets = JSON.stringify(savedSecrets({ mode: SECRET }));
  await writeFile(target, secrets);
  await symlink(target, tree.user.secretsJsonPath);

  // act
  const answer = await save(tree, [{ key: "mode", text: MARKED }]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "unreadable",
    sentences: [
      "claude-plugins.secrets.json contains symlink claude-plugins.secrets.json -> synced.json " +
        "(parent: agent, target: claude-plugins.secrets.json).",
    ],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  assert.strictEqual(await readFile(target, "utf8"), secrets);
});

test("D-PO4-03: a write that fails after the removal says which old values are gone", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-gone");
  await seedDemo(tree.user, OPTIONS);
  const target = path.join(tree.cwd, "synced.json");
  const before = JSON.stringify(DECLARED);
  await writeFile(target, before);
  await symlink(target, tree.user.baseConfigJsonPath);
  await writeSecrets(tree, { mode: SECRET });

  // act
  const answer = await save(tree, [
    { key: "mode", text: MARKED },
    { key: "count", text: "3" },
  ]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "unreadable",
    sentences: [
      "The values of mode, count are not saved, and the old value of mode is gone from " +
        "claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is writable, " +
        "and then run the command again.",
      "saveConfig contains symlink claude-plugins.json -> synced.json " +
        "(parent: agent, target: claude-plugins.json).",
    ],
  });
  assert.strictEqual(await readFile(target, "utf8"), before);
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), "{}\n");
});

for (const { label, pluginConfigs, sentences } of [
  {
    label: "only the secrets",
    pluginConfigs: {},
    sentences: [],
  },
  {
    label: "the saved options and the secrets",
    pluginConfigs: [MARKED],
    sentences: ['"pluginConfigs" in claude-plugins.json is not an object'],
  },
]) {
  test(`D-PO4-01: changes no file while ${label} cannot be read, claude-plugins.json first`, async (t) => {
    // arrange
    const tree = await createTree(t, "secrets-unreadable");
    await seedDemo(tree.user, OPTIONS);
    const before = await writeUserConfig(tree, { ...DECLARED, pluginConfigs });
    const secrets = await writeSecrets(tree, SECRET);

    // act
    const answer = await save(tree, [{ key: "nokey", text: MARKED }]);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "user",
      reason: "unreadable",
      sentences: [
        ...sentences,
        '"options" of demo@catalog in claude-plugins.secrets.json is not an object',
      ],
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
  });
}

test("D-PO4-02 / D-PO5-03: the servers of the plugin follow the secret that they name, and make no entry when a value replaces it", async (t) => {
  // arrange
  const tree = await createTree(t, "secrets-servers");
  const source = path.join(tree.cwd, "catalog");
  await mkdir(path.join(source, "demo"), { recursive: true });
  const record = {
    ...pluginRecord(path.join(source, "demo"), true),
    userConfig: OPTIONS,
    mcpServerConfigs: [
      { name: "keyed", config: { command: "srv", args: ["${user_config.mode}"] } },
    ],
  };
  await seedState(tree.user.extensionRoot, stateFor("user", source, { demo: record }));
  await writeUserConfig(tree, DECLARED);
  await writeSecrets(tree, { mode: SECRET }, savedKey("demo@catalog", source));
  const marker = { plugin: "demo", marketplace: "catalog" };
  await writeFile(
    tree.user.mcpAdapterJsonPath,
    JSON.stringify({
      mcpServers: {
        plugin_demo_keyed_: { command: "srv", args: ["fast"], _piClaudeMarketplace: marker },
      },
    }),
  );

  // act
  const beforeMove = await save(tree, [{ key: "count", text: "3" }]);
  const whileSecret = await storedJson(tree.user.mcpAdapterJsonPath);
  const afterMove = await save(tree, [{ key: "mode", text: "slow" }]);

  // assert
  assert.deepStrictEqual(
    [beforeMove, afterMove].map((answer) => (answer.kind === "saved" ? answer.notices : answer)),
    [[], []],
  );
  assert.deepStrictEqual(
    [whileSecret, await storedJson(tree.user.mcpAdapterJsonPath)],
    [{ mcpServers: {} }, { mcpServers: {} }],
  );
});

const SENSITIVE = { title: "Key", description: "The key.", sensitive: true };

/** The parsed text of a file, or nothing when there is no file. */
async function storedJson(filePath: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch (error) {
    assert.strictEqual((error as NodeJS.ErrnoException).code, "ENOENT");
    return undefined;
  }
}

/** Both files of the user that hold option values, as they are now. */
async function storedValues(tree: Tree): Promise<{ config: unknown; secrets: unknown }> {
  return {
    config: await storedJson(tree.user.baseConfigJsonPath),
    secrets: await storedJson(tree.user.secretsJsonPath),
  };
}

/** Another folder whose marketplace has the name `catalog` too. */
const SECOND_SOURCE = "/sources/second";

async function openProject(tree: Tree): Promise<OptionSelection> {
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  let selection: OptionSelection | undefined;
  await listPluginOptions({
    ctx,
    run: runWithNothingLoaded(),
    cwd: tree.cwd,
    target: { plugin: "demo", marketplace: "catalog" },
    scopes: ["project", "user"],
    interactive: async ([entry]) => {
      selection = await entry?.open("project");
    },
  });
  verifyBoundary();
  assert.ok(selection);
  return selection;
}

test("a named lookup selects only the requested marketplace after a rename", async (t) => {
  // arrange
  const tree = await createTree(t, "named");
  const source = "/sources/catalog";
  const demo = { ...pluginRecord(`${source}/demo`, true), userConfig: OPTIONS };
  const state = stateFor("user", source, { demo });
  state.marketplaces["old"] = marketplaceRecord("old", "user", source, { demo });
  await seedState(tree.user.extensionRoot, state);

  // act
  const matches = await installedPlugins(requestFor(tree, []), ["user"]);

  // assert
  assert.deepStrictEqual(
    matches.map(({ owner }) => owner),
    [DEMO],
  );
});

test("a change in sensitivity under the old marketplace name stops a project save", async (t) => {
  // arrange
  const tree = await createTree(t, "renamed");
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  const source = "/sources/catalog";
  const demo = { ...pluginRecord(`${source}/demo`, true), userConfig: OPTIONS };
  const old = marketplaceRecord("old", "user", source, { demo });
  const state = { ...stateFor("user", source, {}), marketplaces: { old } };
  await seedState(tree.user.extensionRoot, state);
  const { expectedFingerprint } = await openProject(tree);
  old.plugins["demo"] = { ...demo, userConfig: { ...OPTIONS, mode: OPTIONS.token } };
  await seedState(tree.user.extensionRoot, state);
  const before = await storedValues(tree);

  // act
  const answer = await savePluginOptions({
    ...requestFor(tree, [{ key: "mode", text: "slow" }]),
    scope: "project",
    expectedFingerprint,
  });

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "project",
    reason: "source mismatch",
    sentences: ["The installation or its options changed. Open Configure again."],
  });
  assert.deepStrictEqual(await storedValues(tree), before);
});

for (const { label, change } of [
  {
    label: "a replacement source",
    change: (tree: Tree) => seedDemo(tree.project, OPTIONS, { source: SECOND_SOURCE }),
  },
  {
    label: "a changed rule",
    change: (tree: Tree) =>
      seedDemo(tree.project, { ...OPTIONS, count: { ...OPTIONS.count, max: 7 } }),
  },
  {
    label: "a removed key",
    change: (tree: Tree) => seedDemo(tree.project, { mode: OPTIONS.mode }),
  },
  {
    label: "a new declaration in the other scope",
    change: (tree: Tree) => seedDemo(tree.user, OPTIONS),
  },
  { label: "a new secret", change: (tree: Tree) => writeSecrets(tree, { mode: SECRET }) },
  {
    label: "a change in sensitivity",
    change: (tree: Tree) =>
      seedDemo(tree.project, { ...OPTIONS, mode: { ...OPTIONS.mode, sensitive: true } }),
  },
]) {
  test(`rejects a draft after ${label} without writing either file`, async (t) => {
    // arrange
    const tree = await createTree(t, "stale");
    await seedDemo(tree.project, OPTIONS);
    await writeUserConfig(tree, DECLARED);
    const { expectedFingerprint } = await openProject(tree);
    await change(tree);
    const before = await storedValues(tree);

    // act
    const answer = await savePluginOptions({
      ...requestFor(tree, [{ key: "mode", text: "slow" }]),
      scope: "project",
      expectedFingerprint,
    });

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "project",
      reason: "source mismatch",
      sentences: ["The installation or its options changed. Open Configure again."],
    });
    assert.deepStrictEqual(await storedValues(tree), before);
  });
}

const SECOND_DEMO = optionOwnerOf("demo", {
  ...CATALOG,
  marketplaceRoot: SECOND_SOURCE,
  manifestPath: `${SECOND_SOURCE}/.claude-plugin/marketplace.json`,
});

for (const { label, pair } of [
  { label: "an option", pair: { key: "mode", text: "slow" } },
  { label: "a sensitive option", pair: { key: "token", text: SECRET } },
  { label: "a text that no option takes", pair: { key: "count", text: MARKED } },
]) {
  test(`D-PO-06: saves nothing of ${label} for a plugin that the two scopes have from two sources`, async (t) => {
    // arrange
    const tree = await createTree(t, "two-sources");
    await seedDemo(tree.user, OPTIONS);
    await seedDemo(tree.project, OPTIONS, { source: SECOND_SOURCE });
    const config = await writeUserConfig(tree, {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { options: { mode: "fast" } } },
    });
    const secrets = await writeSecrets(tree, { token: "dummy-value-8" });
    const synced: Scope[] = [];

    // act
    const answer = await savePluginOptions(requestFor(tree, [pair]), ({ scope }) => {
      synced.push(scope);
      return Promise.resolve([]);
    });

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "user",
      reason: "source mismatch",
      sentences: [
        "The user scope and the project scope have demo@catalog from two different sources, so " +
          "each has its own values. To save a value for one of them, run /claude:plugin install " +
          "demo@catalog --scope user --config KEY=VALUE, or the same command with --scope project.",
      ],
    });
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
    assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
    assert.deepStrictEqual(synced, []);
  });
}

for (const { scope, owner } of [
  { scope: "user", owner: DEMO },
  { scope: "project", owner: SECOND_DEMO },
] as const) {
  test(`D-PO-06: saves for the source of the ${scope} scope a value that only the other source's option refuses, and a secret, and syncs that scope alone`, async (t) => {
    // arrange
    const tree = await createTree(t, "one-of-two-sources");
    const accepting = { ...OPTIONS, count: { ...OPTIONS.count, max: 100 } };
    await seedDemo(tree.user, scope === "user" ? accepting : OPTIONS);
    await seedDemo(tree.project, scope === "project" ? accepting : OPTIONS, {
      source: SECOND_SOURCE,
    });
    await writeUserConfig(tree, DECLARED);

    // act
    const answer = await savePluginOptions(
      {
        ...requestFor(tree, [
          { key: "count", text: "9" },
          { key: "token", text: SECRET },
        ]),
        scope,
      },
      (input) => Promise.resolve([noticeOf(input.scope)]),
    );
    const { config, secrets } = await storedValues(tree);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "saved",
      scopes: [{ scope, version: "1.0.0", enabled: true, synced: true }],
      notices: [noticeOf(scope)],
    });
    assert.deepStrictEqual(config, {
      ...DECLARED,
      pluginConfigs: { [owner.key]: { marketplace: "catalog", options: { count: 9 } } },
    });
    assert.deepStrictEqual(secrets, savedSecrets({ token: SECRET }, owner));
  });
}

test("D-PO-06: a save for one scope judges and shows the other scope with the same source too", async (t) => {
  // arrange
  const tree = await createTree(t, "one-source-scope");
  await seedDemo(tree.user, OPTIONS, { version: "2.0.0" });
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const answer = await savePluginOptions(
    { ...requestFor(tree, [{ key: "mode", text: "slow" }]), scope: "project" },
    () => Promise.resolve([]),
  );

  // assert
  assert.deepStrictEqual(answer, {
    kind: "saved",
    scopes: [
      { scope: "user", version: "2.0.0", enabled: true, synced: true },
      { scope: "project", version: "1.0.0", enabled: true, synced: true },
    ],
    notices: [],
  });
});

test("D-PO-06: refuses as not installed a save for a scope that does not have the plugin", async (t) => {
  // arrange
  const tree = await createTree(t, "scope-without-record");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);

  // act
  const answer = await savePluginOptions({
    ...requestFor(tree, [{ key: "mode", text: "slow" }]),
    scope: "project",
  });

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "not installed",
    sentences: [],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

for (const { label, option, text, saved } of [
  { label: "a text", option: { type: "string" }, text: ` ${SECRET} `, saved: SECRET },
  { label: "a number", option: { type: "number" }, text: "7.0", saved: "7" },
  { label: "a boolean", option: { type: "boolean" }, text: "yes", saved: "true" },
  {
    label: "two values of an option with multiple",
    option: { type: "string", multiple: true },
    text: `${SECRET},dummy-value-8`,
    saved: `${SECRET},dummy-value-8`,
  },
]) {
  test(`D-PO4-01: saves ${label} of a sensitive option as a text in the secrets file`, async (t) => {
    // arrange
    const tree = await createTree(t, "secret-text");
    await seedDemo(tree.user, { key: { ...SENSITIVE, ...option } });
    await writeUserConfig(tree, DECLARED);

    // act
    const answer = await save(tree, [{ key: "key", text }]);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "saved",
      scopes: [{ scope: "user", version: "1.0.0", enabled: true, synced: true }],
      notices: [],
    });
    assert.deepStrictEqual(await storedValues(tree), {
      config: DECLARED,
      secrets: savedSecrets({ key: saved }),
    });
  });
}

for (const { label, inUser, inProject, text, saved } of [
  {
    label: "keeps the text as typed for a number and a text",
    inUser: { ...NUMBER, sensitive: true },
    inProject: { ...TEXT, sensitive: true },
    text: "3.10",
    saved: "3.10",
  },
  {
    label: "saves a secret that only the user's version marks",
    inUser: { ...TEXT, sensitive: true },
    inProject: TEXT,
    text: SECRET,
    saved: SECRET,
  },
  {
    label: "saves a secret that only the project's version marks",
    inUser: TEXT,
    inProject: { ...TEXT, sensitive: true },
    text: SECRET,
    saved: SECRET,
  },
]) {
  test(`D-PO4-02: ${label} in the secrets file when two versions are installed`, async (t) => {
    // arrange
    const tree = await createTree(t, "secret-two-versions");
    await seedDemo(tree.user, { level: inUser });
    await seedDemo(tree.project, { level: inProject });
    await writeUserConfig(tree, DECLARED);

    // act
    const { kind } = await save(tree, [{ key: "level", text }]);

    // assert
    assert.strictEqual(kind, "saved");
    assert.deepStrictEqual(await storedValues(tree), {
      config: DECLARED,
      secrets: savedSecrets({ level: saved }),
    });
  });
}

const RETRY =
  "Make sure that the user's claude-plugins.json is writable, and then run the command again.";
const TOKEN_SAVED =
  "The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json " +
  "could not be written.";
const LINK_ERROR =
  "saveConfig contains symlink claude-plugins.json -> synced.json " +
  "(parent: agent, target: claude-plugins.json).";

for (const { label, inUser, inProject, projectTrusted, file } of [
  {
    label: "an untrusted project alone calls it not sensitive",
    inUser: undefined,
    inProject: { level: TEXT },
    projectTrusted: false,
    file: "config",
  },
  {
    label: "an untrusted project alone declares it, beside a user plugin without it",
    inUser: { other: TEXT },
    inProject: { level: TEXT },
    projectTrusted: false,
    file: "config",
  },
  {
    label: "an untrusted project alone marks it as sensitive",
    inUser: { level: TEXT },
    inProject: { level: { ...TEXT, sensitive: true } },
    projectTrusted: false,
    file: "secrets",
  },
  {
    label: "the user scope marks it as sensitive and an untrusted project does not",
    inUser: { level: { ...TEXT, sensitive: true } },
    inProject: { level: TEXT },
    projectTrusted: false,
    file: "secrets",
  },
  {
    label: "the user scope and an untrusted project call it not sensitive",
    inUser: { level: TEXT },
    inProject: { level: TEXT },
    projectTrusted: false,
    file: "config",
  },
  {
    label: "a trusted project alone calls it not sensitive",
    inUser: undefined,
    inProject: { level: TEXT },
    projectTrusted: true,
    file: "config",
  },
] as const) {
  test(`D-PO-07: saves an option in the ${file} file alone when ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "untrusted-mark");
    if (inUser !== undefined) {
      await seedDemo(tree.user, inUser);
    }

    await seedDemo(tree.project, inProject);
    await writeUserConfig(tree, {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { options: { level: "dummy-value-5" } } },
    });
    await writeSecrets(tree, { level: "dummy-value-6" });

    // act
    const { kind } = await savePluginOptions(
      requestFor(tree, [{ key: "level", text: SECRET }], { projectTrusted }),
      () => Promise.resolve([]),
    );

    // assert
    assert.strictEqual(kind, "saved");
    assert.deepStrictEqual(
      await storedValues(tree),
      file === "secrets"
        ? { config: DECLARED, secrets: savedSecrets({ level: SECRET }) }
        : {
            config: {
              ...DECLARED,
              pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { level: SECRET } } },
            },
            secrets: {},
          },
    );
  });
}

test("D-PO4-03: writes each file once for a secret and other values, the secrets first", async (t) => {
  // arrange
  const tree = await createTree(t, "both-kinds");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  await writeSecrets(tree, { mode: "dummy-value-6", kept: "dummy-value-8" });
  const renameSpy = t.mock.method(fs, "rename");

  // act
  const answer = await savePluginOptions(
    requestFor(tree, [
      { key: "mode", text: "slow" },
      { key: "token", text: SECRET },
      { key: "count", text: "3" },
    ]),
    () => Promise.resolve([]),
  );

  // assert
  assert.strictEqual(answer.kind, "saved");
  assert.deepStrictEqual(
    renameSpy.mock.calls.map(({ arguments: [, target] }) => target),
    [tree.user.secretsJsonPath, tree.user.baseConfigJsonPath],
  );
  assert.deepStrictEqual(await storedValues(tree), {
    config: {
      ...DECLARED,
      pluginConfigs: {
        [DEMO.key]: { marketplace: "catalog", options: { mode: "slow", count: 3 } },
      },
    },
    secrets: savedSecrets({ kept: "dummy-value-8", token: SECRET }),
  });
});

for (const { label, pairs, stored } of [
  {
    label: "claude-plugins.json for a secret alone",
    pairs: [{ key: "token", text: SECRET }],
    stored: {
      config: undefined,
      secrets: savedSecrets({ token: SECRET }),
    },
  },
  {
    label: "secrets file for another value alone",
    pairs: [{ key: "mode", text: "slow" }],
    stored: {
      config: {
        schemaVersion: 1,
        pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
      },
      secrets: undefined,
    },
  },
]) {
  test(`D-PO4-03: makes no ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "one-file");
    await seedDemo(tree.project, OPTIONS);

    // act
    const { kind } = await save(tree, pairs);

    // assert
    assert.strictEqual(kind, "saved");
    assert.deepStrictEqual(await storedValues(tree), stored);
  });
}

test("D-PO4-03: does not write claude-plugins.json for a secret alone", async (t) => {
  // arrange
  const tree = await createTree(t, "config-untouched");
  await seedDemo(tree.user, OPTIONS);
  const bytes = await writeUserConfig(tree, DECLARED);
  const before = await stat(tree.user.baseConfigJsonPath, { bigint: true });

  // act
  const { kind } = await save(tree, [{ key: "token", text: SECRET }]);
  const after = await stat(tree.user.baseConfigJsonPath, { bigint: true });

  // assert
  assert.strictEqual(kind, "saved");
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), bytes);
  assert.deepStrictEqual([after.ino, after.ctimeNs], [before.ino, before.ctimeNs]);
});

test("D-PO4-03: one refused pair saves neither the secret nor the other value", async (t) => {
  // arrange
  const tree = await createTree(t, "secret-refused");
  await seedDemo(tree.user, OPTIONS);
  const config = await writeUserConfig(tree, DECLARED);
  const secrets = await writeSecrets(tree, { token: "dummy-value-6" });

  // act
  const answer = await save(tree, [
    { key: "token", text: SECRET },
    { key: "mode", text: "slow" },
    { key: "count", text: MARKED },
  ]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "invalid options",
    sentences: ["count: It takes a number between 1 and 5."],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
});

for (const { label, key, options, secrets, places } of [
  {
    label: "the secrets file alone for an option that is not sensitive",
    key: "mode",
    options: { count: 3 },
    secrets: { mode: "dummy-value-6" },
    places: 'in "pluginSecrets" in claude-plugins.secrets.json',
  },
  {
    label: "claude-plugins.json alone for a sensitive option",
    key: "token",
    options: { token: "dummy-value-6" },
    secrets: { mode: "dummy-value-7" },
    places: 'in "pluginConfigs" in claude-plugins.json',
  },
  {
    label: "both files",
    key: "token",
    options: { token: "dummy-value-6" },
    secrets: { token: "dummy-value-7" },
    places:
      'in "pluginConfigs" in claude-plugins.json and in "pluginSecrets" in ' +
      "claude-plugins.secrets.json",
  },
  {
    label: "no file for an option that is not sensitive",
    key: "mode",
    options: { count: 3 },
    secrets: { token: "dummy-value-7" },
    places: 'in "pluginConfigs" in claude-plugins.json',
  },
  {
    label: "no file for a sensitive option",
    key: "token",
    options: { mode: "slow" },
    secrets: { mode: "dummy-value-7" },
    places: 'in "pluginSecrets" in claude-plugins.secrets.json',
  },
]) {
  test(`D-PO4-02: the refusal of an empty text names the place of the old value, with a value in ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "empty-text");
    await seedDemo(tree.user, OPTIONS);
    await writeUserConfig(tree, { ...DECLARED, pluginConfigs: { [DEMO.key]: { options } } });
    await writeSecrets(tree, secrets);

    // act
    const answer = await save(tree, [{ key, text: "" }]);

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "user",
      reason: "invalid options",
      sentences: [
        `${key} must not be empty. To remove a saved value, delete its key from the entry of ` +
          `the plugin ${places}.`,
      ],
    });
  });
}

test("D-PO4-03: a write of the secrets that fails changes no file and gives only its error", async (t) => {
  // arrange
  const tree = await createTree(t, "secret-link");
  await seedDemo(tree.user, OPTIONS);
  const config = await writeUserConfig(tree, DECLARED);
  const target = path.join(tree.cwd, "synced.json");
  await writeFile(target, "{}");
  await symlink(target, tree.user.secretsJsonPath);

  // act
  const answer = await save(tree, [
    { key: "token", text: SECRET },
    { key: "mode", text: "slow" },
  ]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "unreadable",
    sentences: [
      "claude-plugins.secrets.json contains symlink claude-plugins.secrets.json -> synced.json " +
        "(parent: agent, target: claude-plugins.secrets.json).",
    ],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
  assert.strictEqual(await readFile(target, "utf8"), "{}");
});

/** Lets a case lose the lock of a save, as when pi stands still for too long. */
function loseLockOnDemand(t: TestContext): () => void {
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
  return () => {
    loseLock();
  };
}

const LOCK_LOST =
  "The user scope state lock (.state-lock) was lost before the operation finished. " +
  "Run the command again.";

test("D-06: a lock that is lost before the first write changes no file", async (t) => {
  // arrange
  const tree = await createTree(t, "secret-lock-lost");
  await seedDemo(tree.user, OPTIONS);
  const config = await writeUserConfig(tree, DECLARED);
  const secrets = await writeSecrets(tree, { token: "dummy-value-6" });
  const loseLock = loseLockOnDemand(t);
  const parse = JSON.parse;
  t.mock.method(JSON, "parse", (text: string) => {
    if (text === secrets) {
      loseLock();
    }

    return parse(text) as unknown;
  });

  // act
  const answer = await save(tree, [
    { key: "token", text: SECRET },
    { key: "mode", text: "slow" },
  ]);

  // assert
  assert.deepStrictEqual(answer, {
    kind: "refused",
    scope: "user",
    reason: "unreadable",
    sentences: [LOCK_LOST],
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), config);
  assert.strictEqual(await readFile(tree.user.secretsJsonPath, "utf8"), secrets);
});

test("OPTST-02: a save during another one is refused as lock held, and both files hold the values of the first only", async (t) => {
  // arrange
  const tree = await createTree(t, "two-saves");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);
  const rename = fs.rename;
  let second: Promise<OptionSaveAnswer> | undefined;
  t.mock.method(fs, "rename", (...args: Parameters<typeof rename>) => {
    second ??= save(tree, [
      { key: "token", text: "dummy-value-9" },
      { key: "count", text: "4" },
    ]);
    void second.then(() => {
      rename(...args);
    });
  });

  // act
  const first = await save(tree, [
    { key: "token", text: SECRET },
    { key: "mode", text: "slow" },
  ]);

  // assert
  assert.strictEqual(first.kind, "saved");
  assert.deepStrictEqual(await second, {
    kind: "refused",
    scope: "user",
    reason: "lock held",
    sentences: [
      "Another pi-claude-marketplace operation is in progress for user scope " +
        "(.state-lock). Retry after it completes.",
    ],
  });
  assert.deepStrictEqual(await storedValues(tree), {
    config: {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
    },
    secrets: savedSecrets({ token: SECRET }),
  });
});

test("D-PO4-02: takes the old values of the new secrets out of claude-plugins.json in the write of the other values", async (t) => {
  // arrange
  const tree = await createTree(t, "old-plain-values");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { options: { token: "dummy-value-6", mode: "fast" } } },
  });
  const renameSpy = t.mock.method(fs, "rename");

  // act
  const { kind } = await savePluginOptions(
    requestFor(tree, [
      { key: "token", text: SECRET },
      { key: "mode", text: "slow" },
    ]),
    () => Promise.resolve([]),
  );

  // assert
  assert.strictEqual(kind, "saved");
  assert.strictEqual(renameSpy.mock.callCount(), 2);
  assert.deepStrictEqual(await storedValues(tree), {
    config: {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
    },
    secrets: savedSecrets({ token: SECRET }),
  });
});

test("D-PO4-02: a secret alone takes its old value out of claude-plugins.json", async (t) => {
  // arrange
  const tree = await createTree(t, "old-plain-value-alone");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { options: { token: "dummy-value-6" } } },
  });

  // act
  const { kind } = await save(tree, [{ key: "token", text: SECRET }]);

  // assert
  assert.strictEqual(kind, "saved");
  assert.deepStrictEqual(await storedValues(tree), {
    config: DECLARED,
    secrets: savedSecrets({ token: SECRET }),
  });
});

for (const { label, options, oldSecrets, pairs, kind, sentence, secrets } of [
  {
    label: "a secret and another value",
    options: undefined,
    oldSecrets: {},
    pairs: [
      { key: "token", text: SECRET },
      { key: "mode", text: MARKED },
    ],
    kind: "partial",
    sentence: `${TOKEN_SAVED} The value of mode is not saved. ${RETRY}`,
    secrets: { token: SECRET },
  },
  {
    label: "a secret alone with an old value in claude-plugins.json",
    options: { token: "dummy-value-6" },
    oldSecrets: {},
    pairs: [{ key: "token", text: SECRET }],
    kind: "partial",
    sentence: `${TOKEN_SAVED} The old value of token is still in claude-plugins.json. ${RETRY}`,
    secrets: { token: SECRET },
  },
  {
    label: "another value alone with an old value in the secrets file",
    options: undefined,
    oldSecrets: { mode: "dummy-value-6", token: "dummy-value-8" },
    pairs: [{ key: "mode", text: MARKED }],
    kind: "refused",
    sentence:
      "The value of mode is not saved, and the old value of mode is gone from " +
      `claude-plugins.secrets.json. ${RETRY}`,
    secrets: { token: "dummy-value-8" },
  },
  {
    label: "all of them at once",
    options: { token: "dummy-value-6" },
    oldSecrets: { mode: "dummy-value-6", token: "dummy-value-8" },
    pairs: [
      { key: "mode", text: MARKED },
      { key: "count", text: "3" },
      { key: "token", text: SECRET },
    ],
    kind: "partial",
    sentence:
      `${TOKEN_SAVED} The values of mode, count are not saved, and the old value of mode is gone ` +
      "from claude-plugins.secrets.json. The old value of token is still in " +
      `claude-plugins.json. ${RETRY}`,
    secrets: { token: SECRET },
  },
]) {
  test(`D-PO4-03: a failed write of claude-plugins.json says what it left behind for ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t, "second-write-fails");
    await seedDemo(tree.user, OPTIONS);
    const target = path.join(tree.cwd, "synced.json");
    const before = JSON.stringify({
      ...DECLARED,
      ...(options !== undefined && { pluginConfigs: { [DEMO.key]: { options } } }),
    });
    await writeFile(target, before);
    await symlink(target, tree.user.baseConfigJsonPath);
    await writeSecrets(tree, oldSecrets);
    const sync = t.mock.fn(() => Promise.resolve([]));

    // act
    const answer = await savePluginOptions(requestFor(tree, pairs), sync);

    // assert
    assert.deepStrictEqual(answer, {
      kind,
      scope: "user",
      reason: "unreadable",
      sentences: [sentence, LINK_ERROR],
    });
    assert.strictEqual(sync.mock.callCount(), 0);
    assert.strictEqual(await readFile(target, "utf8"), before);
    assert.deepStrictEqual(await storedJson(tree.user.secretsJsonPath), savedSecrets(secrets));
  });
}

for (const { label, pairs, kind, sentence, secrets } of [
  {
    label: "after a new secret",
    pairs: [
      { key: "token", text: SECRET },
      { key: "count", text: "3" },
    ],
    kind: "partial",
    sentence: `${TOKEN_SAVED} The value of count is not saved. ${RETRY}`,
    secrets: { mode: "dummy-value-6", token: SECRET },
  },
  {
    label: "after an old value was taken out",
    pairs: [{ key: "mode", text: "slow" }],
    kind: "refused",
    sentence:
      "The value of mode is not saved, and the old value of mode is gone from " +
      `claude-plugins.secrets.json. ${RETRY}`,
    secrets: { token: "dummy-value-8" },
  },
]) {
  test(`D-06 / D-PO4-03: a lock that is lost ${label} stops the write of claude-plugins.json`, async (t) => {
    // arrange
    const tree = await createTree(t, "lock-lost-between");
    await seedDemo(tree.user, OPTIONS);
    const before = await writeUserConfig(tree, DECLARED);
    await writeSecrets(tree, { mode: "dummy-value-6", token: "dummy-value-8" });
    const loseLock = loseLockOnDemand(t);
    const rename = fs.rename;
    t.mock.method(fs, "rename", (...args: Parameters<typeof rename>) => {
      rename(...args);
      loseLock();
    });
    const sync = t.mock.fn(() => Promise.resolve([]));

    // act
    const answer = await savePluginOptions(requestFor(tree, pairs), sync);

    // assert
    assert.deepStrictEqual(answer, {
      kind,
      scope: "user",
      reason: "unreadable",
      sentences: [sentence, LOCK_LOST],
    });
    assert.strictEqual(sync.mock.callCount(), 0);
    assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
    assert.deepStrictEqual(await storedJson(tree.user.secretsJsonPath), savedSecrets(secrets));
  });
}

for (const { label, source, userConfig } of [
  { label: "the marketplace source", source: "/sources/new", userConfig: OPTIONS },
  { label: "the sensitive mark", source: "/sources/catalog", userConfig: { token: OPTIONS.mode } },
]) {
  test(`refuses the draft when ${label} changes before the save`, async (t) => {
    // arrange
    const tree = await createTree(t, "changed");
    await seedDemo(tree.project, OPTIONS);
    const request = requestFor(tree, [{ key: "token", text: MARKED }]);
    const expected = await installedPlugins(request, ["project"]);
    await seedDemo(tree.project, userConfig, { source });

    // act
    const answer = await savePluginOptions({ ...request, expected });

    // assert
    assert.deepStrictEqual(answer, {
      kind: "refused",
      scope: "project",
      reason: "source mismatch",
      sentences: ["The plugin source or its options changed. Open the form again."],
    });
    assert.deepStrictEqual(await storedValues(tree), { config: undefined, secrets: undefined });
  });
}

for (const [label, option, kind] of [
  ["optional text", OPTIONS.mode, "saved"],
  ["required text", { ...OPTIONS.mode, required: true }, "refused"],
  ["secret", OPTIONS.token, "refused"],
  ["number", OPTIONS.count, "refused"],
  ["switch", BOOLEAN, "refused"],
  ["choice", { ...OPTIONS.mode, options: ["fast", "slow"], default: "fast" }, "refused"],
] as const) {
  test(`an empty field for a saved ${label} in the form is ${kind}`, async (t) => {
    // arrange
    const tree = await createTree(t, "clear");
    await seedDemo(tree.project, { mode: option });
    const request = requestFor(tree, [{ key: "mode", text: "" }]);
    const expected = await installedPlugins(request, ["project"]);
    const config = {
      ...DECLARED,
      pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "slow" } } },
    };
    await writeUserConfig(tree, config);

    // act
    const answer = await savePluginOptions({ ...request, expected });

    // assert
    assert.strictEqual(answer.kind, kind);
    assert.deepStrictEqual(await storedValues(tree), {
      config:
        kind === "refused"
          ? config
          : {
              ...DECLARED,
              pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { mode: "" } } },
            },
      secrets: undefined,
    });
  });
}

test("a bare option key identifies the only bundle that declares it", async (t) => {
  // arrange
  const tree = await createTree(t, "one-bundle");
  await seedDemo(tree.user, { "db.mode": OPTIONS.mode });
  await writeUserConfig(tree, DECLARED);

  // act
  const answer = await save(tree, [{ key: "mode", text: "slow" }]);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.strictEqual(answer.kind, "saved");
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { [DEMO.key]: { marketplace: "catalog", options: { "db.mode": "slow" } } },
  });
});

test("an ambiguous bare option does not configure either bundle", async (t) => {
  // arrange
  const tree = await createTree(t, "two-bundles");
  await seedDemo(tree.user, { "db.mode": OPTIONS.mode, "api.mode": OPTIONS.mode });
  const before = await writeUserConfig(tree, DECLARED);

  // act
  const answer = await save(tree, [{ key: "mode", text: "slow" }]);

  // assert
  assert.strictEqual(answer.kind, "refused");
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});
