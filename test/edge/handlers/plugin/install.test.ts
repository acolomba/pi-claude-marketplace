// Owner for edge/handlers/plugin/install.ts (MOD-09).
//
// This shim carries the largest flag matrix in the handler tier: one plugin
// reference, two catalog-derived booleans (`--map-model`, `--partial`), the
// scope-target flag, and the global scope flag. It runs TWO long-flag scanners
// in sequence -- the shared `extractLocalFlag`, then
// `parseInstallOrUpdateArgs`'s own positional scan -- and each has its own
// rejection channel.
//
// Which parser a module calls decides its arity and flag answers, so the following holds:
//   * the handler's own `nonFlagPositionals.length !== 1` guard rejects ZERO,
//     TWO and THREE references with one sentence, so both halves of the arity
//     obligation hold here;
//   * the scope-target flag is ACCEPTED beside a scope flag. `extractLocalFlag`
//     consumes `--scope <value>` as a downstream-owned pair and filters only the
//     scope-target token, so BOTH members reach the workflow -- the scope
//     narrows the record and the flag moves the declaration to the override
//     layer;
//   * a quoted long flag survives the FIRST scan (which splits on whitespace and
//     sees a token opening with a quote character) and is claimed by the SECOND
//     (which runs after `parseArgs`'s quote-stripping tokenizer). That is one of
//     the two routes into the handler's usage-error return; an unrecognised scope value is the
//     other, because the tokenizer's throw is caught inside the same shared
//     parse and surfaces as the same `undefined`.
//
// Coverage cannot see a data field, so every flag is classified by what it
// changes and each VALUE-carrying member is pinned against a hand-authored
// expectation rather than left to a branch count:
//   * `--map-model` -> accepted, and the generated agent file is the same with
//     and without it (D-CPL4-01);
//   * `--partial` -> `partial: true`, observed as whether a partially-available
//     plugin materialises at all (D-65-03);
//   * the scope-target flag -> `local: true`, observed as which of the scope's
//     two physical config files holds the declaration (WB-01 / CFG-02);
//   * `--scope` -> the scope member, observed as which scope root holds the
//     record, with the OMITTED case pinned to the user scope default;
//   * `applyDefaultEnabled: true` is forwarded UNCONDITIONALLY -- no flag turns
//     it off and no branch selects it, so the only discriminating observation is
//     the enabled state a plugin declaring `defaultEnabled: false` lands in
//     (DFEN-04 / D-102-03).
//
// D-116-05 (O3) places this handler in Group C: `installPlugin` is reached by
// direct import with no injection point, so a delegating case cannot state an
// exact argument list against it. Delegation is observed instead as the
// materialised footprint the workflow leaves in the hermetic tree -- both
// scopes' install records, both scopes' base and override config layers, and the
// generated agent files -- compared as ONE whole value, which is what turns
// "which scope, which layer, which member" into a measurement. The delegating
// cases deliberately do NOT assert the notification body: that value belongs to
// test/orchestrators/plugin/install-flow.test.ts, and re-deriving it here would
// restate a fact another pair owns at full direct coverage.
//
// The negative half of D-116-06 is proven in full. Every rejecting case sizes
// the boundary at one emission and NO stated `cwd`, seeds both
// scopes so a workflow that did run would have a marketplace to install from,
// compares the whole notification list, and asserts an empty footprint beside
// `verifyBoundary()`.
//
// Boundary reads:
//   * a rejection reads `ctx.ui` once and `ctx.cwd` never --
//     `notifyUsageError` writes straight to the channel;
//   * a delegating command reads `ctx.ui` once and `ctx.cwd` once, whether it
//     materialises, is refused by the install gate, or lands disabled.
// No path reads the tool list. The handler hands the install no tool
// inventory, and D-05 has the install read the router's run for both its
// severity stamp and its markers.
//
// Both scope roots are values this file chose: `<cwd>/.pi` for the project scope
// and `<HOME>/.pi/agent` for the user scope, with the agent-directory variable
// DELETED rather than overwritten, because `getAgentDir()` reads it ahead of
// `homedir()` and an ambient value would defeat a hermetic HOME (SC-1). Each
// scope declares the SAME three plugins at a different version, so a record
// written to the wrong scope is visible in the footprint.
//
// `https.request`, Node's in-process HTTPS client, is replaced by a fail-fast
// throw for hermeticity. git runs as a child process that
// `platform/git-process.ts` starts (D-SG-01), which the trap does not see. No
// zero is asserted over the trap: every fixture here is a path source, which
// runs no git with or without any flag, so an asserted zero could not fail and
// would prove the fixture rather than the module.
//
// This pair makes no exhaustiveness claim: `edge/handlers/plugin/install.ts`
// contains no `switch` and no closed-union dispatch, so a missing-arm plant has
// no target here. No case asserts the absence of direct process output (ESLint
// and fallow own that), none re-proves the shared flag scan owned by
// test/edge/handlers/shared.test.ts, none re-proves the argument parse owned
// by test/edge/handlers/plugin/shared.test.ts, none restates the tokenizer
// diagnostics owned by test/edge/args.test.ts, and none re-pins the catalog's
// per-verb flag sets owned by test/edge/flag-catalog.test.ts.

