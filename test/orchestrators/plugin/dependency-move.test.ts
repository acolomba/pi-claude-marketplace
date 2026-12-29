import assert from "node:assert/strict";
import { cp, mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { pluginCloneKey } from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import { collectPluginCloneCandidatesLocked } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts";
import {
  failedMoveRow,
  freshDependencyMoveMemos,
  judgeDependencyMove,
  runDependencyMove,
  supersedePinRefreshes,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  serializeCauseChain,
  WorkflowClaimsUnreadableError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import { INSTALL_HOST_HEAD, createGitOps, seamWith } from "./install-flow-fixture.ts";

import type {
  CloneTransport,
  PluginTransportContext,
} from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { DependencyMoveContext } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts";
import type {
  DependencyMoveRequest,
  PlannedDependencyMove,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-plan.ts";
import type { MaterializationPolicy } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { TestContext } from "node:test";

type PluginRecord = ExtensionState["marketplaces"][string]["plugins"][string];

const UPDATE_POLICY = {
  refreshSource: true,
  skipSameRevision: true,
  overwrite: false,
  searchReleaseTags: true,
} satisfies MaterializationPolicy;

function recordedPlugin(version: string, pluginRoot: string, enabled = true): PluginRecord {
  return {
    version,
    resolvedSource: pluginRoot,
    compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
    resources: {
      skills: ["zcore-tool"],
      prompts: [],
      agents: [],
      mcpServers: [],
      hooks: [],
      workflows: [],
    },
    enabled,
    provenance: "dependency",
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
 * Seeds a path marketplace `mp` offering `zcore` at `offered`, and a record of
 * `zcore` at `recorded`.
 */
async function seedDependency(
  t: TestContext,
  versions: { readonly recorded: string; readonly offered: string; readonly enabled?: boolean },
): Promise<{ readonly context: DependencyMoveContext; readonly pluginRoot: string }> {
  const { cwd } = await createHermeticEnvironment(t, "dependency-move-");
  const marketplaceRoot = path.join(cwd, "mp-src");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "zcore");
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, "skills", "tool"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "zcore", version: versions.offered }),
  );
  await writeFile(path.join(pluginRoot, "skills", "tool", "SKILL.md"), "---\nname: tool\n---\n");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: [{ name: "zcore", source: "./plugins/zcore" }],
  });
  await writeFile(manifestPath, catalog);
  const locations = locationsFor("project", cwd);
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
        plugins: {
          zcore: recordedPlugin(versions.recorded, pluginRoot, versions.enabled ?? true),
        },
      },
    },
  });
  return {
    pluginRoot,
    context: {
      scope: "project",
      cwd,
      locations,
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      completionCache: createCompletionCache(),
      env: {},
      softDeps: runWithNothingLoaded().softDeps,
      policy: UPDATE_POLICY,
      cleanupClones: () => Promise.resolve(),
      cloneCandidates: new Set(),
      ...freshDependencyMoveMemos(),
    },
  };
}

const PACKAGE_NOTE =
  'Skipped installing this plugin\'s dependencies: its folder in the marketplace "mp" is outside the folders this extension manages, so it was not changed. To install them, run "npm ci --ignore-scripts --workspaces=false --no-audit --no-fund" in that folder.';

function request(overrides: Partial<DependencyMoveRequest> = {}): DependencyMoveRequest {
  return {
    key: "zcore@mp",
    name: "zcore",
    marketplace: "mp",
    recordedVersion: "1.0.0",
    requesters: [{ key: "widget@mp", ranges: ["^2.0.0"] }],
    ...overrides,
  };
}

function move(
  version: string,
  overrides: Partial<DependencyMoveRequest> = {},
): PlannedDependencyMove {
  return { request: request(overrides), version };
}

async function pinGitCandidate(
  context: DependencyMoveContext,
): Promise<{ readonly candidateRoot: string; readonly sourceRoot: string }> {
  const state = await loadState(context.locations.extensionRoot);
  const marketplace = state.marketplaces.mp;
  assert.ok(marketplace !== undefined);
  const manifest = JSON.parse(await readFile(marketplace.manifestPath, "utf8")) as {
    plugins: { name: string; source: unknown }[];
  };
  const entry = manifest.plugins.find(({ name }) => name === "zcore");
  assert.ok(entry !== undefined);
  entry.source = {
    source: "url",
    url: "https://example.com/org/repo",
    sha: INSTALL_HOST_HEAD,
  };
  await writeFile(marketplace.manifestPath, JSON.stringify(manifest));
  return {
    candidateRoot: await context.locations.pluginCloneDir(
      pluginCloneKey("https://example.com/org/repo", INSTALL_HOST_HEAD),
    ),
    sourceRoot: path.join(marketplace.marketplaceRoot, "plugins", "zcore"),
  };
}

