// Owner suite for orchestrators/reconcile/load.ts.
//
// APL-03 / D-02: the load's contract is what it leaves on disk -- nothing --
// and what it prints: the block `pending` prints for the same tree (D-05 /
// D-06), then the cascade of the warnings that return every session (D-18).
// Each case shapes a project scope on a case-owned temporary tree and runs the
// real read pass, the real routing owner and the real persistence. The MCP
// move is injected only where its input is the promise.
//
// IL-2 is proved by sizing the notification boundary: each case promises the
// exact number of emissions it expects, so an unexpected one throws where it is
// made. A load with nothing to report promises zero.

import assert from "node:assert/strict";
import { mkdir, readFile, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createLoadReconcile } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts";
import { pendingReconcile } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { scopeRootsSharedText } from "../../../extensions/pi-claude-marketplace/shared/notification-grammar.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";
import { retryTree } from "../plugin/scope-tree-inventory.ts";

import type { LoadReconcileOptions } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts";
import type {
  ApplyReconcileOptions,
  McpLoadStep,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import type { ScopeRootsRelation } from "../../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";
import type { PlacingPlugins } from "../../../extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { DirectoryRelation } from "../../../extensions/pi-claude-marketplace/platform/directory-identity.ts";
import type { SubagentChildEnv } from "../../../extensions/pi-claude-marketplace/platform/subagent-child.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { TestContext } from "node:test";

/** WISO-05: the read of the plugins that keep workflows in the other scope. */
type ReadPlacing = (cwd: string, scope: Scope) => Promise<PlacingPlugins>;

type PluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];

/**
 * ISO-04 / WISO-05: the relation of the scope roots, and of the workflow
 * folders, in every case that is not about that relation.
 */
const DISTINCT = { kind: "distinct" } as const;

/** AAP-02: the apply step of a load whose configs leave autoapply off. */
function applyNeverRuns(): Promise<void> {
  return Promise.reject(new Error("a load with autoapply off ran the apply step"));
}

const loadReconcile = createLoadReconcile({ loadState }, applyNeverRuns);

/** One load over the case's tree with a fresh routing owner, in a project Pi trusts. */
function load(
  opts: Omit<
    LoadReconcileOptions,
    "hooksRouting" | "run" | "completionCache" | "projectTrusted" | "scopeRoots" | "workflowDirs"
  >,
): Promise<void> {
  return loadReconcile({
    ...opts,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
  });
}

interface InstalledPlugin {
  readonly enabled?: boolean;
  /** Bare tokens written into the plugin's own manifest and its catalog entry. */
  readonly dependencies?: readonly string[];
}

interface LoadScope {
  readonly cwd: string;
  readonly project: ScopedLocations;
  readonly user: ScopedLocations;
  /** The path marketplace `mp` every seeded state records. */
  readonly marketplaceRoot: string;
}

async function createLoadScope(t: TestContext, label: string): Promise<LoadScope> {
  const { cwd } = await createHermeticEnvironment(t, `load-${label}-`);
  return {
    cwd,
    project: locationsFor("project", cwd),
    user: locationsFor("user", cwd),
    marketplaceRoot: path.join(cwd, "mp-src"),
  };
}

async function writeUnder(filePath: string, bytes: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, "utf8");
}

/**
 * Lay down marketplace `mp` at `marketplaceRoot` listing `listed`, give every
 * plugin in `installed` its own manifest, and record `installed` in the scope's
 * state.json.
 */
async function seedInstalled(
  scope: LoadScope,
  locations: ScopedLocations,
  installed: Readonly<Record<string, InstalledPlugin>>,
  listed: readonly string[],
): Promise<void> {
  const root = scope.marketplaceRoot;
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: listed.map((name) => ({
      name,
      version: "1.0.0",
      source: `./plugins/${name}`,
      dependencies: [...(installed[name]?.dependencies ?? [])],
    })),
  });
  await writeUnder(path.join(root, ".claude-plugin", "marketplace.json"), catalog);
  const records: Record<string, PluginRecord> = {};
  for (const [name, plugin] of Object.entries(installed)) {
    const pluginRoot = path.join(root, "plugins", name);
    await writeUnder(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name, version: "1.0.0", dependencies: plugin.dependencies ?? [] }),
    );
    records[name] = {
      version: "1.0.0",
      resolvedSource: pluginRoot,
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled: plugin.enabled ?? true,
      provenance: "explicit",
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: false,
      userConfig: null,
      compatibilityBasis: "neutral",
    };
  }

  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: locations.scope,
        source: pathSource(root),
        addedFromCwd: scope.cwd,
        manifestPath: path.join(root, ".claude-plugin", "marketplace.json"),
        marketplaceRoot: root,
        plugins: records,
        lastSuccessfulManifest: catalog,
      },
    },
  });
}

/** The bytes of a base config declaring `mp` at `source` and the given plugins. */
function declaring(source: string, plugins: Readonly<Record<string, object>>): string {
  return JSON.stringify({ schemaVersion: 1, marketplaces: { mp: { source } }, plugins });
}

/** Both files a load must never write, read back as bytes plus the state's mtime. */
async function scopeFiles(locations: ScopedLocations): Promise<readonly unknown[]> {
  return [
    await readFile(locations.stateJsonPath, "utf8"),
    (await stat(locations.stateJsonPath)).mtimeMs,
    await readFile(locations.baseConfigJsonPath, "utf8"),
  ];
}

const APPLY_TRAILER = "\n\n/claude:plugin apply to make these changes";

test("APL-03 / D-05: a config that declares a plugin the scope never installed prints pending's block and changes nothing", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "declared-only");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "hello@mp": {} }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● hello (will install)\n\nReconcile pending: 1 success" + APPLY_TRAILER,
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  assert.deepStrictEqual(await retryTree(scope.project.scopeRoot), [
    "claude-plugins.json",
    "pi-claude-marketplace/",
    "pi-claude-marketplace/state.json",
  ]);
  verifyBoundary();
});