import assert from "node:assert/strict";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { SCOPE_TARGET_FLAG } from "../../../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import { makeInstallHandler as makeRuntimeInstallHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts";
import { runOptionSession } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/option-session.ts";
import { loadConfig } from "../../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import { loadState } from "../../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  marketplaceRecord,
  pluginRecord,
  savedKey,
} from "../../../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import { mergeMarketplaceIntoState } from "../marketplace-seed.ts";

import type { OptionSession } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/option-session.ts";
import type { ScopeConfig } from "../../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import type { ExtensionCommandContext } from "../../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";

/**
 * The two booleans as a user types them. Written out rather than taken
 * positionally off the catalog's pass-through derivation: the two names are NOT
 * interchangeable here (one selects the install gate, the other has no effect),
 * so a positional read would silently swap the matrix's two behavior columns if
 * the catalog order changed, and a read by name is the literal with extra
 * steps. The scope-target flag has no such hazard -- the catalog exports it as
 * a single named constant, so it is taken from there.
 */
const MAP_MODEL_FLAG = "--map-model";
const PARTIAL_FLAG = "--partial";

function makeInstallHandler(
  open?: Parameters<typeof makeRuntimeInstallHandler>[2],
): ReturnType<typeof makeRuntimeInstallHandler> {
  return makeRuntimeInstallHandler(
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    createCompletionCache(),
    open,
  );
}

test("checks the requested project after install and again when already installed", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "follow-up");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
    4,
    { value: workspace.cwd, reads: 4 },
    8,
  );
  const run = runWithNothingLoaded();
  const sessions: OptionSession[] = [];
  const notices: number[] = [];
  const install = makeInstallHandler((session) => {
    assert.equal(session.ctx, ctx);
    assert.equal(session.run, run);
    sessions.push(session);
    notices.push(notifications.length);
    return Promise.resolve("skipped");
  });

  // act
  await install("alpha@mp --scope project", ctx, run);
  await install("alpha@mp --scope project", ctx, run);
  await install("missing@mp", ctx, run);
  await install("degraded@mp --partial", ctx, run);

  // assert
  const project = { plugin: "alpha", marketplace: "mp", scope: "project" };
  assert.deepStrictEqual(
    sessions.map(({ origin, target }) => ({ origin, target })),
    [
      { origin: "install", target: project },
      { origin: "install", target: project },
      { origin: "install", target: { plugin: "degraded", marketplace: "mp", scope: "user" } },
    ],
  );
  assert.deepStrictEqual(notices, [1, 2, 4]);
  verifyBoundary();
});

for (const repeat of [false, true]) {
  test(`${repeat ? "a repeated install" : "a fresh install"} refuses a replacement source before Configure`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "replacement");
    await seedBothScopes(workspace);
    const command = "alpha@mp --scope project";
    const run = runWithNothingLoaded();
    if (repeat) {
      const first = createNotificationBoundary(1, { value: workspace.cwd, reads: 1 });
      await makeInstallHandler()(command, first.ctx, run);
      first.verifyBoundary();
    }

    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
      2,
      { value: workspace.cwd, reads: 2 },
      3,
    );
    const install = makeInstallHandler(async (session) => {
      assert.equal(notifications.length, 1);
      const source = path.join(workspace.cwd, "replacement");
      const alpha = {
        ...pluginRecord(path.join(source, "alpha"), true),
        userConfig: {
          token: { type: "string", title: "Token", description: "Token.", required: true },
        },
      };
      await mergeMarketplaceIntoState(
        path.join(workspace.projectRoot, "pi-claude-marketplace"),
        "mp",
        marketplaceRecord("mp", "project", source, { alpha }),
      );
      return runOptionSession({
        ...session,
        mount: () => assert.fail("opened the replacement editor"),
      });
    });

    // act
    await install(command, ctx, run);

    // assert
    assert.match(
      notifications[0]?.message ?? "",
      repeat ? /already installed/ : /alpha v1\.0\.0 \(installed\)/,
    );
    assert.match(notifications[1]?.message ?? "", /The installation or its options changed/);
    verifyBoundary();
  });
}

/** The prefix that finds the `originalModel` field of a generated agent (AG-7). */
const MODEL_FIELD_PREFIX = "  originalModel: ";

const SKILL_SOURCE = "---\nname: tool\ndescription: A tool skill.\n---\n\nBody.\n";

