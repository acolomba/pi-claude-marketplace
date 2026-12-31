import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  materializeLatestVersion,
  recordCandidate,
  reportedStagingWarnings,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/materialize-latest.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { WorkflowTargetOccupiedError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { discoveryWarning } from "../../../extensions/pi-claude-marketplace/shared/staging-warnings.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { CloneTransport } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { CandidateReport } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/materialize-latest.ts";
import type { PackageInstallOps } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/package-install.ts";
import type { MaterializationPolicy } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type {
  ThreePhaseArgsBase,
  UpdateDependencySettler,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts";
import type {
  RevisionMove,
  UpdateDependencyRow,
} from "../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { TestContext } from "node:test";

type PluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];

const UPDATE_POLICY = {
  refreshSource: true,
  skipSameRevision: true,
  overwrite: false,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;

function recordedPlugin(version: string, pluginRoot: string): PluginRecord {
  return {
    version,
    resolvedSource: pluginRoot,
    compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
    resources: {
      skills: ["hello-tool"],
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
  };
}

/**
 * Seeds a path marketplace `mp` offering `hello` at `offered`, and a record
 * of `hello` at `recorded` whose `resolvedSource` is the real plugin root.
 */
async function seedRecordedPlugin(
  t: TestContext,
  versions: { readonly recorded: string; readonly offered: string },
  placement: "outside" | "contained" = "outside",
): Promise<{ readonly base: ThreePhaseArgsBase; readonly pluginRoot: string }> {
  const { cwd } = await createHermeticEnvironment(t, "materialize-latest-");
  const locations = locationsFor("project", cwd);
  const marketplaceRoot =
    placement === "outside"
      ? path.join(cwd, "mp-src")
      : path.join(locations.extensionRoot, "sources", "mp");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, "skills", "tool"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: versions.offered }),
  );
  await writeFile(path.join(pluginRoot, "skills", "tool", "SKILL.md"), "---\nname: tool\n---\n");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: [{ name: "hello", source: "./plugins/hello" }],
  });
  await writeFile(manifestPath, catalog);
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource("./mp-src"),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: catalog,
        plugins: { hello: recordedPlugin(versions.recorded, pluginRoot) },
      },
    },
  });
  return {
    pluginRoot,
    base: {
      plugin: "hello",
      marketplace: "mp",
      scope: "project",
      cwd,
      locations,
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      completionCache: createCompletionCache(),
      env: {},
      cleanupClones: () => Promise.resolve(),
      mcpImplementation: "none",
    },
  };
}

test("returns the unchanged verdict for the recorded revision in direct mode", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.0.0" });
  const stateBefore = await readFile(base.locations.stateJsonPath, "utf8");
  const ctx: NotificationContext = {
    mode: "tui",
    hasUI: true,
    ui: { notify: () => assert.fail("the unchanged verdict notifies nothing") },
  };

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: false,
      ctx,
      run: runWithNothingLoaded(),
      cardinality: "single",
      notifyPhaseFailure: () => assert.fail("the unchanged verdict stages nothing"),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.0.0",
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  });
  assert.strictEqual(await readFile(base.locations.stateJsonPath, "utf8"), stateBefore);
});

test("swaps the offered version in and records it in cascade mode", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });

  // act
  const outcome = await materializeLatestVersion({ ...base, cascade: true }, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.1.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  });
  const state = await loadState(base.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, {
    ...recordedPlugin("1.1.0", pluginRoot),
    compatibilityBasis: "neutral",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    userConfig: null,
    updatedAt: "2026-01-02T00:00:00.001Z",
  });
});

test("REI-01: a policy that does not skip the recorded revision restores its deleted skill", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.0.0" });
  const reinstallPolicy = {
    refreshSource: false,
    skipSameRevision: false,
    overwrite: true,
    searchReleaseTags: true,
  } satisfies MaterializationPolicy;

  // act
  const outcome = await materializeLatestVersion({ ...base, cascade: true }, reinstallPolicy);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  });
  assert.strictEqual(
    await readFile(path.join(base.locations.skillsTargetDir, "hello-tool", "SKILL.md"), "utf8"),
    '---\nname: hello-tool\ndescription: "Plugin skill"\n' +
      `pi-claude-marketplace: {"names":["hello:tool","tool"],"pluginRoot":"${pluginRoot}","pluginData":"${path.join(base.locations.extensionRoot, "data", "mp", "hello")}","preload":false}\n` +
      "---\n",
  );
  const state = await loadState(base.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, {
    ...recordedPlugin("1.0.0", pluginRoot),
    compatibilityBasis: "neutral",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    userConfig: null,
    updatedAt: "2026-01-02T00:00:00.001Z",
  });
});

