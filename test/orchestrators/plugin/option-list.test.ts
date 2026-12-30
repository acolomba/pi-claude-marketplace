// Owner suite for orchestrators/plugin/option-list.ts (D-PO3-05).
//
// Each case records a plugin in a case-owned hermetic tree, lists its options,
// and states the one notification.

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { configurePlugin } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts";
import { listPluginOptions } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import {
  marketplaceRecord,
  pluginRecord,
  savedKey,
  seedState,
  stateFor,
} from "../scope-state-seeds.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { Notification } from "../../edge/notification-boundary.ts";
import type { TestContext } from "node:test";

const URL_OPTION = { url: { type: "string", title: "Server URL", description: "The server." } };
const DEPTH_OPTION = { depth: { type: "number", title: "Depth", description: "The depth." } };
const TOKEN_OPTION = {
  token: { type: "string", title: "Token", description: "The token.", sensitive: true },
};

/** The key of the saved values of `demo@catalog`. */
const DEMO_KEY = savedKey("demo@catalog", "/sources/catalog");

/** Another folder whose marketplace has the name `catalog` too. */
const SECOND_SOURCE = "/sources/second";
const SECOND_KEY = savedKey("demo@catalog", SECOND_SOURCE);

const BOTH_SCOPES: readonly Scope[] = ["project", "user"];
const SET_LINE = "Set values with /claude:plugin configure demo@catalog KEY=VALUE.";

interface Tree {
  readonly cwd: string;
  readonly user: ScopedLocations;
  readonly project: ScopedLocations;
}

async function createTree(t: TestContext): Promise<Tree> {
  const { cwd } = await createHermeticEnvironment(t, "option-list-");
  return { cwd, user: locationsFor("user", cwd), project: locationsFor("project", cwd) };
}

/**
 * Records the plugin `demo@catalog` with `userConfig` in the scope of `loc`,
 * from the marketplace folder `source`.
 */
async function seedDemo(
  loc: ScopedLocations,
  userConfig: PluginInstallRecord["userConfig"],
  enabled = true,
  source = "/sources/catalog",
): Promise<void> {
  const record = { ...pluginRecord(`${source}/demo`, enabled), userConfig };
  await seedState(loc.extensionRoot, stateFor(loc.scope, source, { demo: record }));
}

async function writeText(filePath: string, text: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, text, "utf8");
}

/** Lists the options of `demo@catalog` and gives the one notification. */
async function list(
  { cwd }: Tree,
  scopes: readonly Scope[] = BOTH_SCOPES,
): Promise<readonly Notification[]> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithNothingLoaded();
  const target = { plugin: "demo", marketplace: "catalog" };
  await listPluginOptions({ ctx, run, cwd, target, scopes });
  verifyBoundary();
  return notifications;
}

/** Lists every installed plugin that declares options. */
async function overview({ cwd }: Tree): Promise<readonly Notification[]> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithNothingLoaded();
  await listPluginOptions({ ctx, run, cwd, target: undefined, scopes: BOTH_SCOPES });
  verifyBoundary();
  return notifications;
}

/** Saves one value for `demo@catalog` and gives the one notification. */
async function save({ cwd }: Tree): Promise<readonly Notification[]> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  await configurePlugin({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    projectTrusted: true,
    plugin: "demo",
    marketplace: "catalog",
    pairs: [{ key: "url", text: "marked" }],
  });
  verifyBoundary();
  return notifications;
}

for (const { scope, enabled } of [
  { scope: "user", enabled: true },
  { scope: "project", enabled: false },
] as const) {
  test(`D-PO3-05: lists the options of a ${scope} plugin, enabled ${enabled}, with the user's values`, async (t) => {
    // arrange
    const tree = await createTree(t);
    await seedDemo(tree[scope], { ...URL_OPTION, ...DEPTH_OPTION }, enabled);
    await writeText(
      tree.user.baseConfigJsonPath,
      JSON.stringify({ pluginConfigs: { [DEMO_KEY]: { options: { url: "marked" } } } }),
    );

    // act
    const notifications = await list(tree);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          `● catalog [${scope}]\n  ● demo\n    ● url (optional, set)\n      Server URL\n` +
          `    ● depth (optional, not set)\n      Depth\n\n${SET_LINE}`,
        severity: "info",
      },
    ]);
  });
}