/**
 * One agent per plugin, declaring a source model, which its generated file
 * records whether or not `--map-model` is given (D-CPL4-01).
 */
const AGENT_SOURCE =
  "---\nname: scout\ndescription: A scout agent.\nmodel: sonnet\ntools: Read\n---\n\nScout body.\n";

interface HermeticWorkspace {
  /** The project working directory the handler forwards as `ctx.cwd`. */
  readonly cwd: string;
  /** `<cwd>/.pi` -- the project scope root (SC-1). */
  readonly projectRoot: string;
  /** `<HOME>/.pi/agent` -- the user scope root (SC-1). */
  readonly userRoot: string;
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared and `https.request` replaced by a fail-fast
 * throw. Removal and both environment restores are registered before the
 * handler runs.
 */
async function createHermeticWorkspace(t: TestContext, label: string): Promise<HermeticWorkspace> {
  const { cwd, agentDir } = await createHermeticEnvironment(t, `plugin-install-${label}-`);
  t.mock.method(https, "request", (): never => {
    throw new Error("install must not open a network connection for a path source");
  });
  return {
    cwd,
    projectRoot: path.join(cwd, ".pi"),
    userRoot: agentDir,
  };
}

/** One plugin source tree: a manifest, one skill, and one model-bearing agent. */
async function seedPlugin(
  marketplaceRoot: string,
  name: string,
  manifest: Record<string, unknown>,
): Promise<void> {
  const pluginRoot = path.join(marketplaceRoot, name);
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify(manifest),
    "utf8",
  );
  await mkdir(path.join(pluginRoot, "skills", "tool"), { recursive: true });
  await writeFile(path.join(pluginRoot, "skills", "tool", "SKILL.md"), SKILL_SOURCE, "utf8");
  await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
  await writeFile(path.join(pluginRoot, "agents", "scout.md"), AGENT_SOURCE, "utf8");
}

/**
 * Record the `mp` marketplace in one scope and materialise the tree it points
 * at. `alpha` resolves installable; `degraded` declares an experimental
 * component kind so it resolves partially-available and needs the install gate
 * widened; `optout` declares itself off by default.
 */
async function seedScope(
  workspace: HermeticWorkspace,
  scope: Scope,
  scopeRoot: string,
  version: string,
): Promise<void> {
  const marketplaceRoot = path.join(workspace.cwd, `mp-src-${scope}`);
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "seed-owner" },
    plugins: [
      { name: "alpha", source: "./alpha" },
      { name: "degraded", source: "./degraded" },
      { name: "optout", source: "./optout" },
    ],
  });
  await writeFile(manifestPath, catalog, "utf8");
  await seedPlugin(marketplaceRoot, "alpha", { name: "alpha", version });
  await seedPlugin(marketplaceRoot, "degraded", {
    name: "degraded",
    version,
    experimental: { themes: "./themes" },
  });
  await seedPlugin(marketplaceRoot, "optout", { name: "optout", version, defaultEnabled: false });
  await mergeMarketplaceIntoState(path.join(scopeRoot, "pi-claude-marketplace"), "mp", {
    name: "mp",
    scope,
    source: { kind: "path", raw: `./mp-src-${scope}`, logical: `./mp-src-${scope}` },
    addedFromCwd: workspace.cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: catalog,
    plugins: {},
  });
}

/**
 * Both scopes declare the same marketplace and the same three plugins, at a
 * different version per scope, so a record written to the wrong scope root is
 * readable off the footprint rather than merely absent from the right one.
 */
async function seedBothScopes(workspace: HermeticWorkspace): Promise<void> {
  await seedScope(workspace, "project", workspace.projectRoot, "1.0.0");
  await seedScope(workspace, "user", workspace.userRoot, "2.0.0");
}

/** The fields of a persisted install record that a flag can move. */
interface InstallRecordProjection {
  readonly plugin: string;
  readonly version: string;
  readonly enabled: boolean;
  readonly installable: boolean;
  readonly unsupported: readonly string[];
  readonly skills: readonly string[];
  readonly agents: readonly string[];
}

/** One generated agent file, with the model that its plugin gave the agent. */
interface GeneratedAgentProjection {
  readonly file: string;
  readonly model?: string;
}

interface ScopeFootprint {
  readonly records: readonly InstallRecordProjection[];
  readonly base: ScopeConfig | undefined;
  readonly local: ScopeConfig | undefined;
  readonly agents: readonly GeneratedAgentProjection[];
}

interface Footprint {
  readonly project: ScopeFootprint;
  readonly user: ScopeFootprint;
}

/** The declarative layer at one path, or undefined when no file was written. */
async function readConfigLayer(filePath: string): Promise<ScopeConfig | undefined> {
  const loaded = await loadConfig(filePath);
  return loaded.status === "valid" ? loaded.config : undefined;
}

