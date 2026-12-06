import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  atCatalogVersion,
  DEFAULT_STATE,
  type DisabledPluginRecord,
  type ExtensionState,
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

/**
 * Waits for `loadState`'s background persist, which it does not await: the
 * file is atomically replaced, so its bytes change exactly once. The case's
 * own timeout bounds the wait.
 */
async function waitForReplacedBytes(stateJsonPath: string, storedBytes: string): Promise<void> {
  while ((await readFile(stateJsonPath, "utf8")) === storedBytes) {
    await delay(5);
  }
}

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
  };

  // act
  const moved = atCatalogVersion(record, "3.0.0");

  // assert
  const { resolvedVersion: _tagVersion, ...expected } = { ...record, version: "3.0.0" };
  assert.deepStrictEqual(moved, expected);
  assert.strictEqual(record.resolvedVersion, "2.0.0");
});

test("MREC-01: replacing a record's compatibility removes the neutral basis beside it", () => {
  // arrange
  const record: PluginInstallRecord = {
    version: "1.0.0",
    resolvedSource: "/plugin",
    compatibilityBasis: "neutral",
    compatibility: { installable: false, notes: [], supported: [], unsupported: ["mcpServers"] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  // act
  replaceCompatibility(
    record,
    {
      installable: true,
      notes: ["note"],
      supported: ["skills"],
      unsupported: [],
    },
    undefined,
  );

  // assert
  assert.deepStrictEqual(record, {
    version: "1.0.0",
    resolvedSource: "/plugin",
    compatibility: { installable: true, notes: ["note"], supported: ["skills"], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
});

test("MREC-01: replacing a record's compatibility with the neutral basis writes the basis beside it", () => {
  // arrange
  const record: PluginInstallRecord = {
    version: "1.0.0",
    resolvedSource: "/plugin",
    compatibility: { installable: false, notes: [], supported: [], unsupported: ["mcpServers"] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  // act
  replaceCompatibility(
    record,
    { installable: true, notes: [], supported: ["skills"], unsupported: [] },
    "neutral",
  );

  // assert
  assert.deepStrictEqual(record, {
    version: "1.0.0",
    resolvedSource: "/plugin",
    compatibility: { installable: true, notes: [], supported: ["skills"], unsupported: [] },
    compatibilityBasis: "neutral",
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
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
    version: "sha-a1b2c3d4e5f6",
    resolvedSource: "https://github.com/acme/plugin",
    resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
    hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
    compatibility: { installable: true, notes: [], supported: ["hooks"], unsupported: [] },
    resources,
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const expectedRecord: DisabledPluginRecord<HooksOnlyResources> = {
    version: "sha-a1b2c3d4e5f6",
    resolvedSource: "https://github.com/acme/plugin",
    resolvedSha: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
    hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
    compatibility: { installable: true, notes: [], supported: ["hooks"], unsupported: [] },
    resources,
    enabled: false,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-02-02T00:00:00.000Z",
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
    name: "schema version 1",
    state: { schemaVersion: 1, marketplaces: {} },
    expectedState: { schemaVersion: 3, marketplaces: {} },
  },
  {
    name: "schema version 2",
    state: { schemaVersion: 2, marketplaces: {} },
    expectedState: { schemaVersion: 3, marketplaces: {} },
  },
  {
    name: "the current schema version",
    state: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} },
    expectedState: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} },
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

for (const baseline of [undefined, '{"name":"catalog","plugins":[],"vendor":{"enabled":true}}']) {
  test(`round-trips a marketplace with ${baseline === undefined ? "no" : "a complete"} comparison baseline`, async (t) => {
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
          ...(baseline === undefined ? {} : { lastSuccessfulManifest: baseline }),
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
}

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

test("a nonpersisting legacy load leaves bytes intact while the default persists", async (t) => {
  const extensionRoot = await createExtensionRoot(t, "state-io-preview-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const originalBytes = JSON.stringify({
    schemaVersion: 1,
    marketplaces: {
      legacy: {
        name: "legacy",
        scope: "user",
        source: "./legacy",
        addedFromCwd: "/work",
        plugins: {},
      },
    },
  });
  await writeFile(stateJsonPath, originalBytes);
  const before = await stat(stateJsonPath, { bigint: true });

  const loaded = await loadState(extensionRoot, { persistMigration: false });
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(loaded.schemaVersion, 3);
  assert.equal(
    loaded.marketplaces.legacy?.manifestPath,
    path.join(extensionRoot, "sources", "legacy", ".claude-plugin", "marketplace.json"),
  );
  assert.equal(await readFile(stateJsonPath, "utf8"), originalBytes);
  assert.equal((await stat(stateJsonPath, { bigint: true })).mtimeNs, before.mtimeNs);

  assert.deepStrictEqual(await loadState(extensionRoot), loaded);
  await waitForReplacedBytes(stateJsonPath, originalBytes);
  assert.notEqual(await readFile(stateJsonPath, "utf8"), originalBytes);
});

test("rejects an unsupported stored schema version without replacing future bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-future-version-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedBytes = `{"schemaVersion":${STATE_SCHEMA_VERSION + 1},"marketplaces":{},"futureField":"keep"}\n`;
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
      message: `state.json at ${stateJsonPath} has an unsupported schema version; run /claude:plugin reset to rebuild its scope`,
      stateJsonPath,
      found: `${STATE_SCHEMA_VERSION + 1}`,
      cause: undefined,
    },
  );
  assert.strictEqual(retainedBytes, storedBytes);
});

for (const { storedVersion, found } of [
  { storedVersion: '"4"', found: "unknown" },
  { storedVersion: "null", found: "unknown" },
]) {
  test(`names an unsupported schema version of ${storedVersion} as ${found} (GEN-03)`, async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-unknown-version-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    await writeFile(stateJsonPath, `{"schemaVersion":${storedVersion},"marketplaces":{}}\n`);

    // act & assert
    await assert.rejects(
      loadState(extensionRoot, { persistMigration: false }),
      (error: unknown) => {
        assert.ok(error instanceof StateGenerationError);
        assert.deepStrictEqual(
          { stateJsonPath: error.stateJsonPath, found: error.found },
          { stateJsonPath, found },
        );
        return true;
      },
    );
  });
}

test("loads a null legacy root as empty state without replacing the stored bytes", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-null-root-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedBytes = "null\n";
  await writeFile(stateJsonPath, storedBytes);

  // act
  const state = await loadState(extensionRoot);
  const retainedBytes = await readFile(stateJsonPath, "utf8");

  // assert
  assert.deepStrictEqual(state, { schemaVersion: 3, marketplaces: {} });
  assert.strictEqual(retainedBytes, storedBytes);
});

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

/** A stored document whose one plugin record carries the given extra keys. */
function storedStateWithPluginKeys(extra: Readonly<Record<string, unknown>>): unknown {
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
            ...extra,
          },
        },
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
  { name: "a legacy record with no consequence-disable marker", extra: {}, accepted: true },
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
  { name: "MREC-01 a false bundle flag", extra: { mcpBundle: false }, accepted: false },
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

test("D-PG10-14: gives no field for a plugin that declares no options", () => {
  // act
  const fields = userConfigFieldsOf(undefined);

  // assert
  assert.deepStrictEqual(fields, {});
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

test("D-PG10-15: removes a record's recorded options when the fields given hold none", () => {
  // arrange
  const record: Pick<PluginInstallRecord, "userConfig"> = { userConfig: {} };

  // act
  replaceUserConfig(record, {});

  // assert
  assert.strictEqual(Object.hasOwn(record, "userConfig"), false);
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

test("D-PG10-15: reads a record with no stored options as a plugin that declares none", (t) => {
  // arrange
  const debugLines = captureDebugLog(t);

  // act
  const options = recordedOptionsOf({});

  // assert
  assert.deepStrictEqual(options, resolveOptions(undefined));
  assert.deepStrictEqual(debugLines, []);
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

test("D-PG10-25: reads a record with no stored options as readable", () => {
  // act
  const detail = unreadableUserConfigOf({});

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
  const stored: unknown = JSON.parse(
    '{"__proto__":{"type":"string","title":"Proto","description":"The proto.","default":"x"}}',
  );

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

test("upgrades a complete version-2 document to version 3 and preserves its stamp", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-valid-");
  const stateJsonPath = path.join(extensionRoot, "state.json");
  const storedState = {
    schemaVersion: 2,
    lastReconciledExtensionVersion: "0.16.0",
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "stale" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        lastUpdatedAt: "2026-01-02T00:00:00.000Z",
        plugins: {},
      },
    },
  };
  const expectedState: ExtensionState = {
    schemaVersion: 3,
    lastReconciledExtensionVersion: "0.16.0",
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "project",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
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

test(
  "migrates legacy state, persists exact bytes, and replays as a fixed point",
  { timeout: 5_000 },
  async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-legacy-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    const storedState = {
      schemaVersion: 1,
      marketplaces: {
        legacy: {
          name: "legacy",
          scope: "user",
          source: "./legacy",
          addedFromCwd: "/work",
          plugins: {
            plugin: {
              version: "1.0.0",
              resolvedSource: "/legacy/plugin",
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: { skills: ["skill-a"], prompts: ["command-a"] },
              installedAt: "2025-01-01T00:00:00.000Z",
              updatedAt: "2025-01-01T00:00:00.000Z",
            },
          },
        },
      },
    };
    const expectedState: ExtensionState = {
      schemaVersion: 3,
      marketplaces: {
        legacy: {
          name: "legacy",
          scope: "user",
          source: { kind: "path", raw: "./legacy", logical: "./legacy" },
          addedFromCwd: "/work",
          manifestPath: path.join(
            extensionRoot,
            "sources",
            "legacy",
            ".claude-plugin",
            "marketplace.json",
          ),
          marketplaceRoot: path.join(extensionRoot, "sources", "legacy"),
          plugins: {
            plugin: {
              version: "1.0.0",
              resolvedSource: "/legacy/plugin",
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: ["skill-a"],
                prompts: ["command-a"],
                agents: [],
                mcpServers: [],
                hooks: [],
                workflows: [],
              },
              enabled: true,
              provenance: "explicit",
              installedAt: "2025-01-01T00:00:00.000Z",
              updatedAt: "2025-01-01T00:00:00.000Z",
            },
          },
        },
      },
    };
    const expectedBytes = `{
  "schemaVersion": 3,
  "marketplaces": {
    "legacy": {
      "name": "legacy",
      "scope": "user",
      "source": {
        "kind": "path",
        "raw": "./legacy",
        "logical": "./legacy"
      },
      "addedFromCwd": "/work",
      "plugins": {
        "plugin": {
          "version": "1.0.0",
          "resolvedSource": "/legacy/plugin",
          "compatibility": {
            "installable": true,
            "notes": [],
            "supported": [],
            "unsupported": []
          },
          "resources": {
            "skills": [
              "skill-a"
            ],
            "prompts": [
              "command-a"
            ],
            "agents": [],
            "mcpServers": [],
            "hooks": [],
            "workflows": []
          },
          "installedAt": "2025-01-01T00:00:00.000Z",
          "updatedAt": "2025-01-01T00:00:00.000Z",
          "enabled": true,
          "provenance": "explicit"
        }
      },
      "manifestPath": ${JSON.stringify(path.join(extensionRoot, "sources", "legacy", ".claude-plugin", "marketplace.json"))},
      "marketplaceRoot": ${JSON.stringify(path.join(extensionRoot, "sources", "legacy"))}
    }
  }
}
`;
    await writeFile(stateJsonPath, JSON.stringify(storedState));
    const storedMetadata = await stat(stateJsonPath, { bigint: true });

    // act
    const state = await loadState(extensionRoot);
    await waitForReplacedBytes(stateJsonPath, JSON.stringify(storedState));
    const persistedBytes = await readFile(stateJsonPath, "utf8");
    const persistedMetadata = await stat(stateJsonPath, { bigint: true });
    const replayedState = await loadState(extensionRoot);
    const replayedBytes = await readFile(stateJsonPath, "utf8");
    const replayedMetadata = await stat(stateJsonPath, { bigint: true });

    // assert
    // A new inode is the atomic rename's signature; an in-place write keeps it.
    assert.notStrictEqual(persistedMetadata.ino, storedMetadata.ino);
    assert.deepStrictEqual(state, expectedState);
    assert.strictEqual(persistedBytes, expectedBytes);
    assert.deepStrictEqual(replayedState, expectedState);
    assert.strictEqual(replayedBytes, expectedBytes);
    assert.deepStrictEqual(
      {
        ino: replayedMetadata.ino,
        size: replayedMetadata.size,
        mtimeNs: replayedMetadata.mtimeNs,
        ctimeNs: replayedMetadata.ctimeNs,
      },
      {
        ino: persistedMetadata.ino,
        size: persistedMetadata.size,
        mtimeNs: persistedMetadata.mtimeNs,
        ctimeNs: persistedMetadata.ctimeNs,
      },
    );
  },
);

test(
  "D-04-03: fills an absent provenance with explicit on load and persists the upgraded document",
  { timeout: 5_000 },
  async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-provenance-fill-");
    const stateJsonPath = path.join(extensionRoot, "state.json");
    const storedState = {
      schemaVersion: 2,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: { kind: "path", raw: "./catalog", logical: "./catalog" },
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          plugins: {
            plugin: {
              version: "1.0.0",
              resolvedSource: "/catalog/plugin",
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [] },
              enabled: true,
              installedAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          },
        },
      },
    };
    const expectedState: ExtensionState = {
      schemaVersion: 3,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: { kind: "path", raw: "./catalog", logical: "./catalog" },
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          plugins: {
            plugin: {
              version: "1.0.0",
              resolvedSource: "/catalog/plugin",
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                workflows: [],
                skills: [],
                prompts: [],
                agents: [],
                mcpServers: [],
                hooks: [],
              },
              enabled: true,
              provenance: "explicit",
              installedAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          },
        },
      },
    };
    const expectedBytes = `{
  "schemaVersion": 3,
  "marketplaces": {
    "catalog": {
      "name": "catalog",
      "scope": "user",
      "source": {
        "kind": "path",
        "raw": "./catalog",
        "logical": "./catalog"
      },
      "addedFromCwd": "/work",
      "manifestPath": "/catalog/.claude-plugin/marketplace.json",
      "marketplaceRoot": "/catalog",
      "plugins": {
        "plugin": {
          "version": "1.0.0",
          "resolvedSource": "/catalog/plugin",
          "compatibility": {
            "installable": true,
            "notes": [],
            "supported": [],
            "unsupported": []
          },
          "resources": {
            "skills": [],
            "prompts": [],
            "agents": [],
            "mcpServers": [],
            "hooks": [],
            "workflows": []
          },
          "enabled": true,
          "installedAt": "2026-01-01T00:00:00.000Z",
          "updatedAt": "2026-01-01T00:00:00.000Z",
          "provenance": "explicit"
        }
      }
    }
  }
}
`;
    await writeFile(stateJsonPath, JSON.stringify(storedState));

    // act
    const state = await loadState(extensionRoot);
    await waitForReplacedBytes(stateJsonPath, JSON.stringify(storedState));
    const persistedBytes = await readFile(stateJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(state, expectedState);
    assert.strictEqual(persistedBytes, expectedBytes);
  },
);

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

test("accepts and stores a version-1 empty state", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-save-v1-");
  const state: ExtensionState = { schemaVersion: 1, marketplaces: {} };

  // act
  await saveState(extensionRoot, state);
  const storedBytes = await readFile(path.join(extensionRoot, "state.json"), "utf8");

  // assert
  assert.strictEqual(storedBytes, '{\n  "schemaVersion": 1,\n  "marketplaces": {}\n}\n');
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
    name: "a legacy string URL whose path ends in .json as a URL source",
    source: "https://git.example.com/acme/catalog.json#release",
    expectedSource: {
      kind: "url",
      raw: "https://git.example.com/acme/catalog.json#release",
      url: "https://git.example.com/acme/catalog.json",
      ref: "release",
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
    name: "a legacy string URL whose path ends in an uppercase .JSON as a URL source",
    source: "https://git.example.com/acme/catalog.JSON#release",
    expectedSource: {
      kind: "url",
      raw: "https://git.example.com/acme/catalog.JSON#release",
      url: "https://git.example.com/acme/catalog.JSON",
      ref: "release",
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
    name: "an unclassifiable raw string",
    source: "catalog",
    expectedMessage:
      'state.json marketplace "catalog" has unclassifiable source: non-relative string source catalog cannot be classified',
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
    expectedMessage: 'state.json marketplace "catalog" has an invalid url source: acme/catalog',
  },
  {
    name: "a hosted record whose raw value is a Git URL",
    source: { kind: "hosted", raw: "https://h.example/repo.git" },
    expectedMessage:
      'state.json marketplace "catalog" has an invalid hosted source: https://h.example/repo.git',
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
      assert.ok(error instanceof Error);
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
    marketplaces: { catalog: { name: "catalog" } },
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

test("preserves legacy autoupdate while the config migration gate is closed", async (t) => {
  // arrange
  const extensionRoot = await createExtensionRoot(t, "state-io-gate-closed-");
  const storedState = {
    schemaVersion: 2,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        autoupdate: true,
        plugins: {},
      },
    },
  };
  const expectedState = {
    schemaVersion: 3,
    marketplaces: {
      catalog: {
        name: "catalog",
        scope: "user",
        source: { kind: "path", raw: "./catalog", logical: "./catalog" },
        addedFromCwd: "/work",
        manifestPath: "/catalog/.claude-plugin/marketplace.json",
        marketplaceRoot: "/catalog",
        autoupdate: true,
        plugins: {},
      },
    },
  };
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(storedState));

  // act
  const state = await loadState(extensionRoot);

  // assert
  assert.deepStrictEqual(state, expectedState);
});

test(
  "scrubs and persists legacy autoupdate when the config migration gate is open",
  { timeout: 5_000 },
  async (t) => {
    // arrange
    const extensionRoot = await createExtensionRoot(t, "state-io-gate-open-");
    const scopeRoot = path.dirname(extensionRoot);
    const stateJsonPath = path.join(extensionRoot, "state.json");
    const storedState = {
      schemaVersion: 2,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: { kind: "path", raw: "./catalog", logical: "./catalog" },
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          autoupdate: true,
          plugins: {},
        },
      },
    };
    const expectedState = {
      schemaVersion: 3,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: { kind: "path", raw: "./catalog", logical: "./catalog" },
          addedFromCwd: "/work",
          manifestPath: "/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/catalog",
          plugins: {},
        },
      },
    };
    const expectedBytes = `{
  "schemaVersion": 3,
  "marketplaces": {
    "catalog": {
      "name": "catalog",
      "scope": "user",
      "source": {
        "kind": "path",
        "raw": "./catalog",
        "logical": "./catalog"
      },
      "addedFromCwd": "/work",
      "manifestPath": "/catalog/.claude-plugin/marketplace.json",
      "marketplaceRoot": "/catalog",
      "plugins": {}
    }
  }
}
`;
    await writeFile(path.join(scopeRoot, "claude-plugins.json"), "{}");
    await writeFile(stateJsonPath, JSON.stringify(storedState));

    // act
    const state = await loadState(extensionRoot);
    await waitForReplacedBytes(stateJsonPath, JSON.stringify(storedState));
    const persistedBytes = await readFile(stateJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(state, expectedState);
    assert.strictEqual(persistedBytes, expectedBytes);
  },
);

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
        plugins: {
          plugin: {
            version: "sha-a1b2c3d4e5f6",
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
        plugins: {
          plugin: {
            version: "sha-a1b2c3d4e5f6",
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

test("derives the config migration gate path from the public locations contract", () => {
  // arrange
  const locations = locationsFor("project", path.join(tmpdir(), "state-io-drift-guard"));

  // act
  const derivedConfigPath = path.join(path.dirname(locations.extensionRoot), "claude-plugins.json");

  // assert
  assert.strictEqual(derivedConfigPath, locations.baseConfigJsonPath);
});
