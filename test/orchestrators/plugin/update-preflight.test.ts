import assert from "node:assert/strict";
import * as fs from "node:fs";
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import lockfile from "proper-lockfile";

import { CLAUDE_CODE_VERSION } from "../../../extensions/pi-claude-marketplace/domain/claude-code-version.ts";
import { recordedVersionSatisfies } from "../../../extensions/pi-claude-marketplace/domain/dependency-range.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  isUpdatePreflightOutcome,
  preparePluginUpdate,
  updateMaterialization,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  CleanupLeakError,
  GitCommandError,
  InvalidGitHubBaseUrlError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { initGitTestCheckout } from "../../platform/git-test-repository.ts";
import { setGitHubBaseUrl } from "../../shared/github-base-url-environment.ts";

import type { ActiveMcpImplementation } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { GitBackedSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import type {
  CloneTransport,
  PluginTransportContext,
} from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type {
  MaterializationPolicy,
  PreparePluginUpdateOptions,
  UpdateCloneCacheSeam,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type { PluginUpdateSkippedOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { GitFailure } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import type { TestContext } from "node:test";

type PluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];

const NEWER_ENGINE = { engines: { "claude-code": ">=99.0.0" } };
const REMOTE_MARKETPLACE = {
  kind: "url",
  raw: "https://example.com/tools.git",
  url: "https://example.com/tools.git",
};

/** `update`'s knobs on the shared runner (D-18-04). */
const UPDATE_POLICY = {
  refreshSource: true,
  skipSameRevision: true,
  overwrite: false,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;

// D-18-04: a caller names its verb's policy; omitting it does not compile.
void (true satisfies undefined extends PreparePluginUpdateOptions["policy"] ? false : true);
// D-P3-11: a caller names its run's MCP implementation; omitting it does not compile.
void (true satisfies undefined extends PreparePluginUpdateOptions["mcpImplementation"]
  ? false
  : true);

const REINSTALL_POLICY = {
  refreshSource: false,
  skipSameRevision: false,
  overwrite: true,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;

/** `apply`'s catalog-move knobs on the shared runner (D-26, D-23). */
const CONVERGE_POLICY = {
  refreshSource: false,
  skipSameRevision: true,
  overwrite: false,
  searchReleaseTags: false,
} satisfies MaterializationPolicy;

/**
 * D-PL2-12: these fixtures record a commit with a copy outside the plugin
 * clones, which the production gate refuses as an unreadable declarer. A case
 * about the refresh itself, not the gate, admits it with this gate.
 */
const ADMITTING_GATE: PreparePluginUpdateOptions["constraintGate"] = () =>
  Promise.resolve({ kind: "unconstrained" });

function installedRecord(version: string, enabled = true): PluginRecord {
  return {
    version,
    resolvedSource: "/previous/plugin",
    compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
    resources: {
      skills: ["hello:tool"],
      prompts: ["hello:deploy"],
      agents: ["hello:bot"],
      mcpServers: ["hello:server"],
      hooks: ["hello"],
      workflows: [],
    },
    enabled,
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

interface SeedOptions {
  readonly contained?: boolean;
  /** A function receives the seeded plugin root, for a record at the candidate's own root. */
  readonly installed?: PluginRecord | ((pluginRoot: string) => PluginRecord);
  readonly declared?: boolean;
  readonly renames?: Record<string, string | null>;
  readonly version?: string;
  readonly source?: unknown;
  readonly marketplaceName?: string;
  readonly marketplaceSource?: unknown;
  readonly pluginJson?: Record<string, unknown>;
}

async function seedUpdate(options: SeedOptions = {}): Promise<{
  readonly cwd: string;
  readonly locations: ReturnType<typeof locationsFor>;
  readonly pluginRoot: string;
  readonly marketplaceName: string;
}> {
  const marketplaceName = options.marketplaceName ?? "mp";
  const cwd = await mkdtemp(path.join(tmpdir(), "update-preflight-"));
  const locations = locationsFor("project", cwd);
  const marketplaceRoot =
    options.contained === true
      ? path.join(locations.extensionRoot, "sources", marketplaceName)
      : path.join(cwd, "marketplace");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hello");
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, "skills", "tool"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: options.version ?? "2.0.0", ...options.pluginJson }),
  );
  await writeFile(path.join(pluginRoot, "skills", "tool", "SKILL.md"), "---\nname: tool\n---\n");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: marketplaceName,
    owner: { name: "fixtures" },
    renames: options.renames,
    plugins:
      options.declared === false
        ? options.renames === undefined
          ? []
          : [{ name: "new", source: "./new" }]
        : [
            {
              name: "hello",
              source: options.source ?? "./plugins/hello",
              version: options.version ?? "2.0.0",
            },
          ],
  });
  await writeFile(manifestPath, catalog);
  await mkdir(locations.extensionRoot, { recursive: true });
  const installed =
    typeof options.installed === "function" ? options.installed(pluginRoot) : options.installed;
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [marketplaceName]: {
        name: marketplaceName,
        scope: "project",
        source: options.marketplaceSource ?? pathSource("./marketplace"),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: catalog,
        plugins: installed === undefined ? {} : { hello: installed },
      },
    },
  });
  return { cwd, locations, pluginRoot, marketplaceName };
}

async function prepare(
  seed: Awaited<ReturnType<typeof seedUpdate>>,
  options: {
    readonly partial?: boolean;
    readonly policy?: MaterializationPolicy;
    readonly cloneCacheSeam?: UpdateCloneCacheSeam;
    readonly cloneCandidates?: Set<string>;
    readonly constraintGate?: PreparePluginUpdateOptions["constraintGate"];
    readonly pathPinProbe?: PreparePluginUpdateOptions["pathPinProbe"];
    readonly constraintTagMemo?: PreparePluginUpdateOptions["constraintTagMemo"];
    readonly constraintMarketplaceTagMemo?: PreparePluginUpdateOptions["constraintMarketplaceTagMemo"];
    readonly cleanupClones?: () => Promise<void>;
    readonly transport?: Pick<PreparePluginUpdateOptions, "transportContext">;
    readonly onRecord?: PreparePluginUpdateOptions["onRecord"];
    readonly move?: Pick<PreparePluginUpdateOptions, "expectVersion" | "requesters">;
    readonly judgeOnly?: true;
    readonly cascadeGate?: Pick<PreparePluginUpdateOptions, "readRecordDegradeBaseline">;
  } = {},
  mcpImplementation: ActiveMcpImplementation = "none",
) {
  return preparePluginUpdate({
    plugin: "hello",
    marketplace: seed.marketplaceName,
    scope: "project",
    locations: seed.locations,
    cleanupClones: options.cleanupClones ?? (async () => {}),
    mcpImplementation,
    ...(options.partial === true && { partial: true }),
    policy: options.policy ?? UPDATE_POLICY,
    ...(options.cloneCacheSeam !== undefined && { cloneCacheSeam: options.cloneCacheSeam }),
    ...(options.cloneCandidates !== undefined && { cloneCandidates: options.cloneCandidates }),
    ...(options.constraintGate !== undefined && { constraintGate: options.constraintGate }),
    ...(options.pathPinProbe !== undefined && { pathPinProbe: options.pathPinProbe }),
    ...(options.constraintTagMemo !== undefined && {
      constraintTagMemo: options.constraintTagMemo,
    }),
    ...(options.constraintMarketplaceTagMemo !== undefined && {
      constraintMarketplaceTagMemo: options.constraintMarketplaceTagMemo,
    }),
    ...options.transport,
    ...(options.onRecord !== undefined && { onRecord: options.onRecord }),
    ...options.move,
    ...(options.judgeOnly !== undefined && { judgeOnly: options.judgeOnly }),
    ...options.cascadeGate,
  });
}

test("classifies a missing marketplace without reading a manifest", async (t) => {
  // arrange
  const cwd = await mkdtemp(path.join(tmpdir(), "update-preflight-missing-marketplace-"));
  t.after(() => rm(cwd, { force: true, recursive: true }));
  const locations = locationsFor("project", cwd);

  // act
  const outcome = await preparePluginUpdate({
    policy: UPDATE_POLICY,
    plugin: "hello",
    marketplace: "missing",
    scope: "project",
    locations,
    cleanupClones: async () => {},
    mcpImplementation: "none",
  });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    notes: ['marketplace "missing" not found in project scope'],
    reasons: ["not in manifest"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

for (const { declared, listing } of [
  { declared: false, listing: "does not list" },
  { declared: true, listing: "still lists" },
] as const) {
  test(`UPR-04: a target with no install record fails as not installed when the manifest ${listing} it`, async (t) => {
    // arrange
    const seed = await seedUpdate({ declared });
    t.after(() => rm(seed.cwd, { force: true, recursive: true }));

    const reported: string[] = [];

    // act
    const outcome = await prepare(seed, { onRecord: (version) => reported.push(version) });

    // assert
    assert.deepStrictEqual(reported, []);
    assert.deepStrictEqual(outcome, {
      partition: "failed",
      name: "hello",
      notes: ["not installed"],
      reasons: ["not installed"],
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    });
  });
}

test("UPR-04: a target with no install record fails as not installed before the manifest is read", async (t) => {
  // arrange
  const seed = await seedUpdate();
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await writeFile(path.join(seed.cwd, "marketplace", ".claude-plugin", "marketplace.json"), "{");

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    notes: ["not installed"],
    reasons: ["not installed"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

for (const [target, catalogNote] of [
  ["new", 'Renamed to "new" in the "mp" marketplace'],
  [null, 'Removed from the "mp" marketplace'],
] as const) {
  test(`reports a skipped plugin mapped to ${target} without changing its notes`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      declared: false,
      installed: installedRecord("1.0.0"),
      renames: { hello: target },
    });
    t.after(() => rm(seed.cwd, { force: true, recursive: true }));

    // act
    const outcome = await prepare(seed);

    // assert
    assert.ok("partition" in outcome);
    assert.equal(outcome.partition, "skipped");
    assert.equal(outcome.catalogNote, catalogNote);
    assert.deepEqual(outcome.notes, ["not in manifest"]);
  });
}

test("retains the recorded version when the refreshed manifest drops the plugin", async (t) => {
  // arrange
  const seed = await seedUpdate({ declared: false, installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ["not in manifest"],
    reasons: ["not in manifest"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("prepares a new prefix at the installed version and root", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({
      ...installedRecord("2.0.0"),
      manifestName: "old",
      resolvedSource: pluginRoot,
    }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed);

  // assert
  assert.ok(!("partition" in outcome));
  assert.strictEqual(outcome.record.manifestName, "old");
  assert.strictEqual(outcome.installable.manifestName, undefined);
});

test("returns an exact unchanged outcome for an enabled current plugin", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({ ...installedRecord("2.0.0"), resolvedSource: pluginRoot }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const before = await readFile(seed.locations.stateJsonPath, "utf8");

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "2.0.0",
    toVersion: "2.0.0",
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  });
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), before);
});

test("returns the complete prepared candidate for a version transition", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const prepared = await prepare(seed);

  // assert -- the WHOLE prepared value, so a member added to
  // `PreparedPluginUpdate` is a red case here. `resolvedSha` is absent rather
  // than `undefined`: a path source is spread in only when a commit resolved.
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(prepared, {
    state: prepared.state,
    record: installedRecord("1.0.0"),
    entry: { name: "hello", source: "./plugins/hello", version: "2.0.0" },
    installable: prepared.installable,
    fromVersion: "1.0.0",
    toVersion: "2.0.0",
    constraint: undefined,
  });
  assert.strictEqual(prepared.installable.pluginRoot, seed.pluginRoot);
  assert.deepStrictEqual(prepared.state.marketplaces.mp?.plugins.hello, installedRecord("1.0.0"));
});

test("D-10-15: the current-copy fallback reaches the prepared update's disclosure slot", async (t) => {
  // arrange -- a path-source verdict that admitted with no pin after
  // falling back to the marketplace's current copy. `update-row.ts` reads
  // `fellBackToCurrentCopy` off this slot to stamp `{dependency current
  // copy}`, and the prepared update is its only channel from here.
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const disclosure = 'constrained to the combined range (>=1.0.0) -- required by "alpha@mp"';
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: ">=1.0.0",
      holders: [{ key: "alpha@mp", range: ">=1.0.0", disabled: false }],
      fellBackToCurrentCopy: true,
      disclosure,
    });

  // act
  const prepared = await prepare(seed, { constraintGate });

  // assert
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(prepared.constraint, { disclosure, fellBackToCurrentCopy: true });
  assert.strictEqual(prepared.toVersion, "2.0.0");
});

