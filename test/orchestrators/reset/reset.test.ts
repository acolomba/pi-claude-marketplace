import assert from "node:assert/strict";
import { link, mkdir, readFile, unlink, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { mock } from "strong-mock";

import { createRebuildScopePass } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts";
import { RESET_APPLIED_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts";
import {
  createResetScopes,
  type ResetOutcome,
  type ResetReview,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reset/reset.ts";
import {
  readOtherScopeClaims,
  sweepScope,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  StateGenerationError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { pathExists } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { marketplaceRecord, pluginRecord, seedState, stateFor } from "../scope-state-seeds.ts";

import type { PluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { BuiltinRegistrationStepInput } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts";
import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type { ScopePassAccumulators } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts";
import type { EarlierStateView } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts";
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
type SweepResult = Awaited<ReturnType<ResetComposition["sweepScope"]>>;

interface ResetPorts {
  readonly sweep?: (scope: Scope) => SweepResult;
  readonly load?: (scope: Scope) => Promise<ExtensionState>;
  readonly rebuild?: (scope: Scope, accumulators: ScopePassAccumulators) => Promise<void>;
  readonly resync?: () => Promise<void>;
  /** The marketplace whose cache drop fails. */
  readonly failingDrop?: string;
  /** Whether `reportPasses` sent a cascade; true when absent. */
  readonly sent?: boolean;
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
  return { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };
}

function swept(view: EarlierStateView, kept: readonly string[] = []): SweepResult {
  return { kind: "swept", view, keptWorkflows: new Set(kept) };
}

type ViewPlugin = EarlierStateView["marketplaces"][number]["plugins"][number];

function emptyView(): EarlierStateView {
  return { marketplaces: [], workflowNames: [] };
}

/** An enabled, explicit plugin record at 1.0.0, as `pluginRecord` seeds it. */
function viewPlugin(name: string, overrides: Partial<ViewPlugin> = {}): ViewPlugin {
  return {
    name,
    enabled: true,
    provenance: "explicit",
    dependencyDisabled: false,
    workflows: [],
    version: "1.0.0",
    ...overrides,
  };
}

/** One marketplace per entry, each with the given plugins. */
function viewOf(
  pluginsByMarketplace: Readonly<Record<string, readonly ViewPlugin[]>>,
): EarlierStateView {
  return {
    marketplaces: Object.entries(pluginsByMarketplace).map(([name, plugins]) => ({
      name,
      sourceText: `/catalog-${name}`,
      plugins,
    })),
    workflowNames: [],
  };
}

function stateWithPlugin(scope: Scope, marketplace: string, plugin: string): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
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
  overrides: {
    readonly scope?: Scope;
    readonly keepData?: boolean;
    readonly ctx?: ExtensionContext;
  } = {},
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
    loadState: (extensionRoot) => {
      log.push(`load ${extensionRoot}`);
      const scope = extensionRoot.startsWith(cwd) ? "project" : "user";
      return ports.load === undefined ? Promise.resolve(emptyState()) : ports.load(scope);
    },
    pi,
    resyncBuiltin: (input) => {
      log.push("resync");
      resyncs.push(input);
      return ports.resync === undefined ? Promise.resolve() : ports.resync();
    },
    sweepScope: (locations, options) => {
      log.push(`sweep ${locations.scope} ${locations.extensionRoot} keepData=${options.keepData}`);
      sweeps.push(options);
      return Promise.resolve(
        ports.sweep === undefined ? swept(emptyView()) : ports.sweep(locations.scope),
      );
    },
    rebuildScope: (opts, scope, accumulators) => {
      log.push(`rebuild ${scope}`);
      rebuilds.push({ opts, accumulators });
      return ports.rebuild === undefined ? Promise.resolve() : ports.rebuild(scope, accumulators);
    },
    reportPasses: (opts, accumulators, extras) => {
      log.push("report");
      reports.push({ opts, accumulators, extras });
      return ports.sent ?? true;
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
      ...createCompletionCache(),
      dropMarketplaceCache: (pluginCachePath) => {
        log.push(`cache drop ${pluginCachePath}`);
        return path.basename(pluginCachePath, ".json") === ports.failingDrop
          ? Promise.reject(new Error("cache drop denied"))
          : Promise.resolve();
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

test("review selects the incompatible scope without a sweep or a connection", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(cwd, generationPorts({ project: "2" }));
  const reset = createResetScopes(harness.composition);
  const reviews: ResetReview[] = [];

  // act
  await reset({
    ...harness.opts,
    request: {
      kind: "review",
      onReview: (review) => {
        reviews.push(review);
      },
    },
  });

  // assert
  assert.deepStrictEqual(harness.sweeps, []);
  assert.deepStrictEqual(harness.resyncs, []);
  assert.deepStrictEqual(harness.reports, []);
  assert.deepStrictEqual(harness.transportContexts, { count: 0 });
  assert.deepStrictEqual(
    reviews.map(({ targets }) => targets.map(({ scope, generation }) => ({ scope, generation }))),
    [[{ scope: "project", generation: "2" }]],
  );
});

async function hermeticCwd(t: TestContext): Promise<string> {
  return (await createHermeticEnvironment(t, "reset-")).cwd;
}

async function reviewOf(
  reset: ReturnType<typeof createResetScopes>,
  opts: ResetOptions,
): Promise<ResetReview> {
  const reviews: ResetReview[] = [];
  await reset({
    ...opts,
    request: {
      kind: "review",
      onReview: (review) => {
        reviews.push(review);
      },
    },
  });
  const [review] = reviews;
  assert.ok(review);
  return review;
}

function confirm(review: ResetReview, results: ResetOutcome[]) {
  return {
    kind: "confirm",
    review,
    onOutcome: (result: ResetOutcome) => {
      results.push(result);
    },
  } as const;
}

for (const change of ["selection", "keepData", "generation", "declaration", "scope"]) {
  test(`a changed ${change} before confirmation starts no sweep or rebuild`, async (t) => {
    // arrange
    const cwd = await hermeticCwd(t);
    const locations = locationsFor("project", cwd);
    await mkdir(locations.extensionRoot, { recursive: true });
    const old = JSON.stringify({ schemaVersion: 2, marketplaces: {} });
    await writeFile(locations.stateJsonPath, old);
    const { composition, opts, sweeps, rebuilds, resyncs } = createResetHarness(cwd, {});
    const reset = createResetScopes({ ...composition, loadState });
    const review = await reviewOf(reset, opts);
    const results: ResetOutcome[] = [];
    if (change === "generation" || change === "selection") {
      await writeFile(
        locations.stateJsonPath,
        change === "selection" ? JSON.stringify(emptyState()) : old.replace("2", "3"),
      );
    } else if (change === "declaration") {
      await writeFile(locations.baseConfigJsonPath, '{"marketplaces":{"a":{"source":"./a"}}}');
    }

    // act
    await reset({
      ...opts,
      ...(change === "scope" && { scope: "project" }),
      keepData: change === "keepData",
      request: confirm(review, results),
    });

    // assert
    assert.deepStrictEqual(results, [{ stale: true, scopes: [], outcomes: [], notices: [] }]);
    assert.deepStrictEqual([sweeps, rebuilds, resyncs], [[], [], []]);
  });
}

for (const change of ["state", "base", "local", "removed Base", "reconstructed Base"]) {
  test(`Reset preserves data and requests review when ${change} changes after the sweep`, async (t) => {
    // arrange
    const cwd = await hermeticCwd(t);
    const project = locationsFor("project", cwd);
    const data = path.join(project.dataRoot, "catalog", "app");
    const note = path.join(data, "note");
    await mkdir(data, { recursive: true });
    await writeFile(note, "retained");
    const state = stateFor("project", cwd, { app: pluginRecord(cwd, true) });
    if (change === "reconstructed Base") {
      await seedState(project.extensionRoot, state);
    } else {
      await writeFile(project.baseConfigJsonPath, "{}");
    }

    let first = true;
    const { composition, opts } = createResetHarness(
      cwd,
      {
        resync: async () => {
          if (!first) {
            return;
          }

          first = false;
          if (change === "state") {
            await seedState(project.extensionRoot, state);
          } else if (change === "removed Base") {
            await unlink(project.baseConfigJsonPath);
          } else {
            await writeFile(
              change === "local" ? project.localConfigJsonPath : project.baseConfigJsonPath,
              '{"autoapply":true}',
            );
          }
        },
      },
      { scope: "project", keepData: true },
    );
    const reset = createResetScopes({
      ...composition,
      loadState,
      sweepScope,
      rebuildScope: createRebuildScopePass({ loadState }),
    });
    const review = await reviewOf(reset, opts);
    const results: ResetOutcome[] = [];

    // act
    await reset({ ...opts, request: confirm(review, results) });

    // assert
    assert.deepStrictEqual(results[0]?.scopes, [
      {
        scope: "project",
        effects: new Set(change === "reconstructed Base" ? ["base", "state"] : []),
        swept: true,
        rebuildFinished: false,
        reviewNeeded: true,
      },
    ]);
    assert.strictEqual(await readFile(note, "utf8"), "retained");
    if (change === "state") {
      assert.strictEqual(await readFile(project.stateJsonPath, "utf8"), JSON.stringify(state));
      assert.deepStrictEqual(results[0]?.outcomes, []);
    }
  });
}

for (const edit of [false, true]) {
  test("Reset All checks the surviving link across scopes, edited: " + String(edit), async (t) => {
    // arrange
    const cwd = await hermeticCwd(t);
    const project = path.join(locationsFor("project", cwd).dataRoot, "one");
    const user = path.join(locationsFor("user", cwd).dataRoot, "two");
    await mkdir(path.dirname(project), { recursive: true });
    await mkdir(path.dirname(user), { recursive: true });
    await writeFile(project, "abc");
    await link(project, user);
    await utimes(user, 100, 100);
    const { composition, opts } = createResetHarness(cwd, {});
    const reset = createResetScopes({
      ...composition,
      loadState,
      sweepScope: async (locations, options) => {
        const result = await sweepScope(locations, options);
        if (edit && locations.scope === "project" && result?.kind === "swept") {
          await writeFile(user, "xyz");
          await utimes(user, 100, 100);
        }

        return result;
      },
    });
    const review = await reviewOf(reset, opts);
    const results: ResetOutcome[] = [];

    // act
    await reset({ ...opts, request: confirm(review, results) });

    // assert
    assert.deepStrictEqual(
      results[0]?.scopes.map(({ scope, swept }) => [scope, swept]),
      [
        ["project", true],
        ["user", !edit],
      ],
    );
    assert.strictEqual(await pathExists(project), false);
    if (edit) {
      assert.strictEqual(await readFile(user, "utf8"), "xyz");
    } else {
      assert.strictEqual(await pathExists(user), false);
      assert.deepStrictEqual(results[0]?.outcomes, []);
    }
  });
}

test("Reset reports data without records and consumes the review once", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const locations = locationsFor("user", cwd);
  await mkdir(locations.dataRoot, { recursive: true });
  const file = path.join(locations.dataRoot, "lost");
  await writeFile(file, "data");
  const { composition, opts, resyncs } = createResetHarness(cwd, {}, { scope: "user" });
  const reset = createResetScopes({ ...composition, sweepScope, loadState });
  const review = await reviewOf(reset, opts);
  const results: ResetOutcome[] = [];

  // act
  await reset({ ...opts, request: confirm(review, results) });
  await reset({ ...opts, request: confirm(review, results) });

  // assert
  assert.strictEqual(await pathExists(file), false);
  assert.deepStrictEqual(results, [
    {
      stale: false,
      scopes: [{ scope: "user", effects: new Set(["data"]), swept: true, rebuildFinished: true }],
      outcomes: [],
      notices: [],
    },
    { stale: true, scopes: [], outcomes: [], notices: [] },
  ]);
  assert.strictEqual(resyncs.length, 2);
});

test("a refused preview excludes the damaged scope and rebuilds its sibling", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const project = locationsFor("project", cwd);
  await mkdir(project.extensionRoot, { recursive: true });
  await writeFile(project.stateJsonPath, "{");
  const { composition, opts, log } = createResetHarness(cwd, {});
  const reset = createResetScopes({ ...composition, sweepScope, loadState });
  const review = await reviewOf(reset, opts);
  const results: ResetOutcome[] = [];

  // act
  await reset({ ...opts, request: confirm(review, results) });

  // assert
  assert.deepStrictEqual(review.targets[0], { scope: "project", refusedFile: "state.json" });
  assert.deepStrictEqual(
    log.filter((item) => item.startsWith("rebuild ")),
    ["rebuild user"],
  );
  assert.strictEqual(await readFile(project.stateJsonPath, "utf8"), "{");
  assert.deepStrictEqual(
    results[0]?.outcomes.map(({ kind, scope }) => ({ kind, scope })),
    [{ kind: "invalid-block", scope: "project" }],
  );
});

test("a second scope that changes between sweeps keeps its record and the first result", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  for (const locations of [user, project]) {
    await mkdir(locations.extensionRoot, { recursive: true });
    await writeFile(locations.stateJsonPath, JSON.stringify(emptyState()));
  }

  const { composition, opts, log } = createResetHarness(cwd, {});
  const reset = createResetScopes({
    ...composition,
    loadState,
    sweepScope: async (locations, options) => {
      const result = await sweepScope(locations, options);
      if (locations.scope === "project") {
        await writeFile(user.stateJsonPath, "{}");
      }

      return result;
    },
  });
  const review = await reviewOf(reset, opts);
  const results: ResetOutcome[] = [];

  // act
  await reset({ ...opts, request: confirm(review, results) });

  // assert
  assert.strictEqual(await readFile(user.stateJsonPath, "utf8"), "{}");
  assert.strictEqual(await pathExists(project.stateJsonPath), false);
  assert.deepStrictEqual(
    log.filter((item) => item.startsWith("rebuild ")),
    ["rebuild project"],
  );
  assert.deepStrictEqual(results[0]?.scopes, [
    { scope: "project", effects: new Set(["state"]), swept: true, rebuildFinished: true },
    { scope: "user", effects: new Set(), swept: false, rebuildFinished: false },
  ]);
});

for (const refused of [true, false]) {
  test(`when both scopes are old, Project ${refused ? "stays intact after User refuses" : "runs after User clears its records"}`, async (t) => {
    // arrange
    const cwd = await hermeticCwd(t);
    const user = locationsFor("user", cwd);
    const project = locationsFor("project", cwd);
    const old = JSON.stringify({ schemaVersion: 3, marketplaces: {} });
    for (const locations of [user, project]) {
      await mkdir(locations.extensionRoot, { recursive: true });
      await writeFile(locations.stateJsonPath, old);
    }

    await writeFile(
      project.baseConfigJsonPath,
      '{"marketplaces":{"a":{"source":"./a"}},"plugins":{"p@a":{}}}',
    );
    const { composition, opts, log } = createResetHarness(cwd, {});
    const reset = createResetScopes({
      ...composition,
      loadState,
      sweepScope: async (locations, options) => {
        if (refused && locations.scope === "user") {
          await writeFile(user.localConfigJsonPath, "{");
        }

        return sweepScope(locations, options);
      },
    });
    const review = await reviewOf(reset, opts);
    const results: ResetOutcome[] = [];

    // act
    await reset({ ...opts, request: confirm(review, results) });

    // assert
    assert.deepStrictEqual(
      review.targets.map(({ scope, summary }) => [scope, summary !== undefined]),
      [
        ["user", true],
        ["project", true],
      ],
    );
    assert.strictEqual(await pathExists(project.stateJsonPath), refused);
    assert.deepStrictEqual(
      log.filter((item) => item.startsWith("rebuild ")),
      refused ? [] : ["rebuild user", "rebuild project"],
    );
    assert.deepStrictEqual(
      results[0]?.outcomes.map(({ scope, kind }) => [scope, kind]),
      refused
        ? [
            ["user", "invalid-block"],
            ["project", "invalid-block"],
          ]
        : [],
    );
  });
}

test("a late rebuild error preserves completed rows and the final resync", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const error = new Error("rebuild failed");
  const { composition, opts, resyncs } = createResetHarness(
    cwd,
    {
      rebuild: (scope, accumulators) => {
        accumulators.outcomes.push({ kind: "mp-added", scope, marketplace: "mp" });
        return Promise.reject(error);
      },
    },
    { scope: "project" },
  );
  const reset = createResetScopes({ ...composition, sweepScope });
  const review = await reviewOf(reset, opts);
  const results: ResetOutcome[] = [];

  // act
  const attempt = reset({ ...opts, request: confirm(review, results) });

  // assert
  await assert.rejects(attempt, error);
  assert.deepStrictEqual(results, [
    {
      stale: false,
      scopes: [{ scope: "project", effects: new Set(), swept: true, rebuildFinished: false }],
      outcomes: [{ kind: "mp-added", scope: "project", marketplace: "mp" }],
      notices: [],
    },
  ]);
  assert.strictEqual(resyncs.length, 2);
});

/**
 * GEN-02: each scope in `found` reads as of that generation until its sweep
 * runs, so the read after the scope's rebuild succeeds.
 */
function generationPorts(found: Partial<Record<Scope, string>>): ResetPorts {
  const others = new Map(Object.entries(found));
  return {
    load: (scope) => {
      const generation = others.get(scope);
      return generation === undefined
        ? Promise.resolve(emptyState())
        : Promise.reject(new StateGenerationError("state.json", generation));
    },
    sweep: (scope) => {
      others.delete(scope);
      return swept(emptyView());
    },
  };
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
    "resync",
    "rebuild project",
    `load ${root}`,
    "resync",
    "report",
  ]);
  const accumulators = harness.reports[0]!.accumulators;
  assert.deepStrictEqual(accumulators, { outcomes: [], mcpLoadStepNotices: [] });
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
        readWorkflowClaims: readOtherScopeClaims,
        sweptPlugins: new Set(),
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
    { sweep: () => swept(viewOf({ mp: [viewPlugin("p")] })) },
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
    `cache drop ${path.join(cacheDir, "plugins", "mp.json")}`,
    "resync",
    "rebuild project",
    `load ${projectRoot(cwd)}`,
    "resync",
    "report",
  ]);
});