test("D-06: the load's block and pending's output over the same tree are byte-identical", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "same-bytes");
  await seedInstalled(scope, scope.project, { gone: {}, kept: {} }, ["gone", "hello", "kept"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "hello@mp": {}, "kept@mp": { enabled: false } }),
  );
  const loaded = createNotificationBoundary(1);
  const pending = createNotificationBoundary(1);

  // act
  await load({ ctx: loaded.ctx, cwd: scope.cwd });
  await pendingReconcile({ ctx: pending.ctx, run: runWithNothingLoaded(), cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(loaded.notifications, pending.notifications);
  loaded.verifyBoundary();
  pending.verifyBoundary();
});

for (const { name, plugins, installed, rows } of [
  {
    name: "a record its config no longer declares stays installed",
    plugins: {},
    installed: { hello: {} },
    rows: "  ○ hello v1.0.0 (will uninstall)",
  },
  {
    name: "a record its config declares disabled stays enabled",
    plugins: { "hello@mp": { enabled: false } },
    installed: { hello: {} },
    rows: "  ◍ hello (will disable)",
  },
  {
    name: "a disabled record its config declares enabled stays disabled",
    plugins: { "hello@mp": {} },
    installed: { hello: { enabled: false } },
    rows: "  ● hello (will enable)",
  },
  {
    name: "D-21: a record whose declared dependency is missing stays enabled",
    plugins: { "hello@mp": {} },
    installed: { hello: { dependencies: ["helper"] } },
    rows: "  ● helper (will install)",
  },
] as const) {
  test(`APL-03: ${name} and the load prints the change pending lists`, async (t) => {
    // arrange
    const scope = await createLoadScope(t, "kept-record");
    await seedInstalled(scope, scope.project, installed, ["hello", "helper"]);
    await writeUnder(scope.project.baseConfigJsonPath, declaring(scope.marketplaceRoot, plugins));
    const before = await scopeFiles(scope.project);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    await load({ ctx, cwd: scope.cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `● mp [project]\n${rows}\n\nReconcile pending: 1 success` + APPLY_TRAILER },
    ]);
    assert.deepStrictEqual(await scopeFiles(scope.project), before);
    verifyBoundary();
  });
}

test("RECON-05 / D-05: a config that matches the records prints nothing and changes nothing", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "matching");
  await seedInstalled(scope, scope.project, { hello: {} }, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "hello@mp": {} }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, []);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("a load lists new component names and leaves the installed plugin alone", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "names");
  await seedInstalled(scope, scope.project, { demo: {} }, ["demo"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "demo@mp": {} }),
  );
  await writeUnder(
    path.join(scope.marketplaceRoot, "plugins", "demo", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "tools", version: "1.0.0" }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● demo v1.0.0 (will update)\n" +
        "    component names: demo: → tools:\n\nReconcile pending: 1 success" +
        APPLY_TRAILER,
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("D-18: a recorded plugin its marketplace no longer lists gets the not-in-manifest warning on every load", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "delisted");
  await seedInstalled(scope, scope.project, { gone: {} }, []);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "gone@mp": {} }),
  );
  const before = await scopeFiles(scope.project);
  const warning = {
    message:
      "A plugin operation needs attention.\n" +
      "\n" +
      "● mp [project]\n" +
      "  ⊘ gone (failed) {not in manifest}\n" +
      '    cause: Plugin "gone" not found in marketplace "mp"\n' +
      "\n" +
      "Reconcile: 1 warning",
    severity: "warning",
  } as const;
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await load({ ctx, cwd: scope.cwd });
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [warning, warning]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("D-18 / REC-05: a declarer whose own manifest cannot be read gets its warning and nothing is disabled", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "unreadable-declarer");
  await seedInstalled(scope, scope.project, { broken: {} }, ["broken"]);
  await writeUnder(
    path.join(scope.marketplaceRoot, "plugins", "broken", ".claude-plugin", "plugin.json"),
    "{ truncated",
  );
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "broken@mp": {} }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation needs attention.\n" +
        "\n" +
        "● mp [project]\n" +
        "  ⊘ broken (failed) {unreadable manifest}\n" +
        "    cause: cannot read the dependencies of broken@mp: its own manifest is present but cannot be read\n" +
        "\n" +
        "Reconcile: 1 warning",
      severity: "warning",
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("D-PL2-25: an enabled record whose installed copy cannot be used is listed in pending's block, as apply reports it", async (t) => {
  // arrange -- `widget` runs a per-commit copy whose manifest links outside
  // its plugin directory
  const scope = await createLoadScope(t, "refused-copy");
  await seedInstalled(scope, scope.project, { widget: {} }, ["widget"]);
  const copy = path.join(scope.project.pluginClonesDir, "widget-copy");
  const outside = path.join(scope.cwd, "outside-plugin.json");
  await writeUnder(outside, JSON.stringify({ name: "widget", version: "1.0.0" }));
  await mkdir(path.join(copy, ".claude-plugin"), { recursive: true });
  await symlink(outside, path.join(copy, ".claude-plugin", "plugin.json"));
  const seeded = await loadState(scope.project.extensionRoot);
  const widget = seeded.marketplaces["mp"]?.plugins["widget"];
  assert.ok(widget !== undefined);
  widget.resolvedSource = copy;
  widget.resolvedSha = "a".repeat(40);
  await saveState(scope.project.extensionRoot, seeded);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "widget@mp": {} }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation needs attention.\n" +
        "\n" +
        "● mp [project]\n" +
        "  ⊘ widget (failed) {unreadable manifest}\n" +
        "    cause: cannot read the dependencies of widget@mp: its own manifest is present but cannot be read\n" +
        "\n" +
        "Reconcile pending: 1 warning",
      severity: "warning",
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("CFG-03 / D-06: an unparseable config is reported once, by pending's block with its parse cause", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "invalid-config");
  await seedInstalled(scope, scope.project, { hello: {} }, ["hello"]);
  await writeUnder(scope.project.baseConfigJsonPath, "{");
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n" +
        "\n" +
        "⊘ claude-plugins.json [project] (failed) {invalid manifest}\n" +
        "  ⊘ claude-plugins.json (failed) {invalid manifest}\n" +
        "    cause: JSON parse failed at line 1, column 2\n" +
        "\n" +
        "Reconcile pending: 2 failures",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("D-PL10-23: a marketplace declared from another source is reported as an actionable replacement", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "source-mismatch");
  await seedInstalled(scope, scope.project, { hello: {} }, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(path.join(scope.cwd, "elsewhere"), { "hello@mp": {} }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (will add)\n" +
        "\n" +
        "Reconcile pending: 1 success\n" +
        "\n" +
        "/claude:plugin apply to make these changes",
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("WR-05: a pristine workspace stays silent and creates nothing in either scope", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "pristine");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, []);
  assert.deepStrictEqual(await retryTree(scope.project.scopeRoot), []);
  assert.deepStrictEqual(await retryTree(scope.user.scopeRoot), []);
  verifyBoundary();
});

