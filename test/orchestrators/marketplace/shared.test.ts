import assert from "node:assert/strict";
import { mkdir, readFile, readdir, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import { GENERATED_AGENT_MARKER } from "../../../extensions/pi-claude-marketplace/bridges/agents/marker.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  AgentsUnstageFailureError,
  DEFAULT_GIT_OPS,
  DEFAULT_GITHUB_SSH_OPS,
  defaultPluginTransportContext,
  cascadeUnstagePlugin,
  loadVisibleMarketplaces,
  crossScopeFlag,
  foldUnstageNotices,
  fsErrnoReason,
  invalidStoredRecord,
  marketplaceFailureRows,
  marketplaceInOtherScope,
  marketplaceNotAddedMessage,
  marketplaceLayerVerdict,
  narrowCascadeFailure,
  recordedManifestPath,
  resolveScopeOrNotifyNotAdded,
  WorkflowsUnstageFailureError,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  InvalidStateJsonError,
  InvalidStoredSourceError,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import * as defaultGit from "../../../extensions/pi-claude-marketplace/platform/git.ts";
import { atomicWriteJson } from "../../../extensions/pi-claude-marketplace/shared/atomic-json.ts";
import { McpConfigFileError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  InvalidMarketplaceManifestError,
  MarketplaceInBaseLayerOnlyError,
  MarketplaceInLocalLayerOnlyError,
  MarketplaceNotFoundError,
  PluginShapeError,
  WorkflowClaimsUnreadableError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { SymlinkRefusedError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { PLAIN_BLOCK, sameGrantForms } from "../../bridges/agents/agent-grant-seeds.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type {
  GitOps,
  MarketplaceLayerVerdict,
  UnstageOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type { AgentsIndex } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-schema.ts";
import type {
  ConfigLoadResult,
  ScopeConfig,
} from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type MarketplaceRecord = ExtensionState["marketplaces"][string];
type PluginRecord = MarketplaceRecord["plugins"][string];
type PlanWorkflows = NonNullable<Parameters<typeof cascadeUnstagePlugin>[5]>;
type ReadClaims = NonNullable<Parameters<typeof cascadeUnstagePlugin>[6]>;

interface NotificationExpectation {
  readonly message: string;
  readonly severity: "error";
}

void (DEFAULT_GIT_OPS satisfies GitOps);
void ({
  ok: true,
  dropped: { skills: [], commands: [], agents: [], hooks: [], mcpServers: [], workflows: [] },
} satisfies UnstageOutcome);

test("marketplaceNotAddedMessage omits optional fields when both scopes miss", () => {
  assert.deepStrictEqual(marketplaceNotAddedMessage({ name: "tools", scope: undefined }), {
    kind: "marketplace-not-added",
    name: "tools",
  });
});

test("marketplaceNotAddedMessage includes the requested scope and cross-scope hint", () => {
  assert.deepStrictEqual(
    marketplaceNotAddedMessage({ name: "tools", scope: "user", presentInOtherScope: true }),
    {
      kind: "marketplace-not-added",
      name: "tools",
      scope: "user",
      presentInOtherScope: true,
    },
  );
});

function pluginRecord(resources: Partial<PluginRecord["resources"]> = {}): PluginRecord {
  return {
    version: "1.2.3",
    resolvedSource: "/plugins/sample",
    compatibility: {
      installable: true,
      notes: [],
      supported: [],
      unsupported: [],
    },
    resources: {
      skills: resources.skills ?? [],
      prompts: resources.prompts ?? [],
      agents: resources.agents ?? [],
      hooks: resources.hooks ?? [],
      mcpServers: resources.mcpServers ?? [],
      workflows: resources.workflows ?? [],
    },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-08-31T12:00:00.000Z",
    updatedAt: "2026-08-31T12:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
}

function marketplaceRecord(name: string, scope: Scope, cwd: string): MarketplaceRecord {
  return {
    name,
    scope,
    source: { kind: "path", raw: `./${name}`, logical: `./${name}` },
    addedFromCwd: cwd,
    manifestPath: path.join(cwd, `${name}.marketplace.json`),
    marketplaceRoot: path.join(cwd, name),
    plugins: {},
    lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
  };
}

async function createProjectScope(
  t: TestContext,
  label: string,
): Promise<{ readonly cwd: string; readonly locations: ScopedLocations }> {
  // WPTH-04: `workflowsSavedDir` sits under the engine's storage root, which
  // `PI_CODING_AGENT_DIR` or else `os.homedir()` decides, so a cascade that
  // unlinks a recorded envelope would reach the real user's saved workflows
  // unless both are relocated first.
  const { cwd } = await createHermeticEnvironment(t, `marketplace-shared-${label}-`);
  const locations = locationsFor("project", cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  return { cwd, locations };
}

async function createHermeticScopes(
  t: TestContext,
  label: string,
): Promise<{
  readonly cwd: string;
  readonly userLocations: ScopedLocations;
  readonly projectLocations: ScopedLocations;
}> {
  const { cwd } = await createHermeticEnvironment(t, `marketplace-shared-${label}-`);
  return {
    cwd,
    userLocations: locationsFor("user", cwd),
    projectLocations: locationsFor("project", cwd),
  };
}

async function saveMarketplaces(
  locations: ScopedLocations,
  records: readonly MarketplaceRecord[],
): Promise<void> {
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: Object.fromEntries(records.map((record) => [record.name, record])),
  });
}

/**
 * The strict context boundary for `resolveScopeOrNotifyNotAdded`. D-05: the
 * not-added emission renders from the run's snapshot, so no tool inventory
 * is present to probe.
 */
function notificationBoundary(expectation?: NotificationExpectation): {
  readonly ctx: ExtensionContext;
  readonly run: NotificationRun;
  verifyAll(): void;
} {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "extension UI" });
  if (expectation !== undefined) {
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(1);
    when(() => ctx.ui).thenReturn(ui);
    when(() => {
      ui.notify(expectation.message, expectation.severity);
    }).thenReturn(undefined);
  }

  return {
    ctx,
    run: runWithNothingLoaded(),
    verifyAll(): void {
      verify(ctx);
      verify(ui);
    },
  };
}

function ownedAgentFile(generatedName: string): string {
  return `---\nname: ${generatedName}\ntools: read\n---\n\n<!--\n${GENERATED_AGENT_MARKER}\n-->\n\nBody.\n`;
}

async function seedAgent(
  locations: ScopedLocations,
  marketplace: string,
  plugin: string,
  contents: string,
): Promise<{ readonly generatedName: string; readonly targetPath: string }> {
  const generatedName = `pi-claude-marketplace-${plugin}-agent`;
  const targetPath = path.join(locations.agentsDir, `${generatedName}.md`);
  await mkdir(locations.agentsDir, { recursive: true });
  await writeFile(targetPath, contents);
  const agentsIndex: AgentsIndex = {
    schemaVersion: 1,
    agents: [
      {
        plugin,
        marketplace,
        sourceAgent: "agent",
        generatedName,
        sourcePath: "/plugins/sample/agents/agent.md",
        targetPath,
        sourceHash: "source-hash",
        droppedFields: [],
        droppedTools: [],
        warnings: [],
        ...sameGrantForms(PLAIN_BLOCK),
      },
    ],
  };
  await atomicWriteJson(locations.agentsIndexPath, agentsIndex);
  return { generatedName, targetPath };
}

/**
 * Seeds one saved workflow envelope, in the three-key shape the workflows
 * bridge writes. Composes the path with `path.join` rather than the
 * asynchronous `locations.workflowArtifactPath`, because a forgotten `await`
 * on the latter yields a leaf named after a promise instead of throwing.
 */
async function seedWorkflowEnvelope(
  locations: ScopedLocations,
  generatedName: string,
): Promise<string> {
  const target = path.join(locations.workflowsSavedDir, `${generatedName}.json`);
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  await writeFile(
    target,
    JSON.stringify({
      name: generatedName,
      description: "greets",
      script: 'export const meta = { name: "greet", description: "greets" };\n',
    }),
  );
  return target;
}

async function seedFullCascade(
  locations: ScopedLocations,
  marketplace: string,
  plugin: string,
): Promise<{
  readonly record: PluginRecord;
  readonly agentName: string;
  readonly workflowName: string;
  readonly workflowPath: string;
}> {
  const skillDir = path.join(locations.skillsTargetDir, "sample-skill");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: sample-skill\n---\nBody.\n");

  await mkdir(locations.promptsTargetDir, { recursive: true });
  await writeFile(path.join(locations.promptsTargetDir, "sample-command.md"), "Command.\n");

  const agentName = `pi-claude-marketplace-${plugin}-agent`;
  await seedAgent(locations, marketplace, plugin, ownedAgentFile(agentName));

  const hookFile = path.join(locations.hooksDir, plugin, "hooks.json");
  await mkdir(path.dirname(hookFile), { recursive: true });
  await writeFile(hookFile, '{"hooks":{}}');

  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    JSON.stringify({
      mcpServers: {
        "sample-server": {
          command: "node",
          _piClaudeMarketplace: { plugin, marketplace },
        },
      },
    }),
  );

  const workflowName = `${plugin}:greet`;
  const workflowPath = await seedWorkflowEnvelope(locations, workflowName);

  return {
    record: pluginRecord({
      skills: ["sample-skill"],
      prompts: ["sample-command"],
      agents: [agentName],
      hooks: [plugin],
      mcpServers: ["sample-server"],
      workflows: [workflowName],
    }),
    agentName,
    workflowName,
    workflowPath,
  };
}