test("a cache drop that fails is logged and the reset goes on (SCACHE-05)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const debugLines = captureDebugLog(t);
  const harness = createResetHarness(
    cwd,
    { sweep: () => swept(viewOf({ first: [], second: [] })), failingDrop: "first" },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);
  const root = projectRoot(cwd);
  const pluginCaches = path.join(root, "cache", "plugins");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${root} keepData=false`,
    "routes rebuild",
    `cache drop ${path.join(pluginCaches, "first.json")}`,
    `cache drop ${path.join(pluginCaches, "second.json")}`,
    "resync",
    "rebuild project",
    `load ${root}`,
    "resync",
    "report",
  ]);
  assert.deepStrictEqual(debugLines, ["[hooks] post-reset cache drop failed: cache drop denied"]);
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

test("with no scope and neither scope of another generation, both scopes sweep, project first, then the user scope rebuilds before the project scope (RST-01, D-NBC-01)", async (t) => {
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
    `load ${project}`,
    `load ${user}`,
    `sweep project ${project} keepData=false`,
    "routes rebuild",
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild user",
    `load ${user}`,
    "rebuild project",
    `load ${project}`,
    "resync",
    "report",
  ]);
});

test("with no scope and only the project scope of another generation, only the project scope resets (GEN-02, D-NBC-01)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, generationPorts({ project: "3" }));
  const resetScopes = createResetScopes(harness.composition);
  const project = projectRoot(environment.cwd);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `load ${project}`,
    `load ${user}`,
    `sweep project ${project} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild project",
    `load ${project}`,
    "resync",
    "report",
  ]);
});

