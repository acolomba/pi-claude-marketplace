// Owner suite for orchestrators/reconcile/read-pass.ts.
//
// The read pass reads the real merged config and the real state off a
// case-owned temporary tree, so every case shapes its inputs on disk. The only
// doubles are the injected MCP step and the hook routing owner, whose one call
// is the routing rebuild's promise.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import lockfile from "proper-lockfile";
import { mock, verify, when } from "strong-mock";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { planCatalogChanges } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts";
import { syncOptionServers } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts";
import {
  closeScopePass,
  notifyScopeOutcomes,
  notifyScopePasses,
  openScopePass,
  readPassForScope,
  readPlainPlanForScope,
  reviewScope,
  runScopeIsolated,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts";
import { RECONCILE_APPLIED_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { CauseListError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { retryTree } from "../plugin/scope-tree-inventory.ts";
import { savedKey } from "../scope-state-seeds.ts";

import type { InstallHooksRouting } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-disable-cascade.ts";
import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type {
  ReconcileStateReader,
  ScopePassAccumulators,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts";
import type {
  McpLoadStep,
  McpLoadStepInput,
  ReconcilePlan,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { TestContext } from "node:test";

const reader = { loadState };

/** reconcile's own row policies under the reset command's label. */
const RESET_LABELLED_CONTEXT = {
  Messaging: { label: "Reset" },
  rowPolicies: RECONCILE_APPLIED_CONTEXT.rowPolicies,
};

interface ProjectScope {
  readonly cwd: string;
  readonly project: ScopedLocations;
  /** The path marketplace `mp` the seeded state records. */
  readonly marketplaceRoot: string;
  /**
   * Change `entry`'s mode for the rest of the case, which is how a permission
   * case provokes a real EACCES. The mode is restored before the tree is removed.
   */
  readonly setMode: (entry: string, mode: number) => Promise<void>;
}

/** One case-owned project root; every mode change is undone before the tree is removed. */
async function createProjectScope(t: TestContext, label: string): Promise<ProjectScope> {
  // Registered before the environment so the modes come back before its
  // removal runs: after-hooks run in registration order.
  const changed: string[] = [];
  t.after(async () => {
    for (const entry of changed) {
      await chmod(entry, 0o755);
    }
  });
  const { cwd } = await createHermeticEnvironment(t, `read-pass-${label}-`);
  return {
    cwd,
    project: locationsFor("project", cwd),
    marketplaceRoot: path.join(cwd, "mp-src"),
    setMode: async (entry, mode) => {
      // A mode does not bind uid 0 with its default capabilities, so the EACCES
      // never happens.
      if (!(await chmodDeniesThisProcess())) {
        throw new Error(`a mode does not deny this process. ${CHMOD_DENIAL_HINT}`);
      }

      changed.push(entry);
      await chmod(entry, mode);
    },
  };
}

async function writeUnder(filePath: string, bytes: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, "utf8");
}

/** A canonical state recording the path marketplace `mp` with no plugin. */
function recordedState(scope: ProjectScope): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource(scope.marketplaceRoot),
        addedFromCwd: scope.cwd,
        manifestPath: path.join(scope.marketplaceRoot, ".claude-plugin", "marketplace.json"),
        marketplaceRoot: scope.marketplaceRoot,
        plugins: {},
        lastSuccessfulManifest: JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [],
        }),
      },
    },
  };
}

async function seedRecordedState(scope: ProjectScope): Promise<void> {
  await mkdir(scope.project.extensionRoot, { recursive: true });
  await saveState(scope.project.extensionRoot, recordedState(scope));
}

function declaring(
  marketplaces: Readonly<Record<string, string>>,
  plugins: Readonly<Record<string, object>> = {},
): string {
  return JSON.stringify({
    schemaVersion: 1,
    marketplaces: Object.fromEntries(
      Object.entries(marketplaces).map(([name, source]) => [name, { source }]),
    ),
    plugins,
  });
}

function planOf(fields: Partial<Omit<ReconcilePlan, "scope">>): ReconcilePlan {
  return {
    scope: "project",
    marketplacesToAdd: [],
    marketplacesToRemove: [],
    pluginsToInstall: [],
    pluginsToUninstall: [],
    pluginsToEnable: [],
    pluginsToDisable: [],
    pluginsToDependencyDisable: [],
    pluginsToDependencyInstall: [],
    sourceMismatches: [],
    ...fields,
  };
}

/**
 * D-PL2-16: `app`, held down by an earlier pass, declares `vault`, which `mp`
 * offers and the scope does not record; the config declares `app`.
 */
async function seedWaitingDependent(scope: ProjectScope): Promise<void> {
  await writeUnder(
    path.join(scope.marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [
        { name: "app", source: "./plugins/app", dependencies: ["vault"] },
        { name: "vault", source: "./plugins/vault" },
      ],
    }),
  );
  const seeded = recordedState(scope);
  const mp = seeded.marketplaces["mp"];
  assert.ok(mp !== undefined);
  await mkdir(scope.project.extensionRoot, { recursive: true });
  await saveState(scope.project.extensionRoot, {
    ...seeded,
    marketplaces: {
      mp: {
        ...mp,
        plugins: {
          app: {
            version: "1.0.0",
            resolvedSource: path.join(scope.marketplaceRoot, "plugins", "app"),
            compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
              workflows: [],
            },
            enabled: false,
            provenance: "explicit",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            hookEntries: [],
            mcpServerConfigs: [],
            mcpBundle: false,
            dependencyDisabled: true,
            userConfig: null,
            compatibilityBasis: "neutral",
          },
        },
      },
    },
  });
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring({ mp: scope.marketplaceRoot }, { "app@mp": {} }),
  );
}

