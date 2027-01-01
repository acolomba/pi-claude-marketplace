import assert from "node:assert/strict";
import { mkdir, readdir, readFile, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { describe, type TestContext } from "node:test";

import { secretFieldCommand } from "../../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  syncOptionServers,
  syncPluginOptionServers,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  adapterBlock,
  agentPath,
  BODY,
  NAME,
  readIndexRows,
  storedRow,
  writeAgent,
  writeIndex,
} from "../../bridges/agents/agent-grant-seeds.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { savedKey } from "../scope-state-seeds.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

// The process variable of the project scope's option `token` of `demo@mp`.
const OPTION = "${PI_CLAUDE_MARKETPLACE_OPTION_309f5b55ff443b98}";

const TOKEN: PluginInstallRecord["userConfig"] = {
  token: { type: "string", title: "Token", description: "The token.", required: true },
};

/** The record of a plugin under `<cwd>/mp/<source>` whose server names `token` in an argument. */
function pluginRecord(
  cwd: string,
  userConfig: PluginInstallRecord["userConfig"],
  source = path.join(cwd, "mp", "demo"),
): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource: source,
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: ["keyed"],
      hooks: [],
      workflows: [],
    },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [
      { name: "keyed", config: { command: "srv", args: ["${user_config.token}"] } },
    ],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig,
    compatibilityBasis: "neutral",
  };
}

function stateWith(cwd: string, plugins: Record<string, PluginInstallRecord>): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource("./mp"),
        addedFromCwd: cwd,
        manifestPath: path.join(cwd, "mp", ".claude-plugin", "marketplace.json"),
        marketplaceRoot: path.join(cwd, "mp"),
        plugins,
        lastSuccessfulManifest: JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [],
        }),
      },
    },
  };
}

function entry({
  plugin = "demo",
  held = false,
}: { readonly plugin?: string; readonly held?: boolean } = {}): Record<string, unknown> {
  return {
    command: "srv",
    args: [OPTION],
    ...(held && { disabled: true }),
    _piClaudeMarketplace: { plugin, marketplace: "mp", ...(held && { withheld: {} }) },
  };
}

function configText(servers: Record<string, unknown>): string {
  return `${JSON.stringify({ mcpServers: servers }, null, 2)}\n`;
}

async function projectScope(t: TestContext): Promise<{
  readonly cwd: string;
  readonly adapterPath: string;
  readonly extensionRoot: string;
  /** The base config of the user scope, which holds the saved option values. */
  readonly userConfigPath: string;
}> {
  const { cwd } = await createHermeticEnvironment(t, "option-withhold-step-");
  const locations = locationsFor("project", cwd);
  const userConfigPath = locationsFor("user", cwd).baseConfigJsonPath;
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await mkdir(path.dirname(userConfigPath), { recursive: true });
  await mkdir(path.join(cwd, "mp", "demo"), { recursive: true });
  return {
    cwd,
    adapterPath: locations.mcpAdapterJsonPath,
    extensionRoot: locations.extensionRoot,
    userConfigPath,
  };
}

/** Gives the text of the user's config file with `options` saved for `demo@mp`. */
function savedOptions(options: unknown): (cwd: string) => string {
  return (cwd) =>
    JSON.stringify({
      pluginConfigs: { [savedKey("demo@mp", path.join(cwd, "mp"))]: { options } },
    });
}

/** Gives the text of a config file that holds `token` for `demo@mp` from two sources (D-PO-06). */
function savedForSources(tokens: {
  readonly own: unknown;
  readonly other: unknown;
}): (cwd: string) => string {
  return (cwd) =>
    JSON.stringify({
      pluginConfigs: {
        [savedKey("demo@mp", path.join(cwd, "other"))]: { options: { token: tokens.other } },
        [savedKey("demo@mp", path.join(cwd, "mp"))]: { options: { token: tokens.own } },
      },
    });
}