async function readGeneratedAgents(scopeRoot: string): Promise<GeneratedAgentProjection[]> {
  const agentsDir = path.join(scopeRoot, "agents");
  let files: string[];
  try {
    files = (await readdir(agentsDir)).sort();
  } catch {
    return [];
  }

  const projected: GeneratedAgentProjection[] = [];
  for (const file of files) {
    const text = await readFile(path.join(agentsDir, file), "utf8");
    const modelLine = text.split("\n").find((line) => line.startsWith(MODEL_FIELD_PREFIX));
    projected.push(
      modelLine === undefined
        ? { file }
        : { file, model: modelLine.slice(MODEL_FIELD_PREFIX.length) },
    );
  }

  return projected;
}

async function readScopeFootprint(scopeRoot: string): Promise<ScopeFootprint> {
  const state = await loadState(path.join(scopeRoot, "pi-claude-marketplace"));
  const records = Object.entries(state.marketplaces["mp"]?.plugins ?? {})
    .map(([plugin, record]) => ({
      plugin,
      version: record.version,
      enabled: record.enabled,
      installable: record.compatibility.installable,
      unsupported: record.compatibility.unsupported,
      skills: record.resources.skills,
      agents: record.resources.agents,
    }))
    .sort((a, b) => a.plugin.localeCompare(b.plugin));

  return {
    records,
    base: await readConfigLayer(path.join(scopeRoot, "claude-plugins.json")),
    local: await readConfigLayer(path.join(scopeRoot, "claude-plugins.local.json")),
    agents: await readGeneratedAgents(scopeRoot),
  };
}

/**
 * Everything the install could have left behind, in both scopes, as one value.
 * A whole-value comparison catches a record or a declaration that landed in the
 * wrong scope or the wrong layer; separate existence checks do not.
 */
async function readFootprint(workspace: HermeticWorkspace): Promise<Footprint> {
  return {
    project: await readScopeFootprint(workspace.projectRoot),
    user: await readScopeFootprint(workspace.userRoot),
  };
}

const EMPTY_SCOPE: ScopeFootprint = { records: [], base: undefined, local: undefined, agents: [] };

const NOTHING_MATERIALIZED: Footprint = { project: EMPTY_SCOPE, user: EMPTY_SCOPE };

const ALPHA_AGENT_FILE = "pi-claude-marketplace-alpha-scout.md";
const DEGRADED_AGENT_FILE = "pi-claude-marketplace-degraded-scout.md";
const AGENT_MODEL = "sonnet";

const ALPHA_USER_RECORD: InstallRecordProjection = {
  plugin: "alpha",
  version: "2.0.0",
  enabled: true,
  installable: true,
  unsupported: [],
  skills: ["alpha-tool"],
  agents: ["pi-claude-marketplace-alpha-scout"],
};

const ALPHA_PROJECT_RECORD: InstallRecordProjection = { ...ALPHA_USER_RECORD, version: "1.0.0" };

const ALPHA_USER_DECLARATION: ScopeConfig = {
  schemaVersion: 1,
  marketplaces: { mp: { source: "./mp-src-user" } },
  plugins: { "alpha@mp": {} },
};

const ALPHA_PROJECT_DECLARATION: ScopeConfig = {
  schemaVersion: 1,
  marketplaces: { mp: { source: "./mp-src-project" } },
  plugins: { "alpha@mp": {} },
};

const DEGRADED_USER_RECORD: InstallRecordProjection = {
  plugin: "degraded",
  version: "2.0.0",
  enabled: true,
  installable: false,
  unsupported: ["themes"],
  skills: ["degraded-tool"],
  agents: ["pi-claude-marketplace-degraded-scout"],
};

const DEGRADED_USER_DECLARATION: ScopeConfig = {
  schemaVersion: 1,
  marketplaces: { mp: { source: "./mp-src-user" } },
  plugins: { "degraded@mp": {} },
};

// ---------------------------------------------------------------------------
// The flag matrix: all four combinations of the two booleans.
// ---------------------------------------------------------------------------