describe("reviewScope", () => {
  const app = { scope: "project", marketplace: "mp", plugin: "app" } as const;
  const empty = {};

  test("distinguishes the source, layer and reason for disabling an installation", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "review-disable");
    const seed = recordedState(scope);
    const state = withEnabledPlugin(seed, seed.marketplaces["mp"]!, scope.marketplaceRoot, "app");
    const plan = planOf({ pluginsToDisable: [app] });
    const local = { plugins: { "app@mp": { enabled: false } } };
    const held = planOf({
      pluginsToDependencyDisable: [{ ...app, dependency: "lib@mp", kind: "missing" }],
    });

    // act
    const original = await reviewScope(plan, state, local, scope.project);
    const inherited = await reviewScope(plan, state, { plugins: { "app@mp": {} } }, scope.project);
    const otherLayer = await reviewScope(plan, state, empty, scope.project);
    const dependency = await reviewScope(held, state, local, scope.project);
    state.marketplaces["mp"]!.source = pathSource("/different");
    const otherSource = await reviewScope(plan, state, local, scope.project);
    state.marketplaces["mp"]!.plugins["app"]!.enabled = false;
    const disabled = await reviewScope(held, state, local, scope.project);

    // assert
    assert.deepStrictEqual([...original.layers], [["app@mp", "local"]]);
    assert.deepStrictEqual([...inherited.layers], [["app@mp", "base"]]);
    assert.deepStrictEqual(inherited.targets, otherLayer.targets);
    assert.strictEqual(
      new Set([
        ...original.targets,
        ...otherLayer.targets,
        ...dependency.targets,
        ...otherSource.targets,
      ]).size,
      4,
    );
    assert.deepStrictEqual([...disabled.targets], []);
  });

  test("binds a source repair to both the recorded marketplace and the requested source", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "review-repair");
    const state = recordedState(scope);
    const addition = { scope: "project", marketplace: "mp", configSource: "base" } as const;
    const review = (source: string) =>
      reviewScope(
        planOf({
          marketplacesToAdd: [
            { ...addition, source },
            { ...addition, marketplace: "new", source },
          ],
        }),
        state,
        empty,
        scope.project,
      );

    // act
    const first = await review("acme/mp");
    const second = await review("other/mp");

    // assert
    assert.strictEqual(first.targets.size, 1);
    assert.strictEqual(new Set([...first.targets, ...second.targets]).size, 2);
  });

  test("includes a marketplace's members and the plugins that still need them", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "review-members");
    const seed = recordedState(scope);
    const market = seed.marketplaces["mp"]!;
    const state = withEnabledPlugin(seed, market, scope.marketplaceRoot, "app");
    const remove = planOf({
      marketplacesToRemove: [{ scope: "project", marketplace: "mp", plugins: ["app"] }],
    });
    const before = await reviewScope(remove, state, empty, scope.project);
    await writeUnder(
      market.manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixture" },
        plugins: [{ name: "app", source: "./app" }],
      }),
    );
    const manifestPath = path.join(scope.cwd, "other/.claude-plugin/marketplace.json");
    await writeUnder(
      manifestPath,
      JSON.stringify({
        name: "other",
        owner: { name: "fixture" },
        plugins: [{ name: "tool", source: "./tool", dependencies: ["app@mp", "lib"] }],
      }),
    );
    state.marketplaces["other"] = withEnabledPlugin(
      seed,
      { ...market, name: "other", manifestPath },
      scope.cwd,
      "tool",
    ).marketplaces["other"]!;

    // act
    const after = await reviewScope(remove, state, empty, scope.project);
    const uninstall = await reviewScope(
      planOf({ pluginsToUninstall: [app] }),
      state,
      empty,
      scope.project,
    );

    // assert
    assert.deepStrictEqual(before.removals.get("mp")?.removed, ["app@mp"]);
    assert.deepStrictEqual(after.removals.get("mp")?.needers, [
      { key: "tool@other", enabled: true },
    ]);
    assert.deepStrictEqual(after.affected, [
      { holder: "tool@other", dependency: "app@mp", enabled: true },
    ]);
    assert.deepStrictEqual(uninstall.affected, after.affected);
    assert.strictEqual(before.targets.size, 2);
    assert.strictEqual(after.targets.size, 3);
    assert.strictEqual(uninstall.targets.size, 2);
  });

  test("stops when the declarations of a possible dependent cannot be read", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "review-unreadable");
    const seed = recordedState(scope);
    const state = withEnabledPlugin(seed, seed.marketplaces["mp"]!, scope.marketplaceRoot, "app");

    // act & assert
    await assert.rejects(
      reviewScope(planOf({ pluginsToUninstall: [app] }), state, empty, scope.project),
      Error,
    );
  });
});