describe("syncOptionServers", () => {
  for (const { title, userConfig, config, env, held } of [
    {
      title: "releases a server whose required option has a saved value",
      userConfig: TOKEN,
      config: savedOptions({ token: "abc" }),
      env: {},
      held: false,
    },
    {
      title: "releases a server whose option has a value for its own source, beside another source",
      userConfig: TOKEN,
      config: savedForSources({ own: "abc", other: { a: 1 } }),
      env: {},
      held: false,
    },
    {
      title: "holds back a server whose option has a usable value only for another source",
      userConfig: TOKEN,
      config: savedForSources({ own: { a: 1 }, other: "abc" }),
      env: {},
      held: true,
    },
    {
      title: "holds back a server whose required option has no value",
      userConfig: TOKEN,
      config: () => "{}",
      env: {},
      held: true,
    },
    {
      title: "holds back a server whose saved value does not fit",
      userConfig: TOKEN,
      config: savedOptions({ token: { a: 1 } }),
      env: {},
      held: true,
    },
    {
      title: "holds back a server while the saved options cannot be read",
      userConfig: { token: { type: "string", title: "T", description: "T.", default: "x" } },
      config: () => '{"pluginConfigs":[]}',
      env: {},
      held: true,
    },
    {
      title: "holds back a server whose saved value is a path under the user's home",
      userConfig: TOKEN,
      config: savedOptions({ token: "~/tool" }),
      env: {},
      held: true,
    },
    {
      title: "holds back a server whose saved value names a variable set to such a path",
      userConfig: TOKEN,
      config: savedOptions({ token: "${PI_CM_TOOLS}/tool" }),
      env: { PI_CM_TOOLS: "~" },
      held: true,
    },
    {
      title: "releases a server whose saved value names a variable set to another path",
      userConfig: TOKEN,
      config: savedOptions({ token: "${PI_CM_TOOLS}/tool" }),
      env: { PI_CM_TOOLS: "/opt" },
      held: false,
    },
    {
      title: "holds back a server of a record whose options do not parse",
      userConfig: "token=secret",
      config: () => "{}",
      env: {},
      held: true,
    },
  ] satisfies readonly {
    readonly title: string;
    readonly userConfig: PluginInstallRecord["userConfig"];
    readonly config: (cwd: string) => string;
    readonly env: Readonly<Record<string, string>>;
    readonly held: boolean;
  }[]) {
    test(`D-PO1-05: ${title}`, async (t) => {
      // arrange
      const { cwd, adapterPath, extensionRoot, userConfigPath } = await projectScope(t);
      await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, userConfig) }));
      const stateBytes = await readFile(path.join(extensionRoot, "state.json"), "utf8");
      await writeFile(userConfigPath, config(cwd));
      await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry({ held: !held }) }));
      const notices: McpConfigNotice[] = [];

      // act
      await syncOptionServers({ scope: "project", cwd, notices }, { env });

      // assert
      assert.deepStrictEqual(notices, []);
      assert.strictEqual(
        await readFile(adapterPath, "utf8"),
        configText({ plugin_demo_keyed_: entry({ held }) }),
      );
      assert.strictEqual(
        await readFile(path.join(extensionRoot, "state.json"), "utf8"),
        stateBytes,
      );
    });
  }

  test("UF-1 / D-PO1-05: judges the entry's text for a record whose plugin root is outside its marketplace", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(
      extensionRoot,
      stateWith(cwd, {
        demo: pluginRecord(cwd, TOKEN, path.join(cwd, "elsewhere")),
      }),
    );
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry() }));

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] }, { env: {} });

    // assert
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_keyed_: entry({ held: true }) }),
    );
  });

  for (const { title, token, held } of [
    { title: "keeps an entry whose option has a value as it is", token: "abc", held: false },
    { title: "holds back an entry whose option has no value", token: undefined, held: true },
  ]) {
    test(`D-SI-01 / D-PO1-05: in the user scope's store, ${title} for a record that names the project scope`, async (t) => {
      // arrange
      const { cwd, userConfigPath } = await projectScope(t);
      const { extensionRoot, mcpAdapterJsonPath } = locationsFor("user", cwd);
      await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
      await writeFile(userConfigPath, savedOptions({ token })(cwd));
      await writeFile(mcpAdapterJsonPath, configText({ plugin_demo_keyed_: entry() }));

      // act
      await syncOptionServers({ scope: "user", cwd, notices: [] }, { env: {} });

      // assert
      assert.strictEqual(
        await readFile(mcpAdapterJsonPath, "utf8"),
        configText({ plugin_demo_keyed_: entry({ held }) }),
      );
    });
  }

  test("D-PO1-05: keeps the held-back entry of a plugin with no record", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, {}));
    const text = configText({ gone: entry({ plugin: "gone", held: true }) });
    await writeFile(adapterPath, text);

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] });

    // assert
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });

  test("D-PG10-25: takes no lock and writes nothing in a scope with no state", async (t) => {
    // arrange
    const { cwd, adapterPath } = await projectScope(t);
    const text = configText({ plugin_demo_keyed_: entry() });
    await writeFile(adapterPath, text);
    const notices: McpConfigNotice[] = [];

    // act
    await syncOptionServers({ scope: "project", cwd, notices });

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
    assert.deepStrictEqual(await readdir(path.dirname(adapterPath)), ["mcp-adapter.json"]);
  });

  test("D-PG10-25: writes no file in a scope with state and no mcp-adapter.json", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    const notices: McpConfigNotice[] = [];

    // act
    await syncOptionServers({ scope: "project", cwd, notices });

    // assert
    assert.deepStrictEqual(notices, []);
    await assert.rejects(readFile(adapterPath, "utf8"), { code: "ENOENT" });
  });

  test("D-PG10-25: passes on the comments notice of the file it rewrote", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    await writeFile(adapterPath, `// mine\n${configText({ plugin_demo_keyed_: entry() })}`);
    const notices: McpConfigNotice[] = [];

    // act
    await syncOptionServers({ scope: "project", cwd, notices });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
    ]);
  });

  test("AFILE-04 / D-PO1-06: a silent run keeps a commented file as it is", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    const text = `// mine\n${configText({ plugin_demo_keyed_: entry() })}`;
    await writeFile(adapterPath, text);
    const notices: McpConfigNotice[] = [];

    // act
    await syncOptionServers({ scope: "project", cwd, notices }, { env: {}, silent: true });

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });

  test("GEN-02: skips a scope of another generation before taking its lock", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await mkdir(extensionRoot, { recursive: true });
    await writeFile(
      path.join(extensionRoot, "state.json"),
      JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION + 1, marketplaces: {} }),
    );
    const text = configText({ plugin_demo_keyed_: entry() });
    await writeFile(adapterPath, text);
    const debugLines = captureDebugLog(t);

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] });

    // assert
    assert.deepStrictEqual(debugLines, [
      "[mcp] plugin options of the project scope skipped: its state.json is of another generation",
    ]);
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
    assert.deepStrictEqual(await readdir(extensionRoot), ["state.json"]);
  });
});