test("DEFAULT_GIT_OPS exposes each platform git function the orchestrators call by exact reference", () => {
  // arrange
  const expectedReferences = {
    clone: defaultGit.clone,
    fetchCommit: defaultGit.fetchCommit,
    checkout: defaultGit.checkout,
    checkoutPinnedCommit: defaultGit.checkoutPinnedCommit,
    updateSubmodules: defaultGit.updateSubmodules,
    listIndexEntries: defaultGit.listIndexEntries,
    readGitlinkCommit: defaultGit.readGitlinkCommit,
    readSubmodulePaths: defaultGit.readSubmodulePaths,
    grepCached: defaultGit.grepCached,
    resolveRef: defaultGit.resolveRef,
    resolveRemoteRef: defaultGit.resolveRemoteRef,
    listRemotes: defaultGit.listRemotes,
  };

  // act
  const references = Object.fromEntries(
    Object.keys(expectedReferences).map((name) => [name, Reflect.get(DEFAULT_GIT_OPS, name)]),
  );

  // assert
  assert.deepStrictEqual(references, expectedReferences);
});

test("T-04-15: DEFAULT_GITHUB_SSH_OPS probes the refusing ssh that the test run puts first on PATH", async () => {
  // act
  const probed = await DEFAULT_GITHUB_SSH_OPS.probe();

  // assert
  assert.strictEqual(probed, "not-configured");
});

test("D-SG-18: DEFAULT_GITHUB_SSH_OPS reads no ssh choice in this process's environment and isolated home", async () => {
  // act
  const chosen = await DEFAULT_GITHUB_SSH_OPS.userOverride();

  // assert
  assert.strictEqual(chosen, false);
});

test("D-SG-18: DEFAULT_GITHUB_SSH_OPS reads a url no insteadOf names as not rewritten", async () => {
  // act
  const checked = await DEFAULT_GITHUB_SSH_OPS.urlRewritten("git@git.example.invalid:acme/ghp.git");

  // assert
  assert.deepStrictEqual(checked, { rewritten: false, exitCode: 0 });
});

test("D-SG-18: DEFAULT_GITHUB_SSH_OPS reads the refusing ssh's -G config as a direct hop", async () => {
  // act
  const hop = await DEFAULT_GITHUB_SSH_OPS.showsDirectGitHub();

  // assert
  assert.deepStrictEqual(hop, { kind: "ran", direct: true, exitCode: 0 });
});

test("SG-SSH-05: DEFAULT_GITHUB_SSH_OPS reads the refusing ssh's -G config through git as a direct hop", async () => {
  // act
  const direct = await DEFAULT_GITHUB_SSH_OPS.showsDirectGitHubThroughGit(
    "git@github.com:acme/ghp.git",
  );

  // assert
  assert.strictEqual(direct, true);
});

test("D-SG-24: defaultPluginTransportContext reads its force from the environment it is given", () => {
  // act
  const context = defaultPluginTransportContext({ CLAUDE_CODE_PLUGIN_PREFER_HTTPS: "1" });

  // assert
  assert.strictEqual(context.force, "prefer-https");
});

test("D-SG-18: defaultPluginTransportContext checks the user's settings through the default port", async (t) => {
  // arrange
  const previous = process.env.CLAUDE_CODE_PLUGIN_PREFER_HTTPS;
  delete process.env.CLAUDE_CODE_PLUGIN_PREFER_HTTPS;
  t.after(() => {
    if (previous !== undefined) {
      process.env.CLAUDE_CODE_PLUGIN_PREFER_HTTPS = previous;
    }
  });

  // act
  const context = defaultPluginTransportContext();

  // assert
  assert.strictEqual(await context.checks.userOverride(), false);
  assert.strictEqual(await context.checks.probe(), "not-configured");
  assert.strictEqual(context.notes.noteFor("ghp@gits"), undefined);
});

test("AgentsUnstageFailureError preserves its typed failures and standard Error fields", () => {
  // arrange
  const failedAgents = [
    {
      generatedName: "pi-claude-marketplace-sample-agent",
      targetPath: "/scope/agents/pi-claude-marketplace-sample-agent.md",
      reason: "foreign content",
    },
  ];

  // act
  const error = new AgentsUnstageFailureError("Failed to remove 1 agent", failedAgents);

  // assert
  assert.equal(error.name, "AgentsUnstageFailureError");
  assert.equal(error.message, "Failed to remove 1 agent");
  assert.strictEqual(error.failedAgents, failedAgents);
  assert.ok(error instanceof Error);
});

test("WorkflowsUnstageFailureError freezes a defensive copy of its typed failures", () => {
  // arrange
  const failedWorkflows = [{ name: "sample:build", reason: "EPERM: operation not permitted" }];

  // act
  const error = new WorkflowsUnstageFailureError("Failed to remove 1 workflow", failedWorkflows);
  failedWorkflows.push({ name: "sample:deploy", reason: "EACCES: permission denied" });

  // assert -- WLIF-03: unlike the agents sibling next door, the payload is a
  // FROZEN COPY. The names identify executable files left on disk and the
  // error is read long after the bridge returned, so a later mutation of the
  // caller's array must not reach the field.
  assert.equal(error.name, "WorkflowsUnstageFailureError");
  assert.equal(error.message, "Failed to remove 1 workflow");
  assert.ok(error instanceof Error);
  assert.notStrictEqual(error.failedWorkflows, failedWorkflows);
  assert.deepStrictEqual(error.failedWorkflows, [
    { name: "sample:build", reason: "EPERM: operation not permitted" },
  ]);
  assert.strictEqual(Object.isFrozen(error.failedWorkflows), true);
});

test("cascadeUnstagePlugin returns every removed resource in six-kind order", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-success");
  const { record, agentName, workflowName, workflowPath } = await seedFullCascade(
    locations,
    "official",
    "sample",
  );
  await stat(workflowPath);
  const expected: UnstageOutcome = {
    ok: true,
    dropped: {
      skills: ["sample-skill"],
      commands: ["sample-command"],
      agents: [agentName],
      hooks: ["sample"],
      mcpServers: ["sample-server"],
      workflows: [workflowName],
    },
    writtenMcpFiles: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  };

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.deepStrictEqual(outcome, expected);
  assert.equal("cause" in outcome, false);
  assert.equal(Object.isFrozen(outcome), true);
  assert.equal(Object.isFrozen(outcome.dropped), true);
  assert.equal(Object.values(outcome.dropped).every(Object.isFrozen), true);
  await assert.rejects(() => stat(workflowPath), { code: "ENOENT" });
});

test("cascadeUnstagePlugin removes every recorded workflow envelope", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-many");
  const firstPath = await seedWorkflowEnvelope(locations, "sample:greet");
  const secondPath = await seedWorkflowEnvelope(locations, "sample:farewell");
  const record = pluginRecord({ workflows: ["sample:greet", "sample:farewell"] });
  await stat(firstPath);
  await stat(secondPath);

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, true);
  assert.deepStrictEqual(outcome.dropped.workflows, ["sample:greet", "sample:farewell"]);
  await assert.rejects(() => stat(firstPath), { code: "ENOENT" });
  await assert.rejects(() => stat(secondPath), { code: "ENOENT" });
});