test("D-10-03: the gate runs after triage and before candidate resolution", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const throwingCloneSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => {
      throw new Error("clone seam must not be reached");
    },
    materializePluginClone: () => {
      throw new Error("clone seam must not be reached");
    },
    materializeOrRefreshPluginMirror: () => {
      throw new Error("clone seam must not be reached");
    },
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const heldCause = 'the declared ranges admit no version in common -- required by "other@mp"';

  // act
  const outcome = await prepare(seed, {
    cloneCacheSeam: throwingCloneSeam,
    constraintGate: () => Promise.resolve({ kind: "held", cause: heldCause }),
  });

  // assert -- the throwing seam was never reached: the gate's held verdict
  // returns before `makeUpdateCloneProbe` is even composed.
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [heldCause],
    reasons: ["dependents constrain"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("UPDT-02: a held update writes nothing and repeats byte-identically", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const heldCause = 'the declared ranges admit no version in common -- required by "other@mp"';
  const heldGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({ kind: "held", cause: heldCause });
  const before = await loadState(seed.locations.extensionRoot);

  // act
  const first = await prepare(seed, { constraintGate: heldGate });
  const second = await prepare(seed, { constraintGate: heldGate });
  const after = await loadState(seed.locations.extensionRoot);

  // assert
  assert.deepStrictEqual(first, second);
  assert.deepStrictEqual(after, before);
});

test("UPDT-01: a pinned verdict skips the post-fetch guard entirely", async (t) => {
  // arrange -- the pin's own version ("9.9.9") would fail the range if stage
  // two ran, but a pin was selected FROM the range by stage one, so the
  // check must not run at all.
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "9.9.9" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const pathPinProbe: PreparePluginUpdateOptions["pathPinProbe"] = () =>
    Promise.resolve({ kind: "materialized", pluginRoot: seed.pluginRoot, resolvedSha: "pin-oid" });
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "<=2.0.0",
      holders: [{ key: "alpha@mp", range: "<=2.0.0", disabled: false }],
      pin: { oid: "pin-oid", version: "9.9.9" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const outcome = await prepare(seed, { constraintGate, pathPinProbe });

  // assert -- proceeds to a prepared update rather than a stage-two hold.
  assert.ok(!("partition" in outcome));
  assert.deepStrictEqual([outcome.toVersion, outcome.resolvedVersion], ["9.9.9-pin-oid", "9.9.9"]);
});

test("UPDT-01: a no-tag repository is still gated by the post-fetch guard", async (t) => {
  // arrange -- the manifest and the plugin's own materialized version both
  // resolve to "5.0.0", outside the range a no-satisfying-tag `admits`
  // verdict (no `pin`) folds from its declared dependents.
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    version: "5.0.0",
    marketplaceSource: REMOTE_MARKETPLACE,
    pluginJson: NEWER_ENGINE,
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "<=2.0.0",
      holders: [{ key: "alpha@mp", range: "<=2.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const outcome = await prepare(seed, { constraintGate });

  // assert -- stage two re-checks the derived "5.0.0" against the SAME
  // range, holds, and names the one holder whose own range rejects it.
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [
      'version 5.0.0 falls outside what the combined range admits (<=2.0.0) -- required by "alpha@mp"',
    ],
    reasons: ["dependents constrain"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("UPDT-01: a no-tag repository proceeds when the fetched version satisfies the range", async (t) => {
  // arrange -- the manifest and the plugin's own materialized version both
  // resolve to "1.5.0", inside the range a no-satisfying-tag `admits`
  // verdict (no `pin`) folds from its declared dependents.
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "1.5.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "<=2.0.0",
      holders: [{ key: "alpha@mp", range: "<=2.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const outcome = await prepare(seed, { constraintGate });

  // assert -- stage two admits "1.5.0" against the SAME range, so the update
  // proceeds to a prepared candidate rather than a stage-two hold.
  assert.ok(!("partition" in outcome));
  assert.strictEqual(outcome.toVersion, "1.5.0");
});

test("UPDT-02: a stage-two hold writes nothing and repeats byte-identically", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "5.0.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "<=2.0.0",
      holders: [{ key: "alpha@mp", range: "<=2.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });
  const before = await loadState(seed.locations.extensionRoot);

  // act
  const first = await prepare(seed, { constraintGate });
  const second = await prepare(seed, { constraintGate });
  const after = await loadState(seed.locations.extensionRoot);

  // assert
  assert.deepStrictEqual(first, second);
  assert.deepStrictEqual(after, before);
});

test("success criterion 3: an unconstrained plugin's outcome is identical with and without a real gate", async (t) => {
  // arrange -- one seed, called twice: the run under test genuinely executes
  // candidate resolution both times (this scenario resolves a fresh
  // `PreparedPluginUpdate`, not a persisted `unchanged` short-circuit), so
  // this is not a value compared to itself.
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act -- the first run omits `constraintGate` entirely (production
  // default: the real `evaluateUpdateConstraint`, walking a state that
  // declares no dependent for "hello"); the second injects a double that
  // always answers `unconstrained` without walking anything.
  const withRealGate = await prepare(seed);
  const withDoubledGate = await prepare(seed, {
    constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
  });

  // assert
  assert.deepStrictEqual(withRealGate, withDoubledGate);
});

test("reads a partitioned preflight answer as a finished outcome", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({ ...installedRecord("2.0.0"), resolvedSource: pluginRoot }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const unchanged = await prepare(seed);

  // act
  const finished = isUpdatePreflightOutcome(unchanged);
  const partition = finished ? unchanged.partition : undefined;

  // assert
  assert.strictEqual(finished, true);
  assert.strictEqual(partition, "unchanged");
});

test("reads a prepared candidate as unfinished so the update flow swaps it", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const candidate = await prepare(seed);

  // act
  const finished = isUpdatePreflightOutcome(candidate);
  const transition = finished
    ? undefined
    : { from: candidate.fromVersion, to: candidate.toVersion };

  // assert
  assert.strictEqual(finished, false);
  assert.deepStrictEqual(transition, { from: "1.0.0", to: "2.0.0" });
});

test("keeps an unsupported candidate skipped with and without partial permission", async (t) => {
  // arrange
  const source = { source: "npm", package: "example" };
  const strictSeed = await seedUpdate({ installed: installedRecord("1.0.0"), source });
  const partialSeed = await seedUpdate({ installed: installedRecord("1.0.0"), source });
  t.after(() =>
    Promise.all(
      [strictSeed.cwd, partialSeed.cwd].map((cwd) =>
        rm(cwd, {
          force: true,
          recursive: true,
        }),
      ),
    ),
  );
  // act
  const strictOutcome = await prepare(strictSeed);
  const partialOutcome = await prepare(partialSeed, { partial: true });

  // assert
  for (const outcome of [strictOutcome, partialOutcome]) {
    assert.ok("partition" in outcome);
    assert.strictEqual(outcome.partition, "skipped");
    assert.deepStrictEqual(outcome.reasons, ["no longer installable"]);
  }
});

test("D-PL5-32: skips a relative entry of a hosted marketplace as no longer installable", async (t) => {
  // arrange
  const catalogUrl = "https://h.example/acme/mp/marketplace.json";
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    source: "./",
    marketplaceSource: { kind: "hosted", raw: catalogUrl, url: catalogUrl },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [
      'Plugin "hello" is no longer installable: its marketplace entry path does not stay inside the marketplace directory (an absolute, climbing, network-shaped, backslash-containing or link-traversing entry, an entry of a fetched marketplace that resolves or opens outside its tree \u2014 or a relative entry in a url-catalog marketplace, which has no local directory)',
    ],
    reasons: ["no longer installable"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("D-CPL5-08: skips a plugin whose marketplace entry is refused, and names the field and the rule", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), source: 5 });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [
      'Plugin "hello" is no longer installable: malformed marketplace entry: source: Invalid input',
    ],
    reasons: ["no longer installable"],
    refusal: "malformed marketplace entry: source: Invalid input",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("D-CPL5-08: skips a plugin whose plugin.json has a syntax error as unparseable", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await writeFile(path.join(seed.pluginRoot, ".claude-plugin", "plugin.json"), "{ not json");

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ['Plugin "hello" is no longer installable: plugin.json is not valid JSON'],
    reasons: ["unparseable"],
    refusal: "plugin.json is not valid JSON",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("SRC-01: fails a path source whose directory is missing as source missing at the installed version", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), source: "./plugins/ghost" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const ghostRoot = path.join(seed.cwd, "marketplace", "plugins", "ghost");

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [`Plugin "hello" is no longer installable: source dir does not exist: ${ghostRoot}`],
    reasons: ["source missing"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("SRC-01: fails an unclassified resolve failure with no reason and the raw error as its cause", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  const manifestPath = path.join(seed.pluginRoot, ".claude-plugin", "plugin.json");
  t.after(async () => {
    await chmod(manifestPath, 0o644).catch(() => undefined);
    await rm(seed.cwd, { force: true, recursive: true });
  });
  // Neither a classified git-transport failure nor the resolver's typed
  // `PluginShapeError` -- a raw EACCES reading the marketplace-side
  // plugin.json, which `readManifest` deliberately leaves unwrapped so it
  // keeps its identity. Exercises `resolveUpdateCandidate`'s unclassified
  // fallback: the source has not stopped being installable, so the row
  // carries no reason and the error as its cause.
  //
  // UPDT-02: the SAME unreadable file also trips the constraint gate's own
  // fail-closed declaration walk (D-10-05), which now runs first -- an
  // unconstrained double bypasses it so this case still exercises
  // `resolveUpdateCandidate`'s fallback, the behavior under test here.
  await chmod(manifestPath, 0o000);

  // act
  const outcome = await prepare(seed, {
    constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
  });

  // assert
  assert.ok("partition" in outcome);
  assert.strictEqual(outcome.partition, "failed");
  assert.deepStrictEqual(
    { reasons: outcome.reasons, fromVersion: outcome.fromVersion },
    { reasons: [], fromVersion: "1.0.0" },
  );
  assert.match(outcome.notes[0] ?? "", /EACCES/);
  assert.strictEqual((outcome.cause as NodeJS.ErrnoException | undefined)?.code, "EACCES");
});

test("refreshes a disabled pin without materializing its recorded resources", async (t) => {
  // arrange
  const record = { ...installedRecord("1.0.0", false), manifestName: "old" };
  const seed = await seedUpdate({ installed: record });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed);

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
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(refreshed?.version, "2.0.0");
  assert.strictEqual(refreshed?.resolvedSource, seed.pluginRoot);
  assert.deepStrictEqual(refreshed?.resources, record.resources);
  assert.strictEqual(refreshed?.manifestName, "old");
  assert.strictEqual(refreshed?.enabled, false);
});

test("invalidates owned packages before saving a disabled revision change in the same root", async (t) => {
  // arrange
  const seed = await seedUpdate({
    contained: true,
    installed: (pluginRoot) => ({ ...installedRecord("1.0.0", false), resolvedSource: pluginRoot }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const modules = path.join(seed.pluginRoot, "node_modules");
  await mkdir(modules);
  await writeFile(path.join(modules, ".pi-claude-marketplace"), "owned");
  await writeFile(path.join(modules, "old-package"), "1.0.0");

  // act
  const outcome = await prepare(seed);
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;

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
  assert.strictEqual(refreshed?.version, "2.0.0");
  assert.strictEqual(refreshed?.enabled, false);
  assert.strictEqual(fs.existsSync(modules), false);
});

test("keeps the old disabled revision when its packages cannot be invalidated and retries later", async (t) => {
  // arrange
  const seed = await seedUpdate({
    contained: true,
    installed: (pluginRoot) => ({ ...installedRecord("1.0.0", false), resolvedSource: pluginRoot }),
  });
  t.after(async () => {
    await chmod(seed.pluginRoot, 0o755);
    await rm(seed.cwd, { force: true, recursive: true });
  });
  const modules = path.join(seed.pluginRoot, "node_modules");
  await mkdir(modules);
  await writeFile(path.join(modules, ".pi-claude-marketplace"), "owned");
  await chmod(seed.pluginRoot, 0o555);

  // act & assert
  await assert.rejects(prepare(seed), { code: "EACCES" });
  assert.strictEqual(
    (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello?.version,
    "1.0.0",
  );
  assert.strictEqual(fs.existsSync(modules), true);
  await chmod(seed.pluginRoot, 0o755);
  await prepare(seed);
  assert.strictEqual(
    (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello?.version,
    "2.0.0",
  );
  assert.strictEqual(fs.existsSync(modules), false);
});

test("keeps owned packages when a disabled refresh changes only compatibility", async (t) => {
  // arrange
  const seed = await seedUpdate({
    contained: true,
    installed: (pluginRoot) => ({
      ...installedRecord("2.0.0", false),
      resolvedSource: pluginRoot,
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const modules = path.join(seed.pluginRoot, "node_modules");
  await mkdir(modules);
  await writeFile(path.join(modules, ".pi-claude-marketplace"), "owned");

  // act
  await prepare(seed);

  // assert
  assert.strictEqual(await readFile(path.join(modules, ".pi-claude-marketplace"), "utf8"), "owned");
});

test("D-18-05: reinstall's policy skips a disabled record as already disabled without writing its pin", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0", false) });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const before = await readFile(seed.locations.stateJsonPath, "utf8");

  // act
  const outcome = await prepare(seed, { policy: REINSTALL_POLICY });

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
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), before);
});

test("WR-01: refreshing a disabled path-source pin drops a stale resolvedSha the record should no longer claim", async (t) => {
  // arrange: a STALE `resolvedSha` on the record, as a `path`-source record
  // could carry from a prior tag-pinned install/update. This refresh's
  // re-resolution goes through the plain `resolveStrict` path (no tag probe,
  // no pin), so it produces no sha of its own -- the old one must not survive.
  const record = {
    ...installedRecord("1.0.0", false),
    resolvedSha: "stale-sha-from-a-prior-tag-pin",
  };
  const seed = await seedUpdate({ installed: record });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  await prepare(seed, { constraintGate: ADMITTING_GATE });

  // assert
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.ok(refreshed !== undefined);
  assert.strictEqual(refreshed.resolvedSha, undefined);
  assert.strictEqual(Object.hasOwn(refreshed, "resolvedSha"), false);
});

test("GV-01: refreshing a disabled pin at a release tag records the tag's commit and semver", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0", false), version: "1.2.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const pinOid = "path-tag-oid";
  const pathPinProbe: PreparePluginUpdateOptions["pathPinProbe"] = () =>
    Promise.resolve({ kind: "materialized", pluginRoot: seed.pluginRoot, resolvedSha: pinOid });
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid: pinOid, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  await prepare(seed, { constraintGate, pathPinProbe });

  // assert
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(
    [refreshed?.version, refreshed?.resolvedVersion, refreshed?.resolvedSha],
    ["1.2.0-path-tag-oid", "1.2.0", pinOid],
  );
});

test("WR-02: clears a stale resolvedSha even when nothing else about the disabled pin changed", async (t) => {
  // arrange: version, resolvedSource and compatibility all already match what
  // this refresh would produce -- the stale sha is the ONLY thing that
  // differs, which is the one case the WR-01 clear must still catch.
  const seed = await seedUpdate({ installed: installedRecord("2.0.0", false) });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const state = await loadState(seed.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  record.resolvedSource = seed.pluginRoot;
  record.resolvedSha = "stale-sha-from-a-prior-tag-pin";
  await saveState(seed.locations.extensionRoot, state);

  // act
  await prepare(seed, { constraintGate: ADMITTING_GATE });

  // assert
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.ok(refreshed !== undefined);
  assert.strictEqual(refreshed.resolvedSha, undefined);
  assert.strictEqual(Object.hasOwn(refreshed, "resolvedSha"), false);
});

test("does not rewrite an unchanged disabled pin", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("2.0.0", false) });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const state = await loadState(seed.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  record.resolvedSource = seed.pluginRoot;
  record.mcpServerConfigs = [];
  record.compatibilityBasis = "neutral";
  await saveState(seed.locations.extensionRoot, state);
  const before = await readFile(seed.locations.stateJsonPath, "utf8");

  // act
  const outcome = await prepare(seed);

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "2.0.0",
    toVersion: "2.0.0",
    declaresAgents: false,
    declaresMcp: false,
    constraint: undefined,
    declaresWorkflows: false,
  });
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), before);
});

test("MREC-01: a disabled update writes a declaration-only MCP change at an unchanged version, then writes nothing", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({ ...installedRecord("2.0.0", false), resolvedSource: pluginRoot }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const mcpJsonPath = path.join(seed.pluginRoot, ".mcp.json");
  await writeFile(mcpJsonPath, JSON.stringify({ mcpServers: { srv: { command: "node" } } }));
  await prepare(seed);
  const converged = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  await writeFile(
    mcpJsonPath,
    JSON.stringify({ mcpServers: { srv: { command: "node", args: ["--v2"] } } }),
  );

  // act
  const changedOutcome = await prepare(seed);
  const changedBytes = await readFile(seed.locations.stateJsonPath, "utf8");
  const settledOutcome = await prepare(seed);
  const settledBytes = await readFile(seed.locations.stateJsonPath, "utf8");

  // assert
  const refreshed = JSON.parse(changedBytes) as {
    marketplaces: { mp: { plugins: { hello: unknown } } };
  };
  assert.deepStrictEqual(
    {
      changedPartition: "partition" in changedOutcome ? changedOutcome.partition : undefined,
      settledPartition: "partition" in settledOutcome ? settledOutcome.partition : undefined,
      record: refreshed.marketplaces.mp.plugins.hello,
      settledUnchanged: settledBytes === changedBytes,
    },
    {
      changedPartition: "unchanged",
      settledPartition: "unchanged",
      record: {
        ...converged,
        mcpServerConfigs: [{ name: "srv", config: { command: "node", args: ["--v2"] } }],
        updatedAt: (refreshed.marketplaces.mp.plugins.hello as { updatedAt: string }).updatedAt,
      },
      settledUnchanged: true,
    },
  );
});

const MODE_OPTION = { type: "string", title: "Mode", description: "The mode." } as const;

async function writeHelloOptions(
  pluginRoot: string,
  userConfig: Record<string, unknown> | undefined,
): Promise<void> {
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: "hello",
      version: "2.0.0",
      ...(userConfig !== undefined && { userConfig }),
    }),
  );
}

test("D-PG10-15: a disabled update writes a change of the declared options alone, then writes nothing", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({ ...installedRecord("2.0.0", false), resolvedSource: pluginRoot }),
    pluginJson: { userConfig: { mode: { ...MODE_OPTION, default: "fast" } } },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await prepare(seed);
  const converged = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  await writeHelloOptions(seed.pluginRoot, { mode: { ...MODE_OPTION, default: "slow" } });

  // act
  const changedOutcome = await prepare(seed);
  const changedBytes = await readFile(seed.locations.stateJsonPath, "utf8");
  const settledOutcome = await prepare(seed);
  const settledBytes = await readFile(seed.locations.stateJsonPath, "utf8");

  // assert
  const refreshed = JSON.parse(changedBytes) as {
    marketplaces: { mp: { plugins: { hello: { updatedAt: string } } } };
  };
  assert.deepStrictEqual(
    {
      convergedOptions: converged?.userConfig,
      changedPartition: "partition" in changedOutcome ? changedOutcome.partition : undefined,
      settledPartition: "partition" in settledOutcome ? settledOutcome.partition : undefined,
      record: refreshed.marketplaces.mp.plugins.hello,
      settledUnchanged: settledBytes === changedBytes,
    },
    {
      convergedOptions: { mode: { ...MODE_OPTION, default: "fast" } },
      changedPartition: "unchanged",
      settledPartition: "unchanged",
      record: {
        ...converged,
        userConfig: { mode: { ...MODE_OPTION, default: "slow" } },
        updatedAt: refreshed.marketplaces.mp.plugins.hello.updatedAt,
      },
      settledUnchanged: true,
    },
  );
});

test("D-PG10-15: a disabled update records null options when the plugin declares none", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({ ...installedRecord("2.0.0", false), resolvedSource: pluginRoot }),
    pluginJson: { userConfig: { mode: { ...MODE_OPTION, default: "fast" } } },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await prepare(seed);
  await writeHelloOptions(seed.pluginRoot, undefined);

  // act
  await prepare(seed);

  // assert
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(refreshed?.userConfig, null);
});

test("GEN-05: a disabled update to a version that declares nothing saves a record that loads back complete", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({
      ...installedRecord("1.0.0", false),
      resolvedSource: pluginRoot,
      hookEntries: [],
      mcpServerConfigs: [{ name: "old", config: { command: "old-server" } }],
      mcpBundle: true,
      userConfig: { mode: { ...MODE_OPTION, default: "fast" } },
      dependencyDisabled: false,
    }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed);

  // assert
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.deepStrictEqual(
    { partition: "partition" in outcome ? outcome.partition : undefined, refreshed },
    {
      partition: "skipped",
      refreshed: {
        version: "2.0.0",
        resolvedSource: seed.pluginRoot,
        hookEntries: [],
        mcpServerConfigs: [],
        mcpBundle: false,
        userConfig: null,
        dependencyDisabled: false,
        compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
        compatibilityBasis: "neutral",
        resources: {
          skills: ["hello:tool"],
          prompts: ["hello:deploy"],
          agents: ["hello:bot"],
          mcpServers: ["hello:server"],
          hooks: ["hello"],
          workflows: [],
        },
        enabled: false,
        provenance: "explicit",
        installedAt: "2026-01-01T00:00:00.000Z",
        updatedAt: refreshed?.updatedAt,
      },
    },
  );
});

test("MREC-01: a disabled update records a bundle flag and records no bundle when the bundle goes", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({
      ...installedRecord("2.0.0", false),
      resolvedSource: pluginRoot,
      compatibility: { installable: false, notes: [], supported: ["skills"], unsupported: [] },
    }),
    pluginJson: { mcpServers: "./server.mcpb" },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  await prepare(seed);
  const bundled = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  await writeFile(
    path.join(seed.pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "2.0.0" }),
  );
  await prepare(seed);
  const unbundled = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;

  // assert
  assert.deepStrictEqual(
    {
      bundledFlag: bundled?.mcpBundle,
      bundledServers: bundled?.mcpServerConfigs,
      unbundledFlag: unbundled?.mcpBundle,
      unbundledServers: unbundled?.mcpServerConfigs,
    },
    {
      bundledFlag: true,
      bundledServers: [],
      unbundledFlag: false,
      unbundledServers: [],
    },
  );
});

test("admits a partial candidate only with explicit partial permission", async (t) => {
  // arrange
  const strictSeed = await seedUpdate({ installed: installedRecord("1.0.0") });
  const partialSeed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() =>
    Promise.all(
      [strictSeed.cwd, partialSeed.cwd].map((cwd) => rm(cwd, { force: true, recursive: true })),
    ),
  );
  for (const seed of [strictSeed, partialSeed]) {
    await writeFile(
      path.join(seed.pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "hello",
        version: "2.0.0",
        experimental: { themes: "./themes", monitors: "./monitors.json" },
      }),
    );
  }

  // act
  const strictOutcome = await prepare(strictSeed);
  const partialOutcome = await prepare(partialSeed, { partial: true });

  // assert
  assert.ok("partition" in strictOutcome);
  assert.strictEqual(strictOutcome.partition, "skipped");
  assert.deepStrictEqual(strictOutcome.reasons, ["unsupported component"]);
  assert.strictEqual(strictOutcome.partialUpgradable, true);
  assert.ok(!("partition" in partialOutcome));
  assert.strictEqual(partialOutcome.installable.state, "partially-available");
});

/** A seed whose 2.0.0 candidate declares one sse server, which only Pi's built-in MCP blocks. */
async function seedSseCandidate(t: TestContext): Promise<Awaited<ReturnType<typeof seedUpdate>>> {
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await writeFile(
    path.join(seed.pluginRoot, ".mcp.json"),
    JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
  );
  return seed;
}

test("D-P3-11: refuses a candidate that adds an sse server without partial permission under Pi's built-in MCP", async (t) => {
  // arrange
  const seed = await seedSseCandidate(t);

  // act
  const outcome = await prepare(seed, {}, "builtin");

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ['Plugin "hello" is no longer installable: unsupported mcp'],
    reasons: ["unsupported mcp"],
    partialUpgradable: true,
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

for (const { mcpImplementation, partial } of [
  { mcpImplementation: "builtin", partial: true },
  { mcpImplementation: "adapter", partial: false },
  { mcpImplementation: "none", partial: false },
] as const) {
  test(`D-P3-11: prepares the neutral candidate that adds an sse server under ${mcpImplementation} ${partial ? "with" : "without"} partial permission`, async (t) => {
    // arrange
    const seed = await seedSseCandidate(t);

    // act
    const outcome = await prepare(seed, { partial }, mcpImplementation);

    // assert
    assert.ok(!("partition" in outcome));
    assert.deepStrictEqual(
      {
        state: outcome.installable.state,
        unsupported: outcome.installable.unsupported,
        toVersion: outcome.toVersion,
      },
      { state: "installable", unsupported: [], toVersion: "2.0.0" },
    );
  });
}

test("D-MB-06 / D-P3-13: admits without partial permission a candidate whose sse drop the installed record already makes under Pi's built-in MCP", async (t) => {
  // arrange
  const seed = await seedSseCandidate(t);
  const baselineReads: string[] = [];

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: (marketplace, plugin) => {
          baselineReads.push(`${plugin}@${marketplace.name}`);
          return Promise.resolve({ unsupported: ["mcpServers"], stored: [], readable: true });
        },
      },
    },
    "builtin",
  );

  // assert
  assert.ok(!("partition" in outcome));
  assert.deepStrictEqual(
    { state: outcome.installable.state, toVersion: outcome.toVersion, baselineReads },
    { state: "installable", toVersion: "2.0.0", baselineReads: ["hello@mp"] },
  );
});

