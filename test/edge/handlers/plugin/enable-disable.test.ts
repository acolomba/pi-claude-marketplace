// Owner for edge/handlers/plugin/enable-disable.ts (MOD-09).
//
// One factory serves both slash subcommands: `makeEnableDisableHandler(true, hooksRouting)`
// backs `plugin enable` and `makeEnableDisableHandler(false, hooksRouting)` backs
// `plugin disable`. The two forms differ only in the usage block that boolean
// selects and in the enabled state the workflow records, so both arms are driven
// wherever nothing else separates them.
//
// D-116-05 (O3) places this handler in Group C: `setPluginEnabled` is reached by
// direct import with no injection point, so a delegating case cannot state an
// exact argument list against it. Delegation is observed instead as one minimal
// effect -- the enabled flag each scope's `state.json` carries after the command,
// plus the declaration the write-back leaves in that scope's base or override
// config layer. That exact-argument gap is this owner's recorded scope.
//
// The negative half of D-116-06 is proven in full. A rejecting case sizes the
// boundary at one emission and no stated `cwd`; both scopes are
// seeded, so a workflow that did run would have records to flip and files to
// write, and every rejecting case reads the whole footprint back unchanged
// beside `verifyBoundary()`.
//
// Boundary reads:
//   * a rejection reads `ctx.ui` once and `ctx.cwd` never -- `notifyUsageError`
//     writes straight to the channel;
//   * a delegating command reads `ctx.ui` once and `ctx.cwd` once;
//   * the handler's own failure conversion reads `ctx.ui` once.
// No path reads the tool list. The handler holds no tool inventory: D-05 has
// the workflow and the handler's own failure row read the router's run for both
// the severity stamp and the markers.
//
// Both scope roots are values this file chose: `<cwd>/.pi` for the project scope,
// and `<HOME>/.pi/agent` for the user scope with the agent-directory variable
// DELETED rather than overwritten, because `getAgentDir()` reads it ahead of
// `homedir()` and an ambient value would defeat a hermetic HOME (SC-1). The
// footprint is read back from those paths, never from `locationsFor`, so the
// record-location claim is independent of the path the workflow computed.
//
// This pair makes no exhaustiveness claim: the module holds no switch and no
// closed-union dispatch, so a missing-arm plant has no target here. No case
// asserts the absence of direct process output (fallow owns that),
// none re-proves the scope-target scan owned by test/edge/handlers/shared.test.ts
// or the reference parse owned by test/edge/handlers/plugin/shared.test.ts, none
// restates the tokenizer diagnostics owned by test/edge/args.test.ts, and no
// delegating case re-derives the workflow's own row grammar, which
// test/orchestrators/plugin/enable-disable.test.ts owns at full direct coverage.

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { asAbsolutePluginRoot } from "../../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { makeEnableDisableHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/enable-disable.ts";
import { runOptionSession } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/option-session.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { InvalidGitHubBaseUrlError } from "../../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { marketplaceRecord, pluginRecord } from "../../../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import {
  buildInstalledPluginRecord,
  materializeMarketplaceTree,
  mergeMarketplaceIntoState,
} from "../marketplace-seed.ts";

import type { HooksRouting } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import type { HooksRuntime } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { ExtensionCommandContext } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

/** The enabled flags one scope's `state.json` carries for the two seeded plugins. */
interface EnabledFlags {
  readonly alpha: boolean | undefined;
  readonly beta: boolean | undefined;
}

/** Every place a command could leave a record, read back as one value. */
interface Footprint {
  readonly projectRecords: EnabledFlags;
  readonly userRecords: EnabledFlags;
  readonly projectBase: unknown;
  readonly projectLocal: unknown;
  readonly userBase: unknown;
  readonly userLocal: unknown;
}

/** The shape this file reads back out of a seeded `state.json`. */
interface SeededStateFile {
  readonly marketplaces: Record<
    string,
    { readonly plugins: Record<string, { readonly enabled: boolean }> } | undefined
  >;
}