test("with no scope and only the user scope of a newer generation, only the user scope resets (GEN-02, D-NBC-01)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, generationPorts({ user: "5" }));
  const resetScopes = createResetScopes(harness.composition);
  const project = projectRoot(environment.cwd);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `load ${project}`,
    `load ${user}`,
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild user",
    `load ${user}`,
    "resync",
    "report",
  ]);
});

test("with no scope and both scopes of another generation, both sweep and both rebuild, the user scope first each time (GEN-02, D-NBC-01)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(
    environment.cwd,
    generationPorts({ project: "3", user: "unknown" }),
  );
  const resetScopes = createResetScopes(harness.composition);
  const project = projectRoot(environment.cwd);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `load ${project}`,
    `load ${user}`,
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    `sweep project ${project} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild user",
    `load ${user}`,
    "rebuild project",
    `load ${project}`,
    "resync",
    "report",
  ]);
});

test("a given scope resets alone and reads no generation, even while the other scope is of another generation (GEN-02, D-NBC-01)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, generationPorts({ project: "3" }), {
    scope: "user",
  });
  const resetScopes = createResetScopes(harness.composition);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild user",
    `load ${user}`,
    "resync",
    "report",
  ]);
});

test("a refused project sweep skips its resync and rebuild, and the user scope still runs (D-NBC-05)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, {
    sweep: (scope) => (scope === "project" ? undefined : swept(emptyView())),
  });
  const resetScopes = createResetScopes(harness.composition);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `load ${projectRoot(environment.cwd)}`,
    `load ${user}`,
    `sweep project ${projectRoot(environment.cwd)} keepData=false`,
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild user",
    `load ${user}`,
    "resync",
    "report",
  ]);
});

test("ISO-05: a sweep that finds the scope roots of the reset's folder one store under its lock reports its row, and the scope is not rebuilt", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  await mkdir(projectRoot(cwd), { recursive: true });
  const harness = createResetHarness(cwd, {}, { scope: "project" });
  const resetScopes = createResetScopes({
    ...harness.composition,
    sweepScope: (locations, options) =>
      sweepScope(locations, options, (asked) =>
        Promise.resolve(asked === cwd ? { kind: "shared" } : { kind: "distinct" }),
      ),
  });

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, ["resync", "report"]);
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    {
      kind: "invalid-block",
      scope: "project",
      basename: "state.json",
      reason: "unreadable",
      cause: new Error(
        "the project and user scopes became one store while the reset ran, so nothing was changed",
      ),
    },
  ]);
});

test("ISO-05: a user sweep that finds the scope roots one store after the project sweep rebuilds no scope, and the project reports what it removed", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const harness = createResetHarness(environment.cwd, {
    sweep: (scope) =>
      scope === "project" ? swept(viewOf({ mp: [viewPlugin("p")] })) : { kind: "roots-changed" },
  });
  const resetScopes = createResetScopes(harness.composition);
  const project = projectRoot(environment.cwd);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `load ${project}`,
    `load ${user}`,
    `sweep project ${project} keepData=false`,
    "route drop project mp p",
    "routes rebuild",
    `cache drop ${path.join(project, "cache", "plugins", "mp.json")}`,
    `sweep user ${user} keepData=false`,
    "resync",
    "resync",
    "report",
  ]);
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    {
      kind: "plugin-uninstalled",
      scope: "project",
      marketplace: "mp",
      plugin: "p",
      version: "1.0.0",
    },
    { kind: "mp-removed", scope: "project", marketplace: "mp" },
  ]);
});

test("an untouched sweep leaves the config to the rebuild's read pass and reports no row for the records it kept", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const configRow = {
    kind: "invalid-block",
    scope: "project",
    basename: "claude-plugins.json",
    reason: "unparseable",
  } as const satisfies PerEntryOutcome;
  const harness = createResetHarness(
    cwd,
    {
      sweep: () => ({ kind: "untouched" }),
      rebuild: (_scope, accumulators) => {
        accumulators.outcomes.push(configRow);
        return Promise.resolve();
      },
      load: (scope) => Promise.resolve(stateWithPlugin(scope, "mp", "p")),
    },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${projectRoot(cwd)} keepData=false`,
    "rebuild project",
    "resync",
    "report",
  ]);
  assert.equal(harness.rebuilds[0]?.opts.sweptPlugins, undefined);
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [configRow]);
});

