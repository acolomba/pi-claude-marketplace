// Owner suite for orchestrators/plugin/option-list.ts (D-PO3-05).
//
// Each case records a plugin in a case-owned hermetic tree, lists its options,
// and states the one notification.

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { configurePlugin } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts";
import {
  listPluginOptions,
  optionSourceCheck,
  type OptionEntry,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts";
import { savePluginOptions } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts";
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
const TARGET = { plugin: "demo", marketplace: "catalog" };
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

async function browse({ cwd }: Tree, emissions = 0) {
  const { ctx, verifyBoundary } = createNotificationBoundary(emissions);
  const entries: OptionEntry[] = [];
  const unread: string[] = [];
  await listPluginOptions({
    cwd,
    ctx,
    run: runWithNothingLoaded(),
    scopes: BOTH_SCOPES,
    target: undefined,
    interactive: (rows, files) => {
      entries.push(...rows);
      unread.push(...files);
      return Promise.resolve();
    },
  });
  return { entries, unread, verifyBoundary };
}

test("identifies usable defaults without revealing a sensitive default", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, {
    color: {
      type: "string",
      title: "Color",
      description: "Color.",
      required: true,
      default: "blue",
    },
    token: {
      type: "string",
      title: "Token",
      description: "Token.",
      sensitive: true,
      default: "secret",
    },
    long: {
      type: "string",
      title: "Long",
      description: "Long.",
      required: true,
      default: "x".repeat(140_000),
    },
  });
  const { entries } = await browse(tree);
  const entry = entries[0];
  assert.ok(entry);

  // act
  const selection = await entry.open("project");

  // assert
  assert.ok(selection);
  assert.deepStrictEqual(
    selection.fields.map(({ key, usableDefault }) => [key, usableDefault]),
    [
      ["color", true],
      ["token", true],
      ["long", undefined],
    ],
  );
  assert.equal(JSON.stringify(selection.fields).includes("secret"), false);
});

test("reads a project option privately and opens the saved edit afresh", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, URL_OPTION, false);
  await writeText(
    tree.user.baseConfigJsonPath,
    JSON.stringify({ pluginConfigs: { [DEMO_KEY]: { options: { url: "original" } } } }),
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);
  const entries: OptionEntry[] = [];
  const pair = { key: "url", text: "changed" };

  // act
  await listPluginOptions({
    cwd: tree.cwd,
    ctx,
    run: runWithNothingLoaded(),
    scopes: BOTH_SCOPES,
    target: TARGET,
    interactive: (rows) => {
      entries.push(...rows);
      return Promise.resolve();
    },
  });

  // assert
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
  const [entry] = entries;
  assert.ok(entry);
  const { open, ...summary } = entry;
  const state = {
    key: "url",
    title: "Server URL",
    required: false,
    sensitive: false,
    state: "set",
  };
  assert.deepStrictEqual(summary, { ...TARGET, scopes: ["project"], options: [state] });
  const selection = await open("project");
  assert.ok(selection);
  const field = {
    ...state,
    type: "string",
    description: "The server.",
    multiple: false,
  };
  assert.deepStrictEqual(selection.fields, [{ ...field, current: "original" }]);
  assert.strictEqual(selection.preview(pair), undefined);
  const saved = await savePluginOptions({
    ...TARGET,
    cwd: tree.cwd,
    scope: "project",
    projectTrusted: true,
    pairs: [pair],
  });
  assert.strictEqual(saved.kind, "saved");
  assert.deepStrictEqual((await open("project"))?.fields, [{ ...field, current: "changed" }]);
  for (const messages of [await list(tree), await overview(tree)]) {
    assert.doesNotMatch(JSON.stringify(messages), /original|changed/);
  }
});

test("protects a choice across scopes and a key that only the secrets file marks", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, {
    url: { ...URL_OPTION.url, options: ["hidden-choice", "other"], default: "hidden-choice" },
    depth: { ...DEPTH_OPTION.depth, default: 1234567 },
  });
  await seedDemo(tree.user, { url: { ...TOKEN_OPTION.token, default: "hidden-default" } });
  await writeText(
    tree.user.baseConfigJsonPath,
    JSON.stringify({ pluginConfigs: { [DEMO_KEY]: { options: { url: "hidden-previous" } } } }),
  );
  await writeText(
    tree.user.secretsJsonPath,
    JSON.stringify({ pluginSecrets: { [DEMO_KEY]: { options: { depth: "7654321" } } } }),
  );

  // act
  const { entries, verifyBoundary } = await browse(tree);
  const selected = await entries[0]?.open("project");

  // assert
  assert.ok(selected);
  assert.doesNotMatch(JSON.stringify({ entries, selected }), /hidden-|1234567|7654321/);
  assert.deepStrictEqual(selected.fields, [
    {
      key: "url",
      type: "string",
      title: "Server URL",
      description: "The server.",
      required: false,
      multiple: false,
      sensitive: true,
      state: "not-usable",
      reason: "url must match a listed choice.",
    },
    {
      key: "depth",
      type: "number",
      title: "Depth",
      description: "The depth.",
      required: false,
      multiple: false,
      sensitive: true,
      state: "set",
    },
  ]);
  assert.strictEqual(
    selected.preview({ key: "url", text: "bad" }),
    "url must match a listed choice.",
  );
  verifyBoundary();
});