const BOTH_ENABLED: EnabledFlags = { alpha: true, beta: true };
const BOTH_DISABLED: EnabledFlags = { alpha: false, beta: false };
const ALPHA_OFF: EnabledFlags = { alpha: false, beta: true };
const ALPHA_ON: EnabledFlags = { alpha: true, beta: false };

/** The declaration a flip to disabled writes back for the seeded plugin. */
const ALPHA_DECLARED_DISABLED = {
  schemaVersion: 1,
  marketplaces: { mp: { source: "./mp-src" } },
  plugins: { "alpha@mp": { enabled: false } },
};

/** The declaration a flip to enabled writes back for the seeded plugin. */
const ALPHA_DECLARED_ENABLED = {
  schemaVersion: 1,
  marketplaces: { mp: { source: "./mp-src" } },
  plugins: { "alpha@mp": { enabled: true } },
};

/** Nothing moved: the footprint a rejected command must leave behind. */
const NOTHING_RECORDED: Footprint = {
  projectRecords: BOTH_ENABLED,
  userRecords: BOTH_ENABLED,
  projectBase: undefined,
  projectLocal: undefined,
  userBase: undefined,
  userLocal: undefined,
};

interface HermeticWorkspace {
  /** The project working directory the handler forwards as `ctx.cwd`. */
  readonly cwd: string;
  /** `<cwd>/.pi` -- the project scope root (SC-1). */
  readonly projectRoot: string;
  /** `<HOME>/.pi/agent` -- the user scope root (SC-1). */
  readonly userRoot: string;
}

/**
 * Replace `https.request` with a fail-fast throw owned by the test context,
 * which restores it after the case.
 *
 * A HERMETICITY DEVICE, not an offline proof, and no case asserts a call count
 * against it. The git operations ARE in this handler's import graph -- an enable
 * re-materializes through the install ledger -- but every plugin seeded here
 * declares a PATH source, which resolves off disk and never reaches the
 * transport, so a zero asserted over these fixtures could not rise even if
 * the trap saw git. The value of the replacement is that a dial-out this path
 * acquires later fails the case where it happens.
 *
 * The door is `https.request`, Node's in-process HTTPS client. git runs as a
 * child process that `platform/git-process.ts` starts (D-SG-01), which the
 * trap does not see, so the trap guards in-process HTTP only.
 * `globalThis.fetch` is NOT watched -- its only production caller is the
 * hosted catalog download in `platform/hosted-manifest-fetch.ts`,
 * which a path-source enable never enters.
 */