describe("freshDependencyMoveMemos", () => {
  test("allocates an empty memo pair on every call", () => {
    // act
    const first = freshDependencyMoveMemos();
    const second = freshDependencyMoveMemos();

    // assert
    assert.deepStrictEqual(first, {
      constraintTagMemo: new Map(),
      constraintMarketplaceTagMemo: new Map(),
    });
    assert.notStrictEqual(first.constraintTagMemo, second.constraintTagMemo);
  });
});

describe("judgeDependencyMove", () => {
  test("admits a move with the candidate it lands and writes nothing", async (t) => {
    // arrange
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });
    const stateBefore = await readFile(context.locations.stateJsonPath, "utf8");

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.deepStrictEqual(
      judgement.ok && [
        judgement.prepared.fromVersion,
        judgement.prepared.toVersion,
        judgement.prepared.installable.pluginRoot,
      ],
      ["1.0.0", "2.0.0", pluginRoot],
    );
    assert.strictEqual(await readFile(context.locations.stateJsonPath, "utf8"), stateBefore);
  });

  test("carries only the move's cache entries into cleanup ownership", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    const oldKey = "111111111111-aaaaaaaaaaaa";
    const state = await loadState(context.locations.extensionRoot);
    const record = state.marketplaces.mp?.plugins.zcore;
    assert.ok(record !== undefined);
    record.resolvedSource = path.join(context.locations.pluginClonesDir, oldKey, "plugin");
    record.resolvedSha = "a".repeat(40);
    await saveState(context.locations.extensionRoot, state);

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.deepStrictEqual(judgement.ok && judgement.prepared.cleanupCloneKeys, [oldKey]);
    assert.deepStrictEqual(context.cloneCandidates, new Set([oldKey]));
  });

  test("keeps a warm candidate that a ruled-out move did not create", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    const { candidateRoot, sourceRoot } = await pinGitCandidate(context);
    await cp(sourceRoot, candidateRoot, { recursive: true });
    const inner = seamWith(
      createGitOps({
        fixtureSourceDir: sourceRoot,
        head: INSTALL_HOST_HEAD,
        localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
      }).gitOps,
    );
    let callbackPassed = false;

    // act
    const judgement = await judgeDependencyMove(
      request({ requesters: [], excludedVersions: ["2.0.0"] }),
      {
        ...context,
        cloneCacheSeam: {
          ...inner,
          materializePluginClone(args) {
            callbackPassed = args.onCloneCreated !== undefined;
            return inner.materializePluginClone(args);
          },
        },
        constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
      },
    );
    await collectPluginCloneCandidatesLocked(context.locations, context.cloneCandidates);

    // assert
    assert.strictEqual(judgement.ok, false);
    assert.strictEqual(callbackPassed, true);
    assert.strictEqual(
      await readFile(path.join(candidateRoot, ".claude-plugin", "plugin.json"), "utf8"),
      JSON.stringify({ name: "zcore", version: "2.0.0" }),
    );
  });

  test("keeps an exact-key race winner that a ruled-out move did not create", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    const { candidateRoot, sourceRoot } = await pinGitCandidate(context);
    const base = createGitOps({
      fixtureSourceDir: sourceRoot,
      head: INSTALL_HOST_HEAD,
      localRefs: { "refs/heads/main": INSTALL_HOST_HEAD },
    });
    const inner = seamWith({
      ...base.gitOps,
      async checkout(options) {
        await base.gitOps.checkout(options);
        await cp(sourceRoot, candidateRoot, { recursive: true });
      },
    });
    let callbackPassed = false;

    // act
    const judgement = await judgeDependencyMove(
      request({ requesters: [], excludedVersions: ["2.0.0"] }),
      {
        ...context,
        cloneCacheSeam: {
          ...inner,
          materializePluginClone(args) {
            callbackPassed = args.onCloneCreated !== undefined;
            return inner.materializePluginClone(args);
          },
        },
        constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
      },
    );
    await collectPluginCloneCandidatesLocked(context.locations, context.cloneCandidates);

    // assert
    assert.strictEqual(judgement.ok, false);
    assert.strictEqual(callbackPassed, true);
    assert.strictEqual(
      await readFile(path.join(candidateRoot, ".claude-plugin", "plugin.json"), "utf8"),
      JSON.stringify({ name: "zcore", version: "2.0.0" }),
    );
  });

  for (const { mcpImplementation, verdict, expectedJudgement } of [
    {
      mcpImplementation: "builtin",
      verdict: "refuses",
      expectedJudgement: {
        ok: false,
        cause: 'Plugin "zcore" is no longer installable: unsupported mcp',
      },
    },
    { mcpImplementation: "adapter", verdict: "admits", expectedJudgement: { ok: true } },
  ] as const) {
    test(`D-P3-11: ${verdict} a move to a version that adds an sse server under the run's ${mcpImplementation} MCP`, async (t) => {
      // arrange
      const seeded = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
      await writeFile(
        path.join(seeded.pluginRoot, ".mcp.json"),
        JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
      );
      const context = {
        ...seeded.context,
        softDeps: { ...seeded.context.softDeps, mcpImplementation },
      };

      // act
      const judgement = await judgeDependencyMove(request(), context);

      // assert
      assert.deepStrictEqual(
        judgement.ok ? { ok: true } : { ok: false, cause: judgement.cause },
        expectedJudgement,
      );
    });
  }

  test("D-MB-06 / D-P3-13: admits a move to a version that keeps an sse server its record already drops under the run's built-in MCP", async (t) => {
    // arrange
    const seeded = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    const events = { type: "sse", url: "http://127.0.0.1:9/sse" };
    await writeFile(
      path.join(seeded.pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { events } }),
    );
    const state = await loadState(seeded.context.locations.extensionRoot);
    const record = state.marketplaces.mp?.plugins.zcore;
    assert.ok(record !== undefined);
    record.compatibilityBasis = "neutral";
    record.mcpServerConfigs = [{ name: "events", config: events }];
    await saveState(seeded.context.locations.extensionRoot, state);
    const context = {
      ...seeded.context,
      softDeps: { ...seeded.context.softDeps, mcpImplementation: "builtin" as const },
    };

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.deepStrictEqual(
      judgement.ok
        ? { ok: true, toVersion: judgement.prepared.toVersion }
        : { ok: false, cause: judgement.cause },
      { ok: true, toVersion: "2.0.0" },
    );
  });

  test("refuses a move whose catalog version falls outside the requester's range", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "1.5.0" });

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause:
        'version 1.5.0 falls outside what the combined range admits (^2.0.0) -- required by "widget@mp"',
    });
  });

  for (const [label, policy, blocked] of [
    ["manual update", UPDATE_POLICY, true],
    ["background update", { ...UPDATE_POLICY, newestOnly: true }, undefined],
    ["catalog move", { ...UPDATE_POLICY, searchReleaseTags: false }, undefined],
  ] as const) {
    test(`an engine refusal leaves the manual update hint only when a search remains possible (${label})`, async (t) => {
      // arrange
      const { context, pluginRoot } = await seedDependency(t, {
        recorded: "1.0.0",
        offered: "2.0.0",
      });
      const state = await loadState(context.locations.extensionRoot);
      const mp = state.marketplaces.mp;
      assert.ok(mp);
      const url = "https://example.com/tools.git";
      mp.source = { kind: "url", raw: url, url };
      await saveState(context.locations.extensionRoot, state);
      await writeFile(
        path.join(pluginRoot, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "zcore", version: "2.0.0", engines: { "claude-code": ">=99.0.0" } }),
      );
      const before = await readFile(context.locations.stateJsonPath, "utf8");

      // act
      const judgement = await judgeDependencyMove(request(), {
        ...context,
        policy,
        constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
      });

      // assert
      assert.ok(!judgement.ok);
      assert.equal(judgement.updateBlocked, blocked);
      assert.match(judgement.cause, /"zcore" 2.0.0 needs Claude Code >=99.0.0/);
      assert.equal(await readFile(context.locations.stateJsonPath, "utf8"), before);
    });
  }

  test("WR-1: refuses a move whose only candidate is a version the plan ruled out", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });

    // act
    const judgement = await judgeDependencyMove(request({ excludedVersions: ["2.0.0"] }), context);

    // assert
    assert.deepStrictEqual(judgement.ok, false);
  });

  test("WR-1: refuses a ruled-out version no range can name", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "release-7" });

    // act
    const judgement = await judgeDependencyMove(
      request({
        requesters: [{ key: "widget@mp", ranges: [">=2.0.0"] }],
        excludedVersions: ["release-7"],
      }),
      context,
    );

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause: "version release-7 was ruled out by the plan",
    });
  });

  test("D-PL3-16: a ruled-out version past 64 code units is cut in the refusal", async (t) => {
    // arrange
    const offered = `release-7-${"z".repeat(66)}`;
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered });

    // act
    const judgement = await judgeDependencyMove(
      request({
        requesters: [{ key: "widget@mp", ranges: [">=2.0.0"] }],
        excludedVersions: [offered],
      }),
      context,
    );

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause: `version release-7-${"z".repeat(54)}\u2026 was ruled out by the plan`,
    });
  });

  test("refuses a move whose new version's names another plugin already owns", async (t) => {
    // arrange
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });
    const state = await loadState(context.locations.extensionRoot);
    const mp = state.marketplaces.mp;
    assert.ok(mp !== undefined);
    mp.plugins.other = recordedPlugin("1.0.0", pluginRoot);
    await saveState(context.locations.extensionRoot, state);

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause: 'Cross-plugin name conflict:\n  - skill "zcore-tool" already owned by plugin "other"',
      updateBlocked: true,
    });
  });

  test("refuses a dependency already at the newest version it can move to", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "2.0.0", offered: "2.0.0" });

    // act
    const judgement = await judgeDependencyMove(request({ recordedVersion: "2.0.0" }), context);

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause: "version 2.0.0 is the newest version it can move to",
    });
  });

  test("D-PL3-16: a newest version past 64 code units is cut in the refusal", async (t) => {
    // arrange
    const version = `2.0.0-${"z".repeat(70)}`;
    const { context } = await seedDependency(t, { recorded: version, offered: version });

    // act
    const judgement = await judgeDependencyMove(
      request({
        recordedVersion: version,
        requesters: [{ key: "widget@mp", ranges: [">=2.0.0-0"] }],
      }),
      context,
    );

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause: `version 2.0.0-${"z".repeat(58)}\u2026 is the newest version it can move to`,
    });
  });

  test("refuses a dependency the scope does not record with what the update found", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });

    // act
    const judgement = await judgeDependencyMove(
      request({ key: "absent@mp", name: "absent" }),
      context,
    );

    // assert
    assert.deepStrictEqual(judgement, { ok: false, cause: "not installed" });
  });

  test("refuses a move whose preflight throws with the error's message", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    await writeFile(context.locations.stateJsonPath, "{");

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.strictEqual(judgement.ok, false);
  });

  test("judges with the operation's consent to a partial install", async (t) => {
    // arrange
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });
    await writeFile(path.join(pluginRoot, ".lsp.json"), "{}");

    // act
    const judgement = await judgeDependencyMove(request(), {
      ...context,
      partial: true,
    });

    // assert
    assert.strictEqual(judgement.ok, true);
  });
});