test("D-P3-13: refuses without partial permission a candidate whose sse drop the installed record does not make under Pi's built-in MCP", async (t) => {
  // arrange
  const seed = await seedSseCandidate(t);

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: () =>
          Promise.resolve({ unsupported: [], stored: [], readable: true }),
      },
    },
    "builtin",
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ['Plugin "hello" is no longer installable: unsupported mcp'],
    reasons: ["unsupported mcp"],
    partialUpgradable: true,
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("D-MB-06: refuses without partial permission a candidate that also drops a non-MCP kind the installed record already drops", async (t) => {
  // arrange
  const seed = await seedSseCandidate(t);
  await writeFile(
    path.join(seed.pluginRoot, ".lsp.json"),
    JSON.stringify({ ts: { command: "ts" } }),
  );

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: () =>
          Promise.resolve({
            unsupported: ["lspServers", "mcpServers"],
            stored: ["lspServers"],
            readable: true,
          }),
      },
    },
    "builtin",
  );

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: ['Plugin "hello" is no longer installable: contains lspServers'],
    reasons: ["lsp", "unsupported mcp"],
    partialUpgradable: true,
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("D-P3-13: reads no record baseline for a candidate the active implementation runs whole", async (t) => {
  // arrange
  const seed = await seedSseCandidate(t);

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: () => Promise.reject(new Error("no baseline read expected")),
      },
    },
    "adapter",
  );

  // assert
  assert.ok(!("partition" in outcome));
  assert.deepStrictEqual(
    { state: outcome.installable.state, toVersion: outcome.toVersion },
    { state: "installable", toVersion: "2.0.0" },
  );
});

/** A seed whose 2.0.0 candidate has an MCP tool hook, which only Pi's built-in MCP drops. */
async function seedMcpToolHookCandidate(
  t: TestContext,
  otherHooks: Readonly<Record<string, unknown>> = {},
): Promise<Awaited<ReturnType<typeof seedUpdate>>> {
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await mkdir(path.join(seed.pluginRoot, "hooks"), { recursive: true });
  await writeFile(
    path.join(seed.pluginRoot, "hooks", "hooks.json"),
    JSON.stringify({
      hooks: {
        PreToolUse: [
          { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
        ],
        ...otherHooks,
      },
    }),
  );
  return seed;
}

const UNSUPPORTED_HOOKS_SKIP: PluginUpdateSkippedOutcome = {
  partition: "skipped",
  name: "hello",
  fromVersion: "1.0.0",
  notes: ['Plugin "hello" is no longer installable: unsupported hooks'],
  reasons: ["unsupported hooks"],
  partialUpgradable: true,
  declaresAgents: false,
  declaresMcp: false,
  declaresWorkflows: false,
};

test("D-RG14-04: admits without partial permission a candidate whose MCP tool hook drop the installed record already makes under Pi's built-in MCP", async (t) => {
  // arrange
  const seed = await seedMcpToolHookCandidate(t);

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: () =>
          Promise.resolve({ unsupported: ["hooks"], stored: [], readable: true }),
      },
    },
    "builtin",
  );

  // assert
  assert.ok(!("partition" in outcome));
  assert.deepStrictEqual(
    { state: outcome.installable.state, toVersion: outcome.toVersion },
    { state: "installable", toVersion: "2.0.0" },
  );
});

test("D-RG14-04: refuses without partial permission a candidate whose MCP tool hook drop the installed record does not make under Pi's built-in MCP", async (t) => {
  // arrange
  const seed = await seedMcpToolHookCandidate(t);

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: () =>
          Promise.resolve({ unsupported: [], stored: [], readable: true }),
      },
    },
    "builtin",
  );

  // assert
  assert.deepStrictEqual(outcome, UNSUPPORTED_HOOKS_SKIP);
});

test("D-RG14-04: refuses without partial permission a candidate that also drops a hook no implementation runs", async (t) => {
  // arrange
  const seed = await seedMcpToolHookCandidate(t, {
    PermissionRequest: [{ hooks: [{ type: "command", command: "true" }] }],
  });

  // act
  const outcome = await prepare(
    seed,
    {
      cascadeGate: {
        readRecordDegradeBaseline: () =>
          Promise.resolve({ unsupported: ["hooks"], stored: [], readable: true }),
      },
    },
    "builtin",
  );

  // assert
  assert.deepStrictEqual(outcome, UNSUPPORTED_HOOKS_SKIP);
});

test("flags binaries on a candidate of an official marketplace", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    marketplaceName: "claude-plugins-official",
    pluginJson: { binaries: { tool: "https://example.com/tool" } },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const prepared = await prepare(seed, { partial: true });

  // assert
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(
    prepared.installable.state === "partially-available"
      ? prepared.installable.unsupported
      : undefined,
    ["binaries"],
  );
});