test("WR-01: a project state file that cannot be parsed is one warning row, out of the block, and the user scope still reports", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "one-scope-fails");
  await writeUnder(scope.project.stateJsonPath, "{ not json");
  await seedInstalled(scope, scope.user, { gone: {} }, []);
  await writeUnder(scope.user.baseConfigJsonPath, declaring(scope.marketplaceRoot, {}));
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user]\n  ○ gone v1.0.0 (will uninstall)\n\nReconcile pending: 1 success" +
        APPLY_TRAILER,
    },
    {
      message:
        "Some operations have failed.\n" +
        "\n" +
        "● mp [user]\n" +
        "  ⊘ gone (failed) {not in manifest}\n" +
        '    cause: Plugin "gone" not found in marketplace "mp"\n' +
        "\n" +
        "⊘ state.json [project] (failed) {unparseable}\n" +
        "  ⊘ state.json (failed) {unparseable}\n" +
        "    cause: state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 2 (line 1 column 3)\n" +
        "\n" +
        "Reconcile: 2 failures, 1 warning",
      severity: "error",
    },
  ]);
  assert.equal(await readFile(scope.project.stateJsonPath, "utf8"), "{ not json");
  verifyBoundary();
});

/** GEN-02: the generation a scope of another generation names in these cases. */
const OTHER_GENERATION = STATE_SCHEMA_VERSION + 1;

/** GEN-02: the warning a load prints for a scope of another generation. */
function generationWarning(
  scope: Scope,
  reset = `/claude:plugin reset --scope ${scope} --keep-data`,
): { message: string; severity: "warning" } {
  return {
    message:
      `${scope} scope skipped: this release does not read its state.json ` +
      `(schema version ${OTHER_GENERATION}). A newer or unknown release wrote it: ` +
      `move state.json aside, then run ${reset} to rebuild it.`,
    severity: "warning",
  };
}

/** GEN-02: the pending block of a scope that declares the uninstalled `hello@mp`. */
function pendingHello(scope: Scope): { message: string } {
  return {
    message:
      `● mp [${scope}]\n  ● hello (will install)\n\nReconcile pending: 1 success` + APPLY_TRAILER,
  };
}

/**
 * GEN-02: a tree where each scope listed in `skipped` holds a state.json of
 * another generation, and every scope's base config declares the uninstalled
 * `hello@mp` and sets `autoapply` (left out of the file when undefined).
 */
async function createSkippedScope(
  t: TestContext,
  label: string,
  skipped: readonly Scope[],
  autoapply?: boolean,
): Promise<LoadScope> {
  const scope = await createLoadScope(t, label);
  for (const locations of [scope.project, scope.user]) {
    await seedInstalled(scope, locations, {}, ["hello"]);
    await writeUnder(
      locations.baseConfigJsonPath,
      declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, autoapply),
    );
    if (skipped.includes(locations.scope)) {
      await writeUnder(
        locations.stateJsonPath,
        JSON.stringify({ schemaVersion: OTHER_GENERATION, marketplaces: {} }),
      );
    }
  }

  return scope;
}

test("GEN-02: a project scope of another generation is one warning before the user scope's pending block, and its files stay as they were", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "project-generation", ["project"]);
  const before = await scopeFiles(scope.project);
  const treeBefore = await retryTree(scope.project.scopeRoot);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [generationWarning("project"), pendingHello("user")]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  assert.deepStrictEqual(await retryTree(scope.project.scopeRoot), treeBefore);
  verifyBoundary();
});

test("GEN-02: a user scope of another generation is one warning before the project scope's pending block, and its files stay as they were", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "user-generation", ["user"]);
  const before = await scopeFiles(scope.user);
  const treeBefore = await retryTree(scope.user.scopeRoot);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [generationWarning("user"), pendingHello("project")]);
  assert.deepStrictEqual(await scopeFiles(scope.user), before);
  assert.deepStrictEqual(await retryTree(scope.user.scopeRoot), treeBefore);
  verifyBoundary();
});

test("GEN-02 / NFR-2: a refused generation warning still lets the load run", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "generation-refused", ["project"]);
  const attempted: string[] = [];
  const ctx: LoadReconcileOptions["ctx"] = {
    mode: "tui",
    hasUI: true,
    ui: {
      notify: (message: string): void => {
        attempted.push(message);
        if (attempted.length === 1) {
          throw new Error("host notification refused");
        }
      },
    },
  };

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(attempted, [
    generationWarning("project").message,
    pendingHello("user").message,
  ]);
});

test("D-PG10-25: the MCP load step runs once for each readable scope", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "mcp-load-step");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "hello@mp": {} }),
  );
  const inputs: unknown[] = [];
  const mcpLoadStep: McpLoadStep = (input) => {
    inputs.push({ scope: input.scope, cwd: input.cwd });
    return Promise.resolve();
  };

  const { ctx, verifyBoundary } = createNotificationBoundary(1);

  // act
  await load({ ctx, cwd: scope.cwd, mcpLoadStep });

  // assert
  assert.deepStrictEqual(inputs, [
    { scope: "project", cwd: scope.cwd },
    { scope: "user", cwd: scope.cwd },
  ]);
  verifyBoundary();
});

test("IL-2: the MCP step's notices, the pending block and the warnings go out in that order", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "all-payloads");
  await seedInstalled(scope, scope.project, { gone: {} }, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, { "gone@mp": {}, "hello@mp": {} }),
  );
  const mcpLoadStep: McpLoadStep = (input) => {
    input.notices.push({ kind: "comments-dropped", scope: input.scope, file: "mcp-adapter.json" });
    return Promise.resolve();
  };

  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);

  // act
  await load({ ctx, cwd: scope.cwd, mcpLoadStep });

  // assert
  // The notices name each scope's rewritten file; the user scope's comes last.
  assert.deepStrictEqual(
    notifications.map(({ message }) => message.split("\n").at(-1)),
    [
      "The user-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
      "/claude:plugin apply to make these changes",
      "Reconcile: 1 warning",
    ],
  );
  verifyBoundary();
});