describe("runDependencyMove", () => {
  for (const changed of [false, true]) {
    test(`a dependency move requires the exact compatible commit that planning chose (changed: ${changed})`, async (t) => {
      // arrange
      const { context, pluginRoot } = await seedDependency(t, {
        recorded: "1.0.0",
        offered: "2.2.0",
      });
      const manifest = path.join(context.cwd, "mp-src", ".claude-plugin", "marketplace.json");
      const url = "https://example.com/core";
      await writeFile(
        manifest,
        JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [{ name: "zcore", source: { source: "url", url } }],
        }),
      );
      const tag = path.join(context.cwd, "earlier");
      await cp(pluginRoot, tag, { recursive: true });
      await writeFile(
        path.join(pluginRoot, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "zcore", version: "2.2.0", engines: { "claude-code": ">=99.0.0" } }),
      );
      await writeFile(
        path.join(tag, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "zcore", version: "2.1.0" }),
      );
      const probes: string[][] = [];
      const candidate: DependencyMoveContext = {
        ...context,
        constraintGate: (gate) => {
          const first = gate.releaseBounds === undefined;
          probes.push([...(gate.excludedVersions ?? []), ...(gate.releaseBounds ?? [])]);
          const oid = changed && probes.length === 4 ? "changed" : "chosen";
          return Promise.resolve({
            kind: "admits",
            range: "^2.0.0",
            holders: [{ key: "widget@mp", range: "^2.0.0", disabled: false }],
            pin: first ? { oid: "latest", version: "2.2.0" } : { oid, version: "2.1.0" },
            fellBackToCurrentCopy: false,
            disclosure: "highest",
          });
        },
        cloneCacheSeam: {
          ...seamWith(
            createGitOps({ fixtureSourceDir: pluginRoot, head: INSTALL_HOST_HEAD }).gitOps,
          ),
          materializePluginClone: ({ pin }) => Promise.resolve(pin === "latest" ? pluginRoot : tag),
        },
      };
      const requested = request({ excludedVersions: ["2.1.1"] });

      // act
      const judgement = await judgeDependencyMove(requested, candidate);
      assert.ok(judgement.ok);
      const result = await runDependencyMove(
        { request: requested, version: judgement.prepared.toVersion },
        candidate,
      );

      // assert
      const pair = [["2.1.1"], ["2.1.1", ">1.0.0", "<2.2.0-0"]];
      assert.deepEqual(probes, [...pair, ...pair]);
      assert.equal(judgement.prepared.toVersion, "2.1.0-chosen");
      assert.equal(result.landed, !changed);
      const state = await loadState(context.locations.extensionRoot);
      assert.equal(
        state.marketplaces.mp?.plugins.zcore?.version,
        changed ? "1.0.0" : "2.1.0-chosen",
      );
      if (changed) {
        assert.match(
          result.rows[0]?.cause?.message ?? "",
          /2.1.0-changed is not version 2.1.0-chosen/,
        );
      }
    });
  }

  test("moves a dependency into range and reports its update row by its full key", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });

    // act
    const run = await runDependencyMove(move("2.0.0"), context);

    // assert
    assert.deepStrictEqual(run, {
      landed: true,
      rows: [
        {
          status: "updated",
          name: "zcore@mp",
          scope: "project",
          from: "1.0.0",
          to: "2.0.0",
          dependencies: [],
          reasons: ["dependency current copy"],
          cause: new Error('constrained to the combined range (^2.0.0) -- required by "widget@mp"'),
          severity: "info",
          needsReload: true,
        },
      ],
    });
    const state = await loadState(context.locations.extensionRoot);
    assert.deepStrictEqual(state.marketplaces.mp?.plugins.zcore, {
      ...recordedPlugin("2.0.0", pluginRoot),
      compatibilityBasis: "neutral",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      userConfig: null,
      updatedAt: "2026-01-02T00:00:00.001Z",
    });
  });

  test("carries other staging warnings and MCP notices while the dependency row owns its package note", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });
    const duplicate = path.join(pluginRoot, "skills", "zcore-tool");
    await mkdir(duplicate, { recursive: true });
    await writeFile(path.join(duplicate, "SKILL.md"), "---\nname: tool\n---\n");
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { server1: { command: "node" } } }),
    );
    await mkdir(path.dirname(context.locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(context.locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');
    await writeFile(
      path.join(pluginRoot, "package.json"),
      JSON.stringify({ dependencies: { "pkd-dep": "1.0.0" } }),
    );
    await writeFile(path.join(pluginRoot, "package-lock.json"), '{"lockfileVersion":3}');

    // act
    const run = await runDependencyMove(move("2.0.0"), context);

    // assert
    assert.deepStrictEqual(
      {
        landed: run.landed,
        diagnostics: run.stagingDiagnostics,
        notices: run.mcpConfigNotices,
      },
      {
        landed: true,
        diagnostics: [
          {
            plugin: "zcore",
            scope: "project",
            verb: "updated",
            warnings: [
              {
                kind: "discovery",
                message: `skill source "zcore-tool" in "${path.join(pluginRoot, "skills")}" elides to generated name "zcore-tool", already produced by skill source "tool"; ignoring duplicate.`,
              },
            ],
          },
        ],
        notices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
      },
    );
  });

  test("keeps a failed dependency move's staging warning under that dependency", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });
    const duplicate = path.join(pluginRoot, "skills", "zcore-tool");
    await mkdir(duplicate, { recursive: true });
    await writeFile(path.join(duplicate, "SKILL.md"), "---\nname: tool\n---\n");
    const added = path.join(pluginRoot, "skills", "bar");
    await mkdir(added, { recursive: true });
    await writeFile(path.join(added, "SKILL.md"), "---\nname: bar\n---\n");
    await mkdir(context.locations.skillsTargetDir, { recursive: true });
    await writeFile(path.join(context.locations.skillsTargetDir, "zcore-bar"), "obstacle");

    // act
    const run = await runDependencyMove(move("2.0.0"), context);

    // assert
    assert.strictEqual(run.landed, false);
    assert.deepStrictEqual(run.stagingDiagnostics, [
      {
        plugin: "zcore",
        scope: "project",
        verb: "update failed",
        warnings: [
          {
            kind: "discovery",
            message: `skill source "zcore-tool" in "${path.join(pluginRoot, "skills")}" elides to generated name "zcore-tool", already produced by skill source "tool"; ignoring duplicate.`,
          },
        ],
      },
    ]);
  });

  for (const { situation, requesters, cause } of [
    {
      situation: "after its range disclosure",
      requesters: [{ key: "widget@mp", ranges: ["^2.0.0"] }],
      cause: (): Error =>
        new Error('constrained to the combined range (^2.0.0) -- required by "widget@mp"', {
          cause: new Error(PACKAGE_NOTE),
        }),
    },
    { situation: "alone", requesters: [], cause: (): Error => new Error(PACKAGE_NOTE) },
  ]) {
    test(`PKD-02: a moved dependency warns with its package note on the cause line ${situation}`, async (t) => {
      // arrange
      t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-02T00:00:00.000Z") });
      const { context, pluginRoot } = await seedDependency(t, {
        recorded: "1.0.0",
        offered: "2.0.0",
      });
      await writeFile(
        path.join(pluginRoot, "package.json"),
        JSON.stringify({ name: "zcore", dependencies: { "pkd-dep": "1.0.0" } }),
      );
      await writeFile(path.join(pluginRoot, "package-lock.json"), '{"lockfileVersion":3}');

      // act
      const run = await runDependencyMove(move("2.0.0", { requesters }), context);

      // assert
      const [row] = run.rows;
      assert.deepStrictEqual(
        [run.landed, run.rows.length, row?.status, row?.severity],
        [true, 1, "updated", "warning"],
      );
      assert.ok(row?.status === "updated");
      assert.deepStrictEqual(serializeCauseChain(row.cause), serializeCauseChain(cause()));
      assert.strictEqual(run.stagingDiagnostics, undefined);
    });
  }

  test("fails a move whose candidate is not the version the plan chose and keeps the record", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    const stateBefore = await readFile(context.locations.stateJsonPath, "utf8");

    // act
    const run = await runDependencyMove(move("2.1.0"), context);

    // assert
    assert.deepStrictEqual(run, {
      landed: false,
      rows: [
        {
          status: "failed",
          name: "zcore@mp",
          version: "1.0.0",
          reasons: [],
          cause: new Error("version 2.0.0 is not version 2.1.0, which the dependency plan chose"),
          severity: "error",
        },
      ],
    });
    assert.strictEqual(await readFile(context.locations.stateJsonPath, "utf8"), stateBefore);
  });

  test("WR-2: moves a disabled dependency's pin and reports the move as already disabled", async (t) => {
    // arrange
    const { context } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
      enabled: false,
    });

    // act
    const run = await runDependencyMove(move("2.0.0"), context);

    // assert
    assert.deepStrictEqual(run, {
      landed: true,
      rows: [
        {
          status: "updated",
          name: "zcore@mp",
          from: "1.0.0",
          to: "2.0.0",
          dependencies: [],
          reasons: ["already disabled"],
          severity: "info",
          needsReload: false,
        },
      ],
    });
    const state = await loadState(context.locations.extensionRoot);
    assert.deepStrictEqual(
      [
        state.marketplaces.mp?.plugins.zcore?.version,
        state.marketplaces.mp?.plugins.zcore?.enabled,
      ],
      ["2.0.0", false],
    );
  });

  test("reports a dependency already at the planned version as landed with no row", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "2.0.0", offered: "2.0.0" });

    // act
    const run = await runDependencyMove(move("2.0.0", { recordedVersion: "2.0.0" }), context);

    // assert
    assert.deepStrictEqual(run, { landed: true, rows: [] });
  });

  test("reports a move that does not land as failed with what the update found", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "1.5.0" });

    // act
    const run = await runDependencyMove(move("1.5.0"), context);

    // assert
    assert.deepStrictEqual(run, {
      landed: false,
      rows: [
        {
          status: "failed",
          name: "zcore@mp",
          version: "1.0.0",
          reasons: ["dependents constrain"],
          cause: new Error(
            'version 1.5.0 falls outside what the combined range admits (^2.0.0) -- required by "widget@mp"',
          ),
          severity: "error",
        },
      ],
    });
  });

  test("reports a dependency the scope no longer records as a failed move at the version the plan read", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });

    // act
    const run = await runDependencyMove(
      move("2.0.0", { key: "absent@mp", name: "absent", recordedVersion: "1.1.0" }),
      context,
    );

    // assert
    assert.deepStrictEqual(run, {
      landed: false,
      rows: [
        {
          status: "failed",
          name: "absent@mp",
          version: "1.1.0",
          reasons: ["not installed"],
          cause: new Error("not installed"),
          severity: "error",
        },
      ],
    });
  });

  test("leaves a throw from the update runner to its caller", async (t) => {
    // arrange
    const { context } = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    const diskFull = new Error("disk full");

    // act & assert
    await assert.rejects(
      runDependencyMove(move("2.0.0"), {
        ...context,
        stateTransaction: { saveState: () => Promise.reject(diskFull) },
      }),
      diskFull,
    );
  });
});