test("PI-14: cascadeUnstagePlugin drops the removed envelopes and surfaces a refusal on a linked envelope", async (t) => {
  // arrange -- the first recorded name finds a symbolic link at its envelope
  // path and refuses; the envelope recorded after it is still removed, and the
  // plugin record must not keep naming that envelope.
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-refusal");
  const currentPath = await seedWorkflowEnvelope(locations, "sample:greet");
  const outsidePath = path.join(locations.workflowsSavedDir, "..", "outside.json");
  await writeFile(outsidePath, "outside bytes\n");
  const linkedPath = path.join(locations.workflowsSavedDir, "sample:linked.json");
  await symlink(outsidePath, linkedPath, "file");
  const record = pluginRecord({ workflows: ["sample:linked", "sample:greet"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped.workflows, ["sample:greet"]);
  assert.ok(!outcome.ok && outcome.cause instanceof SymlinkRefusedError);
  assert.equal(outcome.cause.linkPath, linkedPath);
  await assert.rejects(() => stat(currentPath), { code: "ENOENT" });
  assert.equal(await readFile(outsidePath, "utf8"), "outside bytes\n");
});

test("WISO-04: cascadeUnstagePlugin keeps the file of a workflow the given reader finds claimed and reports it as kept, not dropped", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-kept");
  const keptPath = await seedWorkflowEnvelope(locations, "sample:greet");
  const removedPath = await seedWorkflowEnvelope(locations, "sample:wave");
  const keptBytes = await readFile(keptPath);
  const record = pluginRecord({ workflows: ["sample:greet", "sample:wave"] });
  const readClaims = mock<ReadClaims>({ exactParams: true, name: "read claims" });
  const planWorkflows = mock<PlanWorkflows>({ exactParams: true, name: "plan" });
  when(() => planWorkflows(cwd, "project", record, undefined, readClaims)).thenResolve({
    previousWorkflowNames: ["sample:greet", "sample:wave"],
    keep: new Set(["sample:greet"]),
  });

  // act
  const outcome = await cascadeUnstagePlugin(
    "sample",
    "official",
    locations,
    record,
    cwd,
    planWorkflows,
    readClaims,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    ok: true,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: [],
      workflows: ["sample:wave"],
    },
    keptWorkflows: ["sample:greet"],
  });
  assert.deepStrictEqual(await readFile(keptPath), keptBytes);
  await assert.rejects(() => stat(removedPath), { code: "ENOENT" });
  verify(planWorkflows);
  verify(readClaims);
});

test("D-SI-02: cascadeUnstagePlugin removes nothing of a plugin when its workflows may not be removed", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-refused");
  const skillFile = path.join(locations.skillsTargetDir, "sample-skill", "SKILL.md");
  await mkdir(path.dirname(skillFile), { recursive: true });
  await writeFile(skillFile, "skill bytes\n");
  const workflowPath = await seedWorkflowEnvelope(locations, "sample:greet");
  const workflowBytes = await readFile(workflowPath);
  const record = pluginRecord({ skills: ["sample-skill"], workflows: ["sample:greet"] });
  const refusal = new WorkflowClaimsUnreadableError("user");
  const planWorkflows = mock<PlanWorkflows>({ exactParams: true, name: "plan" });
  when(() => planWorkflows(cwd, "project", record, undefined, undefined)).thenReject(refusal);

  // act
  const outcome = await cascadeUnstagePlugin(
    "sample",
    "official",
    locations,
    record,
    cwd,
    planWorkflows,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    ok: false,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: [],
      mcpServers: [],
      workflows: [],
    },
    cause: refusal,
  });
  assert.equal(await readFile(skillFile, "utf8"), "skill bytes\n");
  assert.deepStrictEqual(await readFile(workflowPath), workflowBytes);
  verify(planWorkflows);
});

for (const { left, present, dropped } of [
  { left: "removes the file a stopped enable left", present: true, dropped: ["sample:greet"] },
  { left: "reports nothing when no file was left", present: false, dropped: [] },
]) {
  test(`WISO-06: cascadeUnstagePlugin of a disabled record ${left}`, async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "cascade-workflows-disabled");
    if (present) {
      await seedWorkflowEnvelope(locations, "sample:greet");
    }

    const record: PluginRecord = {
      ...pluginRecord({ workflows: ["sample:greet"] }),
      enabled: false,
    };

    // act
    const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

    // assert
    assert.deepStrictEqual(outcome, {
      ok: true,
      dropped: {
        skills: [],
        commands: [],
        agents: [],
        hooks: ["sample"],
        mcpServers: [],
        workflows: dropped,
      },
    });
    await assert.rejects(() => stat(path.join(locations.workflowsSavedDir, "sample:greet.json")), {
      code: "ENOENT",
    });
  });
}

test("cascadeUnstagePlugin reports an empty workflows axis for an empty inventory", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-empty");
  const neighbour = await seedWorkflowEnvelope(locations, "other:greet");
  const record = pluginRecord({ workflows: [] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, true);
  assert.deepStrictEqual(outcome.dropped.workflows, []);
  assert.equal("cause" in outcome, false);
  await stat(neighbour);
});

test("cascadeUnstagePlugin removes the RECORDED envelope name, not a re-derived one", async (t) => {
  // arrange -- the plugin source has since renamed its workflow, so a
  // re-derivation would target `sample:renamed`; the record is what names the
  // envelope actually on disk.
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-recorded-name");
  const recordedPath = await seedWorkflowEnvelope(locations, "sample:greet");
  const rederivedPath = await seedWorkflowEnvelope(locations, "sample:renamed");
  const record = pluginRecord({ workflows: ["sample:greet"] });
  await stat(recordedPath);

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.deepStrictEqual(outcome.dropped.workflows, ["sample:greet"]);
  await assert.rejects(() => stat(recordedPath), { code: "ENOENT" });
  await stat(rederivedPath);
});

test("cascadeUnstagePlugin leaves an adjacent plugin's envelope byte-unchanged", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-adjacent");
  const { record, workflowPath } = await seedFullCascade(locations, "official", "sample");
  const neighbourPath = await seedWorkflowEnvelope(locations, "neighbour:greet");
  const neighbourBytes = await readFile(neighbourPath, "utf8");
  await stat(workflowPath);

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, true);
  await assert.rejects(() => stat(workflowPath), { code: "ENOENT" });
  assert.equal(await readFile(neighbourPath, "utf8"), neighbourBytes);
});

test("cascadeUnstagePlugin removing twice reports no failure on the second pass", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-idempotent");
  const { record, workflowPath } = await seedFullCascade(locations, "official", "sample");
  await stat(workflowPath);

  // act
  const first = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);
  const second = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(first.ok, true);
  assert.deepStrictEqual(first.dropped.workflows, [record.resources.workflows[0]]);
  assert.equal(second.ok, true);
  assert.deepStrictEqual(second.dropped.workflows, []);
  assert.equal("cause" in second, false);
});

test("cascadeUnstagePlugin raises a typed workflows failure naming every unremovable name", async (t) => {
  // arrange -- a directory at a recorded envelope path makes `unlink` fail with
  // a non-ENOENT error, which is the accumulate-and-continue policy's trigger.
  const { cwd, locations } = await createProjectScope(t, "cascade-workflows-failure");
  const removablePath = await seedWorkflowEnvelope(locations, "sample:greet");
  await mkdir(path.join(locations.workflowsSavedDir, "sample:blocked-one.json"), {
    recursive: true,
  });
  await mkdir(path.join(locations.workflowsSavedDir, "sample:blocked-two.json"), {
    recursive: true,
  });
  const record = pluginRecord({
    skills: [],
    workflows: ["sample:greet", "sample:blocked-one", "sample:blocked-two"],
  });
  await stat(removablePath);

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.ok(outcome.cause instanceof WorkflowsUnstageFailureError);
  assert.deepStrictEqual(
    outcome.cause.failedWorkflows.map((f) => f.name),
    ["sample:blocked-one", "sample:blocked-two"],
  );
  assert.ok(
    outcome.cause.message.startsWith("Failed to remove 2 workflow(s): sample:blocked-one: "),
    `unexpected message: ${outcome.cause.message}`,
  );
  assert.ok(outcome.cause.message.includes("; sample:blocked-two: "));
  // The axes filled before the throw are still reported, and so is the name the
  // same pass did manage to remove.
  assert.deepStrictEqual(outcome.dropped.hooks, ["sample"]);
  assert.deepStrictEqual(outcome.dropped.workflows, ["sample:greet"]);
  await assert.rejects(() => stat(removablePath), { code: "ENOENT" });
});

test("AVAR-04 / ANAME-07 / D-PG9-14: foldUnstageNotices drops the variable, tool-rule and caFile notices of the removed servers and appends the unstage's notices", () => {
  // arrange
  const notices: McpConfigNotice[] = [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
    {
      kind: "variables-missing",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      names: ["API_SITE"],
    },
    {
      kind: "credentials-blanked",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      names: ["ANTHROPIC_API_KEY"],
    },
    {
      kind: "tool-rules-unenforced",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      fields: ["toolPermissions"],
    },
    {
      kind: "ca-file-removed",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      reason: "not-https",
    },
    {
      kind: "override-kept",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      fields: ["env"],
    },
    {
      kind: "variables-missing",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      names: ["API_SITE"],
    },
    {
      kind: "variables-missing",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_docs_",
      names: ["DOCS_SITE"],
    },
    {
      kind: "tool-rules-unenforced",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_docs_",
      fields: ["tools[].permission_policy"],
    },
    {
      kind: "ca-file-removed",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_docs_",
      reason: "not-https",
    },
  ];

  // act
  foldUnstageNotices(notices, {
    scope: "project",
    plugin: "hello",
    prefix: "hello",
    droppedServers: ["api"],
    notices: [
      {
        kind: "override-restored",
        scope: "project",
        file: "mcp-adapter.json",
        server: "plugin_hello_api_",
      },
    ],
  });

  // assert
  assert.deepStrictEqual(notices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
    {
      kind: "override-kept",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      fields: ["env"],
    },
    {
      kind: "variables-missing",
      scope: "user",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_api_",
      names: ["API_SITE"],
    },
    {
      kind: "variables-missing",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_docs_",
      names: ["DOCS_SITE"],
    },
    {
      kind: "tool-rules-unenforced",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_docs_",
      fields: ["tools[].permission_policy"],
    },
    {
      kind: "ca-file-removed",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "hello",
      server: "plugin_hello_docs_",
      reason: "not-https",
    },
    {
      kind: "override-restored",
      scope: "project",
      file: "mcp-adapter.json",
      server: "plugin_hello_api_",
    },
  ]);
});

