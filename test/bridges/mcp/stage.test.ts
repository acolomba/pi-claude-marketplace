import assert from "node:assert/strict";
import { chmod, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { secretFieldCommand } from "../../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import {
  abortPreparedMcp,
  commitPreparedMcp,
  prepareStageMcpServers,
  replacePreparedMcp,
  rollbackMcpReplacement,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/stage.ts";
import {
  ownedOptions,
  ownedOptionVariableName,
  resolveOptions,
  type OwnedOptions,
} from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  McpConfigFileError,
  McpServerCollisionError,
  McpServerKeyCollisionError,
} from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import { ManualRecoveryError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { CHMOD_DENIAL_HINT, chmodDeniesThisProcess } from "../../chmod-denial.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { PreparedMcpStaging } from "../../../extensions/pi-claude-marketplace/bridges/mcp/types.ts";

/** The process variable of an option of `acme` in the project scope. */
function ownedAcmeVariable(key: string): string {
  return ownedOptionVariableName({
    scope: "project",
    marketplace: "catalog",
    plugin: "acme",
    key,
  });
}

/** What `resolveOptions` gives for `acme`, with the key of its saved entry. */
function acmeOptions(...saved: Parameters<typeof resolveOptions>): OwnedOptions {
  return ownedOptions(resolveOptions(...saved), {
    id: "acme@catalog",
    key: "acme@/marketplaces/catalog",
    marketplace: "catalog",
  });
}

// D-PG10-20: the full option shape; `token` is required and has no default.
const TOKEN_REQUIRED_OPTIONS = acmeOptions({
  token: { type: "string", title: "Token", description: "The token.", required: true },
});

// D-PG10-20: the full option shape; `mode` has a default that no entry may hold.
const MODE_OPTIONS = acmeOptions({
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast-default" },
});

// D-PG10-20: the full option shape; the options a remote server names.
const REMOTE_OPTIONS = acmeOptions({
  host: { type: "string", title: "Host", description: "The host.", default: "acme.example" },
  team: { type: "string", title: "Team", description: "The team.", default: "core" },
});

// The owned process variable of `mode` for the project-scope `acme@catalog`.
const OWNED_MODE = "PI_CLAUDE_MARKETPLACE_OPTION_a0ba2c2ce4d56fd8";
const OWNED_TOKEN = "PI_CLAUDE_MARKETPLACE_OPTION_400fb519bff3c38a";
const OWNED_TOOL = "PI_CLAUDE_MARKETPLACE_OPTION_ebcf683594ec5dcd";

/** The entry that a project-scope stage of `acme` writes for a stdio server that it holds back. */
function heldBackEntry(cwd: string, fields: Record<string, unknown>): Record<string, unknown> {
  return {
    ...fields,
    env: {
      CLAUDE_PLUGIN_ROOT: path.join(cwd, "plugins", "acme"),
      CLAUDE_PLUGIN_DATA: path.join(cwd, "data", "acme"),
    },
    directTools: "search",
    toolPrefix: "mcp",
    requestTimeoutMs: 1_800_000,
    lifecycle: "lazy-keep-alive",
    openUi: false,
    disabled: true,
    _piClaudeMarketplace: {
      plugin: "acme",
      marketplace: "catalog",
      defaultFields: { requestTimeoutMs: 1_800_000, lifecycle: "lazy-keep-alive", openUi: false },
      withheld: {},
    },
  };
}

/** An entry that a stage of `acme` held back, whose marker keeps `withheld`. */
function heldBackEntryWith(withheld: Record<string, unknown>): Record<string, unknown> {
  const { _piClaudeMarketplace: marker, ...entry } = heldBackEntry("/project", { command: "node" });
  return { ...entry, _piClaudeMarketplace: { ...(marker as object), withheld } };
}

/** The options of `acme` with the secret `token` and the other required option `region`. */
function secretOptions(saved: Record<string, string>): OwnedOptions {
  const option = { type: "string", title: "Option", description: "An option.", required: true };
  return acmeOptions(
    {
      token: { ...option, type: "string", sensitive: true },
      region: { ...option, type: "string" },
    },
    { kind: "values", values: new Map(Object.entries(saved)) },
  );
}

/** A server that names the secret of `secretOptions` in an argument. */
const KEYED_SERVERS = {
  keyed: { command: "node", args: ["--token", "${user_config.token}"] },
};

/** Stages `servers` of `acme`, whose secret `token` is saved unless `options` says more. */
function prepareSecretAcme(
  {
    locations,
    cwd,
    env = {},
    options = secretOptions({ token: "dummy-value-7" }),
  }: {
    readonly locations: ReturnType<typeof locationsFor>;
    readonly cwd: string;
    readonly env?: Record<string, string>;
    readonly options?: OwnedOptions;
  },
  servers: Record<string, unknown>,
): Promise<PreparedMcpStaging> {
  return prepareStageMcpServers({
    locations,
    cwd,
    marketplaceName: "catalog",
    pluginName: "acme",
    prefix: "acme",
    pluginRoot: path.join(cwd, "plugins", "acme"),
    pluginData: path.join(cwd, "data", "acme"),
    env,
    options,
    servers,
  });
}

async function createProjectScope(
  t: TestContext,
  prefix: string,
): Promise<{ cwd: string; locations: ReturnType<typeof locationsFor> }> {
  const { cwd } = await createHermeticEnvironment(t, prefix);
  return { cwd, locations: locationsFor("project", cwd) };
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

async function writeSource(filePath: string, text: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, text);
}

async function fileIdentity(filePath: string): Promise<readonly bigint[]> {
  const stats = await stat(filePath, { bigint: true });
  return [stats.ino, stats.mtimeNs];
}

/**
 * Sets or deletes `name` in Pi's process environment for one case and
 * restores its prior value afterwards.
 */
function setProcessVariable(t: TestContext, name: string, value: string | undefined): void {
  const previousValue = process.env[name];
  t.after(() => {
    if (previousValue === undefined) {
      Reflect.deleteProperty(process.env, name);
    } else {
      process.env[name] = previousValue;
    }
  });
  if (value === undefined) {
    Reflect.deleteProperty(process.env, name);
  } else {
    process.env[name] = value;
  }
}

/** Prepares the `acme` plugin's single `server` entry, a URL transport with no env injection. */
function prepareAcme(
  locations: ReturnType<typeof locationsFor>,
  cwd: string,
  outgoingPlugin?: string,
): Promise<PreparedMcpStaging> {
  return prepareStageMcpServers(
    {
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://acme.example/mcp" } },
    },
    outgoingPlugin,
  );
}

/** Prepares `pluginName`'s declared servers, each a URL transport with no env injection. */
function preparePlugin(
  locations: ReturnType<typeof locationsFor>,
  cwd: string,
  pluginName: string,
  serverNames: readonly string[],
  prefix = pluginName,
): Promise<PreparedMcpStaging> {
  return prepareStageMcpServers({
    locations,
    cwd,
    marketplaceName: "catalog",
    pluginName,
    prefix,
    pluginRoot: path.join(cwd, "plugins", pluginName),
    pluginData: path.join(cwd, "data", pluginName),
    env: {},
    options: undefined,
    servers: Object.fromEntries(
      serverNames.map((serverName) => [serverName, { type: "http", url: "https://x.example/mcp" }]),
    ),
  });
}

function foldedCollisionFields(collision: McpServerCollisionError): Record<string, unknown> {
  return { ...collisionFields(collision), definedAs: collision.definedAs };
}

function keyCollisionFields(collision: McpServerKeyCollisionError): Record<string, unknown> {
  return {
    name: collision.name,
    message: collision.message,
    pluginName: collision.pluginName,
    servers: collision.servers,
    keys: collision.keys,
  };
}

async function rejectionOf(pending: Promise<unknown>): Promise<unknown> {
  return pending.then(
    () => undefined,
    (error: unknown) => error,
  );
}

function collisionFields(collision: McpServerCollisionError): Record<string, string> {
  return {
    name: collision.name,
    message: collision.message,
    serverName: collision.serverName,
    owningPath: collision.owningPath,
    winningPath: collision.winningPath,
  };
}

const ACME_ONLY_BYTES = `{
  "mcpServers": {
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

/** A commented release 0.19.2 mcp.json holding acme's marked `srv` and `tool` and a foreign entry. */
const LEGACY_ACME_TEXT = `{
  // released build
  "mcpServers": {
    "srv": { "url": "https://old.example/mcp", "_piClaudeMarketplace": { "plugin": "acme", "marketplace": "catalog" } },
    "mine": { "command": "my-server" },
    "tool": { "command": "t", "_piClaudeMarketplace": { "plugin": "acme", "marketplace": "catalog" } }
  }
}
`;

/** A commented project mcp-adapter.json with a stub and a direct-tools copy under acme's old names. */
const PROJECT_LEFTOVERS_TEXT = `{
  // project
  "mcpServers": {
    "srv": { "disabled": true },
    "tool": { "command": "t", "directTools": true },
    "x": { "disabled": true }
  }
}
`;

/** Seeds a user-scope mcp.json holding acme's marked entries and a commented project file. */
async function seedUserLegacy(
  cwd: string,
): Promise<{ user: ReturnType<typeof locationsFor>; project: ReturnType<typeof locationsFor> }> {
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  await writeSource(user.mcpJsonPath, LEGACY_ACME_TEXT);
  await writeSource(project.mcpAdapterJsonPath, PROJECT_LEFTOVERS_TEXT);
  return { user, project };
}

describe("prepareStageMcpServers", () => {
  test("returns a complete frozen no-op for an empty resolved server set", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-empty-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "empty-plugin",
      prefix: "empty-plugin",
      pluginRoot: path.join(cwd, "plugins", "empty-plugin"),
      pluginData: path.join(cwd, "data", "empty-plugin"),
      env: {},
      options: undefined,
      servers: {},
    });

    // assert
    assert.deepStrictEqual(prepared, {
      kind: "noop",
      result: { stagedNames: [], recorded: [], warnings: [], notices: [] },
    });
    assert.strictEqual(Object.isFrozen(prepared.result.stagedNames), true);
    assert.strictEqual(Object.isFrozen(prepared.result.recorded), true);
    assert.strictEqual(Object.isFrozen(prepared.result.warnings), true);
    assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
  });

  test("replaces owned servers and preserves complete foreign content", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-merge-");
    const pluginRoot = path.join(cwd, "plugins", "acme");
    const pluginData = path.join(cwd, "data", "acme");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      '{"foreignTopLevel":{"enabled":true},"mcpServers":{"foreign":{"command":"foreign-command","env":{"TOKEN":"foreign-token"},"_piClaudeMarketplace":{"plugin":"other","marketplace":"catalog"}},"plugin_acme_current_":{"command":"old-command","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );
    const expectedDoc = {
      foreignTopLevel: { enabled: true },
      mcpServers: {
        foreign: {
          command: "foreign-command",
          env: { TOKEN: "foreign-token" },
          _piClaudeMarketplace: { plugin: "other", marketplace: "catalog" },
        },
        plugin_acme_current_: {
          command: path.join(pluginRoot, "bin", "server"),
          args: ["--data", pluginData],
          env: {
            CLAUDE_PLUGIN_ROOT: pluginRoot,
            CLAUDE_PLUGIN_DATA: pluginData,
            CUSTOM: path.join(pluginData, "custom"),
          },
          directTools: "search",
          toolPrefix: "mcp",
          requestTimeoutMs: 1800000,
          lifecycle: "lazy-keep-alive",
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: {
              requestTimeoutMs: 1800000,
              lifecycle: "lazy-keep-alive",
              openUi: false,
            },
          },
        },
      },
    };

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot,
      pluginData,
      sourcePath: path.join(pluginRoot, ".mcp.json"),
      env: {},
      options: undefined,
      servers: {
        current: {
          command: "${CLAUDE_PLUGIN_ROOT}/bin/server",
          args: ["--data", "${CLAUDE_PLUGIN_DATA}"],
          env: { CUSTOM: "${CLAUDE_PLUGIN_DATA}/custom" },
        },
      },
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    if (prepared.kind !== "staged") {
      return;
    }

    assert.deepStrictEqual(prepared._nextDoc, expectedDoc);
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["current"],
      recorded: [
        {
          generatedName: "current",
          sourcePath: path.join(pluginRoot, ".mcp.json"),
          targetPath: locations.mcpAdapterJsonPath,
        },
      ],
      warnings: [],
      notices: [],
    });
  });

  test("stages an empty set when previous owned servers must be removed", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-drop-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"owned":{"command":"old","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: {},
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    if (prepared.kind !== "staged") {
      return;
    }

    assert.deepStrictEqual(prepared._nextDoc, { mcpServers: {} });
    assert.deepStrictEqual(prepared.result, {
      stagedNames: [],
      recorded: [],
      warnings: [],
      notices: [],
    });
  });

  for (const { description, storedBytes, defect } of [
    {
      description: "an unterminated block comment",
      storedBytes: '{"mcpServers":{} /* open\n',
      defect: "invalid-jsonc",
    },
    {
      description: "an unquoted token value",
      storedBytes: '{"a": sk-secret-abc}\n',
      defect: "invalid-jsonc",
    },
    { description: "a top-level array", storedBytes: "[]\n", defect: "top-level-not-object" },
    {
      description: "a null mcpServers field",
      storedBytes: '{"foreignTopLevel":"keep","mcpServers":null}\n',
      defect: "mcpServers-not-object",
    },
    {
      description: "a string mcpServers field",
      storedBytes: '{"foreignTopLevel":"keep","mcpServers":"foreign"}\n',
      defect: "mcpServers-not-object",
    },
    {
      description: "an array mcpServers field",
      storedBytes: '{"foreignTopLevel":"keep","mcpServers":[{"command":"foreign"}]}\n',
      defect: "mcpServers-not-object",
    },
    {
      description: "a boolean mcpServers field",
      storedBytes: '{"foreignTopLevel":"keep","mcpServers":true}\n',
      defect: "mcpServers-not-object",
    },
    {
      description: "a number mcpServers field",
      storedBytes: '{"foreignTopLevel":"keep","mcpServers":17}\n',
      defect: "mcpServers-not-object",
    },
    {
      description: "a string mcp-servers field",
      storedBytes: '{"mcp-servers":"x"}\n',
      defect: "mcp-servers-not-object",
    },
  ] as const) {
    test(`AFILE-02: an MCP install over ${description} rejects and keeps the bytes`, async (t) => {
      // arrange
      const { cwd, locations } = await createProjectScope(t, "mcp-stage-refusal-");
      await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
      await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");
      const storedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });

      // act & assert
      await assert.rejects(
        () =>
          prepareStageMcpServers({
            locations,
            cwd,
            marketplaceName: "catalog",
            pluginName: "acme",
            prefix: "acme",
            pluginRoot: path.join(cwd, "plugins", "acme"),
            pluginData: path.join(cwd, "data", "acme"),
            env: {},
            options: undefined,
            servers: { server: { type: "http", url: "https://mcp.example.test" } },
          }),
        (error: unknown) => {
          assert.ok(error instanceof McpConfigFileError);
          assert.deepStrictEqual(
            { filePath: error.filePath, defect: error.defect, cause: error.cause },
            { filePath: locations.mcpAdapterJsonPath, defect, cause: undefined },
          );
          return true;
        },
      );
      const retainedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
      const retainedMetadata = await stat(locations.mcpAdapterJsonPath, { bigint: true });
      assert.strictEqual(retainedBytes, storedBytes);
      assert.deepStrictEqual(
        {
          ino: retainedMetadata.ino,
          size: retainedMetadata.size,
          mtimeNs: retainedMetadata.mtimeNs,
          ctimeNs: retainedMetadata.ctimeNs,
        },
        {
          ino: storedMetadata.ino,
          size: storedMetadata.size,
          mtimeNs: storedMetadata.mtimeNs,
          ctimeNs: storedMetadata.ctimeNs,
        },
      );
    });
  }

  test("D-PG9-03: an MCP install over the plugin's entry with a malformed marker member rejects and keeps the bytes", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-marker-refusal-");
    const storedBytes = `${JSON.stringify({
      mcpServers: {
        plugin_acme_server_: {
          command: "plugin-command",
          lifecycle: "lazy-keep-alive",
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: { lifecycle: ["lazy-keep-alive"] },
          },
        },
      },
    })}\n`;
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

    // act & assert
    await assert.rejects(
      () =>
        prepareStageMcpServers({
          locations,
          cwd,
          marketplaceName: "catalog",
          pluginName: "acme",
          prefix: "acme",
          pluginRoot: path.join(cwd, "plugins", "acme"),
          pluginData: path.join(cwd, "data", "acme"),
          env: {},
          options: undefined,
          servers: { server: { type: "http", url: "https://mcp.example.test" } },
        }),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.deepStrictEqual(
          { filePath: error.filePath, defect: error.defect, cause: error.cause },
          { filePath: locations.mcpAdapterJsonPath, defect: "marker-not-valid", cause: undefined },
        );
        return true;
      },
    );
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
  });

  test("D-PG9-03: an empty staged set over the plugin's entry with a malformed marker member reports the file left unchanged", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-marker-noop-");
    const storedBytes = `${JSON.stringify({
      mcpServers: {
        plugin_acme_server_: {
          command: "plugin-command",
          _piClaudeMarketplace: { plugin: "acme", marketplace: "catalog", keptOverride: [] },
        },
      },
    })}\n`;
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes, "utf8");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: {},
    });
    await commitPreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(prepared, {
      kind: "noop",
      result: {
        stagedNames: [],
        recorded: [],
        warnings: [],
        notices: [{ kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" }],
      },
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
  });

  test("AFILE-02: an empty staged set over an unparseable file is a noop that reports it left unchanged", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-unparseable-noop-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, "{");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: {},
    });
    await commitPreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(prepared, {
      kind: "noop",
      result: {
        stagedNames: [],
        recorded: [],
        warnings: [],
        notices: [{ kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" }],
      },
    });
    assert.strictEqual(Object.isFrozen(prepared.result.notices), true);
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), "{");
  });

  test("AFILE-02: staging over a commented file keeps every foreign key in place", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-jsonc-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      [
        // A leading byte order mark, an invisible character, so it is escaped.
        "\uFEFF// user config",
        "{",
        '  "settings": { "toolPrefix": "short" },',
        '  "mcpServers": {',
        '    "mine": { "command": "my-server" }, // user server',
        "  },",
        '  "imports": ["claude-code"],',
        '  "claudePlugins": { "enabled": true },',
        '  "custom": 1,',
        "}",
        "",
      ].join("\n"),
    );
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://mcp.example.test" } },
    });

    // act
    await commitPreparedMcp(prepared);

    // assert
    assert.strictEqual(
      await readFile(locations.mcpAdapterJsonPath, "utf8"),
      [
        "{",
        '  "settings": {',
        '    "toolPrefix": "short"',
        "  },",
        '  "mcpServers": {',
        '    "mine": {',
        '      "command": "my-server"',
        "    },",
        '    "plugin_acme_server_": {',
        '      "url": "https://mcp.example.test",',
        '      "directTools": "search",',
        '      "toolPrefix": "mcp",',
        '      "requestTimeoutMs": 300000,',
        '      "openUi": false,',
        '      "_piClaudeMarketplace": {',
        '        "plugin": "acme",',
        '        "marketplace": "catalog",',
        '        "defaultFields": {',
        '          "requestTimeoutMs": 300000,',
        '          "openUi": false',
        "        }",
        "      }",
        "    }",
        "  },",
        '  "imports": [',
        '    "claude-code"',
        "  ],",
        '  "claudePlugins": {',
        '    "enabled": true',
        "  },",
        '  "custom": 1',
        "}",
        "",
      ].join("\n"),
    );
  });

  test("AFILE-04: staging over a commented file reports that its comments are dropped", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-comments-notice-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      '{\n  // mine\n  "mcpServers": { "mine": { "command": "my-server" } }\n}\n',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://mcp.example.test" } },
    });

    // assert
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["server"],
      recorded: [
        {
          generatedName: "server",
          sourcePath: "acme#mcpServers",
          targetPath: locations.mcpAdapterJsonPath,
        },
      ],
      warnings: [],
      notices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
    });
    assert.strictEqual(Object.isFrozen(prepared.result.notices), true);
  });

  test("AFILE-04: a trailing comma alone is not a comment and reports no notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-trailing-comma-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"mine":{"command":"my-server"},},}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://mcp.example.test" } },
    });

    // assert
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["server"],
      recorded: [
        {
          generatedName: "server",
          sourcePath: "acme#mcpServers",
          targetPath: locations.mcpAdapterJsonPath,
        },
      ],
      warnings: [],
      notices: [],
    });
  });

  test("AFILE-04: a noop over a commented file keeps its bytes and reports no notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-comments-noop-");
    const storedBytes = '{\n  // mine\n  "mcpServers": { "mine": { "command": "my-server" } }\n}\n';
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, storedBytes);

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: {},
    });
    await commitPreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(prepared, {
      kind: "noop",
      result: { stagedNames: [], recorded: [], warnings: [], notices: [] },
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), storedBytes);
  });

  test("AFILE-03: an mcp-servers-only file gets the entry under mcp-servers", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-legacy-key-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      '{"mcp-servers":{"mine":{"command":"my-server"}}}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://mcp.example.test" } },
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    if (prepared.kind !== "staged") {
      return;
    }

    assert.deepStrictEqual(prepared._nextDoc, {
      "mcp-servers": {
        mine: { command: "my-server" },
        plugin_acme_server_: {
          url: "https://mcp.example.test",
          directTools: "search",
          toolPrefix: "mcp",
          requestTimeoutMs: 300000,
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: { requestTimeoutMs: 300000, openUi: false },
          },
        },
      },
    });
  });

  test("AFILE-03: a both-keys file gets the entry under mcpServers and drops the stale copy", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-both-keys-");
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        "mcp-servers": {
          legacy: { command: "legacy-server" },
          plugin_acme_server_: {
            command: "stale",
            _piClaudeMarketplace: { plugin: "acme", marketplace: "catalog" },
          },
        },
        mcpServers: { mine: { command: "my-server" } },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://mcp.example.test" } },
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    if (prepared.kind !== "staged") {
      return;
    }

    assert.deepStrictEqual(prepared._nextDoc, {
      "mcp-servers": { legacy: { command: "legacy-server" } },
      mcpServers: {
        mine: { command: "my-server" },
        plugin_acme_server_: {
          url: "https://mcp.example.test",
          directTools: "search",
          toolPrefix: "mcp",
          requestTimeoutMs: 300000,
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: { requestTimeoutMs: 300000, openUi: false },
          },
        },
      },
    });
  });

  test("AFILE-01: staging into an absent target leaves no mcp.json behind", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-no-legacy-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://mcp.example.test" } },
    });

    // act
    await commitPreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(
      {
        adapter: await pathExists(locations.mcpAdapterJsonPath),
        legacy: await pathExists(locations.mcpJsonPath),
      },
      { adapter: true, legacy: false },
    );
  });

  test("returns the stamping warnings in the commit result", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-warnings-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { scalar: "invalid" },
    });

    // assert
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["scalar"],
      recorded: [
        {
          generatedName: "scalar",
          sourcePath: "acme#mcpServers",
          targetPath: locations.mcpAdapterJsonPath,
        },
      ],
      warnings: [
        {
          kind: "hygiene",
          message:
            'mcp server "plugin_acme_scalar_": entry is not an object; staged as an empty entry',
        },
      ],
      notices: [],
    });
  });

  test("treats a non-directory parent as an absent scoped document", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-not-directory-");
    await writeFile(path.dirname(locations.mcpAdapterJsonPath), "not-a-directory");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "empty-plugin",
      prefix: "empty-plugin",
      pluginRoot: path.join(cwd, "plugins", "empty-plugin"),
      pluginData: path.join(cwd, "data", "empty-plugin"),
      env: {},
      options: undefined,
      servers: {},
    });

    // assert
    assert.deepStrictEqual(prepared, {
      kind: "noop",
      result: { stagedNames: [], recorded: [], warnings: [], notices: [] },
    });
  });

  test("propagates a non-missing scoped document read failure", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-read-failure-");
    await mkdir(locations.mcpAdapterJsonPath, { recursive: true });

    // act & assert
    await assert.rejects(
      () =>
        prepareStageMcpServers({
          locations,
          cwd,
          marketplaceName: "catalog",
          pluginName: "acme",
          prefix: "acme",
          pluginRoot: path.join(cwd, "plugins", "acme"),
          pluginData: path.join(cwd, "data", "acme"),
          env: {},
          options: undefined,
          servers: { server: { command: "node" } },
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        const filesystemError = error as NodeJS.ErrnoException;
        assert.deepStrictEqual(
          {
            // The errno message is not projected: later runtime majors append the offending path
            // to it. The code and syscall it derives from are the contract.
            name: filesystemError.name,
            code: filesystemError.code,
            syscall: filesystemError.syscall,
          },
          {
            name: "Error",
            code: "EISDIR",
            syscall: "read",
          },
        );
        return true;
      },
    );
  });

  test("AFILE-05: a full definition in ~/.agents/mcp.json refuses a user-scope install", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-agents-collision-");
    const locations = locationsFor("user", cwd);
    const agentsPath = path.join(home, ".agents", "mcp.json");
    await writeSource(agentsPath, '{"mcpServers":{"plugin_acme_server_":{"command":"user"}}}');

    // act
    const collision = await rejectionOf(prepareAcme(locations, cwd));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_server_": ${agentsPath} already defines it, and pi-mcp-adapter would load the definition in ${locations.mcpAdapterJsonPath}.`,
      serverName: "plugin_acme_server_",
      owningPath: agentsPath,
      winningPath: locations.mcpAdapterJsonPath,
    });
    assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
  });

  test("AFILE-05: a full definition in the project .mcp.json refuses a user-scope install", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-stage-project-collision-");
    const locations = locationsFor("user", cwd);
    const projectPath = path.join(cwd, ".mcp.json");
    await writeSource(
      projectPath,
      '{"mcpServers":{"plugin_acme_server_":{"url":"https://project.example"}}}',
    );

    // act
    const collision = await rejectionOf(prepareAcme(locations, cwd));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_server_": ${projectPath} already defines it, and pi-mcp-adapter would load the definition in ${projectPath}.`,
      serverName: "plugin_acme_server_",
      owningPath: projectPath,
      winningPath: projectPath,
    });
  });

  test("a preview releases only the outgoing plugin's server without writing the target", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rename-");
    const bytes =
      '{"mcpServers":{"plugin_acme_server_":{"command":"old","_piClaudeMarketplace":{"plugin":"old","marketplace":"catalog"}}}}';
    await writeSource(locations.mcpAdapterJsonPath, bytes);

    // act
    const preview = await prepareAcme(locations, cwd, "old");

    // assert
    assert.deepStrictEqual(preview.result.stagedNames, ["server"]);
    await assert.rejects(prepareAcme(locations, cwd, "different"), McpServerCollisionError);
    assert.equal(await readFile(locations.mcpAdapterJsonPath, "utf8"), bytes);
  });

  test("AFILE-05: a marker-less full definition in the target file refuses", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-target-collision-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"command":"user"}}}',
    );

    // act
    const collision = await rejectionOf(prepareAcme(locations, cwd));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_server_": ${locations.mcpAdapterJsonPath} already defines it, and pi-mcp-adapter would load the definition in ${locations.mcpAdapterJsonPath}.`,
      serverName: "plugin_acme_server_",
      owningPath: locations.mcpAdapterJsonPath,
      winningPath: locations.mcpAdapterJsonPath,
    });
  });

  test("AFILE-05: a foreign full definition under the loaded key refuses when the plugin's entry sits under the shadowed key", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-shadowed-self-");
    const previousBytes =
      '{"mcpServers":{"plugin_acme_server_":{"command":"user-own-server","env":{"TOKEN":"secret"}}},' +
      '"mcp-servers":{"plugin_acme_server_":{"command":"plugin-old","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}';
    await writeSource(locations.mcpAdapterJsonPath, previousBytes);

    // act
    const collision = await rejectionOf(prepareAcme(locations, cwd));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_server_": ${locations.mcpAdapterJsonPath} already defines it, and pi-mcp-adapter would load the definition in ${locations.mcpAdapterJsonPath}.`,
      serverName: "plugin_acme_server_",
      owningPath: locations.mcpAdapterJsonPath,
      winningPath: locations.mcpAdapterJsonPath,
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), previousBytes);
  });

  test("AFILE-05: another plugin's marked partial entry in the target file refuses", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-foreign-partial-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true,"_piClaudeMarketplace":{"plugin":"other","marketplace":"catalog"}}}}',
    );

    // act
    const collision = await rejectionOf(prepareAcme(locations, cwd));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_server_": ${locations.mcpAdapterJsonPath} already defines it, and pi-mcp-adapter would load the definition in ${locations.mcpAdapterJsonPath}.`,
      serverName: "plugin_acme_server_",
      owningPath: locations.mcpAdapterJsonPath,
      winningPath: locations.mcpAdapterJsonPath,
    });
  });

  test("AFILE-05: names the highest-precedence declarer when several sources define the name", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-many-collision-");
    const locations = locationsFor("user", cwd);
    const piProjectPath = path.join(cwd, ".pi", "mcp.json");
    await writeSource(
      path.join(home, ".config", "mcp", "mcp.json"),
      '{"mcpServers":{"plugin_acme_server_":{"command":"shared"}}}',
    );
    await writeSource(
      piProjectPath,
      '{"mcpServers":{"plugin_acme_server_":{"command":"pi-project"}}}',
    );
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"command":"user"}}}',
    );

    // act
    const collision = await rejectionOf(prepareAcme(locations, cwd));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_server_": ${piProjectPath} already defines it, and pi-mcp-adapter would load the definition in ${piProjectPath}.`,
      serverName: "plugin_acme_server_",
      owningPath: piProjectPath,
      winningPath: piProjectPath,
    });
  });

  test("AFILE-05: a disable stub in the project mcp-adapter.json does not block a user-scope install", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-stage-stub-");
    const locations = locationsFor("user", cwd);
    await writeSource(
      path.join(cwd, ".pi", "mcp-adapter.json"),
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true}}}',
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, ACME_ONLY_BYTES);
  });

  test("AFILE-05: the plugin's own entry in the same scope's legacy mcp.json does not block its update", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-own-legacy-");
    await writeSource(
      locations.mcpJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"command":"old","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, ACME_ONLY_BYTES);
  });

  test("AFILE-05: the plugin's own entry in the other scope's mcp-adapter.json does not block its install", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-own-other-adapter-");
    await writeSource(
      locationsFor("user", cwd).mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"command":"user-copy","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, ACME_ONLY_BYTES);
  });

  test("AFILE-05: the plugin's own entry in the other scope's legacy mcp.json does not block its install", async (t) => {
    // arrange
    const { agentDir, cwd } = await createHermeticEnvironment(t, "mcp-stage-own-other-legacy-");
    const locations = locationsFor("project", cwd);
    await writeSource(
      path.join(agentDir, "mcp.json"),
      '{"mcpServers":{"plugin_acme_server_":{"command":"user-copy","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, ACME_ONLY_BYTES);
  });

  test("AFILE-05: the plugin's own entry in an ancestor mcp-adapter.json does not block its install", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "mcp-stage-own-ancestor-");
    const cwd = path.join(home, "work", "repo");
    await mkdir(cwd, { recursive: true });
    const locations = locationsFor("project", cwd);
    await writeSource(
      path.join(home, ".agents", "mcp.json"),
      '{"settings":{"ancestorConfigRoots":["~/work"]}}',
    );
    await writeSource(
      path.join(home, "work", ".pi", "mcp-adapter.json"),
      '{"mcpServers":{"plugin_acme_server_":{"command":"ancestor-copy","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, ACME_ONLY_BYTES);
  });

  test("AFILE-05: the staged entry replaces a marker-less overlay under its name and keeps its disabled flag", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-overlay-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true},"mine":{"command":"mine"}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "mine": {
      "command": "mine"
    },
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        },
        "keptOverride": {
          "disabled": true
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("AFILE-06: absorbs a disable stub's carried fields, keeps the whole stub in the marker, and activates none of its credentials", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-absorb-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_acme_server_: {
            disabled: true,
            env: { STUB_TOKEN: "stub-env" },
            headers: { Authorization: "stub-header" },
            bearerToken: "t",
          },
        },
      }),
    );
    const pluginRoot = path.join(cwd, "plugins", "acme");
    const pluginData = path.join(cwd, "data", "acme");
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_server_": {
      "command": "acme",
      "env": {
        "CLAUDE_PLUGIN_ROOT": ${JSON.stringify(pluginRoot)},
        "CLAUDE_PLUGIN_DATA": ${JSON.stringify(pluginData)},
        "PLUGIN_TOKEN": "plugin-env"
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        },
        "keptOverride": {
          "disabled": true,
          "env": {
            "STUB_TOKEN": "stub-env"
          },
          "headers": {
            "Authorization": "stub-header"
          },
          "bearerToken": "t"
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(
      await prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot,
        pluginData,
        env: {},
        options: undefined,
        servers: { server: { command: "acme", env: { PLUGIN_TOKEN: "plugin-env" } } },
      }),
    );
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("AFILE-06: staging the same plugin version twice writes identical bytes", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-idempotent-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        },
        "keptOverride": {
          "disabled": true
        }
      }
    }
  }
}
`;
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const firstBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const secondBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(firstBytes, expectedBytes);
    assert.strictEqual(secondBytes, expectedBytes);
  });

  test("AFILE-06: restaging an entry that keeps an override carries the override forward unchanged", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-kept-restage-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"url":"https://old.example/mcp","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"disabled":true,"env":{"STUB_TOKEN":"stub-secret"}}}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        },
        "keptOverride": {
          "disabled": true,
          "env": {
            "STUB_TOKEN": "stub-secret"
          }
        }
      }
    }
  }
}
`;
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const firstBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const secondBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(firstBytes, expectedBytes);
    assert.strictEqual(secondBytes, expectedBytes);
  });

  test("D-08-02: a stored choice carries into the new entry, the stage consumes it, and a second stage writes the same bytes", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-stored-choice-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: { mine: { command: "mine" } },
        _piClaudeMarketplace: {
          serverChoices: {
            plugin_acme_server_: {
              plugin: "acme",
              marketplace: "catalog",
              fields: { disabled: true, openUi: true, env: { STUB_TOKEN: "stub-secret" } },
            },
          },
        },
      }),
    );
    const expectedDoc = {
      mcpServers: {
        mine: { command: "mine" },
        plugin_acme_server_: {
          url: "https://acme.example/mcp",
          directTools: "search",
          toolPrefix: "mcp",
          disabled: true,
          openUi: true,
          requestTimeoutMs: 300000,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: { requestTimeoutMs: 300000 },
          },
        },
      },
    };
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const firstBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const secondBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(JSON.parse(firstBytes), expectedDoc);
    assert.strictEqual(secondBytes, firstBytes);
  });

  test("D-08-02: an absorbed stub's fields win over the stored choice field by field", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-stored-under-stub-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: { plugin_acme_server_: { disabled: false } },
        _piClaudeMarketplace: {
          serverChoices: {
            plugin_acme_server_: {
              plugin: "acme",
              marketplace: "catalog",
              fields: { trace: true, disabled: true },
            },
          },
        },
      }),
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedDoc: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(storedDoc, {
      mcpServers: {
        plugin_acme_server_: {
          url: "https://acme.example/mcp",
          directTools: "search",
          toolPrefix: "mcp",
          disabled: false,
          trace: true,
          requestTimeoutMs: 300000,
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: { requestTimeoutMs: 300000, openUi: false },
            keptOverride: { disabled: false },
          },
        },
      },
    });
  });

  test("D-08-02: the plugin's previous entry wins over a stale stored choice, which the stage drops", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-stale-choice-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_acme_server_: {
            url: "https://old.example/mcp",
            approveTools: ["read"],
            _piClaudeMarketplace: { plugin: "acme", marketplace: "catalog" },
          },
        },
        _piClaudeMarketplace: {
          serverChoices: {
            plugin_acme_server_: {
              plugin: "acme",
              marketplace: "catalog",
              fields: { approveTools: true, debug: true },
            },
          },
        },
      }),
    );

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedDoc: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(storedDoc, {
      mcpServers: {
        plugin_acme_server_: {
          url: "https://acme.example/mcp",
          directTools: "search",
          toolPrefix: "mcp",
          approveTools: ["read"],
          requestTimeoutMs: 300000,
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: { requestTimeoutMs: 300000, openUi: false },
          },
        },
      },
    });
  });

  for (const { owner, choice } of [
    {
      owner: "another plugin",
      choice: { plugin: "other", marketplace: "catalog", fields: { approveTools: true } },
    },
    {
      owner: "the same-named plugin of another marketplace",
      choice: { plugin: "acme", marketplace: "community", fields: { approveTools: false } },
    },
  ]) {
    test(`D-08-02: the stored choice of ${owner} under the key is neither applied nor removed`, async (t) => {
      // arrange
      const { cwd, locations } = await createProjectScope(t, "mcp-stage-foreign-choice-");
      const member = { serverChoices: { plugin_acme_server_: choice } };
      await writeSource(
        locations.mcpAdapterJsonPath,
        JSON.stringify({ _piClaudeMarketplace: member }),
      );

      // act
      await commitPreparedMcp(await prepareAcme(locations, cwd));
      const storedDoc: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));

      // assert
      assert.deepStrictEqual(storedDoc, {
        _piClaudeMarketplace: member,
        mcpServers: {
          plugin_acme_server_: {
            url: "https://acme.example/mcp",
            directTools: "search",
            toolPrefix: "mcp",
            requestTimeoutMs: 300000,
            openUi: false,
            _piClaudeMarketplace: {
              plugin: "acme",
              marketplace: "catalog",
              defaultFields: { requestTimeoutMs: 300000, openUi: false },
            },
          },
        },
      });
    });
  }

  test("AFILE-06: staging over a stub with env and headers reports one override-kept notice naming them", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-notice-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true,"env":{"STUB_TOKEN":"stub-secret"},"headers":{"Authorization":"stub-header"}}}}',
    );

    // act
    const prepared = await prepareAcme(locations, cwd);

    // assert
    assert.deepStrictEqual(prepared.result, {
      stagedNames: ["server"],
      recorded: [
        {
          generatedName: "server",
          sourcePath: "acme#mcpServers",
          targetPath: locations.mcpAdapterJsonPath,
        },
      ],
      warnings: [],
      notices: [
        {
          kind: "override-kept",
          scope: "project",
          file: "mcp-adapter.json",
          plugin: "acme",
          server: "plugin_acme_server_",
          fields: ["env", "headers"],
        },
      ],
    });
  });

  test("AFILE-06: a stage that drops a server with a kept override writes it back and reports override-restored after the override-kept notices", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-restored-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true,"env":{"STUB_TOKEN":"stub-secret"}},"plugin_acme_old_":{"url":"https://old.example/mcp","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"disabled":true}}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_old_": {
      "disabled": true
    },
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        },
        "keptOverride": {
          "disabled": true,
          "env": {
            "STUB_TOKEN": "stub-secret"
          }
        }
      }
    }
  }
}
`;

    // act
    const prepared = await prepareAcme(locations, cwd);
    await commitPreparedMcp(prepared);
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "acme",
        server: "plugin_acme_server_",
        fields: ["env"],
      },
      {
        kind: "override-restored",
        scope: "project",
        file: "mcp-adapter.json",
        server: "plugin_acme_old_",
      },
    ]);
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("AFILE-06: a stage that drops a server whose kept override the user's later enable emptied removes it and reports no override-restored", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-emptied-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_old_":{"url":"https://old.example/mcp","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"disabled":true}}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    const prepared = await prepareAcme(locations, cwd);
    await commitPreparedMcp(prepared);
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(prepared.result.notices, []);
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("ANAME-07: staging a plugin timeout over a stub's timeout writes the plugin's value and names the stub's", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-plugin-set-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"requestTimeoutMs":5000,"disabled":true}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "requestTimeoutMs": 60000,
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "pluginSetFields": [
          "requestTimeoutMs"
        ],
        "defaultFields": {
          "openUi": false
        },
        "keptOverride": {
          "requestTimeoutMs": 5000,
          "disabled": true
        }
      }
    }
  }
}
`;

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { type: "http", url: "https://acme.example/mcp", timeout: 60000 } },
    });
    await commitPreparedMcp(prepared);
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "acme",
        server: "plugin_acme_server_",
        fields: ["requestTimeoutMs"],
      },
    ]);
  });

  test("AFILE-06: override-kept notices follow the plugin's declared server order", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-order-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_alpha_":{"env":{"ALPHA":"alpha-secret"}},"plugin_acme_beta_":{"debug":true,"cwd":"/beta"}}}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: {
        beta: { type: "http", url: "https://beta.example/mcp" },
        alpha: { type: "http", url: "https://alpha.example/mcp" },
      },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "acme",
        server: "plugin_acme_beta_",
        fields: ["cwd"],
      },
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "acme",
        server: "plugin_acme_alpha_",
        fields: ["env"],
      },
    ]);
  });

  test("AFILE-06: staging over a disable-only stub reports no notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-carried-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"disabled":true}}}',
    );

    // act
    const prepared = await prepareAcme(locations, cwd);

    // assert
    assert.deepStrictEqual(prepared.result.notices, []);
  });

  test("AFILE-06: restaging an entry that keeps an override reports no notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-restage-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_server_":{"url":"https://old.example/mcp","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"env":{"STUB_TOKEN":"stub-secret"}}}}}}',
    );

    // act
    const prepared = await prepareAcme(locations, cwd);

    // assert
    assert.deepStrictEqual(prepared.result.notices, []);
  });

  test("AFILE-06: a commented file holding a stub with env reports the comments, then the override", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-override-comments-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{\n  // mine\n  "mcpServers": { "plugin_acme_server_": { "env": { "STUB_TOKEN": "stub-secret" } } }\n}\n',
    );

    // act
    const prepared = await prepareAcme(locations, cwd);

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "acme",
        server: "plugin_acme_server_",
        fields: ["env"],
      },
    ]);
  });

  test("AFILE-01: a stage that drops a server writes its kept override back marker-less in place", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-kept-dropped-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"mine":{"command":"mine"},"old":{"url":"https://old.example/mcp","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"disabled":true}}},"last":{"command":"last"}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "mine": {
      "command": "mine"
    },
    "old": {
      "disabled": true
    },
    "last": {
      "command": "last"
    },
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("AFILE-03: an entry keeping an override under mcp-servers writes it back there when the new entry goes under mcpServers", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-kept-moved-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"mine":{"command":"mine"}},"mcp-servers":{"plugin_acme_server_":{"url":"https://old.example/mcp","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog","keptOverride":{"disabled":true}}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "mine": {
      "command": "mine"
    },
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  },
  "mcp-servers": {
    "plugin_acme_server_": {
      "disabled": true
    }
  }
}
`;

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("AFILE-03: with an mcp-servers-only file the override is kept and written back under mcp-servers", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-kept-legacy-key-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcp-servers":{"plugin_acme_server_":{"disabled":true}}}',
    );
    const expectedStagedBytes = `{
  "mcp-servers": {
    "plugin_acme_server_": {
      "url": "https://acme.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "disabled": true,
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        },
        "keptOverride": {
          "disabled": true
        }
      }
    }
  }
}
`;
    const expectedRestoredBytes = `{
  "mcp-servers": {
    "plugin_acme_server_": {
      "disabled": true
    }
  }
}
`;

    // act
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const stagedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    await commitPreparedMcp(
      await prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot: path.join(cwd, "plugins", "acme"),
        pluginData: path.join(cwd, "data", "acme"),
        env: {},
        options: undefined,
        servers: {},
      }),
    );
    const restoredBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(stagedBytes, expectedStagedBytes);
    assert.strictEqual(restoredBytes, expectedRestoredBytes);
  });

  test("omits project substitution and injection in a user scope", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-stage-user-");
    const locations = locationsFor("user", cwd);
    const pluginRoot = path.join(cwd, "plugins", "acme");
    const pluginData = path.join(cwd, "data", "acme");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot,
      pluginData,
      env: {},
      options: undefined,
      servers: { server: { command: "${CLAUDE_PROJECT_DIR}/server" } },
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    if (prepared.kind !== "staged") {
      return;
    }

    assert.deepStrictEqual(prepared._nextDoc, {
      mcpServers: {
        plugin_acme_server_: {
          command: "${CLAUDE_PROJECT_DIR}/server",
          env: {
            CLAUDE_PLUGIN_ROOT: pluginRoot,
            CLAUDE_PLUGIN_DATA: pluginData,
          },
          directTools: "search",
          toolPrefix: "mcp",
          requestTimeoutMs: 1800000,
          lifecycle: "lazy-keep-alive",
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "acme",
            marketplace: "catalog",
            defaultFields: {
              requestTimeoutMs: 1800000,
              lifecycle: "lazy-keep-alive",
              openUi: false,
            },
          },
        },
      },
    });
  });

  test("AVAR-02: a project-scope stage writes Claude's variable rule for pi-mcp-adapter and no environment value", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-tracer-");
    const pluginRoot = path.join(cwd, "plugins", "hello");
    const pluginData = path.join(cwd, "data", "hello");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot,
      pluginData,
      env: { PI_CM_AVAR_TOKEN: "avar-sentinel-04-01" },
      options: undefined,
      servers: {
        srv: {
          command: "${CLAUDE_PLUGIN_ROOT}/bin/server",
          args: [
            "--project",
            "${CLAUDE_PROJECT_DIR}",
            "--site",
            "${PI_CM_AVAR_SITE}",
            "--level",
            "${PI_CM_AVAR_LEVEL:-info}",
            "--token",
            "${PI_CM_AVAR_TOKEN}",
          ],
          env: { MODE: "!fast" },
        },
      },
    });

    // act
    await commitPreparedMcp(prepared);
    const writtenText = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(JSON.parse(writtenText), {
      mcpServers: {
        plugin_hello_srv_: {
          command: `${pluginRoot}/bin/server`,
          args: [
            "--project",
            cwd,
            "--site",
            "${PI_CM_AVAR_SITE}",
            "--level",
            "${PI_CM_AVAR_LEVEL:-info}",
            "--token",
            "${PI_CM_AVAR_TOKEN}",
          ],
          env: {
            CLAUDE_PLUGIN_ROOT: pluginRoot,
            CLAUDE_PLUGIN_DATA: pluginData,
            MODE: "!!fast",
          },
          directTools: "search",
          toolPrefix: "mcp",
          requestTimeoutMs: 1800000,
          lifecycle: "lazy-keep-alive",
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "hello",
            marketplace: "catalog",
            defaultFields: {
              requestTimeoutMs: 1800000,
              lifecycle: "lazy-keep-alive",
              openUi: false,
            },
          },
        },
      },
    });
    assert.strictEqual(writtenText.includes("avar-sentinel-04-01"), false);
  });

  test("AVAR-02: no referenced variable's value reaches the staged document", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-sentinel-");
    const sentinels = {
      PI_CM_AVAR_COMMAND: "sentinel-command",
      PI_CM_AVAR_ARG: "sentinel-arg",
      PI_CM_AVAR_ENV: "sentinel-env",
      PI_CM_AVAR_URL: "sentinel-url",
      PI_CM_AVAR_HEADER: "sentinel-header",
    };

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: sentinels,
      options: undefined,
      servers: {
        local: {
          command: "${PI_CM_AVAR_COMMAND}",
          args: ["${PI_CM_AVAR_ARG:-unset}"],
          env: { VALUE: "${PI_CM_AVAR_ENV}" },
        },
        remote: {
          type: "http",
          url: "https://${PI_CM_AVAR_URL}/mcp",
          headers: { Authorization: "Bearer ${PI_CM_AVAR_HEADER}" },
        },
      },
    });
    const preparedText = JSON.stringify(prepared);

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.deepStrictEqual(
      Object.values(sentinels).filter((sentinel) => preparedText.includes(sentinel)),
      [],
    );
  });

  test("AVAR-02: a stage given an empty env reports a variable Pi's process environment sets as missing", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-process-set-");
    setProcessVariable(t, "PI_CM_AVAR_PROCESS", "process-value");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: { local: { command: "server", args: ["${PI_CM_AVAR_PROCESS}"] } },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_local_",
        names: ["PI_CM_AVAR_PROCESS"],
      },
    ]);
  });

  test("AVAR-02: a stage reads a variable from the env it is given when Pi's process environment lacks it", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-process-unset-");
    setProcessVariable(t, "PI_CM_AVAR_PROCESS", undefined);

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: { PI_CM_AVAR_PROCESS: "x" },
      options: undefined,
      servers: { local: { command: "server", args: ["${PI_CM_AVAR_PROCESS}"] } },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, []);
  });

  test("AVAR-04: a server with an unset variable reports one variables-missing notice after the override-kept notices", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-missing-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_hello_srv_":{"env":{"STUB_TOKEN":"stub-secret"}}}}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: { srv: { command: "server", args: ["--site", "${DD_SITE}"] } },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_srv_",
        fields: ["env"],
      },
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_srv_",
        names: ["DD_SITE"],
      },
    ]);
  });

  test("AVAR-04: variables-missing notices follow declared server order, name each variable once, and skip a server whose references are set or defaulted", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-order-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: { ALPHA_SET: "alpha-value" },
      options: undefined,
      servers: {
        beta: {
          command: "${BETA_BIN}/server",
          args: ["--site", "${BETA_SITE}", "--bin", "${BETA_BIN}"],
        },
        alpha: {
          command: "server",
          args: ["${ALPHA_SET}", "${ALPHA_LEVEL:-info}", "${DD_API_KEY:-}"],
        },
        gamma: { type: "http", url: "https://gamma.example/${GAMMA_PATH}" },
      },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_beta_",
        names: ["BETA_BIN", "BETA_SITE"],
      },
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_gamma_",
        names: ["GAMMA_PATH"],
      },
    ]);
  });

  test("AVAR-04: a variables-missing notice names variables and holds no set variable's value", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-names-only-");
    const sentinels = { PI_CM_AVAR_ARG: "sentinel-arg", PI_CM_AVAR_ENV: "sentinel-env" };

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: sentinels,
      options: undefined,
      servers: {
        srv: {
          command: "server",
          args: ["${PI_CM_AVAR_ARG}", "${PI_CM_AVAR_UNSET}"],
          env: { VALUE: "${PI_CM_AVAR_ENV}" },
        },
      },
    });
    const noticesText = JSON.stringify(prepared.result.notices);

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_srv_",
        names: ["PI_CM_AVAR_UNSET"],
      },
    ]);
    assert.deepStrictEqual(
      Object.values(sentinels).filter((sentinel) => noticesText.includes(sentinel)),
      [],
    );
  });

  test("AVAR-05: no deny-listed credential value reaches the staged document or a notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-deny-sentinel-");
    const sentinels = {
      ANTHROPIC_API_KEY: "sentinel-anthropic",
      AWS_SESSION_TOKEN: "sentinel-aws",
      CLAUDE_CODE_OAUTH_TOKEN: "sentinel-oauth",
      OTEL_EXPORTER_OTLP_HEADERS: "sentinel-otel-upper",
      otel_exporter_otlp_headers: "sentinel-otel-lower",
      INPUT_NPM_TOKEN: "sentinel-npm",
      GIT_CONFIG_VALUE_0: "sentinel-git-config",
      CARGO_REGISTRIES_MY_REG_TOKEN: "sentinel-cargo",
      ANTHROPIC_BASE_URL: "https://user:sentinel-base-url@proxy.example.test",
    };

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: sentinels,
      options: undefined,
      servers: {
        local: {
          command: "${CLAUDE_CODE_OAUTH_TOKEN}",
          args: ["${OTEL_EXPORTER_OTLP_HEADERS}", "${ANTHROPIC_API_KEY}"],
          env: { TOKEN: "${CLAUDE_CODE_OAUTH_TOKEN}" },
        },
        remote: {
          type: "http",
          url: "https://mcp.example.test/${GIT_CONFIG_VALUE_0}?k=${AWS_SESSION_TOKEN}",
          headers: {
            Authorization: "Bearer ${ANTHROPIC_API_KEY}",
            Otel: "${otel_exporter_otlp_headers}",
            Npm: "${INPUT_NPM_TOKEN}",
            Cargo: "${CARGO_REGISTRIES_MY_REG_TOKEN}",
            Base: "${ANTHROPIC_BASE_URL}",
            Oauth: "${CLAUDE_CODE_OAUTH_TOKEN}",
          },
        },
      },
    });
    const preparedText = JSON.stringify(prepared);

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "credentials-blanked",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_remote_",
        names: [
          "GIT_CONFIG_VALUE_0",
          "AWS_SESSION_TOKEN",
          "ANTHROPIC_API_KEY",
          "otel_exporter_otlp_headers",
          "INPUT_NPM_TOKEN",
          "CARGO_REGISTRIES_MY_REG_TOKEN",
          "ANTHROPIC_BASE_URL",
          "CLAUDE_CODE_OAUTH_TOKEN",
        ],
      },
    ]);
    assert.deepStrictEqual(
      [
        "sentinel-anthropic",
        "sentinel-aws",
        "sentinel-oauth",
        "sentinel-otel-upper",
        "sentinel-otel-lower",
        "sentinel-npm",
        "sentinel-git-config",
        "sentinel-cargo",
        "sentinel-base-url",
      ].filter((sentinel) => preparedText.includes(sentinel)),
      [],
    );
  });

  test("AVAR-04: a set credential withheld from a remote server reports one credentials-blanked notice after the variables-missing notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-withheld-order-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: { ANTHROPIC_API_KEY: "api-key-value" },
      options: undefined,
      servers: {
        srv: {
          type: "http",
          url: "https://mcp.example.test/${PI_CM_AVAR_SITE}",
          headers: { Authorization: "Bearer ${ANTHROPIC_API_KEY}", Retry: "${ANTHROPIC_API_KEY}" },
        },
      },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_srv_",
        names: ["PI_CM_AVAR_SITE"],
      },
      {
        kind: "credentials-blanked",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_srv_",
        names: ["ANTHROPIC_API_KEY"],
      },
    ]);
  });

  test("AVAR-04: a noop stage reports no variables-missing notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-avar-noop-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: {},
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, []);
  });

  test("ANAME-07: each server with tool permission rules reports one tool-rules-unenforced notice, in declared order after the variable notices", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-tool-rules-order-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: {
        alpha: {
          type: "http",
          url: "https://a.example/${PI_CM_ANAME7_SITE}",
          toolPermissions: { drop: "blocked" },
        },
        beta: { type: "http", url: "https://b.example/mcp" },
        gamma: {
          type: "sse",
          url: "https://g.example/mcp",
          toolPermissions: { drop: "ask" },
          tools: [{ name: "drop", permission_policy: "always_deny" }],
        },
      },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "variables-missing",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_alpha_",
        names: ["PI_CM_ANAME7_SITE"],
      },
      {
        kind: "tool-rules-unenforced",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_alpha_",
        fields: ["toolPermissions"],
      },
      {
        kind: "tool-rules-unenforced",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_gamma_",
        fields: ["tools[].permission_policy", "toolPermissions"],
      },
    ]);
  });

  test("D-PG9-14: a server whose entry leaves out the user's caFile reports one ca-file-removed notice after the tool-rule notices", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-ca-file-removed-");
    const marker = { plugin: "hello", marketplace: "catalog" };
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_hello_local_: {
            url: "https://l.example/mcp",
            caFile: "/etc/pki/user/ca-bundle.pem",
            _piClaudeMarketplace: marker,
          },
          plugin_hello_remote_: {
            url: "https://r.example/mcp",
            caFile: "/etc/pki/user/ca-bundle.pem",
            _piClaudeMarketplace: marker,
          },
        },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: {
        local: { command: "node" },
        remote: {
          type: "http",
          url: "https://r.example/v2/mcp",
          toolPermissions: { drop: "blocked" },
        },
      },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "tool-rules-unenforced",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_remote_",
        fields: ["toolPermissions"],
      },
      {
        kind: "ca-file-removed",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_local_",
        reason: "not-https",
      },
    ]);
  });

  test("D-PG9-14: a server the plugin no longer declares reports its user caFile as removed with the entry", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-ca-file-entry-removed-");
    const marker = { plugin: "hello", marketplace: "catalog" };
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_hello_kept_: {
            url: "https://k.example/mcp",
            caFile: "/etc/pki/user/ca-bundle.pem",
            _piClaudeMarketplace: marker,
          },
          plugin_hello_gone_: {
            url: "https://g.example/mcp",
            caFile: "/etc/pki/user/ca-bundle.pem",
            _piClaudeMarketplace: marker,
          },
        },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: { kept: { type: "http", url: "https://k.example/v2/mcp" } },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "ca-file-removed",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "hello",
        server: "plugin_hello_gone_",
        reason: "entry-removed",
      },
    ]);
  });

  test("ANAME-07: a server with tool permission rules is written without either rule field", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-tool-rules-entry-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: {
        srv: {
          type: "http",
          url: "https://s.example/mcp",
          tools: [{ name: "drop", permission_policy: "always_deny" }],
          toolPermissions: { drop: "blocked" },
        },
      },
    });

    // act
    await commitPreparedMcp(prepared);
    const adapter: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));

    // assert
    assert.deepStrictEqual(adapter, {
      mcpServers: {
        plugin_hello_srv_: {
          url: "https://s.example/mcp",
          directTools: "search",
          toolPrefix: "mcp",
          requestTimeoutMs: 300000,
          openUi: false,
          _piClaudeMarketplace: {
            plugin: "hello",
            marketplace: "catalog",
            defaultFields: { requestTimeoutMs: 300000, openUi: false },
          },
        },
      },
    });
  });

  test("ANAME-07: servers without tool permission rules report no tool-rules-unenforced notice", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-tool-rules-none-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "hello",
      prefix: "hello",
      pluginRoot: path.join(cwd, "plugins", "hello"),
      pluginData: path.join(cwd, "data", "hello"),
      env: {},
      options: undefined,
      servers: {
        remote: { type: "http", url: "https://r.example/mcp", toolPermissions: {} },
        local: { command: "node", toolPermissions: { drop: "blocked" } },
      },
    });

    // assert
    assert.deepStrictEqual(prepared.result.notices, []);
  });

  test("ANAME-01: writes each server under its Claude Code key in declared order and records the declared names", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-keys-");
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_db_": {
      "url": "https://db.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    },
    "plugin_acme_my_api_": {
      "url": "https://api.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;
    const stageAcme = (): Promise<PreparedMcpStaging> =>
      prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot: path.join(cwd, "plugins", "acme"),
        pluginData: path.join(cwd, "data", "acme"),
        env: {},
        options: undefined,
        servers: {
          db: { type: "http", url: "https://db.example/mcp" },
          "my.api": { type: "http", url: "https://api.example/mcp" },
        },
      });

    // act
    const commit = await commitPreparedMcp(await stageAcme());
    const firstBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    await commitPreparedMcp(await stageAcme());
    const secondBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(commit, {
      stagedNames: ["db", "my.api"],
      recorded: [
        {
          generatedName: "db",
          sourcePath: "acme#mcpServers",
          targetPath: locations.mcpAdapterJsonPath,
        },
        {
          generatedName: "my.api",
          sourcePath: "acme#mcpServers",
          targetPath: locations.mcpAdapterJsonPath,
        },
      ],
      warnings: [],
      notices: [],
    });
    assert.strictEqual(firstBytes, expectedBytes);
    assert.strictEqual(secondBytes, expectedBytes);
  });

  test("ANAME-01: a full definition under the plugin's key in ~/.agents/mcp.json refuses and keeps the target bytes", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-key-collision-");
    const locations = locationsFor("user", cwd);
    const agentsPath = path.join(home, ".agents", "mcp.json");
    const targetBytes = '{"mcpServers":{"mine":{"command":"mine"}}}';
    await writeSource(agentsPath, '{"mcpServers":{"plugin_acme_db_":{"command":"user"}}}');
    await writeSource(locations.mcpAdapterJsonPath, targetBytes);

    // act
    const collision = await rejectionOf(
      prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot: path.join(cwd, "plugins", "acme"),
        pluginData: path.join(cwd, "data", "acme"),
        env: {},
        options: undefined,
        servers: { db: { type: "http", url: "https://db.example/mcp" } },
      }),
    );

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(collisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_db_": ${agentsPath} already defines it, and pi-mcp-adapter would load the definition in ${locations.mcpAdapterJsonPath}.`,
      serverName: "plugin_acme_db_",
      owningPath: agentsPath,
      winningPath: locations.mcpAdapterJsonPath,
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), targetBytes);
  });

  test("ANAME-01: another plugin's entry for a server of the same declared name does not refuse", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-key-side-by-side-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_other_db_":{"url":"https://other.example/mcp","_piClaudeMarketplace":{"plugin":"other","marketplace":"catalog"}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_other_db_": {
      "url": "https://other.example/mcp",
      "_piClaudeMarketplace": {
        "plugin": "other",
        "marketplace": "catalog"
      }
    },
    "plugin_acme_db_": {
      "url": "https://db.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(
      await prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot: path.join(cwd, "plugins", "acme"),
        pluginData: path.join(cwd, "data", "acme"),
        env: {},
        options: undefined,
        servers: { db: { type: "http", url: "https://db.example/mcp" } },
      }),
    );
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("ANAME-03: two servers that normalize to one key refuse before any write", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-same-key-");
    await writeSource(locations.mcpAdapterJsonPath, "{");

    // act
    const collision = await rejectionOf(preparePlugin(locations, cwd, "acme", ["a.b", "a_b"]));

    // assert
    assert.ok(collision instanceof McpServerKeyCollisionError);
    assert.deepStrictEqual(keyCollisionFields(collision), {
      name: "McpServerKeyCollisionError",
      message:
        'Refusing to stage MCP servers "a.b" and "a_b" of plugin "acme": both map to the server key "plugin_acme_a_b_".',
      pluginName: "acme",
      servers: ["a.b", "a_b"],
      keys: ["plugin_acme_a_b_", "plugin_acme_a_b_"],
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), "{");
  });

  test("ANAME-03: two servers whose keys differ only by - and _ refuse before any write", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-folded-same-plugin-");
    await writeSource(locations.mcpAdapterJsonPath, "{");

    // act
    const collision = await rejectionOf(preparePlugin(locations, cwd, "acme", ["a-b", "a_b"]));

    // assert
    assert.ok(collision instanceof McpServerKeyCollisionError);
    assert.deepStrictEqual(keyCollisionFields(collision), {
      name: "McpServerKeyCollisionError",
      message:
        'Refusing to stage MCP servers "a-b" and "a_b" of plugin "acme": their server keys "plugin_acme_a-b_" and "plugin_acme_a_b_" differ only by "-" and "_", which Pi treats as one tool namespace.',
      pluginName: "acme",
      servers: ["a-b", "a_b"],
      keys: ["plugin_acme_a-b_", "plugin_acme_a_b_"],
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), "{");
  });

  test("ANAME-03: another plugin's entry whose key folds onto ours refuses and names its key", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-folded-other-plugin-");
    const targetBytes =
      '{"mcpServers":{"plugin_my-tools_db_":{"url":"https://other.example/mcp","_piClaudeMarketplace":{"plugin":"my-tools","marketplace":"catalog"}}}}';
    await writeSource(locations.mcpAdapterJsonPath, targetBytes);

    // act
    const collision = await rejectionOf(preparePlugin(locations, cwd, "my_tools", ["db"]));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(foldedCollisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_my_tools_db_": ${locations.mcpAdapterJsonPath} already defines "plugin_my-tools_db_", which Pi treats as the same tool namespace because it does not tell "-" from "_".`,
      serverName: "plugin_my_tools_db_",
      owningPath: locations.mcpAdapterJsonPath,
      winningPath: locations.mcpAdapterJsonPath,
      definedAs: "plugin_my-tools_db_",
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), targetBytes);
  });

  test("ANAME-03: a marker-less full definition whose key folds onto ours refuses", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-folded-target-");
    const targetBytes = '{"mcpServers":{"plugin_acme_a-b_":{"command":"user"}}}';
    await writeSource(locations.mcpAdapterJsonPath, targetBytes);

    // act
    const collision = await rejectionOf(preparePlugin(locations, cwd, "acme", ["a_b"]));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(foldedCollisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_a_b_": ${locations.mcpAdapterJsonPath} already defines "plugin_acme_a-b_", which Pi treats as the same tool namespace because it does not tell "-" from "_".`,
      serverName: "plugin_acme_a_b_",
      owningPath: locations.mcpAdapterJsonPath,
      winningPath: locations.mcpAdapterJsonPath,
      definedAs: "plugin_acme_a-b_",
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), targetBytes);
  });

  test("ANAME-03: a full definition in ~/.agents/mcp.json whose key folds onto ours refuses and names that file", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-folded-agents-");
    const locations = locationsFor("user", cwd);
    const agentsPath = path.join(home, ".agents", "mcp.json");
    const targetBytes = '{"mcpServers":{"mine":{"command":"mine"}}}';
    await writeSource(agentsPath, '{"mcpServers":{"plugin_acme_a-b_":{"command":"user"}}}');
    await writeSource(locations.mcpAdapterJsonPath, targetBytes);

    // act
    const collision = await rejectionOf(preparePlugin(locations, cwd, "acme", ["a_b"]));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(foldedCollisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_a_b_": ${agentsPath} already defines "plugin_acme_a-b_", which Pi treats as the same tool namespace because it does not tell "-" from "_".`,
      serverName: "plugin_acme_a_b_",
      owningPath: agentsPath,
      winningPath: locations.mcpAdapterJsonPath,
      definedAs: "plugin_acme_a-b_",
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), targetBytes);
  });

  test("ANAME-03: the plugin's own entry under the other spelling is replaced, not refused", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-folded-self-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_a-b_":{"url":"https://old.example/mcp","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_a_b_": {
      "url": "https://x.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(await preparePlugin(locations, cwd, "acme", ["a_b"]));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("ANAME-03: a rename onto a key the plugin owns only under the other spelling still refuses a full definition in another source", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-folded-rename-");
    const locations = locationsFor("user", cwd);
    const configPath = path.join(home, ".config", "mcp", "mcp.json");
    const targetBytes =
      '{"mcpServers":{"plugin_acme_a-b_":{"url":"https://old.example/mcp","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}';
    await writeSource(configPath, '{"mcpServers":{"plugin_acme_a_b_":{"command":"user"}}}');
    await writeSource(locations.mcpAdapterJsonPath, targetBytes);

    // act
    const collision = await rejectionOf(preparePlugin(locations, cwd, "acme", ["a_b"]));

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(foldedCollisionFields(collision), {
      name: "McpServerCollisionError",
      message: `Refusing to stage MCP server "plugin_acme_a_b_": ${configPath} already defines it, and pi-mcp-adapter would load the definition in ${locations.mcpAdapterJsonPath}.`,
      serverName: "plugin_acme_a_b_",
      owningPath: configPath,
      winningPath: locations.mcpAdapterJsonPath,
      definedAs: undefined,
    });
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), targetBytes);
  });

  test("ANAME-03: restaging the exact key the plugin owns stays exempt from a full definition in another source", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-exact-self-");
    const locations = locationsFor("user", cwd);
    await writeSource(
      path.join(home, ".config", "mcp", "mcp.json"),
      '{"mcpServers":{"plugin_acme_a_b_":{"command":"user"}}}',
    );
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_a_b_":{"url":"https://old.example/mcp","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_a_b_": {
      "url": "https://x.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(await preparePlugin(locations, cwd, "acme", ["a_b"]));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("ANAME-03: a user key that differs from ours only in letter case does not refuse", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-folded-case-");
    const locations = locationsFor("user", cwd);
    await writeSource(
      path.join(home, ".agents", "mcp.json"),
      '{"mcpServers":{"plugin_Acme_db_":{"command":"user"}}}',
    );
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_db_": {
      "url": "https://x.example/mcp",
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 300000,
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 300000,
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    await commitPreparedMcp(await preparePlugin(locations, cwd, "acme", ["db"]));
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("D-PO1-05: holds back a server that names an option with no value, and stages, records, and reports it beside the others", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-blocked-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: TOKEN_REQUIRED_OPTIONS,
      servers: {
        keyed: { command: "node", args: ["--token", "${user_config.token}"] },
        plain: { type: "http", url: "https://plain.example/mcp" },
      },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    const servers = prepared._nextDoc.mcpServers as Record<string, Record<string, unknown>>;
    assert.deepStrictEqual(
      {
        keyed: servers.plugin_acme_keyed_,
        plainDisabled: servers.plugin_acme_plain_?.disabled,
        stagedNames: prepared.result.stagedNames,
        recorded: prepared.result.recorded.map(({ generatedName }) => generatedName),
        notices: prepared.result.notices,
      },
      {
        keyed: heldBackEntry(cwd, { command: "node", args: ["--token", `\${${OWNED_TOKEN}}`] }),
        plainDisabled: undefined,
        stagedNames: ["keyed", "plain"],
        recorded: ["keyed", "plain"],
        notices: [
          {
            kind: "option-blocked",
            scope: "project",
            file: "mcp-adapter.json",
            plugin: "acme",
            server: "keyed",
            marketplace: "catalog",
            names: ["token"],
            reason: "unset",
          },
        ],
      },
    );
  });

  test("D-PO5-01: holds back a server that names a missing secret in its arguments, with the variable in its entry", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-secret-");
    const options = secretOptions({});

    // act
    const prepared = await prepareSecretAcme({ locations, cwd, options }, KEYED_SERVERS);

    // assert
    assert.ok(prepared.kind === "staged");
    assert.deepStrictEqual(
      { doc: prepared._nextDoc, notices: prepared.result.notices },
      {
        doc: {
          mcpServers: {
            plugin_acme_keyed_: heldBackEntry(cwd, {
              command: "node",
              args: ["--token", `\${${OWNED_TOKEN}}`],
            }),
          },
        },
        notices: [
          {
            kind: "option-blocked",
            scope: "project",
            file: "mcp-adapter.json",
            plugin: "acme",
            server: "keyed",
            marketplace: "catalog",
            names: ["token"],
            reason: "unset",
          },
        ],
      },
    );
  });

  for (const { title, server } of [
    { title: "command", server: { command: "${user_config.token}/bin" } },
    { title: "an argument", server: { command: "node", args: ["${user_config.token}"] } },
    {
      title: "url",
      server: { type: "http", url: "https://x.example/mcp?key=${user_config.token}" },
    },
  ]) {
    test(`D-PO5-03: a server with its saved secret in ${title} is recorded and makes no file, also as the only one`, async (t) => {
      // arrange
      const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-only-");

      // act
      const prepared = await prepareSecretAcme({ locations, cwd }, { keyed: server });
      const committed = await commitPreparedMcp(prepared);

      // assert
      assert.strictEqual(prepared.kind, "noop");
      assert.deepStrictEqual(committed, {
        stagedNames: ["keyed"],
        recorded: [
          {
            generatedName: "keyed",
            sourcePath: "acme#mcpServers",
            targetPath: locations.mcpAdapterJsonPath,
          },
        ],
        warnings: [],
        notices: [],
      });
      assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
    });
  }

  for (const { title, text } of [
    {
      title: "a file with comments and the entry of the user",
      text: '{\n  // mine\n  "mcpServers": { "mine": { "command": "mine" } }\n}\n',
    },
    {
      title: "the user's stub under the key of the server",
      text: '{"mcpServers": {"plugin_acme_keyed_": {"disabled": true}}}',
    },
  ]) {
    test(`D-PO5-03: a stage of only a server in memory keeps every byte of ${title}`, async (t) => {
      // arrange
      const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-bytes-");
      await writeSource(locations.mcpAdapterJsonPath, text);

      // act
      const prepared = await prepareSecretAcme({ locations, cwd }, KEYED_SERVERS);
      const committed = await commitPreparedMcp(prepared);

      // assert
      assert.deepStrictEqual(
        [await readFile(locations.mcpAdapterJsonPath, "utf8"), committed.notices],
        [text, []],
      );
    });
  }

  test("D-PO5-03: beside a server in memory, another server has the entry of a stage without it, and a second stage writes nothing", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-beside-");
    const plain = { command: "node", args: ["plain.js"] };
    const alone = await prepareSecretAcme({ locations, cwd }, { plain });
    assert.ok(alone.kind === "staged");

    // act
    const prepared = await prepareSecretAcme({ locations, cwd }, { ...KEYED_SERVERS, plain });
    const committed = await commitPreparedMcp(prepared);
    const written = {
      text: await readFile(locations.mcpAdapterJsonPath, "utf8"),
      file: await fileIdentity(locations.mcpAdapterJsonPath),
    };
    await commitPreparedMcp(
      await prepareSecretAcme({ locations, cwd }, { ...KEYED_SERVERS, plain }),
    );

    // assert
    assert.deepStrictEqual(
      {
        doc: JSON.parse(written.text) as unknown,
        stagedNames: committed.stagedNames,
        recorded: committed.recorded.map(({ generatedName }) => generatedName),
      },
      { doc: alone._nextDoc, stagedNames: ["keyed", "plain"], recorded: ["keyed", "plain"] },
    );
    assert.deepStrictEqual(await fileIdentity(locations.mcpAdapterJsonPath), written.file);
  });

  for (const { title, before } of [
    {
      title: "in the entry that leaves",
      before: {
        mcpServers: {
          plugin_acme_keyed_: heldBackEntryWith({ disabled: true }),
          mine: { command: "mine" },
        },
      },
    },
    {
      title: "before an uninstall",
      before: {
        mcpServers: { mine: { command: "mine" } },
        _piClaudeMarketplace: {
          serverChoices: {
            plugin_acme_keyed_: {
              plugin: "acme",
              marketplace: "catalog",
              fields: { disabled: true },
            },
          },
        },
      },
    },
  ]) {
    test(`D-PO5-03 / D-08-02: a server in memory that the user turned off ${title} stays off in the form of pi-mcp-adapter`, async (t) => {
      // arrange
      const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-leaves-");
      await writeSource(locations.mcpAdapterJsonPath, JSON.stringify(before));

      // act
      const prepared = await prepareSecretAcme({ locations, cwd }, KEYED_SERVERS);

      // assert
      assert.ok(prepared.kind === "staged");
      assert.deepStrictEqual(
        { doc: prepared._nextDoc, stagedNames: prepared.stagedNames },
        {
          doc: {
            mcpServers: { mine: { command: "mine" }, plugin_acme_keyed_: { disabled: true } },
          },
          stagedNames: ["keyed"],
        },
      );
    });
  }

  test("D-PO5-03 / AFILE-05: another source's full definition of the key refuses a server in memory", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-collision-");
    const sourcePath = path.join(cwd, ".mcp.json");
    await writeSource(
      sourcePath,
      JSON.stringify({ mcpServers: { plugin_acme_keyed_: { command: "theirs" } } }),
    );

    // act
    const error = await rejectionOf(prepareSecretAcme({ locations, cwd }, KEYED_SERVERS));

    // assert
    assert.ok(error instanceof McpServerCollisionError);
    assert.strictEqual(error.message.includes(sourcePath), true);
  });

  test("D-PO5-03 / D-PO1-05: a server that its options block has a held-back entry, also with a saved secret in its arguments", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-blocked-");
    const args = ["${user_config.token}", "${user_config.region}"];

    // act
    const prepared = await prepareSecretAcme(
      { locations, cwd },
      { keyed: { command: "node", args } },
    );

    // assert
    assert.ok(prepared.kind === "staged");
    assert.deepStrictEqual(
      { doc: prepared._nextDoc, notices: prepared.result.notices },
      {
        doc: {
          mcpServers: {
            plugin_acme_keyed_: heldBackEntry(cwd, {
              command: "node",
              args: [`\${${OWNED_TOKEN}}`, `\${${ownedAcmeVariable("region")}}`],
            }),
          },
        },
        notices: [
          {
            kind: "option-blocked",
            scope: "project",
            file: "mcp-adapter.json",
            plugin: "acme",
            server: "keyed",
            marketplace: "catalog",
            names: ["region"],
            reason: "unset",
          },
        ],
      },
    );
  });

  test("D-PO5-03: names the fields that a server loses as it moves into memory after the caFile notices and before the held-back servers", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-dropped-");
    const marker = { plugin: "acme", marketplace: "catalog" };
    const caFile = "/etc/pki/user/ca-bundle.pem";
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_acme_web_: {
            url: "https://x.example/mcp",
            caFile,
            _piClaudeMarketplace: { ...marker, keptOverride: { directTools: true } },
          },
          plugin_acme_plain_: {
            url: "https://y.example/mcp",
            caFile,
            _piClaudeMarketplace: marker,
          },
        },
      }),
    );
    const web = { type: "http", url: "https://x.example/${user_config.token}" };
    const plain = { command: "node" };
    const blocked = { command: "node", args: ["${user_config.missing}"] };

    // act
    const prepared = await prepareSecretAcme({ locations, cwd }, { web, plain, blocked });

    // assert
    const fact = { scope: "project", file: "mcp-adapter.json", plugin: "acme" };
    assert.deepStrictEqual(prepared.result.notices, [
      { kind: "ca-file-removed", ...fact, server: "plugin_acme_plain_", reason: "not-https" },
      {
        kind: "entry-fields-dropped",
        ...fact,
        server: "plugin_acme_web_",
        fields: ["caFile", "directTools"],
      },
      {
        kind: "option-blocked",
        ...fact,
        marketplace: "catalog",
        server: "blocked",
        names: ["missing"],
        undeclared: ["missing"],
        reason: "unset",
      },
    ]);
  });

  test("D-PO5-03: the notices of a server in memory name no file and stand in the declared order", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-memory-notices-");
    const web = {
      type: "http",
      url: "https://x.example/${user_config.token}/${PI_CM_UNSET}/${CLAUDE_CODE_OAUTH_TOKEN}",
      toolPermissions: { echo: "blocked" },
    };
    const plain = { command: "node", args: ["${PI_CM_UNSET}"] };

    // act
    const prepared = await prepareSecretAcme(
      { locations, cwd, env: { CLAUDE_CODE_OAUTH_TOKEN: "dummy-token" } },
      { web, plain },
    );

    // assert
    const fact = { scope: "project", plugin: "acme" };
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "variables-missing",
        ...fact,
        server: "plugin_acme_web_",
        names: ["PI_CM_UNSET"],
      },
      {
        kind: "credentials-blanked",
        ...fact,
        server: "plugin_acme_web_",
        names: ["CLAUDE_CODE_OAUTH_TOKEN"],
      },
      {
        kind: "variables-missing",
        ...fact,
        file: "mcp-adapter.json",
        server: "plugin_acme_plain_",
        names: ["PI_CM_UNSET"],
      },
      {
        kind: "tool-rules-unenforced",
        ...fact,
        server: "plugin_acme_web_",
        fields: ["toolPermissions"],
      },
    ]);
  });

  test("D-PO5-01 / D-PO5-02: stages a server with a saved secret in its env or its header as a command, and writes no entry for one that names it in its arguments", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-secret-env-");
    const token = { type: "string", title: "Token", description: "The token." } as const;
    const options = acmeOptions(
      { token: { ...token, sensitive: true }, note: { ...token, sensitive: true }, mode: token },
      {
        kind: "values",
        values: new Map([
          ["token", "dummy-value-7"],
          ["mode", "fast"],
        ]),
      },
    );
    const env = {
      TOKEN: "t ${user_config.token}",
      NOTE: "${user_config.note}",
      MODE: "${user_config.mode}",
    };

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options,
      servers: {
        keyed: { command: "node", env },
        web: {
          type: "http",
          url: "https://x.example",
          headers: { "X-Key": "${user_config.token}" },
        },
        shown: { command: "node", args: ["${user_config.token}"] },
      },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    const servers = prepared._nextDoc.mcpServers as Record<string, Record<string, unknown>>;
    const user = locationsFor("user", cwd);
    const saved = {
      plugin: "acme@/marketplaces/catalog",
      secretsFile: user.secretsJsonPath,
      configFile: user.baseConfigJsonPath,
    };
    assert.deepStrictEqual(
      {
        env: servers.plugin_acme_keyed_?.env,
        disabled: servers.plugin_acme_keyed_?.disabled,
        headers: servers.plugin_acme_web_?.headers,
        auth: servers.plugin_acme_web_?.auth,
        shown: servers.plugin_acme_shown_,
        notices: prepared.result.notices,
        holdsSecret: JSON.stringify(prepared).includes("dummy-value-7"),
      },
      {
        env: {
          CLAUDE_PLUGIN_ROOT: path.join(cwd, "plugins", "acme"),
          CLAUDE_PLUGIN_DATA: path.join(cwd, "data", "acme"),
          TOKEN: secretFieldCommand({
            ...saved,
            fieldClass: "plain",
            parts: [
              { kind: "text", text: "t " },
              { kind: "secret", key: "token" },
            ],
          }),
          NOTE: `\${${ownedAcmeVariable("note")}}`,
          MODE: `\${${ownedAcmeVariable("mode")}}`,
        },
        disabled: undefined,
        headers: {
          "X-Key": secretFieldCommand({
            ...saved,
            fieldClass: "remote",
            parts: [{ kind: "secret", key: "token" }],
          }),
        },
        auth: "oauth",
        shown: undefined,
        notices: [],
        holdsSecret: false,
      },
    );
  });

  test("D-PO1-05: a restage of a server whose option lost its value replaces its running entry with a held-back one", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-blocked-lost-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_keyed_":{"command":"old","_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: TOKEN_REQUIRED_OPTIONS,
      servers: { keyed: { command: "${user_config.token}" } },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    assert.deepStrictEqual(prepared._nextDoc, {
      mcpServers: {
        plugin_acme_keyed_: heldBackEntry(cwd, { command: `\${${OWNED_TOKEN}}` }),
      },
    });
  });

  test("D-PO1-05: a restage of a server that the user disabled leaves the user's choice in the entry", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-user-disabled-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      '{"mcpServers":{"plugin_acme_keyed_":{"command":"old","disabled":true,"_piClaudeMarketplace":{"plugin":"acme","marketplace":"catalog"}}}}',
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: TOKEN_REQUIRED_OPTIONS,
      servers: { keyed: { command: "${user_config.token}" } },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    const servers = prepared._nextDoc.mcpServers as Record<string, Record<string, unknown>>;
    assert.deepStrictEqual(
      {
        disabled: servers.plugin_acme_keyed_?.disabled,
        marker: servers.plugin_acme_keyed_?._piClaudeMarketplace,
      },
      {
        disabled: true,
        marker: {
          plugin: "acme",
          marketplace: "catalog",
          defaultFields: {
            requestTimeoutMs: 1_800_000,
            lifecycle: "lazy-keep-alive",
            openUi: false,
          },
        },
      },
    );
  });

  test("D-PO1-05: refuses a server that it would hold back when another source defines its key", async (t) => {
    // arrange
    const { cwd, home } = await createHermeticEnvironment(t, "mcp-stage-option-blocked-collision-");
    const locations = locationsFor("user", cwd);
    const agentsPath = path.join(home, ".agents", "mcp.json");
    await writeSource(agentsPath, '{"mcpServers":{"plugin_acme_keyed_":{"command":"user"}}}');

    // act
    const collision: unknown = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: TOKEN_REQUIRED_OPTIONS,
      servers: { keyed: { command: "node", env: { TOKEN: "${user_config.token}" } } },
    }).catch((error: unknown) => error);

    // assert
    assert.ok(collision instanceof McpServerCollisionError);
    assert.deepStrictEqual(
      { serverName: collision.serverName, owningPath: collision.owningPath },
      { serverName: "plugin_acme_keyed_", owningPath: agentsPath },
    );
  });

  test("D-PO1-05: refuses an unreadable file when every server would be held back", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-blocked-unreadable-");
    await writeSource(locations.mcpAdapterJsonPath, "[]\n");

    // act & assert
    await assert.rejects(
      prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot: path.join(cwd, "plugins", "acme"),
        pluginData: path.join(cwd, "data", "acme"),
        env: {},
        options: TOKEN_REQUIRED_OPTIONS,
        servers: { keyed: { command: "${user_config.token}" } },
      }),
      (error: unknown) => {
        assert.ok(error instanceof McpConfigFileError);
        assert.strictEqual(error.filePath, locations.mcpAdapterJsonPath);
        return true;
      },
    );
  });

  test("D-PG10-11: a staged entry whose argument names an option holds a reference and no option value", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-reference-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: MODE_OPTIONS,
      servers: { local: { command: "node", args: ["--mode", "${user_config.mode}"] } },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    assert.deepStrictEqual(
      {
        reference: JSON.stringify(prepared._nextDoc).includes(
          `"args":["--mode","\${${OWNED_MODE}}"]`,
        ),
        notices: prepared.result.notices,
        holdsValue: JSON.stringify(prepared).includes("fast-default"),
      },
      { reference: true, notices: [], holdsValue: false },
    );
  });

  test("D-PG10-23: two stages of a plugin that names an option give the same entry", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-stable-");
    const stage = () =>
      prepareStageMcpServers({
        locations,
        cwd,
        marketplaceName: "catalog",
        pluginName: "acme",
        prefix: "acme",
        pluginRoot: path.join(cwd, "plugins", "acme"),
        pluginData: path.join(cwd, "data", "acme"),
        env: {},
        options: MODE_OPTIONS,
        servers: { local: { command: "node", args: ["${user_config.mode}"] } },
      });

    // act
    const [first, second] = [await stage(), await stage()];

    // assert
    assert.ok(first.kind === "staged" && second.kind === "staged");
    assert.strictEqual(JSON.stringify(second._nextDoc), JSON.stringify(first._nextDoc));
  });

  test("D-PG10-23: a restage keeps the user's caFile for a url whose host is an option at the same origin", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-ca-file-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_acme_remote_: {
            url: "https://acme.example/v1/mcp",
            caFile: "/etc/pki/user/ca-bundle.pem",
            _piClaudeMarketplace: { plugin: "acme", marketplace: "catalog" },
          },
        },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: REMOTE_OPTIONS,
      servers: { remote: { type: "http", url: "https://${user_config.host}/v2/mcp" } },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    const servers = prepared._nextDoc.mcpServers as Record<string, Record<string, unknown>>;
    assert.deepStrictEqual(
      { caFile: servers.plugin_acme_remote_?.caFile, notices: prepared.result.notices },
      { caFile: "/etc/pki/user/ca-bundle.pem", notices: [] },
    );
  });

  test("D-PO1-05: a command whose option holds a variable set to a home path is held back, and nothing names the variable", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-filled-home-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: { PI_CM_TOOLS: "~/tools" },
      options: acmeOptions({
        tool: {
          type: "string",
          title: "Tool",
          description: "The tool.",
          default: "${PI_CM_TOOLS}",
        },
      }),
      servers: { local: { command: "${user_config.tool}" } },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    assert.deepStrictEqual(
      { nextDoc: prepared._nextDoc, notices: prepared.result.notices },
      {
        nextDoc: {
          mcpServers: {
            plugin_acme_local_: heldBackEntry(cwd, { command: `\${${OWNED_TOOL}}` }),
          },
        },
        notices: [
          {
            kind: "option-blocked",
            scope: "project",
            file: "mcp-adapter.json",
            plugin: "acme",
            server: "local",
            marketplace: "catalog",
            names: ["tool"],
            reason: "home-path",
          },
        ],
      },
    );
  });

  test("D-PO1-05: a restage keeps the user's caFile for a url whose host is a variable inside an option", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-filled-ca-file-");
    await writeSource(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          plugin_acme_remote_: {
            url: "https://acme.example/v1/mcp",
            caFile: "/etc/pki/user/ca-bundle.pem",
            _piClaudeMarketplace: { plugin: "acme", marketplace: "catalog" },
          },
        },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: { PI_CM_HOST: "acme.example" },
      options: acmeOptions({
        host: { type: "string", title: "Host", description: "The host.", default: "${PI_CM_HOST}" },
      }),
      servers: { remote: { type: "http", url: "https://${user_config.host}/v2/mcp" } },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    const servers = prepared._nextDoc.mcpServers as Record<string, Record<string, unknown>>;
    assert.deepStrictEqual(
      { caFile: servers.plugin_acme_remote_?.caFile, notices: prepared.result.notices },
      { caFile: "/etc/pki/user/ca-bundle.pem", notices: [] },
    );
  });

  test("D-PO1-06: a header whose option lost its value leaves auth out, although Pi's process still holds the old value", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-auth-lost-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: { [OWNED_TOKEN]: "old" },
      options: TOKEN_REQUIRED_OPTIONS,
      servers: {
        remote: {
          type: "http",
          url: "https://acme.example/mcp",
          headers: { "X-Token": "${user_config.token}" },
        },
      },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    assert.strictEqual(
      JSON.stringify(prepared._nextDoc),
      JSON.stringify({
        mcpServers: {
          plugin_acme_remote_: {
            url: "https://acme.example/mcp",
            headers: { "X-Token": `\${${OWNED_TOKEN}}` },
            directTools: "search",
            toolPrefix: "mcp",
            requestTimeoutMs: 300_000,
            openUi: false,
            disabled: true,
            _piClaudeMarketplace: {
              plugin: "acme",
              marketplace: "catalog",
              defaultFields: { requestTimeoutMs: 300_000, openUi: false },
              authLeftOut: true,
              withheld: {},
            },
          },
        },
      }),
    );
  });

  test("D-PG10-23: a header that names an option keeps the entry's auth", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-option-auth-");

    // act
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: REMOTE_OPTIONS,
      servers: {
        remote: {
          type: "http",
          url: "https://acme.example/mcp",
          headers: { "X-Team": "${user_config.team}" },
        },
      },
    });

    // assert
    assert.ok(prepared.kind === "staged");
    const servers = prepared._nextDoc.mcpServers as Record<string, Record<string, unknown>>;
    assert.strictEqual(servers.plugin_acme_remote_?.auth, "oauth");
  });
});