test("UPR-03: reports the derived candidate's revisions once before the swap", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const reported: RevisionMove[] = [];

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      onCandidate: (move) => {
        reported.push(move);
      },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "updated");
  assert.deepStrictEqual(reported, [{ fromVersion: "1.0.0", toVersion: "1.1.0" }]);
});

test("UPR-03: reports no candidate for a verdict the preflight returns", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.0.0" });
  const reported: RevisionMove[] = [];

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      onCandidate: (move) => {
        reported.push(move);
      },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "unchanged");
  assert.deepStrictEqual(reported, []);
});

test("UPR-03: a candidate report holds the whole move once the runner derived a candidate", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const report: CandidateReport = {};

  // act
  await materializeLatestVersion(
    { ...base, cascade: true, ...recordCandidate(report) },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(report, { move: { fromVersion: "1.0.0", toVersion: "1.1.0" } });
});

test("UPR-03: a candidate report holds the installed version when no candidate was derived", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.0.0" });
  const report: CandidateReport = {};

  // act
  await materializeLatestVersion(
    { ...base, cascade: true, ...recordCandidate(report) },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(report, { move: { fromVersion: "1.0.0" } });
});

/**
 * D-PL1-14: give the offered `hello` a second skill whose generated name
 * collides with `tool`'s, and return the discovery warning its prepare yields.
 */
async function seedCollidingSkill(pluginRoot: string) {
  const skillsDir = path.join(pluginRoot, "skills");
  await mkdir(path.join(skillsDir, "hello-tool"), { recursive: true });
  await writeFile(path.join(skillsDir, "hello-tool", "SKILL.md"), "---\nname: tool\n---\n");
  return {
    kind: "discovery",
    message: `skill source "tool" in "${skillsDir}" elides to generated name "hello-tool", already produced by skill source "hello-tool"; ignoring duplicate.`,
  };
}

test("D-PL1-14: a candidate report holds the warnings the swap reported", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const warning = await seedCollidingSkill(pluginRoot);
  const report: CandidateReport = {};

  // act
  await materializeLatestVersion(
    { ...base, cascade: true, ...recordCandidate(report) },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(report, {
    move: { fromVersion: "1.0.0", toVersion: "1.1.0" },
    stagingWarnings: [warning],
  });
});

test("D-PL1-14: reported warnings preserve the absent and present outcome shapes", () => {
  // arrange
  const warning = discoveryWarning("duplicate skill");

  // act
  const absentOutcome = reportedStagingWarnings({});
  const presentOutcome = reportedStagingWarnings({ stagingWarnings: [warning] });

  // assert
  assert.deepStrictEqual(absentOutcome, {});
  assert.deepStrictEqual(presentOutcome, { stagingWarnings: [warning] });
});

const ZCORE_ROW = {
  status: "installed",
  name: "zcore@mp",
  dependencies: [],
  version: "1.0.0",
  severity: "info",
  needsReload: true,
} satisfies UpdateDependencyRow;

test("UPD-DEP-D1: settles the new version's dependencies before the swap and reports their rows", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const settledFor: string[] = [];
  const settleDependencies: UpdateDependencySettler = async (args) => {
    settledFor.push(args.plugin);
    const state = await loadState(base.locations.extensionRoot);
    settledFor.push(state.marketplaces.mp?.plugins.hello?.version ?? "");
    return { kind: "settled", rows: [ZCORE_ROW] };
  };

  // act
  const outcome = await materializeLatestVersion(
    { ...base, cascade: true, settleDependencies },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.1.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
    dependencyRows: [ZCORE_ROW],
  });
  assert.deepStrictEqual(settledFor, ["hello", "1.0.0"]);
});

test("UPD-DEP-D1: an update whose dependencies changed nothing reports no dependency rows", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () => Promise.resolve({ kind: "settled", rows: [] }),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "updated");
  assert.strictEqual(Object.hasOwn(outcome, "dependencyRows"), false);
});