describe("readPassForScope", () => {
  test("plans exactly one replacement for a changed marketplace source", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "source-replacement");
    await seedRecordedState(scope);
    const replacement = path.join(scope.cwd, "replacement-mp");
    await writeUnder(scope.project.localConfigJsonPath, declaring({ mp: replacement }));

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult.plan?.marketplacesToAdd, [
      { scope: "project", marketplace: "mp", source: replacement, configSource: "local" },
    ]);
  });

  test("WR-05: a scope with neither a state file nor a config returns no plan and creates nothing", async (t) => {
    // arrange
    const { cwd, project } = await createProjectScope(t, "pristine");

    // act
    const readResult = await readPassForScope(reader, "project", cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult, {
      plan: undefined,
      invalidOutcomes: [],
    });
    assert.deepStrictEqual(await retryTree(project.scopeRoot), []);
  });

  test("RECON-05: a readable scope returns its plan, verdict and snapshot and leaves state.json untouched", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "readable");
    await seedRecordedState(scope);
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ mp: scope.marketplaceRoot }, { "hello@mp": {} }),
    );
    const stateBytes = await readFile(scope.project.stateJsonPath, "utf8");
    const stateMtime = (await stat(scope.project.stateJsonPath)).mtimeMs;

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult, {
      plan: planOf({
        pluginsToInstall: [
          { scope: "project", plugin: "hello", marketplace: "mp", configSource: "base" },
        ],
      }),
      invalidOutcomes: [],
      state: recordedState(scope),
      verdict: { ok: true, unsatisfied: [] },
    });
    assert.equal(await readFile(scope.project.stateJsonPath, "utf8"), stateBytes);
    assert.equal((await stat(scope.project.stateJsonPath)).mtimeMs, stateMtime);
  });

  test("D-08 / D-21: a config that disables a dependency also plans the disable of its dependent", async (t) => {
    // arrange -- `app` declares `vault`, and the config now disables `vault`.
    const scope = await createProjectScope(t, "disabled-dependency");
    const manifestPath = path.join(scope.marketplaceRoot, ".claude-plugin", "marketplace.json");
    await writeUnder(
      manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          { name: "app", source: "./plugins/app", dependencies: ["vault"] },
          { name: "vault", source: "./plugins/vault" },
        ],
      }),
    );
    const record = (plugin: string) => ({
      version: "1.0.0",
      resolvedSource: path.join(scope.marketplaceRoot, "plugins", plugin),
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled: true,
      provenance: "explicit" as const,
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: false,
      userConfig: null,
      compatibilityBasis: "neutral" as const,
    });
    const seeded = recordedState(scope);
    const mp = seeded.marketplaces["mp"];
    assert.ok(mp !== undefined);
    const state: ExtensionState = {
      ...seeded,
      marketplaces: { mp: { ...mp, plugins: { app: record("app"), vault: record("vault") } } },
    };
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, state);
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ mp: scope.marketplaceRoot }, { "app@mp": {}, "vault@mp": { enabled: false } }),
    );

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(
      readResult.plan,
      planOf({
        pluginsToDisable: [{ scope: "project", plugin: "vault", marketplace: "mp" }],
        pluginsToDependencyDisable: [
          {
            scope: "project",
            plugin: "app",
            marketplace: "mp",
            dependency: "vault@mp",
            kind: "disabled",
          },
        ],
      }),
    );
    assert.deepStrictEqual(readResult.verdict, {
      ok: true,
      unsatisfied: [{ dependent: "app@mp", dependency: "vault@mp", kind: "disabled" }],
    });
  });

  test("APPLY1-01: a dependent held down for its dependency's version is enabled after the catalog moves that satisfy it", async (t) => {
    // arrange -- the catalog ships `app` 1.1.0 needing lib ^2.0.0 with `lib`
    // 2.0.0; `app` sits disabled by an earlier pass, both at 1.0.0.
    const scope = await createProjectScope(t, "deferred-enable");
    const manifestPath = path.join(scope.marketplaceRoot, ".claude-plugin", "marketplace.json");
    await writeUnder(
      manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          {
            name: "app",
            source: "./plugins/app",
            version: "1.1.0",
            dependencies: [{ name: "lib", version: "^2.0.0" }],
          },
          { name: "lib", source: "./plugins/lib", version: "2.0.0" },
        ],
      }),
    );
    for (const manifest of [
      { name: "app", version: "1.1.0", dependencies: [{ name: "lib", version: "^2.0.0" }] },
      { name: "lib", version: "2.0.0" },
    ]) {
      await writeUnder(
        path.join(scope.marketplaceRoot, "plugins", manifest.name, ".claude-plugin", "plugin.json"),
        JSON.stringify(manifest),
      );
    }

    const record = (plugin: string, enabled: boolean) => ({
      version: "1.0.0",
      resolvedSource: path.join(scope.marketplaceRoot, "plugins", plugin),
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled,
      provenance: "explicit" as const,
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: !enabled,
      userConfig: null,
      compatibilityBasis: "neutral" as const,
    });
    const seeded = recordedState(scope);
    const mp = seeded.marketplaces["mp"];
    assert.ok(mp !== undefined);
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, {
      ...seeded,
      marketplaces: {
        mp: { ...mp, plugins: { app: record("app", false), lib: record("lib", true) } },
        repair: { ...mp, name: "repair" },
      },
    });
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring(
        { mp: scope.marketplaceRoot, repair: "acme/replacement" },
        { "app@mp": {}, "lib@mp": {} },
      ),
    );

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(
      readResult.plan,
      planOf({
        marketplacesToAdd: [
          {
            scope: "project",
            marketplace: "repair",
            source: "acme/replacement",
            configSource: "base",
          },
        ],
        sourceMismatches: [
          {
            scope: "project",
            marketplace: "repair",
            cause: "source-mismatch",
            declaredSource: "acme/replacement",
            recordedSource: scope.marketplaceRoot,
          },
        ],
      }),
    );
    assert.deepStrictEqual(readResult.deferredEnables, [
      { scope: "project", plugin: "app", marketplace: "mp" },
    ]);
  });

  test("D-PL2-16: an enable that waits on a planned dependency install is carried apart from the plan", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "waiting-enable");
    await seedWaitingDependent(scope);

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult.plan?.pluginsToEnable, []);
    assert.deepStrictEqual(readResult.plan.pluginsToDependencyDisable, []);
    assert.deepStrictEqual(
      readResult.plan.pluginsToDependencyInstall.map((op) => op.plugin),
      ["vault"],
    );
    assert.deepStrictEqual(readResult.enablesAfterInstalls, [
      { scope: "project", plugin: "app", marketplace: "mp" },
    ]);
  });

  test("D-NBC-06: a recorded scope with no base config whose plan removes a marketplace stops on one not-found row, writes no config, and plans nothing", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "missing-base");
    await seedRecordedState(scope);

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult, {
      plan: undefined,
      invalidOutcomes: [
        {
          kind: "invalid-block",
          scope: "project",
          basename: "claude-plugins.json",
          reason: "not found",
          cause: new Error(
            "The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json.",
          ),
        },
      ],
    });
    assert.equal(existsSync(scope.project.baseConfigJsonPath), false);
  });

  test("D-NBC-06: a scope with no base config whose local config declares every record plans as before and writes no base config", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "local-only");
    await seedRecordedState(scope);
    await writeUnder(scope.project.localConfigJsonPath, declaring({ mp: scope.marketplaceRoot }));

    // act
    const readResult = await readPlainPlanForScope(reader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(
      { plan: readResult.plan, invalidOutcomes: readResult.invalidOutcomes },
      { plan: planOf({}), invalidOutcomes: [] },
    );
    assert.equal(existsSync(scope.project.baseConfigJsonPath), false);
  });

  test("CFG-03 / I5: an unreadable base config and an invalid local config each report a redacted row and no plan", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "invalid-config");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, declaring({}));
    await scope.setMode(scope.project.baseConfigJsonPath, 0o000);
    await writeUnder(
      scope.project.localConfigJsonPath,
      JSON.stringify({ schemaVersion: 1, plugins: 7 }),
    );

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult, {
      plan: undefined,
      invalidOutcomes: [
        {
          kind: "invalid-block",
          scope: "project",
          basename: "claude-plugins.json",
          reason: "invalid manifest",
          cause: new Error("read failed: EACCES: permission denied, open 'claude-plugins.json'"),
        },
        {
          kind: "invalid-block",
          scope: "project",
          basename: "claude-plugins.local.json",
          reason: "invalid manifest",
          cause: new Error("schema validation failed: /plugins: must be object"),
        },
      ],
    });
  });

  test("LAYER-06: each layer naming a marketplace only the other layer declares reports its gap and no plan", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "layer-gap");
    await seedRecordedState(scope);
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ mp: scope.marketplaceRoot }, { "lib@other": {} }),
    );
    await writeUnder(
      scope.project.localConfigJsonPath,
      declaring({ other: scope.marketplaceRoot }, { "hello@mp": {} }),
    );

    // act
    const readResult = await readPassForScope(reader, "project", scope.cwd, "adapter");

    // assert
    assert.deepStrictEqual(readResult, {
      plan: undefined,
      invalidOutcomes: [
        {
          kind: "layer-marketplace-gap",
          scope: "project",
          basename: "claude-plugins.json",
          cause: new Error(
            "The base config (claude-plugins.json) declares lib@other, but only the local config (claude-plugins.local.json) declares its marketplace. Run /claude:plugin marketplace add <source> --scope project with the source the local config declares, or remove the plugin from the base config.",
          ),
        },
        {
          kind: "layer-marketplace-gap",
          scope: "project",
          basename: "claude-plugins.local.json",
          cause: new Error(
            "The local config (claude-plugins.local.json) declares hello@mp, but only the base config (claude-plugins.json) declares its marketplace. Run /claude:plugin marketplace add <source> --local --scope project with the source the base config declares, or remove the plugin from the local config.",
          ),
        },
      ],
    });
  });
});