describe("supersedePinRefreshes", () => {
  const refresh = {
    row: {
      status: "updated",
      name: "ddd@mp",
      from: "1.0.0",
      to: "2.0.0",
      dependencies: [],
      reasons: ["already disabled"],
      severity: "info",
      needsReload: false,
    },
  } as const;
  const moved = {
    row: {
      status: "updated",
      name: "aaa@mp",
      from: "1.0.0",
      to: "2.0.0",
      dependencies: [],
      severity: "info",
      needsReload: true,
    },
  } as const;
  const failed = {
    row: { status: "failed", name: "zzz@mp", reasons: [], severity: "error" },
  } as const;

  test("WR-2: drops the pin refresh of a dependency a later row reports", () => {
    // act
    const kept = supersedePinRefreshes(
      [refresh, moved, failed],
      new Set(["ddd@mp", "aaa@mp", "zzz@mp"]),
    );

    // assert
    assert.deepStrictEqual(kept, [moved, failed]);
  });

  test("WR-2: keeps the pin refresh of a dependency no later row reports", () => {
    // act
    const kept = supersedePinRefreshes([refresh, moved], new Set(["aaa@mp"]));

    // assert
    assert.deepStrictEqual(kept, [refresh, moved]);
  });
});

describe("failedMoveRow", () => {
  test("reports a move that threw at the version it kept, its cause with every path redacted", () => {
    // act
    const row = failedMoveRow(
      request(),
      new Error("EACCES: permission denied, copyfile '/home/u/.pi/skills-staging/x/notes.md'"),
    );

    // assert
    assert.deepStrictEqual(row, {
      status: "failed",
      name: "zcore@mp",
      version: "1.0.0",
      reasons: [],
      cause: new Error("EACCES: permission denied, copyfile '[redacted path]'"),
      severity: "error",
    });
  });

  test("reports a move that threw nothing as failed with an empty cause", () => {
    // act
    const row = failedMoveRow(request(), undefined);

    // assert
    assert.deepStrictEqual(row.status === "failed" && row.cause, new Error("undefined"));
  });
});