for (const { args, expectedFootprint, label, summary } of [
  {
    args: "degraded@mp",
    label: "matrix-neither",
    summary: "neither boolean flag",
    expectedFootprint: NOTHING_MATERIALIZED,
  },
  {
    args: `degraded@mp ${MAP_MODEL_FLAG}`,
    label: "matrix-map-model",
    summary: "the map-model flag alone",
    expectedFootprint: NOTHING_MATERIALIZED,
  },
  {
    args: `degraded@mp ${PARTIAL_FLAG}`,
    label: "matrix-partial",
    summary: "the gate-widening flag alone",
    expectedFootprint: {
      project: EMPTY_SCOPE,
      user: {
        records: [DEGRADED_USER_RECORD],
        base: DEGRADED_USER_DECLARATION,
        local: undefined,
        agents: [{ file: DEGRADED_AGENT_FILE, model: AGENT_MODEL }],
      },
    },
  },
  {
    args: `degraded@mp ${PARTIAL_FLAG} ${MAP_MODEL_FLAG}`,
    label: "matrix-both",
    summary: "both boolean flags",
    expectedFootprint: {
      project: EMPTY_SCOPE,
      user: {
        records: [DEGRADED_USER_RECORD],
        base: DEGRADED_USER_DECLARATION,
        local: undefined,
        agents: [{ file: DEGRADED_AGENT_FILE, model: AGENT_MODEL }],
      },
    },
  },
] satisfies readonly {
  args: string;
  expectedFootprint: Footprint;
  label: string;
  summary: string;
}[]) {
  test(`forwards ${summary} to the install workflow, leaving the unsupplied one off (D-65-05)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    // D-05: the install stamps severity and composes its markers from the
    // run's snapshot, never from a probe of its own.
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const installHandler = makeInstallHandler();

    // act
    await installHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(await readFootprint(workspace), expectedFootprint);
    verifyBoundary();
  });
}

test("writes the same agent file with and without the map-model flag (D-CPL4-01)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "map-model-file");
  const agentFile = path.join(workspace.userRoot, "agents", ALPHA_AGENT_FILE);
  const installFresh = async (args: string): Promise<string> => {
    await rm(workspace.userRoot, { force: true, recursive: true });
    await seedBothScopes(workspace);
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    await makeInstallHandler()(args, ctx, runWithNothingLoaded());
    verifyBoundary();
    return readFile(agentFile, "utf8");
  };

  const withoutFlag = await installFresh("alpha@mp");

  // act
  const withFlag = await installFresh(`alpha@mp ${MAP_MODEL_FLAG}`);

  // assert
  assert.strictEqual(withFlag, withoutFlag);
});

// ---------------------------------------------------------------------------
// The scope member, and the default an omitted scope flag reaches the workflow
// with.
// ---------------------------------------------------------------------------

for (const { args, expectedFootprint, label, summary } of [
  {
    args: "alpha@mp",
    label: "scope-omitted",
    summary: "an omitted scope flag reaches the workflow as the user scope",
    expectedFootprint: {
      project: EMPTY_SCOPE,
      user: {
        records: [ALPHA_USER_RECORD],
        base: ALPHA_USER_DECLARATION,
        local: undefined,
        agents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
      },
    },
  },
  {
    args: "alpha@mp --scope user",
    label: "scope-user",
    summary: "a supplied user scope reaches the workflow unchanged",
    expectedFootprint: {
      project: EMPTY_SCOPE,
      user: {
        records: [ALPHA_USER_RECORD],
        base: ALPHA_USER_DECLARATION,
        local: undefined,
        agents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
      },
    },
  },
  {
    args: "alpha@mp --scope project",
    label: "scope-project",
    summary: "a supplied project scope reaches the workflow unchanged",
    expectedFootprint: {
      project: {
        records: [ALPHA_PROJECT_RECORD],
        base: ALPHA_PROJECT_DECLARATION,
        local: undefined,
        agents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
      },
      user: EMPTY_SCOPE,
    },
  },
] satisfies readonly {
  args: string;
  expectedFootprint: Footprint;
  label: string;
  summary: string;
}[]) {
  test(`records the install where ${summary} (SC-1)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const installHandler = makeInstallHandler();

    // act
    await installHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(await readFootprint(workspace), expectedFootprint);
    verifyBoundary();
  });
}

// ---------------------------------------------------------------------------
// The scope-target flag: which physical config layer holds the declaration.
// ---------------------------------------------------------------------------