/**
 * AAP-02: a load step whose apply step records each call and changes nothing.
 * MGRT-02: `env` is the environment the step reads the child marker from.
 */
function recordingLoad(
  env?: SubagentChildEnv,
  readPlacing?: ReadPlacing,
): {
  readonly loadReconcile: (opts: LoadReconcileOptions) => Promise<void>;
  readonly applied: ApplyReconcileOptions[];
} {
  const applied: ApplyReconcileOptions[] = [];
  return {
    loadReconcile: createLoadReconcile(
      { loadState },
      (opts) => {
        applied.push(opts);
        return Promise.resolve();
      },
      env,
      readPlacing,
    ),
    applied,
  };
}

/** The bytes of a base config declaring `mp`, the given plugins and an `autoapply` value. */
function declaringAutoapply(
  source: string,
  plugins: Readonly<Record<string, object>>,
  autoapply: unknown,
): string {
  return JSON.stringify({ schemaVersion: 1, marketplaces: { mp: { source } }, plugins, autoapply });
}

test("AAP-02 / D-05: a project config that turns autoapply on hands the load to the apply step and prints nothing itself", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-on");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, true),
  );
  const before = await scopeFiles(scope.project);
  const { loadReconcile: autoLoad, applied } = recordingLoad();
  const run = runWithNothingLoaded();
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const completionCache = createCompletionCache();
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);

  // act
  await autoLoad({
    ctx,
    run,
    cwd: scope.cwd,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting,
    completionCache,
  });

  // assert
  assert.equal(applied.length, 1);
  const [handed] = applied;
  assert.deepStrictEqual(Object.keys(handed ?? {}).sort(), [
    "completionCache",
    "ctx",
    "cwd",
    "hooksRouting",
    "run",
  ]);
  assert.equal(handed?.ctx, ctx);
  assert.equal(handed?.run, run);
  assert.equal(handed?.cwd, scope.cwd);
  assert.equal(handed?.hooksRouting, hooksRouting);
  assert.equal(handed?.completionCache, completionCache);
  assert.deepStrictEqual(notifications, []);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("D-LOC-01: in a project Pi does not trust, a user config's autoapply applies the user scope and prints the project's pending block", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-untrusted");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, false),
  );
  await writeUnder(scope.user.baseConfigJsonPath, JSON.stringify({ autoapply: true }));
  const before = await scopeFiles(scope.project);
  const { loadReconcile: autoLoad, applied } = recordingLoad();
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await autoLoad({
    ctx,
    run: runWithNothingLoaded(),
    cwd: scope.cwd,
    projectTrusted: false,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
  });

  // assert
  assert.deepStrictEqual(
    applied.map((opts) => opts.scope),
    ["user"],
  );
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● hello (will install)\n\nReconcile pending: 1 success" + APPLY_TRAILER,
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("D-LOC-01: in a project Pi does not trust, the project config's autoapply applies nothing", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-untrusted-project");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, true),
  );
  const before = await scopeFiles(scope.project);
  const { loadReconcile: autoLoad, applied } = recordingLoad();
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await autoLoad({
    ctx,
    run: runWithNothingLoaded(),
    cwd: scope.cwd,
    projectTrusted: false,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
  });

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● hello (will install)\n\nReconcile pending: 1 success" + APPLY_TRAILER,
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("AAP-02 / D-PG10-25: an autoapply load hands the apply step its MCP load step", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-mcp");
  await writeUnder(scope.user.baseConfigJsonPath, JSON.stringify({ autoapply: true }));
  const mcpLoadStep: McpLoadStep = () => Promise.resolve();
  const { loadReconcile: autoLoad, applied } = recordingLoad();
  const { ctx, verifyBoundary } = createNotificationBoundary(0);

  // act
  await autoLoad({
    ctx,
    run: runWithNothingLoaded(),
    cwd: scope.cwd,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    mcpLoadStep,
  });

  // assert
  assert.equal(applied.length, 1);
  assert.equal(applied[0]?.mcpLoadStep, mcpLoadStep);
  verifyBoundary();
});

test("AAP-03 / NFR-2: an apply step that throws is reported as aborted, then the load prints the pending block", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-throws");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, true),
  );
  const before = await scopeFiles(scope.project);
  const throwingLoad = createLoadReconcile({ loadState }, () =>
    Promise.reject(new Error("the pass ended")),
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await throwingLoad({
    ctx,
    run: runWithNothingLoaded(),
    cwd: scope.cwd,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
  });

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "reconcile aborted: the pass ended", severity: "error" },
    {
      message:
        "● mp [project]\n  ● hello (will install)\n\nReconcile pending: 1 success" + APPLY_TRAILER,
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("AAP-03 / NFR-2: a refused abort notice still lets the read-only pass run", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-abort-refused");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, {}, true),
  );
  const before = await scopeFiles(scope.project);
  const throwingLoad = createLoadReconcile({ loadState }, () =>
    Promise.reject(new Error("the pass ended")),
  );
  const attempted: string[] = [];
  const ctx: LoadReconcileOptions["ctx"] = {
    mode: "tui",
    hasUI: true,
    ui: {
      notify: (message: string): never => {
        attempted.push(message);
        throw new Error("host notification refused");
      },
    },
  };

  // act
  await throwingLoad({
    ctx,
    run: runWithNothingLoaded(),
    cwd: scope.cwd,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
  });

  // assert
  assert.deepStrictEqual(attempted, ["reconcile aborted: the pass ended"]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
});

test("AAP-01 / D-03: a config that turns autoapply on beside an invalid config keeps the load read-only", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "autoapply-invalid");
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, true),
  );
  await writeUnder(scope.user.baseConfigJsonPath, JSON.stringify({ autoapply: "yes" }));
  const before = await scopeFiles(scope.project);
  const { loadReconcile: autoLoad, applied } = recordingLoad();
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await autoLoad({
    ctx,
    run: runWithNothingLoaded(),
    cwd: scope.cwd,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
  });

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n" +
        "\n" +
        "⊘ claude-plugins.json [user] (failed) {invalid manifest}\n" +
        "  ⊘ claude-plugins.json (failed) {invalid manifest}\n" +
        "    cause: schema validation failed: /autoapply: must be boolean\n" +
        "\n" +
        "● mp [project]\n" +
        "  ● hello (will install)\n" +
        "\n" +
        "Reconcile pending: 2 failures, 1 success" +
        APPLY_TRAILER,
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