const installedP = {
  kind: "plugin-installed",
  scope: "project",
  marketplace: "a",
  plugin: "p",
  dependencies: [],
} as const satisfies PerEntryOutcome;

function onlyMarketplaceA(scope: Scope): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      a: marketplaceRecord("a", scope, "/catalog-a", { p: pluginRecord("/catalog-a/p", true) }),
    },
  };
}

const installFailedQ = {
  kind: "plugin-install-failed",
  scope: "project",
  marketplace: "b",
  plugin: "q",
  reason: "not in manifest",
} as const satisfies PerEntryOutcome;

/**
 * RST-07: a project reset that swept a/p and b/q, whose rebuild installs a/p,
 * fails b/q, and records only marketplace a.
 */
function harnessRebuildingOnlyA(cwd: string, keepData: boolean): ResetHarness {
  return createResetHarness(
    cwd,
    {
      sweep: () => swept(viewOf({ a: [viewPlugin("p")], b: [viewPlugin("q")] })),
      rebuild: (_scope, accumulators) => {
        accumulators.outcomes.push(installedP, installFailedQ);
        return Promise.resolve();
      },
      load: (scope) => Promise.resolve(onlyMarketplaceA(scope)),
    },
    { scope: "project", keepData },
  );
}

test("a marketplace the rebuild did not bring back gets one removed row, and a plugin a row names gets none (RST-07)", async (t) => {
  // arrange
  const harness = harnessRebuildingOnlyA(await hermeticCwd(t), false);
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    installedP,
    installFailedQ,
    { kind: "mp-removed", scope: "project", marketplace: "b" },
  ]);
});