for (const { args, expectedAgents, label, position } of [
  {
    args: `${SCOPE_TARGET_FLAG} alpha@mp`,
    label: "target-before",
    position: "before the reference",
    expectedAgents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
  },
  {
    args: `alpha@mp ${SCOPE_TARGET_FLAG}`,
    label: "target-after",
    position: "after the reference",
    expectedAgents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
  },
  {
    args: `alpha@mp ${MAP_MODEL_FLAG} ${SCOPE_TARGET_FLAG} ${PARTIAL_FLAG}`,
    label: "target-between",
    position: "between the two boolean flags",
    expectedAgents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
  },
] satisfies readonly {
  args: string;
  expectedAgents: readonly GeneratedAgentProjection[];
  label: string;
  position: string;
}[]) {
  test(`writes the declaration to the override layer when the scope-target flag is supplied ${position} (WB-01)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const installHandler = makeInstallHandler();

    // act
    await installHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(await readFootprint(workspace), {
      project: EMPTY_SCOPE,
      user: {
        records: [ALPHA_USER_RECORD],
        base: undefined,
        local: ALPHA_USER_DECLARATION,
        agents: expectedAgents,
      },
    } satisfies Footprint);
    verifyBoundary();
  });
}

test("honors a scope flag and the scope-target flag supplied together, narrowing the scope and moving the layer (WB-01)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "both-selectors");
  await seedBothScopes(workspace);
  const { ctx, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  const installHandler = makeInstallHandler();

  // act
  await installHandler(
    `alpha@mp --scope project ${SCOPE_TARGET_FLAG}`,
    ctx,
    runWithNothingLoaded(),
  );

  // assert
  assert.deepStrictEqual(await readFootprint(workspace), {
    project: {
      records: [ALPHA_PROJECT_RECORD],
      base: undefined,
      local: ALPHA_PROJECT_DECLARATION,
      agents: [{ file: ALPHA_AGENT_FILE, model: AGENT_MODEL }],
    },
    user: EMPTY_SCOPE,
  } satisfies Footprint);
  verifyBoundary();
});

// ---------------------------------------------------------------------------
// The unconditional default-enabled member.
// ---------------------------------------------------------------------------

test("records a plugin declaring itself off by default as disabled, because the default-enabled member is always forwarded (DFEN-04)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "default-enabled");
  await seedBothScopes(workspace);
  const { ctx, verifyBoundary } = createNotificationBoundary(1, {
    value: workspace.cwd,
    reads: 1,
  });
  const installHandler = makeInstallHandler();

  // act
  await installHandler("optout@mp", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(await readFootprint(workspace), {
    project: EMPTY_SCOPE,
    user: {
      records: [
        {
          plugin: "optout",
          version: "2.0.0",
          enabled: false,
          installable: true,
          unsupported: [],
          skills: ["optout-tool"],
          agents: ["pi-claude-marketplace-optout-scout"],
        },
      ],
      base: {
        schemaVersion: 1,
        marketplaces: { mp: { source: "./mp-src-user" } },
        plugins: { "optout@mp": { enabled: false } },
      },
      local: undefined,
      agents: [],
    },
  } satisfies Footprint);
  verifyBoundary();
});

// ---------------------------------------------------------------------------
// The option values. Pi's trust answer is read once, and only for a save: every
// other case of this suite states no answer, so a read of it would fail there.
// ---------------------------------------------------------------------------

for (const { args, label, brace, lines, saved } of [
  {
    args: "--config mode=slow alpha@mp --config size=big",
    label: "pairs",
    brace: "requires pi-subagents",
    lines: ["Configuration saved."],
    saved: { marketplace: "mp", options: { mode: "slow", size: "big" } },
  },
  {
    args: "alpha@mp --config mode=slow --config size",
    label: "fault",
    brace: "invalid options, requires pi-subagents",
    lines: [
      "--config was not applied, so no option value was saved. " +
        "To save the values, run /claude:plugin configure alpha@mp KEY=VALUE.",
      "Each --config value must be a KEY=VALUE pair. Put quotes around a value with spaces.",
      "2 userConfig options not yet set -- run /claude:plugin configure alpha@mp KEY=VALUE.",
    ],
    saved: undefined,
  },
]) {
  test(`D-PO3-03: installs the plugin and hands its --config values over (${label})`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, `config-${label}`);
    await seedBothScopes(workspace);
    const sourceRoot = path.join(workspace.cwd, "mp-src-user");
    const text = { type: "string", title: "Text", description: "A text." };
    await seedPlugin(sourceRoot, "alpha", {
      name: "alpha",
      version: "2.0.0",
      userConfig: { mode: text, size: text },
    });
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(1);

    // act
    await makeInstallHandler()(args, ctx, runWithNothingLoaded());
    const written = JSON.parse(
      await readFile(path.join(workspace.userRoot, "claude-plugins.json"), "utf8"),
    ) as Record<string, unknown>;

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n\n").slice(1), [
      `● mp [user]\n  ● alpha v2.0.0 (installed) {${brace}}`,
      lines.join("\n"),
      "/reload to pick up changes",
    ]);
    assert.deepStrictEqual(
      written["pluginConfigs"],
      saved && { [savedKey("alpha@mp", sourceRoot)]: saved },
    );
    verifyBoundary();
  });
}

// ---------------------------------------------------------------------------
// Rejections: nothing materialises and the workflow is never reached.
// ---------------------------------------------------------------------------

const MISSING_REFERENCE = "install requires exactly one plugin name or git address.";

for (const { args, label, summary, sentence = MISSING_REFERENCE } of [
  { args: "", label: "arity-zero", summary: "no reference at all" },
  {
    args: `${MAP_MODEL_FLAG} ${PARTIAL_FLAG}`,
    label: "arity-flags-only",
    summary: "both boolean flags with no reference",
  },
  {
    args: "alpha@mp degraded@mp",
    label: "arity-two",
    summary: "two references",
    sentence: "Too many arguments.",
  },
  {
    args: "alpha@mp degraded@mp optout@mp",
    label: "arity-three",
    summary: "three references",
    sentence: "Too many arguments.",
  },
]) {
  test(`rejects ${summary} with the sentence for its arity and never reaches the install workflow (MSG-NC-2)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const installHandler = makeInstallHandler();

    // act
    await installHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `${sentence}\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]`,
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
    verifyBoundary();
  });
}