for (const { label, project, user, message } of [
  {
    label: "one list for two records that declare the same options",
    project: URL_OPTION,
    user: URL_OPTION,
    message: `● catalog [project, user]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n${SET_LINE}`,
  },
  {
    label: "a list for each scope, the project's first, for two records that differ",
    project: URL_OPTION,
    user: DEPTH_OPTION,
    message:
      "● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n" +
      `● catalog [user]\n  ● demo\n    ● depth (optional, not set)\n      Depth\n\n${SET_LINE}`,
  },
  {
    label: "a list for each scope when only another field of the option differs",
    project: URL_OPTION,
    user: { url: { ...URL_OPTION.url, description: "Another server." } },
    message:
      "● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n" +
      `● catalog [user]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n${SET_LINE}`,
  },
  {
    label: "a sentence for the scope whose record declares no option",
    project: null,
    user: URL_OPTION,
    message:
      "demo@catalog [project] has no options to set.\n\n" +
      `● catalog [user]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n${SET_LINE}`,
  },
  {
    label: "one sentence for two records that declare no option",
    project: null,
    user: {},
    message: "demo@catalog has no options to set.",
  },
]) {
  test(`D-PO3-05: gives ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t);
    await seedDemo(tree.project, project);
    await seedDemo(tree.user, user);

    // act
    const notifications = await list(tree);

    // assert
    assert.deepStrictEqual(notifications, [{ message, severity: "info" }]);
  });
}

const SECRETS_LINE =
  "    ● token (optional, sensitive, claude-plugins.secrets.json cannot be read)\n      Token\n";
const ENTRY_REASON =
  'the entry of demo@catalog in "pluginConfigs" in claude-plugins.json is not an object';

for (const { label, pluginConfigs, secrets, message } of [
  {
    label: "the values of its own source for each scope with one schema",
    pluginConfigs: { [DEMO_KEY]: { options: { url: "marked" } } },
    secrets: undefined,
    message:
      "● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n" +
      `● catalog [user]\n  ● demo\n    ● url (optional, set)\n      Server URL\n\n${SET_LINE}`,
  },
  {
    label: "the source alone whose entry is no object as unreadable",
    pluginConfigs: { [DEMO_KEY]: "marked", [SECOND_KEY]: { options: { url: "marked" } } },
    secrets: undefined,
    message:
      "● catalog [project]\n  ● demo\n    ● url (optional, set)\n      Server URL\n\n" +
      `● catalog [user]\n  ● demo\n    ● url (optional, ${ENTRY_REASON})\n      Server URL\n\n` +
      "Correct the user's claude-plugins.json, and then run /reload.",
  },
  {
    label: "each unreadable file once, claude-plugins.json first",
    pluginConfigs: { [DEMO_KEY]: "marked" },
    secrets: "marked",
    message:
      `● catalog [project]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n${SECRETS_LINE}\n` +
      `● catalog [user]\n  ● demo\n    ● url (optional, ${ENTRY_REASON})\n      Server URL\n` +
      `${SECRETS_LINE}\n` +
      "Correct the user's claude-plugins.json, and then run /reload.\n" +
      "Correct the user's claude-plugins.secrets.json, and then run /reload.",
  },
]) {
  test(`D-PO-06: shows for two sources ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t);
    const declared = secrets === undefined ? URL_OPTION : { ...URL_OPTION, ...TOKEN_OPTION };
    await seedDemo(tree.user, declared);
    await seedDemo(tree.project, declared, true, SECOND_SOURCE);
    await writeText(tree.user.baseConfigJsonPath, JSON.stringify({ pluginConfigs }));
    if (secrets !== undefined) {
      await writeText(tree.user.secretsJsonPath, secrets);
    }

    // act
    const notifications = await list(tree);

    // assert
    assert.deepStrictEqual(notifications, [{ message, severity: "info" }]);
  });
}

test("D-PO3-05: says to correct the user's config while its saved values cannot be read", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, URL_OPTION);
  await writeText(tree.user.baseConfigJsonPath, '{ "marked');

  // act
  const notifications = await list(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● catalog [project]\n  ● demo\n" +
        "    ● url (optional, claude-plugins.json cannot be read)\n      Server URL\n\n" +
        "Correct the user's claude-plugins.json, and then run /reload.",
      severity: "info",
    },
  ]);
});

test("D-PO4-02: says to correct the secrets file while it cannot be read, and shows none of its text", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, { ...TOKEN_OPTION, ...URL_OPTION });
  await writeText(tree.user.secretsJsonPath, '{ "pluginSecrets": { "token": dummy-value-7 } }');

  // act
  const notifications = await list(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● catalog [project]\n  ● demo\n" +
        "    ● token (optional, sensitive, claude-plugins.secrets.json cannot be read)\n      Token\n" +
        "    ● url (optional, not set)\n      Server URL\n\n" +
        "Correct the user's claude-plugins.secrets.json, and then run /reload.",
      severity: "info",
    },
  ]);
});