test("--keep-data marks every plugin row the run reports with data kept and leaves the other rows as they were (D-NBC-02, DATA-01)", async (t) => {
  // arrange
  const harness = harnessRebuildingOnlyA(await hermeticCwd(t), true);
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  const own = harness.rebuilds[0]!.accumulators;
  const reported = harness.reports[0]!.accumulators;
  assert.deepStrictEqual(reported.outcomes, [
    { ...installedP, dataKept: true },
    { ...installFailedQ, dataKept: true },
    { kind: "mp-removed", scope: "project", marketplace: "b" },
  ]);
  assert.strictEqual(reported.outcomes[2], own.outcomes[2]);
  assert.strictEqual(reported.mcpLoadStepNotices, own.mcpLoadStepNotices);
  assert.deepStrictEqual(own.outcomes, [
    installedP,
    installFailedQ,
    { kind: "mp-removed", scope: "project", marketplace: "b" },
  ]);
});

test("a plugin recorded before and missing after, which no row names, gets an uninstalled row with its version (RST-07)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(
    cwd,
    {
      sweep: () =>
        swept(
          viewOf({ a: [viewPlugin("p"), viewPlugin("r", { enabled: false, version: "2.0.0" })] }),
        ),
      rebuild: (_scope, accumulators) => {
        accumulators.outcomes.push(installedP);
        return Promise.resolve();
      },
      load: (scope) => Promise.resolve(onlyMarketplaceA(scope)),
    },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    installedP,
    {
      kind: "plugin-uninstalled",
      scope: "project",
      marketplace: "a",
      plugin: "r",
      version: "2.0.0",
    },
  ]);
});

