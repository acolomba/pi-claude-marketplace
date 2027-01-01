import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  atCatalogVersion,
  DEFAULT_STATE,
  type DisabledPluginRecord,
  type ExtensionState,
  InvalidStateJsonError,
  InvalidStoredSourceError,
  type PluginInstallRecord,
  isRecordedButDisabled,
  loadState,
  mcpServerConfigsOf,
  rangeVersionOf,
  recordedOptionsOf,
  replaceCompatibility,
  replaceUserConfig,
  saveState,
  STATE_SCHEMA_VERSION,
  toDisabledRecord,
  unreadableUserConfigOf,
  userConfigFieldsOf,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { StateGenerationError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

interface HooksOnlyResources {
  readonly skills: [];
  readonly prompts: [];
  readonly agents: [];
  readonly mcpServers: [];
  readonly hooks: [string];
  readonly workflows: [];
}

void ({
  version: "1.0.0",
  resolvedSource: "/plugins/active",
  compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
  resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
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
} satisfies PluginInstallRecord);

// @ts-expect-error a stored plugin record requires its complete installation fields
void ({ enabled: false } satisfies PluginInstallRecord);

// @ts-expect-error D-04-01: provenance is a closed two-mode union
void ({ provenance: "manual" } satisfies Pick<PluginInstallRecord, "provenance">);

async function createExtensionRoot(t: TestContext, prefix: string): Promise<string> {
  const scopeRoot = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(scopeRoot, { recursive: true, force: true, maxRetries: 3 }));
  const extensionRoot = path.join(scopeRoot, "pi-claude-marketplace");
  await mkdir(extensionRoot, { recursive: true });
  return extensionRoot;
}

/** The saved baseline of a record whose case writes no catalog (RMV-06). */
const EMPTY_CATALOG_BASELINE = JSON.stringify({
  name: "catalog",
  owner: { name: "fixtures" },
  plugins: [],
});

test("publishes the exact frozen default state", () => {
  // arrange
  const expectedState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };

  // act
  const defaultState = DEFAULT_STATE;

  // assert
  assert.deepStrictEqual(defaultState, expectedState);
  assert.strictEqual(Object.isFrozen(defaultState), true);
});

for (const { enabled, expectedDisabled } of [
  { enabled: true, expectedDisabled: false },
  { enabled: false, expectedDisabled: true },
]) {
  test(`reports enabled ${String(enabled)} as disabled ${String(expectedDisabled)}`, () => {
    // arrange
    const record = { enabled };

    // act
    const disabled = isRecordedButDisabled(record);

    // assert
    assert.strictEqual(disabled, expectedDisabled);
  });
}

test("GV-01: a range reads the release tag version a record holds, else its version", () => {
  // act
  const versions = [
    rangeVersionOf({ version: "2.0.0-0123456789ab", resolvedVersion: "2.0.0" }),
    rangeVersionOf({ version: "2.0.0" }),
  ];

  // assert
  assert.deepStrictEqual(versions, ["2.0.0", "2.0.0"]);
});

test("GV-01: a range reads a pinned plugin directory record's version without its pin", () => {
  // arrange
  const pin = "0123456789abcdef0123456789abcdef01234567";

  // act
  const versions = [
    rangeVersionOf({ version: "1.0.0-0123456789ab", resolvedSha: pin }),
    rangeVersionOf({ version: "0123456789ab", resolvedSha: pin }),
  ];

  // assert
  assert.deepStrictEqual(versions, ["1.0.0", "0123456789ab"]);
});

test("GV-01: a record moved to a catalog version keeps no release tag version", () => {
  // arrange
  const record: PluginInstallRecord = {
    version: "2.0.0-0123456789ab",
    resolvedVersion: "2.0.0",
    resolvedSource: "/plugin",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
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

  // act
  const moved = atCatalogVersion(record, "3.0.0");

  // assert
  const { resolvedVersion: _tagVersion, ...expected } = { ...record, version: "3.0.0" };
  assert.deepStrictEqual(moved, expected);
  assert.strictEqual(record.resolvedVersion, "2.0.0");
});

test("MREC-01: replacing a record's compatibility writes the neutral basis beside it", () => {
  // arrange
  const record: Pick<PluginInstallRecord, "compatibility" | "compatibilityBasis"> = {
    compatibilityBasis: "neutral",
    compatibility: { installable: false, notes: [], supported: [], unsupported: ["mcpServers"] },
  };

  // act
  replaceCompatibility(record, {
    installable: true,
    notes: [],
    supported: ["skills"],
    unsupported: [],
  });

  // assert
  assert.deepStrictEqual(record, {
    compatibilityBasis: "neutral",
    compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
  });
});

test("disables a plugin while preserving its complete inventory", () => {
  // arrange
  const resources: HooksOnlyResources = {
    skills: [],
    prompts: [],
    agents: [],
    mcpServers: [],
    hooks: ["hooks-a"],
    workflows: [],
  };
  const record: PluginInstallRecord & { resources: HooksOnlyResources } = {
    version: "a1b2c3d4e5f6",
    resolvedSource: "https://github.com/acme/plugin",
    resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
    hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
    compatibility: { installable: true, notes: [], supported: ["hooks"], unsupported: [] },
    resources,
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
  const expectedRecord: DisabledPluginRecord<HooksOnlyResources> = {
    version: "a1b2c3d4e5f6",
    resolvedSource: "https://github.com/acme/plugin",
    resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
    hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
    compatibility: { installable: true, notes: [], supported: ["hooks"], unsupported: [] },
    resources,
    enabled: false,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-02-02T00:00:00.000Z",
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };

  // act
  const disabledRecord: DisabledPluginRecord<HooksOnlyResources> = toDisabledRecord(
    record,
    "2026-02-02T00:00:00.000Z",
  );

  // assert
  assert.deepStrictEqual(disabledRecord, expectedRecord);
  assert.strictEqual(disabledRecord.resources, resources);
});

for (const { name, state, expectedState } of [
  {
    name: "the current schema version",
    state: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} },
    expectedState: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} },
  },
  {
    name: "the optional dependencies the user removed",
    state: {
      schemaVersion: STATE_SCHEMA_VERSION,
      declinedOptionalDependencies: ["tool@mp", "lib@kit"],
      marketplaces: {},
    },
    expectedState: {
      schemaVersion: STATE_SCHEMA_VERSION,
      declinedOptionalDependencies: ["tool@mp", "lib@kit"],
      marketplaces: {},
    },
  },
  {
    name: "optional reconciliation stamp",
    state: {
      schemaVersion: STATE_SCHEMA_VERSION,
      lastReconciledExtensionVersion: "0.17.0",
      marketplaces: {},
    },
    expectedState: {
      schemaVersion: STATE_SCHEMA_VERSION,
      lastReconciledExtensionVersion: "0.17.0",
      marketplaces: {},
    },
  },
]) {
  test(`loads ${name} through the state contract`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-version-contract-");
    await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(state));

    // act
    const loadedState = await loadState(extensionRoot);

    // assert
    assert.deepStrictEqual(loadedState, expectedState);
  });
}