test("D-PG10-21: foldUnstageNotices drops the option-blocked notice of each server that the unstage removed", () => {
  // arrange
  const blocked = (scope: "user" | "project", plugin: string, server: string): McpConfigNotice => ({
    kind: "option-blocked",
    scope,
    file: "mcp-adapter.json",
    plugin,
    server,
    marketplace: "mp",
    names: ["region"],
    reason: "unset",
  });
  const notices: McpConfigNotice[] = [
    blocked("project", "hello", "keyed"),
    blocked("project", "hello", "other"),
    blocked("user", "hello", "keyed"),
    blocked("project", "world", "keyed"),
  ];

  // act
  foldUnstageNotices(notices, {
    scope: "project",
    plugin: "hello",
    prefix: "hello",
    droppedServers: ["keyed"],
    notices: [],
  });

  // assert
  assert.deepStrictEqual(notices, [
    blocked("project", "hello", "other"),
    blocked("user", "hello", "keyed"),
    blocked("project", "world", "keyed"),
  ]);
});

test("D-PO5-03 / D-PO5-04: foldUnstageNotices drops the notices on a server without an entry that the unstage removed", () => {
  // arrange
  const noticesOf = (
    scope: "user" | "project",
    plugin: string,
    server: string,
  ): readonly McpConfigNotice[] => [
    {
      kind: "entry-fields-dropped",
      scope,
      file: "mcp-adapter.json",
      plugin,
      server,
      fields: ["caFile"],
    },
    {
      kind: "server-name-taken",
      scope,
      plugin,
      server,
      holder: "installation",
    },
    {
      kind: "agent-grant-left-out",
      scope,
      plugin,
      server,
      agent: `${plugin}:runner`,
      serverTool: `mcp__${server}`,
      tools: ["echo"],
      starts: true,
    },
  ];
  // This notice names no server, so it stays.
  const notUpdated = {
    kind: "agent-not-updated",
    scope: "project",
    plugin: "a",
    agent: "a:runner",
  } as const;
  // `plugin_a_b_c_` is the key of the server `b_c` of `a` and of the server `c` of `a_b`.
  const notices: McpConfigNotice[] = [
    ...noticesOf("project", "a", "plugin_a_b_c_"),
    ...noticesOf("project", "a", "plugin_a_other_"),
    ...noticesOf("user", "a", "plugin_a_b_c_"),
    ...noticesOf("project", "a_b", "plugin_a_b_c_"),
    notUpdated,
  ];

  // act
  foldUnstageNotices(notices, {
    scope: "project",
    plugin: "a",
    prefix: "a",
    droppedServers: ["b_c"],
    notices: [],
  });

  // assert
  assert.deepStrictEqual(notices, [
    ...noticesOf("project", "a", "plugin_a_other_"),
    ...noticesOf("user", "a", "plugin_a_b_c_"),
    ...noticesOf("project", "a_b", "plugin_a_b_c_"),
    notUpdated,
  ]);
});

test("AFILE-04: cascadeUnstagePlugin carries the notice for a commented mcp-adapter.json", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-comments");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '// user note\n{"mcpServers":{"sample-server":{"command":"node","_piClaudeMarketplace":{"plugin":"sample","marketplace":"official"}}}}\n',
  );
  const record = pluginRecord({ mcpServers: ["sample-server"] });
  const expected: UnstageOutcome = {
    ok: true,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: ["sample-server"],
      workflows: [],
    },
    mcpConfigNotices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
    writtenMcpFiles: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  };

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.deepStrictEqual(outcome, expected);
});

test("AFILE-01: cascadeUnstagePlugin writes a kept override back and reports the write-back", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-kept-override");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"sample-server":{"command":"node","disabled":true,"_piClaudeMarketplace":{"plugin":"sample","marketplace":"official","keptOverride":{"disabled":true}}}}}\n',
  );
  const record = pluginRecord({ mcpServers: ["sample-server"] });
  const expected: UnstageOutcome = {
    ok: true,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: ["sample-server"],
      workflows: [],
    },
    mcpConfigNotices: [
      {
        kind: "override-restored",
        scope: "project",
        file: "mcp-adapter.json",
        server: "sample-server",
      },
    ],
    writtenMcpFiles: [
      {
        path: locations.mcpAdapterJsonPath,
        bytes: Buffer.from(
          '{\n  "mcpServers": {\n    "sample-server": {\n      "disabled": true\n    }\n  }\n}\n',
        ),
      },
    ],
  };

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.deepStrictEqual(
    { outcome, file: await readFile(locations.mcpAdapterJsonPath, "utf8") },
    {
      outcome: expected,
      file: '{\n  "mcpServers": {\n    "sample-server": {\n      "disabled": true\n    }\n  }\n}\n',
    },
  );
});

test("AFILE-04: cascadeUnstagePlugin keeps the notice when a later slot fails", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-comments-failure");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '/* user note */ {"mcpServers":{"sample-server":{"command":"node","_piClaudeMarketplace":{"plugin":"sample","marketplace":"official"}}}}\n',
  );
  await mkdir(path.join(locations.workflowsSavedDir, "sample:blocked.json"), { recursive: true });
  const record = pluginRecord({ mcpServers: ["sample-server"], workflows: ["sample:blocked"] });

  // act
  const { cause, ...outcome } = await cascadeUnstagePlugin(
    "sample",
    "official",
    locations,
    record,
    cwd,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    ok: false,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: ["sample-server"],
      workflows: [],
    },
    mcpConfigNotices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
    writtenMcpFiles: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
  assert.ok(cause instanceof WorkflowsUnstageFailureError);
  assert.deepStrictEqual(
    cause.failedWorkflows.map((failure) => failure.name),
    ["sample:blocked"],
  );
});

for (const manifestName of ["sample", "tools"]) {
  test(`TR-03 / ANAME-01: cascadeUnstagePlugin reports the declared names of entries under their generated keys, in record order with ${manifestName} in plugin.json`, async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "cascade-mcp-keyed");
    const ownedServer =
      '{"command":"node","_piClaudeMarketplace":{"plugin":"sample","marketplace":"official"}}';
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      `{"mcpServers":{"plugin_${manifestName}_api_":${ownedServer},"plugin_${manifestName}_db_":${ownedServer}}}\n`,
    );
    const record = { ...pluginRecord({ mcpServers: ["db", "api"] }), manifestName };

    // act
    const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

    // assert
    assert.deepStrictEqual(outcome, {
      ok: true,
      dropped: {
        skills: [],
        commands: [],
        agents: [],
        hooks: ["sample"],
        mcpServers: ["db", "api"],
        workflows: [],
      },
      writtenMcpFiles: [
        { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
      ],
    });
  });
}

test("D-PO5-03: cascadeUnstagePlugin drops every server of the record, with and without an entry, in record order", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-memory");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"plugin_sample_api_":{"command":"node","_piClaudeMarketplace":{"plugin":"sample","marketplace":"official"}}}}\n',
  );
  const record = pluginRecord({ mcpServers: ["memory", "api"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.deepStrictEqual(outcome, {
    ok: true,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: ["memory", "api"],
      workflows: [],
    },
    writtenMcpFiles: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
});

test("D-PO5-03: cascadeUnstagePlugin drops the servers of the record and writes no file when there is no mcp-adapter.json", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-no-file");
  const record = pluginRecord({ mcpServers: ["memory", "api"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.deepStrictEqual(outcome, {
    ok: true,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: ["memory", "api"],
      workflows: [],
    },
  });
  await assert.rejects(() => stat(locations.mcpAdapterJsonPath), { code: "ENOENT" });
});

test("OPTSEC-04: cascadeUnstagePlugin drops a server without an entry when a later slot fails", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-memory-failure");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(
    locations.mcpAdapterJsonPath,
    '{"mcpServers":{"plugin_sample_api_":{"command":"node","_piClaudeMarketplace":{"plugin":"sample","marketplace":"official"}}}}\n',
  );
  await mkdir(path.join(locations.workflowsSavedDir, "sample:blocked.json"), { recursive: true });
  const record = pluginRecord({ mcpServers: ["memory", "api"], workflows: ["sample:blocked"] });

  // act
  const { cause, ...outcome } = await cascadeUnstagePlugin(
    "sample",
    "official",
    locations,
    record,
    cwd,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    ok: false,
    dropped: {
      skills: [],
      commands: [],
      agents: [],
      hooks: ["sample"],
      mcpServers: ["memory", "api"],
      workflows: [],
    },
    writtenMcpFiles: [
      { path: locations.mcpAdapterJsonPath, bytes: Buffer.from('{\n  "mcpServers": {}\n}\n') },
    ],
  });
  assert.ok(cause instanceof WorkflowsUnstageFailureError);
});

