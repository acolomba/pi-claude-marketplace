import assert from "node:assert/strict";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { describe, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  syncOptionServers,
  withholdUserOptionServersAtStartup,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ScopeRootsRelation } from "../../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

// The process variable of the option `token` of `demo@mp` in each scope.
const OPTION = {
  project: "${PI_CLAUDE_MARKETPLACE_OPTION_309f5b55ff443b98}",
  user: "${PI_CLAUDE_MARKETPLACE_OPTION_ba42b922c8bbcda5}",
} as const;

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

function stateWith(
  cwd: string,
  scope: Scope,
  plugins: Record<string, PluginInstallRecord>,
): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope,
        source: pathSource("./mp"),
        addedFromCwd: cwd,
        manifestPath: path.join(cwd, "mp", ".claude-plugin", "marketplace.json"),
        marketplaceRoot: path.join(cwd, "mp"),
        plugins,
        lastSuccessfulManifest: JSON.stringify({ name: "mp", plugins: [] }),
      },
    },
  };
}

function entry(
  scope: Scope,
  { plugin = "demo", held = false }: { readonly plugin?: string; readonly held?: boolean } = {},
): Record<string, unknown> {
  return {
    command: "srv",
    args: [OPTION[scope]],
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

function savedOptions(options: unknown): string {
  return JSON.stringify({ pluginConfigs: { "demo@mp": { options } } });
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
      title: "holds back a server whose required option has no value",
      userConfig: TOKEN,
      config: "{}",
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
      config: '{"pluginConfigs":[]}',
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
      config: "{}",
      env: {},
      held: true,
    },
  ] satisfies readonly {
    readonly title: string;
    readonly userConfig: PluginInstallRecord["userConfig"];
    readonly config: string;
    readonly env: Readonly<Record<string, string>>;
    readonly held: boolean;
  }[]) {
    test(`D-PO1-05: ${title}`, async (t) => {
      // arrange
      const { cwd, adapterPath, extensionRoot, userConfigPath } = await projectScope(t);
      await saveState(
        extensionRoot,
        stateWith(cwd, "project", { demo: pluginRecord(cwd, userConfig) }),
      );
      const stateBytes = await readFile(path.join(extensionRoot, "state.json"), "utf8");
      await writeFile(userConfigPath, config);
      await writeFile(
        adapterPath,
        configText({ plugin_demo_keyed_: entry("project", { held: !held }) }),
      );
      const notices: McpConfigNotice[] = [];

      // act
      await syncOptionServers({ scope: "project", cwd, notices }, { env });

      // assert
      assert.deepStrictEqual(notices, []);
      assert.strictEqual(
        await readFile(adapterPath, "utf8"),
        configText({ plugin_demo_keyed_: entry("project", { held }) }),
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
      stateWith(cwd, "project", {
        demo: pluginRecord(cwd, TOKEN, path.join(cwd, "elsewhere")),
      }),
    );
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry("project") }));

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] }, { env: {} });

    // assert
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_keyed_: entry("project", { held: true }) }),
    );
  });

  test("D-PO1-05: keeps the held-back entry of a plugin with no record", async (t) => {
    // arrange
    const { cwd, adapterPath, extensionRoot } = await projectScope(t);
    await saveState(extensionRoot, stateWith(cwd, "project", {}));
    const text = configText({ gone: entry("project", { plugin: "gone", held: true }) });
    await writeFile(adapterPath, text);

    // act
    await syncOptionServers({ scope: "project", cwd, notices: [] });

    // assert
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });

  test("D-PG10-25: takes no lock and writes nothing in a scope with no state", async (t) => {
    // arrange
    const { cwd, adapterPath } = await projectScope(t);
    const text = configText({ plugin_demo_keyed_: entry("project") });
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
    await saveState(extensionRoot, stateWith(cwd, "project", { demo: pluginRecord(cwd, TOKEN) }));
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
    await saveState(extensionRoot, stateWith(cwd, "project", { demo: pluginRecord(cwd, TOKEN) }));
    await writeFile(
      adapterPath,
      `// mine\n${configText({ plugin_demo_keyed_: entry("project") })}`,
    );
    const notices: McpConfigNotice[] = [];

    // act
    await syncOptionServers({ scope: "project", cwd, notices });

    // assert
    assert.deepStrictEqual(notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
    ]);
  });
});

async function userScope(t: TestContext): Promise<{
  readonly cwd: string;
  readonly adapterPath: string;
}> {
  const { cwd } = await createHermeticEnvironment(t, "option-withhold-startup-");
  const locations = locationsFor("user", cwd);
  await mkdir(path.join(cwd, "mp", "demo"), { recursive: true });
  await saveState(
    locations.extensionRoot,
    stateWith(cwd, "user", { demo: pluginRecord(cwd, "token=secret") }),
  );
  return { cwd, adapterPath: locations.mcpAdapterJsonPath };
}