test("round-trips a marketplace with a complete comparison baseline", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-manifest-baseline-");
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/work/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/work/catalog",
        plugins: {},
        lastSuccessfulManifest:
          '{"owner":{"name":"fixtures"},"name":"catalog","plugins":[],"vendor":{"enabled":true}}',
      },
    },
  };

  // act
  await saveState(extensionRoot, state);
  const reloaded = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(reloaded, state);
  assert.deepStrictEqual(
    JSON.parse(await readFile(path.join(extensionRoot, "state.json"), "utf8")),
    state,
  );
});

test("rejects a marketplace record without a comparison baseline without changing stored bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-missing-baseline-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedBytes = JSON.stringify({
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/work/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/work/catalog",
        plugins: {},
      },
    },
  });
  await writeFile(stateJsonPath, storedBytes);

  // act & assert
  await assert.rejects(
    loadState(extensionRoot),
    new Error(
      `state.json at ${stateJsonPath} failed schema validation: /marketplaces/catalog: must have required properties lastSuccessfulManifest`,
    ),
  );
  assert.strictEqual(await readFile(stateJsonPath, "utf8"), storedBytes);
});

test("rejects a non-string marketplace comparison baseline without changing stored bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-invalid-baseline-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedBytes = JSON.stringify({
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/work/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/work/catalog",
        plugins: {},
        lastSuccessfulManifest: 42,
      },
    },
  });
  await writeFile(stateJsonPath, storedBytes);

  // act & assert
  await assert.rejects(
    loadState(extensionRoot),
    new Error(
      `state.json at ${stateJsonPath} failed schema validation: /marketplaces/catalog/lastSuccessfulManifest: must be string`,
    ),
  );
  assert.strictEqual(await readFile(stateJsonPath, "utf8"), storedBytes);
});

test("GEN-01: loads a document of the current generation without changing its bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-current-generation-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedBytes = `{"schemaVersion":${STATE_SCHEMA_VERSION},"marketplaces":{}}\n`;
  await writeFile(stateJsonPath, storedBytes);

  // act
  const state = await loadState(extensionRoot);
  const retainedBytes = await readFile(stateJsonPath, "utf8");

  // assert
  assert.deepStrictEqual(state, { schemaVersion: 4, marketplaces: {} });
  assert.strictEqual(retainedBytes, storedBytes);
});

const RESET_REMEDY = "Run /claude:plugin reset --keep-data to rebuild it.";
const MOVE_ASIDE_REMEDY =
  "A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --keep-data to rebuild it.";

for (const { name, storedBytes, found, remedy } of [
  {
    name: "3",
    storedBytes: '{"schemaVersion":3,"marketplaces":{}}\n',
    found: "3",
    remedy: RESET_REMEDY,
  },
  {
    name: "2",
    storedBytes: '{"schemaVersion":2,"marketplaces":{}}\n',
    found: "2",
    remedy: RESET_REMEDY,
  },
  {
    name: "1",
    storedBytes: '{"schemaVersion":1,"marketplaces":{}}\n',
    found: "1",
    remedy: RESET_REMEDY,
  },
  {
    name: "an absent value",
    storedBytes: '{"marketplaces":{}}\n',
    found: "none",
    remedy: RESET_REMEDY,
  },
  {
    name: "the next generation",
    storedBytes: `{"schemaVersion":${STATE_SCHEMA_VERSION + 1},"marketplaces":{},"futureField":"keep"}\n`,
    found: "5",
    remedy: MOVE_ASIDE_REMEDY,
  },
  {
    name: 'the string "4"',
    storedBytes: '{"schemaVersion":"4","marketplaces":{}}\n',
    found: "unknown",
    remedy: MOVE_ASIDE_REMEDY,
  },
  {
    name: "null",
    storedBytes: '{"schemaVersion":null,"marketplaces":{}}\n',
    found: "unknown",
    remedy: MOVE_ASIDE_REMEDY,
  },
]) {
  test(`GEN-01 / GEN-03: refuses a schema version of ${name} as another generation without changing its bytes`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-other-generation-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    await writeFile(stateJsonPath, storedBytes);

    // act
    const error = await loadState(extensionRoot).then(
      () => undefined,
      (reason: unknown) => reason,
    );
    const retainedBytes = await readFile(stateJsonPath, "utf8");

    // assert
    assert.ok(error instanceof StateGenerationError);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        stateJsonPath: error.stateJsonPath,
        found: error.found,
        cause: error.cause,
      },
      {
        name: "StateGenerationError",
        message: `state.json at ${stateJsonPath} has an unsupported schema version. ${remedy}`,
        stateJsonPath,
        found,
        cause: undefined,
      },
    );
    assert.strictEqual(retainedBytes, storedBytes);
  });
}

for (const { name, storedBytes, detail } of [
  { name: "a null root", storedBytes: "null\n", detail: "<root>: must be object" },
  { name: "an array root", storedBytes: "[]\n", detail: "<root>: must be object" },
  { name: "a number root", storedBytes: "4\n", detail: "<root>: must be object" },
  {
    name: "a current-generation document with no marketplaces",
    storedBytes: '{"schemaVersion":4}\n',
    detail: "/marketplaces: must be object",
  },
  {
    name: "a current-generation plugin record with no provenance",
    storedBytes: `${JSON.stringify(storedStateWithPluginKeys({ provenance: undefined }))}\n`,
    detail: "/marketplaces/catalog/plugins/plugin: must have required properties provenance",
  },
]) {
  test(`RMV-01 / D-NBC-05: reports ${name} as unreadable, not another generation, without changing its bytes`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-unreadable-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    await writeFile(stateJsonPath, storedBytes);

    // act
    const error = await loadState(extensionRoot).then(
      () => undefined,
      (reason: unknown) => reason,
    );
    const retainedBytes = await readFile(stateJsonPath, "utf8");

    // assert
    assert.ok(error instanceof Error);
    assert.ok(!(error instanceof StateGenerationError));
    assert.strictEqual(
      error.message,
      `state.json at ${stateJsonPath} failed schema validation: ${detail}`,
    );
    assert.strictEqual(retainedBytes, storedBytes);
  });
}

test("loads complete hook and resolved-sha plugin records", async (t) => {
  // arrange
  const storedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "1.0.0",
            resolvedSource: "/catalog/plugin",
            resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
            hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
            compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: ["hooks-a"],
              workflows: [],
            },
            enabled: true,
            provenance: "dependency",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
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

  const extensionRoot = await createExtensionRoot(t, "state-io-complete-record-");
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(storedState));

  // act
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(loadedState, storedState);
});

test("refuses a snapshot key with a parent segment on reload", async (t) => {
  // arrange
  const root = await createExtensionRoot(t, "state-snapshot-");
  const stored = storedStateWithPluginKeys({
    snapshot: { key: "../other", revision: "hash-123456789abc", identity: "a".repeat(64) },
  });
  await writeFile(path.join(root, "state.json"), JSON.stringify(stored));

  // act & assert
  await assert.rejects(loadState(root), Error);
});