describe("readPlainPlanForScope", () => {
  test("a later Reset read accepts rebuilt records but rejects a new Local declaration", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "refresh-rebuild");
    await seedRecordedState(scope);
    const review = {
      base: { status: "absent" },
      local: { status: "absent" },
      refresh: true,
      onReviewNeeded: () => assert.fail(),
    } as const;

    // act
    const before = await readPlainPlanForScope(reader, "project", scope.cwd, review);
    await writeUnder(scope.project.localConfigJsonPath, "{}");
    const after = await readPlainPlanForScope(reader, "project", scope.cwd, review);

    // assert
    assert.equal(before.reviewNeeded, undefined);
    assert.deepStrictEqual(after, { plan: undefined, invalidOutcomes: [], reviewNeeded: true });
  });

  test("WR-05: a scope with neither a state file nor a config returns no plan and creates nothing", async (t) => {
    // arrange
    const { cwd, project } = await createProjectScope(t, "plain-pristine");

    // act
    const readResult = await readPlainPlanForScope(reader, "project", cwd);

    // assert
    assert.deepStrictEqual(readResult, { plan: undefined, invalidOutcomes: [] });
    assert.deepStrictEqual(await retryTree(project.scopeRoot), []);
  });

  test("CFG-03: an invalid config reports its row and no plan", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "plain-invalid");
    await seedRecordedState(scope);
    await writeUnder(
      scope.project.baseConfigJsonPath,
      JSON.stringify({ schemaVersion: 1, plugins: 7 }),
    );

    // act
    const readResult = await readPlainPlanForScope(reader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(readResult, {
      plan: undefined,
      invalidOutcomes: [
        {
          kind: "invalid-block",
          scope: "project",
          basename: "claude-plugins.json",
          reason: "invalid manifest",
          cause: new Error("schema validation failed: /plugins: must be object"),
        },
      ],
    });
  });

  test("D-PL6-19: a changed declared source is planned as a replacement add", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "plain-source-replacement");
    await seedRecordedState(scope);
    const replacement = path.join(scope.cwd, "replacement-mp");
    await writeUnder(scope.project.localConfigJsonPath, declaring({ mp: replacement }));

    // act
    const readResult = await readPlainPlanForScope(reader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(readResult.plan?.marketplacesToAdd, [
      {
        scope: "project",
        marketplace: "mp",
        source: replacement,
        configSource: "local",
      },
    ]);
    assert.deepStrictEqual(
      readResult.plan?.sourceMismatches.map((mismatch) => mismatch.cause),
      ["source-mismatch"],
    );
  });

  test("D-PL6-19: the official fallback declaration produces no repair or mismatch", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "plain-official-fallback");
    const mp = recordedState(scope).marketplaces.mp;
    assert.ok(mp !== undefined);
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        "claude-plugins-official": {
          ...mp,
          name: "claude-plugins-official",
        },
      },
    });
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ "claude-plugins-official": "anthropics/claude-plugins-official" }),
    );

    // act
    const readResult = await readPlainPlanForScope(reader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(readResult.plan?.marketplacesToAdd, []);
    assert.deepStrictEqual(readResult.plan?.sourceMismatches, []);
  });

  test("D-PL6-19: an unrecognized stored source remains report-only", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "plain-unknown-source");
    const state = recordedState(scope);
    const mp = state.marketplaces.mp;
    assert.ok(mp !== undefined);
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await writeUnder(scope.project.baseConfigJsonPath, declaring({ mp: scope.marketplaceRoot }));
    const unknownReader: ReconcileStateReader = {
      loadState: () =>
        Promise.resolve({
          ...state,
          marketplaces: { mp: { ...mp, source: "opaque" } },
        }),
    };

    // act
    const readResult = await readPlainPlanForScope(unknownReader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(readResult.plan?.marketplacesToAdd, []);
    assert.deepStrictEqual(
      readResult.plan?.sourceMismatches.map((mismatch) => mismatch.cause),
      ["unknown-stored"],
    );
  });

  test("D-PL2-01: a planned dependency install does not count as landed, so the dependent waiting on it is not enabled", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "plain-waiting");
    await seedWaitingDependent(scope);

    // act
    const readResult = await readPlainPlanForScope(reader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(readResult.plan?.pluginsToEnable, []);
    assert.deepStrictEqual(
      readResult.plan.pluginsToDependencyInstall.map((op) => op.plugin),
      ["vault"],
    );
    assert.equal(Object.hasOwn(readResult, "enablesAfterInstalls"), false);
    assert.deepStrictEqual(readResult.verdict, {
      ok: true,
      unsatisfied: [{ dependent: "app@mp", dependency: "vault@mp", kind: "missing" }],
    });
  });

  test("D-PL2-01: the plan is not settled against the catalog moves, so a dependent held for a version stays down", async (t) => {
    // arrange -- `app` 1.1.0 needs lib ^2.0.0 and ships with `lib` 2.0.0;
    // `app` sits disabled by an earlier pass, both at 1.0.0.
    const scope = await createProjectScope(t, "plain-unsettled");
    await writeUnder(
      path.join(scope.marketplaceRoot, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          {
            name: "app",
            source: "./plugins/app",
            version: "1.1.0",
            dependencies: [{ name: "lib", version: "^2.0.0" }],
          },
          { name: "lib", source: "./plugins/lib", version: "2.0.0" },
        ],
      }),
    );
    const record = (plugin: string, enabled: boolean) => ({
      version: "1.0.0",
      resolvedSource: path.join(scope.marketplaceRoot, "plugins", plugin),
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled,
      provenance: "explicit" as const,
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: !enabled,
      userConfig: null,
      compatibilityBasis: "neutral" as const,
    });
    const seeded = recordedState(scope);
    const mp = seeded.marketplaces["mp"];
    assert.ok(mp !== undefined);
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, {
      ...seeded,
      marketplaces: {
        mp: { ...mp, plugins: { app: record("app", false), lib: record("lib", true) } },
      },
    });
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ mp: scope.marketplaceRoot }, { "app@mp": {}, "lib@mp": {} }),
    );

    // act
    const readResult = await readPlainPlanForScope(reader, "project", scope.cwd);

    // assert
    assert.deepStrictEqual(readResult.plan, planOf({}));
    assert.equal(Object.hasOwn(readResult, "deferredEnables"), false);
  });
});

/** Fresh accumulators for one pass over both scopes. */
function accumulators(): ScopePassAccumulators {
  return { outcomes: [], mcpLoadStepNotices: [] };
}

/** An MCP load step that records the input it is handed and does nothing. */
function recordingStep(inputs: McpLoadStepInput[]): McpLoadStep {
  return (input) => {
    inputs.push(input);
    return Promise.resolve();
  };
}

const LOCK_HELD_ROW: PerEntryOutcome = {
  kind: "invalid-block",
  scope: "project",
  basename: "state.json",
  reason: "lock held",
  cause: new Error(
    "Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes.",
  ),
};