test("prepares pinned and unpinned URL clones with their exact resolved sha", async (t) => {
  // arrange
  const pinnedSha = "1111111111111111111111111111111111111111";
  const unpinnedSha = "2222222222222222222222222222222222222222";
  const pinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "url", url: "https://example.com/pinned", sha: pinnedSha },
  });
  const unpinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "url", url: "https://example.com/unpinned" },
  });
  t.after(() =>
    Promise.all([pinned.cwd, unpinned.cwd].map((cwd) => rm(cwd, { force: true, recursive: true }))),
  );
  const cloneCandidates = new Set<string>();
  const pinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({
        cloneUrl: "https://example.com/pinned",
        pin: pinnedSha,
      }),
    materializePluginClone: (options) => {
      options.onCloneCreated?.("pinned-clone");
      return Promise.resolve(pinned.pluginRoot);
    },
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const unpinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: (options) => {
      options.onCloneCreated?.("mirror-clone");
      return Promise.resolve({
        pluginRoot: unpinned.pluginRoot,
        resolvedSha: unpinnedSha,
      });
    },
    materializePluginCommitCopy: (options) => {
      options.onCloneCreated?.("commit-clone");
      return Promise.resolve(unpinned.pluginRoot);
    },
  };

  // act
  const pinnedPrepared = await prepare(pinned, { cloneCacheSeam: pinnedSeam, cloneCandidates });
  const unpinnedPrepared = await prepare(unpinned, {
    cloneCacheSeam: unpinnedSeam,
    cloneCandidates,
  });

  // assert
  assert.ok(!("partition" in pinnedPrepared));
  assert.strictEqual(pinnedPrepared.resolvedSha, pinnedSha);
  // VER-01: the declared version, not the sha, names the update target.
  assert.strictEqual(pinnedPrepared.toVersion, "2.0.0");
  assert.ok(!("partition" in unpinnedPrepared));
  assert.strictEqual(unpinnedPrepared.resolvedSha, unpinnedSha);
  assert.strictEqual(unpinnedPrepared.toVersion, "2.0.0");
  assert.deepStrictEqual(
    cloneCandidates,
    new Set(["pinned-clone", "mirror-clone", "commit-clone"]),
  );
});

test("UPDT-01 / GV-01: a tag-pinned update records the declared version with the tag's commit, and the tag's semver apart", async (t) => {
  // arrange -- the pin comes from the constraint gate's `admits` verdict,
  // distinct from an entry source that already carries its own `sha`.
  const pinnedSha = "5555555555555555555555555555555555555555";
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    source: { source: "url", url: "https://example.com/tagged" },
    version: "1.2.0",
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/tagged", pin: pinnedSha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid: pinnedSha, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const prepared = await prepare(seed, { cloneCacheSeam, constraintGate });

  // assert -- `toVersion` is the version Claude Code records at the tag, and
  // the tag's own semver travels apart as `resolvedVersion` for the ranges.
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(
    [prepared.resolvedSha, prepared.toVersion, prepared.resolvedVersion],
    [pinnedSha, "1.2.0-555555555555", "1.2.0"],
  );
});

test("D-10-20: a constraint pin overrides the entry's own declared sha", async (t) => {
  // arrange -- the manifest entry names commit X; the gate selects a tag at
  // a different commit. Upstream's `updatePluginOp` rewrites the entry
  // source with the selected tag for `url` / `git-subdir` / `github` without
  // reading the entry's own `sha`, so the dependents' ranges outrank it.
  const entrySha = "7777777777777777777777777777777777777777";
  const tagOid = "8888888888888888888888888888888888888888";
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    source: { source: "url", url: "https://example.com/tagged", sha: entrySha },
    version: "1.2.0",
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const resolvedSources: GitBackedSource[] = [];
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: ({ source }) => {
      resolvedSources.push(source);
      return Promise.resolve({
        cloneUrl: "https://example.com/tagged",
        pin: source.sha ?? "unpinned",
      });
    },
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid: tagOid, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const prepared = await prepare(seed, { cloneCacheSeam, constraintGate });

  // assert -- the resolver saw the TAG's commit, not the entry's, and the
  // record moves to the tag's own version.
  assert.deepStrictEqual(
    resolvedSources.map((source) => source.sha),
    [tagOid],
  );
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.resolvedSha, tagOid);
  assert.strictEqual(prepared.toVersion, "1.2.0-888888888888");
});

test("UPDT-01 / GV-01: a second update of a tag-pinned plugin is unchanged", async (t) => {
  // arrange -- the record already holds the version Claude Code records at
  // the pin, the pin's commit, and the tag's semver.
  const pinnedSha = "6666666666666666666666666666666666666666";
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({
      ...installedRecord("1.2.0-666666666666"),
      resolvedSource: pluginRoot,
      resolvedSha: pinnedSha,
      resolvedVersion: "1.2.0",
    }),
    source: { source: "url", url: "https://example.com/tagged" },
    version: "1.2.0",
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/tagged", pin: pinnedSha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid: pinnedSha, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });
  const before = await readFile(seed.locations.stateJsonPath, "utf8");

  // act
  const outcome = await prepare(seed, { cloneCacheSeam, constraintGate });
  const after = await readFile(seed.locations.stateJsonPath, "utf8");

  // assert -- the same tag is selected on the second run, `toVersion` equals
  // the recorded version, and no record is written.
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "1.2.0-666666666666",
    toVersion: "1.2.0-666666666666",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    // D-10-13: the pinned verdict's own disclosure, read from the SAME
    // `verdict` local -- present even though nothing changed on disk.
    constraint: {
      disclosure: "already the highest version the combined range admits",
      fellBackToCurrentCopy: false,
    },
  });
  assert.strictEqual(after, before);
});

test("GV-01: a tag-pinned record holding only the tag's version moves to it with the tag's commit", async (t) => {
  // arrange -- the record holds the tag's semver as its version and no
  // `resolvedVersion`.
  const pinnedSha = "6666666666666666666666666666666666666666";
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({
      ...installedRecord("1.2.0"),
      resolvedSource: pluginRoot,
      resolvedSha: pinnedSha,
    }),
    source: { source: "url", url: "https://example.com/tagged" },
    version: "1.2.0",
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/tagged", pin: pinnedSha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid: pinnedSha, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const outcome = await prepare(seed, { cloneCacheSeam, constraintGate });

  // assert -- the same tag and commit are selected, and the candidate moves
  // the record to the tag's version with its commit.
  assert.ok(!("partition" in outcome));
  assert.deepStrictEqual(
    {
      fromVersion: outcome.fromVersion,
      toVersion: outcome.toVersion,
      resolvedSha: outcome.resolvedSha,
      resolvedVersion: outcome.resolvedVersion,
    },
    {
      fromVersion: "1.2.0",
      toVersion: "1.2.0-666666666666",
      resolvedSha: pinnedSha,
      resolvedVersion: "1.2.0",
    },
  );
});

/** A record at a release tag's commit, and a catalog entry pinned to that commit. */
async function seedAtTagCommit() {
  const pinnedSha = "6666666666666666666666666666666666666666";
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({
      ...installedRecord("1.2.0-666666666666"),
      resolvedSource: pluginRoot,
      resolvedSha: pinnedSha,
      resolvedVersion: "1.2.0",
    }),
    source: { source: "url", url: "https://example.com/tagged", sha: pinnedSha },
    version: "1.2.0",
  });
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/tagged", pin: pinnedSha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  return { seed, cloneCacheSeam };
}

test("GV-01: an update that selects no tag moves a record at a release tag's commit to the version without it", async (t) => {
  // arrange
  const { seed, cloneCacheSeam } = await seedAtTagCommit();
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const prepared = await prepare(seed, {
    cloneCacheSeam,
    constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
  });

  // assert
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(
    [prepared.fromVersion, prepared.toVersion, prepared.resolvedVersion],
    ["1.2.0-666666666666", "1.2.0", undefined],
  );
});

test("GV-01 / D-23: a policy that lists no tag leaves a record at a release tag's commit unchanged", async (t) => {
  // arrange
  const { seed, cloneCacheSeam } = await seedAtTagCommit();
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed, {
    cloneCacheSeam,
    policy: CONVERGE_POLICY,
    constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
  });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "1.2.0-666666666666",
    toVersion: "1.2.0",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    constraint: undefined,
  });
});

test("GV-01: the post-fetch guard reads a pinned plugin directory candidate's declared version", async (t) => {
  // arrange
  const pinnedSha = "7777777777777777777777777777777777777777";
  const seed = await seedUpdate({
    marketplaceName: "anthropic-plugin-directory",
    installed: installedRecord("0.9.0"),
    source: { source: "url", url: "https://example.com/directory", sha: pinnedSha },
    version: "1.0.0",
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/directory", pin: pinnedSha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: ">=1.0.0 <2.0.0-0",
      holders: [{ key: "alpha@anthropic-plugin-directory", range: "^1.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure: "constrained to the combined range (^1.0.0)",
    });

  // act
  const prepared = await prepare(seed, { cloneCacheSeam, constraintGate });

  // assert
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.toVersion, "1.0.0-777777777777");
});

/**
 * A pinned plugin directory record at the commit its catalog still lists, and
 * a dependent's range its declared version falls outside.
 */
async function seedDirectoryAtListedCommit() {
  const pinnedSha = "8888888888888888888888888888888888888888";
  const seed = await seedUpdate({
    marketplaceName: "anthropic-plugin-directory",
    installed: (pluginRoot) => ({
      ...installedRecord("1.0.0-888888888888"),
      resolvedSource: pluginRoot,
      resolvedSha: pinnedSha,
    }),
    source: { source: "url", url: "https://example.com/directory", sha: pinnedSha },
    version: "1.0.0",
  });
  const fetched: string[] = [];
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => {
      fetched.push("pin");
      return Promise.resolve({ cloneUrl: "https://example.com/directory", pin: pinnedSha });
    },
    materializePluginClone: () => {
      fetched.push("clone");
      return Promise.resolve(seed.pluginRoot);
    },
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: ">=2.0.0 <3.0.0-0",
      holders: [{ key: "alpha@anthropic-plugin-directory", range: "^2.0.0", disabled: false }],
      fellBackToCurrentCopy: false,
      disclosure: "constrained to the combined range (^2.0.0)",
    });
  return { seed, cloneCacheSeam, constraintGate, fetched };
}

test("GV-01: a pinned plugin directory plugin still listed at its recorded commit is unchanged before any fetch or range check", async (t) => {
  // arrange
  const { seed, cloneCacheSeam, constraintGate, fetched } = await seedDirectoryAtListedCommit();
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed, { cloneCacheSeam, constraintGate });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "1.0.0-888888888888",
    toVersion: "1.0.0-888888888888",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    constraint: undefined,
  });
  assert.deepStrictEqual(fetched, []);
});

for (const [label, enabled, missing, moves] of [
  ["an enabled copy", true, false, true],
  ["a disabled copy", false, false, false],
  ["a missing copy", true, true, false],
] as const) {
  test(`checks a new prefix at the listed directory commit for ${label}`, async (t) => {
    // arrange
    const sha = "9".repeat(40);
    const url = "https://example.com/directory";
    const seed = await seedUpdate({
      marketplaceName: "anthropic-plugin-directory",
      installed: (pluginRoot) => ({
        ...installedRecord("1.0.0-999999999999", enabled),
        resolvedSource: pluginRoot,
        resolvedSha: sha,
      }),
      source: { source: "url", url, sha },
      version: "1.0.0",
      pluginJson: { name: "tools" },
    });
    t.after(() => rm(seed.cwd, { force: true, recursive: true }));
    if (missing) {
      await rm(seed.pluginRoot, { recursive: true });
    }

    const before = await readFile(seed.locations.stateJsonPath);

    // act
    const outcome = await prepare(seed, {
      constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
      cloneCacheSeam: {
        resolvePluginPin: () => Promise.resolve({ cloneUrl: url, pin: sha }),
        materializePluginClone: () => Promise.resolve(seed.pluginRoot),
        materializeOrRefreshPluginMirror: () =>
          Promise.reject(new Error("unexpected mirror refresh")),
        materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
      },
    });

    // assert
    assert.strictEqual(
      "partition" in outcome ? outcome.partition : outcome.installable.manifestName,
      moves ? "tools" : "unchanged",
    );
    assert.deepStrictEqual(await readFile(seed.locations.stateJsonPath), before);
  });
}

test("GV-01: a plugin directory record at its listed commit is unchanged whatever its version string", async (t) => {
  // arrange
  const pinnedSha = "9999999999999999999999999999999999999999";
  const seed = await seedUpdate({
    marketplaceName: "anthropic-plugin-directory",
    installed: (pluginRoot) => ({
      ...installedRecord("1.0.0"),
      resolvedSource: pluginRoot,
      resolvedSha: pinnedSha,
    }),
    source: { source: "url", url: "https://example.com/directory", sha: pinnedSha },
    version: "1.0.0",
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/directory", pin: pinnedSha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act
  const outcome = await prepare(seed, {
    cloneCacheSeam,
    constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
  });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "unchanged",
    name: "hello",
    fromVersion: "1.0.0",
    toVersion: "1.0.0",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    constraint: undefined,
  });
});

test("GV-01: reinstall re-materializes a pinned plugin directory plugin at its recorded commit", async (t) => {
  // arrange
  const { seed, cloneCacheSeam, constraintGate, fetched } = await seedDirectoryAtListedCommit();
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed, { cloneCacheSeam, constraintGate, policy: REINSTALL_POLICY });

  // assert
  assert.ok("partition" in outcome);
  assert.deepStrictEqual([outcome.partition, fetched], ["skipped", ["pin", "clone"]]);
});

test("UPDT-01: a path-source pin materializes through the marketplace's own tag clone", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "1.2.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const pinOid = "path-tag-oid";
  const cloneCandidates = new Set<string>();
  const calls: Parameters<NonNullable<PreparePluginUpdateOptions["pathPinProbe"]>>[0][] = [];
  const pathPinProbe: PreparePluginUpdateOptions["pathPinProbe"] = (args) => {
    args.onCloneCreated?.("path-clone");
    calls.push(args);
    return Promise.resolve({
      kind: "materialized",
      pluginRoot: seed.pluginRoot,
      resolvedSha: pinOid,
    });
  };

  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid: pinOid, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const prepared = await prepare(seed, { constraintGate, pathPinProbe, cloneCandidates });

  // assert -- the SAME facts the marketplace record already carries, and the
  // pin's own oid as `tagOid`; never a re-derived marketplace URL.
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.resolvedSha, pinOid);
  assert.strictEqual(prepared.toVersion, "1.2.0-path-tag-oid");
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0]?.tagOid, pinOid);
  assert.strictEqual(calls[0]?.marketplaceRoot, path.join(seed.cwd, "marketplace"));
  assert.strictEqual(calls[0]?.marketplaceName, "mp");
  assert.deepStrictEqual(calls[0]?.marketplaceSource, pathSource("./marketplace"));
  // D-SG-09: a git marketplace's tag copy fetches with the bundle the clone
  // probe builds for the marketplace host.
  const bundle = calls[0]?.resolveAuth?.("https://example.com/acme/marketplace", "url");
  assert.deepStrictEqual(bundle, { host: "example.com" });
  assert.deepStrictEqual(cloneCandidates, new Set(["path-clone"]));
});