for (const extra of [
  {},
  {
    snapshot: {
      key: "snapshot-" + "b".repeat(20) + "123456789abc",
      revision: "hash-123456789abc",
      identity: "a".repeat(64),
    },
  },
  { manifestName: "tools" },
  { heldSha: "a".repeat(40) },
]) {
  test(
    "preserves optional record fields across a save and reload with " + JSON.stringify(extra),
    async (t) => {
      // arrange
      const extensionRoot = await createExtensionRoot(t, "state-name-");
      const stored = storedStateWithPluginKeys(extra);
      await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(stored));

      // act
      const loaded = await loadState(extensionRoot);
      await saveState(extensionRoot, loaded);

      // assert
      assert.deepStrictEqual(await loadState(extensionRoot), stored);
    },
  );
}

/** A stored document whose one plugin record carries the given extra keys. */
function storedStateWithPluginKeys(
  extra: Readonly<Record<string, unknown>>,
  marketplaceKeys: Readonly<Record<string, unknown>> = {},
): unknown {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "1.0.0",
            resolvedSource: "/catalog/plugin",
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
            dependencyDisabled: false,
            userConfig: null,
            compatibilityBasis: "neutral",
            ...extra,
          },
        },
        ...marketplaceKeys,
      },
    },
  };
}

for (const { name, extra, accepted } of [
  {
    name: "a record held down by the dependency check",
    extra: { dependencyDisabled: true },
    accepted: true,
  },
  {
    name: "a record the check is not holding down",
    extra: { dependencyDisabled: false },
    accepted: true,
  },
  {
    name: "GEN-05 a record with no consequence-disable marker",
    extra: { dependencyDisabled: undefined },
    accepted: false,
  },
  {
    name: "a non-boolean consequence-disable marker",
    extra: { dependencyDisabled: "yes" },
    accepted: false,
  },
  {
    name: "MREC-01 a record whose plugin declares no MCP server",
    extra: { mcpServerConfigs: [] },
    accepted: true,
  },
  {
    name: "MREC-01 a record holding MCP servers of any JSON config",
    extra: {
      mcpServerConfigs: [
        { name: "srv", config: { command: "${CLAUDE_PLUGIN_ROOT}/server" } },
        { name: "odd", config: 5 },
        { name: "nil", config: null },
      ],
    },
    accepted: true,
  },
  {
    name: "MREC-01 a recorded MCP server without a name",
    extra: { mcpServerConfigs: [{ config: { command: "node" } }] },
    accepted: false,
  },
  {
    name: "MREC-01 a recorded MCP server with a non-string name",
    extra: { mcpServerConfigs: [{ name: 5, config: { command: "node" } }] },
    accepted: false,
  },
  {
    name: "MREC-01 a recorded MCP server without a config",
    extra: { mcpServerConfigs: [{ name: "srv" }] },
    accepted: false,
  },
  {
    name: "D-PG10-23 a record holding the options its plugin declares",
    extra: {
      userConfig: {
        mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      },
    },
    accepted: true,
  },
  { name: "MREC-01 a record flagging a bundle", extra: { mcpBundle: true }, accepted: true },
  { name: "MREC-01 a false bundle flag", extra: { mcpBundle: false }, accepted: true },
  { name: "D-PG10-14 null options", extra: { userConfig: null }, accepted: true },
  {
    name: "MREC-01 a record marking a neutral compatibility",
    extra: { compatibilityBasis: "neutral" },
    accepted: true,
  },
  {
    name: "MREC-01 a compatibility basis other than neutral",
    extra: { compatibilityBasis: "adapter" },
    accepted: false,
  },
  { name: "GEN-01 a record written before the fork count", extra: {}, accepted: true },
  { name: "D-RG6-07 a fork count of 1", extra: { forkCount: 1 }, accepted: true },
  { name: "D-RG6-07 a fork count of 3", extra: { forkCount: 3 }, accepted: true },
  { name: "D-RG6-07 a fork count of 0", extra: { forkCount: 0 }, accepted: false },
  { name: "a numeric held commit", extra: { heldSha: 1 }, accepted: false },
  { name: "D-RG6-07 a negative fork count", extra: { forkCount: -1 }, accepted: false },
  { name: "D-RG6-07 a fractional fork count", extra: { forkCount: 1.5 }, accepted: false },
  { name: "D-RG6-07 a fork count stored as a string", extra: { forkCount: "1" }, accepted: false },
  { name: "a command hook", extra: { commandHook: true }, accepted: true },
  { name: "only non-command hooks", extra: { commandHook: false }, accepted: true },
  { name: "a string command hook flag", extra: { commandHook: "true" }, accepted: false },
  { name: "a false plugin agent hook flag", extra: { agentHook: false }, accepted: false },
  { name: "a numeric plugin agent hook flag", extra: { agentHook: 1 }, accepted: false },
  { name: "a false skill agent hook flag", extra: { skillAgentHook: false }, accepted: false },
  { name: "a string skill agent hook flag", extra: { skillAgentHook: "true" }, accepted: false },
  {
    name: "D-RG14-04 a false plugin MCP tool hook flag",
    extra: { mcpToolHook: false },
    accepted: false,
  },
  {
    name: "D-RG14-04 a numeric plugin MCP tool hook flag",
    extra: { mcpToolHook: 1 },
    accepted: false,
  },
  {
    name: "D-RG14-04 a string plugin MCP tool hook flag",
    extra: { mcpToolHook: "true" },
    accepted: false,
  },
  {
    name: "D-RG14-04 a false skill MCP tool hook flag",
    extra: { skillMcpToolHook: false },
    accepted: false,
  },
  {
    name: "D-RG14-04 a numeric skill MCP tool hook flag",
    extra: { skillMcpToolHook: 1 },
    accepted: false,
  },
  {
    name: "D-RG14-04 a string skill MCP tool hook flag",
    extra: { skillMcpToolHook: "true" },
    accepted: false,
  },
]) {
  test(`validates ${name}`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-dependency-disabled-");
    await writeFile(
      path.join(extensionRoot, "state.json"),
      JSON.stringify(storedStateWithPluginKeys(extra)),
    );

    // act
    const loaded = await loadState(extensionRoot).then(
      () => true,
      () => false,
    );

    // assert
    assert.strictEqual(loaded, accepted);
  });
}