function installNetworkTrap(t: TestContext): void {
  t.mock.method(https, "request", (): never => {
    throw new Error("the enable-disable surface must not open a network connection");
  });
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared. Removal and both environment restores are
 * registered before the handler runs.
 */
async function createHermeticWorkspace(t: TestContext, label: string): Promise<HermeticWorkspace> {
  const { cwd, agentDir } = await createHermeticEnvironment(t, `plugin-enable-${label}-`);
  installNetworkTrap(t);
  return {
    cwd,
    projectRoot: path.join(cwd, ".pi"),
    userRoot: agentDir,
  };
}

/**
 * A context that delegates every member to the shared strict boundary and fails
 * on the single read the failure-conversion path depends on. `Proxy` keeps the
 * boundary as the one source of every other member, so no member of the Pi
 * surface is hand-rolled and `verifyBoundary()` still governs the emission.
 */
function withUnreadableCwd(
  ctx: ExtensionCommandContext,
  failure: unknown,
): ExtensionCommandContext {
  return new Proxy(ctx, {
    get(target, property, receiver): unknown {
      if (property === "cwd") {
        throw failure;
      }

      return Reflect.get(target, property, receiver);
    },
  });
}

/** The catalog `mp` publishes, also each seeded record's saved baseline. */
const MP_CATALOG = JSON.stringify({
  name: "mp",
  owner: { name: "seed-owner" },
  plugins: [
    { name: "alpha", source: "./alpha", version: "1.0.0" },
    { name: "beta", source: "./beta", version: "1.0.0" },
  ],
});

/**
 * The marketplace tree the enable branch's ledger reads back through the cached
 * manifest, so a re-enable resolves its plugin root without a network read.
 */
async function materializeSource(workspace: HermeticWorkspace): Promise<void> {
  const marketplaceRoot = path.join(workspace.cwd, "mp-src");
  await materializeMarketplaceTree(marketplaceRoot, { installablePluginDirs: ["alpha", "beta"] });
  await mkdir(path.join(marketplaceRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    MP_CATALOG,
    "utf8",
  );
  for (const plugin of ["alpha", "beta"]) {
    await mkdir(path.join(marketplaceRoot, plugin, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(marketplaceRoot, plugin, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: plugin, version: "1.0.0" }),
      "utf8",
    );
  }
}

async function seedScope(
  workspace: HermeticWorkspace,
  scope: Scope,
  scopeRoot: string,
  disabled: boolean,
): Promise<void> {
  const emptyResources = {
    skills: [],
    prompts: [],
    agents: [],
    mcpServers: [],
    hooks: [],
    workflows: [],
  };
  await mergeMarketplaceIntoState(path.join(scopeRoot, "pi-claude-marketplace"), "mp", {
    name: "mp",
    scope,
    source: { kind: "path", raw: "./mp-src", logical: "./mp-src" },
    addedFromCwd: workspace.cwd,
    manifestPath: path.join(workspace.cwd, "mp-src", ".claude-plugin", "marketplace.json"),
    marketplaceRoot: path.join(workspace.cwd, "mp-src"),
    lastSuccessfulManifest: MP_CATALOG,
    plugins: {
      alpha: buildInstalledPluginRecord(
        { version: "1.0.0", disabled, resolvedSource: "./alpha" },
        { ...emptyResources },
      ),
      beta: buildInstalledPluginRecord(
        { version: "1.0.0", disabled, resolvedSource: "./beta" },
        { ...emptyResources },
      ),
    },
  });
}

/**
 * `alpha` and `beta` recorded under `mp` in BOTH scopes at the same enabled
 * state, so a command that touched the wrong scope or the wrong plugin is
 * visible, and neither scope carries a declaration yet.
 */
async function seedBothScopes(workspace: HermeticWorkspace, disabled: boolean): Promise<void> {
  await seedScope(workspace, "project", workspace.projectRoot, disabled);
  await seedScope(workspace, "user", workspace.userRoot, disabled);
  await materializeSource(workspace);
}

async function readConfigFile(filePath: string): Promise<unknown> {
  let raw: string;
  try {
    raw = await readFile(filePath, "utf8");
  } catch {
    return undefined;
  }

  return JSON.parse(raw) as unknown;
}

async function readEnabledFlags(scopeRoot: string): Promise<EnabledFlags> {
  const raw = await readFile(path.join(scopeRoot, "pi-claude-marketplace", "state.json"), "utf8");
  const plugins = (JSON.parse(raw) as SeededStateFile).marketplaces.mp?.plugins;
  return { alpha: plugins?.alpha?.enabled, beta: plugins?.beta?.enabled };
}

/** Both scopes' recorded enabled flags and both scopes' config layers. */
async function readFootprint(workspace: HermeticWorkspace): Promise<Footprint> {
  return {
    projectRecords: await readEnabledFlags(workspace.projectRoot),
    userRecords: await readEnabledFlags(workspace.userRoot),
    projectBase: await readConfigFile(path.join(workspace.projectRoot, "claude-plugins.json")),
    projectLocal: await readConfigFile(
      path.join(workspace.projectRoot, "claude-plugins.local.json"),
    ),
    userBase: await readConfigFile(path.join(workspace.userRoot, "claude-plugins.json")),
    userLocal: await readConfigFile(path.join(workspace.userRoot, "claude-plugins.local.json")),
  };
}

/** Populate one runtime with a distinct hook route for the seeded plugin. */
async function populateRuntimeRoute(
  workspace: HermeticWorkspace,
  runtime: HooksRuntime,
  command: string,
): Promise<HooksRouting> {
  const pluginRoot = path.join(workspace.cwd, command.replaceAll(" ", "-"));
  const hooksJsonPath = path.join(pluginRoot, "hooks.json");
  await mkdir(pluginRoot, { recursive: true });
  await writeFile(
    hooksJsonPath,
    JSON.stringify({
      PreToolUse: [{ hooks: [{ command, type: "command" }], matcher: "" }],
    }),
    "utf8",
  );
  const hooksRouting = createHooksRouting(runtime, { readHooksJson });
  await hooksRouting.readAndCachePluginHooks({
    cwd: workspace.cwd,
    hooksJsonPath,
    logPrefix: "enable-disable-owner-test",
    marketplace: "mp",
    plugin: "alpha",
    prefix: "alpha",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(pluginRoot),
    scope: "user",
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
  return hooksRouting;
}

function makeHandlerUnderTest(enable: boolean): ReturnType<typeof makeEnableDisableHandler> {
  return makeEnableDisableHandler(
    enable,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    enable ? createCompletionCache() : undefined,
  );
}

test("passes the resolved project to Configure only after the root is enabled", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "enable-options");
  await seedBothScopes(workspace, true);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    2,
    { value: workspace.cwd, reads: 2 },
    3,
  );
  const run = runWithNothingLoaded();
  const routing = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const sessions: string[] = [];
  const enable = makeEnableDisableHandler(true, routing, (session) => {
    assert.equal(session.ctx, ctx);
    assert.equal(session.run, run);
    assert.deepStrictEqual(session.target, {
      plugin: "alpha",
      marketplace: "mp",
      scope: "project",
    });
    assert.equal(notifications.length, 1);
    sessions.push(session.origin);
    return Promise.resolve("cancelled");
  });

  // act
  await enable("alpha@mp", ctx, run);
  await enable("unknown@mp", ctx, run);

  // assert
  assert.deepStrictEqual(await readFootprint(workspace), {
    projectRecords: ALPHA_ON,
    userRecords: BOTH_DISABLED,
    projectBase: ALPHA_DECLARED_ENABLED,
    projectLocal: undefined,
    userBase: undefined,
    userLocal: undefined,
  });
  assert.deepStrictEqual(sessions, ["enable"]);
  verifyBoundary();
});

test("Enable keeps its success notice and refuses to open a replacement source", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "enable-replacement");
  await seedBothScopes(workspace, true);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    2,
    { value: workspace.cwd, reads: 2 },
    3,
  );
  const routing = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const enable = makeEnableDisableHandler(true, routing, async (session) => {
    assert.deepStrictEqual(await readEnabledFlags(workspace.projectRoot), ALPHA_ON);
    const alpha = {
      ...pluginRecord("/replacement/alpha", true),
      userConfig: { name: { type: "string", title: "Name", description: "Your name." } },
    };
    await mergeMarketplaceIntoState(
      path.join(workspace.projectRoot, "pi-claude-marketplace"),
      "mp",
      marketplaceRecord("mp", "project", "/replacement", { alpha }),
    );
    return runOptionSession({
      ...session,
      mount: () => assert.fail("opened the replacement editor"),
    });
  });

  // act
  await enable("alpha@mp", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications[0], {
    message: "● mp [project]\n  ● alpha v1.0.0 (installed)\n\n/reload to pick up changes",
  });
  assert.match(notifications[1]?.message ?? "", /The installation or its options changed/);
  verifyBoundary();
});