/** Hold the scope lock as another process would, for the rest of the case. */
async function holdScopeLock(t: TestContext, locations: ScopedLocations): Promise<void> {
  const release = await lockfile.lock(locations.extensionRoot, {
    lockfilePath: path.join(locations.extensionRoot, ".state-lock"),
    realpath: false,
  });
  t.after(() => release());
}

describe("openScopePass", () => {
  for (const change of ["removed Base", "removed Local", "state", "new Base", "new Local"]) {
    test(`rejects ${change} before a reviewed rebuild can plan or sync servers`, async (t) => {
      // arrange
      const scope = await createProjectScope(t, "review-rebuild");
      const inputs: McpLoadStepInput[] = [];
      if (change === "state") {
        await seedRecordedState(scope);
      } else if (change === "new Base" || change === "new Local") {
        await writeUnder(
          change === "new Base"
            ? scope.project.baseConfigJsonPath
            : scope.project.localConfigJsonPath,
          "{}",
        );
      }

      const pass = accumulators();
      const absent = { status: "absent" } as const;
      const rebuild = {
        base:
          change === "removed Base"
            ? { status: "valid" as const, filePath: scope.project.baseConfigJsonPath, config: {} }
            : absent,
        local:
          change === "removed Local"
            ? { status: "valid" as const, filePath: scope.project.localConfigJsonPath, config: {} }
            : absent,
        onReviewNeeded: () => assert.fail(),
      } as const;

      // act
      const result = await openScopePass({
        ...pass,
        reader,
        scope: "project",
        cwd: scope.cwd,
        mcpImplementation: "adapter",
        mcpLoadStep: recordingStep(inputs),
        rebuild,
      });

      // assert
      assert.deepStrictEqual(result, { plan: undefined, invalidOutcomes: [], reviewNeeded: true });
      assert.deepStrictEqual(inputs, []);
      assert.deepStrictEqual(pass.outcomes, []);
    });
  }

  test("returns a new marketplace removal for review before the MCP step", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-review");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, declaring({}));
    const pass = accumulators();
    const inputs: McpLoadStepInput[] = [];
    const reviewed = {
      targets: new Set<string>(),
      affected: [],
      layers: new Map(),
      removals: new Map(),
    };
    const request = {
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: recordingStep(inputs),
    } as const;

    // act
    const result = await openScopePass({ ...request, reviewed: new Map([["project", reviewed]]) });
    const missing = await openScopePass({ ...request, reviewed: new Map() });

    // assert
    assert.deepStrictEqual(inputs, []);
    assert.deepStrictEqual(result, { plan: undefined, invalidOutcomes: [], reviewNeeded: true });
    assert.deepStrictEqual(missing, result);
    assert.deepStrictEqual(pass.outcomes, []);
    assert.strictEqual(existsSync(path.join(scope.project.extensionRoot, ".state-lock")), false);
  });

  test("a reviewed scope with an invalid layer reports the failure before the MCP step", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "review-invalid");
    await seedRecordedState(scope);
    await writeUnder(scope.project.localConfigJsonPath, "{");
    const pass = accumulators();
    const inputs: McpLoadStepInput[] = [];

    // act
    const result = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      reviewed: new Map(),
      mcpLoadStep: recordingStep(inputs),
    });

    // assert
    assert.strictEqual(result, undefined);
    assert.deepStrictEqual(inputs, []);
    assert.deepStrictEqual(
      pass.outcomes.map((row) => row.kind),
      ["invalid-block"],
    );
  });

  test("D-PG10-25: a readable scope returns its read pass after the MCP load step ran", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-readable");
    await seedRecordedState(scope);
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ mp: scope.marketplaceRoot }, { "hello@mp": {} }),
    );
    const pass = accumulators();
    const inputs: McpLoadStepInput[] = [];
    const expectedPlan = planOf({
      pluginsToInstall: [
        { scope: "project", plugin: "hello", marketplace: "mp", configSource: "base" },
      ],
    });

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: recordingStep(inputs),
    });

    // assert
    assert.deepStrictEqual(readResult?.plan, expectedPlan);
    assert.deepStrictEqual(inputs, [
      { scope: "project", cwd: scope.cwd, notices: pass.mcpLoadStepNotices },
    ]);
    assert.deepStrictEqual(pass.outcomes, []);
  });

  test("CFG-03 / D-PG10-25: an invalid config stops the scope with its rows after the MCP load step ran", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-invalid");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, "{");
    const pass = accumulators();
    const inputs: McpLoadStepInput[] = [];

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: recordingStep(inputs),
    });

    // assert
    assert.equal(readResult, undefined);
    assert.deepStrictEqual(pass.outcomes, [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "claude-plugins.json",
        reason: "invalid manifest",
        cause: new Error("JSON parse failed at line 1, column 2"),
      },
    ]);
    assert.deepStrictEqual(
      inputs.map((input) => input.scope),
      ["project"],
    );
  });

  test("D-06: an invalid config's rows go to the caller's config outcomes, not the shared outcomes", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-invalid-apart");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, "{");
    const pass = accumulators();
    const configOutcomes: PerEntryOutcome[] = [];

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: recordingStep([]),
      configOutcomes,
    });

    // assert
    assert.equal(readResult, undefined);
    assert.deepStrictEqual(pass.outcomes, []);
    assert.deepStrictEqual(
      configOutcomes.map((outcome) => outcome.kind),
      ["invalid-block"],
    );
  });

  test("WR-01: an unparseable state file stops the scope with a state.json row and runs no MCP load step", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-unparseable");
    await writeUnder(scope.project.stateJsonPath, "{ not json");
    const pass = accumulators();
    const inputs: McpLoadStepInput[] = [];

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: recordingStep(inputs),
    });

    // assert
    assert.equal(readResult, undefined);
    assert.deepStrictEqual(pass.outcomes, [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "state.json",
        reason: "unparseable",
        cause: new Error(
          "state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 2 (line 1 column 3)",
        ),
      },
    ]);
    assert.deepStrictEqual(inputs, []);
  });

  test("WR-01: a scope lock another process holds stops the scope with a lock-held row", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-lock-held");
    await seedRecordedState(scope);
    await holdScopeLock(t, scope.project);
    const pass = accumulators();

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
    });

    // assert
    assert.equal(readResult, undefined);
    assert.deepStrictEqual(pass.outcomes, [LOCK_HELD_ROW]);
  });

  test("NFR-2 / D-PG10-25: a throwing MCP load step becomes a failed mcp-adapter.json row and the scope still opens", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-step-throws");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, declaring({ mp: scope.marketplaceRoot }));
    const pass = accumulators();
    const refused = Object.assign(
      new Error(`EACCES: permission denied, open '${scope.project.mcpAdapterJsonPath}'`),
      { code: "EACCES" },
    );

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: () => Promise.reject(refused),
    });

    // assert
    assert.deepStrictEqual(readResult?.plan, planOf({}));
    assert.deepStrictEqual(pass.outcomes, [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "mcp-adapter.json",
        reason: "permission denied",
        cause: new Error("EACCES: permission denied, open 'mcp-adapter.json'"),
      },
    ]);
    assert.deepStrictEqual(pass.mcpLoadStepNotices, []);
  });

  test("NFR-2 / D-PG10-25: a hold-back that finds the state lock held after the read pass names state.json in its failed row", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-step-lock-held");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, declaring({ mp: scope.marketplaceRoot }));
    await writeUnder(scope.project.mcpAdapterJsonPath, '{ "mcpServers": {} }\n');
    const pass = accumulators();

    // act
    const readResult = await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: async (input) => {
        await holdScopeLock(t, scope.project);
        await syncOptionServers(input);
      },
    });

    // assert
    assert.deepStrictEqual(readResult?.plan, planOf({}));
    assert.deepStrictEqual(pass.outcomes, [LOCK_HELD_ROW]);
  });

  test("NFR-2 / D-PG10-25: a hold-back that finds state.json no longer parses names state.json in its failed row", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-step-unparseable");
    await seedRecordedState(scope);
    await writeUnder(scope.project.baseConfigJsonPath, declaring({ mp: scope.marketplaceRoot }));
    await writeUnder(scope.project.mcpAdapterJsonPath, '{ "mcpServers": {} }\n');
    const pass = accumulators();

    // act
    await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: async (input) => {
        await writeFile(scope.project.stateJsonPath, "{");
        await syncOptionServers(input);
      },
    });

    // assert
    const [row, ...rest] = pass.outcomes;
    assert.deepStrictEqual(rest, []);
    assert.equal(row?.kind, "invalid-block");
    assert.deepStrictEqual(
      { scope: row.scope, basename: row.basename, reason: row.reason },
      { scope: "project", basename: "state.json", reason: "unparseable" },
    );
  });

  test("RMV-03: with no injected step the production step leaves an earlier release's mcp.json and mcp-adapter.json as they are", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "open-production-step");
    const state = recordedState(scope);
    const recorded = state.marketplaces["mp"];
    assert.ok(recorded !== undefined);
    const pluginRoot = path.join(scope.marketplaceRoot, "plugins", "hello");
    await writeUnder(
      recorded.manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [{ name: "hello", source: "./plugins/hello" }],
      }),
    );
    await writeUnder(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "hello", version: "1.0.0" }),
    );
    await writeUnder(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { srv: { command: "node", args: ["server.js"] } } }),
    );
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(
      scope.project.extensionRoot,
      withEnabledPlugin(state, recorded, scope.marketplaceRoot, "hello"),
    );
    await writeUnder(
      scope.project.baseConfigJsonPath,
      declaring({ mp: scope.marketplaceRoot }, { "hello@mp": {} }),
    );
    const legacyText = `${JSON.stringify(
      {
        mcpServers: {
          srv: {
            command: "node",
            args: ["server.js"],
            _piClaudeMarketplace: { plugin: "hello", marketplace: "mp" },
          },
        },
      },
      null,
      2,
    )}\n`;
    const adapterText = '{\n  "mcpServers": {}\n}\n';
    await writeUnder(scope.project.mcpJsonPath, legacyText);
    await writeUnder(scope.project.mcpAdapterJsonPath, adapterText);
    const pass = accumulators();

    // act
    await openScopePass({
      ...pass,
      reader,
      scope: "project",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
    });

    // assert
    assert.deepStrictEqual(pass, accumulators());
    assert.equal(await readFile(scope.project.mcpJsonPath, "utf8"), legacyText);
    assert.equal(await readFile(scope.project.mcpAdapterJsonPath, "utf8"), adapterText);
  });
});