test("UPD-DEP-D1: a refused dependency closure fails the update and keeps the installed version", async (t) => {
  // arrange
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const refusal = {
    status: "failed",
    name: "zcore@mp",
    reasons: ["already installed", "version conflict"],
    severity: "error",
  } satisfies UpdateDependencyRow;

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () =>
        Promise.resolve({ kind: "refused", rows: [refusal], cause: new Error("zcore refused") }),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ["zcore refused"],
    reasons: ["dependency failed"],
    dependencyRows: [refusal],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
  const state = await loadState(base.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, recordedPlugin("1.0.0", pluginRoot));
});

test("UPD-DEP-D1: a disabled record's update settles no dependencies", async (t) => {
  // arrange
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const state = await loadState(base.locations.extensionRoot);
  const marketplace = state.marketplaces.mp;
  assert.ok(marketplace !== undefined);
  marketplace.plugins.hello = { ...recordedPlugin("1.0.0", pluginRoot), enabled: false };
  await saveState(base.locations.extensionRoot, state);

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () => assert.fail("a disabled record settles nothing"),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    notes: [],
    reasons: ["already disabled"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("UPD-DEP-D1: a swap that fails after the settle changed the scope reports the dependency rows on its failed row", async (t) => {
  // arrange
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const diskFull = new Error("disk full");

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () => Promise.resolve({ kind: "settled", rows: [ZCORE_ROW] }),
      stateTransaction: { saveState: () => Promise.reject(diskFull) },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(
    outcome.partition === "failed" && [outcome.fromVersion, outcome.cause, outcome.dependencyRows],
    ["1.0.0", diskFull, [ZCORE_ROW]],
  );
  const state = await loadState(base.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, recordedPlugin("1.0.0", pluginRoot));
});

test("D-SI-02: a swap that refuses a workflow name taken during the settle gives the reason on its failed row", async (t) => {
  // arrange: the settle of the dependencies takes the new version's workflow name
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  await mkdir(path.join(pluginRoot, "workflows"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "workflows", "wave.js"),
    'export const meta = { name: "wave", description: "waves" };\n',
  );
  const settleDependencies: UpdateDependencySettler = async ({ locations }) => {
    await mkdir(locations.workflowsSavedDir, { recursive: true });
    await writeFile(path.join(locations.workflowsSavedDir, "hello:wave.json"), "taken");
    return { kind: "settled", rows: [ZCORE_ROW] };
  };

  // act
  const outcome = await materializeLatestVersion(
    { ...base, cascade: true, settleDependencies },
    UPDATE_POLICY,
  );

  // assert
  const refusal = new WorkflowTargetOccupiedError("hello:wave", "unknown");
  assert.deepStrictEqual(
    outcome.partition === "failed" && [outcome.reasons, outcome.cause, outcome.dependencyRows],
    [["workflow name taken"], refusal, [ZCORE_ROW]],
  );
  const state = await loadState(base.locations.extensionRoot);
  assert.deepStrictEqual(state.marketplaces.mp?.plugins.hello, recordedPlugin("1.0.0", pluginRoot));
});

test("D-PL1-14: a swap that fails after the settle carries the warnings it reported and forwards them", async (t) => {
  // arrange
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const warning = await seedCollidingSkill(pluginRoot);
  const diskFull = new Error("disk full");
  const report: CandidateReport = {};

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      ...recordCandidate(report),
      settleDependencies: () => Promise.resolve({ kind: "settled", rows: [ZCORE_ROW] }),
      stateTransaction: { saveState: () => Promise.reject(diskFull) },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ["disk full\n\ncause: disk full"],
    reasons: [],
    cause: diskFull,
    dependencyRows: [ZCORE_ROW],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    stagingWarnings: [warning],
  });
  assert.deepStrictEqual(report.stagingWarnings, [warning]);
});

test("D-PL1-14: a swap that fails after the settle before any prepare carries no warnings", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const report: CandidateReport = {};
  const settleDependencies: UpdateDependencySettler = async (args) => {
    // A later plugin of the scope now owns the name the candidate's skill generates.
    const state = await loadState(args.locations.extensionRoot);
    const mp = state.marketplaces.mp;
    assert.ok(mp !== undefined);
    mp.plugins.other = recordedPlugin("1.0.0", "/nonexistent-other");
    await saveState(args.locations.extensionRoot, state);
    return { kind: "settled", rows: [ZCORE_ROW] };
  };

  // act
  const outcome = await materializeLatestVersion(
    { ...base, cascade: true, ...recordCandidate(report), settleDependencies },
    UPDATE_POLICY,
  );

  // assert
  assert.ok(outcome.partition === "failed");
  assert.deepStrictEqual(
    { stagingWarnings: "stagingWarnings" in outcome, report },
    { stagingWarnings: false, report: { move: { fromVersion: "1.0.0", toVersion: "1.1.0" } } },
  );
});