/** MGRT-02: one load in a project Pi trusts, with a fresh run, routing owner and cache. */
function trustedLoadOptions(
  ctx: LoadReconcileOptions["ctx"],
  cwd: string,
  mcpLoadStep?: McpLoadStep,
): LoadReconcileOptions {
  return {
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    projectTrusted: true,
    scopeRoots: DISTINCT,
    workflowDirs: DISTINCT,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    completionCache: createCompletionCache(),
    ...(mcpLoadStep !== undefined && { mcpLoadStep }),
  };
}

/**
 * MGRT-02: a project scope whose base config declares the uninstalled
 * `hello@mp` and sets `autoapply` (left out of the file when undefined).
 */
async function createHelloScope(
  t: TestContext,
  label: string,
  autoapply: boolean | undefined,
): Promise<LoadScope> {
  const scope = await createLoadScope(t, label);
  await seedInstalled(scope, scope.project, {}, ["hello"]);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaringAutoapply(scope.marketplaceRoot, { "hello@mp": {} }, autoapply),
  );
  return scope;
}

/** D-PG10-25: an MCP load step that records the scope of each call and writes nothing. */
function recordingStep(): {
  readonly mcpLoadStep: McpLoadStep;
  readonly ran: Scope[];
} {
  const ran: Scope[] = [];
  return {
    mcpLoadStep: (input) => {
      ran.push(input.scope);
      return Promise.resolve();
    },
    ran,
  };
}

const PENDING_HELLO = {
  message:
    "● mp [project]\n  ● hello (will install)\n\nReconcile pending: 1 success" + APPLY_TRAILER,
} as const;

test("MGRT-02 / D-MB-12: in a pi-subagents background child, autoapply runs no apply step and the load prints pending's block", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "child-autoapply", true);
  const before = await scopeFiles(scope.project);
  const { loadReconcile: childLoad, applied } = recordingLoad({ PI_SUBAGENT_CHILD: "1" });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await childLoad(trustedLoadOptions(ctx, scope.cwd));

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [PENDING_HELLO]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("MGRT-02 / D-MB-12: in a pi-subagents background child, the load runs no injected MCP load step", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "child-mcp-load-step", undefined);
  const { mcpLoadStep, ran } = recordingStep();
  const { loadReconcile: childLoad, applied } = recordingLoad({ PI_SUBAGENT_CHILD: "1" });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await childLoad(trustedLoadOptions(ctx, scope.cwd, mcpLoadStep));

  // assert
  assert.deepStrictEqual(ran, []);
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [PENDING_HELLO]);
  verifyBoundary();
});

test("MGRT-02 / D-MB-12: outside a pi-subagents background child, the load runs the MCP load step for each readable scope", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "parent-mcp-load-step", undefined);
  const { mcpLoadStep, ran } = recordingStep();
  const { loadReconcile: parentLoad } = recordingLoad({});
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await parentLoad(trustedLoadOptions(ctx, scope.cwd, mcpLoadStep));

  // assert
  assert.deepStrictEqual(ran, ["project", "user"]);
  assert.deepStrictEqual(notifications, [PENDING_HELLO]);
  verifyBoundary();
});

test("D-PO1-06: in a project Pi does not trust, the MCP load step runs for the user scope only and the load still reports the project", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "untrusted-mcp-load-step", undefined);
  const { mcpLoadStep, ran } = recordingStep();
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await loadReconcile({
    ...trustedLoadOptions(ctx, scope.cwd, mcpLoadStep),
    projectTrusted: false,
  });

  // assert
  assert.deepStrictEqual(ran, ["user"]);
  assert.deepStrictEqual(notifications, [PENDING_HELLO]);
  verifyBoundary();
});

test("MGRT-02 / NFR-2: a child marker set after the load step was created makes the next load a child load", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "child-late-marker", true);
  const env: Record<string, string | undefined> = {};
  const { loadReconcile: lateLoad, applied } = recordingLoad(env);
  env["PI_SUBAGENT_CHILD"] = "1";
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await lateLoad(trustedLoadOptions(ctx, scope.cwd));

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [PENDING_HELLO]);
  verifyBoundary();
});

test('MGRT-02 / AAP-02: PI_SUBAGENT_CHILD "0" leaves autoapply running the apply step', async (t) => {
  // arrange
  const scope = await createHelloScope(t, "child-marker-zero", true);
  const { loadReconcile: parentLoad, applied } = recordingLoad({ PI_SUBAGENT_CHILD: "0" });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(0);

  // act
  await parentLoad(trustedLoadOptions(ctx, scope.cwd));

  // assert
  assert.deepStrictEqual(
    applied.map((opts) => opts.cwd),
    [scope.cwd],
  );
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
});

/** The files of each scope in `scopes`, read in order. */
function filesOf(cwd: string, scopes: readonly Scope[]): Promise<readonly unknown[]> {
  return Promise.all(scopes.map((scope) => scopeFiles(locationsFor(scope, cwd))));
}

for (const { title, skipped, projectTrusted, appliedScopes, emitted } of [
  {
    title:
      "in a trusted project, a project scope of another generation leaves the apply step the user scope",
    skipped: ["project"],
    projectTrusted: true,
    appliedScopes: ["user"],
    emitted: [generationWarning("project")],
  },
  {
    title:
      "in a trusted project, a user scope of another generation leaves the apply step the project scope",
    skipped: ["user"],
    projectTrusted: true,
    appliedScopes: ["project"],
    emitted: [generationWarning("user")],
  },
  {
    title: "in a trusted project, two scopes of another generation leave no apply step",
    skipped: ["project", "user"],
    projectTrusted: true,
    appliedScopes: [],
    emitted: [
      generationWarning("project", "/claude:plugin reset --keep-data"),
      generationWarning("user"),
    ],
  },
  {
    title:
      "in a project Pi does not trust, a user scope of another generation leaves no apply step and the project's pending block",
    skipped: ["user"],
    projectTrusted: false,
    appliedScopes: [],
    emitted: [generationWarning("user"), pendingHello("project")],
  },
] satisfies ReadonlyArray<{
  readonly title: string;
  readonly skipped: readonly Scope[];
  readonly projectTrusted: boolean;
  readonly appliedScopes: readonly Scope[];
  readonly emitted: readonly { message: string; severity?: "warning" }[];
}>) {
  test(`GEN-02 / AAP-02 / D-LOC-01: ${title}`, async (t) => {
    // arrange
    const scope = await createSkippedScope(t, `autoapply-${skipped.join("-")}`, skipped, true);
    const before = await filesOf(scope.cwd, skipped);
    const { loadReconcile: autoLoad, applied } = recordingLoad();
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(emitted.length);

    // act
    await autoLoad({ ...trustedLoadOptions(ctx, scope.cwd), projectTrusted });

    // assert
    assert.deepStrictEqual(
      applied.map((opts) => opts.scope),
      appliedScopes,
    );
    assert.deepStrictEqual(notifications, emitted);
    assert.deepStrictEqual(await filesOf(scope.cwd, skipped), before);
    verifyBoundary();
  });
}