for (const { args, expectedMessage, label, summary } of [
  {
    args: "@mp",
    label: "ref-leading-separator",
    summary: "a reference opening at the separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "@mp".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
  },
  {
    args: "alpha@",
    label: "ref-trailing-separator",
    summary: "a reference ending at the separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "alpha@".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
  },
  {
    args: "@",
    label: "ref-lone-separator",
    summary: "a reference holding only the separator",
    expectedMessage:
      'Invalid <plugin>@<marketplace> ref: "@".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
  },
  {
    args: '""',
    label: "ref-empty",
    summary: "an empty reference",
    expectedMessage:
      "Plugin name must not be empty.\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]",
  },
  {
    args: "'   '",
    label: "ref-blank",
    summary: "a blank reference",
    expectedMessage:
      "Plugin name must not be empty.\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]",
  },
]) {
  test(`rejects ${summary} with its usage error and never reaches the install workflow (PI-1, USE-07)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const installHandler = makeInstallHandler();

    // act
    await installHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
    assert.deepStrictEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
    verifyBoundary();
  });
}

test("names an unrecognised long flag the first scan claims and never reaches the install workflow (D-116-06)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "unknown-first-scan");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const installHandler = makeInstallHandler();

  // act
  await installHandler("alpha@mp --frobnicate", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        'Unknown flag: "--frobnicate".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
  verifyBoundary();
});

test("names an unrecognised long flag that survives the first scan and is claimed by the second, and never reaches the install workflow (D-116-06)", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "unknown-second-scan");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const installHandler = makeInstallHandler();

  // act
  await installHandler('alpha@mp "--frobnicate"', ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        'Unknown flag: "--frobnicate".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
  verifyBoundary();
});

for (const { args, expectedMessage, label, summary } of [
  {
    args: "alpha@mp --scope bogus",
    label: "scope-value-ordinary",
    summary: "an ordinary token in the scope-value position",
    expectedMessage:
      'Invalid --scope value: "bogus". Must be "user" or "project".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
  },
  {
    args: "alpha@mp --scope --frobnicate",
    label: "scope-value-long-flag",
    summary: "a long flag in the scope-value position",
    expectedMessage:
      'Invalid --scope value: "--frobnicate". Must be "user" or "project".\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]',
  },
]) {
  test(`carries the tokenizer's own sentence for ${summary} and never reaches the install workflow (MSG-NC-2)`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, label);
    await seedBothScopes(workspace);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const installHandler = makeInstallHandler();

    // act
    await installHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: expectedMessage, severity: "error" }]);
    assert.deepStrictEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
    verifyBoundary();
  });
}

test("D-PO3-03: refuses a line whose --config has no pair and never reaches the install workflow", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "config-missing-pair");
  await seedBothScopes(workspace);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await makeInstallHandler()("alpha@mp --config", ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "--config needs a KEY=VALUE pair after it.\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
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
      args: "",
      message: "install requires exactly one plugin name or git address.",
    },
    {
      args: "invalid@",
      message: 'Invalid <plugin>@<marketplace> ref: "invalid@".',
    },
  ]) {
    test(`appends plugin/install rejection for ${args} in ${mode} (enabled)`, async () => {
      // arrange
      const { ctx, run, capture, verifyBoundary } = createMachineNotificationBoundary(mode);

      const commandHandler = makeInstallHandler();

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
              "Usage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]",
          },
        },
      ]);
      capture.assertValid();
      verifyBoundary();
    });
  }
}

test("a repeated install asks again for the required value that the user skipped", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "repeated-install");
  await seedBothScopes(workspace);
  await seedPlugin(path.join(workspace.cwd, "mp-src-user"), "alpha", {
    name: "alpha",
    version: "2.0.0",
    userConfig: { url: { type: "string", title: "URL", description: "The URL.", required: true } },
  });
  const handler = makeInstallHandler(runOptionSession);
  function attempt() {
    const boundary = createNotificationBoundary(1, { value: workspace.cwd, reads: 2 }, 2);
    const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "form" });
    when(() => boundary.ctx.ui).thenReturn(ui);
    const form = It.willCapture<Parameters<typeof ui.custom>[0]>();
    when(() =>
      ui.custom(form, {
        overlay: true,
        overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
      }),
    ).thenResolve(undefined);
    return { ...boundary, ui };
  }

  const first = attempt();
  const repeat = attempt();
  await handler("alpha@mp", first.ctx, runWithNothingLoaded());

  // act
  await handler("alpha@mp", repeat.ctx, runWithNothingLoaded());

  // assert
  assert.deepStrictEqual((await readFootprint(workspace)).user.records, [ALPHA_USER_RECORD]);
  first.verifyBoundary();
  repeat.verifyBoundary();
  verify(first.ui);
  verify(repeat.ui);
});