// D-PO5-02: the server `tagged`, which gets the secret `token` in its `env`.
describe("syncOptionServers: the command of a secret", () => {
  const SECRET: PluginInstallRecord["userConfig"] = {
    token: { type: "string", title: "T", description: "T.", required: true, sensitive: true },
  };

  /** The entry of `tagged` with this value of its variable. */
  function taggedEntry(tag: string, held = false): Record<string, unknown> {
    const { command, args: _args, ...rest } = entry({ held });
    return { command, env: { TAG: tag }, ...rest };
  }

  /** Seeds `tagged` held back with the option variable, and the secret in the user's file. */
  async function seedTagged(t: TestContext): Promise<{
    readonly cwd: string;
    readonly adapterPath: string;
    readonly heldBack: string;
  }> {
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    const env = { TAG: "${CLAUDE_PLUGIN_ROOT} ${CLAUDE_PLUGIN_DATA} ${user_config.token}" };
    const record: PluginInstallRecord = {
      ...pluginRecord(cwd, SECRET),
      mcpServerConfigs: [{ name: "tagged", config: { command: "srv", env } }],
    };
    await saveState(extensionRoot, stateWith(cwd, { demo: record }));
    await writeFile(
      locationsFor("user", cwd).secretsJsonPath,
      JSON.stringify({
        pluginSecrets: {
          [savedKey("demo@mp", path.join(cwd, "mp"))]: { options: { token: "dummy-value-7" } },
        },
      }),
    );
    const heldBack = configText({
      plugin_demo_tagged_: taggedEntry(OPTION, true),
    });
    await writeFile(adapterPath, heldBack);
    return { cwd, adapterPath, heldBack };
  }

  test("D-PO5-02: writes the command with the plugin's own folders into the entry, and releases it", async (t) => {
    // arrange
    const { cwd, adapterPath } = await seedTagged(t);
    const user = locationsFor("user", cwd);
    const dataDir = await locationsFor("project", cwd).pluginDataDir("mp", "demo");

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] }, { env: {} });

    // assert
    const command = secretFieldCommand({
      plugin: savedKey("demo@mp", path.join(cwd, "mp")),
      secretsFile: user.secretsJsonPath,
      configFile: user.baseConfigJsonPath,
      fieldClass: "plain",
      parts: [
        { kind: "text", text: `${path.join(cwd, "mp", "demo")} ${dataDir} ` },
        { kind: "secret", key: "token" },
      ],
    });
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_tagged_: taggedEntry(command) }),
    );
  });

  test("NFR-10 / D-PO5-02: changes no text of a plugin whose data folder leads out of the scope", async (t) => {
    // arrange
    const { cwd, adapterPath, heldBack } = await seedTagged(t);
    const dataDir = await locationsFor("project", cwd).pluginDataDir("mp", "demo");
    const outside = path.join(cwd, "outside");
    await mkdir(outside);
    await mkdir(path.dirname(path.dirname(dataDir)), { recursive: true });
    await symlink(outside, path.dirname(dataDir));
    const debugLines = captureDebugLog(t);

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] }, { env: {} });

    // assert
    assert.strictEqual(await readFile(adapterPath, "utf8"), heldBack);
    assert.strictEqual(debugLines.length, 1);
    assert.match(debugLines[0] ?? "", /^\[mcp\] MCP secret commands of demo@mp not synced: /);
  });
});