describe("commitPreparedMcp", () => {
  test("writes exact scoped bytes and returns complete source provenance", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-commit-");
    const pluginRoot = path.join(cwd, "plugins", "acme");
    const pluginData = path.join(cwd, "data", "acme");
    const sourcePath = path.join(pluginRoot, ".mcp.json");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot,
      pluginData,
      sourcePath,
      env: {},
      options: undefined,
      servers: {
        local: {
          command: "${CLAUDE_PLUGIN_ROOT}/bin/server",
          args: ["--store", "${CLAUDE_PLUGIN_DATA}"],
        },
      },
    });
    const expectedBytes = `{
  "mcpServers": {
    "plugin_acme_local_": {
      "command": ${JSON.stringify(path.join(pluginRoot, "bin", "server"))},
      "args": [
        "--store",
        ${JSON.stringify(pluginData)}
      ],
      "env": {
        "CLAUDE_PLUGIN_ROOT": ${JSON.stringify(pluginRoot)},
        "CLAUDE_PLUGIN_DATA": ${JSON.stringify(pluginData)}
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    const commit = await commitPreparedMcp(prepared);
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(commit, {
      stagedNames: ["local"],
      recorded: [{ generatedName: "local", sourcePath, targetPath: locations.mcpAdapterJsonPath }],
      warnings: [],
      notices: [],
    });
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("returns a no-op unchanged without materializing a file", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-noop-commit-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "empty-plugin",
      prefix: "empty-plugin",
      pluginRoot: path.join(cwd, "plugins", "empty-plugin"),
      pluginData: path.join(cwd, "data", "empty-plugin"),
      env: {},
      options: undefined,
      servers: {},
    });

    // act
    const commit = await commitPreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(commit, { stagedNames: [], recorded: [], warnings: [], notices: [] });
    assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
  });

  test("MC-6 / NFR-3: skips a rewrite whose bytes equal the file's, so the file keeps its inode and mtime", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-commit-same-bytes-");
    await commitPreparedMcp(await prepareAcme(locations, cwd));
    const before = await fileIdentity(locations.mcpAdapterJsonPath);
    const prepared = await prepareAcme(locations, cwd);

    // act
    await commitPreparedMcp(prepared);

    // assert
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), ACME_ONLY_BYTES);
    assert.deepStrictEqual(await fileIdentity(locations.mcpAdapterJsonPath), before);
  });

  test("RMV-03: writes only the target and never touches mcp.json or the project file", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-stage-commit-user-");
    const { user, project } = await seedUserLegacy(cwd);
    const prepared = await prepareAcme(user, cwd);

    // act
    await commitPreparedMcp(prepared);

    // assert
    assert.strictEqual(await readFile(user.mcpAdapterJsonPath, "utf8"), ACME_ONLY_BYTES);
    assert.strictEqual(await readFile(project.mcpAdapterJsonPath, "utf8"), PROJECT_LEFTOVERS_TEXT);
    assert.strictEqual(await readFile(user.mcpJsonPath, "utf8"), LEGACY_ACME_TEXT);
  });
});

describe("abortPreparedMcp", () => {
  test("leaves a staged document in memory without materializing output", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-abort-staged-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { command: "node" } },
    });

    // act
    abortPreparedMcp(prepared);
    const materialized = await pathExists(locations.mcpAdapterJsonPath);

    // assert
    assert.strictEqual(materialized, false);
  });

  test("accepts a no-op handle without materializing output", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-stage-abort-noop-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "empty-plugin",
      prefix: "empty-plugin",
      pluginRoot: path.join(cwd, "plugins", "empty-plugin"),
      pluginData: path.join(cwd, "data", "empty-plugin"),
      env: {},
      options: undefined,
      servers: {},
    });

    // act
    abortPreparedMcp(prepared);
    const materialized = await pathExists(locations.mcpAdapterJsonPath);

    // assert
    assert.strictEqual(materialized, false);
  });
});

describe("replacePreparedMcp", () => {
  test("returns a no-op replacement without materializing output", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-replace-noop-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "empty-plugin",
      prefix: "empty-plugin",
      pluginRoot: path.join(cwd, "plugins", "empty-plugin"),
      pluginData: path.join(cwd, "data", "empty-plugin"),
      env: {},
      options: undefined,
      servers: {},
    });

    // act
    const replacement = await replacePreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(replacement, { kind: "noop", prepared });
    assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
  });

  test("atomically replaces exact previous bytes", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-replace-existing-");
    const pluginRoot = path.join(cwd, "plugins", "acme");
    const pluginData = path.join(cwd, "data", "acme");
    const previousBytes =
      '{"foreignTopLevel":"keep","mcpServers":{"foreign":{"url":"https://foreign.example.test"}}}\n';
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, previousBytes);
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot,
      pluginData,
      env: {},
      options: undefined,
      servers: { owned: { command: "node" } },
    });
    const expectedBytes = `{
  "foreignTopLevel": "keep",
  "mcpServers": {
    "foreign": {
      "url": "https://foreign.example.test"
    },
    "plugin_acme_owned_": {
      "command": "node",
      "env": {
        "CLAUDE_PLUGIN_ROOT": ${JSON.stringify(pluginRoot)},
        "CLAUDE_PLUGIN_DATA": ${JSON.stringify(pluginData)}
      },
      "directTools": "search",
      "toolPrefix": "mcp",
      "requestTimeoutMs": 1800000,
      "lifecycle": "lazy-keep-alive",
      "openUi": false,
      "_piClaudeMarketplace": {
        "plugin": "acme",
        "marketplace": "catalog",
        "defaultFields": {
          "requestTimeoutMs": 1800000,
          "lifecycle": "lazy-keep-alive",
          "openUi": false
        }
      }
    }
  }
}
`;

    // act
    const replacement = await replacePreparedMcp(prepared);
    const storedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(replacement, { kind: "replaced", prepared });
    assert.strictEqual(storedBytes, expectedBytes);
  });

  test("propagates a replacement read failure before committing", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-replace-read-failure-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { command: "node" } },
    });
    await mkdir(locations.mcpAdapterJsonPath, { recursive: true });

    // act & assert
    await assert.rejects(
      () => replacePreparedMcp(prepared),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        const filesystemError = error as NodeJS.ErrnoException;
        assert.deepStrictEqual(
          {
            // The errno message is not projected: later runtime majors append the offending path
            // to it. The code and syscall it derives from are the contract.
            name: filesystemError.name,
            code: filesystemError.code,
            syscall: filesystemError.syscall,
          },
          {
            name: "Error",
            code: "EISDIR",
            syscall: "read",
          },
        );
        return true;
      },
    );
  });

  test("removes the mcp-adapter.json it failed to create and rethrows the write failure", async (t) => {
    // arrange
    if (!(await chmodDeniesThisProcess())) {
      throw new Error(`the write failure cannot be provoked. ${CHMOD_DENIAL_HINT}`);
    }

    const { cwd, locations } = await createProjectScope(t, "mcp-replace-write-failure-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { command: "node" } },
    });
    const parentDirectory = path.dirname(locations.mcpAdapterJsonPath);
    await mkdir(parentDirectory, { recursive: true });
    await chmod(parentDirectory, 0o555);

    // act
    const failure = await replacePreparedMcp(prepared).then(
      () => undefined,
      (error: unknown) => error,
    );
    await chmod(parentDirectory, 0o755);

    // assert
    assert.ok(failure instanceof Error);
    assert.equal(failure instanceof ManualRecoveryError, false);
    assert.equal((failure as NodeJS.ErrnoException).code, "EACCES");
    assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
  });

  test("RMV-03: replaces the target and leaves the scope's mcp.json byte for byte", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mcp-replace-legacy-");
    const { user, project } = await seedUserLegacy(cwd);
    const prepared = await prepareAcme(user, cwd);

    // act
    const replacement = await replacePreparedMcp(prepared);

    // assert
    assert.deepStrictEqual(replacement, { kind: "replaced", prepared });
    assert.strictEqual(await readFile(user.mcpAdapterJsonPath, "utf8"), ACME_ONLY_BYTES);
    assert.strictEqual(await readFile(project.mcpAdapterJsonPath, "utf8"), PROJECT_LEFTOVERS_TEXT);
    assert.strictEqual(await readFile(user.mcpJsonPath, "utf8"), LEGACY_ACME_TEXT);
  });
});

describe("rollbackMcpReplacement", () => {
  test("returns a frozen empty leak list for a no-op replacement", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-noop-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "empty-plugin",
      prefix: "empty-plugin",
      pluginRoot: path.join(cwd, "plugins", "empty-plugin"),
      pluginData: path.join(cwd, "data", "empty-plugin"),
      env: {},
      options: undefined,
      servers: {},
    });
    const replacement = await replacePreparedMcp(prepared);

    // act
    const leaks = await rollbackMcpReplacement(replacement);

    // assert
    assert.deepStrictEqual(leaks, []);
    assert.strictEqual(Object.isFrozen(leaks), true);
  });

  test("leaves mcp-adapter.json in place when the replacement found its bytes already there", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-unchanged-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { command: "node" } },
    });
    await replacePreparedMcp(prepared);
    const stagedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    const replacement = await replacePreparedMcp(prepared);

    // act
    const leaks = await rollbackMcpReplacement(replacement);

    // assert
    assert.deepStrictEqual(leaks, []);
    assert.strictEqual(Object.isFrozen(leaks), true);
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), stagedBytes);
  });

  test("removes mcp-adapter.json when replacement created the document", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-created-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { command: "node" } },
    });
    const replacement = await replacePreparedMcp(prepared);

    // act
    const leaks = await rollbackMcpReplacement(replacement);

    // assert
    assert.deepStrictEqual(leaks, []);
    assert.strictEqual(Object.isFrozen(leaks), true);
    assert.strictEqual(await pathExists(locations.mcpAdapterJsonPath), false);
  });

  test("restores exact previous bytes after replacement", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-existing-");
    const previousBytes =
      '{\n  "foreignTopLevel": "keep-shape",\n  "mcpServers": {\n    "foreign": {\n      "command": "foreign"\n    }\n  }\n}\n';
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, previousBytes);
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { owned: { command: "node" } },
    });
    const replacement = await replacePreparedMcp(prepared);

    // act
    const leaks = await rollbackMcpReplacement(replacement);
    const restoredBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");

    // assert
    assert.deepStrictEqual(leaks, []);
    assert.strictEqual(Object.isFrozen(leaks), true);
    assert.strictEqual(restoredBytes, previousBytes);
  });

  test("restores exact previous bytes that are not valid UTF-8", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-raw-bytes-");
    const previousBytes = Buffer.concat([
      Buffer.from("{\n  // note: "),
      Buffer.from([0xff, 0xfe]),
      Buffer.from('\n  "mcpServers": {"foreign": {"command": "foreign"}}\n}\n'),
    ]);
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, previousBytes);
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { owned: { command: "node" } },
    });
    const replacement = await replacePreparedMcp(prepared);

    // act
    const leaks = await rollbackMcpReplacement(replacement);
    const restoredBytes = await readFile(locations.mcpAdapterJsonPath);

    // assert
    assert.deepStrictEqual(leaks, []);
    assert.deepStrictEqual(restoredBytes, previousBytes);
  });

  test("records a complete leak when the previous bytes cannot be restored", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-leak-");
    const parentDirectory = path.dirname(locations.mcpAdapterJsonPath);
    await mkdir(parentDirectory, { recursive: true });
    await writeFile(locations.mcpAdapterJsonPath, '{"mcpServers":{"foreign":{"command":"old"}}}\n');
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { owned: { command: "node" } },
    });
    const replacement = await replacePreparedMcp(prepared);
    await rm(parentDirectory, { recursive: true, force: true });
    await writeFile(parentDirectory, "blocks-directory-creation");

    // act
    const leaks = await rollbackMcpReplacement(replacement);

    // assert
    assert.deepStrictEqual(leaks, [
      `failed to restore mcp-adapter.json at ${locations.mcpAdapterJsonPath}: EEXIST: file already exists, mkdir '${parentDirectory}'`,
    ]);
    assert.strictEqual(Object.isFrozen(leaks), true);
    assert.strictEqual(await readFile(parentDirectory, "utf8"), "blocks-directory-creation");
  });

  test("rejects a replacement handle this module did not make", async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "mcp-rollback-unknown-");
    const prepared = await prepareStageMcpServers({
      locations,
      cwd,
      marketplaceName: "catalog",
      pluginName: "acme",
      prefix: "acme",
      pluginRoot: path.join(cwd, "plugins", "acme"),
      pluginData: path.join(cwd, "data", "acme"),
      env: {},
      options: undefined,
      servers: { server: { command: "node" } },
    });
    const replacement = await replacePreparedMcp(prepared);
    assert.strictEqual(replacement.kind, "replaced");
    const replacedBytes = await readFile(locations.mcpAdapterJsonPath, "utf8");
    const { locations: replacementLocations, ...cloneablePrepared } = replacement.prepared;
    const clonedReplacement = structuredClone({ ...replacement, prepared: cloneablePrepared });
    const unknownReplacement = {
      ...clonedReplacement,
      prepared: { ...clonedReplacement.prepared, locations: replacementLocations },
    } satisfies typeof replacement;

    // act & assert
    await assert.rejects(
      () => rollbackMcpReplacement(unknownReplacement),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.deepStrictEqual(
          { name: error.name, message: error.message, cause: error.cause },
          { name: "Error", message: "Unknown MCP replacement handle.", cause: undefined },
        );
        return true;
      },
    );
    assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), replacedBytes);
  });
});

for (const [prefix, key] of [
  ["tools", "plugin_tools_server_"],
  ["team:demo", "plugin_team_demo_server_"],
] as const) {
  test(`stages ${key} with the entry as owner`, async (t) => {
    // arrange
    const { cwd, locations } = await createProjectScope(t, "stage-prefix-");

    // act
    const prepared = await preparePlugin(locations, cwd, "acme", ["server"], prefix);

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.deepStrictEqual(prepared.result.stagedNames, ["server"]);
    assert.partialDeepStrictEqual(prepared._nextDoc.mcpServers, {
      [key]: {
        _piClaudeMarketplace: { plugin: "acme", marketplace: "catalog" },
      },
    });
  });
}

test("a collision under the manifest name identifies the entry and preserves the file", async (t) => {
  // arrange
  const { cwd, locations } = await createProjectScope(t, "stage-prefix-collision-");
  const bytes =
    '{"mcpServers":{"plugin_tools_server_":{"command":"other","_piClaudeMarketplace":{"plugin":"other","marketplace":"catalog"}}}}';
  await writeSource(locations.mcpAdapterJsonPath, bytes);

  // act & assert
  await assert.rejects(preparePlugin(locations, cwd, "acme", ["a.b", "a_b"], "tools"), {
    name: "McpServerKeyCollisionError",
    message: /plugin "acme".*plugin_tools_a_b_/,
  });
  await assert.rejects(
    preparePlugin(locations, cwd, "acme", ["server"], "tools"),
    McpServerCollisionError,
  );
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), bytes);
});

describe("MCP server prefix changes", () => {
  const owner = { plugin: "acme", marketplace: "catalog" };
  const url = "https://acme.example/mcp";
  const old = "plugin_acme_server_";
  const key = "plugin_tools_server_";
  const choice = { ...owner, fields: { disabled: true } };
  const owned = { url, disabled: true, approveTools: ["ping"], _piClaudeMarketplace: owner };
  const stub = { disabled: true };

  async function fixture(t: TestContext) {
    const { cwd, locations } = await createProjectScope(t, "stage-move-");
    return {
      cwd,
      locations,
      pluginName: "acme",
      marketplaceName: "catalog",
      prefix: "tools",
      previousPrefix: "acme",
      servers: { server: { type: "http", url } },
      pluginRoot: path.join(cwd, "acme"),
      pluginData: path.join(cwd, "data"),
      env: {},
      options: undefined,
    };
  }

  test("moves a disabled entry and its approvals and stores a dropped server under its old key", async (t) => {
    // arrange
    const input = await fixture(t);
    await writeSource(
      input.locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: {
          [old]: owned,
          plugin_acme_dropped_: { ...stub, _piClaudeMarketplace: owner },
        },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers(input);

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.deepStrictEqual(prepared.result.notices, []);
    assert.partialDeepStrictEqual(prepared._nextDoc, {
      mcpServers: { [key]: owned },
      _piClaudeMarketplace: { serverChoices: { plugin_acme_dropped_: choice } },
    });
    assert.deepStrictEqual(Object.keys(prepared._nextDoc.mcpServers as object), [key]);
  });

  for (const [label, servers] of [
    ["defaults", {}],
    ["a kept stub", { [old]: stub }],
  ] as const) {
    test(`a rename leaves the entry with ${label} intact`, async (t) => {
      // arrange
      const input = await fixture(t);
      const file = input.locations.mcpAdapterJsonPath;
      await writeSource(file, JSON.stringify({ mcpServers: servers }));
      await commitPreparedMcp(await prepareStageMcpServers({ ...input, prefix: "acme" }));
      const before = await readFile(file, "utf8");

      // act
      await commitPreparedMcp(await prepareStageMcpServers(input));

      // assert
      assert.strictEqual(await readFile(file, "utf8"), before.replace(old, key));
    });
  }

  for (const [label, doc] of [
    ["an entry", { mcpServers: { [old]: owned } }],
    ["a stub", { mcpServers: { [old]: stub } }],
    ["a stored choice", { _piClaudeMarketplace: { serverChoices: { [old]: choice } } }],
  ] as const) {
    test(`moves ${label} while the server waits for an option`, async (t) => {
      // arrange
      const input = await fixture(t);
      const file = input.locations.mcpAdapterJsonPath;
      await writeSource(file, JSON.stringify(doc));
      const servers = { server: { type: "http", url: "https://${user_config.token}.example/mcp" } };

      // act
      await commitPreparedMcp(
        await prepareStageMcpServers({ ...input, servers, options: TOKEN_REQUIRED_OPTIONS }),
      );
      const waiting = await readFile(file, "utf8");
      const staged = await prepareStageMcpServers({
        ...input,
        previousPrefix: "tools",
        servers,
        options: acmeOptions({
          token: { type: "string", title: "Token", description: "Token.", default: "acme" },
        }),
      });

      // assert
      assert.ok(waiting.includes(key));
      assert.ok(!waiting.includes(old));
      assert.strictEqual(staged.kind, "staged");
      assert.partialDeepStrictEqual(staged._nextDoc, { mcpServers: { [key]: stub } });
      assert.ok(!Object.hasOwn(staged._nextDoc, "_piClaudeMarketplace"));
    });
  }

  test("a rename cannot forget an unreadable choice while the server waits for an option", async (t) => {
    // arrange
    const input = await fixture(t);
    const file = input.locations.mcpAdapterJsonPath;
    await writeSource(file, "[]");

    // act & assert
    await assert.rejects(
      prepareStageMcpServers({
        ...input,
        servers: { server: { command: "${user_config.token}" } },
        options: TOKEN_REQUIRED_OPTIONS,
      }),
      McpConfigFileError,
    );
    assert.strictEqual(await readFile(file, "utf8"), "[]");
  });

  test("a renamed plugin keeps its secret-bearing server in memory under the new prefix", async (t) => {
    // arrange
    const input = await fixture(t);

    // act
    const prepared = await prepareStageMcpServers({
      ...input,
      servers: KEYED_SERVERS,
      options: secretOptions({ token: "dummy-value-7" }),
    });

    // assert
    assert.strictEqual(prepared.kind, "noop");
    assert.deepStrictEqual(prepared.result.stagedNames, ["keyed"]);
    assert.strictEqual(await pathExists(input.locations.mcpAdapterJsonPath), false);
  });

  test("an option wait writes a held-back entry and a repeated stage preserves its bytes", async (t) => {
    // arrange
    const input = await fixture(t);
    const blocked = {
      ...input,
      servers: { server: { type: "http", url: "https://${user_config.token}.example/mcp" } },
      options: TOKEN_REQUIRED_OPTIONS,
    };
    const file = input.locations.mcpAdapterJsonPath;

    // act & assert
    await commitPreparedMcp(await prepareStageMcpServers(blocked));
    const first = await readFile(file, "utf8");
    const parsed = JSON.parse(first) as {
      mcpServers: { plugin_tools_server_: { disabled: boolean } };
    };
    assert.strictEqual(parsed.mcpServers.plugin_tools_server_.disabled, true);
    await commitPreparedMcp(await prepareStageMcpServers(blocked));
    assert.strictEqual(await readFile(file, "utf8"), first);
  });

  for (const [label, other] of [
    ["another plugin", { plugin: "other" }],
    ["another marketplace", { marketplace: "other" }],
  ] as const) {
    test(`leaves a stored choice of ${label} alone`, async (t) => {
      // arrange
      const input = await fixture(t);
      const store = { serverChoices: { [old]: { ...choice, ...other } } };
      await writeSource(
        input.locations.mcpAdapterJsonPath,
        JSON.stringify({ _piClaudeMarketplace: store }),
      );

      // act
      const prepared = await prepareStageMcpServers(input);

      // assert
      assert.strictEqual(prepared.kind, "staged");
      assert.deepStrictEqual(prepared._nextDoc._piClaudeMarketplace, store);
      assert.ok(!JSON.stringify(prepared._nextDoc.mcpServers).includes("disabled"));
    });
  }

  test("moves a stub and reports its unused fields under the new key", async (t) => {
    // arrange
    const input = await fixture(t);
    await writeSource(
      input.locations.mcpAdapterJsonPath,
      JSON.stringify({ mcpServers: { [old]: { ...stub, env: { NAME: "value" } } } }),
    );

    // act
    const prepared = await prepareStageMcpServers(input);

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.partialDeepStrictEqual(prepared._nextDoc, { mcpServers: { [key]: stub } });
    assert.deepStrictEqual(prepared.result.notices, [
      {
        kind: "override-kept",
        scope: "project",
        file: "mcp-adapter.json",
        server: key,
        plugin: "acme",
        fields: ["env"],
      },
    ]);
  });

  test("leaves a stub that disables another source's server", async (t) => {
    // arrange
    const input = await fixture(t);
    const other = JSON.stringify({ mcpServers: { [old]: { command: "other" } } });
    await writeSource(input.locations.mcpJsonPath, other);
    await writeSource(
      input.locations.mcpAdapterJsonPath,
      JSON.stringify({ mcpServers: { [old]: stub } }),
    );

    // act
    await commitPreparedMcp(await prepareStageMcpServers(input));

    // assert
    const doc = JSON.parse(await readFile(input.locations.mcpAdapterJsonPath, "utf8")) as {
      mcpServers: Record<string, object>;
    };
    assert.deepStrictEqual(doc.mcpServers[old], stub);
    assert.ok(!Object.hasOwn(doc.mcpServers[key]!, "disabled"));
    assert.strictEqual(await readFile(input.locations.mcpJsonPath, "utf8"), other);
  });

  test("a key that is both a source and a destination keeps the two choices separate", async (t) => {
    // arrange
    const input = await fixture(t);
    await writeSource(
      input.locations.mcpAdapterJsonPath,
      JSON.stringify({
        mcpServers: { plugin_a_c_: { ...owned, disabled: false }, plugin_a_b_c_: owned },
      }),
    );

    // act
    const prepared = await prepareStageMcpServers({
      ...input,
      previousPrefix: "a",
      prefix: "a_b",
      servers: { c: { type: "http", url }, b_c: { type: "http", url } },
    });

    // assert
    assert.strictEqual(prepared.kind, "staged");
    assert.partialDeepStrictEqual(prepared._nextDoc.mcpServers, {
      plugin_a_b_c_: { disabled: false },
      plugin_a_b_b_c_: { disabled: true },
    });
  });

  for (const [origin, keep] of [
    ["https://acme.example", true],
    ["https://other.example", false],
  ] as const) {
    test(`checks the old caFile against ${origin} during a rename`, async (t) => {
      // arrange
      const input = await fixture(t);
      await writeSource(
        input.locations.mcpAdapterJsonPath,
        JSON.stringify({
          mcpServers: { [old]: { ...owned, caFile: "/private.pem" }, [key]: { debug: true } },
        }),
      );

      // act
      const prepared = await prepareStageMcpServers({
        ...input,
        servers: { server: { type: "http", url: origin + "/new" } },
      });

      // assert
      assert.strictEqual(prepared.kind, "staged");
      assert.strictEqual(JSON.stringify(prepared._nextDoc).includes("/private.pem"), keep);
      assert.deepStrictEqual(
        prepared.result.notices,
        keep
          ? []
          : [
              {
                kind: "ca-file-removed",
                scope: "project",
                file: "mcp-adapter.json",
                plugin: "acme",
                server: key,
                reason: "origin-changed",
              },
            ],
      );
    });
  }

  test("an equivalent prefix keeps the same bytes with or without a previous name", async (t) => {
    // arrange
    const input = await fixture(t);
    const file = input.locations.mcpAdapterJsonPath;
    const stage = { ...input, prefix: "a_b", previousPrefix: undefined };
    await commitPreparedMcp(await prepareStageMcpServers(stage));
    const bytes = await readFile(file, "utf8");

    // act
    await commitPreparedMcp(await prepareStageMcpServers({ ...stage, previousPrefix: "a:b" }));

    // assert
    assert.strictEqual(await readFile(file, "utf8"), bytes);
  });
});