for (const { name, flags } of [
  { name: "neither source", flags: {} },
  { name: "only plugin hooks", flags: { agentHook: true } },
  { name: "only skill hooks", flags: { skillAgentHook: true } },
  { name: "both sources", flags: { agentHook: true, skillAgentHook: true } },
  { name: "D-RG14-04 a plugin's MCP tool hook", flags: { mcpToolHook: true } },
  { name: "D-RG14-04 a skill's MCP tool hook", flags: { skillMcpToolHook: true } },
  {
    name: "D-RG14-04 MCP tool hooks of both sources",
    flags: { mcpToolHook: true, skillMcpToolHook: true },
  },
]) {
  test(`round-trips hook requirements for ${name} without rewriting on read`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-agent-hooks-");
    const statePath = path.join(extensionRoot, "state.json");
    const storedState = storedStateWithPluginKeys({
      hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
      ...flags,
    });
    const storedBytes = JSON.stringify(storedState);
    await writeFile(statePath, storedBytes);

    // act
    const loadedState = await loadState(extensionRoot);
    const retainedBytes = await readFile(statePath, "utf8");
    await saveState(extensionRoot, loadedState);
    const savedState = await loadState(extensionRoot);

    // assert
    assert.strictEqual(STATE_SCHEMA_VERSION, 4);
    assert.strictEqual(retainedBytes, storedBytes);
    assert.deepStrictEqual(loadedState, storedState);
    assert.deepStrictEqual(savedState, storedState);
  });
}

test("MREC-01: loads recorded MCP servers, the bundle flag, and the basis unchanged", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-mcp-server-configs-");
  const storedState = storedStateWithPluginKeys({
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    mcpServerConfigs: [
      { name: "srv", config: { command: "node", args: ["${CLAUDE_PLUGIN_DATA}/x.js"] } },
      { name: "remote", config: { type: "http", url: "https://mcp.example.com" } },
    ],
    mcpBundle: true,
    compatibilityBasis: "neutral",
  });
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(storedState));

  // act
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(loadedState, storedState);
});

test("GEN-01 / D-RG6-07: loads a record's fork count unchanged at generation 4", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-fork-count-");
  const storedState = storedStateWithPluginKeys({ forkCount: 2 });
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(storedState));

  // act
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.strictEqual(STATE_SCHEMA_VERSION, 4);
  assert.deepStrictEqual(loadedState, storedState);
});

const EARLIER_UNSET_NOTE = "required userConfig options have no default: token, region";

for (const { title, stored, read } of [
  {
    title: "a record that is partial for the unset options alone as fully installed",
    stored: { installable: false, notes: [EARLIER_UNSET_NOTE], unsupported: ["userConfig"] },
    read: { installable: true, notes: [], unsupported: [] },
  },
  {
    title: "a record that is also partial for themes as partial for themes alone",
    stored: {
      installable: false,
      notes: ["contains themes", EARLIER_UNSET_NOTE],
      unsupported: ["themes", "userConfig"],
    },
    read: { installable: false, notes: ["contains themes"], unsupported: ["themes"] },
  },
  {
    title: "a record of an interrupted update as not installable",
    stored: {
      installable: false,
      notes: ["update-in-progress"],
      unsupported: ["userConfig"],
    },
    read: { installable: false, notes: ["update-in-progress"], unsupported: [] },
  },
  {
    title: "a record without the kind unchanged",
    stored: { installable: false, notes: ["contains themes"], unsupported: ["themes"] },
    read: { installable: false, notes: ["contains themes"], unsupported: ["themes"] },
  },
  {
    title: "a record that is not installable and names no kind unchanged",
    stored: { installable: false, notes: [EARLIER_UNSET_NOTE], unsupported: [] },
    read: { installable: false, notes: [EARLIER_UNSET_NOTE], unsupported: [] },
  },
]) {
  test(`D-PO3-01: reads ${title} and keeps the bytes of the file`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-earlier-unset-option-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    const supported = ["skills"];
    const storedText = JSON.stringify(
      storedStateWithPluginKeys({ compatibility: { ...stored, supported } }),
    );
    await writeFile(stateJsonPath, storedText);

    // act
    const loadedState = await loadState(extensionRoot);

    // assert
    assert.deepStrictEqual(
      loadedState,
      storedStateWithPluginKeys({ compatibility: { ...read, supported } }),
    );
    assert.strictEqual(await readFile(stateJsonPath, "utf8"), storedText);
  });
}

/** A compatibility that the read cleans, before a case breaks one member of it. */
const EARLIER_COMPATIBILITY = {
  installable: false,
  notes: [EARLIER_UNSET_NOTE],
  supported: [],
  unsupported: ["userConfig"],
};

for (const { title, stored, detail } of [
  {
    title: "marketplaces that are a list",
    stored: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: [] },
    detail: "/marketplaces: must be object",
  },
  {
    title: "plugins that are a list",
    stored: storedStateWithPluginKeys({}, { plugins: [] }),
    detail: "/marketplaces/catalog/plugins: must be object",
  },
  {
    title: "a record that is null",
    stored: storedStateWithPluginKeys({}, { plugins: { plugin: null } }),
    detail: "/marketplaces/catalog/plugins/plugin: must be object",
  },
  {
    title: "a compatibility that is null",
    stored: storedStateWithPluginKeys({ compatibility: null }),
    detail: "/marketplaces/catalog/plugins/plugin/compatibility: must be object",
  },
  {
    title: "notes that are a text",
    stored: storedStateWithPluginKeys({
      compatibility: { ...EARLIER_COMPATIBILITY, notes: EARLIER_UNSET_NOTE },
    }),
    detail: "/marketplaces/catalog/plugins/plugin/compatibility/notes: must be array",
  },
  {
    title: "a note that is a number",
    stored: storedStateWithPluginKeys({
      compatibility: { ...EARLIER_COMPATIBILITY, notes: [EARLIER_UNSET_NOTE, 7] },
    }),
    detail: "/marketplaces/catalog/plugins/plugin/compatibility/notes/1: must be string",
  },
  {
    title: "unsupported kinds that are a text",
    stored: storedStateWithPluginKeys({
      compatibility: { ...EARLIER_COMPATIBILITY, unsupported: "userConfig" },
    }),
    detail: "/marketplaces/catalog/plugins/plugin/compatibility/unsupported: must be array",
  },
  {
    title: "an unsupported kind that is a number",
    stored: storedStateWithPluginKeys({
      compatibility: { ...EARLIER_COMPATIBILITY, unsupported: ["userConfig", 7] },
    }),
    detail: "/marketplaces/catalog/plugins/plugin/compatibility/unsupported/1: must be string",
  },
  {
    title: "an installable that is a text",
    stored: storedStateWithPluginKeys({
      compatibility: { ...EARLIER_COMPATIBILITY, installable: "no" },
    }),
    detail: "/marketplaces/catalog/plugins/plugin/compatibility/installable: must be boolean",
  },
]) {
  test(`D-PO3-01: refuses ${title} in a record of an earlier release`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-earlier-shape-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    await writeFile(stateJsonPath, JSON.stringify(stored));

    // act & assert
    await assert.rejects(() => loadState(extensionRoot), {
      name: "Error",
      message: `state.json at ${stateJsonPath} failed schema validation: ${detail}`,
    });
  });
}