describe("syncPluginOptionServers", () => {
  const TARGET = { scope: "project", plugin: "demo", marketplace: "mp" } as const;

  test("D-PO1-06: releases the server that has its value now and gives no notice", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot, userConfigPath } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    await writeFile(userConfigPath, savedOptions({ token: "abc" })(cwd));
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry({ held: true }) }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_keyed_: entry() }),
    );
  });

  test("D-PO1-07: names each server of the plugin that still waits, with the file that has its entry, after the notice of the sync, and no other plugin's", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot, userConfigPath } = await projectScope(t);
    await mkdir(path.join(cwd, "mp", "other"), { recursive: true });
    await saveState(
      extensionRoot,
      stateWith(cwd, {
        demo: {
          ...pluginRecord(cwd, {
            ...TOKEN,
            tool: { type: "string", title: "Tool", description: "The tool." },
          }),
          mcpServerConfigs: [
            { name: "keyed", config: { command: "srv", args: ["${user_config.token}"] } },
            { name: "plain", config: { command: "srv" } },
            { name: "homed", config: { command: "${user_config.tool}" } },
          ],
        },
        other: pluginRecord(cwd, TOKEN, path.join(cwd, "mp", "other")),
      }),
    );
    await writeFile(userConfigPath, savedOptions({ tool: "${PI_CM_TOOLS}/tool" })(cwd));
    await writeFile(adapterPath, `// mine\n${configText({ plugin_demo_keyed_: entry() })}`);

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd }, { PI_CM_TOOLS: "~" });

    // assert
    const blocked = {
      kind: "option-blocked",
      scope: "project",
      plugin: "demo",
      marketplace: "mp",
    } as const;
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      {
        ...blocked,
        file: "mcp-adapter.json",
        server: "keyed",
        names: ["token"],
        reason: "unset",
      },
      { ...blocked, server: "homed", names: ["tool"], reason: "home-path" },
    ]);
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_keyed_: entry({ held: true }) }),
    );
  });

  test("D-PO4-02 / D-PO5-03: takes out the entry of a server whose option is a secret only through the secrets file", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    await writeFile(
      locationsFor("user", cwd).secretsJsonPath,
      JSON.stringify({
        pluginSecrets: {
          [savedKey("demo@mp", path.join(cwd, "mp"))]: { options: { token: "dummy-value-7" } },
        },
      }),
      { mode: 0o600 },
    );
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry() }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, []);
    assert.strictEqual(await readFile(adapterPath, "utf8"), configText({}));
  });

  test("AFILE-02: gives the left-unchanged notice alone for a file that pi-mcp-adapter cannot read", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    await writeFile(adapterPath, "{ not json");

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" },
    ]);
    assert.strictEqual(await readFile(adapterPath, "utf8"), "{ not json");
  });

  test("D-PO1-07: throws for a path that cannot be opened as a file", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));
    await mkdir(adapterPath);

    // act & assert
    await assert.rejects(syncPluginOptionServers({ ...TARGET, cwd }), { code: "EISDIR" });
  });

  test("UF-1: names no server of a record whose plugin root is outside its marketplace", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(
      extensionRoot,
      stateWith(cwd, { demo: pluginRecord(cwd, TOKEN, path.join(cwd, "elsewhere")) }),
    );
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry() }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, []);
  });

  test("D-PG10-21: names no server of a plugin that declares no userConfig", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, null) }));
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry() }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, []);
  });

  test("D-PO5-03: names the fields that a server loses before each server that waits", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    const record = pluginRecord(cwd, {
      token: { type: "string", title: "Token", description: "The token.", sensitive: true },
    });
    await saveState(
      extensionRoot,
      stateWith(cwd, {
        demo: {
          ...record,
          mcpServerConfigs: [
            ...(record.mcpServerConfigs ?? []),
            { name: "homed", config: { command: "srv", args: ["${user_config.missing}"] } },
          ],
        },
      }),
    );
    await writeFile(
      locationsFor("user", cwd).secretsJsonPath,
      JSON.stringify({
        pluginSecrets: {
          [savedKey("demo@mp", path.join(cwd, "mp"))]: { options: { token: "dummy-value-7" } },
        },
      }),
      { mode: 0o600 },
    );
    const keyed = {
      ...entry(),
      _piClaudeMarketplace: {
        plugin: "demo",
        marketplace: "mp",
        keptOverride: { directTools: true },
      },
    };
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: keyed }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [
      {
        kind: "entry-fields-dropped",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "demo",
        server: "plugin_demo_keyed_",
        fields: ["directTools"],
      },
      {
        kind: "option-blocked",
        ...TARGET,
        server: "homed",
        names: ["missing"],
        undeclared: ["missing"],
        reason: "unset",
      },
    ]);
    assert.strictEqual(await readFile(adapterPath, "utf8"), configText({}));
  });

  test("D-PO5-03: names a server that waits in a scope with no mcp-adapter.json, and no file", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, { demo: pluginRecord(cwd, TOKEN) }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "option-blocked", ...TARGET, server: "keyed", names: ["token"], reason: "unset" },
    ]);
    await assert.rejects(readFile(adapterPath, "utf8"), { code: "ENOENT" });
  });

  test("D-PO1-07: gives no notice in a scope with no state.json", async (t) => {
    // arrange
    const { cwd, adapterPath } = await projectScope(t);
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry() }));

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, []);
  });

  /** The project scope with a server in memory, one that waits, and the agent `helper` of `demo`. */
  async function scopeWithAgent(t: TestContext): Promise<{
    readonly cwd: string;
    readonly adapterPath: string;
    readonly locations: ScopedLocations;
  }> {
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    const locations = locationsFor("project", cwd);
    const record = pluginRecord(cwd, TOKEN);
    await saveState(
      extensionRoot,
      stateWith(cwd, {
        demo: {
          ...record,
          mcpServerConfigs: [
            { name: "stub", config: { command: "srv", args: ["${user_config.token}"] } },
            { name: "homed", config: { command: "srv", args: ["${user_config.missing}"] } },
          ],
        },
      }),
    );
    await writeFile(
      locationsFor("user", cwd).secretsJsonPath,
      JSON.stringify({
        pluginSecrets: {
          [savedKey("demo@mp", path.join(cwd, "mp"))]: { options: { token: "dummy-value-7" } },
        },
      }),
      { mode: 0o600 },
    );
    const target = agentPath(locations);
    await writeAgent(target, adapterBlock() + BODY);
    await writeIndex(locations, [storedRow(target, "adapter")]);
    return { cwd, adapterPath, locations };
  }

  const WAITS = {
    kind: "option-blocked",
    ...TARGET,
    server: "homed",
    names: ["missing"],
    undeclared: ["missing"],
    reason: "unset",
  } as const;
  const LOSES_ECHO = {
    kind: "agent-grant-left-out",
    scope: "project",
    plugin: "demo",
    agent: NAME,
    server: "plugin_demo_stub_",
    serverTool: "mcp__plugin_demo_stub_",
    tools: ["echo"],
    starts: true,
  } as const;

  test("D-PO5-04: names an agent of the scope that loses a tool, after the servers, keeps its file, and stores the notice in its row once", async (t) => {
    // arrange
    const { cwd, adapterPath, locations } = await scopeWithAgent(t);
    const keyed = entry();
    await writeFile(
      adapterPath,
      configText({
        plugin_demo_stub_: {
          ...keyed,
          _piClaudeMarketplace: {
            plugin: "demo",
            marketplace: "mp",
            keptOverride: { directTools: true },
          },
        },
      }),
    );
    const target = agentPath(locations);

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });
    const rows = await readIndexRows(locations);
    const { mtimeMs } = await stat(locations.agentsIndexPath);
    const again = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    const dropped = {
      kind: "entry-fields-dropped",
      scope: "project",
      file: "mcp-adapter.json",
      plugin: "demo",
      server: "plugin_demo_stub_",
      fields: ["directTools"],
    };
    assert.deepStrictEqual(notices, [dropped, WAITS, LOSES_ECHO]);
    assert.deepStrictEqual(again, [WAITS, LOSES_ECHO]);
    assert.strictEqual(await readFile(target, "utf8"), adapterBlock() + BODY);
    assert.deepStrictEqual(rows, [
      {
        ...storedRow(target, "adapter"),
        toldLeftOut: [{ server: "plugin_demo_stub_", tools: ["echo"] }],
      },
    ]);
    assert.strictEqual((await stat(locations.agentsIndexPath)).mtimeMs, mtimeMs);
  });

  test("T-04-13 / D-PO5-04: an agents index with a corrupt row stays as it is, and the notices stay", async (t) => {
    // arrange
    const { cwd, locations } = await scopeWithAgent(t);
    const rows = [storedRow(agentPath(locations), "adapter"), { plugin: "demo" }];
    await writeIndex(locations, rows);

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [WAITS, LOSES_ECHO]);
    assert.deepStrictEqual(await readIndexRows(locations), rows);
  });

  test("NFR-2 / D-PO5-04: an agents index that cannot be written gives one debug line, and the notices stay", async (t) => {
    // arrange: the temporary file beside a file with the longest name has a name that is too long
    const { cwd, locations } = await scopeWithAgent(t);
    const longest = path.join(locations.extensionRoot, "i".repeat(255));
    await rename(locations.agentsIndexPath, longest);
    await symlink(longest, locations.agentsIndexPath);
    const before = await readFile(longest, "utf8");
    const debugLines = captureDebugLog(t);

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [WAITS, LOSES_ECHO]);
    assert.strictEqual(await readFile(longest, "utf8"), before);
    assert.strictEqual(debugLines.length, 1);
    assert.match(
      debugLines[0] ?? "",
      /^\[mcp\] agents of demo@mp that lose MCP tools can be named again: ENAMETOOLONG/u,
    );
  });

  test("AFILE-02 / D-PO5-04: names no agent while pi-mcp-adapter cannot read its file", async (t) => {
    // arrange
    const { cwd, adapterPath } = await scopeWithAgent(t);
    await writeFile(adapterPath, "{ not json");

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" },
    ]);
  });

  test("D-PO5-04: an agents index that cannot be read gives one debug line, and the other notices stay", async (t) => {
    // arrange
    const { cwd, locations } = await scopeWithAgent(t);
    await rm(locations.agentsIndexPath);
    await mkdir(locations.agentsIndexPath);
    const debugLines = captureDebugLog(t);

    // act
    const notices = await syncPluginOptionServers({ ...TARGET, cwd });

    // assert
    assert.deepStrictEqual(notices, [WAITS]);
    assert.deepStrictEqual(debugLines, [
      "[mcp] agents of demo@mp that lose MCP tools not named: EISDIR: illegal operation on a directory, read",
    ]);
  });
});
