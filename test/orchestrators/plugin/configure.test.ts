// Owner suite for orchestrators/plugin/configure.ts (D-PO1-07).
//
// Each case records a plugin in a case-owned hermetic tree, runs the save, and
// states the notification and the bytes of the user's config file.

import assert from "node:assert/strict";
import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";

import { configurePlugin } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { StateLockHeldError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { pluginRecord, savedKey, seedState, stateFor } from "../scope-state-seeds.ts";

import type {
  SyncPluginServers,
  TypedOption,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Notification } from "../../edge/notification-boundary.ts";
import type { TestContext } from "node:test";

/** The key of the saved values of `demo@catalog`. */
const DEMO_KEY = savedKey("demo@catalog", "/sources/catalog");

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
  projectTrusted = true,
): Promise<Notification> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  await configurePlugin({
    ctx,
    run: runWithNothingLoaded(),
    cwd: tree.cwd,
    projectTrusted,
    plugin,
    marketplace: "catalog",
    pairs,
  });
  verifyBoundary();
  const [notification] = notifications;
  assert.ok(notification !== undefined);
  return notification;
}

test("reports a stale selection to the editor and leaves the settings alone", async (t) => {
  // arrange
  const tree = await createTree(t, "stale");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const outcome = await configurePlugin({
    ctx,
    run: runWithNothingLoaded(),
    cwd: tree.cwd,
    projectTrusted: true,
    plugin: "demo",
    marketplace: "catalog",
    scope: "user",
    expectedFingerprint: "stale",
    pairs: [{ key: "token", text: MARKED }],
  });

  // assert
  assert.strictEqual(outcome, "refused");
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n● catalog [user]\n  ⊘ demo (failed) {source mismatch}\n    cause: The installation or its options changed. Open Configure again.",
      severity: "error",
    },
  ]);
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
  await assert.rejects(readFile(tree.user.secretsJsonPath, "utf8"), { code: "ENOENT" });
  verifyBoundary();
});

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
    pluginConfigs: { [DEMO_KEY]: { marketplace: "catalog", options: { mode: "slow", count: 3 } } },
  });
});

test("D-PO-07: saves an option that the plugin of an untrusted project does not mark in claude-plugins.json", async (t) => {
  // arrange
  const tree = await createTree(t, "untrusted");
  await seedDemo(tree.project, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const notification = await configure(tree, [{ key: "mode", text: "slow" }], "demo", false);
  const written: unknown = JSON.parse(await readFile(tree.user.baseConfigJsonPath, "utf8"));

  // assert
  assert.deepStrictEqual(notification, {
    message: "● catalog [project]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes",
  });
  assert.deepStrictEqual(written, {
    ...DECLARED,
    pluginConfigs: { [DEMO_KEY]: { marketplace: "catalog", options: { mode: "slow" } } },
  });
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
      pluginConfigs: { [DEMO_KEY]: { marketplace: "catalog", options: { mode: "slow" } } },
    });
    await assert.rejects(readFile(tree.project.baseConfigJsonPath, "utf8"), { code: "ENOENT" });
  });
}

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

test("D-PO1-07: gives every undeclared key in one line and each refused value its own, and saves nothing", async (t) => {
  // arrange
  const tree = await createTree(t, "every-refusal");
  await seedDemo(tree.user, OPTIONS);
  const before = await writeUserConfig(tree, DECLARED);

  // act
  const notification = await configure(tree, [
    { key: "token", text: `${MARKED}\n` },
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
      "    cause: This plugin has no options with 2 of the names that you typed. Known options: mode, count, token.\n" +
      "    cause: token must be a single line.\n" +
      "    cause: count: It takes a number between 1 and 5.",
    severity: "error",
  });
  assert.strictEqual(await readFile(tree.user.baseConfigJsonPath, "utf8"), before);
});

test("D-PO4-03: a save that stopped halfway is one failed row with what is saved and the error", async (t) => {
  // arrange
  const tree = await createTree(t, "partial");
  await seedDemo(tree.user, OPTIONS);
  const target = path.join(tree.cwd, "synced.json");
  await writeFile(target, JSON.stringify(DECLARED));
  await symlink(target, tree.user.baseConfigJsonPath);

  // act
  const notification = await configure(tree, [
    { key: "token", text: MARKED },
    { key: "mode", text: "slow" },
  ]);

  // assert
  assert.deepStrictEqual(notification, {
    message:
      "A plugin operation has failed.\n\n● catalog [user]\n" +
      "  ⊘ demo (failed) {unreadable}\n" +
      "    cause: The value of token is saved in claude-plugins.secrets.json, but " +
      "claude-plugins.json could not be written. The value of mode is not saved. Make sure that " +
      "the user's claude-plugins.json is writable, and then run the command again.\n" +
      "    cause: saveConfig contains symlink claude-plugins.json -> synced.json " +
      "(parent: agent, target: claude-plugins.json).",
    severity: "error",
  });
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
                    "This plugin has no option with a name that you typed. Known options: mode, count, token.",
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
      pluginConfigs: { [DEMO_KEY]: { marketplace: "catalog", options: { mode: "slow" } } },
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

test("D-PO5-03: names the dropped fields of a server that runs from memory, and a server that waits with no entry", async (t) => {
  // arrange
  const tree = await createTree(t, "memory-notices");
  await seedDemo(tree.user, OPTIONS);
  await writeUserConfig(tree, DECLARED);

  // act
  const notifications = await configureWith(
    tree,
    ({ scope }) =>
      Promise.resolve([
        {
          kind: "entry-fields-dropped",
          scope,
          file: "mcp-adapter.json",
          plugin: "demo",
          server: "plugin_demo_srv_",
          fields: ["directTools"],
        },
        {
          kind: "option-blocked",
          scope,
          plugin: "demo",
          server: "other",
          marketplace: "mp",
          names: ["count"],
          reason: "unset",
        },
      ]),
    { emissions: 3 },
  );

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "● catalog [user]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes" },
    {
      message:
        'MCP server fields dropped.\n\nServer "plugin_demo_srv_" from demo no longer has an entry ' +
        "in the user-scope mcp-adapter.json, because its command, arguments, or address hold a " +
        "secret. It runs without an entry, and these fields that you set on the entry do not apply " +
        "to it: directTools.",
      severity: "warning",
    },
    {
      message:
        'MCP server left out.\n\nServer "other" from demo is held back in the user scope, because ' +
        "it names plugin options that have no value: count. Run /claude:plugin configure demo@mp " +
        "KEY=VALUE to save a new value, and then run /reload.",
      severity: "warning",
    },
  ]);
});