test("UPDT-01: without an injected pathPinProbe, a path-source pin uses the real marketplace-tag clone", async (t) => {
  // arrange -- the REAL `materializeMarketplaceTagClone` default, with no
  // stand-in: the marketplace fixture becomes a real (initially tag-less)
  // git repository, matching what a marketplace root actually is in
  // production (the same shape `install-cascade.test.ts`'s own equivalent
  // fixture uses).
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "1.2.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const marketplaceRoot = path.join(seed.cwd, "marketplace");
  const checkout = await initGitTestCheckout(marketplaceRoot);
  const oid = await checkout.commitPaths("seed marketplace", [
    ".claude-plugin/marketplace.json",
    "plugins/hello/.claude-plugin/plugin.json",
    "plugins/hello/skills/tool/SKILL.md",
  ]);
  await checkout.run("tag", "hello--v1.2.0", oid);
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({
      kind: "admits",
      range: "^1.0.0",
      holders: [],
      pin: { oid, version: "1.2.0" },
      fellBackToCurrentCopy: false,
      disclosure: "already the highest version the combined range admits",
    });

  // act
  const prepared = await prepare(seed, { constraintGate });

  // assert
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.resolvedSha, oid);
  assert.strictEqual(prepared.toVersion, `1.2.0-${oid.slice(0, 12)}`);
});

const pathPinGate: PreparePluginUpdateOptions["constraintGate"] = () =>
  Promise.resolve({
    kind: "admits",
    range: "^1.0.0",
    holders: [],
    pin: { oid: "path-tag-oid", version: "1.2.0" },
    fellBackToCurrentCopy: false,
    disclosure: "already the highest version the combined range admits",
  });

test("GLK-04: a tag-pinned path update copies the marketplace tag while it holds the scope lock", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "1.2.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const lockObservations: boolean[] = [];
  const pathPinProbe: PreparePluginUpdateOptions["pathPinProbe"] = async () => {
    lockObservations.push(
      await lockfile.check(seed.locations.extensionRoot, {
        lockfilePath: seed.locations.stateLockFile,
        realpath: false,
      }),
    );
    return { kind: "materialized", pluginRoot: seed.pluginRoot, resolvedSha: "path-tag-oid" };
  };

  // act
  const prepared = await prepare(seed, { constraintGate: pathPinGate, pathPinProbe });

  // assert
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.resolvedSha, "path-tag-oid");
  assert.deepStrictEqual(lockObservations, [true]);
  assert.strictEqual(
    await lockfile.check(seed.locations.extensionRoot, {
      lockfilePath: seed.locations.stateLockFile,
      realpath: false,
    }),
    false,
  );
});

test("GLK-04: a tag-pinned path update fails as lock held and copies nothing while another holder has the scope lock", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0"), version: "1.2.0" });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const pathPinProbe: PreparePluginUpdateOptions["pathPinProbe"] = () =>
    assert.fail("the tag copy ran while another holder had the scope lock");
  const release = await lockfile.lock(seed.locations.extensionRoot, {
    lockfilePath: seed.locations.stateLockFile,
    realpath: false,
  });

  // act & assert
  try {
    await assert.rejects(
      prepare(seed, { constraintGate: pathPinGate, pathPinProbe }),
      StateLockHeldError,
    );
  } finally {
    await release();
  }
});

test("D-10-17: an unconstrained update supplies no path pin to the resolver", async (t) => {
  // arrange -- `resolveStrict` is a hard import with no injection seam of its
  // own (like every other orchestrator that calls it), so the resolver
  // context it receives cannot be captured directly from this test module.
  // A throwing `pathPinProbe` double is the negative control instead: an
  // unconstrained verdict supplies no `pin`, so `resolveUpdateCandidate`
  // never spreads `pathPluginPin` / `resolvePathPluginRoot` into the context
  // at all, and the path-pin arm can never be reached to call this double.
  // If a future change threaded a pin unconditionally, this case would fail
  // the instant the double fires, exactly as an `Object.hasOwn` check would.
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const pathPinProbe: PreparePluginUpdateOptions["pathPinProbe"] = () => {
    throw new Error("not expected: an unconstrained update supplies no pin to resolve");
  };

  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = () =>
    Promise.resolve({ kind: "unconstrained" });

  // act
  const prepared = await prepare(seed, { constraintGate, pathPinProbe });

  // assert -- resolves via the ordinary unpinned path, byte-identical to a
  // run with no gate involved at all.
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.toVersion, "2.0.0");
  assert.strictEqual(prepared.resolvedSha, undefined);
});

test("D-10-18: the run-scoped tag memos reach the gate as the SAME objects the caller supplied", async (t) => {
  // arrange -- proves the wiring `update-flow.ts` relies on: whatever memo
  // objects the caller threads in, the gate receives those SAME references,
  // never a copy or a freshly-allocated one.
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const constraintTagMemo = new Map<string, readonly []>();
  const constraintMarketplaceTagMemo = new Map<string, readonly []>();
  const received: { tagMemo: unknown; marketplaceTagMemo: unknown }[] = [];
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = (gateOptions) => {
    received.push({
      tagMemo: gateOptions.tagMemo,
      marketplaceTagMemo: gateOptions.marketplaceTagMemo,
    });
    return Promise.resolve({ kind: "unconstrained" });
  };

  // act
  await prepare(seed, { constraintGate, constraintTagMemo, constraintMarketplaceTagMemo });

  // assert
  assert.strictEqual(received.length, 1);
  assert.strictEqual(received[0]?.tagMemo, constraintTagMemo);
  assert.strictEqual(received[0]?.marketplaceTagMemo, constraintMarketplaceTagMemo);
});

test("UPD-DEP-D1: the requesters reach the constraint gate as the caller supplied them", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const requesters = [{ key: "app@mp", ranges: ["^2.0.0"] }];
  const received: unknown[] = [];
  const constraintGate: PreparePluginUpdateOptions["constraintGate"] = (gateOptions) => {
    received.push(gateOptions.requesters);
    return Promise.resolve({ kind: "unconstrained" });
  };

  // act
  await prepare(seed, { constraintGate, move: { requesters } });

  // assert
  assert.deepStrictEqual(received, [requesters]);
});

test("UPD-DEP-D1: judging a disabled record prepares its candidate and leaves its pin alone", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0", false) });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const before = await readFile(seed.locations.stateJsonPath, "utf8");

  // act
  const outcome = await prepare(seed, { judgeOnly: true });

  // assert
  assert.strictEqual(isUpdatePreflightOutcome(outcome), false);
  assert.deepStrictEqual(
    isUpdatePreflightOutcome(outcome) ? undefined : [outcome.fromVersion, outcome.toVersion],
    ["1.0.0", "2.0.0"],
  );
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), before);
});

test("UPD-DEP-D1: a candidate at the version the dependency plan chose prepares as usual", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const outcome = await prepare(seed, { move: { expectVersion: "2.0.0" } });

  // assert
  assert.deepStrictEqual(
    isUpdatePreflightOutcome(outcome) ? outcome : [outcome.fromVersion, outcome.toVersion],
    ["1.0.0", "2.0.0"],
  );
});

test("UPD-DEP-D1: a candidate at another version than the dependency plan chose fails and keeps the record", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const before = await readFile(seed.locations.stateJsonPath, "utf8");
  const note = "version 2.0.0 is not version 3.0.0, which the dependency plan chose";

  // act
  const outcome = await prepare(seed, { move: { expectVersion: "3.0.0" } });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [note],
    reasons: [],
    cause: new Error(note),
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), before);
});

test("sends the unpinned mirror the identity url and the typed wire url", async (t) => {
  // arrange
  // D-2-01 / D-2-03: the manifest url carries a `.git`, so the mirror seam's
  // identity `cloneUrl` and the wire url its transport plans differ.
  const mirrorSha = "3333333333333333333333333333333333333333";
  const seed = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "url", url: "https://example.com/mirror.git" },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const mirrorCalls: { readonly cloneUrl: string; readonly wireUrl: string }[] = [];
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: async ({ cloneUrl, transport }) => {
      mirrorCalls.push({ cloneUrl, wireUrl: (await transport.plan()).first.url });
      return { pluginRoot: seed.pluginRoot, resolvedSha: mirrorSha };
    },
    materializePluginCommitCopy: () => Promise.resolve(seed.pluginRoot),
  };

  // act
  const prepared = await prepare(seed, { cloneCacheSeam });

  // assert
  assert.deepStrictEqual(mirrorCalls, [
    {
      cloneUrl: "https://example.com/mirror",
      wireUrl: "https://example.com/mirror.git",
    },
  ]);
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.resolvedSha, mirrorSha);
});

/** Seeds an unpinned url source and a mirror seam that records each call's `refresh` flag. */
async function seedRecordedMirrorRefresh(t: TestContext): Promise<{
  readonly seed: Awaited<ReturnType<typeof seedUpdate>>;
  readonly cloneCacheSeam: UpdateCloneCacheSeam;
  readonly refreshFlags: (boolean | undefined)[];
}> {
  const seed = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "url", url: "https://example.com/mirror" },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const refreshFlags: (boolean | undefined)[] = [];
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: ({ refresh }) => {
      refreshFlags.push(refresh);
      return Promise.resolve({ pluginRoot: seed.pluginRoot, resolvedSha: "4".repeat(40) });
    },
    materializePluginCommitCopy: () => Promise.resolve(seed.pluginRoot),
  };
  return { seed, cloneCacheSeam, refreshFlags };
}

test("D-18-04: update's policy refreshes the unpinned mirror", async (t) => {
  // arrange
  const { seed, cloneCacheSeam, refreshFlags } = await seedRecordedMirrorRefresh(t);

  // act
  await prepare(seed, { cloneCacheSeam });

  // assert
  assert.deepStrictEqual(refreshFlags, [true]);
});

test("D-18-04: a policy that does not refresh the source reads the mirror offline", async (t) => {
  // arrange
  const { seed, cloneCacheSeam, refreshFlags } = await seedRecordedMirrorRefresh(t);

  // act
  await prepare(seed, { cloneCacheSeam, policy: REINSTALL_POLICY });

  // assert
  assert.deepStrictEqual(refreshFlags, [false]);
});

test("D-18-04: a policy that does not skip the recorded revision prepares it", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: (pluginRoot) => ({ ...installedRecord("2.0.0"), resolvedSource: pluginRoot }),
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const prepared = await prepare(seed, { policy: REINSTALL_POLICY });

  // assert
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(prepared, {
    state: prepared.state,
    record: { ...installedRecord("2.0.0"), resolvedSource: seed.pluginRoot },
    entry: { name: "hello", source: "./plugins/hello", version: "2.0.0" },
    installable: prepared.installable,
    fromVersion: "2.0.0",
    toVersion: "2.0.0",
    constraint: undefined,
  });
  assert.strictEqual(prepared.installable.pluginRoot, seed.pluginRoot);
});

/**
 * Adds an installed `alpha` whose marketplace entry and own manifest both
 * declare `hello` at `range`, so the constraint gate has a holder to fold.
 */
async function seedRangeDependent(
  seed: Awaited<ReturnType<typeof seedUpdate>>,
  range: string,
): Promise<void> {
  const manifestPath = path.join(seed.cwd, "marketplace", ".claude-plugin", "marketplace.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    plugins: Record<string, unknown>[];
  };
  const alphaRoot = path.join(seed.cwd, "marketplace", "plugins", "alpha");
  await mkdir(path.join(alphaRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(alphaRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: "alpha",
      version: "1.0.0",
      dependencies: [{ name: "hello", version: range }],
    }),
  );
  manifest.plugins.push({
    name: "alpha",
    source: "./plugins/alpha",
    version: "1.0.0",
    dependencies: [{ name: "hello", version: range }],
  });
  await writeFile(manifestPath, JSON.stringify(manifest));
  const state = await loadState(seed.locations.extensionRoot);
  const mp = state.marketplaces[seed.marketplaceName]!;
  await saveState(seed.locations.extensionRoot, {
    ...state,
    marketplaces: {
      [seed.marketplaceName]: {
        ...mp,
        plugins: {
          ...mp.plugins,
          alpha: { ...installedRecord("1.0.0"), resolvedSource: alphaRoot },
        },
      },
    },
  });
}

test("D-23: update's policy lets a dependent's range fall back to the marketplace's current copy", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await seedRangeDependent(seed, ">=1.0.0");

  // act
  const prepared = await prepare(seed);

  // assert -- the marketplace has no release tag to list, so the range
  // fell back to the current copy, which is the fact the tag search leaves.
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(prepared.constraint, {
    disclosure: 'constrained to the combined range (>=1.0.0) -- required by "alpha@mp"',
    fellBackToCurrentCopy: true,
  });
});

test("D-23: a policy that lists no tag judges the range against the catalog version", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await seedRangeDependent(seed, ">=1.0.0");

  // act
  const prepared = await prepare(seed, { policy: CONVERGE_POLICY });

  // assert -- no tag search ran, so nothing fell back: the catalog's 2.0.0
  // is the candidate the range admitted.
  assert.ok(!("partition" in prepared));
  assert.strictEqual(prepared.toVersion, "2.0.0");
  assert.deepStrictEqual(prepared.constraint, {
    disclosure: 'constrained to the combined range (>=1.0.0) -- required by "alpha@mp"',
    fellBackToCurrentCopy: false,
  });
});

test("D-12 / D-23: a policy that lists no tag holds a catalog version the range does not admit", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("1.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  await seedRangeDependent(seed, "^1.0.0");
  const before = await readFile(seed.locations.stateJsonPath, "utf8");

  // act
  const outcome = await prepare(seed, { policy: CONVERGE_POLICY });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "skipped",
    name: "hello",
    fromVersion: "1.0.0",
    notes: [
      'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "alpha@mp"',
    ],
    reasons: ["dependents constrain"],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), before);
});

test("D-18-11: an enabled record at the same version under another root is prepared", async (t) => {
  // arrange
  const seed = await seedUpdate({ installed: installedRecord("2.0.0") });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));

  // act
  const prepared = await prepare(seed);

  // assert
  assert.ok(!("partition" in prepared));
  assert.deepStrictEqual(prepared, {
    state: prepared.state,
    record: installedRecord("2.0.0"),
    entry: { name: "hello", source: "./plugins/hello", version: "2.0.0" },
    installable: prepared.installable,
    fromVersion: "2.0.0",
    toVersion: "2.0.0",
    constraint: undefined,
  });
  assert.strictEqual(prepared.installable.pluginRoot, seed.pluginRoot);
});

// SG-PRC-05: each refusal is the `GitCommandError` that system git's clone of
// the source gives, with the line git prints for it.
const refusedWith = (failure: GitFailure, stderr: string): GitCommandError =>
  new GitCommandError(failure, { operation: "clone --depth", exitCode: 128, stderr });