test("cascadeUnstagePlugin deletes the staged hooks subtree from the scope root", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-hooks-subtree");
  const hookFile = path.join(locations.hooksDir, "sample", "hooks.json");
  await mkdir(path.dirname(hookFile), { recursive: true });
  await writeFile(hookFile, '{"hooks":{}}');
  const record = pluginRecord({ hooks: ["sample"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, true);
  assert.deepStrictEqual(outcome.dropped.hooks, ["sample"]);
  assert.deepStrictEqual(await readdir(locations.hooksDir), []);
});

test("cascadeUnstagePlugin stops before commands when skill validation fails", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-skill-failure");
  const record = pluginRecord({ skills: ["../escape"], prompts: ["untouched"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped, {
    skills: [],
    commands: [],
    agents: [],
    hooks: [],
    mcpServers: [],
    workflows: [],
  });
  assert.ok(outcome.cause instanceof Error);
  assert.equal(
    outcome.cause.message,
    'skill name to unstage "../escape" must not contain path separators.',
  );
});

test("cascadeUnstagePlugin normalizes a non-Error JavaScript boundary failure", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-non-error-failure");
  const record = pluginRecord();
  Object.defineProperty(record.resources, "skills", {
    get(): never {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- JavaScript collaborators can reject with unknown values even though repository-owned bridges promise Error instances.
      throw "bridge rejected";
    },
  });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped, {
    skills: [],
    commands: [],
    agents: [],
    hooks: [],
    mcpServers: [],
    workflows: [],
  });
  assert.ok(outcome.cause instanceof Error);
  assert.equal(outcome.cause.message, "bridge rejected");
});

test("cascadeUnstagePlugin preserves the skill partial when command containment fails", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-command-failure");
  const skillDir = path.join(locations.skillsTargetDir, "sample-skill");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "Skill.\n");
  const record = pluginRecord({ skills: ["sample-skill"], prompts: ["../escape"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped, {
    skills: ["sample-skill"],
    commands: [],
    agents: [],
    hooks: [],
    mcpServers: [],
    workflows: [],
  });
  assert.ok(outcome.cause instanceof Error);
  assert.match(outcome.cause.message, /command to unstage/);
});

test("cascadeUnstagePlugin returns typed foreign-agent failure and stops before hooks", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-agent-failure");
  const skillDir = path.join(locations.skillsTargetDir, "sample-skill");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "Skill.\n");
  await mkdir(locations.promptsTargetDir, { recursive: true });
  await writeFile(path.join(locations.promptsTargetDir, "sample-command.md"), "Command.\n");
  const seededAgent = await seedAgent(
    locations,
    "official",
    "sample",
    "This file has no generated marker.\n",
  );
  const hookFile = path.join(locations.hooksDir, "sample", "hooks.json");
  await mkdir(path.dirname(hookFile), { recursive: true });
  await writeFile(hookFile, '{"hooks":{}}');
  const record = pluginRecord({
    skills: ["sample-skill"],
    prompts: ["sample-command"],
    agents: [seededAgent.generatedName],
    hooks: ["sample"],
  });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped, {
    skills: ["sample-skill"],
    commands: ["sample-command"],
    agents: [],
    hooks: [],
    mcpServers: [],
    workflows: [],
  });
  assert.ok(outcome.cause instanceof AgentsUnstageFailureError);
  assert.deepStrictEqual(outcome.cause.failedAgents, [
    {
      generatedName: seededAgent.generatedName,
      targetPath: seededAgent.targetPath,
      reason: `target ${seededAgent.targetPath} is missing the generated marker`,
    },
  ]);
  await assert.doesNotReject(writeFile(hookFile, "still present\n"));
});

test("cascadeUnstagePlugin preserves earlier partials when hook name validation fails", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-hook-failure");
  const skillDir = path.join(locations.skillsTargetDir, "sample-skill");
  await mkdir(skillDir, { recursive: true });
  await writeFile(path.join(skillDir, "SKILL.md"), "Skill.\n");
  await mkdir(locations.promptsTargetDir, { recursive: true });
  await writeFile(path.join(locations.promptsTargetDir, "sample-command.md"), "Command.\n");
  const record = pluginRecord({ skills: ["sample-skill"], prompts: ["sample-command"] });

  // act
  const outcome = await cascadeUnstagePlugin("..", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped, {
    skills: ["sample-skill"],
    commands: ["sample-command"],
    agents: [],
    hooks: [],
    mcpServers: [],
    workflows: [],
  });
  assert.ok(outcome.cause instanceof Error);
  assert.equal(outcome.cause.message, 'hooks bridge plugin name must not be "." or "..".');
});

test("cascadeUnstagePlugin reports hook partial when malformed MCP JSON fails last", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-failure");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, "{");
  const record = pluginRecord({ mcpServers: ["sample-server"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.deepStrictEqual(outcome.dropped, {
    skills: [],
    commands: [],
    agents: [],
    hooks: ["sample"],
    mcpServers: [],
    workflows: [],
  });
  assert.ok(outcome.cause instanceof McpConfigFileError);
  assert.deepStrictEqual(
    { filePath: outcome.cause.filePath, defect: outcome.cause.defect },
    { filePath: locations.mcpAdapterJsonPath, defect: "invalid-jsonc" },
  );
});

test("AFILE-02: cascadeUnstagePlugin drops no server and leaves the file alone when mcp-adapter.json is not a valid configuration", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "cascade-mcp-memory-refused");
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, '{"mcpServers":[]}');
  const record = pluginRecord({ mcpServers: ["memory", "api"] });

  // act
  const outcome = await cascadeUnstagePlugin("sample", "official", locations, record, cwd);

  // assert
  assert.equal(outcome.ok, false);
  assert.ok(outcome.cause instanceof McpConfigFileError);
  assert.deepStrictEqual(outcome.dropped.mcpServers, []);
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), '{"mcpServers":[]}');
});

test("resolveScopeOrNotifyNotAdded gives project scope precedence when both scopes contain the name", async (t) => {
  // arrange
  const user = await createProjectScope(t, "resolve-both-user");
  const project = await createProjectScope(t, "resolve-both-project");
  await saveMarketplaces(user.locations, [marketplaceRecord("official", "user", user.cwd)]);
  await saveMarketplaces(project.locations, [
    marketplaceRecord("official", "project", project.cwd),
  ]);
  const expected = { scope: "project", locations: project.locations };

  const boundary = notificationBoundary();
  const userBytes = await readFile(path.join(user.locations.extensionRoot, "state.json"), "utf8");
  const projectBytes = await readFile(
    path.join(project.locations.extensionRoot, "state.json"),
    "utf8",
  );

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "official" },
    user.locations,
    project.locations,
  );

  // assert
  assert.deepStrictEqual(resolved, expected);
  assert.strictEqual(resolved?.locations, project.locations);
  assert.strictEqual(
    await readFile(path.join(user.locations.extensionRoot, "state.json"), "utf8"),
    userBytes,
  );
  assert.strictEqual(
    await readFile(path.join(project.locations.extensionRoot, "state.json"), "utf8"),
    projectBytes,
  );
  boundary.verifyAll();
});

test("resolveScopeOrNotifyNotAdded selects the sole user-scope record", async (t) => {
  // arrange
  const user = await createProjectScope(t, "resolve-user-user");
  const project = await createProjectScope(t, "resolve-user-project");
  await saveMarketplaces(user.locations, [marketplaceRecord("official", "user", user.cwd)]);
  await saveMarketplaces(project.locations, []);
  const expected = { scope: "user", locations: user.locations };

  const boundary = notificationBoundary();
  const userBytes = await readFile(path.join(user.locations.extensionRoot, "state.json"), "utf8");
  const projectBytes = await readFile(
    path.join(project.locations.extensionRoot, "state.json"),
    "utf8",
  );

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "official" },
    user.locations,
    project.locations,
  );

  // assert
  assert.deepStrictEqual(resolved, expected);
  assert.strictEqual(resolved?.locations, user.locations);
  assert.strictEqual(
    await readFile(path.join(user.locations.extensionRoot, "state.json"), "utf8"),
    userBytes,
  );
  assert.strictEqual(
    await readFile(path.join(project.locations.extensionRoot, "state.json"), "utf8"),
    projectBytes,
  );
  boundary.verifyAll();
});