test("MREC-01: records each declared MCP server as a name and config pair in declaration order", () => {
  // arrange
  const declared = {
    zeta: { command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/z.js"] },
    alpha: { type: "ws", url: "wss://mcp.example.com/ws" },
  };

  // act
  const mcpServerConfigs = mcpServerConfigsOf(declared);

  // assert
  assert.deepStrictEqual(mcpServerConfigs, [
    { name: "zeta", config: { command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/z.js"] } },
    { name: "alpha", config: { type: "ws", url: "wss://mcp.example.com/ws" } },
  ]);
});

test("MREC-01: records a deep copy that a later change to the declared config does not reach", () => {
  // arrange
  const declared = { srv: { command: "node", env: { TOKEN: "${TOKEN}" } } };
  const mcpServerConfigs = mcpServerConfigsOf(declared);

  // act
  declared.srv.env.TOKEN = "changed";

  // assert
  assert.deepStrictEqual(mcpServerConfigs, [
    { name: "srv", config: { command: "node", env: { TOKEN: "${TOKEN}" } } },
  ]);
});

test("MREC-01: records a declared server named __proto__ as a server", () => {
  // arrange
  const declared = JSON.parse('{"__proto__":{"command":"node"}}') as Record<string, unknown>;

  // act
  const mcpServerConfigs = mcpServerConfigsOf(declared);

  // assert
  assert.deepStrictEqual(mcpServerConfigs, [{ name: "__proto__", config: { command: "node" } }]);
});

test("GEN-05: records a server config that holds undefined as null", () => {
  // arrange
  const declared = { srv: undefined };

  // act
  const mcpServerConfigs = mcpServerConfigsOf(declared);

  // assert
  assert.deepStrictEqual(mcpServerConfigs, [{ name: "srv", config: null }]);
});

test("MREC-01: records no entry for a plugin declaring no MCP server", () => {
  // arrange
  const declared = {};

  // act
  const mcpServerConfigs = mcpServerConfigsOf(declared);

  // assert
  assert.deepStrictEqual(mcpServerConfigs, []);
});

test("D-PG10-23: loads a record's declared options unchanged at the same schema version", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-user-config-");
  const storedState = storedStateWithPluginKeys({
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    userConfig: {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      retries: { type: "number", title: "Retries", description: "The retries.", default: 3 },
    },
  });
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(storedState));

  // act
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(loadedState, storedState);
});

test("D-PG10-23: gives a declared schema as the userConfig field to write", () => {
  // arrange
  const declared = {
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    hosts: {
      type: "string",
      title: "Hosts",
      description: "The hosts.",
      multiple: true,
      default: ["a", "b"],
    },
  } satisfies Parameters<typeof userConfigFieldsOf>[0];

  // act
  const fields = userConfigFieldsOf(declared);

  // assert
  assert.deepStrictEqual(fields, { userConfig: declared });
});

test("D-PG10-23: gives a deep copy that a later change to the declared schema does not reach", () => {
  // arrange
  const declared = {
    hosts: {
      type: "string" as const,
      title: "Hosts",
      description: "The hosts.",
      multiple: true,
      default: ["a"],
    },
  };
  const fields = userConfigFieldsOf(declared);

  // act
  declared.hosts.default.push("changed");
  declared.hosts.title = "Changed";

  // assert
  assert.deepStrictEqual(fields, {
    userConfig: {
      hosts: {
        type: "string",
        title: "Hosts",
        description: "The hosts.",
        multiple: true,
        default: ["a"],
      },
    },
  });
});

test("D-PG10-23: gives a declared empty schema as an empty object", () => {
  // act
  const fields = userConfigFieldsOf({});

  // assert
  assert.deepStrictEqual(fields, { userConfig: {} });
});

test("D-PG10-14 / GEN-05: gives null options for a plugin that declares no options", () => {
  // act
  const fields = userConfigFieldsOf(undefined);

  // assert
  assert.deepStrictEqual(fields, { userConfig: null });
});

test("D-PG10-23: keeps an option named __proto__ as an own key of the stored schema", () => {
  // arrange
  const declared = JSON.parse(
    '{"__proto__":{"type":"string","title":"Proto","description":"The proto.","default":"x"}}',
  ) as Parameters<typeof userConfigFieldsOf>[0];

  // act
  const stored = userConfigFieldsOf(declared).userConfig;

  // assert
  assert.deepStrictEqual(
    {
      own: Object.hasOwn(stored as object, "__proto__"),
      prototype: Object.getPrototypeOf(stored) === Object.prototype,
      text: JSON.stringify(stored),
    },
    {
      own: true,
      prototype: true,
      text: '{"__proto__":{"type":"string","title":"Proto","description":"The proto.","default":"x"}}',
    },
  );
});

test("D-PG10-15: replaces a record's recorded options with the fields given", () => {
  // arrange
  const record: Pick<PluginInstallRecord, "userConfig"> = {
    userConfig: {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    },
  };

  // act
  replaceUserConfig(record, {
    userConfig: {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "slow" },
    },
  });

  // assert
  assert.deepStrictEqual(record, {
    userConfig: {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "slow" },
    },
  });
});

test("D-PG10-15 / GEN-05: records null options when the fields given hold null", () => {
  // arrange
  const record: Pick<PluginInstallRecord, "userConfig"> = { userConfig: {} };

  // act
  replaceUserConfig(record, { userConfig: null });

  // assert
  assert.deepStrictEqual(record, { userConfig: null });
});

test("D-PG10-23: reads a record's stored options as the resolved options of its schema", (t) => {
  // arrange
  const schema = {
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    note: { type: "string", title: "Note", description: "A note." },
  } as const;
  const debugLines = captureDebugLog(t);

  // act
  const options = recordedOptionsOf({ userConfig: schema });

  // assert
  assert.deepStrictEqual(options, resolveOptions(schema));
  assert.deepStrictEqual(debugLines, []);
});

test("D-PG10-14: reads a record with null options as a plugin that declares none", (t) => {
  // arrange
  const debugLines = captureDebugLog(t);

  // act
  const options = recordedOptionsOf({ userConfig: null });

  // assert
  assert.deepStrictEqual(options, resolveOptions(undefined));
  assert.deepStrictEqual(debugLines, []);
});

test("D-PO1-03: reads a record's options with the values that the user saved", () => {
  // arrange
  const schema = {
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  } as const;

  // act
  const options = recordedOptionsOf(
    { userConfig: schema },
    { kind: "values", values: new Map([["mode", "slow"]]) },
  );

  // assert
  assert.deepStrictEqual(options, {
    declared: true,
    values: new Map([["mode", "slow"]]),
    mcpValues: new Map([["mode", "slow"]]),
    unsetRequired: [],
    sensitive: new Set(),
  });
});

test("D-PG10-25: gives a record whose stored options do not parse no saved value", (t) => {
  // arrange
  captureDebugLog(t);

  // act
  const options = recordedOptionsOf(
    { userConfig: "mode=fast" },
    { kind: "values", values: new Map([["mode", "slow"]]) },
  );

  // assert
  assert.deepStrictEqual(options, { ...resolveOptions({}), unreadable: true });
});