test("GEN-02 / AAP-03: an apply step that throws leaves the read-only pass every scope but the one of another generation", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "autoapply-throws-generation", ["project"], true);
  const before = await scopeFiles(scope.project);
  const throwingLoad = createLoadReconcile({ loadState }, () =>
    Promise.reject(new Error("the pass ended")),
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);

  // act
  await throwingLoad(trustedLoadOptions(ctx, scope.cwd));

  // assert
  assert.deepStrictEqual(notifications, [
    generationWarning("project"),
    { message: "reconcile aborted: the pass ended", severity: "error" },
    pendingHello("user"),
  ]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("GEN-02 / MGRT-02: a pi-subagents background child warns for a scope of another generation and reads only the other scope", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "child-generation", ["project"], true);
  const before = await scopeFiles(scope.project);
  const { mcpLoadStep, ran } = recordingStep();
  const { loadReconcile: childLoad, applied } = recordingLoad({ PI_SUBAGENT_CHILD: "1" });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await childLoad(trustedLoadOptions(ctx, scope.cwd, mcpLoadStep));

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(ran, []);
  assert.deepStrictEqual(notifications, [generationWarning("project"), pendingHello("user")]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

test("GEN-02: two scopes of another generation are two warnings, project first, the project one naming the reset of both scopes, and no pending block (D-NBC-01)", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "both-generations", ["project", "user"]);
  const before = await filesOf(scope.cwd, ["project", "user"]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await load({ ctx, cwd: scope.cwd });

  // assert
  assert.deepStrictEqual(notifications, [
    generationWarning("project", "/claude:plugin reset --keep-data"),
    generationWarning("user"),
  ]);
  assert.deepStrictEqual(await filesOf(scope.cwd, ["project", "user"]), before);
  verifyBoundary();
});

/** ISO-04: the one warning a load sends while the two scope roots share, or may share, one store. */
function scopeRootsWarning(relation: "shared" | "uncertain"): {
  message: string;
  severity: "warning";
} {
  return { message: scopeRootsSharedText(relation), severity: "warning" };
}

for (const { title, relation, scopeRoots, projectTrusted } of [
  {
    title: "a shared store in a project Pi trusts",
    relation: "shared",
    scopeRoots: { kind: "shared" },
    projectTrusted: true,
  },
  {
    title: "a shared store in a project Pi does not trust",
    relation: "shared",
    scopeRoots: { kind: "shared" },
    projectTrusted: false,
  },
  {
    title: "a store that may be shared",
    relation: "uncertain",
    scopeRoots: { kind: "uncertain", reason: "user scope root: ELOOP" },
    projectTrusted: true,
  },
] satisfies ReadonlyArray<{
  readonly title: string;
  readonly relation: "shared" | "uncertain";
  readonly scopeRoots: ScopeRootsRelation;
  readonly projectTrusted: boolean;
}>) {
  test(`ISO-04: ${title} warns first, reads only the user scope, and runs no apply step or MCP load step, with autoapply on`, async (t) => {
    // arrange
    const scope = await createSkippedScope(t, `scope-roots-${relation}`, [], true);
    const before = await filesOf(scope.cwd, ["project", "user"]);
    const { mcpLoadStep, ran } = recordingStep();
    const { loadReconcile: autoLoad, applied } = recordingLoad({});
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

    // act
    await autoLoad({
      ...trustedLoadOptions(ctx, scope.cwd, mcpLoadStep),
      projectTrusted,
      scopeRoots,
    });

    // assert
    assert.deepStrictEqual(applied, []);
    assert.deepStrictEqual(ran, []);
    assert.deepStrictEqual(notifications, [scopeRootsWarning(relation), pendingHello("user")]);
    assert.deepStrictEqual(await filesOf(scope.cwd, ["project", "user"]), before);
    verifyBoundary();
  });
}

test("ISO-04 / GEN-02: a shared store whose user scope is of another generation gets the scope-roots warning, then the user scope's generation warning, and no pending block", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "scope-roots-generation", ["user"], true);
  const before = await filesOf(scope.cwd, ["project", "user"]);
  const { loadReconcile: autoLoad, applied } = recordingLoad({});
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await autoLoad({ ...trustedLoadOptions(ctx, scope.cwd), scopeRoots: { kind: "shared" } });

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [scopeRootsWarning("shared"), generationWarning("user")]);
  assert.deepStrictEqual(await filesOf(scope.cwd, ["project", "user"]), before);
  verifyBoundary();
});

test("ISO-04 / GEN-02: a shared store reads no generation of the project scope, so a project state.json of another generation gets no warning", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "scope-roots-project-generation", ["project"], true);
  const before = await filesOf(scope.cwd, ["project", "user"]);
  const { loadReconcile: autoLoad, applied } = recordingLoad({});
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);

  // act
  await autoLoad({ ...trustedLoadOptions(ctx, scope.cwd), scopeRoots: { kind: "shared" } });

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(notifications, [scopeRootsWarning("shared"), pendingHello("user")]);
  assert.deepStrictEqual(await filesOf(scope.cwd, ["project", "user"]), before);
  verifyBoundary();
});