test("ISO-01: reads only the scopes of the request", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.user, URL_OPTION);
  await writeText(tree.project.stateJsonPath, "{");

  // act
  const notifications = await list(tree, ["user"]);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: `● catalog [user]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n${SET_LINE}`,
      severity: "info",
    },
  ]);
});

test("D-PG10-14: takes a record with no userConfig as a plugin without options", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.user, null);

  // act
  const notifications = await list(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "demo@catalog has no options to set.", severity: "info" },
  ]);
});

test("D-PO3-05: fails in the user scope for a plugin that no scope records", async (t) => {
  // arrange
  const tree = await createTree(t);

  // act
  const notifications = await list(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n● catalog [user]\n  ⊘ demo (failed) {not installed}",
      severity: "error",
    },
  ]);
});

for (const read of [list, overview]) {
  test(`D-PG10-25: ${read.name} fails for a malformed record and lists no other scope`, async (t) => {
    // arrange
    const tree = await createTree(t);
    await seedDemo(tree.project, URL_OPTION);
    await seedDemo(tree.user, "broken");

    // act
    const notifications = await read(tree);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n● catalog [user]\n  ⊘ demo (failed) {unreadable}\n" +
          "    cause: The plugin options in the install record of demo@catalog do not parse " +
          "(userConfig is not an object). Run /claude:plugin disable demo@catalog --scope user and " +
          "then /claude:plugin enable demo@catalog --scope user to restore them.",
        severity: "error",
      },
    ]);
  });
}

for (const { scope, row } of [
  { scope: "user", row: "● state.json [user]\n  ⊘ state.json (failed) {unparseable}" },
  { scope: "project", row: "● catalog [user]\n  ⊘ demo (failed) {unreadable}" },
] as const) {
  test(`D-PO3-05: gives the row of a save for a state.json of the ${scope} scope that does not load`, async (t) => {
    // arrange
    const tree = await createTree(t);
    const other = scope === "user" ? tree.project : tree.user;
    await seedDemo(other, URL_OPTION);
    await writeText(tree.user.baseConfigJsonPath, "{}");
    await writeText(tree[scope].stateJsonPath, "{");

    // act
    const notifications = await list(tree);
    const saveNotifications = await save(tree);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          `A plugin operation has failed.\n\n${row}\n    cause: state.json at state.json is not ` +
          "valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(notifications, saveNotifications);
  });
}

test("D-PO7-01: groups installed plugins by marketplace and sorts both by name", async (t) => {
  // arrange
  const tree = await createTree(t);
  const demo = { ...pluginRecord("/sources/catalog/demo", true), userConfig: URL_OPTION };
  const beta = { ...pluginRecord("/sources/catalog/beta", false), userConfig: DEPTH_OPTION };
  const empty = { ...pluginRecord("/sources/catalog/empty", true), userConfig: {} };
  const state = stateFor("user", "/sources/catalog", { demo, empty, beta });
  state.marketplaces["another"] = marketplaceRecord("another", "user", SECOND_SOURCE, { demo });
  await seedState(tree.user.extensionRoot, state);
  await writeText(
    tree.user.baseConfigJsonPath,
    JSON.stringify({ pluginConfigs: { [DEMO_KEY]: { options: { url: "marked" } } } }),
  );

  // act
  const notifications = await overview(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● another [user]\n  ● demo\n    ● url (optional, not set)\n      Server URL\n\n" +
        "● catalog [user]\n  ● beta\n    ● depth (optional, not set)\n      Depth\n" +
        "  ● demo\n    ● url (optional, set)\n      Server URL",
      severity: "info",
    },
  ]);
});

test("D-PO7-01: shares a group for identical declarations from the same source", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.user, URL_OPTION);
  await seedDemo(tree.project, URL_OPTION);

  // act
  const notifications = await overview(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● catalog [project, user]\n  ● demo\n    ● url (optional, not set)\n      Server URL",
      severity: "info",
    },
  ]);
});

test("D-PO7-01: gives an empty overview when no installation declares options", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.user, null);
  await seedDemo(tree.project, {});

  // act
  const notifications = await overview(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "No installed plugins have options.", severity: "info" },
  ]);
});

test("D-PO7-01: reports a broken project state file instead of a partial overview", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.user, URL_OPTION);
  await writeText(tree.project.stateJsonPath, "{");

  // act
  const notifications = await overview(tree);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n● state.json [project]\n  ⊘ state.json (failed) {unparseable}\n" +
        "    cause: state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
      severity: "error",
    },
  ]);
});