for (const { label, stored, logged } of [
  { label: "a string", stored: "mode=fast", logged: "userConfig is not an object" },
  {
    label: "an option with no title",
    stored: { mode: { type: "string", description: "The mode.", default: "fast" } },
    logged: 'userConfig option "mode": field "title" is missing',
  },
]) {
  test(`D-PG10-25: reads ${label} stored as the options as unreadable options with no values and logs it`, (t) => {
    // arrange
    const debugLines = captureDebugLog(t);

    // act
    const options = recordedOptionsOf({ userConfig: stored });

    // assert
    assert.deepStrictEqual(options, { ...resolveOptions({}), unreadable: true });
    assert.deepStrictEqual(debugLines, [`[state] recorded userConfig ignored: ${logged}`]);
  });

  test(`D-PG10-25: names why ${label} stored as the options does not parse`, () => {
    // act
    const detail = unreadableUserConfigOf({ userConfig: stored });

    // assert
    assert.strictEqual(detail, logged);
  });
}

test("D-PG10-25: reads a record with null options as readable", () => {
  // act
  const detail = unreadableUserConfigOf({ userConfig: null });

  // assert
  assert.strictEqual(detail, undefined);
});

test("D-PG10-25: reads a record whose stored options parse as readable", () => {
  // act
  const detail = unreadableUserConfigOf({
    userConfig: { mode: { type: "string", title: "Mode", description: "The mode.", default: "f" } },
  });

  // assert
  assert.strictEqual(detail, undefined);
});

test("D-PG10-23: reads a stored option named __proto__ as an option", () => {
  // arrange
  const stored = Object.fromEntries([
    ["__proto__", { type: "string", title: "Proto", description: "The proto.", default: "x" }],
  ]);

  // act
  const options = recordedOptionsOf({ userConfig: stored });

  // assert
  assert.deepStrictEqual(
    {
      values: [...options.values],
      prototype: Object.getPrototypeOf({}) === Object.prototype,
      polluted: Object.hasOwn(Object.prototype, "type"),
    },
    { values: [["__proto__", "x"]], prototype: true, polluted: false },
  );
});

test("returns the exact default for a missing state file", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-missing-");
  const expectedState: ExtensionState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };

  // act
  const state = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(state, expectedState);
  assert.notStrictEqual(state, DEFAULT_STATE);
});

test("loads a complete current-generation document, keeps its stamp, and writes nothing", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-valid-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    lastReconciledExtensionVersion: "0.16.0",
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "stale" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        lastUpdatedAt: "2026-01-02T00:00:00.000Z",
        plugins: {},
      },
    },
  };
  const expectedState: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    lastReconciledExtensionVersion: "0.16.0",
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        lastUpdatedAt: "2026-01-02T00:00:00.000Z",
        plugins: {},
      },
    },
  };
  await writeFile(stateJsonPath, JSON.stringify(storedState));

  // act
  const state = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(state, expectedState);
  assert.strictEqual(await readFile(stateJsonPath, "utf8"), JSON.stringify(storedState));
});

test("D-04-03: rejects a provenance outside the two modes at its pointer without coercing it", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-provenance-invalid-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "1.0.0",
            resolvedSource: "/catalog/plugin",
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
            provenance: "manual",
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
  const storedBytes = JSON.stringify(storedState);
  await writeFile(stateJsonPath, storedBytes);

  // act
  const error = await loadState(extensionRoot).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const retainedBytes = await readFile(stateJsonPath, "utf8");

  // assert
  assert.ok(error instanceof Error);
  assert.deepStrictEqual(
    { name: error.name, message: error.message, cause: error.cause },
    {
      name: "Error",
      message: `state.json at ${stateJsonPath} failed schema validation: /marketplaces/catalog/plugins/plugin/provenance: must be equal to constant`,
      cause: undefined,
    },
  );
  assert.strictEqual(retainedBytes, storedBytes);
});

test("saves exact current-generation bytes and loads the complete state", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-save-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    lastReconciledExtensionVersion: "0.17.0",
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "github", raw: "acme/catalog", repo: "acme/catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {},
      },
    },
  };
  const expectedBytes = `${JSON.stringify(state, null, 2)}\n`;
  const expectedState: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    lastReconciledExtensionVersion: "0.17.0",
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "github", raw: "acme/catalog", owner: "acme", repo: "catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {},
      },
    },
  };

  // act
  await saveState(extensionRoot, state);
  const storedBytes = await readFile(stateJsonPath, "utf8");
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.strictEqual(storedBytes, expectedBytes);
  assert.deepStrictEqual(loadedState, expectedState);
});

test("GEN-05: saves and loads back null options and a false bundle flag", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-empty-values-");
  const state = stateWithPlugin(storedPlugin({ mcpServerConfigs: [], userConfig: null }));

  // act
  await saveState(extensionRoot, state);
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(loadedState.marketplaces.catalog?.plugins.plugin, {
    version: "1.0.0",
    resolvedSource: "/catalog/plugin",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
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
  });
});

test("GEN-01: saves the default state at the current generation", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-save-default-");

  // act
  await saveState(extensionRoot, DEFAULT_STATE);
  const storedBytes = await readFile(path.join(extensionRoot, "state.json"), "utf8");

  // assert
  assert.strictEqual(storedBytes, '{\n  "schemaVersion": 4,\n  "marketplaces": {}\n}\n');
});

for (const { name, source, expectedSource } of [
  {
    name: "a stored GitHub source",
    source: { kind: "github", raw: "acme/catalog", owner: "stale", repo: "stale" },
    expectedSource: { kind: "github", raw: "acme/catalog", owner: "acme", repo: "catalog" },
  },
  {
    name: "a stored URL source",
    source: {
      kind: "url",
      raw: "https://git.example.com/acme/catalog.git#release",
      url: "stale",
    },
    expectedSource: {
      kind: "url",
      raw: "https://git.example.com/acme/catalog.git#release",
      url: "https://git.example.com/acme/catalog",
      ref: "release",
    },
  },
  {
    name: "a URL record on a mixed-case GitHub host into a GitHub source",
    source: { kind: "url", raw: "https://GitHub.com/acme/catalog" },
    expectedSource: {
      kind: "github",
      raw: "https://GitHub.com/acme/catalog",
      owner: "acme",
      repo: "catalog",
    },
  },
  {
    name: "a stored URL source whose path ends in .json as a URL source",
    source: { kind: "url", raw: "https://git.example.com/acme/catalog.json" },
    expectedSource: {
      kind: "url",
      raw: "https://git.example.com/acme/catalog.json",
      url: "https://git.example.com/acme/catalog.json",
    },
  },
  {
    name: "a stored URL source whose path ends in an uppercase .JSON as a URL source",
    source: { kind: "url", raw: "https://git.example.com/acme/catalog.JSON" },
    expectedSource: {
      kind: "url",
      raw: "https://git.example.com/acme/catalog.JSON",
      url: "https://git.example.com/acme/catalog.JSON",
    },
  },
  {
    name: "a stored hosted source",
    source: {
      kind: "hosted",
      raw: "https://h.example/c/marketplace.json#main",
      url: "https://h.example/c/marketplace.json#main",
    },
    expectedSource: {
      kind: "hosted",
      raw: "https://h.example/c/marketplace.json#main",
      url: "https://h.example/c/marketplace.json",
    },
  },
  {
    name: "a forward-compatible unknown source",
    source: { kind: "unknown", raw: "future:catalog", reason: "future source" },
    expectedSource: { kind: "unknown", raw: "future:catalog", reason: "future source" },
  },
]) {
  test(`normalizes ${name} through the public load path`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-source-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    const storedState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source,
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
          plugins: {},
        },
      },
    };
    const expectedState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: expectedSource,
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
          plugins: {},
        },
      },
    };
    await writeFile(stateJsonPath, JSON.stringify(storedState));

    // act
    const state = await loadState(extensionRoot);

    // assert
    assert.deepStrictEqual(state, expectedState);
  });
}