const SETTLE_NOTICE = {
  kind: "comments-dropped",
  scope: "project",
  file: "mcp.json",
} satisfies McpConfigNotice;
const SWAP_NOTICE = {
  kind: "comments-dropped",
  scope: "project",
  file: "mcp-adapter.json",
} satisfies McpConfigNotice;

test("D-PL1-16: an updated outcome lists the settle's MCP config notices ahead of the swap's own", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  await writeFile(
    path.join(pluginRoot, ".mcp.json"),
    JSON.stringify({ mcpServers: { server1: { command: "node" } } }),
  );
  await mkdir(path.dirname(base.locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(base.locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () =>
        Promise.resolve({ kind: "settled", rows: [ZCORE_ROW], mcpConfigNotices: [SETTLE_NOTICE] }),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.ok(outcome.partition === "updated");
  assert.deepStrictEqual(
    [outcome.dependencyRows, outcome.mcpConfigNotices],
    [[ZCORE_ROW], [SETTLE_NOTICE, SWAP_NOTICE]],
  );
});

test("D-PL10-16: an updated outcome keeps dependency diagnostics separate from its own warnings", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, {
    recorded: "1.0.0",
    offered: "1.1.0",
  });
  const ownWarning = await seedCollidingSkill(pluginRoot);
  const dependencyWarning = discoveryWarning("dependency skill collision");

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () =>
        Promise.resolve({
          kind: "settled",
          rows: [ZCORE_ROW],
          stagingDiagnostics: [
            {
              plugin: "zcore",
              scope: "project",
              verb: "installed",
              warnings: [dependencyWarning],
            },
          ],
        }),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.ok(outcome.partition === "updated");
  assert.deepStrictEqual(
    {
      dependency: outcome.dependencyStagingDiagnostics,
      own: outcome.stagingWarnings,
    },
    {
      dependency: [
        {
          plugin: "zcore",
          scope: "project",
          verb: "installed",
          warnings: [dependencyWarning],
        },
      ],
      own: [ownWarning],
    },
  );
});

test("D-PL1-16: a settle that reports notices and no rows keeps its notices and adds no dependency rows", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () =>
        Promise.resolve({ kind: "settled", rows: [], mcpConfigNotices: [SETTLE_NOTICE] }),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(
    {
      partition: outcome.partition,
      dependencyRows: Object.hasOwn(outcome, "dependencyRows"),
      mcpConfigNotices: "mcpConfigNotices" in outcome ? outcome.mcpConfigNotices : undefined,
    },
    { partition: "updated", dependencyRows: false, mcpConfigNotices: [SETTLE_NOTICE] },
  );
});

test("D-PL1-16: a refused settle's failed outcome carries the notices of the dependencies it installed first", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const cause = new Error("zcore refused");

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () =>
        Promise.resolve({
          kind: "refused",
          rows: [ZCORE_ROW],
          cause,
          mcpConfigNotices: [SETTLE_NOTICE],
        }),
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ["zcore refused"],
    reasons: ["dependency failed"],
    dependencyRows: [ZCORE_ROW],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    mcpConfigNotices: [SETTLE_NOTICE],
  });
});

test("D-PL1-16: a swap that fails after the settle carries the settle's notices", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const diskFull = new Error("disk full");

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      settleDependencies: () =>
        Promise.resolve({ kind: "settled", rows: [ZCORE_ROW], mcpConfigNotices: [SETTLE_NOTICE] }),
      stateTransaction: { saveState: () => Promise.reject(diskFull) },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ["disk full\n\ncause: disk full"],
    reasons: [],
    cause: diskFull,
    dependencyRows: [ZCORE_ROW],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    mcpConfigNotices: [SETTLE_NOTICE],
  });
});

