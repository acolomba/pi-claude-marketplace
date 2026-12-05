import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { mock } from "strong-mock";

import { RESET_APPLIED_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts";
import { createResetScopes } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/reset.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { marketplaceRecord, pluginRecord } from "../scope-state-seeds.ts";

import type { PluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { BuiltinRegistrationStepInput } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts";
import type { ScopePassAccumulators } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  ExtensionContext,
  PiMcpRegistry,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

type ResetComposition = Parameters<typeof createResetScopes>[0];
type ResetOptions = Parameters<ReturnType<typeof createResetScopes>>[0];
type SweepOptions = Parameters<ResetComposition["sweepScope"]>[1];
type RebuildOptions = Parameters<ResetComposition["rebuildScope"]>[0];
type ReportExtras = Parameters<ResetComposition["reportPasses"]>[2];

interface ResetPorts {
  readonly sweep?: (scope: Scope) => ExtensionState | undefined;
}

/** What the recorders saw, beside the one ordered log of every port call. */
interface ResetHarness {
  readonly log: string[];
  readonly composition: ResetComposition;
  readonly opts: ResetOptions;
  readonly pi: PiMcpRegistry;
  readonly transportContext: PluginTransportContext;
  readonly sweeps: SweepOptions[];
  readonly resyncs: BuiltinRegistrationStepInput[];
  readonly rebuilds: {
    readonly opts: RebuildOptions;
    readonly accumulators: ScopePassAccumulators;
  }[];
  readonly reports: {
    readonly opts: Pick<RebuildOptions, "ctx" | "run">;
    readonly accumulators: ScopePassAccumulators;
    readonly extras: ReportExtras;
  }[];
  readonly transportContexts: { count: number };
}

function emptyState(): ExtensionState {
  return { schemaVersion: 3, marketplaces: {} };
}

function stateWithPlugin(scope: Scope, marketplace: string, plugin: string): ExtensionState {
  return {
    schemaVersion: 3,
    marketplaces: {
      [marketplace]: marketplaceRecord(marketplace, scope, "/catalog", {
        [plugin]: pluginRecord("/catalog/plugin", true),
      }),
    },
  };
}

function createResetHarness(
  cwd: string,
  ports: ResetPorts,
  overrides: { readonly scope?: Scope; readonly keepData?: boolean } = {},
): ResetHarness {
  const log: string[] = [];
  const pi = mock<PiMcpRegistry>({ exactParams: true, name: "pi" });
  const transportContext = mock<PluginTransportContext>({
    exactParams: true,
    name: "transport context",
  });
  const sweeps: SweepOptions[] = [];
  const resyncs: BuiltinRegistrationStepInput[] = [];
  const rebuilds: ResetHarness["rebuilds"] = [];
  const reports: ResetHarness["reports"] = [];
  const transportContexts = { count: 0 };
  const composition = {
    loadState: () => Promise.reject(new Error("loadState is not part of this case")),
    pi,
    resyncBuiltin: (input) => {
      log.push("resync");
      resyncs.push(input);
      return Promise.resolve();
    },
    sweepScope: (locations, options) => {
      log.push(`sweep ${locations.scope} ${locations.extensionRoot} keepData=${options.keepData}`);
      sweeps.push(options);
      return Promise.resolve((ports.sweep ?? emptyState)(locations.scope));
    },
    rebuildScope: (opts, scope, accumulators) => {
      log.push(`rebuild ${scope}`);
      rebuilds.push({ opts, accumulators });
      return Promise.resolve();
    },
    reportPasses: (opts, accumulators, extras) => {
      log.push("report");
      reports.push({ opts, accumulators, extras });
      return true;
    },
    newTransportContext: () => {
      transportContexts.count += 1;
      return transportContext;
    },
  } satisfies ResetComposition;
  const opts: ResetOptions = {
    ctx: mock<ExtensionContext>({ exactParams: true, name: "extension context" }),
    run: runWithNothingLoaded(),
    cwd,
    hooksRouting: {
      readAndCachePluginHooks: () => Promise.reject(new Error("reset reads no hooks")),
      removePluginConfigFromCache: (scope, marketplace, plugin) => {
        log.push(`route drop ${scope} ${marketplace} ${plugin}`);
      },
      rebuildRoutingTables: () => {
        log.push("routes rebuild");
      },
    },
    completionCache: {
      getPluginIndex: () => Promise.reject(new Error("reset reads no plugin index")),
      invalidateMarketplaceCache: () => {
        throw new Error("reset drops the disk cache too");
      },
      dropMarketplaceCache: (pluginCachePath, scope, marketplace) => {
        log.push(`cache drop ${pluginCachePath} ${scope} ${marketplace}`);
        return Promise.resolve();
      },
      invalidateMarketplaceNames: (namesCachePath, scope) => {
        log.push(`names drop ${namesCachePath} ${scope}`);
        return Promise.resolve();
      },
    },
    ...overrides,
    keepData: overrides.keepData ?? false,
  };
  return {
    log,
    composition,
    opts,
    pi,
    transportContext,
    sweeps,
    resyncs,
    rebuilds,
    reports,
    transportContexts,
  };
}

function projectRoot(cwd: string): string {
  return path.join(cwd, ".pi", "pi-claude-marketplace");
}

async function hermeticCwd(t: TestContext): Promise<string> {
  return (await createHermeticEnvironment(t, "reset-")).cwd;
}

function namesDrop(root: string, scope: Scope): string {
  return `names drop ${path.join(root, "cache", "marketplace-names.json")} ${scope}`;
}

test("one scope runs the sweep, the resync, the rebuild, a final resync, then one report", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(cwd, {}, { scope: "project" });
  const resetScopes = createResetScopes(harness.composition);
  const root = projectRoot(cwd);
  const expectedResync = { pi: harness.pi, ctx: harness.opts.ctx, snapshot: harness.opts.run };

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${root} keepData=false`,
    "routes rebuild",
    `names drop ${path.join(root, "cache", "marketplace-names.json")} project`,
    "resync",
    "rebuild project",
    "resync",
    "report",
  ]);
  const accumulators = harness.reports[0]!.accumulators;
  assert.deepStrictEqual(accumulators, { outcomes: [], migration: { rows: [], notices: [] } });
  assert.strictEqual(harness.sweeps[0]!.outcomes, accumulators.outcomes);
  assert.strictEqual(
    harness.sweeps[0]!.mcpConfigNotices,
    harness.reports[0]!.extras.mcpConfigNotices,
  );
  assert.deepStrictEqual(harness.resyncs, [expectedResync, expectedResync]);
  assert.deepStrictEqual(harness.rebuilds, [
    {
      opts: {
        ctx: harness.opts.ctx,
        run: harness.opts.run,
        cwd,
        hooksRouting: harness.opts.hooksRouting,
        completionCache: harness.opts.completionCache,
        transportContext: harness.transportContext,
      },
      accumulators,
    },
  ]);
  assert.deepStrictEqual(harness.reports[0]!.opts, {
    ctx: harness.opts.ctx,
    run: harness.opts.run,
  });
  assert.strictEqual(harness.reports[0]!.extras.context, RESET_APPLIED_CONTEXT);
  assert.deepStrictEqual(harness.reports[0]!.extras.mcpConfigNotices, []);
  assert.strictEqual(harness.transportContexts.count, 1);
});

test("a swept plugin and marketplace leave the routing and completion caches before the first resync", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(
    cwd,
    { sweep: (scope) => stateWithPlugin(scope, "mp", "p") },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);
  const cacheDir = path.join(projectRoot(cwd), "cache");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${projectRoot(cwd)} keepData=false`,
    "route drop project mp p",
    "routes rebuild",
    `cache drop ${path.join(cacheDir, "plugins", "mp.json")} project mp`,
    `names drop ${path.join(cacheDir, "marketplace-names.json")} project`,
    "resync",
    "rebuild project",
    "resync",
    "report",
  ]);
});