test("an editor failure leaves the successful Enable report alone", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "failed-editor");
  await seedBothScopes(workspace, true);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    1,
    { value: workspace.cwd, reads: 1 },
    2,
  );
  const routing = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const failure = new Error("terminal closed");
  const enable = makeEnableDisableHandler(true, routing, () => Promise.reject(failure));

  // act
  const command = enable("alpha@mp --scope user", ctx, runWithNothingLoaded());

  // assert
  await assert.rejects(command, failure);
  assert.deepStrictEqual(await readEnabledFlags(workspace.userRoot), ALPHA_ON);
  assert.deepStrictEqual(notifications, [
    { message: "● mp [user]\n  ● alpha v1.0.0 (installed)\n\n/reload to pick up changes" },
  ]);
  verifyBoundary();
});

for (const { enable, expectedMessage, subcommand } of [
  {
    enable: true,
    subcommand: "enable",
    expectedMessage:
      'Unknown flag: "--frobnicate".\n\nUsage: /claude:plugin enable <plugin>@<marketplace> [--scope user|project] [--local]',
  },
  {
    enable: false,
    subcommand: "disable",
    expectedMessage:
      'Unknown flag: "--frobnicate".\n\nUsage: /claude:plugin disable <plugin>@<marketplace> [--scope user|project] [--local]',
  },
]) {
  test(`reports an unknown flag with the ${subcommand} usage block and records nothing (D-116-06)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, `unknown-flag-${subcommand}`);
    await seedBothScopes(workspace, false);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const enableDisableHandler = makeHandlerUnderTest(enable);

    // act
    await enableDisableHandler("alpha@mp --frobnicate", ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
    assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
    verifyBoundary();
  });
}

test("collapses a missing plugin reference into one sentence with the usage block (ENBL-01)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "missing-positional");
  await seedBothScopes(workspace, false);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const enableDisableHandler = makeHandlerUnderTest(true);

  // act
  await enableDisableHandler("", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Missing required argument.\n\nUsage: /claude:plugin enable <plugin>@<marketplace> [--scope user|project] [--local]",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
  verifyBoundary();
});

test("names the offending token when the plugin reference carries no separator (ENBL-01)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "malformed-ref");
  await seedBothScopes(workspace, false);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const enableDisableHandler = makeHandlerUnderTest(false);

  // act
  await enableDisableHandler("no-at-sign", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        'Invalid <plugin>@<marketplace> ref: "no-at-sign".\n\nUsage: /claude:plugin disable <plugin>@<marketplace> [--scope user|project] [--local]',
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
  verifyBoundary();
});

test("reports an unrecognised scope value and records nothing (D-116-06)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "invalid-scope");
  await seedBothScopes(workspace, false);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const enableDisableHandler = makeHandlerUnderTest(true);

  // act
  await enableDisableHandler("alpha@mp --scope bogus", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        'Invalid --scope value: "bogus". Must be "user" or "project".\n\nUsage: /claude:plugin enable <plugin>@<marketplace> [--scope user|project] [--local]',
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
  verifyBoundary();
});

for (const { enable, expectedFootprint, label, seedDisabled, summary } of [
  {
    enable: false,
    seedDisabled: false,
    label: "disable-flips",
    summary: "disable flips an enabled record and declares the flip in the base config",
    expectedFootprint: {
      projectRecords: BOTH_ENABLED,
      userRecords: ALPHA_OFF,
      projectBase: undefined,
      projectLocal: undefined,
      userBase: ALPHA_DECLARED_DISABLED,
      userLocal: undefined,
    },
  },
  {
    enable: true,
    seedDisabled: false,
    label: "enable-idempotent",
    summary: "enable leaves an already-enabled record untouched and writes no declaration",
    expectedFootprint: {
      projectRecords: BOTH_ENABLED,
      userRecords: BOTH_ENABLED,
      projectBase: undefined,
      projectLocal: undefined,
      userBase: undefined,
      userLocal: undefined,
    },
  },
  {
    enable: true,
    seedDisabled: true,
    label: "enable-flips",
    summary: "enable flips a disabled record and declares the flip in the base config",
    expectedFootprint: {
      projectRecords: BOTH_DISABLED,
      userRecords: ALPHA_ON,
      projectBase: undefined,
      projectLocal: undefined,
      userBase: ALPHA_DECLARED_ENABLED,
      userLocal: undefined,
    },
  },
  {
    enable: false,
    seedDisabled: true,
    label: "disable-idempotent",
    summary: "disable leaves an already-disabled record untouched and writes no declaration",
    expectedFootprint: {
      projectRecords: BOTH_DISABLED,
      userRecords: BOTH_DISABLED,
      projectBase: undefined,
      projectLocal: undefined,
      userBase: undefined,
      userLocal: undefined,
    },
  },
]) {
  test(`${summary} (ENBL-02)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace, seedDisabled);
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const enableDisableHandler = makeHandlerUnderTest(enable);

    // act
    await enableDisableHandler("alpha@mp --scope user", ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(await readFootprint(workspace), expectedFootprint);
    verifyBoundary();
  });
}