test("ISO-04 / NFR-2: a refused scope-roots warning is debug-logged and the read-only pass still runs", async (t) => {
  // arrange
  const scope = await createSkippedScope(t, "scope-roots-refused", [], true);
  const logged = captureDebugLog(t);
  const attempted: string[] = [];
  const ctx: LoadReconcileOptions["ctx"] = {
    mode: "tui",
    hasUI: true,
    ui: {
      notify: (message: string): void => {
        attempted.push(message);
        if (attempted.length === 1) {
          throw new Error("host notification refused");
        }
      },
    },
  };
  const { loadReconcile: autoLoad, applied } = recordingLoad({});

  // act
  await autoLoad({ ...trustedLoadOptions(ctx, scope.cwd), scopeRoots: { kind: "shared" } });

  // assert
  assert.deepStrictEqual(applied, []);
  assert.deepStrictEqual(attempted, [
    scopeRootsWarning("shared").message,
    pendingHello("user").message,
  ]);
  assert.deepStrictEqual(
    logged.filter((line) => line.includes("scope-roots")),
    ["[env] scope-roots notify failed: host notification refused"],
  );
});

/** WISO-05: the one warning a load sends while `demo@mp` and `tools@mp` keep workflows in a folder that is, or may be, the user's. */
const WORKFLOW_FOLDER_WARNINGS = {
  shared: {
    message:
      "project workflows show in every project: this project's .pi/workflows folder is your user workflow folder, " +
      "and these project plugins keep workflows there: demo@mp, tools@mp. " +
      "To fix it, uninstall them at project scope and install them at user scope.",
    severity: "warning",
  },
  uncertain: {
    message:
      "project workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder, " +
      "and these project plugins keep workflows there: demo@mp, tools@mp. " +
      "To fix it, uninstall them at project scope and install them at user scope.",
    severity: "warning",
  },
} as const;

const PLACING = { kind: "read", plugins: ["demo@mp", "tools@mp"] } as const;

for (const workflowDirs of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project workflow folder: ELOOP" },
] as const satisfies readonly DirectoryRelation[]) {
  test(`WISO-05: warns once after the generation warnings and before the pending block when the relation of the workflow folders is ${workflowDirs.kind}, and changes nothing`, async (t) => {
    // arrange
    const scope = await createSkippedScope(t, `workflow-dirs-${workflowDirs.kind}`, ["user"]);
    const before = await filesOf(scope.cwd, ["project", "user"]);
    const readPlacing = mock<ReadPlacing>({ exactParams: true, name: "read placing" });
    when(() => readPlacing(scope.cwd, "user")).thenResolve(PLACING);
    const { loadReconcile: warningLoad } = recordingLoad({}, readPlacing);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);

    // act
    await warningLoad({ ...trustedLoadOptions(ctx, scope.cwd), workflowDirs });

    // assert
    assert.deepStrictEqual(notifications, [
      generationWarning("user"),
      WORKFLOW_FOLDER_WARNINGS[workflowDirs.kind],
      pendingHello("project"),
    ]);
    assert.deepStrictEqual(await filesOf(scope.cwd, ["project", "user"]), before);
    verify(readPlacing);
    verifyBoundary();
  });
}

test("WISO-05 / AAP-02: warns before the apply step of an autoapply load", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "workflow-dirs-autoapply", true);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const sentBeforeApply: unknown[] = [];
  const autoLoad = createLoadReconcile(
    { loadState },
    () => {
      sentBeforeApply.push([...notifications]);
      return Promise.resolve();
    },
    {},
    () => Promise.resolve(PLACING),
  );

  // act
  await autoLoad({ ...trustedLoadOptions(ctx, scope.cwd), workflowDirs: { kind: "shared" } });

  // assert
  assert.deepStrictEqual(sentBeforeApply, [[WORKFLOW_FOLDER_WARNINGS.shared]]);
  verifyBoundary();
});

for (const { title, placing } of [
  { title: "no project plugin keeps a workflow", placing: { kind: "read", plugins: [] } },
  { title: "the project's records cannot be read", placing: { kind: "unreadable" } },
] satisfies ReadonlyArray<{ readonly title: string; readonly placing: PlacingPlugins }>) {
  test(`WISO-05: sends no workflow folder warning when ${title}`, async (t) => {
    // arrange
    const scope = await createHelloScope(t, "workflow-dirs-no-plugins", undefined);
    const readPlacing = mock<ReadPlacing>({ exactParams: true, name: "read placing" });
    when(() => readPlacing(scope.cwd, "user")).thenResolve(placing);
    const { loadReconcile: silentLoad } = recordingLoad({}, readPlacing);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    await silentLoad({ ...trustedLoadOptions(ctx, scope.cwd), workflowDirs: { kind: "shared" } });

    // assert
    assert.deepStrictEqual(notifications, [PENDING_HELLO]);
    verify(readPlacing);
    verifyBoundary();
  });
}

/** WISO-05: the pending block of a project and a user scope that both declare the uninstalled `hello@mp`. */
const PENDING_HELLO_BOTH = {
  message:
    "● mp [project]\n  ● hello (will install)\n\n" +
    "● mp [user]\n  ● hello (will install)\n\nReconcile pending: 2 successes" +
    APPLY_TRAILER,
} as const;

for (const { title, env, skipped, changed, expected } of [
  {
    title: "the workflow folders are distinct",
    env: {},
    skipped: [],
    changed: { workflowDirs: DISTINCT },
    expected: [PENDING_HELLO_BOTH],
  },
  {
    title: "Pi does not trust the project",
    env: {},
    skipped: [],
    changed: { projectTrusted: false },
    expected: [PENDING_HELLO_BOTH],
  },
  {
    title: "the load skips the project scope for its generation",
    env: {},
    skipped: ["project"],
    changed: {},
    expected: [generationWarning("project"), pendingHello("user")],
  },
  {
    title: "Pi is a pi-subagents background child",
    env: { PI_SUBAGENT_CHILD: "1" },
    skipped: [],
    changed: {},
    expected: [PENDING_HELLO_BOTH],
  },
  {
    title: "the scope roots share one store",
    env: {},
    skipped: [],
    changed: { scopeRoots: { kind: "shared" } },
    expected: [scopeRootsWarning("shared"), pendingHello("user")],
  },
] satisfies ReadonlyArray<{
  readonly title: string;
  readonly env: SubagentChildEnv;
  readonly skipped: readonly Scope[];
  readonly changed: Partial<LoadReconcileOptions>;
  readonly expected: ReadonlyArray<{ readonly message: string; readonly severity?: "warning" }>;
}>) {
  test(`WISO-05 / D-SI-02: reads no placing plugins and sends no workflow folder warning when ${title}`, async (t) => {
    // arrange
    const scope = await createSkippedScope(t, "workflow-dirs-silent", skipped);
    const readPlacing = mock<ReadPlacing>({ exactParams: true, name: "read placing" });
    const { loadReconcile: silentLoad } = recordingLoad(env, readPlacing);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(expected.length);

    // act
    await silentLoad({
      ...trustedLoadOptions(ctx, scope.cwd),
      workflowDirs: { kind: "shared" },
      ...changed,
    });

    // assert
    assert.deepStrictEqual(notifications, expected);
    verify(readPlacing);
    verifyBoundary();
  });
}