for (const keepData of [true, false]) {
  test(`keepData ${keepData} reaches the sweep unchanged`, async (t) => {
    // arrange
    const cwd = await hermeticCwd(t);
    const harness = createResetHarness(cwd, {}, { scope: "project", keepData });
    const resetScopes = createResetScopes(harness.composition);

    // act
    await resetScopes(harness.opts);

    // assert
    assert.deepStrictEqual(
      harness.sweeps.map((sweep) => sweep.keepData),
      [keepData],
    );
  });
}

test("with no scope the project scope sweeps and rebuilds before the user scope (RST-01)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, {});
  const resetScopes = createResetScopes(harness.composition);
  const project = projectRoot(environment.cwd);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${project} keepData=false`,
    "routes rebuild",
    namesDrop(project, "project"),
    "resync",
    "rebuild project",
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    namesDrop(user, "user"),
    "resync",
    "rebuild user",
    "resync",
    "report",
  ]);
});

test("a refused project sweep skips its resync and rebuild, and the user scope still runs (D-NBC-05)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, {
    sweep: (scope) => (scope === "project" ? undefined : emptyState()),
  });
  const resetScopes = createResetScopes(harness.composition);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${projectRoot(environment.cwd)} keepData=false`,
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    namesDrop(user, "user"),
    "resync",
    "rebuild user",
    "resync",
    "report",
  ]);
});