describe("runScopeIsolated", () => {
  test("leaves the accumulated outcomes untouched when the operation completes", async () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [
      { kind: "mp-added", scope: "project", marketplace: "sibling" },
    ];

    // act
    await runScopeIsolated("project", outcomes, () => Promise.resolve());

    // assert
    assert.deepStrictEqual(outcomes, [
      { kind: "mp-added", scope: "project", marketplace: "sibling" },
    ]);
  });

  test("WR-02: appends a state.json row carrying the redacted cause when the operation throws", async () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [];

    // act
    await runScopeIsolated("user", outcomes, () =>
      Promise.reject(new Error("cannot write /home/someone/.pi/pi-claude-marketplace/state.json")),
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "invalid-block",
        scope: "user",
        basename: "state.json",
        reason: "unreadable",
        cause: new Error("cannot write state.json"),
      },
    ]);
  });
});

/** `state` whose `recorded` marketplace holds only the enabled plugin `plugin`. */
function withEnabledPlugin(
  state: ExtensionState,
  recorded: ExtensionState["marketplaces"][string],
  marketplaceRoot: string,
  plugin: string,
): ExtensionState {
  return {
    ...state,
    marketplaces: {
      [recorded.name]: {
        ...recorded,
        plugins: {
          [plugin]: {
            version: "1.0.0",
            resolvedSource: path.join(marketplaceRoot, "plugins", plugin),
            compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
              workflows: [],
            },
            enabled: true,
            provenance: "explicit",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            hookEntries: [],
            mcpServerConfigs: [],
            mcpBundle: false,
            dependencyDisabled: false,
            userConfig: null,
            compatibilityBasis: "neutral",
          },
        },
      },
    },
  };
}