test("resolveScopeOrNotifyNotAdded returns a bare resolved scope without notification", async (t) => {
  // arrange
  const user = await createProjectScope(t, "notify-present-user");
  const project = await createProjectScope(t, "notify-present-project");
  await saveMarketplaces(user.locations, []);
  await saveMarketplaces(project.locations, [
    marketplaceRecord("official", "project", project.cwd),
  ]);
  const boundary = notificationBoundary();
  const expected = { scope: "project", locations: project.locations };

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "official" },
    user.locations,
    project.locations,
  );

  // assert
  assert.deepStrictEqual(resolved, expected);
  boundary.verifyAll();
});

test("resolveScopeOrNotifyNotAdded emits exact bytes for a bare miss", async (t) => {
  // arrange
  const user = await createProjectScope(t, "notify-missing-user");
  const project = await createProjectScope(t, "notify-missing-project");
  await saveMarketplaces(user.locations, []);
  await saveMarketplaces(project.locations, []);
  const boundary = notificationBoundary({
    message: "A marketplace operation has failed.\n\n⊘ missing (failed) {marketplace not added}",
    severity: "error",
  });

  const userBytes = await readFile(path.join(user.locations.extensionRoot, "state.json"), "utf8");
  const projectBytes = await readFile(
    path.join(project.locations.extensionRoot, "state.json"),
    "utf8",
  );

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "missing" },
    user.locations,
    project.locations,
  );

  // assert
  assert.equal(resolved, undefined);
  assert.strictEqual(
    await readFile(path.join(user.locations.extensionRoot, "state.json"), "utf8"),
    userBytes,
  );
  assert.strictEqual(
    await readFile(path.join(project.locations.extensionRoot, "state.json"), "utf8"),
    projectBytes,
  );
  boundary.verifyAll();
});

test("resolveScopeOrNotifyNotAdded rethrows a non-not-found read failure without notification", async (t) => {
  // arrange
  const user = await createProjectScope(t, "notify-invalid-user");
  const project = await createProjectScope(t, "notify-invalid-project");
  await writeFile(path.join(user.locations.extensionRoot, "state.json"), "{");
  await saveMarketplaces(project.locations, []);
  const boundary = notificationBoundary();
  let caught: unknown;

  // act
  try {
    await resolveScopeOrNotifyNotAdded(
      { ctx: boundary.ctx, run: boundary.run, name: "official" },
      user.locations,
      project.locations,
    );
  } catch (error) {
    caught = error;
  }

  // assert
  assert.ok(caught instanceof Error);
  assert.match(caught.message, /is not valid JSON/);
  boundary.verifyAll();
});

for (const scope of ["project", "user"] satisfies readonly Scope[]) {
  test(`resolveScopeOrNotifyNotAdded returns an existing explicit ${scope} scope`, async (t) => {
    // arrange
    const user = await createProjectScope(t, `notify-explicit-${scope}-user`);
    const project = await createProjectScope(t, `notify-explicit-${scope}-project`);
    await saveMarketplaces(user.locations, [marketplaceRecord("official", "user", user.cwd)]);
    await saveMarketplaces(project.locations, [
      marketplaceRecord("official", "project", project.cwd),
    ]);
    const boundary = notificationBoundary();
    const expectedLocations = scope === "user" ? user.locations : project.locations;
    const expected = { scope, locations: expectedLocations };

    // act
    const resolved = await resolveScopeOrNotifyNotAdded(
      { ctx: boundary.ctx, run: boundary.run, name: "official", scope },
      user.locations,
      project.locations,
    );

    // assert
    assert.deepStrictEqual(resolved, expected);
    assert.strictEqual(resolved?.locations, expectedLocations);
    boundary.verifyAll();
  });
}

test("resolveScopeOrNotifyNotAdded emits exact scoped bytes for an explicit miss", async (t) => {
  // arrange
  const user = await createProjectScope(t, "notify-explicit-missing-user");
  const project = await createProjectScope(t, "notify-explicit-missing-project");
  await saveMarketplaces(user.locations, []);
  await saveMarketplaces(project.locations, []);
  const boundary = notificationBoundary({
    message:
      "A marketplace operation has failed.\n\n⊘ missing [user] (failed) {marketplace not added}",
    severity: "error",
  });

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "missing", scope: "user" },
    user.locations,
    project.locations,
  );

  // assert
  assert.equal(resolved, undefined);
  boundary.verifyAll();
});

test("resolveScopeOrNotifyNotAdded names the sibling scope holding the container on an explicit miss", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(t, "notify-sibling");
  await saveMarketplaces(userLocations, []);
  await saveMarketplaces(projectLocations, [marketplaceRecord("official", "project", cwd)]);
  const boundary = notificationBoundary({
    message:
      "A marketplace operation has failed.\n\n⊘ official [user] (failed) {marketplace not added to user scope}",
    severity: "error",
  });

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "official", scope: "user" },
    userLocations,
    projectLocations,
  );

  // assert
  assert.equal(resolved, undefined);
  boundary.verifyAll();
});

test("resolveScopeOrNotifyNotAdded names the user scope holding the container on an explicit project miss", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(
    t,
    "notify-sibling-project",
  );
  await saveMarketplaces(userLocations, [marketplaceRecord("official", "user", cwd)]);
  await saveMarketplaces(projectLocations, []);
  const boundary = notificationBoundary({
    message:
      "A marketplace operation has failed.\n\n⊘ official [project] (failed) {marketplace not added to project scope}",
    severity: "error",
  });

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "official", scope: "project" },
    userLocations,
    projectLocations,
  );

  // assert
  assert.equal(resolved, undefined);
  boundary.verifyAll();
});

test("D-08-07: resolveScopeOrNotifyNotAdded reports a marketplace named constructor as not added", async (t) => {
  // arrange
  const { userLocations, projectLocations } = await createHermeticScopes(t, "notify-reserved");
  await saveMarketplaces(userLocations, []);
  await saveMarketplaces(projectLocations, []);
  const boundary = notificationBoundary({
    message:
      "A marketplace operation has failed.\n\n⊘ constructor (failed) {marketplace not added}",
    severity: "error",
  });

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "constructor" },
    userLocations,
    projectLocations,
  );

  // assert
  assert.equal(resolved, undefined);
  boundary.verifyAll();
});

test("D-08-07: resolveScopeOrNotifyNotAdded finds no marketplace named toString in either scope", async (t) => {
  // arrange
  const { userLocations, projectLocations } = await createHermeticScopes(
    t,
    "notify-reserved-explicit",
  );
  await saveMarketplaces(userLocations, []);
  await saveMarketplaces(projectLocations, []);
  const boundary = notificationBoundary({
    message:
      "A marketplace operation has failed.\n\n⊘ toString [user] (failed) {marketplace not added}",
    severity: "error",
  });

  // act
  const resolved = await resolveScopeOrNotifyNotAdded(
    { ctx: boundary.ctx, run: boundary.run, name: "toString", scope: "user" },
    userLocations,
    projectLocations,
  );

  // assert
  assert.equal(resolved, undefined);
  boundary.verifyAll();
});

for (const scope of ["user", "project"] satisfies readonly Scope[]) {
  test(`marketplaceInOtherScope finds a container recorded opposite an explicit ${scope} scope`, async (t) => {
    // arrange
    const { cwd, userLocations, projectLocations } = await createHermeticScopes(
      t,
      `other-scope-${scope}`,
    );
    const holder = scope === "user" ? projectLocations : userLocations;
    const holderScope: Scope = scope === "user" ? "project" : "user";
    await saveMarketplaces(userLocations, []);
    await saveMarketplaces(projectLocations, []);
    await saveMarketplaces(holder, [marketplaceRecord("official", holderScope, cwd)]);

    // act
    const elsewhere = await marketplaceInOtherScope({ cwd, marketplace: "official", scope });

    // assert
    assert.strictEqual(elsewhere, true);
  });
}

test("marketplaceInOtherScope reports a container absent from the sibling scope", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(
    t,
    "other-scope-miss",
  );
  await saveMarketplaces(userLocations, []);
  await saveMarketplaces(projectLocations, []);

  // act
  const elsewhere = await marketplaceInOtherScope({
    cwd,
    marketplace: "missing",
    scope: "user",
  });

  // assert
  assert.strictEqual(elsewhere, false);
});