for (const fromBrowser of [false, true]) {
  test(`offers a source prompt for the selected plugin and scope ${fromBrowser ? "from browser" : "from command"}`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "source");
    await seedBothScopes(workspace);
    const catalog = path.join(
      workspace.cwd,
      "mp-src-project",
      ".claude-plugin",
      "marketplace.json",
    );
    const source = { source: "command", command: "produce" };
    await writeFile(
      catalog,
      JSON.stringify({
        name: "mp",
        owner: { name: "seed-owner" },
        plugins: [{ name: "alpha", source }],
      }),
    );
    const { ctx, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const prompts: string[][] = [];
    const confirm = (title: string, message: string) => {
      prompts.push([title, message]);
      return Promise.resolve(false);
    };

    const install = makeRuntimeInstallHandler(
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      createCompletionCache(),
      undefined,
      fromBrowser ? undefined : confirm,
    );

    // act
    await install(
      "alpha@mp --scope project",
      ctx,
      runWithNothingLoaded(),
      undefined,
      fromBrowser ? { confirm } : undefined,
    );

    // assert
    assert.deepStrictEqual(prompts, [
      [
        "Run this command for alpha@mp?",
        "produce\nIt runs with your permissions and can access files and the network.",
      ],
    ]);
    assert.deepStrictEqual(await readFootprint(workspace), {
      project: EMPTY_SCOPE,
      user: EMPTY_SCOPE,
    });
    verifyBoundary();
  });
}

for (const [args, notices] of [
  ["alpha", 1],
  ["--marketplace ./mp-src-user alpha", 2],
  ["alpha --marketplace=./mp-src-user", 2],
] as const) {
  test(`installs the selected plugin with ${args}`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "select");
    await seedBothScopes(workspace);
    const { ctx, verifyBoundary } = createNotificationBoundary(notices, {
      value: workspace.cwd,
      reads: 2,
    });

    // act
    await makeInstallHandler()(args, ctx, runWithNothingLoaded());

    // assert
    const { user } = await readFootprint(workspace);
    assert.deepEqual(
      user.records.map((record) => record.plugin),
      ["alpha"],
    );
    verifyBoundary();
  });
}

for (const [args, message, reads] of [
  [
    "alpha --config --marketplace=./mp-src-user key=value",
    "--config needs a KEY=VALUE pair after it.",
    0,
  ],
  [
    "alpha --config --marketplace ./mp-src-user key=value",
    "--config needs a KEY=VALUE pair after it.",
    0,
  ],
  ["alpha --marketplace", "--marketplace needs one source.", 0],
  ["alpha --marketplace --scope user", "--marketplace needs one source.", 0],
  ["alpha --marketplace=", "--marketplace needs one source.", 0],
  ["alpha --marketplace a --marketplace b", "--marketplace needs one source.", 0],
  ["alpha@mp --marketplace ./mp-src-user", "--marketplace needs a bare plugin name.", 0],
  ["absent", "No plugin matches in the added marketplaces.", 1],
  ["acme/tools#AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "lower case", 1],
  ["alpha --marketplace ./missing", "missing", 1],
] as const) {
  test(`refuses the install argument ${args}`, async (t) => {
    // arrange
    const workspace = await createHermeticWorkspace(t, "invalid-source");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
      1,
      reads ? { value: workspace.cwd, reads } : undefined,
    );

    // act
    await makeInstallHandler()(args, ctx, runWithNothingLoaded());

    // assert
    assert.ok(notifications[0]?.message.includes(message), notifications[0]?.message);
    assert.deepEqual(await readFootprint(workspace), NOTHING_MATERIALIZED);
    verifyBoundary();
  });
}

test("a terminal install with --json saves its result without opening the option form", async (t) => {
  // arrange
  const workspace = await createHermeticWorkspace(t, "json-install");
  await seedBothScopes(workspace);
  const { ctx, verifyBoundary } = createNotificationBoundary(
    0,
    { value: workspace.cwd, reads: 1 },
    2,
  );
  const run = { ...runWithNothingLoaded(), jsonResult: { items: [] } };
  const install = makeInstallHandler(() => assert.fail("opened options"));

  // act
  await install("alpha@mp", ctx, run);

  // assert
  assert.equal(run.jsonResult.items.length, 1);
  assert.deepStrictEqual((await readFootprint(workspace)).user.records, [ALPHA_USER_RECORD]);
  verifyBoundary();
});