describe("closeScopePass", () => {
  test("WR-05: a pristine scope reports nothing, skips the rebuild and creates nothing", async (t) => {
    // arrange
    const { cwd, project } = await createProjectScope(t, "close-pristine");
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    const outcomes: PerEntryOutcome[] = [];

    // act
    await closeScopePass(
      "project",
      { plan: undefined, invalidOutcomes: [] },
      cwd,
      hooksRouting,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, []);
    assert.deepStrictEqual(await retryTree(project.scopeRoot), []);
    verify(hooksRouting);
  });

  test("REC-05 / DLS-01 / DISP-02: reports the unreadable declarer, then the delisted plugin, then rebuilds under the lock", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "close-rows");
    const state = recordedState(scope);
    const recorded = state.marketplaces["mp"];
    assert.ok(recorded !== undefined);
    const delisted = withEnabledPlugin(state, recorded, scope.marketplaceRoot, "gone");
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, delisted);
    await writeUnder(
      recorded.manifestPath,
      JSON.stringify({ name: "mp", owner: { name: "fixtures" }, plugins: [] }),
    );
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    const lockHeldAtRebuild: boolean[] = [];
    when(() => hooksRouting.rebuildRoutingTables)
      .thenReturn(() => {
        lockHeldAtRebuild.push(existsSync(path.join(scope.project.extensionRoot, ".state-lock")));
      })
      .times(1);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await closeScopePass(
      "project",
      {
        plan: planOf({}),
        invalidOutcomes: [],
        state: delisted,
        verdict: {
          ok: false,
          declarer: "app@kit",
          reason: "unreadable manifest",
          cause: new Error("cannot read the dependencies of app@kit"),
        },
      },
      scope.cwd,
      hooksRouting,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "kit",
        plugin: "app",
        reason: "unreadable manifest",
        cause: new Error("cannot read the dependencies of app@kit"),
      },
      {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "mp",
        plugin: "gone",
        reason: "not in manifest",
        cause: new Error('Plugin "gone" not found in marketplace "mp"'),
      },
    ]);
    assert.deepStrictEqual(lockHeldAtRebuild, [true]);
    verify(hooksRouting);
  });

  test("a removal in the preview suppresses the delisted warning", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "close-removal");
    const state = recordedState(scope);
    const recorded = state.marketplaces["mp"];
    assert.ok(recorded);
    const installed = withEnabledPlugin(state, recorded, scope.marketplaceRoot, "gone");
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, installed);
    await writeUnder(
      recorded.manifestPath,
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [],
        renames: { gone: null },
      }),
    );
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    when(() => hooksRouting.rebuildRoutingTables)
      .thenReturn(() => undefined)
      .times(1);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await closeScopePass(
      "project",
      {
        plan: planOf({}),
        invalidOutcomes: [],
        state: installed,
        catalogChanges: [
          {
            marketplace: "mp",
            from: "gone",
            installed: true,
            reasons: ["removed from marketplace"],
          },
        ],
      },
      scope.cwd,
      hooksRouting,
      outcomes,
    );

    // assert
    assert.deepEqual(outcomes, []);
    verify(hooksRouting);
  });

  test("D-PL5-28: reports a plugin of a refused marketplace before the delisted check, which then skips it", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "close-refused");
    const state = recordedState(scope);
    const recorded = state.marketplaces["mp"];
    assert.ok(recorded !== undefined);
    const refused = withEnabledPlugin(state, recorded, scope.marketplaceRoot, "gone");
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, refused);
    await writeUnder(
      recorded.manifestPath,
      JSON.stringify({ name: "claude-plugins-v2", owner: { name: "fixtures" }, plugins: [] }),
    );
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    when(() => hooksRouting.rebuildRoutingTables)
      .thenReturn(() => undefined)
      .times(1);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await closeScopePass(
      "project",
      { plan: planOf({}), invalidOutcomes: [], state: refused },
      scope.cwd,
      hooksRouting,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "mp",
        plugin: "gone",
        reason: "invalid manifest",
        cause: new Error(
          'Claude Code refuses the marketplace name "mp": it looks like one of Anthropic\'s own',
        ),
      },
    ]);
    verify(hooksRouting);
  });

  test("D-PO1-08: the user's saved values decide the row of a project plugin, and the file stays", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "close-options");
    const state = recordedState(scope);
    const recorded = state.marketplaces["mp"];
    assert.ok(recorded !== undefined);
    const installed = withEnabledPlugin(state, recorded, scope.marketplaceRoot, "demo");
    const record = installed.marketplaces["mp"]?.plugins["demo"];
    assert.ok(record !== undefined);
    record.userConfig = {
      count: { type: "number", title: "Count", description: "The count.", default: 2 },
    };
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, installed);
    await writeUnder(
      recorded.manifestPath,
      JSON.stringify({ name: "mp", plugins: [{ name: "demo", source: "./plugins/demo" }] }),
    );
    const userConfig = locationsFor("user", scope.cwd).baseConfigJsonPath;
    const key = savedKey("demo@mp", scope.marketplaceRoot);
    const userBytes = JSON.stringify({
      pluginConfigs: { [key]: { options: { count: "abc" } } },
    });
    await writeUnder(userConfig, userBytes);
    await writeUnder(
      scope.project.baseConfigJsonPath,
      JSON.stringify({ pluginConfigs: { [key]: { options: { count: 3 } } } }),
    );
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    when(() => hooksRouting.rebuildRoutingTables)
      .thenReturn(() => undefined)
      .times(1);
    const outcomes: PerEntryOutcome[] = [];

    // act
    await closeScopePass(
      "project",
      { plan: planOf({}), invalidOutcomes: [], state: installed },
      scope.cwd,
      hooksRouting,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        reason: "invalid options",
        cause: new CauseListError([
          "count: It takes a number.",
          "Run /claude:plugin configure demo@mp KEY=VALUE to save a new value, and then run /reload.",
        ]),
      },
    ]);
    assert.strictEqual(await readFile(userConfig, "utf8"), userBytes);
    verify(hooksRouting);
  });

  test("D-PO1-08: a broken config of the user has its own row, and a project plugin with options has one too", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "close-broken-user");
    const state = recordedState(scope);
    const recorded = state.marketplaces["mp"];
    assert.ok(recorded !== undefined);
    const installed = withEnabledPlugin(state, recorded, scope.marketplaceRoot, "demo");
    const record = installed.marketplaces["mp"]?.plugins["demo"];
    assert.ok(record !== undefined);
    record.userConfig = {
      count: { type: "number", title: "Count", description: "The count.", default: 2 },
    };
    await mkdir(scope.project.extensionRoot, { recursive: true });
    await saveState(scope.project.extensionRoot, installed);
    await writeUnder(
      recorded.manifestPath,
      JSON.stringify({ name: "mp", plugins: [{ name: "demo", source: "./plugins/demo" }] }),
    );
    await writeUnder(locationsFor("user", scope.cwd).baseConfigJsonPath, "{");
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    when(() => hooksRouting.rebuildRoutingTables)
      .thenReturn(() => undefined)
      .times(1);
    const pass = accumulators();

    // act
    await closeScopePass(
      "project",
      { plan: planOf({}), invalidOutcomes: [], state: installed },
      scope.cwd,
      hooksRouting,
      pass.outcomes,
    );
    const userRead = await openScopePass({
      ...pass,
      reader,
      scope: "user",
      cwd: scope.cwd,
      mcpImplementation: "adapter",
      mcpLoadStep: recordingStep([]),
    });

    // assert
    assert.strictEqual(userRead, undefined);
    assert.deepStrictEqual(pass.outcomes, [
      {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        reason: "unreadable",
        cause: new CauseListError([
          "The saved values of count cannot be read, because claude-plugins.json cannot be read.",
          "Correct the user's claude-plugins.json, and then run /reload.",
        ]),
      },
      {
        kind: "invalid-block",
        scope: "user",
        basename: "claude-plugins.json",
        reason: "invalid manifest",
        cause: new Error("JSON parse failed at line 1, column 2"),
      },
    ]);
    verify(hooksRouting);
  });

  test("WR-01: a held scope lock turns the rebuild into a state.json row", async (t) => {
    // arrange
    const scope = await createProjectScope(t, "close-lock-held");
    await seedRecordedState(scope);
    await holdScopeLock(t, scope.project);
    const hooksRouting = mock<InstallHooksRouting>({ exactParams: true, name: "hooks routing" });
    const outcomes: PerEntryOutcome[] = [];

    // act
    await closeScopePass(
      "project",
      { plan: planOf({}), invalidOutcomes: [] },
      scope.cwd,
      hooksRouting,
      outcomes,
    );

    // assert
    assert.deepStrictEqual(outcomes, [LOCK_HELD_ROW]);
    verify(hooksRouting);
  });
});