test("marketplaceInOtherScope degrades an unreadable sibling state to no claim", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(t, "other-scope-bad");
  await saveMarketplaces(userLocations, []);
  await mkdir(projectLocations.extensionRoot, { recursive: true });
  await writeFile(path.join(projectLocations.extensionRoot, "state.json"), "{");

  // act
  const elsewhere = await marketplaceInOtherScope({
    cwd,
    marketplace: "official",
    scope: "user",
  });

  // assert
  assert.strictEqual(elsewhere, false);
});

test("crossScopeFlag probes no scope when the row carries no bracket", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(t, "flag-bare");
  await saveMarketplaces(userLocations, [marketplaceRecord("official", "user", cwd)]);
  await saveMarketplaces(projectLocations, [marketplaceRecord("official", "project", cwd)]);

  // act
  const flag = await crossScopeFlag({ cwd, marketplace: "official", scope: undefined });

  // assert
  assert.deepStrictEqual(flag, {});
});

test("crossScopeFlag marks a container recorded in the scope the command did not target", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(t, "flag-present");
  await saveMarketplaces(userLocations, []);
  await saveMarketplaces(projectLocations, [marketplaceRecord("official", "project", cwd)]);

  // act
  const flag = await crossScopeFlag({ cwd, marketplace: "official", scope: "user" });

  // assert
  assert.deepStrictEqual(flag, { presentInOtherScope: true });
});

test("crossScopeFlag claims nothing when both scopes miss", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(t, "flag-absent");
  await saveMarketplaces(userLocations, []);
  await saveMarketplaces(projectLocations, []);

  // act
  const flag = await crossScopeFlag({ cwd, marketplace: "missing", scope: "user" });

  // assert
  assert.deepStrictEqual(flag, {});
});

test("identifies the rejected source by its state root across both list reads", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "source-scope-");
  const project = new InvalidStoredSourceError(
    locationsFor("project", cwd).extensionRoot,
    "tools",
    "hosted",
  );
  const user = new InvalidStoredSourceError(
    locationsFor("user", cwd).extensionRoot,
    "tools",
    "url",
  );

  // act & assert
  assert.deepEqual(invalidStoredRecord(cwd, project), { scope: "project", invalidJson: false });
  assert.deepEqual(invalidStoredRecord(cwd, user), { scope: "user", invalidJson: false });
  assert.deepEqual(
    invalidStoredRecord(cwd, new InvalidStateJsonError(project.extensionRoot, new SyntaxError())),
    { scope: "project", invalidJson: true },
  );
  assert.equal(invalidStoredRecord(cwd, new Error(project.message)), undefined);
});

test("loadVisibleMarketplaces preserves input record order in one selected scope", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "visible-project");
  const alpha = marketplaceRecord("alpha", "project", cwd);
  const bravo = marketplaceRecord("bravo", "project", cwd);
  await saveMarketplaces(locations, [alpha, bravo]);
  const expected = [
    {
      scope: "project",
      record: {
        name: "alpha",
        scope: "project",
        source: { kind: "path", raw: "./alpha", logical: "./alpha" },
        addedFromCwd: cwd,
        manifestPath: path.join(cwd, "alpha.marketplace.json"),
        marketplaceRoot: path.join(cwd, "alpha"),
        plugins: {},
        lastSuccessfulManifest: JSON.stringify({
          name: "alpha",
          owner: { name: "fixtures" },
          plugins: [],
        }),
      },
    },
    {
      scope: "project",
      record: {
        name: "bravo",
        scope: "project",
        source: { kind: "path", raw: "./bravo", logical: "./bravo" },
        addedFromCwd: cwd,
        manifestPath: path.join(cwd, "bravo.marketplace.json"),
        marketplaceRoot: path.join(cwd, "bravo"),
        plugins: {},
        lastSuccessfulManifest: JSON.stringify({
          name: "bravo",
          owner: { name: "fixtures" },
          plugins: [],
        }),
      },
    },
  ];

  // act
  const visible = await loadVisibleMarketplaces({ cwd, scope: "project" });

  // assert
  assert.deepStrictEqual(visible, expected);
});

test("loadVisibleMarketplaces enumerates project before user and preserves each block order", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(t, "visible-both");
  await saveMarketplaces(projectLocations, [
    marketplaceRecord("project-alpha", "project", cwd),
    marketplaceRecord("project-bravo", "project", cwd),
  ]);
  await saveMarketplaces(userLocations, [
    marketplaceRecord("user-alpha", "user", cwd),
    marketplaceRecord("user-bravo", "user", cwd),
  ]);
  const expectedNames = ["project-alpha", "project-bravo", "user-alpha", "user-bravo"];
  const expectedScopes: Scope[] = ["project", "project", "user", "user"];

  // act
  const visible = await loadVisibleMarketplaces({ cwd });

  // assert
  assert.deepStrictEqual(
    visible.map(({ record }) => record.name),
    expectedNames,
  );
  assert.deepStrictEqual(
    visible.map(({ scope }) => scope),
    expectedScopes,
  );
  assert.equal(visible.length, 4);
});

test("loadVisibleMarketplaces rejects a later user read after the project block", async (t) => {
  // arrange
  const { cwd, userLocations, projectLocations } = await createHermeticScopes(
    t,
    "visible-user-failure",
  );
  await saveMarketplaces(projectLocations, [marketplaceRecord("project-alpha", "project", cwd)]);
  await mkdir(userLocations.extensionRoot, { recursive: true });
  await writeFile(path.join(userLocations.extensionRoot, "state.json"), "{");

  // act & assert
  await assert.rejects(loadVisibleMarketplaces({ cwd }), /is not valid JSON/);
});

for (const { title, cause, expected } of [
  {
    title: "foreign agent ownership",
    cause: new AgentsUnstageFailureError("foreign agent", [
      { generatedName: "agent", targetPath: "/agents/agent.md", reason: "foreign content" },
    ]),
    expected: "source mismatch",
  },
  {
    title: "EACCES errno",
    cause: Object.assign(new Error("opaque"), { code: "EACCES" }),
    expected: "permission denied",
  },
  {
    title: "ENOENT errno",
    cause: Object.assign(new Error("opaque"), { code: "ENOENT" }),
    expected: "source missing",
  },
  {
    title: "ENOTDIR errno",
    cause: Object.assign(new Error("opaque"), { code: "ENOTDIR" }),
    expected: "source missing",
  },
  {
    title: "EPERM errno",
    cause: Object.assign(new Error("opaque"), { code: "EPERM" }),
    expected: "permission denied",
  },
  {
    title: "EIO errno with opaque text",
    cause: Object.assign(new Error("opaque filesystem failure"), { code: "EIO" }),
    expected: "unreadable",
  },
  {
    title: "EBADF errno",
    cause: Object.assign(new Error("opaque filesystem failure"), { code: "EBADF" }),
    expected: "unreadable",
  },
  {
    title: "EISDIR errno",
    cause: Object.assign(new Error("opaque filesystem failure"), { code: "EISDIR" }),
    expected: "unreadable",
  },
  {
    title: "typed invalid manifest with varied text",
    cause: Object.assign(new InvalidMarketplaceManifestError("schema rejected"), {
      message: "opaque typed manifest failure",
    }),
    expected: "unparseable",
  },
  {
    title: "D-SI-02: unreadable workflow claims",
    cause: new WorkflowClaimsUnreadableError("project"),
    expected: "unreadable",
  },
  {
    title: "typed plugin absence with varied text",
    cause: Object.assign(
      new PluginShapeError({
        kind: "not-in-manifest",
        plugin: "hello",
        marketplace: "official",
      }),
      { message: "opaque typed absence" },
    ),
    expected: "not in manifest",
  },
  {
    title: "typed marketplace absence with varied text",
    cause: Object.assign(new MarketplaceNotFoundError("official", ["project"]), {
      message: "opaque typed absence",
    }),
    expected: "not in manifest",
  },
  {
    title: "unknown errno",
    cause: Object.assign(new Error("opaque filesystem failure"), { code: "ECONNABORTED" }),
    expected: "not in manifest",
  },
  {
    title: "unknown keyword-bearing error",
    cause: new Error("unreadable and unparseable but untyped"),
    expected: "not in manifest",
  },
  {
    title: "unclassified fallback",
    cause: new Error("unexpected cascade failure"),
    expected: "not in manifest",
  },
] satisfies readonly {
  readonly title: string;
  readonly cause: Error;
  readonly expected:
    | "source mismatch"
    | "permission denied"
    | "source missing"
    | "unreadable"
    | "unparseable"
    | "not in manifest";
}[]) {
  test(`narrowCascadeFailure maps ${title} to its closed reason`, () => {
    // arrange
    const expectedReason = expected;

    // act
    const reason = narrowCascadeFailure(cause);

    // assert
    assert.equal(reason, expectedReason);
  });
}