test("WISO-05 / NFR-2: a refused workflow folder warning is debug-logged and the load continues", async (t) => {
  // arrange
  const scope = await createHelloScope(t, "workflow-dirs-refused", undefined);
  const logged = captureDebugLog(t);
  const attempted: string[] = [];
  const ctx: LoadReconcileOptions["ctx"] = {
    mode: "tui",
    hasUI: true,
    ui: {
      notify: (message: string): void => {
        attempted.push(message);
        if (attempted.length === 1) {
          throw new Error("host notification refused");
        }
      },
    },
  };
  const { loadReconcile: refusedLoad } = recordingLoad({}, () => Promise.resolve(PLACING));

  // act
  await refusedLoad({ ...trustedLoadOptions(ctx, scope.cwd), workflowDirs: { kind: "shared" } });

  // assert
  assert.deepStrictEqual(attempted, [
    WORKFLOW_FOLDER_WARNINGS.shared.message,
    PENDING_HELLO.message,
  ]);
  assert.deepStrictEqual(
    logged.filter((line) => line.includes("workflow-folder")),
    ["[env] workflow-folder notify failed: host notification refused"],
  );
});

test("WISO-05: names the enabled project plugins with workflows from the project's records by default", async (t) => {
  // arrange
  const scope = await createLoadScope(t, "workflow-dirs-default-reader");
  await seedInstalled(
    scope,
    scope.project,
    { tools: {}, demo: {}, plain: {}, paused: { enabled: false } },
    ["demo", "paused", "plain", "tools"],
  );
  const seeded = await loadState(scope.project.extensionRoot);
  for (const name of ["tools", "demo", "paused"]) {
    const record = seeded.marketplaces["mp"]?.plugins[name];
    assert.ok(record !== undefined);
    record.resources.workflows = [`${name}:hello`];
  }

  await saveState(scope.project.extensionRoot, seeded);
  await writeUnder(
    scope.project.baseConfigJsonPath,
    declaring(scope.marketplaceRoot, {
      "demo@mp": {},
      "paused@mp": { enabled: false },
      "plain@mp": {},
      "tools@mp": {},
    }),
  );
  const before = await scopeFiles(scope.project);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await loadReconcile({
    ...trustedLoadOptions(ctx, scope.cwd),
    workflowDirs: { kind: "shared" },
  });

  // assert
  assert.deepStrictEqual(notifications, [WORKFLOW_FOLDER_WARNINGS.shared]);
  assert.deepStrictEqual(await scopeFiles(scope.project), before);
  verifyBoundary();
});

for (const autoapply of [true, false]) {
  test(`a load with autoapply=${autoapply} leaves both files to the apply step for a disabled rename`, async (t) => {
    // arrange
    const scope = await createLoadScope(t, "load-rename");
    const { marketplaceRoot, project, cwd } = scope;
    await seedInstalled(scope, project, { hello: { enabled: false } }, ["next"]);
    await writeUnder(
      path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [{ name: "next", source: "./plugins/next" }],
        renames: { hello: "next" },
      }),
    );
    await writeUnder(
      project.baseConfigJsonPath,
      declaringAutoapply(marketplaceRoot, { "hello@mp": { enabled: false } }, autoapply),
    );
    const local = declaring(marketplaceRoot, { "hello@mp": { enabled: false } });
    await writeUnder(project.localConfigJsonPath, local);
    const before = await scopeFiles(project);
    const { loadReconcile, applied } = recordingLoad();
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(autoapply ? 0 : 1);

    // act
    await loadReconcile({
      ctx,
      cwd,
      run: runWithNothingLoaded(),
      projectTrusted: true,
      scopeRoots: DISTINCT,
      workflowDirs: DISTINCT,
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      completionCache: createCompletionCache(),
    });

    // assert
    assert.equal(applied.length, autoapply ? 1 : 0);
    assert.deepEqual(
      notifications,
      autoapply
        ? []
        : [
            {
              message:
                '● mp [project]\n  ● next (will install)\n  ○ hello v1.0.0 (will uninstall) {renamed}\n    cause: renamed to "next" in the marketplace "mp"\n\nReconcile pending: 2 successes' +
                APPLY_TRAILER,
            },
          ],
    );
    assert.deepEqual(await scopeFiles(project), before);
    assert.equal(await readFile(project.localConfigJsonPath, "utf8"), local);
    verifyBoundary();
  });
}

for (const [mode, timeout, limited] of [
  ["json", "100", true],
  ["tui", "100", false],
  ["print", "0", false],
  ["rpc", "2147483648", false],
] as const) {
  test(
    "autoapply in " +
      mode +
      " with timeout " +
      timeout +
      (limited ? " sets a marketplace deadline" : " has no deadline"),
    async (t) => {
      // arrange
      const scope = await createHelloScope(t, "sync", true);
      const { loadReconcile: loadPlugins, applied } = recordingLoad({
        CLAUDE_CODE_SYNC_PLUGIN_INSTALL: "1",
        CLAUDE_CODE_SYNC_PLUGIN_INSTALL_TIMEOUT_MS: timeout,
      });
      const { ctx } = createNotificationBoundary(0);
      const options = trustedLoadOptions({ ...ctx, mode }, scope.cwd);

      // act
      await loadPlugins(options);

      // assert
      assert.equal(applied.length, 1);
      assert.equal(applied[0]?.marketplaceSignal instanceof AbortSignal, limited);
    },
  );
}