const offline = refusedWith(
  { kind: "network", curlCode: 56 },
  "fatal: unable to access 'https://example.com/private/': Recv failure: Connection reset by peer\n",
);
const notFound = refusedWith(
  { kind: "repository-not-found", httpStatus: 404 },
  "fatal: repository 'https://example.com/private/' not found\n",
);
const unavailable = refusedWith(
  { kind: "network", httpStatus: 503 },
  "fatal: unable to access 'https://example.com/private/': The requested URL returned error: 503\n",
);
const challenge = refusedWith(
  { kind: "https-auth", detail: "no-credential" },
  "fatal: could not read Username for 'https://example.com': terminal prompts disabled\n",
);
const leakedChallenge = new CleanupLeakError(challenge, "clone tmp left at /tmp/x");

for (const { title, error, reasons, cause } of [
  {
    title: "a dropped connection fails as network unreachable",
    error: offline,
    reasons: ["network unreachable"],
    cause: offline,
  },
  {
    title: "a 404 fails as source missing with a cause that names the status and URL",
    error: notFound,
    reasons: ["source missing"],
    cause: new Error("404 on https://example.com/private", { cause: notFound }),
  },
  {
    title: "a 503 fails as network error with a cause that names the status and URL",
    error: unavailable,
    reasons: ["network error"],
    cause: new Error("503 on https://example.com/private", { cause: unavailable }),
  },
  {
    title: "an authentication challenge fails as authentication required and keeps its cause",
    error: challenge,
    reasons: ["authentication required"],
    cause: challenge,
  },
  {
    title: "an authentication challenge behind a cleanup leak keeps the leak as its cause",
    error: leakedChallenge,
    reasons: ["authentication required"],
    cause: leakedChallenge,
  },
] as const) {
  test(`SRC-01: a clone the git host refuses -- ${title} at the installed version`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: installedRecord("000000000000"),
      source: { source: "url", url: "https://example.com/private" },
    });
    t.after(() => rm(seed.cwd, { force: true, recursive: true }));
    const cloneCacheSeam: UpdateCloneCacheSeam = {
      resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
      materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
      materializeOrRefreshPluginMirror: () => Promise.reject(error),
      materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
    };

    // act
    const outcome = await prepare(seed, { cloneCacheSeam });

    // assert
    assert.deepStrictEqual(outcome, {
      partition: "failed",
      name: "hello",
      fromVersion: "000000000000",
      notes: [error.message],
      reasons,
      ...(cause !== undefined && { cause }),
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    });
  });
}

test("SRC-01: a non-Error clone rejection fails with no reason and the rejection as its cause", async (t) => {
  // arrange
  const sha = "6666666666666666666666666666666666666666";
  const seed = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "url", url: "https://example.com/private", sha },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const rejectNonError = Promise.reject.bind(Promise);
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.resolve({ cloneUrl: "https://example.com/private", pin: sha }),
    materializePluginClone: () => rejectNonError("mirror gone"),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act
  const outcome = await prepare(seed, { cloneCacheSeam });

  // assert
  assert.deepStrictEqual(outcome, {
    partition: "failed",
    name: "hello",
    fromVersion: "000000000000",
    notes: ["mirror gone"],
    reasons: [],
    cause: new Error("mirror gone"),
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
});

test("GHB-03: an invalid base rethrows from candidate resolution instead of skipping as no longer installable", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "url", url: "https://example.com/private" },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const invalidBase = new InvalidGitHubBaseUrlError(
    "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL",
    "scheme",
  );
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: () => Promise.reject(invalidBase),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act & assert
  await assert.rejects(
    () => prepare(seed, { cloneCacheSeam }),
    (error: unknown) => {
      assert.strictEqual(error, invalidBase);
      return true;
    },
  );
});

test("swallows disabled clone cleanup failure after persisting the new pin", async (t) => {
  // arrange
  const sha = "3333333333333333333333333333333333333333";
  const record = {
    heldSha: "a".repeat(40),
    heldFor: "2.1.0",
    ...installedRecord("000000000000", false),
    resolvedSha: "0".repeat(40),
  };
  const seed = await seedUpdate({
    installed: record,
    source: { source: "url", url: "https://example.com/disabled", sha },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.resolve({ cloneUrl: "https://example.com/disabled", pin: sha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act
  const outcome = await prepare(seed, {
    constraintGate: ADMITTING_GATE,
    cloneCacheSeam,
    cleanupClones: () => Promise.reject(new Error("cleanup failed")),
  });

  // assert
  assert.ok("partition" in outcome);
  assert.strictEqual(outcome.partition, "skipped");
  const refreshed = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(refreshed?.resolvedSha, sha);
  assert.equal(refreshed?.heldSha, undefined);
  assert.equal(refreshed?.heldFor, undefined);
  assert.strictEqual(refreshed?.version, "2.0.0");
});

test("cleans obsolete clones after persisting a disabled git pin", async (t) => {
  // arrange
  const sha = "3434343434343434343434343434343434343434";
  const record = { ...installedRecord("000000000000", false), resolvedSha: "0".repeat(40) };
  const seed = await seedUpdate({
    installed: record,
    source: { source: "url", url: "https://example.com/disabled-cleanup", sha },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/disabled-cleanup", pin: sha }),
    materializePluginClone: () => Promise.resolve(seed.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  let cleanupCalls = 0;

  // act
  await prepare(seed, {
    constraintGate: ADMITTING_GATE,
    cloneCacheSeam,
    cleanupClones: () => {
      cleanupCalls += 1;
      return Promise.resolve();
    },
  });

  // assert
  assert.strictEqual(cleanupCalls, 1);
});

test("WR-05: sweeps clones when a disabled refresh clears the record's resolvedSha to nothing", async (t) => {
  // arrange: the same shape WR-01 exercises -- a stale resolvedSha on a
  // `path`-source record whose re-resolution produces no sha of its own. The
  // old clone that sha protected is now orphaned, which is exactly the case
  // the sweep must not skip.
  const record = {
    ...installedRecord("1.0.0", false),
    resolvedSha: "stale-sha-from-a-prior-tag-pin",
  };
  const seed = await seedUpdate({ installed: record });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  let cleanupCalls = 0;

  // act
  await prepare(seed, {
    constraintGate: ADMITTING_GATE,
    cleanupClones: () => {
      cleanupCalls += 1;
      return Promise.resolve();
    },
  });

  // assert
  assert.strictEqual(cleanupCalls, 1);
});

test("D-3-04: passes the address's auth bundle and refs through both clone arms", async (t) => {
  // arrange
  const sha = "4444444444444444444444444444444444444444";
  const pinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "github", repo: "org/repo", ref: "stable", sha },
  });
  const unpinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "github", repo: "org/repo", ref: "next" },
  });
  t.after(() =>
    Promise.all([pinned.cwd, unpinned.cwd].map((cwd) => rm(cwd, { force: true, recursive: true }))),
  );
  const pinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://github.com/org/repo", pin: sha, ref: "stable" }),
    materializePluginClone: (options) => {
      assert.deepStrictEqual(options.resolveAuth(), { host: "github.com" });
      assert.strictEqual(options.ref, "stable");
      return Promise.resolve(pinned.pluginRoot);
    },
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const unpinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: (options) => {
      assert.deepStrictEqual(options.auth, { host: "github.com" });
      assert.strictEqual(options.ref, "next");
      return Promise.resolve({ pluginRoot: unpinned.pluginRoot, resolvedSha: sha });
    },
    materializePluginCommitCopy: (options) => {
      assert.deepStrictEqual(options.resolveAuth(), { host: "github.com" });
      assert.strictEqual(options.sha, sha);
      return Promise.resolve(unpinned.pluginRoot);
    },
  };

  // act
  const pinnedPrepared = await prepare(pinned, { cloneCacheSeam: pinnedSeam });
  const unpinnedPrepared = await prepare(unpinned, { cloneCacheSeam: unpinnedSeam });

  // assert
  assert.ok(!("partition" in pinnedPrepared));
  assert.strictEqual(pinnedPrepared.resolvedSha, sha);
  assert.ok(!("partition" in unpinnedPrepared));
  assert.strictEqual(unpinnedPrepared.resolvedSha, sha);
});

test("resolves pinned and unpinned git-subdir roots", async (t) => {
  // arrange
  const pinnedSha = "5555555555555555555555555555555555555555";
  const unpinnedSha = "6666666666666666666666666666666666666666";
  const pinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: {
      source: "git-subdir",
      url: "https://example.com/pinned-subdir",
      path: "plugins/hello",
      sha: pinnedSha,
    },
  });
  const unpinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: {
      source: "git-subdir",
      url: "https://example.com/unpinned-subdir",
      path: "plugins/hello",
    },
  });
  t.after(() =>
    Promise.all([pinned.cwd, unpinned.cwd].map((cwd) => rm(cwd, { force: true, recursive: true }))),
  );
  const pinnedRoot = path.join(pinned.cwd, "pinned-clone");
  const unpinnedRoot = path.join(unpinned.cwd, "unpinned-clone");
  await cp(pinned.pluginRoot, path.join(pinnedRoot, "plugins", "hello"), { recursive: true });
  await cp(unpinned.pluginRoot, path.join(unpinnedRoot, "plugins", "hello"), { recursive: true });
  const pinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({
        cloneUrl: "https://example.com/pinned-subdir",
        pin: pinnedSha,
      }),
    materializePluginClone: () => Promise.resolve(pinnedRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const unpinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: () =>
      Promise.resolve({
        pluginRoot: unpinnedRoot,
        resolvedSha: unpinnedSha,
      }),
    materializePluginCommitCopy: () => Promise.resolve(unpinnedRoot),
  };

  // act
  const pinnedPrepared = await prepare(pinned, { cloneCacheSeam: pinnedSeam });
  const unpinnedPrepared = await prepare(unpinned, { cloneCacheSeam: unpinnedSeam });

  // assert
  assert.ok(!("partition" in pinnedPrepared));
  assert.strictEqual(
    pinnedPrepared.installable.pluginRoot,
    path.join(pinnedRoot, "plugins", "hello"),
  );
  assert.strictEqual(pinnedPrepared.resolvedSha, pinnedSha);
  assert.ok(!("partition" in unpinnedPrepared));
  assert.strictEqual(
    unpinnedPrepared.installable.pluginRoot,
    path.join(unpinnedRoot, "plugins", "hello"),
  );
  assert.strictEqual(unpinnedPrepared.resolvedSha, unpinnedSha);
});

test("classifies missing pinned and unpinned git-subdir roots", async (t) => {
  // arrange
  const sha = "7777777777777777777777777777777777777777";
  const pinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: {
      source: "git-subdir",
      url: "https://example.com/pinned-missing",
      path: "plugins/missing",
      sha,
    },
  });
  const unpinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: {
      source: "git-subdir",
      url: "https://example.com/unpinned-missing",
      path: "plugins/missing",
    },
  });
  t.after(() =>
    Promise.all([pinned.cwd, unpinned.cwd].map((cwd) => rm(cwd, { force: true, recursive: true }))),
  );
  const pinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/pinned-missing", pin: sha }),
    materializePluginClone: () => Promise.resolve(pinned.pluginRoot),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const unpinnedSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: () =>
      Promise.resolve({
        pluginRoot: unpinned.pluginRoot,
        resolvedSha: sha,
      }),
    materializePluginCommitCopy: () => Promise.resolve(unpinned.pluginRoot),
  };

  // act
  const pinnedOutcome = await prepare(pinned, { cloneCacheSeam: pinnedSeam });
  const unpinnedOutcome = await prepare(unpinned, { cloneCacheSeam: unpinnedSeam });

  // assert
  for (const outcome of [pinnedOutcome, unpinnedOutcome]) {
    assert.ok("partition" in outcome);
    assert.strictEqual(outcome.partition, "skipped");
    assert.deepStrictEqual(outcome.reasons, ["no longer installable"]);
  }
});