for (const { keepData, flags } of [
  { keepData: false, flags: { workflowKept: true } },
  { keepData: true, flags: { workflowKept: true, dataKept: true } },
] as const) {
  test(`WISO-04: keepData ${keepData}: only the removed plugin whose workflow the sweep kept says so`, async (t) => {
    // arrange
    const view = viewOf({
      a: [
        viewPlugin("kept", { workflows: ["kept:bye", "kept:hello"] }),
        viewPlugin("gone", { workflows: ["gone:hello"] }),
        viewPlugin("off", { enabled: false, workflows: ["kept:hello"] }),
      ],
    });
    const harness = createResetHarness(
      await hermeticCwd(t),
      { sweep: () => swept(view, ["kept:hello"]) },
      { scope: "project", keepData },
    );
    const resetScopes = createResetScopes(harness.composition);
    const row = {
      kind: "plugin-uninstalled",
      scope: "project",
      marketplace: "a",
      version: "1.0.0",
    } as const;
    const plain = keepData ? { dataKept: true } : {};

    // act
    await resetScopes(harness.opts);

    // assert
    assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
      { ...row, plugin: "kept", ...flags },
      { ...row, plugin: "gone", ...plain },
      { ...row, plugin: "off", ...plain },
      { kind: "mp-removed", scope: "project", marketplace: "a" },
    ]);
  });
}