const PKD_DEP_LINK = "https://registry.npmjs.org/pkd-dep/-/pkd-dep-1.0.0.tgz";

async function writePackageFiles(pluginRoot: string): Promise<void> {
  await writeFile(
    path.join(pluginRoot, "package.json"),
    JSON.stringify({ name: "hello", dependencies: { "pkd-dep": "1.0.0" } }),
  );
  await writeFile(
    path.join(pluginRoot, "package-lock.json"),
    JSON.stringify({
      lockfileVersion: 3,
      packages: {
        "": { dependencies: { "pkd-dep": "1.0.0" } },
        "node_modules/pkd-dep": {
          version: "1.0.0",
          resolved: PKD_DEP_LINK,
          integrity: "sha512-AAAA",
        },
      },
    }),
  );
}

// The lockfile npm receives for the plugin's lockfile: the root renamed and
// the fields that decide the install, as two-space JSON.
const REWRITTEN_LOCKFILE = [
  "{",
  '  "name": "plugin-dependencies",',
  '  "version": "0.0.0",',
  '  "lockfileVersion": 3,',
  '  "requires": true,',
  '  "packages": {',
  '    "": {',
  '      "name": "plugin-dependencies",',
  '      "version": "0.0.0",',
  '      "dependencies": {',
  '        "pkd-dep": "1.0.0"',
  "      }",
  "    },",
  '    "node_modules/pkd-dep": {',
  '      "version": "1.0.0",',
  `      "resolved": "${PKD_DEP_LINK}",`,
  '      "integrity": "sha512-AAAA"',
  "    }",
  "  }",
  "}",
  "",
].join("\n");

const PACKAGE_NOTE = `Skipped installing this plugin's dependencies: its folder in the marketplace "mp" is outside the folders this extension manages, so it was not changed. To install them, run "npm ci --ignore-scripts --workspaces=false --no-audit --no-fund" in that folder.`;

test("D-PL9-07: an update whose new version ships a lockfile carries the package note", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  await writePackageFiles(pluginRoot);

  // act
  const outcome = await materializeLatestVersion({ ...base, cascade: true }, UPDATE_POLICY);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.1.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
    stagingWarnings: [discoveryWarning(PACKAGE_NOTE)],
    packageNote: PACKAGE_NOTE,
  });
});

test("D-PL9-07: an update that settled its dependencies carries the package note too", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
  const { base, pluginRoot } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  await writePackageFiles(pluginRoot);
  const settleDependencies: UpdateDependencySettler = () =>
    Promise.resolve({ kind: "settled", rows: [ZCORE_ROW] });

  // act
  const outcome = await materializeLatestVersion(
    { ...base, cascade: true, settleDependencies },
    UPDATE_POLICY,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "updated",
    resourcesChanged: true,
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.1.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
    dependencyRows: [ZCORE_ROW],
    stagingWarnings: [discoveryWarning(PACKAGE_NOTE)],
    packageNote: PACKAGE_NOTE,
  });
});

interface PackageRunLog {
  readonly ops: PackageInstallOps;
  readonly runs: string[];
}

// Stands in for npm: each run installs pkd-dep into the work dir and logs the
// lockfile the work dir received.
function installingPackageOps(): PackageRunLog {
  const runs: string[] = [];
  return {
    runs,
    ops: {
      runPackageManager: async (request) => {
        runs.push(await readFile(path.join(request.cwd, "package-lock.json"), "utf8"));
        await mkdir(path.join(request.cwd, "node_modules", "pkd-dep"), { recursive: true });
        await writeFile(path.join(request.cwd, "node_modules", "pkd-dep", "index.js"), "new");
        return { code: 0, stdout: "", stderr: "", timedOut: false };
      },
      runRegistryQuery: () => assert.fail("a lockfile without http links queries no registry"),
      newWorkDirName: () => "work-1",
    },
  };
}

async function writeInstalledPackages(pluginRoot: string): Promise<void> {
  await writePackageFiles(pluginRoot);
  await mkdir(path.join(pluginRoot, "node_modules", "pkd-dep"), { recursive: true });
  await writeFile(path.join(pluginRoot, "node_modules", "pkd-dep", "index.js"), "old");
}