test("rejects a surplus reference token and leaves both records unchanged (ENBL-01)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "surplus-positional");
  await seedBothScopes(workspace, false);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const enableDisableHandler = makeHandlerUnderTest(false);

  // act
  await enableDisableHandler("alpha@mp beta@mp --scope user", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Too many arguments.\n\nUsage: /claude:plugin disable <plugin>@<marketplace> [--scope user|project] [--local]",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
  verifyBoundary();
});

for (const { args, label, selection } of [
  {
    args: "alpha@mp --scope project",
    label: "scope-project",
    selection: "the scope flag names it",
  },
  { args: "alpha@mp", label: "scope-omitted", selection: "no scope flag is supplied" },
]) {
  test(`flips the project record when ${selection} (SCOPE-01)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace, false);
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const enableDisableHandler = makeHandlerUnderTest(false);

    // act
    await enableDisableHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(await readFootprint(workspace), {
      projectRecords: ALPHA_OFF,
      userRecords: BOTH_ENABLED,
      projectBase: ALPHA_DECLARED_DISABLED,
      projectLocal: undefined,
      userBase: undefined,
      userLocal: undefined,
    });
    verifyBoundary();
  });
}

for (const { args, label, placement } of [
  {
    args: "--local alpha@mp --scope user",
    label: "local-before",
    placement: "before the plugin reference",
  },
  {
    args: "alpha@mp --scope user --local",
    label: "local-after",
    placement: "after the plugin reference",
  },
]) {
  test(`honours the scope flag and writes the override layer with the scope-target flag ${placement} (WR-02)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace, false);
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const enableDisableHandler = makeHandlerUnderTest(false);

    // act
    await enableDisableHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(await readFootprint(workspace), {
      projectRecords: BOTH_ENABLED,
      userRecords: ALPHA_OFF,
      projectBase: undefined,
      projectLocal: undefined,
      userBase: undefined,
      userLocal: ALPHA_DECLARED_DISABLED,
    });
    verifyBoundary();
  });
}