test("a removed plugin whose earlier record holds no version gets an uninstalled row without one (RST-07)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const { version: _version, ...unversioned } = viewPlugin("r");
  const harness = createResetHarness(
    cwd,
    {
      sweep: () => swept(viewOf({ a: [viewPlugin("p"), unversioned] })),
      rebuild: (_scope, accumulators) => {
        accumulators.outcomes.push(installedP);
        return Promise.resolve();
      },
      load: (scope) => Promise.resolve(onlyMarketplaceA(scope)),
    },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    installedP,
    { kind: "plugin-uninstalled", scope: "project", marketplace: "a", plugin: "r" },
  ]);
});

test("a removed marketplace named like a prototype member still gets its rows (RST-07)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(
    cwd,
    { sweep: () => swept(viewOf({ constructor: [viewPlugin("toString")] })) },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    {
      kind: "plugin-uninstalled",
      scope: "project",
      marketplace: "constructor",
      plugin: "toString",
      version: "1.0.0",
    },
    { kind: "mp-removed", scope: "project", marketplace: "constructor" },
  ]);
});

test("a plugin the rebuild recorded that no row names gets a dependency installed row with its version (RST-07)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(
    cwd,
    {
      sweep: () => swept(emptyView()),
      load: (scope) =>
        Promise.resolve({
          schemaVersion: STATE_SCHEMA_VERSION,
          marketplaces: {
            a: marketplaceRecord("a", scope, "/catalog-a", {
              lib: { ...pluginRecord("/catalog-a/lib", true), version: "1.2.0" },
            }),
          },
        }),
    },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    {
      kind: "plugin-installed",
      scope: "project",
      marketplace: "a",
      plugin: "lib",
      version: "1.2.0",
      dependencies: [],
      dependencyInstalled: true,
    },
  ]);
});

test("a failed read after the rebuild becomes the scope's state.json row, and the next scope still runs", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const lockHeld = new StateLockHeldError("user", "state.lock");
  const harness = createResetHarness(environment.cwd, {
    load: (scope) => (scope === "user" ? Promise.reject(lockHeld) : Promise.resolve(emptyState())),
  });
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.reports[0]!.accumulators.outcomes, [
    {
      kind: "invalid-block",
      scope: "user",
      basename: "state.json",
      reason: "lock held",
      cause: new Error(
        "Another pi-claude-marketplace operation is in progress for user scope (state.lock). Retry after it completes.",
      ),
    },
  ]);
  assert.deepStrictEqual(
    harness.rebuilds.map((rebuild) => rebuild.opts.cwd),
    [environment.cwd, environment.cwd],
  );
});

const userMarketplaceRow = { kind: "mp-added", scope: "user", marketplace: "a" } as const;
const userPluginRow = {
  kind: "plugin-installed",
  scope: "user",
  marketplace: "a",
  plugin: "p",
  dependencies: [],
} as const satisfies PerEntryOutcome;

for (const { keepData, expected } of [
  { keepData: false, expected: [userMarketplaceRow, userPluginRow] },
  { keepData: true, expected: [userMarketplaceRow, { ...userPluginRow, dataKept: true }] },
] as const) {
  test(`keepData ${keepData}: a throwing rebuild reports the rows gathered so far, then rethrows the same error (APPLYTHROW-01, DATA-01)`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "reset-");
    const rebuildError = new Error("project rebuild failed");
    const harness = createResetHarness(
      environment.cwd,
      {
        rebuild: (scope, accumulators) => {
          if (scope === "project") {
            return Promise.reject(rebuildError);
          }

          accumulators.outcomes.push(userMarketplaceRow, userPluginRow);
          return Promise.resolve();
        },
      },
      { keepData },
    );
    const resetScopes = createResetScopes(harness.composition);

    // act & assert
    await assert.rejects(resetScopes(harness.opts), (error: unknown) => {
      assert.strictEqual(error, rebuildError);
      return true;
    });
    assert.deepStrictEqual(
      harness.reports.map((report) => report.accumulators.outcomes),
      [expected],
    );
  });
}