describe("notifyScopeOutcomes", () => {
  test("RECON-05: no outcome sends nothing", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);

    // act
    const cascaded = notifyScopeOutcomes(ctx, runWithNothingLoaded(), []);

    // assert
    assert.equal(cascaded, false);
    assert.deepStrictEqual(notifications, []);
    verifyBoundary();
  });

  test("IL-2: the outcomes go out as one cascade", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    const cascaded = notifyScopeOutcomes(ctx, runWithNothingLoaded(), [
      { kind: "mp-added", scope: "project", marketplace: "mp" },
    ]);

    // assert
    assert.equal(cascaded, true);
    assert.deepStrictEqual(notifications, [
      { message: "● mp [project] (added)\n\nReconcile: 1 success" },
    ]);
    verifyBoundary();
  });

  test("D-NBC-04: a caller's context labels the cascade", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    const cascaded = notifyScopeOutcomes(
      ctx,
      runWithNothingLoaded(),
      [{ kind: "mp-added", scope: "project", marketplace: "mp" }],
      RESET_LABELLED_CONTEXT,
    );

    // assert
    assert.equal(cascaded, true);
    assert.deepStrictEqual(notifications, [
      { message: "● mp [project] (added)\n\nReset: 1 success" },
    ]);
    verifyBoundary();
  });
});

describe("notifyScopePasses", () => {
  test("RECON-05: a pass with no outcome and no MCP load step notice stays silent", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);

    // act
    const cascaded = notifyScopePasses(ctx, runWithNothingLoaded(), accumulators());

    // assert
    assert.equal(cascaded, false);
    assert.deepStrictEqual(notifications, []);
    verifyBoundary();
  });

  test("IL-2 / D-PG10-25: an MCP load step notice with no outcome goes out alone", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const pass = accumulators();
    pass.mcpLoadStepNotices.push({
      kind: "comments-dropped",
      scope: "project",
      file: "mcp-adapter.json",
    });

    // act
    const cascaded = notifyScopePasses(ctx, runWithNothingLoaded(), pass);

    // assert
    assert.equal(cascaded, false);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "MCP config comments removed.\n" +
          "\n" +
          "The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
        severity: "warning",
      },
    ]);
    verifyBoundary();
  });

  test("IL-2: the outcomes of both scopes go out as one cascade, project first", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const pass = accumulators();
    pass.outcomes.push(
      { kind: "mp-added", scope: "user", marketplace: "mp" },
      { kind: "mp-added", scope: "project", marketplace: "mp" },
    );

    // act
    const cascaded = notifyScopePasses(ctx, runWithNothingLoaded(), pass);

    // assert
    assert.equal(cascaded, true);
    assert.deepStrictEqual(notifications, [
      {
        message: "● mp [project] (added)\n\n● mp [user] (added)\n\nReconcile: 2 successes",
      },
    ]);
    verifyBoundary();
  });

  test("D-NBC-04: a caller's context labels the cascade", () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const pass = accumulators();
    pass.outcomes.push({ kind: "mp-added", scope: "user", marketplace: "mp" });

    // act
    const cascaded = notifyScopePasses(ctx, runWithNothingLoaded(), pass, RESET_LABELLED_CONTEXT);

    // assert
    assert.equal(cascaded, true);
    assert.deepStrictEqual(notifications, [{ message: "● mp [user] (added)\n\nReset: 1 success" }]);
    verifyBoundary();
  });
});

test("the read pass previews the key removal and leaves both layers untouched", async (t) => {
  // arrange
  const scope = await createProjectScope(t, "catalog");
  await seedRecordedState(scope);
  const bytes = declaring({ mp: scope.marketplaceRoot }, { "gone@mp": {} });
  await writeUnder(scope.project.baseConfigJsonPath, bytes);
  await writeUnder(scope.project.localConfigJsonPath, bytes);
  const changes = [
    {
      marketplace: "mp",
      from: "gone",
      installed: false,
      key: "gone@mp",
      reasons: ["removed from marketplace"],
    },
  ] as const;

  // act
  const plain = await readPassForScope(reader, "project", scope.cwd, "adapter");
  const preview = await readPassForScope(reader, "project", scope.cwd, "adapter", () =>
    Promise.resolve(changes),
  );

  // assert
  assert.equal(plain.plan?.pluginsToInstall.length, 1);
  assert.deepEqual(preview.plan, planOf({ keysToChange: changes }));
  assert.deepEqual(preview.catalogChanges, changes);
  assert.equal(await readFile(scope.project.baseConfigJsonPath, "utf8"), bytes);
  assert.equal(await readFile(scope.project.localConfigJsonPath, "utf8"), bytes);
});

test("an absent base config blocks a removal before the catalog can change the plan", async (t) => {
  // arrange
  const scope = await createProjectScope(t, "catalog-guard");
  await seedRecordedState(scope);
  const changesOf = t.mock.fn(() => Promise.resolve([]));

  // act
  const read = await readPassForScope(reader, "project", scope.cwd, "adapter", changesOf);

  // assert
  assert.equal(changesOf.mock.callCount(), 0);
  assert.equal(read.plan, undefined);
  assert.equal(read.invalidOutcomes[0]?.kind, "invalid-block");
});

test("a disabled declaration plans the replacement and the uninstall together", async (t) => {
  // arrange
  const scope = await createProjectScope(t, "disabled-rename");
  await seedWaitingDependent(scope);
  await writeUnder(
    path.join(scope.marketplaceRoot, "plugins", "app", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "app" }),
  );
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring({ mp: scope.marketplaceRoot }, { "app@mp": { enabled: false } }),
  );
  await writeUnder(
    path.join(scope.marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [{ name: "next", source: "./next" }],
      renames: { app: "next" },
    }),
  );

  // act
  const readPass = await readPassForScope(
    reader,
    "project",
    scope.cwd,
    "adapter",
    planCatalogChanges,
  );

  // assert
  assert.deepEqual(readPass.plan?.pluginsToInstall, [
    {
      scope: "project",
      plugin: "next",
      marketplace: "mp",
      replaces: "app",
      configSource: "base",
      disabledKey: "next@mp",
    },
  ]);
  assert.deepEqual(
    readPass.plan?.pluginsToUninstall.map((op) => op.plugin),
    ["app"],
  );
});