for (const { name, source, expectedMessage } of [
  {
    name: "a string source that names nothing",
    source: "catalog",
    expectedMessage: 'state.json marketplace "catalog" has missing or invalid source',
  },
  {
    name: "a string source that names a path",
    source: "./catalog",
    expectedMessage: 'state.json marketplace "catalog" has missing or invalid source',
  },
  {
    name: "a null source",
    source: null,
    expectedMessage: 'state.json marketplace "catalog" has missing or invalid source',
  },
  {
    name: "a primitive source",
    source: 17,
    expectedMessage: 'state.json marketplace "catalog" has missing or invalid source',
  },
  {
    name: "a URL record whose raw value is a GitHub shorthand",
    source: { kind: "url", raw: "acme/catalog" },
    expectedMessage: 'state.json marketplace "catalog" has an invalid url source',
  },
  {
    name: "a hosted record whose raw value is a Git URL",
    source: { kind: "hosted", raw: "https://h.example/repo.git" },
    expectedMessage: 'state.json marketplace "catalog" has an invalid hosted source',
  },
  {
    name: "a path record without a raw string",
    source: { kind: "path" },
    expectedMessage:
      'state.json marketplace "catalog" has malformed source object (missing kind/raw)',
  },
]) {
  test(`rejects ${name} with the complete public error`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-source-error-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    const storedState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source,
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
          plugins: {},
        },
      },
    };
    await writeFile(stateJsonPath, JSON.stringify(storedState));

    // act & assert
    await assert.rejects(
      () => loadState(extensionRoot),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        if (
          expectedMessage.includes("invalid url source") ||
          expectedMessage.includes("invalid hosted source")
        ) {
          assert.ok(error instanceof InvalidStoredSourceError);
          assert.equal(error.extensionRoot, extensionRoot);
        }

        assert.deepStrictEqual(
          { name: error.name, message: error.message, cause: error.cause },
          { name: "Error", message: expectedMessage, cause: undefined },
        );
        return true;
      },
    );
  });
}

test("rejects malformed JSON with its complete structured cause", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-json-error-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  await writeFile(stateJsonPath, "{");

  // act & assert
  await assert.rejects(
    () => loadState(extensionRoot),
    (error: unknown) => {
      assert.ok(error instanceof InvalidStateJsonError);
      assert.equal(error.extensionRoot, extensionRoot);
      assert.ok(error.cause instanceof SyntaxError);
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          cause: { name: error.cause.name, message: error.cause.message },
        },
        {
          name: "Error",
          message: `state.json at ${stateJsonPath} is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)`,
          cause: {
            name: "SyntaxError",
            message: "Expected property name or '}' in JSON at position 1 (line 1 column 2)",
          },
        },
      );
      return true;
    },
  );
});

test("wraps a non-missing read failure with its filesystem cause", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-read-error-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  await mkdir(stateJsonPath);

  // act & assert
  await assert.rejects(
    () => loadState(extensionRoot),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(error.cause instanceof Error);
      const cause = error.cause as NodeJS.ErrnoException;
      assert.deepStrictEqual(
        {
          name: error.name,
          message: error.message,
          cause: {
            name: cause.name,
            code: cause.code,
            errno: cause.errno,
            syscall: cause.syscall,
          },
        },
        {
          name: "Error",
          // Composed from the cause rather than from a literal: the runtime owns the errno wording
          // and later majors append the offending path to it. What this pins is the composition.
          message: `Failed to read ${stateJsonPath}: ${cause.message}`,
          cause: {
            name: "Error",
            code: "EISDIR",
            errno: -21,
            syscall: "read",
          },
        },
      );
      return true;
    },
  );
});

test("reports the exact post-normalization schema failure", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-schema-error-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "1.0.0",
            resolvedSource: "/catalog/plugin",
            compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
              workflows: [],
            },
            enabled: null,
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
  await writeFile(stateJsonPath, JSON.stringify(storedState));

  // act & assert
  await assert.rejects(
    () => loadState(extensionRoot),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, message: error.message, cause: error.cause },
        {
          name: "Error",
          message: `state.json at ${stateJsonPath} failed schema validation: /marketplaces/catalog/plugins/plugin/enabled: must be boolean`,
          cause: undefined,
        },
      );
      return true;
    },
  );
});

test("rejects a nonobject save without replacing state bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-root-error-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  await writeFile(stateJsonPath, "{}");

  // act & assert
  await assert.rejects(
    // @ts-expect-error an unchecked JavaScript caller can pass a nonobject state
    () => saveState(extensionRoot, null),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.deepStrictEqual(
        { name: error.name, message: error.message, cause: error.cause },
        {
          name: "Error",
          message:
            "saveState refused: in-memory state failed schema validation: <root>: must be object",
          cause: undefined,
        },
      );
      return true;
    },
  );
  assert.strictEqual(await readFile(stateJsonPath, "utf8"), "{}");
});

test("rejects an invalid save before replacing existing bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-save-error-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const existingBytes = '{"keep":true}\n';
  const invalidState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: { catalog: { name: "catalog", lastSuccessfulManifest: EMPTY_CATALOG_BASELINE } },
  } as unknown as ExtensionState;
  await writeFile(stateJsonPath, existingBytes);

  // act
  const error = await saveState(extensionRoot, invalidState).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  const retainedBytes = await readFile(stateJsonPath, "utf8");

  // assert
  assert.ok(error instanceof Error);
  assert.deepStrictEqual(
    { name: error.name, message: error.message, cause: error.cause },
    {
      name: "Error",
      message:
        "saveState refused: in-memory state failed schema validation: /marketplaces/catalog: must have required properties scope, source, addedFromCwd, manifestPath, marketplaceRoot, plugins",
      cause: undefined,
    },
  );
  assert.strictEqual(retainedBytes, existingBytes);
});

test("ignores a non-string reconciliation stamp", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-stamp-");
  const storedState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    lastReconciledExtensionVersion: 17,
    marketplaces: {},
  };
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(storedState));

  // act
  const state = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(state, { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
});