test("a throwing rebuild still runs the closing resync after the report, then rethrows (APPLYTHROW-01, D-MB-10)", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "reset-");
  const rebuildError = new Error("project rebuild failed");
  const harness = createResetHarness(environment.cwd, {
    rebuild: (scope) => (scope === "project" ? Promise.reject(rebuildError) : Promise.resolve()),
  });
  const resetScopes = createResetScopes(harness.composition);
  const project = projectRoot(environment.cwd);
  const user = path.join(environment.agentDir, "pi-claude-marketplace");

  // act & assert
  await assert.rejects(resetScopes(harness.opts), (error: unknown) => {
    assert.strictEqual(error, rebuildError);
    return true;
  });
  assert.deepStrictEqual(harness.log, [
    `load ${project}`,
    `load ${user}`,
    `sweep project ${project} keepData=false`,
    "routes rebuild",
    `sweep user ${user} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild user",
    `load ${user}`,
    "rebuild project",
    "report",
    "resync",
  ]);
});

test("a failed built-in resync is logged and stops nothing (NFR-2)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const harness = createResetHarness(
    cwd,
    { resync: () => Promise.reject(new Error("registry gone")) },
    { scope: "project" },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(harness.log, [
    `sweep project ${projectRoot(cwd)} keepData=false`,
    "routes rebuild",
    "resync",
    "rebuild project",
    `load ${projectRoot(cwd)}`,
    "resync",
    "report",
  ]);
});

test("a run with no row sends Reset: nothing to change. once, never per scope (D-NBC-05)", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const boundary = createNotificationBoundary(1);
  const harness = createResetHarness(cwd, { sent: false }, { ctx: boundary.ctx });
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(boundary.notifications, [{ message: "Reset: nothing to change." }]);
  boundary.verifyBoundary();
});

test("a run whose report sent a cascade sends nothing more", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const boundary = createNotificationBoundary(0);
  const harness = createResetHarness(cwd, { sent: true }, { ctx: boundary.ctx });
  const resetScopes = createResetScopes(harness.composition);

  // act
  await resetScopes(harness.opts);

  // assert
  assert.deepStrictEqual(boundary.notifications, []);
  assert.strictEqual(harness.reports.length, 1);
  boundary.verifyBoundary();
});

test("a run that throws sends no empty-run advisory", async (t) => {
  // arrange
  const cwd = await hermeticCwd(t);
  const boundary = createNotificationBoundary(0);
  const rebuildError = new Error("rebuild failed");
  const harness = createResetHarness(
    cwd,
    { sent: false, rebuild: () => Promise.reject(rebuildError) },
    { scope: "project", ctx: boundary.ctx },
  );
  const resetScopes = createResetScopes(harness.composition);

  // act & assert
  await assert.rejects(resetScopes(harness.opts), (error: unknown) => {
    assert.strictEqual(error, rebuildError);
    return true;
  });
  assert.deepStrictEqual(boundary.notifications, []);
  boundary.verifyBoundary();
});

for (const keepData of [true, false]) {
  test(`a changed key reports the swept version and workflow once with keepData=${keepData}`, async (t) => {
    // arrange
    const view = viewOf({
      mp: [viewPlugin("old", { workflows: ["old:ship"] }), viewPlugin("off", { enabled: false })],
    });
    const change = {
      kind: "plugin-key-changed",
      scope: "project",
      plugin: "old",
      marketplace: "mp",
      reasons: ["renamed"],
      cause: new Error("new name"),
    } as const;
    const other = { ...change, scope: "user" } as const;
    const absent = { ...change, plugin: "absent" };
    const harness = createResetHarness(
      await hermeticCwd(t),
      {
        sweep: () => swept(view, ["old:ship"]),
        rebuild: (_scope, accumulators) => {
          accumulators.outcomes.push(other, change, absent, {
            kind: "plugin-key-changed",
            scope: "project",
            marketplace: "mp",
            plugin: "off",
            reasons: ["removed from marketplace"],
          });
          return Promise.resolve();
        },
      },
      { scope: "project", keepData },
    );
    const resetScopes = createResetScopes(harness.composition);
    const flags = keepData ? { dataKept: true } : {};

    // act
    await resetScopes(harness.opts);

    // assert
    assert.deepEqual(harness.rebuilds[0]?.opts.sweptPlugins, new Set(["old@mp", "off@mp"]));
    assert.deepEqual(harness.reports[0]?.accumulators.outcomes, [
      { ...other, ...flags },
      { ...change, kind: "plugin-uninstalled", version: "1.0.0", workflowKept: true, ...flags },
      { ...absent, ...flags },
      {
        kind: "plugin-uninstalled",
        scope: "project",
        plugin: "off",
        marketplace: "mp",
        version: "1.0.0",
        reasons: ["removed from marketplace"],
        ...flags,
      },
      { kind: "mp-removed", scope: "project", marketplace: "mp" },
    ]);
  });
}