describe("withholdUserOptionServersAtStartup", () => {
  test("D-PG10-25: withholds the user scope's entry before any session event", async (t) => {
    // arrange
    const { cwd, adapterPath } = await userScope(t);
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry("user") }));

    // act
    await withholdUserOptionServersAtStartup(cwd, {});

    // assert
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_keyed_: entry("user", { held: true }) }),
    );
  });

  test("D-PG10-25: leaves a commented user file to the load", async (t) => {
    // arrange
    const { cwd, adapterPath } = await userScope(t);
    const text = `// mine\n${configText({ plugin_demo_keyed_: entry("user") })}`;
    await writeFile(adapterPath, text);

    // act
    await withholdUserOptionServersAtStartup(cwd, {});

    // assert
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });

  test("GEN-02: skips a user scope of another generation before taking its lock", async (t) => {
    // arrange
    const { cwd, adapterPath } = await userScope(t);
    const text = configText({ plugin_demo_keyed_: entry("user") });
    await writeFile(adapterPath, text);
    const { extensionRoot } = locationsFor("user", cwd);
    await writeFile(
      path.join(extensionRoot, "state.json"),
      JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION + 1, marketplaces: {} }),
    );
    const debugLines = captureDebugLog(t);

    // act
    await withholdUserOptionServersAtStartup(cwd, {});

    // assert
    assert.deepStrictEqual(debugLines, [
      "[mcp] plugin options of the user scope skipped: its state.json is of another generation",
    ]);
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });

  for (const relation of [
    { kind: "shared" },
    { kind: "uncertain", reason: "project scope root: ELOOP" },
  ] satisfies ScopeRootsRelation[]) {
    test(`ISO-04: writes nothing while the scope roots are ${relation.kind}`, async (t) => {
      // arrange
      const { cwd, adapterPath } = await userScope(t);
      const text = configText({ plugin_demo_keyed_: entry("user") });
      await writeFile(adapterPath, text);
      const debugLines = captureDebugLog(t);
      const relate = mock<(cwd: string) => Promise<ScopeRootsRelation>>({
        exactParams: true,
        name: "relate",
      });
      when(() => relate(cwd)).thenResolve(relation);

      // act
      await withholdUserOptionServersAtStartup(cwd, {}, relate);

      // assert
      assert.strictEqual(await readFile(adapterPath, "utf8"), text);
      assert.deepStrictEqual(
        debugLines.filter((line) => line.startsWith("[mcp]")),
        [
          "[mcp] plugin options: held-back servers not synced at load: this project's .pi folder is, or may be, the Pi agent folder",
        ],
      );
      verify(relate);
    });
  }

  test("ISO-04: holds back as before while the scope roots are distinct", async (t) => {
    // arrange
    const { cwd, adapterPath } = await userScope(t);
    await writeFile(adapterPath, configText({ plugin_demo_keyed_: entry("user") }));
    const relate = mock<(cwd: string) => Promise<ScopeRootsRelation>>({
      exactParams: true,
      name: "relate",
    });
    when(() => relate(cwd)).thenResolve({ kind: "distinct" });

    // act
    await withholdUserOptionServersAtStartup(cwd, {}, relate);

    // assert
    assert.strictEqual(
      await readFile(adapterPath, "utf8"),
      configText({ plugin_demo_keyed_: entry("user", { held: true }) }),
    );
    verify(relate);
  });

  test("D-MB-12: writes nothing in a pi-subagents child", async (t) => {
    // arrange
    const { cwd, adapterPath } = await userScope(t);
    const text = configText({ plugin_demo_keyed_: entry("user") });
    await writeFile(adapterPath, text);

    // act
    await withholdUserOptionServersAtStartup(cwd, { PI_SUBAGENT_CHILD: "1" });

    // assert
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });

  test("NFR-2: logs a failure and resolves", async (t) => {
    // arrange
    const { cwd, adapterPath } = await userScope(t);
    const text = configText({ plugin_demo_keyed_: entry("user") });
    await writeFile(adapterPath, text);
    await writeFile(path.join(locationsFor("user", cwd).extensionRoot, "state.json"), "{ not json");
    const debugLines = captureDebugLog(t);

    // act
    await withholdUserOptionServersAtStartup(cwd, {});

    // assert
    assert.strictEqual(debugLines.length, 1);
    assert.match(
      debugLines[0] ?? "",
      /^\[mcp\] plugin options: held-back servers not synced at load: /,
    );
    assert.strictEqual(await readFile(adapterPath, "utf8"), text);
  });
});