describe("the operation's claims reader", () => {
  /** A user-scope move of `zcore` to a version with the workflow `greet` (D-SI-02). */
  async function seedWorkflowMove(t: TestContext): Promise<DependencyMoveContext> {
    const { context, pluginRoot } = await seedDependency(t, {
      recorded: "1.0.0",
      offered: "2.0.0",
    });
    await mkdir(path.join(pluginRoot, "workflows"));
    await writeFile(
      path.join(pluginRoot, "workflows", "greet.js"),
      'export const meta = { name: "greet", description: "Greets." };\n',
    );
    const { cwd } = context;
    const user = locationsFor("user", cwd);
    await mkdir(user.extensionRoot, { recursive: true });
    await saveState(user.extensionRoot, await loadState(context.locations.extensionRoot));
    await mkdir(path.dirname(user.workflowsSavedDir), { recursive: true });
    await symlink(
      path.dirname(user.workflowsSavedDir),
      path.dirname(context.locations.workflowsSavedDir),
    );
    return { ...context, scope: "user", locations: user };
  }

  const unreadableClaims = () => Promise.resolve({ kind: "unreadable" as const });

  test("D-SI-02: judging a move refuses it when the operation's reader cannot read the other claims", async (t) => {
    // arrange
    const context = await seedWorkflowMove(t);

    // act
    const judgement = await judgeDependencyMove(request(), {
      ...context,
      readWorkflowClaims: unreadableClaims,
    });

    // assert
    assert.deepStrictEqual(judgement, {
      ok: false,
      cause: new WorkflowClaimsUnreadableError("project").message,
      updateBlocked: true,
    });
  });

  test("D-SI-02: making a move fails it when the operation's reader cannot read the other claims", async (t) => {
    // arrange
    const context = await seedWorkflowMove(t);

    // act
    const moved = runDependencyMove(move("2.0.0"), {
      ...context,
      readWorkflowClaims: unreadableClaims,
    });

    // assert
    await assert.rejects(moved, new WorkflowClaimsUnreadableError("project"));
    assert.strictEqual(
      (await loadState(context.locations.extensionRoot)).marketplaces.mp?.plugins.zcore?.version,
      "1.0.0",
    );
  });
});