const REINSTALL_POLICY = {
  refreshSource: false,
  skipSameRevision: false,
  overwrite: true,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;
const REMATERIALIZE_POLICY = {
  ...REINSTALL_POLICY,
  overwrite: false,
  searchReleaseTags: false,
} satisfies MaterializationPolicy;

for (const { verb, policy, offered, installs, runs } of [
  {
    verb: "an update",
    policy: UPDATE_POLICY,
    offered: "1.1.0",
    installs: "new",
    runs: [REWRITTEN_LOCKFILE],
  },
  {
    verb: "a converge",
    policy: { ...UPDATE_POLICY, refreshSource: false, searchReleaseTags: false },
    offered: "1.1.0",
    installs: "new",
    runs: [REWRITTEN_LOCKFILE],
  },
  { verb: "a reinstall", policy: REINSTALL_POLICY, offered: "1.0.0", installs: "old", runs: [] },
  {
    verb: "a reinstall",
    policy: REINSTALL_POLICY,
    offered: "1.1.0",
    installs: "new",
    runs: [REWRITTEN_LOCKFILE],
  },
  {
    verb: "a rematerialize",
    policy: REMATERIALIZE_POLICY,
    offered: "1.0.0",
    installs: "old",
    runs: [],
  },
  {
    verb: "a rematerialize",
    policy: REMATERIALIZE_POLICY,
    offered: "1.1.0",
    installs: "new",
    runs: [REWRITTEN_LOCKFILE],
  },
]) {
  test(`D-PL9-06: ${verb} from 1.0.0 to ${offered} leaves the plugin with the ${installs} node_modules`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
    const { base, pluginRoot } = await seedRecordedPlugin(
      t,
      { recorded: "1.0.0", offered },
      "contained",
    );
    await writeInstalledPackages(pluginRoot);
    const packages = installingPackageOps();

    // act
    const outcome = await materializeLatestVersion(
      { ...base, cascade: true },
      policy,
      packages.ops,
    );

    // assert
    assert.deepStrictEqual(
      [outcome.partition, Object.hasOwn(outcome, "notes")],
      ["updated", false],
    );
    assert.deepStrictEqual(packages.runs, runs);
    assert.strictEqual(
      await readFile(path.join(pluginRoot, "node_modules", "pkd-dep", "index.js"), "utf8"),
      installs,
    );
  });
}

test("D-SG-19: the runner clones the candidate over the transport context its caller carries", async (t) => {
  // arrange
  const { base } = await seedRecordedPlugin(t, { recorded: "1.0.0", offered: "1.1.0" });
  const sha = "8888888888888888888888888888888888888888";
  const state = await loadState(base.locations.extensionRoot);
  const manifestPath = state.marketplaces.mp?.manifestPath;
  assert.ok(manifestPath !== undefined);
  await writeFile(
    manifestPath,
    JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [{ name: "hello", source: { source: "github", repo: "org/repo", sha } }],
    }),
  );
  const unasked = (): Promise<never> => Promise.reject(new Error("no plan is made"));
  const transportContext = createPluginTransportContext({
    env: {},
    platform: "linux",
    ssh: {
      probe: unasked,
      userOverride: unasked,
      urlRewritten: unasked,
      showsDirectGitHub: unasked,
      showsDirectGitHubThroughGit: unasked,
    },
  });
  const transports: Array<CloneTransport | undefined> = [];
  const refuse = (): Promise<never> => Promise.reject(new Error("unexpected clone step"));

  // act
  const outcome = await materializeLatestVersion(
    {
      ...base,
      cascade: true,
      transportContext,
      cloneCacheSeam: {
        resolvePluginPin: () =>
          Promise.resolve({ cloneUrl: "https://github.com/org/repo", pin: sha }),
        materializePluginClone: (args) => {
          transports.push(args.transport);
          return Promise.reject(new Error("the clone stops here"));
        },
        materializeOrRefreshPluginMirror: refuse,
        materializePluginCommitCopy: refuse,
      },
    },
    UPDATE_POLICY,
  );

  // assert
  assert.strictEqual(outcome.partition, "failed");
  assert.deepStrictEqual(
    transports.map((transport) => transport && [transport.notes, transport.subject]),
    [[transportContext.notes, "hello@mp"]],
  );
});