for (const { args, enable, expectedMessage, failure, label, reported } of [
  {
    args: "alpha@mp --scope project",
    enable: true,
    failure: new Error("state directory is unreadable"),
    label: "failure-scope-project",
    reported: "the supplied scope",
    expectedMessage:
      "A plugin operation has failed.\n\n● mp [project]\n  ⊘ alpha (failed) {unreadable}\n    cause: state directory is unreadable",
  },
  {
    args: "alpha@mp",
    enable: false,
    failure: new Error("state directory is unreadable"),
    label: "failure-scope-default",
    reported: "the user scope when no scope flag was supplied",
    expectedMessage:
      "A plugin operation has failed.\n\n● mp [user]\n  ⊘ alpha (failed) {unreadable}\n    cause: state directory is unreadable",
  },
  {
    args: "alpha@mp",
    enable: true,
    failure: "state directory is unreadable",
    label: "failure-non-error",
    reported: "the user scope when the escaping throw carried no error object",
    expectedMessage:
      "A plugin operation has failed.\n\n● mp [user]\n  ⊘ alpha (failed) {unreadable}\n    cause: state directory is unreadable",
  },
]) {
  test(`converts a throw escaping the workflow into one failed row naming ${reported} (IL-2)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace, false);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const enableDisableHandler = makeHandlerUnderTest(enable);

    // act
    await enableDisableHandler(args, withUnreadableCwd(ctx, failure), runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
    assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
    verifyBoundary();
  });
}

test("rethrows an invalid base escaping the workflow instead of rendering a row (GHB-03)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "failure-invalid-base");
  await seedBothScopes(workspace, false);
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  const enableDisableHandler = makeHandlerUnderTest(true);
  const invalid = new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme");

  // act & assert
  await assert.rejects(
    () =>
      enableDisableHandler(
        "alpha@mp --scope project",
        withUnreadableCwd(ctx, invalid),
        runWithNothingLoaded(),
      ),
    (error: unknown) => {
      assert.strictEqual(error, invalid);
      return true;
    },
  );
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_RECORDED);
  verifyBoundary();
});

test("EDEP-01: an enable cascade's member row reaches the rendered output through the real edge handler", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "cascade-member-row");
  await seedBothScopes(workspace, true);
  // `alpha` declares `beta` (same marketplace, no `marketplace` field) as a
  // dependency; both are disabled by `seedBothScopes(workspace, true)` above.
  await writeFile(
    path.join(workspace.cwd, "mp-src", "alpha", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "alpha", version: "1.0.0", dependencies: [{ name: "beta" }] }),
    "utf8",
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  const enableDisableHandler = makeHandlerUnderTest(true);

  // act
  await enableDisableHandler("alpha@mp --scope user", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "● mp [user]",
        "  ● alpha v1.0.0 (installed)",
        "  ● beta@mp v1.0.0 (installed) {dependency enabled}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), {
    projectRecords: BOTH_DISABLED,
    userRecords: BOTH_ENABLED,
    projectBase: undefined,
    projectLocal: undefined,
    userBase: ALPHA_DECLARED_ENABLED,
    userLocal: undefined,
  });
  verifyBoundary();
});

test("removes only the owning runtime route after a successful disable", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "runtime-owner-disable");
  await seedBothScopes(workspace, false);
  const ownerRuntime = createHooksRuntime();
  const peerRuntime = createHooksRuntime();
  const ownerRouting = await populateRuntimeRoute(workspace, ownerRuntime, "echo owner");
  await populateRuntimeRoute(workspace, peerRuntime, "echo peer");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  const enableDisableHandler = makeEnableDisableHandler(false, ownerRouting);

  // act
  await enableDisableHandler("alpha@mp --scope user", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(await readFootprint(workspace), {
    projectRecords: BOTH_ENABLED,
    userRecords: ALPHA_OFF,
    projectBase: undefined,
    projectLocal: undefined,
    userBase: ALPHA_DECLARED_DISABLED,
    userLocal: undefined,
  });
  assert.deepStrictEqual(notifications, [
    {
      message: "● mp [user]\n  ◍ alpha v1.0.0 (disabled)\n\n/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(ownerRuntime.getRoutingBucket("PreToolUse"), []);
  assert.deepStrictEqual(
    peerRuntime.getRoutingBucket("PreToolUse").map((entry) => entry.handlerDecl.command),
    ["echo peer"],
  );
  verifyBoundary();
});

for (const mode of ["json", "rpc"] as const) {
  for (const { args, message } of [
    {
      args: "--scope bad",
      message: 'Invalid --scope value: "bad". Must be "user" or "project".',
    },
    {
      args: "--bogus",
      message: 'Unknown flag: "--bogus".',
    },
    {
      args: "alpha@official beta@official",
      message: "Too many arguments.",
    },
    {
      args: "invalid",
      message: 'Invalid <plugin>@<marketplace> ref: "invalid".',
    },
    {
      args: "",
      message: "Missing required argument.",
    },
  ]) {
    test(`appends plugin/enable-disable rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);

      const commandHandler = makeHandlerUnderTest(true);

      // act
      await commandHandler(args, ctx, run);

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
            kind: "usage-error",
            severity: "error",
            needsReload: false,
            message,
            usage:
              "Usage: /claude:plugin enable <plugin>@<marketplace> [--scope user|project] [--local]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
    });
  }
}