test("keeps a concurrent disabled-plugin removal absent", async (t) => {
  // arrange
  const sha = "8888888888888888888888888888888888888888";
  const seed = await seedUpdate({
    installed: installedRecord("000000000000", false),
    source: { source: "url", url: "https://example.com/removed", sha },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  let releaseClone: (() => void) | undefined;
  const cloneBlocked = new Promise<void>((resolve) => {
    releaseClone = resolve;
  });
  let reportCloneStarted: (() => void) | undefined;
  const cloneStarted = new Promise<void>((resolve) => {
    reportCloneStarted = resolve;
  });
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.resolve({ cloneUrl: "https://example.com/removed", pin: sha }),
    materializePluginClone: async () => {
      reportCloneStarted?.();
      await cloneBlocked;
      return seed.pluginRoot;
    },
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act
  const preparation = prepare(seed, { cloneCacheSeam });
  await cloneStarted;
  const state = await loadState(seed.locations.extensionRoot);
  delete state.marketplaces.mp?.plugins.hello;
  await saveState(seed.locations.extensionRoot, state);
  releaseClone?.();
  const outcome = await preparation;

  // assert
  assert.ok("partition" in outcome);
  assert.strictEqual(outcome.partition, "skipped");
  const current = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
  assert.strictEqual(current, undefined);
});

test("does not rewrite a concurrently converged disabled pin", async (t) => {
  // arrange
  const sha = "9999999999999999999999999999999999999999";
  const seed = await seedUpdate({
    installed: installedRecord("000000000000", false),
    source: { source: "url", url: "https://example.com/converged", sha },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  let releaseClone: (() => void) | undefined;
  const cloneBlocked = new Promise<void>((resolve) => {
    releaseClone = resolve;
  });
  let reportCloneStarted: (() => void) | undefined;
  const cloneStarted = new Promise<void>((resolve) => {
    reportCloneStarted = resolve;
  });
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () =>
      Promise.resolve({ cloneUrl: "https://example.com/converged", pin: sha }),
    materializePluginClone: async () => {
      reportCloneStarted?.();
      await cloneBlocked;
      return seed.pluginRoot;
    },
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act
  const preparation = prepare(seed, { cloneCacheSeam });
  await cloneStarted;
  const state = await loadState(seed.locations.extensionRoot);
  const record = state.marketplaces.mp?.plugins.hello;
  assert.ok(record !== undefined);
  record.version = "2.0.0";
  record.resolvedSource = seed.pluginRoot;
  record.resolvedSha = sha;
  record.compatibility = { installable: true, notes: [], supported: ["skills"], unsupported: [] };
  record.compatibilityBasis = "neutral";
  record.mcpServerConfigs = [];
  record.updatedAt = "concurrent-writer";
  await saveState(seed.locations.extensionRoot, state);
  const converged = await readFile(seed.locations.stateJsonPath, "utf8");
  releaseClone?.();
  const outcome = await preparation;

  // assert
  assert.ok("partition" in outcome);
  assert.strictEqual(outcome.partition, "skipped");
  assert.strictEqual(await readFile(seed.locations.stateJsonPath, "utf8"), converged);
});

for (const {
  label,
  recordedSha,
  partition,
  disabled = false,
  renamed = false,
  policy = UPDATE_POLICY,
  judgeOnly = false,
  collections = 0,
} of [
  {
    label: "is unchanged at the recorded commit",
    recordedSha: "1".repeat(40),
    partition: "unchanged",
  },
  {
    label: "is unchanged at another commit even if collection fails",
    recordedSha: "0".repeat(40),
    partition: "unchanged",
    collections: 1,
  },
  {
    label: "moves with the component names",
    recordedSha: "0".repeat(40),
    renamed: true,
    partition: undefined,
  },
  {
    label: "keeps its disabled record despite new names",
    recordedSha: "0".repeat(40),
    disabled: true,
    renamed: true,
    partition: "unchanged",
    collections: 1,
  },
  {
    label: "takes a new commit on reinstall",
    recordedSha: "0".repeat(40),
    policy: REINSTALL_POLICY,
    partition: undefined,
  },
  {
    label: "leaves clones alone during dependency planning",
    recordedSha: "0".repeat(40),
    judgeOnly: true,
    partition: "unchanged",
  },
]) {
  test(`D-CPL5-12: a git source at the same declared version ${label}`, async (t) => {
    // arrange
    const sha = "1".repeat(40);
    const seed = await seedUpdate({
      installed: (pluginRoot) => ({
        ...installedRecord("2.0.0", !disabled),
        ...(renamed && { manifestName: "old" }),
        resolvedSource: pluginRoot,
        resolvedSha: recordedSha,
      }),
      source: { source: "url", url: "https://example.com/pinned", sha },
    });
    t.after(() => rm(seed.cwd, { force: true, recursive: true }));
    const cloneCacheSeam: UpdateCloneCacheSeam = {
      resolvePluginPin: () => Promise.resolve({ cloneUrl: "https://example.com/pinned", pin: sha }),
      materializePluginClone: () => Promise.resolve(seed.pluginRoot),
      materializeOrRefreshPluginMirror: () =>
        Promise.reject(new Error("unexpected mirror refresh")),
      materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
    };

    const before = await readFile(seed.locations.stateJsonPath, "utf8");
    let sweeps = 0;

    // act
    const outcome = await prepare(seed, {
      cloneCacheSeam,
      constraintGate: ADMITTING_GATE,
      policy,
      ...(judgeOnly && { judgeOnly: true }),
      cleanupClones: () => {
        sweeps++;
        return disabled ? Promise.resolve() : Promise.reject(new Error("collection failed"));
      },
    });

    // assert
    assert.equal(sweeps, collections);
    if (collections === 0) {
      assert.equal(await readFile(seed.locations.stateJsonPath, "utf8"), before);
    } else {
      const expected = JSON.parse(before) as {
        marketplaces: { mp: { plugins: { hello: PluginRecord } } };
      };
      expected.marketplaces.mp.plugins.hello.heldSha = sha;
      assert.deepStrictEqual(await loadState(seed.locations.extensionRoot), expected);
    }

    assert.strictEqual("partition" in outcome ? outcome.partition : undefined, partition);
    assert.strictEqual("toVersion" in outcome ? outcome.toVersion : undefined, "2.0.0");
  });
}

for (const situation of [
  "version changed",
  "commit changed",
  "already judged",
  "judged concurrently",
  "lock held",
  "unpinned",
] as const) {
  test(`a held commit leaves state untouched when ${situation}`, async (t) => {
    // arrange
    const sha = "1".repeat(40);
    const url = "https://example.com/held";
    const seed = await seedUpdate({
      installed: {
        ...installedRecord("2.0.0"),
        resolvedSha: "0".repeat(40),
        ...(situation === "already judged" && { heldSha: sha }),
      },
      source: { source: "url", url, ...(situation !== "unpinned" && { sha }) },
    });
    let release: (() => Promise<void>) | undefined;
    t.after(async () => {
      await release?.();
      await rm(seed.cwd, { force: true, recursive: true });
    });
    let before = await readFile(seed.locations.stateJsonPath, "utf8");
    const cloneCacheSeam: UpdateCloneCacheSeam = {
      resolvePluginPin: () => Promise.resolve({ cloneUrl: url, pin: sha }),
      materializePluginClone: async () => {
        if (situation === "lock held") {
          release = await lockfile.lock(seed.locations.extensionRoot, {
            lockfilePath: seed.locations.stateLockFile,
            realpath: false,
          });
        }

        const state = await loadState(seed.locations.extensionRoot);
        const record = state.marketplaces.mp?.plugins.hello;
        assert.ok(record);
        if (situation === "version changed") {
          record.version = "3.0.0";
        } else if (situation === "commit changed") {
          record.resolvedSha = "2".repeat(40);
        } else if (situation === "judged concurrently") {
          record.heldSha = sha;
        }

        await writeFile(seed.locations.stateJsonPath, JSON.stringify(state));
        before = await readFile(seed.locations.stateJsonPath, "utf8");
        return seed.pluginRoot;
      },
      materializeOrRefreshPluginMirror: () =>
        Promise.resolve({ pluginRoot: seed.pluginRoot, resolvedSha: sha }),
      materializePluginCommitCopy: () => Promise.resolve(seed.pluginRoot),
    };

    // act
    const outcome = await prepare(seed, { constraintGate: ADMITTING_GATE, cloneCacheSeam });

    // assert
    assert.ok("partition" in outcome);
    assert.equal(outcome.partition, "unchanged");
    assert.equal(await readFile(seed.locations.stateJsonPath, "utf8"), before);
  });
}

for (const { label, recordedSha, source } of [
  {
    label: "a path record whose entry moved to a git source",
    recordedSha: undefined,
    source: { source: "url", url: "https://example.com/pinned", sha: "1".repeat(40) },
  },
  {
    label: "a git record whose entry moved to a path source",
    recordedSha: "1".repeat(40),
    source: undefined,
  },
]) {
  test(`D-16-09: ${label} at the same declared version updates`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: (pluginRoot) => ({
        ...installedRecord("2.0.0"),
        resolvedSource: pluginRoot,
        ...(recordedSha !== undefined && { resolvedSha: recordedSha }),
      }),
      ...(source !== undefined && { source }),
    });
    t.after(() => rm(seed.cwd, { force: true, recursive: true }));
    const cloneCacheSeam: UpdateCloneCacheSeam = {
      resolvePluginPin: () =>
        Promise.resolve({ cloneUrl: "https://example.com/pinned", pin: "1".repeat(40) }),
      materializePluginClone: () => Promise.resolve(seed.pluginRoot),
      materializeOrRefreshPluginMirror: () =>
        Promise.reject(new Error("unexpected mirror refresh")),
      materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
    };

    // act
    const outcome = await prepare(seed, { cloneCacheSeam, constraintGate: ADMITTING_GATE });

    // assert
    assert.ok(!("partition" in outcome));
    assert.strictEqual(outcome.toVersion, "2.0.0");
  });
}

test("GIT-03 / UPR-03: an unpinned update under a held state lock throws lock held after reporting the installed version", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    source: { source: "url", url: "https://example.com/unpinned" },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };
  const release = await lockfile.lock(seed.locations.extensionRoot, {
    lockfilePath: seed.locations.stateLockFile,
    realpath: false,
  });
  const reported: string[] = [];

  // act & assert
  try {
    await assert.rejects(
      prepare(seed, { cloneCacheSeam, onRecord: (version) => reported.push(version) }),
      StateLockHeldError,
    );
  } finally {
    await release();
  }

  assert.deepStrictEqual(reported, ["1.0.0"]);
});

/**
 * D-SG-18: a transport context for a user with no ssh setting whose probe
 * answers `probe`, and a direct `ssh -G` hop.
 */
function transportContextFor(probe: "configured" | "not-configured"): PluginTransportContext {
  return createPluginTransportContext({
    env: {},
    platform: "linux",
    ssh: {
      probe: () => Promise.resolve(probe),
      userOverride: () => Promise.resolve(false),
      urlRewritten: () => Promise.resolve({ rewritten: false, exitCode: 1 }),
      showsDirectGitHub: () => Promise.resolve({ kind: "ran", direct: true, exitCode: 0 }),
      showsDirectGitHubThroughGit: () => Promise.resolve(true),
    },
  });
}

/** A clone transport's first attempt and note, with the notes and subject it reports under. */
async function plannedTransport(transport: CloneTransport | undefined): Promise<unknown> {
  assert.ok(transport !== undefined, "the clone step got a transport");
  const plan = await transport.plan();
  return { first: plan.first, note: plan.note, notes: transport.notes, subject: transport.subject };
}

test("D-SG-19: an unpinned github update source refreshes its mirror and copies its commit over the plan of the command's context", async (t) => {
  // arrange
  setGitHubBaseUrl(t, undefined);
  const sha = "5555555555555555555555555555555555555555";
  const seed = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "github", repo: "org/repo" },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const transportContext = transportContextFor("not-configured");
  const transports: Array<CloneTransport | undefined> = [];
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.reject(new Error("unexpected pin resolution")),
    materializePluginClone: () => Promise.reject(new Error("unexpected immutable clone")),
    materializeOrRefreshPluginMirror: (options) => {
      transports.push(options.transport);
      return Promise.resolve({ pluginRoot: seed.pluginRoot, resolvedSha: sha });
    },
    materializePluginCommitCopy: (options) => {
      transports.push(options.transport);
      return Promise.resolve(seed.pluginRoot);
    },
  };

  // act
  const prepared = await prepare(seed, {
    cloneCacheSeam,
    transport: { transportContext },
    constraintGate: ADMITTING_GATE,
  });

  // assert
  assert.ok(!("partition" in prepared));
  assert.strictEqual(transports.length, 2);
  assert.strictEqual(transports[0], transports[1], "the mirror and the copy share one transport");
  assert.deepStrictEqual(await plannedTransport(transports[0]), {
    first: { transport: "https", url: "https://github.com/org/repo.git" },
    note: "ssh-not-configured",
    notes: transportContext.notes,
    subject: "hello@mp",
  });
});

test("D-SG-19: a pinned github update source clones over one transport of the command's context", async (t) => {
  // arrange
  setGitHubBaseUrl(t, undefined);
  const sha = "6666666666666666666666666666666666666666";
  const seed = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "github", repo: "org/repo", sha },
  });
  t.after(() => rm(seed.cwd, { force: true, recursive: true }));
  const transportContext = transportContextFor("configured");
  const transports: Array<CloneTransport | undefined> = [];
  const cloneCacheSeam: UpdateCloneCacheSeam = {
    resolvePluginPin: () => Promise.resolve({ cloneUrl: "https://github.com/org/repo", pin: sha }),
    materializePluginClone: (options) => {
      transports.push(options.transport);
      return Promise.resolve(seed.pluginRoot);
    },
    materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror refresh")),
    materializePluginCommitCopy: () => Promise.reject(new Error("unexpected commit copy")),
  };

  // act
  const prepared = await prepare(seed, {
    cloneCacheSeam,
    transport: { transportContext },
    constraintGate: ADMITTING_GATE,
  });

  // assert
  assert.ok(!("partition" in prepared));
  assert.strictEqual(transports.length, 1);
  assert.deepStrictEqual(await plannedTransport(transports[0]), {
    first: { transport: "ssh", url: "git@github.com:org/repo.git" },
    note: "via-ssh",
    notes: transportContext.notes,
    subject: "hello@mp",
  });
});

test("D-SG-19: an update source with no transport context plans every clone step over the install's checks", async (t) => {
  // arrange
  // The run's ssh stand-in finds no configured key and shows a direct hop,
  // and nothing forces https, so a context made for the preflight lets https
  // go first.
  setGitHubBaseUrl(t, undefined);
  const sha = "7777777777777777777777777777777777777777";
  const pinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "github", repo: "org/repo", sha },
  });
  const unpinned = await seedUpdate({
    installed: installedRecord("000000000000"),
    source: { source: "github", repo: "org/repo" },
  });
  t.after(() =>
    Promise.all([pinned.cwd, unpinned.cwd].map((cwd) => rm(cwd, { force: true, recursive: true }))),
  );
  const planned: unknown[] = [];
  const record = async (step: string, transport: CloneTransport): Promise<void> => {
    const plan = await transport.plan();
    planned.push({ step, first: plan.first.url, note: plan.note, subject: transport.subject });
  };

  const cloneCacheSeam = (root: string): UpdateCloneCacheSeam => ({
    resolvePluginPin: () => Promise.resolve({ cloneUrl: "https://github.com/org/repo", pin: sha }),
    materializePluginClone: async (options) => {
      await record("clone", options.transport);
      return root;
    },
    materializeOrRefreshPluginMirror: async (options) => {
      await record("mirror", options.transport);
      return { pluginRoot: root, resolvedSha: sha };
    },
    materializePluginCommitCopy: async (options) => {
      await record("copy", options.transport);
      return root;
    },
  });

  // act
  await prepare(pinned, {
    cloneCacheSeam: cloneCacheSeam(pinned.pluginRoot),
    constraintGate: ADMITTING_GATE,
  });
  await prepare(unpinned, {
    cloneCacheSeam: cloneCacheSeam(unpinned.pluginRoot),
    constraintGate: ADMITTING_GATE,
  });

  // assert
  const https = "https://github.com/org/repo.git";
  assert.deepStrictEqual(
    planned,
    ["clone", "mirror", "copy"].map((step) => ({
      step,
      first: https,
      note: "ssh-not-configured",
      subject: "hello@mp",
    })),
  );
});

for (const [label, version, enabled] of [
  ["new version", "1.0.0", true],
  ["new root", "2.0.0", true],
  ["disabled plugin", "1.0.0", false],
] as const) {
  test(`refuses incompatible engines for a ${label} and keeps the installation`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: installedRecord(version, enabled),
      marketplaceSource: REMOTE_MARKETPLACE,
      pluginJson: NEWER_ENGINE,
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));
    const before = await readFile(seed.locations.stateJsonPath, "utf8");

    // act
    const outcome = await prepare(seed, { constraintGate: ADMITTING_GATE });

    // assert
    assert.ok("partition" in outcome && outcome.partition === "skipped");
    assert.deepEqual(outcome.reasons, ["engines mismatch"]);
    assert.equal(outcome.fromVersion, version);
    assert.match(outcome.notes.join(" "), /"hello" 2.0.0 needs Claude Code >=99.0.0/);
    assert.equal(await readFile(seed.locations.stateJsonPath, "utf8"), before);
    assert.ok(fs.existsSync(seed.pluginRoot));
  });
}