for (const { name, plugin, expectedError } of [
  {
    name: "a plugin without hooks",
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin/resources: must have required properties hooks",
    plugin: {
      version: "1.0.0",
      resolvedSource: "/catalog/plugin",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], workflows: [] },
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
  {
    name: "a plugin with non-array hooks",
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin/resources/hooks: must be array",
    plugin: {
      version: "1.0.0",
      resolvedSource: "/catalog/plugin",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: {
        skills: [],
        prompts: [],
        agents: [],
        mcpServers: [],
        hooks: "hooks",
        workflows: [],
      },
      enabled: true,
      // D-04-03: `provenance` is required too, and the validator reports the
      // first failure it meets -- without it this case would report the
      // missing provenance instead of the non-array hooks it is about.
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
  {
    // WLIF-01: `workflows` is a REQUIRED resources member, not an optional
    // one, so every construction site is compile-forced to answer for it and
    // a record that reaches the validator without it is rejected rather than
    // silently read as an empty inventory.
    name: "a plugin whose resources omit workflows",
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin/resources: must have required properties workflows",
    plugin: {
      version: "1.0.0",
      resolvedSource: "/catalog/plugin",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [] },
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
  {
    name: "a plugin without enabled",
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin: must have required properties enabled",
    plugin: {
      version: "1.0.0",
      resolvedSource: "/catalog/plugin",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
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
  {
    name: "a plugin without provenance",
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin: must have required properties provenance",
    plugin: {
      version: "1.0.0",
      resolvedSource: "/catalog/plugin",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled: true,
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
  {
    name: "a plugin whose provenance is outside the two modes",
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin/provenance: must be equal to constant",
    plugin: {
      version: "1.0.0",
      resolvedSource: "/catalog/plugin",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled: true,
      provenance: "manual",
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
]) {
  test(`rejects ${name} before saving state`, async (t) => {
    // arrange
    const storedState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: { kind: "path", raw: "./catalog", logical: "./catalog" },
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
          plugins: { plugin },
        },
      },
    };

    const extensionRoot = await createExtensionRoot(t, "state-io-invalid-plugin-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    await writeFile(stateJsonPath, "retain existing state");

    // act & assert
    await assert.rejects(
      // @ts-expect-error malformed persisted records cross an unchecked JavaScript boundary
      () => saveState(extensionRoot, storedState),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.deepStrictEqual(
          { name: error.name, message: error.message, cause: error.cause },
          { name: "Error", message: expectedError, cause: undefined },
        );
        return true;
      },
    );
    assert.strictEqual(await readFile(stateJsonPath, "utf8"), "retain existing state");
  });
}

function stateWithPlugin(plugin: PluginInstallRecord): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: { plugin },
      },
    },
  };
}

function storedPlugin(
  fields: Pick<PluginInstallRecord, "mcpServerConfigs" | "userConfig">,
): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource: "/catalog/plugin",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpBundle: false,
    dependencyDisabled: false,
    compatibilityBasis: "neutral",
    ...fields,
  };
}

for (const { name, plugin, expectedError } of [
  {
    name: "a userConfig that holds undefined",
    plugin: storedPlugin({
      mcpServerConfigs: [],
      // @ts-expect-error GEN-05: the stored type leaves out undefined
      userConfig: undefined,
    }),
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin: must have required properties userConfig",
  },
  {
    name: "a server config that holds undefined",
    plugin: storedPlugin({
      // @ts-expect-error GEN-05: the stored type leaves out undefined
      mcpServerConfigs: [{ name: "srv", config: undefined }],
      userConfig: null,
    }),
    expectedError:
      "saveState refused: in-memory state failed schema validation: /marketplaces/catalog/plugins/plugin/mcpServerConfigs/0: must have required properties config",
  },
]) {
  test(`GEN-05: rejects ${name}, which the write would drop, before saving state`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-undefined-value-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    await writeFile(stateJsonPath, "retain existing state");

    // act
    const error = await saveState(extensionRoot, stateWithPlugin(plugin)).then(
      () => undefined,
      (reason: unknown) => reason,
    );

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      {
        name: error.name,
        message: error.message,
        retained: await readFile(stateJsonPath, "utf8"),
      },
      { name: "Error", message: expectedError, retained: "retain existing state" },
    );
  });
}

test("D-PL5-05: round-trips a hosted marketplace source through save and load", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-hosted-roundtrip-");
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: {
          kind: "hosted",
          raw: "https://h.example/c/marketplace.json#main",
          url: "https://h.example/c/marketplace.json",
        },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {},
      },
    },
  };

  // act
  await saveState(extensionRoot, state);
  const loaded = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(loaded, state);
});

test("round-trips the recorded workflow envelope names through save and load", async (t) => {
  // arrange
  // WLIF-01: the record is the ONLY inventory of the placed envelopes -- they
  // sit outside every scope root and nothing on disk can be enumerated to
  // rediscover them -- so a name that does not survive the round trip is a
  // name no removal path can ever reach.
  const extensionRoot = await createExtensionRoot(t, "state-io-workflows-roundtrip-");
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "1.0.0",
            resolvedSource: "/catalog/plugin",
            compatibility: {
              installable: true,
              notes: [],
              supported: ["workflows"],
              unsupported: [],
            },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
              workflows: ["plugin:build", "plugin:deploy"],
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

  // act
  await saveState(extensionRoot, state);
  const loaded = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(loaded.marketplaces["catalog"]?.plugins["plugin"]?.resources.workflows, [
    "plugin:build",
    "plugin:deploy",
  ]);
});

test("round-trips resolved sha, hook entries and provenance through exact state bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-plugin-roundtrip-");
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "a1b2c3d4e5f6",
            resolvedSource: "https://github.com/acme/plugin",
            resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
            hookEntries: [{ event: "SessionStart" }],
            compatibility: { installable: true, notes: [], supported: ["hooks"], unsupported: [] },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: ["hooks-a"],
              workflows: [],
            },
            enabled: true,
            provenance: "dependency",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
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
  const expectedState: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastSuccessfulManifest: EMPTY_CATALOG_BASELINE,
        plugins: {
          plugin: {
            version: "a1b2c3d4e5f6",
            resolvedSource: "https://github.com/acme/plugin",
            resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
            hookEntries: [{ event: "SessionStart" }],
            compatibility: {
              installable: true,
              notes: [],
              supported: ["hooks"],
              unsupported: [],
            },
            resources: {
              skills: [],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: ["hooks-a"],
              workflows: [],
            },
            enabled: true,
            provenance: "dependency",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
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
  const expectedBytes = `${JSON.stringify(expectedState, null, 2)}\n`;

  // act
  await saveState(extensionRoot, state);
  const storedBytes = await readFile(path.join(extensionRoot, "state.json"), "utf8");
  const loadedState = await loadState(extensionRoot);

  // assert
  assert.strictEqual(storedBytes, expectedBytes);
  assert.deepStrictEqual(loadedState, expectedState);
});