for (const mode of ["json", "rpc"] as const) {
  for (const { args, message } of [
    {
      args: "--scope bad",
      message: 'Invalid --scope value: "bad". Must be "user" or "project".',
    },
    {
      args: "--bogus",
      message: 'Unknown flag: "--bogus".',
    },
    {
      args: "alpha@official beta@official",
      message: "Too many arguments.",
    },
    {
      args: "invalid",
      message: 'Invalid <plugin>@<marketplace> ref: "invalid".',
    },
    {
      args: "",
      message: "Missing required argument.",
    },
  ]) {
    test(`appends plugin/enable-disable rejection for ${args} in ${mode} (disabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);

      const commandHandler = makeHandlerUnderTest(false);

      // act
      await commandHandler(args, ctx, run);

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
            kind: "usage-error",
            severity: "error",
            needsReload: false,
            message,
            usage:
              "Usage: /claude:plugin disable <plugin>@<marketplace> [--scope user|project] [--local]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
    });
  }
}

test("enable reports the missing optional plugin through the bound installer", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "optional");
  await seedBothScopes(workspace, true);
  await writeFile(
    path.join(workspace.cwd, "mp-src", "alpha", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "alpha", version: "1.0.0", optionalDependencies: ["gone"] }),
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });

  // act
  await makeHandlerUnderTest(true)("alpha@mp --scope user", ctx, runWithNothingLoaded());

  // assert
  assert.match(notifications[0]?.message ?? "", /gone@mp/u);
  verifyBoundary();
});

test("disable all turns off enabled plugins in both scopes and a second run has no work", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "all");
  await seedBothScopes(workspace, false);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    5,
    { value: workspace.cwd, reads: 2 },
    5,
  );
  const disable = makeEnableDisableHandler(
    false,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
  );

  // act
  await disable("--all", ctx, runWithNothingLoaded());
  await disable("-a", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(await readEnabledFlags(workspace.projectRoot), BOTH_DISABLED);
  assert.deepStrictEqual(await readEnabledFlags(workspace.userRoot), BOTH_DISABLED);
  assert.deepStrictEqual(notifications.at(-1), {
    message: "No enabled plugins.",
    severity: "info",
  });
  verifyBoundary();
});

test("disable all reports unreadable settings before changing any plugin", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "invalid");
  await seedBothScopes(workspace, false);
  await writeFile(path.join(workspace.projectRoot, "claude-plugins.json"), "{");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    1,
    { value: workspace.cwd, reads: 1 },
    1,
  );
  const disable = makeEnableDisableHandler(
    false,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
  );

  // act
  await disable("--all", ctx, runWithNothingLoaded());

  // assert
  assert.match(notifications[0]?.message ?? "", /invalid configuration/u);
  verifyBoundary();
});

test("disable all refuses an explicit scope before reading state", async () => {
  // arrange
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, undefined, 1);
  const disable = makeEnableDisableHandler(
    false,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
  );

  // act
  await disable("--all --scope project", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: "Use --all without a plugin, scope or layer.\n\nUsage: /claude:plugin disable --all",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("a JSON enable in the terminal leaves the options form closed", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "enable-json");
  await seedBothScopes(workspace, true);
  const { ctx, verifyBoundary } = createNotificationBoundary(
    0,
    { value: workspace.cwd, reads: 1 },
    2,
  );
  const routing = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const enable = makeEnableDisableHandler(true, routing, () => {
    assert.fail("The JSON command opened the options form");
  });

  // act
  await enable("alpha@mp", ctx, { ...runWithNothingLoaded(), jsonResult: { items: [] } });

  // assert
  assert.deepStrictEqual(await readEnabledFlags(workspace.projectRoot), ALPHA_ON);
  verifyBoundary();
});