test("a marketplace rename keeps both rows and hides a shared value in both scopes", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, {
    url: { ...URL_OPTION.url, options: ["hidden", "other"], required: true },
  });
  const source = "/sources/catalog";
  const demo = {
    ...pluginRecord(`${source}/demo`, false),
    userConfig: { url: TOKEN_OPTION.token },
  };
  const old = marketplaceRecord("old", "user", source, { demo });
  await seedState(tree.user.extensionRoot, {
    ...stateFor("user", source, {}),
    marketplaces: { old },
  });
  await writeText(
    tree.user.baseConfigJsonPath,
    JSON.stringify({ pluginConfigs: { [DEMO_KEY]: { options: { url: "hidden" } } } }),
  );

  // act
  const { entries, verifyBoundary } = await browse(tree);
  const selected = await entries[0]?.open("project");

  // assert
  assert.deepStrictEqual(
    entries.map(({ marketplace, scopes, options }) => [marketplace, scopes, options[0]?.sensitive]),
    [
      ["catalog", ["project"], true],
      ["old", ["user"], true],
    ],
  );
  assert.ok(selected);
  assert.equal(selected.fields[0]?.sensitive, true);
  assert.doesNotMatch(JSON.stringify(selected), /hidden/);
  assert.equal(selected.preview({ key: "url", text: "bad" }), "url must match a listed choice.");
  verifyBoundary();
});

test("offers an empty overview when no installed plugin has options", async (t) => {
  // arrange
  const tree = await createTree(t);

  // act
  const { entries, unread, verifyBoundary } = await browse(tree);

  // assert
  assert.deepStrictEqual({ entries, unread }, { entries: [], unread: [] });
  verifyBoundary();
});

test("shows defaults separately and checks both scopes of one source", async (t) => {
  // arrange
  const tree = await createTree(t);
  await seedDemo(tree.project, {
    url: { ...URL_OPTION.url, options: ["one", "two"], default: "one" },
    depth: { ...DEPTH_OPTION.depth, default: 0 },
    ...TOKEN_OPTION,
  });
  await seedDemo(tree.user, { depth: { ...DEPTH_OPTION.depth, min: 2 } });
  await writeText(tree.user.secretsJsonPath, "broken");

  // act
  const { entries, unread, verifyBoundary } = await browse(tree);
  const selected = await entries[0]?.open("project");

  // assert
  assert.deepStrictEqual(
    entries.map(({ scopes }) => scopes),
    [["project"], ["user"]],
  );
  assert.deepStrictEqual(unread, ["claude-plugins.secrets.json"]);
  assert.ok(selected);
  assert.deepStrictEqual(selected.unread, unread);
  assert.deepStrictEqual(
    selected.fields.map(({ key, state, choices, defaultText, usableDefault, current }) => ({
      key,
      state,
      choices,
      defaultText,
      usableDefault,
      current,
    })),
    [
      {
        key: "url",
        state: "not-set",
        choices: ["one", "two"],
        defaultText: "one",
        usableDefault: true,
        current: undefined,
      },
      {
        key: "depth",
        state: "not-set",
        choices: undefined,
        defaultText: "0",
        usableDefault: true,
        current: undefined,
      },
      {
        key: "token",
        state: "unreadable",
        choices: undefined,
        defaultText: undefined,
        usableDefault: undefined,
        current: undefined,
      },
    ],
  );
  assert.strictEqual(
    selected.preview({ key: "depth", text: "1" }),
    "depth: It takes a number between 2 and ∞.",
  );
  verifyBoundary();
});

for (const { label, replacement } of [
  { label: "malformed", replacement: "broken" },
  { label: "missing", replacement: undefined },
  { label: "from another source", replacement: URL_OPTION },
]) {
  test(`refuses to open a record that is now ${label}`, async (t) => {
    // arrange
    const tree = await createTree(t);
    await seedDemo(tree.project, URL_OPTION);
    const { entries, verifyBoundary } = await browse(tree, 1);
    if (replacement === undefined) {
      await seedState(tree.project.extensionRoot, stateFor("project", SECOND_SOURCE, {}));
    } else {
      await seedDemo(tree.project, replacement, true, SECOND_SOURCE);
    }

    // act
    const selected = await entries[0]?.open("project");

    // assert
    assert.strictEqual(selected, undefined);
    verifyBoundary();
  });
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

test("an earlier detail cannot open options for another owner of the same scope", async (t) => {
  // arrange
  const tree = await createTree(t);
  const accepts = optionSourceCheck(
    marketplaceRecord("catalog", "project", "/sources/catalog", {}),
  );
  await seedDemo(tree.project, URL_OPTION, true, SECOND_SOURCE);
  const { entries, verifyBoundary } = await browse(tree, 1);
  const entry = entries[0];
  assert.ok(entry);

  // act
  const selected = await entry.open("project", accepts);

  // assert
  assert.equal(selected, undefined);
  assert.equal(accepts("demo", DEMO_KEY), true);
  verifyBoundary();
});

for (const { origin, commandHook, expected } of [
  { origin: "manual", commandHook: false, expected: ["editable"] },
  { origin: "manual", commandHook: true, expected: ["fixed", "editable"] },
  { origin: "install", commandHook: false, expected: ["fixed", "editable"] },
  { origin: "enable", commandHook: false, expected: ["fixed", "editable"] },
] as const) {
  test(`shows fixed choices for ${origin} with command hook ${commandHook}`, async (t) => {
    const tree = await createTree(t);
    const userConfig = {
      fixed: {
        type: "string",
        title: "Fixed",
        description: "Fixed.",
        options: ["only"],
        default: "only",
      },
      editable: { type: "string", title: "Editable", description: "Editable." },
    };
    const record = { ...pluginRecord("/sources/catalog/demo", true), userConfig, commandHook };
    await seedState(
      tree.project.extensionRoot,
      stateFor("project", "/sources/catalog", { demo: record }),
    );
    const { entries, verifyBoundary } = await browse(tree);
    const selection = await entries[0]?.open("project", undefined, origin);
    assert.deepStrictEqual(
      selection?.fields.map(({ key }) => key),
      expected,
    );
    verifyBoundary();
  });
}