for (const { code, expected } of [
  { code: "EACCES", expected: "permission denied" },
  { code: "EPERM", expected: "permission denied" },
  { code: "ENOENT", expected: "source missing" },
  { code: "ENOTDIR", expected: "source missing" },
  { code: "EBADF", expected: "unreadable" },
  { code: "EIO", expected: "unreadable" },
  { code: "EISDIR", expected: "unreadable" },
  { code: "ECONNABORTED", expected: undefined },
  { code: undefined, expected: undefined },
] satisfies readonly {
  readonly code: string | undefined;
  readonly expected: ReturnType<typeof fsErrnoReason>;
}[]) {
  test(`fsErrnoReason maps ${String(code)} to ${String(expected)}`, () => {
    // arrange
    const errnoCode = code;

    // act
    const reason = fsErrnoReason(errnoCode);

    // assert
    assert.equal(reason, expected);
  });
}

test("marketplaceFailureRows puts the reason and the cause on one failed marketplace-subject child of the failed header", () => {
  // arrange
  const cause = new Error("lock is held");

  // act
  const rows = marketplaceFailureRows("tools", "project", "lock held", cause);

  // assert
  assert.deepStrictEqual(rows, [
    {
      name: "tools",
      scope: "project",
      status: "failed",
      severity: "error",
      plugins: [
        {
          status: "failed",
          name: "tools",
          reasons: ["lock held"],
          cause,
          marketplaceSubject: true,
          severity: "error",
          needsReload: false,
        },
      ],
    },
  ]);
});

const LOCAL_CONFIG_PATH = "/scope/.pi/claude-plugins.local.json";
const BASE_CONFIG_PATH = "/scope/.pi/claude-plugins.json";

function declaring(...marketplaces: readonly string[]): ScopeConfig {
  return {
    schemaVersion: 1,
    marketplaces: Object.fromEntries(marketplaces.map((name) => [name, { source: `./${name}` }])),
  };
}

for (const { title, target, other, targetIsLocal, marketplace, expectedVerdict } of [
  {
    title: "a marketplace only the target layer declares, with the other file absent, as declared",
    target: declaring("tools"),
    other: { status: "absent" },
    targetIsLocal: false,
    marketplace: "tools",
    expectedVerdict: { kind: "declared", other: "silent" },
  },
  {
    title: "a marketplace only the target layer declares, with the other file silent, as declared",
    target: declaring("tools"),
    other: { status: "valid", filePath: LOCAL_CONFIG_PATH, config: declaring("extras") },
    targetIsLocal: false,
    marketplace: "tools",
    expectedVerdict: { kind: "declared", other: "silent" },
  },
  {
    title: "a marketplace both layers declare as declared by the other layer too",
    target: declaring("tools"),
    other: { status: "valid", filePath: BASE_CONFIG_PATH, config: declaring("tools") },
    targetIsLocal: true,
    marketplace: "tools",
    expectedVerdict: { kind: "declared", other: "declares" },
  },
  {
    title:
      "a marketplace the target layer declares beside an invalid other file as possibly declared there",
    target: declaring("tools"),
    other: { status: "invalid", filePath: LOCAL_CONFIG_PATH, error: "bad json" },
    targetIsLocal: false,
    marketplace: "tools",
    expectedVerdict: { kind: "declared", other: "unreadable" },
  },
  {
    title:
      "a base-config target whose marketplace only the local config declares as marketplace in local layer only",
    target: declaring("extras"),
    other: { status: "valid", filePath: LOCAL_CONFIG_PATH, config: declaring("tools") },
    targetIsLocal: false,
    marketplace: "tools",
    expectedVerdict: {
      kind: "refused",
      reason: "marketplace in local layer only",
      refusal: new MarketplaceInLocalLayerOnlyError("tools"),
    },
  },
  {
    title:
      "a local-config target whose marketplace only the base config declares as marketplace in base layer only",
    target: { schemaVersion: 1 },
    other: { status: "valid", filePath: BASE_CONFIG_PATH, config: declaring("tools") },
    targetIsLocal: true,
    marketplace: "tools",
    expectedVerdict: {
      kind: "refused",
      reason: "marketplace in base layer only",
      refusal: new MarketplaceInBaseLayerOnlyError("tools"),
    },
  },
  {
    title: "a marketplace neither layer declares, with the other file absent, as undeclared",
    target: { schemaVersion: 1 },
    other: { status: "absent" },
    targetIsLocal: true,
    marketplace: "tools",
    expectedVerdict: { kind: "undeclared" },
  },
  {
    title: "a marketplace neither layer declares, with the other file silent, as undeclared",
    target: declaring("extras"),
    other: { status: "valid", filePath: LOCAL_CONFIG_PATH, config: declaring("base") },
    targetIsLocal: false,
    marketplace: "tools",
    expectedVerdict: { kind: "undeclared" },
  },
  {
    title: "a target silent beside an invalid other file as unreadable, naming its basename only",
    target: declaring("extras"),
    other: { status: "invalid", filePath: BASE_CONFIG_PATH, error: "bad json" },
    targetIsLocal: true,
    marketplace: "tools",
    expectedVerdict: { kind: "other-unreadable", otherBasename: "claude-plugins.json" },
  },
  {
    title: "a marketplace named constructor that no file owns as undeclared",
    target: declaring("extras"),
    other: { status: "valid", filePath: LOCAL_CONFIG_PATH, config: declaring("base") },
    targetIsLocal: false,
    marketplace: "constructor",
    expectedVerdict: { kind: "undeclared" },
  },
  {
    title:
      "a marketplace named __proto__ that only the local config owns as marketplace in local layer only",
    target: { schemaVersion: 1, marketplaces: {} },
    other: {
      status: "valid",
      filePath: LOCAL_CONFIG_PATH,
      config: JSON.parse(
        '{ "schemaVersion": 1, "marketplaces": { "__proto__": { "source": "./proto" } } }',
      ) as ScopeConfig,
    },
    targetIsLocal: false,
    marketplace: "__proto__",
    expectedVerdict: {
      kind: "refused",
      reason: "marketplace in local layer only",
      refusal: new MarketplaceInLocalLayerOnlyError("__proto__"),
    },
  },
] satisfies readonly {
  readonly title: string;
  readonly target: ScopeConfig;
  readonly other: ConfigLoadResult;
  readonly targetIsLocal: boolean;
  readonly marketplace: string;
  readonly expectedVerdict: MarketplaceLayerVerdict;
}[]) {
  test(`marketplaceLayerVerdict classifies ${title}`, () => {
    // arrange
    const layers = { target, other, targetIsLocal, marketplace };

    // act
    const verdict = marketplaceLayerVerdict(layers);

    // assert
    assert.deepStrictEqual(verdict, expectedVerdict);
  });
}

test("recordedManifestPath returns the manifest path the record holds", () => {
  // arrange
  const record = {
    name: "tools",
    scope: "project",
    source: pathSource("./elsewhere/.claude-plugin/marketplace.json"),
    addedFromCwd: "/work",
    manifestPath: "/marketplaces/tools/catalog/marketplace.json",
    marketplaceRoot: "/marketplaces/tools",
    plugins: {},
    lastSuccessfulManifest: JSON.stringify({
      name: "tools",
      owner: { name: "fixtures" },
      plugins: [],
    }),
  } satisfies MarketplaceRecord;

  // act
  const manifestPath = recordedManifestPath(record);

  // assert
  assert.strictEqual(manifestPath, "/marketplaces/tools/catalog/marketplace.json");
});

test("an unstage drops the manifest key and keeps another plugin's notice", () => {
  // arrange
  const removed = {
    kind: "variables-missing",
    scope: "project",
    file: "mcp-adapter.json",
    plugin: "hello",
    server: "plugin_tools_api_",
    names: ["API_SITE"],
  } as const;
  const other = { ...removed, plugin: "other", server: "plugin_other_api_" };
  const notices: McpConfigNotice[] = [removed, other];

  // act
  foldUnstageNotices(notices, {
    scope: "project",
    plugin: "hello",
    prefix: "tools",
    droppedServers: ["api"],
    notices: [],
  });

  // assert
  assert.deepStrictEqual(notices, [other]);
});

test("an unstage drops an option notice using the manifest prefix", () => {
  // arrange
  const removed = {
    kind: "option-blocked",
    scope: "project",
    file: "mcp-adapter.json",
    plugin: "hello",
    marketplace: "mp",
    server: "api",
    names: ["token"],
    reason: "unset",
  } as const;
  const other = { ...removed, plugin: "other" };
  const notices: McpConfigNotice[] = [removed, other];

  // act
  foldUnstageNotices(notices, {
    scope: "project",
    plugin: "hello",
    prefix: "tools",
    droppedServers: ["api"],
    notices: [],
  });

  // assert
  assert.deepStrictEqual(notices, [other]);
});