for (const [label, policy, renamed, expected] of [
  ["an update", UPDATE_POLICY, false, "unchanged"],
  ["a reinstall", REINSTALL_POLICY, false, undefined],
  ["a name change", UPDATE_POLICY, true, undefined],
] as const) {
  test(`ignores incompatible engines at the recorded release for ${label}`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: (resolvedSource) => ({
        ...installedRecord("2.0.0"),
        resolvedSource,
        ...(renamed && { manifestName: "old" }),
      }),
      marketplaceSource: REMOTE_MARKETPLACE,
      pluginJson: NEWER_ENGINE,
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));

    // act
    const outcome = await prepare(seed, { policy });

    // assert
    assert.equal("partition" in outcome ? outcome.partition : undefined, expected);
    assert.equal("engineNote" in outcome, false);
  });
}

test("names the release tag when the offered copy needs a newer engine", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    marketplaceSource: REMOTE_MARKETPLACE,
    version: "1.2.0",
    pluginJson: NEWER_ENGINE,
  });
  t.after(() => rm(seed.cwd, { recursive: true, force: true }));

  // act
  const outcome = await prepare(seed, {
    constraintGate: pathPinGate,
    pathPinProbe: () =>
      Promise.resolve({
        kind: "materialized",
        pluginRoot: seed.pluginRoot,
        resolvedSha: "path-tag-oid",
      }),
  });

  // assert
  assert.ok("partition" in outcome && outcome.partition === "skipped");
  assert.match(outcome.notes.join(" "), /"hello" 1.2.0 needs Claude Code/);
});

for (const range of [">=99.0.0", ">=1.0.0"]) {
  test(`prepares a local update with a note only for an incompatible range (${range})`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: installedRecord("1.0.0"),
      pluginJson: { engines: { "claude-code": range } },
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));

    // act
    const outcome = await prepare(seed);

    // assert
    assert.ok(!("partition" in outcome));
    if (range === ">=99.0.0") {
      assert.match(outcome.engineNote ?? "", /marketplace is a local folder/);
    } else {
      assert.equal("engineNote" in outcome, false);
    }
  });
}

for (const situation of [
  "new pin",
  "unpinned",
  "dependency preview",
  "lock held",
  "previous release",
  "already judged",
  "same version",
] as const) {
  test(`settles a git offer with incompatible engines in a local marketplace (${situation})`, async (t) => {
    // arrange
    const sha = "1".repeat(40);
    const url = "https://example.com/hello";
    const pinned = situation !== "unpinned";
    const same = situation === "same version";
    const previous = same || situation === "previous release";
    const preview = situation === "dependency preview";
    const seed = await seedUpdate({
      installed: {
        ...installedRecord(same ? "2.0.0" : "1.0.0"),
        resolvedSha: "0".repeat(40),
        ...(previous && { heldSha: sha, heldFor: "1.0.0" }),
        ...(situation === "already judged" && { heldSha: sha, heldFor: CLAUDE_CODE_VERSION }),
      },
      source: { source: "url", url, ...(pinned && { sha }) },
      pluginJson: NEWER_ENGINE,
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));
    const before = await loadState(seed.locations.extensionRoot);
    const bytes = JSON.stringify(before);
    await writeFile(seed.locations.stateJsonPath, bytes);
    if (situation === "lock held") {
      const unlock = await lockfile.lock(seed.locations.extensionRoot, {
        lockfilePath: seed.locations.stateLockFile,
        realpath: false,
      });
      t.after(() => unlock());
    }

    const cloneCacheSeam: UpdateCloneCacheSeam = {
      resolvePluginPin: () => Promise.resolve({ cloneUrl: url, pin: sha }),
      materializePluginClone: () => Promise.resolve(seed.pluginRoot),
      materializeOrRefreshPluginMirror: () =>
        Promise.resolve({ pluginRoot: seed.pluginRoot, resolvedSha: sha }),
      materializePluginCommitCopy: () => Promise.resolve(seed.pluginRoot),
    };

    // act
    const outcome = await prepare(seed, {
      constraintGate: ADMITTING_GATE,
      cloneCacheSeam,
      ...(preview && { judgeOnly: true }),
      cleanupClones: () => rm(seed.pluginRoot, { recursive: true }),
    });

    // assert
    assert.ok("partition" in outcome);
    assert.equal(outcome.partition, same ? "unchanged" : "skipped");
    if (outcome.partition === "skipped") {
      assert.deepEqual(outcome.reasons, ["engines mismatch"]);
    }

    assert.equal(fs.existsSync(seed.pluginRoot), preview);
    if (!pinned || preview || situation === "lock held" || situation === "already judged") {
      assert.equal(await readFile(seed.locations.stateJsonPath, "utf8"), bytes);
    } else {
      const record = before.marketplaces.mp?.plugins.hello;
      assert.ok(record);
      record.heldSha = sha;
      if (same) {
        delete record.heldFor;
      } else {
        record.heldFor = CLAUDE_CODE_VERSION;
      }

      assert.deepEqual(await loadState(seed.locations.extensionRoot), before);
    }
  });
}

for (const [label, policy, installed] of [
  ["background", updateMaterialization({ origin: { kind: "load", background: true } }), "1.0.0"],
  ["catalog", { ...UPDATE_POLICY, searchReleaseTags: false }, "1.0.0"],
  ["unknown version", UPDATE_POLICY, "unknown"],
] as const) {
  test(`an engine refusal makes no further probe for ${label}`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: installedRecord(installed),
      marketplaceSource: REMOTE_MARKETPLACE,
      pluginJson: NEWER_ENGINE,
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));
    let calls = 0;

    // act
    const outcome = await prepare(seed, {
      policy,
      constraintGate: () => {
        calls += 1;
        return Promise.resolve({ kind: "unconstrained" });
      },
    });

    // assert
    assert.equal(calls, 1);
    assert.ok("partition" in outcome && outcome.partition === "skipped");
    assert.deepEqual(outcome.reasons, ["engines mismatch"]);
  });
}

for (const [label, good, expected, attempts] of [
  ["fifth release", 5, "1.1.0-oid1", 5],
  ["sixth release", 6, "skipped", 5],
  ["failed download", 0, "skipped", 1],
  ["changed plan", 1, "failed", 1],
  ["matching plan", 1, "1.5.0-oid5", 1],
] as const) {
  test(`a bounded search checks the actual tag before a move (${label})`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: installedRecord("1.0.0"),
      marketplaceSource: REMOTE_MARKETPLACE,
      pluginJson: NEWER_ENGINE,
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));
    const tag = path.join(seed.cwd, "tag");
    await cp(seed.pluginRoot, tag, { recursive: true });
    const memos = new Set<unknown>();
    const bounds: (readonly string[])[] = [];
    const clones = new Set<string>();
    let downloads = 0;

    // act
    const outcome = await prepare(seed, {
      policy: updateMaterialization({ origin: { kind: "load" } }),
      move: { expectVersion: label === "changed plan" ? "1.5.0-other" : expected },
      cloneCandidates: clones,
      constraintGate: (gate) => {
        memos.add(gate.marketplaceTagMemo);
        if (gate.releaseBounds === undefined) {
          return Promise.resolve({ kind: "unconstrained" });
        }

        bounds.push(gate.releaseBounds);
        const n = 6 - bounds.length;
        return Promise.resolve({
          kind: "admits",
          range: "^1.0.0",
          holders: [],
          pin: { oid: `oid${n}`, version: `1.${n}.0` },
          fellBackToCurrentCopy: false,
          disclosure: "internal",
        });
      },
      pathPinProbe: async ({ tagOid, onCloneCreated }) => {
        downloads += 1;
        if (good === 0) {
          throw new Error("offline");
        }

        onCloneCreated?.(tagOid);
        if (downloads === 2) {
          return {
            kind: "materialized",
            pluginRoot: path.join(seed.cwd, "absent"),
            resolvedSha: tagOid,
          };
        }

        const version = downloads === good ? `1.${6 - downloads}.0` : "0.0.1";
        await writeFile(
          path.join(tag, ".claude-plugin", "plugin.json"),
          JSON.stringify({ name: "earlier", version, dependencies: ["old"] }),
        );
        return { kind: "materialized", pluginRoot: tag, resolvedSha: tagOid };
      },
    });

    // assert
    assert.equal(downloads, attempts);
    assert.equal(memos.size, 1);
    assert.equal(memos.has(undefined), false);
    assert.deepEqual(bounds[0], [">1.0.0", "<2.0.0-0"]);
    assert.equal("partition" in outcome ? outcome.partition : outcome.toVersion, expected);
    if (!("partition" in outcome)) {
      assert.equal(outcome.installable.pluginRoot, tag);
      assert.equal(outcome.installable.manifestName, "earlier");
      assert.equal(outcome.constraint, undefined);
      assert.match(outcome.engineNote ?? "", /Release 2.0.0 needs Claude Code/);
      assert.equal(clones.size, attempts);
    }
  });
}

test("a git release below the dependent's ceiling keeps its own commit and the real constraint", async (t) => {
  // arrange
  const url = "https://example.com/tagged";
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    source: { source: "url", url },
    pluginJson: NEWER_ENGINE,
  });
  t.after(() => rm(seed.cwd, { recursive: true, force: true }));
  const tag = path.join(seed.cwd, "tag");
  await cp(seed.pluginRoot, tag, { recursive: true });
  await writeFile(
    path.join(tag, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "1.1.0" }),
  );
  const pins: string[] = [];

  // act
  const prepared = await prepare(seed, {
    constraintGate: ({ releaseBounds }) =>
      Promise.resolve({
        kind: "admits",
        range: "^1.0.0",
        holders: [{ key: "app@mp", range: "^1.0.0", disabled: false }],
        pin:
          releaseBounds === undefined
            ? { oid: "new", version: "1.2.0" }
            : { oid: "old", version: "1.1.0" },
        fellBackToCurrentCopy: false,
        disclosure: "highest",
      }),
    cloneCacheSeam: {
      resolvePluginPin: ({ source }) => Promise.resolve({ cloneUrl: url, pin: source.sha }),
      materializePluginClone: ({ pin }) => {
        pins.push(pin);
        return Promise.resolve(pin === "new" ? seed.pluginRoot : tag);
      },
      materializeOrRefreshPluginMirror: () => Promise.reject(new Error("unexpected mirror")),
      materializePluginCommitCopy: () => Promise.reject(new Error("unexpected copy")),
    },
  });

  // assert
  assert.deepEqual(pins, ["new", "old"]);
  assert.ok(!("partition" in prepared));
  assert.equal(prepared.resolvedSha, "old");
  assert.equal(
    prepared.constraint?.disclosure,
    'constrained to the combined range (^1.0.0) -- required by "app@mp"',
  );
  assert.match(prepared.engineNote ?? "", /Release 1.2.0 needs Claude Code/);
});

test("an offer without a version leaves only the installed floor for the first probe", async (t) => {
  // arrange
  const seed = await seedUpdate({
    installed: installedRecord("1.0.0"),
    marketplaceSource: REMOTE_MARKETPLACE,
    pluginJson: { ...NEWER_ENGINE, version: undefined },
  });
  t.after(() => rm(seed.cwd, { recursive: true, force: true }));
  const catalog = path.join(seed.cwd, "marketplace", ".claude-plugin", "marketplace.json");
  await writeFile(catalog, (await readFile(catalog, "utf8")).replace(',"version":"2.0.0"', ""));
  const probes: (readonly string[] | undefined)[] = [];

  // act
  const outcome = await prepare(seed, {
    constraintGate: ({ releaseBounds }) => {
      probes.push(releaseBounds);
      return Promise.resolve({ kind: "unconstrained" });
    },
  });

  // assert
  assert.deepEqual(probes, [undefined, [">1.0.0"]]);
  assert.ok("partition" in outcome && outcome.partition === "skipped");
});

for (const [label, policy, installed, enabled, bound, selected] of [
  ["update at equality", UPDATE_POLICY, "1.2.0", true, ">1.2.0", false],
  ["reinstall at equality", REINSTALL_POLICY, "1.2.0", true, ">=1.2.0", true],
  ["reinstall below the record", REINSTALL_POLICY, "1.5.0", true, ">=1.5.0", false],
  ["disabled upgrade", UPDATE_POLICY, "1.0.0", false, ">1.0.0", true],
  ["disabled refusal", UPDATE_POLICY, "1.5.0", false, ">1.5.0", false],
] as const) {
  test(`the recorded tag sets the lower bound for a ${label}`, async (t) => {
    // arrange
    const seed = await seedUpdate({
      installed: {
        ...installedRecord(`${installed}-0123456789ab`, enabled),
        resolvedVersion: installed,
        resolvedSha: "0123456789ab".repeat(3) + "0123",
      },
      marketplaceSource: REMOTE_MARKETPLACE,
      pluginJson: NEWER_ENGINE,
    });
    t.after(() => rm(seed.cwd, { recursive: true, force: true }));
    const before = await readFile(seed.locations.stateJsonPath, "utf8");
    const tag = path.join(seed.cwd, "tag");
    await cp(seed.pluginRoot, tag, { recursive: true });
    await writeFile(
      path.join(tag, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "hello", version: "1.2.0" }),
    );
    const bounds: (readonly string[])[] = [];

    // act
    const outcome = await prepare(seed, {
      policy,
      constraintGate: (gate) => {
        if (gate.releaseBounds === undefined) {
          return ADMITTING_GATE(gate);
        }

        bounds.push(gate.releaseBounds);
        return recordedVersionSatisfies("1.2.0", gate.releaseBounds.join(" "))
          ? pathPinGate(gate)
          : ADMITTING_GATE(gate);
      },
      pathPinProbe: ({ tagOid }) =>
        Promise.resolve({ kind: "materialized", pluginRoot: tag, resolvedSha: tagOid }),
    });

    // assert
    assert.deepEqual(bounds, [[bound, "<2.0.0-0"]]);
    if (!selected) {
      assert.ok("partition" in outcome && outcome.partition === "skipped");
      assert.deepEqual(outcome.reasons, ["engines mismatch"]);
      assert.equal(await readFile(seed.locations.stateJsonPath, "utf8"), before);
    } else if (enabled) {
      assert.ok(!("partition" in outcome));
      assert.equal(outcome.resolvedVersion, "1.2.0");
    } else {
      const record = (await loadState(seed.locations.extensionRoot)).marketplaces.mp?.plugins.hello;
      assert.equal(record?.enabled, false);
      assert.equal(record?.resolvedVersion, "1.2.0");
      assert.equal(record?.resolvedSha, "path-tag-oid");
    }
  });
}