describe("the operation's transport context", () => {
  /** D-SG-19: a transport context whose checks must not run, for a case that never plans. */
  function unplannedTransportContext(): PluginTransportContext {
    const unasked = (): Promise<never> => Promise.reject(new Error("no plan is made"));
    return createPluginTransportContext({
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
  }

  /**
   * A move context over a cold pinned git candidate whose clone records the
   * transport it was given and stops there.
   */
  async function cloneRecordingContext(t: TestContext): Promise<{
    readonly context: DependencyMoveContext;
    readonly transports: Array<CloneTransport | undefined>;
    readonly transportContext: PluginTransportContext;
  }> {
    const seeded = await seedDependency(t, { recorded: "1.0.0", offered: "2.0.0" });
    await pinGitCandidate(seeded.context);
    const transportContext = unplannedTransportContext();
    const transports: Array<CloneTransport | undefined> = [];
    const inner = seamWith(
      createGitOps({ fixtureSourceDir: seeded.pluginRoot, head: INSTALL_HOST_HEAD }).gitOps,
    );
    return {
      transports,
      transportContext,
      context: {
        ...seeded.context,
        transportContext,
        cloneCacheSeam: {
          ...inner,
          materializePluginClone(args) {
            transports.push(args.transport);
            return Promise.reject(new Error("the clone stops here"));
          },
        },
        constraintGate: () => Promise.resolve({ kind: "unconstrained" }),
      },
    };
  }

  test("D-SG-19: judging a move clones its candidate over the operation's transport context", async (t) => {
    // arrange
    const { context, transports, transportContext } = await cloneRecordingContext(t);

    // act
    const judgement = await judgeDependencyMove(request(), context);

    // assert
    assert.deepStrictEqual(judgement, { ok: false, cause: "the clone stops here" });
    assert.deepStrictEqual(
      transports.map((transport) => transport && [transport.notes, transport.subject]),
      [[transportContext.notes, "zcore@mp"]],
    );
  });

  test("D-SG-19: making a move clones its candidate over the operation's transport context", async (t) => {
    // arrange
    const { context, transports, transportContext } = await cloneRecordingContext(t);

    // act
    const run = await runDependencyMove(move("2.0.0"), context);

    // assert
    assert.strictEqual(run.landed, false);
    assert.deepStrictEqual(
      transports.map((transport) => transport && [transport.notes, transport.subject]),
      [[transportContext.notes, "zcore@mp"]],
    );
  });
});
